# Audit findings, 2026-12-02

Claude Sonnet 5.5, 2026-12-02. Prepared, not shipped: nothing is pushed, merged, deployed or applied to the database. The owner decides.

Why: the source audit of 2026-12-02 (21:54Z) listed 10 findings. A first reader proposed fixes. A second reader (this change) fetched every source again with curl on 2026-12-02, checked each file was whole, and re-ran the gate's text rule on it. Every first-reader finding held. No finding was overturned. Concord is held for the owner (see below).

The database rows change through `apply.sql`, which is not in this repo. It sits in `docs/ops/fanout-runs/legalaimcp-intake-2026-11-22/workdir/audit-findings-2026-12-02/` of the project-claude repo. Apply touches 4 listing rows and 4 review ledger rows (8 updates, each guarded to exactly one row).

## Per listing

### A. Reworded quote, same fact (quote and fingerprint only, no claim change)

- **ailex-v2** (confirmed). Source `https://ailex.co.jp/security-whitepaper/`. Old quote: 外部連携（MCP）は、利用者が設定画面で発行するトークンで認証します。 New quote: 利用者が設定画面で発行するトークンで認証します。 Why: section 6.6 now says in one sentence that MCP is off by default and an administrator must turn it on, and in the next sentence that it signs in with a token a user issues. The listing says "needs a token issued by a user, and works only if a firm administrator enables it", which both sentences still back. The "off unless an administrator enables it" sentence is on the same page; the service page quote already covers it.
- **merit-ukrainian-law-registers** (confirmed). Two quotes. `https://merit.legal/mcp/claude`: old "Додайте Merit у Claude як власний конектор", new "Підключіть Merit до Claude як власний конектор." `https://merit.legal/mcp`: old "Після пробного тижня — від 790 грн за 4 тижні.", new "Після пробного тижня план коштує від 790 грн за 4 тижні." The facts are the same. The hidden offer source (`show: false`) is not printed here: its quote is still on the page, and its fingerprint is refreshed with the other four.
- **pdf-reader-mcp** (confirmed). Source `https://raw.githubusercontent.com/SylphxAI/anymd/HEAD/README.md`. Old quote: "US$29, one payment. No subscription, no account." New quote: "One-time US$29 purchase. No subscription." Why: the README no longer says "no account". It now says to sign in and pay to get Pro. The listing says "US$29, one payment" and never said "no account", so the text is right. Do not add "no account".

In all three records every source fingerprint was refreshed after the quote was found on the page.

### B. The fact changed

Each new text states only what the vendor page says today. The listing keeps its own attribution ("The vendor states ...", "The maintainer's README ...").

- **gleanmark-trademark-search** (confirmed). Field: `pricing_details`. Source `https://gleanmark.com/llms.txt`, also `https://gleanmark.com/llms-full.txt` ("Free includes 10 searches a day, up to 15 a week").
  - Old: "Free: 10 searches and 15 trademark records a day. Starter $99/mo. Professional $249/seat/mo. Firm $599/seat/mo."
  - New: "Free: 10 searches a day, up to 15 a week. Starter $99/mo. Professional $249/seat/mo. Firm $599/seat/mo."
  - Old quote: "Free ($0/mo): 10 searches and 15 trademark records a day, 3 monitored marks, basic alerts, 1 portfolio"
  - New quote: "Free ($0/mo): 10 searches a day (up to 15 a week), 3 monitored marks, basic alerts, 1 portfolio"
  - Starter $99, Professional $249 per seat and Firm $599 per seat are on the page today and did not change.
- **venley-mcp** (confirmed). Field: `pricing_details`. Source `https://venley.ai/precios`. The vendor's MCP page FAQ gives the reads: "Gratis incluye 10 lecturas por ciclo mensual, Básico 100 y Pro 500".
  - Old: "Free $0 (10 MCP reads per month); Basic $11.99 + IVA per month (200 MCP reads); Pro $24.99 + IVA per month (500 MCP reads). Prices in USD."
  - New: "Free $0 (10 MCP reads per month); Basic $6.99 + IVA per month (100 MCP reads); Pro $24.99 + IVA per month (500 MCP reads). Prices in USD."
  - Old quote: "Precios de Venley: Gratis, Básico $11,99 y Pro $24,99 + IVA"
  - New quote: "Precios de Venley: Gratis, Básico $6,99 y Pro $24,99 + IVA"
  - New fifth source on `https://venley.ai/producto/mcp`, quote "Gratis incluye 10 lecturas por ciclo mensual, Básico 100 y Pro 500", so the read counts have their own quote. Not added to the listing: the page now also shows credits, a 7 day trial and yearly billing.
