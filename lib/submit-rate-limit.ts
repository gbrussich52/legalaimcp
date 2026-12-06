// classification: PUBLIC
// Claude Sonnet 5.5, 2026-12-05: /submit had no bot protection. This limits how many listings one source can send per hour.
// The source key is the same keyed daily hash the pilot action uses (pilotSourceKey), so raw addresses are never kept.
// The count lives in server memory: it resets on a cold start and is not shared between instances. That is a speed bump
// against a simple script, not a guarantee. A shared limit needs a database function like the pilot's, and that is a schema change.

export const SUBMIT_LIMIT = 5
export const SUBMIT_WINDOW_MS = 60 * 60 * 1000
const MAX_KEYS = 5000

const hits = new Map<string, number[]>()

/** Records one attempt for `key` and returns false once the key has used its share in the window. */
export function allowSubmission(key: string, now: number = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < SUBMIT_WINDOW_MS)
  if (recent.length >= SUBMIT_LIMIT) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > MAX_KEYS) {
    // Drop keys with no attempt inside the window so the map cannot grow without bound.
    for (const [k, times] of hits) if (!times.some((t) => now - t < SUBMIT_WINDOW_MS)) hits.delete(k)
  }
  return true
}

/** Test helper. */
export function resetSubmitRateLimit() {
  hits.clear()
}
