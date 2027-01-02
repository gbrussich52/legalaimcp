// Claude Sonnet 5.5, 2026-11-16: Ahrefs flagged long titles and descriptions and og:url values that differ from the
// canonical. This renders the title and description of every route in app/sitemap.ts (static pages, plus the
// /best, /blog and /servers templates) and fails when a rendered title passes 60 characters, a description passes
// 155, or og:url is not the page's own canonical. /categories/[slug] and the per-listing taglines come from the database,
// so they are covered by the fitTitle / fitDescription tests in seo-meta.test.ts rather than here.
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Metadata } from 'next'
import { CATEGORY_CONTENT } from './category-content'
import { getAllPosts } from './blog'
import { serverPageTitle } from './server-title'
import { fitDescription, fitTitle, FILLER } from './seo-meta'

const SUFFIX = ' | LegalAIMCP' // root layout title template
const rendered = (t: Metadata['title']) => (typeof t === 'string' ? `${t}${SUFFIX}` : (t as { absolute: string }).absolute)

const STATIC = ['pilot', 'document-check', 'workflow-plan', 'workflow-assessment', 'claude-setup-for-law-firms', 'pricing', 'privacy', 'terms', 'servers', 'mcp', 'submit', 'about', 'how-we-verify', 'contact', 'blog', 'best/legal-mcp-servers', 'guides/connect-claude-to-courtlistener', 'guides/connect-claude-to-harvey', 'guides/connect-claude-to-clio', 'guides/connect-claude-to-imanage', 'guides/connect-claude-to-netdocuments']

async function check(name: string, meta: Metadata, path: string) {
  const title = rendered(meta.title)
  expect(title.length, `${name} title (${title.length}): ${title}`).toBeLessThanOrEqual(60)
  expect((meta.description as string).length, `${name} description`).toBeLessThanOrEqual(155)
  expect((meta.description as string).length, `${name} description`).toBeGreaterThanOrEqual(110)
  // Claude Sonnet 5.5, 2026-11-16: reads the metadata exactly as the page exports it. It no longer calls withSocial
  // itself, so a page that forgot the wrapper, or set a wrong og:url, fails here.
  expect(meta.alternates?.canonical, name).toBe(`https://legalaimcp.com${path}`)
  expect(meta.openGraph?.url, `${name} og:url`).toBe(`https://legalaimcp.com${path}`)
  expect(meta.openGraph?.images, `${name} og:image`).toBeTruthy()
}

describe('sitemap routes: rendered title, description, canonical and og:url', () => {
  for (const route of STATIC) {
    it(`/${route}`, async () => {
      const mod = (await import(/* @vite-ignore */ `../app/${route}/page.tsx`)) as { metadata: Metadata }
      await check(route, mod.metadata, `/${route}`)
    })
  }
  it('/about description is 150 or fewer', async () => {
    const { metadata } = (await import(/* @vite-ignore */ `../app/${'about'}/page.tsx`)) as { metadata: Metadata }
    expect((metadata.description as string).length).toBeLessThanOrEqual(150)
  })
  it('/ (home)', async () => {
    const { metadata } = (await import('../app/page')) as { metadata: Metadata }
    expect(rendered(metadata.title).length).toBeLessThanOrEqual(60)
    expect((metadata.description as string).length).toBeLessThanOrEqual(155)
    expect(metadata.openGraph?.url).toBe('https://legalaimcp.com')
    expect(metadata.openGraph?.images).toBeTruthy()
  })
  it('/best/{category}-mcp-servers', async () => {
    const { generateMetadata } = await import('../app/best/[slug]/page')
    for (const [slug, content] of Object.entries(CATEGORY_CONTENT)) {
      const path = `/best/${slug}-mcp-servers`
      const meta = await generateMetadata({ params: Promise.resolve({ slug: `${slug}-mcp-servers` }) })
      await check(path, meta, path)
      expect(rendered(meta.title), path).toContain('MCP Servers')
      expect(meta.description as string, path).toContain('MCP Servers')
      expect(rendered(meta.title), path).not.toContain(content.searchHeadline ?? content.headline)
    }
  })
  it('/blog/{post}', async () => {
    const { generateMetadata } = await import('../app/blog/[slug]/page')
    for (const post of getAllPosts()) {
      const path = `/blog/${post.slug}`
      await check(path, await generateMetadata({ params: Promise.resolve({ slug: post.slug }) }), path)
    }
  })
  it('/servers/{reviewed listing}: title and description builders', () => {
    const reviews = JSON.parse(readFileSync(new URL('./catalog-reviews.json', import.meta.url), 'utf8')).reviews as { slug: string; claims: { name: string; tagline: string } }[]
    for (const r of reviews) {
      const title = rendered(fitTitle(serverPageTitle(r.claims.name)))
      expect(title.length, `${r.slug}: ${title}`).toBeLessThanOrEqual(60)
      const d = fitDescription(r.claims.tagline, FILLER.listing)
      expect(d.length, r.slug).toBeLessThanOrEqual(155)
    }
  })
  // The /servers/[slug] and /categories/[slug] templates read the database, so they cannot run here. Assert in source
  // that every indexable page file exports its metadata through withSocial.
  it('every page that sets a canonical exports metadata through withSocial', () => {
    const walk = (dir: URL): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : e.name === 'page.tsx' ? [new URL(e.name, dir).pathname] : [])
    const pages = walk(new URL('../app/', import.meta.url))
    expect(pages.length).toBeGreaterThan(20)
    for (const f of pages) {
      const src = readFileSync(f, 'utf8')
      if (!/canonical/.test(src) || !/export (const metadata|async function generateMetadata)/.test(src)) continue
      expect(src, `${f} exports metadata without withSocial`).toMatch(/withSocial\((baseMetadata|await buildMetadata)/)
    }
  })
})