- **whisperit** (confirmed). Field: `description`. Source `https://whisperit.ai/security`.
  - Old sentence: "The vendor states that its data never leaves Switzerland."
  - New sentences: "The vendor states that its data is stored in Switzerland. It also says short dictations are transcribed in the EU by default, and that one setting keeps them in Switzerland."
  - Old quote: "Your data never leaves Switzerland."
  - New quotes: "Your data is stored in Switzerland." and (new fifth source, same page) "Short dictations are transcribed in the EU by default; one setting keeps them in Switzerland."
  - The page also says AI processing is in Switzerland by default or the EU by workspace setting. The listing does not claim where AI processing runs, so that was left out.

- **merit-ukrainian-law-registers, pricing_details** (added after the first pass, confirmed). Source `https://merit.legal/mcp`, re-fetched 2026-12-02. The vendor sentence: "Це ціна запуску для оплат до 31.12.2026 включно, потім від 990 грн." ("This is the launch price for payments through 31.12.2026 inclusive, then from 990 UAH.")
  - Old: "7-day Start trial for 1 UAH, then from 790 UAH per 4 weeks (launch price for payments before 31 December 2026, from 990 UAH after). The vendor says auto-renewal can be switched off in the account."
  - New: "7-day Start trial for 1 UAH, then from 790 UAH per 4 weeks (launch price for payments through 31 December 2026, from 990 UAH after). The vendor says auto-renewal can be switched off in the account."
  - Only the word "before" became "through". The price quote now spans both sentences: "Після пробного тижня план коштує від 790 грн за 4 тижні. Це ціна запуску для оплат до 31.12.2026 включно, потім від 990 грн." The listing fingerprint moves 1e99eea156c2 to 36b578547eac.

New listing fingerprints (first 12 characters): gleanmark 7f1c982320fa to b0374b7f2380; venley 0a71204b0bbe to 7d063fa355d6; whisperit 7341934f35af to 7a8233a7294a. The `listing_sha256` and claims in `lib/catalog-reviews.json` and in the database ledger move together; apply fails if either side differs from what was read today.

### Concord (held: needs owner decision, nothing changed)

`concord-contract-intelligence`: the first reader is confirmed on every point, and the change is larger than a wording fix.

- `https://www.concord.app/` answers 301 to `https://concord.app/` (curl, one redirect). The old audit refused it and printed a bare "fetch failed". The new audit follows it (see below) and then reports the missing quote.
- The recorded quote "AI understands your contracts, explains key risks and obligations, and suggests edits." is gone. The word "alerts" has 0 hits on the home page and on the MCP, AI, developers and Classic pages (the full site was not crawled). The old claim "explanations of risks and obligations, suggested edits, alerts" is therefore not supported by the pages read.
- The new app was "launched November 2026" and "Concord Classic" serves companies that have not moved. The home page says "Say it. Approve it. Done." and "Move documents, set reminders, redline or send for signature in plain words. Anything that changes your data waits for your approval."
- MCP: `https://concord.app/features/mcp/` says, word for word: "Connect the AI assistant you already use to concord.app's MCP server." and "Server address https://app.concord.app/mcp" and "45 tools: 15 only read and 30 change data." and "Sends, deletes and anything the other side can see always wait as a task assigned to you". It lists Claude and ChatGPT as registered clients and says a tool that takes a remote MCP server can use an API key as a Bearer token.
- So our sentence "The cited article about AI connectivity does not establish a shipped connector" is now stale in the other direction. The vendor documents a shipped hosted MCP server. This changes what kind of listing it is: it would become an MCP listing (server address, MCP review, handshake check, tags). That needs the admission path and the owner's yes.
- Pricing: the vendor's pricing page says "Price on request" for Essentials, Business and Enterprise, so "Contact Concord for current plans, feature availability and pricing." still stands.

Proposed wording if the owner wants Concord as an MCP listing (not applied; needs the full admission path first):
"Concord is a contract-management platform. The vendor's new app, launched in November 2026, covers intake, drafting, redlining, approvals, e-signature, a contract repository, renewals and obligations, with a built-in AI assistant. The vendor says every answer names the contract and clause it came from and that nothing changes without the user's approval. The vendor also documents an MCP server at https://app.concord.app/mcp for assistants such as Claude and ChatGPT, with 45 tools (15 read only); sends and deletes wait for the user's approval. Companies still on the older app are served by Concord Classic. We did not test the MCP server, any AI output or any account." Fields to change with it: `external_url` and `creator_url` to https://concord.app/, `mcp_repo_url` to https://app.concord.app/mcp, tags, and `mcp_confirmed`.

Option without a change of kind (owner choice): cut "explanations of risks and obligations, suggested edits, alerts" and the "does not establish a shipped connector" sentence, point the URL at https://concord.app/, and say nothing about MCP. This leaves the listing silent about a feature the vendor now documents.

Until the owner picks, the audit keeps reporting Concord. That finding is correct.

