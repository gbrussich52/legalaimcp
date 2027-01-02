// classification: PUBLIC
// How often a listing page is opened and its links to the company are clicked. This is the proof a vendor can check:
// daily totals per listing, never a person. It runs on the live site only (not previews or a laptop). LISTING_COUNTS=off
// stops it with no database call at all. The table is in supabase/proposed/20270101_listing_daily_counts.sql.
//
// Counting rules (every one of them can only lower the number, never raise it):
//   one visitor counts once per listing, per kind, per day; bots, scripts and requests from other sites do not count;
//   if the visitor cannot be told apart, or the memory for today is full, nothing is counted.
// "Once a day" is kept twice: in the visitor's browser (lib/count-once.ts) and in server memory. Someone who clears the browser
// or uses two devices can still count again on a second server.
// Treat the totals as a close count of visits, not an audited figure, and say so to vendors.
import { createSchemaClient } from './supabase'
import { pilotSourceKey } from './pilot-store'

export const COUNTS_FLAG = 'LISTING_COUNTS'
export const COUNT_KINDS = ['view', 'site', 'docs'] as const
export type CountKind = (typeof COUNT_KINDS)[number]
export type CountResult = 'off' | 'ignored' | 'counted' | 'failed'

const MAX_BODY = 400
const MAX_KEYS = 20_000
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|node-fetch|axios|go-http|java\//i

let day = ''
const seen = new Set<string>()

export function parseCount(raw: string): { slug: string; kind: CountKind } | null {
  if (raw.length > MAX_BODY) return null
  try {
    const v = JSON.parse(raw) as { slug?: unknown; kind?: unknown } | null
    if (!v || typeof v !== 'object' || typeof v.slug !== 'string' || !/^[a-z0-9-]{1,200}$/.test(v.slug)) return null
    const kind = COUNT_KINDS.find((k) => k === v.kind)
    return kind ? { slug: v.slug, kind } : null
  } catch {
    return null
  }
}

const keyOf = (visitor: string, slug: string, kind: CountKind) => `${visitor}:${kind}:${slug}`

/** True the first time today this visitor does this on this listing. A full memory answers false, so it can only under-count. */
export function firstToday(visitor: string, slug: string, kind: CountKind, today = new Date().toISOString().slice(0, 10)): boolean {
  if (today !== day) { day = today; seen.clear() }
  const key = keyOf(visitor, slug, kind)
  if (seen.has(key) || seen.size >= MAX_KEYS) return false
  seen.add(key)
  return true
}

export async function handleCount(req: Request): Promise<CountResult> {
  if (process.env.VERCEL_ENV !== 'production' || process.env[COUNTS_FLAG] === 'off') return 'off'
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || url === 'undefined' || !serviceKey || serviceKey === 'undefined') return 'off'

  const agent = req.headers.get('user-agent') ?? ''
  if (!agent || BOT.test(agent) || req.headers.get('sec-fetch-site') !== 'same-origin') return 'ignored'
  const input = parseCount(await req.text().catch(() => ''))
  const visitor = input && pilotSourceKey(req.headers)
  if (!input || !visitor || !firstToday(visitor, input.slug, input.kind)) return 'ignored'

  try {
    const client = createSchemaClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client.rpc('add_listing_count', { p_slug: input.slug, p_kind: input.kind }).abortSignal(AbortSignal.timeout(5000))
    if (!error) return data === true ? 'counted' : 'ignored'
  } catch { /* handled below */ }
  // Let the same visitor be counted later; a lost write is an under-count and never an invented one.
  seen.delete(keyOf(visitor, input.slug, input.kind))
  console.error(`LISTING_COUNT_NOT_SAVED kind=${input.kind}`)
  return 'failed'
}

/** Test helper. */
export function resetListingCounts() { day = ''; seen.clear() }
