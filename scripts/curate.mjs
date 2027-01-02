#!/usr/bin/env node
/**
 * curate — keeps the directory growing and accurate without manual trawling.
 *
 *   node scripts/curate.mjs discover [--min-stars N] [--limit N] [--dry-run]
 *   node scripts/curate.mjs check-links [--json]
 *   node scripts/curate.mjs verify [--dry-run]
 *
 * A directory lives or dies on two things: coverage and accuracy. `discover`
 * feeds the first, `check-links` protects the second — a directory full of
 * dead links is worse than no directory.
 *
 * `verify` is `check-links` with teeth: it writes the result back, so the
 * public "Verified" badge is a record of a check that actually ran rather than
 * an adjective someone typed. The site's copy now promises that published
 * links are re-checked automatically and dead tools get pulled; this command
 * is the thing that makes that sentence true. If you ever disable it, change
 * the copy in the same commit.
 *
 * DESIGN NOTE — why this writes to `submissions` and not `listings`:
 * the site already has a submit -> admin-approve pipeline, and RLS allows
 * anonymous INSERT on submissions ("Public can submit") but not on listings.
 * So the bot walks through the same front door a human would, using the same
 * anon key the site already ships. No service-role key, no new trust surface,
 * and everything lands in the queue you already review at /admin. Nothing this
 * script proposes can reach the public site without you approving it.
 *
 * Dedupe: published listings are readable with the anon key, but submissions
 * are INSERT-only, so pending proposals can't be read back. A local seen-file
 * stops the same repo being re-proposed on every run.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import process from 'node:process'
import { createClient } from '@supabase/supabase-js'
import { withVerifyHealth } from './weekly/health.mjs'
import { auditPublishedCatalog } from './import-reviewed-catalog.mjs'
import { probe, classify } from './link-probe.mjs'
// Claude Sonnet 5.5, 2026-11-22: CLI 3.x argv lives in one tested module.
import { PROJECT_REF, supabaseArgv } from './weekly/supabase-argv.mjs'

const run = promisify(execFile)
const ROOT = path.resolve(import.meta.dirname, '..')
const HEALTH_FILE = path.join(ROOT, 'scripts', 'weekly', 'logs', 'verify-health.json')
const SEEN_FILE = path.join(ROOT, 'scripts', 'curate-seen.json')

const argv = process.argv.slice(2)
const cmd = argv[0]
const flag = (n, d) => {
  const i = argv.indexOf(`--${n}`)
  return i === -1 ? d : Number(argv[i + 1])
}
const has = (n) => argv.includes(`--${n}`)

const log = (...a) => console.log('[curate]', ...a)

// ------------------------------------------------------------------- env ----

async function loadEnv() {
  const file = path.join(ROOT, '.env.local')
  if (!existsSync(file)) throw new Error('.env.local not found')
  const out = {}
  for (const line of (await readFile(file, 'utf8')).split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/)
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  if (!process.env.SUPABASE_ACCESS_TOKEN && out.SUPABASE_ACCESS_TOKEN) process.env.SUPABASE_ACCESS_TOKEN = out.SUPABASE_ACCESS_TOKEN
  const url = out.NEXT_PUBLIC_SUPABASE_URL
  // Claude Opus 5.5, 2026-12-23: prefer the service key so the anon insert policy can be narrowed (it writes notes,
  // which the proposed policy refuses for anon). Falls back to anon until the key is in .env.local.
  const key = out.SUPABASE_SERVICE_ROLE_KEY || out.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL / ANON_KEY in .env.local')
  log(out.SUPABASE_SERVICE_ROLE_KEY ? 'curate: using the service key' : 'curate: WARN using the anon key')
  if (new URL(url).hostname !== `${PROJECT_REF}.supabase.co`) throw new Error('Unexpected database project')
  return createClient(url, key, { db: { schema: 'legalaimcp' } })
}

// ------------------------------------------------------------- discovery ----

/**
 * Queries are deliberately narrow. A broad "mcp server" sweep returns
 * thousands of irrelevant repos and floods the review queue, which is worse
 * than finding nothing — a queue nobody wants to open stops being reviewed.
 */
const QUERIES = [
  'legal mcp server',
  'law firm mcp server',
  'contract analysis mcp',
  'legal research mcp',
  'court records mcp server',
  'case law mcp',
  'legal ai agent tool',
  'compliance mcp server',
]

