# Concord cut, 2026-12-02

Claude Sonnet 5.5, 2026-12-02. Prepared, not shipped: nothing is pushed, merged, deployed or applied to the database. The owner decides.

Slug: `concord-contract-intelligence`. This is the "cut-only option" from `docs/changes/2026-12-02-audit-findings.md`. It removes what the vendor's pages no longer support. It does not turn the listing into an MCP listing: the category, tags, `external_url`, `creator_url`, `mcp_repo_url` (still null) and `mcp_confirmed` (still false) do not change.

Every quote below was copied from a page fetched with curl on 2026-12-02. Each saved file ends in `</html>`. `https://www.concord.app/` answers one redirect to `https://concord.app/`, so the sources now use the current URL. The strict gate (`assertCatalogReview`, no drift tolerance) passes on the new record against the live pages.

## What was checked on the vendor pages today

- The recorded quote "AI understands your contracts, explains key risks and obligations, and suggests edits." is on none of the home, MCP or pricing pages.
- The word "alerts" has 0 hits on all three pages.
- The sentence "The cited article about AI connectivity does not establish a shipped connector." is stale. `https://concord.app/features/mcp/` documents a hosted MCP server (see the quote under "MCP sentence").
- A plain GET to the server address answered HTTP 401. One handshake POST (the house check, `scripts/realness.mjs --endpoint`) answered HTTP 403. No sign-in, no tool run.
- Not claimed anywhere in the listing: a working server, a tool count, SOC 2, or any statement about training on customer data.

## Per field

Only `description` changes. Everything else in the claims is unchanged, so the listing fingerprint moves because of that one field.

### description

- Old: "Concord is a contract-management platform. Its product site describes AI-assisted contract review, explanations of risks and obligations, suggested edits, alerts, reporting, intake, collaboration and e-signature. Feature availability and connected services should be confirmed with Concord for your account. The cited article about AI connectivity does not establish a shipped connector. Documentation reviewed; no customer integration or contract output was tested."
- New: "Concord is a contract-management platform. Its product site describes AI-assisted contract review, reporting, intake, collaboration and e-signature. The vendor documents an MCP server for AI assistants, but our one handshake request was refused and we did not sign in, so we ran no tool and did not verify it. Feature availability and connected services should be confirmed with Concord for your account. Documentation reviewed; no customer integration or contract output was tested."
- Source per claim:
  - AI-assisted contract review: `https://concord.app/`, "AI review Check contracts against your playbook (your contract rules)"
  - Intake: `https://concord.app/`, "Share a form inside your company or as a link, and let your rules give each request its owner."
  - Reporting: `https://concord.app/`, "Build reports and dashboards by hand, or just ask"
  - Collaboration and e-signature: `https://concord.app/pricing/`, "Templates, live editing, negotiation and e-signature, with no other tool."
  - MCP sentence: `https://concord.app/features/mcp/`, "Connect the AI assistant you already use to concord.app's MCP server." The refused handshake is our own check, recorded in the realness record (below).
  - "Confirm with Concord" and "documentation reviewed" are our own statements and need no vendor quote.

### Unchanged fields, for the record

`tagline` ("AI-assisted contract management, review and lifecycle workflows."), `pricing_details` ("Contact Concord for current plans, feature availability and pricing.") and the rest stay as they were. The pricing page says "Price on request" for all three plans, and the home page says "Effortless, headless, AI-native contract management.", so neither is contradicted. The five-source limit left no room to quote them again.

## What was cut and why

- "explanations of risks and obligations, suggested edits": their only support was the quote that is gone. The pages now describe risk checks and obligation tracking in other words, and the five-source limit left no room for more quotes. Cut rather than reword. If the owner wants them back, they need new wording and new quotes.
- "alerts": 0 hits on the home, MCP and pricing pages. Cut. (The pricing page says "reminders", which is not the same claim.)
- "The cited article about AI connectivity does not establish a shipped connector.": the vendor now documents a hosted MCP server. Cut, and replaced by the one MCP sentence above.

