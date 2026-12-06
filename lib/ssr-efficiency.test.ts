import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LISTING_CARD_COLUMNS, LISTING_DETAIL_COLUMNS, CATEGORY_COLUMNS } from '@/lib/types'

// Per-request memoization shim for React.cache() in node vitest environment so we can
// verify that metadata + page render share a single DB lookup inside a request.
let requestCache = new Map<unknown, Map<string, unknown>>()

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T): T => {
      const wrapped = (...args: Parameters<T>) => {
        let fnCache = requestCache.get(fn)
        if (!fnCache) {
          fnCache = new Map()
          requestCache.set(fn, fnCache)
        }
        const key = JSON.stringify(args)
        if (!fnCache.has(key)) {
          fnCache.set(key, fn(...args))
        }
        return fnCache.get(key)
      }
      return wrapped as T
    },
  }
})

const notFoundError = new Error('NEXT_NOT_FOUND')
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw notFoundError
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/servers',
}))

type QueryCall = {
  table: string
  selectCols: string
  selectOpts?: Record<string, unknown>
  filters: Array<[string, ...unknown[]]>
}

const queryCalls: QueryCall[] = []
let mockResponder: (call: QueryCall) => { data: unknown; count?: number | null; error: null }

function makeSupabaseMock() {
  return {
    from(table: string) {
      const call: QueryCall = { table, selectCols: '', filters: [] }
      const builder: Record<string, unknown> = {
        select(cols: string, opts?: Record<string, unknown>) {
          call.selectCols = cols
          call.selectOpts = opts
          queryCalls.push(call)
          return builder
        },
        eq(col: string, val: unknown) {
          call.filters.push(['eq', col, val])
          return builder
        },
        neq(col: string, val: unknown) {
          call.filters.push(['neq', col, val])
          return builder
        },
        or(expr: string) {
          call.filters.push(['or', expr])
          return builder
        },
        order(col: string, opts?: unknown) {
          call.filters.push(['order', col, opts])
          return builder
        },
        range(from: number, to: number) {
          call.filters.push(['range', from, to])
          return builder
        },
        limit(n: number) {
          call.filters.push(['limit', n])
          return builder
        },
        single() {
          return Promise.resolve(mockResponder(call))
        },
        then(onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
          return Promise.resolve(mockResponder(call)).then(onFulfilled, onRejected)
        },
      }
      return builder
    },
  }
}

vi.mock('@/lib/supabase', () => ({
  supabase: makeSupabaseMock(),
}))

beforeEach(() => {
  requestCache = new Map()
  queryCalls.length = 0
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('SSR/DB efficiency and ISR revalidation', () => {
  it('/servers executes a single Supabase query with exact count and filters', async () => {
    mockResponder = () => ({
      data: [
        {
          id: 'l1',
          slug: 'acme-mcp',
          name: 'Acme MCP',
          tagline: 'Contract review assistant for law firms',
          category: 'document_processing',
          pricing_model: 'paid',
          verified: true,
          verified_at: '2026-11-01T00:00:00Z',
          logo_url: null,
          featured: false,
          featured_until: null,
        },
      ],
      count: 14,
      error: null,
    })

    const { default: BrowsePage } = await import('@/app/servers/page')
    const element = await BrowsePage({
      searchParams: Promise.resolve({
        category: 'document_processing',
        pricing: 'paid',
        q: 'acme',
        page: '1',
      }),
    })
    const html = renderToStaticMarkup(element)

    expect(queryCalls).toHaveLength(1)
    expect(queryCalls[0].table).toBe('listings')
    expect(queryCalls[0].selectCols).toBe(LISTING_CARD_COLUMNS)
    expect(queryCalls[0].selectOpts).toEqual({ count: 'exact' })
    expect(queryCalls[0].filters).toContainEqual(['eq', 'status', 'published'])
    expect(queryCalls[0].filters).toContainEqual(['eq', 'category', 'document_processing'])
    expect(queryCalls[0].filters).toContainEqual(['eq', 'pricing_model', 'paid'])
    expect(queryCalls[0].filters).toContainEqual(['or', 'name.ilike.%acme%,tagline.ilike.%acme%'])
    expect(html).toContain('14 tools available')
    expect(html).toContain('Acme MCP')
  })

  it('/servers/[slug] deduplicates the listing lookup across metadata + page and exports revalidate = 300', async () => {
    const sampleListing = {
      id: 'l1',
      slug: 'acme-mcp',
      name: 'Acme MCP',
      tagline: 'Legal AI contract workflow tool for firms.',
      description: 'Full description for Acme MCP.',
      category: 'document_processing',
      mcp_repo_url: null,
      mcp_install_command: null,
      external_url: 'https://acme.example.com',
      pricing_model: 'paid',
      pricing_details: null,
      tags: ['contracts'],
      logo_url: null,
      featured: false,
      featured_until: null,
      verified: true,
      verified_at: '2026-11-01T00:00:00Z',
    }

    mockResponder = (call) => {
      if (call.selectCols === LISTING_DETAIL_COLUMNS) {
        return { data: sampleListing, error: null }
      }
      return { data: [], error: null }
    }

    const mod = await import('@/app/servers/[slug]/page')
    expect(mod.revalidate).toBe(300)

    const params = Promise.resolve({ slug: 'acme-mcp' })
    const meta = await mod.generateMetadata({ params })
    expect(meta.title).toContain('Acme MCP')

    const element = await mod.default({ params })
    const html = renderToStaticMarkup(element)
    expect(html).toContain('Acme MCP')

    const detailQueries = queryCalls.filter((c) => c.selectCols === LISTING_DETAIL_COLUMNS)
    expect(detailQueries).toHaveLength(1)
  })

  it('/servers/[slug] still triggers notFound() when the listing does not exist', async () => {
    mockResponder = () => ({ data: null, error: null })
    const mod = await import('@/app/servers/[slug]/page')
    await expect(mod.default({ params: Promise.resolve({ slug: 'missing-tool' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    )
  })

  it('/categories/[slug] deduplicates the category lookup across metadata + page and exports revalidate = 300', async () => {
    mockResponder = (call) => {
      if (call.table === 'categories' && call.selectCols === CATEGORY_COLUMNS) {
        return {
          data: {
            slug: 'legal-research',
            name: 'Legal Research',
            description: 'AI legal research tools.',
            icon: 'scale',
            display_order: 1,
          },
          error: null,
        }
      }
      return { data: [], error: null }
    }

    const mod = await import('@/app/categories/[slug]/page')
    expect(mod.revalidate).toBe(300)

    const params = Promise.resolve({ slug: 'legal-research' })
    const meta = await mod.generateMetadata({ params })
    expect(meta.alternates?.canonical).toBe('https://legalaimcp.com/categories/legal-research')

    const element = await mod.default({ params })
    expect(element).toBeTruthy()

    const singleCategoryQueries = queryCalls.filter(
      (c) => c.table === 'categories' && c.selectCols === CATEGORY_COLUMNS,
    )
    expect(singleCategoryQueries).toHaveLength(1)
  })

  it('/best/[slug] exports revalidate = 300', async () => {
    const mod = await import('@/app/best/[slug]/page')
    expect(mod.revalidate).toBe(300)
  })
})
