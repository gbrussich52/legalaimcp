<!-- Claude Sonnet 5.5, 2026-12-03: one report for the bug map, property tests, invariants, dead code and speed work on LegalAIMCP. Tests and this report only; no product code changed. -->
# LegalAIMCP: bugs, invariants, dead code and speed (2026-12-03)

Base: `origin/main` at ee842f7. Branch `test/property-tests-2026-12-03`. Changes: `fast-check` 4.x added as a devDependency (plus lockfile), three new test files, this report. No product file was edited. All tests are pure and offline: Stripe and Supabase are mocked, no `.env` was read, nothing called the live site.

New files:
- `lib/prop-bugs.test.ts` (8 tests, one property per fixed bug)
- `lib/prop-invariants.test.ts` (16 tests: 15 invariants, I5 has a second sub-test I5b)
- `app/api/stripe/checkout/prop-checkout.test.ts` (2 tests, mocked Stripe and database; counted in invariants I-C1 and I-C2 below)

A property test is evidence over random cases, not a formal proof. `it.fails` marks a counterexample found on current main: the test passes while the bug exists and will start failing when it is fixed.

## Part 1. Bug map (29 commits match the regex)

"Guarded" means a test file named in the fix commit, or found by name search, covers that behavior. I did not mutation-test those. Pure = the broken logic is pure code a property test can reach.

| Commit | What broke | File | Guarded | Pure |
|---|---|---|---|---|
| 5ba06af | GSC defects: Article JSON-LD, /chatgpt canonicals, /best intent, Casetext copy | app pages, lib | yes, lib/seo-sitemap-meta.test.ts, chatgpt-pages-seo.test.ts, seo-gap-content.test.ts | no |
| 852f9c7 | MCP endpoint URLs printed as repository links, 4XX in Ahrefs | lib/mcp-endpoint.ts | yes, lib/mcp-endpoint.test.ts | yes (property B7) |
| 03e2e01 | Dead CourtListener README URL | lib/connections.ts | yes, lib/connections.test.ts | no (data) |
| abbca3f | Titles and descriptions outside Ahrefs length limits | lib/seo-meta.ts | yes, lib/seo-meta.test.ts | yes (B8) |
| acde1d2 | Mixed brand titles, operator line | app pages | yes, lib/server-title.test.ts | partly |
| 2394ea6 | MCP search cut by verified, not relevance | lib/search.ts, app/api/mcp/route.ts | yes, lib/search.test.ts | yes (B4) |
| 9956ab5 | Stale source review, connector prerequisites | lib/catalog-reviews.json, connections.ts | indirect, lib/catalog-evidence.test.ts | no (data) |
| 6060bdd | Reviewed pricing note not shown | servers/[slug]/page.tsx, scripts | partial, lib/catalog-artifact-evidence.test.ts | no |
| 1a8ba03 | Catalog claims not source-backed | lib/catalog-review.ts, admin actions | yes, lib/catalog-review.test.ts, app/admin/actions.test.ts | partly, covered |
| 218f4c5 | Misattributed product listed | admin actions, catalog-review | yes, app/admin/actions.test.ts | partly, covered |
| 4ebf2a5 | Low-contrast text (Lighthouse) | CSS | no test found | no |
| 1629627 | Low-contrast charcoal text | CSS | no test found | no |
| ef58904 | Launch baseline: privacy, terms, 404, meta | many | no test found | no |
| b93dcb8 | Category counts keyed by DB value, cards read the URL slug | lib/category-counts.ts | yes, lib/category-counts.test.ts | yes (B6) |
| 4d14828 | Weekly job could not read the CLI token under launchd | scripts/weekly/run.sh | no test found | no |
| 835bf41 | Missing og:image | app/opengraph-image.tsx | partly, lib/seo-sitemap-meta.test.ts mentions it | no |
| 02c5c84 | /api/mcp crawled via robots.txt | app/robots.ts | partly, lib/chatgpt-pages-seo.test.ts mentions robots | no |
| 7b2eabd | Fake lastmod dates in sitemap | app/sitemap.ts | partly, lib/seo-sitemap-meta.test.ts | no |
| bc7397a | glama.json not served at /.well-known | next.config.js | no test found | no |
| 284904d | No site-wide not-legal-advice notice | layout | no test found | no |
| f3d0065 | Unbacked trust claims, "Verified" not earned | VerifiedBadge, curate.mjs | yes, lib/curate-exit.test.ts, lib/mcp-results.test.ts | partly, covered |
| e6d3b4f | Bot-blocked links reported as broken | scripts/curate.mjs | yes, lib/link-probe.test.ts | partly, covered |
| c32bb99 | Test commit: admin auth, lockout, approval (10 to 86 tests) | tests | is the test | n/a |
| 7d04ef5 | No CSRF same-origin check on admin | lib/origin.ts | yes, lib/origin.test.ts (added in c32bb99) | yes (B3) |
| f5b5bf4 | logo_url rendered raw into img src | lib/logo-url.ts | yes, lib/logo-url.test.ts | yes (B2) |
| 243bfd1 | Search text went raw into a PostgREST or() string; no lockout | lib/search.ts, password.ts | yes, lib/search.test.ts, password.test.ts | yes (B1) |
| 35da196 | Code audit, critical fixes | admin, supabase-admin | partly, app/admin/actions.test.ts | no |
| 0bf1bc9 | Missing rel noopener on CTA links | CTA component | partly, lib/check-this-yourself.test.ts | no |

