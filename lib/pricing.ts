// Claude Opus 5.5, 2026-12-16: the dated pricing line on each listing. Why: Giani asked that a listing say "as of" a
// date when we know the price, and say so plainly when the vendor publishes none. The price text is the reviewed
// pricing_details claim in lib/catalog-reviews.json, which a primary-source review checked against the vendor's pages
// on reviewed_at. lib/catalog-pricing.json holds the later rechecks that scripts/pricing-check.mjs runs on a cadence:
// a recheck moves the date forward only when it found the same reviewed quote on the same page. A page that did not
// load keeps the last date it matched, and a changed page falls back to the review date, so the line never claims a newer date than the evidence supports.
import reviewsFile from './catalog-reviews.json'
import checksFile from './catalog-pricing.json'

export const PRICING_NOT_PUBLISHED = 'Pricing not published. Contact the vendor for a quote.'

export type PricingCheck = { checked_at: string; url: string; result: 'same' | 'changed' | 'unreachable'; last_same?: string }
export type Pricing =
  | { kind: 'dated'; asOf: string; text: string; url: string | null; source: string | null }
  | { kind: 'not_published'; asOf: string; url: string | null; source: string | null; notes: string | null }

type Source = { url: string; kind: string; quote: string; show?: boolean }
type Review = { slug: string; reviewed_at: string; sources: Source[]; claims: { pricing_model?: string; pricing_details?: string | null; external_url?: string | null } }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
// A currency sign or code next to a number. "Free" alone does not count as a published price for a contact listing.
const AMOUNT = /[$€£¥₹]\s?\d|\d[\d.,]*\s?(?:€|EUR|USD|JPY|GBP|INR|円)|\bRs\.?\s?\d|\bUS\$\s?\d/i
const PRICE_WORDS = /[$€£¥₹]|\bfree\b|\bprice|\bpricing|\bplan\b|\bper (?:seat|month|user)|\/mo\b|円|precio/i
const PRICE_PATH = /pric|plan|precio|tarif|cost/i

export function httpsUrl(value: unknown): string | null {
  try {
    const u = new URL(String(value))
    return u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** A short, readable name for where a price came from. raw.githubusercontent.com/owner/repo/... reads as github.com/owner/repo. */
export function sourceName(url: string | null): string | null {
  if (!url) return null
  const u = new URL(url)
  if (u.hostname === 'raw.githubusercontent.com' || u.hostname === 'github.com') {
    const [owner, repo] = u.pathname.split('/').filter(Boolean)
    return owner && repo ? `github.com/${owner}/${repo}` : 'github.com'
  }
  return u.hostname.replace(/^www\./, '')
}

export function formatAsOf(iso: string): string | null {
  if (!ISO_DATE.test(iso)) return null
  const d = new Date(`${iso}T12:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return null
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

/** The review source the price most likely came from: a priced quote on a pricing page beats a priced quote elsewhere. */
export function pricingSource(review: Review): string | null {
  let best: { url: string; score: number } | null = null
  for (const s of review.sources) {
    const url = httpsUrl(s.url)
    if (!url) continue
    const score = (PRICE_WORDS.test(s.quote) ? 2 : 0) + (PRICE_PATH.test(new URL(url).pathname) ? 2 : 0) + (s.kind === 'vendor' ? 1 : 0)
    if (!best || score > best.score) best = { url, score }
  }
  if (best && best.score >= 2) return best.url
  return httpsUrl(review.claims.external_url) ?? best?.url ?? null
}

// ------------------------------------------------------------ rechecks ----
// Used by scripts/pricing-check.mjs, kept here so the same rules are tested offline.

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'" }
/** Visible text of a page, lowercased with spaces collapsed. Scripts and styles are dropped; nothing is evaluated. */
export function pageText(html: string): string {
  return normalize(String(html ?? '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '))
}
function normalize(text: string): string {
  return text
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => ENTITIES[e.toLowerCase()] ?? (/^#x/i.test(e) ? String.fromCodePoint(parseInt(e.slice(2), 16)) : /^#/.test(e) ? String.fromCodePoint(Number(e.slice(1))) : m))
    .replace(/[\s\u00a0\u202f]+/g, ' ')
    .toLowerCase()
    .trim()
}
/** The page the listing's price was reviewed on, and the reviewed quotes from that page. */
export function reviewedPriceQuotes(slug: string): { url: string; quotes: string[] } | null {
  const review = (reviewsFile.reviews as unknown as Review[]).find((r) => r.slug === slug)
  if (!review) return null
  const url = pricingSource(review)
  if (!url) return null
  const quotes = review.sources.filter((s) => httpsUrl(s.url) === url && String(s.quote ?? '').trim()).map((s) => s.quote)
  return { url, quotes }
}
/** True only when every reviewed quote is still on the page. No quotes means nothing to compare, so false. */
export function quotesOnPage(quotes: string[], html: string): boolean {
  const page = pageText(html)
  return quotes.length > 0 && quotes.every((q) => page.includes(normalize(q)))
}
export function hasPublishedAmount(text: string): boolean {
  return AMOUNT.test(text)
}

const defaultChecks = (checksFile as { checks: Record<string, PricingCheck> }).checks

export function pricingFor(slug: string, checks: Record<string, PricingCheck> = defaultChecks): Pricing | null {
  const review = (reviewsFile.reviews as unknown as Review[]).find((r) => r.slug === slug)
  if (!review || !ISO_DATE.test(review.reviewed_at)) return null
  const url = pricingSource(review)
  const details = String(review.claims.pricing_details ?? '').trim()
  const model = review.claims.pricing_model ?? ''
  let asOf = review.reviewed_at
  const check = checks[slug]
  // The newest date the reviewed quote was seen: this recheck if it matched, else the last match before a page that
  // did not load. A changed page has no last match, so the date falls back to the review.
  const seen = check && httpsUrl(check.url) === url ? (check.result === 'same' ? check.checked_at : check.result === 'unreachable' ? check.last_same : undefined) : undefined
  if (seen && ISO_DATE.test(seen) && seen > asOf) asOf = seen
  const source = sourceName(url)
  if (model === 'contact' && !AMOUNT.test(details)) return { kind: 'not_published', asOf, url, source, notes: details || null }
  const text = details || (model === 'free' ? 'Free.' : '')
  if (!text) return { kind: 'not_published', asOf, url, source, notes: null }
  return { kind: 'dated', asOf, text, url, source }
}
