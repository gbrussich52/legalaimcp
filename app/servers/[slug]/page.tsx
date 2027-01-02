import { cache } from 'react'
import { fitTitle, withSocial } from '@/lib/seo-meta'
import type { Metadata } from 'next'
import { serverListingDescription, serverListingTitle } from '@/lib/server-title'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { isCatalogQuarantined } from '@/lib/catalog-review'
import { mcpUrlLabel } from '@/lib/verification'
import { CatalogSources } from '../../components/CatalogSources'
import { BreadcrumbJsonLd } from '../../components/JsonLd'
import { isMcpEndpointUrl } from '@/lib/mcp-endpoint'
import { ListingCard } from '../../components/ListingCard'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import { OwnOperatorLabel, OwnOperatorDisclosure } from '../../components/OwnOperatorNote'
import { CountedLink, ListingViewCounter } from '../../components/ListingCounter'
import { LeadGenCTA } from '../../components/LeadGenCTA'
import { FeatureListingCTA } from '../../components/FeatureListingCTA'
import { CATEGORY_LABELS, PRICING_LABELS, SITE_URL } from '@/lib/constants'
import { sanitizeLogoUrl } from '@/lib/logo-url'
import { PricingAccess } from '../../components/PricingAccess'
import { McpSupportNote } from '../../components/McpSupportNote'
import { SoftwareConnectionDetails, ConnectionLead, ConnectionFaqs } from '../../components/SoftwareConnection'
import {
  LISTING_CARD_COLUMNS,
  LISTING_DETAIL_COLUMNS,
  type ListingCardData,
  type ListingDetailData,
} from '@/lib/types'

/**
 * Listings that have a hand-written setup guide. Without this link the guides
 * are orphans — nothing on the site pointed at them, which is the likeliest
 * reason /guides/connect-claude-to-courtlistener never ranked despite matching
 * its target query. Add a row here whenever a new guide ships.
 */
const SETUP_GUIDES: Record<string, { path: string; label: string }> = {
  'courtlistener-mcp': {
    path: '/guides/connect-claude-to-courtlistener',
    label: 'How to connect Claude to CourtListener',
  },
  'harvey-mcp': {
    path: '/guides/connect-claude-to-harvey',
    label: 'How to connect Claude to Harvey AI',
  },
  'clio': {
    path: '/guides/connect-claude-to-clio',
    label: 'How to connect Claude to Clio',
  },
  // Grok Bot (Crack Bot), 2026-11-27: step-by-step setup page for the iManage Work listing.
  'imanage-work': {
    path: '/guides/connect-claude-to-imanage',
    label: 'How to connect Claude to iManage Work',
  },
}

export const revalidate = 300

const getPublishedListing = cache(async (slug: string): Promise<ListingDetailData | null> => {
  if (isCatalogQuarantined({ slug }) || !supabase) return null
  const { data } = await supabase
    .from('listings')
    .select(LISTING_DETAIL_COLUMNS)
    .eq('slug', slug)
    .eq('status', 'published')
    .single<ListingDetailData>()
  return data ?? null
})

async function buildMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const listing = await getPublishedListing(slug)

  if (!listing) return { title: 'Tool Not Found' }

  const metaTitle = serverListingTitle(listing)
  const metaDescription = serverListingDescription(listing)
  return {
    // Claude Sonnet 5.5, 2026-11-12: fit title <= 60 and description >= 110 chars (Ahrefs 11/12)
    title: fitTitle(metaTitle),
    description: metaDescription,
    alternates: { canonical: `${SITE_URL}/servers/${listing.slug}` },
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      type: 'website',
    },
  }
}

