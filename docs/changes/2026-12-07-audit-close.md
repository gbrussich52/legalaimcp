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

## 8. Named leftovers

- (a) Venley, "Prices in USD": confirmed, claim kept. On `https://venley.ai/precios` (curl, 2026-12-07) the vendor says: "Los precios están en USD y el cobro en bolívares se calcula a la tasa oficial BCV del día del pago." The FAQ also says "se muestran en USD + IVA". The quote check reads the full sentence on the page (the stored hash for that page is unchanged). The review already holds the 5 sources the gate allows, so the sentence is not added as a sixth. It is reported here. Nothing changed. Note for the owner: the listing does not say that the bill in bolivars is set at the BCV rate on payment day. That is a fact a Venezuelan buyer may want.
- (b) captainlegal: the terms quote `without restriction or reservation, the entire contractual relationship between Camines LLC` was a fragment. It is now the full sentence from Article 1 of `https://www.captain.legal/us/terms.html`: `These Terms of Service (the "Terms") govern, without restriction or reservation, the entire contractual relationship between Camines LLC ("Captain.Legal") and any user, whether consumer or professional (the "User"), placing an order on www.captain.legal.` It matches on the live page under the gate's normalize. The page changed since 2026-11-22, so the source hash moved to `aed122a8...` (read through the gate's own fetch). The listing text is unchanged, so `listing_sha256` is unchanged and no database change is needed for the listing. Test: `lib/captainlegal-quote.test.ts` (fails on the old fragment).
- (c) Concord: one unauthenticated `initialize` handshake, run with `node scripts/realness.mjs --endpoint https://app.concord.app/mcp` on 2026-12-07. Result: "https://app.concord.app/mcp is reachable and sign-in is required." The server gave no server name and no tool list without sign-in, so by the rule given the listing is not changed. The listing still says "our one handshake request was refused and we did not sign in". That is now a little off: this try was not refused, it asked for sign-in. Owner call: a reword to "answers and asks for sign-in" needs the admission path and its DB ledger step, so it was not made here. No login, no tool call.

## 9. Blog (`lib/blog.ts`): report only, no edit

Six posts. All were first dated in April or May 2026 and were last updated 2026-10-27 (41 days before today).

| Post | Date | Updated |
|---|---|---|
| courtlistener-mcp-inside-claude | 2026-05-14 | 2026-10-27 |
| general-legal-mcp-server-first-law-firm | 2026-05-16 | 2026-10-27 |
| anthropic-enters-legal-ai-what-it-means | 2026-05-20 | 2026-10-27 |
| what-is-mcp-for-law-firms | 2026-04-10 | 2026-10-27 |
| ai-contract-review-tools-compared | 2026-04-08 | 2026-10-27 |
| compliance-considerations-ai-law-firms | 2026-04-05 | 2026-10-27 |

Checked against the live catalog on 2026-12-07: no plain contradiction found, so nothing was changed.
- No post states a listing count or a price. The contract post names Luminance, Ironclad and Kira; all three are live listings (`luminance`, `ironclad`, `kira-systems`). Its Ironclad statement (search is read-only, obligation tools need the add-on) matches the Ironclad listing word for word in substance.
- The CourtListener post links `/guides/connect-claude-to-courtlistener` and `/servers`; both answer 200. It links to `/mcp`, which answers 200.
- The General Legal post names no listing. There is no General Legal listing in the catalog (`/servers/general-legal-mcp` is 404). The post links the vendor's own pages, so this is not a false statement. If the owner wants a listing for it, that goes through the admission path.
- The posts say "We reviewed public documentation" and describe events of May 2026 (Free Law Project announcement of May 12, Anthropic offering of May 12). Those are dated facts, not claims about today.
- Not re-fetched: the external source links in each post (Free Law Project, Anthropic, ABA, MCP spec). That is outside this item. The Kira link (`litera.com/capabilities/review`) answers 403 to curl, so it could not be checked from here.

## 3. Checkout ownership gap: report only

Today `app/api/stripe/checkout/route.ts` takes a `listing_id` or `slug` and starts a Stripe session. Nothing checks that the buyer owns or speaks for the listing. Anyone can pay to feature or sponsor any listing, and the paid placement then shows a "Sponsored" badge on a vendor page the vendor never asked for. The payment path was not changed.

