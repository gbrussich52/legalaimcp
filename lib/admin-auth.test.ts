import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

import { cookies } from 'next/headers'
import { adminLogin, isAdminAuthenticated, adminLogout } from './admin-auth'

type SetOptions = Record<string, unknown>

/** In-memory stand-in for Next's cookie jar. */
function makeJar(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial))
  const setCalls: Array<{ name: string; value: string; options?: SetOptions }> = []
  return {
    get: (name: string) => (store.has(name) ? { name, value: store.get(name)! } : undefined),
    set: (name: string, value: string, options?: SetOptions) => {
      store.set(name, value)
      setCalls.push({ name, value, options })
    },
    delete: (name: string) => {
      store.delete(name)
    },
    setCalls,
    store,
  }
}

function useJar(jar: ReturnType<typeof makeJar>) {
  vi.mocked(cookies).mockResolvedValue(jar as unknown as Awaited<ReturnType<typeof cookies>>)
  return jar
}

beforeEach(() => {
  vi.stubEnv('ADMIN_PASSWORD', 'correct-horse-battery')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('adminLogin', () => {
  it('returns true and sets a hardened session cookie for the correct password', async () => {
    const jar = useJar(makeJar())
    await expect(adminLogin('correct-horse-battery')).resolves.toBe(true)

    expect(jar.setCalls).toHaveLength(1)
    const { name, value, options } = jar.setCalls[0]
    expect(name).toBe('legalaimcp-admin')
    expect(value).not.toBe('authenticated')
    expect(value).toMatch(/^v2\.[0-9a-f]{8}\.\d+\.[0-9a-f]{32}\.[0-9a-f]{64}$/)
    expect(options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/admin' })
  })

  it('returns false and sets no cookie for a wrong password', async () => {
    const jar = useJar(makeJar())
    await expect(adminLogin('wrong-password-here!')).resolves.toBe(false)
    expect(jar.setCalls).toHaveLength(0)
  })

  it('returns false when ADMIN_PASSWORD is not configured (fail closed)', async () => {
    vi.stubEnv('ADMIN_PASSWORD', '')
    const jar = useJar(makeJar())
    await expect(adminLogin('anything')).resolves.toBe(false)
    expect(jar.setCalls).toHaveLength(0)
  })

  it('rejects injection-shaped passwords without throwing', async () => {
    const jar = useJar(makeJar())
    await expect(adminLogin("' OR 1=1 --")).resolves.toBe(false)
    await expect(adminLogin('正しい\u0000password')).resolves.toBe(false)
    await expect(adminLogin('')).resolves.toBe(false)
    expect(jar.setCalls).toHaveLength(0)
  })
})

describe('isAdminAuthenticated', () => {
  it('returns true for a cookie minted by adminLogin', async () => {
    const jar = useJar(makeJar())
    await adminLogin('correct-horse-battery')
    await expect(isAdminAuthenticated()).resolves.toBe(true)
    expect(jar.store.get('legalaimcp-admin')).toBeDefined()
  })

  it('returns false for the legacy fixed cookie value', async () => {
    useJar(makeJar({ 'legalaimcp-admin': 'authenticated' }))
    await expect(isAdminAuthenticated()).resolves.toBe(false)
  })

  it('returns false once ADMIN_PASSWORD is rotated', async () => {
    useJar(makeJar())
    await adminLogin('correct-horse-battery')
    vi.stubEnv('ADMIN_PASSWORD', 'a-brand-new-password')
    await expect(isAdminAuthenticated()).resolves.toBe(false)
  })

  it('returns false when no session cookie exists', async () => {
    useJar(makeJar())
    await expect(isAdminAuthenticated()).resolves.toBe(false)
  })

  it('returns false for forged cookie values', async () => {
    for (const forged of ['true', 'admin', '1', 'Authenticated', 'authenticated ', 'yes']) {
      useJar(makeJar({ 'legalaimcp-admin': forged }))
      await expect(isAdminAuthenticated()).resolves.toBe(false)
    }
  })

  it('ignores unrelated cookies', async () => {
    useJar(makeJar({ 'other-cookie': 'authenticated' }))
    await expect(isAdminAuthenticated()).resolves.toBe(false)
  })
})

describe('adminLogout', () => {
  it('deletes the session cookie', async () => {
    const jar = useJar(makeJar({ 'legalaimcp-admin': 'anything' }))
    await adminLogout()
    expect(jar.store.has('legalaimcp-admin')).toBe(false)
  })
})
