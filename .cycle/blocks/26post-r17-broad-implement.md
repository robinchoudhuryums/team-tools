---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 26post R17 (operator-approved plan and decisions 2026-12-08) — unusual punches flagged for managers, the Philippines team's app punches only: early/late in and out (15 min), long lunch (scheduled + 5), no lunch on an 8.5 h day, a day 60 min off the shift less its lunch, and app activity 30 min away from the clock; on Team Punches, the calendar and Live Status
New capabilities (G/ST): R17 is new capability (operator-requested) — scored NO on (a)
Files modified: web-app/00_config.js, web-app/20_timeclock.js, web-app/tc/script_manager.html, test/visual/mock.js, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md
Estimate: L (~10 h) — recorded in STATE before the first edit
Actual: ~3 h

CHANGES:
R17 | web-app/00_config.js | PUNCH_FLAG_RULES — the operator's thresholds, one constant.
R17 | web-app/20_timeclock.js | punchFlags_ (pure, beside calcHours_): reads a Team Punches rep-day against startMin/lengthMin/breaks — late/early in, late/early out (not on an overnight day; out only once punched), the longest break pair against the scheduled lunch (named Lunch, else the longest — the Punctuality rule), no break pair on a day of noLunchHours, and the day against the shift less its lunch. getTeamCalendar resolves a schedule for each Philippines rep (empIsPhTeam_ + empShiftSchedule_), marks their rows `ph`, attaches `flags` except on weekends, company holidays and days with approved time off, and ships `flagRules`.
R17 | web-app/tc/script_manager.html | tcalFlagsHtml_ under the rep's name (a .pflag chip per flag, title "not shown to the rep"); tcalActFlags_ (pure) adds activity flags from the selected day's activity read — only when it came back; tcalActFill_ refills the flags when that read lands; a flagged day's calendar cell gets .has-flags, a flag icon and "N with flagged punches" in its label; the legend says what a flag is; tcalLiveFlags_ puts today's flags on each Live Status line once the calendar holding today renders. R16's selected tab's count pill takes the card's colours (it read 1.2:1 in dark — found by this batch's contrast sweep).
R17 | test/visual/mock.js | The calendar fixture carries `ph`, `flags` on Sam Ortiz's days and `flagRules`, mirroring the return (INV-185).
R17 | test/client/run.js | New pin "26post R17" — the thresholds, punchFlags_ driven over an 8:30–5:00 Philippines shift (each kind, the 15-min edge, under 8.5 h, the shift less lunch, an in-progress day), the wiring (Philippines only, weekend/holiday/time-off skipped, flagRules on the manager-gated payload, none on the pay statement, timesheet builder or teammate view), tcalActFlags_ driven (a failed read adds nothing); the behavioural getTeamCalendar pin now runs a biweekly rep through the real rule.
R17 | test/client/dom/runDom.js | New drive "26post R17 DOM" — the flag under the Philippines rep only, the calendar marker and label, the activity flag joining when the read lands, today's flags on the Live Status line.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-486; S229; the p26-r17 decision and its index link; modules.md and an operator-log round; the manifest regenerated; running totals.

TEST RESULTS: pure harness 1926 passed / 0 failed; DOM harness 541 passed / 0 failed; lint-server clean; handbook-sync matches; visual matrix manage-* : 0 overflow, 0 runaway, no narrowText, no page error. Bite checks: 5 of 5 bite — a late clock-in not flagged, expected hours less every break, the time-off skip removed, a failed activity read counted as none, the Live Status flags never placed.
Regression scenarios walked (Test Command manual): the Team Punches and Punctuality scenarios — NOT APPLICABLE here (deployed-instance walks); their client halves pass in the DOM harness. S229 added.
REGRESSION RISKS: (1) getTeamCalendar now resolves a schedule per Philippines rep (empShiftSchedule_ reads the break-schedule property, cached) — a few more reads per call. (2) A flag is information only: it blocks no export, no save and no close. (3) Wording errs toward "worth a look": activity is in-app only.
INVARIANTS AT RISK: None — INV-486 written; g59 (the one resolver); g131 (thresholds shipped, none on the client); g154 (a half day is not read); INV-187 (a failed activity read adds no flag).
NET SCORE: 0 production fixes (new capability) − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
None
Deploy: web-app — `clasp push -f` + New version (Team Tools)

FOLLOW-ON ITEMS:
- FO-26-61 | web-app/20_timeclock.js + tc/script_manager.html: the plan's flag COUNT on the pay-period close card and a flag line in Day Edit are not built — the close card reads its period through workedHoursByEmpForRange_, which keeps no punch times, so a count needs the reader to keep them or a second Timesheet read | → this cycle

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
