---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-86 — the permanent note purge deleted a note still escalated (decision: keep it until it is resolved)
New capabilities (G/ST): None
Files modified: web-app/30_callnotes.js, 10_core.js, cn/script_callnotes.html; test/client/run.js, server-split-manifest.json; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, operator-log.md, operator-state.md, test-harness-log.md; CLAUDE.md (generated totals)
Estimate: S (~0.7 h)
Actual: S (~0.7 h)

CHANGES:
FO-28-86 | 30_callnotes.js, 10_core.js | purgeOldCallNotes keeps a note whose own data says its escalation is open, whatever its age, through an optional keep(row) on purgeSheetRowsOlderThan_ that no other caller passes; it goes the night after it is resolved, and the audit row counts the kept ones (keptEscalated)
FO-28-86 | 30_callnotes.js | archiveOldCallNotes no longer archives an open escalation in the last week before the purge: that exception existed only because the purge would delete it, and it put the note where neither log could open it
FO-28-86 | cn/script_callnotes.html | the Retention card says a note still escalated stays in the live tab until it is resolved

TEST RESULTS: passed — both harnesses, lint, the manifest, handbook-copy and close-out checks, the CI screenshot gate and the tour walk. Four deliberate breaks, all caught
Scenario walk: S279 (escalation) and the note-retention scenarios are NOT APPLICABLE here (nothing deployed); the jobs are driven over fake Sheets with the real code. The editor suite was not run
REGRESSION RISKS: with the purge on, a patient note nobody resolves stays past the window — the decision taken, counted by every run
INVARIANTS AT RISK: None. INV-104, INV-132 and INV-620 amended to say what now holds
NET SCORE: 0 production fixes (the purge is off by default, so this would not have fired this month) − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
