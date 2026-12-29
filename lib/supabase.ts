import { createClient } from '@supabase/supabase-js'

// 2026-09-11: LegalAIMCP lives in schema `legalaimcp` of the estate's one Supabase project
// (ref bzrdzchrdthyrhdsodla). Every client selects that schema here; queries stay unchanged.
export const SUPABASE_SCHEMA = 'legalaimcp'
// Bump on a reviewed bulk correction: ISR must not reuse the previous release's claims.
// Claude Fable 5.2, 2026-11-15: new namespace so production reads the re-reviewed Firecrawl listing URL.
// Claude Sonnet 5.5, 2026-11-17: new namespace for the clio, open-legal-compliance-mcp and courtlistener-mcp
// corrections (docs/changes/2026-11-17-catalog-import-ready.md), so ISR does not reuse the old claims after the import.
// Claude Sonnet 5.5, 2026-11-17: new namespace for the harvey-mcp and scoro-practice-analytics claim corrections
// (docs/changes/2026-11-17-catalog-rereview.md), so ISR does not reuse the old claims after that import.
// Claude Sonnet 5.5, 2026-11-21: new namespace so production reads the Firecrawl and Supabase MCP link corrections (import 3).
// Claude Sonnet 5.5, 2026-11-21: new namespace so production reads the corrected pdf-reader-mcp (anymd) pricing text after import 4
// (docs/changes/2026-11-22-catalog-resource.md), so ISR does not reuse the old claims.
// Claude Fable 5.2, 2026-11-22: new namespace so production reads the 27 listings admitted from the submission queue
// (docs/changes/2026-11-22-intake.md) instead of a cached catalog that predates them.
// Claude Fable 5.2, 2026-11-26: bumped from '2026-11-22-intake-27' after CaseDocker and PostalForm were admitted and
// BAILII MCP Server was pulled, so cached catalog reads refresh when this build deploys.
// Claude Sonnet 5.5, 2026-11-27: bumped from '2026-11-26-intake-2' for the eCourtsIndia MCP admission
// (docs/changes/2026-11-27-ecourtsindia.md), so cached catalog reads refresh once the listing row exists.
// Claude Sonnet 5.5, 2026-11-27: bumped from '2026-11-27-intake-1' for the MAK Immigration Source Guide admission
// (docs/changes/2026-11-27-mak-immigration.md), so cached catalog reads refresh once the listing row exists.
// Claude Sonnet 5.5, 2026-11-27: bumped from '2026-11-27-intake-2' for the wording batch (docs/changes/2026-11-27-wording-batch.md),
// so cached catalog reads refresh once the 12 listing rows carry the new wording.
// Claude Sonnet 5.5, 2026-11-30: bumped from '2026-11-27-intake-3' for the Court Rules and VoiceFleet pull
// (docs/changes/2026-11-30-pull-court-rules-voicefleet.md), so cached reads drop both listings once the rows are 'rejected'.
// Claude Sonnet 5.5, 2026-12-02: bumped from '2026-11-30-pull-1' for the audit findings batch (docs/changes/2026-12-02-audit-findings.md),
// so cached catalog reads refresh once three listing rows (GleanMark, Venley MCP, Whisperit) carry the corrected claims.
// Claude Sonnet 5.5, 2026-12-02: bumped from '2026-12-02-audit-1' for the Concord cut (docs/changes/2026-12-02-concord-cut.md),
// so cached catalog reads refresh once the Concord listing row carries the shorter description.
// Claude Sonnet 5.5, 2026-12-03: bumped from '2026-12-02-concord-1' for the Concord URL change (docs/changes/2026-12-03-concord-url.md),
// so cached catalog reads refresh once the row carries https://concord.app/.
// Claude Sonnet 5.5, 2026-12-07: bump so the 5 new listings from the 2026-12-07 intake are not hidden by a cached catalog read.
// Claude Fable 5.2, 2026-12-21: bumped from '2026-12-17-intake-1' so the AI Lawyer and SkipCalls listings (docs/changes/2026-12-21-intake.md) are not hidden by a cached catalog read.
// Claude Fable 5.2, 2026-12-23: bumped for the Occlira listing (owner's domain-age exception), so cached catalog pages rebuild.
// Claude Opus 5.5, 2026-12-25: bumped by the intake admit stage so cached catalog reads refresh after the new listing row.
// Claude Opus 5.6, 2026-12-26: bumped again; the Virtis pricing text was corrected after the vendor wrote in.
// Claude Opus 5.6, 2026-12-26: bumped again; the DirectCase coverage text was corrected after the vendor wrote in.
// Claude Opus 5.5, 2026-12-27: bumped by the intake admit stage so cached catalog reads refresh after the new listing row.
// Claude Sonnet 5.5, 2026-12-27: bumped by heal.py so cached catalog reads refresh once the healed listing rows are applied.
// Claude Sonnet 5.5, 2026-12-27: bumped by heal.py so cached catalog reads refresh once the healed listing rows are applied.
// Claude Fable 5.2, 2026-12-27: bumped so cached catalog reads refresh once the Virtis description is back in English.
// Claude Fable 5.2, 2026-12-28: bumped so cached catalog reads refresh once the Jurisprudencias.ai pricing line is in English.
// Claude Fable 5.2, 2026-12-28: bumped so cached catalog reads refresh once the four corrected listings are applied.
// Claude Sonnet 5.5, 2026-12-28: bumped so cached catalog reads refresh once the Regulations.gov MCP listing (now local-only, unsupported) is applied.
// Claude Opus 5.5, 2026-12-29: bumped by the intake admit stage so cached catalog reads refresh after the new listing row.
export const CATALOG_CACHE_REVISION = '2026-12-29-admit-sub-25de2f2b'

