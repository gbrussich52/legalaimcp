// PUBLIC. Claude Opus 5.5, 2026-12-23: merging the sources step must not arm a scheduled push, PR or Discord post.
// The weekly launchd job runs this file from the main checkout, so publishing must be an explicit opt-in in the plist
// (SOURCES_PUBLISH=pr) after the loop entry in docs/loop/registry.json is updated, never the default.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sh = readFileSync(new URL('./run.sh', import.meta.url), 'utf8')

test('the weekly sources step defaults to a report with no push or PR', () => {
  assert.doesNotMatch(sh, /SOURCES_PUBLISH:-pr/)
  const defaults = [...sh.matchAll(/SOURCES_PUBLISH:-(\w+)/g)].map((m) => m[1])
  assert.ok(defaults.length > 0)
  assert.ok(defaults.every((d) => d === 'report'), `defaults: ${defaults}`)
})

test('git push and gh pr create only run inside the explicit pr branch', () => {
  const push = sh.indexOf('git -C "$WT" push')
  const gate = sh.indexOf('if [ "${SOURCES_PUBLISH:-report}" = "pr" ]')
  assert.ok(gate > -1 && push > gate)
})
