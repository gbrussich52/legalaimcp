// classification: PUBLIC
// Claude Sonnet 5.5, 2026-12-05: the listing `nyclaw-custom-development` is run by the same operator as this site, and its page
// said nothing. A reader should know before choosing it. Kept as a small list in code, not a database column, so no migration
// is needed. Add a slug here when this site's operator runs the listed service.
// The sentence reuses the /about page: "LegalAIMCP is built and maintained by NYClaw.io".
export const OWN_OPERATOR_SLUGS: readonly string[] = ['nyclaw-custom-development']

export const OWN_OPERATOR_LABEL = "Operator's own service"
export const OWN_OPERATOR_SENTENCE = 'LegalAIMCP is built and maintained by NYClaw.io, and NYClaw.io runs this service.'

// Claude Fable 5.2, 2026-12-06: the site never named the legal company behind it. The owner confirmed it in chat on 2026-12-06.
// New York Department of State record: GIANI VENTURES LLC, DOS ID 6581440.
export const SITE_OPERATOR_COMPANY = 'Giani Ventures LLC'
export const SITE_OPERATOR_SENTENCE = 'LegalAIMCP and NYClaw.io are operated by Giani Ventures LLC, a New York limited liability company.'

export function isOwnOperatorListing(slug: string): boolean {
  return OWN_OPERATOR_SLUGS.includes(slug)
}

// Claude Sonnet 5.5, 2026-12-07: one plain line for output that has no React page (MCP server, ChatGPT app). Null for every
// other listing. Same label and sentence as the site, so the two cannot drift.
export function ownOperatorLine(slug: string): string | null {
  return isOwnOperatorListing(slug) ? `${OWN_OPERATOR_LABEL}. ${OWN_OPERATOR_SENTENCE}` : null
}
