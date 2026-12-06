# 2026-12-05 legit-directory batch

Claude Sonnet 5.5, 2026-12-05. Branch `batch/legit-2026-12-05`. Seven edits, two report-only items (8 and 9, below), then a second pass (A refund line, B operator records) at the end.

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

## Second pass A. Refund line

- Changed: /pricing (next to the price, and as a new FAQ item "Can I get a refund?") and /terms (paid placement section) carry the owner-approved line: "If we remove the listing, or it fails our checks, during the 30 days, we refund the $69 in full. Otherwise there is no refund once the placement is live. Write to hello@legalaimcp.com." /pricing also says "Payment does not change what we check or what a listing page says." The /pricing text is built from the price and day constants, so it cannot drift. Terms "Effective" date is now December 5, 2026; sitemap `terms` date and its test match.
- Before: no refund terms anywhere. Approved by the owner in chat on 2026-12-05.
- Not changed: checkout code and Stripe. The refund itself is by email, by hand.

## Second pass B. Operator register records

Source: the 46 research leads in the 2026-12-05 lookup file, treated as leads. Each found register entry was fetched again on 2026-12-05 before it was written. Only the `operator` key was added to a review record; no claim, source or `listing_sha256` changed.

- Found, 16 added: the 15 listings from the lookup plus `courtlistener-mcp` (owner re-verified: exact name, and the tax number on the vendor's donate page matched the IRS record; the number itself is not written anywhere). Ten rest on a GLEIF record (re-read through the GLEIF API for the same record); the others on SEC EDGAR, New York DOS, Oregon, Companies House, the Estonian register and ProPublica. `lex-machina` says "matched on exact name only" in the status text (the shape has no note field on a found record).
- Looked, found nothing, 11 added as `not_found` with a note naming the registers tried and the date. Where a same-name entry exists but nothing ties it to the vendor (Checkbox, Diligent, Smith.ai, Luminance), the note says so and the entry is not recorded as the operator. Where a register has no open search, the note says we could not check it.
- No company stated, 14 added as `not_found` with a note that the project names no company. No individual's name is recorded.
- `canlii-legal-research` reuses the Aralsura Solutions LLP record already on file for `vaquill-ai` (same vendor, same two readers, dated 2026-11-23).
- Left out: `nyclaw-custom-development` (owner has not chosen the entity name); `cerebra-legal-server` and `kira-systems` (vendor pages blocked us, so no entity name and no search was run); `german-law-mcp` (the vendor names a Swedish AB with a number, but the Swedish registers blocked us). The shape cannot say "we could not read the register", and "We did not find" would mislead there.
- Before: 46 of 70 reviewed listings printed "We have not yet looked this operator up in a company register." Now 4 of 70 do.
- Weak spot: the fixed words on a `not_found` record read "We did not find the operator in a public company register." For a real company whose register has no open search (for example Supabase, Inc.) the note explains the limit. If that reads too harsh, the fix is a new shape field, which the admission gate and page schema would need first.

## Held back: 11 "nothing found" operator records (Claude Fable 5.2, 2026-12-05)

**What changed:** the operator records for billing-ai-checkbox, composio-legal-toolkit, diligent-compliance, gavel,
invoice-my-clients-mcp, lawdroid, luminance, smith-ai, smokeball, supabase-legal-mcp and timesolv were removed again before ship.
**Prior behavior (in the commit before this one):** each page would have said "We did not find the operator in a public company register."
**Why:** each vendor names a real company, and the lookups failed because the registers we could reach have no open search
(Delaware) or needed a sign-in, or because nothing on the vendor's page tied a same-name entry to the vendor. Saying "did not find"
on that basis would mislead a reader about a real company. These pages keep "not yet looked" until a lookup settles it either way.
The 14 projects that name no company keep their record, since that statement is exact.
