---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: None (operator request, not an audit finding)
New capabilities (G/ST): 26post DR (operator 2026-12-09) — Dept Requests: select several open requests and resolve them together, as the Spanish Inbox does; a more compact top half; the page's folds through the shared animation (foldAnimate_, promised by 26post L)
Files modified: web-app/00_config.js, web-app/50_deptrequests.js, web-app/metrics/script_deptrequests.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, test/visual/shoot.mjs, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~4 h)
Actual: ~2.5 h

CHANGES:
26post DR | web-app/50_deptrequests.js, web-app/00_config.js | `resolveDeptRequests(ids)`: refuses an unregistered caller before the lock; dedupes and caps the ids (DR_BULK_RESOLVE_MAX 50, through spanishBulkIds_); ONE lock and ONE read of the RequestId column (drReqIdIndexFrom_); each row fetched must still carry its id (g164); each judged by drCanAct_ (the single resolve's refusal, word for word) and written by drResolveRowLocked_, which now takes the row found under the same lock — so each keeps its own DeptRequestResolved audit row; one DeptRequestResolveBulk row; every reply on an email thread sent after the lock (g34) and tallied by reason (drBulkReplyTally_); returns resolved / already / failed (each with its own reason) / replies
26post DR | web-app/metrics/script_deptrequests.html | a box on every OPEN request (in the department cell); the bar beside the view chips — Select all shown, N selected, Resolve selected, Clear (the Spanish Inbox's classes); the selection is state, pruned to open requests on every render; only selected requests in the CURRENT view's filtered list are resolved; Select all shown skips a box inside a [hidden] fold; Resolve selected asks, sends one call, patches the cached payload (drApplyResolved_) and numbers the change (F41); a request it could not resolve stays selected and is named with its reason in a notice that stays (hideCancel, FR2/g142); a manager's figures reconcile
26post DR | web-app/metrics/script_deptrequests.html | the compact top: the title, a one-line subtitle and the Tracker / Audit list switch on ONE row (drHeadHtml_); the explanation box folded behind "How tracking works" (session state); the department chips in the sort and date row; the view chips share their row with the bulk bar. Measured: the first request row moves from y≈662 to y≈490 at 1440px on the manager fixture
26post DR | web-app/metrics/script_deptrequests.html | drToggleSummary_, drFoldToggle_ and drToggleHow_ fold through drFoldSet_ → foldAnimate_
Tests | test/client/run.js, test/client/dom/runDom.js, test/visual/* | two pure pins (the server driven over the fake sheet; the client's pure helpers and handler shape), one DOM drive; three visual scenarios (deptreq-bulk-light-wide, deptreq-bulk-dark-mobile, deptreq-how-light-tablet) and the resolveDeptRequests fixture (mirrors the single resolve's write, INV-185); three existing pins moved with the layout (E4's "the group leads the page", DR1's switch placement, F41's count of numbered changes 3 → 4)

TEST RESULTS: pure harness — all pass but the generated counts block before regeneration (fixed by counts.mjs --write); DOM harness all pass; visual: every deptreq-* scenario shot 0 overflow, no squeezed text, no errors. Regression scenarios walked: S249 (new) PASS by the DOM drive; the Dept Requests scenarios (R13's list, DR1's audit list, E4's Replies to check) — PASS on the shots; others NOT APPLICABLE (no file of theirs touched). Bite-checks (scripts/bite.sh, scoped by --fn): dropping drCanAct_ BITES; a stale index with the key check dropped BITES (the stale index alone is an equivalent mutant — the re-check under the same lock refuses it, recorded not "fixed"); drSelIdsFrom_ ignoring the selection was a NO BITE — the fixture had no unticked request on show — tightened, then BITES; Select all shown taking a box in a closed fold BITES (DOM); a failed request dropped from the selection BITES (DOM).
REGRESSION RISKS: drResolveRowLocked_ gained an optional sixth parameter (the found row) — its three callers pass five and are unchanged. drControlsHtml_ now takes the department bar; its only caller passes it. The head's markup moved (the switch on the title row): the audit list renders the same head.
INVARIANTS AT RISK: g17/F58 (caller before the lock) — held, pinned; g34 (mail after the lock) — held, pinned; g164 (a row fetched by index carries its key) — held; g142/FR2 (each failure named) — held; F41 (a list read asked for before a change is dropped) — the bulk resolve numbers its change.
NET SCORE: 0 production fixes − 0 new failure modes = 0 (a new capability)

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: Team Tools `clasp push -f`, then Deploy → Manage deployments → New version

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
None — docs/design-decisions.md (p26-dr), CLAUDE.md's index line, docs/modules.md, docs/operator-log.md, INV-511, INV-512 and S249 are written in this batch
---END BROAD SCAN IMPLEMENTATION SUMMARY---
