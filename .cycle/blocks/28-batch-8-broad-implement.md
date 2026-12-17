---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: Batch 8 of the Cycle 28 scan's plan — Interface: failures and actions nobody can see — with two follow-on items folded in on the operator's word of 2026-12-15
  F91 — a Reference tree that could not be loaded wrote its error into the tree panel, which a phone and the pop-out hide, under a main-panel loader that never ended
  F93 — wide tables were cut at common widths and the cut columns held the row's buttons (QA queue, QA coverage, QA Stats, Team Members, Team Punches' day table), each scrolling inside its card with no cue
  F87 — the Coaching board dropped two columns only below a 720px window, so from 721 to 1023px it was wider than its card and its 1-on-1 column was cut
  F92 — Admin → Config's sticky jump bar stuck at the top of the page, under the tool tab strip
  F85 — the handbook's form viewer was taller than the window, so its Download / Close row was cut off
  F86 — on a phone, the handbook reader bar's "could not be loaded" sentence was cut by an ellipsis
  FO-28-39 — the usage beacon's hourly limit was a count renewed by its own write, so it counted the working day for anyone who changed tab at least once an hour
  FO-28-32 — a scorecard or a comment could still be added to a recording a manager had deleted from the queue (operator 2026-12-15: freeze it)
New capabilities (G/ST): None
Files modified: web-app/00_config.js, web-app/10_core.js, web-app/90_qa.js, web-app/script_core.html, web-app/styles.html, web-app/metrics/script_metrics.html, web-app/qa/script_qa.html, web-app/tc/script_manager.html, web-app/kb/script_kb.html, web-app/cn/script_callnotes.html, web-app/train/script_coaching.html, handbook-app/styles_handbook.html, handbook-app/styles.html (the synced copy), test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/shoot.mjs, test/visual/ci-gate.cjs, test/visual/probe.mjs (new), CLAUDE.md (the generated counts block only)
Estimate: M (~11 h) — the scan plan's 9 h for the batch, ~0.5 h for FO-28-39, ~1.5 h for FO-28-32; written to STATE.md before the first edit (commit ce77f35)
Actual: not timed end to end — the batch spanned two context compactions. One long working session; F93 took the most of it, and more than its 4 h share of the plan implied work (see below).

CHANGES:
F91 | web-app/kb/script_kb.html | `kbTreeLoadFailed_(msg)` empties the tree and draws the failure in the MAIN panel with a Try again button; the server's `{error}` answer and a transport failure both go through it. An answer for a view the reader has left paints nothing, as before.
F93 | web-app/script_core.html, web-app/metrics/script_metrics.html, web-app/qa/script_qa.html, web-app/tc/script_manager.html, web-app/styles.html | Three parts, all in the shared table. (1) ONE scroll cue: `mtScrollCueSync_` marks every `.m-table-wrap` with the side(s) that hold more (`data-more`) and that edge fades; wired once at boot (a captured scroll, a resize, a MutationObserver on body), written only when it changed. (2) `tableClass: 'mt-cards'` — below the shell's 1024px a row is a card of "LABEL value" pairs with the unlabelled action cell last. (3) `tableClass: 'mt-pin'` — from 1024px up the last column is pinned, painting the row's own surface (`--mt-pin-bg`, with a row tint laid over it because tints are translucent in dark mode); a pinned table's cue is a rule on the pinned cell, since the fade would fade the buttons. The QA queue and Team Punches' day table take both; the QA coverage table takes the fold. Team Members folds by the GRID's own width (a container query at 860px; the media rule stays at 1023px for a browser without container queries). QA Stats: its criteria headers wrap, and the table is no longer wrapped in two scrollers.
F87 | web-app/train/script_coaching.html | Both coaching-board folds moved from 720px to the shell's 1023px; the 1-on-1 cell wraps inside the fold.
F92 | web-app/styles.html, web-app/cn/script_callnotes.html | The tab strip's height is a token (`--tool-tabs-h`: 50px, 41px in the pop-out); the jump bar sticks at `top: var(--tool-tabs-h)`.
F85 | handbook-app/styles_handbook.html | The form viewer is a flex column whose pages take the room that is left; the height guessed from the window (`calc(100vh - 200px)`) is gone.
F86 | handbook-app/styles_handbook.html | On a phone the bar's sentence wraps to two lines instead of ending in an ellipsis.
FO-28-39 | web-app/10_core.js | `recordViewEnter`'s cache key names its clock hour (`view_usage_rate:<empId>:<hour>`); the count is read before the lock and written after it, only when the row was written; an unreadable count lets the row through uncounted.
FO-28-32 | web-app/00_config.js, web-app/90_qa.js, web-app/qa/script_qa.html | `qaAddComment` and `qaSaveScorecard` refuse a deleted recording with one sentence (`QA_DELETED_FROZEN`, `deleted: true`). The detail draws the review as it stood with a line in place of the comment box and the score form. Removing a comment is still allowed — it withdraws, the rule INV-468 already states.

