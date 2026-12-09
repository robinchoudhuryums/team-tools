---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: P1 — the operator's plan of 2026-12-09: the pay statement shows the reason for an adjustment (a manager's Day Edit and a rep's immediate fix had only an "ADJ" chip), colour-codes paid holidays, PTO and adjusted days, and keeps the reason on the Timesheet in a Reason column (approved)
New capabilities (G/ST): None
Files modified: web-app/00_config.js, web-app/20_timeclock.js, web-app/tc/script_timeoff.html, web-app/styles.html, handbook-app/styles.html (the sync's copy), test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, .cycle/config.md, .cycle/STATE.md, docs/design-decisions.md, docs/operator-log.md, docs/operator-state.md, docs/modules.md, CLAUDE.md
Estimate: M (~4 h)
Actual: ~2.5 h

CHANGES:
P1 | web-app/00_config.js | ADP.ADJ_REASON = 10 (column K), ADP_ADJ_REASON_HEADER 'AdjReason', ADP_ADJ_REASON_MAX 500
P1 | web-app/20_timeclock.js | adpSetAdjReason_ (one writer: '@' cell, header named once, '' clears, a tab grown only to hold a reason) called by recordPunchCore_'s immediate fix (the rep's words, before the break-intent note), managerSaveDay (an update always — an old reason never outlives its edit; an add when there is one) and writeAdjustPunchForEmployee_ (an approved request's reason, before the index records an appended row). adpRowAdjReason_ + adjReasonsOfDay_ give buildTimesheetForEmployee_'s days `adjReasons`; getMyPayStatement ships `holidays` through getCompanyHolidays_ (H1) → payStmtHolidays_
P1 | web-app/tc/script_timeoff.html + styles.html | payStmtDayKind_ (holiday > PTO > adjusted) tints a day and bars it, with a word (Holiday · name, PTO, the ADJ chip); payStmtReasonLinesHtml_ says "Adjusted <punch> — “reason”" (escaped, a request line's reason not repeated); a key above the days names only the kinds present; a holiday with no punches offers no Request edit and no dash
P1 | test/visual/mock.js | the statement fixture carries holidays (one worked, one not) and adjReasons on two adjusted weekdays

TEST RESULTS: Test Command `manual`. Pure harness green (four new P1 pins; S2's raw-text writer list, R18's column pin and the TC-02 / TC-05 / TC2-9 / E2a / DQ3 / R18 sandboxes given the new helpers). DOM harness 551 passed, 0 failed (one new drive). Visual: paystmt-confirm-light-wide, paystmt-confirm-dark-mobile — 0px overflow, no narrow text, no new low-contrast pair (a dash on the holiday tint measured 2.02:1 and was removed). Bite checks — all BITE: no '@' format, a reason read off any row, an update keeping the old reason, a holiday offering Request edit, a reason said twice, a non-adjusted row's reason; two pins that first stayed green were tightened (the Day Edit update pattern matched the conditional form; the drive's holiday sat outside the edit window). lint:server, handbook-sync, counts --check, cycle-closeout --check pass. Regression scenarios walked by reading: S247 (new) PASS by the drives and shots; the B4 / DS1 pay statement scenarios — PASS (their DOM drives unchanged and green); the export scenarios — PASS (A–I unchanged, pinned).
REGRESSION RISKS: Reasons exist only from this deploy on — an earlier edit shows the ADJ chip without one. A punch a manager DELETES leaves no row, so its reason stays in the AuditLog only. A Timesheet tab created before this gains column K (and its header) the first time a reason is written; the archive copies the live tab's full width, so K moves with its row.
INVARIANTS AT RISK: g144 (a string written to a cell is parsed) — held, K is a '@' cell, in the SHEET-SAFE list; the export's A–I (INV-132 family) — held, pinned; INV-187 — the holiday read failing leaves no label (the day reads as before), never a fabricated one; H1 (one holiday calendar) — held, getCompanyHolidays_. New: INV-507, INV-508.
NET SCORE: 1 production fix (a company holiday with no punches read as a missing day and offered "Request edit"; an adjusted day's reason was unreadable to the rep) − 0 new failure modes = 1

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: Team Tools — `clasp push -f` from web-app/ (or `npm run push:prod`), then Deploy → Manage deployments → New version. The handbook app's styles copy changed; push it with `npm run handbook:push` when next convenient (no behaviour of its own changed).

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- None (the holiday's 8-hour credit and overtime are P2, already planned)

DOCUMENTATION UPDATES NEEDED:
- Done in this batch: INV-507, INV-508 and S247 (.cycle/config.md), the p26-p1 decision and its CLAUDE.md index entry, the storage map's column K, the column K operator note (docs/operator-state.md), the operator log round, the Time Clock note in docs/modules.md, the running totals.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
