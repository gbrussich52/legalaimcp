// PUBLIC. Claude Opus 5.5, 2026-12-16: rechecks the price on every reviewed listing, on a cadence.
// Why: each listing says "Pricing as of <date>". The date is the review date until a recheck finds the same reviewed
// price quote on the same vendor page; then it moves to the recheck date. A page that changed or did not load keeps
// the older date and is listed for a fresh review, so the site never claims a newer date than we saw.
// It also looks for a pricing page on listings that publish no price, and lists any it finds for review. It never
// writes a new price by itself: a price only reaches a listing through a primary-source review.
// Network: run on a machine that can reach vendor sites (the cloud workspace cannot). Every request goes through
// safeFetch in scripts/realness.mjs: https only, public hosts only, 15 s timeout, 2 MB cap, 5 redirects. Pages are
// parsed as text, never run.
//
// Usage:
//   node scripts/pricing-check.mjs [--slug SLUG ...] [--write] [--json]
// --write records results in lib/catalog-pricing.json. Exit 1 when any price changed or a page did not load, so a
// scheduled run flags it; 2 on an internal error; else 0.
import { readFile, writeFile, rename } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { compileFunction } from 'node:vm'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { safeFetch, SHARED_DOMAINS } from './realness.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const OUT = resolve(ROOT, 'lib/catalog-pricing.json')
const CONCURRENCY = 4

export async function loadPricing() {
  const file = resolve(ROOT, 'lib/pricing.ts')
  const { outputText } = ts.transpileModule(await readFile(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, resolveJsonModule: true } })
  const module = { exports: {} }
  compileFunction(outputText, ['require', 'module', 'exports'], { filename: file })(createRequire(file), module, module.exports)
  return module.exports
}

/** One listing: was the reviewed price quote still on its page? */
export async function checkOne(slug, lib, today, fetcher = safeFetch) {
  const target = lib.reviewedPriceQuotes(slug)
  if (!target || target.quotes.length === 0) return { slug, result: 'no_quote', url: target?.url ?? null }
  try {
    const res = await fetcher(target.url)
    if (res.status !== 200) return { slug, checked_at: today, url: target.url, result: 'unreachable', note: `HTTP ${res.status}` }
    return { slug, checked_at: today, url: target.url, result: lib.quotesOnPage(target.quotes, res.text) ? 'same' : 'changed' }
  } catch (e) {
    return { slug, checked_at: today, url: target.url, result: 'unreachable', note: String(e?.message ?? e).slice(0, 120) }
  }
}

/** A listing with no published price: does /pricing on its own site now show an amount? Report only. */
export async function lookForPrice(slug, lib, fetcher = safeFetch) {
  const p = lib.pricingFor(slug)
  if (!p || p.kind !== 'not_published' || !p.url) return null
  // A repo on a shared host (github.com, pypi.org ...) has no pricing page of its own; that host's is not the vendor's.
  const host = new URL(p.url).hostname.replace(/^www\./, '')
  if ([...SHARED_DOMAINS].some((d) => host === d || host.endsWith(`.${d}`))) return null
  const url = new URL('/pricing', p.url).href
  try {
    const res = await fetcher(url)
    if (res.status === 200 && lib.hasPublishedAmount(lib.pageText(res.text))) return { slug, url }
  } catch { /* nothing found */ }
  return null
}

async function pool(items, fn) {
  const out = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]) }
  }))
  return out
}

export function merge(existing, results) {
  const checks = { ...existing }
  for (const r of results) {
    if (r.result === 'no_quote') continue
    const prior = existing[r.slug]
    const lastSame = r.result === 'same' ? r.checked_at : r.result === 'unreachable' && prior?.url === r.url ? (prior.result === 'same' ? prior.checked_at : prior.last_same) : undefined
    checks[r.slug] = { checked_at: r.checked_at, url: r.url, result: r.result, ...(lastSame ? { last_same: lastSame } : {}) }
  }
  return checks
}

async function main() {
  const args = process.argv.slice(2)
  const write = args.includes('--write'), json = args.includes('--json')
  const slugs = args.flatMap((a, i) => (a === '--slug' && args[i + 1] ? [args[i + 1]] : []))
  const lib = await loadPricing()
  const reviews = JSON.parse(await readFile(resolve(ROOT, 'lib/catalog-reviews.json'), 'utf8')).reviews
  const all = reviews.map((r) => r.slug).filter((s) => slugs.length === 0 || slugs.includes(s))
  const missing = slugs.filter((s) => !all.includes(s))
  if (missing.length) throw Error(`No review record for: ${missing.join(', ')}`)
  const today = new Date().toISOString().slice(0, 10)
  const results = await pool(all, (s) => checkOne(s, lib, today))
  const found = (await pool(all, (s) => lookForPrice(s, lib))).filter(Boolean)

  const by = (k) => results.filter((r) => r.result === k)
  const lines = [`pricing-check ${today}: ${results.length} listings, ${by('same').length} same, ${by('changed').length} changed, ${by('unreachable').length} did not load, ${by('no_quote').length} with no reviewed quote to compare`]
  for (const r of by('changed')) lines.push(`CHANGED     ${r.slug}  ${r.url}  (the reviewed quote is gone; review the price again)`)
  for (const r of by('unreachable')) lines.push(`NOT LOADED  ${r.slug}  ${r.url}  ${r.note ?? ''}`)
  for (const f of found) lines.push(`MAY PUBLISH ${f.slug}  ${f.url}  (an amount appears; review before listing it)`)
  console.error(lines.join('\n'))
  if (json) console.log(JSON.stringify({ today, results, found }))

  if (write) {
    let existing = { _note: '', checks: {} }
    try { existing = JSON.parse(await readFile(OUT, 'utf8')) } catch { /* first run */ }
    const next = { _note: existing._note, checks: Object.fromEntries(Object.entries(merge(existing.checks, results)).sort(([a], [b]) => a.localeCompare(b))) }
    const temp = `${OUT}.${process.pid}.tmp`
    await writeFile(temp, `${JSON.stringify(next, null, 2)}\n`); await rename(temp, OUT)
    console.error(`Wrote ${Object.keys(next.checks).length} rechecks to lib/catalog-pricing.json`)
  }
  if (by('changed').length || by('unreachable').length) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((e) => { console.error(e.message); process.exitCode = 2 })
