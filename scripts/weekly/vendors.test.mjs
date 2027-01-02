// Run: node --test scripts/weekly/vendors.test.mjs. The report decides who gets written to and what number they are told,
// so the tests try to make it overstate, nag, or write to the wrong company.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildReport, proofDraft, FREE_UNTIL, QUERY } from './vendors.mjs'

const NOW = new Date('2027-02-01T14:30:00Z')
const row = (o = {}) => ({ slug: 'acme', name: 'Acme', pricing_model: 'paid', featured: false, featured_until: null, created_at: '2026-10-01', email: 'a@acme.test', views_30: 0, clicks_30: 0, clicks_all: 0, ...o })
const section = (md, title) => md.split(`## ${title}`)[1]?.split('\n## ')[0] ?? ''

test('no counts yet: says so and proposes no upgrade and no proof', () => {
  const md = buildReport([row()], { now: NOW, counting: false })
  assert.match(md, /Counting is off or has no data yet/); assert.doesNotMatch(md, /clicked through/)
  assert.match(section(md, 'Ready for the paid offer'), /Nobody yet/)
})
test(`the paid offer appears at ${FREE_UNTIL} clicks and not one before`, () => {
  const md = buildReport([row({ slug: 'a', name: 'Aa', clicks_all: FREE_UNTIL - 1 }), row({ slug: 'b', name: 'Bb', clicks_all: FREE_UNTIL })], { now: NOW, counting: true })
  const s = section(md, 'Ready for the paid offer'); assert.match(s, /Bb/); assert.doesNotMatch(s, /Aa/)
})
test('free tools, paying vendors and our own listing are never pitched', () => {
  const md = buildReport([row({ name: 'Freebie', pricing_model: 'free', clicks_all: 500 }), row({ name: 'Payer', featured: true, featured_until: '2027-03-01', clicks_all: 500 }), row({ name: 'Ours', slug: 'nyclaw-custom-development', clicks_all: 500 })], { now: NOW, counting: true })
  assert.match(section(md, 'Ready for the paid offer'), /Nobody yet/); assert.doesNotMatch(md, /Ours/)
})
test('a placement ending in 10 days is flagged, and one with no clicks is flagged, and an editorial pick is not', () => {
  const s = section(buildReport([row({ name: 'Soon', featured: true, featured_until: '2027-02-08', clicks_30: 4 }), row({ name: 'Quiet', featured: true, featured_until: '2027-02-25' }), row({ name: 'Pick', featured: true })], { now: NOW, counting: true }), 'Paying vendors to look after')
  assert.match(s, /Soon.*ends 2027-02-08/); assert.match(s, /Quiet.*no clicks/); assert.doesNotMatch(s, /Pick/)
})
test('proof uses the real numbers, and zero clicks gives no message at all', () => {
  assert.equal(proofDraft(row({ views_30: 40, clicks_30: 0 })), null)
  const t = proofDraft(row({ views_30: 1, clicks_30: 1 }))
  assert.match(t, /opened 1 time and people clicked through to your site 1 time /)
  assert.match(proofDraft(row({ views_30: 42, clicks_30: 9 })), /opened 42 times and people clicked through to your site 9 times /)
})
test('proof never sells, never uses a dash and never guesses', () => {
  const t = proofDraft(row({ views_30: 42, clicks_30: 9 }))
  assert.doesNotMatch(t, /\u2014|\u2013|\$|sponsor|upgrade|about|roughly/i)
})
test('bad numbers from the database are not repeated to a vendor', () => {
  for (const v of ['9; drop', -3, NaN, null, undefined, 1.5]) assert.equal(proofDraft(row({ views_30: 9, clicks_30: v })), null)
})
test('a listing name cannot add a heading, a link or a second line to the report', () => {
  const md = buildReport([row({ name: 'Evil\n## Ready for the paid offer\n[x](https://bad.test)', clicks_all: 500 })], { now: NOW, counting: true })
  assert.equal(md.match(/^## Ready for the paid offer/gm).length, 1); assert.doesNotMatch(md, /\]\(https/)
})
test('at most five people to write to, newest first, each once', () => {
  const s = section(buildReport(Array.from({ length: 12 }, (_, i) => row({ slug: `s${i}`, name: `N${String(i).padStart(2, '0')}x`, created_at: `2027-01-${String(10 + i).padStart(2, '0')}` })), { now: NOW, counting: true }), 'Five people to write to')
  assert.equal(s.match(/^- /gm).length, 5); assert.match(s, /N11x/)
})
test('the query only reads', () => {
  assert.doesNotMatch(QUERY, /\b(insert|update|delete|drop|alter|truncate|grant)\b/i); assert.doesNotMatch(QUERY.trim().slice(0, -1), /;/)
})
test('a listing with an unpaid Sponsored spot is ready at the limit, and a paid one is not', () => {
  const s = section(buildReport([row({ name: 'Trial', featured: true, clicks_all: FREE_UNTIL }), row({ name: 'Lapsed', featured: true, featured_until: '2027-01-01', clicks_all: FREE_UNTIL }), row({ name: 'Payer', featured: true, featured_until: '2027-03-01', clicks_all: FREE_UNTIL })], { now: NOW, counting: true }), 'Ready for the paid offer')
  assert.match(s, /Trial/); assert.match(s, /Lapsed/); assert.doesNotMatch(s, /Payer/)
})
// The live Monday job calls `curate.mjs discover` from a clean checkout and never calls weekly/run.sh, so the report hangs on discover.
test('the live Monday step runs the report last, even when the sweep fails, never on a dry run, and never fails the step', () => {
  const src = readFileSync(new URL('../curate.mjs', import.meta.url), 'utf8')
  const body = src.match(/async function discoverAndReport\(\) \{[\s\S]*?\n\}/)?.[0] ?? ''
  const calls = []
  const make = (sweep, report, dry) => new Function('discover', 'has', 'run', 'log', 'process', 'ROOT', 'path', 'mkdir', `${body}; return discoverAndReport()`)(
    async () => { calls.push('sweep'); if (sweep) throw new Error('sweep') }, (n) => n === 'dry-run' && dry,
    async (_, a) => { calls.push(a.join(' ')); if (report) throw new Error('report') }, () => {}, { execPath: 'node' }, '/r', { join: (...a) => a.join('/') }, async () => {})
  return (async () => {
    await make(false, false, false); assert.match(calls[1], /weekly\/vendors\.mjs --report \/r\/scripts\/weekly\/logs\/vendors-report\.md/)
    await make(false, true, false)
    calls.length = 0; await assert.rejects(make(true, false, false), /sweep/); assert.equal(calls.length, 2)
    calls.length = 0; await make(false, false, true); assert.deepEqual(calls, ['sweep'])
    assert.match(src, /COMMANDS = \{ discover: discoverAndReport,/)
  })()
})
