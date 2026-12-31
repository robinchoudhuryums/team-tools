---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-99 — QA's nightly clean-up would have removed stored audio when its recordings list was missing or replaced
New capabilities (G/ST): None
Files modified: web-app/90_qa.js, 82_coaching.js, 00_config.js; test/client/run.js, server-split-manifest.json; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, operator-state.md, operator-log.md, test-harness-log.md; CLAUDE.md (generated totals)
Estimate: S (~2 h)
Actual: S by size; the hours were not measured

CHANGES:
FO-28-99 | 90_qa.js | With pieces stored and the QaRecordings tab missing, the run fails by name before it removes anything, as coaching's already did
FO-28-99 | 90_qa.js, 82_coaching.js, 00_config.js | Found on the way: opening QA or Coaching makes a new empty tab in place of a renamed one, which the missing-tab check does not see, and coaching had that gap too. Each night the stored pieces are marked (a trailing ListedAs column) with the id their list names them under; a marked piece the list no longer names is kept, counted and reported with what to do

TEST RESULTS: passed. Node 2291 and DOM 668 today. With the clock on 2027-02-14 and 2027-01-03 the only failure was the generated totals table, which had not been regenerated yet and now is; those two runs were not repeated. One Node drive added, one extended, three older checks updated for the new mark. 11 deliberate breaks, all caught. Lint, handbook-sync, split-manifest and cycle-closeout in step
NOT RUN: the editor suite, and nothing was tried against a real mailbox or sheet
Scenario walk: NOT APPLICABLE here; the QA and Coaching scenarios need a deployed instance
REGRESSION RISKS: a recording whose row was deleted by hand on purpose used to lose its audio two nights later; it is now kept until its ListedAs cells are cleared, and the health dot stays on until then
NOT COVERED: a recording added and lost from the list before its first 2 am run was never marked, so it still reads as an abandoned upload. The same holds for anything lost before the first run after the deploy
INVARIANTS AT RISK: None. INV-640 added
NET SCORE: 0 production fixes − 0 new failure modes = 0 (it needed a renamed or replaced tab; not something this month would have seen)

OPERATOR ACTIONS / DEPLOY:
- None. The app adds the column | BLOCKS DEPLOY: N
Deploy: `npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version

FOLLOW-ON ITEMS:
- None

DOCUMENTATION UPDATES NEEDED:
- None. Written with the change
---END BROAD SCAN IMPLEMENTATION SUMMARY---
