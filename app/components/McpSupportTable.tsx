'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ACCESS_LABELS, ALL_ASSISTANTS, GROUP_LABELS, MCP_SUPPORT, accessLabel, filterMcpSupport } from '@/lib/mcp-support'

const SELECT = 'w-full border-2 border-slate-200 rounded-lg px-3 py-2.5 text-sm font-sans bg-white focus:border-gold-text focus:outline-none'
const LABEL = 'block text-xs font-sans font-semibold text-navy md:hidden'
const CELL = 'block md:table-cell px-4 py-2 md:py-4 align-top'

/** All rows are in the first HTML the server sends. The filters only hide rows in the browser. */
export function McpSupportTable() {
  const [group, setGroup] = useState('')
  const [assistant, setAssistant] = useState('')
  const [access, setAccess] = useState('')
  const rows = useMemo(() => filterMcpSupport({ group, assistant, access }), [group, assistant, access])

  return (
    <div>
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <label className="text-sm font-sans text-navy">What you need it for
          <select className={`${SELECT} mt-1`} value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">All software</option>
            {Object.entries(GROUP_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="text-sm font-sans text-navy">Your AI assistant
          <select className={`${SELECT} mt-1`} value={assistant} onChange={(e) => setAssistant(e.target.value)}>
            <option value="">Any assistant</option>
            {ALL_ASSISTANTS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className="text-sm font-sans text-navy">What it may do
          <select className={`${SELECT} mt-1`} value={access} onChange={(e) => setAccess(e.target.value)}>
            <option value="">Any access</option>
            {Object.entries(ACCESS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <p aria-live="polite" className="text-sm font-body text-charcoal/80 mb-4">
        {rows.length === 0 ? 'No product matches all three. Clear one filter.' : `Showing ${rows.length} of ${MCP_SUPPORT.length} products, A to Z.`}
      </p>

      <table className="block md:table w-full font-body text-sm text-charcoal/80 md:border md:border-slate-200">
        <caption className="sr-only">Legal software with an official MCP connector</caption>
        <thead className="hidden md:table-header-group bg-slate-50 text-navy font-sans text-left">
          <tr>{['Software', 'What it does', 'What you need', 'Works with', 'Access'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="block md:table-row-group space-y-4 md:space-y-0">
          {rows.map((r) => (
            <tr key={r.name} className="block md:table-row border border-slate-200 rounded-xl md:rounded-none py-2 md:py-0 bg-white">
              <th scope="row" className={`${CELL} text-left font-normal md:w-48`}>
                <span className="block font-sans font-semibold text-navy text-base md:text-sm">{r.name}</span>
                <span className="block text-xs text-charcoal/75">{GROUP_LABELS[r.group]}</span>
                <a href={r.sourceUrl} target="_blank" rel="nofollow noopener noreferrer" className="block mt-1 text-xs text-gold-text underline">{r.sourceLabel}</a>
                {r.listingSlug && <Link href={`/servers/${r.listingSlug}`} className="block mt-1 text-xs text-gold-text underline">Our notes on {r.name}</Link>}
              </th>
              <td className={CELL}>{r.does}{r.watch && <span className="block mt-2 text-xs text-charcoal/75"><strong className="text-navy">Check first:</strong> {r.watch}</span>}</td>
              <td className={CELL}><span className={LABEL}>What you need</span>{r.needs}</td>
              <td className={CELL}><span className={LABEL}>Works with</span>{r.assistants.join(', ')}</td>
              <td className={`${CELL} md:w-32`}><span className={LABEL}>Access</span>{accessLabel(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
