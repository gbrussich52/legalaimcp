import type { Metadata } from 'next'
import Link from 'next/link'
import { BreadcrumbJsonLd, FAQJsonLd } from '@/app/components/JsonLd'
import { withSocial } from '@/lib/seo-meta'
import { toJsonLd } from '@/lib/json-ld'
import { SITE_NAME, SITE_URL } from '@/lib/constants'
import {
  NETDOCS_ADMIN_STEPS,
  NETDOCS_CLAUDE_STEPS,
  NETDOCS_GUIDE_CHECKED,
  NETDOCS_GUIDE_FAQS,
  NETDOCS_GUIDE_LEAD,
  NETDOCS_GUIDE_SOURCES,
  NETDOCS_REGIONS,
  NETDOCS_SETUP_ARTICLE,
  NETDOCS_TOOLS,
} from '@/lib/netdocuments-guide'

// Grok Bot (Crack Bot), 2026-12-04, why: a step-by-step page for "netdocuments mcp" / "netdocuments claude connector".
// All copy lives in lib/netdocuments-guide.ts with its sources. No NetDocuments listing exists in the directory yet,
// so this page does not link one.
const PATH = '/guides/connect-claude-to-netdocuments'
const H1 = 'Connect Claude to NetDocuments: MCP Setup'

const baseMetadata: Metadata = {
  title: 'Connect Claude to NetDocuments: MCP Setup',
  description: 'How to connect Claude to NetDocuments over MCP: the admin step, the Claude connector steps, the regional URLs, and the two tools Claude gets.',
  alternates: { canonical: `${SITE_URL}${PATH}` },
}

const h2 = 'font-display text-2xl font-bold text-navy scroll-mt-24'
const link = 'text-gold-text underline'

const article = {
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: H1,
  description: baseMetadata.description,
  mainEntityOfPage: `${SITE_URL}${PATH}`,
  datePublished: NETDOCS_GUIDE_CHECKED,
  dateModified: NETDOCS_GUIDE_CHECKED,
  publisher: { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL },
}

