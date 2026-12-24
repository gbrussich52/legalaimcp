import { SITE_NAME, SITE_URL, NYCLAW_URL, SITE_LAST_MODIFIED, BEST_ROUNDUP_PUBLISHED, BEST_ROUNDUP_MODIFIED } from '@/lib/constants'
import type { Listing } from '@/lib/types'
import { toJsonLd } from '@/lib/json-ld'

export function WebSiteJsonLd() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: SITE_URL,
    description: 'The curated directory of AI-powered integrations for law firms.',
    dateModified: SITE_LAST_MODIFIED,
    publisher: {
      '@type': 'Organization',
      name: 'NYClaw.io',
      url: NYCLAW_URL,
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
    />
  )
}

export function OrganizationJsonLd() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    // Stable @id so this entity can be referenced from other JSON-LD blocks
    // (and merged across sites) instead of re-declared each time. Added
    // 2026-09-24 alongside the founder @id link below, same reasoning.
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    // Public GitHub profile behind the build + the repo for this site itself
    // (github.com/gbrussich52/legalaimcp, verified public). Both are real,
    // checkable URLs — no social profiles invented to pad this out.
    sameAs: ['https://github.com/gbrussich52', 'https://github.com/gbrussich52/legalaimcp', 'https://glama.ai/mcp/connectors/com.legalaimcp/directory'],
    // hello@legalaimcp.com is the contact address already published on
    // /privacy and /terms; no phone or street address exists in the repo.
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'hello@legalaimcp.com',
    },
    parentOrganization: {
      '@type': 'Organization',
      name: 'NYClaw.io',
      url: NYCLAW_URL,
    },
    founder: {
      '@type': 'Person',
      // @id points at the same Person entity gianibrussich.com declares at
      // that fragment, so this founder reference and that site's own
      // Person schema resolve to one entity instead of two unlinked ones.
      '@id': 'https://gianibrussich.com/#person',
      name: 'Giani Brussich',
      sameAs: [
        'https://linkedin.com/in/gianib',
        'https://github.com/gbrussich52',
        'https://gianibrussich.com',
      ],
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
    />
  )
}

// Claude, 2026-11-26: McpServerJsonLd and SoftwareAppJsonLd (SoftwareApplication for /mcp and every listing) removed.
// Google's software-app rich result requires aggregateRating or review, the directory has no real ratings, and none may
// be invented, so the markup failed validation on every page that carried it (Ahrefs 11/26: 69 pages).

export function ItemListJsonLd({
  listings,
  name,
}: {
  // Only slug is used — accepts full Listing rows or Q3 card-column subsets.
  listings: Pick<Listing, 'slug'>[]
  name: string
}) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: listings.length,
    itemListElement: listings.map((listing, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${SITE_URL}/servers/${listing.slug}`,
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
    />
  )
}

/**
 * FAQPage schema for category landing pages.
 *
 * Content comes from lib/category-content.ts — authored, static, and plain
 * strings by design. FAQ rich results require the on-page text to match the
 * schema text, which is another reason the content layer stores answers as
 * strings rather than JSX: one source renders both.
 */
export function FAQJsonLd({ faqs }: { faqs: readonly { q: string; a: string }[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
    />
  )
}

// Claude Sonnet 5.5, 2026-12-23: today's SEO audit found /workflow-plan, /document-check and /workflow-assessment with only
// WebSite and Organization schema. These two helpers add Service and CollectionPage. Service is used instead of
// WebApplication on purpose: the note above ItemListJsonLd records that Google's software-app rich result demands a rating
// the directory does not have and must not invent. Service has no rich result, so it cannot fail that check. No offers,
// ratings or reviews are added. Every string comes from the page's own visible copy.
// Claude Opus 5.5, 2026-12-23: areaServed 'US' removed (no page states it). provider is now a parameter: the
// assessment page says "Delivered by NYClaw", so its provider must be NYClaw, not LegalAIMCP.
export function ServiceJsonLd({
  name,
  description,
  path,
  serviceType,
  provider = { name: SITE_NAME, url: SITE_URL },
}: {
  name: string
  description: string
  path: string
  serviceType: string
  provider?: { name: string; url: string }
}) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    description,
    serviceType,
    url: `${SITE_URL}${path}`,
    provider: { '@type': 'Organization', name: provider.name, url: provider.url },
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }} />
}

export function CollectionPageJsonLd({ name, description, path }: { name: string; description: string; path: string }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: `${SITE_URL}${path}`,
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }} />
}

/** BreadcrumbList schema — pairs with the visible breadcrumb on category pages. */
export function BreadcrumbJsonLd({
  items,
}: {
  items: { name: string; path: string }[]
}) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
    />
  )
}

/**
 * Article schema for the dated /best roundups.
 * Claude Sonnet 5.5, 2026-11-19: Ahrefs flagged these pages as articles without Article schema. Dates come from
 * lib/constants.ts (real git and sitemap dates). The site publishes them, so both author and publisher use the site's
 * own Organization (@id matches OrganizationJsonLd); image points to the shared /opengraph-image card (2026-11-29:
 * added image and Organization author to satisfy Google Article rich-result checks without inventing a personal author).
 * No rating or review is added.
 */
// Claude Sonnet 5.5, 2026-12-03: one Article helper for every article-shaped page kind (roundups, setup guides, blog
// posts). Ahrefs 12/03 flagged 9 guide and blog pages for missing Article schema. Dates are always passed in from the
// page's own data (blog date/updatedDate, the guide's reviewed date, the roundup constants), never new Date() at
// render time. Author and publisher are the site's Organization: no personal author or rating is invented.
export function ArticleJsonLd({
  headline,
  description,
  path,
  datePublished,
  dateModified,
}: {
  headline: string
  description: string
  path: string
  datePublished: string
  dateModified: string
}) {
  const organization = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL }
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    image: `${SITE_URL}/opengraph-image`,
    mainEntityOfPage: `${SITE_URL}${path}`,
    datePublished,
    dateModified,
    author: organization,
    publisher: organization,
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
    />
  )
}

export function RoundupArticleJsonLd({ headline, description, path }: { headline: string; description: string; path: string }) {
  // Claude Sonnet 5.5, 2026-12-03: now delegates to ArticleJsonLd (same output as before) so there is one Article builder.
  return <ArticleJsonLd headline={headline} description={description} path={path} datePublished={BEST_ROUNDUP_PUBLISHED} dateModified={BEST_ROUNDUP_MODIFIED} />
}
