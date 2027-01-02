#!/bin/bash
# Weekly maintenance for legalaimcp.com — the mechanism behind two public claims.
#
# The site tells visitors that published links are re-checked automatically and
# that dead tools get pulled, and it renders a dated "Verified" badge off the
# result. This script is what makes those sentences true. If it stops running,
# the copy on the site becomes false within a few weeks as `verified_at` ages —
# so treat a silent failure here as a content bug, not just a cron blip.
#
# Four steps, deliberately in this order:
#   1. verify   — probe every published listing, earn/lose the badge, pull
#                 anything unreachable 3 runs in a row. Accuracy first.
#   2. sources  — recheck every reviewed price quote and every listing's public
#                 checks (scripts/weekly/sources.mjs). Moves "Pricing as of"
#                 dates only where the quote is still there, and writes a report
#                 of only what changed or broke. It works on a worktree of
#                 origin/main; if the data changed it goes to a draft PR
#                 (SOURCES_PUBLISH=pr) so the new dates reach the site after a
#                 merge. SOURCES_PUBLISH=off updates this checkout and publishes
#                 nothing. Added 2026-12-17 (Claude Opus 5.5).
#                 Claude Opus 5.5, 2026-12-23: the default is now
#                 SOURCES_PUBLISH=report (dry run: report only, no write, no
#                 push, no PR). Merging must not arm a scheduled push; set
#                 SOURCES_PUBLISH=pr in the plist only after the
#                 com.giani.legalaimcp-weekly registry entry names the push.
#   3. vendors  — private report of clicks sent, upgrades earned and notes to send.
#   4. discover — sweep GitHub for new legal MCP servers into the /admin review
#                 queue. Coverage second, and only ever as a proposal.
#
# Not fatal-on-error between steps: a GitHub rate limit should not stop the
# link check from having run, and vice versa.

set -uo pipefail

ROOT="/Users/gianibrussich/project-claude/legalaimcp"
LOG_DIR="$ROOT/scripts/weekly/logs"
mkdir -p "$LOG_DIR"

STAMP="$(date '+%Y-%m-%d %H:%M:%S')"
echo "=== legalaimcp weekly — $STAMP ==="

cd "$ROOT" || { echo "FATAL: cannot cd to $ROOT"; exit 2; }

node scripts/weekly/health.mjs "$LOG_DIR/weekly-health.json" || exit 2

