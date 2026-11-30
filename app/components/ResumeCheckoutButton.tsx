'use client'

import { useState } from 'react'
import {
  FEATURED_PRICE_CENTS,
  formatFeaturedPrice,
  requestFeaturedCheckout,
} from '@/lib/featured-pricing'

const PRICE_LABEL = formatFeaturedPrice(FEATURED_PRICE_CENTS)

/**
 * 1-click checkout recovery button for /featured/cancel when ?slug=... is present.
 */
export function ResumeCheckoutButton({ slug }: { slug: string }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleResume() {
    setLoading(true)
    setError(null)
    const result = await requestFeaturedCheckout({ slug })
    if (!result.ok) {
      setError(result.error)
      setLoading(false)
      return
    }
    window.location.href = result.url
  }

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={handleResume}
        disabled={loading}
        className="btn-primary disabled:opacity-60"
      >
        {loading ? 'Starting checkout…' : `Resume ${PRICE_LABEL} Checkout`}
      </button>
      {error && (
        <p className="mt-3 text-sm text-red-600 font-body" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
