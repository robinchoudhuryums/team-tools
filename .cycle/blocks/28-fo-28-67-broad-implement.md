---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented:
- FO-28-67 (operator 2026-12-17, "proceed per your recommendation"): Team Tools' copy of the company holidays for the handbook app carries the "unreadable" state instead of the US federal list. While the CDR Report's Company Holidays tab cannot be read, the handbook's reminders go out on weekdays and say why, the same rule F31 gave Team Tools' routine mail. An absent or empty tab is still the federal list in both apps.
New capabilities (G/ST): None
Files modified: web-app/70_kb.js, handbook-app/Reminders.js, handbook-app/script_handbook.html, test/client/run.js, test/client/server-split-manifest.json, .cycle/STATE.md, .cycle/config.md (INV-612), docs/gotchas.md (g123), docs/design-decisions.md (c28-batch-17), docs/operator-state.md, docs/operator-log.md, docs/test-harness-log.md, docs/handbook-app.md
Estimate: S (~0.5 h) — NOT written before the first edit (recorded afterwards, so it is a memory, not a measurement)
Actual: about 25 minutes, then about 10 minutes of unattended bite-checks

CHANGES:
FO-28-67 | web-app/70_kb.js | `kbHolidayMirror_` asks `holidayCalendarUnreadable_()` first. When it names a reason, the copy is `{dates: [], source: 'unreadable', why, checked}`. Otherwise nothing changes: `company`, or `federal` for an absent or empty tab, or no CDR store.
FO-28-67 | handbook-app/Reminders.js | `hbHolidaysKnown_` reads a copy whose source is `unreadable` as not known, with the reason "Team Tools could not read the company holiday calendar: …". The freshness check runs first, so a stale copy is named as stale. The run then sends on a weekday and records `holidaysUnknown`, the existing path.
FO-28-67 | handbook-app/script_handbook.html | Team progress's federal line said "The company holiday calendar could not be read in Team Tools". The federal list no longer means that, so the line now says "Team Tools has no company holiday calendar (no Company Holidays tab, or an empty one), so the federal holidays were used."
(tests) | test/client/run.js | New pure test "FO-28-67 (Cycle 28)…", driven. The FO-26-49 pin's context stubs the new helper as readable.
(docs) | docs/*, .cycle/config.md | INV-612 extended, and g123's amendment corrected (it named FO-28-67 as not moved). A design-decision bullet, and the operator-state, operator-log, harness-log and handbook-app notes.

TEST RESULTS: Pure harness: 2143 passed, 0 failed. The first run failed only F2c (the split manifest), rewritten with `--why`. DOM harness: 607 passed, 0 failed. Lint: clean. Handbook sync: matches (no copied file changed). Bite-checks: 3, all bite — the mirror's early return off, the handbook's `unreadable` branch off, and the old page line back.
  Regression scenarios (Test Command manual): not walked; nothing is deployed. S273's calendar step covers the Team Tools half. The handbook half would be walked on Team progress after a reminder run with the tab unreadable.
REGRESSION RISKS: A handbook app deployed BEFORE Team Tools' copy changes reads an `unreadable` copy's `source` as `federal` (its old `source === 'company' ? … : 'federal'`) with no dates. It would send on a weekday and say "federal holidays were used", which is wrong wording but the right action. Deploy both together to avoid the wording.
INVARIANTS AT RISK: None violated. INV-187 (never read "not known" as "no holiday"): the new state is not known and is said. INV-612 now covers the copy.
NET SCORE: 1 − 0 = 1. While the tab is unreadable, a federal-only holiday (Veterans Day, Columbus Day) silenced the handbook's reminders, and Team progress misnamed the cause. That fires only in the unreadable state, but in that state it fires on every such day.

OPERATOR ACTIONS / DEPLOY:
- Push Team Tools and cut a New version, AND run `npm run handbook:push` and cut a New version of the handbook app (both projects changed) | BLOCKS DEPLOY: N
Deploy: N/A — no Deploy Command configured

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None. Applied in this commit (INV-612, g123, the c28-batch-17 decision, operator-state, operator-log, test-harness-log, handbook-app.md).
---END BROAD SCAN IMPLEMENTATION SUMMARY---