export function createSchemaClient(
  url: string,
  key: string,
  options: { auth?: { persistSession: boolean; autoRefreshToken: boolean }; global?: { fetch: typeof fetch } } = {}
) {
  return createClient(url, key, { ...options, db: { schema: SUPABASE_SCHEMA } })
}

export const CATALOG_FETCH_TIMEOUT_MS = 10_000

/** Bounded cache for public reads only; form writes must never be cached. */
export const fetchPublicCatalog: typeof fetch = (input, init) => {
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
  if (method === 'GET' || method === 'HEAD') headers.set('x-client-info', `${headers.get('x-client-info') ?? 'LegalAIMCP'}; catalog/${CATALOG_CACHE_REVISION}`)
  // Claude Opus, 2026-11-12: bound every catalog request. Runtime errors show
  // Supabase sockets closing with no reply ("other side closed") on /api/mcp;
  // a stalled read held the function open until the platform timeout.
  const ownTimeout = !init?.signal
  const signal = init?.signal ?? AbortSignal.timeout(CATALOG_FETCH_TIMEOUT_MS)
  return fetch(input, method === 'GET' || method === 'HEAD'
    ? { ...init, signal, headers: Object.fromEntries(headers.entries()), cache: 'force-cache', next: { revalidate: 300 } }
    : { ...init, signal, cache: 'no-store', next: { revalidate: 0 } })
    // Claude Fable 5.2, 2026-12-26: a timed-out read ends here. AbortSignal.timeout
    // rejects with a TimeoutError, which postgrest-js (2.102.1 when written) retries
    // 3 more times (1s, 2s, 4s waits), so one stalled read ran 47 seconds against the
    // MCP route's 30-second limit. It never retries an AbortError, so our own timeout
    // is re-thrown under that name. A fast network failure ("fetch failed") is not
    // touched and still gets its retries. Not a hard cap: four slow failures that
    // each end just under 10 seconds can still pass 30 seconds.
    .catch((error: unknown) => {
      if (ownTimeout && (error as { name?: string } | null)?.name === 'TimeoutError') {
        const timedOut = new Error(`Supabase request timed out after ${CATALOG_FETCH_TIMEOUT_MS} ms`, { cause: error })
        timedOut.name = 'AbortError'
        throw timedOut
      }
      throw error
    })
}

export type SchemaClient = ReturnType<typeof createSchemaClient>

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/**
 * Returns a Supabase client, or null when env vars are not yet configured.
 * This allows the app to build and render empty states without a live connection.
 *
 * Note: checks for the literal string "undefined" to handle Next.js build-time
 * env var stringification where missing vars become the string "undefined".
 */
function createSupabaseClient(): SchemaClient | null {
  if (
    !supabaseUrl ||
    supabaseUrl === 'undefined' ||
    !supabaseAnonKey ||
    supabaseAnonKey === 'undefined'
  ) {
    // Not connected yet — graceful degradation to empty states
    return null
  }
  return createSchemaClient(supabaseUrl, supabaseAnonKey, {
    // Public catalog reads must not outlive the maintenance data indefinitely.
    // Admin clients use the factory separately and do not inherit this cache.
    global: { fetch: fetchPublicCatalog },
  })
}

export const supabase = createSupabaseClient()