export async function generateStaticParams() {
  if (!supabase) return []
  const { data } = await supabase
    .from('listings')
    .select('slug')
    .eq('status', 'published')
  return (data ?? []).filter((l: { slug: string }) => !isCatalogQuarantined(l)).map((l: { slug: string }) => ({ slug: l.slug }))
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  const listing = await getPublishedListing(slug)
  if (!listing || !supabase) notFound()

  // Fetch up to 3 related listings in the same category, excluding the current
  // one. Q3: card columns only — the related grid never shows description.
  const { data: relatedData } = await supabase
    .from('listings')
    .select(LISTING_CARD_COLUMNS)
    .eq('status', 'published')
    .eq('category', listing.category)
    .neq('id', listing.id)
    .limit(3)

  const related: ListingCardData[] = relatedData ?? []

  const categoryLabel = CATEGORY_LABELS[listing.category] ?? listing.category
  const pricingLabel = PRICING_LABELS[listing.pricing_model] ?? listing.pricing_model
  // S4: strict https-only parse before the URL reaches <img src>.
  const logoSrc = sanitizeLogoUrl(listing.logo_url)

  return (
    <main className="max-w-content mx-auto px-4 py-12">
      {/* Claude, 2026-11-26: The software app JSON-LD was removed. Google's software-app rich result requires a rating or
          review, and this directory has neither (none may be invented), so every listing page failed validation
          (Ahrefs 11/26: 69 pages). Product does not fit either: these are third-party tools, not goods sold here. */}
      {/* Grok Bot (Crack Bot), 2026-11-09, why: BreadcrumbList for every tool page; mirrors the visible breadcrumb below. */}
      <ListingViewCounter slug={listing.slug} />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Browse Tools', path: '/servers' },
          { name: listing.name, path: `/servers/${listing.slug}` },
        ]}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-sm font-body text-charcoal/80 mb-8">
        <Link href="/" className="hover:text-gold-text transition-colors">
          Home
        </Link>
        <span className="mx-2">/</span>
        <Link href="/servers" className="hover:text-gold-text transition-colors">
          Browse Tools
        </Link>
        <span className="mx-2">/</span>
        <span>{listing.name}</span>
      </nav>

      {/* Header */}
      <div className="mb-10">
        <div className="flex items-start gap-5 mb-4">
          {logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSrc}
              alt={`${listing.name} logo`}
              className="h-16 w-16 rounded-xl object-cover flex-shrink-0"
            />
          ) : (
            <div className="h-16 w-16 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
              <span className="text-navy font-sans font-bold text-2xl">
                {listing.name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h1 className="font-display text-4xl font-bold text-navy leading-tight">
              {listing.name}
            </h1>
            <p className="font-body text-lg text-charcoal/75 mt-2">{listing.tagline}</p>
          </div>
        </div>

        {/* Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Claude Sonnet 5.5, 2026-11-12: the category label now links to its hub page. Listing pages
              linked to no category page before, so the hubs got no relevance from the pages that rank. */}
          <Link
            href={`/categories/${listing.category.replace(/_/g, '-')}`}
            className="text-xs bg-slate-100 text-charcoal rounded-full px-2.5 py-1 hover:text-gold-text transition-colors"
          >
            {categoryLabel}
          </Link>
          <span className="text-xs bg-amber-50 text-gold-text rounded-full px-2.5 py-1">
            {pricingLabel}
          </span>
          <VerifiedBadge
            verified={listing.verified}
            verifiedAt={listing.verified_at}
            showDate
          />
          {/* Claude Sonnet 5.5, 2026-12-05: label and one-sentence disclosure for a listing run by this site's own operator. */}
          <OwnOperatorLabel slug={listing.slug} />
          {listing.featured && (
            <span
              className="text-xs bg-navy text-white rounded-full px-2.5 py-1"
              title={listing.featured_until ? "Paid placement" : "Editorial selection"}
            >
              {listing.featured_until ? 'Sponsored' : 'Featured'}
            </span>
          )}
        </div>
        <OwnOperatorDisclosure slug={listing.slug} />
      </div>

      {/* Claude Sonnet 5.5, 2026-11-12: answer-first paragraph (about 50 words) for listings with reviewed
          connection data; sourced in lib/connections.ts. Renders nothing for other listings. */}
      <ConnectionLead slug={listing.slug} />

      {/* Description */}
      {/* Claude Opus 5.5, 2026-12-16: dated pricing line (Pricing as of <date>, or not published). Listings with no review keep their own notes. */}
      <PricingAccess slug={listing.slug} fallback={listing.pricing_details} />
      <section className="mb-10 max-w-content">
        <p className="font-body text-charcoal/80 leading-relaxed whitespace-pre-line">
          {listing.description}
        </p>
      </section>

      <SoftwareConnectionDetails slug={listing.slug} />
      <McpSupportNote slug={listing.slug} />
      <CatalogSources listing={listing} />
      {/* Claude Sonnet 5.5, 2026-11-12: FAQ with matching FAQPage schema for question-shaped queries. */}
      <ConnectionFaqs slug={listing.slug} />

      {/* Setup guide, when we have written one for this listing */}
      {SETUP_GUIDES[listing.slug] && (
        <section className="mb-10 max-w-content">
          <Link
            href={SETUP_GUIDES[listing.slug].path}
            className="flex items-center justify-between gap-4 rounded-lg border border-gold/40 bg-gold/5 px-5 py-4 transition-colors hover:border-gold"
          >
            <span>
              <span className="block font-sans text-xs font-bold text-gold-text">
                Setup guide
              </span>
              <span className="block font-body text-charcoal mt-1">
                {SETUP_GUIDES[listing.slug].label}
              </span>
            </span>
            <span aria-hidden="true" className="font-body text-gold-text">&rarr;</span>
          </Link>
        </section>
      )}

      {/* Technical details */}
      {(listing.mcp_repo_url || listing.mcp_install_command) && (
        <details className="mb-10 border border-slate-200 rounded-lg p-4">
          <summary className="font-sans font-semibold text-sm cursor-pointer select-none text-navy">
            Technical Details
          </summary>
          <div className="mt-4 space-y-4">
            {/* Claude, 2026-11-26: an endpoint URL prints as text to copy; linking it gave visitors and crawlers a 4XX. */}
            {listing.mcp_repo_url && isMcpEndpointUrl(listing.mcp_repo_url) && (
              <div>
                <p className="text-xs text-charcoal/80 font-sans mb-1">
                  MCP Server URL
                </p>
                <code className="block bg-slate-100 rounded px-3 py-2 font-mono text-sm text-charcoal break-all">
                  {listing.mcp_repo_url}
                </code>
                <p className="text-xs text-charcoal/75 font-body mt-1">Add this address in your MCP client. It is not a web page.</p>
              </div>
            )}
            {listing.mcp_repo_url && !isMcpEndpointUrl(listing.mcp_repo_url) && (
              <div>
                <p className="text-xs text-charcoal/80 font-sans mb-1">
                  {/* Claude Sonnet 5.5, 2026-11-23: a live endpoint is not a repository; label it by what the URL is. */}
                  {mcpUrlLabel(listing.mcp_repo_url)}
                </p>
                <CountedLink
                  slug={listing.slug}
                  kind="docs"
                  href={listing.mcp_repo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-sm text-gold-text hover:underline break-all"
                >
                  {listing.mcp_repo_url}
                </CountedLink>
              </div>
            )}
            {listing.mcp_install_command && (
              <div>
                <p className="text-xs text-charcoal/80 font-sans mb-1">
                  Install Command
                </p>
                <code className="block bg-slate-100 rounded px-3 py-2 font-mono text-sm text-charcoal break-all">
                  {listing.mcp_install_command}
                </code>
              </div>
            )}
          </div>
        </details>
      )}

      {/* CTA button */}
      {listing.external_url && (
        <div className="mb-10">
          <CountedLink
            slug={listing.slug}
            kind="site"
            href={listing.external_url}
            target="_blank"
            rel="nofollow sponsored noopener"
            className="btn-primary inline-flex items-center gap-2"
          >
            Get This Tool
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </CountedLink>
        </div>
      )}


      {/* Featured / sponsored CTA — published listings only (this page is published-only) */}
      <FeatureListingCTA
        listingId={listing.id}
        slug={listing.slug}
        listingName={listing.name}
        alreadyFeatured={Boolean(listing.featured)}
        featuredUntil={listing.featured_until ?? null}
      />

      {/* Tags */}
      {listing.tags && listing.tags.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-12">
          {listing.tags.map((tag: string) => (
            <span
              key={tag}
              className="bg-slate-100 text-xs rounded-full px-2.5 py-1 text-charcoal/75"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Related listings */}
      {related.length > 0 && (
        <section className="mb-12">
          <h3 className="font-display text-2xl font-bold text-navy mb-6">Related Tools</h3>
          <div className="grid md:grid-cols-3 gap-4">
            {related.map((rel) => (
              <ListingCard key={rel.id} listing={rel} />
            ))}
          </div>
        </section>
      )}

      <LeadGenCTA />
    </main>
  )
}

// Claude Sonnet 5.5, 2026-11-16: og:url and og:image follow this page's own canonical (see withSocial).
export async function generateMetadata(...args: Parameters<typeof buildMetadata>): Promise<Metadata> {
  return withSocial(await buildMetadata(...args))
}
