// Claude Sonnet 5.5, 2026-11-27: probe() and classify() moved here unchanged from scripts/curate.mjs so tests can import them
// (curate.mjs runs on load). Two behavior changes, each guarded by lib/link-probe.test.ts:
//  1. 400 and 405 count as alive. A live MCP server answers a plain GET with 400 or 405 because it wants a POST.
//  2. A timeout gets one retry before it counts, so one slow answer is not a dead link.

export async function probe(url, { fetcher = fetch, timeoutMs = 15000 } = {}) {
  if (!url) return null
  let result
  for (let attempt = 0; attempt < 2; attempt++) {
    result = await probeOnce(url, fetcher, timeoutMs)
    if (result !== 'timeout') break
  }
  return result
}

async function probeOnce(url, fetcher, timeoutMs) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    // Some hosts reject HEAD; fall back to a ranged GET before calling it dead.
    let res = await fetcher(url, { method: 'HEAD', redirect: 'follow', signal: ctrl.signal })
    if (res.status === 405 || res.status === 403) {
      res = await fetcher(url, { method: 'GET', redirect: 'follow', signal: ctrl.signal, headers: { Range: 'bytes=0-0' } })
    }
    return res.status
  } catch (e) {
    return e.name === 'AbortError' ? 'timeout' : 'error'
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Classifies a probe result into the only three states that matter here.
 *
 * The middle state is the whole point. A 403 from a host that resolved is
 * bot protection, not death — treating it as either "alive" or "dead" is
 * wrong, so it gets its own bucket that changes nothing. This is the guard
 * against the failure mode where an over-eager checker unpublishes real
 * vendors for the crime of using Cloudflare.
 */
export function classify(status) {
  if (typeof status === 'number' && status < 400) return 'alive'
  // Claude Sonnet 5.5, 2026-11-27: 400/405 on a plain GET means a live server refusing the method. Before this they were "dead".
  if (status === 400 || status === 405) return 'alive'
  if (status === 401 || status === 403 || status === 429) return 'blocked'
  return 'dead'
}
