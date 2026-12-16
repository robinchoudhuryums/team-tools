---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: Batch 11 of the Cycle 28 scan's plan — Config saves and server lows
  F15 (FO-26-59) — the twelve Admin → Config saves other than toggles and retention replaced their whole stored value from the page's copy, so a tab left open wrote back over another admin's change (F18 had fixed only toggles and retention)
  F36 — the Team table's Copy table built its own column list, so the TSV's columns and their order had drifted from the table on screen (partial days, the per-day and adjusted columns, Handled's rule)
  F27 (FO-26-81) — Spanish auto-assign counted only a member with an open punch on today's Timesheet, so a member present by app activity (22post C-3) was never assigned anything
  F28 (FO-26-89) — the pending list built its voicemail fold's `seen` set from the PENDING threads only, so a voicemail on a thread the walk had read and judged resolved was counted again
  F33 — the CDR data stamp did not read the Queue Split column, so a Queue Split filled in after the other columns left every cached Spanish share stale until another column changed
  F56 — a weekly coaching recap that failed for a rep advanced the window anyway, so that rep's week was never sent
New capabilities (G/ST): None
Files modified: web-app/10_core.js, web-app/20_timeclock.js, web-app/40_metrics.js, web-app/50_deptrequests.js, web-app/51_spanish.js, web-app/70_kb.js, web-app/82_coaching.js, web-app/90_qa.js, web-app/Tests.js, web-app/cn/script_callnotes.html, web-app/metrics/script_metrics.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json (regenerated), test/visual/mock.js, CLAUDE.md (the generated counts block only), .cycle/STATE.md
Estimate: M (~9.5 h) — the scan plan's figure; written to STATE.md before the first edit
Actual: about 1 h 10 min of session wall-clock to the code commit by the commit clock (the batch spanned a context compaction, so this undercounts the reading before it), then about 15 minutes of unattended bite-checks — well under the estimate.

CHANGES:
F15 | web-app/10_core.js, 20_timeclock.js, 50_deptrequests.js, 51_spanish.js, 70_kb.js, 90_qa.js, cn/script_callnotes.html, Tests.js, test/visual/mock.js | `ADMIN_CFG_PROPS` names each card's Script Properties; `adminCfgStamp_(card)` is the MD5 of their raw values and `getAdminConfig` ships `cfgStamps`. Every save takes a `baseline` ({stamp, value}) and goes through `adminCfgSave_(card, next, baseline, opts)`: no stamp is refused as a stale page before the lock; under the ScriptLock a stamp that has moved is MERGED for the keyed maps (department emails, state tax rates, update suggestions, external links, auto-tag rules, Dept Request SLA, KB AI settings — `adminCfgMergeMap_`: what this page changed is applied onto the stored map; a key somebody else moved differently is a conflict, refused naming "Card — key") and the member sets (Spanish members, QA members — `adminCfgMergeSet_`: adds and removes, never a conflict), and REFUSED by name for the whole-value cards (email templates, break schedules, QA scorecard criteria). Each save returns `value`, `stamp` and `merged`; the audit row says when it merged. The client sends `cnCfgBaseline_(cfg, card[, value])`, rebases on success (`cnCfgRebase_`), and `cnCfgSaveToast_` keeps the toast up on a conflict, a stale page or a merge (the merged value is shown on the next load). Validation and the caller gate still run before the lock.
F36 | web-app/metrics/script_metrics.html, test/client/dom/runDom.js | `mTeamRepColumns_(data, view)` is the ONE column list: each column carries its cell and its `tsv` ({head, val}); the table renders the columns that have a cell, and `mTeamTableTsv_`'s reps branch flattens the same columns' `tsv`. The copy now follows the table's order and rules (Rep then Partial days; Ans / day and Credited days in a range; Handled only when the table shows it, `mTeamHasAdjHandled_`).
F27 | web-app/51_spanish.js | `spanishWorkingMembers_` asks the live views' rule — `presenceDisplay_(status, present, isPh, false).status === 'clocked_in'` — with the member's `isPh` from the roster and `presenceMap_` read once by `spanishMembersOnShift_`. A member on lunch or clocked out is never working; the Philippines team is by punches only; an unread presence map falls back to punches.
F28 | web-app/51_spanish.js | `spanishPendingCore_` builds `seen` from every thread the group-address walk read, as the stats card's reader does.
F33 | web-app/40_metrics.js | `cdrDataStamp_`'s DQE probe reads the header row when the tab is wider than the probe, and when the Queue Split column (`cdrQueueSplitColFrom_`) lies outside the probe it reads that column beside the tail rows; a tab without the header reads no more.
F56 | web-app/82_coaching.js | A rep whose recap failed is recorded in `COACHING_RECAP_OWED` ({empId: cutoff}, through `propSetBounded_`); the next run buckets items from the earliest owed cutoff, gives each rep their own (`coachRecapRepCutoff_`), says "in the last N days" in an owed rep's email, and clears a rep whose recap goes out (`coachRecapOwedNext_`); the map is deleted when empty. The team window still advances. The failure message adds that each failed rep is tried again with their items next week.

TEST RESULTS: passed.
  Pure harness: 2106 passed, 0 failed (2095 before; 11 new tests — F15 ×5, F36, F27, F28, F33, F56 ×2). DOM harness: 600 passed, 0 failed (four drives updated for the new copy order — F35, DQ1, DT1, S1+S3). `lint:server`, `split-manifest --check` (regenerated with a reason), `handbook-sync --check` (no shared file changed), `counts --check` and `cycle-closeout --check` clean; counts block regenerated (the pure total).
  Old-contract pins updated as part of the fix: ten legacy Config save pins (their sandboxes had no `adminCfgSave_` — a stand-in, `loadAdminCfgFastPath_`, runs the write callback; the client call regexes expect the baseline argument), the batch-5 and A7/A9/M6 save pins, the Spanish-members and QA-15/QA-24 pins, BCV-4 and BRK-4 (break schedules), C-N8, the R1 recap pin and the F44 window regex (the earliest owed cutoff), the FQ10 read list (one more header read), and the M1/DQ1/DS2 source pins (the copy is built from the column list). `Tests.js`'s property-size guard test sends a stamp.
  Bite-checks: 8 source mutations, all bite (pure), each through `bite.sh --fn` from a mutation file: F15 ×2 (the stamp check off — the stale-tab drive fails; the merge's conflict line removed), F36 (the Rep column's copy without Partial days), F27 (presence ignored), F28 (`seen` from the pending threads), F33 (the Queue Split read off), F56 ×2 (the owed map never written; the owed rep given the team cutoff).
  Visual: `admin-config-light-wide`, `metrics-team-light-half` and `metrics-team-dark-wide` re-shot — no page errors, no missing elements, overflow 0. CI's visual gate runs on the push.
  Regression scenarios (Test Command `manual`): S180 (an Admin save keeps another admin's change), S226, S234, S246 (Admin → Config), S56 (template library), S75/S77 (Config cards beside them), S105, S121, S167, S216, S259 (Spanish auto-assign and the pending list), S99 (the weekly recap), S42, S193, S196, S198, S211 (Team Metrics, Copy table), S166, S250, S260 (the data stamp, the Spanish share, the read-ahead) — NOT WALKED: no deployed instance in this session. The driven pins cover each finding's path.
  NOT verified: nothing ran in a deployed Apps Script project; the editor suite was not run; the stamp's cost (one read of each card's properties per save) was not measured; the merged value is not repainted until the page reloads.

REGRESSION RISKS:
  - F15 changes the save contract of twelve public endpoints: a page open from before the deploy sends no baseline and is refused as a stale page — reload. Intended, and the same message F18 gives.
  - F15: a whole-value card (templates, break schedules, scorecard criteria) is refused whenever anyone saved it since this page loaded, even a different entry — the save names the card and asks for a reload; nothing is lost, but it is one more step than before.
  - F15: a merged map keeps the stored map's key order with this page's additions at the end, so a card listed in insertion order can come back reordered after a merge.
  - F36: the copied TSV's columns now match the table — a spreadsheet that pasted the old order (Intake before Notes, no Partial days column) changes shape.
  - F27: more members count as working (present by activity), so auto-assign may give a request to someone who opened the app but did not punch in. That is the live views' rule; the Philippines team is unchanged.
  - F33: the data stamp may read one more column on a wide DQE tab — one extra range read per stamp, hourly in the read-ahead.
  - F56: an owed rep's next recap covers two weeks; the owed map is a Script Property, bounded by `propSetBounded_`.

INVARIANTS AT RISK:
  - The cycle 26 F18 save rule (an admin save sends what the page loaded and the server writes only the difference) — served: extended from two cards to all fourteen.
  - The g17 lock rule — the caller gate and validation stay before the lock; the stamp compare, merge and write run under it, the audit row after.
  - INV-31 (the Spanish tier) — unchanged gates; F27 changes only who counts as working.
  - g131 (a payload's NULL is one helper's rule) — F36 makes the copy read the table's own column list rather than a second one.
  - g115 (a recurring job's window starts where its last run ended) — F56 keeps the team window and adds a per-rep owed start.
  None violated.

NET SCORE: 2 − 0 = 2
  F15: (a) YES — two admins edit Config in the same week, and the department-email and template cards are edited often; one stale tab is enough. (b) NO — a refused list card is a documented answer, not a silent one.
  F36: (a) YES — every Copy table since the partial-days and adjusted columns shipped pasted columns in another order than the screen. (b) NO.
  F27: (a) NO — needs a Spanish member who works without punching on a day requests go unclaimed; not known to have happened. (b) NO.
  F28: (a) NO — needs a voicemail on a thread already resolved within the window; not observed. (b) NO.
  F33: (a) NO — the Queue Split is filled with the rest of the row on the import seen so far. (b) NO.
  F56: (a) NO — needs a failed recap send. (b) NO.

OPERATOR ACTIONS / DEPLOY:
- Push Team Tools and cut a New version (no shared file changed, so the handbook app needs no push); reload any Admin tab open from before the deploy | BLOCKS DEPLOY: N
- After the deploy, once: open Admin → Config in two tabs, change a department email in one and save, change a different department in the other and save — both changes stand, and the second save says it merged | BLOCKS DEPLOY: N
Deploy: N/A — no Deploy Command configured (`npm run push:prod`, then Deploy → Manage deployments → New version)

FOLLOW-ON ITEMS:
- FO-28-56 | web-app/cn/script_callnotes.html: a merged Config save shows the merged value only after a reload (the toast says so); repainting the card from the returned `value` would remove the step, but each card's renderer keeps its own draft state | → next audit
- FO-28-57 | web-app/10_core.js: the three whole-value Config cards (email templates, break schedules, QA scorecard criteria) refuse on ANY concurrent save; an entry-level merge (templates by name, criteria by key) would let two admins edit different entries | → decision (keep the refusal, or merge by entry)

DOCUMENTATION UPDATES NEEDED:
- CLAUDE.md: clauses on g17 (every Config save sends what the page loaded — F15 extends F18 to twelve cards), g131 or g126 (the Team table and its copy read one column list — F36), g115 (a failed recap is owed to the next run — F56), g155 or g53 (the voicemail fold's seen set — F28), g157 or the PF1 link (the stamp watches the Queue Split — F33), g33/C-3 (auto-assign's presence rule — F27); a Key Design Decisions link for c28-batch-11.
- docs/gotchas.md: the narratives behind those clauses.
- docs/design-decisions.md: c28-batch-11 — why maps merge, sets merge and lists refuse; the stamp as an MD5 of raw properties; one column list for table and copy; the owed recap rather than a held window.
- docs/operator-state.md: the new auto-managed Script Property `COACHING_RECAP_OWED`; `getAdminConfig`'s `cfgStamps` beside the toggles' baseline.
- .cycle/config.md: S180's Expected extended to every Config card; S99 (a failed recap owed); S105 (present by activity); invariants for the Config save contract and the one column list (next free INV-578, S267).
- docs/operator-log.md, docs/modules.md, docs/test-harness-log.md: the round's entries.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
