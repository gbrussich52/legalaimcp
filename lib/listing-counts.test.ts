// Per-listing counts are the proof a vendor sees, so a wrong or inflated number is the failure that matters.
// These tests try to inflate, forge and leak. The database is faked; the SQL file is checked as text.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const rpc = vi.fn()
vi.mock('./supabase', () => ({ createSchemaClient: vi.fn(() => ({ rpc: (...a: unknown[]) => ({ abortSignal: () => rpc(...a) }) })) }))
import { createSchemaClient } from './supabase'
import { COUNTS_FLAG, firstToday, handleCount, parseCount, resetListingCounts } from './listing-counts'

const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8')
const SQL = 'supabase/proposed/20270101_listing_daily_counts.sql'
const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36'
const post = (body: unknown, h: Record<string, string> = {}) => new Request('https://legalaimcp.com/api/count', {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
  headers: { 'user-agent': BROWSER, 'sec-fetch-site': 'same-origin', 'x-vercel-forwarded-for': '203.0.113.7', ...h },
})
const SITE = { slug: 'gavel', kind: 'site' }

beforeEach(() => {
  rpc.mockReset(); rpc.mockResolvedValue({ data: true, error: null }); vi.mocked(createSchemaClient).mockClear(); resetListingCounts()
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key')
  vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('VERCEL', '1'); vi.stubEnv('VERCEL_ENV', 'production'); vi.stubEnv(COUNTS_FLAG, '')
})
afterEach(() => vi.unstubAllEnvs())

describe('where it counts', () => {
  it('the live site counts with no setting at all, and with any setting but "off"', async () => {
    for (const v of ['', 'on', 'true']) { resetListingCounts(); vi.stubEnv(COUNTS_FLAG, v); expect(await handleCount(post(SITE))).toBe('counted') }
  })
  it('"off" stops it with no database call', async () => {
    vi.stubEnv(COUNTS_FLAG, 'off')
    expect(await handleCount(post(SITE))).toBe('off'); expect(createSchemaClient).not.toHaveBeenCalled()
  })
  it.each(['preview', 'development', ''])('a %j build never touches the database', async (v) => {
    vi.stubEnv('VERCEL_ENV', v)
    expect(await handleCount(post(SITE))).toBe('off'); expect(createSchemaClient).not.toHaveBeenCalled()
  })
})

describe('a real click', () => {
  it('is counted once, with only the slug and the kind', async () => {
    expect(await handleCount(post(SITE))).toBe('counted')
    expect(rpc).toHaveBeenCalledWith('add_listing_count', { p_slug: 'gavel', p_kind: 'site' })
  })
  it('a view, a site click and a docs click are separate', async () => {
    for (const kind of ['view', 'site', 'docs']) expect(await handleCount(post({ slug: 'gavel', kind }))).toBe('counted')
  })
})

describe('inflating the number', () => {
  it('fifty clicks from one visitor count once a day', async () => {
    for (let i = 0; i < 50; i++) await handleCount(post(SITE))
    expect(rpc).toHaveBeenCalledTimes(1)
  })
  it('the same visitor counts again on another day, and another visitor counts the same day', () => {
    expect(firstToday('a', 'gavel', 'site', '2027-01-01')).toBe(true)
    expect(firstToday('a', 'gavel', 'site', '2027-01-01')).toBe(false)
    expect(firstToday('b', 'gavel', 'site', '2027-01-01')).toBe(true)
    expect(firstToday('a', 'gavel', 'site', '2027-01-02')).toBe(true)
  })
  it.each(['Googlebot/2.1', 'Mozilla/5.0 (compatible; GPTBot/1.2)', 'ClaudeBot/1.0', 'curl/8.5', 'python-requests/2.32', 'HeadlessChrome/143', ''])('bot %j is not counted', async (ua) => {
    expect(await handleCount(post(SITE, { 'user-agent': ua }))).toBe('ignored'); expect(rpc).not.toHaveBeenCalled()
  })
  it.each(['cross-site', 'same-site', 'none', ''])('a request sent from %j is not counted', async (site) => {
    expect(await handleCount(post(SITE, { 'sec-fetch-site': site }))).toBe('ignored')
  })
  it('a visitor we cannot tell apart is not counted', async () => {
    expect(await handleCount(post(SITE, { 'x-vercel-forwarded-for': 'not-an-ip' }))).toBe('ignored')
  })
  it('a flood of made-up slugs cannot grow memory without limit', () => {
    for (let i = 0; i < 30_000; i++) firstToday('a', `s${i}`, 'site', '2027-01-01')
    expect(firstToday('a', 'new', 'site', '2027-01-01')).toBe(false) // full: stop counting instead of over-counting
    expect(firstToday('a', 'new', 'site', '2027-01-02')).toBe(true) // a new day starts clean
  })
})

