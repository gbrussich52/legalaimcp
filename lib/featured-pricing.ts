/**
 * Featured placement pricing (client-safe — no Stripe SDK).
 * Peer-undercut: market peers often charge ~$99 / 30 days.
 */
export const FEATURED_PRICE_CENTS = 6900
export const FEATURED_DURATION_DAYS = 30
export const FEATURED_CONTACT_EMAIL = 'hello@legalaimcp.com'

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Light client-side email check used only when the optional checkout email field
 * is non-empty. Blank or whitespace-only input is always accepted.
 */
export function isValidOptionalEmail(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return true
  return trimmed.length <= 254 && SIMPLE_EMAIL_RE.test(trimmed)
}

/**
 * Build a mailto link for invoice or multi-month Featured questions, pre-filled
 * with the listing slug when available.
 */
export function featuredInquiryMailto(slug?: string): string {
  const cleanSlug = slug?.trim()
  const subject = cleanSlug
    ? `Featured listing question (${cleanSlug})`
    : 'Featured listing question'
  return `mailto:${FEATURED_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`
}

// Claude Sonnet 5.5, 2026-11-22: one place that says what a listing's placement is, so the buy
// button and the checkout route agree. Editorial = featured with no end date; paying on one
// would stamp an end date and the expiry cron would then remove a placement that had none.
export type FeaturedState = 'editorial' | 'paid-active' | 'none'

export function featuredState(
  featured: boolean | null | undefined,
  featuredUntil: string | null | undefined,
  now: Date,
): FeaturedState {
  if (!featured) return 'none'
  if (featuredUntil == null) return 'editorial'
  return new Date(featuredUntil).getTime() > now.getTime() ? 'paid-active' : 'none'
}

export function formatFeaturedPrice(cents: number = FEATURED_PRICE_CENTS): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`
}

export interface PickerListing {
  id: string
  slug: string
  name: string
}

/**
 * Exclude editorial picks and active paid placements so the /pricing picker
 * agrees with /api/stripe/checkout and never offers a 409-bound listing.
 */
export function filterEligibleFeaturedListings<
  T extends { featured?: boolean | null; featured_until?: string | null },
>(listings: readonly T[], now: Date = new Date()): T[] {
  return listings.filter((l) => featuredState(l.featured, l.featured_until, now) === 'none')
}

export function filterPickerListings(
  listings: readonly PickerListing[],
  query: string,
): PickerListing[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return [...listings]
  return listings.filter(
    (l) => l.name.toLowerCase().includes(needle) || l.slug.toLowerCase().includes(needle),
  )
}

export type CheckoutRequestResult =
  | { ok: true; url: string }
  | { ok: false; error: string }

/**
 * Shared client helper to start a Featured Stripe Checkout Session.
 * Used by /pricing picker, /servers/[slug] CTA, and /featured/cancel resume.
 */
export async function requestFeaturedCheckout(
  payload: { listing_id?: string; slug?: string; customer_email?: string },
  fetcher: typeof fetch = fetch,
): Promise<CheckoutRequestResult> {
  const body: { listing_id?: string; slug?: string; customer_email?: string } = {}
  if (payload.listing_id !== undefined) body.listing_id = payload.listing_id
  if (payload.slug !== undefined) body.slug = payload.slug
  const trimmedEmail = payload.customer_email?.trim()
  if (trimmedEmail) body.customer_email = trimmedEmail

  try {
    const res = await fetcher('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = (await res.json().catch(() => ({}))) as {
      url?: string
      error?: string
    }
    if (!res.ok || !data.url) {
      return {
        ok: false,
        error:
          data.error ||
          (res.status === 503
            ? 'Featured checkout is not configured yet.'
            : 'Could not start checkout.'),
      }
    }
    return { ok: true, url: data.url }
  } catch {
    return { ok: false, error: 'Network error starting checkout.' }
  }
}
