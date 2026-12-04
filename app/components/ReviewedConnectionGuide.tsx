// Claude Fable 5.2, 2026-12-02: Hallmark pass leftovers found in the preview check: sentence-case labels, no trailing arrow on links.
import Link from 'next/link'
import { SoftwareConnectionDetails } from './SoftwareConnection'
import { ArticleJsonLd } from './JsonLd'
import { getSoftwareConnection } from '@/lib/connections'

// Grok Bot (Crack Bot), 2026-11-27: every setup guide links to the others (the iManage guide was added today).
const SETUP_GUIDES = [
  { slug: 'courtlistener-mcp', href: '/guides/connect-claude-to-courtlistener', label: 'Connect Claude to CourtListener' },
  { slug: 'harvey-mcp', href: '/guides/connect-claude-to-harvey', label: 'Connect Claude to Harvey' },
  { slug: 'clio-matter-manager', href: '/guides/connect-claude-to-clio', label: 'Connect Claude to Clio' },
  { slug: 'imanage-work', href: '/guides/connect-claude-to-imanage', label: 'Connect Claude to iManage Work' },
  // Grok Bot (Crack Bot), 2026-12-04: NetDocuments guide has no listing slug, so it shows on every reviewed guide.
  { slug: 'netdocuments-guide', href: '/guides/connect-claude-to-netdocuments', label: 'Connect Claude to NetDocuments' },
] as const

/** The same reviewed source/permission record drives the guide, listing and MCP. */
export function ReviewedConnectionGuide({ slug, title, lead, path }: { slug: string; title: string; lead: string; path: string }) {
  // Claude Sonnet 5.5, 2026-12-03: Article schema for the three reviewed guides (Ahrefs 12/03: missing Article schema; harvey:
  // empty dateModified). The only real date these pages carry is the reviewed date shown on the page, so it is both dates,
  // the same rule the iManage guide already uses. No review date, no schema.
  const reviewed = getSoftwareConnection(slug)?.reviewed
  return <main className="section-padding">
    {reviewed && <ArticleJsonLd headline={title} description={lead} path={path} datePublished={reviewed} dateModified={reviewed} />}
    <div className="max-w-content mx-auto">
      <nav className="text-sm font-body text-charcoal/80 mb-8"><Link href="/servers" className="underline">Browse tools</Link> / Setup reference</nav>
      <p className="font-sans text-xs font-bold text-gold-text">Source-backed setup reference</p>
      <h1 className="font-display text-4xl font-bold text-navy mt-3">{title}</h1>
      <p className="font-body text-lg text-charcoal/80 mt-4 mb-8">{lead}</p>
      <SoftwareConnectionDetails slug={slug} />
      <section className="font-body text-charcoal/80 space-y-4">
        <h2 className="font-display text-2xl text-navy">Check one permitted workflow</h2>
        <p>Read the linked vendor or maintainer instructions before installation. Confirm the current client, runtime, account and administrator requirements. This guide intentionally links the source instead of copying an untested installer command.</p>
        <p>Start with fictional or otherwise permitted material. Check source records, requested permissions and which actions can change data. Review the AI provider and connected services as well as the server: MCP does not guarantee that information stays local.</p>
        <p>If authentication, a tool or a result differs from the documentation, stop the test and resolve the difference before using firm data. Public documentation review is separate from a customer-account, security or legal-output test.</p>
        <Link href={`/servers/${slug}`} className="inline-block text-gold-text font-semibold underline">Product details and primary sources</Link>
      </section>
      <section className="font-body text-charcoal/80 mt-8">
        <h2 className="font-display text-xl text-navy">Other setup guides</h2>
        <ul className="list-disc pl-6 mt-2 space-y-1">
          {SETUP_GUIDES.filter(g => g.slug !== slug).map(g => <li key={g.href}><Link href={g.href} className="text-gold-text underline">{g.label}</Link></li>)}
        </ul>
      </section>
    </div>
  </main>
}
