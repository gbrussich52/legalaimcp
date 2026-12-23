// classification: PUBLIC
// Claude Opus 5.5, 2026-12-17: eval for the weekly source recheck (scripts/weekly/sources.mjs).
// Each case is a way a listing's sources go stale in real life. The run must catch it, say it once, and leave
// everything that did not change out of the report. Run: node --test scripts/weekly/
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const load = () => import('./sources.mjs')
const TODAY = '2026-12-20'

// A small stand-in for lib/pricing.ts: each slug has one quote on one page.
const QUOTES = {
  same: { url: 'https://same.example/pricing', quotes: ['$25 per document'] },
  gone: { url: 'https://gone.example/pricing', quotes: ['$99 a month'] },
  down: { url: 'https://down.example/pricing', quotes: ['Free for solo lawyers'] },
}
const fakeLib = {
  reviewedPriceQuotes: (s) => QUOTES[s] ?? null,
  quotesOnPage: (quotes, text) => quotes.every((q) => text.includes(q)),
  pricingFor: (s) => (s === 'quiet' ? { kind: 'not_published', url: 'https://quiet.example/' } : null),
  hasPublishedAmount: (t) => /\$\d/.test(t),
  pageText: (t) => t,
}
const PAGES = {
  'https://same.example/pricing': { status: 200, text: 'Plans: $25 per document.' },
  'https://gone.example/pricing': { status: 200, text: 'Plans: $149 a month.' },
  'https://down.example/pricing': { status: 503, text: '' },
  'https://quiet.example/pricing': { status: 200, text: 'Starter $40 a month' },
}
const fetcher = async (url) => PAGES[url] ?? { status: 404, text: '' }

const rec = (slug, level, checks, reasons = []) => ({ slug, checked_at: '2026-11-27', level, reasons, checks })
const pass = (id) => ({ id, result: 'pass', observed: `${id} ok` })

async function fixtureRun(mod, overrides = {}) {
  const ecourts = JSON.parse(await readFile(path.join(ROOT, 'lib/catalog-realness.json'), 'utf8')).records['ecourtsindia-mcp']
  const before = { 'ecourtsindia-mcp': ecourts, steady: rec('steady', 'pass', [pass('site')]) }
  // What the hourly alarm saw on 2026-12-17: the endpoint no longer answers.
  const brokenEcourts = { ...ecourts, checked_at: TODAY, level: 'fail', reasons: ['the MCP endpoint did not answer'],
    checks: ecourts.checks.map((c) => (c.id === 'mcp_endpoint' ? { ...c, result: 'fail', observed: 'fetch_failed' } : c)) }
  const fresh = [brokenEcourts, { ...before.steady, checked_at: TODAY }]
  return mod.runSources({
    today: TODAY,
    slugs: ['same', 'gone', 'down', 'quiet', 'none'],
    lib: fakeLib,
    fetcher,
    existingPricing: { down: { checked_at: '2026-12-10', url: QUOTES.down.url, result: 'same' }, same: { checked_at: '2026-12-01', url: QUOTES.same.url, result: 'same' } },
    existingRealness: before,
    checkRealness: async () => fresh,
    ...overrides,
  })
}

test('the weekly job runs the source recheck', async () => {
  const sh = await readFile(path.join(ROOT, 'scripts/weekly/run.sh'), 'utf8')
  assert.match(sh, /node scripts\/weekly\/sources\.mjs/)
})

test('a price quote that left its page is flagged', async () => {
  const out = await fixtureRun(await load())
  assert.ok(out.report.some((l) => l.kind === 'price_changed' && l.slug === 'gone'))
})

test('a pricing page that did not load is flagged and keeps its last good date', async () => {
  const out = await fixtureRun(await load())
  assert.ok(out.report.some((l) => l.kind === 'price_not_loaded' && l.slug === 'down'))
  assert.equal(out.pricing.down.last_same, '2026-12-10')
})

test('a quote still on its page moves the "as of" date to today', async () => {
  const out = await fixtureRun(await load())
  assert.equal(out.pricing.same.result, 'same')
  assert.equal(out.pricing.same.checked_at, TODAY)
  assert.equal(out.moved, 1)
})

test('a source that passed before and fails now is flagged (ecourtsindia endpoint)', async () => {
  const out = await fixtureRun(await load())
  const hit = out.report.filter((l) => l.slug === 'ecourtsindia-mcp')
  assert.ok(hit.some((l) => l.kind === 'source_failed'))
  assert.ok(hit.some((l) => l.kind === 'source_changed' && /mcp_endpoint pass -> fail/.test(l.text)))
})

test('a listing with no published price that now shows one is flagged for review', async () => {
  const out = await fixtureRun(await load())
  assert.ok(out.report.some((l) => l.kind === 'price_may_publish' && l.slug === 'quiet'))
})

