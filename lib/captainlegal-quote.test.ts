// Claude Sonnet 5.5, 2026-12-07: audit item 8b. The captainlegal terms quote was a sentence fragment. It is now the full sentence
// from https://www.captain.legal/us/terms.html (Article 1). This pins that the quote is a whole sentence. No network.
import { describe, it, expect } from 'vitest'
import records from './catalog-reviews.json'

describe('captainlegal terms quote', () => {
  const src = records.reviews.find(r => r.slug === 'captainlegal')!.sources.find(s => s.url.endsWith('/us/terms.html'))!
  it('is a full sentence, not a fragment', () => {
    expect(src.quote).toMatch(/^[A-Z]/)
    expect(src.quote).toMatch(/\.$/)
    expect(src.quote).toContain('the entire contractual relationship between Camines LLC')
  })
})
