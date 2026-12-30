#!/usr/bin/env bash
# Push web-app/ to the DEV or PROD Apps Script project.
#
#   scripts/push-env.sh dev    → temporarily swap in web-app/.clasp.dev.json,
#                                clasp push -f, then RESTORE the committed
#                                (prod) .clasp.json so muscle-memory pushes and
#                                git never carry the dev scriptId.
#   scripts/push-env.sh prod   → ensure the committed prod .clasp.json, push.
#
# `.clasp.json` stays committed = PROD, so a bare `cd web-app && clasp push -f`
# still targets prod exactly as before. See docs/deployment.md.
set -euo pipefail
env="${1:-}"
repo_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo_root/web-app"

# clasp is a DEPLOY-only tool — never needed for tests/CI — so we DON'T pin it as
# a devDependency (that would make every `npm ci` install a large unused package).
# Which clasp, in order (operator 2026-12-30; scripts/handbook-push.mjs follows
# the same order, and one pin drives both):
#   1. $CLASP, when set:  CLASP="npx --yes @google/clasp@X" npm run push:dev
#   2. the clasp INSTALLED on this machine, when `clasp --version` answers — it
#      is the one `clasp login` ran with, and a login saved by clasp 3 cannot be
#      read by 2 ("Cannot read properties of undefined (reading 'access_token')")
#   3. a PINNED clasp via npx: no install needed; the first push downloads it.
# Asked only once the push is allowed, so a refusal stays instant.
pick_clasp() {
  local v
  if [ -n "${CLASP:-}" ]; then echo "→ clasp: $CLASP (from \$CLASP)"; return 0; fi
  if v="$(clasp --version 2>/dev/null </dev/null)"; then
    CLASP="clasp"
    echo "→ clasp: the installed one ($(echo "$v" | tail -1))"
  else
    CLASP="npx --yes @google/clasp@2.4.2"
    echo "→ clasp: none installed — using $CLASP"
  fi
}

restore_prod() { git -C "$repo_root" checkout -- web-app/.clasp.json 2>/dev/null || true; }

# F43 (cycle 26): restore_prod is a `git checkout` of web-app/.clasp.json — run
# before every prod push and after every dev push. An UNCOMMITTED edit to that
# file (a new server file added to filePushOrder, say) was discarded without a
# word, and the push went out with the old order. Refuse instead, and say why.
require_committed_clasp() {
  git -C "$repo_root" rev-parse --is-inside-work-tree >/dev/null 2>&1 || return 0   # not a checkout: nothing is restored either
  if ! git -C "$repo_root" diff --quiet HEAD -- web-app/.clasp.json; then
    echo "ERROR: web-app/.clasp.json has uncommitted changes." >&2
    echo "  This script puts the COMMITTED file back (git checkout) before a prod push and after a dev push," >&2
    echo "  which would discard your edit — and push with the old filePushOrder." >&2
    echo "  Commit the change (or stash it), then run this again. Nothing was pushed." >&2
    exit 1
  fi
}

# F65 (Cycle 28): clasp pushes the WORKING TREE, so an uncommitted edit anywhere
# under web-app/ went live without being in any commit — a deployed build nobody
# could check out again, and a prod push that carried a half-finished change.
# Prod refuses always; a dev push may opt in (trying a change on the dev instance
# before committing it is what the dev instance is for): PUSH_ALLOW_DIRTY=1.
# .clasp.json itself is require_committed_clasp's, with its own message.
require_clean_tree() {
  git -C "$repo_root" rev-parse --is-inside-work-tree >/dev/null 2>&1 || return 0
  local dirty
  dirty="$(git -C "$repo_root" status --porcelain -- web-app/ ':(exclude)web-app/.clasp.json')"
  [ -z "$dirty" ] && return 0
  if [ "$1" = "dev" ] && [ "${PUSH_ALLOW_DIRTY:-}" = "1" ]; then
    echo "→ PUSH_ALLOW_DIRTY=1: pushing uncommitted changes to DEV:" >&2
    echo "$dirty" | sed 's/^/    /' >&2
    return 0
  fi
  echo "ERROR: uncommitted changes under web-app/ — a push sends the working tree, so they would go live in no commit:" >&2
  echo "$dirty" | head -20 | sed 's/^/    /' >&2
  if [ "$1" = "dev" ]; then
    echo "  Commit (or stash) them, or set PUSH_ALLOW_DIRTY=1 to try them on DEV. Nothing was pushed." >&2
  else
    echo "  Commit (or stash) them, then push again. A PROD push is always of a commit. Nothing was pushed." >&2
  fi
  exit 1
}

case "$env" in
  dev)
    if [ ! -f .clasp.dev.json ]; then
      echo "ERROR: web-app/.clasp.dev.json is missing." >&2
      echo "  Copy web-app/.clasp.dev.json.example → web-app/.clasp.dev.json and set your dev scriptId." >&2
      exit 1
    fi
    if grep -q "PASTE_YOUR_DEV_SCRIPT_ID_HERE" .clasp.dev.json; then
      echo "ERROR: web-app/.clasp.dev.json still has the placeholder scriptId — paste your real dev scriptId." >&2
      exit 1
    fi
    require_committed_clasp
    require_clean_tree dev
    pick_clasp
    trap restore_prod EXIT            # restore prod .clasp.json even on failure
    trap 'exit 130' INT TERM HUP      # F65: a signal exits THROUGH the EXIT trap, so the restore runs
    cp .clasp.dev.json .clasp.json
    echo "→ Pushing to DEV project…"
    $CLASP push -f
    echo "✓ DEV push complete (open the dev project's HEAD /dev URL — it is live now)."
    ;;
  prod)
    require_committed_clasp
    require_clean_tree prod
    pick_clasp
    restore_prod                      # be certain we target the committed prod scriptId
    echo "→ Pushing to PROD project…"
    $CLASP push -f
    echo "✓ PROD push complete. Reminder: the /exec URL still serves the OLD version"
    echo "  until you cut a New version (Apps Script editor → Deploy → Manage deployments)."
    ;;
  *)
    echo "usage: scripts/push-env.sh dev|prod" >&2
    exit 1
    ;;
esac
