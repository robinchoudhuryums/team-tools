---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-56 — the contrast sweep compares the exact ratio; FO-26-62 — activity flags on the pay-period close card and in Day Edit (the operator: "proceed per your recommendation"); FO-26-49 — the handbook's reminders skip company holidays from a nightly copy; FO-26-2 — the BCBS upload leaves out the hidden rows above its first state section; FO-26-11 — a plan with every code blank stops leading its tier; the Accepts decision (deferred since cycle 22) — a listed delivery city's Accepts cell decides for the scooters; the follow-on sort — the 87 follow-ons without IDs given one disposition each
New capabilities (G/ST): None
Files modified: web-app/00_config.js, web-app/10_core.js, web-app/20_timeclock.js, web-app/70_kb.js, web-app/kb/script_kb.html, web-app/tc/script_manager.html, handbook-app/Reminders.js, handbook-app/script_handbook.html, test/visual/contrast.cjs, test/visual/contrast-check.mjs, test/visual/mock.js, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/gotchas.md, docs/modules.md, docs/operator-log.md, docs/operator-state.md
Estimate: B1 S (~1.5 h) · B2 M (~4 h) · B3 M (~3 h) · B4 S–M (~2.5 h) · B5 S (~1.5 h) · B6 M (~3 h) — recorded in STATE before the first edit
Actual: B1 ~0.5 h · B2 ~2 h · B3 ~1.5 h · B4 ~1.5 h · B5 ~1 h · B6 ~1 h

