import { createHash } from 'node:crypto'
import records from './catalog-reviews.json'
import type { SchemaClient } from './supabase'

// Trusted, source-controlled editorial records. Submission fields cannot grant approval.
// Link uptime, name similarity and AI-generated prose are never capability evidence.
export const CATALOG_CLAIM_FIELDS = ['slug', 'name', 'tagline', 'description', 'category', 'external_url', 'mcp_repo_url', 'mcp_install_command', 'pricing_model', 'pricing_details', 'tags', 'creator_name', 'creator_url', 'logo_url', 'firm_size_fit'] as const
const FIELDS = CATALOG_CLAIM_FIELDS
type Candidate = { [K in typeof FIELDS[number]]?: unknown }
const digest = (text: string) => createHash('sha256').update(text).digest('hex')
export const catalogClaims = (listing: Candidate) => Object.fromEntries(FIELDS.map(key => [key, listing[key] ?? (key === 'tags' || key === 'firm_size_fit' ? [] : null)]))
export const catalogFingerprint = (listing: Candidate) => digest(JSON.stringify(Object.entries(catalogClaims(listing))))
// Claude Opus 5.5, 2026-11-22: exported so scripts/catalog-admit.mjs checks quotes with the gate's own normalization, not a copy.
export const normalize = (text: string) => text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
export const sourceFingerprint = (text: string) => digest(normalize(text))

// Claude Opus 5.5, 2026-11-22: one slug rule for the admin Approve button and scripts/admit-submissions.mjs.
// Moved here unchanged from app/admin/actions.ts so the two paths cannot drift apart.
export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export type CatalogReview = {
  slug: string; decision: string; reviewed_at: string; reviewer: string; listing_sha256: string
  identity_confirmed: boolean; capabilities_confirmed: boolean; mcp_confirmed: boolean
  claims?: Candidate
  // Claude Sonnet 5.5, 2026-11-23: legal entity found in a public register (or not_found), and the reason a person accepted a watch-level realness result. Not required on older records.
  operator?: { name: string; register: string; url: string; status: string; checked_at: string; formed?: string } | { status: 'not_found'; note: string }
  realness_ack?: string
  // show: false keeps the quote as evidence but off the listing page.
  sources: Array<{ url: string; kind: string; sha256: string; quote: string; show?: false }>
}

export function isCatalogQuarantined(listing: Candidate) {
  if (records.blocked_slugs.includes(String(listing.slug))) return true
  return ['external_url', 'mcp_repo_url', 'creator_url'].some(key => {
    try {
      const host = new URL(String(listing[key as keyof Candidate])).hostname.toLowerCase()
      return records.blocked_domains.some(domain => host === domain || host.endsWith(`.${domain}`))
    } catch { return false }
  })
}

// Claude Opus 5.5, 2026-11-22: URL rule and bounded fetch lifted out of assertCatalogReview unchanged,
// so the admission script fetches a source exactly the way the gate later re-fetches it.
export function primarySourceUrl(raw: string): URL {
  const url = new URL(raw)
  // Only trusted checked-in review URLs are fetched, never URLs supplied by a submission.
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(url.hostname) || /(^|\.)(localhost|local|internal|test|invalid)$/.test(url.hostname)) throw new Error('Publication blocked: invalid primary source URL.')
  return url
}

export async function readPrimarySource(url: URL, fetcher: typeof fetch = fetch): Promise<string> {
  const response = await fetcher(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000) })
  if (!response.ok) throw new Error('Publication blocked: primary source unavailable.')
  // Bound response consumption, including chunked bodies without Content-Length.
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Publication blocked: primary source unavailable.')
  const chunks: Uint8Array[] = []; let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 2_000_000) throw new Error('Publication blocked: primary source exceeds review size limit.')
      chunks.push(value)
    }
  } finally { await reader.cancel() }
  return Buffer.concat(chunks).toString('utf8')
}

