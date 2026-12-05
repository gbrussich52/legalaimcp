'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  FEATURED_DURATION_DAYS,
  FEATURED_PRICE_CENTS,
  featuredState,
  formatFeaturedPrice,
  isValidOptionalEmail,
  requestFeaturedCheckout,
} from '@/lib/featured-pricing'
import { FeaturedIncludesDetails } from './FeaturedIncludesDetails'

const PRICE_LABEL = formatFeaturedPrice(FEATURED_PRICE_CENTS)

/**
 * Client CTA: POST listing id/slug (and optional customer_email) to
 * /api/stripe/checkout and redirect to Stripe Checkout.
 */
export function FeatureListingCTA({
  listingId,
  slug,
  listingName,
  alreadyFeatured,
  featuredUntil,
}: {
  listingId: string
  slug: string
  listingName?: string
  alreadyFeatured: boolean
  featuredUntil: string | null
}) {
  const [customerEmail, setCustomerEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const state = featuredState(alreadyFeatured, featuredUntil, new Date())

  async function startCheckout(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault()
    if (!isValidOptionalEmail(customerEmail)) {
      setError('Enter a valid email address or leave it blank.')
      return
    }
    setLoading(true)
    setError(null)
    const result = await requestFeaturedCheckout({
      listing_id: listingId,
      slug,
      customer_email: customerEmail,
    })
    if (!result.ok) {
      setError(result.error)
      setLoading(false)
      return
    }
    window.location.href = result.url
  }

  // Editorial picks have nothing to buy; show no button.
  if (state === 'editorial') return null

  if (state === 'paid-active') {
    return (
      <div className="rounded-lg border border-navy/20 bg-navy/5 px-5 py-4 mb-10">
        <p className="font-sans text-sm font-semibold text-navy">
          Sponsored through {new Date(featuredUntil as string).toLocaleDateString()}
        </p>
        <p className="font-body text-xs text-charcoal/75 mt-1">
          Sponsored placement — sort boost + Sponsored badge. Renew from this page after it expires.
        </p>
      </div>
    )
  }

  const targetLabel = listingName ?? 'this listing'
  const emailInputId = `feature-email-${slug}`

  return (
    <div className="rounded-lg border border-gold/40 bg-gold/5 px-5 py-5 mb-10 space-y-4">
      <div className="space-y-1.5">
        <p className="font-sans text-sm font-semibold text-navy">
          Feature {targetLabel} — {PRICE_LABEL} / {FEATURED_DURATION_DAYS} days
        </p>
        <p className="font-body text-xs text-charcoal/80 leading-relaxed">
          Top of /servers, top of its category page, and the homepage Featured grid,
          with a Sponsored badge. MCP search stays free.{' '}
          <Link href="/pricing" className="text-gold-text font-medium hover:underline">
            Details
          </Link>
        </p>
        <p className="font-body text-xs text-charcoal/75">
          One-time {PRICE_LABEL} · No auto-renewal · Stripe PDF invoice included · Live within ~5 min
        </p>
      </div>

      <form
        noValidate
        onSubmit={startCheckout}
        className="flex flex-col sm:flex-row sm:items-end gap-3"
      >
        <div className="flex-1 min-w-0">
          <label
            htmlFor={emailInputId}
            className="block font-sans text-xs font-medium text-charcoal/80 mb-1"
          >
            Work email for Stripe receipt (optional)
          </label>
          <input
            id={emailInputId}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={customerEmail}
            onChange={(e) => {
              setCustomerEmail(e.target.value)
              if (error) setError(null)
            }}
            placeholder="you@company.com"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-body text-sm text-navy placeholder:text-charcoal/45 focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="btn-primary shrink-0 text-center disabled:opacity-60"
        >
          {loading ? 'Starting checkout…' : `Feature ${targetLabel} — ${PRICE_LABEL}`}
        </button>
      </form>

      {error && (
        <p className="text-sm text-red-600 font-body" role="alert">
          {error}
        </p>
      )}

      <FeaturedIncludesDetails slug={slug} />
    </div>
  )
}
