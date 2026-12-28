---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-80 (the nightly note archive leaves a still-escalated note in the live tab), FO-28-82 (Log coaching opens with Minor drawn as chosen), FO-28-85 (a recording piece is checked without one pattern over the whole piece)
New capabilities (G/ST): None
Files modified: web-app/30_callnotes.js, 90_qa.js, train/script_coaching.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, operator-log.md, operator-state.md, test-harness-log.md; CLAUDE.md (the generated counts)
Estimate: S (~1.5 h)
Actual: S (~0.5 h)

CHANGES:
FO-28-80 | 30_callnotes.js | archiveSheetRowsOlderThan_ takes an optional keep(row, ms); archiveOldCallNotes keeps a note whose own data says its escalation is open. A kept note spends none of the run's row budget and moves the night after it is resolved; the audit row counts it (keptEscalated). With the permanent purge on too, it is archived in the last 7 days before that would delete it
FO-28-82 | train/script_coaching.html | the Minor button carries the chosen look from the first paint, not only aria-checked
FO-28-85 | 90_qa.js | qaUploadB64Bytes_ walks the text with kbIsB64_ (FO-28-84's check). A full 3 MB piece sat 275 characters under where the pattern overflowed the stack in Node

TEST RESULTS: passed — Node, DOM, server lint, handbook-copy, server-manifest, cycle close-out and generated-count checks clean; the coaching drawer scenarios measured clean and looked at in light and dark. Six deliberate breaks, all caught
Scenario walk (Test Command is manual; no deployed instance is reachable from here): the scenarios over these files (S279 escalation, S282 coaching, the QA upload and note-retention ones) are NOT APPLICABLE without a deployment; the parts a harness can drive are driven. The editor suite was not run
REGRESSION RISKS: a note never resolved stays in the live tab for as long as archiving runs — the intent, and it is on two logs until someone closes it. The Timesheet archive passes no keep and is unchanged.
INVARIANTS AT RISK: None. INV-132, INV-460 and INV-620 amended to say what now holds; the move is still append, flush, then delete
NET SCORE: 1 production fix (FO-28-82) − 0 new failure modes = 1. FO-28-80 needs archiving on (off by default) and FO-28-85 had margin left, so neither would have fired this month

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's copies did not change.

FOLLOW-ON ITEMS:
- FO-28-86 | web-app/30_callnotes.js purgeOldCallNotes: with only the permanent purge on (archiving off), a still-escalated note is deleted at the retention age like any other. The choice: let the retention limit win, or keep such a note until it is resolved. Off by default | → decision

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
