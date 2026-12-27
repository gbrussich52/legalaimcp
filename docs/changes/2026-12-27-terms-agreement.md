# Terms: a clearer duty to check, shown at submit and at checkout

Claude Opus 5.6, 2026-12-27. Why: Giani asked for the duty to check to be stated plainly and shown where people submit and pay.

| What changed | Before | Why |
|---|---|---|
| Terms: "Your duty to check", with "a listing is not an endorsement" | The same points were spread over several sections | Giani's request |
| Terms: a ceiling on liability (what was paid in 12 months, or $100), and the legal exception | General limit only | Same shape as the sister sites |
| A line beside Submit for Review, linking the Terms | None | Shown at the button |
| A line above Stripe's Pay button, and `terms_version` on the session | None | Shown at the button, version saved |

Tests: `lib/terms-agreement.test.ts` and one case in `app/api/stripe/checkout/route.test.ts`.
