// Claude Sonnet 5.5, 2026-12-05: /contact was a 404. Footer, privacy and terms already pointed visitors to hello@legalaimcp.com
// but gave no page that says what to send. No turnaround is promised: no one has set one.
import type { Metadata } from 'next'
import Link from 'next/link'
import { withSocial } from '@/lib/seo-meta'
import { SITE_OPERATOR_SENTENCE } from '@/lib/operator-listings'

const baseMetadata: Metadata = {
  title: 'Contact LegalAIMCP',
  description:
    'Write to LegalAIMCP to report an error in a listing, ask for a listing to be corrected or removed, or ask about a paid placement.',
  alternates: { canonical: 'https://legalaimcp.com/contact' },
}

const h2 = 'font-display text-2xl font-bold text-navy scroll-mt-24'
const link = 'text-gold-text underline'

export default function ContactPage() {
  return (
    <main className="section-padding">
      <div className="max-w-content mx-auto">
        <h1 className="font-display text-4xl font-bold text-navy">Contact</h1>
        <p className="font-body text-lg text-charcoal/80 leading-relaxed mt-4">
          Write to <a href="mailto:hello@legalaimcp.com" className={link}>hello@legalaimcp.com</a>. Pick the case below that fits and send what it asks for.
        </p>

        <div className="space-y-10 mt-10 font-body text-charcoal/80 leading-relaxed">
          <section aria-labelledby="error">
            <h2 id="error" className={h2}>Report an error in a listing</h2>
            <p className="mt-3">Tell us which listing and which line is wrong. Send the address of the listing page and, if you have it, a link that shows the right fact. Our method is on <Link href="/how-we-verify" className={link}>How we check listings</Link>.</p>
          </section>

          <section aria-labelledby="correct-remove">
            <h2 id="correct-remove" className={h2}>Ask for a listing to be corrected or removed</h2>
            <p className="mt-3">Send the listing URL and say what is wrong, or that you want it taken down. We check the vendor&apos;s own page before we change anything.</p>
          </section>

          <section aria-labelledby="paid">
            <h2 id="paid" className={h2}>Questions about a paid placement</h2>
            <p className="mt-3">Name the listing and ask your question. Prices and terms are on <Link href="/pricing" className={link}>the pricing page</Link>. A paid placement changes where a listing appears, not what we check.</p>
          </section>

          <p>To suggest a new tool, use <Link href="/submit" className={link}>the submit form</Link>.</p>
          {/* Claude Fable 5.2, 2026-12-06: name the legal company that runs the site. */}
          <p>{SITE_OPERATOR_SENTENCE}</p>
        </div>
      </div>
    </main>
  )
}

export const metadata: Metadata = withSocial(baseMetadata)