Also covered although the word "fix" is not in the subject: `fb392e6` (2026-09-04, signed admin session replaced the fixed cookie "authenticated"), property B5. One fix, `featuredState` editorial vs paid (3c8df1a, 2026-11-22), is checked as invariants I7 and I-C1, with a mutation run.

Count: 29 rows, 12 have pure logic a property can cover, 8 got a property (B1 to B8 below), plus B5 from a non-regex commit.

## Part 2. Property tests, one per bug (8)

Proof method: I put back an old version of the code (the pre-fix behavior, or the part of it the property covers), ran the file, saw it fail with a counterexample, restored the file with `git checkout`, and saw it pass. `lib/prop-bugs.test.ts` is the test file for all rows.

| ID | Fix | Property (line in lib/prop-bugs.test.ts) | Pre-fix hunk put back | Counterexample on old code |
|---|---|---|---|---|
| B1 | 243bfd1 | sanitized search text has none of `( ) , %`, at most 100 chars (22) | `sanitizeSearchQuery` returns its input | `["("]` |
| B2 | f5b5bf4 | logo URL is null or https, no credentials, dotted host (34) | `sanitizeLogoUrl` returns raw input | `["("]` |
| B3 | 7d04ef5 | cross-site and same-site refused, matching Origin accepted, other host refused (60) | `isSameOriginRequest` always true | `["a.aa","a.aa","cross-site"]` |
| B4 | 2394ea6 | ranked results all score above 0, scores never rise down the list (77) | drop the `score > 0` filter and the score compare | row with all-empty fields, term `contract`: score 0 returned |
| B5 | fb392e6 | valid token accepted, expired refused, other password refused, forged signature refused, `authenticated` refused (103) | three separate reverts: cookie is `authenticated`; signature check removed; expiry check removed | each failed (`" "`, `" "`, 1700000000000, random hex nonce and signature) |
| B6 | b93dcb8 | counts keyed by URL slug, sum equals row count (124) | key is the raw category | `[["document_processing"]]` |
| B7 | 852f9c7 | MCP endpoint URL recognized, repo-host URL not, never throws (142) | `isMcpEndpointUrl` returns false | `["a.aa","/mcp","github.com",""]` |
| B8 | abbca3f | title at most 60, description at most 155 (155) | `fitTitle` returns input; `fitDescription` returns input | title 61 chars; description 158 chars (two separate reverts) |

Each ran 300 random cases (B1 to B8). First attempt note: B1 and B8 did not fail at first because plain unicode generators rarely produce the special characters or long strings. I replaced the generators (special-character mix, lorem text) and re-ran: both then failed on the old code. Before that change they were unproven; they are proven now.

## Part 3. Invariants (15)

Each runs 300 random cases unless noted. All are in `lib/prop-invariants.test.ts` unless noted.

