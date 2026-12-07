// Claude Sonnet 5.5, 2026-12-07: audit item 6. 17 reviews were older than 30 days. On 2026-12-07 every recorded quote of those 17
// was found again on the vendor or maintainer page (fetched with curl, parsed with the gate's own normalize), so their dates and the
// two source hashes that had moved were refreshed. This pins that result. It reads no network.
import { describe, it, expect } from 'vitest'
import records from './catalog-reviews.json'

const REFRESHED = ['aws-document-loader-mcp', 'billing-ai-checkbox', 'canlii-legal-research', 'cerebra-legal-server', 'clio-matter-manager', 'courtlistener-citations-checker', 'courtlistener-mcp-self-hosted', 'diligent-compliance', 'freshbooks-legal-billing', 'german-law-mcp', 'lawdroid', 'legal-mcp-agentic', 'nyclaw-custom-development', 'pageguard-privacy-compliance', 'timesolv', 'us-legal-mcp']
// imanage-work is left as it was: every quote still matches, but lib/connections.ts ties its setup guide date to the review date
// (lib/connections.test.ts), and that guide was not re-read in full. See docs/changes/2026-12-07-audit-close.md item 6.
const LEFT_ALONE = ['imanage-work']
const bySlug = (slug: string) => records.reviews.find(r => r.slug === slug)!

describe('2026-12-07 review refresh', () => {
  it.each(REFRESHED)('%s carries the 2026-12-07 review date', (slug) => {
    expect(bySlug(slug).reviewed_at).toBe('2026-12-07')
  })
  it('only the left-alone review is older than 30 days on 2026-12-07', () => {
    const cutoff = Date.parse('2026-12-07T00:00:00Z') - 30 * 86400000
    expect(records.reviews.filter(r => Date.parse(`${r.reviewed_at}T00:00:00Z`) < cutoff).map(r => r.slug)).toEqual(LEFT_ALONE)
  })
  it('the one source hash that had moved was recomputed with the gate method', () => {
    expect(bySlug('nyclaw-custom-development').sources[0].sha256).toBe('4ad5b4acc69ac9a858f38f82a6c7efa0dd6d73390a4587a03bc6944c406e926c')
  })
})
