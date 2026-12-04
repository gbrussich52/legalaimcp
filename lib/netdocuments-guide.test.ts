// Grok Bot (Crack Bot), 2026-12-04, why: guards /guides/connect-claude-to-netdocuments. Copy stays tied to the two pages read
// on 2026-12-04 (Claude connector directory, NetDocuments AI & MCP Integrations); FAQPage schema equals the visible text;
// connector URLs are text, not links; no claim from the unread NetDocuments support article or from third-party blogs.
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Guide, { metadata } from '../app/guides/connect-claude-to-netdocuments/page'
import {
  NETDOCS_ADMIN_STEPS,
  NETDOCS_CLAUDE_STEPS,
  NETDOCS_GUIDE_CHECKED,
  NETDOCS_GUIDE_FAQS,
  NETDOCS_GUIDE_LEAD,
  NETDOCS_GUIDE_SOURCES,
  NETDOCS_REGIONS,
  NETDOCS_TOOLS,
} from './netdocuments-guide'

const html = renderToStaticMarkup(createElement(Guide))
const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!.replace(/\\u003c/g, '<')))
const byType = (t: string) => blocks.find((b) => b['@type'] === t)
const allCopy = [NETDOCS_GUIDE_LEAD, ...NETDOCS_ADMIN_STEPS, ...NETDOCS_CLAUDE_STEPS, ...NETDOCS_GUIDE_FAQS.flatMap((f) => [f.q, f.a])].join(' ')

describe('/guides/connect-claude-to-netdocuments', () => {
  it('has one H1, a canonical and the answer-first lead', () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    expect(metadata.alternates?.canonical).toBe('https://legalaimcp.com/guides/connect-claude-to-netdocuments')
    expect(NETDOCS_GUIDE_LEAD).toMatch(/^To connect Claude to NetDocuments/)
    expect(NETDOCS_GUIDE_LEAD).toMatch(/Security Center/)
    expect(html).toContain('not legal advice')
    expect(html).toContain('We have not connected a firm account ourselves')
  })

  it('FAQPage schema equals the visible questions and answers', () => {
    const faq = byType('FAQPage')
    expect(faq.mainEntity.map((e: { name: string }) => e.name)).toEqual(NETDOCS_GUIDE_FAQS.map((f) => f.q))
    expect(faq.mainEntity.map((e: { acceptedAnswer: { text: string } }) => e.acceptedAnswer.text)).toEqual(NETDOCS_GUIDE_FAQS.map((f) => f.a))
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#x27;').replace(/"/g, '&quot;')
    for (const f of NETDOCS_GUIDE_FAQS) {
      expect(html).toContain(`>${esc(f.q)}</dt>`)
      expect(html).toContain(`>${esc(f.a)}</dd>`)
    }
    expect(new Set(NETDOCS_GUIDE_FAQS.map((f) => f.q)).size).toBe(NETDOCS_GUIDE_FAQS.length)
  })

  it('has Article and BreadcrumbList schema with the page URL and no product schema', () => {
    expect(byType('Article').mainEntityOfPage).toBe('https://legalaimcp.com/guides/connect-claude-to-netdocuments')
    expect(NETDOCS_GUIDE_CHECKED).toBe('2026-12-04')
    expect(byType('Article').dateModified).toBe('2026-12-04')
    expect(byType('BreadcrumbList').itemListElement.at(-1).item).toBe('https://legalaimcp.com/guides/connect-claude-to-netdocuments')
    expect(blocks.some((b) => b['@type'] === 'SoftwareApplication' || b['@type'] === 'HowTo')).toBe(false)
  })

  it('cites the Claude directory and NetDocuments only', () => {
    expect(NETDOCS_GUIDE_SOURCES.map((s) => new URL(s.url).host)).toEqual(['claude.com', 'www.netdocuments.com'])
  })

  it('prints the five documented regional URLs as text, not links', () => {
    expect(NETDOCS_REGIONS.map((r) => r.url)).toEqual(['us', 'ca', 'uk', 'de', 'au'].map((c) => `https://web-api.${c}.netdocuments.app/connect/mcp`))
    expect(html).not.toMatch(/href="https:\/\/web-api\./)
    for (const r of NETDOCS_REGIONS) expect(html).toContain(r.url)
  })

  it('lists exactly the two documented tools and makes no write or licensing-tier claim of its own', () => {
    expect(NETDOCS_TOOLS).toEqual(['search', 'fetch'])
    expect(allCopy).not.toMatch(/AI 300|private preview|Enable MCP|ndConnect tile|upload|write access|free plan|Pro or Max/i)
  })

  it('says it did not read the NetDocuments support article and does not copy its steps', () => {
    expect(html).toContain('we could not read it, so this guide does not copy its steps')
    expect(html).toContain('href="https://support.netdocuments.com/s/article/MCP-via-ndConnect"')
  })

  it('links the other setup guides, and the sitemap, category and sibling guides link back', () => {
    for (const href of ['/guides/connect-claude-to-imanage', '/guides/connect-claude-to-clio', '/guides/connect-claude-to-harvey', '/guides/connect-claude-to-courtlistener']) {
      expect(html).toContain(`href="${href}"`)
    }
    expect(readFileSync('app/sitemap.ts', 'utf8')).toContain("netdocumentsGuide: '2026-12-04'")
    expect(readFileSync('app/sitemap.ts', 'utf8')).toContain('/guides/connect-claude-to-netdocuments')
    expect(readFileSync('lib/category-content.ts', 'utf8')).toContain("href: '/guides/connect-claude-to-netdocuments'")
    expect(readFileSync('app/components/ReviewedConnectionGuide.tsx', 'utf8')).toContain("'/guides/connect-claude-to-netdocuments'")
    expect(readFileSync('app/guides/connect-claude-to-imanage/page.tsx', 'utf8')).toContain('href="/guides/connect-claude-to-netdocuments"')
  })
})