CHANGES:
FO-26-56 | test/visual/contrast.cjs | `got < want` (the exact ratio, as axe compares it); the reported ratio rounded DOWN. contrast-check.mjs: a 4.497:1 pair (#71787a on white), counts 14 / 9. The CI subset re-run: PASS (it gates contrast on the handbook scenarios only).
FO-26-62 | web-app/20_timeclock.js | `punchActFlags_` (the server twin of `tcalActFlags_`), `activitySummaryRange_` (a date any rep has a row for is condensed; a rep without one had no activity, null; a date not condensed is not read), `activityActByDate_`, `payCloseUncondensed_`; `punchFlagsForDays_(…, actByDate)` reads activity on a day off, never on a weekend or holiday; `punchFlagSkipDates_` returns 'holiday' / 'off'; `getPayPeriodClose` reads ActivitySummary ONCE, `actError` / `actUncondensed` only where there are Philippines reps; Day Edit's loader ships `skip`.
FO-26-62 | web-app/tc/script_manager.html | `deFlagsHtml_(info, date, act)` adds the activity flags from DE_ACT against the SAVED times (`_deFlagInfo.saved`), only from a read that holds the day; the close card notes a failed or uncondensed activity read.
FO-26-49 | web-app/70_kb.js, 10_core.js | `kbHolidayMirror_` — this year's and next year's dates, `source` company / federal, `checked`; carried in `kbMirrorSearchConfig_`'s cell; `purgeOldDiagnostics` refreshes it nightly and names a failed write (partial).
FO-26-49 | handbook-app/Reminders.js, script_handbook.html | `HB_HOLIDAY_MIRROR_MAX_DAYS` (7), `hbHolidaysKnown_`; the run stamps `idle` + `holiday` on a holiday and records `holidaysUnknown` / `holidaysFederal`; Team progress says each and "except company holidays".
FO-26-2 | web-app/00_config.js, 70_kb.js | `BcbsPayors.beforeSections: 'drop'`; `insPayorFromSource_(grid, opts)` leaves those rows out and the preview names them; `kbImportDataTable` passes the table's choice.
FO-26-11 | web-app/70_kb.js | `searchInsurancePayors` regroups the cards it read in runs of one tier (full/partial, another state's, excluded) and draws a no-answer card after the answered ones in its run. Chosen narrower than "last" — "last" put an exact-name plan under partial matches and a right-state row under another state's plan.
Accepts | web-app/70_kb.js, kb/script_kb.html | `locCityAccepts_` by token (`LOC_ACCEPTS_NO_` / `LOC_ACCEPTS_YES_`; POV is a scooter); the `cities` verdict: any serving row → yes, else any unreadable → unknown with the text, else not served; `deliveryCities[].served`; the city line under a warning for a not-served or unread city.
Sort | .cycle/STATE.md | the follow-on list rebuilt: 64 lines, every one with an FO ID and one disposition; FO-26-64..104 new; FO-26-2 / 11 / 49 / 56 / 62 closed; FO-26-51 → waiting on the department; four operator checks moved to Pending; the courtesy-names and Accepts questions removed (both decided and built).
Tests | test/client/run.js, dom/runDom.js | new pure pins "FO-26-62", "FO-26-49", "FO-26-2 + FO-26-11", "26post … Accepts cell decides"; new DOM drive "FO-26-62 DOM"; re-pointed: FP3 (the exact comparison), HB1.4-e (the cell carries the holidays), the Payor 2 state-ranking pin (its fixture is FO-26-11's case), F54 DOM (the new sentence); the eligibility sandbox loads the Accepts reader.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-490 amended; INV-492, INV-493, INV-494; S235–S238; the p26-fo-round-2 decision and its index link; g116's 29th marked fixed (and its index line); modules.md, operator-log, three operator-state amendments (LocationAcceptance Accepts, the BCBS upload, the handbook's holidays).

TEST RESULTS: pure harness all passing (the totals are in CLAUDE.md's generated block); DOM harness all passing after the F54 DOM pin was re-pointed (its first full run failed only on that sentence); lint-server clean in both projects; handbook-sync matches; contrast-check PASS (and FAILS with the old rounding put back); the CI visual subset PASS. Bite checks: 17 of 17 bite — B2 four (an uncondensed day read as no activity, the mirror's boundary, a holiday read, a failed read as none), B3 four (a stale copy trusted, a holiday sent, an unknown copy unsaid, the federal list called company), B4 three (the leading rows kept, no reorder, a reorder across tiers), B6 three (a refusal ignored, an unreadable cell guessed yes, a listed city always yes), B1 one (by hand: contrast-check fails with the rounding back); an equivalent mutant (`>= gap + 1`) recorded, and the grid gained the boundary cases that made the real one bite.
Regression scenarios walked (Test Command manual): the Team Punches, payor-lookup, eligibility and handbook-reminder scenarios — NOT APPLICABLE here (deployed-instance walks); their pins and drives pass. S235–S238 added.
REGRESSION RISKS: (1) The close card makes one more full-tab read (ActivitySummary, which grows a row per rep per day and is kept). (2) Every synonyms or auto-tag save, and every manual import, now also reads the holiday calendar to build the mirror. (3) Day Edit for a Philippines rep reads TimeOffRequests once more (the skip map now travels with it). (4) A listed city whose Accepts cell holds anything but yes / no words now answers "cannot tell" for the scooters where it answered yes — the operator's sheet decides how often.
INVARIANTS AT RISK: None — INV-187 (an unread activity day, an untrusted holiday copy and an unreadable Accepts cell are each said); INV-46 (the payor ranking's name-only scan untouched); g126 (one Accepts reader for the verdict and the line; the activity rule's twin pinned to its original).
NET SCORE: production fixes — the Accepts cell (YES: a listed city marked "No" answered yes for every scooter), FO-26-11 (YES: a bare row led a state search, measured on the real workbook), FO-26-49 (YES on any weekday company holiday with reminders on) = 3; FO-26-56 (tooling), FO-26-62 and FO-26-2 (asked-for behaviour) scored 0; new failure modes 0 → 3 − 0 = 3.

OPERATOR ACTIONS / DEPLOY:
- Re-upload the BCBS / Anthem export and read its preview (the hidden rows are left out only on the next upload) | BLOCKS DEPLOY: N
- Write Yes / No (or leave blank) in LocationAcceptance's Accepts cells; anything else now reads "cannot tell" for the scooters | BLOCKS DEPLOY: N
Deploy: web-app — `clasp push -f` + New version (Team Tools); handbook-app — `npm run handbook:push` + a new version (Reminders.js and the page changed)

FOLLOW-ON ITEMS:
None new — the sort's 41 kept items are FO-26-64..FO-26-104 in STATE.

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---

## The follow-on sort — every closure and its reason (2026-12-08)

The operator approved these dispositions on 2026-12-08 ("update the dispositions per the file you provided"). The kept items are FO-26-64..FO-26-104 in `.cycle/STATE.md`.

## Already done by a later batch: close (16)

| Old bullet | Done by |
|---|---|
| INV-01's Scratchpad text | FX3 |
| Batch 14's product items (blocked-copy dialog, Search cap, archiveError tile, voidCoaching, reminder onclick) | FX4–FX8 |
| Batch 11: Day Edit date picker; day popover unguarded | FT2; R11 (popover guarded) |
| Batch 2: HB4.1 viewer test timing | FO9 / FW1 |
| counts.mjs writes the block | FW3 |
| M1: Outbound Calls not watched by the stamp | Batch 10 F24 |
| AC1: no server throttle on activity counts | FS3 |
| The resume-request test's daily minute | Frame clock pinned |
| PT1: the bare "L" cells, untoned | 26post R7 |
| HB3.4: a failed meta read reads as "signed" | cycle 26 F47 (`hbChangelogRead_`) |
| 25-Batch 9 (1) chapter index two columns | FP1 |
| 25-Batch 8b (1) Search's 200 cap not said | FX5 |
| 25-Batch 8a (3) `voidCoaching` condition | FX7 |
| 25-Batch 6a (1) time-of-day flaky test; (2) Spanish inbox kept view unsaid | pinned clock; FR4 |
| 25-Batch 5a (3) reminders `onclick` literal | FX8 |
| Cycle 23 Batch 11: the training spec says unlimited retries | the spec now says 3 then 24 h |

## Close: decided, superseded or stale (24)

| Old bullet | Reason |
|---|---|
| Batch 10 items (read-ahead outbound, `intakeAmend` back-fill, range breakdown) | decided 2026-11-19 |
| Batch 9: Confirm stays on the pay statement, no "confirm all" | decided 2026-11-19 |
| Batch PD's decided items (Team rail, Department card, partial days on Day Edit) | decided 2026-11-19 |
| Scan F51: quiz answer key derivable | your recorded decision |
| Batch 5: exclusion grammar stays narrow | decided (F6) |
| Batch 4: Admin saves replace whole blobs | duplicate of FO-26-59 |
| Batch 4: "was September credited?" check | duplicate of Pending (PH0001/PH0002) |
| Batch 3: reply-all Reply-To is Gmail's rule (S165) | a walk → already in Pending |
| Batch 1: close-out writes a non-numeric Cycle | resolved: the field now opens with the number ("26 — closed …") |
| Batch 1: PROJECT_HEALTH prose stale | the close-out script regenerates the standing |
| CLAUDE.md at its line ceiling | still true, but it is a standing rule the pin enforces, not work |
| 25-Batch 4 (1) page 18 px / 185 px taller than the window | the matrix measures it now (`verticalRunawayPx`) |
| 25-Batch 7 (4) editor suite on DEV | already in Pending |
| 25-Batch 6b (3) Needs-you and the tab agree | not a defect |
| 25-Batch 3b (1) re-run `installAutomationTriggers()` once | an operator step → Pending |
| 25-E1: S138 / S139 walks | → Pending (walks) |
| 25-Batch 9 (2) PROJECT_HEALTH rewritten at reflect | done by the close-out |
| HB3.4: Download CSV unverified in the iframe | → Pending (walk) |
| ED3: pdf-lib inside Apps Script untested | you confirmed S163 working on 2026-12-01 |
| 22post / cycle 22 pointer bullet | its two live items are covered (INSTANCE_IS_PROD in Pending; the flaky test fixed) |
| "Numbers — do not reuse" | stale (says next free INV-376); the HELD NUMBERS line in `.cycle/config.md` is the source |
| Batch 5: F7 vocabulary — look at the amber pills after deploy | an operator check → Pending |
| Batch 14+FX: stash restore not re-entrant for one key | a test-tooling limit, never hit; recorded in FX1's block |
| Batch 2 test items struck through | done |

## Close: won't do — limits recorded on purpose (22)

| Old bullet | Reason |
|---|---|
| Train: summary strip and "Assign training" card capped at 860 px | examined in FX2 and left; cosmetic |
| Intake FV1/FV3: no undo short of Dismiss; ES2015 pin is syntax only | recorded limits of shipped work |
| Intake FV2: caller not checked against the submission's recipients | deliberate (emails are forwarded) |
| Batch 12 + FU: three beacons wait on the user lock | best-effort, one short append |
| Batch 11 + FT: the Call Notes draft design choices (two windows, session copy, held text) | each a recorded design choice |
| Tour: skeleton-only views aren't a loading signal | no step targets one |
| handbook: `sync-off` marker for accounts that turned sync off before Batch 8 | nothing to derive it from; heals when toggled |
| handbook: department / resume point / visit day stay per browser | left on purpose |
| handbook: a flagged sign-off reads every chapter | only if it is felt as slow |
| handbook: `ReadMarks` sixth header blank on an old tab | cosmetic |
| `handbook-app/.clasp.json` placeholder id | the push finds the real id locally; your choice to commit it |
| Employee Docs copy-email cap is approximate | a guard, not an accounting |
| `EMPDOC_ACK_TEXTS` must keep old versions | a standing rule, recorded in Batch 6's decision |
| Batch 4: pay-week failed send stays stamped until the next reminder day | the stamp is accurate |
| Batch 4: "last ran" shows no year | ambiguous only for a job silent a year |
| Batch 3: resolved replies not in the delivery log | a reply-all's recipients can't be stated exactly |
| M1: intake timer restarts after a reload | fine for an estimate |
| ED4: roster column S edited in the sheet; letterheads not frozen per document | chosen in ED4 |
| DR1: CRM marks from the newest 20,000 rows; auto-resolve sends no reply; stale audit list | recorded behaviours |
| PT2 / PT1a: typos kept as written; source-data slips reported | the sheet owner's to fix |
| PF1: a deep DQE edit seen within the cache TTL | bounded by the 6 h TTL |
| ED2 / ED3 / HB2.2 limits; 25-Batch 8a back-fill and tails; 25-Batch 3b rotation and digest order; 25-Batch 9 (3) CI doesn't render Word/PDF | recorded limits of shipped work |

