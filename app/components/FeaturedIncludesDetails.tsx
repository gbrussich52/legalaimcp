import {
  FEATURED_CONTACT_EMAIL,
  FEATURED_DURATION_DAYS,
  FEATURED_PRICE_CENTS,
  featuredInquiryMailto,
  formatFeaturedPrice,
} from '@/lib/featured-pricing'

const PRICE_LABEL = formatFeaturedPrice(FEATURED_PRICE_CENTS)

/**
 * Compact zero-JS collapsible breakdown of factual Featured placements and billing
 * details, shared by /servers/[slug] CTA and /pricing checkout picker.
 */
export function FeaturedIncludesDetails({ slug }: { slug?: string }) {
  return (
    <details className="group rounded-lg border border-gold/30 bg-white/75 px-3.5 py-2.5 text-left">
      <summary className="cursor-pointer select-none font-sans text-xs font-semibold text-navy list-none flex items-center justify-between gap-2">
        <span>See what Featured includes</span>
        <span
          aria-hidden="true"
          className="text-gold-text text-sm leading-none group-open:rotate-45 motion-safe:transition-transform"
        >
          +
        </span>
      </summary>
      <ul className="mt-2.5 space-y-1.5 border-t border-gold/20 pt-2.5 font-body text-xs text-charcoal/80 leading-relaxed">
        <li>Top of /servers directory results</li>
        <li>Top of its category page</li>
        <li>Homepage Featured grid</li>
        <li>Sponsored badge on your listing card and detail page</li>
        <li>
          One-time {PRICE_LABEL} for {FEATURED_DURATION_DAYS} days with no auto-renewal
        </li>
        <li>Stripe PDF invoice emailed automatically after payment</li>
        <li>
          Need a custom invoice or multi-month booking?{' '}
          <a
            href={featuredInquiryMailto(slug)}
            className="text-gold-text font-medium hover:underline"
          >
            Email {FEATURED_CONTACT_EMAIL}
          </a>
        </li>
      </ul>
    </details>
  )
}