# 2026-09-01 (claude-fable-5-1): under launchd the Supabase CLI cannot see the
# token it stored in the login keychain, so `supabase db query --linked` failed
# every week with "Access token not provided" and the Verified badge silently
# aged (improve-queue 2026-08-25). Read the same keychain item the CLI wrote and
# hand it over as the env var the CLI documents. Value never touches the log.
if [ -z "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  SUPABASE_ACCESS_TOKEN="$(security find-generic-password -s 'Supabase CLI' -a supabase -w 2>/dev/null || true)"
  if [ -n "$SUPABASE_ACCESS_TOKEN" ]; then export SUPABASE_ACCESS_TOKEN; echo "token: keychain"; else echo "WARN: no Supabase access token (keychain read failed) — verify step may fail DB updates"; fi
fi

verify_status=0
echo "--- verify ---"
node scripts/curate.mjs verify || verify_status=$?
# exit 1 from verify means listings were unpublished — worth a look, not a failure.
if [ "$verify_status" -eq 1 ]; then
  echo "NOTE: listings were auto-unpublished this run — review /admin"
elif [ "$verify_status" -ne 0 ]; then
  echo "ERROR: verify failed with status $verify_status"
fi

echo "--- sources ---"
sources_status=0
REPORT="$LOG_DIR/sources-report.md"
# Last week's report must never stand in for this week's.
rm -f "$REPORT" "${REPORT%.md}.json"
# The week's data is built in a separate worktree of origin/main, so your
# checked-out branch and any unsaved edits are never read or touched.
# SOURCES_PUBLISH=off runs it against this checkout and publishes nothing.
DATA="$ROOT"; WT=""
if [ "${SOURCES_PUBLISH:-report}" = "pr" ] && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  BR="weekly/sources-$(date '+%Y-%m-%d')"
  WT="$(mktemp -d)/sources"
  if git fetch -q origin main && git worktree add -q -B "$BR" "$WT" origin/main; then DATA="$WT"; else echo "WARN: could not build a worktree of main; checking without publishing"; WT=""; SOURCES_PUBLISH=report; fi
fi
if [ "$DATA" = "$ROOT" ] && [ "${SOURCES_PUBLISH:-report}" = "off" ]; then DRY=""; elif [ "$DATA" = "$ROOT" ]; then DRY="--dry-run"; else DRY=""; fi
node scripts/weekly/sources.mjs --report "$REPORT" --data "$DATA" $DRY || sources_status=$?
# Exit 1 also means "node could not start", so 1 counts as a report only when this run wrote one.
if [ "$sources_status" -eq 1 ] && [ ! -s "$REPORT" ]; then sources_status=2; fi
if [ "$sources_status" -eq 1 ]; then
  echo "NOTE: sources changed or broke this week — see $REPORT"
elif [ "$sources_status" -ne 0 ]; then
  echo "ERROR: sources failed with status $sources_status"
fi
# Optional alert. The webhook URL is a secret: set it in the launchd plist or the
# shell, never in this repo. Only a week with something to report posts.
if [ "$sources_status" -eq 1 ] && [ -n "${SOURCES_DISCORD_WEBHOOK:-}" ]; then
  node -e 'const t=require("fs").readFileSync(process.argv[1],"utf8").slice(0,1900);fetch(process.env.SOURCES_DISCORD_WEBHOOK,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({content:t})}).then(r=>{if(!r.ok)process.exit(1)})' "$REPORT" || echo "WARN: Discord post failed"
fi
# Ship the moved dates: only the two data files, on their own branch, as a
# draft PR. Nothing reaches main without a merge.
if [ -n "$WT" ]; then
  if [ "$sources_status" -le 1 ] && ! git -C "$WT" diff --quiet -- lib/catalog-pricing.json lib/catalog-realness.json; then
    if git -C "$WT" add lib/catalog-pricing.json lib/catalog-realness.json \
      && git -C "$WT" commit -q -m "Weekly source recheck $(date '+%Y-%m-%d')" -m "$(cat "$REPORT")" \
      && git -C "$WT" push -q -u origin "$BR"; then
      if command -v gh >/dev/null && gh pr create --draft --base main --head "$BR" --title "Weekly source recheck $(date '+%Y-%m-%d')" --body-file "$REPORT" >/dev/null 2>&1; then
        echo "PR opened for $BR"
      else
        echo "NOTE: pushed $BR; open the PR by hand"
      fi
    else
      echo "WARN: could not publish the source recheck"
    fi
  fi
  git worktree remove --force "$WT" 2>/dev/null || true
  git branch -q -D "$BR" 2>/dev/null || true
fi

# 2027-01-01: who has earned the paid offer, who needs care, what proof to send. Reads only, sends nothing. Its failure is a
# warning: it cannot run until the counts table exists, and it must not mark the link check as failed.
echo "--- vendors ---"
node scripts/weekly/vendors.mjs --report "$LOG_DIR/vendors-report.md" || echo "WARN: no vendor report this week"

echo "--- discover ---"
discover_status=0
node scripts/curate.mjs discover || discover_status=$?
if [ "$discover_status" -ne 0 ]; then echo "ERROR: discover failed with status $discover_status"; fi

echo "=== done $(date '+%Y-%m-%d %H:%M:%S') ==="

node scripts/weekly/health.mjs "$LOG_DIR/weekly-health.json" "$verify_status" "$discover_status" || exit 2

if [ "$verify_status" -gt 1 ] || [ "$discover_status" -ne 0 ] || [ "$sources_status" -gt 1 ]; then exit 2; fi
exit 0
