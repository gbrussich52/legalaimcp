import type { Metadata } from 'next'
import Link from 'next/link'
import { SITE_URL } from '@/lib/constants'
import {
  FEATURED_DURATION_DAYS,
  FEATURED_PRICE_CENTS,
  formatFeaturedPrice,
} from '@/lib/featured-pricing'
import { ResumeCheckoutButton } from '../../components/ResumeCheckoutButton'
import { withSocial } from '@/lib/seo-meta'

const PRICE_DISPLAY = formatFeaturedPrice(FEATURED_PRICE_CENTS)

const baseMetadata: Metadata = {
  // Claude Opus, 2026-11-12: the layout template already appends "| LegalAIMCP"; the old title printed the brand twice.
  title: 'Featured Checkout Canceled',
  robots: { index: false, follow: false },
  alternates: { canonical: `${SITE_URL}/featured/cancel` },
}

export default async function FeaturedCancelPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>
}) {
  const { slug } = await searchParams
  const cleanSlug = slug?.trim() || undefined

  return (
    <main className="max-w-xl mx-auto px-4 py-20 text-center">
      <p className="font-sans text-xs font-bold uppercase tracking-widest text-charcoal/75 mb-2">
        Checkout canceled
      </p>
      <h1 className="font-display text-3xl font-bold text-navy mb-4">
        No charge was made
      </h1>
      <p className="font-body text-charcoal/75 leading-relaxed mb-8">
        You left Stripe Checkout before paying. Your listing is unchanged.
      </p>

      {cleanSlug ? (
        <div className="space-y-4">
          <ResumeCheckoutButton slug={cleanSlug} />
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href={`/servers/${cleanSlug}`}
              className="border border-slate-200 text-navy px-5 py-2.5 rounded-lg font-sans font-semibold hover:bg-slate-50"
            >
              Back to listing
            </Link>
            <Link
              href="/pricing"
              className="border border-slate-200 text-navy px-5 py-2.5 rounded-lg font-sans font-semibold hover:bg-slate-50"
            >
              Pricing
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/pricing" className="btn-primary">
            See Featured pricing
          </Link>
          <Link
            href="/servers"
            className="border border-slate-200 text-navy px-5 py-2.5 rounded-lg font-sans font-semibold hover:bg-slate-50"
          >
            Browse tools
          </Link>
        </div>
      )}

      <section
        aria-label="Before you go"
        className="mt-10 rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-left"
      >
        <ul className="space-y-3 font-body text-sm text-charcoal/80 leading-relaxed">
          <li>
            <strong className="font-sans text-navy">One-time payment:</strong>{' '}
            {PRICE_DISPLAY} for {FEATURED_DURATION_DAYS} days, no recurring
            subscription or surprise renewal.
          </li>
          <li>
            <strong className="font-sans text-navy">Expense-ready invoice:</strong>{' '}
            Stripe emails a PDF invoice/receipt automatically after payment.
          </li>
          <li>
            <strong className="font-sans text-navy">
              Need a custom invoice or have a question?
            </strong>{' '}
            Email{' '}
            <a
              href="mailto:hello@legalaimcp.com"
              className="text-gold-text font-medium hover:underline"
            >
              hello@legalaimcp.com
            </a>{' '}
            with your listing name.
          </li>
        </ul>
      </section>
    </main>
  )
}

// Claude Sonnet 5.5, 2026-11-16: og:url and og:image follow this page's own canonical (see withSocial).
export const metadata: Metadata = withSocial(baseMetadata)
