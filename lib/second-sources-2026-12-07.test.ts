// Claude Sonnet 5.5, 2026-12-07: audit item 7. 21 single-source listings gained a second source: a page on the same vendor site or
// the same repository, with one exact quote that backs a claim the listing already made. This pins that each has two sources on
// two different URLs (never the same page twice) and a quote of at least 15 characters. It reads no network.
import { describe, it, expect } from 'vitest'
import records from './catalog-reviews.json'
import { MAX_REVIEW_SOURCES } from './catalog-review'

const GAINED = ['aws-document-loader-mcp', 'canlii-legal-research', 'composio-legal-toolkit', 'diligent-compliance', 'german-law-mcp', 'harvey-ai', 'harvey-mcp', 'invoice-my-clients-mcp', 'lawdroid', 'legal-mcp-agentic', 'lex-machina', 'nyclaw-custom-development', 'open-legal-compliance-mcp', 'pageguard-privacy-compliance', 'paymo-time-tracker-mcp', 'regulationsgov-mcp', 'relativity', 'smith-ai', 'smokeball', 'timesolv', 'us-legal-mcp']

describe('second sources added 2026-12-07', () => {
  it.each(GAINED)('%s has a second source on a different page', (slug) => {
    const r = records.reviews.find(x => x.slug === slug)!
    expect(r.sources.length).toBeGreaterThanOrEqual(2)
    expect(r.sources.length).toBeLessThanOrEqual(MAX_REVIEW_SOURCES) // Claude Fable 5.2, 2026-12-27: was a bare 5
    expect(new Set(r.sources.map(s => s.url)).size).toBeGreaterThanOrEqual(2)
    for (const s of r.sources) expect(s.quote.length).toBeGreaterThanOrEqual(15)
  })
})
