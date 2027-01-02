import type { Metadata } from 'next'
import Link from 'next/link'
import { withSocial } from '@/lib/seo-meta'
import { SITE_URL } from '@/lib/constants'
import { CARE_PRICE, INCLUDED, OTHER_PRICES, SETUP_FAQS, SETUP_PATH, SETUP_PRICE, half, usd } from '@/lib/setup-offer'
import { AssessmentBooking } from '../components/AssessmentBooking'
import { BreadcrumbJsonLd, FAQJsonLd, ServiceJsonLd } from '../components/JsonLd'

const TITLE = 'Claude Setup for Law Firms: Fixed Price'
const DESCRIPTION = `Claude connected to the software your firm already uses, for 2 to 10 people. ${usd(SETUP_PRICE)} fixed, and half is due only after your own staff passes the test.`

const baseMetadata: Metadata = { title: TITLE, description: DESCRIPTION, alternates: { canonical: `${SITE_URL}${SETUP_PATH}` } }

const H2 = 'font-display text-2xl font-bold text-navy'
const LINK = 'text-gold-text font-semibold underline'

export default function ClaudeSetupPage() {
  return (
    <main className="max-w-4xl mx-auto px-6 py-16 font-body text-charcoal/80">
      <ServiceJsonLd name="Claude setup for law firms" description={DESCRIPTION} path={SETUP_PATH} serviceType="Software setup and training" provider={{ name: 'NYClaw', url: 'https://nyclaw.io' }} />
      <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: TITLE, path: SETUP_PATH }]} />

      <p className="text-xs font-semibold text-gold-text">For firms of 2 to 10 people. Done by NYClaw.</p>
      <h1 className="font-display text-4xl sm:text-5xl font-bold text-navy mt-4">Claude, set up with the software your firm already uses</h1>
      <p className="text-xl leading-relaxed mt-6">You pay for practice software, document storage and research. We connect Claude to what you have, pick three jobs it can take off your staff, and train everyone to use it and to check it.</p>

      <div className="mt-8 rounded-2xl border border-gold/40 bg-gold/5 p-6 sm:p-8">
        <p className="font-display text-4xl font-bold text-navy">{usd(SETUP_PRICE)} <span className="font-sans text-base font-medium">fixed, one time</span></p>
        <p className="mt-3">{usd(half(SETUP_PRICE))} to start. The other {usd(half(SETUP_PRICE))} only after the test we agree on passes with your own staff. If it does not pass, you do not owe the second half.</p>
        <p className="mt-3">After that, {usd(CARE_PRICE)} a month if you want us to look after it. Month to month, and you can skip it.</p>
        <div className="mt-6"><AssessmentBooking campaign="claude_setup" label="Book a free 30 minute call" /></div>
        <p className="mt-3 text-sm">No payment is taken on this page. Scope and price are agreed in writing first.</p>
      </div>

      <section className="mt-14"><h2 className={H2}>What you get</h2>
        <ol className="mt-5 space-y-4 list-decimal pl-5">{INCLUDED.map(([t, d]) => <li key={t}><strong className="text-navy">{t}.</strong> {d}</li>)}</ol>
      </section>

      <section className="mt-14"><h2 className={H2}>What other firms charge</h2>
        <p className="mt-3">We looked up published prices so you can compare. These are list prices from each firm&apos;s own page, A to Z. What is included differs, so read the page before you decide.</p>
        <div className="mt-5 overflow-x-auto"><table className="w-full text-sm border border-slate-200 bg-white">
          <caption className="sr-only">Published prices for setting up Claude at a small law firm</caption>
          <thead className="bg-slate-50 text-left text-navy font-sans"><tr>{['Who', 'Setup', 'Firm size', 'Time', 'Monthly', 'Read'].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr></thead>
          <tbody>
            {OTHER_PRICES.map((o) => <tr key={o.name} className="border-t border-slate-200 align-top">
              <th scope="row" className="px-4 py-3 text-left font-normal"><a href={o.url} target="_blank" rel="nofollow noopener noreferrer" className={LINK}>{o.name}</a></th>
              <td className="px-4 py-3">{o.setup}</td><td className="px-4 py-3">{o.size}</td><td className="px-4 py-3">{o.time}</td><td className="px-4 py-3">{o.monthly}</td><td className="px-4 py-3 whitespace-nowrap">{o.read}</td></tr>)}
          </tbody></table></div>
      </section>

      <section className="mt-14"><h2 className={H2}>When you should not buy this</h2>
        <ul className="mt-4 space-y-2 list-disc pl-5">
          <li>Your practice software already does the job. We will tell you on the call.</li>
          <li>Your vendor has no connection to Claude yet. <Link href="/servers" className={LINK}>Look it up in the directory</Link> first.</li>
          <li>You want software to make legal decisions, run conflict checks alone or track court deadlines. We do not set that up.</li>
        </ul>
      </section>

      <section className="mt-14" aria-labelledby="setup-faq"><h2 id="setup-faq" className={H2}>Common questions</h2>
        <dl className="mt-4 space-y-5">{SETUP_FAQS.map(({ q, a }) => <div key={q}><dt className="font-sans font-semibold text-navy">{q}</dt><dd className="mt-1">{a}</dd></div>)}</dl>
        <FAQJsonLd faqs={SETUP_FAQS} />
      </section>

      <section className="mt-14 border-t border-slate-200 pt-8 space-y-3 text-sm">
        <p><strong className="text-navy">Who we are.</strong> NYClaw runs this directory and sells this service, so this page is an offer and not an independent review. NYClaw is an AI automation practice. It is not a law firm, we are not lawyers, and nothing here is legal advice.</p>
        <p>Claude makes mistakes. Your lawyers must check every citation, fact and draft before anyone relies on it.</p>
        <p>Not sure which job to start with? <Link href="/workflow-assessment" className={LINK}>See the workflow assessment</Link> or <Link href="/workflow-plan" className={LINK}>build a free plan</Link>.</p>
      </section>
    </main>
  )
}

export const metadata: Metadata = withSocial(baseMetadata)
