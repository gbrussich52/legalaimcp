// Claude Fable 5.2, 2026-12-02: Hallmark pass leftovers found in the preview check: sentence-case labels, no trailing arrow on links.
'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  FEATURED_PRICE_CENTS,
  filterPickerListings,
  formatFeaturedPrice,
  requestFeaturedCheckout,
  type PickerListing,
} from '@/lib/featured-pricing'

const PRICE_LABEL = formatFeaturedPrice(FEATURED_PRICE_CENTS)

/**
 * Direct 1-click checkout picker on /pricing so eligible published vendors
 * can select their tool and launch Stripe Checkout without leaving the page.
 */
export function PricingCheckoutPicker({
  listings,
}: {
  listings: readonly PickerListing[]
}) {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(
    () => filterPickerListings(listings, query),
    [listings, query],
  )

  // If the search narrows to a single eligible listing, select it automatically
  // so checkout is one click away. Otherwise preserve the user's pick if still visible.
  const activeListing = useMemo(() => {
    if (filtered.length === 1) return filtered[0]
    return filtered.find((l) => l.id === selectedId) ?? null
  }, [filtered, selectedId])

  async function handleCheckout() {
    if (!activeListing) return
    setLoading(true)
    setError(null)
    const result = await requestFeaturedCheckout({
      listing_id: activeListing.id,
      slug: activeListing.slug,
    })
    if (!result.ok) {
      setError(result.error)
      setLoading(false)
      return
    }
    window.location.href = result.url
  }

  return (
    <div className="space-y-4">
      {listings.length === 0 ? (
        <div>
          <Link href="/servers" className="btn-primary inline-flex">
            Pick a published listing
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pricing-listing-search"
                className="block font-sans text-xs font-semibold text-navy mb-1"
              >
                Find your listing
              </label>
              <input
                id="pricing-listing-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setError(null)
                }}
                placeholder="Search published tools by name…"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-body text-sm text-navy placeholder:text-charcoal/50 focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15"
              />
            </div>

            <div>
              <label
                htmlFor="pricing-listing-select"
                className="block font-sans text-xs font-semibold text-navy mb-1"
              >
                Published listing
              </label>
              <select
                id="pricing-listing-select"
                value={activeListing?.id ?? ''}
                onChange={(e) => {
                  setSelectedId(e.target.value)
                  setError(null)
                }}
                disabled={filtered.length === 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-body text-sm text-navy focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15 disabled:bg-slate-100 disabled:text-charcoal/60"
              >
                {filtered.length === 0 ? (
                  <option value="">No matching eligible listings</option>
                ) : (
                  <>
                    {filtered.length > 1 && (
                      <option value="">
                        Choose a published listing ({filtered.length} eligible)
                      </option>
                    )}
                    {filtered.map((listing) => (
                      <option key={listing.id} value={listing.id}>
                        {listing.name}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>

          {query.trim() !== '' && filtered.length === 0 && (
            <p className="font-body text-xs text-charcoal/75">
              No eligible published listings match &ldquo;{query.trim()}&rdquo;. Listings
              already featured or sponsored are hidden here.
            </p>
          )}

          <div className="pt-1">
            <button
              type="button"
              onClick={handleCheckout}
              disabled={loading || !activeListing}
              className="btn-primary w-full sm:w-auto text-center disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? 'Starting checkout…'
                : activeListing
                  ? `Feature ${activeListing.name} — ${PRICE_LABEL}`
                  : `Select a listing — ${PRICE_LABEL}`}
            </button>
          </div>

          {error && (
            <p className="text-sm text-red-600 font-body" role="alert">
              {error}
            </p>
          )}
        </div>
      )}

      <div className="pt-2 border-t border-gold/25 space-y-1.5 font-body text-xs text-charcoal/75">
        <p>
          One-time {PRICE_LABEL} · No auto-renewal · Stripe PDF invoice included · Live within ~5 min
        </p>
        <p>
          Not listed yet?{' '}
          <Link href="/submit" className="text-gold-text font-semibold hover:underline">
            Submit your tool free
          </Link>
        </p>
      </div>
    </div>
  )
}
