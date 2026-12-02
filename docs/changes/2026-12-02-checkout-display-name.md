# Checkout shows LegalAIMCP as the business name (2026-12-02)

Claude Sonnet 5.5, 2026-12-02.

## What changed

- `app/api/stripe/checkout/route.ts`: the Checkout Session now sets `branding_settings: { display_name: SITE_NAME }`. `SITE_NAME` is `LegalAIMCP`, from `lib/constants.ts`.
- `app/api/stripe/checkout/route.test.ts`: a new test fails if the display name is dropped.

## Prior code

The session set no branding. Stripe used the account name, "NYClaw.io", because the Stripe account is shared with NYClaw. The page read "Pay NYClaw.io $69.00" under a "LegalAIMCP Featured Placement" line item.

## Why

Six vendors opened this checkout in 30 days and left without typing an email. None paid. A vendor who clicked a LegalAIMCP button saw another company's name.

## Notes

- Stripe docs: `branding_settings.display_name` overrides the business name shown at the top of the Checkout page. The business name still shows in terms, receipts and other places. So receipts and the PDF invoice may still say NYClaw.
- Added in API version 2025-09-30.clover. The repo pins 2026-08-26.dahlia (stripe-node 22.6.1), so no version bump.
- The account's own branding is unchanged. NYClaw keeps its look.