export default function Guide() {
  return (
    <main className="section-padding">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(article) }} />
      <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Browse tools', path: '/servers' }, { name: 'Connect Claude to NetDocuments', path: PATH }]} />
      <FAQJsonLd faqs={NETDOCS_GUIDE_FAQS} />
      <div className="max-w-content mx-auto">
        <nav aria-label="Breadcrumb" className="text-sm font-body text-charcoal/80 mb-8"><Link href="/" className="underline">Home</Link> / <Link href="/servers" className="underline">Browse tools</Link> / Connect Claude to NetDocuments</nav>
        <p className="font-sans text-xs font-bold text-gold-text">Source-backed setup reference</p>
        <h1 className="font-display text-4xl font-bold text-navy mt-3">{H1}</h1>
        <p className="font-body text-lg text-charcoal/80 leading-relaxed mt-4">{NETDOCS_GUIDE_LEAD}</p>
        <p className="font-body text-sm text-charcoal/80 mt-3">From Claude’s connector directory and NetDocuments’ own site, read {NETDOCS_GUIDE_CHECKED}. We have not connected a firm account ourselves. LegalAIMCP is a directory, not NetDocuments, and this is not legal advice.</p>

        <div className="space-y-10 mt-10 font-body text-charcoal/80 leading-relaxed">
          <section aria-labelledby="admin">
            <h2 id="admin" className={h2}>Step 1: the NetDocuments administrator’s part</h2>
            <p className="mt-3">This is done once for the organization. If MCP is already on, skip to step 2.</p>
            <ol className="list-decimal pl-6 mt-3 space-y-2">
              {NETDOCS_ADMIN_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <p className="mt-3"><a href={NETDOCS_SETUP_ARTICLE} className={link} rel="noopener">NetDocuments Support: MCP via ndConnect</a>. That page needs JavaScript and may ask you to sign in; we could not read it, so this guide does not copy its steps.</p>
          </section>

          <section aria-labelledby="claude">
            <h2 id="claude" className={h2}>Step 2: add NetDocuments in Claude</h2>
            <ol className="list-decimal pl-6 mt-3 space-y-2">
              {NETDOCS_CLAUDE_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </section>

          <section aria-labelledby="urls">
            <h2 id="urls" className={h2}>The NetDocuments MCP URLs by region</h2>
            <p className="mt-3">Claude’s directory lists one connector address per region. These are MCP endpoints, not web pages. Ask your NetDocuments administrator which region your repository is in.</p>
            <dl className="mt-4 space-y-4">
              {NETDOCS_REGIONS.map((r) => (
                <div key={r.region}>
                  <dt className="font-sans font-semibold text-navy">{r.region}</dt>
                  <dd className="mt-1"><code className="block bg-slate-100 rounded px-3 py-2 mt-1 font-mono text-xs text-charcoal break-all select-all">{r.url}</code></dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="tools">
            <h2 id="tools" className={h2}>What Claude can do once connected</h2>
            <p className="mt-3">The directory lists two tools: <span className="font-mono text-sm">{NETDOCS_TOOLS.join(', ')}</span>. Its description says you can search and retrieve documents from your NetDocuments repository, ask questions, generate playbooks and draft new documents based on your precedents. NetDocuments says its permissions, ethical walls and data loss prevention rules are applied before anything comes back, and that the AI tool can read what the signed-in user could already open.</p>
          </section>

          <section aria-labelledby="data">
            <h2 id="data" className={h2}>Where your documents go</h2>
            <p className="mt-3">NetDocuments says documents stay in NetDocuments and the MCP server sends the relevant content to the AI tool as text, scoped to the signed-in user. It says what the AI provider does with that content afterwards is governed by your organization’s agreement with that provider.</p>
          </section>

          <section aria-labelledby="other-clients">
            <h2 id="other-clients" className={h2}>ChatGPT and Microsoft Copilot</h2>
            <p className="mt-3">NetDocuments names Claude, ChatGPT and Microsoft Copilot as the approved MCP partners today, with more planned. This guide covers Claude only.</p>
          </section>

          <section aria-labelledby="before-client-files">
            <h2 id="before-client-files" className={h2}>Before you use client files</h2>
            <p className="mt-3">Try the connection on documents you are allowed to use for a test. Check your firm’s AI policy and your agreement with the AI provider first.</p>
          </section>

          <section aria-labelledby="faq">
            <h2 id="faq" className={h2}>Questions</h2>
            <dl className="mt-4 space-y-5">
              {NETDOCS_GUIDE_FAQS.map((f) => (
                <div key={f.q}>
                  <dt className="font-sans font-semibold text-navy">{f.q}</dt>
                  <dd className="mt-1">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="sources">
            <h2 id="sources" className={h2}>Sources</h2>
            <p className="mt-3">Read {NETDOCS_GUIDE_CHECKED}. Vendors change these pages; if a step differs, follow NetDocuments.</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              {NETDOCS_GUIDE_SOURCES.map((s) => <li key={s.url}><a href={s.url} className={link} rel="noopener">{s.label}</a></li>)}
            </ul>
          </section>

          <section aria-labelledby="more">
            <h2 id="more" className={h2}>More</h2>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><Link href="/guides/connect-claude-to-imanage" className={link}>Connect Claude to iManage Work</Link></li>
              <li><Link href="/guides/connect-claude-to-clio" className={link}>Connect Claude to Clio</Link></li>
              <li><Link href="/guides/connect-claude-to-harvey" className={link}>Connect Claude to Harvey</Link></li>
              <li><Link href="/guides/connect-claude-to-courtlistener" className={link}>Connect Claude to CourtListener</Link></li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  )
}

export const metadata: Metadata = withSocial(baseMetadata)
