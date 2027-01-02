import Link from 'next/link'
import { getSoftwareConnection } from '@/lib/connections'
import { MCP_SUPPORT_PATH, accessLabel, supportForListing } from '@/lib/mcp-support'

/** On a listing page: the vendor's own MCP connector, when one is documented and the page has no longer setup section already. */
export function McpSupportNote({ slug }: { slug: string }) {
  const row = supportForListing(slug)
  if (!row || getSoftwareConnection(slug)) return null
  return (
    <section className="mb-10 max-w-content rounded-lg border border-slate-200 bg-white px-5 py-4 font-body text-sm text-charcoal/80">
      <h2 className="font-sans text-sm font-semibold text-navy">{row.name} has an official MCP connector</h2>
      <p className="mt-2">{row.does}</p>
      <p className="mt-2"><strong className="text-navy">Works with:</strong> {row.assistants.join(', ')}. <strong className="text-navy">Access:</strong> {accessLabel(row)}.</p>
      <p className="mt-2"><strong className="text-navy">You need:</strong> {row.needs}</p>
      {row.watch && <p className="mt-2"><strong className="text-navy">Check first:</strong> {row.watch}</p>}
      <p className="mt-2 text-xs text-charcoal/75">
        Read {row.checked} on <a href={row.sourceUrl} target="_blank" rel="nofollow noopener noreferrer" className="text-gold-text underline">{row.sourceLabel}</a>. We did not test it with a customer account.{' '}
        <Link href={MCP_SUPPORT_PATH} className="text-gold-text underline">Compare legal software with MCP</Link>
      </p>
    </section>
  )
}
