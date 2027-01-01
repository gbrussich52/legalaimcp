import { CHECKOUT_TERMS_LINE, TERMS_VERSION } from '@/lib/terms'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminClient } from '@/lib/supabase-admin'
import { SITE_NAME, SITE_URL } from '@/lib/constants'
import {
  FEATURED_DURATION_DAYS,
  featuredState,
  formatFeaturedPrice,
} from '@/lib/featured-pricing'
import {
  FEATURED_PRICE_CENTS,
  getStripe,
  getStripePriceFeatured30d,
  isStripeConfigured,
} from '@/lib/stripe'

export const runtime = 'nodejs'

const optionalCustomerEmailSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().email().max(254).optional(),
)

const bodySchema = z
  .object({
    listing_id: z.string().uuid().optional(),
    slug: z.string().min(1).max(200).optional(),
    customer_email: optionalCustomerEmailSchema,
  })
  .refine((b) => Boolean(b.listing_id || b.slug), {
    message: 'listing_id or slug is required',
  })

export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: 'Stripe is not configured. Set STRIPE_SECRET_KEY (and STRIPE_PRICE_FEATURED_30D) in the environment.' },
      { status: 503 },
    )
  }

  const stripe = getStripe()
  if (!stripe) {
    return NextResponse.json({ error: 'Stripe unavailable' }, { status: 503 })
  }

  const priceId = getStripePriceFeatured30d()
  if (!priceId) {
    return NextResponse.json(
      { error: 'STRIPE_PRICE_FEATURED_30D is not set. Create a $69 Price in Stripe and add the id to env.' },
      { status: 503 },
    )
  }

  let json: unknown
  try {
    json = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    const hasEmailIssue = parsed.error.issues.some((issue) => issue.path[0] === 'customer_email')
    return NextResponse.json(
      {
        error: hasEmailIssue
          ? 'Enter a valid email address or leave it blank.'
          : 'listing_id or slug is required',
        issues: parsed.error.issues,
      },
      { status: 400 },
    )
  }

  let listing: {
    id: string
    slug: string
    name: string
    status: string
    featured: boolean | null
    featured_until: string | null
  } | null = null
  try {
    const db = getAdminClient()
    let query = db.from('listings').select('id, slug, name, status, featured, featured_until')
    if (parsed.data.listing_id) {
      query = query.eq('id', parsed.data.listing_id)
    } else {
      query = query.eq('slug', parsed.data.slug as string)
    }
    const { data, error } = await query.maybeSingle()
    if (error) {
      console.error('[stripe/checkout] listing lookup failed', error.message)
      return NextResponse.json({ error: 'Failed to look up listing' }, { status: 500 })
    }
    listing = data
  } catch (err) {
    console.error('[stripe/checkout] admin client unavailable', err)
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 })
  }

  if (!listing) {
    return NextResponse.json({ error: 'Listing not found' }, { status: 404 })
  }
  if (listing.status !== 'published') {
    return NextResponse.json(
      { error: 'Only published listings can purchase Featured' },
      { status: 400 },
    )
  }

  // Claude Sonnet 5.5, 2026-11-22: refuse editorial picks (featured, no end date). A payment would
  // stamp featured_until and the expiry cron would then remove a placement that had no end.
  // Claude Sonnet 5.5, 2026-11-23: also refuse during an active paid term. A second payment restarts the
  // 30 days at the new payment and loses the unused days. Same helper as the buy box, so they agree.
  const state = featuredState(listing.featured, listing.featured_until, new Date())
  if (state === 'editorial') {
    return NextResponse.json(
      { error: 'This listing is already featured by our editors. There is nothing to buy.' },
      { status: 409 },
    )
  }
  if (state === 'paid-active') {
    return NextResponse.json(
      { error: 'This listing already has a paid placement. You can renew after it ends.' },
      { status: 409 },
    )
  }

  // Checkout returns to this product, never to a caller-supplied Origin.
  const origin = SITE_URL
  const priceDisplay = formatFeaturedPrice(FEATURED_PRICE_CENTS)

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price: priceId, quantity: 1 }],
      ...(parsed.data.customer_email ? { customer_email: parsed.data.customer_email } : {}),
      success_url: `${origin}/featured/success?session_id={CHECKOUT_SESSION_ID}&slug=${encodeURIComponent(listing.slug)}`,
      cancel_url: `${origin}/featured/cancel?slug=${encodeURIComponent(listing.slug)}`,
      invoice_creation: { enabled: true },
      after_expiration: { recovery: { enabled: true } },
      allow_promotion_codes: true,
      // Claude Sonnet 5.5, 2026-12-02: the Stripe account is shared with NYClaw, so Checkout headed
      // the page "NYClaw.io". Six vendors opened it and left. This overrides the name shown at the top
      // of this session only, so the account's own branding is untouched.
      branding_settings: { display_name: SITE_NAME },
      custom_text: {
        submit: {
          message: `One-time ${priceDisplay} payment for ${FEATURED_DURATION_DAYS} days. No auto-renewal. Sponsored placement activates within ~5 minutes, with a Stripe PDF invoice emailed automatically. ${CHECKOUT_TERMS_LINE}`,
        },
      },
      // Claude Opus, 2026-12-25: `app` is the explicit namespace the webhook reads to tell this site's sessions from
      // other products' on the shared Stripe account. The older keys stay, so sessions from before still count.
      metadata: {
        app: 'legalaimcp',
        listing_id: listing.id,
        slug: listing.slug,
        product: 'featured_30d',
        amount_cents: String(FEATURED_PRICE_CENTS),
        terms_version: TERMS_VERSION, // Claude Opus 5.6, 2026-12-27: the Terms the buyer agreed to at Pay
      },
      // Keep amount visible in session for webhook audit even if Price changes later.
      payment_intent_data: {
        metadata: {
          app: 'legalaimcp',
          listing_id: listing.id,
          slug: listing.slug,
          product: 'featured_30d',
        },
      },
    })

    if (!session.url) {
      return NextResponse.json({ error: 'Checkout session missing URL' }, { status: 500 })
    }

    return NextResponse.json({ url: session.url, session_id: session.id })
  } catch (err) {
    console.error('[stripe/checkout] session create failed', err)
    return NextResponse.json({ error: 'Failed to create Checkout Session' }, { status: 502 })
  }
}
