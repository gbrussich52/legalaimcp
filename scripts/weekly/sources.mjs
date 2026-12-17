// classification: PUBLIC
// Claude Opus 5.5, 2026-12-17: the weekly recheck of every listing's sources, as one closed loop.
// Opens: scripts/weekly/run.sh calls it once a week, after the link check.
// Does the work: rechecks every reviewed price quote against its vendor page (scripts/pricing-check.mjs) and every
// listing's public checks: site, domain, mail, MCP endpoint, repo, registry (scripts/realness.mjs).
// Closes: writes both results to lib/, moves each "Pricing as of" date only where the quote was still there, and
// writes a short report of only what changed or broke. Exit 1 when the report has anything in it, so the run is
// flagged; 0 for a quiet week; 2 on an internal error.
// It never changes a price, a description or a listing's status. Those still go through a primary-source review.
// Network: run on a machine that can reach vendor sites. Every request goes through safeFetch in realness.mjs.
//
// Usage: node scripts/weekly/sources.mjs [--dry-run] [--report FILE]
//   --dry-run   check and report, but write nothing to lib/
//   --report    where to write the report (default scripts/weekly/logs/sources-report.md)
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkOne, lookForPrice, merge, loadPricing } from '../pricing-check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PRICING = path.join(ROOT, 'lib/catalog-pricing.json')
const REALNESS = path.join(ROOT, 'lib/catalog-realness.json')
const REVIEWS = path.join(ROOT, 'lib/catalog-reviews.json')
const CONCURRENCY = 4
// Below this many items a run is too small to call an outage.
const OUTAGE_MIN = 4

async function pool(items, fn) {
  const out = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]) }
  }))
  return out
}

/** Source checks that moved between the committed record and this week's. Wording-only changes are left out. */
function sourceChanges(before, after) {
  const out = []
  for (const slug of Object.keys(after).sort()) {
    const a = after[slug], b = before[slug]
    if (!b) continue // a listing new since the last run is checked at intake, not news here
    if (a.level !== b.level) out.push({ kind: 'source_changed', slug, text: `level ${b.level} -> ${a.level}` })
    for (const c of a.checks) {
      const old = b.checks.find((x) => x.id === c.id)
      if (old && old.result !== c.result) out.push({ kind: 'source_changed', slug, text: `${c.id} ${old.result} -> ${c.result}: ${c.observed}` })
    }
  }
  return out
}

/**
 * One weekly pass. Everything outside is passed in, so the eval can run it with fixed pages.
 * Returns the new pricing checks, the new realness records, the report lines and the exit code.
 */
export async function runSources({ today, slugs, lib, fetcher, existingPricing, existingRealness, checkRealness, allowEmptyRealness = false }) {
  const priced = await pool(slugs, (s) => checkOne(s, lib, today, fetcher))
  const found = (await pool(slugs, (s) => lookForPrice(s, lib, fetcher))).filter(Boolean)
  const pricing = merge(existingPricing, priced)

  const checked = priced.filter((r) => r.result !== 'no_quote')
  const down = checked.filter((r) => r.result === 'unreachable').length
  if (checked.length >= OUTAGE_MIN && down / checked.length > 0.5) throw Error(`Likely network outage: ${down} of ${checked.length} pricing pages did not load; nothing was written`)

  const fresh = await checkRealness()
  if (!allowEmptyRealness && fresh.length === 0) throw Error('The source check returned no records; nothing was written')
  // "unknown" means the check could not run this time (DNS blocked, GitHub rate limit). That is not news about the
  // source, so a listing with a check that went from a real answer to unknown keeps its last real record and date.
  const couldNotRun = (r) => { const b = existingRealness[r.slug]; return !!b && r.checks.some((c) => c.result === 'unknown' && b.checks.some((o) => o.id === c.id && o.result !== 'unknown')) }
  const stale = fresh.filter(couldNotRun)
  if (fresh.length >= OUTAGE_MIN && stale.length / fresh.length > 0.5) throw Error(`Likely network outage: ${stale.length} of ${fresh.length} listings could not be checked; nothing was written`)
  const realness = Object.fromEntries(fresh.map((r) => [r.slug, couldNotRun(r) ? existingRealness[r.slug] : r]))

  const report = []
  for (const r of priced) {
    if (r.result === 'changed') report.push({ kind: 'price_changed', slug: r.slug, text: `the reviewed price quote is no longer on ${r.url}` })
    if (r.result === 'unreachable') report.push({ kind: 'price_not_loaded', slug: r.slug, text: `${r.url} did not load (${r.note ?? 'no detail'}); the "as of" date stays at the last good check` })
  }
  for (const f of found) report.push({ kind: 'price_may_publish', slug: f.slug, text: `${f.url} now shows an amount; review it before listing it` })
  for (const r of Object.values(realness).filter((x) => x.level === 'fail' && x.checked_at === today)) {
    const was = existingRealness[r.slug]?.level
    report.push({ kind: 'source_failed', slug: r.slug, text: `${r.reasons.join('; ') || 'a check failed'}${was && was !== 'fail' ? ` (was ${was})` : ''}` })
  }
  report.push(...sourceChanges(existingRealness, realness))
  for (const slug of Object.keys(existingRealness)) {
    if (!realness[slug] && fresh.length) report.push({ kind: 'source_gone', slug, text: 'no longer in the reviewed catalog' })
  }

  const moved = priced.filter((r) => r.result === 'same' && existingPricing[r.slug]?.checked_at !== today).length
  return { today, pricing, realness, report, moved, notRechecked: stale.length, counts: { priced: checked.length, sources: fresh.length }, exitCode: report.length ? 1 : 0 }
}

