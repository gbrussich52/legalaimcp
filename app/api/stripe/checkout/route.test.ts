import { beforeEach, expect, it, vi } from 'vitest'
// Claude Sonnet 5.5, 2026-11-22: checkout must refuse editorial picks so a vendor never pays to lose an open-ended placement.
vi.mock('@/lib/supabase-admin', () => ({ getAdminClient: vi.fn() }))
vi.mock('@/lib/stripe', () => ({
  FEATURED_PRICE_CENTS: 6900,
  getStripe: vi.fn(),
  getStripePriceFeatured30d: () => 'price_test',
  isStripeConfigured: () => true,
}))
import { getAdminClient } from '@/lib/supabase-admin'
import { getStripe } from '@/lib/stripe'
import { POST } from './route'

let row: Record<string, unknown>
let selected: string
const create = vi.fn()

function req(body: Record<string, unknown> = { slug: 'acme' }) {
  return new Request('https://example.com/api/stripe/checkout', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  create.mockResolvedValue({ url: 'https://checkout.stripe.test/s', id: 'cs_1' })
  selected = ''
  const builder = {
    select: vi.fn((cols: string) => { selected = cols; return builder }),
    eq: vi.fn(() => builder),
    maybeSingle: vi.fn(async () => ({ data: row, error: null })),
  }
  vi.mocked(getAdminClient).mockReturnValue({ from: () => builder } as unknown as ReturnType<typeof getAdminClient>)
  vi.mocked(getStripe).mockReturnValue({ checkout: { sessions: { create } } } as unknown as ReturnType<typeof getStripe>)
})

it('refuses an editorial pick with 409 and creates no session', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: true, featured_until: null }
  const res = await POST(req())
  expect(res.status).toBe(409)
  expect(await res.json()).toEqual({ error: 'This listing is already featured by our editors. There is nothing to buy.' })
  expect(create).not.toHaveBeenCalled()
  expect(selected).toContain('featured_until')
})

it('still sells to a listing that is not featured', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  const res = await POST(req())
  expect(res.status).toBe(200)
  expect(create).toHaveBeenCalledTimes(1)
})

it('configures B2B Stripe Checkout options (PDF invoice, expiry recovery, promo codes, submit copy)', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  const res = await POST(req())
  expect(res.status).toBe(200)
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      mode: 'payment',
      invoice_creation: { enabled: true },
      after_expiration: { recovery: { enabled: true } },
      allow_promotion_codes: true,
      custom_text: {
        submit: {
          message:
            'One-time $69 payment for 30 days. No auto-renewal. Sponsored placement activates within ~5 minutes, with a Stripe PDF invoice emailed automatically. By paying, you agree to the [Terms of Use](https://legalaimcp.com/terms). A paid placement is not an endorsement.',
        },
      },
    }),
  )
})

// Claude Sonnet 5.5, 2026-11-23: a second purchase inside an active paid term restarts the 30 days and loses the unused ones.
it('still sells a renewal once the paid term has ended', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: true, featured_until: '2020-01-01T00:00:00Z' }
  expect((await POST(req())).status).toBe(200)
})

it('refuses a second purchase during an active paid term with 409', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: true, featured_until: '2099-01-01T00:00:00Z' }
  const res = await POST(req())
  expect(res.status).toBe(409)
  expect(await res.json()).toEqual({ error: 'This listing already has a paid placement. You can renew after it ends.' })
  expect(create).not.toHaveBeenCalled()
})

// Claude Sonnet 5.5, 2026-12-02: the shared Stripe account is branded NYClaw; the page must say LegalAIMCP.
it('sets the Checkout display name to LegalAIMCP', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  expect((await POST(req())).status).toBe(200)
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({ branding_settings: { display_name: 'LegalAIMCP' } }),
  )
})

it('forwards trimmed optional customer_email to Stripe Checkout when provided', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  const res = await POST(req({ slug: 'acme', customer_email: '  buyer@lawfirm.com  ' }))
  expect(res.status).toBe(200)
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({ customer_email: 'buyer@lawfirm.com' }),
  )
})

it('treats blank or whitespace customer_email as omitted and keeps 1-click checkout working', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  for (const body of [{ slug: 'acme' }, { slug: 'acme', customer_email: '' }, { slug: 'acme', customer_email: '   ' }]) {
    create.mockClear()
    const res = await POST(req(body))
    expect(res.status).toBe(200)
    expect(create).toHaveBeenCalledTimes(1)
    const params = create.mock.calls[0][0] as Record<string, unknown>
    expect('customer_email' in params).toBe(false)
  }
})

it('rejects malformed or overlong customer_email with 400 and creates no session', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  const bad = await POST(req({ slug: 'acme', customer_email: 'not-an-email' }))
  expect(bad.status).toBe(400)
  expect(await bad.json()).toMatchObject({ error: 'Enter a valid email address or leave it blank.' })

  const tooLong = await POST(req({ slug: 'acme', customer_email: `${'a'.repeat(250)}@b.com` }))
  expect(tooLong.status).toBe(400)
  expect(create).not.toHaveBeenCalled()
})

// Claude Opus, 2026-12-25: the webhook tells this site's sessions from other products' on the shared Stripe account;
// metadata.app is the explicit namespace for that, set next to the older keys.
it('marks the session and the payment intent with metadata app legalaimcp, keeping the older keys', async () => {
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  expect((await POST(req())).status).toBe(200)
  const args = create.mock.calls[0][0]
  expect(args.metadata).toMatchObject({ app: 'legalaimcp', listing_id: 'l1', slug: 'acme', product: 'featured_30d' })
  expect(args.payment_intent_data.metadata).toMatchObject({ app: 'legalaimcp', listing_id: 'l1', slug: 'acme', product: 'featured_30d' })
})

// Claude Opus 5.6, 2026-12-27, why: the Terms line and the saved version must survive later edits.
it('shows the agreement above Pay and saves the Terms version', async () => {
  const { CHECKOUT_TERMS_LINE, TERMS_VERSION } = await import('@/lib/terms')
  row = { id: 'l1', slug: 'acme', name: 'Acme', status: 'published', featured: false, featured_until: null }
  expect((await POST(req())).status).toBe(200)
  const args = create.mock.calls[0][0]
  expect(args.custom_text.submit.message.endsWith(CHECKOUT_TERMS_LINE)).toBe(true)
  expect(args.custom_text.submit.message.length).toBeLessThanOrEqual(1200)
  expect(args.metadata.terms_version).toBe(TERMS_VERSION)
})
