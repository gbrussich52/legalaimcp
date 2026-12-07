// Claude Sonnet 5.5, 2026-12-07: the site's own listing carried its "Operator's own service" label on the site but not in
// the MCP server or ChatGPT app output. An agent relaying the listing must say who runs it. Each output is tested here.
import { describe, it, expect, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: null }))
import { ToolItem, toStructured, toListItem, toDetailItem, formatTool } from './mcp-results'
import { buildShortlist, ShortlistInput, ShortlistOutput } from './chatgpt-shortlist'
import { OWN_OPERATOR_LABEL, OWN_OPERATOR_SENTENCE } from './operator-listings'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const OWN = 'nyclaw-custom-development'
const row = (slug: string) => ({
  slug, name: 'Some Tool', tagline: 'Contract review', category: 'document_processing', pricing_model: 'free',
  pricing_details: null, verified: false, verified_at: null, external_url: 'https://example.com', mcp_repo_url: null,
  mcp_install_command: null, creator_name: null, description: 'Review agreements', firm_size_fit: ['small'],
})
const LINE = `${OWN_OPERATOR_LABEL}. ${OWN_OPERATOR_SENTENCE}`

describe('own-listing label in MCP and ChatGPT output', () => {
  it('structured, list and detail shapes carry the label for the own listing only', () => {
    for (const fn of [toStructured, toListItem, toDetailItem] as const) {
      expect(fn(row(OWN)).operator_relationship).toBe(LINE)
      expect(fn(row('clio')).operator_relationship).toBeNull()
    }
    expect(ToolItem.parse(toStructured(row(OWN))).operator_relationship).toBe(LINE)
  })
  it('prose output carries the label, brief and verbose, for the own listing only', () => {
    expect(formatTool(row(OWN))).toContain(OWN_OPERATOR_LABEL)
    expect(formatTool(row(OWN), true)).toContain(OWN_OPERATOR_SENTENCE)
    expect(formatTool(row('clio'))).not.toContain(OWN_OPERATOR_LABEL)
  })
  it('ChatGPT shortlist items carry the label for the own listing only', () => {
    const input = ShortlistInput.parse({ workflow: 'contracts' })
    const result = buildShortlist([row(OWN), row('clio')], input)
    const own = result.tools.find(t => t.slug === OWN)!
    const other = result.tools.find(t => t.slug === 'clio')!
    expect(own.operator_relationship).toBe(LINE)
    expect(other.operator_relationship).toBeNull()
    expect(ShortlistOutput.safeParse(result).success).toBe(true)
  })
  it('the ChatGPT widget shows the label', () => {
    expect(readFileSync(resolve(__dirname, '..', 'chatgpt-widget/widget.ts'), 'utf8')).toContain('operator_relationship')
    expect(readFileSync(resolve(__dirname, 'chatgpt-widget.generated.ts'), 'utf8')).toContain('operator_relationship')
  })
})