const HEAD = {
  price_changed: 'Price quote gone', price_not_loaded: 'Pricing page did not load', price_may_publish: 'May now publish a price',
  source_failed: 'Source check fails', source_changed: 'Source check changed', source_gone: 'Listing gone',
}

/** Plain text for a person: what changed or broke, one line each, grouped. */
export function formatReport(out) {
  const lines = [`LegalAIMCP weekly source recheck, ${out.today}`,
    `${out.counts.priced} price quotes and ${out.counts.sources} listings checked. ${out.moved} "as of" dates moved forward.` +
      (out.notRechecked ? ` ${out.notRechecked} listings could not be fully rechecked and keep their last real check.` : '')]
  if (!out.report.length) return [...lines, 'Nothing changed or broke.'].join('\n') + '\n'
  for (const kind of Object.keys(HEAD)) {
    const items = out.report.filter((l) => l.kind === kind)
    if (!items.length) continue
    lines.push('', `${HEAD[kind]} (${items.length}):`)
    for (const l of items) lines.push(`- ${l.slug}: ${l.text}`)
  }
  return lines.join('\n') + '\n'
}

async function writeAtomic(file, text) {
  await mkdir(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  await writeFile(temp, text); await rename(temp, file)
}

async function main() {
  const argv = process.argv.slice(2)
  const dryRun = argv.includes('--dry-run')
  const reportFile = path.resolve(argv[argv.indexOf('--report') + 1] && argv.includes('--report') ? argv[argv.indexOf('--report') + 1] : path.join(ROOT, 'scripts/weekly/logs/sources-report.md'))
  const realnessMod = await import('../realness.mjs')
  const lib = await loadPricing()
  const reviews = JSON.parse(await readFile(REVIEWS, 'utf8')).reviews
  const readJson = async (f, fallback) => { try { return JSON.parse(await readFile(f, 'utf8')) } catch { return fallback } }
  const pricingFile = await readJson(PRICING, { _note: '', checks: {} })
  const realnessFile = await readJson(REALNESS, { generated_at: null, records: {} })
  const ctx = await realnessMod.createContext({})

  const out = await runSources({
    today: ctx.today,
    slugs: reviews.map((r) => r.slug),
    lib,
    fetcher: realnessMod.safeFetch,
    existingPricing: pricingFile.checks,
    existingRealness: realnessFile.records,
    checkRealness: async () => {
      const results = await realnessMod.checkMany(reviews.map((r) => ({ ...r.claims, slug: r.slug })), ctx)
      await realnessMod.saveCache(ctx.cache).catch(() => {})
      return results
    },
  })

  if (!dryRun) {
    const sorted = Object.fromEntries(Object.entries(out.pricing).sort(([a], [b]) => a.localeCompare(b)))
    await writeAtomic(PRICING, `${JSON.stringify({ _note: pricingFile._note, checks: sorted }, null, 2)}\n`)
    await writeAtomic(REALNESS, realnessMod.serialize(out.realness, out.today))
  }
  const text = formatReport(out)
  await writeAtomic(reportFile, text)
  await writeAtomic(reportFile.replace(/\.md$/, '.json'), `${JSON.stringify({ today: out.today, moved: out.moved, counts: out.counts, report: out.report }, null, 2)}\n`)
  process.stdout.write(text)
  process.exitCode = out.exitCode
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((e) => { console.error(`sources: ${e.message}`); process.exitCode = 2 })
