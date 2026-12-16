// Claude Opus 5.5, 2026-12-16: pins the dated pricing line on every reviewed listing and the renamed verification
// heading. Written before the code (eval gate): Giani asked for "as of" pricing when a price is known, a clean line
// when it is not, and a more professional name than "Check this yourself". Several cases try to break it on purpose:
// a contact listing whose notes carry no price, a hostile URL, a recheck that found the price gone, and coverage of
// every reviewed listing.
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import reviews from './catalog-reviews.json'
import { pricingFor, formatAsOf, quotesOnPage, reviewedPriceQuotes, PRICING_NOT_PUBLISHED, type PricingCheck } from './pricing'
import { PricingAccess } from '../app/components/PricingAccess'
import { CheckThisYourself } from '../app/components/CatalogSources'
import { getVerificationSource } from './verification'

const text = (h: string) => h.replace(/<\/(p|li|h\d|div|section)>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const render = (slug: string, checks?: Record<string, PricingCheck>) => renderToStaticMarkup(createElement(PricingAccess, { slug, fallback: null, checks }))
const all = reviews.reviews as { slug: string; reviewed_at: string; claims: { pricing_model: string; pricing_details: string | null } }[]

describe('dated pricing line', () => {
  it('dates a published price by the review and names the page it came from', () => {
    const p = pricingFor('lexery')!
    expect(p.kind).toBe('dated')
    expect(p.asOf).toBe('2026-11-22')
    expect(p.url).toBe('https://lexery.com.ua/pricing')
    const t = text(render('lexery'))
    expect(t).toContain('Pricing as of November 22, 2026: Plans from $15 a month.')
    expect(t).toContain('per lexery.com.ua')
  })
  it('says pricing is not published for a contact listing whose notes give no price', () => {
    for (const slug of ['telewizard', 'smith-ai', 'concord-contract-intelligence', 'esgenix']) {
      expect(pricingFor(slug)!.kind).toBe('not_published')
      const t = text(render(slug))
      expect(t).toContain(PRICING_NOT_PUBLISHED)
      expect(t).not.toContain('Pricing as of')
    }
    expect(PRICING_NOT_PUBLISHED).toBe('Pricing not published. Contact the vendor for a quote.')
  })
  it('keeps a contact listing dated when its notes do give a price', () => {
    expect(pricingFor('precision-ai-os')!.kind).toBe('dated')
  })
  it('names a GitHub source by its repository, not raw.githubusercontent.com', () => {
    const t = text(render('pdf-reader-mcp'))
    expect(t).toContain('per github.com/SylphxAI/anymd')
    expect(t).not.toContain('raw.githubusercontent.com')
  })
  it('gives every reviewed listing a dated line or the not published line', () => {
    const missing = all.filter((r) => pricingFor(r.slug) === null).map((r) => r.slug)
    expect(missing).toEqual([])
  })
  it('renders nothing new for a listing with no review, and keeps its own notes', () => {
    expect(pricingFor('no-such-listing')).toBeNull()
    expect(renderToStaticMarkup(createElement(PricingAccess, { slug: 'no-such-listing', fallback: null }))).toBe('')
    const kept = text(renderToStaticMarkup(createElement(PricingAccess, { slug: 'no-such-listing', fallback: 'Free for students.' })))
    expect(kept).toContain('Free for students.')
    expect(kept).not.toContain('Pricing as of')
  })
  it('moves the date forward when a recheck found the same price on the page', () => {
    const p = pricingFor('lexery', { lexery: { checked_at: '2026-12-20', url: 'https://lexery.com.ua/pricing', result: 'same' } })!
    expect(p.asOf).toBe('2026-12-20')
  })
  it('keeps the review date when a recheck found the price changed or could not load the page', () => {
    expect(pricingFor('lexery', { lexery: { checked_at: '2026-12-20', url: 'https://lexery.com.ua/pricing', result: 'changed' } })!.asOf).toBe('2026-11-22')
    expect(pricingFor('lexery', { lexery: { checked_at: '2026-12-20', url: 'https://lexery.com.ua/pricing', result: 'unreachable' } })!.asOf).toBe('2026-11-22')
  })
  it('ignores a recheck older than the review or for another page', () => {
    expect(pricingFor('lexery', { lexery: { checked_at: '2026-11-01', url: 'https://lexery.com.ua/pricing', result: 'same' } })!.asOf).toBe('2026-11-22')
    expect(pricingFor('lexery', { lexery: { checked_at: '2026-12-20', url: 'https://evil.example/pricing', result: 'same' } })!.asOf).toBe('2026-11-22')
  })
  it('never links a non-https source', () => {
    const html = render('lexery', { lexery: { checked_at: '2026-12-20', url: 'javascript:alert(1)', result: 'same' } })
    expect(html).not.toContain('javascript:')
    for (const r of all) expect(render(r.slug)).not.toMatch(/href="(?!https:\/\/)/)
  })
  it('formats dates in words and rejects a malformed one', () => {
    expect(formatAsOf('2026-12-01')).toBe('December 1, 2026')
    expect(formatAsOf('not a date')).toBeNull()
  })
})

describe('verification block heading', () => {
  it('is called How we checked this listing and shows the last checked date', () => {
    const t = text(renderToStaticMarkup(createElement(CheckThisYourself, { name: 'Captain.Legal', source: getVerificationSource({ slug: 'captainlegal', ...(all.find((r) => r.slug === 'captainlegal')!.claims as object) }) })))
    expect(t).toContain('How we checked this listing')
    expect(t).toMatch(/Last checked [A-Z][a-z]+ \d{1,2}, \d{4}/)
    expect(t).not.toContain('Check this yourself')
    // The site keeps "verified" for what it has shown; the heading must not use it.
    expect(t).not.toMatch(/verified/i)
  })
})

describe('pricing recheck', () => {
  it('keeps the last matching date when a page fails to load once, and drops it when the price changed', () => {
    const url = 'https://lexery.com.ua/pricing'
    expect(pricingFor('lexery', { lexery: { checked_at: '2026-12-27', url, result: 'unreachable', last_same: '2026-12-20' } })!.asOf).toBe('2026-12-20')
    expect(pricingFor('lexery', { lexery: { checked_at: '2026-12-27', url, result: 'changed', last_same: '2026-12-20' } })!.asOf).toBe('2026-11-22')
  })
  it('finds a reviewed quote through entities, non-breaking spaces and tags, and only the whole quote', () => {
    const { quotes } = reviewedPriceQuotes('lexery')!
    expect(quotesOnPage(quotes, '<p>Три плани від <b>$15</b>&nbsp;на&#160;місяць.</p>')).toBe(true)
    expect(quotesOnPage(quotes, '<p>Три плани від $19 на місяць.</p>')).toBe(false)
    expect(quotesOnPage(quotes, '<script>"Три плани від $15 на місяць."</script>')).toBe(false)
    expect(quotesOnPage([], 'anything')).toBe(false)
  })
})

describe('scripts/pricing-check.mjs', () => {
  const today = '2026-12-20'
  // A stand-in for safeFetch: only status and text are read.
  const page = (status: number, text: string) => (async () => ({ status, text })) as never
  it('reports same, changed and unreachable, and never throws on a failed fetch', async () => {
    const { checkOne } = await import('../scripts/pricing-check.mjs')
    const lib = await import('./pricing')
    expect((await checkOne('lexery', lib, today, page(200, 'Три плани від $15 на місяць.'))).result).toBe('same')
    expect((await checkOne('lexery', lib, today, page(200, 'Plans from $19'))).result).toBe('changed')
    expect((await checkOne('lexery', lib, today, page(404, ''))).result).toBe('unreachable')
    expect((await checkOne('lexery', lib, today, (async () => { throw new Error('refused') }) as never)).result).toBe('unreachable')
    expect((await checkOne('no-such', lib, today, page(200, ''))).result).toBe('no_quote')
  })
  it('carries the last matching date across a failed load, and clears it on a change', async () => {
    const { merge } = await import('../scripts/pricing-check.mjs')
    const url = 'https://lexery.com.ua/pricing'
    const a = merge({}, [{ slug: 'lexery', checked_at: '2026-12-20', url, result: 'same' }])
    const b = merge(a, [{ slug: 'lexery', checked_at: '2026-12-27', url, result: 'unreachable' }])
    expect(b.lexery).toEqual({ checked_at: '2026-12-27', url, result: 'unreachable', last_same: '2026-12-20' })
    const c = merge(b, [{ slug: 'lexery', checked_at: '2027-01-03', url, result: 'changed' }])
    expect(c.lexery.last_same).toBeUndefined()
  })
  it('lists a possible new price for a listing that publishes none, without writing it', async () => {
    const { lookForPrice } = await import('../scripts/pricing-check.mjs')
    const lib = await import('./pricing')
    const hit = await lookForPrice('telewizard', lib, page(200, '<p>Starter $49 per month</p>'))
    expect(hit).toEqual({ slug: 'telewizard', url: 'https://telewizard.ai/pricing' })
    expect(await lookForPrice('telewizard', lib, page(200, '<p>Pricing is quotation-based.</p>'))).toBeNull()
    expect(await lookForPrice('lexery', lib, page(200, '$1'))).toBeNull()
  })
})
