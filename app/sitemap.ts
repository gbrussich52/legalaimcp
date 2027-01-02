import type { MetadataRoute } from 'next'
import { supabase } from '@/lib/supabase'
import { getAllPosts } from '@/lib/blog'
import { SITE_URL, BEST_ROUNDUP_MODIFIED } from '@/lib/constants'
import { CHATGPT_PAGES } from '@/lib/chatgpt-information'
import { CATEGORY_CONTENT } from '@/lib/category-content'

/**
 * Real last-commit dates for the hand-written and template-generated routes.
 *
 * Deliberately NOT `new Date()`: sitemap.ts is evaluated per request, so a bare
 * `new Date()` claimed these pages changed seconds ago on every fetch. lastmod
 * tells Google what is worth re-crawling; one that always says "everything just
 * changed" carries no information, and Google's documented response to
 * unreliable lastmod is to ignore the field for the whole site — which would
 * also throw away the *accurate* dates the listing and blog entries below
 * already derive from `updated_at` / post front-matter.
 *
 * Bump a date when that page's content meaningfully changes.
 */
// Claude Sonnet 5.5, 2026-11-12: dates below bumped to 2026-11-12 for pages whose visible copy changed in the
// gap-query pass (home FAQ, /servers, flagship roundup, /best template, category template, Clio guide).
const MODIFIED = {
  home: '2026-11-12',
  // Claude Sonnet 5.5, 2026-12-05: privacy now names the checklist form; terms bumped again for the refund line.
  privacy: '2027-01-01', // 2027-01-01: listing counts added to the policy.
  terms: '2026-12-05',
  servers: '2026-11-12',
  mcp: '2026-10-19',
  submit: '2026-06-10',
  about: '2026-11-23', // Claude Sonnet 5.5, 2026-11-23: one paragraph and a link to /how-we-verify added.
  // Grok Bot (Crack Bot), 2026-12-14, why: was '2026-04-13'; the index shows each post's title and description. The contract
  // review post's title changed 2026-11-12 (d97c132) and its description changed 2026-12-10 (4eca8bd), so the index last changed 2026-12-10.
  blogIndex: '2026-12-10',
  bestLegal: BEST_ROUNDUP_MODIFIED,
  courtlistenerGuide: '2026-08-07',
  harveyGuide: '2026-10-19',
  clioGuide: '2026-11-12',
  imanageGuide: '2026-11-27', // Grok Bot (Crack Bot), 2026-11-27: new iManage Work setup guide.
  netdocumentsGuide: '2026-12-04', // Grok Bot (Crack Bot), 2026-12-04: new NetDocuments setup guide.
  // Claude Sonnet 5.5, 2026-11-23: new method page; fixed date, never new Date().
  howWeVerify: '2026-11-23',
  bestCategoryTemplate: BEST_ROUNDUP_MODIFIED,
  categoryIndex: '2026-11-12',
  // Claude Sonnet 5.5, 2026-12-05: new /contact page; fixed date, never new Date().
  contact: '2026-12-05',
} as const

// Grok Bot (Crack Bot), 2026-12-14, why: true lastmod. listings.updated_at moves on any row update, and the
// visible page can change without it (the Clio page shows its company check, "Checked 2026-12-05", while updated_at stayed
// 2026-11-21). LISTING_VISIBLE_CHANGE holds the date each such page's visible text last changed, from git and the page itself.
// The later of the two dates wins, so a real later row change still shows.
const LISTING_VISIBLE_CHANGE: Record<string, string> = {
  clio: '2026-12-05',
}

export function listingLastModified(slug: string, updatedAt: string): Date {
  const floor = new Date(updatedAt) > new Date('2026-10-19') ? new Date(updatedAt) : new Date('2026-10-19')
  const visible = LISTING_VISIBLE_CHANGE[slug]
  return visible && new Date(visible) > floor ? new Date(visible) : floor
}

// The contract review comparison got a new visible lead on 2026-12-14 (built from its own table). Its post record
// lives in lib/blog.ts, which open PR #67 edits, so the date is set here instead.
const BLOG_VISIBLE_CHANGE: Record<string, string> = {
  'ai-contract-review-tools-compared': '2026-12-14',
}

