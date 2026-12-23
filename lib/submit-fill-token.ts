// classification: PUBLIC
// Claude Opus 5.5, 2026-12-12: a signed "page served at" time for /submit, so the server can tell how long the form was
// open before it was sent. The page signs the time when it renders; the action checks the signature and the age.
// A script that posts to the action without loading the page has no token; one that edits the time breaks the signature.
// Same secret choice as pilotSourceKey (dedicated PILOT_IP_HMAC_SECRET first, then the service key), so no new env var.
// With no secret (local dev, tests) both sides return 'unavailable' and the spam check ignores timing.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { FillCheck } from './submit-spam'

export { FILL_TOKEN_FIELD } from './submit-fill-token-field'
/** Older than this, the page was left open a long time or the token was saved and replayed. */
export const FILL_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000
/** Clock skew allowed between the instance that rendered the page and the one that runs the action. */
const FUTURE_SKEW_MS = 60 * 1000

function secret(): string | null {
  const key = process.env.PILOT_IP_HMAC_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY
  return key && key !== 'undefined' ? key : null
}

function sign(key: string, ts: string): string {
  return createHmac('sha256', key).update(`submit-fill:v1:${ts}`).digest('hex')
}

/** Token for the page to embed, or '' when no secret is set. */
export function issueFillToken(now: number = Date.now()): string {
  const key = secret()
  if (!key) return ''
  const ts = String(Math.floor(now))
  return `v1.${ts}.${sign(key, ts)}`
}

export function checkFillToken(raw: unknown, now: number = Date.now()): FillCheck {
  const key = secret()
  if (!key) return { status: 'unavailable' }
  if (typeof raw !== 'string' || raw.trim() === '') return { status: 'missing' }
  const m = /^v1\.(\d{1,15})\.([a-f0-9]{64})$/.exec(raw.trim())
  if (!m) return { status: 'invalid' }
  const [, ts, sig] = m
  const expected = Buffer.from(sign(key, ts), 'hex')
  const given = Buffer.from(sig, 'hex')
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { status: 'invalid' }
  const issued = Number(ts)
  if (!Number.isSafeInteger(issued) || issued - now > FUTURE_SKEW_MS) return { status: 'invalid' }
  const elapsedMs = Math.max(0, now - issued)
  if (elapsedMs > FILL_TOKEN_MAX_AGE_MS) return { status: 'stale' }
  return { status: 'valid', elapsedMs }
}
