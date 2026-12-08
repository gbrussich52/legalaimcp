import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Stateless, signed admin session tokens.
 *
 * Formats:
 *   - Current (v2): `v2.<kid>.<expiresAtUnixSeconds>.<nonce>.<hmacSha256Hex>`
 *     Uses explicit version + key ID (`kid`) and supports dedicated `ADMIN_SESSION_SECRET`
 *     plus `ADMIN_SESSION_SECRET_PREV` for zero-downtime key rotation.
 *   - Legacy  (v1): `<expiresAtUnixSeconds>.<nonce>.<hmacSha256Hex>`
 *     Still verified during migration so active 7-day sessions do not break.
 */

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

const KEY_CONTEXT_V1 = 'legalaimcp-admin-session-v1'
const KEY_CONTEXT_V2 = 'legalaimcp-admin-session-v2'
const NONCE_BYTES = 16

function signingKey(secret: string, context: string): Buffer {
  return createHmac('sha256', context).update(secret, 'utf8').digest()
}

function keyId(secret: string): string {
  return createHash('sha256').update(`legalaimcp-kid:${secret}`, 'utf8').digest('hex').slice(0, 8)
}

function signV1(payload: string, secret: string): string {
  return createHmac('sha256', signingKey(secret, KEY_CONTEXT_V1)).update(payload, 'utf8').digest('hex')
}

function signV2(payload: string, secret: string): string {
  return createHmac('sha256', signingKey(secret, KEY_CONTEXT_V2)).update(payload, 'utf8').digest('hex')
}

/** Mint a legacy v1 token that expires SESSION_TTL_SECONDS from `now` (ms epoch). */
export function createSessionToken(adminSecret: string, now: number = Date.now()): string {
  const exp = Math.floor(now / 1000) + SESSION_TTL_SECONDS
  const nonce = randomBytes(NONCE_BYTES).toString('hex')
  const payload = `${exp}.${nonce}`
  return `${payload}.${signV1(payload, adminSecret)}`
}

/** Mint a versioned v2 token with explicit key ID (`kid`) for crypto-agile key rotation. */
export function createSessionTokenV2(adminSecret: string, now: number = Date.now()): string {
  const exp = Math.floor(now / 1000) + SESSION_TTL_SECONDS
  const nonce = randomBytes(NONCE_BYTES).toString('hex')
  const kid = keyId(adminSecret)
  const payload = `v2.${kid}.${exp}.${nonce}`
  return `${payload}.${signV2(payload, adminSecret)}`
}

/**
 * True only for a well-formed, unexpired token (v2 or legacy v1) signed with the
 * active secret or any configured `previousSecrets` (zero-downtime rotation).
 */
export function verifySessionToken(
  token: string | undefined,
  adminSecret: string | undefined,
  now: number = Date.now(),
  previousSecrets: readonly (string | undefined)[] = [],
): boolean {
  const secrets = [adminSecret, ...previousSecrets].filter((s): s is string => Boolean(s))
  if (secrets.length === 0 || typeof token !== 'string') return false

  const parts = token.split('.')

  if (parts.length === 5 && parts[0] === 'v2') {
    const [, kid, expStr, nonce, sig] = parts
    if (!/^[0-9a-f]{8}$/.test(kid)) return false
    if (!/^\d{1,12}$/.test(expStr)) return false
    if (!/^[0-9a-f]{32}$/.test(nonce)) return false
    if (!/^[0-9a-f]{64}$/.test(sig)) return false

    const sigBuf = Buffer.from(sig, 'hex')
    const payload = `v2.${kid}.${expStr}.${nonce}`
    const matched = secrets.some((s) => {
      const expected = Buffer.from(signV2(payload, s), 'hex')
      return timingSafeEqual(sigBuf, expected)
    })
    if (!matched) return false
    return Number(expStr) > Math.floor(now / 1000)
  }

  if (parts.length === 3) {
    const [expStr, nonce, sig] = parts
    if (!/^\d{1,12}$/.test(expStr)) return false
    if (!/^[0-9a-f]{32}$/.test(nonce)) return false
    if (!/^[0-9a-f]{64}$/.test(sig)) return false

    const sigBuf = Buffer.from(sig, 'hex')
    const payload = `${expStr}.${nonce}`
    const matched = secrets.some((s) => {
      const expected = Buffer.from(signV1(payload, s), 'hex')
      return timingSafeEqual(sigBuf, expected)
    })
    if (!matched) return false
    return Number(expStr) > Math.floor(now / 1000)
  }

  return false
}
