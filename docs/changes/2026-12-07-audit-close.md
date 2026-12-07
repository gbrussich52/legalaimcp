# 2026-12-07 audit close

Claude Sonnet 5.5, 2026-12-07. Branch `batch/audit-close-2026-12-07`. One commit per item so any item can be dropped. No push, no database writes.

## 1. Own-listing label in MCP and ChatGPT output

- Changed: `lib/operator-listings.ts` (new `ownOperatorLine`), `lib/mcp-results.ts` (new `operator_relationship` field on every structured listing; a line in the prose rendering), `lib/chatgpt-shortlist.ts` (same field on each shortlist item), `chatgpt-widget/widget.ts` and the generated `lib/chatgpt-widget.generated.ts` (the card shows the line). Test: `lib/own-listing-outputs.test.ts`.
- Before: the web page said "Operator's own service" for `nyclaw-custom-development`. The MCP tools (search, get, recommend), the ChatGPT shortlist and its widget said nothing.
- Why: an agent that relays the listing must say who runs it. The wording is the site's own label and sentence, read from the same constants, so the two cannot drift. Every other listing gets `null`.