test('nothing that stayed the same reaches the report', async () => {
  const out = await fixtureRun(await load())
  assert.ok(!out.report.some((l) => ['same', 'steady', 'none'].includes(l.slug)))
  assert.equal(out.exitCode, 1)
})

test('a quiet week reports nothing and exits 0', async () => {
  const mod = await load()
  const steady = rec('steady', 'pass', [pass('site')])
  const out = await mod.runSources({ today: TODAY, slugs: ['same'], lib: fakeLib, fetcher, existingPricing: {}, existingRealness: { steady },
    checkRealness: async () => [{ ...steady, checked_at: TODAY }] })
  assert.deepEqual(out.report, [])
  assert.equal(out.exitCode, 0)
  assert.match(mod.formatReport(out), /Nothing changed/)
})

test('a realness run that comes back empty is an error, not a quiet week', async () => {
  const mod = await load()
  await assert.rejects(mod.runSources({ today: TODAY, slugs: ['same'], lib: fakeLib, fetcher, existingPricing: {}, existingRealness: { a: rec('a', 'pass', []) }, checkRealness: async () => [] }), /no records/)
})

// Held out: the real pricing library and a real reviewed quote, not the stand-in above.
test('held out: real lib, real ailex-v2 quote, found and then removed', async () => {
  const mod = await load()
  const { loadPricing } = await import('../pricing-check.mjs')
  const lib = await loadPricing()
  const target = lib.reviewedPriceQuotes('ailex-v2')
  const page = (text) => async (url) => (url === target.url ? { status: 200, text } : { status: 404, text: '' })
  const base = { today: TODAY, slugs: ['ailex-v2'], lib, existingPricing: {}, existingRealness: {}, checkRealness: async () => [], allowEmptyRealness: true }
  const kept = await mod.runSources({ ...base, fetcher: page(`<p>${target.quotes.join(' ')}</p>`) })
  assert.equal(kept.pricing['ailex-v2'].result, 'same')
  const dropped = await mod.runSources({ ...base, fetcher: page('<p>料金は改定されました</p>') })
  assert.ok(dropped.report.some((l) => l.kind === 'price_changed' && l.slug === 'ailex-v2'))
})

// Adversarial: the machine loses its network mid-run. Nothing may move forward, nothing good may be erased.
test('network down: every page fails, no date moves, last good dates survive', async () => {
  const mod = await load()
  const dead = async () => { throw new Error('ENOTFOUND') }
  const out = await fixtureRun(mod, { fetcher: dead })
  assert.equal(out.moved, 0)
  assert.equal(out.pricing.same.last_same, '2026-12-01')
  assert.equal(out.pricing.down.last_same, '2026-12-10')
  assert.equal(out.report.filter((l) => l.kind === 'price_not_loaded').length, 3)
})

test('a crash in the source check stops the run before anything is written', async () => {
  const mod = await load()
  await assert.rejects(fixtureRun(mod, { checkRealness: async () => { throw new Error('resolver down') } }), /resolver down/)
})

// Found on the first real run (2026-12-17, a machine whose DNS was blocked): every check came back "unknown" and the
// report listed 353 "pass -> unknown" lines. "Could not check" is not news about the source, and it must not
// overwrite a record that was checked and passed.
const unknownOf = (r) => ({ ...r, checked_at: TODAY, level: 'watch', reasons: ['could not check'], checks: r.checks.map((c) => ({ ...c, result: 'unknown', observed: 'the name could not be resolved' })) })

test('a check that could not run keeps the last real record and is not listed as a change', async () => {
  const mod = await load()
  const a = rec('a', 'pass', [pass('site'), pass('repo')]), b = rec('b', 'pass', [pass('site')]), c = rec('c', 'pass', [pass('site')])
  const fresh = [{ ...a, checked_at: TODAY, checks: [pass('site'), { id: 'repo', result: 'unknown', observed: 'GitHub limit reached' }] }, { ...b, checked_at: TODAY }, { ...c, checked_at: TODAY }]
  const out = await mod.runSources({ today: TODAY, slugs: [], lib: fakeLib, fetcher, existingPricing: {}, existingRealness: { a, b, c }, checkRealness: async () => fresh })
  // Eval fix 2026-12-17 (review finding): the old check is carried for that one check only, marked with its date.
  assert.equal(out.realness.a.checks.find((c) => c.id === 'repo').result, 'pass')
  assert.match(out.realness.a.checks.find((c) => c.id === 'repo').observed, /last checked 2026-11-27/)
  assert.equal(out.realness.b.checked_at, TODAY)
  assert.ok(!out.report.some((l) => l.kind === 'source_changed'))
  assert.equal(out.notRechecked, 1)
})