Options, with the cost to a real buyer (a vendor who wants to be featured):
1. Work-email check. The buyer enters an email at the listing's own domain and clicks a link before the Stripe session opens. Cost to the buyer: needs a company mailbox and one extra step (about two minutes); fails for vendors that use a different mail domain, and for open-source maintainers with only a GitHub address. Cost to us: an email service, which the app does not have today.
2. Pay now, place after review. Take payment with manual capture (hold, not charge) and place the listing only after the owner approves. Cost to the buyer: a wait (hours to a day) and a held charge on the card. A rejected buyer is released with no charge. Cost to us: daily manual review; Stripe holds expire after 7 days.
3. Proof on the vendor site. The buyer puts a short code in a meta tag or a file on the vendor domain (or sends one mail from that domain to hello@legalaimcp.com). Cost to the buyer: needs site or DNS access, usually a developer; open-source repos can use a line in the README. Strongest proof, most friction.

Item 2's alert (`PAID_NO_PLACEMENT`) does not replace any of these. It tells the owner after the fact; it does not stop a wrong payment. Suggested order if the owner wants a fix: option 2 (no new service, small change, the owner already sees every paid placement), then option 1.

## 7. Single-source listings (29)

Result: 21 of 29 gained a second source. 8 did not.

Method: for each listing, a second page on the same vendor site or in the same repository was fetched with curl, and one exact quote that backs a claim the listing already makes was picked. Each quote was then re-read through the gate's own `readPrimarySource` and `normalize`, and the gate's `sourceFingerprint` was stored as the hash. `reviewed_at` was not touched: adding a source is not a re-read of the listing. No listing text changed, so `listing_sha256` is unchanged. The ledger copy of the evidence picks up the new sources the next time the import path stages these listings (no SQL written, none needed for the live page). Test: `lib/second-sources-2026-12-07.test.ts`.

Gained a second source (21): aws-document-loader-mcp (pyproject, Apache-2.0), canlii-legal-research (LICENSE), composio-legal-toolkit (auth doc), diligent-compliance (Policy Manager page), german-law-mcp (ansvar.eu pricing), harvey-ai (Vault page), harvey-mcp (developers.harvey.ai llms.txt), invoice-my-clients-mcp (API features page), lawdroid (Copilot page), legal-mcp-agentic (LICENSE), lex-machina (vendor blog), nyclaw-custom-development (nyclaw.io/services), open-legal-compliance-mcp (LICENSE), pageguard-privacy-compliance (package.json), paymo-time-tracker-mcp (pyproject), regulationsgov-mcp (1102tools.com), relativity, smith-ai (pricing), smokeball (features), timesolv (features), us-legal-mcp (LICENSE).

Weak spots the owner may want to read: aws and paymo quotes are config lines, not prose. paymo has no LICENSE file at the repo root, so its MIT claim has no second source (the quote backs only "MCP server for Paymo time tracking"). The legal-mcp-agentic, open-legal-compliance-mcp and us-legal-mcp quotes are license-file headers and back the license only. The lawdroid quote is the Builder blurb repeated on the Copilot page (lawdroid.ai is JS-only). The harvey-mcp quote is one index line of the vendor's llms.txt.

Could not gain one (8):
- billing-ai-checkbox: checkbox.ai pages have no invoice-review or pricing content; the pricing page is 404.
- cerebra-legal-server: no LICENSE file. Its `package.json` says "ISC" while the listing says MIT (from the README). Possible listing error, left for the owner.
- clio-matter-manager: the repo holds only a README, package.json and source; nothing that backs a listed claim.
- cocounsel: the best candidate duplicated the existing quote; no second page found that adds one.
- courtlistener-citations-checker, courtlistener-mcp-self-hosted: LICENSE text found, but the quote does not name MIT, so it was judged too weak. Not added.
- freshbooks-legal-billing: only a planning doc in the repo (and no LICENSE). Judged too weak.
- kira-systems: litera.com answers 403 (bot wall) to curl on every path. Not worked around.