/** Maps repo text to the site's listing_category enum. Order matters — first hit wins. */
const CATEGORY_RULES = [
  ['document_processing', /contract|document|pdf|redline|clause|discovery|ediscovery/i],
  ['legal_research', /research|case ?law|citation|statute|precedent|court|docket|opinion/i],
  ['case_management', /case ?management|matter|practice ?management|intake|workflow/i],
  ['billing_time', /billing|invoice|time ?track|timekeep|expense/i],
  ['compliance', /complian|regulat|gdpr|audit|risk|governance|policy/i],
  ['client_communication', /client|communicat|email|chat|intake ?form|crm/i],
]

function inferCategory(text) {
  for (const [cat, re] of CATEGORY_RULES) if (re.test(text)) return cat
  return 'general'
}

async function ghSearch(query, limit) {
  const { stdout } = await run('gh', [
    'search', 'repos', query,
    '--limit', String(limit),
    '--json', 'fullName,description,url,stargazersCount,isArchived,isFork,language,owner,updatedAt',
  ], { timeout: 45000, killSignal: 'SIGKILL' })
  return JSON.parse(stdout)
}

/**
 * Composes listing copy from REAL repo metadata only.
 *
 * The schema requires description >= 50 chars and tagline >= 10, and most
 * GitHub descriptions are shorter than that. We pad with verifiable facts
 * (owner, language, stars, last update) rather than inventing capability
 * claims — this text becomes public copy once approved, and a directory that
 * describes tools it hasn't verified is exactly the credibility problem we're
 * trying to avoid.
 */
function toListing(repo) {
  const desc = (repo.description || '').trim()
  const owner = repo.owner?.login ?? repo.fullName.split('/')[0]
  const name = repo.fullName.split('/')[1].replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  const tagline = desc.length >= 10 ? desc.slice(0, 120) : `Open-source legal MCP server by ${owner}`

  const facts = [
    desc,
    `Open-source project by ${owner} on GitHub${repo.language ? `, written in ${repo.language}` : ''}.`,
    `${repo.stargazersCount} stars as of discovery.`,
    'Listing drafted automatically from repository metadata — review and expand before publishing.',
  ].filter(Boolean).join(' ')

  return {
    name: name.slice(0, 100),
    tagline: tagline.slice(0, 120),
    category: inferCategory(`${repo.fullName} ${desc}`),
    external_url: repo.url,
    mcp_repo_url: repo.url,
    mcp_install_command: '',
    pricing_model: 'free',
    pricing_details: 'Open source',
    description: facts.slice(0, 2000),
    creator_name: owner.slice(0, 100),
    creator_url: `https://github.com/${owner}`,
  }
}

async function loadSeen() {
  if (!existsSync(SEEN_FILE)) return { repos: [] }
  try {
    return JSON.parse(await readFile(SEEN_FILE, 'utf8'))
  } catch {
    return { repos: [] }
  }
}

