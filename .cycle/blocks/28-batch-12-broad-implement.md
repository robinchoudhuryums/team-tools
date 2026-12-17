---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: Batch 12 of the Cycle 28 scan's plan — small client items
  F95 — ten texts cut or covered: the intake card placeholder; the sidebar user card's id ("E-10…") and the Settings label ("Se…") beside the What's-new star; the Time / PTO Recent activity rail; the Log's handbook popover over the Issue field; the Scratchpad squeezed to a line by its held-text banner in the pop-out; a small PDF box hidden under its handles on a phone; the Dept Requests audit list's address broken mid-word; handbook tables at large text on a phone, and a three-column one not folded at 390 px; the Manage Time stat-tile captions at 800–960 px
  F81 — (a) a clock-state refresh answered after a punch painted the pre-punch state; (b) voiding a 1-on-1 closed its dialog with `discard`, losing a note typed for the next one; (c) a Google Forms quiz import landed in whichever editor was open when it answered; (d) the coaching drawer and the quiz editor closed through their hooks after a save, so the focus was not returned, and the quiz editor could be discarded mid-save
  F45 — the New day card: (a) "Keep this window" led back to a card whose hook refused every close, in front of the work it was kept for; (b) the card focused "Start my day" on open, so the next keystroke could accept it unread
  F16 (FO-26-85) — a failed save with the form gone still said the note "is on your clipboard"; the pinned tray and History painted a read asked for before a note action on the page
  F43 — (a) the Pay Period Close summary said "0 items · a period that has ended" for a period that could not be checked; (b) the Adjust dialog's awaiting-approval list kept the previous open's content, or nothing, when its read failed; (c) a failed roster read in the pay statement became "no start or end date", unsaid
  F41 — a suggested lunch kept "Suggested lunch (none punched)" in column J after a manager changed its time in Day Edit; a resumed shift's Clock Out, now a Lunch Out, kept its column-J mark
  F44 — View-as "CSR" kept the manager's Team half of Needs-you on the Dashboard
  F19 — typing in the tax-rate filter box marked the Config card Unsaved and armed the leave guard
