// classification: PUBLIC
// Claude Sonnet 5.5, 2026-12-05: /best/legal-mcp-servers printed a typed-in "Reviewed October 17, 2026" that never moved.
// The date now comes from the listings the page shows. The only date those rows carry is `verified_at`, the day the
// link check last passed, so the page says "Links last checked" and not "Reviewed".

/** Newest valid `verified_at` among the listings, as "October 17, 2026" (UTC), or null when none has one. */
export function newestCheckDate(listings: ReadonlyArray<{ verified_at?: string | null }>): string | null {
  let newest = 0
  for (const l of listings) {
    const t = l.verified_at ? Date.parse(l.verified_at) : NaN
    if (!Number.isNaN(t) && t > newest) newest = t
  }
  if (newest === 0) return null
  return new Date(newest).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' })
}