What was more than the plan implied, and why:
- F93 was sized "a fold or a sticky last column per table, and one shared scroll cue". Measured, the tables are cut in TWO ranges that need different answers: below 1024px (a 568px card — a card fold) and from 1024px to about 1400px (a laptop — a pinned column). The matrix shot nothing between 960px and 1440px, so a `LAPTOP` width (1100×900) was added.
- The matrix could not see any of this batch's layout defects (0px page overflow, no squeezed text), so it gained a measurement: `uncovered: [selector]` — a box hit-tested at its four corners, reported when something else is on top of it, it is cut off, or it is missing — and CI gates on it.
- Team Members was listed as "hides Dates and Offboard at 960px". Its box clips rather than scrolls, and it was cut up to a 1123px window, not 1023px: the fold is now the grid's own width.

Measured in Chromium (before → after):
- QA queue: 1456px of table in a 1192px card at a 1440px window → fits. At 1100px: 1155 in 852, the Open / Release / Assign buttons off the edge → pinned, in reach. Below 1024px: 1456 in 568 → cards, 0 overflow.
- QA coverage: 744 in 568 below 1024px (Exempt / Revoke off the edge) → cards.
- QA Stats per-agent table: 1357 in 1192 at 1440px → fits. Below 1024px it and the calibration table still scroll (880 and 760 in 568) — data only, now marked by the cue.
- Team Punches' day table: 1040 in 730 at a 1024px window (Hours and the edit pencil off the edge) → the pencil pinned; cards below 1024px.
- Team Members: 832 in 732 at 1024px and in 524 at 960px, three buttons cut → one column at 960, 1024 and 1100px; seven columns from 1180px.
- Coaching board: 746 in 526 from 721 to 1023px → 526 in 526.
- Config jump bar: its top 50px under the tab strip at every width (41px in the pop-out) → clear of it.
- Form viewer: 862px of dialog in an 808px box at 1440×900 → 808 in 808; the buttons in reach at 900, 700 and 400px tall and at 390×844.
- Reader bar sentence on a phone: needed 220px, had 203px → wraps; Try again on screen.

