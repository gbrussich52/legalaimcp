# 2026-12-25 production faults

Claude Opus, 2026-12-25. Branch `fix/mcp-head-supabase-webhook-2026-12-25`, cut from origin/main a1875fa. One commit per fault. No push, no deploy, no Stripe or database calls.

## 1. HEAD /api/mcp hung to the 30s timeout

- Changed: `lib/chatgpt-http.ts` (`boundedMcpRequest` answers HEAD itself). Test: `app/api/mcp/head.test.ts`.
- Before: `route.ts` exports GET and POST only. Next.js (`auto-implement-methods.js`) serves HEAD with the GET export. `boundedMcpRequest` passed every non-POST request through unchanged, and mcp-handler 1.1.0 answers GET (405), DELETE (405) and POST on the streamable endpoint but writes nothing for any other method, so the response never resolved. Vercel ended each call at 30s with a 504 ("Task timed out after 30 seconds", 16 in 7 days).
- After: HEAD gets 405, `Allow: POST`, no body, at once. The origin check still runs first. GET and POST are unchanged.
- Why: answer where the request enters, not with a timeout around a hang.

## 2. `[TypeError: fetch failed]` on POST /api/mcp: no code change

- Changed: nothing in code. This entry records why.
- Found: `@supabase/postgrest-js` 2.102.1 (locked since 2026-04-08) already retries a thrown fetch on GET and HEAD 3 times (1s, 2s, 4s backoff; `dist/index.cjs` lines 7, 25, 196-219), then turns the failure into `{ error }` (line 234), which every MCP tool maps to `unavailable()`. Measured with a fetch mock against the real route: fail once then succeed gives the tool result in 1.0s with 2 fetches; fail every time gives `isError: true` "temporarily unreachable" inside HTTP 200 after 7.0s and 4 fetches. Neither path escapes as a 500 and neither calls `console.error`. A second retry layer would multiply attempts, so none was added.
- Where the log lines come from (inferred, not reproduced): the only code that prints a raw fetch rejection is Next.js stale-while-revalidate in `next/dist/server/lib/patch-fetch.js:727` (`pendingRevalidate.catch(console.error)`). `fetchPublicCatalog` reads with `cache: 'force-cache', revalidate: 300`, so a stale entry is served at once and refreshed in the background; a failed refresh logs and the client still got the cached rows. One logged request shows the error 181 ms after the request began, which fits a background refresh, not the retry path.
- Open, not fixed (separate root cause): `fetchPublicCatalog` gives each attempt `AbortSignal.timeout(10_000)`. postgrest-js retries a `TimeoutError` (it only skips `AbortError`), measured 4 calls. Four stalled attempts plus 7s backoff is 47s, past `maxDuration = 30`.

## 3. PAID_NO_PLACEMENT for other products' payments

- Changed: `app/api/stripe/webhook/route.ts` (new `isLegalAimcpSession`, checked first in `applyFeaturedPurchase`). Tests: four new cases in `app/api/stripe/webhook/route.test.ts`.
- Before: the endpoint acted on every `checkout.session.completed` on the shared NYClaw Stripe account. A paid session with no `metadata.listing_id` printed `PAID_NO_PLACEMENT ... reason=missing_listing_id`. Another product's sessions carry their own metadata keys and their own success URL, and payment links carry none, so each such sale raised a false alarm. Nothing was written to the database on that path, and the intake loop (which reads `listing_payments` only) never saw it.
- After: a session with none of the marks LegalAIMCP Checkout has set on every session since 2026-09-04 (metadata `listing_id`, `slug`, `product: 'featured_30d'`, or a success URL on legalaimcp.com) logs one info line `FOREIGN_CHECKOUT_SESSION session=<id> ignored: not a LegalAIMCP checkout`, answers 200 and touches no database. A LegalAIMCP session missing its listing id still raises `PAID_NO_PLACEMENT`.
- Limit: a LegalAIMCP payment made from a Stripe dashboard link or payment link, with none of those marks, would now be logged quietly. No such flow exists in this repo.

## Review round (outside model's attack on the diff, items accepted by the orchestrator)

