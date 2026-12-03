import type { Metadata } from 'next'
import { ReviewedConnectionGuide } from '@/app/components/ReviewedConnectionGuide'
import { withSocial } from '@/lib/seo-meta'

// Claude Sonnet 5.5, 2026-11-12: page title fit to <= 60 with brand (was 61); h1 keeps the long form
const baseMetadata: Metadata = {'title': 'Connect Claude to Clio: Community Setup', 'description': 'This reference covers CHLEGAL’s community implementation. It does not establish that your account is eligible or that a deployment is safe.', 'alternates': {'canonical': 'https://legalaimcp.com/guides/connect-claude-to-clio'}}

// Claude Sonnet 5.5, 2026-11-12: lead now points to Clio's own documented connector (see lib/connections.ts), which this page's panel shows.
// Claude Sonnet 5.5, 2026-12-03: path feeds the guide's Article schema (Ahrefs 12/03).
export default function Guide() {
  return <ReviewedConnectionGuide path='/guides/connect-claude-to-clio' slug='clio-matter-manager' title='Connect Claude to Clio: Reviewed Community Setup' lead='This reference covers CHLEGAL’s community implementation. Clio also documents its own Claude connector for Clio Work, shown below with its source. Neither one establishes that your account is eligible or that a deployment is safe.' />
}

// Claude Sonnet 5.5, 2026-11-16: og:url and og:image follow this page's own canonical (see withSocial).
export const metadata: Metadata = withSocial(baseMetadata)
