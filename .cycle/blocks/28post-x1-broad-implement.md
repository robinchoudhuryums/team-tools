---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-87 (the CI screenshot gate fails every Saturday and Sunday); FO-28-65 (what a scenario draws depends on the date it is shot)
New capabilities (G/ST): ST2, first part (X1 of the operator's plan of 2026-12-28)
Files modified: test/visual/shot-clock.cjs (new), shoot.mjs, probe.mjs, tour-check.mjs, README.md; test/client/run.js; docs/test-harness-log.md; .cycle/config.md; .cycle/STATE.md; CLAUDE.md (generated counts)
Estimate: S (~1 h)
Actual: S (~0.7 h)

CHANGES:
FO-28-87 | test/visual/shot-clock.cjs, shoot.mjs, probe.mjs, tour-check.mjs | Every shot is drawn on one fixed midweek working day; UMS_SHOT_DATE moves a run; the two Team Punches pencil scenarios name a weekday of their own and keep it
FO-28-65 | test/visual/shoot.mjs | manage-dark-wide is drawn on a Monday, the one weekday that shows the flagged row; the clock is installed before "already warned today" is seeded

TEST RESULTS: passed — both harnesses; all 437 visual scenarios with no finding; the CI gate on the fixed day and again dated Saturday 2027-01-02; the tour, contrast and handbook accessibility checks. Nine deliberate breaks, all caught
Scenario walk: NOT APPLICABLE — test tooling only, nothing deployed
REGRESSION RISKS: A fixed day hides a state only another day shows; the README says to try another day, and X2 runs the gate on a weekend date as well
INVARIANTS AT RISK: None. INV-627 added
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- Merge before Saturday 2027-01-02, or CI on main fails that weekend | BLOCKS DEPLOY: N
Deploy: N/A — test tooling, never deployed

FOLLOW-ON ITEMS: None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