test('outage: when most listings could not be checked, the run stops and writes nothing', async () => {
  const mod = await load()
  const before = Object.fromEntries(['a', 'b', 'c', 'd'].map((s) => [s, rec(s, 'pass', [pass('site'), pass('mail')])]))
  await assert.rejects(mod.runSources({ today: TODAY, slugs: [], lib: fakeLib, fetcher, existingPricing: {}, existingRealness: before,
    checkRealness: async () => Object.values(before).map(unknownOf) }), /outage/)
})

test('outage: when most pricing pages do not load, the run stops', async () => {
  const mod = await load()
  const steady = rec('steady', 'pass', [pass('site')])
  const many = Object.fromEntries(['p1', 'p2', 'p3', 'p4', 'p5'].map((s) => [s, { url: `https://${s}.example/p`, quotes: ['x'] }]))
  const lib = { ...fakeLib, reviewedPriceQuotes: (s) => many[s] ?? null }
  await assert.rejects(mod.runSources({ today: TODAY, slugs: Object.keys(many), lib, fetcher: async () => { throw new Error('ENOTFOUND') },
    existingPricing: {}, existingRealness: { steady }, checkRealness: async () => [{ ...steady, checked_at: TODAY }] }), /outage/)
})

// Found on the first real run: clio-matter-manager links to its GitHub repo, so "/pricing" on that host is GitHub's
// own price page, and the run said Clio "may now publish a price". A shared host's pricing page is not the vendor's.
test('a listing hosted on a shared site (GitHub) never borrows that site\'s pricing page', async () => {
  const { lookForPrice } = await import('../pricing-check.mjs')
  const lib = { ...fakeLib, pricingFor: () => ({ kind: 'not_published', url: 'https://github.com/someone/legal-mcp' }) }
  const hits = []
  const seen = async (url) => { hits.push(url); return { status: 200, text: 'Team $4 per user per month' } }
  assert.equal(await lookForPrice('repo-only', lib, seen), null)
  assert.deepEqual(hits, [])
  const own = { ...fakeLib, pricingFor: () => ({ kind: 'not_published', url: 'https://vendor.example/docs' }) }
  assert.deepEqual(await lookForPrice('own-site', own, seen), { slug: 'own-site', url: 'https://vendor.example/pricing' })
})

