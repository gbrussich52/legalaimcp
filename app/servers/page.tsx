import type { Metadata } from 'next'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { ListingCard } from '../components/ListingCard'
import { SearchBar } from '../components/SearchBar'
import { ListingFilters } from '../components/ListingFilters'
import { LeadGenCTA } from '../components/LeadGenCTA'
import { ItemListJsonLd, CollectionPageJsonLd, BreadcrumbJsonLd } from '../components/JsonLd'
import { LISTING_CARD_COLUMNS, type ListingCardData } from '@/lib/types'
import { CATEGORY_LABELS, PRICING_LABELS } from '@/lib/constants'
import { sanitizeSearchQuery } from '@/lib/search'
import { orderFeaturedFirst } from '@/lib/featured-order'
import { SoftwareConnectionShortlist } from '../components/SoftwareConnection'
import { withSocial } from '@/lib/seo-meta'

const PAGE_SIZE = 12

const baseMetadata: Metadata = {
  // Claude Sonnet 5.5, 2026-11-12: "legal mcp server" lands here at pos 9.2 (31 impressions, 0 clicks), but title and H1 did not
  // say "legal MCP". Title with the brand is 50 chars.
  title: 'Browse Legal MCP Servers and AI Tools',
  description:
    'Search and filter legal MCP servers and AI tools for law firms. Find tools for document processing, case management, legal research and more.',
  alternates: { canonical: 'https://legalaimcp.com/servers' },
}

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; pricing?: string; q?: string; page?: string }>
}) {
  const params = await searchParams

  // Validate category and pricing against their respective allowlists.
  // Unknown param values are ignored rather than passed to the DB query.
  const category =
    params.category && Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, params.category)
      ? params.category
      : undefined
  const pricing =
    params.pricing && Object.prototype.hasOwnProperty.call(PRICING_LABELS, params.pricing)
      ? params.pricing
      : undefined

  // Sanitize q: strip PostgREST structural chars and cap at 100 chars.
  const q = params.q ? sanitizeSearchQuery(params.q) : undefined

  const currentPage = Math.max(1, parseInt(params.page || '1', 10) || 1)

  let listings: ListingCardData[] = []
  let totalCount = 0

  if (supabase) {
    // Single query for paginated card columns + exact total count (Q3: card columns only — no description)
    let query = supabase
      .from('listings')
      .select(LISTING_CARD_COLUMNS, { count: 'exact' })
      .eq('status', 'published')
    if (category) query = query.eq('category', category)
    if (pricing) query = query.eq('pricing_model', pricing)
    if (q) query = query.or(`name.ilike.%${q}%,tagline.ilike.%${q}%`)

    // Claude Sonnet 5.5, 2026-11-22: paid placements first, then editorial, then name (lib/featured-order.ts).
    query = orderFeaturedFirst(query)
      .order('name')
      .range((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE - 1)

    const { data, count, error } = await query
    listings = error ? [] : (data ?? [])
    totalCount = count ?? 0
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE)

  // Build pagination URL helper
  function pageUrl(page: number) {
    const p = new URLSearchParams()
    if (category) p.set('category', category)
    if (pricing) p.set('pricing', pricing)
    if (q) p.set('q', q)
    if (page > 1) p.set('page', String(page))
    const qs = p.toString()
    return `/servers${qs ? `?${qs}` : ''}`
  }

  return (
    <main className="max-w-7xl mx-auto px-4 py-12">
      <ItemListJsonLd listings={listings} name="AI Tools for Law Firms" />
      {/* Claude Sonnet 5.5, 2026-12-23: SEO audit found ItemList only on /servers. Add CollectionPage and a two-step BreadcrumbList. Claude Opus 5.5, 2026-12-23: description is the page's own meta description, not new text. */}
      <CollectionPageJsonLd name="Browse Legal MCP Servers and AI Tools" description={baseMetadata.description as string} path="/servers" />
      <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Servers', path: '/servers' }]} />

      <h1 className="font-display text-4xl font-bold text-navy mb-2">
        Browse Legal MCP Servers and AI Tools
      </h1>
      {totalCount > 0 && (
        <p className="text-sm text-charcoal/80 font-body mb-2">
          {totalCount} tool{totalCount !== 1 ? 's' : ''} available
        </p>
      )}
      {/* Claude Sonnet 5.5, 2026-11-12: plain definition for "legal mcp server" and "lawtech mcp" queries. */}
      <p className="text-sm text-charcoal/80 font-body mb-2 max-w-3xl">
        A legal MCP server connects an AI assistant such as Claude to a legal tool or data source.
        This directory lists these servers along with other lawtech (legal technology) products that use AI.
      </p>
      <p className="text-sm text-charcoal/80 font-body mb-8">
        Not sure where to start?{' '}
        <Link href="/best/legal-mcp-servers" className="text-gold-text font-semibold hover:underline">
          Compare legal MCP servers and AI tools
        </Link>{' '}or see{' '}
        <Link href="/legal-software-with-mcp" className="text-gold-text font-semibold hover:underline">
          which legal software supports MCP
        </Link>
      </p>

      {/* Search + filter controls */}
      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <div className="flex-1">
          <SearchBar />
        </div>
        <ListingFilters />
      </div>

      {!q && !category && !pricing && currentPage === 1 && <SoftwareConnectionShortlist />}

      {/* Listings grid */}
      {listings.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 text-charcoal/80 font-body">
          <p className="text-lg">No tools found matching your criteria.</p>
          <p className="text-sm mt-2">Try adjusting your search or filters.</p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 mt-12" aria-label="Pagination">
          {currentPage > 1 && (
            <Link
              href={pageUrl(currentPage - 1)}
              className="px-4 py-2 text-sm font-sans text-charcoal border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Previous
            </Link>
          )}
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <Link
              key={page}
              href={pageUrl(page)}
              className={`w-10 h-10 flex items-center justify-center text-sm font-sans rounded-lg transition-colors ${
                page === currentPage
                  ? 'bg-navy text-white'
                  : 'text-charcoal border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {page}
            </Link>
          ))}
          {currentPage < totalPages && (
            <Link
              href={pageUrl(currentPage + 1)}
              className="px-4 py-2 text-sm font-sans text-charcoal border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Next
            </Link>
          )}
        </nav>
      )}

      {/* Lead gen */}
      <div className="mt-12">
        <LeadGenCTA />
      </div>
    </main>
  )
}

// Claude Sonnet 5.5, 2026-11-16: og:url and og:image follow this page's own canonical (see withSocial).
export const metadata: Metadata = withSocial(baseMetadata)