- Webhook `isLegalAimcpSession`, before: `success_url.startsWith('https://legalaimcp.com/')`, so a www host, an uppercase host or a bare origin read as foreign and a session of ours that had lost its metadata would be dropped quietly. After: the URL is parsed (try/catch) and its lowercased hostname must equal `legalaimcp.com` or `www.legalaimcp.com`; `legalaimcp.com.evil.com` and an unparseable value stay foreign.
- New mark `metadata.app = 'legalaimcp'`, set by `app/api/stripe/checkout/route.ts` on the session and the payment intent next to the older keys. The webhook accepts it; the older keys still count.
- Safety net: an unmarked paid session for exactly `FEATURED_PRICE_CENTS` (6900) in usd counts as ours and alarms loudly. Checked first, read-only, in the checkout code of every other product on the account: none charges 6900. A hand-made Stripe payment link could, and it would raise a loud alarm, not a quiet drop.
- Before: `session.id.replace(...)` and the alarm's id cleaner threw on a non-string id, which the handler turned into a 500 and Stripe retried. After: `logId` coerces with `String(v ?? '')` first.
- Tests: 17 new webhook cases (each mark alone, www, uppercase, bare origin, lookalike, unparseable URL, null metadata, async event, unpaid foreign, safety net and its usd limit, non-string id on both paths), one checkout case, and two HEAD cases (untrusted Origin 403, trusted Origin 405); the HEAD race timer is now cleared.

## Review record

director_review: pass 2026-12-25 Fable. Read the full diff against a1875fa, re-ran the suite (968 passed, 3 expected-fail) and `tsc --noEmit` (exit 0). Adversarial pass by Gemini (Antigravity) on the first three commits: five findings accepted and fixed in the review round, two declined (reasons in the review round section). `next build` not run locally (sandbox blocks .env.local); Vercel builds it on deploy. Not yet confirmed in production.

## 2026-12-26: a stalled Supabase read no longer retries past the route limit

Claude Fable 5.2, 2026-12-26.

- **What changed:** `fetchPublicCatalog` in `lib/supabase.ts` re-throws its own 10-second timeout as an `AbortError`. Two tests added in `lib/supabase-cache.test.ts`.
- **What the prior code did:** the timeout rejected with a `TimeoutError`. postgrest-js retries that 3 more times with 1s, 2s and 4s waits, so one stalled read made 4 attempts and ran 47 seconds. The MCP route stops at 30 seconds, so the caller got a 504 with no tool error.
- **Why:** a stalled read should fail once, at 10 seconds, with the clean "catalog unavailable" tool error. postgrest-js never retries an `AbortError`. Fast network failures ("fetch failed") keep their retries.
- **Check, baselined twice before the fix:** `npx vitest run lib/supabase-cache.test.ts`, test "fails once at the 10-second timeout and does not retry": failed both runs with "expected to be called 1 times, but got 4 times". After: 5 of 5 pass. Full suite 970 passed, 3 expected fail; `tsc --noEmit` exit 0.
- **Not a hard cap:** four slow failures that each end just under 10 seconds can still pass 30 seconds. Each MCP tool makes one Supabase read, so reads do not add up inside a call.
- **Trade-off:** a stall that would have cleared on a retry now fails. Pages that drop the read error can render empty or 404 from that one failure; that fault is older than this change and is in the improve queue.
- **Production evidence this round:** all 8 "Task timed out after 30 seconds" errors in the 24 hours to 2026-12-26 08:01 ET were `HEAD /api/mcp`, the HEAD fault fixed on this branch. No timeout in that window came from a stalled read.

director_review: pass 2026-12-26 Fable. Wrote the fix and tests, read the postgrest-js retry loop, measured Node's timeout error name. Independent adversarial pass by a Sonnet reviewer: verdict safe to commit; its one ask (the comment overstated the bound) is applied.

## 2026-12-26: private details removed before the public push

Claude Fable 5.2, 2026-12-26. The webhook test fixture and two comments named another product, its sale times and a real record id. They now use made-up values and neutral wording. No behaviour changed; the branch history was rebuilt so the old text is not pushed.