| ID | Statement | Enforced in | Result |
|---|---|---|---|
| I1 | Every ranked search result matches a requested term, comes from the input, is unique, and fits the limit; no matching row is lost unless the limit cut it | lib/search.ts `rankSearchResults` | tested over 300 random cases |
| I2 | Ties break by score, then link-verified, then featured | lib/search.ts | tested over 300; mutation (drop verified tiebreak) failed it |
| I3 | Search terms: at most 4, lowercase, none contain `, ( ) * \ %` | lib/search.ts `searchTerms` | tested over 300 |
| I4 | The web search guard strips every character the MCP guard strips | lib/search.ts:14 | counterexample found: `"*"` (see below) |
| I5 | `toListItem` and `toDetailItem` output always parse against `ListItem` and `DetailItem` for any row with a real category | lib/mcp-results.ts | tested over 300. I5b: counterexample found for category `"valueOf"` (see below) |
| I6 | A link is "verified" only with a date; `listing_url` is built from the slug; list output has no description | lib/mcp-results.ts | tested over 300; mutation (verified without date) failed it |
| I7 | Picker eligibility equals "no live placement"; every state is exactly editorial, paid-active or none | lib/featured-pricing.ts | tested over 300; mutation (editorial to none) failed it |
| I8 | Picker search returns exactly the listings whose name or slug contains the text, in order | lib/featured-pricing.ts | tested over 300; mutation (ignore slug) failed it |
| I9 | The shown price parses back to the cents, and the catalog price is $69 | lib/featured-pricing.ts | tested over 300 |
| I10 | Changing any one character of a valid session token makes it refused | lib/admin-session.ts | tested over 300 |
| I11 | A token with the signature of an earlier expiry but a later expiry is refused | lib/admin-session.ts | tested over 300 |
| I12 | No admin password configured, empty password, junk or missing token: never accepted; signature equals an independent HMAC | lib/admin-session.ts | tested over 300 |
| I13 | Password check equals exact string equality | lib/password.ts | tested over 300 |
| I14 | Every non-blank listing name gets a non-empty slug | lib/catalog-review.ts:30 | counterexample found: `"日本語"` (see below) |
| I15 | A generated slug is URL-safe and `/servers/<slug>` is one path segment that resolves back to the slug | lib/catalog-review.ts | tested over 300; mutation (loosen the strip) failed it |
| I-C1 | Checkout creates a session only for a published listing with no live placement, and always with one line item at the Stripe price id, quantity 1, `amount_cents` 6900 | app/api/stripe/checkout/route.ts | tested over 200 random listings; mutations (ignore state) failed it |
| I-C2 | Checkout return URLs stay on the site origin and carry back exactly the listing slug, for any slug | same | tested over 200; mutation (no encoding) failed it |

I-C1 and I-C2 come from `app/api/stripe/checkout/prop-checkout.test.ts`; they are the two checkout invariants and are counted separately from the 15 numbered ones.

### Counterexamples found on current main (kept as `it.fails`, not fixed)

