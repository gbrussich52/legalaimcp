# 2026-12-05 legit-directory batch

Claude Sonnet 5.5, 2026-12-05. Branch `batch/legit-2026-12-05`. Seven edits, two report-only items (8 and 9, below).

## 1. /contact page

- Changed: new `app/contact/page.tsx` with the hello@legalaimcp.com mailto link and three sections (report an error, correct or remove a listing, paid placement questions). Added to the footer, the sitemap (`contact: '2026-12-05'`, fixed) and linked from "Report an error" on /how-we-verify. `lib/seo-sitemap-meta.test.ts` now covers it.
- Before: /contact returned 404.
- Why: the footer and policy pages send people to the address, with no page saying what to send. No turnaround is promised. No breadcrumb JSON-LD, because the sibling static pages (/about, /how-we-verify) have none.

## 2. Submit bot protection

- Changed: `app/submit/actions.ts` returns the normal success state without inserting when the hidden field `hp_company` is filled. It also limits each source to 5 valid submissions per hour, using `pilotSourceKey` from `lib/pilot-store.ts` and the new `lib/submit-rate-limit.ts`. `SubmitForm.tsx` renders the hidden field (off screen, `tabIndex -1`, `aria-hidden`). Field name is in `lib/submit-honeypot.ts` because a `'use server'` file can export only async functions. Tests: `app/submit/bot-protection.test.ts`.
- Before: any script could post unlimited submissions.
- Why / limits: the pilot's limit is a database function (`submit_pilot_request`), not reusable for another table without a migration, so this limit lives in server memory. It resets on cold start and is per instance. It is a speed bump. A shared limit needs a database change (not made). With no source key (local dev, missing env), the limit is skipped instead of blocking people.

## 3. Operator's own listing

- Changed: `lib/operator-listings.ts` (slug list, label, sentence), `app/components/OwnOperatorNote.tsx`. Label shows on `ListingCard` and `RoundupItem`; label plus one sentence and a link to /about shows on the detail page. Test: `lib/operator-listings.test.ts`.
- Before: nothing told a reader that the site's operator runs this listing.
- Sentence: "LegalAIMCP is built and maintained by NYClaw.io, and NYClaw.io runs this service." It reuses the /about wording ("built and maintained by NYClaw.io"). The slug does not appear in the repo (the row is in the database), so I could not confirm it exists.
- Not covered: the MCP server and ChatGPT widget listing output.

## 4. /how-we-verify register lookup

- Changed: step 3 now reads "For listings added since November 23, 2026, we look for the operator in a public company register. ... Older listings are being worked through. Each listing page says whether the lookup has been done." Date constant `REGISTER_LOOKUP_SINCE` in `lib/how-we-verify.ts`.
- Before: said the lookup happens before every listing goes up. 46 of 70 reviewed listings carry no operator record and print "We have not yet looked this operator up in a company register."
- Date source: first operator `checked_at` in `lib/catalog-reviews.json` is 2026-11-23; field shipped 2026-11-26 (`docs/changes/2026-11-24-followup.md`). Every review dated 2026-11-23 or later has an operator record, except the 2026-12-02 cut-only correction of an older listing (concord-contract-intelligence).
- Other statements untouched.

## 5. Privacy and terms

- Changed: privacy lists the free checklist email form: email address, a short label for which form was used, date and time (matches `app/checklist/actions.ts` and the `subscribers` table; the action does not set the referrer or utm columns). Privacy date is December 5, 2026. Terms date is November 23, 2026. Sitemap dates match.
- Before: both said September 19, 2026. Terms text changed in 3c8df1a (committed 2026-11-23; the code comment says 2026-11-22) with no date bump. Privacy never named the checklist form.

## 6. /best/legal-mcp-servers date

- Changed: `lib/newest-check-date.ts` takes the newest `verified_at` among the listings shown. The line now reads "Links last checked <date>", and prints nothing if no listing has a date. Test: `lib/newest-check-date.test.ts`.
- Before: fixed text "Reviewed October 17, 2026".
- Wording changed on purpose: the only date in the rows the page reads is the link-check date, and calling it "Reviewed" would claim a source review.

## 7. Home page fallbacks

- Changed: both empty-state lines in `app/page.tsx` now read "The catalog could not be loaded just now. Please try again in a minute."
- Before: "Coming soon ..." and "Categories coming soon."

## Not changed: items 8 and 9

Report only. Submit copy ("within 48 hours") is untouched.
