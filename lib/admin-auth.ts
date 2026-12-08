'use server'

import { cookies } from 'next/headers'
import { verifyAdminPassword } from './password'
import { createSessionTokenV2, verifySessionToken, SESSION_TTL_SECONDS } from './admin-session'

const ADMIN_COOKIE = 'legalaimcp-admin'

/**
 * Resolve session signing secret. Prefers dedicated `ADMIN_SESSION_SECRET` so
 * session signing is decoupled from `ADMIN_PASSWORD`; falls back to `ADMIN_PASSWORD`
 * when unset so existing deployments stay online without extra env config.
 */
function activeSigningSecret(): string | undefined {
  return process.env.ADMIN_SESSION_SECRET?.trim() || process.env.ADMIN_PASSWORD
}

function fallbackSigningSecrets(): (string | undefined)[] {
  return [process.env.ADMIN_SESSION_SECRET_PREV?.trim(), process.env.ADMIN_PASSWORD]
}

/**
 * Validate the admin password and set a versioned signed session cookie.
 */
export async function adminLogin(password: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD
  if (!expected) return false
  if (!verifyAdminPassword(password, expected)) return false

  const signingSecret = activeSigningSecret()
  if (!signingSecret) return false

  const jar = await cookies()
  jar.set(ADMIN_COOKIE, createSessionTokenV2(signingSecret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_TTL_SECONDS,
    path: '/admin',
  })
  return true
}

/**
 * Check if the current request carries a validly signed, unexpired admin session.
 * Fails closed when neither ADMIN_SESSION_SECRET nor ADMIN_PASSWORD is set.
 */
export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies()
  return verifySessionToken(
    jar.get(ADMIN_COOKIE)?.value,
    activeSigningSecret(),
    Date.now(),
    fallbackSigningSecrets(),
  )
}

/**
 * Clear the admin session cookie.
 */
export async function adminLogout(): Promise<void> {
  const jar = await cookies()
  jar.delete(ADMIN_COOKIE)
}
