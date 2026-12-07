---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-32 (the missed clock-out alert at a morning hour in the managers' timezone), FO-26-31 (the handbook's reminders on workdays), FO-26-36 (assignment → resolution time, managers only), the Spanish courtesy names (operator: "Gracias Ana" must not reopen), FO-26-46 (a non-neurological Q43 entry offered out), FO-26-21 (Sync from Drive drawn only where it can run) — operator decisions 2026-12-03
New capabilities (G/ST): FO-26-36 is new capability (a figure that did not exist)
Files modified: web-app/00_config.js, web-app/10_core.js, web-app/51_spanish.js, web-app/90_qa.js, web-app/metrics/script_metrics.html, web-app/intake/script_intake.html, web-app/qa/script_qa.html, handbook-app/Reminders.js, handbook-app/script_handbook.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, docs/design-decisions.md, docs/operator-log.md, docs/operator-state.md, CLAUDE.md, .cycle/config.md, .cycle/STATE.md
Estimate: L (~8 h)
Actual: ~7 h

CHANGES:
FO-26-32 | web-app/00_config.js, 10_core.js | `AUTO_MISSED_ALERT_HOUR_IST: 6` → `AUTO_MISSED_ALERT_HOUR_MGR: 7`; the trigger `.inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE)`; each rep's "yesterday" is still the rep's own (unchanged)
FO-26-31 | handbook-app/Reminders.js, script_handbook.html | `hbReminderWorkday_` (Monday to Friday, in `hbDay_`); a weekend run records `idle` with its reason and sends nothing; Team progress says "not sent — a weekend" and "once a day, Monday to Friday". Company holidays are not known to this project (FO-26-49)
FO-26-36 | web-app/51_spanish.js, metrics/script_metrics.html | `spanishClaimEvents_` (the claim tab as each thread's history), `spanishEpisodeAssignment_` (the assignment that stood at the resolve), `spanishClaimEventsMap_`, `spanishAssignTimes_` (managers only; a manual resolve untimed; a failed read returned as `assignUnavailable`); `spanishResolvedTimesFor_` strips the fields for non-managers; the share chart's "median after assignment" under the assignee and the resolved card's "assigned to … by …, resolved … after", managers only
courtesy names | web-app/51_spanish.js | `spanishMemberNamesFrom_` (first names from roster names and first.last addresses, accents folded, courtesy words skipped) and the memoised `spanishMemberNames_`; `spanishIsCourtesyOnly_(body, names)` from both call sites
FO-26-46 | web-app/intake/script_intake.html | Q43 is a source (first): a heart, lung or vascular item in Q43 is offered "Move to Q42/Q29" or "Remove from Q43" (its question holds it), engine-relevant; Preview asks in both directions; Q43's own items and `neuroToo` (Diabetic peripheral neuropathy) are never prompted; `intakeDxAccept_` removes the entry from Q43
FO-26-21 | web-app/90_qa.js, qa/script_qa.html, test/visual/mock.js | `qaDriveSyncState_` (none / closed / unknown / ok; no folder, no Drive call) on the queue payload as `driveSync`; `qaDriveSyncShown_` draws the Sync button, the not-set-up text and the empty-queue Drive words only for ok or unknown; the "folder not configured" note removed; the two visual fixtures carry `driveSync: 'ok'`

TEST RESULTS: pure 1905 passed, 0 failed; DOM 535 (full run 534 — F54's text owed "Monday to Friday", fixed and rerun with a weekend case); lint:server clean; counts --check, handbook-sync --check and cycle-closeout --check agree. Test Command is manual — S223 and S224 are new and NOT YET WALKED (need the deploy and a trigger reinstall); S215 (the workday rule), S216 (Spanish), S219 (Intake) and S213/S214/S221 (QA) overlap and are owed with them. The visual matrix was not re-shot.
REGRESSION RISKS: (1) the alert's hour applies only after `installAutomationTriggers` is run again — until then the old 6 am IST trigger keeps firing. (2) A member whose first name is also a word a requester might write alone ("Grace") makes that word a courtesy word; a body of only courtesy words and names is still the only thing ignored. (3) `qaDriveSyncState_` adds one DriveApp read to each QA queue load where a folder is set (none where it is not — the domain's case).
INVARIANTS AT RISK: INV-112 (the engine is unchanged — the move is an offer); INV-463 (the non-manager strip, extended) — INV-470 and INV-471 added
NET SCORE: 4 production fixes (FO-26-32 the alert reached managers the evening before; "Gracias Ana" reopened answered requests; FO-26-46 "COPD" in Q43 qualified the patient as neurological; FO-26-31 handbook reminders went out on weekends) − 0 new failure modes = +4 (FO-26-36 is new capability; FO-26-21 is presentation: defensive)

OPERATOR ACTIONS / DEPLOY:
- Run `installAutomationTriggers` again after the deploy (the alert's hour is on its trigger) | BLOCKS DEPLOY: N (the old trigger keeps working at the old hour until then)
Deploy: Team Tools — `clasp push -f` + New version; the handbook app — `npm run handbook:push` + a new version

FOLLOW-ON ITEMS:
- FO-26-49 | handbook-app/Reminders.js — a reminder can go out on a company holiday: the handbook app cannot read the calendar | → decision (mirror it into the Handbook spreadsheet, or accept)

DOCUMENTATION UPDATES NEEDED:
- None (design-decisions p26-r8, the operator log, the trigger line and the handbook reminders entry in operator-state updated in this batch)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