async function discover() {
  const minStars = flag('min-stars', 2)
  const perQuery = flag('limit', 15)
  const dryRun = has('dry-run')

  const supabase = await loadEnv()

  // Published listings are readable anonymously; pending submissions are not.
  const { data: listings, error } = await supabase
    .from('listings')
    .select('name, mcp_repo_url, external_url')
  if (error) throw new Error(`Supabase read failed: ${error.message}`)

  if (!Array.isArray(listings) || listings.length === 0) throw new Error('No directory listings; discovery context incomplete')
  const known = new Set()
  for (const l of listings ?? []) {
    for (const u of [l.mcp_repo_url, l.external_url]) {
      if (u) known.add(u.replace(/\/+$/, '').toLowerCase())
    }
  }
  const seen = await loadSeen()
  for (const u of seen.repos) known.add(u.toLowerCase())

  log(`${listings?.length ?? 0} published listings, ${seen.repos.length} previously proposed`)

  const found = new Map()
  let discoveryFailures = 0
  for (const q of QUERIES) {
    let repos = []
    try {
      repos = await ghSearch(q, perQuery)
    } catch (e) {
      discoveryFailures++
      log(`  query failed "${q}": ${e.message.split('\n')[0]}`)
      continue
    }
    for (const r of repos) {
      if (r.isArchived || r.isFork) continue
      if (!r.description) continue // no description -> nothing honest to publish
      if (r.stargazersCount < minStars) continue
      const key = r.url.replace(/\/+$/, '').toLowerCase()
      if (known.has(key) || found.has(key)) continue
      found.set(key, r)
    }
  }

  if (discoveryFailures) throw new Error('Discovery query failed; sample incomplete')

  log(`${found.size} new candidate(s) after dedupe and quality filter`)
  if (found.size === 0) return

  const candidates = [...found.values()].sort((a, b) => b.stargazersCount - a.stargazersCount)
  for (const r of candidates) {
    log(`  ${String(r.stargazersCount).padStart(4)}★ ${r.fullName} -> ${inferCategory(`${r.fullName} ${r.description}`)}`)
  }

  if (dryRun) {
    // Claude Sonnet 5.5, 2026-11-23: finish() only exists inside verify(); calling it here threw ReferenceError on every discover --dry-run.
    log('dry run — nothing written')
    return
  }

  let inserted = 0
  let insertFailures = 0
  for (const r of candidates) {
    const listing_data = toListing(r)
    const { error: insErr } = await supabase.from('submissions').insert({
      listing_data,
      submitter_email: 'curate-bot@legalaimcp.com',
      submitter_name: 'Automated discovery',
      notes: `Auto-discovered from GitHub (${r.stargazersCount}★, updated ${String(r.updatedAt).slice(0, 10)}). Verify the tool is real and legal-specific before approving.`,
    })
    if (insErr) {
      insertFailures++
      log(`  insert failed for ${r.fullName}: ${insErr.message}`)
      continue
    }
    inserted++
    seen.repos.push(r.url.replace(/\/+$/, ''))
  }

  await writeFile(SEEN_FILE, JSON.stringify({ repos: [...new Set(seen.repos)] }, null, 2))
  if (insertFailures) throw new Error('Some discovery submissions could not be saved')
  log(`queued ${inserted} submission(s) for review at /admin`)
}

// ----------------------------------------------------------- link health ----

// Claude Sonnet 5.5, 2026-11-27: probe() and classify() now live in ./link-probe.mjs (importable by tests).

async function checkLinks() {
  const supabase = await loadEnv()
  const { data: listings, error } = await supabase
    .from('listings')
    .select('name, slug, external_url, mcp_repo_url, status')
    .eq('status', 'published')
  if (error) throw new Error(`Supabase read failed: ${error.message}`)

  const broken = []
  const blocked = []
  for (const l of listings ?? []) {
    for (const [field, url] of [['external_url', l.external_url], ['mcp_repo_url', l.mcp_repo_url]]) {
      if (!url) continue
      const status = await probe(url)
      const row = { slug: l.slug, name: l.name, field, url, status }

      if (typeof status === 'number' && status < 400) {
        process.stdout.write('.')
        continue
      }
      // 401/403/429 from a host that resolves is bot protection, not a dead
      // link — Clio sits behind Cloudflare and refuses scripted clients. If
      // these were reported as broken the report would cry wolf every run, and
      // a check nobody trusts is a check nobody reads.
      if (status === 403 || status === 401 || status === 429) {
        blocked.push(row)
        process.stdout.write('~')
        continue
      }
      broken.push(row)
      process.stdout.write('X')
    }
  }
  process.stdout.write('\n')

  log(`checked ${listings?.length ?? 0} published listing(s)`)

  if (blocked.length) {
    log(`${blocked.length} link(s) bot-blocked (host is alive, verify by hand if suspicious):`)
    for (const b of blocked) log(`  [${b.status}] ${b.name} (${b.slug}): ${b.url}`)
  }

  if (broken.length === 0) {
    log('no broken links')
    if (has('json')) console.log(JSON.stringify({ broken, blocked }, null, 2))
    return
  }

  log(`${broken.length} BROKEN link(s):`)
  for (const b of broken) log(`  [${b.status}] ${b.name} (${b.slug}) ${b.field}: ${b.url}`)
  if (has('json')) console.log(JSON.stringify({ broken, blocked }, null, 2))
  process.exitCode = 1
}

// ---------------------------------------------------------------- verify ----

/** Threshold for auto-unpublish. See MAX_FAILURES note in verify(). */
const MAX_FAILURES = 3

