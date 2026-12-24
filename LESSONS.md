---
classification: PUBLIC
---
# LESSONS — legalaimcp

- 2026-09-15 — A payment ledger proves receipt, not fulfillment. Recovery must reuse the original term, preserve newer purchases and keep expired purchases inactive. Similarly, a fresh scheduled-job log proves execution began, not that its business work succeeded. Route tests cover payment recovery; separate verification and full-run health artifacts now invalidate old success before work begins. The existing estate revenue loop adds private aggregate intake checks and an alert-delivery gate. — Codex

- 2026-09-14 — A standard package needs both a concrete expected result and a known failure before automation can be scoped. Qualification from self-reported answers is not integration verification, and a generated brief is not a received request. The pilot gates receipts on a matching persistence result, keeps support time unknown until recorded, and invalidates old draft feedback after edits. Permission tests start from the shared schema's permissive default grants so missing explicit revokes fail visibly. Existing test gate plus canonical database regression harness cover these boundaries; no scheduled loop added. — Codex

- 2026-09-04 — A test named "returns false for forged cookie values" passed against a fixed-string cookie because it only tried strings that were not the fixed string. A test that cannot fail for the thing it is named after is false assurance; when you write an auth test, include the value an attacker would actually guess (here, the literal the server accepted). Fixed by signing the session (PR #8). — Fable 5.1
- 2026-09-04 — "Safe: content is server-side" comments above `dangerouslySetInnerHTML` were wrong the day user submissions started flowing into the same fields. Never annotate a sink as safe; escape at the sink (`lib/json-ld.ts`) so the claim does not depend on every upstream path. — Fable 5.1
- 2026-09-04 — `checkout.session.completed` is not "paid". Delayed-payment methods complete the session before the money settles; grant only on `payment_status === 'paid'` and also handle `async_payment_succeeded`. — Fable 5.1

- 2026-09-05 — Normalized listing-category enums into URL slugs for homepage counts and allowed listing grid cards to shrink at mobile widths. Added category coverage/count-conservation regression tests. Lesson: validate customer-visible claims and meaningful rendered state, not only HTTP success. Evidence: website sweep and local repair checks. — Codex
- 2026-09-07 — Security batch: added Zod validation to the admin login route (rate limiter and constant-time password compare were already correct), narrowed 5 `select('*')` queries to named columns (new `ListingDetailData`/`LISTING_ADMIN_COLUMNS`/`CATEGORY_COLUMNS`/`SUBMISSION_COLUMNS` in `lib/types.ts`), added HSTS + a narrow CSP to `next.config.js`, and pinned `postcss` to 8.5.23 via a scoped `overrides.next.postcss` to clear a high-severity advisory without bumping Next major. Gate item 15 (`dangerouslySetInnerHTML`) still flags `app/components/JsonLd.tsx` and `app/blog/[slug]/page.tsx` as false positives: JsonLd already escapes via `lib/json-ld.ts`'s `toJsonLd()`, and the blog page renders only hardcoded content from `lib/blog.ts` with no user-input path — the gate's check is a mechanical grep with no awareness of an escaping helper or a static-only data source. Lesson: a `dangerouslySetInnerHTML` grep gate needs an allowlist for known-safe sinks, or it will cry wolf forever. Also: when a Supabase `.select()` column list is built with string concatenation (`+` across lines) instead of one literal, `@supabase/supabase-js`'s compile-time select-parser can't infer the return type and throws `GenericStringError` — keep column-list constants as single-line literals. — Fable 5.1

## 2026-09-08 — Product claims need delivery evidence

A subscriber insert was described as email delivery; MCP was described as keeping data private by design; Sponsored and editorial Featured were rendered alike. Corrected the buyer journey and added `lib/conversion-integrity.test.ts` to prevent those claims returning. Link verification proves URL resolution, not integration compatibility. New workflow briefs explicitly distinguish a planning template from a tested implementation.

A successful build without network access silently generated fewer pages because database queries returned empty results. Verified the network-enabled artifact includes 96 pages, not just a successful exit code. Analytics imports also do not establish collection: verify project activation and plan support before claiming a working funnel. No new scheduled loop; regression coverage is part of the existing test gate.

## 2026-09-08 — An editable workflow must invalidate its previous result

Moving from a fixed-ID prototype to editable document metadata adds state transitions that pure domain tests cannot see. Every edit, addition, deletion, example replacement, and clear action must invalidate the displayed result. Browser checks cover those transitions; the document-check domain and integrity tests cover the underlying semantics and data-flow boundary.

An explicit document association is stronger evidence than filename similarity. Do not flag a different filename as incorrect when the user deliberately linked it to the request. Omitted optional metadata is not checked, and duplicates or missing expected values require review. Tests in lib/document-check.test.ts preserve these distinctions; lib/document-check-integrity.test.ts gates unintended uploads, persistence, or input telemetry.

- 2026-09-11 — Moved legalaimcp's five tables out of `public` into schema `legalaimcp` on the estate's one Supabase project (ref `bzrdzchrdthyrhdsodla`), so four products can share one project without colliding in `public`. Gotcha: `supabase-js`'s typed client needs the schema fixed once in the client factory, not per call — build it as `createClient<Database, 'legalaimcp'>(url, key, { db: { schema: 'legalaimcp' } })` and export `ReturnType<typeof createSchemaClient>` as the app's client type, or every call site loses column-name type inference. Old project `ngaoapvkdxbekraqcwdl` paused 2026-09-11, delete after 2026-10-11 (Giani's click). Prepared 2026-09-11; production cutover pending Giani's approval. Plan: `docs/tasks/2026-09-11-supabase-consolidation-plan.md`. — Fable 5.1

## 2026-10-06 — Make the owned service path explicit

Directory traffic alone is not qualified company demand. Link the existing assessment explanation to a focused service page with a concrete fictional output and campaign attribution, while retaining written scope/fee boundaries. Gate: review the rendered referral link and verify its production destination before claiming distribution; actual paid acceptance remains separate evidence.

## 2026-10-17 — Search wording must match the connection users receive

Changed the homepage, existing legal-MCP comparison page, and owned-server setup page. Previously the homepage H1 omitted the legal/MCP topic, the comparison called sponsored-first ordering a best-of ranking, and setup grouped Claude Desktop with generic HTTP JSON clients. Pages now name the directory boundary, explain ordering before the listings, and give separate Claude account connector instructions plus a read-only test prompt. Titles, social metadata and meaningful sitemap dates match the changed pages; no new routes, claims of legal research access, or dependencies. Preserved the concurrent FAQ/contact schema release and aligned its site-wide content date. Verification: existing tests/build and deployed page read-back.

### 2026-10-17 — Preserve social images with page-level Open Graph metadata

Production read-back found that page-specific Open Graph objects on the MCP setup and comparison pages omitted the root file-based social image. Added the existing absolute image URL explicitly to both pages; no image redesign or new asset. Lesson: inspect metadata on every changed public URL, because homepage image inheritance does not prove nested-page image coverage.

## 2026-10-19 — Document the software connection, not just its URL

Added source-backed connection panels for CourtListener, Harvey, Ironclad and community Clio software, covering six existing listing pages, plus a Browse shortlist. Updated the existing Harvey guide to the vendor’s current connector-directory flow. Other profiles explicitly state when MCP setup documentation has not been reviewed. Previously a URL-resolution badge and optional command were the only connection guidance. The new panels distinguish official/publisher documentation from community implementations, explain prerequisites and write permissions, and date the documentation review separately from link checks. No customer accounts connected, no database changes, and no claim of end-to-end integration testing. Reuses existing profiles and vendor instructions instead of building a legal-data connector.

### 2026-10-19 — Give assistants the same connection evidence as people

Expanded the reviewed software set with iManage Work and reused the same source data in existing MCP search, detail and recommendation results. Previously assistants received raw listing fields but none of the setup evidence shown on the website. Results now carry additive typed connection metadata, primary source/date, prerequisites, permission notes and an explicit false customer-account-test flag; unknown software returns null rather than an invented connection. Extracted the existing result mapper for schema and privacy regression tests. Server remains four read-only tools with published-only queries and no new authentication, remote fetch or account scope. Reviewed listing source is stored as catalog data, not an application schema migration. Visual review also moved search above the expanded shortlist and collapsed the header navigation until desktop width to prevent tablet crowding.

The same connection review removed the legacy unsupported Supabase install command with an exact old-value guard after checking current vendor HTTP/OAuth documentation. No substitute account-wide command was invented; the listing and its unrelated fields were preserved.

Final artifact checks caught indefinite build-cache reuse of an old catalog command after its database correction. Public anon reads now revalidate every five minutes; admin clients do not inherit that cache. Added a postbuild gate against the two reviewed catalog data files so missing new software or reappearing unsupported commands fail the existing build. This deterministic script replaces repeated manual artifact checks and adds no schedule or model/API spend.

## 2026-11-26 — A link field can hold something that is not a page

Ahrefs reported six new external 4XX links. All six were listing "MCP Repository" values that are the MCP server endpoint itself (for example `https://api.venley.ai/mcp`), which answers a browser GET with an error. The listing page now prints an endpoint as text to copy and links only real pages (`lib/mcp-endpoint.ts`). Also removed SoftwareApplication JSON-LD from listing pages and /mcp: Google's software-app rich result requires a rating or review, the directory has none and must not invent any, so the markup failed validation on 69 pages. Lesson: structured data that can never validate is worse than none; check a type's required fields against the data you actually hold before emitting it. — Claude

## 2026-12-14 — A pinned review date blocks an honest one

Adding Gavel Exec to the contract review comparison changed the post's sources, but a guard pinned every post's `updatedDate` to 2026-10-27, so the page would have kept claiming its sources were last reviewed in October. The guard now sets that date as a floor. The new comparison test runs its checker against broken copies of the post (dropped profile link, price text, MCP claim, tracking link) so each check is shown to fail on the flaw it names. — Claude

## 2026-12-15 — Verify vendor-sent pages directly and watch for intra-site tension

When Gavel sent six public URLs for Gavel Exec (`/features/playbooks`, `/features/redline`, `/exec`, `/security`, `/exec-pricing`, `/features/contract-review`), reading all six live pages confirmed each feature claim and surfaced a tension between `/security` ("does not store any documents" for AI features) and `/exec` (files attached to a Project remain attached until deleted). Keeping prices out of the no-price-comparison article and limiting the data-handling line to what both pages agree on (no model training; zero-retention agreements with AI providers) avoids overstating retention while citing every public source. — Antigravity