TEST RESULTS: passed.
  Pure harness: 2079 passed, 0 failed (2072 before the batch; 7 new tests). DOM harness: 598 passed, 0 failed (595 before; 3 new drives). Both as run by `counts.mjs --write`.
  `lint:server`, `split-manifest --check` (regenerated, with its reason), `handbook-sync --check` (re-synced twice — `styles.html` changed) clean. Counts block regenerated: Visual matrix scenarios 367 → 375.
  Visual: CI's gated subset run as CI runs it — `CI GATE (44 scenarios): PASS` (three of the new scenarios are in it, plus `admin-config-scrolled-light-wide`). A wider re-shoot of 163 scenarios (metrics, manage, qa, coaching, admin, punctuality, training, employee docs, Spanish, Dept Requests) has no overflow, squeezed-text, too-narrow, off-centre, covered, missing-fixture or page-error finding. The contrast sweep's findings were NOT read for that wider set, and the rest of the matrix was not re-shot.
  Bite-checks: 17 source mutations — 16 bite (6 DOM, 10 pure), 1 is an equivalent mutant (the `max > 1` guard in `mtScrollCueState_` is implied by the two comparisons after it; recorded, not "fixed"). 7 visual mutations (one fix undone, rebuilt, its scenario shot): 6 fire a `covered` finding across 10 scenarios; the seventh (F86) cannot — that scenario's check holds the Try again button, not the cut sentence (FO-28-44).
  Two tool faults found by those bites and fixed in this batch: (a) the `covered` check ran AFTER the matrix scrolls a clipped view to the bottom for its second screenshot, so a button in plain reach read as "under the edge of the window"; it is measured before the screenshots. (b) The new scenarios' hooks used `scrollIntoView`, which also scrolls a table's wrapper sideways and an overflow:hidden box — with the fix removed, six scenarios still passed. The hooks move the window only.
  One slip of mine caught before the push: an unescaped apostrophe in a pin title left `test/client/run.js` unparseable in a local commit (d6df9f5); fixed in f30cc29. Nothing was pushed in between.
  Old-contract pins updated as part of the fix: the F48 pin (the deleted-recording sentence), PR4-5 (the coaching fold), the Team Members fold pin (900px → the container query and 1023px), and the T6 ratchet list (`mt-detail` is no longer bare — the list shrank by one).
  NOT verified: nothing ran in a deployed Apps Script project; the editor suite was not run (no editor test was added for the two new refusals — the pure pins drive the real server functions); no scenario was walked in a real browser session by a person; Safari and Firefox were not measured (sticky cells, `mask-image` and container queries were measured in Chromium only).
  Regression Scenarios (Test Command is `manual`; outcomes are by harness and by the matrix — none was walked by a person):
  - S62 (Reference: browse) — PASS by harness; gains a step: with the tree read failing, the main panel says so and Try again reloads it.
  - S75, S77 (Team Members) — PASS by harness and matrix (`admin-team-*` at 960, 1100 and 1440px).
  - S90, S100, S103, S213, S214, S262 (QA queue, coverage, stats, uploads) — PASS by harness and matrix; S100 gains "at a laptop width the row's buttons stay in reach; below 1024px a row is a card".
  - S221 (a manager deletes a recording) — PASS by harness; gains "its detail shows the review with no comment box and no score form; removing a comment still works".
  - S91, S194, S246 (Manage Time, Team Punches) — PASS by harness and matrix (`manage-punches-*`).
  - S226, S234 (Admin → Config) — PASS by harness and matrix (`admin-config-scrolled-*`).
  - S99, S155 (Coaching board, 1-on-1s) — PASS by harness and matrix (`coaching-light-tablet`).
  - S106 (ViewUsage) — PASS by harness: the row written is unchanged; only the limit's window changed.
  - S177, S183, S184 (the handbook's forms, sign-offs, page) — PASS by matrix (`handbook-form-view-*`, `handbook-stale-dark-mobile`).
  - S41, S42, S193 (Stats tables) — PASS by matrix: they share `.m-table-wrap` and gain only the cue.
  - S64 (the Reference drawer) — NOT APPLICABLE: the drawer does not load the tree.

REGRESSION RISKS:
- Every `.m-table-wrap` in the app now fades an edge when it overflows, including hand-written wrappers. No scenario re-shot showed a problem; the fade also covers a vertical scrollbar's last 40px of track.
- From 1024px up, the QA queue's Reviewer column sits behind the pinned actions until the table is scrolled; the only cue is a rule on the pinned cell's edge.
- Card mode hides the header row, so a sortable table cannot be re-sorted below 1024px (FO-28-45).
- The card fold and the edge fade are not limited to the screen: a table printed on paper narrower than 1024 CSS px would print as cards. Not measured — the print check has no table subject (FO-28-48).
- `mtScrollCueInit_` observes every DOM change under body and re-reads each table's width at most once a frame. Not profiled on the Call Notes hot path, where there is no table to read (FO-28-49).
- `qaAddComment` / `qaSaveScorecard` now refuse a deleted recording: a tab open from before the deploy still shows the comment box on a deleted recording's detail and is answered with the sentence.
- A browser without container queries keeps Team Members' fold at 1023px and is cut from 1024 to 1123px, as before this batch at those widths.

INVARIANTS AT RISK: None violated.
- INV-468 (a deleted recording allows only what withdraws) is EXTENDED, not broken: adds are refused, a comment's removal is allowed. It needs the amendment.
- INV-235 (the T6 ratchet — every class has a rule) holds; its grandfathered list shrank by one.
- g64 (the app prints through one print block) — no print rule was added; see the print risk above.
- g57 (no fallback on a defined token) — `--tool-tabs-h`, `--mt-pin-bg` and `--mt-pin-tint` are each declared and read without a fallback; pinned.
- g73 (`hidden` loses to a display rule) — the card fold restates `tr[hidden] { display: none }`; pinned.
- Candidates for the library (next free INV-564): the shared table's contract (cue / `mt-cards` / `mt-pin`, and that a fold belongs where the container runs out); a sticky bar below the tab strip takes `--tool-tabs-h`; the `covered` measurement and "a scenario hook moves the window only"; the usage beacon's clock-hour key.

NET SCORE: 5 − 0 = 5
  Would have fired in production this month: F93 YES (any manager on a laptop or half a screen), F87 YES, F92 YES (every scroll of Admin → Config), F85 YES (measured at 1440×900), FO-28-39 YES (a rep who changes tab all day), F91 NO (needs a failed read on a phone or the pop-out), F86 NO (needs a failed sign-off read on a phone), FO-28-32 NO (a decision, implemented).
  New failure modes: none found. The risks above are stated, not counted.

OPERATOR ACTIONS / DEPLOY:
- None blocking. | BLOCKS DEPLOY: N
- After the deploy, on a laptop-width window: open QA → Recordings and Manage → Manage Time → Team Punches and confirm the row buttons stay at the right edge while the table scrolls under them; open a handbook form and confirm Download / Close are on screen. | BLOCKS DEPLOY: N
Deploy: `npm run push:prod` then Deploy → Manage deployments → New version (Team Tools); `npm run handbook:push` then a New version (the handbook app — `styles_handbook.html` and the synced `styles.html` changed).

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- FO-28-42 | web-app/qa/script_qa.html: `.qa-det-left` is sticky at `top: 12px` — the same shape as F92, so it may sit under the tool tab strip when a recording's detail is scrolled. Not measured. | → next audit
- FO-28-43 | test/visual/shoot.mjs: the scenario name `manage-light-half` is defined twice; the second overwrites the first's shot and report entry, and the generated count counts both. | → next audit
- FO-28-44 | handbook-app/styles_handbook.html + test/visual/shoot.mjs: the matrix has no measure for text cut by an ellipsis, so F86 is held by a source pin and one probe measurement; the reader bar still scrolls sideways on a phone with no cue. | → next audit
- FO-28-45 | web-app/metrics/script_metrics.html: a table folded to cards has no header row, so the QA queue cannot be re-sorted below 1024px (it keeps the order it was last given). Add a sort control to card mode, or leave it. | → decision
- FO-28-46 | web-app/train/script_coaching.html: at a window of about 1024–1036px the eight-column board is 12px wider than its card (746 in 734). It scrolls in its wrapper and the new cue marks it; whether the last column's link is cut there was not measured. | → next audit
- FO-28-47 | web-app/script_core.html: a table's scroll wrapper is not keyboard-focusable, so a keyboard user cannot scroll a data-only table sideways (QA Stats below 1024px). | → next audit
- FO-28-48 | web-app/metrics/script_metrics.html: the card fold and the edge fade apply to print as well as the screen; not measured — `print-check.mjs` has no table subject. | → next audit
- FO-28-49 | web-app/script_core.html: the cue's MutationObserver on body was not profiled on a page with heavy DOM churn (the Call Notes form). | → next audit

DOCUMENTATION UPDATES NEEDED:
- .cycle/config.md: INV-468 amended (adds refused, removal allowed); new invariants from the four candidates above (INV-564…); a new Regression Scenario (S264) for the tables at a laptop width, the cards below 1024px, the jump bar and the form viewer; the steps S62, S100 and S221 gain; the Visual Audit Stage (the `covered` measurement, the `LAPTOP` width, hooks move the window only).
- CLAUDE.md gotcha index + docs/gotchas.md: g72 (a table is cut in two ranges — fold below the shell's breakpoint, pin above it; a clipped grid folds by its own width), g116 (two more tool lessons: a check measured after the harness scrolls; a hook whose `scrollIntoView` reaches the thing the check says is out of reach), g162 or g72 (a sticky bar's `top` is the tab strip's height), g167 (the usage beacon's key names its hour). CLAUDE.md is at 999 of 1,000 lines — clauses on existing lines.
- docs/design-decisions.md + the index: `c28-batch-8`.
- docs/modules.md (QA: a deleted recording's review is frozen; the shared table's fold and pin), docs/operator-log.md (the round), docs/test-harness-log.md (the new pins and drives, `probe.mjs`), test/visual/README.md (`uncovered`, `LAPTOP`, `probe.mjs`).
- No operator state changed. No roadmap change.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
