import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PricingCheckoutPicker } from '@/app/components/PricingCheckoutPicker'
import { FeatureListingCTA } from '@/app/components/FeatureListingCTA'
import FeaturedCancelPage, { metadata as cancelMetadata } from '@/app/featured/cancel/page'
import PricingPage, { revalidate as pricingRevalidate } from '@/app/pricing/page'

describe('PricingCheckoutPicker', () => {
  it('renders searchable listing picker, trust cluster, and submit link when eligible listings exist', () => {
    const html = renderToStaticMarkup(
      createElement(PricingCheckoutPicker, {
        listings: [
          { id: '1', slug: 'acme-mcp', name: 'Acme Legal' },
          { id: '2', slug: 'beta-mcp', name: 'Beta Law' },
        ],
      }),
    )
    expect(html).toContain('id="pricing-listing-search"')
    expect(html).toContain('id="pricing-listing-select"')
    expect(html).toContain('id="pricing-customer-email"')
    expect(html).toContain('type="email"')
    expect(html).toContain('Work email for Stripe receipt (optional)')
    expect(html).toContain('See what Featured includes')
    expect(html).toContain('Acme Legal')
    expect(html).toContain('Beta Law')
    expect(html).toContain('One-time $69')
    expect(html).toContain('No auto-renewal')
    expect(html).toContain('Stripe PDF invoice included')
    expect(html).toContain('Live within ~5 min')
    expect(html).toContain('mailto:hello@legalaimcp.com?subject=Featured%20listing%20question')
    expect(html).toContain('href="/submit"')
    expect(html).toContain('Submit your tool free')
    expect(html).not.toContain('Featured badge')
  })

  it('auto-selects a single eligible listing so the CTA names it directly and pre-fills mailto slug', () => {
    const html = renderToStaticMarkup(
      createElement(PricingCheckoutPicker, {
        listings: [{ id: '1', slug: 'acme-mcp', name: 'Acme Legal' }],
      }),
    )
    expect(html).toContain('Feature Acme Legal — $69')
    expect(html).toContain('mailto:hello@legalaimcp.com?subject=Featured%20listing%20question%20(acme-mcp)')
  })

  it('falls back cleanly to /servers when no eligible listings are passed', () => {
    const html = renderToStaticMarkup(createElement(PricingCheckoutPicker, { listings: [] }))
    expect(html).toContain('href="/servers"')
    expect(html).toContain('Pick a published listing')
    expect(html).toContain('href="/submit"')
  })
})

describe('PricingPage', () => {
  it('exports 300s revalidate and renders gracefully when supabase is unavailable', async () => {
    expect(pricingRevalidate).toBe(300)
    const element = await PricingPage()
    const html = renderToStaticMarkup(element)
    expect(html).toContain('$69')
    expect(html).toContain('Sponsored badge')
    expect(html).toContain('href="/submit"')
    expect(html).toContain('Questions vendors ask')
  })
})

describe('FeatureListingCTA', () => {
  it('shows concrete placements, Sponsored badge, B2B trust cluster, contact email, and named CTA button', () => {
    const html = renderToStaticMarkup(
      createElement(FeatureListingCTA, {
        listingId: 'l1',
        slug: 'acme',
        listingName: 'Acme Legal',
        alreadyFeatured: false,
        featuredUntil: null,
      }),
    )
    expect(html).toContain('Top of /servers, top of its category page, and the homepage Featured grid')
    expect(html).toContain('Sponsored badge')
    expect(html).not.toContain('Featured badge')
    expect(html).toContain('One-time $69 · No auto-renewal · Stripe PDF invoice included · Live within ~5 min')
    expect(html).toContain('id="feature-email-acme"')
    expect(html).toContain('type="email"')
    expect(html).toContain('Work email for Stripe receipt (optional)')
    expect(html).toContain('See what Featured includes')
    expect(html).toContain('mailto:hello@legalaimcp.com?subject=Featured%20listing%20question%20(acme)')
    expect(html).toContain('Feature Acme Legal — $69')
  })

  it('works when listingName is omitted for backwards compatibility', () => {
    const html = renderToStaticMarkup(
      createElement(FeatureListingCTA, {
        listingId: 'l1',
        slug: 'acme',
        alreadyFeatured: false,
        featuredUntil: null,
      }),
    )
    expect(html).toContain('Feature this listing — $69')
  })

  it('renders nothing for editorial picks and shows Sponsored notice for active paid placements', () => {
    const editorialHtml = renderToStaticMarkup(
      createElement(FeatureListingCTA, {
        listingId: 'l1',
        slug: 'acme',
        alreadyFeatured: true,
        featuredUntil: null,
      }),
    )
    expect(editorialHtml).toBe('')

    const activePaidHtml = renderToStaticMarkup(
      createElement(FeatureListingCTA, {
        listingId: 'l1',
        slug: 'acme',
        alreadyFeatured: true,
        featuredUntil: '2099-01-01T00:00:00Z',
      }),
    )
    expect(activePaidHtml).toContain('Sponsored through')
    expect(activePaidHtml).not.toContain('Feature this listing — $69')
  })
})

describe('FeaturedCancelPage', () => {
  it('keeps noindex robots and canonical metadata intact', () => {
    expect(cancelMetadata.robots).toEqual({ index: false, follow: false })
    expect(cancelMetadata.alternates?.canonical).toBe('https://legalaimcp.com/featured/cancel')
  })

  it('renders Resume $69 Checkout above Back to listing and the 3-bullet objection block when slug is present', async () => {
    const element = await FeaturedCancelPage({
      searchParams: Promise.resolve({ slug: 'acme-mcp' }),
    })
    const html = renderToStaticMarkup(element)
    const resumeIdx = html.indexOf('Resume $69 Checkout')
    const backIdx = html.indexOf('Back to listing')
    expect(resumeIdx).toBeGreaterThan(-1)
    expect(backIdx).toBeGreaterThan(resumeIdx)
    expect(html).toContain('href="/servers/acme-mcp"')
    expect(html).toContain('One-time payment:')
    expect(html).toContain('$69 for 30 days')
    expect(html).toContain('Expense-ready invoice:')
    expect(html).toContain('PDF invoice/receipt')
    expect(html).toContain('mailto:hello@legalaimcp.com')
  })

  it('omits Resume Checkout button when slug is missing or whitespace', async () => {
    const element = await FeaturedCancelPage({
      searchParams: Promise.resolve({ slug: '   ' }),
    })
    const html = renderToStaticMarkup(element)
    expect(html).not.toContain('Resume $69 Checkout')
    expect(html).toContain('See Featured pricing')
    expect(html).toContain('One-time payment:')
  })
})
