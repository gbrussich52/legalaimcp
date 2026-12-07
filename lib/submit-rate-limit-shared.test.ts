// Claude Sonnet 5.5, 2026-12-07: audit item 4. A shared (database) hourly limit for /submit, behind a flag that stays off until the
// table exists. With the flag off nothing here may touch the network. With it on, a database failure must not block real people.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const rpc = vi.fn()
vi.mock('./supabase', () => ({ createSchemaClient: vi.fn(() => ({ rpc: (...a: unknown[]) => ({ abortSignal: () => rpc(...a) }) })) }))
import { createSchemaClient } from './supabase'
import { checkSubmissionRate, SHARED_FLAG } from './submit-rate-limit-shared'
import { resetSubmitRateLimit, SUBMIT_LIMIT, SUBMIT_WINDOW_MS } from './submit-rate-limit'

const KEY = 'a'.repeat(64)
beforeEach(() => {
  rpc.mockReset(); vi.mocked(createSchemaClient).mockClear(); resetSubmitRateLimit()
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key')
})
afterEach(() => vi.unstubAllEnvs())
const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8')

describe('shared submit limit, flag off', () => {
  it('uses the in-memory limit and never builds a database client', async () => {
    for (let i = 0; i < SUBMIT_LIMIT; i++) expect(await checkSubmissionRate(KEY)).toBe(true)
    expect(await checkSubmissionRate(KEY)).toBe(false)
    expect(createSchemaClient).not.toHaveBeenCalled(); expect(rpc).not.toHaveBeenCalled()
  })
  it('anything but the exact word "on" keeps it off', async () => {
    for (const v of ['', 'true', '1', 'ON ', 'yes']) {
      vi.stubEnv(SHARED_FLAG, v); expect(await checkSubmissionRate(KEY)).toBe(true)
    }
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('shared submit limit, flag on', () => {
  beforeEach(() => vi.stubEnv(SHARED_FLAG, 'on'))
  it('asks the database function with the key, the limit and the window in seconds', async () => {
    rpc.mockResolvedValue({ data: true, error: null })
    expect(await checkSubmissionRate(KEY)).toBe(true)
    expect(rpc).toHaveBeenCalledWith('allow_submission', { p_source_hash: KEY, p_limit: SUBMIT_LIMIT, p_window_seconds: SUBMIT_WINDOW_MS / 1000 })
  })
  it('refuses when the database says no, whatever the in-memory count is', async () => {
    rpc.mockResolvedValue({ data: false, error: null })
    expect(await checkSubmissionRate(KEY)).toBe(false)
  })
  it('falls back to the in-memory limit when the call errors, throws or answers something odd', async () => {
    for (const outcome of [{ data: null, error: { message: 'relation does not exist' } }, { data: 'yes', error: null }, { data: null, error: null }]) {
      resetSubmitRateLimit(); rpc.mockResolvedValueOnce(outcome)
      for (let i = 0; i < SUBMIT_LIMIT; i++) expect(await checkSubmissionRate(KEY)).toBe(true)
    }
    resetSubmitRateLimit(); rpc.mockRejectedValue(new Error('offline'))
    for (let i = 0; i < SUBMIT_LIMIT; i++) expect(await checkSubmissionRate(KEY)).toBe(true)
    expect(await checkSubmissionRate(KEY)).toBe(false)
  })
  it('falls back (no call) when the service key or url is missing, and refuses a key that is not a 64-char hash', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'undefined')
    expect(await checkSubmissionRate(KEY)).toBe(true)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key')
    expect(await checkSubmissionRate('not-a-hash')).toBe(true)
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('submit action wiring and SQL files', () => {
  it('the submit action calls the shared check, not the memory limiter directly', () => {
    const src = read('app/submit/actions.ts')
    expect(src).toContain('checkSubmissionRate(sourceKey)')
    expect(src).not.toContain('allowSubmission(')
  })
  const files = ['rate-limit.migration.sql', 'rate-limit.dryrun.sql', 'rate-limit.apply.sql']
  it.each(files)('%s makes a private table and a service-role-only function in schema legalaimcp', (f) => {
    const sql = read(`docs/ops/sql/2026-12-07/${f}`)
    expect(sql).toMatch(/create table if not exists legalaimcp\.submit_rate_hits/i)
    expect(sql).toMatch(/alter table legalaimcp\.submit_rate_hits enable row level security/i)
    expect(sql).toMatch(/revoke all on table legalaimcp\.submit_rate_hits from public, anon, authenticated/i)
    expect(sql).toMatch(/revoke all on function legalaimcp\.allow_submission\(text, integer, integer\) from public, anon, authenticated/i)
    expect(sql).toMatch(/grant execute on function legalaimcp\.allow_submission\(text, integer, integer\) to service_role/i)
    expect(sql).not.toMatch(/create policy/i)
    expect(sql).not.toMatch(/drop table|truncate|delete from legalaimcp\.(listings|submissions|listing_payments)/i)
  })
  it('dry run ends in rollback, apply ends in commit, and each has exactly one begin', () => {
    const dry = read('docs/ops/sql/2026-12-07/rate-limit.dryrun.sql'), apply = read('docs/ops/sql/2026-12-07/rate-limit.apply.sql')
    expect(dry.match(/^begin;/gim)).toHaveLength(1); expect(apply.match(/^begin;/gim)).toHaveLength(1)
    expect(dry.trim().split('\n').pop()!.toLowerCase()).toBe('rollback;'); expect(dry).not.toMatch(/^commit;/im)
    expect(apply.trim().split('\n').pop()!.toLowerCase()).toBe('commit;'); expect(apply).not.toMatch(/^rollback;/im)
  })
})
