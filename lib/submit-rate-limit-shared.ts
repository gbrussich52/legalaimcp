// classification: PUBLIC
// Claude Sonnet 5.5, 2026-12-07 (audit item 4): the /submit hourly limit lived in server memory only, so it reset on every cold
// start and was not shared between instances. This adds a shared count in the database, behind a flag that is OFF until the
// table and function exist (docs/ops/sql/2026-12-07). Off means exactly the old behavior and no network call.
// On: one call to legalaimcp.allow_submission (service role only, like submit_pilot_request). If that call fails for any
// reason (table missing, network, odd answer) we fall back to the memory limit, so a database problem never blocks real people.
import { createSchemaClient } from './supabase'
import { allowSubmission, SUBMIT_LIMIT, SUBMIT_WINDOW_MS } from './submit-rate-limit'

export const SHARED_FLAG = 'SUBMIT_RATE_LIMIT_SHARED'

/** True only for the exact word "on". Anything else, including unset, keeps the shared limit off. */
export function sharedLimitEnabled(): boolean {
  return process.env[SHARED_FLAG] === 'on'
}

/** Records one attempt for `key` and returns false once the key has used its share in the window. */
export async function checkSubmissionRate(key: string): Promise<boolean> {
  if (!sharedLimitEnabled()) return allowSubmission(key)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || url === 'undefined' || !serviceKey || serviceKey === 'undefined' || !/^[a-f0-9]{64}$/.test(key)) return allowSubmission(key)
  try {
    const client = createSchemaClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client
      .rpc('allow_submission', { p_source_hash: key, p_limit: SUBMIT_LIMIT, p_window_seconds: SUBMIT_WINDOW_MS / 1000 })
      .abortSignal(AbortSignal.timeout(5000))
    if (error || typeof data !== 'boolean') return allowSubmission(key)
    return data
  } catch {
    return allowSubmission(key)
  }
}
