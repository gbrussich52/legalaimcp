import { PRICING_NOT_PUBLISHED, formatAsOf, httpsUrl, pricingFor, type PricingCheck } from '@/lib/pricing'

// Claude Opus 5.5, 2026-12-16: the "Pricing and access" box with a dated line. A reviewed listing says "Pricing as of
// <date>: <price>, per <source>" or, when the vendor publishes no price, PRICING_NOT_PUBLISHED with the date we
// checked, followed by the reviewed notes (a demo or trial, for example). A listing with no review keeps its own pricing notes with no date, because we have not checked them.
// Stored text is rendered as text, and only https URLs become links.

const box = 'mb-8 rounded-xl border border-slate-200 p-5'
const line = 'font-body text-sm text-charcoal/80 mt-2'
const link = 'text-gold-text underline break-words'

export function PricingAccess({ slug, fallback, checks }: { slug: string; fallback: string | null; checks?: Record<string, PricingCheck> }) {
  const p = pricingFor(slug, checks)
  const date = p ? formatAsOf(p.asOf) : null
  if (!p || !date) {
    if (!fallback) return null
    return (
      <section className={box} aria-labelledby="pricing-access-heading">
        <h2 id="pricing-access-heading" className="font-sans font-semibold text-navy">Pricing and access</h2>
        <p className={line}>{fallback}</p>
      </section>
    )
  }
  const href = httpsUrl(p.url)
  const where = p.source ? (href ? <a href={href} target="_blank" rel="noopener noreferrer" className={link}>{p.source}</a> : p.source) : null
  return (
    <section className={box} aria-labelledby="pricing-access-heading">
      <h2 id="pricing-access-heading" className="font-sans font-semibold text-navy">Pricing and access</h2>
      {p.kind === 'dated' ? (
        <p className={line}>
          Pricing as of <time dateTime={p.asOf}>{date}</time>: {p.text}{where ? <>{' '}per {where}.</> : null}
        </p>
      ) : (
        <>
          <p className={line}>{PRICING_NOT_PUBLISHED}</p>
          {p.notes && <p className={line}>{p.notes}</p>}
          <p className="font-body text-xs text-charcoal/70 mt-1">Checked <time dateTime={p.asOf}>{date}</time>{where ? <> on {where}</> : null}.</p>
        </>
      )}
    </section>
  )
}
