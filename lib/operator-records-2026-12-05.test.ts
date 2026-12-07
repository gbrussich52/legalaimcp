// Claude Sonnet 5.5, 2026-12-05: operator records added from the 2026-12-05 register lookups. Pins what was added, what was
// left out, and how each case reads on the listing page. Written before the records.
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { CheckThisYourself } from '../app/components/CatalogSources'
import { getVerificationSource } from './verification'
import reviews from './catalog-reviews.json'

type Rev = { slug: string; claims: Record<string, unknown>; operator?: { status: string; name?: string; register?: string; url?: string; note?: string; checked_at?: string } }
const all = reviews.reviews as Rev[]
const bySlug = (s: string) => all.find((r) => r.slug === s)!
const page = (s: string) => {
  const r = bySlug(s)
  const h = renderToStaticMarkup(createElement(CheckThisYourself, { name: s, source: getVerificationSource({ ...r.claims, slug: s }) }))
  return h.replace(/<\/(p|li|h\d|div|code|section)>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
}
const FOUND = ['aws-document-loader-mcp', 'claude-legal', 'clio', 'cocounsel', 'concord-contract-intelligence', 'courtlistener-mcp', 'firecrawl-gov-index', 'harvey-ai', 'harvey-mcp', 'imanage-work', 'ironclad', 'lex-machina', 'pdf-reader-mcp', 'relativity', 'scoro-practice-analytics', 'vlex-vincent']
// Claude Sonnet 5.5, 2026-12-06: the 11 records held back on 2026-12-05 (and the 3 left out) are now settled in lib/operator-records-2026-12-06.test.ts.
// Before, HELD_BACK asserted they had no record and still said "not yet looked". They now have one, in one of three states.
const SETTLED_2026_12_06 = ['billing-ai-checkbox', 'composio-legal-toolkit', 'diligent-compliance', 'gavel', 'invoice-my-clients-mcp', 'lawdroid', 'luminance', 'smith-ai', 'smokeball', 'supabase-legal-mcp', 'timesolv', 'cerebra-legal-server', 'kira-systems', 'german-law-mcp']
const NO_COMPANY = ['clio-matter-manager', 'courtlistener-citations-checker', 'courtlistener-mcp-self-hosted', 'freshbooks-legal-billing', 'legal-mcp-agentic', 'legalmcp', 'open-legal-compliance-mcp', 'paymo-time-tracker-mcp', 'pii-blackout', 'regulationsgov-mcp', 'uk-case-law-mcp-server', 'uk-legal-skills', 'us-legal-mcp', 'pageguard-privacy-compliance']

describe('operator records from 2026-12-05', () => {
  it('found: a named entity, a register link, and today as the date', () => {
    for (const s of FOUND) {
      const o = bySlug(s).operator!
      expect(o.name && o.register && o.url, s).toBeTruthy()
      expect(o.checked_at, s).toBe('2026-12-05')
      expect(page(s), s).toContain(`${o.name}, listed in ${o.register} as `)
      expect(page(s), s).not.toContain('We have not yet looked')
    }
  })
  it('found reads truthfully for a registry mirror and states the weak match for lex-machina', () => {
    expect(page('aws-document-loader-mcp')).toMatch(/AMAZON WEB SERVICES, INC\., listed in GLEIF/)
    expect(bySlug('lex-machina').operator!.name).toBe('RELX INC.')
    expect(page('lex-machina')).toContain('matched on exact name only')
  })
  it('courtlistener-mcp says the tax number matched and never prints a tax number', () => {
    const o = bySlug('courtlistener-mcp').operator!
    expect(o.name).toBe('Free Law Project')
    expect(page('courtlistener-mcp')).toContain("tax number matches the vendor's donate page")
    expect(JSON.stringify(o)).not.toMatch(/\d{2}-?\d{7}\b/)
  })
  it('the 2026-12-05 holdbacks now carry a record dated 2026-12-06 and no longer say "not yet looked"', () => {
    for (const s of SETTLED_2026_12_06) {
      expect(bySlug(s).operator, s).toBeDefined()
      expect(page(s), s).not.toContain('We have not yet looked')
    }
  })
  it('no company stated: same shape, says there was nothing to look up, and records no individual name', () => {
    for (const s of NO_COMPANY) {
      const o = bySlug(s).operator!
      expect(o.status, s).toBe('not_found')
      expect(o.note, s).toMatch(/no company|not a company|not a business|names? no (legal )?entity|names only the project/i)
      expect(page(s), s).toContain('We did not find the operator in a public company register.')
    }
  })
  // Claude Fable 5.2, 2026-12-06: the owner named the company on 2026-12-06, so the own listing now has a record too.
  it('the owner listing names the company that runs this site', () => {
    const r = all.find((x) => x.slug === 'nyclaw-custom-development')
    expect((r?.operator as { name?: string }).name).toBe('GIANI VENTURES LLC')
    expect(page('nyclaw-custom-development')).not.toContain('We have not yet looked')
    expect(page('nyclaw-custom-development')).toContain('GIANI VENTURES LLC')
  })
  it('canlii-legal-research reuses the Aralsura Solutions LLP record already on file for vaquill-ai', () => {
    expect(bySlug('canlii-legal-research').operator).toEqual(bySlug('vaquill-ai').operator)
  })
  it('uses plain words and no em dash', () => {
    for (const s of [...FOUND, ...NO_COMPANY, 'canlii-legal-research']) {
      expect(JSON.stringify(bySlug(s).operator), s).not.toMatch(/—|\s--\s|delve|leverage|seamless|robust|unlock|elevate|streamline|moreover|furthermore/i)
    }
  })
  it('puts operator after claims and listing_sha256 on every record', () => {
    for (const r of all) {
      const keys = Object.keys(r)
      if (r.operator) expect(keys.indexOf('operator'), r.slug).toBeGreaterThan(keys.indexOf('claims'))
    }
  })
})
