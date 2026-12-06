// classification: PUBLIC
// Claude Sonnet 5.5, 2026-12-05: the trap field name lives here, not in app/submit/actions.ts, because a 'use server'
// file may export only async functions, and the form and the action must agree on the name.
export const HONEYPOT_FIELD = 'hp_company'
