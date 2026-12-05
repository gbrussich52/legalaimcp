import { describe, expect, it, vi } from 'vitest'
import {
  featuredInquiryMailto,
  featuredState,
  filterEligibleFeaturedListings,
  filterPickerListings,
  formatFeaturedPrice,
  isValidOptionalEmail,
  requestFeaturedCheckout,
} from './featured-pricing'

// Claude Sonnet 5.5, 2026-11-22: a payment must never replace an editorial pick that has no end date.
const now = new Date('2026-11-22T12:00:00Z')

describe('featuredState', () => {
  it('editorial pick: featured with no end date', () => {
    expect(featuredState(true, null, now)).toBe('editorial')
  })
  it('paid and still running', () => {
    expect(featuredState(true, '2026-12-01T00:00:00Z', now)).toBe('paid-active')
  })
  it('paid but past its end date can buy again', () => {
    expect(featuredState(true, '2026-11-01T00:00:00Z', now)).toBe('none')
  })
  it('not featured can buy', () => {
    expect(featuredState(false, null, now)).toBe('none')
    expect(featuredState(false, '2026-11-01T00:00:00Z', now)).toBe('none')
  })
})

describe('formatFeaturedPrice', () => {
  it('formats whole dollar amounts cleanly', () => {
    expect(formatFeaturedPrice(6900)).toBe('$69')
  })
  it('preserves cents when non-zero', () => {
    expect(formatFeaturedPrice(6950)).toBe('$69.50')
  })
})

describe('filterEligibleFeaturedListings', () => {
  it('excludes editorial picks and active paid placements while keeping unfeatured and expired listings', () => {
    const listings = [
      { id: '1', slug: 'editorial-tool', name: 'Editorial Tool', featured: true, featured_until: null },
      { id: '2', slug: 'active-paid', name: 'Active Paid', featured: true, featured_until: '2026-12-15T00:00:00Z' },
      { id: '3', slug: 'expired-paid', name: 'Expired Paid', featured: true, featured_until: '2026-11-01T00:00:00Z' },
      { id: '4', slug: 'plain-tool', name: 'Plain Tool', featured: false, featured_until: null },
    ]
    const eligible = filterEligibleFeaturedListings(listings, now)
    expect(eligible.map((l) => l.slug)).toEqual(['expired-paid', 'plain-tool'])
  })
})

describe('filterPickerListings', () => {
  const listings = [
    { id: '1', slug: 'clio-mcp', name: 'Clio' },
    { id: '2', slug: 'courtlistener-mcp', name: 'CourtListener' },
    { id: '3', slug: 'harvey-mcp', name: 'Harvey AI' },
  ]

  it('returns all listings when query is blank', () => {
    expect(filterPickerListings(listings, '   ')).toHaveLength(3)
  })

  it('matches case-insensitively on name or slug', () => {
    expect(filterPickerListings(listings, 'COURT').map((l) => l.slug)).toEqual(['courtlistener-mcp'])
    expect(filterPickerListings(listings, 'harvey-mcp').map((l) => l.slug)).toEqual(['harvey-mcp'])
  })
})

describe('requestFeaturedCheckout', () => {
  it('POSTs listing_id and slug and returns redirect url on 200', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ url: 'https://checkout.stripe.test/cs_1' }), { status: 200 }),
    )
    const result = await requestFeaturedCheckout({ listing_id: 'l1', slug: 'acme' }, fetcher)
    expect(result).toEqual({ ok: true, url: 'https://checkout.stripe.test/cs_1' })
    expect(fetcher).toHaveBeenCalledWith('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listing_id: 'l1', slug: 'acme' }),
    })
  })

  it('POSTs slug-only payload for cancel recovery resume', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ url: 'https://checkout.stripe.test/cs_resume' }), { status: 200 }),
    )
    const result = await requestFeaturedCheckout({ slug: 'acme' }, fetcher)
    expect(result).toEqual({ ok: true, url: 'https://checkout.stripe.test/cs_resume' })
    expect(fetcher).toHaveBeenCalledWith('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: 'acme' }),
    })
  })

  it('surfaces API error messages and 503 fallback cleanly', async () => {
    const conflict = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Already featured' }), { status: 409 }),
    )
    expect(await requestFeaturedCheckout({ slug: 'acme' }, conflict)).toEqual({
      ok: false,
      error: 'Already featured',
    })

    const unconfigured = vi.fn().mockResolvedValue(new Response('', { status: 503 }))
    expect(await requestFeaturedCheckout({ slug: 'acme' }, unconfigured)).toEqual({
      ok: false,
      error: 'Featured checkout is not configured yet.',
    })

    const offline = vi.fn().mockRejectedValue(new Error('network'))
    expect(await requestFeaturedCheckout({ slug: 'acme' }, offline)).toEqual({
      ok: false,
      error: 'Network error starting checkout.',
    })
  })

  it('includes trimmed customer_email only when non-empty', async () => {
    const fetcher = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ url: 'https://checkout.stripe.test/cs_email' }), { status: 200 }),
    )

    await requestFeaturedCheckout(
      { listing_id: 'l1', slug: 'acme', customer_email: '  ops@firm.com ' },
      fetcher,
    )
    expect(fetcher).toHaveBeenLastCalledWith('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listing_id: 'l1', slug: 'acme', customer_email: 'ops@firm.com' }),
    })

    await requestFeaturedCheckout(
      { listing_id: 'l1', slug: 'acme', customer_email: '   ' },
      fetcher,
    )
    expect(fetcher).toHaveBeenLastCalledWith('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listing_id: 'l1', slug: 'acme' }),
    })
  })
})

describe('isValidOptionalEmail', () => {
  it('allows empty or whitespace values and valid emails while rejecting malformed ones', () => {
    expect(isValidOptionalEmail('')).toBe(true)
    expect(isValidOptionalEmail('   ')).toBe(true)
    expect(isValidOptionalEmail('  partner@lawfirm.com ')).toBe(true)
    expect(isValidOptionalEmail('not-an-email')).toBe(false)
    expect(isValidOptionalEmail('missing@tld')).toBe(false)
    expect(isValidOptionalEmail(`${'a'.repeat(250)}@b.com`)).toBe(false)
  })
})

describe('featuredInquiryMailto', () => {
  it('pre-fills the tool slug when provided and falls back cleanly when omitted', () => {
    expect(featuredInquiryMailto('acme-mcp')).toBe(
      'mailto:hello@legalaimcp.com?subject=Featured%20listing%20question%20(acme-mcp)',
    )
    expect(featuredInquiryMailto()).toBe(
      'mailto:hello@legalaimcp.com?subject=Featured%20listing%20question',
    )
  })
})