/**
 * Writes through the linked Supabase CLI rather than supabase-js.
 *
 * RLS denies anonymous UPDATE on `listings` (correctly — the public key is
 * shipped to every browser). The alternative would be putting a service-role
 * key in .env.local, which creates a second, far more dangerous secret on disk
 * for a script that runs weekly on one laptop. `supabase db query --remote=<ref>`
 * already authenticates as postgres through the CLI's own stored credentials,
 * so this adds no new trust surface.
 *
 * Values are escaped rather than parameterized because the CLI takes a SQL
 * string, not bound params. Everything interpolated here is either a literal
 * from this file or a UUID read back from the same database — no user input
 * reaches it — but the escaping stays as defense in depth.
 */
async function sql(query) {
  // Claude Sonnet 5.5, 2026-11-22: `--linked` fails on CLI 3.x; every caller of sql() writes, so write: true. Output is JSON
  // ({ rows, boundary, warning }); the one caller ignores it, so nothing parses it.
  const { stdout } = await run('supabase', supabaseArgv(query, { write: true }), {
    maxBuffer: 10 * 1024 * 1024,
    timeout: 45000,
    killSignal: 'SIGKILL',
  })
  return stdout
}

const uuid = (v) => {
  if (!/^[0-9a-f-]{36}$/i.test(v)) throw new Error(`refusing non-uuid id: ${v}`)
  return `'${v}'`
}

async function verify() {
  const dryRun = has('dry-run')
  const supabase = await loadEnv()
  // Claude Sonnet 5.5, 2026-11-22: the source audit and the link check are separate jobs. A failed audit used to throw here
  // and the link check below never ran (not since 2026-10-28). Now the audit outcome is kept, the
  // link check always runs, and the command ends with exit 2 if the audit had findings or errored.
  // The audit itself is unchanged: no skipping, no automatic claim or review-date refresh.
  let sourceAudit
  try {
    sourceAudit = await auditPublishedCatalog(supabase, { output: dryRun ? false : undefined })
  } catch {
    sourceAudit = { ok: false, checked: 0, findings: [], errorCode: 'AUDIT_ERROR' }
  }
  const audit = { ok: sourceAudit.ok === true, checked: sourceAudit.checked ?? 0, findings: sourceAudit.findings?.length ?? 0 }
  if (audit.ok) {
    log(`primary claims: ${sourceAudit.checked} reviewed; ${sourceAudit.sourceRequests} source requests; no automatic claim or review-date changes`)
  } else {
    log(`primary-source review FAILED (${sourceAudit.errorCode ?? 'SOURCE_REVIEW_REQUIRED'}, ${audit.findings} finding(s)); see scripts/weekly/logs/catalog-health.json and catalog-improve.md. Running the link check anyway; exit code will be 2.`)
  }
  // Applied at every exit below so a failed audit always ends the command with 2.
  const finish = () => { if (!audit.ok) process.exitCode = 2 }

  const { data: listings, error } = await supabase
    .from('listings')
    .select('id, name, slug, external_url, mcp_repo_url, verified, link_failures')
    .eq('status', 'published')
  if (error) throw new Error(`Supabase read failed: ${error.message}`)

  if (!Array.isArray(listings) || listings.length === 0) throw new Error('No published listings; verification incomplete')

  log(`verifying ${listings?.length ?? 0} published listing(s)`)

  const alive = []
  const dead = []
  const blocked = []
  const refused = [] // Claude Sonnet 5.5, 2026-11-27: alive because the server answered 400/405; status kept for the log

  for (const l of listings ?? []) {
    const urls = [l.external_url, l.mcp_repo_url].filter(Boolean)
    if (urls.length === 0) {
      // No URL is not a passing grade. A listing with nothing to check can
      // never earn a badge that means "we checked it".
      dead.push({ ...l, reason: 'no url to check' })
      process.stdout.write('?')
      continue
    }

    const results = await Promise.all(urls.map(probe))
    const states = results.map(classify)
    results.forEach((r, i) => { if (r === 400 || r === 405) refused.push(`${l.slug} ${urls[i]} -> ${r}`) })

    if (states.includes('dead')) {
      const i = states.indexOf('dead')
      dead.push({ ...l, reason: `${urls[i]} -> ${results[i]}` })
      process.stdout.write('X')
    } else if (states.includes('blocked')) {
      // Can't confirm, can't condemn. Leave the row exactly as it is.
      blocked.push(l)
      process.stdout.write('~')
    } else {
      alive.push(l)
      process.stdout.write('.')
    }
  }
  process.stdout.write('\n')

  // A listing only gets pulled after MAX_FAILURES consecutive weekly runs —
  // roughly three weeks of being continuously unreachable. Slow on purpose:
  // silently unpublishing a real vendor over a transient outage is a worse
  // failure than showing one stale link, and it is the kind of error nobody
  // notices because the evidence removes itself.
  const toPull = dead.filter((l) => (l.link_failures ?? 0) + 1 >= MAX_FAILURES)

  log(`alive ${alive.length} · bot-blocked ${blocked.length} · unreachable ${dead.length}`)
  for (const r of refused) log(`  [reachable, refuses a plain GET] ${r}`)
  for (const d of dead) {
    const n = (d.link_failures ?? 0) + 1
    log(`  [${n}/${MAX_FAILURES}] ${d.name} (${d.slug}) — ${d.reason}`)
  }
  if (toPull.length) {
    log(`${toPull.length} listing(s) hit ${MAX_FAILURES} consecutive failures and will be unpublished:`)
    for (const p of toPull) log(`  PULL ${p.name} (${p.slug})`)
  }

  if (dryRun) {
    log('dry run — nothing written')
    // Claude Sonnet 5.5, 2026-11-23: a dry run with a failed audit must still exit 2, like the real run.
    finish()
    return
  }

  // Batched into three statements rather than one round-trip per listing:
  // 45 listings would otherwise mean 45 CLI invocations, each paying process
  // startup and a fresh connection.
  const statements = []

  if (alive.length) {
    statements.push(
      `UPDATE legalaimcp.listings SET verified = TRUE, verified_at = NOW(), link_failures = 0
       WHERE id IN (${alive.map((l) => uuid(l.id)).join(',')});`
    )
  }
  if (dead.length) {
    // verified drops to FALSE immediately on the first failure — the badge
    // makes a present-tense claim, so it should not survive a failed check
    // even while we wait out the pull threshold.
    statements.push(
      `UPDATE legalaimcp.listings SET verified = FALSE, link_failures = link_failures + 1
       WHERE id IN (${dead.map((l) => uuid(l.id)).join(',')});`
    )
  }
  if (toPull.length) {
    statements.push(
      `UPDATE legalaimcp.listings SET status = 'rejected'
       WHERE id IN (${toPull.map((l) => uuid(l.id)).join(',')});`
    )
  }

  const counts = { checked: listings.length, alive: alive.length, blocked: blocked.length, dead: dead.length, unpublished: toPull.length }
  if (statements.length) await sql(`BEGIN;\n${statements.join('\n')}\nCOMMIT;`)
  log(`wrote: ${alive.length} verified, ${dead.length} failed, ${toPull.length} unpublished`)

  // Non-zero exit so a scheduled run surfaces in launchd logs as needing a
  // human look, rather than succeeding quietly while listings disappear.
  if (toPull.length) process.exitCode = 1
  finish()
  return { ...counts, audit }
}

