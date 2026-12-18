import type { Metadata } from 'next'
import { connection } from 'next/server'
import SubmitForm from '../components/SubmitForm'
// Claude Opus 5.5, 2026-12-12: the page signs the time it was served, so the action can see a form sent faster than a
// person could fill it. connection() makes the page render per request; a build-time token would be days old.
import { issueFillToken } from '@/lib/submit-fill-token'
import { withSocial } from '@/lib/seo-meta'

const baseMetadata: Metadata = {
  title: 'Submit a Legal AI Tool',
  description:
    'Submit your MCP server or AI integration for inclusion in the LegalAIMCP directory. We review every submission within 48 hours.',
  alternates: { canonical: 'https://legalaimcp.com/submit' },
}

export default async function SubmitPage() {
  await connection()
  const fillToken = issueFillToken()
  return (
    <div className="py-20 px-6">
      <div className="max-w-2xl mx-auto">
        <h1 className="font-display text-4xl font-bold text-navy mb-3">Submit a Tool</h1>
        <p className="font-body text-charcoal/75 mb-10">
          Built an MCP server or AI integration for legal professionals? We&apos;d love to list it.
          Every submission is manually reviewed for quality.
        </p>
        <SubmitForm fillToken={fillToken} />
      </div>
    </div>
  )
}

// Claude Sonnet 5.5, 2026-11-16: og:url and og:image follow this page's own canonical (see withSocial).
export const metadata: Metadata = withSocial(baseMetadata)