1. I4, `lib/search.ts:14`. `sanitizeSearchQuery("a*b")` keeps `*`. PostgREST reads `*` as a wildcard inside `ilike`, and `\` as an escape. The MCP path (`searchTerms`, line 40) strips both; the web path used by `/servers?q=` (`app/servers/page.tsx:46`) does not. Reachable by any visitor via the `q` query parameter. Effect: wider matching only. The commas and parentheses that would add a filter are stripped, and the `.or()` is ANDed with `status = published`, so I found no unpublished-row exposure. Repro: `sanitizeSearchQuery('*')` returns `'*'`.
2. I5b, `lib/mcp-results.ts:73` and `app/api/mcp/route.ts:168`. `CATEGORY_LABELS['valueOf']` returns `Object.prototype.valueOf` (a function), so `category_label` is not a string and the output fails its own schema. Not reachable from outside input: the database column is an enum (`supabase/migrations/001_initial_schema.sql:11`) and the MCP `category` input is a zod enum. Repro: `toListItem({slug:'s',name:'n',category:'valueOf',pricing_model:'free'})`.
3. I14, `lib/catalog-review.ts:30`. `generateSlug('日本語')` returns `''`, because `\w` is ASCII only. `app/admin/actions.ts:202` adds a suffix only when the slug already exists, so an empty slug would be saved and its page would be `/servers/`. Reachable only through an admin approving a public submission whose name has no ASCII letter or digit (public form to admin gate). Repro: `generateSlug('日本語')`.

Unrelated read-only note, not tested: `app/servers/page.tsx:51` does `Math.max(1, parseInt(params.page || '1', 10))`; for `?page=abc` that is `NaN`. I did not run it.

## Part 4. Dead code (`npx --yes knip`, not added to package.json, nothing deleted)

Knip exit 1. Unused dependencies: 0. Unused files: 5, all false positives. Unused exports: 40. Unused exported types: 15.

- Unused files: `chatgpt-widget/widget.ts` (58 lines) and `chatgpt-widget/style.css` (1) are build inputs read by `scripts/build-chatgpt-widget.mjs` lines 4 and 6. `scripts/admit-submissions.mjs` (77) is a documented command in `docs/catalog-review.md:65`. `scripts/weekly/health.test.mjs` (80) and `supabase-argv.test.mjs` (22) are Node tests that `npm test` (vitest, which includes only `lib/**` and `app/**`) never runs. That is a gap, not dead code. Removable from the 5 files: 0 lines.
- Unused exports: 37 of the 40 are still used inside their own file, or by scripts, so removing the word `export` is the only change; no lines come out. Zero references anywhere in `app`, `lib`, `scripts`, `docs`: `SITE_DESCRIPTION` (`lib/constants.ts:6`, 1 line), `PilotStatus` (`lib/pilot-intake.ts:6`, 1 line), `ListingPayment` (`lib/types.ts:115`, 9 lines).
- Removable: about 11 lines, all three of those. Knip also flags `scripts/realness.mjs` exports (about 15) that tests reach by another path; treat as false positives. `lib/chatgpt-widget.generated.ts` is generated.

## Part 5. Speed (one run each, this laptop, warm npm cache)

| Step | Seconds |
|---|---|
| `tsc --noEmit` (incremental, warm) | 1.5 |
| `tsc --noEmit --incremental false` (cold) | 3.3 |
| `vitest run` (62 files, 696 tests) | 1.0 reported, 1.7 wall |
| `next build` (cold, Google Fonts mocked, see below) | 12.2 |

Slowest 5 test files (excluding my new ones): `lib/seo-sitemap-meta.test.ts` 496 ms, `app/admin/actions.test.ts` 76 ms, `lib/how-we-verify.test.ts` 60 ms, `lib/catalog-sensor.test.ts` 49 ms, `lib/catalog-admit.test.ts` 48 ms. My three files: `prop-invariants` 215 ms, `prop-bugs` 186 ms, `prop-checkout` 53 ms (added about 0.3 s of parallel work).

The sandbox blocks the real Google Fonts fetch, so the `next build` in-place hung and a second try failed in `next/font` (`Cannot read properties of null`). I measured the build in a throwaway copy under the scratch folder with `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` pointing at a local stub, and ran `npx next build` directly so the `postbuild` IndexNow submit (a network call) did not run. The 12.2 s is a compile and prerender time with stub fonts; the real build adds the font download.

Changes worth making: none. The whole check loop is under 20 seconds, and the only file over half a second is `seo-sitemap-meta.test.ts`, which imports every page to read its metadata. Splitting it would save under 0.4 s on a 1.7 s suite. Saying nothing is worth changing is the honest answer.

## Final suite

`npx vitest run` on this branch: Test Files 62 passed (62). Tests: 693 passed, 3 expected fail, 0 skipped, 0 failed (696 total). The 3 expected fails are I4, I5b, I14. Before my files the suite had 670 tests; my files add 26. `tsc --noEmit` passes with the new files.

## Not done

- Real `next build` with Google Fonts (needs network the sandbox blocks); measured with stub fonts instead.
- Mutation-testing the older tests in Part 1 marked "yes".
- MCP tool input validation (the zod schema inside `app/api/mcp/route.ts`) is not a standalone export, so no property reaches it without registering the handler; `app/api/mcp/route.test.ts` already covers it through the real handler.
- Admin session `lockout` (243bfd1) is stateful and lives in a route handler; not covered by a property.
