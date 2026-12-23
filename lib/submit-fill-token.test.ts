// Claude Opus 5.5, 2026-12-12: attack tests for the signed form-timing token. Each test tries a way a script could fake
// "I loaded the page a while ago" and checks that it fails.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { checkFillToken, issueFillToken, FILL_TOKEN_MAX_AGE_MS } from './submit-fill-token'

const saved = { ...process.env }
beforeEach(() => {
  process.env.PILOT_IP_HMAC_SECRET = 'test-secret-for-fill-token'
})
afterEach(() => {
  process.env = { ...saved }
})

const T0 = 1_765_500_000_000

describe('fill token', () => {
  it('round trips and reports the time since the page was served', () => {
    expect(checkFillToken(issueFillToken(T0), T0 + 30_000)).toEqual({ status: 'valid', elapsedMs: 30_000 })
  })
  it('an edited timestamp breaks the signature', () => {
    const [v, ts, sig] = issueFillToken(T0).split('.')
    expect(checkFillToken(`${v}.${Number(ts) - 600_000}.${sig}`, T0 + 1000)).toEqual({ status: 'invalid' })
  })
  it('an edited signature fails', () => {
    const tok = issueFillToken(T0)
    const flipped = tok.slice(0, -1) + (tok.endsWith('0') ? '1' : '0')
    expect(checkFillToken(flipped, T0 + 10_000)).toEqual({ status: 'invalid' })
  })
  it('a token signed with another secret fails', () => {
    process.env.PILOT_IP_HMAC_SECRET = 'other'
    const tok = issueFillToken(T0)
    process.env.PILOT_IP_HMAC_SECRET = 'test-secret-for-fill-token'
    expect(checkFillToken(tok, T0 + 10_000)).toEqual({ status: 'invalid' })
  })
  it('a timestamp from the future fails', () => {
    expect(checkFillToken(issueFillToken(T0 + 5 * 60_000), T0)).toEqual({ status: 'invalid' })
  })
  it('an old token is stale, not valid', () => {
    expect(checkFillToken(issueFillToken(T0), T0 + FILL_TOKEN_MAX_AGE_MS + 1)).toEqual({ status: 'stale' })
  })
  it('missing, empty, whitespace and non-string values are missing', () => {
    for (const v of [null, undefined, '', '   ']) expect(checkFillToken(v, T0)).toEqual({ status: 'missing' })
    expect(checkFillToken(new Blob(['v1.1.ab']), T0)).toEqual({ status: 'missing' })
  })
  it('malformed shapes are invalid', () => {
    const sig = 'a'.repeat(64)
    for (const v of ['v2.1.' + sig, 'v1..' + sig, 'v1.-5.' + sig, 'v1.1e9.' + sig, 'v1.１２３.' + sig, 'v1.1.' + sig.toUpperCase(), 'v1.' + '9'.repeat(16) + '.' + sig, 'v1.1.' + sig + '.extra'])
      expect(checkFillToken(v, T0)).toEqual({ status: 'invalid' })
  })
  it('with no secret set, both sides stay out of the way', () => {
    delete process.env.PILOT_IP_HMAC_SECRET
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    expect(issueFillToken(T0)).toBe('')
    expect(checkFillToken('anything', T0)).toEqual({ status: 'unavailable' })
  })
  it('the literal string "undefined" is not a secret', () => {
    delete process.env.PILOT_IP_HMAC_SECRET
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'undefined'
    expect(issueFillToken(T0)).toBe('')
  })
})
