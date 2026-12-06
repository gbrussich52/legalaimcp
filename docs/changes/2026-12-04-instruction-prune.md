---
classification: PRIVATE
---
# Instruction prune, 2026-12-04 (Claude Sonnet 5.5)

One check added. No prose was cut. No file was deleted.

| What it said | Why it stays or changes | What now guards it |
|---|---|---|
| `skills/legalaimcp/SKILL.md`: "server 1.5.0 (five tools)" | The text is correct today (the classifier read an older copy that said 1.2.0 and four). It is hand-written, so it can drift. | `lib/skill-version.test.ts` reads the route's `serverInfo` version and counts `registerTool` in `app/api/mcp/route.ts` plus `registerAppTool` in `lib/chatgpt-app.ts`; it fails with the fix when the skill disagrees. |

Left alone on purpose: the listing catalog, review ledger, realness records and anything that names a vendor (public claims about named companies); `LESSONS.md`; `docs/product-ideas.md`; `docs/changes/2026-09-08-workflow-planning.md` (a record of corrected public claims). The root `CLAUDE.md` is not tracked in git, so it is not touched here.