## Review record (`lib/catalog-reviews.json`)

- `reviewed_at` 2026-11-17 to 2026-12-02; `reviewer` now names this cut-only correction against curl fetches of 2026-12-02. `mcp_confirmed` stays false.
- `listing_sha256`: adcc29261586 to 6fde1ef08ee4 (first 12 characters).
- Sources: one old source (`https://www.concord.app/`, the gone quote) replaced by five:

| URL | Quote | Page fingerprint (first 12) |
|---|---|---|
| https://concord.app/ | AI review Check contracts against your playbook (your contract rules) | 9cdab804956f |
| https://concord.app/ | Share a form inside your company or as a link, and let your rules give each request its owner. | 9cdab804956f |
| https://concord.app/ | Build reports and dashboards by hand, or just ask | 9cdab804956f |
| https://concord.app/pricing/ | Templates, live editing, negotiation and e-signature, with no other tool. | 96dee5b1d6e8 |
| https://concord.app/features/mcp/ | Connect the AI assistant you already use to concord.app's MCP server. | b789ae1d33c8 |

## Realness record (`lib/catalog-realness.json`)

Re-run with `node scripts/realness.mjs --slug concord-contract-intelligence --write` (site, domain age, mail and security resolver all passed again; the site check now reads "concord.app" after the redirect). Then one change by hand, from the script's own `--endpoint` output:

- `mcp_endpoint`: `not_applicable` to `unknown`. Observed: "https://app.concord.app/mcp answered HTTP 403 to the handshake, which this check cannot read as an MCP answer." The listing now says our handshake was refused, so the record says it too.
- `level`: `pass` to `watch`, reason "the MCP handshake could not be checked" (the exact `judge()` wording).
- `registry` stays `not_applicable`: the listing still names no MCP repository or registry entry. Separately, we saw no entry for this vendor in the official MCP registry; absence proves nothing either way.
- `checked_at`: 2026-12-02. The file-wide `generated_at` moves to 2026-12-02 because the script writes it.

Review this: `scripts/realness.mjs` reads the address from `mcp_repo_url`, `mcp_install_command` or an `mcp.` external URL. All three are empty, so a plain re-run of `--slug` would give `not_applicable` and `pass` again and undo the hand edit. Either keep the hand edit and do not re-run `--write` for this slug, or make the listing an MCP listing (the admission path in the audit-findings note).

## Code and cache

- `lib/supabase.ts`: `CATALOG_CACHE_REVISION` from `2026-12-02-audit-1` to `2026-12-02-concord-1`, with an attribution comment, so cached catalog reads refresh once the row is applied.
- No other code changes.

## Database (not run)

SQL is in `docs/ops/fanout-runs/legalaimcp-intake-2026-11-22/workdir/concord-cut-2026-12-02/` of the project-claude repo, not in this repo. It touches one listing row and one review ledger row (2 updates, each guarded to exactly one row, same pattern as `audit-findings-2026-12-02/`).

- `guards_read.sql`: run in read mode today, ledger_guard = 1 and listing_guard = 1.
- `apply.rollback.sql`: same statements as `apply.sql`, ends in `rollback;`. Dry run only. Not run.
- `apply.sql`: ends in `commit;`. Not run.
- `readback.sql`: SELECT only; shows `ok = true` after apply. In read mode today it shows `ok = false`, as expected before apply.
- `rollback.sql`: the undo (new to old), ends in `commit;`. Run it only after `apply.sql` committed.

## Order of operations (owner)

1. Read `guards_read.sql` (both guards 1).
2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (`ok = true`).
3. Merge and deploy this branch right after. Until the SQL is applied, the post-build check can flag a mismatch between this record and the row.
4. If anything fails after apply, run `rollback.sql`.

## Not verified

- No MCP handshake completed: GET 401, handshake POST 403 from the host's CDN. No server name, version or tool list was seen.
- The vendor's tool count, OAuth and API key statements, plan limits and approval flow were not tested and are not in the listing.
- The Delaware register and the vendor's API docs were not read. The listing makes no operator claim.
