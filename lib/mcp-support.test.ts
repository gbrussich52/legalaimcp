// The page at /legal-software-with-mcp answers "which legal software supports MCP?". Every row is a public claim about a
// named company, so these tests try to break it: unsourced rows, paid-looking order, stale counts and filters that lie.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALL_ASSISTANTS, GROUP_LABELS, MCP_SUPPORT, MCP_NOT_FOUND, MCP_SUPPORT_FAQS, MCP_SUPPORT_TITLE, filterMcpSupport, newestSupportCheck, supportForListing } from './mcp-support'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('every claim is sourced', () => {
  it.each(MCP_SUPPORT.map((r) => [r.name, r] as const))('%s', (_n, r) => {
    const url = new URL(r.sourceUrl)
    expect(url.protocol).toBe('https:')
    expect(url.search + url.hash).toBe('')
    expect(r.quote.split(/\s+/).length).toBeLessThanOrEqual(15)
    expect(r.quote.length).toBeGreaterThan(10)
    expect(r.assistants.length).toBeGreaterThan(0)
    expect(r.checked).toMatch(/^20\d\d-\d\d-\d\d$/)
    expect(Date.parse(r.checked)).toBeLessThanOrEqual(Date.now())
    expect(GROUP_LABELS[r.group]).toBeTruthy()
    for (const text of [r.does, r.needs, r.watch ?? '']) expect(text).not.toMatch(/\u2014|\bbest\b|#1|leading/i)
  })
  it('no product is both supported and not found, and names are unique', () => {
    const names = [...MCP_SUPPORT, ...MCP_NOT_FOUND].map((r) => r.name.toLowerCase())
    expect(new Set(names).size).toBe(names.length)
  })
  it('"not found" never claims the product has no MCP server', () => {
    for (const r of MCP_NOT_FOUND) expect(r.note).not.toMatch(/does not (have|offer|support)|has no MCP/i)
  })
})

describe('order cannot be bought', () => {
  it('rows are alphabetical', () => {
    const names = MCP_SUPPORT.map((r) => r.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })))
  })
  it('the page and the table never read a paid field', () => {
    for (const f of ['app/legal-software-with-mcp/page.tsx', 'app/components/McpSupportTable.tsx', 'lib/mcp-support.ts']) expect(read(f)).not.toMatch(/featured/i)
  })
})

describe('filters', () => {
  it('no filter returns everything', () => expect(filterMcpSupport({})).toHaveLength(MCP_SUPPORT.length))
  it('unknown values are ignored instead of showing an empty page', () => {
    expect(filterMcpSupport({ group: '__proto__', assistant: '<script>' })).toHaveLength(MCP_SUPPORT.length)
  })
  it('read-only returns only rows whose source says so; "not stated" is never shown as read-only', () => {
    const rows = filterMcpSupport({ access: 'read' })
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => r.canWrite === false)).toBe(true)
  })
  it('filters combine', () => {
    const rows = filterMcpSupport({ group: 'contracts', assistant: 'ChatGPT' })
    expect(rows.map((r) => r.name)).toContain('Juro')
    expect(rows.every((r) => r.group === 'contracts' && r.assistants.includes('ChatGPT'))).toBe(true)
  })
  it('Copilot variants all match the Copilot filter', () => {
    const copilot = filterMcpSupport({ assistant: 'Copilot' }).map((r) => r.name)
    for (const r of MCP_SUPPORT) if (r.assistants.some((a) => /copilot/i.test(a))) expect(copilot).toContain(r.name)
  })
  it('every assistant offered as a filter matches at least two rows', () => {
    for (const a of ALL_ASSISTANTS) expect(filterMcpSupport({ assistant: a }).length, a).toBeGreaterThanOrEqual(2)
  })
})

describe('page copy follows the data', () => {
  it('the title counts every product checked', () => {
    expect(MCP_SUPPORT_TITLE).toContain(String(MCP_SUPPORT.length + MCP_NOT_FOUND.length))
  })
  it('FAQ answers name every row of the group they answer for', () => {
    const answer = (re: RegExp) => MCP_SUPPORT_FAQS.find((f) => re.test(f.q))!.a
    for (const r of filterMcpSupport({ group: 'contracts' })) expect(answer(/contract/i)).toContain(r.name)
    for (const r of filterMcpSupport({ group: 'research' })) expect(answer(/legal research/i)).toContain(r.name)
    for (const r of filterMcpSupport({ group: 'practice' })) expect(answer(/practice management/i)).toContain(r.name)
  })
  it('newest check date comes from the rows', () => expect(newestSupportCheck()).toBe('2027-01-01'))
})

describe('the page is reachable', () => {
  it('is in the sitemap, the footer, the browse page and the roundup', () => {
    for (const f of ['app/sitemap.ts', 'app/components/Footer.tsx', 'app/servers/page.tsx', 'app/best/legal-mcp-servers/page.tsx']) expect(read(f), f).toContain('/legal-software-with-mcp')
  })
  it('listing pages show the vendor connector when one is documented', () => {
    expect(supportForListing('cocounsel')?.name).toBe('CoCounsel Legal')
    expect(supportForListing('smokeball')).toBeNull()
    expect(supportForListing('constructor')).toBeNull()
    expect(read('app/servers/[slug]/page.tsx')).toContain('<McpSupportNote slug={listing.slug} />')
  })
})