describe('bad input', () => {
  it.each([null, [], 'x', 7, {}, { slug: 'gavel' }, { slug: 'GAVEL', kind: 'site' }, { slug: "a'; drop table listings;--", kind: 'site' }, { slug: '../admin', kind: 'site' }, { slug: 'a'.repeat(201), kind: 'site' }, { slug: 'gavel', kind: 'sale' }, { slug: 'gavel', kind: '__proto__' }, { slug: ['gavel'], kind: 'site' }].map((v) => JSON.stringify(v)))('%s is refused', (v) => {
    expect(parseCount(v)).toBeNull()
  })
  it('broken JSON and a huge body are refused', () => {
    expect(parseCount('{')).toBeNull(); expect(parseCount(JSON.stringify({ ...SITE, pad: 'x'.repeat(5000) }))).toBeNull()
  })
  it('a database error is not reported as a count, and the visitor can be counted later', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })
    expect(await handleCount(post(SITE))).toBe('failed')
    expect(await handleCount(post(SITE))).toBe('counted')
  })
  it('the database saying "no such published listing" is not a count', async () => {
    rpc.mockResolvedValueOnce({ data: false, error: null })
    expect(await handleCount(post({ slug: 'not-listed', kind: 'site' }))).toBe('ignored')
  })
  it('a thrown network error never escapes', async () => {
    rpc.mockRejectedValueOnce(new Error('offline')); expect(await handleCount(post(SITE))).toBe('failed')
  })
})

describe('privacy', () => {
  it('no address, hash, browser or page reaches the database', async () => {
    await handleCount(post(SITE)); expect(JSON.stringify(rpc.mock.calls)).not.toMatch(/203\.0|[a-f0-9]{32}|Mozilla/)
  })
  it('the policy names the counts, and the table has no column for a person', () => {
    const policy = read('app/privacy/page.tsx').replace(/\s+/g, ' ')
    expect(policy).toMatch(/how many times a listing page is opened/i); expect(policy).toMatch(/Global Privacy Control/); expect(policy).toMatch(/your browser keeps a short list/)
    expect(read(SQL)).not.toMatch(/\b(ip|address|email|user_agent|source_hash|referrer)\b\s+(text|inet|char)/i)
  })
  it('the browser code honours Global Privacy Control and Do Not Track', () => {
    const src = read('app/components/ListingCounter.tsx')
    expect(src).toContain('globalPrivacyControl'); expect(src).toContain('doNotTrack')
    expect(src.indexOf('doNotTrack')).toBeLessThan(src.indexOf('localStorage')); expect(src.match(/sendBeacon\('/g)).toHaveLength(1); expect(src).toContain('countOnce(store')
  })
})

describe('wiring and SQL', () => {
  it('the listing page counts the view, the main button and the repository link, and keeps the links direct', () => {
    const src = read('app/servers/[slug]/page.tsx')
    expect(src).toContain('<ListingViewCounter slug={listing.slug} />')
    expect(src).toMatch(/<CountedLink[^>]*kind="site"[^>]*href=\{listing\.external_url\}/)
    expect(src).toMatch(/<CountedLink[^>]*kind="docs"[^>]*href=\{listing\.mcp_repo_url\}/)
  })
  it('only the server key may write or read, and the change touches nothing that exists', () => {
    const sql = read(SQL)
    expect(sql).toMatch(/enable row level security/i); expect(sql).not.toMatch(/create policy/i)
    expect(sql).toMatch(/revoke all on table legalaimcp\.listing_daily_counts from public, anon, authenticated/i)
    expect(sql).toMatch(/revoke all on function legalaimcp\.add_listing_count\(text, text\) from public, anon, authenticated/i)
    const live = sql.split('-- Rollback:')[0]
    expect(live).not.toMatch(/\b(drop|truncate|delete from|alter table legalaimcp\.(?!listing_daily_counts))/i)
    expect(live).toMatch(/status = 'published'/)
  })
})
