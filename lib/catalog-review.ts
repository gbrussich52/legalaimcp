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
// Claude Sonnet 5.5, 2026-12-02: the old text (strip script and style, strip tags, collapse space) stays as the one input to the source
// fingerprint. Every recorded source hash was made from it, so decoding entities there would move all of them.
const stripMarkup = (text: string) => text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')
// Claude Sonnet 5.5, 2026-12-02: decode HTML entities once, after the tags are gone, so decoded text is never read as markup again.
// Why: raw pages hold &amp; and &#39; where a reader sees & and ', so a quote with either failed to match (found in the 2026-12-02 audit).
const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', hellip: '\u2026', laquo: '\u00ab', raquo: '\u00bb', copy: '\u00a9', middot: '\u00b7' }
const decodeEntities = (text: string) => text.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([a-zA-Z][a-zA-Z0-9]{1,8}));/g, (whole, dec, hex, name) => {
  if (name) return NAMED_ENTITIES[name] ?? NAMED_ENTITIES[String(name).toLowerCase()] ?? whole
  const code = dec ? Number(dec) : parseInt(hex, 16)
  return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole
})
// Claude Opus 5.5, 2026-11-22: exported so scripts/catalog-admit.mjs checks quotes with the gate's own normalization, not a copy.
export const normalize = (text: string) => decodeEntities(stripMarkup(text)).replace(/\s+/g, ' ').trim()
export const sourceFingerprint = (text: string) => digest(stripMarkup(text).replace(/\s+/g, ' ').trim())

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
  // Claude Sonnet 5.5, 2026-12-06: could_not_check added: the register has no open search or blocked us, so nothing can be said about the entity.
  // Claude Sonnet 5.5, 2026-11-23: legal entity found in a public register (or not_found), and the reason a person accepted a watch-level realness result. Not required on older records.
  operator?: { name: string; register: string; url: string; status: string; checked_at: string; formed?: string } | { status: 'not_found' | 'could_not_check'; note: string }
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

// Claude Sonnet 5.5, 2026-12-02: a failed source check carries a kind, so the audit can say what failed instead of a bare "fetch failed".
export type CatalogSourceFailureKind = 'invalid_source' | 'fetch_failed' | 'unavailable' | 'too_large' | 'redirect_cross_domain' | 'redirect_insecure' | 'redirect_loop' | 'page_changed' | 'quote_missing'
export type CatalogSourceFailure = { url: string; kind: CatalogSourceFailureKind; detail: string; target?: string }
export class CatalogSourceError extends Error {
  constructor(public kind: CatalogSourceFailureKind, message: string, public url: string, public target?: string) { super(message); this.name = 'CatalogSourceError' }
}
const failureOf = (e: CatalogSourceError): CatalogSourceFailure => ({ url: e.url, kind: e.kind, detail: e.message.replace(/^Publication blocked: /, ''), ...(e.target ? { target: e.target } : {}) })

// Claude Sonnet 5.5, 2026-12-02: "same registrable domain" without a public suffix list or a new dependency. Two-part country suffixes and
// shared hosting suffixes keep three labels, so tenant-a.github.io and tenant-b.github.io are never one site. Not a full list: a miss is
// reported as a cross-domain redirect, which is the safe way to be wrong.
const THREE_LABEL_SUFFIXES = new Set(['co.jp', 'ne.jp', 'or.jp', 'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'com.tw', 'org.tw', 'com.ua', 'org.ua', 'co.nz', 'com.br', 'co.in', 'co.za', 'com.mx', 'com.ar', 'co.il', 'com.cn',
  'github.io', 'githubusercontent.com', 'gitlab.io', 'vercel.app', 'netlify.app', 'pages.dev', 'workers.dev', 'herokuapp.com', 'web.app', 'firebaseapp.com', 'onrender.com', 'fly.dev', 'blogspot.com', 'wordpress.com', 'notion.site', 'webflow.io', 'azurewebsites.net', 'cloudfront.net', 'amazonaws.com', 'supabase.co'])
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, '').split('.')
  if (labels.length <= 2) return labels.join('.')
  return labels.slice(THREE_LABEL_SUFFIXES.has(labels.slice(-2).join('.')) ? -3 : -2).join('.')
}
const MAX_REDIRECTS = 5
const isFetchFailure = (e: unknown) => e instanceof TypeError || (typeof e === 'object' && e !== null && ['TimeoutError', 'AbortError'].includes((e as { name?: string }).name ?? ''))
const failureReason = (e: unknown) => {
  const err = e as { name?: string; message?: string; cause?: { code?: string; message?: string } }
  if (err.name === 'TimeoutError') return 'timed out after 12 seconds'
  if (err.name === 'AbortError') return 'aborted'
  return err.cause?.code ?? err.cause?.message ?? err.message ?? 'unknown error'
}

