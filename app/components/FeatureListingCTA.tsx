'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  FEATURED_DURATION_DAYS,
  FEATURED_PRICE_CENTS,
  featuredState,
  formatFeaturedPrice,
  requestFeaturedCheckout,
} from '@/lib/featured-pricing'

const PRICE_LABEL = formatFeaturedPrice(FEATURED_PRICE_CENTS)

/**
 * Client CTA: POST listing id/slug to /api/stripe/checkout and redirect to
 * Stripe Checkout. Surfaces a clear error when Stripe env is not configured.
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
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const state = featuredState(alreadyFeatured, featuredUntil, new Date())

  async function startCheckout() {
    setLoading(true)
    setError(null)
    const result = await requestFeaturedCheckout({ listing_id: listingId, slug })
    if (!result.ok) {
      setError(result.error)
      setLoading(false)
      return
    }
    window.location.href = result.url
  }

  // Claude Sonnet 5.5, 2026-11-22: editorial picks have nothing to buy; show no button.
  if (state === 'editorial') return null

  if (state === 'paid-active') {
    return (
      <div className="rounded-lg border border-navy/20 bg-navy/5 px-5 py-4 mb-10">
        <p className="font-sans text-sm font-semibold text-navy">
          {/* Claude Sonnet 5.5, 2026-11-23: the badge for a paid placement is "Sponsored", so the heading says the same. */}
          Sponsored through {new Date(featuredUntil as string).toLocaleDateString()}
        </p>
        <p className="font-body text-xs text-charcoal/75 mt-1">
          Sponsored placement — sort boost + Sponsored badge. Renew from this page after it expires.
        </p>
      </div>
    )
  }

  const targetLabel = listingName ?? 'this listing'

  return (
    <div className="rounded-lg border border-gold/40 bg-gold/5 px-5 py-5 mb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
          <p className="font-body text-xs text-charcoal/75">
            Questions?{' '}
            <a href="mailto:hello@legalaimcp.com" className="text-gold-text hover:underline">
              hello@legalaimcp.com
            </a>
          </p>
        </div>
        <button
          type="button"
          onClick={startCheckout}
          disabled={loading}
          className="btn-primary shrink-0 text-center disabled:opacity-60"
        >
          {loading ? 'Starting checkout…' : `Feature ${targetLabel} — ${PRICE_LABEL}`}
        </button>
      </div>
      {error && (
        <p className="mt-3 text-sm text-red-600 font-body" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
