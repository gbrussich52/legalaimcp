// Claude Opus 5.5, 2026-12-14; updated 2026-12-15 after verifying all six public Gavel Exec source URLs.
// Every row must stay a vendor-sourced description with a reviewed directory profile, the intro must name every row,
// and the article keeps its promise of no price comparison. The checker is run against broken copies of the post so
// each guard is shown to fail on the flaw it is named after.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { getPostBySlug } from './blog'

const reviews = JSON.parse(readFileSync(new URL('./catalog-reviews.json', import.meta.url), 'utf8')).reviews as { slug: string; decision: string }[]
const approved = new Set(reviews.filter(r => r.decision === 'approved').map(r => r.slug))
const SLUG = 'ai-contract-review-tools-compared'

const GAVEL_SOURCES = [
  'https://www.gavel.io/exec',
  'https://www.gavel.io/features/playbooks',
  'https://www.gavel.io/features/redline',
  'https://www.gavel.io/features/contract-review',
  'https://www.gavel.io/exec-pricing',
  'https://www.gavel.io/security',
] as const

type Row = { href: string; name: string; html: string; text: string; links: string[] }
const strip = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
const hrefsOf = (s: string) => [...s.matchAll(/href="([^"]+)"/g)].map(m => m[1])
const rowsOf = (html: string): Row[] =>
  [...html.matchAll(/<tr><td><a href="([^"]+)">([^<]+)<\/a><\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => ({
    href: m[1],
    name: m[2],
    html: m[3],
    text: strip(m[3]),
    links: [m[1], ...hrefsOf(m[3])],
  }))
const shortName = (name: string) => name.split(' by ')[0]
const MCP_AFFIRMED = /\b(offers|provides|supports|has|includes|exposes)\b[^.]*\b(MCP|API)\b/i
const PRICE = /\$|per user|per month|\/mo\b/i
const BLANKET_STORAGE = /does not store any documents|zero retention in the app/i

function problems(html: string): string[] {
  const out: string[] = []
  const rows = rowsOf(html)
  const intro = /^<p>([^<]+)<\/p>/.exec(html)?.[1] ?? ''
  const profiles = [...html.matchAll(/href="\/servers\/([a-z0-9-]+)"/g)].map(m => m[1])
  if (rows.length < 4) out.push(`only ${rows.length} rows`)
  if (profiles.length !== rows.length) out.push(`${profiles.length} profiles for ${rows.length} rows`)
  for (const slug of profiles) if (!approved.has(slug)) out.push(`profile ${slug} has no approved review`)
  if (PRICE.test(html)) out.push('price text in an article that promises no price comparison')
  for (const r of rows) {
    for (const link of r.links) {
      if (!/^https:\/\/[^/?#]+\.[a-z]+\/[^?#]*$/.test(link) || link.includes('legalaimcp')) out.push(`${r.name} source is not a plain vendor page`)
    }
    if (!intro.includes(shortName(r.name))) out.push(`${r.name} missing from the intro`)
  }
  const gavel = rows.find(r => r.name === 'Gavel Exec')
  if (!gavel) out.push('no Gavel Exec row')
  else {
    if (gavel.href !== 'https://www.gavel.io/exec') out.push('Gavel Exec row is not sourced to gavel.io/exec')
    for (const src of GAVEL_SOURCES) {
      if (!gavel.links.includes(src)) out.push(`Gavel Exec row missing source ${src}`)
    }
    if (MCP_AFFIRMED.test(gavel.text)) out.push('Gavel Exec row claims an MCP server or API')
    if (!/do not describe an MCP server or an API/.test(gavel.text)) out.push('Gavel Exec row drops the no MCP or API finding')
    if (BLANKET_STORAGE.test(gavel.text)) out.push('Gavel Exec row makes a blanket in-app storage claim')
  }
  return out
}

describe('contract review comparison', () => {
  const post = getPostBySlug(SLUG)!

  it('passes every guard as published', () => {
    expect(problems(post.content)).toEqual([])
  })

  it('shows the date its sources last changed, and the Gavel FAQ uses the same date', () => {
    expect(post.updatedDate).toBe('2026-12-15')
    const faq = post.faqs?.find(f => /Gavel Exec/.test(f.q))
    expect(faq?.a).toMatch(/December 15, 2026/)
    expect(faq?.a).not.toMatch(MCP_AFFIRMED)
  })

  it('still ranks nothing', () => {
    expect(post.content).toContain('does not rank these platforms')
    // Tags are stripped first: the post links the /best/ list page, which is a URL, not a ranking claim.
    expect(post.content.replace(/<[^>]+>/g, ' ')).not.toMatch(/\b(best|leading|top|#1)\b/i)
  })

  // Each broken copy must be caught, or the guard above it proves nothing.
  const breakages: [string, (h: string) => string, RegExp][] = [
    ['Gavel profile link dropped', h => h.replace(' and <a href="/servers/gavel">Gavel</a>', ''), /profiles for/],
    ['profile pointed at an unreviewed slug', h => h.replace('/servers/gavel"', '/servers/gavel-exec-unreviewed"'), /no approved review/],
    ['a price slipped into the Gavel row', h => h.replace('separate subscription', 'separate $160 per user subscription'), /price text/],
    ['Gavel left out of the intro', h => h.replace('Kira and Gavel Exec describe', 'Kira describe'), /Gavel Exec missing from the intro/],
    ['Gavel row claims MCP', h => h.replace('The Gavel Exec pages we reviewed do not describe an MCP server or an API.', 'It provides an MCP server.'), /claims an MCP/],
    ['Gavel row sourced to a tracking link', h => h.replace('https://www.gavel.io/features/playbooks', 'https://www.gavel.io/features/playbooks?utm_source=x'), /not a plain vendor page|missing source/],
    ['Gavel source page dropped', h => h.replace('<a href="https://www.gavel.io/security">security page</a>', 'security page'), /missing source https:\/\/www\.gavel\.io\/security/],
    ['blanket in-app storage claim added', h => h.replace('zero-retention agreements cover its AI providers', 'Gavel does not store any documents'), /blanket in-app storage/],
    ['Gavel row removed', h => h.replace(/<tr><td><a href="https:\/\/www\.gavel\.io\/exec">[\s\S]*?<\/tr>/, ''), /no Gavel Exec row/],
  ]
  for (const [name, breakIt, expected] of breakages) {
    it(`catches: ${name}`, () => {
      const broken = breakIt(post.content)
      expect(broken).not.toBe(post.content)
      expect(problems(broken).join('; ')).toMatch(expected)
    })
  }
})