New capabilities (G/ST): None
Files modified: web-app/20_timeclock.js, web-app/script_core.html, web-app/styles.html, web-app/cn/script_callnotes.html, web-app/tc/script_clock.html, web-app/tc/script_manager.html, web-app/tc/script_timeoff.html, web-app/train/script_coaching.html, web-app/train/script_training.html, web-app/train/script_empdocs.html, web-app/intake/script_intake.html, web-app/metrics/script_deptrequests.html, web-app/shared/script_manual_render.html, handbook-app/styles.html and handbook-app/shared/script_manual_render.html (the sync's copies), test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json (regenerated), test/visual/mock.js, CLAUDE.md (the generated counts block only), .cycle/STATE.md
Estimate: M (~10.5 h) — the scan plan's figure; written to STATE.md before the first edit
Actual: not timed end to end (the batch spanned a context compaction) — by the commit clock about 50 minutes from the last session's resume to the code commit, on top of the code written before the compaction; then about 25 minutes of unattended bite-checks. Well under the estimate.

CHANGES:
F95 | styles.html, cn/script_callnotes.html, tc/script_manager.html, intake/script_intake.html, train/script_empdocs.html, metrics/script_deptrequests.html, shared/script_manual_render.html (+ the handbook copies) | `.sb-theme` / `.sb-user-meta` wrap and `.sb-settings-btn` / `.sb-user-id` do not shrink; `.ts-recent-row` is `1fr auto` with `.ts-recent-mid` on its own row at every width (the two `:root[data-compact]` overrides and the A2 allowlist entry removed); `.tel-sub` wraps and the pending caption's date is "Dec 20", not "12-20"; `.cn-hb-pop` opens at `top: calc(100% + 4px)`, under the Issue row; `.cn-scratch-editor` keeps `min-height: 7.5em` and `.cn-scratch-body` scrolls; the card placeholder is "Not on the card" (ES "No aparece"); `.ed-pdf-box.is-edit` is a size container and a box under 64 × 24 px draws its handles above it; `.dr-crm-who` breaks at `break-word`; `kbManualDecorate_` marks a plain three-column table `kb-man-3col` and labels its body cells (`data-kb-col`), and the reader's narrow container rule folds it to labelled rows.
F81 | tc/script_clock.html, train/script_coaching.html, train/script_training.html | (a) `CLK_PUNCH {busy, seq}`: `submitPunch` counts in and out (`settle()`), and `clkRefreshState_` drops an answer while a punch is in flight or when one settled since it asked. (b) A void marks its row "voided" in place (`coachMarkOneOnOneVoided_`) and reloads the board; the dialog and its typed note stay. (c) `trainImportQuizFromForm_` keeps the editor it was asked for and, if that is not the one open when the answer comes, says "The quiz editor was closed — the import was not used." (d) `coachCreate_` and the quiz save close through `closeOverlay(…, {saved: true})`; `TRAIN_QED_SAVING` makes the quiz editor's hook refuse ("Saving — one moment…") and its `unsaved.busy` skip the discard question mid-save.
F45 | script_core.html, styles.html | `newDayKeep_()`: "Keep this window" closes the card (`NEWDAY.kept`, the hook now lets that close through) and shows a `#newday-bar` region with Start my day; gestures stay held and the card is not raised again. The card's modal is `tabindex="-1"` and takes the focus on open; a repaint keeps the focus where it was.
F16 | cn/script_callnotes.html | `cnRevertPendingSubmit_`'s draft branch says "kept as a draft (it restores on the Log view)" — no clipboard. `cnReloadPinnedTray_` and `cnLoadDateRange_` compare F22's `_mutSeq` with the value when they asked; a moved one asks the same read again, twice at most, and `then` / `always` ride the answer that is painted.
F43 | tc/script_manager.html, tc/script_clock.html, 20_timeclock.js, tc/script_timeoff.html | (a) `payCloseSummary_` names a failed period ("a period could not be checked", "N periods…") beside any count, and never writes "0 items". (b) `adjLoadPending_` empties the list on open, numbers its reads (`ADJ_PENDING_SEQ`) and says "Couldn't check for requests already awaiting approval…" on a failure or an `{error}`. (c) `getMyPayStatement` ships `boundsError` when the roster read throws, and the statement says the start and end dates could not be read.
F41 | 20_timeclock.js | `managerSaveDay` reads each lunch row's mark (`sugLunch`); an update that rewrites a marked lunch row (`managerSugLunchRow_`, pure) clears column J on both lunch rows. `resumeShiftForEmployee_` clears column J on the converted Clock Out.
F44 | tc/script_clock.html | `clkNeedsYouHtml_` draws the Team half only while `empState.isManager` — the role the page is drawn for now.
F19 | cn/script_callnotes.html | the tax-rate filter carries `data-cfg-notwork`, and the Config edit listener ignores such a control.

TEST RESULTS: passed.
  Pure harness: 2111 passed, 0 failed (2106 before; 5 new tests — F41 driven Day Edit save + helper, F43 summary, F43 pay-statement source, F44 driven, F95 source pins; the T3 resume pin now records column J). DOM harness: 604 passed, 0 failed (600 before; 4 new drives — the clock refresh and the Adjust list, F16's re-asks, F16's toast, F43's pay statement; the New day, R14 Config, Batch F 1-on-1 and UI-ESC drives extended for F45, F19 and F81). `lint:server`, `split-manifest --check` (regenerated with a reason), `handbook-sync --check`, `counts --check` and `cycle-closeout --check` clean; counts block regenerated.
  Old-contract test doubles updated as part of the fix: the New day drive's "Keep this window keeps the card" became "puts it away behind the bar"; the intake placeholder assertion; the pay-statement mock gained `boundsError`; `managerSugLunchRow_` added to the two `managerSaveDay` sandboxes and `adpSetSource_` to the resume sandboxes; `empState` to the Needs-you ctx.
  Bite-checks: 20 source mutations, all bite — 6 pure (F41 save, F41 resume, F43a, F43c, F44, F95 popover) and 14 DOM (F43b failure and stale answer, F81a, F19, F45 keep and focus, F16 pinned / History / toast, F81b, F81c, F81d close-refusal, quiz focus, coaching focus). The quiz-editor focus mutation first said NO BITE: the drive never moved the focus into the editor, so it never left the opener — the drive now focuses the title field before saving, and it bites.
  Visual: measured with `probe.mjs` before the commit — the sidebar's Settings label and user id no longer cut, the Recent rail and the audit address do not overflow at 800–1440 px, six handbook tables fold at 390 px with none overflowing; shots of `cn-log-handbook-open`, `cn-scratchpad*` and `empdocs-issue-form-dark-mobile` read. CI's visual gate runs on the push.
  Regression scenarios (Test Command `manual`): S254 (the New day card), S230 and S191 (Day Edit's suggested lunch and marks), S146 (Edit day), S79 / S88 (the pay statement), S140 (Pay Period Close), S101 (Needs you), S201 (view-as), S155 (1-on-1s), S68 (the quiz editor), S115 (History), S120 / S199 (the Scratchpad), S226, S234 and S180 (Admin → Config, the leave guard), S45 (the sidebar) — NOT WALKED: no deployed instance in this session. The driven pins cover each finding's path.
  NOT verified: nothing ran in a deployed Apps Script project; the editor suite was not run; Safari and Firefox were not measured; the folded handbook table was not checked in the handbook app's own page (the shared partial is the same).

REGRESSION RISKS:
  - F81a: a refresh asked for during a punch is dropped, not retried — the punch's own answer carries the state, and the periodic reconcile asks again a few minutes later.
  - F16: a page whose note actions never settle re-asks twice, then paints the third answer — bounded, and the next action's own reload corrects it.
  - F45: after "Keep this window" the card does not come back; the bar is the only way to start the day, and gestures are held until then (as on the card).
  - F95: the Recent rail's detail is now on its own line at every width — taller rows on a wide screen.
  - F41: a manager who moves the suggested lunch now has two plain ADJ Lunch rows; the export's suggested-lunch list no longer names that day.

INVARIANTS AT RISK:
  - g84 / F22 (a list read asked before a note action is not painted) — served: the pinned tray and History now follow it.
  - g166 (a close that discards typed work asks) — served: the void no longer discards; the quiz editor's busy save skips the question by refusing.
  - g100 (every close through `closeOverlay`) — served: two save paths moved onto it.
  - g53 / g128 (a failed read is said) — served: F43's three surfaces.
  - The R18 rule (the suggested-lunch mark is written only while the day qualifies) — extended: it comes off when the lunch is no longer the one offered.
  None violated.

NET SCORE: 3 − 0 = 3
  F95: (a) YES — the sidebar label and id are cut on every manager's screen with the What's-new star, and the Recent rail on the laptop width. (b) NO.
  F81: (a) YES — (d)'s focus loss follows every coaching item a manager logs. (b) NO.
  F45: (a) NO — the card shipped days ago and needs a window left open overnight with unsaved work. (b) NO.
  F16: (a) NO — needs a failed save after leaving the Log view, or a tray read overtaken by an action. (b) NO.
  F43: (a) NO — each needs a failed read. (b) NO.
  F41: (a) YES — any manager who adjusts the offered lunch in Day Edit leaves the mark on a lunch they typed; the export's inferred list names it. (b) NO.
  F44: (a) NO — needs an admin previewing as a CSR on the Dashboard. (b) NO.
  F19: (a) NO — needs an admin to filter the rates and then leave. (b) NO.

OPERATOR ACTIONS / DEPLOY:
- Push Team Tools and cut a New version; the handbook app's copies of `styles.html` and the shared reader changed, so push it too (`npm run handbook:push`, New version) | BLOCKS DEPLOY: N
Deploy: N/A — no Deploy Command configured (`npm run push:prod`, then Deploy → Manage deployments → New version; `npm run handbook:push` for the handbook app)

FOLLOW-ON ITEMS:
- FO-28-58 | web-app/train/script_empdocs.html: in the phone box editor a checkbox box shows no handles, and the label and field text of an initials box spill past it — seen in the F95 shot, not measured, and likely older than this batch | → next audit
- FO-28-59 | web-app/script_core.html: after "Keep this window" the focus stays where the confirm dialog returns it; the new bar is not focused (focusing its Start my day would bring back F45(b)'s risk) — a keyboard user reaches it by Tab from the top of the page | → next audit

DOCUMENTATION UPDATES NEEDED:
- CLAUDE.md: clauses on g84 (the pinned tray and History re-ask — F16), g100 (the coaching and quiz saves close through `closeOverlay` — F81d), g166 (a void that discarded typed work — F81b), g72 (the F95 measurements), g53 (F43's three failed reads), g147 (an import answers the editor it was asked for — F81c), g81 (a clock refresh overtaken by a punch — F81a); a Key Design Decisions link for c28-batch-12. CLAUDE.md is at its line ceiling: clauses ride existing index lines.
- docs/gotchas.md: the narratives behind those clauses.
- docs/design-decisions.md: c28-batch-12 — Keep this window as a bar, not a card; a re-ask capped at two; a moved suggested lunch is the manager's entry.
- .cycle/config.md: S254 (Keep this window shows the bar); S230 (a moved suggested lunch loses its mark); S226/S234 (the filter is not work); invariants for the bounded re-ask and the New day keep (next free INV-584, S268).
- docs/operator-log.md, docs/modules.md, docs/test-harness-log.md: the round's entries.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
