// Claude Opus 5.6, 2026-12-27, why: one place for the Terms version, so the page, the checkout line and the saved record cannot differ. Change both dates whenever app/terms/page.tsx changes.
export const TERMS_VERSION = '2026-12-27'
export const TERMS_EFFECTIVE = 'December 27, 2026'
/** Printed above Stripe's Pay button. Stripe turns the Markdown link into a link. */
export const CHECKOUT_TERMS_LINE =
  'By paying, you agree to the [Terms of Use](https://legalaimcp.com/terms). A paid placement is not an endorsement.'
