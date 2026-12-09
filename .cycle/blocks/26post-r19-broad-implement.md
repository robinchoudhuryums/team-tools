---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 26post R19 (operator-approved plan 2026-12-08) — a manager's Dashboard Needs-you shows Yours, then Team: time off and punch adjustments to decide, missed clock-outs, Spanish requests past 7 days, flagged action notes, unanswered training questions, app-activity times to confirm
New capabilities (G/ST): R19 is new capability (operator-requested) — scored NO on (a)
Files modified: web-app/00_config.js, web-app/20_timeclock.js, web-app/tc/script_clock.html, web-app/Tests.js, test/visual/mock.js, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md
Estimate: M (~6 h) — recorded in STATE before the first edit
Actual: ~2 h

CHANGES:
R19 | web-app/00_config.js | PENDING_TEAM_CACHE_PREFIX, PENDING_TEAM_KINDS, PENDING_TEAM_TRAINING_DAYS (30).
R19 | web-app/20_timeclock.js | getTeamPendingTasks(part) — manager-gated (the caller checked first), cached per manager and part for PENDING_TASKS_CACHE_TTL on clean rounds only. 'fast': pending time off (the TimeOffRequests tab, a padded status counted), managerGetPendingAdjustments, computeMissedClockOuts_ over CONFIG.MISSED_PUNCH_LOOKBACK_DAYS (the India team excluded there already), and the Spanish Inbox's cached escalated ids — a read not made yet is `unavailable`. 'slow': managerGetUnresolvedActionCount (partial → named), managerGetTrainingQueue over the last 30 days filtered by teamTrainingQuestionOpen_ (a question with no legacy reply and no manager entry in the thread; skipped reps → named), getPayPeriodClose's unconfirmed inferred counts. Each item {kind, count, title, detail, action, route, overdue}; held department replies are not read.
R19 | web-app/tc/script_clock.html | CLK_TEAM_NEEDS; clkLoadTeamNeeds_ asks for both parts after the manager's own list (managers only; the fresh rule like the own list; last-good kept on a failed refresh; a degraded part never stamps fresh); clkTeamNeedsHtml_ (pure) — Team (N), each row a link carrying its route as data (g133), "Checking the rest of the team…" while a part is out, a failed part and each unread source named; clkNeedsYouHtml_ shows Yours (or "Nothing of your own") then Team for a manager and is unchanged for a rep; clkNeedsYouInvalidate_ clears the team half's freshness too.
R19 | web-app/Tests.js | getTeamPendingTasks joins test_managerGates_rejectNonManager (the F9 net derives the gated set from source).
R19 | test/visual/mock.js | getTeamPendingTasks fixture — a function of the part; the slow part names one unread source (INV-185).
R19 | test/client/run.js | New pin "26post R19" — the endpoint driven with every source stubbed (counts, the unread Spanish read named, the degraded round not cached and the clean one cached per manager and part, the partial walk and a failed read named, the gate), teamTrainingQuestionOpen_ through it, clkTeamNeedsHtml_ driven (a rep: nothing; the fast part, the slow on its way, an unread source, a failed part, two clean empty parts); PR6-2's empty-card rule re-pointed (a Team half counts as something).
R19 | test/client/dom/runDom.js | New drive "26post R19 DOM" — a rep asks no team part and shows none; a manager's card asks both parts after its own list, Yours then Team, the fast part drawn at once with the slow one said, the slow part landing with its unread source named, no fresh stamp on a degraded part, a row's route as data.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-488; S231; the p26-r19 decision and its index link; modules.md and an operator-log round; the manifest regenerated; running totals (manager-gated endpoints +1).

TEST RESULTS: pure harness 1929 passed / 0 failed (one run hit FO-26-43's intermittent Batch H stack overflow; the rerun passed); DOM harness 543 passed / 0 failed; lint-server clean; handbook-sync matches; visual matrix clock-light/dark-wide, clock-light-mobile, clock-light-wide-pht: 0 overflow, no narrowText, no page error, no new contrast pair. Bite checks: 4 of 4 bite — a manager's reply ignored, an unread Spanish read counted as zero, a degraded round cached, a rep asking for the team part.
Regression scenarios walked (Test Command manual): the Dashboard Needs-you scenarios — NOT APPLICABLE here (deployed-instance walks); the rep's card and the own-list freshness drives pass unchanged in the DOM harness. S231 added.
REGRESSION RISKS: (1) A manager's Dashboard makes two more calls after its own list; the slow one walks every rep's note Sheet (bounded to 30 days for questions; the action count is the Team Notes pill's own cached read). (2) The Team half is up to two minutes stale after a decision made elsewhere — the rep-side busts were not widened to manager keys; the client re-reads on its next enter after a Team row is used. (3) Before the Spanish Inbox is opened on a day, the card says it could not check it — accurate, and the most common state first thing.
INVARIANTS AT RISK: None — INV-488 written; INV-187 (every unread source named); INV-129 (only clean parts cached or stamped fresh); g25 (the caller checked before any read).
NET SCORE: 0 production fixes (new capability) − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
None
Deploy: web-app — `clasp push -f` + New version (Team Tools)

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
