# ChatGPT app privacy policy, 2026-12-04

Claude Opus 5.5, 2026-12-04. Prepared as a draft pull request: nothing is merged, deployed or submitted to OpenAI.

OpenAI rejected the LegalAI Workflow Desk app on 2026-11-04: "Your privacy policy does not clearly disclose all data uses. Publish a complete policy covering data collected, purposes, recipients, retention, and user controls, and ensure it reflects current tool inputs and outputs." The live `/chatgpt/privacy` page was still the short 2026-10-23 version. A 2026-11-05 rewrite was prepared as a patch but never merged and no longer applies.

## What changed

- `lib/chatgpt-privacy.ts` holds the policy. `app/chatgpt/privacy/route.ts` renders it.
- Sections: who runs the app, data each tool receives, data returned, how it is used and not used, who receives it, how long it is kept, user controls, children, other LegalAIMCP tools, changes. Effective December 4, 2026.
- Covers the five tools the `/api/mcp` handler registers today: `build_legal_ai_shortlist`, `search_legal_ai_tools`, `get_legal_ai_tool`, `list_legal_ai_categories`, `recommend_legal_ai_tools`, plus the app panel resource and the web preview at `/chatgpt`.
- Says `check_document_metadata` is a browser tool on `/document-check`, not part of the app, and sends nothing to our servers.
- `lib/chatgpt-information.ts`: `/chatgpt/privacy` `modified` from 2026-10-23 to 2026-12-04 (sitemap date).
- `lib/chatgpt-privacy.test.ts` lists tools through the real MCP handler (`tools/list`) and fails when a tool is added or removed, an input field is renamed, or a stated limit no longer matches the schema.

## Sources for each claim

| Claim | Source |
| --- | --- |
| Tool inputs and limits | `app/api/mcp/route.ts`, `lib/chatgpt-shortlist.ts` (`ShortlistInput`) |
| Tool outputs | `lib/mcp-results.ts`, `lib/chatgpt-shortlist.ts` (`ShortlistOutput`) |
| Only search and get send user input to Supabase | query builders in `app/api/mcp/route.ts` and `getShortlist` |
| Search sends up to four lowercase words of three or more letters | `searchTerms` in `lib/search.ts` |
| Five minute catalog cache | `fetchPublicCatalog` in `lib/supabase.ts` (`revalidate: 300`) |
| Tool inputs are not logged | no logging in the tool code; `mcp-handler` 1.1.0 logs only with `verboseLogs`, which is not set |
| Web preview inputs travel in the URL | `chatgpt-widget/widget.ts`, `app/api/chatgpt/route.ts` |
| App panel loads nothing from other sites | `widgetMeta` CSP in `lib/chatgpt-app.ts` (empty connect and resource domains) |
| No analytics on the app pages | `/chatgpt` and `/chatgpt/privacy` are route handlers outside the root layout that mounts Vercel Analytics |
| Supabase log retention 7 days | Supabase pricing page (Pro: "7-day log retention"), read 2026-12-04; organization plan is `pro` per the Supabase API |
| Vercel log retention | Vercel Runtime Logs docs, read 2026-12-04: Hobby 1 hour, Pro 1 day, Enterprise 3 days, 30 days with Observability Plus |

## Open before merge

- Confirm the Vercel plan and whether Observability Plus or a log drain is on, then replace the Vercel range with the exact figure. The Vercel API did not report the plan and the drains endpoint returned 404.
- The website privacy page says LegalAIMCP is "operated by NYClaw". This policy says it is run by Giani Brussich, as instructed. Make the two agree if needed.
- The 30 day reply time and the email handling are commitments, not code. Confirm them and that hello@legalaimcp.com receives mail.
