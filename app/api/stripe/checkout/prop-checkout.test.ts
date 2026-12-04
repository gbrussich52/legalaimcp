// Claude Sonnet 5.5, 2026-12-03: property tests for the Featured checkout route. Stripe and the database are mocked, so nothing leaves the machine. Covers: price is only ever the catalog price, a session is created only for an eligible listing, and the return URLs round-trip any slug.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import fc from 'fast-check'
vi.mock('@/lib/supabase-admin', () => ({ getAdminClient: vi.fn() }))
vi.mock('@/lib/stripe', () => ({
  FEATURED_PRICE_CENTS: 6900,
  getStripe: vi.fn(),
  getStripePriceFeatured30d: () => 'price_test',
  isStripeConfigured: () => true,
}))
import { getAdminClient } from '@/lib/supabase-admin'
import { getStripe } from '@/lib/stripe'
import { SITE_URL } from '@/lib/constants'
import { POST } from './route'

let row: Record<string, unknown>
const create = vi.fn()

beforeEach(() => {
  create.mockReset()
  create.mockResolvedValue({ url: 'https://checkout.stripe.test/s', id: 'cs_1' })
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    maybeSingle: vi.fn(async () => ({ data: row, error: null })),
  }
  vi.mocked(getAdminClient).mockReturnValue({ from: () => builder } as unknown as ReturnType<typeof getAdminClient>)
  vi.mocked(getStripe).mockReturnValue({ checkout: { sessions: { create } } } as unknown as ReturnType<typeof getStripe>)
})

const HOUR = 3_600_000
const until = fc.oneof(
  fc.constant(null),
  fc.integer({ min: 1, max: 2000 }).map((h) => new Date(Date.now() + h * HOUR).toISOString()),
  fc.integer({ min: 1, max: 2000 }).map((h) => new Date(Date.now() - h * HOUR).toISOString()),
)
const slug = fc.oneof(
  fc.string({ unit: 'grapheme', minLength: 1, maxLength: 60 }),
  fc.string({ unit: fc.constantFrom('a', '-', '&', '#', '?', '=', '%', ' ', '+', '/', '{', '}', 'é'), minLength: 1, maxLength: 40 }),
)
const listing = fc.record({
  id: fc.uuid(),
  slug,
  name: fc.string({ maxLength: 30 }),
  status: fc.constantFrom('published', 'draft', 'pending', 'archived'),
  featured: fc.constantFrom(true, false, null),
  featured_until: until,
})

describe('checkout route properties (mocked Stripe, no network)', () => {
  it('a session is created only for a published listing with no live placement, and always at the catalog price', async () => {
    await fc.assert(
      fc.asyncProperty(listing, fc.boolean(), async (r, byId) => {
        row = r
        create.mockClear()
        const body = byId ? { listing_id: r.id } : { slug: 'x' }
        const res = await POST(new Request('https://evil.example/api/stripe/checkout', { method: 'POST', body: JSON.stringify(body) }))
        const eligible = r.status === 'published' && (!r.featured || (r.featured_until != null && Date.parse(r.featured_until) <= Date.now()))
        if (!eligible) {
          expect(create).not.toHaveBeenCalled()
          expect([400, 409]).toContain(res.status)
          return
        }
        expect(res.status).toBe(200)
        expect(create).toHaveBeenCalledTimes(1)
        const args = create.mock.calls[0][0]
        expect(args.line_items).toEqual([{ price: 'price_test', quantity: 1 }])
        expect(args.metadata.amount_cents).toBe('6900')
        expect(args.mode).toBe('payment')
      }),
      { numRuns: 200 },
    )
  })

  it('return URLs stay on the site origin and carry back exactly the listing slug', async () => {
    await fc.assert(
      fc.asyncProperty(slug, async (s) => {
        row = { id: '00000000-0000-4000-8000-000000000000', slug: s, name: 'n', status: 'published', featured: false, featured_until: null }
        create.mockClear()
        const res = await POST(new Request('https://evil.example/api/stripe/checkout', { method: 'POST', body: JSON.stringify({ slug: 'x' }) }))
        expect(res.status).toBe(200)
        const args = create.mock.calls[0][0]
        for (const u of [args.success_url, args.cancel_url]) {
          expect(u.startsWith(`${SITE_URL}/featured/`)).toBe(true)
          expect(new URL(u).searchParams.get('slug')).toBe(s)
        }
      }),
      { numRuns: 200 },
    )
  })
})