export async function readPrimarySource(url: URL, fetcher: typeof fetch = fetch): Promise<string> {
  // Claude Sonnet 5.5, 2026-12-02: redirects are followed by hand, only within the starting URL's registrable domain and only to https
  // (www to apex, trailing-slash and path moves). Before, redirect:'error' turned www.concord.app to concord.app into a bare "fetch failed".
  // Each hop is re-checked with the same URL rule as the first request. Anything else is reported with its target and not fetched.
  let current = url
  const seen = new Set([current.href])
  for (let hops = 0; ; hops++) {
    let response: Response
    try {
      response = await fetcher(current, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(12000) })
    } catch (e) {
      // Anything that is not a network failure (for example the audit's request budget) passes through unchanged.
      if (isFetchFailure(e)) throw new CatalogSourceError('fetch_failed', `Publication blocked: primary source fetch failed (${current.href}): ${failureReason(e)}.`, url.href)
      throw e
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel().catch(() => {})
      const location = response.headers.get('location')
      let target: URL | null = null
      try { target = location ? new URL(location, current) : null } catch { target = null }
      if (!target) throw new CatalogSourceError('unavailable', `Publication blocked: primary source unavailable (HTTP ${response.status} redirect with no usable address, ${current.href}).`, url.href)
      if (registrableDomain(target.hostname) !== registrableDomain(url.hostname)) throw new CatalogSourceError('redirect_cross_domain', `Publication blocked: primary source redirects to another domain (${target.href}).`, url.href, target.href)
      let checked: URL
      try { checked = primarySourceUrl(target.href) } catch { throw new CatalogSourceError('redirect_insecure', `Publication blocked: primary source redirects to an address the review rules refuse (${target.href}).`, url.href, target.href) }
      if (seen.has(checked.href) || hops >= MAX_REDIRECTS) throw new CatalogSourceError('redirect_loop', `Publication blocked: primary source redirects in a loop or more than ${MAX_REDIRECTS} times (${checked.href}).`, url.href, checked.href)
      seen.add(checked.href); current = checked
      continue
    }
    if (!response.ok) throw new CatalogSourceError('unavailable', `Publication blocked: primary source unavailable (HTTP ${response.status}, ${current.href}).`, url.href)
    // Bound response consumption, including chunked bodies without Content-Length.
    const reader = response.body?.getReader()
    if (!reader) throw new CatalogSourceError('unavailable', `Publication blocked: primary source unavailable (no body, ${current.href}).`, url.href)
    const chunks: Uint8Array[] = []; let size = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 2_000_000) throw new CatalogSourceError('too_large', 'Publication blocked: primary source exceeds review size limit.', url.href)
        chunks.push(value)
      }
    } catch (e) {
      if (isFetchFailure(e)) throw new CatalogSourceError('fetch_failed', `Publication blocked: primary source fetch failed (${current.href}): ${failureReason(e)}.`, url.href)
      throw e
    } finally { await reader.cancel().catch(() => {}) }
    return Buffer.concat(chunks).toString('utf8')
  }
}

// Claude Fable 5.2, 2026-12-27: one named limit for how many sources a review may hold (was 5, written inline in the check below).
export const MAX_REVIEW_SOURCES = 8