export function blogLastModified(slug: string, date: string): string {
  const visible = BLOG_VISIBLE_CHANGE[slug]
  return visible && visible > date ? visible : date
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = supabase
    ? (
        await supabase
          .from('listings')
          .select('slug, updated_at')
          .eq('status', 'published')
      ).data
    : null

  const categories = supabase
    ? (await supabase.from('categories').select('slug')).data
    : null

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/pilot`, lastModified: '2026-09-14', changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/document-check`, lastModified: '2026-09-08', changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/workflow-plan`, lastModified: '2026-09-08', changeFrequency: 'monthly', priority: 0.8 },
    // 2027-01-01: fixed-price setup for small firms. Bump when a price or a compared price changes.
    { url: `${SITE_URL}/claude-setup-for-law-firms`, lastModified: '2027-01-01', changeFrequency: 'monthly', priority: 0.85 },
    { url: `${SITE_URL}/workflow-assessment`, lastModified: '2026-09-08', changeFrequency: 'monthly', priority: 0.7 },
    { url: SITE_URL, lastModified: MODIFIED.home, changeFrequency: 'weekly', priority: 1 },
    // Grok Bot (Crack Bot), 2026-12-14, why: was '2026-09-20'; the refund FAQ was added 2026-12-05 (a32fcc0).
    { url: `${SITE_URL}/pricing`, lastModified: '2026-12-05', changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/privacy`, lastModified: MODIFIED.privacy, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified: MODIFIED.terms, changeFrequency: 'yearly', priority: 0.3 },
    {
      url: `${SITE_URL}/servers`,
      lastModified: MODIFIED.servers,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      // High priority deliberately: this is the install page for our own MCP
      // server, and it's the canonical URL every MCP registry listing points
      // back to. It's the site's only first-party tool, not a marketing page.
      url: `${SITE_URL}/mcp`,
      lastModified: MODIFIED.mcp,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/submit`,
      lastModified: MODIFIED.submit,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: MODIFIED.about,
      changeFrequency: 'monthly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/how-we-verify`,
      lastModified: MODIFIED.howWeVerify,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: MODIFIED.contact,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: MODIFIED.blogIndex,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      // Flagship editorial roundup — the SEO format gap fix per the
      // 2026-08-07 audit (BOF listicle pages competitors were winning with).
      url: `${SITE_URL}/best/legal-mcp-servers`,
      lastModified: MODIFIED.bestLegal,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    // 2027-01-01: comparison of legal software with an official MCP connector. Bump with the newest check date in lib/mcp-support.json.
    { url: `${SITE_URL}/legal-software-with-mcp`, lastModified: '2027-01-01', changeFrequency: 'monthly', priority: 0.85 },
    {
      url: `${SITE_URL}/guides/connect-claude-to-courtlistener`,
      lastModified: MODIFIED.courtlistenerGuide,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      // Harvey is the site's highest-impression query cluster in Search Console
      // (harvey mcp + harvey ai mcp + harvey ai) with no guide behind it until
      // now — see docs/seo/gsc-query-gap-2026-08-10.md in the portfolio repo.
      url: `${SITE_URL}/guides/connect-claude-to-harvey`,
      lastModified: MODIFIED.harveyGuide,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      // Kill-test guide, 2026-09-24: Clio had no official MCP server (confirmed
      // via clio.com + the live listing row), so this covers the two real
      // open-source community servers instead of an enrollment flow.
      // Claude Sonnet 5.5, 2026-11-12: Clio's help center now documents an official
      // Clio for Claude connector on Clio Work (updated 2026-10-29); the guide panel shows it.
      url: `${SITE_URL}/guides/connect-claude-to-clio`,
      lastModified: MODIFIED.clioGuide,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/guides/connect-claude-to-imanage`,
      lastModified: MODIFIED.imanageGuide,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/guides/connect-claude-to-netdocuments`,
      lastModified: MODIFIED.netdocumentsGuide,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ]

  // Claude Sonnet 5.5, 2026-11-19: the three ChatGPT app pages are indexable but were not listed (Ahrefs 11/19); dates are their last git change.
  const chatgptPages: MetadataRoute.Sitemap = Object.entries(CHATGPT_PAGES).map(([path, page]) => ({
    url: `${SITE_URL}${path}`,
    lastModified: page.modified,
    changeFrequency: 'yearly' as const,
    priority: 0.3,
  }))

  const bestCategoryPages: MetadataRoute.Sitemap = Object.keys(CATEGORY_CONTENT).map((slug) => ({
    url: `${SITE_URL}/best/${slug}-mcp-servers`,
    lastModified: MODIFIED.bestCategoryTemplate,
    changeFrequency: 'weekly' as const,
    priority: 0.75,
  }))

  const listingPages: MetadataRoute.Sitemap = (listings || []).map(
    (l: { slug: string; updated_at: string }) => ({
      url: `${SITE_URL}/servers/${l.slug}`,
      lastModified: listingLastModified(l.slug, l.updated_at),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }),
  )

  const categoryPages: MetadataRoute.Sitemap = (categories || []).map(
    (c: { slug: string }) => ({
      url: `${SITE_URL}/categories/${c.slug}`,
      lastModified: MODIFIED.categoryIndex,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }),
  )

  const blogPages: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(blogLastModified(post.slug, post.updatedDate ?? post.date)),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }))

  return [...staticPages, ...chatgptPages, ...bestCategoryPages, ...categoryPages, ...listingPages, ...blogPages]
}
