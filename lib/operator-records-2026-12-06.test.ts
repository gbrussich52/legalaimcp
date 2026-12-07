// Claude Sonnet 5.5, 2026-12-06: pins the 14 operator records added from the 2026-12-06 register lookups, the third state
// (could_not_check), and that every listing except the owner's now says something other than "not yet looked".
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { CheckThisYourself } from '../app/components/CatalogSources'
import { getVerificationSource } from './verification'
import reviews from './catalog-reviews.json'

type Op = { status: string; name?: string; register?: string; url?: string; note?: string; checked_at?: string; formed?: string }
type Rev = { slug: string; claims: Record<string, unknown>; operator?: Op }
const all = reviews.reviews as Rev[]
const bySlug = (s: string) => all.find((r) => r.slug === s)!
const page = (s: string) => {
  const r = bySlug(s)
  const h = renderToStaticMarkup(createElement(CheckThisYourself, { name: s, source: getVerificationSource({ ...r.claims, slug: s }) }))
  return h.replace(/<\/(p|li|h\d|div|code|section)>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
}
const FOUND: Record<string, string> = {
  'billing-ai-checkbox': 'CHECKBOX SOFTWARE INC', smokeball: 'SMOKEBALL INC', 'supabase-legal-mcp': 'SUPABASE, INC.', timesolv: 'PROFITSOLV PURCHASER, INC',
  luminance: 'LUMINANCE TECHNOLOGIES LTD', 'german-law-mcp': 'Ansvar Systems AB',
}
const COULD_NOT_CHECK = ['composio-legal-toolkit', 'invoice-my-clients-mcp', 'gavel', 'diligent-compliance', 'smith-ai', 'cerebra-legal-server', 'kira-systems']
const NOT_FOUND = ['lawdroid']

describe('operator records from 2026-12-06', () => {
  it('found: exact register name, link, and the date', () => {
    for (const [s, name] of Object.entries(FOUND)) {
      const o = bySlug(s).operator!
      expect(o.name, s).toBe(name)
      expect(o.url, s).toMatch(/^https:\/\//)
      expect(o.checked_at, s).toBe('2026-12-06')
      expect(page(s), s).toContain(`${name}, listed in ${o.register} as `)
      expect(page(s), s).toMatch(/Checked 2026-12-06\./)
    }
    expect(bySlug('luminance').operator!.formed).toBe('2015-11-05')
  })
  it('each found record names the second fact that ties it to the vendor', () => {
    expect(bySlug('billing-ai-checkbox').operator!.status).toContain('Delaware')
    expect(bySlug('smokeball').operator!.status).toContain('Ste 1450')
    expect(bySlug('supabase-legal-mcp').operator!.status).toContain('3500 S Dupont Hwy')
    expect(bySlug('timesolv').operator!.status).toContain('1555 Palm Beach Lakes Blvd')
    expect(bySlug('luminance').operator!.status).toContain('20 Station Road')
    // Claude Fable 5.2, 2026-12-06: tax numbers stay off the site; the record says "matched", never the number.
    expect(bySlug('german-law-mcp').operator!.status).toContain('valid VAT registration')
    expect(JSON.stringify(reviews)).not.toMatch(/taxpayer_number|SE\d{12}/)
  })
  it('german-law-mcp says plainly that VIES is a VAT register, not the Swedish company register', () => {
    expect(page('german-law-mcp')).toContain('a European Commission VAT register, not the Swedish company register')
  })
  it('could not check: says so in the fixed words, then the note with what was tried and why', () => {
    for (const s of COULD_NOT_CHECK) {
      const o = bySlug(s).operator!
      expect(o.status, s).toBe('could_not_check')
      expect(o.note, s).toMatch(/2026-12-0[56]/)
      expect(page(s), s).toContain(`We could not check a company register for this operator. ${o.note}`)
      expect(page(s), s).not.toContain('We did not find the operator')
      expect(page(s), s).not.toContain('We have not yet looked')
    }
  })
  it('not found: only where a register that should list the entity was searched', () => {
    for (const s of NOT_FOUND) {
      const o = bySlug(s).operator!
      expect(o.status, s).toBe('not_found')
      expect(o.note, s).toContain('OrgBook')
      expect(page(s), s).toContain(`We did not find the operator in a public company register. ${o.note}`)
    }
  })
  it('never prints a negative status for a same-name entry that nothing ties to the vendor', () => {
    for (const s of ['smith-ai', 'diligent-compliance']) {
      expect(page(s), s).not.toMatch(/delinquent|dissolved|struck off|revoked|forfeited|not in good standing/i)
    }
  })
  it('the notes stay short enough for the admission gate (500 characters) and use plain words', () => {
    for (const s of [...COULD_NOT_CHECK, ...NOT_FOUND]) {
      const o = bySlug(s).operator!
      expect(o.note!.length, s).toBeLessThanOrEqual(500)
    }
    for (const s of [...Object.keys(FOUND), ...COULD_NOT_CHECK, ...NOT_FOUND]) {
      expect(JSON.stringify(bySlug(s).operator), s).not.toMatch(/—|\s--\s|delve|leverage|seamless|robust|unlock|elevate|streamline|moreover|furthermore/i)
    }
  })
  // Claude Fable 5.2, 2026-12-06: the owner listing has a record now, so no listing says "not yet looked".
  it('no listing still says "not yet looked"', () => {
    for (const r of all) {
      expect(r.operator, r.slug).toBeDefined()
      expect(page(r.slug), r.slug).not.toContain('We have not yet looked')
    }
  })
  it('puts operator after claims and listing_sha256', () => {
    for (const s of [...Object.keys(FOUND), ...COULD_NOT_CHECK, ...NOT_FOUND]) {
      const keys = Object.keys(bySlug(s))
      expect(keys.indexOf('operator'), s).toBeGreaterThan(keys.indexOf('claims'))
      expect(keys.indexOf('operator'), s).toBeGreaterThan(keys.indexOf('listing_sha256'))
    }
  })
})