/** Normal admission fails closed. This is editorial evidence, not a customer integration test. */
export async function assertCatalogReview(listing: Candidate, {
  reviews = records.reviews as CatalogReview[], fetcher = fetch, now = new Date(), onSourceDrift, onSourceFailure,
}: { reviews?: CatalogReview[]; fetcher?: typeof fetch; now?: Date; onSourceDrift?: (drift: { slug: string; url: string }) => void; onSourceFailure?: (failure: CatalogSourceFailure) => void } = {}): Promise<void> {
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
  // Claude Fable 5.2, 2026-12-27: the limit was a bare 5 here and the message said "maximum five sources". It is now MAX_REVIEW_SOURCES (8),
  // so a listing can carry more proof quotes; scripts/catalog-admit.mjs and the tests read the same constant.
  if (!review.sources?.length || review.sources.length > MAX_REVIEW_SOURCES) throw new Error('Publication blocked: primary-source evidence is required (maximum eight sources).')
  // Claude Sonnet 5.5, 2026-12-02: with onSourceFailure (the audit only) every source is checked and each failure is reported, then one error is
  // thrown. Without it (admission and publication) the first failing source throws at once, as before. Errors that are not source failures,
  // such as the audit's request budget, always stop the check.
  const failures: CatalogSourceFailure[] = []; let firstError: CatalogSourceError | undefined
  for (const source of review.sources) {
    try { await checkSource(listing, source, { fetcher, onSourceDrift }) } catch (e) {
      if (!onSourceFailure || !(e instanceof CatalogSourceError)) throw e
      firstError ??= e; failures.push(failureOf(e)); onSourceFailure(failureOf(e))
    }
  }
  if (firstError && failures.length === 1) throw firstError
  if (failures.length) throw Object.assign(new Error(`Publication blocked: ${failures.length} of ${review.sources.length} sources failed. ${failures.map(f => `${f.kind} ${f.url}${f.target ? ` -> ${f.target}` : ''}`).join('; ')}`), { failures })
}

async function checkSource(listing: Candidate, source: CatalogReview['sources'][number], { fetcher, onSourceDrift }: { fetcher: typeof fetch; onSourceDrift?: (drift: { slug: string; url: string }) => void }) {
  if (!['vendor', 'maintainer'].includes(source.kind)) throw new CatalogSourceError('invalid_source', 'Publication blocked: evidence must be a primary vendor or maintainer source.', String(source.url))
  let url: URL
  try { url = primarySourceUrl(source.url) } catch (e) { throw new CatalogSourceError('invalid_source', (e as Error).message, String(source.url)) }
  if (!/^[a-f0-9]{64}$/.test(source.sha256) || normalize(source.quote).length < 15) throw new CatalogSourceError('invalid_source', 'Publication blocked: a source fingerprint and supporting quote are required.', source.url)
  const text = await readPrimarySource(url, fetcher)
  // Claude Sonnet 5.5, 2026-12-02: a quote of a hidden source (show:false) can hold a person's name, so it is never put in a message.
  const quoteNote = source.show === false ? ' The quote is withheld because this source is hidden.' : ` Missing quote: "${normalize(source.quote).slice(0, 80)}"`
  if (sourceFingerprint(text) !== source.sha256) {
    // Claude Sonnet 5.5, 2026-11-27: only the audit passes onSourceDrift. Admission and publication stay strict (no callback = old rule).
    // In audit mode a changed page is not a finding while the recorded quote is still on it; any vendor edit moves the whole-page hash.
    // Claude Sonnet 5.5, 2026-12-02: a hidden source (show:false) now gets the same rule. The old strict rule failed three listings on every
    // page edit while their quotes were intact. The quote check uses the same normalize() as everywhere else.
    if (!onSourceDrift) throw new CatalogSourceError('page_changed', 'Publication blocked: primary source changed; review it again.', source.url)
    if (!normalize(text).includes(normalize(source.quote))) throw new CatalogSourceError('quote_missing', `Publication blocked: primary source changed; review it again.${quoteNote}`, source.url)
    onSourceDrift({ slug: String(listing.slug), url: source.url })
    return
  }
  if (!normalize(text).includes(normalize(source.quote))) throw new CatalogSourceError('quote_missing', 'Publication blocked: supporting quote is absent from the primary source.', source.url)
}

/** Stage the already validated source-controlled approval for the database trigger. */
export async function storeCatalogReview(db: SchemaClient, listing: Candidate) {
  const review = (records.reviews as CatalogReview[]).find(item => item.slug === listing.slug && item.decision === 'approved' && item.listing_sha256 === catalogFingerprint(listing))
  if (!review) throw new Error('No matching trusted catalog review to store')
  const { error } = await db.from('catalog_reviews').upsert({ slug: listing.slug, claims: catalogClaims(listing), reviewer: review.reviewer, reviewed_at: review.reviewed_at, evidence: review }, { onConflict: 'slug' })
  if (error) throw new Error('Could not stage the primary-source approval; publication remains blocked')
}
