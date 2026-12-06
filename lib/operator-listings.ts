// classification: PUBLIC
// Claude Sonnet 5.5, 2026-12-05: the listing `nyclaw-custom-development` is run by the same operator as this site, and its page
// said nothing. A reader should know before choosing it. Kept as a small list in code, not a database column, so no migration
// is needed. Add a slug here when this site's operator runs the listed service.
// The sentence reuses the /about page: "LegalAIMCP is built and maintained by NYClaw.io".
export const OWN_OPERATOR_SLUGS: readonly string[] = ['nyclaw-custom-development']

export const OWN_OPERATOR_LABEL = "Operator's own service"
export const OWN_OPERATOR_SENTENCE = 'LegalAIMCP is built and maintained by NYClaw.io, and NYClaw.io runs this service.'

export function isOwnOperatorListing(slug: string): boolean {
  return OWN_OPERATOR_SLUGS.includes(slug)
}
