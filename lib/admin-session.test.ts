import { describe, it, expect, vi } from 'vitest'
import { createHmac } from 'node:crypto'
import { createSessionToken, verifySessionToken, getSessionSecret, SESSION_TTL_SECONDS, MIN_SECRET_BYTES } from './admin-session'

const PW = 'test-session-secret-0123456789abcdef0123456789abcdef'

describe('admin session tokens', () => {
  it('round-trips a freshly minted token', () => {
    const token = createSessionToken(PW)
    expect(verifySessionToken(token, PW)).toBe(true)
  })

  it('has the expected shape and a unique nonce per mint', () => {
    const a = createSessionToken(PW)
    const b = createSessionToken(PW)
    expect(a).toMatch(/^\d+\.[0-9a-f]{32}\.[0-9a-f]{64}$/)
    expect(a).not.toBe(b)
  })

  it('rejects the legacy fixed value and other guessable strings', () => {
    for (const forged of ['authenticated', 'true', 'admin', '1', '', 'a.b.c', '9999999999.x.y']) {
      expect(verifySessionToken(forged, PW)).toBe(false)
    }
  })

  it('rejects a token whose signature was tampered with', () => {
    const token = createSessionToken(PW)
    const flipped = token.slice(0, -1) + (token.endsWith('0') ? '1' : '0')
    expect(verifySessionToken(flipped, PW)).toBe(false)
  })

  it('rejects a token whose expiry was pushed out without re-signing', () => {
    const [exp, nonce, sig] = createSessionToken(PW).split('.')
    const extended = `${Number(exp) + 3600}.${nonce}.${sig}`
    expect(verifySessionToken(extended, PW)).toBe(false)
  })

  it('rejects a token signed with a different secret (rotation revokes sessions)', () => {
    const token = createSessionToken('old-session-secret-0123456789abcdef0123456789')
    expect(verifySessionToken(token, PW)).toBe(false)
  })

  it('rejects an expired token', () => {
    const minted = Date.now() - (SESSION_TTL_SECONDS + 1) * 1000
    const token = createSessionToken(PW, minted)
    expect(verifySessionToken(token, PW)).toBe(false)
    expect(verifySessionToken(token, PW, minted + 1000)).toBe(true)
  })

  it('fails closed when the secret is not configured', () => {
    const token = createSessionToken(PW)
    expect(verifySessionToken(token, undefined)).toBe(false)
    expect(verifySessionToken(token, '')).toBe(false)
    expect(verifySessionToken(undefined, PW)).toBe(false)
  })
})

describe('getSessionSecret', () => {
  const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {})

  it('returns ADMIN_SESSION_SECRET when it is at least 32 bytes', () => {
    expect(getSessionSecret({ ADMIN_SESSION_SECRET: PW, NODE_ENV: 'production' })).toBe(PW)
    expect(Buffer.byteLength(PW)).toBeGreaterThanOrEqual(MIN_SECRET_BYTES)
  })

  it('fails closed (null) in production when unset', () => {
    const spy = quiet()
    expect(getSessionSecret({ NODE_ENV: 'production' })).toBeNull()
    expect(getSessionSecret({ NODE_ENV: 'production', ADMIN_SESSION_SECRET: '' })).toBeNull()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('rejects a secret under 32 bytes in every environment', () => {
    const spy = quiet()
    const short = 'x'.repeat(MIN_SECRET_BYTES - 1)
    expect(getSessionSecret({ NODE_ENV: 'production', ADMIN_SESSION_SECRET: short })).toBeNull()
    expect(getSessionSecret({ NODE_ENV: 'development', ADMIN_SESSION_SECRET: short })).toBeNull()
    expect(getSessionSecret({ NODE_ENV: 'production', ADMIN_SESSION_SECRET: 'x'.repeat(MIN_SECRET_BYTES) })).not.toBeNull()
    spy.mockRestore()
  })

  it('counts bytes, not characters', () => {
    const spy = quiet()
    // 16 two-byte characters = 32 bytes
    expect(getSessionSecret({ NODE_ENV: 'production', ADMIN_SESSION_SECRET: 'é'.repeat(16) })).not.toBeNull()
    spy.mockRestore()
  })

  it('outside production, falls back to a stable random per-process secret', () => {
    const a = getSessionSecret({ NODE_ENV: 'development' })
    const b = getSessionSecret({})
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(b).toBe(a)
  })
})

describe('independence from the admin password', () => {
  it('a token signed with the old password-derived key (v1) no longer verifies', () => {
    const password = 'correct-horse-battery'
    const exp = Math.floor(Date.now() / 1000) + 3600
    const payload = `${exp}.${'ab'.repeat(16)}`
    const oldKey = createHmac('sha256', 'legalaimcp-admin-session-v1').update(password, 'utf8').digest()
    const oldSig = createHmac('sha256', oldKey).update(payload, 'utf8').digest('hex')
    const oldToken = `${payload}.${oldSig}`
    expect(verifySessionToken(oldToken, password)).toBe(false)
    expect(verifySessionToken(oldToken, PW)).toBe(false)
  })
})
