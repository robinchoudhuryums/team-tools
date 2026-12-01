---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: R1 (operator request, 2026-12-01 — not a scan finding) — (a) scheduled team emails are not sent on a weekend or a company holiday, the admin failure alert excepted; (b) the India team's in-app clock-in / clock-out reminders and missed clock-out emails are silenced, the pay-week reminder kept
New capabilities (G/ST): None from the scan's expansion plan. One new operator setting came with (b): the feature toggle "Clock reminders for the India team" (`indiaClockReminders`, off by default)
Files modified: web-app/10_core.js, web-app/20_timeclock.js, web-app/30_callnotes.js, web-app/50_deptrequests.js, web-app/51_spanish.js, web-app/80_training.js, web-app/82_coaching.js, web-app/00_config.js, web-app/script_core.html, test/client/run.js, test/client/server-split-manifest.json, test/visual/mock.js, CLAUDE.md, docs/gotchas.md, docs/design-decisions.md, docs/operator-state.md, docs/operator-log.md, docs/modules.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~5 h) — recorded in STATE and pushed (e9f6c79) before the first edit
Actual: ~5 h

CHANGES:
R1a | web-app/10_core.js | One rule for routine mail: `mailRunPlan_(todayIso, holidays)` (pure) → { today, send, why, since, daysBack } — Monday to Friday and not a listed company holiday; a date it cannot read SENDS. `mailRunToday_(tz, now)` reads the day in the managers' timezone (or a rep's) and the one holiday calendar (`companyHolidayMap_`; unreadable = weekends only). `mailWeeklyLookbackDays_` — 7 days, 7 more per skipped Friday, at most 28. `mailSkippedOutcome_` — the log line and an `idle` outcome. `stampDigestLastRun_(key, at)` can carry a stamp as it stood.
R1a | web-app/10_core.js (`sendManagerDailyBrief`), 20_timeclock.js (`sendDailyMissedPunchAlerts`, `runDailyExportCheck`), 30_callnotes.js (`sendCallNotesEodDigest`, `sendCallNotesWeeklyDigests`, `sendCallNotesUrgentDigest`), 50_deptrequests.js (`sendDeptRequestReminderDigest`), 51_spanish.js (`sendSpanishEscalationDigest`), 80_training.js (`sendTrainingOverdueDigest`), 82_coaching.js (`sendCoachingRecapDigest`) | Each asks the rule before it reads a store or sends; on a day it does not send it stamps its digest heartbeat and ends `idle`. The end-of-day reminder asks per rep, on the rep's own local day.
R1a | the same jobs | A skipped day is covered by the next run: `computeMissedClockOuts_(daysBack)` reads every day since mail last went out and names each missed day (new pure `missedClockOutRows_`); the brief and the urgent digest read from `day.since`; the export check looks at every morning since, oldest first, each once (an export due on a Saturday or a holiday goes out on the next workday — the operator's choice); the weekly digest looks back over a skipped Friday; the coaching recap's window has its own stamp (`coachingRecapThrough`), which a skipped Friday does not move, and the first skip carries the old heartbeat into it.
R1a | NOT gated, on purpose | `sendAutomationHealthDigest` (the admin failure alert — the operator kept it), `sendPayWeekReminders` (its day is already a computed workday), the Spanish auto-assign notice and the Dept Request reply scan (event mail), the nightly self-test's failure notice. The triggers are unchanged: nothing to re-install.
R1b | web-app/20_timeclock.js | `empIsIndiaTeam_` (not on the biweekly pay cycle — the operator's choice of key over the Company column), `empClockNudgesOff_` (India team AND the toggle off), `clockNudgesOffForCycle_`. `computeMissedClockOuts_` leaves such a rep out — so no missed clock-out email to them and no line for them in the managers' summary or the brief. `getEmployeeState` ships `clockRemindersOff`.
R1b | web-app/script_core.html (`remindersTick_`) | The two clock nudges — still clocked in after the shift; using the app but not clocked in — are behind `empState.clockRemindersOff`. Break reminders and the rep's own scheduled reminders are not. The page carries no copy of the rule.
R1b | web-app/00_config.js | Feature toggle `indiaClockReminders` ("Clock reminders for the India team"), server scope, default off (= silenced).
R1 | test/client/run.js | 11 new tests ("R1"), and `autoContract_` installs the real plan functions with an ordinary-workday default. Four older pins that described the old shape were updated (PR4-4, F-20, F44, E4's sandbox). test/visual/mock.js: the state fixture carries `clockRemindersOff`.

TEST RESULTS: passed.
- Pure harness 1868 / 1868. DOM harness 522 / 522 (no DOM test added — the ticker is driven in the pure harness, where its existing drives are). `lint:server` clean; the split manifest current (2298 declarations); `handbook-sync --check` clean (the handbook app is not touched); `counts.mjs --check` and `cycle-closeout.mjs --check` in step.
- Bite-checks: 57 mutations, all bite. 52 bit on the first run. Five did not, each because a fixture could not tell the mutated code from the real code — the 14-day cap on the look-back, the default of one day, a day with punches but no clock-in, and both bounds of the export loop. Each test was tightened and each mutation then bit; the tightened tests are commit 5b3c23a.
- Test Command is `manual`. Scenario walk, by reading and by the driven tests only — nothing was run in a deployed project:
  - S215 (new — routine mail on workdays; the India team's clock nudges): steps 1, 3, 4, 5, 6, 7 PASS as driven in the harness; step 2 (the failure alert still sends) PASS by reading — the job is not gated and the net pins that. NOT RUN in the editor.
  - S9 (missed-punch alert), S22 (EOD digest), S55 (urgent digest): PASS as driven on a workday; each now names the workday condition. NOT RUN in the editor.
  - S76 (break + clock-out reminders): PASS — a rep with `clockRemindersOff` false or absent is reminded as before (driven); the break reminder fires either way.
  - S99 (coaching recap), S142 (Spanish escalation), S24 (weekly digests): PASS on a workday as driven by their existing pins.
  - S117, S138, S180 (automation health; run outcomes): PASS by reading — a skipped run is `idle` (neither clears nor stamps) and stamps its heartbeat, so no digest reads stale after a weekend.
  - S158 (pay-week reminder): PASS by reading — the job is untouched and asks nothing about the India team (pinned).
  - S8, S129 (manual ADP export): NOT APPLICABLE — the manual export is not the scheduled check.
  - S30 (trigger handlers refuse non-managers): PASS — every gated job still calls `assertManagerCaller_` first (the Saturday drive records the gate before the stamp).

REGRESSION RISKS:
- The rule reads the CDR Report's `Company Holidays` tab. A day wrongly listed there silences that day's routine mail (it is covered by the next workday's run, not lost). If the tab cannot be read the rule is weekends only.
- `sendDailyMissedPunchAlerts` runs at 6 am India time — the managers' previous EVENING. Judged in the managers' timezone it runs Monday to Friday evenings; a clock-out missed on Friday is now said on Monday evening, where it used to be said on Saturday evening. (FO-26-32.)
- The daily brief stamps its heartbeat on a day it is not sent. That stamp is what keeps the 7 am training digest standing down on Monday; if Monday's brief then fails, the training digest resumes on Tuesday — the behaviour a failed brief already had, now also reachable after a weekend.
- Managers no longer see an India-team rep in the missed clock-out list. If one of them does punch in Team Tools and misses a clock-out, only the open-punch scan and the pay-period close card show it, until the toggle is turned on.
- "India team" is "not biweekly": anyone else on a monthly cycle, or with a blank PayCycle, is silenced too. The operator chose this knowing it.
- A weekly digest after a holiday Friday covers two weeks, so it is longer than usual.

INVARIANTS AT RISK:
- The CORE-01 rule (cycle 23) — "the brief's heartbeat is stamped only once the brief has DELIVERED". It still holds on a day the brief is sent; on a weekend or a holiday the heartbeat is stamped with no delivery, on purpose. Its pins pass. Recorded in INV-462 and the g79 amendment.
- INV for g115 / F44 (the coaching recap's window starts where its last run ended): the window now reads `coachingRecapThrough` first. The F44 pin was updated to the new source of that stamp.
- None other. New: INV-462.

NET SCORE: 1 − 1 = 0
- R1a: (a) would this have fired in production this month — YES, the operator reported it firing. (b) new failure mode — YES, one: routine mail now depends on the holiday calendar being right (a wrong row silences a day's mail until the next workday).
- R1b: (a) NO — a change the operator asked for, not a defect. (b) NO new failure mode beyond the risk named above (an India-team rep who does punch here is not nudged while the toggle is off — the purpose of the change).

OPERATOR ACTIONS / DEPLOY:
- Deploy Team Tools: `clasp push -f`, then Deploy → Manage deployments → New version | BLOCKS DEPLOY: N (it IS the deploy)
- Nothing to set, and no trigger to re-install. | BLOCKS DEPLOY: N
- Check the CDR Report's `Company Holidays` tab lists the coming holidays — the rule reads it | BLOCKS DEPLOY: N
- After the first weekend: Admin → System shows no digest stale on Monday morning; a Saturday run's execution log reads "not sent today (…) — weekend" | BLOCKS DEPLOY: N
- To bring the India team's clock reminders back later: Manage → Admin → Config → Feature toggles → "Clock reminders for the India team" | BLOCKS DEPLOY: N
Deploy: web-app — `clasp push -f` + a New version in the Apps Script editor. handbook-app — not touched.

(Not complete in production until the deploy step is confirmed. The work is on `claude/loving-rubin-90vdtu` only — not on `main`, no pull request open.)

FOLLOW-ON ITEMS:
- FO-26-31 | handbook-app/Reminders.js — the handbook app's own reminder emails (off unless `HANDBOOK_REMINDERS=on`) are not held to the workday rule; it is a separate project with its own trigger | → decision (should they follow the same rule?)
- FO-26-32 | web-app/10_core.js: installAutomationTriggers — the missed clock-out alert runs at 6 am India time, the managers' previous evening; with weekends skipped, Friday's missed clock-out is said on Monday evening | → decision (move it to a morning hour in the managers' timezone — needs the triggers re-installed)
- FO-26-33 | web-app/script_core.html, 20_timeclock.js — for the India team only the two clock nudges and the missed clock-out mail are off; break reminders still fire, and the open-punch scan, the pay-period close card and Team Punches treat them as anyone else | → decision (is any of that also noise to them?)
- FO-26-34 | web-app/Tests.js — no editor test runs a gated job on a real non-workday or against the real `Company Holidays` tab | → next audit
- FO-26-35 | web-app/cn/script_callnotes.html: Automation Health — a run that was skipped for the weekend reads as an ordinary run on Admin → System; only the execution log says it did not send | → next audit

DOCUMENTATION UPDATES NEEDED:
- None — done in this session: CLAUDE.md (the g79 index line, the decisions index, the operator inventory, the running totals), docs/gotchas.md (g79 amended), docs/design-decisions.md (`p26-r1`), docs/operator-state.md (`operator-routine-mail-on-workdays-26post-r1`), docs/operator-log.md, docs/modules.md, docs/test-harness-log.md, .cycle/config.md (INV-462, S215, and the workday condition on S9, S22, S55).
---END BROAD SCAN IMPLEMENTATION SUMMARY---
