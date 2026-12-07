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
