import type { Metadata } from 'next'
import Link from 'next/link'
import { fitTitle, withSocial } from '@/lib/seo-meta'
import { SITE_URL } from '@/lib/constants'
import { MCP_NOT_FOUND, MCP_SUPPORT, MCP_SUPPORT_DESCRIPTION, MCP_SUPPORT_FAQS, MCP_SUPPORT_PATH, MCP_SUPPORT_TITLE, newestSupportCheck } from '@/lib/mcp-support'
import { McpSupportTable } from '../components/McpSupportTable'
import { LeadGenCTA } from '../components/LeadGenCTA'
import { BreadcrumbJsonLd, CollectionPageJsonLd, FAQJsonLd } from '../components/JsonLd'

const baseMetadata: Metadata = {
  title: fitTitle(MCP_SUPPORT_TITLE),
  description: MCP_SUPPORT_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}${MCP_SUPPORT_PATH}` },
}

const LINK = 'text-gold-text underline'

export default function LegalSoftwareWithMcpPage() {
  return (
    <main className="max-w-7xl mx-auto px-4 py-12">
      <CollectionPageJsonLd name={MCP_SUPPORT_TITLE} description={MCP_SUPPORT_DESCRIPTION} path={MCP_SUPPORT_PATH} />
      <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Legal software with MCP', path: MCP_SUPPORT_PATH }]} />
      <nav aria-label="Breadcrumb" className="text-sm font-body text-charcoal/80 mb-6">
        <Link href="/" className="hover:text-gold-text">Home</Link> / <span>Legal software with MCP</span>
      </nav>

      <header className="max-w-3xl mb-10">
        <p className="font-sans text-xs font-bold text-gold-text mb-3">Last checked {newestSupportCheck()}</p>
        <h1 className="font-display text-4xl md:text-5xl font-bold text-navy leading-tight">Which legal software supports MCP?</h1>
        <p className="font-body text-lg text-charcoal/80 mt-5 leading-relaxed">
          We read the help pages of {MCP_SUPPORT.length + MCP_NOT_FOUND.length} legal products. {MCP_SUPPORT.length} have an MCP connector from the company itself, so an AI assistant such as Claude or ChatGPT can work with them. For the other {MCP_NOT_FOUND.length}, we did not find one.
        </p>
        <p className="font-body text-charcoal/80 mt-4">Pick what you need it for and the assistant your firm uses. Nobody can pay to be on this page or to move up it.</p>
      </header>

      <McpSupportTable />

      <section className="mt-14 max-w-3xl font-body text-charcoal/80">
        <h2 className="font-display text-2xl font-bold text-navy">Before you connect client files</h2>
        <ol className="list-decimal pl-5 mt-4 space-y-2">
          <li>Ask who can turn the connector on. In most firms it is an administrator, not each lawyer.</li>
          <li>Check whether it can change records. Start with read-only if you can.</li>
          <li>Read what your AI provider does with the data, and your firm&apos;s AI policy.</li>
          <li>Test with a made-up matter first, and check every citation yourself.</li>
        </ol>
      </section>

      <section className="mt-14 max-w-3xl font-body text-charcoal/80">
        <h2 className="font-display text-2xl font-bold text-navy">Where we did not find one</h2>
        <p className="mt-3">This means our search found nothing on {newestSupportCheck()}. It does not prove there is none. Ask the company.</p>
        <ul className="mt-4 space-y-3">
          {MCP_NOT_FOUND.map((r) => (
            <li key={r.name}><strong className="text-navy">{r.listingSlug ? <Link href={`/servers/${r.listingSlug}`} className={LINK}>{r.name}</Link> : r.name}:</strong> {r.note}</li>
          ))}
        </ul>
      </section>

      <section className="mt-14 max-w-3xl font-body text-charcoal/80" aria-labelledby="mcp-support-faq">
        <h2 id="mcp-support-faq" className="font-display text-2xl font-bold text-navy">Common questions</h2>
        <dl className="mt-4 space-y-5">
          {MCP_SUPPORT_FAQS.map(({ q, a }) => <div key={q}><dt className="font-sans font-semibold text-navy">{q}</dt><dd className="mt-1">{a}</dd></div>)}
        </dl>
        <FAQJsonLd faqs={MCP_SUPPORT_FAQS} />
      </section>

      <section className="mt-14 max-w-3xl font-body text-charcoal/80">
        <h2 className="font-display text-2xl font-bold text-navy">How we checked</h2>
        <p className="mt-3">For each product we looked for the company&apos;s own help page, product page or press release, or its page in Claude&apos;s connector directory. Connectors made by someone else, such as Zapier or a community project, do not count here. We did not open customer accounts, test security or check any legal output. Products change, and there may be mistakes, so confirm with the company before you buy or connect anything.</p>
        <p className="mt-3">Smaller tools and open-source servers are in the <Link href="/servers" className={LINK}>full directory</Link>. Work at one of these companies and see something wrong or missing? <Link href="/submit" className={LINK}>Send a correction or a free listing</Link>.</p>
      </section>

      <div className="mt-14"><LeadGenCTA /></div>
    </main>
  )
}

export const metadata: Metadata = withSocial(baseMetadata)