/** Normal admission fails closed. This is editorial evidence, not a customer integration test. */
export async function assertCatalogReview(listing: Candidate, {
  reviews = records.reviews as CatalogReview[], fetcher = fetch, now = new Date(), onSourceDrift,
}: { reviews?: CatalogReview[]; fetcher?: typeof fetch; now?: Date; onSourceDrift?: (drift: { slug: string; url: string }) => void } = {}): Promise<void> {
  if (isCatalogQuarantined(listing)) throw new Error('Publication blocked: reported product misattribution requires a new editorial decision.')
  const review = reviews.find(item => item.slug === listing.slug && item.decision === 'approved')
  if (!review || !review.reviewer?.trim()) throw new Error('Publication blocked: a primary-source review is required. See docs/catalog-review.md.')
  if (review.listing_sha256 !== catalogFingerprint(listing)) throw new Error('Publication blocked: listing claims or destination changed since review.')
  if (review.claims && catalogFingerprint(review.claims) !== review.listing_sha256) throw new Error('Publication blocked: stored approved copy changed since review.')
  const reviewedAt = Date.parse(`${review.reviewed_at}T00:00:00Z`)
  const age = now.getTime() - reviewedAt
  if (!/^\d{4}-\d{2}-\d{2}$/.test(review.reviewed_at) || !Number.isFinite(age) || new Date(reviewedAt).toISOString().slice(0, 10) !== review.reviewed_at || age < 0 || age > 90 * 86400000) throw new Error('Publication blocked: source review date is invalid or older than 90 days.')
  // Descriptions may accurately say that MCP support is NOT established.
  const claimsMcp = Boolean(listing.mcp_repo_url || listing.mcp_install_command) || /\bmcp\b|model context protocol/i.test([listing.name, listing.tagline, JSON.stringify(listing.tags)].join(' '))
  if (review.identity_confirmed !== true || review.capabilities_confirmed !== true || (claimsMcp && review.mcp_confirmed !== true)) {
    throw new Error('Publication blocked: product identity, every advertised capability and any MCP claim must be explicitly confirmed.')
  }
  if (!review.sources?.length || review.sources.length > 5) throw new Error('Publication blocked: primary-source evidence is required (maximum five sources).')
  for (const source of review.sources) {
    if (!['vendor', 'maintainer'].includes(source.kind)) throw new Error('Publication blocked: evidence must be a primary vendor or maintainer source.')
    const url = primarySourceUrl(source.url)
    if (!/^[a-f0-9]{64}$/.test(source.sha256) || normalize(source.quote).length < 15) throw new Error('Publication blocked: a source fingerprint and supporting quote are required.')
    const text = await readPrimarySource(url, fetcher)
    if (sourceFingerprint(text) !== source.sha256) {
      // Claude Sonnet 5.5, 2026-11-27: only the audit passes onSourceDrift. Admission and publication stay strict (no callback = old rule).
      // In audit mode a changed page is not a finding while the recorded quote is still on it; any vendor edit moves the whole-page hash.
      // A hidden source (show:false) keeps the strict rule. The quote check uses the same normalize() as everywhere else.
      if (!onSourceDrift || source.show === false) throw new Error('Publication blocked: primary source changed; review it again.')
      if (!normalize(text).includes(normalize(source.quote))) throw new Error(`Publication blocked: primary source changed; review it again. Missing quote: "${normalize(source.quote).slice(0, 80)}"`)
      onSourceDrift({ slug: String(listing.slug), url: source.url })
      continue
    }
    if (!normalize(text).includes(normalize(source.quote))) throw new Error('Publication blocked: supporting quote is absent from the primary source.')
  }
}

/** Stage the already validated source-controlled approval for the database trigger. */
export async function storeCatalogReview(db: SchemaClient, listing: Candidate) {
  const review = (records.reviews as CatalogReview[]).find(item => item.slug === listing.slug && item.decision === 'approved' && item.listing_sha256 === catalogFingerprint(listing))
  if (!review) throw new Error('No matching trusted catalog review to store')
  const { error } = await db.from('catalog_reviews').upsert({ slug: listing.slug, claims: catalogClaims(listing), reviewer: review.reviewer, reviewed_at: review.reviewed_at, evidence: review }, { onConflict: 'slug' })
  if (error) throw new Error('Could not stage the primary-source approval; publication remains blocked')
}
