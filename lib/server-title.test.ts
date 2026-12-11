// Claude Opus, 2026-11-12: guard server page title length.
// Claude, 2026-11-26: budget 55 with a shorter suffix tier (Ahrefs 11/26 "Title too long").
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { serverListingDescription, serverListingTitle, serverPageTitle, SERVER_TITLE_MAX } from './server-title'
import { DESC_MAX, DESC_MIN, fitTitle, TITLE_MAX } from './seo-meta'

const rendered = (t: ReturnType<typeof fitTitle>) => (typeof t === 'string' ? `${t} | LegalAIMCP` : t.absolute)

describe('serverPageTitle', () => {
  it('keeps the descriptive suffix for short names', () => {
    expect(serverPageTitle('Harvey MCP (beta)')).toBe('Harvey MCP (beta) — AI Tool for Law Firms')
  })
  it('uses the short suffix for mid-length names', () => {
    expect(serverPageTitle('DirectCase Legal Search')).toBe('DirectCase Legal Search — Legal AI Tool')
  })
  it('drops the suffix when even the short one would pass the budget', () => {
    expect(serverPageTitle('CourtListener Citation Validation MCP (community)')).toBe('CourtListener Citation Validation MCP (community)')
  })
  it('keeps the brand at the end for names up to 47 characters', () => {
    for (const name of ['Clio Manage', 'DirectCase Legal Search', 'Invoice My Clients MCP', 'CanLII MCP (Vaquill community)']) {
      const title = rendered(fitTitle(serverPageTitle(name)))
      expect(title.endsWith(' | LegalAIMCP'), title).toBe(true)
      expect(title.length).toBeLessThanOrEqual(SERVER_TITLE_MAX + 5)
    }
  })
})

describe('serverListingTitle & serverListingDescription', () => {
  const reviews = JSON.parse(readFileSync(new URL('./catalog-reviews.json', import.meta.url), 'utf8')).reviews as {
    slug: string
    claims: {
      name: string
      tagline: string
      category: string
      pricing_model: string
      mcp_repo_url: string | null
      tags: string[]
    }
  }[]

  it('produces crisp category/MCP titles and concrete descriptions for casedocker and firecrawl-gov-index', () => {
    const casedocker = reviews.find((r) => r.slug === 'casedocker')!.claims
    const cdTitle = rendered(fitTitle(serverListingTitle(casedocker)))
    const cdDesc = serverListingDescription(casedocker)
    expect(cdTitle).toBe('CaseDocker: Case Management AI & Pricing | LegalAIMCP')
    expect(cdDesc).toContain('CaseDocker:')
    expect(cdDesc.length).toBeGreaterThanOrEqual(DESC_MIN)
    expect(cdDesc.length).toBeLessThanOrEqual(DESC_MAX)

    const firecrawl = reviews.find((r) => r.slug === 'firecrawl-gov-index')!.claims
    const fcTitle = rendered(fitTitle(serverListingTitle(firecrawl)))
    const fcDesc = serverListingDescription(firecrawl)
    expect(fcTitle).toBe('Firecrawl Government & Legal Index: Free MCP | LegalAIMCP')
    expect(fcDesc).toContain('Firecrawl Government & Legal Index:')
    expect(fcDesc).toContain('Free MCP')
    expect(fcDesc.length).toBeGreaterThanOrEqual(DESC_MIN)
    expect(fcDesc.length).toBeLessThanOrEqual(DESC_MAX)
  })

  it('keeps every reviewed catalog listing within Google/Ahrefs title and description bounds', () => {
    expect(reviews.length).toBeGreaterThan(50)
    for (const r of reviews) {
      const title = rendered(fitTitle(serverListingTitle(r.claims)))
      const desc = serverListingDescription(r.claims)
      expect(title.length, `${r.slug}: ${title}`).toBeLessThanOrEqual(TITLE_MAX)
      expect(desc.length, `${r.slug}: ${desc}`).toBeGreaterThanOrEqual(DESC_MIN)
      expect(desc.length, `${r.slug}: ${desc}`).toBeLessThanOrEqual(DESC_MAX)
    }
  })
})