// The publish half of the loop: changed data goes to its own branch on the remote, the checked-out branch and the
// working tree are left as they were. Runs run.sh against a throwaway git remote with stand-in node and gh.
test('run.sh ships changed data to a weekly branch and leaves your branch alone', async () => {
  const { mkdtemp, writeFile, chmod, mkdir, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { execFileSync } = await import('node:child_process')
  const dir = await mkdtemp(path.join(tmpdir(), 'sources-publish-'))
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_GLOBAL: '/dev/null' }
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, env, encoding: 'utf8' }).trim()
  try {
    git(dir, 'init', '-q', '--bare', 'origin.git')
    const work = path.join(dir, 'work')
    git(dir, 'clone', '-q', 'origin.git', 'work')
    await mkdir(path.join(work, 'lib'))
    await writeFile(path.join(work, 'lib/catalog-pricing.json'), '{}\n'); await writeFile(path.join(work, 'lib/catalog-realness.json'), '{}\n')
    await writeFile(path.join(work, '.gitignore'), 'scripts/weekly/logs/\n')
    git(work, 'add', '.'); git(work, 'commit', '-q', '-m', 'data'); git(work, 'branch', '-M', 'main'); git(work, 'push', '-q', '-u', 'origin', 'main'); git(work, 'checkout', '-q', '-b', 'my-work')
    const bin = path.join(dir, 'bin'); await mkdir(bin)
    // Stand-in for node: the sources step writes into the --data folder it is given, as the real script does.
    await writeFile(path.join(bin, 'node'), '#!/bin/bash\nif [ "$1" = scripts/weekly/sources.mjs ]; then while [ $# -gt 0 ]; do case "$1" in --report) R="$2";; --data) DATA="$2";; esac; shift; done; echo \'{"moved":1}\' > "$DATA/lib/catalog-pricing.json"; echo "report body" > "$R"; exit 1; fi\nexit 0\n')
    // Review finding: your branch differs from main and you have an unsaved edit to the same file. Both must survive,
    // and the weekly branch must be built from main, not from your branch.
    await writeFile(path.join(work, 'lib/catalog-realness.json'), '{"branch":"mine"}\n'); git(work, 'commit', '-qam', 'my branch data')
    await writeFile(path.join(work, 'lib/catalog-pricing.json'), '{"unsaved":"edit"}\n')
    await writeFile(path.join(bin, 'gh'), '#!/bin/bash\nexit 1\n')
    await chmod(path.join(bin, 'node'), 0o755); await chmod(path.join(bin, 'gh'), 0o755)
    const sh = (await readFile(path.join(ROOT, 'scripts/weekly/run.sh'), 'utf8')).replace('ROOT="/Users/gianibrussich/project-claude/legalaimcp"', `ROOT="${work}"`)
    await writeFile(path.join(dir, 'run.sh'), sh)
    // Claude Opus 5.5, 2026-12-23: publishing is opt-in now (default report), so this test sets SOURCES_PUBLISH=pr.
    const stdout = execFileSync('bash', [path.join(dir, 'run.sh')], { env: { ...env, PATH: `${bin}:${process.env.PATH}`, SUPABASE_ACCESS_TOKEN: 'synthetic-placeholder', SOURCES_PUBLISH: 'pr' }, encoding: 'utf8' })
    assert.match(stdout, /pushed weekly\/sources-/)
    assert.equal(git(work, 'rev-parse', '--abbrev-ref', 'HEAD'), 'my-work')
    assert.equal(git(work, 'status', '--porcelain'), 'M lib/catalog-pricing.json')
    assert.match(await readFile(path.join(work, 'lib/catalog-pricing.json'), 'utf8'), /unsaved/)
    const branch = git(path.join(dir, 'origin.git'), 'branch', '--list', 'weekly/sources-*')
    assert.ok(branch)
    const ref = branch.replace('*', '').trim()
    assert.match(git(path.join(dir, 'origin.git'), 'show', `${ref}:lib/catalog-pricing.json`), /moved/)
    assert.doesNotMatch(git(path.join(dir, 'origin.git'), 'show', `${ref}:lib/catalog-realness.json`), /mine/)
    // Review finding: a crash that also exits 1 must not pass off last week's report as this week's.
    const crash = '#!/bin/bash\nif [ "$1" = scripts/weekly/sources.mjs ]; then echo "Cannot find package typescript" >&2; exit 1; fi\nexit 0\n'
    await writeFile(path.join(bin, 'node'), crash)
    let failed
    try { execFileSync('bash', [path.join(dir, 'run.sh')], { env: { ...env, PATH: `${bin}:${process.env.PATH}`, SUPABASE_ACCESS_TOKEN: 'synthetic-placeholder', SOURCES_PUBLISH: 'off' }, encoding: 'utf8' }) } catch (e) { failed = e }
    assert.equal(failed?.status, 2)
    assert.match(failed.stdout, /ERROR: sources/)
    assert.equal(git(work, 'worktree', 'list').split('\n').length, 1)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

// Review finding: one check that could not run must not hide another that broke in the same run.
test('a rate-limited check does not hide an endpoint that broke in the same run', async () => {
  const mod = await load()
  const { loadRealness } = await import('../realness.mjs')
  const lib = await loadRealness()
  const ok = (id) => ({ id, result: 'pass', observed: `${id} ok`, how_to_repeat: 'x' })
  const a = rec('a', 'pass', [ok('site'), ok('repo'), ok('mcp_endpoint')])
  const others = ['b', 'c', 'd'].map((s) => rec(s, 'pass', [ok('site')]))
  const freshA = { ...a, checked_at: TODAY, checks: [ok('site'), { ...ok('repo'), result: 'unknown', observed: 'GitHub limit reached' }, { ...ok('mcp_endpoint'), result: 'fail', observed: 'fetch_failed' }] }
  const out = await mod.runSources({ today: TODAY, slugs: [], lib: fakeLib, fetcher, judge: lib.judge, existingPricing: {},
    existingRealness: Object.fromEntries([a, ...others].map((r) => [r.slug, r])),
    checkRealness: async () => [freshA, ...others.map((r) => ({ ...r, checked_at: TODAY }))] })
  assert.equal(out.realness.a.checks.find((c) => c.id === 'mcp_endpoint').result, 'fail')
  assert.equal(out.realness.a.level, 'fail')
  assert.ok(out.report.some((l) => l.slug === 'a' && /mcp_endpoint pass -> fail/.test(l.text)))
  assert.ok(!out.report.some((l) => l.slug === 'a' && /repo/.test(l.text)))
})

// Review finding: a listing that was already failing last week is not news this week.
test('a failure that was already recorded is not reported again', async () => {
  const mod = await load()
  const f = rec('f', 'fail', [{ id: 'site', result: 'fail', observed: 'down' }], ['the site did not load'])
  const out = await mod.runSources({ today: TODAY, slugs: [], lib: fakeLib, fetcher, existingPricing: {}, existingRealness: { f },
    checkRealness: async () => [{ ...f, checked_at: TODAY }] })
  assert.deepEqual(out.report, [])
  assert.equal(out.exitCode, 0)
})
