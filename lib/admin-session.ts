import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Stateless, signed admin session tokens.
 *
 * Token = `<expiresAtUnixSeconds>.<nonce>.<hmacSha256Hex>`. The signing key is
 * derived from ADMIN_SESSION_SECRET, a random value (at least 32 bytes) that is
 * separate from ADMIN_PASSWORD. It used to be derived from the password, which
 * let anyone who captured one token guess the password offline. Rotating
 * ADMIN_SESSION_SECRET revokes every outstanding session. A cookie value that is
 * not signed by this key is indistinguishable from garbage — the old fixed string
 * 'authenticated' could be typed into DevTools by anyone.
 */

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

// v2: tokens signed under the old password-derived key (v1) never verify.
const KEY_CONTEXT = 'legalaimcp-admin-session-v2'
const NONCE_BYTES = 16
export const MIN_SECRET_BYTES = 32

let devSecret: Buffer | undefined

/**
 * The signing secret for admin sessions, or null when sessions must not be issued or accepted.
 * - ADMIN_SESSION_SECRET set and at least 32 bytes: use it.
 * - Unset or too short in production: null (fail closed).
 * - Unset outside production (local dev, tests): a random per-process secret, so sessions end when the server restarts.
 * A set-but-too-short value is never used, in any environment.
 */
export function getSessionSecret(env: Record<string, string | undefined> = process.env): string | null {
  const raw = env.ADMIN_SESSION_SECRET
  if (raw) {
    if (Buffer.byteLength(raw, 'utf8') >= MIN_SECRET_BYTES) return raw
    console.error(`ADMIN_SESSION_SECRET is shorter than ${MIN_SECRET_BYTES} bytes; admin sessions are disabled. Generate one with: openssl rand -hex 32`)
    return null
  }
  if (env.NODE_ENV === 'production') {
    console.error('ADMIN_SESSION_SECRET is not set; admin sessions are disabled. Set it (openssl rand -hex 32) before deploying.')
    return null
  }
  devSecret ??= randomBytes(MIN_SECRET_BYTES)
  return devSecret.toString('hex')
}

function signingKey(secret: string): Buffer {
  return createHmac('sha256', KEY_CONTEXT).update(secret, 'utf8').digest()
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', signingKey(secret)).update(payload, 'utf8').digest('hex')
}

/** Mint a token that expires SESSION_TTL_SECONDS from `now` (ms epoch). */
export function createSessionToken(secret: string, now: number = Date.now()): string {
  const exp = Math.floor(now / 1000) + SESSION_TTL_SECONDS
  const nonce = randomBytes(NONCE_BYTES).toString('hex')
  const payload = `${exp}.${nonce}`
  return `${payload}.${sign(payload, secret)}`
}

/** True only for a well-formed, unexpired token signed with the current secret. */
export function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
  now: number = Date.now(),
): boolean {
  if (!secret || typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [expStr, nonce, sig] = parts
  if (!/^\d{1,12}$/.test(expStr)) return false
  if (!/^[0-9a-f]{32}$/.test(nonce)) return false
  if (!/^[0-9a-f]{64}$/.test(sig)) return false

  const expected = sign(`${expStr}.${nonce}`, secret)
  if (!timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'))) return false

  return Number(expStr) > Math.floor(now / 1000)
}
