// Claude Sonnet 5.5, 2026-12-05: guards for the legit-directory batch: /contact, the register-lookup wording,
// privacy and terms dates, and the home page fallbacks.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import type { Metadata } from 'next'

const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8')
const flat = (h: string) => h.replace(/<\/(p|li|h\d|div|section)>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const BANNED = /—|\s--\s|delve|leverage|seamless|game-changer|tapestry|furthermore|moreover|robust|unlock|elevate|streamline/i

describe('/contact', () => {
  it('has a mailto link, the three sections, no promised turnaround and no banned words', async () => {
    const mod = (await import('../app/contact/page')) as { default: () => React.ReactElement; metadata: Metadata }
    const html = renderToStaticMarkup(createElement(mod.default))
    const text = flat(html)
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toContain('href="mailto:hello@legalaimcp.com"')
    for (const h of ['Report an error in a listing', 'Ask for a listing to be corrected or removed', 'Questions about a paid placement']) expect(text).toContain(h)
    expect(text).toContain('the listing URL')
    expect(text).toContain("We check the vendor's own page before we change anything")
    expect(text).not.toMatch(/within \d|hours|business days|24|48|same day|quickly|soon|reply by/i)
    expect(text).not.toMatch(BANNED)
    expect(mod.metadata.alternates?.canonical).toBe('https://legalaimcp.com/contact')
    expect(mod.metadata.openGraph?.url).toBe('https://legalaimcp.com/contact')
  })
  it('is in the footer, the sitemap (fixed date) and linked from /how-we-verify', () => {
    expect(read('app/components/Footer.tsx')).toContain("href: '/contact'")
    const sitemap = read('app/sitemap.ts')
    expect(sitemap).toContain('/contact')
    expect(sitemap).toMatch(/contact: '2026-12-05'/)
    expect(sitemap).not.toMatch(/lastModified: new Date\(\)/)
    expect(read('app/how-we-verify/page.tsx')).toContain('href="/contact"')
  })
})

describe('/how-we-verify register lookup', () => {
  it('says when the lookup began, that older listings are in progress, and that each page states whether it was done', async () => {
    const { default: Page } = (await import('../app/how-we-verify/page')) as { default: () => React.ReactElement }
    const text = flat(renderToStaticMarkup(createElement(Page)))
    expect(text).toContain('For listings added since November 23, 2026, we look for the operator in a public company register.')
    expect(text).toContain('Older listings are being worked through.')
    // Claude Sonnet 5.5, 2026-12-06: the three outcomes are named.
    expect(text).toContain('We record what we found, that we found nothing, or that we could not check.')
    expect(text).toContain('Each listing page says whether the lookup has been done.')
    expect(text).not.toMatch(BANNED)
  })
  it('the date matches the first operator lookup on file', () => {
    const reviews = JSON.parse(read('lib/catalog-reviews.json')).reviews as { operator?: { checked_at?: string } }[]
    const first = reviews.map((r) => r.operator?.checked_at).filter(Boolean).sort()[0]
    expect(first).toBe('2026-11-23')
  })
})

describe('privacy and terms', () => {
  it('privacy names the checklist email form, its fields and the new date', () => {
    const t = flat(read('app/privacy/page.tsx'))
    expect(t).toContain('Effective December 5, 2026')
    expect(t).toContain('Free checklist')
    expect(t).toContain('your email address, a short label for which form on our site you used, and the date and time')
    expect(t).not.toMatch(/—/)
  })
  it('terms carry the date of their last content change (duty to check added 2026-12-27), not the old launch date', () => {
    const t = read('app/terms/page.tsx')
    // Claude Opus 5.6, 2026-12-27: the date comes from lib/terms.ts now. Before: 'Effective December 5, 2026' typed in the page.
    expect(t).toContain('Effective {TERMS_EFFECTIVE}')
    expect(t).not.toContain('Effective December 5, 2026')
    expect(t).not.toContain('Effective September 19, 2026')
    expect(t).not.toContain('Effective November 23, 2026')
  })
  it('the sitemap dates match', () => {
    const s = read('app/sitemap.ts')
    expect(s).toMatch(/privacy: '2026-12-05'/)
    expect(s).toMatch(/terms: '2026-12-27'/)
  })
})

describe('home page fallbacks', () => {
  it('say the catalog did not load, not "coming soon"', () => {
    const p = read('app/page.tsx')
    expect(p).not.toMatch(/>\s*Coming soon|Categories coming soon/)
    expect(p.match(/The catalog could not be loaded just now\. Please try again in a minute\./g)).toHaveLength(2)
  })
})

// Claude Sonnet 5.5, 2026-12-05: owner approved the refund policy in chat on 2026-12-05.
describe('refund line', () => {
  const REFUND = 'If we remove the listing, or it fails our checks, during the 30 days, we refund the $69 in full. Otherwise there is no refund once the placement is live. Write to hello@legalaimcp.com.'
  const NEUTRAL = 'Payment does not change what we check or what a listing page says.'
  it('is on /pricing in the terms block and the FAQ, with the neutrality sentence', async () => {
    const src = read('app/pricing/page.tsx')
    expect(src).toContain('`' + REFUND.replace('$69', '${PRICE_DISPLAY}').replace('30 days', '${FEATURED_DURATION_DAYS} days') + '`')
    expect(src.match(/REFUND_LINE/g)!.length).toBeGreaterThanOrEqual(3) // defined once, used in the terms block and the FAQ
    expect(src).toContain(NEUTRAL)
    expect(src).toContain("q: 'Can I get a refund?'")
  })
  it('is in the paid placement text of /terms', () => {
    const t = flat(read('app/terms/page.tsx'))
    expect(t).toContain(REFUND.replace(' Write to hello@legalaimcp.com.', ''))
    expect(t).toMatch(/Write to\s*\{' '\}\s*hello@legalaimcp\.com/)
    expect(read('app/terms/page.tsx')).toContain('href="mailto:hello@legalaimcp.com"')
  })
  it('uses the same price as the code', async () => {
    const { FEATURED_PRICE_CENTS, FEATURED_DURATION_DAYS } = await import('./featured-pricing')
    expect(FEATURED_PRICE_CENTS).toBe(6900)
    expect(FEATURED_DURATION_DAYS).toBe(30)
  })
})