### No listing change

- **captainlegal** (confirmed). The founder quote on the hidden source is still on the page. The page edit moved the whole-page hash. Cause: hidden sources had no drift tolerance (fixed below). Record untouched.
- **taiwan-legal-rag** (confirmed). Same cause, same fix. Record untouched.
- **imanage-work** (confirmed, not reproduced). Both quotes are on both pages. Both pages answered HTTP 200 to curl today. The timeout cannot be reproduced. The new audit message names the URL and the cause when a fetch fails, so the next failure says which page stalled.

The Merit launch-price date was one day off and is now fixed in this batch (see group B).

## Code changes

Prior behavior, change and reason for each. All in `lib/catalog-review.ts` unless noted.

1. **Hidden sources (`show: false`)**. Before: in audit mode any page change failed a hidden source, even with its quote intact. Now: hidden sources follow the same rule as visible ones. Admission and publication (no audit callback) are unchanged and still strict. Why: 3 of the 10 findings (captainlegal, merit, taiwan-legal-rag) were this. The quote of a hidden source is never put in a message, because it can hold a person's name.
2. **Redirects**. Before: `redirect: 'error'`, so any redirect was a bare "fetch failed" or "unavailable". Now: redirects are followed by hand, at most 5, only to https and only inside the starting URL's registrable domain (www to apex, path moves). A redirect to another domain stops with its own kind, `redirect_cross_domain`, and the target in the message. A redirect to http or to an address the URL rule refuses is `redirect_insecure`. A loop or more than 5 hops is `redirect_loop`. A redirect with no Location is `unavailable`. A network failure is `fetch_failed` with the URL and the cause (for example a timeout). The "registrable domain" test is a short built-in list of two-part suffixes (co.jp, com.tw, co.uk and others) and shared hosts (github.io, vercel.app and others). It does not use `tldts`: that is a dev dependency and the audit loads this file without a module loader. A miss is reported as a cross-domain redirect, which is the safe error. `scripts/import-reviewed-catalog.mjs` now keeps the Location header in its request cache, which it dropped before. The admission script uses the same function, so it follows redirects the same way.
3. **Every failing source**. Before: the check stopped at the first failing source of a listing. Now: when the audit passes `onSourceFailure`, every source is checked and each failure is reported. One error is thrown at the end: the original error if one source failed, or "N of M sources failed" with kinds and URLs. Without the callback (admission, publication) the first failure still stops the check at once. A budget error from the audit still stops the check and marks the listing "not checked". In the report, a listing has one finding with `slug`, a `reason` that starts with the kinds and URLs, and a `sources` list with `url`, `kind`, `detail` and, for redirects, `target`.
4. **Entities**. Before: `normalize()` did not decode HTML entities. Now: it decodes named (amp, lt, gt, quot, apos, nbsp and a few others) and numeric entities once, after tags are stripped, for both the page and the quote. The source fingerprint still uses the old text, so none of the recorded hashes move (a test pins this). A recorded quote that holds `&quot;` still matches, because both sides decode.
5. `lib/catalog-admit.test.ts`: one old test said a redirect is "unavailable" and the request uses `redirect: 'error'`. It now says the redirect to another domain is refused and named, and the request uses `redirect: 'manual'`.
6. `docs/catalog-review.md`: the sentence "no redirects" is updated.
7. `lib/supabase.ts`: `CATALOG_CACHE_REVISION` from `2026-11-30-pull-1` to `2026-12-02-audit-1`.

Tests: 59 files and 649 tests before, 59 files and 670 tests after (21 new, one test rewritten). New tests were written first and failed first (16 failures before the code change).

## Python runner (`scripts/loops/legalaimcp-listings/listings.py`), not edited

`parse_audit` reads `findings` into a dict keyed by `slug` and cuts each reason to 160 characters (`one_line`). Because the audit still prints one finding per slug, nothing breaks, and the kinds and URLs come first in `reason`, so the 160 characters are useful. If the runner should show every failing URL, change line 110 to read `f.get('sources')` and join `kind + url` for each source into the reason before `one_line`, with a larger limit. Two findings with the same slug would overwrite each other in that dict, so the audit must keep one finding per slug (it does).

## Order of operations (owner)

1. Read `audit-findings-2026-12-02/guards_read.sql` result (every guard is 1; checked today in read mode).
2. Dry run `apply.rollback.sql` (ends in `rollback;`), then `apply.sql`, then `readback.sql` (every row `ok = true`).
3. Merge and deploy this branch right after. Until the SQL is applied, `npm run build` fails its post-build check for gleanmark-trademark-search and venley-mcp (the page still shows the old `pricing_details`, the record has the new one). Whisperit's description is not part of that check.
4. If anything fails after apply, run `rollback.sql`.
5. Concord stays open until the owner decides.
