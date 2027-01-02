// classification: PUBLIC
// Weekly vendor report: who has earned the paid offer, which paying vendor needs care, what proof to send, and five people to
// write to. Reads the database, writes one private file on the Mac, and sends nothing. Drafts go out only when the owner sends them.
// It does not recheck links, sources or the submission queue: the steps before it and the intake loop already do.
// Usage: node scripts/weekly/vendors.mjs --report FILE
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { supabaseArgv } from './supabase-argv.mjs'

/** A vendor is offered the paid plan only after the listing has sent this many clicks. */
export const FREE_UNTIL = 100
const OWN = new Set(['nyclaw-custom-development'])
const DAY = 86_400_000

export const QUERY = `select l.slug, l.name, l.pricing_model, l.featured, l.featured_until, l.created_at,
  (select s.submitter_email from legalaimcp.submissions s where lower(s.listing_data->>'name') = lower(l.name) and s.status = 'approved' order by s.created_at desc limit 1) as email,
  coalesce(sum(c.total) filter (where c.kind = 'view' and c.day > current_date - 30), 0)::int as views_30,
  coalesce(sum(c.total) filter (where c.kind = 'site' and c.day > current_date - 30), 0)::int as clicks_30,
  coalesce(sum(c.total) filter (where c.kind = 'site'), 0)::int as clicks_all
from legalaimcp.listings l left join legalaimcp.listing_daily_counts c on c.listing_id = l.id
where l.status = 'published' group by l.id order by l.name;`

const clean = (v) => String(v ?? '').replace(/[\r\n#[\]()<>`|*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
const whole = (n) => Number.isInteger(n) && n >= 0
const times = (n) => `${n} ${n === 1 ? 'time' : 'times'}`
const to = (r) => (r.email ? ` (${clean(r.email)})` : ' (no address on file)')

/** The monthly note. Null when there is nothing true and useful to say. */
export function proofDraft(r) {
  if (!whole(r.views_30) || !whole(r.clicks_30) || r.clicks_30 < 1) return null
  return `Hi,\n\nIn the last 30 days your LegalAIMCP listing for ${clean(r.name)} was opened ${times(r.views_30)} and people clicked through to your site ${times(r.clicks_30)} from it.\n\nDid anyone from those visits get in touch with you? It helps me learn what law firms are looking for.\n\nGiani Brussich\nLegalAIMCP`
}

export function buildReport(all, { now = new Date(), counting }) {
  const rows = all.filter((r) => !OWN.has(r.slug))
  const paying = rows.filter((r) => r.featured && r.featured_until && new Date(r.featured_until) > now)
  const ready = rows.filter((r) => !paying.includes(r) && r.pricing_model !== 'free' && whole(r.clicks_all) && r.clicks_all >= FREE_UNTIL).sort((a, b) => b.clicks_all - a.clicks_all)
  const care = paying.flatMap((r) => {
    const why = []
    if (new Date(r.featured_until) - now <= 10 * DAY) why.push(`ends ${String(r.featured_until).slice(0, 10)}`)
    if (counting && !r.clicks_30) why.push('no clicks in 30 days')
    return why.length ? [`- **${clean(r.name)}**${to(r)}: ${why.join(', ')}`] : []
  })
  const people = [...rows].sort((a, b) => (b.clicks_30 || 0) - (a.clicks_30 || 0) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5)
  const proof = counting ? rows.map((r) => [r, proofDraft(r)]).filter(([, t]) => t) : []
  const list = (items, none) => (items.length ? items.join('\n') : none)
  return [
    `# Vendors, week of ${now.toISOString().slice(0, 10)}`,
    counting ? `${rows.reduce((n, r) => n + (r.clicks_30 || 0), 0)} clicks sent to ${rows.filter((r) => r.clicks_30).length} companies in the last 30 days.` : 'Counting is off or has no data yet, so no numbers are shown.',
    '## Ready for the paid offer', list(ready.map((r) => `- **${clean(r.name)}**${to(r)}: ${r.clicks_all} clicks sent so far`), `Nobody yet. A company is ready at ${FREE_UNTIL} clicks.`),
    '## Paying vendors to look after', list(care, 'Nothing needs attention.'),
    '## Five people to write to', list(people.map((r) => `- **${clean(r.name)}**${to(r)}: listed ${String(r.created_at).slice(0, 10)}${r.clicks_30 ? `, ${times(r.clicks_30)} clicked this month` : ''}`), 'No listings.'),
    '## Monthly proof, ready to send', list(proof.map(([r, t]) => `### ${clean(r.name)}${to(r)}\n\n${t}`), 'No listing has a click to report.'),
  ].join('\n\n') + '\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const file = process.argv[process.argv.indexOf('--report') + 1]
  if (!process.argv.includes('--report') || !file) { console.error('Usage: vendors.mjs --report FILE'); process.exit(2) }
  try {
    const out = JSON.parse(execFileSync('supabase', supabaseArgv(QUERY, { write: false }), { encoding: 'utf8', maxBuffer: 16e6 }))
    const rows = Array.isArray(out) ? out : out.rows
    if (!Array.isArray(rows) || rows.length === 0) throw new Error('no listings came back')
    writeFileSync(file, buildReport(rows, { counting: rows.some((r) => r.views_30 > 0 || r.clicks_all > 0) }), { mode: 0o600 })
    console.log(`vendors: report written to ${file}`)
  } catch (error) {
    // Before the counts table exists this fails on purpose, and the job carries on.
    console.error(`vendors: no report (${String(error?.message ?? error).split('\n')[0].slice(0, 160)})`)
    process.exit(2)
  }
}