// ------------------------------------------------------------------ main ----

// The Monday job runs `discover`, so the private vendor report (clicks sent, who passed 100) is written right after it.
// A missing report is a warning: it must not mark the sweep as failed. It reads only and sends nothing.
async function discoverAndReport() {
  try {
    await discover()
  } finally {
    if (!has('dry-run')) {
      const logs = path.join(ROOT, 'scripts', 'weekly', 'logs')
      try {
        await mkdir(logs, { recursive: true })
        await run(process.execPath, [path.join(ROOT, 'scripts', 'weekly', 'vendors.mjs'), '--report', path.join(logs, 'vendors-report.md')], { cwd: ROOT, timeout: 120_000 })
        log('vendor report written')
      } catch {
        log('no vendor report this week (the counts table may not exist yet)')
      }
    }
  }
}

const COMMANDS = { discover: discoverAndReport, 'check-links': checkLinks, verify }

if (!COMMANDS[cmd]) {
  console.error('usage: curate.mjs <discover|check-links> [options]')
  process.exit(2)
}

const execute = () => COMMANDS[cmd]()
const task = cmd === 'verify' ? withVerifyHealth(execute, { file: HEALTH_FILE, dryRun: has('dry-run') }) : execute()
task.catch(() => {
  console.error('[curate] FAILED: maintenance incomplete; check configuration and service availability')
  process.exitCode = 2
})
