# 2026-12-07 audit close

Claude Sonnet 5.5, 2026-12-07. Branch `batch/audit-close-2026-12-07`. One commit per item so any item can be dropped. No push, no database writes.

## 1. Own-listing label in MCP and ChatGPT output

- Changed: `lib/operator-listings.ts` (new `ownOperatorLine`), `lib/mcp-results.ts` (new `operator_relationship` field on every structured listing; a line in the prose rendering), `lib/chatgpt-shortlist.ts` (same field on each shortlist item), `chatgpt-widget/widget.ts` and the generated `lib/chatgpt-widget.generated.ts` (the card shows the line). Test: `lib/own-listing-outputs.test.ts`.
- Before: the web page said "Operator's own service" for `nyclaw-custom-development`. The MCP tools (search, get, recommend), the ChatGPT shortlist and its widget said nothing.
- Why: an agent that relays the listing must say who runs it. The wording is the site's own label and sentence, read from the same constants, so the two cannot drift. Every other listing gets `null`.

## 2. Paid but not placed: alert

- Changed: `app/api/stripe/webhook/route.ts` and its test. The `PAID_NO_PLACEMENT` line now ends with `slug=<listing slug>` (only plain letters, digits and hyphens are printed, else `unknown`) and its ids are stripped to safe characters. A paid session with no `listing_id` in its metadata now prints the same line (`reason=missing_listing_id`). The ledger status write (`no_placement`) is tried twice, and the failure line (`NO_PLACEMENT_STATUS_NOT_SAVED`) now carries the session id and slug.
- Before: the line carried the session id and the listing's database id only, a paid session with no listing id wrote a warning and nothing else, and one failed status write left the ledger row `completed`.
- Why: the repo has no outbound alert channel and none was added. The alert path that exists is the estate's hourly `com.giani.legalaimcp-intake` loop (registry status live): it reads every `listing_payments` row with its listing and posts one Discord alarm per paid placement, saying `placed: NO` with a reason, with the slug, name, amount and Stripe session id and no buyer data. It already treats `status = no_placement` and "completed but the listing does not carry this session" as a problem. So the webhook's job is to write that status reliably (retry added) and to leave a log line a person or a log drain can match (slug added). Charge, checkout, prices, placement filter and responses are unchanged.
- Not covered: a paid session with no `listing_id` cannot be written to the ledger (`listing_id` is NOT NULL), so only the log line and the estate's Stripe revenue sensor see it. Closing that needs a ledger column or table change, which this batch does not make.

## 4. Shared /submit rate limit (prepared, off)

- Changed: new `lib/submit-rate-limit-shared.ts` (`checkSubmissionRate`), `app/submit/actions.ts` now calls it instead of the memory limiter directly, tests in `lib/submit-rate-limit-shared.test.ts`. SQL in `docs/ops/sql/2026-12-07/`: `rate-limit.migration.sql` (the DDL), `rate-limit.dryrun.sql` (begin, DDL, checks, rollback), `rate-limit.apply.sql` (begin, DDL, commit). None was run.
- Before: 5 valid submissions per source per hour, counted in server memory (reset on cold start, not shared between instances).
- After, flag off (the default, env `SUBMIT_RATE_LIMIT_SHARED` unset): identical to before, no network call. Flag on (the exact word `on`): one call to `legalaimcp.allow_submission` (service role only, same pattern as `submit_pilot_request`). Any failure (table missing, timeout, odd answer) falls back to the memory limit, so the form never breaks on a database problem.
- Why: the memory limit is a speed bump. Table `legalaimcp.submit_rate_hits` holds a keyed hash and a time, nothing else; RLS on, no policies, all grants revoked from public, anon and authenticated; rows over a day old are deleted by the function. New migrations belong in the property-appraisal-pro repo (see `supabase/migrations/README.md`); the SQL sits here for review and moves there when the owner applies it.
- To turn on: run dry run, then apply, then set `SUBMIT_RATE_LIMIT_SHARED=on` in Vercel and redeploy. A new env var, not a secret.

## 5. Featured criteria (no rule found, nothing invented)

- Changed: nothing on the site. This section only records what is true today.
- What the code says: `featured = true` with `featured_until` empty is an editorial pick, set by an admin by hand. Paid placements have an end date and show "Sponsored". No code, test, doc or change log states why a listing is picked. The seed file of 2026-04-13 set the first `featured` flags by hand with no stated reason.
- What the site shows today (read from the public /servers page on 2026-12-07; featured rows sort first): 8 editorial Featured listings and no paid ones: clio, cocounsel, courtlistener-mcp, harvey-ai, harvey-mcp, ironclad, luminance, smith-ai.
- What they share, from `lib/catalog-reviews.json`: all eight have a primary-source review dated 2026-11-17 and a vendor or maintainer source. That is true of every listing, so it is not a rule. They differ otherwise: 3 of 8 have a confirmed MCP server (courtlistener-mcp, harvey-mcp, ironclad), 5 do not; five categories; 7 of 8 are "contact" pricing; 5 are widely known vendors. Clio is the only one without the link-checked badge today.
- So /how-we-verify and /pricing are unchanged. The only true sentences available are the ones already there: editorial picks are labeled Featured, paid ones Sponsored, and neither is an endorsement.
- Proposed wording, for the owner to approve or replace (only if it is true): "Featured listings are picked by the owner of LegalAIMCP. They are not paid for and they are not test results. [Owner: add the rule in one sentence, for example what a listing must have to be picked.]"

## 6. Stale reviews (17 older than 30 days)

- Method: for each of the 17, every recorded source URL was fetched with `curl -sL -A "Mozilla/5.0"` (18 URLs: 16 listings with one source, imanage-work with two). Fetching and parsing were separate commands, and no fetched content was run. The parse used the repo's own `normalize` (HTML entities decoded, tags and whitespace collapsed) and `sourceFingerprint` from `lib/catalog-review.ts`, loaded through `scripts/import-reviewed-catalog.mjs`. A second read through the gate's own `readPrimarySource` gave the same hash as curl. No repo script refreshes a review date (the sensor and docs say it never does it by itself), so the change is the recorded date and one hash, by hand, with the repo's hash method.
- Result: every recorded quote is still on its page, for all 17. Nothing was gone.
- Changed in `lib/catalog-reviews.json`: `reviewed_at` is now 2026-12-07 for 16 listings (aws-document-loader-mcp, billing-ai-checkbox, canlii-legal-research, cerebra-legal-server, clio-matter-manager, courtlistener-citations-checker, courtlistener-mcp-self-hosted, diligent-compliance, freshbooks-legal-billing, german-law-mcp, lawdroid, legal-mcp-agentic, nyclaw-custom-development, pageguard-privacy-compliance, timesolv, us-legal-mcp). 15 had byte-for-byte the same source hash; `nyclaw-custom-development` had a changed page (own site), so its hash is now `4ad5b4ac...` (the quote is intact). Test: `lib/review-refresh-2026-12-07.test.ts`.
- Not refreshed: `imanage-work`. Both quotes match (the setup docs page has the same hash as in October; the product page changed). `lib/connections.test.ts` requires the setup guide date in `lib/connections.ts` to equal the review date, and that guide was not re-read in full, so moving the date would claim more than was done. Left for the owner: bump both together after a full read.
- What this is and is not: a quote check, not a full re-read of each listing against its page. The date means "the recorded quote was found again on 2026-12-07".
- Database: none needed. Live rows keep their approval; the ledger copy of the evidence is staged again by the import path the next time a listing is republished.
