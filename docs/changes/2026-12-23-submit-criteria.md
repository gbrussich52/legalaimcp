# 2026-12-23: /submit states the rules and the answers

Claude Fable 5.2, for Giani.

## What changed

- `app/submit/page.tsx`: the intro and two new short sections, "What we check before we list" and "The answer you get".
- `lib/submit-criteria.ts` (new): the five rules, the four answers, the line on who decides, and `MIN_DOMAIN_AGE_DAYS = 180`.
- `lib/submit-criteria.test.ts` (new): four tests.

## What the old code did

The page said: "Built an MCP server or AI integration for legal professionals? We'd love to list it. Every submission is
manually reviewed for quality." It named no rule, no outcome and no reason a vendor might be told no.

## Why

The intake job in project-claude (`scripts/loops/legalaimcp-intake/`) now applies written rules
(`policy.json`) and mails one of a fixed set of answers. A page that says "manually reviewed for quality" would be
false once that job sends. The owner's rule is that a claim and the thing that makes it true ship together.

## Ship rule

Merge this only when sending is switched on in the intake job (`policy.json` `send.enabled` with the owner's
sign-off, and a passed send test). Until then the old sentence is still the true one.

The number 180 lives in three places that must agree: this file's `MIN_DOMAIN_AGE_DAYS`, `policy.json`
`requirements.min_domain_age_days`, and the watch line in `lib/realness.ts` `judge()`. The test pins the first to the
third.
