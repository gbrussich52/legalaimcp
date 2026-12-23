import type { Metadata } from 'next'
import Link from 'next/link'
import SubmitForm from '../components/SubmitForm'
import { SUBMIT_ANSWERS, SUBMIT_RULES, SUBMIT_WHO } from '@/lib/submit-criteria'
import { withSocial } from '@/lib/seo-meta'

const baseMetadata: Metadata = {
  title: 'Submit a Legal AI Tool',
  description:
    'Submit your MCP server or AI integration for inclusion in the LegalAIMCP directory. We review every submission within 48 hours.',
  alternates: { canonical: 'https://legalaimcp.com/submit' },
}

export default function SubmitPage() {
  return (
    <div className="py-20 px-6">
      <div className="max-w-2xl mx-auto">
        <h1 className="font-display text-4xl font-bold text-navy mb-3">Submit a Tool</h1>
        {/* Claude Fable 5.2, 2026-12-23: the old line said each submission was reviewed by hand "for quality". Now the page states
            the rules, the four answers and who decides, from lib/submit-criteria.ts. Why: the intake job applies these
            rules and mails the answer, so "manually" was about to be false and "quality" never said what we check.
            Ship only with sending switched on in the intake job (docs/changes/2026-12-23-submit-criteria.md). */}
        <p className="font-body text-charcoal/75 mb-6">
          Built an MCP server or AI integration for legal professionals? Send it here. We check each one against the
          rules below and answer by email within 48 hours.
        </p>
        <section aria-labelledby="submit-rules" className="font-body text-charcoal/75 mb-10">
          <h2 id="submit-rules" className="font-display text-xl font-bold text-navy">What we check before we list</h2>
          <ol className="list-decimal pl-6 mt-3 space-y-1">
            {SUBMIT_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
          <h2 id="submit-answers" className="font-display text-xl font-bold text-navy mt-6">The answer you get</h2>
          <ul className="mt-3 space-y-1">
            {SUBMIT_ANSWERS.map((a) => (
              <li key={a.label}>
                <span className="font-sans font-semibold text-navy">{a.label}.</span> {a.text}
              </li>
            ))}
          </ul>
          <p className="mt-4">
            {SUBMIT_WHO}{' '}
            <Link href="/how-we-verify" className="text-navy underline underline-offset-4 hover:text-gold-text transition-colors">
              How each check works
            </Link>
            .
          </p>
        </section>
        <SubmitForm />
      </div>
    </div>
  )
}

// Claude Sonnet 5.5, 2026-11-16: og:url and og:image follow this page's own canonical (see withSocial).
export const metadata: Metadata = withSocial(baseMetadata)
