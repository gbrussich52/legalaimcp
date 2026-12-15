// Claude Sonnet 5.5, 2026-12-03: guards Ahrefs 12/03 "Article page missing Article schema" (6 blog posts, 3 setup guides).
// Renders the real pages and fails if the Article JSON-LD disappears or loses a real date.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BlogPostPage from '@/app/blog/[slug]/page'
import HarveyGuide from '@/app/guides/connect-claude-to-harvey/page'
import ClioGuide from '@/app/guides/connect-claude-to-clio/page'
import CourtListenerGuide from '@/app/guides/connect-claude-to-courtlistener/page'
import { getAllSlugs, getPostBySlug } from '@/lib/blog'
import { getSoftwareConnection } from '@/lib/connections'

function articles(html: string): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = []
  for (const m of html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)) {
    const j = JSON.parse(m[1])
    if (j['@type'] === 'Article') out.push(j)
  }
  return out
}

describe('Article JSON-LD on blog posts', () => {
  const slugs = getAllSlugs()
  it('there are posts to check', () => expect(slugs.length).toBeGreaterThanOrEqual(6))
  for (const slug of slugs) {
    it(`/blog/${slug} carries one Article with the post's own dates`, async () => {
      const post = getPostBySlug(slug)!
      const html = renderToStaticMarkup(await BlogPostPage({ params: Promise.resolve({ slug }) }))
      const found = articles(html)
      expect(found).toHaveLength(1)
      expect(found[0].headline).toBe(post.title)
      expect(found[0].datePublished).toBe(post.date)
      // Grok Bot (Crack Bot), 2026-12-14, why: the contract review post's visible lead changed 2026-12-14, so its Article
      // dateModified and sitemap lastmod are 2026-12-14. Other posts keep their own dates.
      if (slug === 'ai-contract-review-tools-compared') expect(found[0].dateModified).toBe('2026-12-14')
      else expect(found[0].dateModified).toBe(post.updatedDate ?? post.date)
      expect(found[0].mainEntityOfPage).toBe(`https://legalaimcp.com/blog/${slug}`)
      expect(JSON.stringify(found[0])).not.toMatch(/aggregateRating|"review"|offers/)
    })
  }
})

describe('Article JSON-LD on setup guides', () => {
  const guides = [
    ['harvey', 'harvey-mcp', HarveyGuide],
    ['clio', 'clio-matter-manager', ClioGuide],
    ['courtlistener', 'courtlistener-mcp', CourtListenerGuide],
  ] as const
  for (const [name, slug, Page] of guides) {
    it(`/guides/connect-claude-to-${name} carries an Article dated by the reviewed date`, () => {
      const reviewed = getSoftwareConnection(slug)!.reviewed
      const found = articles(renderToStaticMarkup(createElement(Page)))
      expect(found).toHaveLength(1)
      expect(found[0].dateModified).toBe(reviewed)
      expect(found[0].datePublished).toBe(reviewed)
      expect(found[0].mainEntityOfPage).toBe(`https://legalaimcp.com/guides/connect-claude-to-${name}`)
    })
  }
})

// Claude Sonnet 5.5, 2026-12-03: Ahrefs 12/03 error "page has links to broken page" (MAK guide -> register search URL, 404
// to crawlers) and "page has links to redirect" (General Legal blog). Keep the old targets out.
describe('links Ahrefs flagged stay fixed', () => {
  it('MAK operator link points at the regulator page, not the register search form', async () => {
    const raw = (await import('node:fs')).readFileSync('lib/catalog-reviews.json', 'utf8')
    expect(raw).not.toContain('RCIC_Search.aspx')
    expect(raw).toContain('https://college-ic.ca/protecting-the-public/find-an-immigration-consultant')
  })
  it('General Legal post links the final URL, not the 307 root', () => {
    const post = getPostBySlug('general-legal-mcp-server-first-law-firm')!
    expect(post.content).not.toContain('href="https://go.general.legal/"')
    expect(post.content).toContain('href="https://go.general.legal/enterprise"')
  })
})
