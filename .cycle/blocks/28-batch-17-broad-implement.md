---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented:
- F18: a rep whose end-of-day hour falls on a weekend or a company holiday is sent that day's end-of-day reminder if they CLOCKED IN that day, and not otherwise (operator 2026-12-17). Before, routine mail skipped every such day, so a rep working a Saturday shift got no reminder.
- F31: routine mail reads an UNREADABLE `Company Holidays` tab as "weekends only", the promise its comment made, instead of falling back to the US federal list. A health-dot finding (`holidays` / `unreadable`) says the calendar could not be read and what that does to mail and to working-day counts (operator 2026-12-17).
- FO-28-45: a sortable table folded to cards (below 1024px) carries a "Sort by" select and a direction button. They re-sort through the headers' own handler, and focus stays on the control used after the table is redrawn. The QA queue on a phone can be re-sorted again (operator 2026-12-17).
- F-09 (operator's decision 2026-12-17): the federal holiday fallback stays for working-day maths. The payroll export (its dialog and the automated export email) and the pay-period close card SAY when the federal list stood in for the company calendar, and why: no tab, an empty tab, or a tab that could not be read.
New capabilities (G/ST): None
Files modified: web-app/10_core.js, web-app/20_timeclock.js, web-app/30_callnotes.js, web-app/tc/script_manager.html, web-app/script_core.html, web-app/metrics/script_metrics.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, test/visual/shoot.mjs, CLAUDE.md (running totals), .cycle/STATE.md
Estimate: M (~7 h — F18 S 1.5 h, F31 S 1.5 h, FO-28-45 S 1.5 h, F-09 M 2.5 h) — written before the first edit
Actual: about 20 minutes by the commit clock from the Batch 16 documentation commit (19:10) to the code commit (19:29). The batch spanned a context compaction, so that figure undercounts the reading and is approximate. Then about 30 minutes of unattended bite-checks. Well under the estimate.

CHANGES:
F18 | web-app/30_callnotes.js | New `eodReminderDue_(workday, clockedIn, empId, todayIso)` (pure): on a workday, as before; on another day, only for a rep with a ClockIn row that day. New `eodClockedInDays_(now)` reads the live Timesheet once. It returns the `id|iso` pairs with a ClockIn (an `ADJ-` ClockIn counts, through `normalizeType_`) dated yesterday, today or tomorrow in `CONFIG.TIMEZONE`, so every rep's local day is covered. It throws if the tab is missing. `sendCallNotesEodDigest` reads it lazily: only when some rep's hour falls on a non-workday, and only once a run. A failed read sends nothing for those reps and is named in the run's problems: "the Timesheet could not be read (…), so N rep(s) whose hour fell on a weekend or holiday were not checked for a clock-in — one who worked was sent no reminder".
F31 | web-app/10_core.js, web-app/30_callnotes.js, test/visual/mock.js | New `holidayCalendarUnreadable_()`: '' when the CDR store is not configured or the tab was read (or is absent or empty, which is the federal fallback the operator kept); the reason when its source is `unavailable`. New `mailHolidayMap_(from, to)`: `{}` (weekends only) when the calendar is unreadable, otherwise `companyHolidayMap_`. `mailRunToday_`, the EOD digest and the weekly digest's look-back use it. `computeAutomationHealth_` ships `holidayCalendar: {error}` or null. `automationProblems_` adds the `holidays` / `unreadable` finding. Both getAutomationHealth fixtures carry `holidayCalendar: null`.
F-09 | web-app/10_core.js, web-app/20_timeclock.js, web-app/tc/script_manager.html | New `holidayFallbackNotice_(src)` (pure) and `payrollHolidayNotice_()`. The notice is '' when the company tab supplied the holidays; otherwise "Holidays are the US federal list, not the company calendar — <why>. Check each holiday against the company's own before it is paid." Where it appears: `generateExportSheet_` / `exportAdpRange` ship `holidayNotice`; the automated export email has a "Calendar:" line and a "Holiday calendar" row; `getPayPeriodClose` ships it only when the close covers a period (`wide`). On the client, `expHolidayHtml_` takes the notice as a fourth argument and draws it first on every path; `renderPayCloseCard_` draws it after the activity note, with a warning icon, as the card's last line.
FO-28-45 | web-app/script_core.html, web-app/metrics/script_metrics.html, test/visual/shoot.mjs | `mtRenderTable_` prepends `mtCardSortHtml_(opts, tcls)`. The control is emitted only for an `mt-cards` table with `onSort` and at least one sortable column. It is a labelled `<select aria-label="Sort by">` over the sortable columns ("Choose", disabled, when the current key is not one of them) and a direction button, `▼ Descending` / `▲ Ascending`, whose name says it reverses the order. Both call the headers' handler, then `mtCardSortRefocus_`, which puts focus back on the same control in the redrawn table. `.mt-cardsort` is hidden by default and shown as a flex row only inside the card fold's media query. New scenario `qa-queue-dark-mobile`.
(tests) | test/client/run.js, test/client/dom/runDom.js | Four pure pins in a new "Cycle 28 Batch 17" section. F18 drives the digest over weekend, holiday, clocked-in, not-clocked-in, `ADJ-` and failed-read cases. F31 drives `mailRunToday_` and the EOD digest with an unreadable tab and the finding text, plus a derived net: no mail-plan function reads `companyHolidayMap_` directly. F-09 drives the notice's four states and both renderers. FO-28-45 drives the control's emission rules and names. One DOM drive: the select and the button re-sort and keep focus. Existing test doubles were updated for the new helpers (autoContract_, b14Ctx_, e2Ctx_, the R1 pin, three jobs-table pins, the A2 fixture, the DQ3 regex).

TEST RESULTS: Pure harness: 2142 passed, 0 failed. Its first run after the code changes had 21 failures, all from this session's own changes and all fixed: test doubles that lacked the new helpers, the A2 kind list, an unnamed select (A14), a class with no rule (T6), the F93 fold regex (CSS order), and the DQ3 call shape. DOM harness: 607 passed, 0 failed. The new drive first failed because jsdom's `outside-only` mode runs no inline handler; it now runs the attribute's own code. Lint: no undeclared identifiers. Split manifest: current. `counts.mjs --check`: agrees after `--write`.
  Visual: shot 8 scenarios — qa-queue light and dark on mobile (dark is new), qa-queue light on tablet and wide, qa-queue dark wide, admin-system light wide, manage light and dark wide. All 8: 0 overflow, 0 low-contrast, 0 missing RPCs, 0 errors, 0 covered. The dark mobile shot shows "Sort by [Date] ▼ Descending" above the cards. The control is absent at wide widths, where the headers sort.
  Bite-checks: 11, all bite.
    F18 rule (`eodReminderDue_` → true) and F18 unreadable said (the failed-read count dropped) → the F18 pin.
    F31 unreadable ('unavailable' → 'never'), F31 mailRunToday_ (back to `companyHolidayMap_`) and F31 finding (the holidays `if` off) → the F31 pin.
    F-09 notice (`holidayFallbackNotice_`), export dialog (`expHolidayHtml_`), close card (`holNote` dropped) and close ships (`getPayPeriodClose` → '') → the F-09 pin.
    FO-28-45 sortable only (the sortable filter dropped) → the FO-28-45 pin; FO-28-45 focus (`el.focus()` removed) → the DOM drive.
  Regression scenarios (Test Command manual): not walked in the live app, since nothing is deployed. The surfaces are the EOD digest, routine mail on a weekend or holiday, the Admin health dot, the ADP export dialog and automated export email, the pay-period close card, and the QA queue on a phone. The scenarios over them are covered by the driven pins above, and the editor suite was not run.

REGRESSION RISKS:
- The EOD digest now reads the Timesheet on a weekend or holiday run where some rep's hour falls. That is one read per hourly run on those days, not per rep. On a workday nothing new is read.
- The federal notice will show on every export and pay close in a deployment with no `Company Holidays` tab. That is the operator's intent: say when the fallback was used. But it is a new standing line until the tab exists.
- The finding is raised only for `unavailable`, never for an absent or empty tab, so a deployment without the tab gets no new red dot.
- `expHolidayHtml_` gained a fourth argument. The only caller passes it, and an omitted notice draws nothing.

INVARIANTS AT RISK:
- None violated.
- INV-187 / g53 (a degraded read never reads as data): the unreadable calendar is now said on the health dot, and the payroll fallback on the export and the close.
- g123 / H1 (one holiday accessor): mail reads through `mailHolidayMap_`, which delegates to `companyHolidayMap_` except in the one state the operator ruled. The derived net holds the mail plan to it.
- g79 (routine mail asks `mailRunToday_`): unchanged for every job but the EOD digest, which now also asks `eodReminderDue_`.
- g141 (a re-render keeps focus): the card sort restores focus by design.

NET SCORE: 3 − 0 = 3.
- F18 would fire this month: weekend shifts are worked, and such a rep got no reminder.
- F31 would fire on any day the tab is unreadable: a federal-only holiday silenced routine mail with nothing said.
- FO-28-45 would fire too: any manager reviewing the QA queue on a phone cannot re-sort it.
- F-09 answers NO in practice while the tab exists and is read. It is a notice for the fallback state, with no new failure mode.

OPERATOR ACTIONS / DEPLOY:
- None for this batch. It deploys with Batches 4–16 (Team Tools: `npm run push:prod` and a New version) | BLOCKS DEPLOY: N
Deploy: N/A — no Deploy Command configured

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- FO-28-67 | web-app/70_kb.js + handbook-app/Reminders.js: `kbHolidayMirror_` copies the federal list (`source: 'federal'`) when the Company Holidays tab is UNREADABLE, so the handbook app's reminders skip federal holidays in the state where Team Tools' routine mail now skips weekends only (F31). The two mail plans disagree only while the tab cannot be read. Decide whether the mirror should carry "unreadable" (the handbook would then send on weekdays and say why) | → decision
- FO-28-68 | web-app/20_timeclock.js: `payWeekForEmp_`'s comment says "A calendar that cannot be read is no holidays", but it reads `companyHolidayMap_`, which serves the federal list. Correct the comment, or route it like the mail (it drives the in-app pay-week task and banner, not mail) | → next audit
- FO-28-69 | test/visual/mock.js + shoot.mjs: no visual scenario draws the F31 finding (`holidayCalendar: {error}`) or the F-09 notice on the export dialog and the pay-close card; both are held by pure pins and renderer drives only. A `?fixture=` variant (Batch 16's mechanism) would put them on camera | → next audit

DOCUMENTATION UPDATES NEEDED:
- `docs/gotchas.md` g123 (the holiday calendar): the unreadable state now means weekends only for routine mail, a health finding, and a notice on payroll; F18's clocked-in exception. g79 (routine mail): the EOD digest's weekend/holiday rule.
- `docs/gotchas.md` g72 or the Batch 8 decision (cards below the breakpoint): the card-mode Sort by.
- `docs/design-decisions.md`: a Cycle 28 Batch 17 entry (F18, F31, F-09, FO-28-45) and its index line.
- `.cycle/config.md`: invariant candidates — (a) routine mail reads the holiday calendar only through `mailHolidayMap_`, and an unreadable calendar is weekends only plus a finding; (b) a payroll surface that used the federal fallback says so; (c) a sortable card table carries a named Sort-by control that keeps focus; (d) the EOD reminder on a non-workday goes only to a rep who clocked in. A regression scenario for the phone QA queue sort.
- `docs/operator-state.md` (the Company Holidays tab entry): what an unreadable tab now does. `docs/operator-log.md` and `docs/test-harness-log.md`: the Batch 17 entries. `docs/modules.md`: the export dialog / pay close notice.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
