// Claude Fable 5.2, 2026-12-23: the rules a submission is judged by, kept in one place so /submit and its test read
// the same words. Why: the page said only "reviewed for quality", so a vendor could not tell what we check or why we
// said no. These are the rules the intake job applies (project-claude scripts/loops/legalaimcp-intake/policy.json).
// MIN_DOMAIN_AGE_DAYS must equal policy.requirements.min_domain_age_days and the watch line in lib/realness.ts judge().
export const MIN_DOMAIN_AGE_DAYS = 180

export const SUBMIT_RULES: string[] = [
  'It is built for lawyers, law firms or legal departments.',
  'Its site answers, and any MCP endpoint you list answers.',
  `Its domain has been registered for at least ${MIN_DOMAIN_AGE_DAYS} days.`,
  'It is not already listed.',
  'What you say about it matches pages on the vendor’s own site. We also look for its operator in a public company register.',
]

export const SUBMIT_ANSWERS: { label: string; text: string }[] = [
  { label: 'Listed', text: 'We send you the link to the listing.' },
  { label: 'Not a fit', text: 'The product is not built for legal work, or it is already listed.' },
  { label: 'Not yet', text: 'The domain is too new. We give you the date you can send it again.' },
  { label: 'Not listed', text: 'We could not reach the site or the endpoint, or could not match a claim. We tell you which.' },
]

export const SUBMIT_WHO = 'A script runs the first four checks. A person makes the last one, decides any close call, and publishes every new listing.'
