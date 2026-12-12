// classification: PUBLIC
// Claude Opus 5.5, 2026-12-12: the field name lives apart from lib/submit-fill-token.ts because the form is a client
// component and must not pull in node:crypto. The page, the form and the action all read the name from here.
export const FILL_TOKEN_FIELD = 'fill_token'
