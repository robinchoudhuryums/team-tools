# Key Design Decisions

Moved out of CLAUDE.md by Batch D1 (2026-09-14). CLAUDE.md keeps a
one-line-per-decision INDEX that links into this file; the entries below are
VERBATIM — only an inline `<a id>` anchor was added to each, so the index can
deep-link and nothing else about the text changed.

Each entry states a decision and the reasoning behind it. They are the record
of WHY the code is shaped as it is; the Invariant Library in `.cycle/config.md`
states what must stay true, and CLAUDE.md's Common Gotchas state what has bitten.


- <a id="multi-tool-registry-with-tab-sub-navigation"></a>**Multi-tool registry with tab sub-navigation.** The `TOOLS` object
  at the top of `script_core.html` is the single source of truth. Each
  top-level entry is a TOOL (Time Clock, Call Notes, Metrics); each tool
  declares a `sidebarIcon`, a `defaultTab`, and a `tabs` map whose
  keys are globally unique tab identifiers. The sidebar + mobile-nav
  show ONE button per tool. Sub-navigation is a horizontal tab bar
  (`#tool-tab-bar`) rendered above the view area, populated by
  `renderToolTabBar(toolKey)` whenever a tool is opened.
  **Amended (Batch E, operator 2026-11-02):** the Metrics tool folded away —
  Stats and the Spanish Inbox moved into the Dashboard tool and Dept Requests
  into Call Notes, every tab KEY unchanged. Two registry features carry it: a
  tab may be `hidden` with `lights: '<tab>'` (Stats · Team is a real view —
  its links, guards, cache and last-view restore are unchanged — reached by
  the Stats tab's Me / Team switch, and it lights the Stats button), and
  `enterTool` resolves a tool by its TAB first (`resolveToolTab_` —
  tab keys are unique, so a tab names its tool wherever it moved; a retired
  bare tool lands where `RETIRED_TOOLS` says). A stale `metrics` from an
  older server's Needs-you route, a saved link or a fixture still lands.
  Move a tab by moving its entry; nothing else needs to name the tool.
  **`managerOnly: true` tabs are both hidden from non-managers AND visually
  marked for managers** — `renderToolTabBar` adds a `.tt-mgr` class (a subtle
  upward `--accent-soft` gradient wash) + a small `.tt-mgr-mark` `manage` glyph
  so the privileged team-facing tabs read distinctly from rep tabs.
  **`adminOnly: true` is the above-manager tier** (the Manage module's Admin
  tab): visible only when `empState.isAdmin` (server-derived from `ADMIN_EMAILS`,
  which falls back to `MANAGER_EMAILS` until set — admins are a SUBSET of
  managers). It carries the same `.tt-mgr` marker (titled "Admin-only"). The
  shared gate is `tabVisibleForUser_(tab)` (adminOnly→isAdmin; managerOnly→
  isManager OR an `also` empState flag like `canSeeSpanish`; else everyone) +
  `toolVisibleForUser_(toolKey)` (a tool is shown in the sidebar/nav ONLY if the
  user can see ≥1 of its tabs — so the Manage module is hidden entirely from
  non-managers). `enterTool` redirects to `timeClock/clock` if the requested
  tool is fully gated, and bumps a gated tab to the first visible tab.
  **The admin tier is enforced BOTH client-side (the `adminOnly` tab) AND
  server-side** — the Admin-exclusive endpoints (INV-136's list; the generated
  block in the Cycle Workflow Config carries how many) gate on
  `emp.isAdmin` (`empIsAdmin_`: ADMIN_EMAILS set → that email list, else
  `emp.isManager` — so admin == manager until ADMIN_EMAILS is set, keyed off the
  SAME roster source the endpoints already use, avoiding the F5 property-vs-roster
  mismatch). They return `'Admin access required.'` (vs `'Manager access
  required.'`). The list is in INV-136; `getEnrolledCallNotesReps` stays
  MANAGER-gated (shared with the Team Notes Per-Rep dropdown). The **Manage
  module** (`manage` tool, sidebar-last) is the consolidated
  manager/admin home: it hosts **Manage Time** (was Time Clock → Manage; key
  `manage`), **Coverage**, **Punctuality** (both moved from Time Clock), and
  **Admin** (`adminOnly`, moved from Call Notes → Admin; key `callNotesAdmin`).
  All four tab KEYS are unchanged, so `?tool=<key>` deep-links, `currentView ===`
  guards, `umsLastView`, and the tour all keep working; the enter-handlers stay
  in the `tc/`/`cn/` partials. Pinned by the `tabVisibleForUser_` + registry-reorg
  Node tests.
  `enterTool(toolKey, tabKey)` is the entry point — it sets the
  sidebar active state, swaps the sidebar sub-label, renders the tab
  bar, and dispatches to the chosen tab (or `defaultTab` if none
  given, or the URL `?tool=<tabKey>` deep-link if present).
  `showView(tabKey)` dispatches to the specific tab's enter handler
  via `window[TOOLS[toolKey].tabs[tabKey].enter]`. `currentView` holds
  the active tab key, so existing guards like
  `if (currentView === 'callNotes') ...` continue to work — tab keys
  are deliberately globally unique across tools.
  **`showView` re-checks `tabVisibleForUser_` before dispatching (F8,
  defense-in-depth):** it is the low-level dispatch reached by DIRECT callers
  (drill-throughs, `?tool=` deep-links, `umsLastView` restore, tab-bar clicks) —
  not only via `enterTool`, which already resolves a visible tab — so a direct
  call for a gated tab (`managerOnly`/`adminOnly`, no `also`) routes back through
  `enterTool` (which bumps to a visible tab). No recursion (`enterTool` re-enters
  with a visible tab that passes the guard); `empState` is set at boot before the
  first nav, so it never wrongly redirects. Server endpoints still re-gate — this
  is UI-only hardening.
  **`shortLabel` (optional per TOOL) is the nav-label source everywhere** — the
  mobile bottom nav (cycle-11 V-6), and since cycle-12 V-5/V-7 the sidebar link
  AND the sidebar sub-label too. The full `label` rides along as a `title`. It
  exists because the nav is width-constrained on three surfaces at once: at the
  shipped 168px sidebar default the full labels CSS-ellipsised 2 of 7 tools
  ("Call N…", "Training & …"), at 390px "Call Notes" was the one mobile label
  that wrapped, and the sub-label's two-line wrap pushed every sidebar nav item
  down 11px — so navigating MOVED the navigation. Set `shortLabel` on any tool
  whose label is longer than ~9 characters. (The two sidebar user fields carry
  titles for the same reason — they also truncate at the default width.)
  Adding a new tab: append it to its tool's `tabs` map + implement
  the `enter*` handler in the tool's partial. Adding a new tool:
  add a TOOLS entry + drop tab partials + `include()` them from
  `index.html`. The shell auto-rebuilds either way.
  **ACTIVE STATE MUST BE EXPOSED, NOT JUST PAINTED (A11, cycle-13).** Both nav
  levels set an `.active` class — `enterTool` on `.sb-link`/`.nav-btn`,
  `showView` on `.tt-btn` — and a class is invisible to assistive tech, so a
  screen-reader user was never told which TOOL or which TAB they were on. Both
  now set `aria-current="page"` in the same pass (and remove it on the others);
  any new nav surface must do the same. The rule generalizes to every stateful
  control: a segmented toggle uses `aria-pressed` (the Dashboard period
  switcher, kept in step by `clkDashSet_`) or, inside a `role="tablist"`,
  `role="tab"` + `aria-selected` (the Coaching Mine⇄Team toggle — whose wrapper
  already declared `role="tablist"` while its tabs carried no role at all — and
  the CN composer tabs, which were already correct); a disclosure uses
  `aria-expanded` + `aria-controls` (the Coverage day row, the CN
  Training-Answers tray). **An inline `onclick` that toggles a class cannot keep
  an attribute in step** — the CN tray's
  `this.parentElement.classList.toggle('collapsed')` was extracted to
  `cnToggleQaTray_` for exactly that reason. Pinned by the A11 tripwire (which
  batch 5 GENERALIZED from six hand-listed surfaces to a rule over every scanned
  partial — that promotion immediately surfaced eight more instances, so treat
  the tripwire, not this paragraph, as the enumeration).
  **A SECTION HEADING IS AN `<h2>`, NOT A STYLED `<div>` (A13, cycle-13).**
  Heading navigation is the primary way a screen-reader user moves through a
  dense page, and every view rendered exactly ONE heading — its `<h1>` — then
  used `<div>`/`<span>` for every card label below it, so that navigation
  stopped at the page title on ~30 surfaces. The three section-heading classes
  (`.card-label` 20 sites, `.tr-card-title` 5, `.dash-seclabel` 2) now render as
  `<h2>`. Each class already fully specified its own typography, so the
  conversion needed only a UA-margin reset (`margin-top: 0` on `.card-label`,
  which already set `margin-bottom`; `margin: 0` on the other two, which sit in
  flex head rows) — the render is pixel-identical, verified by re-shooting the
  visual matrix. `.kicker` stays a `<div>` (an eyebrow ABOVE a heading is not
  itself one) and `.rail-card` was already using `<h4>`. Pinned by the A13
  tripwire, which scans by CLASS rather than counting tags, so a NEW card added
  as a div fails.
- <a id="tool-view-partials-live-in-their-own-subfolder"></a>**Tool view partials live in their own subfolder.** Time Clock's
  four views (`script_clock.html`, `script_timesheet.html`,
  `script_timeoff.html`, `script_manager.html`) are under `web-app/tc/`
  and `include`d as `tc/script_clock` etc. from `index.html`. Apps
  Script supports `/` in filenames and renders them nested in the
  editor; clasp pushes the subdirectory verbatim (works because
  `.clasp.json` has `skipSubdirectories: false`). New tools should
  follow the same pattern: `web-app/<tool-shortname>/script_*.html`.
- <a id="one-config-object"></a>**One `CONFIG` object** in `web-app/00_config.js` (it was `Code.js` until Batch F2 split the server) holds all
  tunable values (windows, thresholds, automation hours, feature
  flags). Adjust behavior by editing CONFIG rather than
  parameterizing functions. Exception: `DEPARTMENT_EMAILS`,
  `STATE_TAX_RATES`, and `UPDATE_SUGGESTIONS_BY_DEPT` are now read
  through getter helpers (`getDepartmentEmails_()`,
  `getStateTaxRates_()`, `getUpdateSuggestions_()`) that check
  Script Properties first, so they can be edited via the Admin tab
  without a redeploy.
- <a id="audit-log-is-append-only"></a>**Audit log is append-only**, one row per state-changing action,
  with the actor email recorded for manager operations. Dashboard
  reads are bounded to the last ~20 rows to stay within Apps
  Script quota and execution-time budgets.
- <a id="best-effort-email-notifications"></a>**Best-effort email notifications.** Email failures never block
  or fail the API call that triggered them — the spreadsheet write
  is the source of truth; the email is a convenience.
- <a id="the-editor-suite-is-sharded-into-three-registrars-and-its-ex"></a>**The editor suite is SHARDED into three registrars, and its expected count is
  DERIVED (Batch S, 2026-09-11).** `_runAllTests` is `_registerSmokeTests_` (118)
  + `_registerIntegrationA_` (91 — Time Clock punches / adjustments / PTO / the
  adjust queue / managerSaveDay) + `_registerIntegrationB_` (107 — Call Notes,
  forms, metrics/CDR, KB, training + docs + coaching, intake, trigger gates,
  audit rows). `runAllTests` runs all three in ONE execution as before;
  `runAllTestsPartA` (smoke + A) and `runAllTestsPartB` (B) go through
  `_runSuitePart_` (prod guard, own setup + cleanup in `finally`) so a mid-shift
  run can be split across two executions rather than contending for the one
  project ScriptLock — **together they are exactly `runAllTests`**, which holds
  only because every test at a shard boundary clears its own state
  (`_clearTestState` / `_clearTestCallNotes`), verified per boundary and pinned as
  a disjoint-union. **No entry point carries a typed-in count:** a
  `_TEST_COUNTING` mode makes `_smokeTest`/`_integrationTest` record the name and
  return before `_test`, `_expectedTestCount_(parts)` walks the requested shards,
  and `_printSummary` prints `Expected: N registrations (S smoke · A · B)` plus a
  `⚠ Recorded X of N` line on a short run and `⚠ Duplicate registration name(s)`
  by name — so the count is read off the run, never off a doc (the figure in this
  file has drifted before). `_suiteEnvCheck_` runs as the FIRST statement of
  `setupTestEnvironment` — before the prod guard, so the log explains a refusal —
  and prints the `── Suite environment ──` block naming every deployment setting
  the outcome depends on: the instance markers and the app's own
  `isDevInstance_`/`isProdInstance_` verdict, `ADMIN_EMAILS` classified through
  `_testAdminEmailsSplit_`, `MANAGER_EMAILS` and whether the test manager is
  listed, the four fixture properties, the three save/restore properties, the
  store ids, and the three TEST roster rows. It reads only and never throws. The
  runbook that goes with it is smoke on prod, full on dev nightly.
- <a id="smoke-vs-integration-tests"></a>**Smoke vs. integration tests.** `runSmokeTests()` is safe to run
  on the production spreadsheet (pure logic only — no writes).
  `runAllTests()` writes `TEST_` rows to the live spreadsheet and
  cleans up at the end; prefer a TEST copy of `CONFIG.ADP_SS_ID`
  for full runs. `setupTestEnvironment` provisions a test call-notes
  Sheet for the India test employee (creates or reuses, stores the
  ID in column L); `cleanupTestData` wipes its Notes tab. **The test
  accounts are hidden by the roster reader, not only by being offboarded
  after a run (operator 2026-12-30):** a run that is cut off never offboards
  them, so the app reads their rows as blank unless the suite's owner check
  has passed in that execution. Deleting the rows instead was not enough: DEV
  needs them, and its next run adds them back. See
  [g24](gotchas.md#g24-test-prefix-is-the-cleanup-key). Setup also
  provisions a CDR fixture (`DQE Historical Data` with two test
  agents + an `A_Q_` queue sentinel, IDs stored in Script Property
  `TEST_CDR_SS_ID`) for the Metrics integration tests; `getCdrSS_`
  honors a `_TEST_OVERRIDE_CDR_SS_ID` global so those tests read the
  fixture instead of the real CDR Report (`_withTestCdr_` resets the
  in-memory + CacheService CDR caches around each). **Three editor-test hazards — the first two found by the cycle-14 run
  after `runAllTests` had not been run since cycle 10.** (a) **A test that
  writes "today" in a TARGET employee's tz is time-of-day dependent.**
  `managerSaveDayRange_appliesAcrossDays` built its range in `CONFIG.TIMEZONE`
  (Asia/Kolkata) but targeted the PH employee, and the INV-05/L-4 guard
  evaluates "is this slot time still in the future" in the TARGET's tz — so any
  run before 09:00 Manila failed on a CORRECT guard. It had been silently flaky
  since cycle 9. Windows that don't need today should end YESTERDAY; a test that
  genuinely needs the boundary must derive its times from the target's own clock
  and SKIP near midnight there. **The class bit AGAIN on its post-deploy debut
  (2026-08-21), through a different door — MIXED-FRAME DERIVATION:**
  `submitTimeOffRange_weekendSkipAtomicCaps` picked its Monday anchor via
  `base.getDay()` (SCRIPT tz, Chicago) but formatted its labels in
  `CONFIG.TIMEZONE` (Kolkata, ~+10.5h), so any run after ~13:30 Chicago shifted
  every label +1 day — its "sat..sun" range was really Sun..Mon, the server
  CORRECTLY wrote the Monday, and the failure looked like a weekend-skip bug.
  The rule: a test derives day-of-week AND the label from the SAME tz frame
  (`Utilities.formatDate(d, tz, 'EEE')` beside the `'yyyy-MM-dd'`), stepping
  days as exact 24h ms — never `getDay()` beside a `formatDate` in another zone. (b) **A fix that closes a creation path breaks
  every test that used that path to build its fixture.** Cycle 11's M-1 (the
  INV-94 dup-date guard extended to the →Approved transition) made
  `fixPtoReconciliation_creditsAndIdempotent`'s setup unreachable — the test
  approved two same-date rows to simulate the legacy H1 damage the repair
  endpoint exists to undo. Such a fixture must forge the legacy row DIRECTLY
  (sheet write + manual `adjustLeaveBalance_`), which is also more faithful:
  that is how the damage exists in production. **THE TRAP, which cost a second
  failed run:** `hasActiveTimeOffOnDate_` excludes ONLY the row being approved,
  and matches Pending OR Approved — so TWO PENDING rows on one date make the
  **FIRST** approval fail, not the second. A fix that assumes only the second
  call is blocked (as the first attempt here did) still fails. The fixture must
  never hold two ACTIVE rows on the date at the moment it calls the endpoint:
  approve ONE row through the front door, then append the duplicate
  already-Approved. This is the "update the test doubles as part of the fix"
  rule — it was missed, and the editor-only suite meant three cycles passed
  before anyone saw it. (c) **A test whose fixture MONTH can overlap another test's fixture DATES is
  calendar-dependent (operator run, 2026-09-01).** `test_creditPtoAccrual_
  seedCreditIdempotent` writes two 8-hour days into the month being credited
  and asserts the credit those 16 hours imply. But the accrual reads EVERY
  Timesheet row that employee has in the month, and `_TEST_DATE_OLD` /
  `_TEST_DATE_VERY_OLD` are today−14 / today−20 — so on any run in the first
  three weeks of a month, other tests' punches for the SAME employee land
  inside the credited month and the assertion is measuring more than its own
  fixture. Written on 2026-08-19 it passed (last month was July, the old dates
  were August); on 2026-09-01 it credited 35h against an expected 16 and read
  as an accrual bug. The test now clears that employee's rows for the whole
  credited month before writing its fixture. The general rule is the date-axis
  sibling of hazard (a): **a test that pins an amount derived from "the rows in
  a window" owes that window an isolation step**, because the shared fixture
  employee is written by dozens of other tests. It is also the sharpest
  argument for running the suite on the DEV instance — on a real roster those
  extra rows would be a real rep's real hours.
  **A MID-SHIFT full run races LIVE traffic for the
  ONE project ScriptLock — a lock timeout in a locked-endpoint test is
  ENVIRONMENTAL, not a regression (operator run, 2026-08-28 post-deploy).**
  Every mutating endpoint shares one `waitLock(15000)` lock (INV-01), and with
  real agents on the app a live punch/note write queuing ahead can push a
  test's wait past 15s — `punchAdjust_submitApproveWritesPunch` failed exactly
  this way ("Lock timeout: another process was holding the lock for too long")
  on a 2:13–2:32 PM CST run that took 18.7 min (the documented quiet-window
  figure is ~6), with ZERO commits touching that path since its last green
  run. The classification test: the verbatim lock-timeout message + no code
  change on the failing path = re-run, don't debug. The flip side is why the
  advice is a QUIET WINDOW rather than a retry loop: while the suite runs,
  LIVE punches queue behind TEST writes too — run `runAllTests` before the
  CST shift or in the ~6pm CT all-team quiet window (the INV-153 reasoning),
  and a retry-once in the test would only mask genuine deadlocks.
  **TWO OVERLAPPING `runAllTests` EXECUTIONS CORRUPT EACH OTHER AND LEAVE
  RESIDUE THAT OUTLIVES BOTH (operator 2026-09-04 — ▶ pressed twice).** The
  editor lets executions overlap, and the suite's fixtures assume exclusive
  ownership: the twin's `_clearTestState` deletes rows this run just wrote
  ("Those rows are out of bounds" from a bottom-up `deleteRow` walk whose
  snapshot is stale, "Request not found", "Note not found", an audit count
  that drops from 6 to 0 inside one test, KB/HR fixture rows vanishing
  mid-test) — 30 failures with ZERO code change. The shape that OUTLIVES the
  run: `test_adminEmails_subsetOfManagersEnforced` restores the property it
  read at its start, and the second run read the first run's TEMPORARY test
  address, so `ADMIN_EMAILS` was left at `do-not-send-india@example.invalid`
  — the next solo run then failed every admin-gated endpoint (`kbSaveItem`
  included, which surfaces only as "item created" false) and its own
  adminEmails test put the residue back. A twin stopped by hand or by the
  execution limit also skips `cleanupTestData`, so its `TEST_` rows are
  inherited by the next run. Three self-heals since: `setupTestEnvironment`
  DELETES an `ADMIN_EMAILS` holding only `@example.invalid` addresses (never
  a real one — and since 2026-09-11 it APPENDS the test manager to a REAL
  list for the run while `cleanupTestData` strips it back out, because the
  SAME ten failures fired on the operator's own narrowed Admin tier, which
  this self-heal correctly refused to undo; see the `ADMIN_EMAILS` operator
  entry), the two `selfDeletePunch` tests clear the manager's state
  instead of assuming it, and `_clearTestCallNotes` tops the fixture tab's
  grid back up to `_TEST_CN_MIN_GRID_ROWS` (deleteCallNote shrinks it one row
  per run; at two rows with row 1 frozen, deleting the only note is REFUSED by
  Sheets — `cn_deleteCallNote_basic` passed or failed by whether a neighbour
  had regrown the grid). The classification rule: a failure set spanning
  unrelated stores with no commit on any failing path = look for a second
  execution in the Executions panel, then re-run ALONE.
  **A GATE test must assert the shape its endpoint
  RETURNS (post-deploy 2026-08-25).** A READ gate returns a bare `{error}`
  (`getReferenceTree`, `searchReference`, `getTeamMetrics`,
  `searchInsurancePayors`…); a WRITE gate returns `{success:false, error}`
  (`kbRecordView`, `kbFlagItem`, `intakeSendPPD`). `_assertFailure` requires
  `success === false`, so pointing it at a read FAILS AGAINST A CORRECT
  REJECTION — which is exactly how `insurance_search_requiresEmployee`
  reported red on its first live run, with `{"error":"Not authorized."}`
  printed as the "failure". Assert `r.error` for a read. Now pinned by the
  derived GATE-SHAPE tripwire, which resolves each
  `_assertFailure(<var>, 'Not authorized')` back to the endpoint that test
  called through `_asUser` — its first, coarser form flagged every endpoint
  called anywhere in the body and false-alarmed on a sibling read the same
  test asserts correctly, so it links the asserted VARIABLE to its call (a
  pin that nags on correct code is the INV-186 class).
  **And it must assert the right TIER (post-deploy 2026-08-25, same day).**
  The omnibus `test_managerGates_rejectNonManager` picks its expected message
  from a hand-maintained `ADMIN_GATED` map, so an endpoint added to the case
  list but not to that map is asserted against `'Manager access'` and fails on
  a CORRECT admin rejection — how `getKbDataTables` reported red hours after
  the shape sibling above. Note the reporting shape: `_assertContains` throws,
  so the forEach stops at the FIRST mismatch and the single reported failure
  was masking three (`kbImportDataTable` and `kbIngestFile` too). Pinned by the
  derived GATE-TIER tripwire, which links every omnibus case to the tier its
  endpoint actually enforces in `Code.js` and fails in BOTH directions — an
  admin endpoint missing from the map, and a manager endpoint listed in it. The
  same hand-list-falls-behind class as INV-171, one level down. **Mid-body skips
  are honest (cycle-8 M-14):** a test whose fixture/optional config is
  unavailable calls `_skipTest(reason)` — recorded as SKIP, never PASS
  (13 sites used to `_assertTrue(true, '…skipped')`, inflating the
  pass count and hiding fixture rot). The S1.1 ADP-tz tripwire is the
  deliberate exception: an unreachable ADP spreadsheet FAILS it (a
  broken deployment is not a skippable precondition). Expect SKIP rows
  in `runAllTests` output wherever fixtures aren't provisioned.
  **KB tests run against a fixture too (cycle-10 M-9):** `_withTestKb_`
  redirects `getKbSS_` at a `TEST_KB_SS_ID` fixture spreadsheet (created
  lazily via `createPinnedSpreadsheet_`; the shared tree cache is
  invalidated on entry AND exit since `KB_CACHE_KEY` isn't store-keyed).
  Before this, every full run mutated the LIVE KB store and appended
  permanent rows to the append-only `KbRevisions` tab. `cleanupTestData`
  backstop-sweeps `TEST_`-titled KB + KbRevisions rows (live + fixture)
  and the HR fixture's `Coaching`/`EmpDocTemplates` tabs; the HR fixture
  is factory-pinned (tz+locale) like the CN fixture. Since cycle 11 (M-3)
  `test_training_quizFlow` ALSO runs against the fixture (`_withTestKb_`),
  and `cleanupTestData` sweeps the Quizzes tab (live, `TEST_`-titled) plus
  the fixture's Quizzes/QuizAttempts — the live Quizzes tab was the one
  training tab with no backstop, so a timeout-killed run used to orphan
  `TEST_TRAINING_QUIZ` into the real manager quiz list permanently.
  **The public-form tests' witness rows have their own sweep key (cycle-11
  M-2):** `submitFormByToken` writes `FormSubmissionReceived` with the
  synthetic actor `EXTERNAL` (INV-113), which the `TEST_` prefix can never
  match — the tests' reserved recipient domain `example.invalid`
  (production-impossible TLD) is the cleanup key instead, applied to the
  AuditLog witness rows AND orphaned FormTokens/FormSubmissions rows.
- <a id="pto-bucket-state-lives-in-the-employees-sheet"></a>**PTO bucket state lives in the Employees sheet** (columns
  I/J = AnnualLeaveBalance / SickLeaveBalance; column K =
  PtoEnabled per-employee toggle). Time-off rows in
  TimeOffRequests don't carry balance — they trigger balance
  updates on approve/revert transitions.
  **AMENDED (cycle 23 TC-04, 2026-10-02): a time-off row records what its
  approval took.** The row still carries no balance, but a trailing `Deducted`
  cell now says what the approval moved (`annual:1`, `sick:0.5`, `none`), so
  un-approving restores exactly that instead of inferring it from the type —
  which over-credited any request approved while tracking or the rep's PTO was
  off. Rejected: re-deriving "was tracking on at approval time" from the
  AuditLog (a bounded tail, g152) and refusing to restore legacy rows (blank
  cells keep the by-type rule; guessing "none" would under-credit every
  legitimate pre-deploy deduction).
- <a id="per-employee-pto-opt-out-via-emp-pto-enabled-column"></a>**Per-employee PTO opt-out via `EMP.PTO_ENABLED` column.**
  An employee who earns no paid leave gets `FALSE` in column K; their UI
  hides the PTO ring and balance line entirely, and `adjustLeaveBalance_`
  refuses to move their balance. Single codebase serves both paid and
  unpaid populations without forks. **The PH team is NOT such a population
  — operator 2026-08-19: they ACCRUE, so their column K is `TRUE` and their
  column Q carries a rate.** This document named them as the canonical
  `FALSE` example for months, and the two facts are load-bearing together:
  `creditMonthlyPtoAccruals` skips a `FALSE` rep, so if the example had been
  true the accrual feature would have credited nobody. Check column K before
  concluding a population does not accrue.
- <a id="the-accrual-credit-is-idempotent-on-hours-paid-not-on-months"></a>**The accrual credit is idempotent on HOURS PAID, not on months processed — and the ledger is the audit row (operator 2026-09-15).**
  The column-R stamp is what makes a DAILY credit of a MONTHLY entitlement safe:
  a re-run owes nothing, and a missed run catches up. But it also froze each
  month's valuation at the instant of the first run after the 1st — and the
  Timesheet is not final then. A missing-punch adjustment approved on the 3rd, a
  manager day edit, a direct Sheet edit (which this project supports by design)
  all landed afterwards and were lost with no error and no retry. It fired: all
  three PH reps credited ZERO for 2026-08 on days closed by approvals days
  later. See the gotcha for the general rule about idempotency keys.

  **The reconciliation.** Every run re-values a trailing window of completed
  months (`PTO_ACCRUAL_RECONCILE_MONTHS`, 3) and credits the DIFFERENCE in days,
  so the running total always equals `days(total hours)` and a re-run credits
  nothing. Late data heals itself on the next nightly pass, with an audit row
  that names itself a top-up and says what changed.

  **The ledger is the `PtoAccrualCredit` audit rows themselves**, not a new tab.
  They already record the hours and the month-set; the log is append-only and
  never purged; a second store is a second thing that can disagree with the
  first. Two costs, both paid explicitly: the note format became a CONTRACT, so
  the builders and `parseAccrualLedger_` are a mirror pair with a round-trip pin
  (the pin caught a real defect on its first run — the parser read capture group
  2 of a one-group regex); and the row became load-bearing, so all three accrual
  writes moved from `writeAuditLog_` to `writeWitnessAuditLog_`, because a
  dropped row reads as "never credited" and would re-credit the whole month.

  **Three properties that generalise to any reconciliation.** UPWARD ONLY — a
  month that now reads FEWER hours than were credited is a reported shortfall,
  never a claw-back; a script does not quietly take PTO off a balance, and a
  deleted punch needs a person. FAIL CLOSED — a month-set outside the window,
  hours that will not compute, or a ledger read that never reached past the
  window are reported and skipped, because "cannot read what was credited" must
  not collapse into "nothing was credited". And ONE READ — the window rides the
  resolver's existing range rather than opening a second full-sheet read inside
  the ScriptLock (the C17-9 rule), while the ledger reads a bounded tail of the
  AuditLog and says so when the tail was not long enough.

  A casualty worth recording: pass 3's range-wide fast path (`if
  (p.months.length === 1) use rec.hours`) is gone. It was correct only while the
  range WAS the single owed month, and the window widened it — a shortcut that
  is right until an unrelated parameter changes is a defect on a schedule.

  **Not chosen: a grace period.** Delaying the credit to the 5th moves the cliff
  rather than removing it — an approval on the 6th is still lost, data corrected
  months later is still lost, and every legitimate credit is delayed for a rare
  case. The top-up subsumes it.

  **Batch 4 (2026-09-18, F-19): the ledger row is PER MONTH.** A catch-up
  credit (a first credit, a re-enabled rep) covered several months in ONE row
  keyed `2026-06,2026-07`, and the reconcile pass — which values months INSIDE
  its 3-month window — reported that key as unreconcilable every day for months
  once one member aged out. Now `accrualMonthRows_` turns one plan into one
  plan-shaped entry per month, the unchanged note builders write a single-month
  `months=`, and the ledger's keys are per month by construction. The rep's
  earned total is the SUM of the per-month roundings (`accrualEarnedByMonth_`)
  rather than a once-rounded total — they differ by ≤0.01 day per extra month,
  and the ledger must add up to the balance moved; the preview shares the sum,
  so it cannot promise a different amount than the job lands. A legacy
  multi-month key (none is expected in production) names itself when skipped.
  F-46 in the same batch made the reconcile stamp honest on EVERY path: the
  early returns (tracking off, no accruing reps) rewrite it to an empty pass
  with a `reason` and clear the job's error, so a stale shortfall stops
  alarming after the toggle.

- <a id="the-accrual-dry-run-shares-the-one-resolver-and-writes-nothin"></a>**The accrual dry run shares the ONE resolver and writes nothing (`previewPtoAccruals`, operator 2026-09-14).**
  `creditMonthlyPtoAccruals` runs unattended at 18:00 manager-tz, credits real
  leave balances, and advances a stamp that closes the month against retry. Its
  audit row is the only window into it, and that window is *after the fact* —
  when a live `2026-09-01` run recorded a rep at zero hours, the operator could
  neither tell WHY nor get the month back without hand-editing column R.
  `previewPtoAccruals` is the before-the-fact answer: manager-gated, read-only,
  and reporting per rep the months owed, the hours the Timesheet actually
  yields, the days NOT counted and why, and the credit that would land.

  **Two properties make it worth trusting, and both are pinned rather than
  intended.** First, it is not a second implementation: the decision half of
  the credit was extracted into `planPtoAccrualRun_`, which both functions call
  and neither duplicates — the g59 rule (a DRAFT preview goes through the ONE
  resolver) applied to payroll, because a preview that re-derives the plan
  reassures the operator about arithmetic nobody runs and drifts from the real
  job on the first policy change. Second, it writes nothing: no `setValue`, no
  `adjustLeaveBalance_`, no `writeAuditLog_`, in the preview OR the resolver,
  asserted directly on both bodies. "Nothing was written" is a claim an operator
  acts on, so it is checked, not asserted in a comment.

  Two deliberate differences from the credit. It takes NO ScriptLock — a
  diagnostic that queues behind (and ahead of) live punches costs more than it
  is worth, and the trade is that a preview taken mid-run can read half-applied
  state, which is why the job remains the record. And it does not short-circuit
  on the `enablePtoTracking` flag the way the credit does: "nothing will happen,
  and here is the switch that is off" is the more useful answer to an operator
  asking why nothing happened, so the flag is reported instead.

  Run it from the Apps Script editor (the formatted summary lands in the
  execution log via `text`); the structured `reps` array is there for a future
  manager surface, which is deliberately NOT built yet — the editor is where
  this question gets asked today.

  **INSPECT MODE — `previewPtoAccruals('2026-08')` (2026-09-15).** The first
  live run found the gap in the paragraph above: all three accruing reps were
  stamped through 2026-08, so the preview reported "nothing owed" for every one
  of them. That is TRUE and useless — the column-R stamp closes a month
  permanently, so the month an operator most wants to look at is precisely the
  one an owed-months report cannot see. A forward-looking tool answering a
  backward-looking question.

  Inspect mode reports what ONE completed month is worth on the Timesheet as it
  reads NOW, ignoring the stamp. It rides the same resolver (a third parameter
  replaces the owed-month list and changes nothing else — same inclusion
  predicate, same rate parse, same per-row PTO gate), so an inspection sees
  exactly the population a credit would.

  **Ignoring the stamp is the point, so the report says it is doing that.** The
  header names the month and states column R was ignored; every rep whose stamp
  already settles that month is marked SETTLED with the remedy on the same line;
  the total is phrased as a valuation ("Total 2026-08 is WORTH"), and the
  "re-run creditMonthlyPtoAccruals to apply" line is deliberately absent. Hours
  that are worth something and will never be paid must not read as a pending
  credit — the honest-failure family pointed the other way: not a degraded read
  rendering as data, but a hypothetical rendering as a commitment.

  **The editor cannot pass an argument, so the inspect form needs an entry
  point** (`previewPtoAccrualsLastMonth`, 2026-09-15). The Apps Script ▶ Run
  button invokes the selected function with none, so `previewPtoAccruals('…')`
  is unreachable from the one place an operator runs it — the feature shipped
  in a form nobody could invoke, which is the same defect class as an unusable
  preview, one layer out. The wrapper takes the PREVIOUS completed month
  because that is the question that recurs; an older month still needs a
  scratch function, which is fine for a rare case. Its month is DERIVED from
  `accrualMonthsToCredit_('', nowYm).newStamp` — the seed path already means
  "the last complete month", year boundary included — rather than composed,
  because a second piece of month arithmetic is a second definition of the
  accrual period. It carries its own INV-44 gate rather than inheriting one:
  the refusal should name what the caller actually invoked.

  Both guards REFUSE rather than degrade, and the guard is a PURE helper
  (`accrualInspectMonthError_`) for a reason worth recording: written inline
  first, its pin asserted only that the error message appeared in the source,
  and a bite-check that deleted the `if` around it left the harness green. A
  guard a pin cannot RUN is a guard nobody has checked.
- <a id="self-undo-vs-adjust-split"></a>**Self-undo vs. Adjust split.** Live mistakes within 5 minutes
  go through `selfDeletePunch` (audit row, no Manager
  involvement). Anything older now goes through the **adjustment-request
  flow (#4a)** — the employee Adjust modal batches one or more requested
  corrections and submits them via `submitPunchAdjustRequests` (no punch
  is written); a manager approves from the dashboard, which writes the
  `ADJ-*` punch via `writeAdjustPunchForEmployee_`. The immediate
  employee-writes-`ADJ-` path is gated behind the `employeeImmediateAdjust`
  feature flag (default off): when ON, the Adjust modal also shows an
  "Apply now" button that uses the legacy `recordPunch(custom)` path for an
  immediate single fix — server-enforced by the same flag (a non-manager is
  rejected with a "submit a request" message when it's off), so hiding the
  button can't be bypassed. The intent: keep the audit trail honest while
  putting older corrections under manager review by default.
- <a id="resuming-a-closed-day-converts-the-clock-out-into-a-break-it"></a>**Resuming a closed day CONVERTS the clock-out into a break — it never
  deletes it (B3, operator 2026-09-01).** A rep whose day shows "Shift complete
  for today" and who is working again — asked to stay late, called back, or
  clocked out by mistake — had no path at all except asking a manager to edit
  the sheet. **The obvious implementation is the wrong one:** removing the
  ClockOut so the day reopens silently PAYS the rep for every hour between
  clocking out and coming back. That is harmless for a mistaken clock-out
  resumed a minute later and a payroll error for the case the operator actually
  described (finished, went home, was asked to come back), and nothing on screen
  would show the difference. So approval CONVERTS: the ClockOut row keeps its
  TIME and becomes an `ADJ-LunchOut`, and an `ADJ-LunchIn` is written at the
  requested resume time. The away gap is a break, which is unpaid — the truth in
  both cases, exact to the minute in both, and needing NO new arithmetic,
  because `calcHours_` deducts every break pair since the 2026-09-01 multi-break
  round (INV-176). It is only expressible at all because of that round; before
  it, a second pair was silently discarded. Details worth keeping:
  it rides the ORDINARY approval queue (the operator's rule — no employee
  self-adjust without approval), so nothing changes until a manager says so;
  `PunchAdjustRequests` gained a TRAILING **`Action`** column (`''`/`set` =
  the ordinary punch write, `resume` = this — the header self-heals, and all
  four readers normalize at their one read, the DR.STATUS/INV-183 discipline);
  the clock-out's existence and the resume time's ordering are validated at
  SUBMIT **and re-validated at APPROVAL**, because the day can be edited while
  the request waits and converting a clock-out that is gone would leave an
  unpaired LunchIn that `breakPairs_` correctly drops — silently costing the rep
  the whole reopening; a refused resume returns `{success:false}` rather than
  marking the request Approved. **Every surface states the EFFECT rather than
  naming the punch it consumes** — the rep's confirm ("your 5:00 PM clock-out
  becomes a break that ends now, so the time you were away is unpaid"), the
  pending chip ("Resume shift · back at 19:00", never "Clock Out 19:00"), the
  manager queue row ("clock-out becomes a break — the gap is unpaid"), and the
  decision email. The button renders only when there IS a clock-out to convert
  and no resume is already pending. **A genuine SECOND SHIFT (a distinct
  clock-in/clock-out pair on one date) is still NOT supported** —
  `getNextActions_` collapses it and both repair paths treat a repeated clock
  punch as damage; this is deliberately the resume of ONE shift, not a
  multi-shift model. Verify: the three Workstream-B pins, the three DOM tests,
  and `test_punchAdjust_resumeConvertsClockOut`.
  **AMENDED (cycle 22 T3, 2026-09-23): the FINISH rides the resume request,
  and a past-day resume with no finish is refused.** Converting the clock-out
  leaves the day OPEN from the resume time. That is right while the rep is
  still working today, since they clock out live. For a resume approved AFTER
  its day has ended, though, the day stayed incomplete forever: the rep's
  real finish had been filed as an Adjust → Clock Out, and the duplicate
  guard refused it because a clock-out request was already pending (the
  resume, which targets the ClockOut). Two separate requests would also make
  approval ORDER matter. So a Clock Out filed for a day whose resume is
  pending now ATTACHES to that request as its finish.
  `PunchAdjustRequests` gains a trailing self-healing **`EndTime`** column,
  read through `parEndTime_`, which returns '' for absent, blank, short-row or
  junk. A finish at or before the resume time is refused by name. At approval,
  `resumeShiftForEmployee_` refuses a past-day resume with no finish BEFORE
  any write and names the way out. Otherwise it converts, then writes the
  finish as the day's new Clock Out. A same-day resume with no finish is
  unchanged. Every surface says which case applies: the manager card ("back at
  19:00 · finished 21:15" or "no finish filed yet"), the rep's pending chip
  (never naming the consumed Clock Out), the Adjust toast and the decision
  email. Verify: the T3 Node/DOM pins and the rewritten
  `test_punchAdjust_resumeConvertsClockOut` (refuse → attach → approve → an
  11 h complete day).
- <a id="punch-adjustment-requests-are-a-timeoffrequests-style-queue"></a>**Punch-adjustment requests are a TimeOffRequests-style queue (#4a).**
  `PunchAdjustRequests` sheet tab (auto-created), enum `PAR`, keyed by a
  UUID `ReqId`. `submitPunchAdjustRequests(requests[])` is caller-scoped,
  locked, and **atomic** — it validates every entry with the same guards as
  `recordPunch`'s adjustment path (date/time shape, known punch type, future
  reject, `ADJUST_WINDOW_DAYS`, reason beyond `OLD_ADJUST_ALERT_DAYS`) and
  rejects the whole batch if any fails, writing `Pending` rows only on full
  success. `managerGetPendingAdjustments` (manager-gated queue) +
  `updatePunchAdjustStatus(reqId, 'Approved'|'Denied')` (manager-gated,
  locked, transition-guarded to Pending only). Approve calls
  `writeAdjustPunchForEmployee_`, which touches ONLY that one punch type
  (find-existing-for-date → update, else append) + the personal-sheet
  mirror — it must NOT reuse `managerSaveDay` (a full-day reconcile that
  would delete other punch types). See INV-106/107.
  **THE FEEDBACK LOOP AROUND IT (operator 2026-08-31 — three gaps, one
  report).** A rep forgot to clock in, requested a same-day fix, the manager
  approved it, and their dashboard still offered **Clock In**. The SERVER was
  right the whole time — an approved `ADJ-ClockIn` is a real punch, so
  `getTodayPunches_` includes it (`normalizeType_` strips the prefix) and
  `getNextActions_` returns Lunch Out / Clock Out. Nothing ASKED it: the
  three gaps were (a) the Clock view reconciled only on view-enter,
  focus/visibilitychange and day rollover, so an agent on a focused Dashboard
  never re-fetched; (b) a submitted request was visible ONLY inside the Adjust
  modal, so the rep saw a bare punch button and the natural move was to punch
  again "to be safe" (not destructive — the approval UPDATES the existing row
  — but nobody was told that); (c) **`updatePunchAdjustStatus` notified
  NOBODY** — adjustments were the one request type with no email, and a DENIAL
  was indistinguishable from an approval that had not propagated. Fixed as:
  **`clkPeriodicReconcile_`** (throttled `CLK_RECONCILE_MS`=3min, riding the
  EXISTING 1Hz tick per INV-190's cost rule — no second interval — gated to
  the Clock view being open AND visible, so nothing polls from Call Notes or a
  background tab; `clkRefreshState_` stamps the window on EVERY refresh so
  enter/focus/rollover all postpone it and an in-flight refresh is never
  re-queued); **`empPendingAdjustments_`** on `getEmployeeState` (today-scoped,
  RANGE-bounded like `empIsOffToday_`, NEVER provisions the tab — this is the
  app's hottest endpoint — status normalized at the one read, failing toward
  `[]` = the pre-fix behaviour) rendered by **`clkPendingAdjustHtml_`** as an
  info chip ABOVE the punch buttons (`role="status"`; renders NOTHING when the
  list is empty or the field absent, so an older server is unchanged); and
  **`notifyEmployeeOfAdjustDecision_`** on BOTH outcomes, deferred past
  `releaseLock` via the `notifyAfter` closure (M-7) and best-effort (INV-14).
  Scope note for the general question this raised: **time-off decisions have
  always emailed** (`notifyEmployeeOfDecision_`), and coaching / EmpDocs /
  training assignment all notify — punch adjustments were the ONLY hole, so
  this closes the set rather than starting a notification subsystem.
  **WORKSTREAM B (operator 2026-09-01) closed the other three gaps in the same
  loop.** (B1) The shift-complete state's Adjust button now PREFILLS the punch
  type: that state is derived from a trailing ClockOut, so the punch a rep is
  there to add is a ClockIn, and `openAdjustModal(prefillDate, prefillType)`
  validates the type against the select's OWN options (the prefillDate
  precedent) after RESETTING it — a `<select>` keeps its last value, and every
  other field in that modal is cleared on open, so a stale prefill would leak
  into an unrelated visit. (B2) `submitPunchAdjustRequests` notified NOBODY: it
  wrote its Pending rows, audited, and returned, while the queue lives inside
  the manager dashboard — so a request was seen only if a manager happened to
  look, and the rep waited believing it was with their manager.
  `notifyManagersOfAdjustRequests_` is branded, PHI-free, best-effort (INV-14)
  and deferred past `releaseLock` (M-7). (B3) **The RESUME path** — see its own
  Key Design Decision below.

  **AMENDED (cycle 23 TC-02, 2026-10-02):** a BREAK request carries its intent
  in a trailing `BreakTarget` column — see "A break adjustment says which break it
  means".
  **AMENDED (cycle 23 TC-05, 2026-10-02):** a rep's own clock adjustment is
  checked for a plausible shift (an equal pair, or longer than 16 hours, is
  refused) at Apply now, at submit and again at approval, where the queue row
  stays Pending — see g127. Refusing every Clock Out earlier than Clock In was
  rejected: the overnight wrap is deliberate (g127) and needs an operator
  decision to change.

- <a id="normalizetime-as-the-universal-read-shim"></a>**`normalizeTime_` as the universal read shim.** Because Sheets
  auto-coerces time strings to Dates on read, every read of
  `row[ADP.TIME]` goes through `normalizeTime_`. New code must
  follow this pattern; raw `String(row[ADP.TIME])` is a bug.
- <a id="timezone-display-split"></a>**Timezone display split.** Each row in the manager dashboard
  shows the employee's last punch in BOTH the employee's local
  tz (e.g. IST/PHT) and the manager's tz (CST). All conversions
  go through `convertDateTime_`; abbreviations come from
  `TZ_ABBR` with passthrough for unknown zones.
- <a id="secrets-via-script-properties"></a>**Secrets via Script Properties.** `ADP_SS_ID`, `MANAGER_EMAILS`,
  `CN_DEPARTMENT_EMAILS`, `CN_STATE_TAX_RATES`, and
  `CN_UPDATE_SUGGESTIONS` are read from Script Properties first (set
  in Apps Script editor → Project Settings → Script Properties, or
  via the Admin tab for the latter three), falling back to the
  placeholders in CONFIG. This lets the repo stay clean of real
  values without manual scrubbing on every `clasp pull`, since
  Script Properties live on the deployed project and are never
  touched by clasp.
- <a id="web-app-runs-as-the-deployer-open-to-anyone-anonymous"></a>**Web app runs as the deployer, open to ANYONE_ANONYMOUS.**
  `web-app/appsscript.json` declares `webapp.executeAs:
  "USER_DEPLOYING"` and `webapp.access: "ANYONE_ANONYMOUS"`.
  The deployer's account is therefore the one that grants OAuth
  consent for every Sheet open (ADP roster + per-rep call-notes
  Sheets), every `MailApp.sendEmail`, and the `UrlFetchApp` calls
  used by the automated export and form PDF downloads. That
  account must have edit access to the ADP spreadsheet AND to
  every per-rep call-notes Sheet — redeploying as a different
  account silently fails until those Sheets are reshared.
  `ANYONE_ANONYMOUS` is required for the external fillable-forms
  feature (the `?form=<token>` route). `doGet()` renders an
  "Access Restricted" page only for a visitor it can positively
  identify as external — a non-empty Google login email that is
  neither `@umsupply.com` nor a registered employee. This is
  fail-open by design: anonymous / empty-email visitors (the
  `executeAs:USER_DEPLOYING` + `ANYONE_ANONYMOUS` "unreliable email"
  case) and registered non-`@umsupply.com` contractor logins still
  receive the inert shell. The load-bearing protection is therefore
  per-endpoint: all `google.script.run` endpoints still require
  `getEmployeeInfo_()` (returns null for non-employees), so the
  internal API surface is inaccessible to external visitors
  regardless of whether they reach the shell. The only public
  endpoints are `getFormByToken` and `submitFormByToken`, which
  validate via UUID token.
  **No page may be framed by another site (cycle 22 S8, operator
  2026-09-25).** Nothing embeds the app, so `doGet` (the shell and the
  restricted page) and `serveExternalForm_` set `XFrameOptionsMode.DEFAULT`
  (`X-Frame-Options: SAMEORIGIN`) instead of `ALLOWALL`. The public form needs
  it most: a page that takes a consent and a signature must not be framable
  by another site (clickjacking). Embedding the app somewhere later means
  changing these three calls on purpose, not working around them.
  **AMENDED (cycle 23 CORE-05, 2026-10-02):** the shell's outsider page tests
  the visitor against `CONFIG.ORG_EMAIL_DOMAINS` (universalmedsupply.com and
  umsupply.com) through `isOrgEmail_`, an exact domain match. It tested
  `@umsupply.com` alone while the Workspace domain is universalmedsupply.com.
  The carve-out is still defence in depth — every endpoint gates on the roster.

- <a id="design-tokens-are-the-single-source-of-truth-for-color-typog"></a>**Design tokens are the single source of truth for color,
  typography, radii, shadows, and motion.** All declared in
  `web-app/styles_design_tokens.html` and consumed via CSS
  variables (`var(--paper)`, `var(--ink)`, `var(--accent)`,
  `var(--mono)`, etc.). Hardcoded hex/rgba is reserved for the
  canonical token declarations inside that file; outside it the
  only acceptable "raw" colors are `rgba(0,0,0,X)` for
  invariant-across-modes scrims and overlays. Six derived semantic
  aliases (`--border-strong`, `--success-deep`, `--warning-deep`,
  `--danger-deep`, `--info-deep`, `--selection-bg` — the text-selection
  highlight, deliberately STRONGER than `--accent-soft`, which was
  invisible against field backgrounds) are also declared in the partial
  because they appear too often to be worth repeating the
  underlying `color-mix(in oklch, …)` everywhere. Fallback hex
  values are declared first; `@supports (color: color-mix(...))`
  overrides with the dynamic `color-mix` versions for modern
  browsers — pre-2023 browsers get the static approximations.
  **Contrast rule (batch I):** `--muted-2` is the SECONDARY-TEXT tone and
  must stay WCAG-AA (≥4.5:1) on every surface in both modes (light
  `#5f6878`, dark `#7b8496` — a run.js tripwire computes the ratios from
  this file and fails CI on a regression — over the surfaces it lists: a TINT drawn on a surface, such as the handbook chapter banner, is not one, and there `--muted-2` measured 4.497:1 and the banner's text takes `--muted`, 26post R5 + R12); `--muted-3` is DECORATION-ONLY
  (borders, chevrons, dashes) — never body text. **Type scale (batch J):**
  `--text-xs/sm/base/lg/xl` — adopt for NEW rules; existing sizes migrate
  opportunistically. `--radius-pill` (999px) is the pill idiom's token.
  **Register rule (batch J):** the mono-uppercase micro-label treatment is
  reserved for kickers, chips, and table headers; secondary labels
  (`.card-label`, CN field labels, `.cn-stat-lbl`, rail-card headings) are
  sentence-case `var(--ui)`.
- <a id="colour-palettes-are-a-second-attribute-overlay-orthogonal-to"></a>**Colour palettes are a SECOND attribute overlay, orthogonal to light/dark
  (operator 2026-08-12).** `data-palette` on `<html>` (+ `body`), set
  synchronously in the `<head>` from `localStorage.umsTheme` by the same
  no-flash bootstrap that applies `data-mode`. Five options — **Console**
  (default), **Sand** (warm paper, green accent), **Sage** (soft green paper,
  muted sage-green accent), **Plum** (mauve paper, violet accent), **Teal**
  (cool paper, teal accent) — **each with its OWN dark block**, not a shared
  one: a palette is a light block plus a dark block, so dark mode is re-tinted
  per palette too (Sage dark paper `#060f08` vs Console's `#0a0d14`). Picked
  from a swatch row
  in the sidebar + mobile header (`setTimeClockPalette`, reflected by
  `syncPaletteToggleState`). Console declares NO stylesheet block and stores
  NOTHING, so an unknown/corrupt value degrades to the shipped look.
  **TWO RULES make this safe, and both are pinned:**
  (1) **A palette may redefine ONLY the neutrals and the accent family — never
  `--good` / `--warn` / `--destructive` / `--info` or anything derived from
  them.** Those carry MEANING (green = resolved, amber = at risk, red =
  overdue), and a theme that restates a verdict in another hue would make every
  status chip in the app mean something different per user. In Console the
  accent happens to equal `--good`; in the others they differ, which the
  codebase already tolerates (the CN flag-stripe pin exists precisely because
  name-distinctness could not catch the `--accent`==`--good` alias).
  (2) **Every palette colour is a hue rotation at CONSTANT WCAG relative
  luminance.** The hexes were GENERATED by binary-searching OKLab L until each
  matched its Console counterpart exactly, so every contrast ratio the app was
  measured at is preserved BY CONSTRUCTION — `--muted-2` stays AA on every
  surface and `--ink` keeps its 18.1:1. Light `--paper-card` stays `#ffffff`
  because white is the only colour at luminance 1.0. **This is also why "a
  LIGHT green accent" is not on the table:** the accent is a button fill under
  white text, so raising its luminance would fail contrast outright — Sage gets
  its character from the paper tint and a DESATURATED accent (chroma 0.070 vs
  Console's 0.132) at the same luminance. The AA tripwire measures
  every block anyway; the construction is why it passes, not a substitute for
  measuring. **Specificity is load-bearing:** a bare `:root[data-palette="x"]`
  is (0,2,0) — the SAME as `:root[data-mode="dark"]` — so for a dark-mode user
  the winner would be decided by source order (the V-2/V-3 trap). Palette
  blocks are written `:root[data-palette="x"]:not([data-mode="dark"])` and
  `:root[data-palette="x"][data-mode="dark"]`, both (0,3,0), verified by
  MEASUREMENT in Chromium. **The picker swatch is a split disc** (paper on one
  half, accent on the other) because Sand differs from Console only in the
  paper — an accent-ring swatch made them indistinguishable at 14px, measured.
  Its colours come from `--pal-<key>-paper` / `--pal-<key>-accent`, declared in
  the token partial beside the blocks and PINNED equal to them (the first
  hand-typed swatch block had already drifted when it was written).
  **Emails do NOT follow a palette** — `CN_EMAIL_PALETTE` is hand-resolved hex
  with no user context, and a per-browser preference cannot reach a message
  that has already been sent. Adding a palette = one light block + one dark
  block in the token partial, one entry in `PALETTES` (script_core) and
  `PALETTE_KEYS` (index.html); the tripwires derive the rest.
- <a id="dark-mode-is-an-attribute-overlay-not-a-separate-stylesheet"></a>**Dark mode is an attribute overlay, not a separate stylesheet.**
  A bootstrap script in `index.html` reads
  `localStorage.umsTimeClockMode` (or falls back to
  `prefers-color-scheme` on first visit) and sets
  `data-mode="dark"` on `documentElement` synchronously in `<head>`
  so the first paint already reflects the persisted mode — no
  light-mode flash on dark-mode reloads. The dark-mode block in
  the tokens partial flips `--paper` / `--paper-2` / `--paper-card`
  / `--ink` / `--muted` / `--line` and the `*-soft` variants;
  semantic accents, geometry, and motion stay the same.
  `window.setTimeClockMode('light' | 'dark' | null)` is the
  programmatic flipper — bound to the sidebar / mobile-header
  sun/moon toggle and also exposed globally for debugging
  (`null` clears the stored preference so OS preference takes
  over again).
- <a id="chrome-icons-are-svg-via-icon-name-size-from-script-icons-ht"></a>**Chrome icons are SVG via `icon(name, size)` from
  `script_icons.html`, never emoji.** Every nav button, action
  tile, status pill, table action, and toast variant pulls its
  glyph from the ~30-icon library; SVGs use `stroke="currentColor"`
  so tone inheritance and dark-mode flips work automatically.
  Emoji remain only inside the legacy-prefix-strip safety regex
  inside `showToast()` — the prior carve-out for native `confirm()`
  strings is no longer relevant because `window.confirm` /
  `window.prompt` have been fully replaced by `uiConfirm` / `uiPrompt`
  (see the related Key Design Decision). Adding a new icon means
  appending one path-data entry to `ICONS` in `script_icons.html`;
  new callers should pass the icon name to `icon()` rather than
  inlining SVG markup.
- <a id="the-two-stage-0-partials-are-the-shared-foundation-for-futur"></a>**The two Stage-0 partials are the shared foundation for future
  tools in this repo.** A new tool dropped into
  `team-tools/<new-tool>/` can `include('styles_design_tokens')` +
  `include('script_icons')` (or copy the files in if the new tool
  is a separate clasp project that can't reach across directories)
  to inherit the Console-redesign warm-paper system, the dark-mode
  bootstrap-readiness, and the icon library. Tool-specific CSS
  layers on top in the new tool's own `styles.html` and consumes
  the canonical tokens directly — no per-tool color palette, no
  per-tool font declarations. The Console palette is the default —
  editorial green-as-primary (`--accent` green), separate `--info`
  blue for info-only surfaces; future palettes can be added in the
  tokens partial alongside it.
- <a id="compact-mode-is-a-shell-level-attribute-not-per-tool-css"></a>**Compact mode is a shell-level attribute, not per-tool CSS.**
  `?compact=1` (set by the pop-out button in `script_core.html`)
  toggles `data-compact="1"` on `documentElement`. Sidebar +
  mobile-nav + mobile-header all collapse via `:root[data-compact]`
  selectors in `styles.html`. Tool views are responsible for ensuring
  their layouts reflow at ~360px width. Per-class compact-mode tuning
  lives in the styles partial.
  **`.compact-header` is RETIRED (operator 2026-08-11).** Every tool used to
  render a slim in-view strip repeating the tool's own icon + name at the top
  of the pop-out — but the pop-out window's TITLE already says which tool it
  is, and the tab bar directly below already names the view, so the strip was
  ~44px of pure repetition at the top of the smallest window in the app. The
  operator's report was concrete: they had to scroll past it to shrink the
  window. The `cnCompactHeader_` helper, all twelve render sites (`cn`,
  `metrics` ×2, `kb`, `train` ×3, `intake`, `tc/manager`, `tc/timeoff`) and the
  CSS block are gone (INV-184 — a dead selector left behind is the next
  reader's false lead). One control was NOT dead and survives: the manager
  view's `#mgr-refresh` button, which now rides a bare right-aligned row.
  MEASURED at 480px compact: the Call Notes content bottom moved 772→728px and
  `cnPopoutFitToTemplate_` shrinks the launched window to match.
- <a id="pop-out-uses-a-per-tool-named-window-target"></a>**Pop-out uses a PER-TOOL named window target.** `popOutCurrentView()`
  calls `window.open(url, 'umsTeamToolsCompact_' + popoutToolKey_(currentView),
  ...)` where `popoutToolKey_` maps the active tab to its tool via
  `VIEW_TO_TOOL`. Keying the window name by TOOL means a Call Notes pop-out
  and a Time Clock pop-out can be open **at the same time** (each tool gets
  its own window), while a repeat click on the same tool's pop-out focuses
  that tool's existing window rather than spawning a duplicate. Geometry is
  likewise per-tool (`umsPopoutGeom_<tool>`), captured at boot from the
  `?tool=` the window was opened for, so internal navigation doesn't move a
  window's remembered size to another tool's key. Each pop-out is a full app
  instance (own iframe + ambient/clock pollers) — linear cost, negligible at
  the 2–3 windows a rep would realistically open.
- <a id="per-rep-call-notes-sheets-are-the-storage-substrate"></a>**Per-rep call-notes Sheets are the storage substrate.** Same
  pattern as the time-clock module's `EMP.SHEET_ID` (per-rep month
  Sheet) — each rep's notes live in a Sheet Robin owns, mapped via
  `EMP.CALL_NOTES_SHEET_ID`. Robin can pop the rep's Sheet open
  any time for retrospective; the script-as-Me has full access.
  No centralized call-log Sheet exists by design — per-rep isolation
  matches the legacy workflow Robin already maintains. Onboarding a new
  rep is one click (manager → Admin → Call Notes Enrollment →
  `provisionCallNotesSheet`, which `SpreadsheetApp.create`s the Sheet in
  the deployer's Drive and writes its ID into column L) — see the
  enrollment gotcha + INV-110.
- <a id="team-member-onboarding-is-an-admin-flow-operator-request-202"></a>**Team-member onboarding is an Admin flow (operator request 2026-08-07,
  pre-pilot).** Manage → Admin → Config → **Team Members** replaces the last
  manual onboarding step (hand-editing the payroll-adjacent Employees sheet).
  Three admin-gated endpoints (INV-136 tier): **`addEmployee(payload)`**
  (locked; validates INSIDE the lock against a fresh sheet read via the pure,
  Node-pinned `empValidateNewEmployee_` — unique email/ID/NAME (metrics +
  CDR matching are name-keyed), no `TEST_` IDs, tz shape, dept names against
  the configured list, `H:mm-H:mm`-only schedule (a bare `9-17` gets
  date-coerced), managerEmail ∈ MANAGER_EMAILS (fail-closed docs visibility),
  and a SECOND biweekly anchor rejected (INV-18) — then appends the 15-col
  row, invalidates the roster cache, audits `EmployeeAdd`, and optionally
  auto-provisions the Call Notes Sheet via `provisionCallNotesSheet` AFTER
  the lock releases (sequential re-acquire, never nested));
  **`offboardEmployee(repEmpId)`** (locked; since cycle 22 S7 it also removes the
  address from `MANAGER_EMAILS` / `ADMIN_EMAILS`, never a list's last entry, and
  records it in `OFFBOARDED_EMAILS` — g153; on the roster it clears ONLY the EMAIL cell — the
  INV-183 roster convention, name + history kept; self-offboard rejected;
  audits `EmployeeOffboard`); **`getOnboardingPanel()`** (read-only — per-rep
  readiness: enrolled / manager set+known / tz shape / CDR seen-in-7d with an
  alias suggestion from `cdrLikelyNameMismatches_` when the phone system
  spells the name differently; the CDR block is best-effort, INV-67 posture).
  PtoEnabled writes an EXPLICIT `TRUE`/`FALSE` (never blank). No cache-key
  bump (no `EMP` shape change, INV-28). **ONCE THE ROW IS APPENDED,
  `addEmployee` NEVER REPORTS FAILURE (operator report 2026-08-08 — INV-187
  applied to a WRITE).** Every step after `appendRow` used to sit under the
  one outer catch, so a throw in a FOLLOW-UP step returned a bare `{error}`
  while the roster row already existed; the admin saw "failed", retried, and
  hit `Employee ID already in use` for an ID nothing visibly owned. The
  reachable thrower is `provisionCallNotesSheet`, whose `waitLock` sits
  OUTSIDE its own try (a lock timeout throws rather than returning
  `{error}`) — it is now try//caught at the call site, the post-append
  bookkeeping is individually best-effort, and the outer catch returns
  `success:true` + a `provisionWarning` naming the follow-up failure when
  `appended` is set. The client mirrors it: the transport-failure toast says
  the employee MAY have been created, and a `_onboardSubmitting` flag blocks
  the double-click that queues two adds. **Conflict messages NAME the owning
  row** (`ctx.owners` → "used by Jane Doe (row 7)") and the ID message says
  IDs stay reserved after offboarding; the panel's offboarded line carries
  `{id, name}` so the reserved ID is visible somewhere in the UI. Pinned by
  the `empValidateNewEmployee_` behavioral + gate/lock/convention Node pins
  and the omnibus gate cases. **AN EMAIL-LESS ROW STILL RESERVES ITS ID, AND
  IS INVISIBLE IN EVERY IN-APP LIST (operator report 2026-08-08, second
  round).** `empRosterEmail_` excludes it (INV-183), so a HAND-STUBBED row
  (ID + name typed into the sheet, nothing else) blocked an add with an
  "already in use" error pointing at nothing the admin could see — the roster
  panel is not a substitute for column B. Two resolutions now: the conflict
  label SAYS the owning row has no login email and names both fixes (clear
  its ID, or fill in the email), and `getOnboardingPanel` splits email-less
  rows into **offboarded** (kept its roster data — `offboardEmployee` clears
  column A ONLY) vs **incomplete** (no timezone/pay cycle/balances → never
  onboarded), since the two resolve differently. NOTE the first diagnosis of
  this report was WRONG (a failed-add orphan was assumed); the shape of the
  row is what disproved it — no code path can write an ID with a blank
  column A, because `addEmployee` requires an email and always writes
  timezone + balances + PtoEnabled. **THE PANEL PAINTS FROM THE ROSTER ALONE
  (operator 2026-08-11 — "takes some time to load").** `getOnboardingPanel`
  used to compute CDR readiness inline, which meant the whole panel waited on
  a 7-day read of the CDR Report — the slowest call on the Admin tab and the
  only one touching a foreign spreadsheet — while everything else came off the
  5-min-cached roster. The CDR half is now `getOnboardingCdrReadiness` (same
  admin gate, same INV-67 best-effort posture): the client renders the roster
  panel, then patches each rep's `cdr` chip via `data-cdr-name` when the second
  read lands. **`cdr: {deferred:true}` on the panel is DISTINCT from
  `ok:false`** — deferred means "not read yet" (chip: "checking…"), ok:false
  means the read was attempted and failed (chip: "unknown", never "no calls" —
  INV-187). First render and the patch share ONE chip builder
  (`cnOnboardCdrChipHtml_`) so the two states cannot drift. **The readiness
  list is a COLUMN GRID** (`.cn-ob-grid`), not the prior wrapping chip row that
  put every rep's chips at a different x; the action column is
  `minmax(78px, auto)` because the caller's own row renders a "you" chip
  instead of an Offboard button and a bare `auto` track shifted that row's five
  readiness columns out of line. It stacks at ≤900px (the A2 rule).
- <a id="settings-live-behind-one-gear-in-a-flyout-panel-operator-202"></a>**Settings live behind ONE gear, in a flyout panel (operator 2026-08-13).**
  The three stacked sidebar rows (Theme / Palette / Alerts) consolidated into a
  gear button (sidebar + mobile header, both carrying `data-settings-toggle` —
  the INV-191 rule: writers key on the attribute that MEANS the thing) opening
  a fixed-position `.settings-panel` flyout. THE CONTROL MARKUP IS UNCHANGED
  (`data-theme-target` / `data-palette-target` / `data-remind`), so every
  reflector keeps working with zero edits. Three load-bearing details: the
  panel mounts at the SHELL ROOT, never inside the sidebar — the sidebar is
  `display:none` on mobile, where the header gear must still reach it; the
  panel's class sets `display:flex`, so it owes the
  `.settings-panel[hidden] { display: none; }` companion (the [hidden] gotcha
  — without it the panel ships permanently open); and its Esc handler is
  CAPTURE-phase with `stopPropagation`, so closing the flyout never also
  closes an overlay beneath it. Positioning is measured from whichever gear
  opened it (beside the sidebar gear, below the header gear, viewport-
  clamped). The old multi-row adjacency CSS (`.sb-theme + .sb-pal` etc.) is
  GONE with the rows it served (INV-184) — one settings row remains and
  `margin-top: auto` pins it to the sidebar bottom. MEASURED: the gear label
  needed 8px (not 10px) side padding to escape the "Setti…" ellipsis at the
  168px default sidebar — the INV-170 class.
- <a id="view-as-is-an-admin-only-session-only-client-only-preview-op"></a>**View-as is an ADMIN-ONLY, SESSION-ONLY, CLIENT-ONLY preview (operator
  2026-08-13).** A "View as" row in the settings flyout (Me / Manager /
  Spanish CSR / CSR) overrides the three role flags on `empState`
  (`viewAsFlags_`, pure + Node-pinned), re-renders the shell, and lands on the
  Dashboard — so an admin can see which tabs and controls each role gets
  before distributing the app. THE BOUNDARIES ARE THE DECISION: admin-only
  (`viewAsSet_` refuses unless the REAL captured flags say admin — and
  bypassing it from a console grants nothing, because every manager/admin
  endpoint still gates on the server-side identity); session-only (nothing is
  persisted — a refresh restores reality by construction); and UI-only (the
  server answers with the admin's REAL access, so surfaces whose CONTENT
  branches server-side still show the admin's data — it is a preview of
  CHROME, not an impersonation, and the banner says so). While active, a
  fixed-blue `.viewas-banner` (INV-166 — a banner that must be unmistakable
  takes fixed colors) names the role and carries the exit; the View-as row
  itself keys off the REAL role so the way back always renders. `empState` is
  REPLACED by background refreshes (the reminder ticker + three Clock paths),
  so every one of those sites calls `viewAsReapply_()` — without it the
  preview silently snapped back mid-session. Pinned by the view-as pins.
- <a id="the-slow-tabs-paint-last-good-instantly-and-refresh-behind-t"></a>**The slow tabs paint last-good INSTANTLY and refresh behind the pill
  (operator 2026-08-13 — "My Stats / Team Metrics / Spanish Inbox take a
  while").** Three parts. (a) The My Stats + Team Metrics loaders now paint
  from ANY same-key cached payload, not only a `viewCacheFresh_` one — the
  45s-TTL-gated paint re-showed the loader on almost every re-enter, which
  read as "slow" even when the data was seconds old; the key is the exact
  query (day/range), so an old payload is never the WRONG data, and the
  refetch always runs behind the "Refreshing…" pill. (b) The Spanish tab
  (THREE Gmail-scanning RPCs) seeds all three parts from its last complete
  round (keyed by the days window): the stats refresh swaps ONLY
  `#spanish-head`, and the list refresh paints the seeded lists first and
  keeps last-good on a failed half — so the painted content is never
  disturbed mid-read. (c) `getTeamMetrics` — the one UNCACHED heavy manager
  endpoint — gained the sibling endpoint result cache (`team_metrics_v2:
  <from>:<to>`, org-wide since every manager sees the same aggregate,
  `CDR_CACHE_TTL`, `_TEST_OVERRIDE_CDR_SS_ID` bypass), with the put gated on
  a CLEAN round (`!noteCountPartial && !transferMeta.error` — INV-129: a
  degraded aggregate is never pinned for the TTL; a deployment with no
  Transfer tab simply stays uncached). First-load-of-the-day on the Spanish
  tab is still Gmail-bound — that read is deliberately live (INV-31).
  **EXTENDED 2026-08-28 (#2/#3 — operator: "Training and Manage take longer
  to load", then "check Team Notes next"):** the same session-state SWR now
  covers Training (My + Team — the five-RPC fan-in paints from TRAIN_STATE),
  Manage Time (mgrData — the app's heaviest live read), and Team Notes' two
  queue fetches + the per-DATE Stats cache (cross-rep Sheet walks). Shared
  rules across all of them: state writes land BEFORE the render guard
  (nothing is lost to a deferred render), a background refresh never wipes
  in-progress interaction (`trainMgrFormDirty_` / `mgrSwrRenderBlocked_`;
  Team Notes caches only CLEAN rounds so a degraded round is never the
  instant paint — INV-129/187), a failed refresh keeps last-good via a warn
  toast (C17-5) while cold failures keep the error card, and
  first-load-of-session is unchanged. Per-Rep + Search stay fetch-on-demand
  by design. Pinned by the PERF + TN-SWR pins.
- <a id="pre-pilot-observability-round-operator-2026-08-13-i-want-to"></a>**Pre-pilot observability round (operator 2026-08-13 — "I want to know what
  is working, if any issues arise, and what parts of the web app are
  priorities").** Three parts, each riding an EXISTING posture rather than a
  new subsystem. (a) **Handled failures are now visible to the operator, not
  only to the rep:** `errorStateHtml_` — the single render path every
  A12/INV-175 failure site routes through — fires the INV-150 client-error
  beacon with source `errorState` before returning its markup, so "an RPC
  returned `{error}` and the rep saw a warn card" lands in the ClientErrors
  tab alongside uncaught exceptions. The beacon's session cap/dedupe/rate
  caps all still apply; the fire is try/catch'd so a beacon problem can never
  break the error card itself. (b) **Immediate notification is THRESHOLDED,
  not always-on:** `clientErrSpikeAlert_` (post-lock in `recordClientError` —
  M-7) emails managers ONE branded danger alert when ≥5 errors land within a
  rolling hour, 6h cooldown; `automationProblems_` entry (g) (≥10 errors in
  24h, off `clientErrorsSummary_`'s additive `last24h`) rides the shell
  health dot + daily failure digest. See the INV-150 amendment for the
  full contract — the original "a single benign quirk must not nag" rationale
  is preserved by the thresholds. (c) **Feature-usage telemetry answers "what
  parts are priorities":** `recordViewEnter(viewKey, mode)` (rep-callable,
  `getEmployeeInfo_`-gated, USER lock, appendRow into an auto-provisioned
  `ViewUsage` tab on the ADP sheet — the `kbRecordView`/ClientErrors posture:
  PHI-free rows of Timestamp/EmployeeId/View/Mode only, fire-and-forget,
  rate-capped `VIEW_USAGE_RATE_MAX_PER_HOUR`=120/rep). The client fires it
  from `showView` behind a 5-min per-view throttle (`recordViewUsage_`), and
  **View-as previews are excluded** (`VIEW_AS.active` skips the send — an
  admin browsing as a persona is not usage data). `getViewUsageStats()`
  (**admin-gated**, INV-136 — one of the admin-tier set; the generated
  block in the Cycle Workflow Config carries its size) tail-scans
  `VIEW_USAGE_SCAN_MAX`=8000 rows and aggregates via the pure, Node-pinned
  `viewUsageAggregate_(events, cut7, cut30)` → per-view 7d/30d counts +
  distinct reps + per-rep totals with top view; rendered as a **Feature
  usage** panel on Admin → Overview (`cnUsagePanelHtml_` — bar rows resolved
  to TOOLS-registry labels via `cnUsageViewLabel_` with a raw-key fallback,
  every string `esc()`'d, `truncated` surfaced, Open↗ deep-link to the tab,
  stacking at ≤700px per A2). Pinned by the five observability-round Node
  tests (all bite-checked) + the `getViewUsageStats` omnibus gate case.
  **BOOT TIMING rides the same row (operator 2026-09-04 — "can the app be
  warmed up before each shift?").** The answer to that question was NO in the
  form asked: a pre-shift trigger cannot reach the browser (the app has no
  background presence — the reminders reasoning), every boot read is keyed to
  the CALLER (`getEmployeeState`, the dashboard/pending-tasks/metrics caches
  are per employee id and the only impersonation seam is the test-only
  override), and the shared caches it could fill (roster, CDR agent metrics,
  KB tree, build hash) live 5 minutes — cold again at shift start. Nothing
  measured which phase a cold boot spends its time on, so a warm-up would
  have been built against a guess. The client now stamps three durations off
  the iframe's own navigation start (`performance.now()`): `state` (the
  `getEmployeeState` round trip alone — stamped BEFORE the call is issued, so
  a synchronously-answered RPC still measures), `shell` (until the shell +
  landing view are mounted) and `view` (until the landing view's FIRST real
  data paint — `bootFirstPaint_()`, called by the Dashboard's card render and
  the Call Notes form render, the two realistic landing tabs; ignored for any
  other view and after the first paint). They ride `recordViewEnter`'s 3rd
  arg on the LANDING view's usage row — `recordViewUsage_` DEFERS that one
  row while `BOOT_T.arming` (the throttle stamp still lands) and
  `bootTimingSend_` fires it once at first paint or on a 20-second fallback
  with `view: null` — so there is no second endpoint and no second row. Server:
  `viewUsageTimingCell_` (pure) drops a null/blank/negative/over-cap phase —
  **`Number(null)` is 0, and the first draft recorded the fallback send's
  `view: null` as a confident 0 ms paint; BOOT-1 caught it** — and writes a
  JSON cell in a trailing `BootTiming` column (header self-heals);
  `viewUsageAggregate_` folds the 7-day window only (a month-old boot
  describes a build that may no longer be deployed) into `boot.{n7, shell,
  state, view}` as median + p90, null when nobody reported that phase
  (INV-187). The panel renders one "Startup time · 7d" line, em dash per
  unreported phase, and says the sign-in redirect is not included. The other
  half of the answer is operational and needs no code: **an open tab or the
  pinned pop-out left overnight IS the warm start** — the Clock view reconciles
  on day rollover and focus, and the SWR caches paint instantly — so the
  pop-out tooltip now says so. If the figures show the CDR-backed dashboard
  cards dominate, a pre-shift trigger CAN fill the 6-hour dashboard cache for
  every rep (that one cache outlives the lead), which needs the builder to
  take an employee rather than the caller — a logged follow-on, gated on the
  numbers. Pinned by BOOT-1 (sanitizer/parser/aggregate behavioural), BOOT-2
  (the wiring + ordering + both paint hooks + the panel's em dash) and the
  BOOT-DOM test (deferred at enter, ignores a foreign paint, sends ONCE with
  all three figures, plain navigation carries none).
- <a id="deploy-version-beacon-open-clients-prompt-to-reload-after-a"></a>**Deploy-version beacon — open clients PROMPT to reload after a New-version
  deploy (operator 2026-08-27).** A deploy updates the SERVER half instantly
  (every `google.script.run` call runs the newly deployed code), but an open
  tab keeps the CLIENT it booted with until reload — for most agents, the next
  morning. `clientBuildHash_()` fingerprints the served client (MD5 over
  `index.html`'s RAW template content plus every `include('...')` target
  DERIVED from it — INV-179: no version constant to forget to bump, and a new
  partial is covered the day it ships; memoized per execution ONLY since cycle 22 U4 — the CacheService copy was
  removed because ScriptCache is shared by HEAD and every versioned
  deployment, g157). `doGet` stamps the page
  (`window.SERVER_BUILD_STAMP`, the INV-78 unescaped-`<?!=` pattern; catch →
  `''` so a hash failure can never break boot), and the shell's
  `buildStampTick_` — riding the 60s reminders ticker per INV-190's cost rule,
  ABOVE its early-returns and OUTSIDE the day-off gate (per-branch rule: a
  stale client on a Saturday is still stale) — polls the rep-gated
  `getDeployStamp` every ~15 min. On mismatch: ONE sticky toast per session
  with a real Reload button (`showToast`'s additive `actionLabel`/`onAction`
  option — INV-173), NEVER a forced reload (yanking the pinned pop-out
  mid-call is worse than a stale UI; the sticky drafts make a chosen reload
  safe). **The Reload button goes through `reloadApp_()`, NOT `location.reload()`
  (operator 2026-09-01).** `location` inside the shell is HtmlService's
  session-bound `googleusercontent.com` iframe URL — the very one
  `popOutCurrentView` refuses to reuse because it renders blank as a top-level
  document (INV-78) — so a plain reload repainted the inner frame WHITE while
  the real page above it never moved, and the rep had to press the browser's
  own reload. `reloadApp_` navigates the TOP window to `SERVER_WEB_APP_URL`
  via `Location.replace` (one of the two members a cross-origin Location
  exposes; the click supplies the user activation a sandboxed top-navigation
  needs), falling back to a `'_top'` `window.open` and only then to the
  in-frame reload — every fallback strictly better than a blank frame. An
  un-framed page (local dev, the visual harness) or a missing base reloads
  normally. A COMPACT reload carries `?compact=1&tool=<currentView>`, because
  `umsLastView` is deliberately not written in the pop-out (D8) and the pinned
  window must come back as the pop-out. Net prompt lag ≤ the 15-min poll (the 5-min cache TTL that used to add to it went with U4). Correctness property
  worth knowing: `google.script.run` executes the DEPLOYED version's code, so
  a bare `clasp push` with no New version changes neither the served files nor
  the hash — no false prompt; the hash moves exactly when a New version is
  cut. An empty boot stamp disables the check entirely (harness pages, hash
  failure). Pinned by BCN-1/BCN-2/BCN-3 + the DOM toast-action test +
  `test_deployStamp_requiresEmployeeAndHashes`.
- <a id="reminders-are-a-shell-capability-not-a-clock-view-one-operat"></a>**Reminders are a SHELL capability, not a Clock-view one (operator
  2026-08-11).** Break reminders used to fire only while the Clock tab was
  open — so the pinned Call Notes pop-out, the window a rep actually spends the
  shift in, never showed one. `remindersTick_` (`script_core.html`, 60s, started
  at boot) now owns them. THREE channels, each independently degradable so a
  blocked one never suppresses the others: the **toast** (always), a **chime**
  (`notifyChime_` — a Web Audio oscillator, synthesized because a fetched sound
  would be blocked by the iframe CSP, and whose context only unlocks after a
  real user gesture), and a **desktop notification** (best-effort — the app runs
  inside HtmlService's cross-origin iframe, where Permissions Policy blocks
  `notifications` in most browsers, so a refusal is EXPECTED and the toggle says
  which of the three still work rather than failing silently). Preferences live
  in `umsNotify`; the sidebar + mobile-header toggles are attribute-keyed
  (`data-remind`) because BOTH surfaces render a copy and two elements cannot
  share an id. Two reminders ship: the upcoming break (pure client-side
  arithmetic off `empState.schedule` — zero RPCs) and a **still-clocked-in**
  nudge after the shift ends, which needs punch state and therefore refreshes
  `getEmployeeState` at most once per 10 minutes, ONLY inside the
  end-of-shift+5..+120min window. An UNKNOWN punch state never nags (a false
  clock-out reminder to a rep who already clocked out is worse than a missed
  one; the daily missed-punch EMAIL remains the real backstop). Apps Script web
  apps have no background push, so a closed browser still gets nothing —
  the reminder is for a rep with the app open, which is the case the operator
  asked about.
  **AMENDED (cycle 23 TC2-1, 2026-10-02): a snapshot is used only for its
  own day.** Every inferred reminder reads the `getEmployeeState` snapshot,
  which describes the day it was fetched; a pinned pop-out left open overnight
  ran today's reminders on yesterday's day off, half day, schedule and punch
  state. The ticker now compares the payload's `today` with the rep-local date:
  another day's snapshot fires no inferred reminder, today's is requested at
  once (the 10-minute throttle is reset once per day), and the rep-created
  scheduled-call reminders still run. Chosen over refreshing on every rollover
  tick and firing meanwhile: a reminder on the wrong day's state is the false
  positive the channel cannot afford.
  **AMENDED (operator 2026-11-02): a punch reminder carries the punch.** The
  still-clocked-in reminder carries **Clock out**, the not-clocked-in nudge
  **Clock in**, and the Lunch break's reminder **Lunch out** (a rest break is
  not punched, so its reminder has no button). The toast's existing action slot
  calls the Clock view's own `submitPunch` from whatever page the rep is on.
  The button is offered only when `empState.nextActions` allows that punch at
  the time it fires, and checked again at the click. A reminder left on screen
  after the rep punched in another window says the punches changed and records
  nothing, and the server enforces the order regardless. The click is the
  confirmation: the button names the punch. A browser notification cannot
  carry a button inside the Apps Script sandbox, so it stays text.
- <a id="two-way-sheet-entry-via-the-reconcile-pass-8"></a>**Two-way Sheet entry via the reconcile pass (#8).** Because the per-rep
  Sheets are real Google Sheets, a rep can type notes directly into the
  `Notes` tab. Such hand-entered rows lack the app-assigned `noteId`,
  `Timestamp`, and `DateLocal`, so they don't appear in flags / search /
  coverage until reconciled. `reconcileCallNotes` (manager-gated, locked;
  Admin → "Reconcile Sheets" button) scans every enrolled rep's Sheet and
  backfills those three fields on rows that have content but no `noteId`
  (deriving the date from whatever the human supplied, else rep-tz today) —
  **content cells are never touched**. Idempotent: a row with a `noteId` is
  skipped, so re-running is a no-op. Writes a `CallNotesReconcile` audit row.
  Metrics/CDR is already Sheet-sourced and independent, so the dashboard's
  metrics half needs no reconcile. Runs BOTH ways now: the Admin → "Reconcile
  Sheets" button (manual) AND a daily manager-tz 5am trigger wired by
  `installAutomationTriggers` (the function works unchanged in a trigger
  context — the installer is a manager so the `isManager` gate passes). The
  daily scan is cheap relative to the destructive purges that already run
  nightly, and non-destructive + idempotent so an empty run is a harmless
  no-op. See INV-109.
- <a id="two-stage-email-is-the-safety-mechanism"></a>**Two-stage email is the safety mechanism.** Submit logs only,
  zero risk of accidental send. The envelope icon on each note card
  is the only way to compose; that opens the form modal, which
  requires explicit Preview, which then requires explicit Send. The
  preview shows the actual rendered HTML body + subject + recipients
  so the rep can catch wrong dept selection, wrong patient TRX, etc.
  before send. **The Note Reference block is EDITABLE (operator 2026-08-25) —
  a mini version of the main note template.** All seven fields render as `.ce`
  contenteditable rows (a BLANK field renders too, so a missing Transferred To
  can be filled — the old read-only `<dl>` omitted blanks entirely), and edits
  write back to the note itself through the same caller-scoped + locked +
  audited `updateCallNote` the card editor uses — no new endpoint, no second
  write path, so the email that goes out and the stored note cannot disagree.
  **The save-then-preview ORDER is load-bearing:** `cnComposerGoToPreview_`
  commits pending edits BEFORE asking the server to render, because previewing
  first would build the body — and the INV-41 hash the send is checked against
  — from the STALE stored note and silently email the un-corrected text; a
  failed save aborts the chain rather than previewing unsaved text. Editing
  between Preview and Send stays impossible (the fields live on the FORM step
  only) — that is the hash guard working, not a gap. **Preview also warns on an
  EMPTY Patient Name & TRX (operator 2026-08-27 — a pilot email went out
  without one):** a dismissible uiConfirm (Continue anyway / Go back, the
  `intakeWarnRecommended_` posture — never a hard block) reading the LIVE
  editable field first so an un-saved fill-in already counts; "Go back" lands
  the rep on that very field to fix. Issue/Resolution show RAW
  marker text, exactly like the main template: `cnFmtHtml_` is a RENDER step
  and editing rendered HTML would destroy the markers on the way back. Details
  worth keeping: repaints are IN PLACE (`cnComposerNoteEdited_`) — a modal
  re-render would drop the caret mid-word and re-run `cnRenderSubforms_`; the
  save handler replaces the cached note BEFORE the composer instance guard
  (the server row is updated either way, so an early return would leave every
  card rendering pre-edit text) and then re-points `c.note` at the server copy
  (`cnReplaceNoteInState_` swaps the array slot — the r3 `lastSaveUndo`
  lesson); a note still saving (Save & Compose mid-flight) renders read-only,
  having no server row to update; and closing with uncommitted edits toasts
  "Note edits discarded" instead of losing them silently. **Preview also
  carries an in-button loader** (`cnComposerSetPreviewBtnBusy_`/`Idle_`, the
  shared Role-D `.lo-dots` vocabulary): "Saving note…" then "Building
  preview…", restored on BOTH failure paths — success needs no restore because
  the modal re-renders into the preview step. The preview→send handoff is
  body-hash guarded:
  `previewCallNoteEmail` returns a SHA-256 `bodyHash` over
  (htmlBody, subject, to); `emailFromCallNote` re-renders, recomputes,
  and refuses to send when the hash differs. Catches the case where
  the rep edits the note in another tab between Preview and Send —
  the previewed body and the sent body always match, or the send is
  rejected with a clear error.
- <a id="auto-copy-format-is-a-config-template"></a>**Auto-copy format is a CONFIG template.** `CONFIG.CALL_NOTES.AUTO_COPY_FORMAT`
  uses `{caller}`, `{callback}`, `{patientAndTrx}`, `{issue}`,
  `{resolution}`, `{timestamp}`, `{transferredTo}`, etc. tokens —
  Robin can tune the CRM-paste-friendly serialization without code
  changes. The replacement is straight string-replace; no escaping
  (the clipboard is plain text). The default is now multi-line
  labeled (`Callback Number: ... \n Caller Name: ... \n ...`); the
  prior single-line pipe-separated format was retired in commit
  b87a1fe. `{transferredTo}` substitutes "N/A" when blank — mirrors
  the email body's defaulting so paste + email line up. The default
  template includes a `Patient & TRX:` line (the `{patientAndTrx}` token
  was always supported but was missing from the default template until
  it was added — it now mirrors the email Call Details field order). Both
  the server CONFIG default and the client fallback in
  `cnFormatNoteForCopy_` carry the line; keep them in sync. A
  `{callDirection}` token is also available since the pilot round-1
  follow-ons (2026-08-24) — substitutes `Outbound`/`Inbound` from
  `subformData.callDirection` — but the DEFAULT template deliberately
  omits it, so existing pastes are byte-identical; the operator opts in
  by adding a `Direction: {callDirection}` line to the template.
- <a id="client-side-persistence-is-localstorage-based"></a>**Client-side persistence is localStorage-based.** See the
  authoritative "Client-side localStorage keys" entry (g112) in
  Common Gotchas for the full key list (`umsTimeClockMode`, `umsTheme`,
  `umsCallNotesActiveFormDraft`,
  `umsCallNotesFormStartedAt`, `umsSidebarW`,
  `umsKbPanel`, `umsLastView`, `umsTour`, `umsPopoutGeom`,
  `umsIntakeDrafts`, `umsCoachingMode`, `umsWhatsNew`,
  `umsNotify`) — all per-browser, all try/catch-wrapped.
  (An earlier version of this decision listed only four; Round 2 · 8a/8b added
  the sidebar-width and Time/PTO-mode keys, the KB drawer added its single
  `umsKbPanel` prefs blob, the refresh-restore behavior added `umsLastView`,
  #4 added `umsPopoutGeom`, the redesign added `umsIntakeDrafts` (Intake
  form drafts) + a `deptCollapsed` field inside `umsKbPanel`, the
  Clock-card background image added `umsClockBg`, the merged Coaching tab
  added `umsCoachingMode`, and the What's-new panel added `umsWhatsNew`.
  The dashboard-feedback batch REMOVED `umsDashboardCompact` — net 14 — the
  reminder-alert toggles added `umsNotify` — net 15 — and the operator retired
  the clock-card background image (2026-08-12), taking `umsClockBg` back out —
  net 14 — the colour palettes added `umsTheme`, net 15 — the operator
  removed the composer's `umsCallNotesLastDept` default (2026-08-13), net 14 —
  and the 2026-08-13 settings/speed round added `umsTzWarnedDay` +
  `umsDashMetrics`, net 16 — and the 2026-08-17 cross-window reminder dedupe
  added `umsRemindFired`, net 17 — and the 2026-08-18 Time/PTO consolidation
  RETIRED `umsMergeMode`, net 16 — and the design handoff's PR 4
  (2026-09-02) added `umsCoachingFilter`, net 17 — and its PR 5 (same day)
  added `umsQaPeriod`, net 18.)
- <a id="optimistic-ui-is-the-perceived-speed-mechanism-for-the-call"></a>**Optimistic UI is the perceived-speed mechanism for the Call Notes
  hot path.** Apps Script web-app RPCs add 300–800ms baseline; for the
  most-frequent actions (submit a note, toggle a flag, toggle resolved)
  the client mutates `CN_STATE.rollingNotes` and re-renders BEFORE
  firing the RPC. The rep sees zero perceived latency — same speed as
  pasting into a Sheet. Server sync happens in the background; failures
  trigger an explicit revert (`cnRevertPendingSubmit_` for submit;
  in-place state restore for flag/resolve) with a clear toast. Auto-copy
  to clipboard also runs in the optimistic path so the rep can paste
  into the CRM before the network has acknowledged anything. Email
  and edit actions stay pessimistic — they need a server-issued noteId
  and can't easily undo.
  **AMENDED (cycle 23 CNUI-02 + CNUI-06, 2026-10-02): an optimistic UNDO waits
  for the server.** Undo-save (Ctrl/⌘+Z after a save) announces "note deleted"
  and puts the text back only when `deleteCallNote` succeeds — a refused delete
  leaves the note saved and the form empty, so nothing is filed twice — and text
  the rep typed meanwhile is kept. A Save & Compose cancelled past the 5-minute
  window is told apart from a failure (`windowClosed` on the response): the note
  stays, and the form is cleared when it still holds that note.
- <a id="pay-statement-own-data-payroll-self-check-operator-2026-08-1"></a>**Pay statement — own-data payroll self-check (operator 2026-08-17).**
  Time / PTO (side-rail pay-period block since the 2026-08-18 consolidation)
  → **"View pay statement"** opens a per-period
  modal: every day's punches (missing weekdays SHOWN — a silently absent day
  is the discrepancy the view exists to catch), computed hours with
  INV-176 incomplete-day flags (never silently zeroed), approved PTO with
  `getLeaveDeduction_` days, period totals, and — when roster column P
  carries an hourly rate — an **estimated gross** (worked hours × rate),
  explicitly labeled an estimate ("excludes PTO pay, overtime rules, and
  payroll adjustments — not a payslip"); no rate on file → hours-only,
  stated. `getMyPayStatement(offset, repEmpId?)` is caller-scoped; the
  repEmpId branch (a manager/admin viewing any rep — the operator's
  own-data rule) is manager-gated (omnibus-pinned; note the gate case
  targets the PH id because the omnibus runs AS the India rep — a self-view
  legitimately succeeds). Periods resolve via the pure `payPeriodRange_`
  (biweekly = the org-anchor boundary the ADP export uses per INV-18,
  shifted 14 days per period; monthly = calendar arithmetic; offset clamped
  0..6) and the day data reuses `buildTimesheetForEmployee_` wholesale. The
  statement reads the LIVE Timesheet tab only, so with INV-153 archiving
  enabled an old period past the window carries `archiveNote` and the modal
  says rows may be missing (INV-187) — ask a manager for an export, which
  DOES read through the archive. **Click-through (operator 2026-08-18):**
  an incomplete or empty (weekday, no punches, no PTO) day row carries a
  "Request edit" button into the #4a adjust flow, prefilled to that date —
  gated to the employee adjust window (older days name the manager path)
  and suppressed entirely on a manager's view of ANOTHER rep's statement
  (the adjust modal submits for the CALLER); the statement modal closes
  BEFORE Adjust opens (the ensureOverlay node sits later in DOM order at
  the same z-index and would paint over it). `openAdjustModal(prefillDate)`
  honors the prefill only inside its own [min, today] picker bounds.
  The rate never leaves its one reader —
  see the column-P checklist entry. Manager-facing statement UI is a
  follow-on (the server branch already supports it).
- <a id="time-pto-merge-round-2-8b-one-page-operator-2026-08-18"></a>**Time / PTO merge (Round 2 · 8b) → ONE page (operator 2026-08-18).**
  The Phase-2 "Combined Clock + Timesheet" combined view was deliberately
  dismantled here. The Clock tab is now standalone (hero + actions +
  ribbon + cov + 3-cell ledger + today's punches + teammate); the
  timesheet section moved into the renamed **Time / PTO** tab — first as
  a Time Off ↔ Timesheet MODE TOGGLE, then **consolidated to one page**
  when the operator observed the two modes were nearly identical (the
  app-bar, month nav, calendar, legend, and request list were all
  shared; only the 240px side rail swapped). The toggle + its
  `umsMergeMode` localStorage key are RETIRED (`.mp-modes`/`.mp-mode`
  CSS deleted with the markup, INV-184; a stale stored value is
  ignored). The rail now stacks, top to bottom: the **quick-actions
  card** (`toActionsCardHtml_` — the operator-asked clear affordance:
  a date picker floored at today + "Request" opening the SAME pinned
  day modal a calendar tap opens via `openRequestForDate_` — same
  month directly, another month via the `TO_PENDING_DAY_OPEN` handoff
  through `calNavTo_`, consumed at the end of `renderTimeOffView`
  gated to the rendered month; **since the same day's range round the
  card carries an optional SECOND date and the handoff is
  `{date, through}`** — the through pre-fills the day modal's new
  "Through (optional)" field AFTER its per-open reset; plus
  "Request punch edit" → `openAdjustModal()`), the annual-leave
  `.pto-tile` (**two variants: roster column Q `PtoAccrual` > 0 flips it
  to the ACCRUING framing — the credited balance, the rate in its real
  terms (`ACCRUING 3.08H / 80H`), a server-computed month-to-date earned
  line, AND — since cycle-18 F7 — the planned/projected footer BENEATH it
  rather than instead of it (the MTD line used to REPLACE that footer, so
  an accruing rep lost the one number they want before requesting time
  off, and browsing to a past month brought it back, making one slot mean
  two different things; the labels were also shortened because both spans
  wrapped to two lines in the 240px DESKTOP rail — measured 22px vs 11px,
  a wrap the matrix cannot see because a wrap is not an overflow); blank Q
  = the fixed-allotment /15-days tile, byte-identical** — see the column-Q checklist entry; the SYSTEM credits
  the rate monthly in arrears from HOURS WORKED — see INV-194. The
  accrual variant carries NO year-end projection and NO fill bar: an
  accruing balance has no ceiling and no knowable future work pattern,
  so both would be invented numbers, INV-187), and the
  pay-period block (`#ts-side-rail` — pay-period tile + "View pay
  statement" + recent activity, lazy-loaded via
  `loadTimesheetSideRail_` on EVERY render now, its own
  `getTimesheetData` call — the legacy `loadTimesheet` render cluster
  was deleted in Cycle 2 · L11, see INV-74). TOOLS
  registry tab key stays `timeoff` so `?tool=timeoff` deep-links +
  `currentView === 'timeoff'` guards across the codebase keep working;
  only the visible label changed.
- <a id="day-edit-modal-on-live-status-cards"></a>**Day Edit modal on Live Status cards.** Each employee card in the
  manager Live Status grid has a pencil button that opens the Day
  Edit modal. The modal has a date picker (defaults to today),
  pre-populates existing punch times via
  `getEmployeeTimesheetForManager`, and submits via `managerSaveDay`.
  The manager can add, edit, or remove individual punch slots and
  must provide a reason for edits older than
  `CONFIG.OLD_ADJUST_ALERT_DAYS`. **Multi-day mode (#4b):** filling the
  optional "To" date switches the submit to `managerSaveDayRange`, which
  applies the entered times to every day in `[From, To]` (≤31 days)
  ADDITIVELY — each non-empty slot is set/updated per day via
  `writeAdjustPunchForEmployee_`, and a BLANK slot is left unchanged (NOT
  removed). This deliberately differs from single-day mode (`managerSaveDay`,
  a full-day reconcile where a blank field deletes that punch), so a range
  apply can't silently wipe lunches on days it touches. See INV-108.
  **AMENDED (cycle 25 F1, 2026-10-14): range mode starts from BLANK slots,
  and asks.** The slots arrive prefilled with the From day's real punches, and
  every non-blank slot is SET on every day — so a manager filling "To" to add
  one missing Clock Out stamped the From day's whole day over the range.
  Filling "To" now parks every slot the PREFILL filled and the manager has not
  touched (clearing "To" restores them; a typed slot is the manager's in either
  mode, and a prefill that lands while a range is set is parked, never written
  in), and a range save names exactly what it will set, in 12-hour time, and
  waits for a confirm. An empty range is refused before any RPC.
  **Prefill (team calendar, 2026-08-31):** `openDayEditModal` takes an
  optional 3rd `prefillDate`, honored only inside the picker's own
  [min, today] bounds (the `openAdjustModal(prefillDate)` precedent) — the
  team-punches pencil uses it; the Live Status pencil is unchanged.
- <a id="team-punches-calendar-manage-manage-time-operator-2026-08-31"></a>**Team punches calendar (Manage → Manage Time, operator 2026-08-31).** The
  manager cut the app lacked: every rep's punch times for an ARBITRARY date
  in one place (Live Status is this view pinned to today; Day Edit is one
  rep at a time). Placement was deliberated — a role-scoped toggle on the
  rep-facing Time/PTO page was REJECTED for the registry-reorg convention
  (team-facing surfaces live in the Manage module, where the `managerOnly`
  machinery gates whole tabs) and because the Day Edit modal lives in the
  same partial. Shape (operator-picked): a month calendar in the Time/PTO
  `.cal-*` visual vocabulary (day cells: reps-punched corner badge, `+N`
  off-count, PTO dots, holiday star, warn tint when any day is incomplete;
  selection is a distinct `--info` inset ring so today + selected read as
  two facts) with a FULL-WIDTH team punch table below the selected day —
  one row per rep (ClockIn / LunchOut / LunchIn / ClockOut / Hours through
  the shared `mtRenderTable_`, ADJ chips, warn-tinted incomplete rows, and
  ABSENT reps as muted "no punches" rows merged from `mgrData.liveStatus`
  on past/current weekdays only, deduped by id AND name, never for a rep
  already listed off) — plus a pencil per row opening Day Edit prefilled
  to that rep + date (rendered only inside the adjust window). Server:
  `getTeamCalendar(month)` (manager-gated read; ONE Timesheet + ONE
  TimeOffRequests read per month; per-day per-rep derivation MIRRORS
  `buildTimesheetForEmployee_` — last punch per type wins, `calcHours_`
  null → incomplete never 0, in-progress on the rep's own today; garbage
  COMMENTS types are not punches; roster inclusion via `empRosterEmail_`;
  TO status trimmed+lowercased at the one read; `punchCount` reports
  collapsed extras). Live-tab-only by design (the calendar/Punctuality
  posture) — a month predating the live tab carries `archiveNote`
  (INV-187). Client SWR per month (key-exact cache write BEFORE the seq
  check per INV-156, clean rounds only per INV-129; painted refresh
  failure keeps last-good via warn toast, cold failure renders
  `errorStateHtml_` — C17-5); dates derive from the manager's roster tz
  (`isoDateTz(empTz())`, the F6 discipline); future-month nav refused.
  Pinned by the two team-calendar pins (behavioural endpoint drive +
  client wiring/prefill/fixture-shape) + the omnibus gate case.
- <a id="manage-time-is-a-grouped-scroll-needs-you-then-periodic-coll"></a>**Manage Time is a GROUPED scroll — Needs you, then Periodic collapsed
  (design handoff PR 3, 2026-09-02).** The tab had grown to eleven cards in
  historical order, so the two that need a decision today (Pending Time Off,
  Missed Clock-Outs) sat beside a payroll export and a sheet doctor. It now
  renders under two `<h2 class="mgr-group-h">` groups: **Needs you** — Pending
  Time Off (`data-tone="warn"`, with an "oldest N days" line from
  `mgrOldestPendingDays_`, derived in the manager's ROSTER tz per F6), Missed
  Clock-Outs (`data-tone="destructive"`, "fix before payroll"), the adjustment
  queue, Live Status and the team calendar — then **Periodic** behind a real
  `<button aria-expanded aria-controls>` disclosure (`mgrToggleGroup_`, INV-173/
  174; `.mgr-group[hidden] { display: none }` is the load-bearing companion —
  the `[hidden]` gotcha) holding Export, PTO reconciliation, the sheet doctor,
  Recent Punches and Recent Activity. Three rules: (a) the collapsed group's
  header carries a SUMMARY ROW fed by the lazy cards themselves —
  `loadPtoReconciliation_`/`loadSheetDoctor_` call `mgrSetSummary_` on clean
  ("all clear", ok tone), on drift (crit/warn) and on FAILURE ("check failed",
  warn — a failed scan must not read as all-clear, INV-187) — so a manager
  never has to expand it to learn whether something is wrong; (b) the periodic
  panels are NOT lazy-loaded behind the toggle (plan M5 decision) — they load
  as before, only their PAINT is folded; (c) collapse state is `MGR_STATE`,
  SESSION-only, and is deliberately NOT a `mgrSwrRenderBlocked_` reason (the
  blocker keeps exactly its two `return true;` — an open overlay and a dirty
  form; a folded group re-renders freely and re-folds). The crumb reads
  `Manage › Manage Time`. Pinned by PR3-3. **Operator 2026-09-03 round:** (a)
  **Pending Time Off and Pending Punch Adjustments share a two-column row**
  (`.mgr-needs-pair`, single column ≤900px) — both were full-width cards
  holding a handful of one-line rows; the queue's genuinely-empty state now
  renders a quiet "No pending requests" card rather than nothing, so the pair
  stays a pair, and the queue rows + bulk bar WRAP with content-sized buttons
  (nowrap buttons pushed the page 64px sideways at 390 — measured). (b) **The
  adjust queue has multi-select** (checkbox per row when >1, Select all,
  Approve/Deny Selected — the PTO bulk-bar vocabulary) through ONE endpoint,
  `updatePunchAdjustStatusBulk(reqIds, status)`: one lock, one queue read, ONE
  Timesheet index per target employee (the C17-9 ctx — the old per-request
  `findExistingPunch_` full read was most of the approve's latency), per-id
  outcomes, every decision email queued past the lock (M-7). The single-id
  `updatePunchAdjustStatus` delegates to the same body. (c) **The approve is
  optimistic on screen**: the row dims on click and is REMOVED on success (the
  count pill follows; the last row swaps in the empty card) or restored with
  the server's reason; the background re-fetch still reconciles. (d) **Every
  manager trend counts WORKDAYS** — `mgrWorkdaysEnding_` feeds the Punch
  Activity chart (8 workdays incl. today; the label derives its count), each
  live-status sparkline (7 workdays excl. today) and the missed-clock-out
  sparkline (14); `pendingTrend` deliberately stays on calendar days, because
  a PTO request can be SUBMITTED on a Saturday and that bar is data, not a
  structural zero. (The Metrics 30-day trends joined the workday rule on
  2026-09-04 via `metricsWorkdayIsos_`.) (e) **The live-status card's Edit-day / Pay-
  statement buttons sit in the card's top-right corner from 541px** and the
  sparkline doubled (36px track, total beneath). NOT below 541px: the shell
  makes `.emp-grid` two columns there, and the 66px right padding that keeps
  the name clear of the corner joins the top row's MIN-CONTENT width (a flex
  item's `min-width:0` does not shrink its min-content contribution), which
  pushed the page 78px sideways at 390 — measured, then gated. Pinned by
  OPS-1..4 + the Day Edit DOM test.
- <a id="personal-pin-is-per-rep-capped-at-3-stored-in-subformdata"></a>**Personal pin is per-rep, capped at 3, stored in `subformData`.**
  Rep toggles the pin via the bookmark icon on a card. State lives in
  `subformData.pinned` + `subformData.pinnedAt` — no schema migration.
  The 3-pin cap is enforced server-side inside the same `ScriptLock`
  as the toggle so two parallel pin requests can't both squeak past it.
  Pinned notes render in `#cn-pinned-tray` above the rolling stack on
  the Log view; `cnRenderStack_` deduplicates so the same noteId never
  appears in both the tray and the stack. `getMyPinnedCallNotes`
  returns the rep's pinned notes across ALL dates (not just today) so
  a complex case pinned last week stays visible. The pinned tray
  header shows `X/3` capacity; at 3/3 the count goes warn-colored
  and un-pinned cards' bookmark buttons are dimmed with a
  "Unpin a note first" tooltip.
- <a id="auto-tag-rules-operator-2026-08-13"></a>**Auto-tag rules (operator 2026-08-13).** Admin-curated keyword→tag rules
  (`CN_AUTO_TAG_RULES` Script Property, CONFIG seed `AUTO_TAG_RULES` — the
  seeded list derives from the update-type vocabulary and AWAITS OPERATOR
  REVIEW) matched case-insensitively as substrings against the Issue +
  Resolution text as the rep types (the existing 500ms suggestion debounce).
  A match ADDS its tag as a normal removable chip; REMOVING an auto-added tag
  dismisses that rule for the rest of the form session (`CN_STATE
  .autoTagApplied`/`autoTagDismissed`, reset on clear/submit — re-adding on
  the next keystroke would fight the rep for the chip). Distinct from the
  heuristic SUGGESTIONS, which stay one-click offers from the rep's own
  vocabulary. Everything runs client-side — note text never leaves the
  browser (the INV-119 posture that keeps the AI version unbuilt).
  `getAutoTagRules_` sanitize-on-read mirrors `saveAutoTagRules`'s validation
  (admin-gated, INV-136) so a rejected save and a
  sanitized read can never disagree; rules ride `getCallNotesDepartments`
  (reps) + `getAdminConfig` (the editor). Pinned by the auto-tag Node pins.
  **AMENDED (Batch B, operator 2026-11-02).**
  - **Tags at send:** a department email's SEND tags its note, on the server,
    in the same subformData write as the email's selections:
    - Close Order is tagged per REASON through `CONFIG.CALL_NOTES.CLOSE_REASON_TAGS`
      (`close-change-supplier`, `close-cost`, …; a typed or legacy reason is
      `close-other`). A tag is 2–24 characters, which the reasons as words would
      not fit.
    - OOP Order is `oop-order`, Verified Shipping `ver-ship`, Repeat Resupply
      `resupply` (`EMAIL_TOOL_TAGS`).
  - **Limits:** the 8-tag cap holds (an eighth tag is never displaced), and an
    archived tag is never added. The send returns the tags, so the card shows
    them at once.
  - **Archived rules:** a rep's browser is no longer sent the auto-tag rule of
    an ARCHIVED tag (`cnRulesWithoutArchived_`). Archiving a tag used to hide it
    from suggestions while its rule kept adding it.
- <a id="intake-recommendation-feedback-operator-2026-08-13"></a>**Intake recommendation feedback (operator 2026-08-13).** Every intake email
  (PPD/PMD/PAP) carries a "Send feedback on this recommendation" button — an
  email client can't host a live comment box (most strip forms), so the button
  links to a tiny signed-in page served by `doGet` (`?intakefb=<submissionId>
  &ft=<type>`, the `?resolve=` pattern with a textarea). The recipient is an
  internal agent (roster-resolved), so `submitIntakeFeedback` re-authenticates
  via `getEmployeeInfo_` — the page only collects text. (Since cycle 26 F22
  the sender is a roster employee OR anyone signed in to an org account: the
  Sales and PAP recipients are read from the CDR roster and are not on the
  Employees sheet — see [Batch 13](#c26-batch-13-intake-remainder).) The id is minted
  BEFORE the send; the CTA joins the FINAL body only, after the INV-41 hash
  check (the `drResolveCtaHtml_` placement), and an unresolvable exec URL
  drops the button rather than shipping a dead one. Rows are append-only in
  the Intake spreadsheet's `IntakeFeedback` tab (feedback may reference the
  patient — it stays in the PHI store; the `IntakeFeedback` audit row carries
  id + type only), written only when the submission EXISTS (a forged id can't
  seed junk rows), text bounded 4000 chars. Surfaced newest-first as a
  "Recipient feedback" block in the Intake Sent detail (all three forms; an
  empty list renders NOTHING — an empty section would read as "no complaints
  yet", which the data cannot support). **There is a THIRD state, and it must
  not look like the second (F8, cycle 19):** `intakeFeedbackFor_`'s catch
  returned `[]`, which is EXACTLY what a clean submission with no feedback
  returns — so an unreachable Intake store rendered "nobody has said anything
  about this recommendation", the one reading the data cannot support
  (INV-187). The read outcome now rides back additively as
  `feedbackUnavailable` and the client renders `errorStateHtml_` in that block
  instead (INV-175). Best-effort is preserved by construction: the rest of the
  submission detail still renders, and a genuinely empty list still renders
  nothing. Pinned by the feedback-loop Node pins.
  **AMENDED (cycle 23 INT-3, operator 2026-10-05).** The feedback link rides
  only an email to an org address (`isOrgEmail_`): the page needs a staff
  sign-in, so for an outside reader it was a dead button. An intake email to an
  outside domain is sent only after the rep confirms that domain — the server
  refuses with `needsExternalConfirm` and the client asks, then resends with
  the confirmation; the domain list never leaves the server.

- <a id="manager-q-a-reply-on-training-flagged-notes"></a>**Manager Q&A reply on training-flagged notes.** Training-flagged
  notes can carry a free-text question (`subformData.trainingQuestion`,
  set client-side when the rep picks the training flag) and a manager
  reply (`subformData.trainingReply` + `trainingReplyBy` +
  `trainingReplyAt`, set by `setCallNoteTrainingReply`). Rep's Log
  view renders the answer line directly below their question (green
  check icon vs the question's blue bulb); manager Per-Rep view shows
  an inline reply input on each training card; weekly training digest
  renders Q: and A: side-by-side. Reply is only meaningful on
  training-flagged notes — server rejects calls on other flag types
  (parallels the resolve-only-on-action invariant). Audit row
  `CallNoteTrainingReply` carries the manager's email as actor. The
  Log-view Training Answers tray and the manager Per-Rep read-only card
  resolve the latest reply via `cnLatestManagerReply_` (prefers the
  `feedback[]` thread, falls back to the legacy `trainingReply`), so a
  reply that lives only in `feedback[]` no longer shows a blank answer
  line.
- <a id="manager-comments-on-any-note-not-just-training-item-9"></a>**Manager comments on ANY note, not just training (item 9).**
  `setCallNoteManagerComment(repEmpId, noteId, message)` (manager-gated,
  locked) appends a `{role:'manager', kind:'comment'}` entry to
  `subformData.feedback[]` on any of a rep's notes — for feedback / praise.
  It reuses the multi-turn Q&A machinery: `cnRenderQAThread_` now renders
  for ANY note with a thread (the training-only guard was dropped), so the
  rep sees the comment on their own card and can 👍/💬 back
  (`appendCallNoteFeedback` was relaxed to allow a rep response on any note
  that has a feedback[] thread). The manager Per-Rep card shows the
  specialized clearable reply editor on training notes and a general
  "Comment" box on every other note. Audit row `CallNoteManagerComment`
  (PHI-free: noteId only). See INV-103.
  **AMENDED (cycle 23 CNUI-04, 2026-10-02): a save refreshes ITS card.** A
  comment, a training reply and a cleared reply re-render only the saved card
  from the note the endpoint returns (`cnMgrPatchCard_`); the whole per-rep
  stack used to reload and wipe replies typed on other cards. A different rep on
  screen, or the card gone, still reloads the stack.
- <a id="automated-notification-emails-are-branded-item-2"></a>**Automated notification emails are branded (item 2).** A shared
  `buildBrandedEmailHtml_(heading, bodyHtml, opts)` wrapper (logo bar +
  colored header + white card + footer, inline hex from `CN_EMAIL_PALETTE`
  since email clients strip `<style>`) + `brandedKvRows_` give the Time
  Clock automated emails the same identity as the Call Notes / external /
  form emails. Converted (each keeps a plain-text `body` fallback +
  `htmlBody`): PTO decision, missed-punch (employee + manager digest),
  old-adjustment alert, training-question notification, and
  `sendAutomatedExport_` (all three branches: error / success / catch). The
  header color is semantic (Approved = green, Denied = red, alerts =
  warn-amber, else navy). `heading` is `esc_`'d in the wrapper; callers
  `esc_` any user data in `bodyHtml` (INV-89/INV-105). `sendAutomatedExport_`'s
  success email keeps its `.xlsx` `attachments: [blob]` alongside the branded
  `htmlBody` — every automated sender is now branded (the prior plain-text
  follow-on is closed).
  **RESTYLED (operator 2026-08-11 — "more in line with the rest of the web app
  and emails").** The wrapper had drifted from the Call Notes / Intake / form
  emails in four ways, each fixed: (a) it led with a TEXT wordmark while every
  other email leads with the **UMS mark over a navy rule** — it now uses the
  same treatment, and the mark stays ON THE CARD rather than in a navy band
  because `logoUrl` is a **JPEG with no transparency**, which a navy band would
  frame as a white rectangle (pinned); the `alt` is the styled fallback
  wordmark, since most clients block remote images by default. (b) The heading
  was an 11px mono chip — the least prominent thing in a message whose whole
  job is that one line; it is now a 22px heading with a short tone-coloured
  rule under it (the old semantic cue was a 9px dot). (c) `brandedKvRows_`
  rendered two columns of plain text; it now renders the **navy-tinted detail
  table** the department emails use, so the two stopped looking like different
  products. (d) The generic `Notification` eyebrow became `opts.subLabel` — the
  MODULE name ('Time Clock', 'Payroll', 'Employee Docs', …) — defaulting to
  EMPTY, because repeating the wordmark beside the wordmark is worse than
  blank. Two new options: `opts.statusLabel` overrides the tone's status pill
  word, and the long-supported-but-unused `ctaUrl`/`ctaLabel` are now WIRED —
  most consequentially on the missed-clock-out email, which asked a rep to go
  fix their timesheet and gave them no link at all. CTA destinations go through
  **`safeWebAppUrl_(tabKey)`**, which returns `''` when the web-app URL cannot
  be resolved: the wrapper renders the button only when BOTH url and label are
  present, so a resolution failure drops the button instead of shipping a dead
  one. A Node pin asserts every `safeWebAppUrl_` argument is a REGISTERED TOOLS
  tab key — a stale key still renders a button, it just lands on the wrong
  view, which is the silent failure this class invites.
- <a id="email-body-restored-to-the-ums-legacy-aesthetic"></a>**Email body restored to the UMS legacy aesthetic.** Call-note
  emails sent from the new web app now match the prior
  `closeOrderEmail.js` / `updateOrderEmail.js` identity: UMS logo bar
  at the top, navy `#223b5d` Call Details table header, pale-blue
  `#e6f2ff` alternating rows, and a template-specific update banner
  (Close Order = red, OOP Order = orange, Verified Shipping / Repeat
  Resupply = green, default = navy). The brand colors live in
  `CN_EMAIL_PALETTE.brand` / `brandSoft` / `logoUrl` — see the gotcha
  about that constant for the maintenance rule. Email-client
  compatibility is preserved by inlining the hex (no CSS variables;
  email clients strip `<style>` blocks).
- <a id="intake-emails-share-the-app-s-email-chrome-operator-2026-08"></a>**Intake emails share the app's email chrome (operator 2026-08-11).** The
  PPD / PMD / PAP emails were the last builders still carrying their
  pre-web-app look — an 18px title line beside the logo and solid-navy section
  bars with centred white text — so they read as a different product from the
  Call Notes and branded-notification mail beside them in the same inbox.
  `intakeEmailShell_(title, innerHtml, subLabel)` now mirrors
  `buildBrandedEmailHtml_`'s chrome exactly: the UMS mark **on the card** over
  a 2px navy rule (never on a coloured fill — `logoUrl` is a transparency-free
  JPEG), a right-aligned mono module label (`Intake · PPD` / `· PMD` / `· PAP`,
  the wrapper's `subLabel` idea — repeating the wordmark beside the wordmark is
  worse than naming the module), the subject as a **22px heading** with the
  short brand rule under it, and the mono-uppercase `UMS Team Tools · Intake`
  footer. Inside the body, the shared `intakeSectionRowHtml_(label)` replaces
  both bodies' hand-rolled bars with the app's **kicker vocabulary** —
  mono-uppercase brand text on `navyTint` under a navy rule, left-aligned, not
  centred — and the Q/A rows moved from a bordered grid with strong blue zebra
  to **hairline separators + a quiet `paperCard`/`paper` zebra**, matching the
  in-app ledger tables. The recommendation cards, conditional answer tones and
  the raw-`justification` exception (INV-89) are untouched. Two things this
  restyle must not lose, both pinned: every patient field stays `esc_`'d, and
  the layout stays table-only (**no `display:flex` / `gap` / `filter`** — see
  the CN_EMAIL_PALETTE gotcha). **Deploy-window note:** the PPD body feeds
  `intakeBodyHash_`, so a preview taken before the deploy and sent after it is
  rejected with "The form changed since you previewed it" (INV-111). That is
  the guard working; re-previewing clears it, and the window is one page load
  wide.

  **Batch 5 (2026-09-18, F-27): the LABELS are the server's, not the
  payload's.** The email builders rendered whatever `payload.rows[].label`
  arrived, so "the email is always English" (g43, after a Spanish PPD reached
  the Power dept live) was enforced in the client collector alone — a
  convention held by the one party that cannot be trusted to hold it. The
  server now carries the English banks and builds every preview and send's
  rows from the bank plus the client's ANSWERS map. The alternative — ship the
  bank to the client and keep rendering what comes back — was rejected for the
  same reason the original bug existed. The cost is a client↔server MIRROR of
  four literals, accepted because a drift shows up as a wrong LABEL rather
  than a refused send (the cheap side of the OOP-B question) and because the
  F-27 pin compares the banks by value, so a one-sided edit turns the harness
  red instead of shipping.
  **AMENDED (25post B7, operator 2026-10-16): the intake mails now carry their
  own light-blue accent** (`intakeAccent` / `intakeTint` / `intakeInk`, the
  `--info` tokens) in the header rule and section bands, where the branded
  wrapper stays navy; the shape is still shared. The bodies were redesigned to
  the operator-approved mocks: a label/value ledger with identifiers in a
  fixed-width face, attestations as green (confirmed) or amber ("not confirmed"
  / "answered No") boxes, availability side by side, Other Notes in its own box,
  insurance-card images at the end of the Insurance section (none at all when
  none were attached), and the PPD grouped as on the form — arms 7–9, legs
  10–12 and height·weight on one row each, pain as two columns, sub-questions
  under their parent, the form's own answer colours. The option tones and the
  picked-choice questions are pinned against the client (INV-389). The zebra and
  the mono section labels are gone; the hairline rows and every `esc_` stay.
- <a id="department-emails-and-state-tax-rates-are-editable-via-the-a"></a>**Department emails and state tax rates are editable via the Admin
  tab.** Call Notes → Admin (manager-only) reads the current config
  from `getDepartmentEmails_()` / `getStateTaxRates_()` and writes
  changes to Script Properties (`CN_DEPARTMENT_EMAILS`,
  `CN_STATE_TAX_RATES`) via `saveDepartmentEmails` /
  `saveStateTaxRates`. Both save endpoints are manager-gated and
  write an `AdminConfigChange` audit row. Changes take effect
  immediately — no redeploy needed. CONFIG values in `Code.js` serve
  as the fallback when no Script Property is set. Since cycle 9 (L-12)
  `getStateTaxRates_` and `getUpdateSuggestions_` SANITIZE on read
  (whitelist-rebuilt — string→finite-rate 0–1 entries / deptName→
  array-of-strings), matching `getEmailTemplates_`/`getExternalLinks_`; a
  hand-edited property holding a scalar/array degrades to the CONFIG
  fallback instead of being returned as-is (an out-of-range rate is
  dropped — that state has no tax rate until re-saved). Cycle-17 batch ⑤
  closed the one getter that sweep skipped: `getDepartmentEmails_` now
  whitelist-rebuilds on read too (string dept names → plausible email-string
  values, entry-wise; an EMPTY rebuilt map falls back whole to CONFIG — so a
  malformed hand-edited entry silently drops from the composer list until
  re-saved via the Admin editor), and `saveDepartmentEmails` REJECTS
  comma/semicolon department names + bounds them 1–60 chars — a
  "Billing, West" name round-tripped as TWO phantom departments through
  every `drSplitDepts_` consumer (the INV-131 dedup, the Incoming inbox,
  per-dept SLA and `deptStats`).
  **AMENDED (cycle 23 ADM-06, 2026-10-02):** a BLANK rate is refused, naming
  every blank state ("Enter a rate for NM, AZ (0 for no tax) …"), and nothing
  is saved. It used to be skipped, which deleted the state from the map — and
  from the composer's State list, with no way to add it back in the app. A
  zero is a rate. The rows → map rule is one pure helper,
  `cnRateMapFromRows_`.
  **AMENDED (cycle 23 CORE-04, 2026-10-02):** a deliberately-cleared
  department map stays EMPTY, as the tax rates and update suggestions already
  did (C5); it used to fall back to CONFIG's real department addresses. The
  client still refuses an empty save; this closes the direct-RPC path.

- <a id="runtime-feature-toggles-via-a-registry-the-admin-tab"></a>**Runtime feature toggles via a registry + the Admin tab.** A
  manager-flippable boolean store lets features be turned on/off live,
  no redeploy. `FEATURE_FLAGS` (a `Code.js` constant) is the single
  source of truth — `{key, label, description, default, scope, danger}`
  per flag; **only registry keys are honored**, and each `default`
  mirrors the legacy CONFIG constant so migrating a read to `getFlag_()`
  is a behavioral no-op until a flag is set. `getFlag_(key)` reads the
  Script Property `CN_FEATURE_FLAGS` first (sanitize-on-read → corrupt
  blob degrades to defaults; unknown key → fail-safe `false`), else the
  registry default. **`scope` is the load-bearing decision:** `client`
  flags only gate UI (delivered on `empState.flags` +
  `deptConfig.flags`, read via the `flagOn_()` client helper);
  `server`/`both` flags are ALSO checked server-side in their endpoint —
  hiding a button never disables an endpoint (INV-02/S30). The migrated
  set is `showTeammateStatus` / `showTeammateType` /
  `enablePtoTracking` (all `both`) / `voiceInput` (`client`); the first
  custom flag is `oopSalesTax` (`client`, gates the OOP subform's
  sales-tax field + the email's tax line); `employeeImmediateAdjust`
  (`both`, default off) gates the employee "Apply now" immediate punch fix
  alongside the #4a approval queue — server-enforced in `recordPunch`'s
  adjustment path so hiding the button can't be bypassed; `managerDailyBrief`
  (`server`, default off — the registry's FIRST pure-server-scope flag,
  INV-151; `spanishAutoAssign` (`server`, default off, 2026-09-11) is its
  sibling — it gates trigger #21, `autoAssignSpanishThreadsScheduled`) gates the consolidated manager morning brief + the four
  digest-suppression branches (email routing only — no client UI reads it,
  so it never rides `getClientFeatureFlags_`/`cnFlagsVersion_`). `getFeatureFlags` /
  `saveFeatureFlags` are manager-gated (INV-57 family, `AdminConfigChange`
  audit). **Flip semantics:** flags are consulted at request boundaries,
  never mid-transaction (a flip can't interrupt an in-flight locked
  write); the server honors a flip on the next RPC, while client UI lags
  until its next config fetch — page load, view enter, OR the 60s Call-Notes
  ambient poll, which carries a `flagsVersion` (`cnFlagsVersion_`) and refetches
  `getCallNotesDepartments` on change (`cnRefreshConfigForFlags_`), collapsing
  the client staleness window to ≤60s while a rep is in Call Notes. So a stale
  client either keeps working (display flags) or gets a clean
  failure-toast when a server-enforced kill-switch rejects the next call.
  `danger` flags (`voiceInput` = HIPAA/BAA; `enablePtoTracking` =
  stateful, don't flip mid-cycle) require a `uiConfirm({tone:'danger'})`
  in the Admin UI. Pinned by the `getFlag_` / registry-integrity Node
  tests.
  **Amended (cycle 26 F18): a save is a merge of what the caller changed.**
  The page sends every toggle it shows; the server used to store exactly
  that, so a page left open put back a flag another admin had turned off.
  `saveFeatureFlags(flagMap, baseline)` takes what the page loaded and writes
  only the toggles that differ from it, onto the overrides as stored now,
  inside the ScriptLock (`adminSettingsMerge_`). The retention panel's save
  works the same way and, because a day count has more than two values,
  REFUSES when someone else moved the same window meanwhile. Rejected: a
  version stamp per blob (the scan's ST3 — it would cover every admin blob,
  and is a separate piece of work); last-write-wins with a warning (the
  purge windows are irreversible). A page from before the deploy sends no
  baseline and is told to reload.
- <a id="stale-flag-badge-on-the-manager-cn-landing"></a>**Stale-flag badge on the manager CN landing.**
  `managerGetUnresolvedActionCount` scans the flag + resolved columns
  (2 cols only, not full rows) across all enrolled reps' Sheets and
  returns `{ count, partial }` — `partial: true` when a rep's Sheet could
  not be read, making the count a LOWER BOUND (cycle-17 batch ②, INV-187;
  the client renders `≥ N … · some rep Sheets unreadable`, including at
  N=0 where it previously rendered nothing). The Team Notes view renders
  the count as a badge on page load. A CLEAN result is cached 2 min
  (`CN_UNRESOLVED_CACHE_KEY`, TTL-only freshness like the ambient
  cache, INV-43 — badge-appropriate) so the landing doesn't re-scan
  every rep's Sheet on each open; a PARTIAL round is never cached
  (INV-129 — the old shape cached the undercount for the full TTL).
- <a id="client-side-undo-window-handles-midnight-wrap"></a>**Client-side undo window handles midnight wrap.**
  `timeDiffSecondsClient` computes `86400 + diff` when the raw diff
  is negative (punch at 23:58, now at 00:02), capping at
  `SELF_UNDO_WINDOW_SECONDS` so yesterday's punches don't falsely
  appear eligible; eligibility requires a NON-NEGATIVE diff (cycle-8:
  the -1 "malformed/beyond-window" sentinel satisfied `<= 300`, so a
  stale post-midnight list rendered undo buttons on everything). The
  server re-validates independently — and since cycle 8 it actually
  ACCEPTS the wrap (INV-23's today-or-yesterday elapsed-ms window),
  so the button works instead of dead-ending in a server error.
- <a id="bulk-approve-deny-fires-parallel-rpcs"></a>**Bulk approve/deny fires parallel RPCs.** The manager Pending
  Time Off section has checkboxes + a bulk bar when 2+ requests are
  pending. Bulk approve/deny calls `updateTimeOffStatus` once per
  checked request in parallel. Each call acquires its own
  `ScriptLock` independently, so the operations serialize safely.
  A single toast summarizes successes vs. failures; the dashboard
  refreshes once all RPCs complete.
- <a id="dashboard-analytics-are-computed-from-existing-data"></a>**Dashboard analytics are computed from existing data.**
  `getManagerDashboard` derives `punchTrend` (daily punch counts for
  today + the 7 prior days = 8 bars, roster-filtered since cycle-10 C11 —
  off-roster/TEST_-remnant ids no longer inflate it) and `toSummary`
  (approved/pending/denied time-off
  requests for the current month) from the `adpRows` and `toRows`
  already loaded by the function — no additional Sheet reads. The
  client renders an inline SVG bar chart and a color-coded summary
  card.
- <a id="pto-balance-reconciliation-drift-detection"></a>**PTO balance reconciliation (drift detection).** `getPtoReconciliation`
  (manager-gated, read-only) detects the H1 bug class — a rep with more
  than one *Approved* time-off row on the same date was double-deducted.
  For each (rep, date) the legitimate charge is the single largest
  deduction; any additional approved rows are over-charge, summed per
  bucket (annual/sick). It returns only reps with drift, plus their
  duplicate dates + current stored balances. Absolute balances can't be
  recomputed (no recorded initial allotment), so this targets the
  detectable, high-value signature rather than a full audit. The manager
  view lazy-loads it into `#mgr-pto-recon` and renders a danger card ONLY
  when drift exists (invisible when clean). `getPtoReconciliation` itself is
  **read-only**; the companion `fixPtoReconciliation` (manager-gated, locked,
  surfaced as the uiConfirm-gated "Credit & reconcile" button on the drift
  card) does the correction — per duplicate date it keeps the single largest
  deduction and sets the extra Approved rows' status to `'Reconciled'` (a value
  every status reader ignores — dashboard counts, calendar, reconciliation
  itself, the INV-94 dup-guard), then credits the server-recomputed over-charge
  back to the balances via `adjustLeaveBalance_`. Idempotent by construction:
  the neutralized rows are no longer `'Approved'`, so a re-run finds no
  duplicates and credits nothing. New requests can no longer create duplicates
  (INV-94), so this surfaces pre-fix damage. Pinned by
  `test_getPtoReconciliation_detectsDoubleDeduct` +
  `test_fixPtoReconciliation_creditsAndIdempotent` (INV-99 / INV-102).
  **AMENDED (cycle 23 TC-06 + TC-04, 2026-10-02): no Reconciled row without a
  credit that landed.** With tracking off, `adjustLeaveBalance_` writes nothing,
  yet the fix marked the rows Reconciled (so they could never be detected
  again) and audited `creditedAnnual=N`. It now refuses up front when tracking is
  off or the rep's PtoEnabled is FALSE, and a credit that writes nothing inside
  the run is a failure that reverts the rows. Both the detector and the fix now
  count what each approval actually TOOK (`toRowCharge_` — the recorded
  `Deducted` cell, else the type), so a duplicate that took nothing is no
  over-charge; and the detector skips PTO-off reps, whose card would otherwise
  offer a fix that must refuse.
- <a id="cn-card-actions-use-a-primary-secondary-split"></a>**CN card actions use a primary/secondary split.** Frequently used
  actions (flag-action, flag-training, pin, copy, email) are always
  visible. Less-frequent actions (urgent-toggle, flag-review, resolve,
  edit, find-prior-TRX) are behind a chevron-down `data-cn-action="more"`
  toggle that opens an inline `cn-more-menu` popover.
- <a id="card-level-urgent-toggle-lives-in-the-more-menu"></a>**Card-level urgent toggle lives in the More menu.** A saved note can
  be flagged urgent from its card via a danger-toned button
  (`data-cn-action="flag-urgent"`) in the `cn-more-menu` popover — the
  placement resolved the old "primary-vs-secondary action row is tight"
  deferral (the row stays at its frequently-used set). Unlike
  action/training/review, urgent never touches the `FlagType` column:
  the dispatcher routes to `cnToggleUrgent_`, which optimistically
  toggles membership of `'urgent'` in `subformData.flags[]` (NOT
  `note.flagType`) and calls `setCallNoteFlag(noteId, 'urgent')` — the
  server's urgent branch (INV-77) flips the same array. Shares the
  `_flagInFlight` guard (INV-56) so a double-click can't fire two
  clobbering RPCs. Urgent notes render a danger-toned inset ring
  (`.cn-card.is-urgent`, declared after the `flag-*` + `stale-action`
  rules so its source order wins the ring color) plus a danger `urgent`
  pill. `cnIsUrgent_(note)` + `cnUrgentPillHtml_(note)` are the single
  source of truth for both, shared by the rep card and the manager
  read-only card (`cnMgrRenderReadonlyCard_` shows the ring + pill
  informationally — no toggle, staying read-only per S26). Pinned by
  `cnIsUrgent_` / `cnUrgentPillHtml_` client-harness tests.
  **Amended (28post Batch 3, 2026-12-23):** the flag now decides whether the
  note's next department email goes out as urgent — the composer's Urgent box
  starts from it, and the note's flag is made to match the email that was sent.
  Changing it on a card afterwards does not change a request already sent;
  sending the email again does ([p28-b3](#p28-b3)).
- <a id="email-subforms-are-color-coded-by-type"></a>**Email subforms are color-coded by type.** `sf-shipping` /
  `sf-resupply` = green left border, `sf-close` = red, `sf-oop` =
  orange. Matches the legacy email identity palette. The email
  composer form step also shows a "Note Reference" panel at the
  bottom with all 7 note fields so the rep can cross-check while
  composing.
- <a id="email-composer-modal-is-draggable-resizable"></a>**Email composer modal is draggable + resizable.** The title bar
  has `cursor: move` and a `mousedown` handler
  (`cnStartDragModal_`) that repositions the modal via
  `position: fixed`. The modal also has `resize: both` for the
  browser's native resize grip.
- <a id="keyboard-shortcuts-accelerate-the-call-notes-hot-path"></a>**Keyboard shortcuts accelerate the Call Notes hot path.**
  Ctrl/⌘+Shift+C saves & copies (moved off plain Ctrl/⌘+Enter in the
  2026-06-12 r3 feedback round — too close to the Enter-nav muscle
  memory; plain Ctrl/⌘+Enter is now unbound). Ctrl/⌘+Shift+Enter
  saves & opens the email composer. Ctrl/⌘+1/2/3 toggle
  action/training/review flags on the active form. Ctrl/⌘+Shift+Backspace
  clears the form (cycle 25 F23, operator 2026-10-15 — it was plain
  Ctrl/⌘+Backspace, the system's "delete previous word" / "delete to line
  start", and a rep editing a word mid-call cleared the whole note). Ctrl/⌘+/ or bare ? opens a shortcuts help
  overlay. Shortcuts only bind in the Log view's active form; the
  ? handler skips when focus is in an input/textarea. The help
  overlay uses the shared `.overlay` pattern (Escape closes it).
- <a id="training-q-a-tray-surfaces-manager-answers-on-the-log-view"></a>**Training Q&A tray surfaces manager answers on the Log view.**
  A collapsible "Training Answers" section renders between the
  pinned tray and the filter bar, showing the rep's last 5
  training-flagged notes that have a manager reply (from
  `getMyTrainingQA`). An "Answered" filter chip also appears in
  the filter bar. Both give the rep visibility into manager
  feedback without navigating to History.
- <a id="history-view-supports-date-ranges"></a>**History view supports date ranges.** The History tab defaults
  to "Last 7 Days" with From/To date inputs and presets (Yesterday,
  Last 7 Days, Last 30 Days, This Week, Last Week). Multi-date
  results render as **collapsible per-date groups**: each date is a
  `.cn-hist-group` with a clickable metadata header (caret + note count
  + per-flag-type count chips — urgent/action/training/review, plus an
  info-toned OUTBOUND count since the round-1 follow-ons (2026-08-24;
  `.cn-hg-outbound`, rendered only when > 0 so an all-inbound day is
  byte-identical) — from
  `cnHistGroupChips_`) that toggles the group body via
  `cnToggleHistGroup_` (`.collapsed` class). Single-date mode
  (start === end) uses the original `getMyCallNotes`
  endpoint; ranges use `getMyCallNotesRange` (90-day cap). The
  client stores both `CN_STATE.historyDate` (start) and
  `CN_STATE.historyEndDate`. **History honors `CN_STATE.filter`
  (cycle-8 M-10)** — the Log quick-chips' "jump to History filtered"
  now works: `cnRenderHistoryStack_` filters via `cnNoteMatchesFilter_`
  and renders a clearable `.cn-hist-filterpill` so the active filter is
  never invisible state. Range loads carry a current-selection guard
  (cycle-8 M-8): a response for a range the rep has since moved off is
  dropped, so a slow "Last 30" can't overwrite a fast "Yesterday".
- <a id="manager-cross-rep-search-in-team-notes"></a>**Manager cross-rep search in Team Notes.** A Search tab in the
  Team Notes view calls `managerSearchCallNotes` with the same
  All/Caller/Issue field tabs as the rep search. Results show
  `repName` on each card. 500-result cap.
- <a id="stats-drill-down-links-to-per-rep-view"></a>**Stats drill-down links to Per-Rep View.** Rep names in the
  Stats tab are clickable — clicking one navigates to the Per-Rep
  View for that rep and the same date.
- <a id="email-department-display-on-note-cards"></a>**Email department display on note cards.** A sent note shows which
  departments the email went to as a readable, info-toned **`cn-sent-pill`**
  (`cnDeptEmailPillHtml_`) in the caller line — it wraps the dept label instead
  of ellipsis-truncating it, with the send timestamp in the `title`. The mail
  ACTION button (sent state) is just the icon (click = send again). Used by both
  the rep card and the manager read-only card (its `sentPill`). Replaced the old
  truncated inline `.cn-email-depts` text-on-the-button (that class is gone).
- <a id="a-quoted-price-is-a-commitment-so-the-picker-inserts-and"></a>**A quoted price IS a commitment, so the picker inserts and the SEND
  re-verifies (OOP-B, operator 2026-09-16).** The operator's answer to "how
  binding is a quoted OOP price?" was that the rep processes payment on that
  same call. That single fact set the design. Three routes were considered:
  (a) the rep looks the price up in the drawer and types it — no machinery, no
  guardrail against a typo reaching a customer; (b) a picker in the external
  composer that inserts a formatted line; (c) a real template token
  (`{oop:ITEM}`). (c) is the most elegant and the most fragile — a template
  outlives the catalog, and a token that no longer resolves, in an email already
  sent, is the worst of the three. **(b) shipped**, with the number staying
  server-sourced end to end, which is the entire point of not having reps read
  the sheet.

  What "server-sourced" had to mean is the non-obvious part. It is not enough
  that the picker got the number from the server once: a lookup at 10:02 and a
  send at 10:40 can straddle an operator edit, and a textarea is a textarea. So
  `sendExternalEmail` rebuilds each quoted line from the LIVE sheet and refuses
  unless the message still carries it — a stale price, a vanished item, a
  blanked price, an unreadable store and a hand-edited line each refuse with
  their own message, because they are five different problems with five
  different fixes. A line the rep DELETED is not an error: nothing was quoted,
  so nothing is audited.

  **The boundary is stated rather than implied**, in the code and in a pin: a
  rep who overtypes the figure defeats this, exactly as one who types a price
  for an item they never picked does. The promise is that a price the PICKER
  inserted is server-sourced and current — not that no wrong number can reach an
  email. The second is unachievable from a free-text body, and claiming it would
  be the more dangerous error. Verification runs before token creation, the PDF
  fetches and the send, so a refusal costs nothing. The quoted prices ride the
  existing `ExternalEmailSent` audit row — item, exact price, effective date,
  and still the recipient DOMAIN only: g36's minimization is not relaxed by the
  quote being commercially significant. INV-208.
  **Batch 1 of the 2026-09-17 /broad-scan (F-01):** the verify path keyed the
  live sheet by column A while OOP-C had moved the picker's name to the
  header-discovered Item column, so on the operator's sheet every quoted send
  was refused — closed, as designed, but for a listed item. The verifier now
  keys `byName` on `oopNameCol_(headers)`; INV-213 makes "one resolver per
  operator tab" the rule and the OOP-B fixture carries the operator's shape.

  **AMENDED (cycle 22 K7, 2026-09-23):** a quote carries the item's CODE as
  well as its name, and the send verifies it against every row with that name,
  narrowed by the code. A line verifies if ANY candidate row still produces it,
  so a price picked from the second of two same-named rows can be sent; a
  changed price on that row is still refused, with that row's figure.

  **AMENDED (cycle 23 KB2-7, 2026-10-01):** "still produces it" means the line
  appears WHOLE in the message — a substring match let a picked "$100" verify
  inside a hand-extended "$1000".
- <a id="which-eligibility-restrictions-lift-out-of-pocket-is-a-rule"></a>**Which eligibility restrictions LIFT out of pocket is a RULE, not a
  table (ELIG, operator 2026-09-16).** The OOP sheet's `Area Eligibility` column
  states the rule for an order going THROUGH INSURANCE. Paying out of pocket
  transforms it, and the operator gave three examples: `Open` stays open; `TX`
  becomes the whole US; `100 miles of Dallas or San Antonio` stays 100 miles.

  Writing down those three rows would have been the obvious move and the wrong
  one — the fourth value, whenever it arrives, would get answered by whoever was
  looking at the table that day. The generalisation is:

  > **A restriction that exists because of WHO IS PAYING lifts when nobody is
  > billing insurance. A restriction that exists because of HOW IT PHYSICALLY
  > GETS THERE does not.**

  A state limit is licensure and network — it lifts. A delivery radius is a van
  — it does not. **UNKNOWN never lifts**, and that is the load-bearing line: a
  value the parser could not read might be a delivery constraint, and lifting it
  is the one guess that puts an undeliverable order in the system.

  **Both verdicts are shown, labelled, rather than behind a payment-method
  toggle.** The question a rep actually has mid-call is "can we deliver this, and
  does paying out of pocket change the answer?" — a toggle makes them ask it
  twice, and it is also the honest rendering of a column that genuinely means two
  things.

  **AMENDED 2026-09-21 (T4): when the two verdicts AGREE the ROW collapses, and
  the CLAIM does not.** The rule above is about DECIDING between the two answers,
  and when they agree there is nothing to decide — while the duplicate row is
  precisely what made a real disagreement hard to spot, which is the case the
  pair exists for. So an agreeing pair renders once, labelled "Through insurance
  or out of pocket", which names both routes and so can never be read as an
  answer about only one of them. A disagreement still renders as two labelled
  rows, unchanged. Nothing is behind a toggle in either case, which is what the
  original decision actually forbade. Agreement is STRICT — verdict, near AND
  why must all match: a near-boundary yes is not a flat yes, and two yeses
  reached for different stated reasons are two facts, so collapsing either pair
  would state one as the other. `eligVerdictsAgree_` is driven over all four of
  those cases, because a pin that merely read `.why` out of the source stayed
  green when a bite made the comparison ignore it.

  A radius NO is CERTAIN while a radius YES near the boundary is not,
  which is the opposite of what "straight-line is only an estimate" suggests: a
  straight line is never longer than the drive, so over-the-limit is over either
  way, and a close YES says so rather than implying precision. INV-209.

  **AMENDED 2026-09-22 (T7): the fourth value arrived, and the rule answered
  it.** The operator's scooters are eligible in a list of named service cities.
  Asked whether that lifts out of pocket, the generalisation above settles it
  without a new table row: a city service list is HOW IT PHYSICALLY GETS THERE,
  so it does NOT lift — a scooter outside a listed city is unavailable either
  way. That is the test the 2026-09-16 decision was written to survive, and it
  did.

  Two things came with it. **`cities` DELEGATES rather than enumerating:** the
  column says "listed cities" and the engine reads the city rows in
  `LocationAcceptance`, so a new service city is one row in one place instead of
  an edit to every scooter row in the pricing sheet. This is not a reversal of
  the rule that kept city rows out of verdicts — that ruled out city rows as an
  INDEPENDENT overlay that could silently contradict the column, and a value
  that explicitly hands the question to the list is the opposite of a second
  opinion. It is also the shape the radius rule already had: the column states
  the RULE, the registry supplies its PARAMETER, exactly as it already supplied
  the warehouse address.

  **And rules now COMBINE**, because the operator's answer was that either the
  distance or the city qualifies. In a union any branch's YES is a YES; a solid
  YES outranks a near-boundary one, so nobody is warned about a boundary another
  rule already cleared; every branch speaks in the explanation, so a rep can see
  both were checked; and an UNMEASURABLE branch beside a plain NO is UNKNOWN,
  never NO — the one fold that would quietly turn "we could not tell" into "not
  eligible". An unreadable clause takes the whole cell down with it, for the
  same reason UNKNOWN never lifts. INV-236, INV-237.

  **And a radius can be about the NETWORK (T7b, the same day).** Most items
  reach 100 miles from ANY warehouse; the ones naming Dallas or San Antonio are
  the technician-built exceptions. `N miles of any warehouse` names nothing and
  resolves against the registry at CHECK time — the same delegation, so opening
  a warehouse extends every item written that way with no edit to the pricing
  sheet. Two consequences are part of the decision rather than details of it:
  the NAMED form matches whole words only, because a substring hit silently
  widens a narrow rule; and an over-limit distance with any warehouse
  UNPLACEABLE is UNKNOWN, not NO, because the unplaced one might be nearer — a
  rule spanning the whole registry makes that common rather than rare.
  INV-239.

  **Batch 2 of the 2026-09-17 /broad-scan (F-15):** the geocoder's SERVICE
  failure (quota, denial, throw) is its own return shape and reaches the rep as
  "the address service could not be reached (<status>) — not a problem with
  the address"; the bad-address message is reserved for ZERO_RESULTS. Same
  batch, F-04: the eligibility filter scores through the ONE scorer the price
  lookup uses (name OR code), so a by-name query no longer reports "No item
  matched" for a listed item (INV-213).

  **AMENDED (cycle 22 K1 + K3 + K4, 2026-09-23):** the grammar reads EVERY
  distance clause: each distance governs the names after it (equal distances
  merge; different ones are a union), and a name before the first of two
  distances cannot be assigned, so the value is unknown. Nothing the operator
  wrote is dropped: a restricting Open parenthetical, or any word left in a
  distance clause beyond its connectives, makes the value unknown, and unknown
  still never lifts. The city list reads a State cell as a code or a full name
  and normalises city spellings (Ft/St/Mt, punctuation); a listed city whose
  State cannot be read answers "cannot tell". The Accepts column stays
  display-only — what it should decide is still the operator's call.

  **AMENDED (cycle 23 Batch 2, 2026-10-01):** T7's union of a state and the
  city list needs the operator's own "or" — "TX or listed cities" is still
  either-one (and still lifts out of pocket), but "listed cities, TX" /
  "(TX)" reads "cannot tell", because there the state most plausibly QUALIFIES
  the list, and the two readings are nationwide versus a few cities (KB2-1). A
  city row with a BLANK State is "cannot tell" for that city rather than a
  match in every state: the old "blank = any state" reading was written when
  city rows only displayed, and since T7 they decide (KB2-5). If the operator
  means "any state", the follow-on is an explicit marker, not a blank. Also:
  "TX or OK" is Texas and Oklahoma (KB-1), an Open note must wholly elaborate
  "anywhere in the US" (KB2-2), overlapping warehouse names resolve
  longest-first (KB2-4), and an address outside the US is refused (KB2-3).
- <a id="price-and-area-eligibility-are-one-panel-because-they-are"></a>**Price and area eligibility are ONE panel, because they are one
  question asked of one table (operator 2026-09-18).** They shipped as two
  cards two days apart and the split was an artefact of that order, not a
  distinction a rep makes: both read `OopPricing`, both resolve the row through
  `oopRowObj_`, and "what does this cost" and "can we get it there" are asked in
  the same breath on the same call. The split had a cost that a layout review
  would not have found — each panel chose its own subset of the row and its own
  renderer, and they diverged into quoting different prices for the same item
  (g126). So the merge is the structural fix, and the layout follows from it
  rather than the other way round.

  The ITEM is the key and the ADDRESS is an optional upgrade, never a gate: with
  an item alone the panel answers with prices and NO verdicts, because nothing
  was checked and nothing may look checked, and it says what an address would
  add rather than leaving the empty field to imply it. This is also why an
  eligibility failure degrades instead of erroring: as two panels an outage cost
  the rep eligibility only, since the price sat in the card above, and a merge
  that let the same outage blank both would have spent a capability on a layout.
  The banner states that no verdict was reached and hands the server's own
  reason through verbatim — from the client, "the address is wrong" and "the
  service is down" are not distinguishable, and they send a rep to two different
  next actions (g128).

  The band lives in the LANDING HOST, never in the section renderers. The same
  two sections render into the ~340px Ctrl/⌘+K drawer, and a renderer that knew
  about columns could not serve both. That also produced the one rule g50 does
  not cover: the band is an explicit ratio and takes g50's two independent
  triggers, but the Item/Address pair inside it uses `auto-fit`, because the
  drawer is ~340px wide on a 1920px desktop with `data-compact` unset — a
  viewport rule and a pop-out rule would BOTH pass while the two fields rendered
  at 160px each. A breakpoint can only describe hosts the breakpoint can see.

- <a id="the-operator-maintained-lookup-tables-are-named-tabs-in-the"></a>**The operator-maintained lookup tables are NAMED TABS in the KB store,
  not stores of their own (operator 2026-09-16, decided the day OOP shipped).**
  OOP pricing launched as a ninth spreadsheet with its own `OOP_SS_ID`. The
  operator asked the same day whether it could fold into `INTAKE_SS_ID` to save a
  Script Property. It could not, and the reasoning is worth keeping because the
  question will be asked again about some other table:

  - **Intake is PHI and the app WRITES to it.** Pricing there means anyone
    maintaining prices needs edit access to patient submissions. That is the
    disqualifier, and it applies to any read-only reference table.
  - **The saving was not real.** Script Properties are capped by BYTES (g07);
    per Batch Q the advertised entry caps were never the binding constraint. Two
    string ids cost nothing, so "one fewer property" is never the argument.
  - **The move would have failed silently.** See g121.

  `KB_SS_ID` was the right home because `InsurancePayors` was already there: the
  same class (PHI-free by policy), the same maintainer, the same read-only
  access pattern, read through a named tab — and `searchOopPricing` already
  reuses that lookup's scorer. **The test for "does this reference table belong
  in the KB store" is that list, not the property count.** `OopPricing` and
  `LocationAcceptance` joined it; nine stores became eight.

- <a id="external-email-for-customers-and-providers"></a>**External email for customers and providers.** A standalone
  "Send External" button on the Call Notes Log view opens a modal
  for sending branded emails to customers or providers — not tied
  to a specific note (though optionally linkable). The modal offers
  recipient type (customer/provider), email + name, form attachment
  checkboxes from `CONFIG.CALL_NOTES.FORM_CATALOG`, and an optional
  message. PDFs are fetched from the repo's `/forms/` folder via
  `UrlFetchApp` from `CONFIG.CALL_NOTES.FORM_BASE_URL` (raw GitHub
  URL). Customer emails use a warm tone; provider emails use a
  clinical tone. Both use `CN_EMAIL_PALETTE` brand colors. The
  `sendExternalEmail` endpoint stamps `subformData.externalEmails[]`
  on the linked note (if any) and writes an `ExternalEmailSent`
  audit row. Adding a form: upload the PDF to `/forms/` in the repo,
  add an entry to `FORM_CATALOG`, redeploy.
- <a id="interactive-fillable-web-forms-via-token-gated-public-route"></a>**Interactive fillable web forms via token-gated public route.**
  The `?form=<token>` route in `doGet` serves `form_public.html` —
  a standalone, UMS-branded, mobile-responsive page where external
  recipients fill out forms digitally. Tokens are UUID-based, stored
  in the `FormTokens` sheet tab, and expire after
  `CONFIG.FORM_TOKEN_EXPIRY_HOURS` (72h). Each token is one-time-use
  (status transitions: pending → submitted or expired). Three form
  templates: EAA (Economic Assistance Application), PT/OT Rx, and
  Seating Evaluation — each with a canvas-based signature pad
  (mouse + touch). A HIPAA privacy notice with consent checkbox
  gates form field visibility. Submissions are stored in the
  `FormSubmissions` sheet tab, the creating rep is notified via
  email, and the linked call note (if any) gets a
  `subformData.formSubmission` stamp. The external email modal
  offers a per-form toggle: "Attach PDF" vs "Send as fillable form"
  — fillable forms generate tokens and embed "Complete this form"
  CTA buttons in the email body. Reps can pre-fill key fields
  (patient name, dates) before sending.
  **AMENDED (cycle 23 FORM-2/3/5 + CN-4, 2026-10-02):** a note keeps EVERY form
  submitted on it — `subformData.formSubmissions` (oldest first, one per token),
  with `formSubmission` kept as the latest for the old key — and the card shows
  one pill each, stacked. The email's "expire in N hours" is
  `FORM_TOKEN_EXPIRY_HOURS`, the value the token is stamped with. The
  submission notice goes to the creating rep only while they are on the roster,
  otherwise to MANAGER_EMAILS saying why. The FormSubmissionReceived witness
  names the token by reference (S4). When one of several links in an email
  fails to create, the links already made are voided and the email is not sent.
- <a id="in-app-form-submission-viewer"></a>**In-app form-submission viewer.** Once a recipient submits a
  fillable form, the rep who sent it can review the entered data
  without opening the `FormSubmissions` sheet. Note cards carrying a
  `subformData.formSubmission` stamp render a clickable `.cn-form-pill`
  ("form") — present in every `cnRenderCard_` view (Log / History /
  pinned tray). Clicking calls `getFormSubmission(token)`, which is
  caller-scoped: the server verifies the calling employee created the
  token (`FormTokens.CreatedBy`) before returning the humanized
  field/value pairs + signature image, rendered in a read-only modal
  (`cn-form-sub-overlay`). It is NOT a public endpoint (requires
  `getEmployeeInfo_`). The rep-facing endpoint is caller-scoped (a rep
  can't pull another rep's submission). A manager-side viewer also
  exists: `managerGetFormSubmission(repEmpId, token)` is manager-gated
  and scoped so the token must have been created by the selected rep
  (`FormTokens.CreatedBy`); it's surfaced via the form pill on the
  Team Notes Per-Rep read-only card and reuses the same read-only
  modal. Both share `buildFormSubmissionResult_`. Pinned by
  `test_cn_getFormSubmission_callerScoped` +
  `test_cn_managerGetFormSubmission_gatedAndScoped`.
  The modal renders a server-built **branded card** (`submissionHtml` on
  the result, from `buildFormSubmissionCardHtml_`) — the navy-header
  responses table + embedded signature image — so the in-app view matches
  the submission email. It's injected via `innerHTML` and is safe because
  every field is `esc_`-escaped server-side (same INV-89 discipline as the
  email-preview body); the client keeps the old label/value list as a
  fallback when `submissionHtml` is absent. The render markup
  (`buildFormSubmissionTableHtml_` / `buildFormSubmissionSigHtml_`) is the
  single source of truth shared by the in-app card AND the rep
  notification email (`buildFormSubmissionHtml_`). A fillable form sent via
  "Open Email" with NO saved note (empty `noteId`) is never stamped onto a
  note (`submitFormByToken` stamps only `if (noteId)`), so it has no
  `.cn-form-pill` — the **Sent Forms** tab (below) is the in-app surface for
  those.
  **AMENDED (cycle 23 CNUI-03, 2026-10-02):** the viewer (rep and manager)
  paints only the answer to its CURRENT open — a late answer never re-opens a
  closed viewer or draws a previous submission (`CN_VIEWER_SEQ`).
- <a id="sent-forms-tab-rep-facing-read-only"></a>**Sent Forms tab (rep-facing, read-only).** A Call Notes tab
  (`callNotesForms` → `enterCallNotesFormsView`) listing every fillable
  form the rep has sent. Backed by `getMySentForms`, caller-scoped to
  `FormTokens.CreatedBy` (a rep sees only their own tokens), newest-first,
  with a derived status chip — pending / submitted / expired, where a
  pending token past its `ExpiresAt` reads as expired on the fly even if
  the status cell wasn't flipped by a visit. Closes the standalone-form
  gap: a form sent without a linked note is findable here. "View
  submission" reuses the caller-scoped, read-only `getFormSubmission`
  viewer. **Read-only throughout** — `getMySentForms` returns only token
  metadata (never the responses), and there is NO endpoint anywhere that
  edits a submitted form's responses (`FormSubmissions` is append-only:
  the sole write is the `appendRow` in `submitFormByToken`). That
  immutability is deliberate — a patient-signed submission is an attested
  record, so altering it would be both a HIPAA integrity-control
  (§164.312(c)) violation and an ethical one.
- <a id="intake-sent-tab-rep-facing-read-only-same-model-for-intake-s"></a>**Intake Sent tab (rep-facing, read-only) — same model for intake
  submissions.** A fourth Intake tab (`intakeSent` → `enterIntakeSentView`)
  listing the rep's sent PPD / PMD / PAP submissions, so reviewing what was
  sent no longer means opening the PHI spreadsheet. Backed by
  `intakeListMySubmissions` (metadata-only list across the three submission
  tabs, caller-scoped to the stored `repId`, manager sees all, newest-first,
  cap 100) + `intakeGetSubmission` (bounded id-column lookup, owner-or-manager
  scoped). The detail view re-renders answers against the client question
  banks/layouts (PPD: `INTAKE_PPD_Q`; ACCT: `INTAKE_PMD_CLIENT`/
  `INTAKE_PAP_CLIENT`) and, for PPD, the stored recommendations + the rep's
  accept/undecided/reject selections. Read-only throughout — the submission
  tabs stay append-only (same §164.312(c) discipline as Sent Forms). See
  INV-116.
  **AMENDED (cycle 22 I1, 2026-09-23): an amendment REPLACES the form; it is
  not an overlay on it.** The Amend flow parks the source's answers
  (`INTAKE_AMEND_PREFILL`) for the form view's enter to consume. Two paths
  leaked the rep's in-progress draft, which is another call's work and another
  patient, into a send marked AMENDED for the original patient. (1) A
  cross-language amend flipped the language through `intakeSetLang_`, which
  snapshots the form before re-entering and restores it after, i.e. after the
  amendment applied. (2) In either language, the enter restored the stored
  draft before consuming the amendment, so every answer the original left
  blank kept the draft's value. A parked amendment now skips the draft restore
  (`intakeAmendPending_`), and the language flip re-enters directly
  (`intakeReenterForm_`). The draft in storage is overwritten on the next
  keystroke, as it always was: an amend was never a merge. Verify: the I1 DOM
  pin (ES and EN) and the extended amend order pin.
  **AMENDED (cycle 23 INT-2, 2026-10-02):** amending a submission that is
  ALREADY amended is refused by the server, naming the newer one ("open the
  newest version … and amend that"); the guard used to be client-only, so a
  stale view or a second window dropped the first amendment's changes. And a
  product-catalog edit between preview and send is named as one ("The
  recommended products changed since you previewed") rather than "The form
  changed" — the preview ships an answers-only hash the send compares (INT2-4).

- <a id="form-submission-notification-renders-the-completed-form"></a>**Form-submission notification renders the completed form.** When a
  recipient submits a fillable form, `submitFormByToken` calls
  `notifyRepOfFormSubmission_` (best-effort, try/catch — never blocks the
  recipient's successful submit). The email is a branded HTML body
  (`buildFormSubmissionHtml_`) rendering every response in the navy-header
  table, plus two attachments: the signature as `signature.png`
  (`signatureDataUrlToBlob_` — Gmail strips `data:` `<img>` in the body, so
  the PNG is the reliable path) and a **best-effort** PDF of the whole form
  via `Utilities.newBlob(html,'text/html').getAs('application/pdf')` (the
  signature is embedded in the PDF's HTML; if the conversion is unavailable
  the email still sends with the HTML body + PNG). `formatFormFieldValue_`
  humanizes array/boolean/nested values for the table + plain-text
  fallback. The mirror case (B2): when a submission is rejected by the
  payload size caps (INV-96), `submitFormByToken` calls
  `notifyRepOfFailedSubmission_` (best-effort, try/catch — never blocks the
  recipient's error response) so a silently-rejected submission isn't
  invisible to the sending rep. The notice is PHI-free beyond the recipient
  address the rep already has, and names only the form + the size reason.
- <a id="cross-rep-manager-aggregates-are-cached"></a>**Cross-rep manager aggregates are cached.** Two parameterless
  manager aggregates that otherwise re-scan every enrolled rep's Sheet
  are whole-result cached: `getCallNotesTagTaxonomy`
  (`CN_TAXONOMY_CACHE_KEY`, 5 min) is eagerly invalidated by the
  tag-admin endpoints (`invalidateCnTaxonomyCache_` from
  rename/merge/archive) so the Admin table reflects a change
  immediately; `managerGetUnresolvedActionCount`
  (`CN_UNRESOLVED_CACHE_KEY`, 2 min) is TTL-only like the ambient
  cache (INV-43). Since the 2026-08-13 speed round `getTeamMetrics` is ALSO
  endpoint-result-cached (`team_metrics_v2:<from>:<to>`, org-wide,
  `CDR_CACHE_TTL`; put gated on a clean round — see the slow-tabs KDD).
  Open-ended substring search (`managerSearchCallNotes`
  without a date range) is intentionally NOT cached — speeding it up
  needs the full note text (a real index), which is out of scope; the
  date/column bounds (INV-46 reader) already cut its cell volume.
- <a id="paired-timezone-chip-signal-chip-vocabulary"></a>**Paired-timezone chip + signal chip vocabulary.** `.tz-chip` pairs
  the rep's local-tz and manager-tz time into a single two-segment
  chip (the second `.seg` auto-omits when the rep's tz matches the
  manager's). `.signals` is a wrapping row of `.sig` chips with
  `.hol` (info-toned holiday), `.team` (warn-toned teammates-off),
  and `.bal` / `.bal.neg` (neutral / destructive-toned projected
  balance) variants — surfaces the three actionable signals a
  manager needs before approving a PTO request, replacing the prior
  inline mono text rows. Both components live in `styles.html` and
  are consumed today by the manager dashboard's live-status cards
  and pending PTO queue. **Wrap contract (V-10, cycle-11 visual batch):**
  `.seg` is `white-space: nowrap` and the chip is `flex-wrap: wrap` — a
  time like "8:05 AM" must never break internally; on a narrow card the
  chip wraps BETWEEN segments (local time stacked over manager time).
  Offshore reps' two-segment chips wrapped mid-time on the 4-up
  live-status grid until this was fixed.
- <a id="time-clock-dashboard-the-clock-tab-is-a-two-column-dashboard"></a>**Time Clock → Dashboard (the Clock tab is a two-column Dashboard).** The
  `clock` tab (key + `enterClockCombinedView` handler UNCHANGED — only the visible
  LABEL is now 'Dashboard', so `?tool=clock`/`currentView==='clock'`/`umsLastView`/
  pop-out all keep working) renders a `.dash-grid`. **The whole TOOL's sidebar
  label was also renamed 'Time Clock' → 'Dashboard'** (the `timeClock` TOOLS-registry
  KEY + `?tool=timeClock` are unchanged — only the `label` string), so the sidebar
  now reads 'Dashboard' with the first sub-tab also 'Dashboard'. (`360px minmax(0,1fr)` — the
  `minmax(0,1fr)` is LOAD-BEARING for the carousel viewports; the SHELL-level
  twin is `.app-shell > * { min-width: 0 }` in `styles.html` — V-1, cycle-11
  visual batch: without it any wide intrinsic content (the CN form's rail)
  propagated min-content width and forced the whole 480px compact pop-out to
  scroll sideways). The greeting is a
  **full-width header bar** (`.dash-greet-bar`, a subtle panel) ABOVE the grid —
  with an "On the clock"/"On lunch" pill — not trapped in the right column (the
  earlier right-column placement left the page unbalanced). The whole dashboard
  view widens to `max-width:1480px` (via `.view-area:has(#dash-grid)`) since it's
  an app surface, not prose. **Left rail:** the existing `#clk-hero` — now just the
  sky clock with the white `.hero` card frame STRIPPED on the dashboard
  (`.dash-hero` zeroes bg/border/padding/shadow) so the gradient IS the card, not
  a clock boxed inside a white card; `#clk-hero` is KEPT so all clock machinery
  works — + shift-strip. **Today's Punches + teammate moved OFF
  the rail** into a 2-up `.dash-foot` row at the bottom of the main column (the
  rail was stacking them tall with blank space opposite); they stay visible in
  the compact pop-out because compact now hides `#dash-cards` (the briefing) but
  not `.dash-foot`. **Main column:** the briefing **carousels**, with the two
  metric carousels laid **2-up** (`.dash-pair`, `minmax(0,1fr) minmax(0,1fr)`,
  stacks < 1100px) and a **2-up extras row** below (`#dash-extra` → another
  `.dash-pair`), then the punches/teammate foot row. **Dashboard data is
  stale-while-revalidate cached** (`CLK_DASH.loadedAt`/`extraAt`, `CLK_DASH_FRESH_MS`
  60s): a re-render paints the cache instantly (no loader) and only refetches in
  the background when stale — `clkRefreshState_` re-renders the WHOLE Clock view
  on every window focus/visibilitychange (now also throttled 20s), which used to
  flash the dashboard loader on every alt-tab. Each carousel is a
  clipped `.dash-vp`/`.dash-trk` (transform-only slides) driven by a sliding
  **segmented chip** (`.dash-seg` + a translateX highlight pill; `clkDashSet_`
  switches period transform-only, reduced-motion-safe). **Carousel height fit:**
  `.dash-trk` is `align-items:flex-start` (so slides keep natural height — flex's
  default `stretch` would equalize them to the tallest) and `clkDashFit_(key)`
  pins each `.dash-vp` to its ACTIVE slide's `offsetHeight` (after render via
  rAF, on every `clkDashSet_`, and on a one-time-bound `resize`; skips a hidden
  0-height viewport). The `.dash-vp` **height** transition that animates the
  card grow/shrink is the ONE deliberate exception to the otherwise
  transform-only carousel motion — one element, user-triggered on a switch,
  neutralized by the partial's `prefers-reduced-motion` block. v1 ships two carousels —
  **Your numbers** (own) + **Team**/**Department** (whole-roster team aggregate;
  the N=3 cohort HIDE was DROPPED for this card by operator decision 2026-08-06
  — `getDashboardMetrics` uses `MIN_COHORT = 1` and `team: null` now only means
  "nobody reported at all"; INV-124's per-day My Stats series guard is
  UNCHANGED) — over **Yesterday / MTD / YTD**, fed by
  `getDashboardMetrics(periodKey)` (all three fetched up front, server-cached;
  cache key `dash_metrics_v4` at the time — the current key is INV-366's — it bumps with every payload-semantics change; since 2026-08-18 the key carries the rep-local DAY and the TTL is 21600s — the CacheService max, operator-approved: the CDR data does not change again once the daily import lands, and the day in the key rolls the cache at the rep-local midnight; a load BEFORE the import can pin the pre-import aggregate for up to 6h, while the Metrics tabs keep their 5-min caches).
  **BOTH cards open on MTD** (operator 2026-08-12; `CLK_DASH_DEFAULT_IDX`,
  DERIVED from the period list so a reorder can't repoint it). Asked for on the
  Department card and applied to both, because they sit side by side with
  independent chips and two adjacent cards opening on different periods reads
  as a bug rather than a default. **KPI banding + month-over-month deltas
  (same round):** `dashPctTone_(value, target, lowerIsBetter)` tri-tones ONLY
  the two rate metrics — % Answered against the shipped `CDR_ALERT_THRESHOLD` (since H2: the PUBLISHED dashboard target, with its amber band as the slack)
  (higher better) and Transfer % against `CONFIG.CDR_TRANSFER_TARGET_PCT`
  (LOWER better) — at/better than target = good, within `DASH_TONE_SLACK_PP`
  (5 points) = warn, beyond = crit. **Both thresholds RIDE THE PAYLOAD and are
  never mirrored client-side**, and a null target renders NO tone at all: a
  colour is a verdict, and Transfer % had no threshold anywhere in the app
  before this, so the operator can null the CONFIG key to switch its banding
  off rather than ship a verdict nobody chose. The MTD slide also carries a
  per-KPI delta against `prev` — the prior month's **same elapsed days**
  (`dashboardPrevRange_`, pure + Node-pinned), NOT the whole prior month:
  comparing 12 days of volume against 31 is an artifact that would read as a
  collapse every month and "recover" on the 31st. The day CLAMPS DOWN into a
  shorter month (Mar 31 → Feb 28/29), so the comparison can only under-report.
  **Volumes carry the arrow but no colour** — call load is not the rep's to be
  judged on, and % Answered already carries that dimension's verdict.
  **AMENDED (28post Batch 1, 2026-12-22):** the tone rule above is replaced —
  Transfer % is judged in five steps by the KPI cut-offs and % Answered through
  `mtAnswerTone_`; `dashPctTone_`, `CDR_TRANSFER_TARGET_PCT` and
  `DASH_TONE_SLACK_PP` are deleted — see [p28-b1](#p28-b1). The card
  foot NAMES the window ("vs Jul 1–23"), and a failed comparison read says
  "comparison unavailable" rather than silently dropping the arrows (INV-187);
  that round is also never cached (INV-129). MEASURED detail: `.dash-kpis` is
  `align-items: flex-end`, so on a card where some metrics have a comparison
  and some don't the delta-less KPI's label sat 14px low — the delta line is
  RESERVED (empty, aria-hidden) whenever the card has any comparison. **Annual PTO relocated** off the dashboard
  (already the `.pto-tile` on Time/PTO). Compact: the `?compact=1` pop-out
  collapses to the rail (`:root[data-compact] .dash-grid`); mobile
  (`max-width:860px`) stacks. (The earlier in-page `umsDashboardCompact` toggle
  was removed in the dashboard-feedback batch — its button sat inside the column
  it hid, so collapsing was a one-way trip; the pop-out already covers compact.)
  Every server string
  `esc()`'d; the team card's cohort guard is dropped per the operator decision
  above (the My Stats anonymized series keeps INV-124's). **Follow-ons
  (shipped):** (a) the **2-up extras row** (`clkRenderDashboardExtras_`) — a left
  card + a **Requests** card side by side. The left card is **Spanish Inbox** for
  Spanish-capable users (`canSeeSpanish`); **since design handoff PR 6
  (2026-09-02) everyone else gets the Requests card ALONE** (`.dash-pair
  .dash-pair-single`) — the pending-**Training** card (`clkDashTrainingCard_`)
  was RETIRED because its content is one of the six kinds the **Needs you**
  block above the carousels now lists (INV-184: the helper, its RPC branch and
  its skeleton twin are banned from returning). The **Requests** card shows the manager team aggregate
  (`deptStats`) or, for a rep, their own open/resolved (`getDeptRequests().mine`)
  — every agent now gets the extras row (previously only managers, via a
  Spanish↔Requests slider that was replaced). The Spanish card **surfaces
  pending-request previews** when there are open requests — a `mail`-iconed
  count + median-reply line + one request (requester · age · snippet) paged by a
  ‹ N/total › nav (`clkSpNav_`, wraps; `CLK_DASH.spIdx`), fed by a best-effort
  `getSpanishInboxPending(7)` — and **falls back to the count tiles** (Pending /
  Resolved / Median) when none are pending or the fetch errors. The snippet is
  PHI-adjacent but stays within the same `canSeeSpanish` gate as the rest of the
  card. (b) a **run-rate projection** —
  the pure, Node-pinned `dashProjection_(value, fromIso, toIso, periodKey)`
  projects an MTD/YTD volume to period end by elapsed fraction (≥3 days elapsed,
  not a complete period, volumes-only — never a rate), rendered as an "On pace
  for ~N answered by <EOM/EOY>" line on the own + team cards. (The full daily
  "cone" chart would need a per-day series in `getDashboardMetrics` — deferred.)
  The pre-dashboard layout decision (hero + shift-strip + ledger; coverage in the
  shift header) is below — those pieces still render INSIDE
  the rail.
  **Design handoff PR 6 (2026-09-02) — the Time Clock surface is TASK-FIRST.**
  (a) **`#dash-main` LEADS with a Needs-you block** (`#dash-needsyou`, rendered
  BEFORE `#dash-cards`) fed by `getMyPendingTasks()` — rep-callable
  (`getEmployeeInfo_`, a bare `{error}` READ gate), read-only, cached per rep
  for `PENDING_TASKS_CACHE_TTL` (120s) and **cached ONLY on a clean round**
  (INV-129). It folds SIX sources, each in its own try/catch that pushes its
  kind to `unavailable[]` rather than dropping it (INV-187) — **or to the
  additive `notConfigured[]` when the store behind it is deliberately unset
  (F2, cycle 19): honest in the payload, SILENT in the UI, and never a reason
  to skip the cache.** A no-fallback store left unset is not a failed read, it
  is a feature that does not exist on that deployment, and Storage Health
  already reports it (INV-186); before the split, a deployment with no
  `HR_DOCS_SS_ID` showed every rep "Couldn't check coaching, employee docs" on
  every paint forever, never reached the clean-empty state that makes the block
  disappear, and never wrote the 120s cache. The CLIENT needed no change —
  `unavailable` keeps its exact meaning and still drives both the warn line and
  the freshness gate — which is the sign the shape is right: deploy skew is
  safe in both directions. The six sources are training
  (`getMyTraining`, pending/overdue), coaching (`getMyCoaching`, open
  non-praise; overdue = `ageDays ≥ CONFIG.COACHING_UNACK_REMINDER_DAYS`), notes
  (`getMyMetrics(prevWorkdayIso_(today))` — the PREVIOUS workday, since CDR
  never lands same-day; the item exists only when `answered − noteCount > 0`,
  and a `noteCountUnavailable` round throws into `unavailable` rather than
  rendering "0 missing"), requests (`getDeptRequests` mine open + incoming;
  overdue = `slaStatus === 'overdue'`), sched (`getMyScheduledCalls` due TODAY
  in the rep's tz) and docs (`getMyDocs` `needsAction`). **Operator decisions:
  the QA source is OMITTED; Requests means dept requests only** (own pending
  punch-edit stays the punch-area chip; pending PTO waits on the MANAGER, so it
  is not the rep's task); signable docs are the sixth kind. Items sort via the
  pure `pendingTasksSort_` (overdue first, due date asc with blank last, title)
  and are capped `PENDING_TASKS_CAP` (30) with the pre-slice `total` reported
  (INV-169). Every item carries a `{tool, tab}` ROUTE (pinned against the
  TOOLS registry) and the notes item a `hint` that the client hands to
  `fileMissingCalls_` — the C8 `CLK_NAV_HINT` park-and-consume, so "3 calls
  without a note" lands on the Call Notes Log with the same toast the coverage
  strip's CTA raises. Client (`clkNeedsYouHtml_`): a skeleton while unknown
  (`data === undefined`), `errorStateHtml_` on a cold failure (INV-175), a
  clean-empty round renders NOTHING (the block disappears rather than saying
  "all clear" — a degraded round is never that), an `Overdue` word on overdue
  rows (a stronger `is-past` tone when the due date has PASSED), real `<a>`
  rows at 44px (INV-173), and a warn line naming every kind that could not be
  checked ("Couldn't check scheduled calls — those may have items too"). SWR:
  `CLK_NEEDS` keeps last-good and stamps freshness ONLY on a clean round
  (`at = 0` on degraded/failed — INV-156); **the loader is gated on
  `!COMPACT_MODE` BEFORE any RPC** (the cycle-8 M-12 rule — the pinned pop-out
  never pays six reads for a block it hides), and `:root[data-compact]
  #dash-needsyou { display: none }` hides it there. Deploy skew is safe: an
  older server returns nothing the client reads as a list, so it renders the
  error card, never a fake all-clear. (b) **The clock card is DENSER and
  carries the shift STATE LINE**: the world-clock region strip
  (`#clk-regions`, `CLK_REGION_ZONES`, its rotation + `clkUpdateRegions_`), the
  shooting star (`clkShootMaybe_`) and the greeting "On the clock" pill are
  RETIRED (INV-184 — a derived ban pin holds every selector + helper out; the
  static star field and the tz `<select>` fed by the renamed `CLK_TZ_ZONES`
  survive), and a `.clk-state` row (state dot + "On the clock / On lunch /
  Shift complete / Not in" + the hours readout) sits INSIDE the gradient card
  on a LITERAL-colour scrim (`rgba(10,13,20,.72)` under white — the V-2/INV-166
  rule for a fixed-palette surface, and the amber bottom-right corner the
  cycle-12 audit flagged as a card-level contrast question). **Hours render
  ONCE** (operator decision 4): the state line carries `Nh Mm worked`; the
  shift-strip header keeps only `% logged` + `Nm lunch`, and the status
  SENTENCE no longer repeats them ("You're clocked in since 1:02 PM · 2h 33m
  until end of shift."). (c) **The greeting rotator is HELD while a shift is
  active** (`CLK_GREET_ROT.held = onClock`; the tick returns before rotating)
  — an active shift is not the moment to slide the status sentence away under
  a What's-new item; the plan's `.greet-held` indicator chip was NOT built (a
  held rotator needs no badge). (d) **The rail order is clock card → punch
  actions (`.clk-actions-block`, pending chip + `renderActions`) →
  shift-strip** — the operator's "buttons above the fold" ask, MEASURED at
  1440×900: the prime button's top moved from **704px to 367px** (the reorder
  did it; the card itself is 18px shorter), and `.actions` is now a 2-column
  base grid with `.prime` spanning both (the 540px re-columning and the
  compact override's grid lines are gone — only a compact `gap` remains, so
  the A2 scan owes nothing). (e) **The break chips ABSORB the next-break chip**
  (`#clk-next-break` retired): each chip carries `data-start`/`data-end` and
  `clkUpdateBreak_` (still called from the 1Hz tick, still PAINT-only per
  INV-190) marks them `taken` (struck), `now`, or `next` with an "· in Nm"
  countdown inside 90 minutes. **A minute-guard on a repainter must RESET when
  the DOM it paints is re-rendered:** `_clkLastBreakMin` skipped the second
  render of the same minute (`clkRefreshState_` re-renders on focus), so the
  fresh chips shipped with NO state until `clkBreakScheduleHtml_` began
  resetting the guard — found on camera, pinned in PR6-3. Verify: PR6-1..3
  (pure), the Needs-you DOM test, the seven clock scenarios incl.
  `clock-needsyou-empty-light-wide` (`?fixture=empty`) and
  `clock-needsyou-error-light-wide` (`?failrpc=`), `fold-measure.mjs`, and
  `test_pendingTasks_requiresEmployeeAndShape`.
  **AMENDED (cycle 22 M2 + M8, 2026-09-23):** "Yesterday" is the previous
  WORKDAY (`prevWorkdayIso_`: weekends and the company calendar), labelled by
  its date when it is not literally yesterday, and a window nobody reported in
  is not cached. The MTD comparison is LAG-ALIGNED: the CDR holds nothing for
  today, so the prior window is the same days OF DATA (1..d-1, so "vs Jul 1–11"
  on the 12th, and no comparison on the 1st). The run-rate projection divides by
  the payload's `dataThrough` (the last day with data) rather than by a today
  that never has any (g148). The cache key was then `dash_metrics_v6` (v5 was
  H2's formula); the CURRENT key is INV-366's (seams F16, cycle 24 — this
  paragraph and the one above each named a key two bumps stale).
- <a id="clock-view-hero-shift-strip-ledger-architecture"></a>**Clock view: hero + shift-strip + ledger architecture.** The
  Clock tab's `renderClockView` emits, in order: a `.hero` block
  (greet kicker + name + live status sentence on the left, live
  clock + tz + date on the right), the
  `.shift-strip` (head + day ribbon + breaks + the `.actions` row —
  one `.prime` CTA ClockIn → LunchIn → ClockOut by state, Adjust last
  as a `.sec`; **after the rep has already taken a lunch today** (a LunchIn
  exists + currently working), `renderActions(actions, {afterLunch})` makes
  **ClockOut** the prime CTA instead of a second LunchOut — most CSRs take one
  lunch, so the big gold "Lunch Out" again risked accidental clicks; LunchOut
  stays as a `.sec`. The **break chips** are terse `B1 / Lunch / B2` with compact
  `clkFmtMinShort_` times on one wrapping row, the Lunch chip shaded darker
  (`.clk-brk-chip.lunch`)). **The 3-cell `.ledger.ledger-3` strip
  (Annual / Sick / Hours today) is RETIRED** — the Dashboard redesign moved
  hours into the shift-strip header and balances onto the Time/PTO tile, and
  no render emits `.ledger` markup anymore (cycle-17 C17-1 removed its dead
  COMPACT overrides when the fixed A2 scan surfaced them; batch ⑥ then deleted
  the BASES — ~240 lines across the `.hero-clock*` / `.actions-grid`/
  `.action-btn`/`.btn-*` / `.ledger` / `.lb-*` / `.ts-summary`/`.ts-stat*` /
  `.day-card` clusters, plus four compact halves the grid-only A2 scan
  couldn't see; a batch-⑥ pin bans every dead selector's return — INV-184
  closed for this class). **Note coverage is
  now INLINE in the
  shift-strip header (#3):** the per-hour note-volume bars behind the
  day ribbon (`ribbon-hist`, from `getMyNoteHourBuckets`) are the
  visual histogram, and the header shows a compact `% logged` +
  a "File N missing" link (`#clk-shift-cov`, `loadCoverageStrip_` →
  `renderCoverageStrip_`, fed by `getMyMetrics`; `fileMissingCalls_`
  CTA preserved). The old separate `.cov` donut/trend strip + its CSS
  were removed. Pay-period info moved to the Time /
  PTO tab's Timesheet-mode side rail in Round 2 · 8b — the Clock
  view no longer loads timesheet data. Today's Punches and teammate
  status render below the shift strip as the existing cards. **The teammate card
  ("Team Right Now") carries the PRESENCE chip since operator testing note 10
  (2026-09-10):** a warn-toned `active · not clocked in` / `active · clocked
  out` chip (`clkActiveNotInChipHtml_`, `.emp-active-chip`) on a rep's status
  line whenever `getTeammateStatus` ships `activeNotIn === true` (STRICT — an
  older server ships no field and renders nothing), a NBSP-joined summary tail
  (" · N active but not in" — the count can never split from its phrase), and
  the head's two spans carry `emp-team-title` / `emp-team-summary`. See INV-24
  for the gesture-driven beacon and the measured-layout gotcha for why the chip
  is a wrapping BLOCK and the head rules sit at (0,3,1). On camera in all four
  Clock scenarios (Leo Kim's chip). **The
  world-clock region strip (`#clk-regions`, item 5 — the rep's offshore tz +
  ET / CT / PT / HST, rotating one zone at a time every 4.5s) was RETIRED by
  design handoff PR 6 (2026-09-02)** along with the shooting star: under the
  ALL-CST policy every agent works one frame, and the strip cost ~40px at the
  top of the rail where the punch buttons needed to be. `CLK_REGION_ZONES`
  became `CLK_TZ_ZONES`, whose ONLY consumer is the clock card's tz `<select>`
  (`tzSelectHtml_`); `clkBuildRegionFmts_` / `clkRotationZones_` /
  `clkUpdateRegions_` / `clkShootMaybe_` / `.clk-region*` / `.clk-shoot` are
  banned from returning (the PR6 T2 pin, INV-184). `@keyframes clkRegSlide`
  survives because the greeting rotator reuses it. See the PR 6 amendment on
  the Dashboard KDD above for what replaced the strip (the state line + the
  actions-first rail order).
- <a id="the-done-state-names-the-punch-it-was-derived-from-operator"></a>**The DONE state NAMES the punch it was derived from (operator 2026-09-01).**
  `getNextActions_` returns `['Adjust']` when the day's punches end with a
  ClockOut, and `renderActions` rendered that as a bare "Shift complete for
  today" — an ASSERTION the data may not support, which is INV-187's class in
  the punch UI. It fired live: an offshore rep whose roster tz still split a
  CST shift across two rep-local dates got the PREVIOUS shift's clock-out on
  today's date, was told their shift was finished before they had started it,
  and had Clock In simply absent with no hint why (the server agrees, so it is
  not a UI-only block — INV-155's live sequence guard rejects a ClockIn in that
  state too). The message now reads "Shift complete for today · clocked out at
  6:00 AM" plus a quiet "Didn't clock out? Use Adjust to add a missing punch, or
  ask your manager." Stating the evidence turns a dead end into something a rep
  can recognise as wrong and act on. The call site passes `opts.lastClockOut`
  (the trailing ClockOut off the already-time-sorted `punches`); the clause is
  conditional, so a caller passing nothing gets the bare message rather than
  "clocked out at undefined". **The fix for the underlying split-day state is
  the roster flip, not the copy** — see the timezone-model entry. Pinned by
  CLK-DONE (call-site wiring + the conditional clause + the hint class being
  DEFINED) and the DOM done-state assertions.
- <a id="day-ribbon-clock-view"></a>**Day ribbon (Clock view).** Horizontal 06:00–22:00 time ribbon
  rendered between the actions row and the coverage strip. Shows a
  dashed scheduled band, filled accent-green work segments + dashed
  warn-toned lunch segment, vertical punch markers with mono
  labels, and a pulsing accent-green now-cursor while the rep is
  mid-shift. The scheduled band anchors to first-ClockIn + the
  scheduled length once the rep has clocked in; before that it shows
  the rep's configured shift from `CONFIG.SHIFT_SCHEDULE` — a default
  of 8:00 AM – 5:00 PM CST (9h, the shift most UMS CSR agents work,
  per C3) plus per-timezone overrides (PH agents `Asia/Manila` =
  8:30 AM – 5:00 PM = 8.5h). `getShiftSchedule_` resolves it
  server-side by the rep's timezone and ships `{startMin, lengthMin}`
  via `getEmployeeState`; the client reads it through `CLK_SCHEDULE`
  (helpers `clkSchedStartMin_` / `clkSchedLenMin_`), falling back to
  the `RIBBON_DEFAULT_*` constants if absent. Per-rep overrides exist since Turn D (cycle 7):
  Employees column O `H:mm-H:mm` wins over the per-tz entry
  (`empShiftSchedule_`); add a `BY_TIMEZONE` entry for a whole-tz exception. The now-cursor is refreshed every 60s by
  `startRibbonNowCursor_` / `stopRibbonNowCursor_`, which are
  bound to the existing `startClock` / `stopClock` lifecycle so
  the interval cleans up on tab nav-away. **Punch labels are two-row
  staggered (V-2, cycle-11 visual batch):** a greedy left-to-right pass
  assigns each mono label row 0 or row 1 (`.lbl.r2`) by estimated width —
  without it every LunchOut→LunchIn pair overlapped into garble; a label
  fitting neither row (a 3+ punch cluster within ~3.5 ribbon-hours) renders
  bar-only (`.lbl.collided`, hidden — Today's Punches carries the times).
  The `.ribbon` is 74px tall for the second row; compact mode fully
  re-specifies its 24px label-less geometry and is unaffected.
- <a id="manager-telemetry-strip-with-sparklines"></a>**Manager telemetry strip with sparklines.** The manager
  dashboard's hero is a 4-cell `.telemetry` strip (Active / On Lunch
  / Missed / Pending). Missed + Pending carry 14-day sparklines
  built from `missedTrend` + `pendingTrend` arrays returned by
  `getManagerDashboard` (missed excludes today since reps still
  mid-shift always register as 0 missed; pending includes today).
  Per the C6 decision, Active + On Lunch stay as static counts —
  no trend data for them. Each cell's sub-line surfaces the most
  actionable specific (first missed rep + day, oldest pending rep).
  Sparkline data is computed in-memory from already-loaded `toRows`
  / `adpRows` — no extra Sheet reads (INV-13 honored).
  **AMENDED (cycle 23 TC2-8, 2026-10-02):** the sparkline and both trends walk
  WORKDAYS from the one holiday calendar, not weekdays — a company holiday is no
  longer a bar (`mgrWorkdaysEnding_` with the `companyHolidayMap_` map).
- <a id="live-status-sparkline"></a>**Live-status sparkline.** Each live-status emp-card on the
  manager dashboard carries a 7-bar daily-hours sparkline + a
  `Xh·Nd` total/days-worked label. Driven by `recentHours[]` on
  each `liveStatus` entry (7 entries, oldest→newest, excludes today),
  computed via one extra in-memory pass over already-loaded
  `adpRows`. Bars are color-coded: zero days (`var(--paper-2)`),
  short days <6h (`var(--warn-soft)`), normal days (`var(--accent-soft)`).
  The total label uses `formatHoursShort` for compactness.
- <a id="metrics-hero-rail-layout"></a>**Metrics hero + rail layout.** Both My Stats and Team Metrics
  use a 1.4fr / 1fr hero+rail layout. Hero = big tabular % Answered
  + "vs 30-day avg" delta line (sign-toned green / red / neutral) +
  30-day sparkline with a dashed baseline at the trend average.
  Side rail = 5 `.m-row` entries (Notes / Answered / Missed /
  Avg Talk / Total Talk) with optional tonal value variants
  (`good` / `warn` / `crit`). Per-rep table preserved at the
  bottom of Team Metrics. Shared helpers: `mTrendAvg_`,
  `mBuildHeroSparkSvg_`, `mRailRow_`.
  **Operator improvements #1–#10 (2026-08-06) extended both pages:** all
  three metrics endpoints ship `alertThreshold` (=`CDR_ALERT_THRESHOLD` then; since H2 the published dashboard standard, plus `alertBand`) and
  the client draws a dashed TARGET line on both hero sparklines
  (`mBuildHeroSparkSvg_`'s optional 4th arg — the y-domain EXTENDS to
  include the target so an above-all-data target renders instead of
  vanishing off-canvas), appends "· target N%" to the delta, and
  `mPctClass_(p, thr)` starts the table's GREEN band at the shipped
  threshold (absent field — a ≤5-min stale cached payload or the CN Stats
  caller, whose endpoint doesn't ship it — keeps the legacy 80 band; NO
  client mirror of 85 exists). Both rails gained a **Transfers** row
  (null-guarded — absence ≠ 0, INV-180; Team additionally gated on
  `transferMeta.available`, INV-175). Both tabs share ONE control
  vocabulary: pressed-state preset chips + a **Custom…** disclosure chip
  hiding the raw date inputs (`mCustomChip_`/`mToggleCustom_`; state in
  `M_STATE.customOpen`; NOTE `.m-custom-row[hidden]{display:none}` is
  load-bearing — see the [hidden] gotcha). My Stats range mode (#1) renders
  the you-vs-team trend section from the cached / background-fetched TODAY
  payload (seq-guarded, INV-156) instead of silently dropping it, plus
  best/worst-day chips (#7, pure `mBestWorstDays_`, Node-pinned) and a
  coverage-hint CTA (#6, `mCoverageCta_` → `fileMissingCalls_`/CLK_NAV_HINT,
  gated to single-day today). Team adds rep drill-through (#9 —
  `.m-rep-link` buttons riding data-* into `cnAuditDrillToNote_`), a
  scope-aware **Copy table** TSV (#10, pure `mTeamTableTsv_` — plain values,
  an unreadable notes Sheet exports blank, never 0), and the two
  permanently-non-empty CDR reference lists folded behind a
  "Match diagnostics (N)" disclosure (#3 — the INV-186 signal,
  `likelyMismatches`, stays always-visible; state in `M_STATE.diagOpen`
  survives sort re-renders). Pinned by the `metrics — operator improvements
  #1–#10` Node block (8 mutations bite-checked). **`.m-layout` is
  `align-items: start`** (V-8, cycle-11 visual batch — the `.dash-trk`
  natural-heights precedent): the hero card hugs its content instead of
  stretching to the 5-row rail's height with a dead band above the
  bottom-anchored sparkline (spark height 84px over a 60-unit viewBox —
  the `preserveAspectRatio:none` stretch is fine at 1.4x, but do NOT add
  `vector-effect: non-scaling-stroke` to the polyline: it moves the §4
  draw-in `stroke-dasharray` to screen space, where `--len:600`
  under-runs the stretched path and the "drawn" end state shows a gap).
  **AMENDED (cycle 23 MET2-1, 2026-10-02): the hero compares only against a
  DIFFERENT window, call-weighted.** On a range the trend covers the hero's own
  days, so "vs period daily average" compared the period with itself under two
  weightings (the unweighted mean of daily rates vs the call-weighted total) —
  it measured volume skew. The baseline is now the call-weighted rate
  (`mTrendWeightedPct_`); My Stats on a range and Team on a multi-day range draw
  no delta (the dashed baseline stays), and single-day Team compares with the
  "30-day team rate".

- <a id="per-queue-attribution-exists-only-for-transfers-cycle-14-pha"></a>**Per-queue attribution exists ONLY for TRANSFERS (cycle-14 Phase 1).** Phase
  0's inventory settled the question against the operator's real sheet: **DQE
  carries ONE row per (agent, date)**, so `answered` / `missed` / `% answered` /
  talk-time can NEVER be split by queue — a future request for that should be
  answered "not in this data", not re-investigated. The `CSR Transfer
  Historical Data` tab is the exception: it is keyed by `CSR Rep Name`, so its
  per-queue `H:R` block IS per-rep attribution. `getCsrTransferPerRepDaily_`
  reads it behind **`opts.withQueues`, DEFAULT OFF** — attaching per-rep
  `queues {name: count}` to both the range aggregate and the per-day shape.
  Four rules, each load-bearing:
   - **The opt-in default is the compatibility contract, not tidiness.** The
     opt-out callers (`getDashboardMetrics` ×2, `getMyMetrics`'s trend, and —
     since the 2026-08-06 operator #5 batch — `getMyMetricsRange`'s
     own-transfer aggregate) CACHE their assembled results, so a flipped
     default would change those payloads with no INV-85 cache bump. Pinned by
     a test that counts 3-arg vs opted-in call sites (currently 4 vs 2).
   - **Columns are discovered BY HEADER NAME** (`csrTransferQueueColumns_`,
     bounded to `CSRT_QUEUE_COL_FIRST/LAST` = 0-indexed 7..17; 18 is Comments,
     6 is the grand total). The headers are written by the operator-owned
     `call-data-reporting` repo — name-reading is self-correcting under a
     reorder inside the block and creates no parallel source of truth to drift.
     Never replace it with a hardcoded queue list.
   - **The counts are a COMPONENT of `transferred`, never a partition of it.**
     A real sheet routes some transfers to destinations with no `A_Q_` column.
     `queueTotal` + `queueUnattributed` are reported so a UI can say "9 of 14
     attributed"; `transferred` is NEVER derived by summing queues (INV-180).
   - **A zero or blank cell is ABSENCE, not a queue with zero traffic** —
     otherwise every rep would appear to staff every queue. Accumulation is
     `+=` on collision, matching the cycle-9 L-14 rule the two totals already
     follow, so the per-day shape and the range aggregate cannot disagree.
  **Phase 2 — the manager UI.** Team Metrics gained a `role="tablist"` scope
  switcher over the same rows: **Combined** (per-rep, with the Transfers count
  as a real `<button>` disclosure + a segmented contribution bar, expanding to
  the per-queue split), **By department** (Phase 4, below) and **By queue**
  (rows are queues). A mode renders ONLY when its data exists — an inert
  switcher is worse than none. **INV-180 is enforced VISUALLY, not just in the
  payload:** the bar draws the unattributed remainder as its own muted segment
  and the detail states "N of M transfers attributed to a queue" in words; a
  bar built from queues alone would silently imply completeness. Queue colour
  is a deterministic hash (`mQueueHue_`) so a queue keeps its colour across
  renders and across modes. The Transfer read inside `getTeamMetrics` is
  BEST-EFFORT (the INV-67 posture) — a manager's whole team table must not
  vanish because one auxiliary tab is unreachable; a throw degrades to
  `transferMeta.error` and the client renders `errorStateHtml_` (INV-175).
  `mtRenderTable_` gained OPTIONAL `detailRow(r)` + `rowId(r)` for this; a
  caller passing neither renders byte-identically (see its own decision entry).
  **Phase 4 — queue→department grouping (operator-supplied, NOT inferred).**
  `CONFIG.CDR_QUEUE_GROUPS` seeds the four real departments (Sales / Customer
  Success / Field Operations / Power); Script Property `CDR_QUEUE_GROUPS`
  overrides without a redeploy; `getCdrQueueGroups_` sanitizes on read (the
  L-12 rule) and a queue claimed by two groups is kept only in the FIRST —
  the grouping is a PARTITION, and double-counting a queue is the INV-180 class.
  The fold `groupQueueRows_(queueRows, groups)` is pure and Node-pinned.
  **Sub-queues are DISJOINT from their parents (operator-confirmed 2026-07-31),
  so a group total is a plain SUM of its members.** If 8x8 ever rolls sub-queue
  traffic up into the parent column this MUST change — summing would then report
  a group at ~1.5x its real volume. Two shapes worth knowing: a queue in no
  group lands in a single trailing **"Ungrouped"** row that always sorts LAST
  regardless of volume (it is a gap to close, not a department to compare
  against), and the group `reps` figure is `max()` across member queues — a
  LOWER BOUND, not a headcount, because the per-queue figure is a count rather
  than a roster so a true union is not recoverable. The column is labelled
  "Reps (min)" for exactly that reason.
- <a id="note-coverage-count-have-a-single-source-of-truth"></a>**Note coverage + count have a single source of truth.**
  `cnNoteCoverage_(noteCount, answeredCalls)` (whole-number percent,
  or null when there's no answered-call denominator) and
  `cnCountNotesResult_(emp, from, to)` → `{count, unavailable, unenrolled}`
  (date-normalized note count WITH the read outcome; A4 removed the numeric-only
  `countCallNotesInRange_` wrapper — see the gotcha above)
  are used by `getMyMetrics`, `getTeamMetrics` (per-rep + team
  totals), and `managerGetShiftStats`. They exist so the three
  callsites can't drift apart — the F1 regression (raw
  `String(CN.DATE_LOCAL)` reads silently returning 0 coverage)
  happened because the count was duplicated inline. New Metrics /
  Stats surfaces must reuse these helpers rather than re-deriving the
  ratio; `cnCountNotesResult_` honors the `CN.DATE_LOCAL`
  normalize gotcha. Same maintenance discipline as `CN_EMAIL_PALETTE`
  and `LEAVE_DEDUCTION_CLIENT`. Both helpers use bounded reads instead
  of pulling each rep's full history: `cnCountNotesResult_` reads
  only the DateLocal column (~16x fewer cells), and
  `managerGetShiftStats` reads just the requested date's contiguous
  row slice — both rely on notes being appended in DateLocal order,
  the same contiguity assumption as `exportCallNotesRange` (INV-46).
- <a id="cross-rep-call-note-reads-are-bounded-too"></a>**Cross-rep call-note reads are bounded too.** `readCallNoteRowsInRange_`
  is the shared bounded reader: given a full `{start, end}` it scans
  only the 1-column date range to find the contiguous slice (INV-46
  append-order assumption) and reads just that block, else it returns
  all data rows. `managerSearchCallNotes` and `managerAggregateFlagged_`
  (e.g. the weekly digest's 7-day window) route through it — bounded
  when a date range is supplied, full scan for open-ended search.
  `getCallNotesTagTaxonomy` instead column-bounds: it reads only the
  `SubformData` + `DateLocal` columns (~8x fewer cells) since it has no
  date filter. A future per-rep cached summary could bound the truly
  open-ended scans further, but the column/date bounds already cut the
  cell volume materially. The single-row lookups `findCallNoteRow_` /
  `findFormTokenRow_` are bounded the same way: they scan only the
  NoteId / Token column to locate the row, then fetch just that one
  full row (instead of `getDataRange().getValues()`), so a single-note
  mutation / token validation no longer reads the whole Sheet.
  **Cycle-9 (batch 5) extended the family to the growth-class stores:**
  `getReferenceItem` id-scans + one-row-fetches (the hottest KB path pulled
  every article's BodyMd per open); `getMySentForms` tail-bounds at the
  newest 2000 FormTokens rows (the full-width read incl. PHI PrefillData
  blobs scanned every token ever; older tokens age off the in-app list —
  the raw sheet remains the archive); `intakeListMySubmissions` projects
  metadata columns only (INV-116); `trainReadAttempts_` takes a 4000-row
  analytics tail while `trainReadCompletions_` takes a deliberately-GENEROUS
  10,000-row backstop — **completions are STATE (INV-120: complete = the
  newest row strictly after the assignment), so a too-small cap would flip
  old completions back to Pending**; the horizon is decades out at this
  team's volume, and if scale ever ~10×es, revisit. `buildTimesheetForEmployee_`
  shape-validates + caps its span at 370 days (the per-day loop could spin
  ~2.9M iterations on a garbage range — every sibling range endpoint was
  already capped). `getMyMetricsRange` is endpoint-result-cached (INV-129).
  Relatedly (L-3), `getAdpSS_` and the ADP sheet tz (`adpSheetTz_`) are
  memoized per execution — the coercion-recovery helpers call them PER
  COERCED CELL inside whole-sheet loops.
  The per-rep self-reads are bounded the same way (A6 hardening):
  `getCallNotesAmbient` (the 60s poll) reads only 5 columns and
  JSON-parses `SubformData` just for answered training rows;
  `getMyPinnedCallNotes` scans the `SubformData` column with a
  `"pinned"` substring pre-filter then fetches only the pinned rows;
  `getMyTrainingQA` picks the 5 newest answered training notes from
  column scans and fetches just those; the EOD digest reads only the
  rep's today-slice via `readCallNoteRowsInRange_`. The date/search
  self-reads `getMyCallNotes` / `getMyCallNotesRange` / `searchMyCallNotes`
  route through `readCallNoteRowsInRange_` too (L-8 — a contiguous
  date-slice when a date/range is given, a column-bounded full scan
  otherwise), so they now share the INV-46 append-order contiguity
  assumption the rest of the module already makes (the per-row date
  re-checks stay as defensive guards); `setCallNotePinned`'s pin-count
  uses the same `"pinned"` 2-column pre-filter (L-7), and
  `findCallNoteRow_` fetches its located row at `CN_HEADERS.length`
  rather than `getLastColumn()` (L-10). `FormSubmissions`
  lookups (`buildFormSubmissionResult_`, `verifyFormSubmissionIntegrity_`)
  go through `findFormSubmissionRow_` (token-column scan, newest row
  wins) rather than reading every submission's responses + signature.
- <a id="manager-day-edit-date-picker-is-bounded-today-n-today"></a>**Manager day-edit date picker is bounded `[today-N, today]`.**
  `openDayEditModal` sets `#de-date` min/max so a manager can't pick a
  future date (server rejects `daysBack<0`) or one past the adjust
  window — matching the Adjust modal. `N` is `CONFIG.ADJUST_WINDOW_DAYS`,
  now shipped to the manager client via `getManagerDashboard`'s
  `adjustWindowDays` field (falls back to 30 only if absent), so the
  picker tracks the real window if the CONFIG changes. The server stays
  authoritative regardless.
- <a id="the-call-notes-pop-out-s-type-is-fluid-below-its-launch-widt"></a>**The Call Notes pop-out's type is FLUID below its launch width (operator
  2026-08-18).** An agent who likes the framing but wants an even smaller
  window gets text that tracks the window width instead of the layout being
  the only thing that gives: two `clamp()` groups scoped to
  `:root[data-compact]` in the cn partial scale the form values 13px→11px and
  the labels / rail headings / save buttons / tag input 12px→10.5px linearly
  over 480→~340px, then STOP (the floors are the "to a certain extent" —
  never a bare vw that trails off). The clamp CEILINGS are the base rules'
  exact px values, so at ≥480px the pop-out is byte-identical to before —
  MEASURED: 13/12px at 480, 11.28/10.75px at 360, page overflow 0 throughout.
  vw only means the pop-out window because of the `data-compact` scope — the
  main window and phone views never scale. The compact grid overrides
  out-specify the ≤480px stacking breakpoints (the A2 precedent), so the 2-up
  trio + 84px label column HOLD while the type shrinks: same framing, smaller.
  Pinned (exact clamp formulas + a no-bare-vw floor scan) and on camera as
  `cn-log-light-compact-sm`. **Below 400px the framing itself YIELDS (the
  same day's narrow round — the operator's tall-and-skinny screenshot showed
  values wrapping one letter per line at ~300px):** a
  `@media (max-width: 400px)` block, every rule `:root[data-compact]`-scoped
  (phones are untouched — the non-compact ≤480px breakpoint already stacks
  them; the A2 two-independent-triggers rule), stacks the trio to one column
  (Caller under Callback), moves every `.cnv-row` label ABOVE its value
  (`.full` included), takes the save quadrant to one column, lets the note-
  card action row wrap, and **drops the note-card timestamp column**
  (operator-sanctioned — the time still rides the CRM copy and the History
  date-group headers). Declared AFTER the bare compact overrides so at equal
  specificity source order confines the yield to the media window — MEASURED:
  fully stacked with overflow 0 at 300px and 360px, byte-identical 2-up at
  480px. Pinned (block extraction by brace-match, all six rules, compact
  scope on every rule, source order, timestamp hidden EXACTLY once — 4
  mutations bite-checked). `cn-log-light-compact-sm` (360×640) now shows the
  stacked side of the boundary. The shoot harness also seeds
  `umsTzWarnedDay` (the fixture roster tz never matches the sandbox browser,
  so the 9c5df81 sticky tz-mismatch toast covered every screenshot's top —
  seeding "already warned today" is the steady state, the tour-seen posture).
- <a id="compact-pop-out-defaults-to-480-800-then-remembers-4-per-too"></a>**Compact pop-out defaults to 480×800, then remembers (#4) — PER TOOL.**
  `popOutCurrentView()` opens the `umsTeamToolsCompact_<tool>` window at
  **480×800 by default** (widened from the prior 380×780 so the Call Notes
  note template + its flags/tags/save rail sit side-by-side on launch instead
  of collapsing to one column), overridden by that tool's last persisted
  geometry (`umsPopoutGeom_<tool>` via `popoutParseGeom_`). The per-tool named
  target means each tool keeps its own pop-out window (Call Notes + Time Clock
  can coexist) while a repeat click on the same tool focuses its window rather
  than spawning a duplicate — and because open-features are honored only on
  first open, later resizes are captured by `popoutPersistGeometryInit_` and
  restored next launch. **Compact Time Clock (`:root[data-compact]`):** the
  world-clock region strip + greeting kicker are hidden and the hero/shift/row3
  paddings tighten so the clock, punch buttons, and today's punches sit higher.
  **Compact Call Notes form (`:root[data-compact]`):** the `cn-head`
  stats-mini is not rendered, the flag toolbar collapses to an **icon-only**
  4-across rail (`.flag-lbl` hidden; title + `aria-label` carry meaning), and
  the **save card (`#cn-save-card`) is `position:sticky; bottom`** with a
  compact-only collapse chevron (`.cn-save-collapse` → toggles `.collapsed`)
  so Save & Copy / Compose stay reachable without a manual resize. All
  compact rules are additive and gated to `data-compact`; wide mode is
  untouched. **Fit-to-template on launch (operator feedback 2026-08-06):**
  the Call Notes pop-out SELF-SIZES once per window via
  `cnPopoutFitToTemplate_` — gated to COMPACT_MODE + a
  `umsTeamToolsCompact_*` window name (never the main window), double-rAF
  after the Log render, measures the `.cnv-layout` bottom + the window's
  chrome delta (outer−inner), clamps to `screen.avail*`, skips within 8px,
  and `window.resizeTo`s so the whole note template is visible without a
  manual resize regardless of the machine's display scaling / remembered
  geometry. Later manual resizes are still captured + remembered per tool
  (the fit runs once per launch, before any persisted-geometry write).
- <a id="resizable-sidebar-with-snap-round-2-8a"></a>**Resizable sidebar with snap (Round 2 · 8a).** The sidebar's
  width is rep-adjustable: drag the right-edge `.sidebar-grip`,
  double-click to snap between icon-only (~56px) and labeled
  (~168px). Default width is 168px (narrowed from the prior 240px
  for density parity with the Round 2 mockup). `--sidebar-w` lives
  in `styles_design_tokens.html`; `initResizableSidebar_` sets it
  on BOTH the `.sidebar` element AND `documentElement` so the
  `.app-shell` grid template recomputes. Width persists to
  `localStorage.umsSidebarW` with a 56–280px range guard on
  restore. The `.sidebar.collapsed` class hides `.sb-lbl` labels +
  brand sub-name + user info text when width < 100px (the snap
  threshold). Each nav button wraps its label in `<span class="sb-lbl">`
  so collapsing/labelling is purely CSS.
- <a id="hover-triggered-day-modal-round-2-8c"></a>**Hover-triggered day modal (Round 2 · 8c).** Calendar cells with
  `data-date` open the day modal on hover (120ms grace) and schedule
  close on leave (200ms grace, cancelled if the cursor enters the
  modal). Click pins until click-outside or Esc. In hover mode the
  overlay backdrop is transparent + `pointer-events:none`
  (`.overlay.hover-mode`); the modal absolute-positions next to the
  hovered cell with overflow-aware right→left flip + vertical clamp
  via `positionDayPopover_`. Touch devices (`(hover: none)` media
  query) skip the hover binding entirely — tap always pins. The
  shell's Esc handler still closes any open overlay; a piggybacked
  listener in `tc/script_timeoff.html` resets the pin flag so
  subsequent hover-opens behave correctly — and since cycle 9 (L-30)
  the PTO submit success handler resets it too (a request is typically
  submitted from a click-PINNED popover; that close path left the flag
  set, so every re-bound cell's mouseenter early-returned and
  hover-open was dead until an Esc or cell click). **The shell focus trap
  EXEMPTS `.overlay.hover-mode` (cycle-8):** a hover-opened popover is
  not modal — trapping yanked Tab/month-nav focus into the popover's
  Close button while the pointer merely rested on a cell; a
  click-PINNED popover drops `hover-mode` and traps normally.
- <a id="rectangular-pto-tile-round-2-8d"></a>**Rectangular PTO tile (Round 2 · 8d).** The Time / PTO side rail
  (Time Off mode) renders a rectangular `.pto-tile` instead of the
  prior PTO donut. Head label + year/months-left meta + big tabular
  value + denominator + progress bar + footer with planned-upcoming
  days + projected balance after those plans land. The **planned-days tally**
  sums future-dated `pending`+`approved` requests' annual deductions from
  `data.allRequests` via `getLeaveDeductionClient_` (INV-72); the **projected
  balance** subtracts only the `pending` portion (F cycle-8 — an `approved`
  future request was ALREADY deducted server-side on the Pending→Approved
  transition (INV-03/25), so counting it in `annual - planned` double-subtracted
  it and understated the projection). The donut + `ptoRingSvg` +
  `.pto-card`/`.pto-rings`/`.pto-ring`/`.pto-svg*` CSS were all
  deleted along with the last caller.
- <a id="coverage-strip-nav-hint-round-2-8z"></a>**Coverage-strip nav hint (Round 2 · 8z).** The Clock view's
  coverage-strip "File N missing" CTA fires
  `fileMissingCalls_(date, missingCount)` which sets
  `window.CLK_NAV_HINT { source: 'coverageStrip', date, missingCount }`
  before calling `enterTool('callNotes')`. The Log view's
  `cnConsumeNavHint_` reads + nulls the hint on enter and surfaces a
  confirmation toast. Future-ready for prefilling unmatched calls
  when per-call CDR data lands — DQE Historical Data is per-(agent,
  date) aggregated only today, so unmatched call IDs don't exist as
  a queryable concept. The URL deep-link approach (per the V1·E3
  spec) was blocked twice over (Apps Script iframe + no per-call
  data); the in-memory hint is the practical bridge.
- <a id="call-notes-vertical-layout-contenteditable-round-2-8e"></a>**Call Notes vertical layout + contenteditable (Round 2 · 8e).**
  The Log view's form is a 2/3 + 1/3 vertical layout (`.cnv-layout`).
  Left = `.cnv-doc-frame` with 7 contenteditable `.ce` divs (one per
  field) stacked as label-value rows; right = `.cnv-rail` with three
  `.rail-card` blocks (Flags / Tags / Save). Fields are
  contenteditable (not input/textarea) so the whole frame is a
  selectable region — see the manual-copy failover decision below.
  Field IDs preserved (`cn-fld-callback`, `cn-fld-caller`, etc.) so
  all downstream helpers (`cnReadActiveForm_`, sticky drafts,
  completion timer, phone formatter, optimistic UI) keep working
  through the new accessor helpers.
- <a id="manual-copy-failover-on-cn-frame-round-2-deferred-8e-rescope"></a>**Manual-copy failover on `#cn-frame` (Round 2 deferred 8e; RESCOPED
  operator 2026-08-13).** A bound `copy` event on `#cn-frame` writes the FULL
  formatted CRM template via `cnFormatNoteForCopy_` — but ONLY when the
  selection is COLLAPSED (nothing selected). A real selection copies exactly
  what is selected (browser default). The original blanket intercept solved
  the "drag-highlight → blank paste" failure of input/textarea fields, whose
  values don't contribute to a text selection — but the contenteditable
  refactor made selections carry real text, and the intercept inverted into
  the operator-reported bug: copying a phone number out of a note-in-progress
  pasted the whole template. The deliberate whole-note gesture survives as
  "click into the frame, ⌘C with nothing selected".
- <a id="multi-select-flag-toolbar-free-text-tags-round-2-8e"></a>**Multi-select flag toolbar + free-text tags (Round 2 · 8e).** The
  form's flag toolbar is multi-select (`.flag-btn[data-flag]` with
  `.on` class): action / training / review / urgent. Free-text tags
  (lowercase kebab-case, 2–24 chars, max 8 per note) live in
  `subformData.tags`. Both round-trip the sticky form draft. Server's
  `sanitizeCallNotePayload_` accepts `payload.flags[]` +
  `payload.tags[]`; folds into `subformData`; derives FlagType via
  priority (`action > training > review > urgent` — `urgent` never
  enters the column, INV-37 preserved). Pin stays in
  `subformData.pinned` with its 3-cap (INV-50) — not part of
  `flags[]`. `setCallNoteFlag` (card-level toggle) also accepts
  `'urgent'` and mirrors the primary FlagType into `subformData.flags`
  so both shapes stay consistent (INV-77).
  **Amended (28post Batch 4, 2026-12-23):** a fifth flag, `escalation`
  ("Escalate to manager"), by the same rule as urgent: in `flags[]`, last in
  the priority, never in the column ([p28-b4](#p28-b4)). It has its own
  endpoint, `setCallNoteEscalation`, not `setCallNoteFlag`.
- <a id="multi-turn-q-a-thread-on-training-notes-round-2-8g"></a>**Multi-turn Q&A thread on training notes (Round 2 · 8g).**
  Training-flagged notes carry `subformData.feedback[]` as the new
  source-of-truth array of `{ role, kind, message, at, by }` entries.
  Manager replies via `setCallNoteTrainingReply` append a
  `{role:'manager', kind:'reply'}` entry alongside the legacy
  `trainingReply` field (backward compat). Agent acks via
  `appendCallNoteFeedback` append `{role:'agent', kind:'ack'}`;
  clarifications append `{role:'agent', kind:'clarification', message}`.
  `cnRenderQAThread_` on rep-facing cards renders the union of
  `feedback[]` and the legacy `(trainingQuestion, trainingReply)`
  pair; 👍 + 💬 buttons appear when the last message is from the
  manager and the rep hasn't responded yet. Click delegation in
  `cnInstallCardDelegation_` routes `[data-qa-ack]` /
  `[data-qa-clarify]` / `.qa-clarify-submit` clicks to
  `cnAckTrainingFlag_` / `cnSubmitClarification_`. `cnRenderQAThread_`
  takes an optional `{readonly}` arg that suppresses the rep
  ack/clarify buttons; the manager Per-Rep read-only card renders the
  full thread read-only with it, so agent acks/clarifications are
  visible to the manager (previously the card showed only the legacy
  single `trainingReply`).
- <a id="admin-tab-augmented-with-kpis-tag-taxonomy-round-2-8h-2nd-pa"></a>**Admin tab augmented with KPIs + tag taxonomy (Round 2 · 8h; 2nd-pass
  consolidation; design handoff PR 2, 2026-09-02).** The Admin tab is split into
  **Overview / System / Tags / Compliance / Config / Sheets** sub-tabs
  (`cnAdminTab_(key, anchorId?)`, persisted in `CN_STATE.adminTab`; the optional
  anchor scrolls to a section — the Overview cards use it). **Overview** = the
  deploy-readiness checklist → a 3-card **System status** summary (Automation /
  CDR / Storage) → a 4-cell `.telemetry` KPI strip (Week notes / Unresolved /
  Tags / Reps) → the Feature-usage panel. **System (PR 2) is FINDINGS-FIRST:**
  a "Needs attention" list at the top, then the Storage inventory table, then
  the Automation detail panel. ONE pure derivation, `cnHealthFindings_(health,
  storage)` → `{items: [{id, area, severity: ok|warn|fail, title, detail, fix,
  link}], degraded}`, feeds the list, the three Overview cards (each a real
  `<button>` linking into the System tab's matching section — `cn-sys-sec-
  automation|cdr|storage`), AND the System tab's count badge (`cnSetSysBadge_`,
  with an aria-label text equivalent), so the three surfaces cannot disagree
  and the server payload is UNCHANGED (the fixture-key derivation pin still
  holds). Its severity rule is INV-186 in code: a check carries a non-ok
  severity ONLY when its count reads zero on a healthy deployment — the two raw
  CDR name lists ride an `ok` item's detail, a no-fallback store (External / HR /
  QA) left unset is an `ok` fact, and a FAILED load is a `fail` FINDING plus a
  `degraded[area]` marker (INV-187 — "could not check" must never render as
  "All OK"; the cards read "Unavailable"). The retired "System details"
  disclosure (`cnToggleSysDetails_`, `.cn-sys-details-btn`) and the second
  card derivation (`cnSetSysFromHealth_`) are banned from returning (INV-184,
  PR2-2/PR2-3). **Tags** = ONE merged **taxonomy + trends** table
  (`cnRenderAdminAugmentHtml_` joins `getCallNotesTagTaxonomy` rows with
  `getCallNotesTagTrends` `series[]` by tag): columns Tag / Usage bar / Notes /
  **Trend** (inline sparkline `cnTrendSparkSvg_`) / **Δ wk** / Actions
  (Rename / Merge / Archive); the prior separate "Tag Trends" panel +
  `#cn-admin-trends` slot were removed (the low-value "Last seen" column was
  dropped for Trend+Δ). ADMIN-gated (`callerEmp.isAdmin` — this read
  "manager-gated" until F-26, cycle 20, while every one of these endpoints
  refused a manager who is not also an admin). Taxonomy scans each enrolled rep's Sheet
  for `subformData.tags[]`, marking each with an `archived` flag from
  `CN_ARCHIVED_TAGS`; `archivedOnlyTags[]` surfaces archived tags no longer in
  use (Restore). Trends bucket by ISO week over the trailing 12 (INV-125,
  archived excluded). **Compliance** = the audit panel; **Config** = the
  dept-email / state-tax / suggestions controls (preserved unchanged).

  **Batch 6 (2026-09-18, F-12): the strip reports TEAM scope, and each cell
  states its own.** Two of the four cells took `getCallNotesAmbient` — the
  CALLER'S OWN Sheet — and captioned the first of them "across team", so an
  admin with a quiet week read the whole team as quiet. The convenient source
  was the wrong one: the endpoint exists to feed that admin's own sidebar.
  Notes is now `getCallNotesTagTaxonomy.totalNotes` (every enrolled rep's
  notes, all-time — the same walk the table below it already pays for) and
  Unresolved is `managerGetUnresolvedActionCount`, the 2-minute-cached
  cross-rep walk behind the Team Notes badge, added as a fourth parallel
  fetch. Scope moved OUT of the strip's implication and INTO each cell's
  sub-line, because two of the four are genuinely not team-wide-all-time and
  a single header would have to lie about one of them. The cross-rep walk
  already reported `partial` when a rep Sheet could not be read and nothing
  rendered it: `≥ N` with the reason now, a dash plus "could not be read" on
  an error, and a plain number only for a complete walk (INV-187).
- <a id="external-email-message-template-library-admin-tab"></a>**External-email message template library (Admin tab).** Manager-
  curated canned message bodies for the external (customer/provider)
  email composer — resolving the deferred "template library Admin
  panel." Stored as JSON in Script Property `CN_EMAIL_TEMPLATES`
  (read first by `getEmailTemplates_()`, `CONFIG.CALL_NOTES.EMAIL_TEMPLATES`
  — default `[]` — the fallback), edited via the Admin tab's "Email
  Templates" section (name + recipient-type select + body textarea
  rows; `saveEmailTemplates` is manager-gated, validates name/type/body
  + caps count 50 / body 4000, writes an `AdminConfigChange` audit row —
  same family as `saveDepartmentEmails` etc., INV-57). Each template:
  `{ name, recipientType: 'customer'|'provider'|'any', body }`. The
  body supports a `{name}` token swapped for the recipient name at
  insert. Templates ride to reps via `getCallNotesDepartments`
  (`CN_STATE.deptConfig.emailTemplates`) — a rep-callable config
  endpoint, so reps can use them without the manager-gated
  `getAdminConfig`. In the external composer the picker
  (`cnExtTemplateRowHtml_` / `cnExtTemplateOptionsHtml_`) filters to
  templates matching the current recipient type plus `'any'`, renders
  only when ≥1 template is configured, and re-filters its options when
  the recipient type toggles (no full modal re-render). Selecting one
  replaces the message textarea with the (token-substituted) body.
  `getEmailTemplates_` sanitizes on read (bad blob → CONFIG fallback,
  never throws), so a corrupt property can't break the composer. Pinned
  by `cnExtTemplatesFor_` / `cnExtTemplateOptionsHtml_` client tests.
- <a id="quick-links-picker-admin-tab-external-composer"></a>**Quick Links picker (Admin tab + external composer).** The same
  manager-curated/Script-Property/sanitize-on-read pattern as email templates,
  for `{label, url}` external links — survey / feedback / Google-review URLs
  hosted OUTSIDE this app. It's the deliberate workaround for the admin-blocked
  external fillable-form route (anonymous web-app access is disabled on the
  domain): reps email a link to an external survey/review host instead of an
  in-app `?form` link. Stored in Script Property `CN_EXTERNAL_LINKS` (CONFIG
  `EXTERNAL_LINKS` fallback `[]`); edited via the Admin "Quick Links" section
  (`saveExternalLinks`, manager-gated, validates label + http(s) url, caps 50,
  `AdminConfigChange` audit — INV-57 family); delivered to reps via
  `getCallNotesDepartments` (`CN_STATE.deptConfig.externalLinks`). In the
  composer the picker (`cnExtLinkRowHtml_` / `cnExtLinkOptionsHtml_`) renders
  only when ≥1 link is configured and **appends** the chosen `label: url` to the
  message (unlike the template picker, which replaces). Unlike templates, links
  are recipient-type-agnostic. Pinned by `cnExtLinkOptionsHtml_` client tests.
  **Categorized (the official external-collection path).** Each link carries an
  optional `category` ∈ `CN_EXTERNAL_LINK_CATEGORIES` (`survey`/`review`/
  `feedback`/`other`) — back-compat: absent/unknown → `'other'`, sanitized on
  BOTH read (`getExternalLinks_`) and write (`saveExternalLinks`), so a legacy
  `{label,url}` blob upgrades silently with no migration. The composer picker
  groups options by category via `<optgroup>` while preserving each option's
  ORIGINAL index into `cnExtLinksAll_()` (the insert handler is unchanged); the
  Admin editor row adds a category `<select>`. Framed in the Admin UI as the
  official way to collect from external recipients, since the in-app `?form`
  route is admin-blocked on this domain. `cnExtLinkOptionsHtml_` inlines its
  category labels (no module-level dep) so it unit-tests in isolation.
- <a id="reference-tool-native-markdown-articles-drive-embeds-one-sto"></a>**Reference tool: native markdown articles + Drive embeds, one store.** The KB
  is a single `KB` tab (one row per item: `{id, department, title, type, BodyMd,
  DriveKind, DriveFileId, sortOrder, …}`). Articles store **markdown source** (not
  HTML) — `kbMd_` renders it client-side and **escapes HTML before applying the
  markdown subset**, so authored content can't inject script and links are
  restricted to `http(s)`/`mailto` with quotes percent-encoded in the URL —
  the top-level escape covers `&`/`<`/`>` but NOT quotes, so without the
  encoding a `"` in a link URL broke out of the `href` attribute (attribute
  injection). The subset also covers **GFM tables** (`|`-row + `|---|`
  separator, `:` alignment, `\|` for a literal pipe in a cell, body rows
  clamped to the header's column count) and **inline images**
  (`![alt](url)` — `http(s)` only, NO mailto/data:; quotes percent-encoded
  in the src AND entity-escaped in the alt, the same two attribute-breakout
  guards as link `href`; rendered lazy + wrapped in an open-full-size
  anchor). The bold/italic/inline-code pass runs on link **text** at generation
  and the generated `<a>`/`<img>` markup is then stashed past the outer emphasis
  pass via a NUL-delimited sentinel (`\u0000L…\u0000`, the code-fence pattern —
  written as the `\u0000` ESCAPE, never a literal NUL byte, so the partial greps
  as text), so a URL containing `**`/backtick can't get `<strong>`/`<code>`
  injected into its `href`/`src` (F cycle-8; link-text emphasis still renders).
  That's the safety boundary; managers are the only
  authors but defense-in-depth keeps a bad paste inert. Embeds store only a
  Drive `{kind, fileId}` and render the `/preview` iframe — no content copied, so
  the Drive doc stays the source of truth. The tree is whole-result cached
  (`KB_CACHE_KEY`, 5 min), invalidated on save/delete. Reps are read-only;
  **content-authoring writes are ADMIN-gated** (`kbSaveItem`/`kbDeleteItem`/
  `kbUploadImage`/`kbConvertDriveDoc` check `emp.isAdmin` — INV-136; the
  Reference tool's Add/Edit/Delete/Convert affordances gate on `KB_STATE.isAdmin`
  from `getReferenceTree`'s `isAdmin`), locked + audited
  (`KbItemSave`/`KbItemDelete`). The manager review/analytics endpoints
  (`kbMarkReviewed`/`kbGetReviewDue`/`kbGetUsageStats`) stay manager-gated.
  **Draft→publish + revision history (#4, INV-140):** an admin can "Save as draft"
  (a trailing `Status` column; drafts are INVISIBLE to reps across every read path
  — tree/item/search/review-due) and later **Publish** (`kbPublishItem`); every
  edit snapshots the prior content to an append-only `KbRevisions` tab, viewable +
  restorable (`kbGetRevisions`/`kbRevertItem`, revert is itself reversible). Those
  three are admin-gated like the other authoring writes.
  **Copyable snippets (#6):** a ` ```snippet ` (or ` ```snippet: Label `) fenced
  block in an article body renders — via `kbMd_` — as a "canned response" card with
  a Copy button (`kbCopySnippet_`), so a rep pastes policy language straight into
  the CRM/email mid-call. It rides `kbMd_`'s existing escape boundary (the fenced
  content is HTML-escaped by the top-level pass BEFORE fence extraction, so the card
  is inert); the Copy button reads the rendered `<pre>`'s `textContent`, which the
  browser decodes back to the ORIGINAL raw snippet — no separate raw store, no new
  injection surface. `kbMd_` stays pure (the snippet markup is inlined, no `icon()`
  dep); pinned by a Node case asserting the card + Copy button + that a plain/`js`
  fence stays `<pre><code>` and the snippet body is still escaped. Works in the
  drawer reader too (shared `kbMd_`). **Per-rep bookmarks (#5):** a star toggle on
  the reader + drawer (`kbBookmarkBtnHtml_` → `kbToggleBookmark_`, pure Node-pinned
  `kbBookmarksToggle_`) stores explicit favorites in `umsKbPanel.bookmarks` (client-
  only, capped 12); surfaced in a Bookmarks block atop the Reference landing + the
  drawer home. Both #5/#6 are rep-facing (Employee-UX) and PHI-free-by-policy.
  Native-primary + Drive-fallback was chosen so 100% of content is navigable on
  day one (embed everything) while the most-referenced docs migrate to fast
  native articles over time. **Search is section-aware:** `searchReference`
  splits each article into heading-delimited sections (`kbSplitSections_`,
  fence-masked, pure), scores them with weighted distinct-token matching
  (`kbSearchScore_`, rebalanced 2026-08-17: heading 2 / body 1 per token,
  +1 per extra body occurrence capped +2/token (density — about-the-topic
  beats mentioned-in-passing), (matched−1)×3 coverage bonus (matching MORE
  of the query dominates; counts matched tokens so synonym-expanded tokens
  can't make it unreachable), title +3/token CAPPED at +4 total (a
  doc-level signal — uncapped, every section of a title-matching doc
  outranked the one section actually about the query, the "my result was
  further down" report), +3 exact phrase — a title-ONLY match emits a single
  doc-level hit instead of flooding every section in, and that doc-level
  hit's title score stays uncapped since "the doc named exactly this"
  belongs at the top), and returns the top 20
  CHUNKS (≤3 per doc, ≤1200 chars each, paragraph-boundary truncated with
  odd-fence repair) with a `heading` + `anchor`. Both the Reference tab
  (compiled view in the main panel + doc/section nav in the tree column) and
  the drawer render chunks inline via `kbMd_` grouped by doc
  (`kbChunkGroupsHtml_`), with "Open ¶" jumping into the full article at the
  section. The jump works because `kbMd_` stamps `id="kb-h-<slug>"` on
  headings using a client `kbSlug_` that MUST stay identical to the server
  `kbSlug_` (a parallel source-of-truth pair like `LEAVE_DEDUCTION_CLIENT`;
  both de-escape kbMd_'s three entities so escaped-source and raw-markdown
  slugs agree; duplicate headings suffix -2/-3 in the same walk order —
  pinned by a Node parity test). Embeds have no stored content, so they
  surface as title-only hits — another native-first nudge. Pinned by
  `kbMd_` (escaping/links/tables/images/heading-ids) + `kbParseDriveUrl_` +
  the `kbSplitSections_`/`kbChunkTruncate_`/`kbSearchScore_` Node tests.
  **Search synonyms + filters (#8):** admin-editable synonym groups (Script
  Property `KB_SEARCH_SYNONYMS`, JSON array of ≥2-term lowercase groups, e.g.
  `[["cpap","pap"],["pmd","power chair"]]`) let a query token pull in the group's
  other tokens (`kbExpandSynonymTokens_` in `searchReference`; token-level, so
  multi-word terms split into tokens), so "cpap" finds "pap". Edited via a compact
  admin-only "Synonyms" modal in the Reference tree header
  (`kbGetSearchConfig`/`kbSaveSearchConfig`, **admin-gated** INV-136,
  `AdminConfigChange` audit; sanitize-on-read → corrupt blob degrades to `[]`, so
  unset = today's exact behavior). The Reference-tab search results also carry a
  client-side **filter bar** — type chips (All / Articles / Embeds, with counts)
  + a department `<select>` — that re-renders the cached `KB_STATE.searchResults`
  with NO re-query (`kbRenderSearchResults_`/`kbSearchFilterBarHtml_`); the drawer
  search is unchanged. **"See also" (#7):** the reader lazy-loads
  `kbGetRelated(itemId)` (rep-callable, read-only, bounded KbViews tail) — items a
  rep opened in the same (rep, day) session as this one, ranked by the pure,
  Node-pinned `kbCoViewRelated_` (distinct-session co-view count, **silent below
  `KB_RELATED_MIN_COVIEWS`=2** so thin data shows nothing, top `KB_RELATED_TOP`=5,
  deleted items + non-admin-drafts dropped). No AI, just counting; it improves as
  KbViews accumulates. Both #8 filters + #7 render only in the Reference tab (not
  the mid-call drawer). Pinned by the `kbCoViewRelated_` Node test + the
  `kbGetSearchConfig`/`kbSaveSearchConfig` gate cases + the `kbGetRelated`
  rep-auth case.
- <a id="kb-phase-2-per-item-doc-article-converter-review-before-save"></a>**KB Phase 2: per-item Doc→article converter, review-before-save.**
  `kbConvertDriveDoc({itemId | driveUrl})` (manager-gated, READ-ONLY)
  opens a Google Doc with the DEPLOYER's access (same trust model as
  embedding it) and converts the body to the markdown subset `kbMd_`
  renders, via `kbDocBodyToMarkdown_` / `kbTextToRuns_` /
  `kbRunsToMarkdown_`. Tables convert faithfully to **GFM** (row 0 as the
  header since Docs tables have no header concept; cell formatting goes
  through the runs pipeline so bold/links survive; literal pipes escape
  as `\|`; ragged rows pad to the widest row). Lossy parts degrade
  explicitly with warnings: nested tables → flattened into the parent
  cell, multi-line cells → joined with spaces, unsupported elements
  skipped by name, drawings → italic placeholder; bold+italic collapses to bold
  and link URLs get `()`/whitespace percent-encoded so the output is
  always `kbMd_`-render-safe (a Node round-trip tripwire feeds the
  converter's GFM back through `kbMd_` and asserts a `<table>` renders —
  the two formats are a parallel source-of-truth pair). Two client entries — "Convert to article"
  on a doc-embed's reader view and "Convert this Doc to an article
  instead" in the editor's embed mode — both just PRE-FILL the existing
  editor (live preview); the save is the normal `kbSaveItem` in-place
  update, and the Drive file is never modified. A blind "convert ALL
  embeds" batch was deliberately not built (unreviewed conversions could
  silently replace working embeds with degraded articles). The walker
  compares `String(getType())` etc. against enum NAMES so the Node
  harness drives it with plain-object stubs ("kb — Doc→markdown
  converter" tests).
- <a id="interactive-roster-block-roster-operator-2026-08-11"></a>**Interactive roster block (` ```roster `, operator 2026-08-11).** An
  employee/routing map is the one KB content type a static article serves
  badly: mid-call the rep's question is "who handles X", not "show me the
  org". A `roster` fence renders an interactive directory —
  filter-as-you-type across department/team/person/tag, tag tooltips from a
  legend, click-a-name-to-copy, and per-person badges. It follows the
  ` ```snippet ` precedent EXACTLY, which is what makes it safe: `kbMd_`
  escapes `& < >` BEFORE the fence is captured, so the APP draws interactive
  markup around text that is already inert — **article bodies still cannot
  carry HTML or script, and that boundary is untouched.** Syntax is
  deliberately hand-editable (`legend|`, `badge|`, `dept| Name — Owner`,
  `team| Team > Sub: Person (tags)*lead, …`) because the operator's stated
  plan is for the app to become the source of truth for this data.
  **Three things that are easy to get wrong:** (a) the fence content arrives
  HTML-ESCAPED, so an ampersand separator is `&amp;` — splitting tags on a bare
  `&` turns "C & ATP" into the tag "amp; ATP" (found by running it, invisible
  in review). **THE SAME TRAP BIT AGAIN AND SHIPPED**: `>` arrives as `&gt;`,
  so `team| A > B` parsed as ONE team literally named `A &gt; B` with an EMPTY
  sub-team, and it looked correct in every screenshot because the entity
  DISPLAYS as `>`. The pins missed it because they fed the parser RAW text —
  not the production contract. Every roster pin now escapes its input through
  `rosEsc()` first, every separator matches BOTH forms (`&gt;`/`>`,
  `-&gt;`/`->`, `&amp;`/`&`), and stage lookups normalise through
  `kbRosterKey_`. **The parser never unescapes** — decoding to a raw `<`/`>`
  and later emitting it would undo the very boundary the escape provides; (b) the top-level escape does NOT cover quotes and the renderer
  puts names into attributes, so attribute contexts need their own
  quote-escaping — the same gap `kbMd_`'s link/image rules guard; (c) a badge
  is an attribute of a PERSON, so it must follow them onto every team they
  appear on, which a separate list cannot do. **Searchability is preserved and
  is the point:** `kbSplitSections_` masks fences for HEADING detection only,
  so every name and team inside the block stays in the section text and
  `searchReference` finds it — verified, not assumed. Renders at 400px (the
  drawer is the surface it exists for): intrinsic `auto-fill` team grid,
  `align-items: start` so a 3-person team doesn't stretch to a 9-person one,
  stacking at ≤560px. Real `<button>`s (INV-173), a named filter input, an
  `aria-live` count, and tooltips on keyboard focus as well as hover.
  `kbConvertDriveSheet` emits this block for a BANDED sheet by default
  (`plain:true` opts out), carrying a highlighted cell across as `*lead` — so
  converting a roster spreadsheet gives the interactive version in one step. A
  TABULAR sheet is never forced into a roster; it stays a table.
  **Tier 1 (same block, more capability — operator 2026-08-11):** THREE views
  over one parsed source, switched by a `role="tablist"` segmented control
  (`kbRosterBodyHtml_(data, mode)`; the source rides on the root as `data-src`
  so a switch re-renders without re-running `kbMd_` over the article).
  **Teams** is the org's own shape; **Capabilities** regroups people by tag
  ACROSS teams — "who can take a Complex Rehab call" is a question the
  team-shaped sheet structurally cannot answer, and is the main reason a
  structured roster beats a picture of one; **Coverage** is an aggregate
  (people / teams / departments / capabilities, a per-capability table, and
  the teams with no lead marked). **Coverage states FACTS ONLY — never a
  staffing verdict**: the block has no idea what the target headcount is, so
  "understaffed" would be a confident-looking judgement drawn from data that
  cannot support it (INV-187); it reports single-point-of-contact rows and
  lets the reader judge. It is also never filtered — filtering an aggregate
  would report totals that quietly describe a subset. Clicking a person opens
  a **detail panel** (every team they are on) rather than copying; Copy moved
  into the panel. Clicking a tag filters by it. **Three things that bit during
  this batch, all found by measuring rather than reading:** (a) the count
  mixed units — distinct people on first paint, visible ROWS after a filter or
  mode switch — so a 46-person roster read "49 people" in the capability view
  where a person appears once per tag; it now counts distinct `data-name`s in
  every mode; (b) a tag click filtered by SUBSTRING, and the single-letter tags
  this data uses ("C", "P") also matched "Medical Review" and "Insurance
  Change" — 42 of 46 people; tags now ride pipe-delimited in `data-tags` and a
  `tag:` query matches exactly; (c) a person on two teams produced DUPLICATE
  DOM ids, which is invalid and breaks the very anchors the ids exist for —
  they now take the same `-2`/`-3` dedup walk `kbMd_` uses for repeated
  headings, with the first occurrence keeping the bare slug as the canonical
  target. **Chart (4th view, operator 2026-08-11):** a node-link tree with
  PROGRESSIVE DISCLOSURE — departments collapsed, expand one for its teams,
  expand a team for its people. **This is the correction to an earlier
  assessment that a chart was not viable**, whose reasoning assumed a STATIC
  chart: 46 leaves × ~90px is ~4100px, unreadable everywhere. A tree's width is
  set by its widest VISIBLE row, so under disclosure that becomes one
  department's team count (9 here, ~1350px) and people stack VERTICALLY inside
  their team, making an expanded team cost height rather than width. The whole
  tree is rendered and hidden with CSS rather than built on demand, so expand
  state lives in the DOM (nothing to lose on re-render) and a filter can simply
  reveal matching branches. It scrolls inside its OWN container so the page
  never scrolls sideways, and the scroll hint appears only when the row
  actually overflows. **It shows STRUCTURE, not reporting lines, and says so:**
  the source records team membership and does not say who reports to whom, so
  person-to-person edges would assert a relationship the data does not contain.
  Four defects fixed during the build, all found by measuring: the count read
  "0 people" (chart mode has no `.kb-ros-dept` walk for the row-counting filter
  — the mixed-units class again, so both aggregate views now report the index
  size); the connector rail stopped at each box's own right edge, leaving the
  flex gap unlined so the lines read as detached stubs; **the explanatory notes
  sat INSIDE the scrolling container and scrolled away with the tree**, losing
  the one statement of what the view shows exactly when a wide row made it most
  needed; and two department boxes at their wide min-width overflowed a 400px
  viewport before anything was expanded.
  **Flow (5th view) + Expand (operator 2026-08-11, from the first deployed
  screenshot).** A roster is org-SHAPED; an order moves through STAGES, and
  those are different questions — so a `flow| [Label:] A -> B -> C` line
  records the sequence and a **Flow** view renders it as numbered, wrapping
  stages. A stage naming a real team links to it (people count, lead,
  expandable inline); anything else renders as a plain step, so a flow may
  include stages that are not teams. **The tab appears ONLY when a `flow|`
  line exists, and the sequence is NEVER inferred from the sheet's layout** —
  the order work actually travels in is operational knowledge, and a guessed
  process shown to reps as fact is worse than no diagram; the empty state says
  so and prints the exact line to add. **Expand** opens the block nearly
  full-viewport via `ensureOverlay` (INV-83), because the Reference reader is a
  height-capped panel in a two-column shell and an interactive block ends up in
  a small window with nested scrollbars; the overlay hosts a FRESH instance
  from the same source, so closing it leaves the inline copy untouched.
  **A THIRD instance of the same count bug appeared here** (flow mode has no
  `.kb-ros-dept` walk, so the row-counting filter reported 0), so the bypass is
  now the RULE "not the dept/team grid" rather than a list of view names.
  **PROCESS GRAPH (operator's training diagram, 2026-08-11).** The real process
  is NOT linear, so `flow| A -> B -> C` could not express it: it has branches
  (Route A / Route B off one decision), a decision with two outcomes
  (Approved / Denied), a loop back through Appeals, four named phases, and an
  external feed (Sales) entering at two points. The block therefore takes
  `phase| Name: Node, Node*decision, Node` (with `phase| *: Name` for something
  outside the phases) and `step| From -> To: label`; the linear `flow|` form is
  kept as SUGAR that generates the same steps, so both notations feed ONE
  renderer rather than two that drift. **Edges are drawn by MEASURING the boxes
  CSS already placed** (phases are flex columns, nodes stack in declaration
  order) — no layout engine, and the diagram cannot disagree with what is on
  screen; it redraws after any expand/collapse, because opening a node moves
  every box below it. **Classify edges by the boxes' LEFT edges**: comparing
  source-RIGHT to target-LEFT calls every same-column vertical step a loop-back
  (8 of 14 on the real process), since a stacked sibling always sits left of
  its parent's right edge. Three cases — same column (vertical), forward
  (curve), backward (routed under). Connectors are hidden below 700px where the
  columns stack and lines between them would be meaningless; the per-node route
  labels carry the structure there. **A step naming a node no phase declares is
  REPORTED, never silently dropped** — a vanished connection leaves a diagram
  that looks complete (INV-187).
  **AN EDGE THAT SKIPS SOMETHING MUST NOT LOOK LIKE ONE THAT STEPS TO IT
  (operator correction, 2026-08-11).** Within a column, `PAR → Approval` and
  `PAR → Appeals` both drew as plain verticals at the same x, so they
  overlapped and read as a required chain `PAR → Appeals → Approval` — the
  OPPOSITE of the real process, where approval is reached directly and appeals
  is the denied branch. Adjacency now decides: a step to the next sibling draws
  straight, a skip past one arcs around the side, and an edge spanning more
  than one PHASE (an order entering past the first stage) arcs above the
  columns; both skips are dashed and info-toned. Related direction bug: an
  UPWARD same-column edge was drawn from the topmost box, so the arrowhead
  landed on the SOURCE — every edge now starts at its source. **Node order
  within a phase is therefore meaningful**: put the happy path in sequence and
  it renders as the straight spine, with detours visibly leaving it.
  **The classification is the pure `kbRosterEdgeKind_`** (step / skip /
  phaseSkip / forward / back, plus `down` and a reciprocal `lane`), extracted
  because EVERY drawing bug so far lived in that decision rather than in the
  path arithmetic — and none of it was testable while it sat inside a function
  that needs a real browser layout. It is now pinned behaviourally with stub
  rects; the remaining source pins only assert the wiring.
  **A RECIPROCAL pair gets one lane each way (operator, 2026-08-11):** an
  appointment can bounce between two stages, so `A → B` and `B → A` both
  exist; on one centre line they overlap into a single stroke with arrowheads
  at both ends and no way to tell which label belongs to which.
  **`*join` marks an AND-join** — a stage that waits for EVERY applicable
  inbound path, not any one of them (PWC Verification waits on whichever of
  PT Eval / ATP Eval the order needs, and neither is always required). Without
  it, several inbound edges read as alternatives, which is the opposite of the
  real rule; the node states the condition in words rather than relying on the
  arrows alone. Markers compose in either order (`X*decision*join`).
- <a id="a-fenced-block-is-atomic-in-search-chunk-truncation-operator"></a>**A fenced block is ATOMIC in search-chunk truncation (operator 2026-08-11).**
  `kbChunkTruncate_` cut at a paragraph boundary and then "repaired" an odd
  fence count by appending a closing fence — turning a HALF block into a
  syntactically VALID one. Measured on the live deployment: a truncated
  `roster` fence rendered as a confident interactive directory holding **10 of
  14 teams**, reporting **"40 people" for a 46-person roster**, with a mangled
  partial line as its only hint. A truncated `snippet` is worse still — it
  hands a rep a canned response to copy that stops mid-sentence. Prose can be
  cut with a "continues in the article" note; a fenced block cannot. The cut
  now extends to keep the whole fence when it fits `KB_CHUNK_FENCE_OVERAGE`
  (4×) and otherwise stops BEFORE the fence, never inside it. The odd-fence
  repair is retained for the DISTINCT case of a fence the SOURCE never closes —
  truncation did not break that, the article did.
- <a id="decision-task-guide-block-decision-operator-2026-08-11"></a>**Decision / task-guide block (` ```decision `, operator 2026-08-11).** Asked
  for as "guide me through a task, with actions at the leaves". A `decision`
  fence asks ONE question at a time and lands on an ACTION with tickable steps,
  so a rep mid-call is never reading a branching policy page while holding the
  branch in their head. Syntax matches the other blocks:
  `ask| id: Question`, `opt| id: Label -> targetId`, `do| id: Action`,
  `todo| id: Step`, `note| id: Caveat`. **The first `ask|` is the root**; ids
  are author-chosen and never shown. **Three authoring errors are REPORTED
  rather than hit as a dead end mid-call**: an option pointing at a node that
  does not exist, a node nothing can reach from the root (found by a walk), and
  a question with no answers. A node given a second title is refused — picking
  one silently would be worse. The trail of answers renders as crumbs, each a
  button back to that question, because a rep who mis-answers must not have to
  start again; `kbDecideResolve_` SKIPS an answer that no longer matches rather
  than throwing, since an author can edit the tree under a reader mid-walk.
  **Ticks are deliberately not carried across a re-render** — they belong to
  the action on screen, and restoring them onto a different action would assert
  work that was not done. Options and crumbs are real buttons (INV-173) and the
  question region is `aria-live` so the new question is announced.
- <a id="glossary-block-glossary-operator-2026-08-11"></a>**Glossary block (` ```glossary `, operator 2026-08-11).** This department
  runs on acronyms — PPD, PAR, ATP, MDO, PWC, T3Q, GP1–3 — and a new rep meets
  them mid-call with no way to ask (five people on the live roster are marked
  `*new`). A `glossary` fence renders a filterable definition list from
  `Term| Definition` lines (`Term (aka Other, Alt)|` for extra spellings) AND
  teaches the article to explain itself: `kbGlossaryAnnotate_` marks the FIRST
  mention of each defined term elsewhere in the same article with a dotted
  underline and a hover/focus definition. **First mention only, on purpose** —
  marking every occurrence turns a page into a field of dotted underlines and
  stops reading as emphasis at all. **An ALL-CAPS term is treated as an acronym
  and matched case-SENSITIVELY**, so "par" in ordinary prose does not link to
  PAR; mixed-case terms match case-insensitively, and longer terms are matched
  first so "PT Eval" wins over "PT". A term defined twice is REFUSED (a second
  definition is ambiguous, and silently picking one is worse) and counted in the
  block's warning line. The annotator is a TEXT-NODE walk — the
  `kbHighlightTerms_` pattern, never string surgery on rendered HTML — skips the
  glossary block itself plus headings/code/links, and is wrapped in a catch
  because annotation is decoration and must never break the reader. Wired into
  BOTH readers (the Reference tab and the Ctrl/⌘+K drawer). **Scope limit worth
  knowing: terms annotate within the article that defines them.** App-wide
  linking would need a designated glossary article behind a Script Property (the
  `WHATSNEW_KB_ID` shape) — deliberately not built yet, since one glossary
  article that reps search for already answers "what does PAR mean" through the
  existing drawer search.
- <a id="warehouse-map-block-map-operator-2026-08-13-tier-a-no-billin"></a>**Warehouse map block (` ```map `, operator 2026-08-13 — Tier A, NO
  billing).** The operator's constraint was explicit: no cost, no billing —
  which rules out the Maps JavaScript/Places APIs (key + billing account) and
  selects Apps Script's FREE built-in **`Maps.newGeocoder()`** (no key, daily
  courtesy quota) plus the keyless `https://www.google.com/maps?q=…&output=embed`
  iframe. A `map` fence of `wh| Name: Street, City, ST ZIP` lines (split on the
  FIRST colon; cap 20 with the overflow REPORTED, INV-169) renders a warehouse
  directory — per-warehouse open-in-Google-Maps link + a lazy keyless embed
  behind a real `aria-expanded` toggle button — and a nearest-warehouse lookup:
  the query geocodes SERVER-side (`kbMapDistances`, rep-callable, bounded ≤20
  addresses / ≤200 chars each), straight-line miles come from the pure
  Node-pinned `kbHaversineMiles_`, and results sort nearest-first with a
  per-result **Directions ↗** link (real driving distance — the block never
  presents haversine as a drive figure, INV-187; the copy says "straight-line
  estimates"). **The privacy split is the load-bearing decision:** warehouse
  geocodes cache PERMANENTLY (Script Property `KB_MAP_GEOCODE_CACHE`, keyed by
  address HASH — operator-owned static addresses, and the cache keeps
  steady-state quota at ~ONE geocode per lookup), while **the rep's query is
  NEVER persisted** — no cache entry, no audit row, no log line — because a
  looked-up address may be a patient's; the input placeholder asks for a ZIP
  for the same reason. Pinned: the function's ONLY `setProperty` is the
  coordinate cache, written BEFORE the query geocode so the query cannot be in
  the blob, plus zero `UrlFetchApp` anywhere in the geo path (nothing to
  bill). Fence rules match roster/glossary: content arrives HTML-escaped
  (`&amp;` survives parse; only URL building decodes, then
  `encodeURIComponent` re-encodes — `%26`, never `&amp;`, reaches the URL),
  attributes are quote-escaped, values read back off `data-*` are DECODED so
  the lookup render `esc()`s them, and unknown lines are counted, never
  silently dropped. Rows are flex-wrap (intrinsic reflow — no A2 breakpoint
  owed; measured 400/400 at drawer width). Geocode failures per warehouse
  render "distance unavailable", never 0.
- <a id="article-images-fall-back-to-server-served-data-when-drive-bl"></a>**Article images fall back to server-served data when Drive blocks the
  thumbnail (operator 2026-08-13).** The KB Images folder's domain-link
  sharing is BLOCKED by Workspace policy on this domain (the documented
  `getOrCreateKbImagesFolder_` degradation), so the
  `drive.google.com/thumbnail` `<img>`s `kbMd_` renders 403'd for reps — alt
  text plus a Workspace "blocked" page behind the anchor. The web app runs as
  the folder-OWNING deployer, so `kbGetImageData(fileId)` (rep-callable,
  read-only, NO lock) serves the bytes as a base64 data URL. **The folder
  check is the security boundary:** the file's parents must include
  `KB_IMAGES_FOLDER_ID` BEFORE any bytes leave — without it, any signed-in
  employee could read ANY Drive file the deployer can open, by id — and every
  refusal path (unset property, bad id, missing file, out-of-folder, wrong
  type, oversize `KB_IMG_FETCH_MAX_BYTES` 4MB) returns the SAME generic
  'Not available.' so existence never leaks. Client: ONE document-level
  CAPTURE-phase `error` listener (error events don't bubble) covers every
  `kbMd_` render site — Reference reader, drawer, search chunks,
  training/empdocs readers, What's new — with zero per-site wiring; scoped
  STRICTLY to `.kb-article` imgs whose src starts with the Drive thumbnail
  origin (an external image failing must not send its arbitrary URL to our
  server), retry-guarded (`kbFbTried` — a failing swap can't loop),
  session-cached per fileId with a pending fan-out (two `<img>`s of one file
  fetch once) and a 'failed' marker (a broken file can't hammer the server on
  re-renders). Progressive enhancement: when the thumbnail loads normally
  (folder shared, policy relaxed), the endpoint is never called. The wrapping
  anchor keeps its Drive href — the open-full-size path for accounts with
  access, and a `data:` href would be blocked as top-level navigation anyway.
  **AMENDED (cycle 23 DRV-3).** This fallback now serves only LEGACY links (a
  Drive thumbnail URL already in an article). New images never touch Drive:
  they are `kbimg:` keys read through `getKbImages`. It can retire once no
  article holds a Drive thumbnail link.

- <a id="apps-script-s-missing-scope-refusal-is-not-an-admin-block-an"></a>**Apps Script's missing-SCOPE refusal is NOT an admin block, and a green
  `runAllTests()` does not vouch for Drive (operator 2026-09-09).** A Doc
  conversion left its images as placeholders with `You do not have permission
  to call DriveApp.createFolder. Required permissions:
  https://www.googleapis.com/auth/drive`. That string is the Apps Script
  RUNTIME declining locally — it compares the method's required scope against
  the executing token and refuses BEFORE any request reaches Drive, which is
  why the execution log carries nothing further. **The three failures look
  different and must not be confused:** a missing scope fails at CALL time
  with that message; a Workspace **admin** restriction fails at
  AUTHORIZATION time ("Access blocked", "This app is blocked", an admin-policy
  line on the consent screen); and a Drive **sharing/DLP** restriction lets
  the call succeed and fails only the sharing step — the shape this domain
  already showed on 2026-08-13, which is why `getOrCreateKbImagesFolder_`
  catches `setSharing` separately. **`appsscript.json` declares no
  `oauthScopes`, so the set is AUTO-DETECTED** from the code, and `Code.js`
  calls `createFolder`/`createFile`/`setSharing` — so full `/auth/drive` is
  in the required set. **A `clasp push` + New version NEVER re-prompts:** the
  web app is `executeAs: USER_DEPLOYING`, so every rep's action runs on the
  grant the DEPLOYING account consented to earlier, and a deploy that widens
  the detected set leaves that grant short until someone runs a function from
  the editor and accepts (Google's granular consent also lets a user UNTICK
  the Drive permission on that screen — a real cause with exactly this
  symptom). **Nothing surfaced it: `Tests.js` contains ZERO `DriveApp`
  references** — the `kbUploadImage` cases only exercise the validation
  rejections, which all return before the Drive write — so 308/308 said
  nothing about Drive and the gap could sit unnoticed for weeks. Admin →
  System now reports it (see INV-197); the general rule is that **a green
  suite vouches only for what it calls.**
  **A FOURTH outcome exists and it is the one this deployment hit (operator
  2026-09-14): running a function produces NO PROMPT AT ALL and the scope is
  still missing.** Apps Script prompts by comparing the project's required set
  against a STORED authorization record, and Google's granular consent can
  leave that record reading "authorized" while the granted set is short (Drive
  unticked on an earlier accept) — so re-running a function is a no-op and
  re-running it again will stay a no-op. **The remedy is to REVOKE and
  re-consent**, not to run another function: myaccount.google.com → Data &
  privacy → Third-party apps & services → the script → Remove access, then run
  any function in the editor AS THE DEPLOYING ACCOUNT and accept with every
  permission ticked. **The probe is trustworthy here, and this was TESTED
  rather than assumed:** a mid-Batch-Q follow-on hypothesised that
  `driveAccessStatus_` might be lying — `ScriptApp.getOAuthToken()` returns the
  RUNNING EXECUTION's token, so a Storage Health run that never touches DriveApp
  could in principle yield a token without the scope while Drive works — and
  proposed rewriting the probe to attempt a read-only DriveApp call instead. The
  operator ran the decisive one-paste diagnostic and the hypothesis is
  FALSIFIED: in ONE execution `DriveApp.getRootFolder()` failed with the
  missing-scope refusal AND the probe returned `granted:false` with an EMPTY
  `error` (tokeninfo answered 200 and simply did not list the scope — a positive
  signal, not a probe failure). They agree, so **do not rewrite the probe**; it
  reported the truth. Keep the diagnostic for the next time the question comes
  up — it costs one paste and settles it:
      function driveDiag_() {
        try { Logger.log('DriveApp OK — root: ' + DriveApp.getRootFolder().getName()); }
        catch (e) { Logger.log('DriveApp FAILED: ' + e.message); }
        Logger.log('probe: ' + JSON.stringify(driveAccessStatus_()));
      }
  **AMENDED (cycle 23 DRV-1, 2026-10-01): a FIFTH outcome — the scope is
  granted and the SERVICE is disabled.** Since M4-FU3 (2026-09-29) this domain
  refuses every `DriveApp` call with "The feature you are attempting to use has
  been disabled by your domain administrator." That is neither a missing scope
  (the token carries `/auth/drive`) nor a consent-screen block: re-authorizing
  changes nothing, and no folder id or share can fix it. Only IT allowing Drive
  for Apps Script does. The app now tells it apart (`driveDisabledError_`) and
  says so with one message, `DRIVE_DISABLED_MSG`.
- <a id="sheet-article-conversion-operator-2026-08-11"></a>**Sheet→article conversion (operator 2026-08-11).** A Drive SHEET embed is
  the WEAKEST item type in the KB, and the reason is structural, not cosmetic:
  `searchReference` treats every embed as a **title-only hit** ("No stored
  content to chunk"), and the Ctrl/⌘+K drawer refuses to host an iframe at
  400px and hands off to a browser tab. So a routing roster embedded as a
  sheet is invisible at exactly the moment a rep needs it mid-call — and the
  `/preview` iframe loads under the REP's credentials, so every rep also needs
  their own Drive access to the file. `kbConvertDriveSheet` (admin-gated,
  INV-136 tier; strictly READ-ONLY like `kbConvertDriveDoc`, INV-115) converts
  it to a native article: full-text searchable, section-anchored, drawer-
  readable, no per-rep Drive access. It uses `SpreadsheetApp`, already an
  authorized scope, so unlike the Doc converter it adds **no new OAuth scope**.
  **The conversion detects the sheet's SHAPE rather than assuming one**
  (`kbSheetGridToMarkdown_`, pure + Node-pinned): a sheet with no merges and a
  header row becomes a GFM table; a **banded** grid — the merged-cell layout
  people build by hand — becomes headings plus grouped member lines.
  **The load-bearing detail is that these grids partition by COLUMN, not by
  row:** two sub-teams sit side by side in the same rows, so a row-wise walk
  merges them into one line and tells a rep that PPD's people cover MDO. A
  full-width merge is a department band (`###`), a partial merge is a sub-team
  that CLAIMS THE COLUMNS from its own position to the next header (`####`),
  and members are collected per column range. The band test is "spans the used
  width", NOT a ratio of it — measured against a real roster, a 3-column
  sub-team merge cleared a 60%-of-6-columns bar and every sub-team was
  promoted to a department. Cell HIGHLIGHTS are preserved as bold and reported
  in a warning telling the operator to write the legend down: dropping them
  loses real information (which name is the lead) and inventing a meaning
  would be worse. Reads are bounded (`KB_SHEET_MAX_ROWS`/`_COLS`) with
  truncation REPORTED (INV-169), and cells are read with `getDisplayValues()`
  — a foreign spreadsheet's timezone/format is not ours to reinterpret
  (INV-64). Pinned by the column-separation behavioural test, the table/banded
  shape split, the highlight-legend warning, and a **round-trip through the
  real `kbMd_`** (the Doc converter's guard — the two are a parallel pair).
  **Deliberately NOT an automatic sync:** conversion is a manual,
  review-before-save action, so an article that has since been edited in-app is
  never silently overwritten — which is what makes "the sheet is the source
  for now, the app becomes the source later" a one-way door the operator walks
  through when they choose, rather than a migration.
- <a id="kb-phase-2b-converter-images-export-to-drive-at-save-time"></a>**KB Phase 2b — converter images export to Drive at SAVE time.** The
  converter (still strictly READ-ONLY, INV-115) emits a
  `![Doc image n](kbdoc:<fileId>:<n>)` token per `INLINE_IMAGE`
  (paragraph children, document order, cap `KB_DOC_IMAGE_CAP`=20/doc;
  drawings have no blob API and keep the italic placeholder). The editor
  preview renders the token as a visible **pending chip** ("Doc image N —
  appears after Save"; operator 2026-08-27 — the previous bare alt text
  read as "the images are missing"; `kbMd_` still demotes every other
  non-http image scheme to alt text — unchanged security boundary, no
  URL emitted). When the manager presses Save,
  `kbSaveItem` → `kbResolveDocImages_` re-walks the Doc with
  `kbCollectDocInlineImages_` (a walk that MUST stay mirrored with the
  converter's ordinal assignment or the wrong image exports — pinned by
  a Node walk-mirror test), exports each referenced blob to the
  deployer-owned **KB Images** Drive folder (Script Property
  `KB_IMAGES_FOLDER_ID`, auto-provisioned, domain-link-viewable), and
  swaps the token for the `drive.google.com/thumbnail?id=…&sz=w1200`
  URL `kbMd_` renders. Exports are **idempotent**: files are named
  `kbdoc-<fileId>-<n>` and REUSED on re-save (stable URLs, no folder
  litter) — delete the exported file to force a refresh after the Doc's
  image changed. Resolution runs BEFORE the ScriptLock (Drive exports
  are slow; only the sheet write holds the lock), every failure degrades
  per-token to the placeholder with a warning surfaced in the save
  toast, and the audit row carries `imagesExported=`. **A failed export is
  NAMED, STICKY, and AUDIT-RECORDED (operator live report 2026-08-27):**
  the token replacer's own catch reduces any throw to a bare null, so a
  `createFile`/`getFilesByName` failure (a domain Drive policy, a quota)
  used to surface only as the generic "N token(s) could not be resolved"
  — in a 3.5s toast the operator could not read. The per-image catch now
  pushes the Drive error's own message into the warnings, the client
  renders image warnings sticky (the INV-190 actionable-error rule), and
  the `KbItemSave` audit row records `imageWarnings=<n>: <first reason>`
  so the cause is readable afterward from Admin → Sheets → AuditLog.
  Re-saving the article is the retry — exports are idempotent. Pinned by the
  "kb — Phase 2b" Node tests (token emission, cap, extract/replace,
  walk mirror, preview/final kbMd_ render).
  **SUPERSEDED (cycle 23 DRV-3, operator 2026-10-05) — the images are stored in
  the KbImages tab, not exported to Drive.** The domain disables Apps Script's
  Drive, so this path never stored one image. Save now reads the Doc through
  DocumentApp and stores each image in the tab (see "Article images live in the
  KbImages tab"); a token that cannot be stored yet is KEPT pending with a
  named reason, never rewritten to the placeholder.

- <a id="kb-phase-3-paste-a-screenshot-upload-in-the-article-editor"></a>**KB Phase 3 — paste-a-screenshot upload in the article editor.** Pasting
  an image into the editor textarea uploads it via `kbUploadImage`
  (**admin-gated** — KB content authoring, INV-136; PNG/JPEG/GIF/WebP whitelist
  — NO SVG, it's script-capable; ~3MB cap `KB_IMG_UPLOAD_MAX_CHARS`, mirrored
  client-side) into the same Phase 2b **KB Images** folder
  (`kbpaste-<stamp>-<rand>` names) and inserts
  `![Screenshot](<thumbnail URL>)` markdown. The paste listener is
  ELEMENT-scoped (the textarea — structurally immune to the Intake M7
  document-listener leak class); a unique placeholder token goes in at
  the cursor and is string-replaced when the upload resolves (live
  textarea first, the `KB_EDIT` snapshot as fallback), so mid-upload
  typing or a type-switch re-render can't misplace the markdown. No
  ScriptLock (Drive-only write); PHI-free-by-policy reminder sits under
  the textarea; orphaned uploads (pasted, never saved) stay in the
  folder — trim manually. Audit row `KbImageUpload` (INV-118).
  **SUPERSEDED (cycle 23 DRV-3, operator 2026-10-05).** A pasted image is
  fitted in the browser (≤1600 px wide, ≤1.5 MB — redrawn as PNG, else JPEG),
  stored in the KbImages tab under the script lock, and inserted as
  `![Screenshot](kbimg:<key>)`. See "Article images live in the KbImages tab".

- <a id="kb-ai-phase-a-facet-based-guidance-card-in-the-reference-dra"></a>**KB AI Phase A — facet-based guidance card in the Reference drawer.**
  `kbGetFacetGuidance(facets)` sends ONLY whitelisted enum facets
  (department / update type / tags / flag type) + excerpts from our own
  PHI-free-by-policy KB articles to the **Anthropic Messages API**
  (`UrlFetchApp` → `/v1/messages`; key in Script Property
  `KB_AI_API_KEY`) and returns `{guidance, sources[]}` rendered as a
  "Guidance" card atop the drawer home with Open-¶ source links. The
  load-bearing privacy invariant is **INV-119: no free text ever enters
  the vendor payload** — `kbAiSanitizeFacets_` drops every
  non-vocabulary value (novel tags, typo'd enums, smuggled free text),
  and `kbAiBuildPrompt_(clean, chunks)` has no parameter through which
  note text could pass; the client's facet gather
  (`kbAiGatherFacets_`: form flags + tags; the department facet died with
  `umsCallNotesLastDept`, 2026-08-13) is a
  convenience, not the boundary. Cost funnel: canonical facet-hash cache
  (6h, generation-salted by KB edits) → retrieval score floor (thin
  matches never call the API, cached as none) → daily org spend cap
  (`KB_AI_DAILY_CAP`, default $3; costed from usage tokens via
  `KB_AI_MODEL_PRICES`, unknown model billed at the dearest known
  rates) → vendor. **The cap is race-safe (L-2):** the check + a
  per-call reservation (`KB_AI_CALL_RESERVE_USD`, $0.02) are applied
  atomically under a brief lock (`kbAiTryReserveSpend_`) BEFORE the
  vendor fetch, then reconciled to the real cost — or the reservation
  refunded on a failed/empty call — via `kbAiApplySpend_` (renamed from
  the old `kbAiRecordSpend_`). This closes the lost-update window where
  concurrent cache-misses each read spend < cap and all called the
  vendor. The lock is deliberately NOT held across the (slow) fetch (the
  `kbResolveDocImages_` lesson), and reservation fails OPEN on lock
  contention — the Anthropic-console hard cap remains the true backstop.
  Everything is best-effort: any failure returns
  `{none}` and the drawer's existing Suggested block stands alone.
  Gated by the `kbAiGuidance` feature flag (default OFF, scope `both`,
  danger-marked: external AI vendor). Admin tab "AI Guidance
  (Reference)" section edits the cap + model (`saveKbAiSettings`,
  manager-gated; the model `<select>` renders from the server's
  `KB_AI_MODEL_PRICES` keys so client/server can't drift) and shows
  today's spend + key status; the key itself is editor-only.
  Collapse-after-seen: the card collapses for the rest of the day per
  facet-hash (`umsKbPanel.aiSeen`). Model default `claude-haiku-4-5`
  ($1/$5 per MTok). Phase B (ask box) is deliberately NOT built —
  gated on observed demand. See INV-119 + S66.
  **AMENDED (cycle 23 KB-2, 2026-10-02):** the TAG vocabulary is the admin's
  auto-tag taxonomy (`getAutoTagRules_`), not the caller's own saved tags — those
  are free text from the PHI store, so "enum-only" did not hold for them (g167).
  A rep's other tags no longer drive guidance until an admin adds them to the
  taxonomy. The `KbAiGuidance` audit row carries facet COUNTS
  (`dept:N,update:N,flag:N,tags:N`), never values.

- <a id="kb-reference-drawer-mid-call-lookup-as-a-shell-capability"></a>**KB reference drawer — mid-call lookup as a shell capability.** A
  slide-over panel (`#kb-drawer`, right edge, z-index 55 — ABOVE the
  `.overlay` layer (50) so it stays readable + usable while the email
  composer or other modals are open; the core focusin trap exempts
  `#kb-drawer` so its search box keeps focus, and Esc still closes the
  topmost overlay before the drawer) giving reps searchable
  Reference access without leaving the note form. Toggled by
  **Ctrl/⌘+K** (bound in `script_core.html`'s shared keydown — fires
  even when focus is in a form field, that's the point; the prior Call
  Notes V4 search-jump keybind on the same combo was REMOVED — both
  handlers fired and the Search-tab nav closed the freshly opened
  drawer) or a right-edge
  vertical tab shown only on the mid-task tools (Call Notes / Intake,
  per `VIEW_TO_TOOL`; hidden in compact mode). **Mounted on
  `document.body`, NOT `#view-area`** — Call Notes' optimistic
  re-renders rewrite `#view-area`'s innerHTML and would wipe a drawer
  mid-read at exactly the moment a rep is using it. `showView` calls
  `kbDrawerOnNavigate_` (typeof-guarded, the `cnStopAmbientPolling_`
  pattern) to close it on any navigation; Esc closes it only when no
  overlay is open. Search-first UX (250ms debounce → `searchReference`,
  stale responses dropped via a sequence counter); results render as the
  same compiled section-chunk view as the Reference tab (grouped by doc,
  chunks readable inline, "Open ¶" jumps to the section in the full
  article); articles render
  inline via `kbMd_` (sharing `.kb-article` styles); **Drive embeds get
  an open-in-new-tab card** — a 400px drawer can't host an iframe
  usefully, which quietly reinforces native-first conversion. Home view
  = "Suggested" + "Recent": recents live in the single `umsKbPanel`
  localStorage blob; suggestions are CONTENT-AWARE — the in-progress
  Issue field text is sent to `searchReference` (OUR server only — the
  same enrolled-gated, read-only endpoint the search box uses, and the
  same trust boundary the note itself is saved to; never any third
  party) and the top section hits render as suggestion rows with
  Open-¶ jumps. Cached per issue-text (`KB_DRAWER.suggestCache`) with a
  sequence guard; instant first paint comes from the client-side TITLE
  match (`kbSuggestMatches_`) while the content search runs, and a
  failed RPC silently keeps the title matches. Rendered inside the
  drawer and behind a per-rep toggle (`umsKbPanel.suggest`, default on) —
  and since cycle 25 E3 the same toggle also governs the Log's handbook
  strip under the Issue field (see "The handbook's feedback reaches its
  source"). Reuses the three
  enrolled-employee KB read endpoints — no new read surface. Pinned by
  the `kbRecentsPush_` / `kbSuggestMatches_` Node tests.
- <a id="kb-usage-feedback-loop-most-referenced-during-calls"></a>**KB usage feedback loop ("most referenced during calls").** Every
  article/embed open — drawer or Reference tab — fires a best-effort
  `kbRecordView(itemId, context)` (rep-callable, locked INV-01,
  append-only `KbViews` tab in the KB spreadsheet; PHI-free row:
  timestamp + itemId + repId + sanitized context token like
  `drawer:callNotes` vs `reference`). `kbGetUsageStats` (manager-gated,
  read-only, bounded 4000-row tail scan) aggregates a 30-day top-5 with
  the in-call share broken out, rendered as a "Most referenced · 30d"
  block atop the manager's Reference tree — the signal for which guides
  to polish/convert next. Client calls are fire-and-forget; a failure
  never surfaces. See INV-117.
- <a id="self-improving-kb-loop-rep-freshness-signal-content-gap-requ"></a>**Self-improving-KB loop — rep freshness signal + content-gap requests
  (INV-139).** Two rep-driven signals that turn the KB from static docs into a
  self-correcting library, both feeding the manager review workflow and both
  PHI-free-by-policy (two new deployer-only append-only tabs — `KbFeedback` +
  `KbContentRequests` — auto-provisioned on first touch; NO new operator state).
  **#2 (freshness):** every article/embed reader carries a "Was this helpful?
  Yes/No" + "Flag as out of date" bar (`kbFlagItem`). A `stale` flag jumps the
  item to the TOP of the manager Review-due queue regardless of age (the
  strictly-newer-than-last-review reset — `kbMarkReviewed` clears it, no status
  column; a same-day review clears a same-day flag via the datetime-granular
  `kbCellTs_`), showing the rep's note. This is the actionable complement to
  INV-126's purely age-based review-due — an article can be WRONG long before it
  is OLD. **#1 (content-gap):** a ZERO-RESULT Reference search offers a deliberate
  "Request an article" (`kbRequestArticle` → the manager `KbContentRequests`
  landing block); the deliberate action is the PHI-safety mechanism (the rep
  describes a topic, not a patient — the same posture as form-consent), chosen
  over raw zero-result-query logging precisely because a raw query could carry a
  pasted patient name. It hands managers a data-driven content roadmap instead of
  guessing. **AMENDED (cycle 25 F9, 2026-10-14):** the client nonetheless sent the
  original query as a hidden third argument even when the rep rewrote the topic,
  and the landing showed it ("searched “…”"). `kbRequestArticle` now ignores that
  argument and writes the Query column blank, `kbGetContentRequests` never ships
  the column, and the client sends only the topic. A PHI-safe search signal (terms
  matched against an admin vocabulary, team-level, 90 days) is the operator's G4
  decision, scheduled as expansion E6. Rep writers are rep-callable/locked/append-only; the manager
  triage endpoints (`kbGetContentRequests`/`kbResolveContentRequest`) sit in the
  MANAGER review tier (alongside `kbGetReviewDue`/`kbMarkReviewed`), NOT the admin
  content-authoring tier. **Drawer parity (shipped):** the "Was this helpful? +
  Out of date" bar and the zero-result "Request an article" CTA also render in the
  Ctrl/⌘+K reference drawer (`kbDrawerOpenItem_` / `kbDrawerSearch_`); the feedback
  bar is located from the clicked button via `closest('.kb-feedback')` (NOT a DOM
  id) so the tab + drawer can show the same article's bar without an id collision.
  **👍/👎 counts (shipped):** `kbFeedbackCounts_()` (cumulative helpful/notHelpful
  per item over the bounded feedback tail) folds into the manager Most-used +
  Review-due landing rows (`kbFbCountHtml_`, a `thumbsUp N · thumbsDown M` chip,
  hidden when there's no feedback). See INV-139.
- <a id="win-back-nudge-on-a-changing-suppliers-close"></a>**Win-back nudge on a "changing suppliers" close.** When a Close-Order
  department email is sent and the free-text `closeDetails.reason` matches a
  supplier-switch pattern (`cnIsSwitchingSuppliersReason_` — loose substring
  match; a false positive is just a dismissible prompt), the send success
  handler offers (`uiConfirm`) to open the external **customer** composer
  pre-filled with the win-back survey email. **Self-gating:** `cnMaybeWinbackNudge_`
  fires only when a manager has configured an email template whose NAME contains
  "win-back" (`cnFindWinbackTemplate_`, matches `/win[\s\-]?back/i`) — so it stays
  silent until set up, and a deployer disables it by removing/renaming that
  template. The nudge is wrapped in try/catch in the send handler so it can never
  break the email result, and it carries NO PHI (opens the non-PHI customer
  composer, pre-fills `{name}` from the note's caller + the win-back template
  body). The survey it links to must stay service-only — no clinical questions,
  no PHI in the link (it's a churn/quality survey = health-care operations).
  Pinned by `cnIsSwitchingSuppliersReason_` / `cnFindWinbackTemplate_` client
  tests. **Operator note:** name the win-back template "Win-Back Survey" (or
  anything containing "win-back") or the nudge won't find it.
- <a id="compliance-audit-panel-admin-tab"></a>**Compliance audit panel (Admin tab).** Manager-only call-note
  AuditLog search living in the Admin tab below the tag taxonomy —
  resolving the deferred "compliance audit Admin panel." Backed by
  `getCallNotesAuditLog(filters)` (ADMIN-gated — `callerEmp.isAdmin`; the
  panel lives on the Admin tab and the gate always said so, F-26): filters by rep
  (EmployeeId), action (the `CN_AUDIT_ACTIONS` call-note set), and date
  range (defaults to the last 30 days in the manager's tz). It reads the
  shared AuditLog via a **bounded** tail scan (`cnReadCallNoteAuditRows_`
  reads at most `CN_AUDIT_MAX_SCAN`=4000 of the most-recent rows — the
  log is append-only/chronological — then filters in memory, capping
  results at `CN_AUDIT_MAX_RESULTS`=500). Returns a `truncated` flag when
  the result cap is hit or the scan window didn't reach the requested
  start date, so the client can prompt the manager to narrow. Rows are
  **PHI-free** (timestamp, rep, actor email, action, `noteId` parsed from
  the Notes field) — note content never enters the AuditLog (INV-32).
  Clicking a row's caret expands its full lifecycle via
  `getCallNoteAuditHistory(noteId)` (a separate bounded scan, deliberately
  independent of the search date filter so earlier events still surface,
  returned oldest-first). "View note" deep-links to the Team Notes
  Per-Rep view (`cnAuditDrillToNote_` sets `CN_STATE.mgrRepView` +
  `mgrPendingRepDrill`, then `showView('callNotesManage')`; the Team
  Notes enter opens the Per-Rep view instead of the default training
  queue when the pending-drill flag is set) — that view is where the
  actual note content lives. All server strings route through `esc()`
  before `innerHTML`. Note IDs/dates/rep IDs pass via `data-*`
  attributes read in the handler (the `cnStatsDrillDown_` pattern), not
  inline string interpolation.
- <a id="deploy-readiness-checklist-admin-overview-headline"></a>**Deploy-readiness checklist (Admin Overview headline).** A manager-gated,
  read-only, PHI-free pre-deploy report (`getDeployReadiness`, rendered by
  `cnLoadDeployReadiness_` atop the Admin Overview pane). It does NOT re-scan —
  it **composes** the existing `getStorageHealth` (all 7 stores'
  configured/reachable/tz-vs-CONFIG) + `getAutomationHealth` (digest heartbeats,
  CDR) + the `getManagerEmails_()` count into a single pass/warn/fail checklist
  via the pure, Node-pinned `deployReadinessItems_(storage, automation,
  managerCount)`. Banding: required stores (`ADP_SS_ID`/`KB_SS_ID`/
  `INTAKE_SS_ID`) **fail** when unset; optional stores (CDR/Forms/HR/per-rep)
  **warn**; a configured-but-unreachable store **fails**; a tz mismatch **warns**
  (the silent coerced-read drift); no digest heartbeat yet **warns** (expected on
  a fresh deploy). Manager-gated (the omnibus pins it). Every server string
  `esc()`'d. Surfaces the operator-state gaps (sheet-tz drift, unset properties,
  uninstalled triggers) as one glance before cutting a new deployment version.

  **AMENDED (cycle 23 ADM-09 + ADM-04, 2026-10-01):** the checklist gains a
  `health` row read from the ONE problem list the health dot counts
  (`automation.problems`) — warn with a count and the first three lines, ok on an
  empty list, "Could not check" when the report carries no list; it is skipped
  when the automation read itself failed, whose rows already say so. Its headline
  had read "All clear" under a red dot. And Forms / Dept Requests now band WARN
  while their property is unset (they read configured + OK through the ADP
  fallback id).

- <a id="patient-trx-timeline-rep-facing-read-only"></a>**Patient/TRX timeline (rep-facing, read-only).** `getPatientTimeline(trx)`
  (rep-callable, **caller-scoped**) stitches everything the rep has on one
  patient/order into a single newest-first list: their OWN call notes (TRX
  substring via `searchMyCallNotes`), intake submissions (`patientInfo`
  substring via `intakeListMySubmissions`, **filtered to `emp.id` even for a
  manager** so it can't widen to cross-rep), and sent fillable forms (linked by
  source `noteId` via `getMySentForms`). The merge/sort is the pure, Node-pinned
  `buildPatientTimeline_(notes, submissions, forms, trx)` — heterogeneous source
  timestamps (`T`-form notes/forms vs space-form intake) normalize to a
  comparable `yyyy-MM-dd HH:mm:ss` prefix for display ordering (the cross-tz
  caveat never reorders same-source events). It reuses only existing
  caller-scoped/bounded endpoints — no new read surface, no PHI cross-leak. The
  PHI is the caller's own. Since cycle 9 (L-8) it tracks which of the three
  source streams FAILED (each delegate can throw OR return `{error}`) and
  returns `partial: true` + `failedSources[]`; the modal renders a warn banner
  naming the missing streams — on a patient-context surface a failed-to-load
  stream is meaningfully different from "no data" (the old bare catches made an
  authoritative-looking partial timeline). Surfaced as a Timeline button in the
  note-card more-menu (next to "Find prior calls for this TRX") → a read-only
  `ensureOverlay` modal (`cnOpenPatientTimeline_` / `cnBuildTimelineHtml_`),
  every server string `esc()`'d. **v1 is rep's-own-patient context, NOT a
  cross-rep manager view** (a manager-gated variant reusing
  `managerSearchCallNotes` is the follow-on if needed).
  **AMENDED (cycle 23 CN-5 + CNUI-03, 2026-10-02):** the notes stream includes
  the cold archive (archived notes are marked "· archived"), and a stream the
  search capped at 200 is named in `truncatedSources` — the timeline is
  `partial` when a source failed OR was capped, and the banner says which. A
  late answer is dropped once the timeline is closed or another patient opened.
- <a id="storage-health-leads-with-drive-which-no-store-row-can-see-o"></a>**Storage Health leads with DRIVE, which no store row can see (operator
  2026-09-09).** Every row in the inventory is a Spreadsheet, and Sheets ride
  a different scope — so all eight could read OK while the KB image export,
  the embed reachability check and QA recording playback were failing on a
  missing `/auth/drive` grant, which is exactly what happened. A capability
  line sits ABOVE the table (not in it: Drive has no timezone, retention or
  link column to fill) and the same state rides `cnHealthFindings_` as a
  `storage` finding, so it reaches the Overview Storage card and the System
  badge for free. See INV-197 for the probe's side-effect-freedom and its
  null-is-unknown rule. **A SECOND capability line joined it the same day
  (F3, cycle 19): mail routing.** `MAIL_BCC_ALL` is merged into every email
  the app sends — intake bodies carry full patient answers, department emails
  carry the patient name + TRX — and it appeared NOWHERE in the app: not
  Admin, not Storage Health, not Automation Health, not the feature-flag
  surface. Its documented purpose is transient ("set it while testing, clear
  it after"), which is exactly the setting most likely to be left on, and a
  silent standing PHI copy is what an audit finds rather than what an operator
  remembers. It rides `getStorageHealth` as a read-only `mailBccStatus_` and
  surfaces twice from ONE derivation, exactly as Drive does: the line above
  the table (mail has no timezone, retention or link column either) and a
  `cnHealthFindings_` item. Unset is an `ok` FACT (INV-186 — the tab must
  still reach "Nothing needs attention"), set-and-internal is a standing
  `warn` naming the address and what rides in those copies, and an address
  outside the deploying account's own domain is `fail`/blocking. The org
  domain comes from `Session.getEffectiveUser()` — the account that owns every
  store and sends every message — so there is no second copy of the domain to
  drift from `doGet`'s own check, and `external` is `null` when that account
  cannot be read (unknown, never "all clear"). **It REPORTS; it does not
  enforce** — silently dropping an address the operator deliberately typed
  would leave them believing in copies they are not getting, a worse failure
  than the one being guarded (INV-187's direction). The send path is
  untouched: `mailBccAll_` and `mailMergeBcc_` are byte-identical and the new
  function is a sibling between them. Blocking an off-domain BCC rather than
  flagging it is a deliberate policy change to `mailMergeBcc_` and an operator
  decision, not a defect.
  **A THIRD capability line joined them in Batch Q (2026-09-11): Script
  Properties.** Same reason as the other two — the store is app-wide, has no
  timezone, retention or link column, and no row in a table of SPREADSHEETS can
  carry it. `scriptPropertiesStatus_` reports bytes used against the 500KB store
  cap and the LARGEST single value against the ~9KB per-value cap (the one that
  actually bites — see the Script-Properties gotcha). It is strictly read-only
  and values are **COUNTED, never returned**: several of those properties hold
  operator config an audit would rather not see echoed into a health panel, and
  a byte count answers the question without quoting anything. A failed read is
  `bytes: null` — unknown, never OK (INV-187) — and it rides `cnHealthFindings_`
  as an **ok FACT** while the store is comfortable, warning only past
  `PROP_WARN_PCT` (80%) of either cap or on an unreadable read, so the System tab
  still reaches "Nothing needs attention" on a healthy deployment (INV-186).
  **AMENDED (cycle 23 DRV-1 + QA-1, 2026-10-01): the line EXERCISES the
  service, and probes the QA folder too.** Introspecting the token answered
  "is the permission granted", which on this domain is yes while the service is
  disabled — so the line read green over a dead QA module. `driveAccessStatus_`
  now makes one side-effect-free call (`DriveApp.getRootFolder().getId()`) and
  ships `service` (ok / disabled / error); a disabled service is a BLOCKING
  finding naming every Drive surface, an unexplained failure is a warn
  (unknown, INV-187), and neither is cached (INV-129). Folders are not probed
  while the service is off, because each would "fail" and be blamed. The QA
  recordings folder (`QA_FOLDER_PROP`) is probed beside the KB Images folder
  and has its own `driveQaFolder` finding. The KB folder advice never says
  "clear the property" unless Drive says the folder is gone (g142).
- <a id="storage-health-panel-admin-tab-1"></a>**Storage Health panel (Admin tab, #1).** Manager-only, read-only
  one-pane-of-glass over every spreadsheet the app uses (`getStorageHealth`,
  rendered by `cnLoadStoragePanel_`). Since design handoff PR 2 (2026-09-02) it
  is the **Storage inventory** on the Admin **System** sub-tab — a real table
  through the shared `mtRenderTable_` (V-11: Store · Class · Status · Timezone
  · Retention · link, row-toned `sv-row-danger/warn`) with an expandable detail
  row per store (INV-182 `detailRow`/`rowId`; the disclosure is a real button
  driven by `cnToggleDetailRow_`, INV-174) carrying the note / per-rep problems
  / the exact tz fix — and, on the CDR Report row since Batch 3 (2026-09-17),
  which holiday calendar and which answer standard are LIVE (`cdrHolidayProbe_`
  / `cdrStandardProbe_`, each with a CDR-area finding for every fallback
  state, g123/g124); the VERDICTS live in the findings list above it (see the
  Admin KDD) and the Overview Storage card links here. The hand-rolled
  `.cn-storage-row/-main/-role/-meta` rows are retired (INV-184). For each of the
  eight stores (see the Operator State Checklist's storage map — the QA store joined 2026-08-28 #3, its retention field reflecting the LIVE `QA_REVIEW_RETENTION_DAYS` window so an enabled review-record purge is visible where every other store's policy is; its not-set pill is muted, the no-fallback-by-design tone) it reports which
  Script Property resolves it, whether it's configured + reachable
  (`SpreadsheetApp.openById` in try/catch), and — the headline — whether the
  spreadsheet's timezone equals `CONFIG.TIMEZONE` (a mismatch silently drifts
  every coerced date/time read; the S1.1 tripwire only covers the ADP sheet,
  this covers all of them). It also flags the `FORMS_SS_ID`-unset → form-PHI-on-
  the-ADP-sheet case (the recommended consolidation) and probes each enrolled
  rep's per-rep Notes Sheet for reachability + tz drift (the established
  cross-rep walk cost). PHI-free: returns store metadata + names/urls + tz only,
  never row content. Every server string is `esc()`'d before `innerHTML`. The
  management surface is consolidated here without consolidating the data stores
  (whose PHI/payroll/HR/retention boundaries are deliberate). **"Jump to source"
  (Tier 1):** each store row carries an `Open ↗` link (`s.url` = `ss.getUrl()`);
  a tz-mismatched store ALSO renders an inline fix hint ("set this sheet's time
  zone to `<configTimezone>` · File → Settings → Time zone" + open link — the fix
  is a spreadsheet-level setting, not a cell), and each drifted/unreachable
  per-rep Notes Sheet links straight to its source (`problems[].url`, omitted for
  the unreachable ones we couldn't open). `getStorageHealth` already returns
  `configTimezone` for the hint. **Broken-embed / lost-access check (#3):**
  `getStorageHealth` also probes every KB **embed** for Drive reachability
  (`kbScanBrokenEmbeds_`, bounded `KB_EMBED_SCAN_CAP`=150, best-effort) — a Drive
  file that was deleted/moved or lost deployer access renders a dead `/preview`
  iframe that errors NOWHERE, so it's neither "stale" (INV-139) nor an unreachable
  *store*. Uses `DriveApp.getFileById(id).getName()` (forces the lazy access
  check; `DriveApp` is already a project scope — KB images/converter — so NO new
  OAuth). Returns `kbEmbeds:{total,probed,reachable,broken[],truncated}`; the
  panel renders a danger list of broken embeds (title · dept · kind · open ↗ ·
  reason — PHI-free, KB is PHI-free-by-policy) and folds a `N broken embed(s)`
  warn into the Overview Storage summary card. The scan is gated behind
  `getStorageHealth({scanEmbeds})` (default on) and **skipped by
  `getDeployReadiness`** (`{scanEmbeds:false}`), which only bands store config —
  so the Admin Overview doesn't double-scan Drive.

  **AMENDED (cycle 23 ADM-04, 2026-10-01):** `configured` is the PROPERTY, not
  the resolved id — a store on its ADP fallback (Forms, Dept Requests) reads
  `configured:false, reachable:true, source:'ADP fallback'`, so it is a "not set"
  warn on the panel, the readiness checklist and the System findings, while the
  fallback is still opened so its reachability and timezone stay visible.

- <a id="automation-health-panel-admin-tab"></a>**Automation Health panel (Admin tab).** Manager-only, read-only
  surfacing of the silent-degradation signals (`getAutomationHealth`,
  rendered by `cnLoadHealthPanel_`; since design handoff PR 2 (2026-09-02) it
  is the **Automation detail** panel at the foot of the Admin **System**
  sub-tab — REFERENCE behind the findings list, which is where the verdicts
  live; the Automation + CDR Overview cards link into it). One
  bounded AuditLog tail scan (`CN_AUDIT_MAX_SCAN` rows) yields (a) the
  `PersonalSheetSyncFail` count + 5 most recent entries over a 30-day
  window and (b) the last-seen audit row per automation job
  (`AUTOMATION_AUDIT_ACTIONS`: reconcile / ADP export / both form+note purges /
  the call-notes cold-archive / the cold-archive purge / the timesheet
  cold-archive / the PTO accrual credit / the diagnostics purge) —
  each captioned with its expectation, since purges only write a row
  when retention is enabled and the export only fires at period end, so
  "never seen" isn't automatically "broken". A CDR block (5-min-cached
  unfiltered 7-day read) reports reachability, `columnWarning`, and
  roster↔agent name mismatches — canonicalized through
  `getCdrNameMap_()` first, because the unfiltered read doesn't apply
  aliases itself and every aliased agent would otherwise false-positive
  as unmatched. CDR failure degrades to a warning box (`cdr.ok:false`)
  without taking down the rest of the panel. Every server string is
  `esc()`'d before `innerHTML`.
  **The CDR status card tones off `likelyMismatches` — NEVER either raw name
  list** (see the "a diagnostic that can never be clean" gotcha): both raw
  directions are permanently non-empty on a real deployment, so either one
  pins the card amber forever. The two raw lists still render beneath it as
  muted reference detail, capped with an explicit "+N more" (INV-169), and
  joined with a MIDDOT because a name can itself contain a comma
  ("Smith, Bob" comma-joined reads as two agents).
  **Queue inventory (sub-queue Phase 0) — OPT-IN, panel only.** The app has
  always had queue data and always thrown it away: DQE rows whose Agent cell is
  `A_Q_*`/`Backup CSR` are dropped by `isCdrQueueSentinel_`, **`CDR.QUEUE_EXT`
  (col 4) is declared but read nowhere**, and the CSR Transfer tab's per-queue
  `H:R` block is fetched on every read and ignored. `cdrQueueInventory_(from,to)`
  is a READ-ONLY discovery scan reporting distinct queue identifiers, the
  skipped `A_Q_*` aggregates, which Transfer `H:R` columns actually carry data,
  and — the load-bearing one — **rows per (agent, date)**: whether DQE is one
  row per (agent, queue, date) or one per (agent, date) decides whether
  per-queue REP attribution exists in the data at all. The client
  (`cnQueueInventoryHtml_`) states that verdict in plain language and keeps
  "cannot determine" (an empty window) DISTINCT from the negative verdict.
  **It is gated OFF by default and that gate is load-bearing:**
  `computeAutomationHealth_(opts)` defaults `scanQueues` false because
  `getAutomationHealthBadge` polls it **every 10 minutes per manager** and
  `sendAutomationHealthDigest` runs it daily — both call it directly. Only
  `getAutomationHealth()` opts in; `getDeployReadiness` passes
  `{scanQueues:false}` (the `getStorageHealth({scanEmbeds:false})` precedent).
  The DQE read is 3 columns (not the sibling's 34) and tail-capped at
  `CDR_QUEUE_SCAN_MAX`, reporting `truncated` rather than silently describing
  part of the sheet; lists cap at `CDR_QUEUE_LIST_CAP`. Deliberately NOT folded
  into `getCdrAgentMetrics_`'s meta — that result is cached and consumed by
  every Metrics call, so widening it would tax the hot path and force an INV-85
  cache bump for a diagnostic. PHI-free (identifiers + tallies only).
  Since Phase 1 the block also renders **"Transfers by queue · in window"** —
  windowed transferred totals + contributing rep count per queue, sourced
  THROUGH the production reader (`getCsrTransferPerRepDaily_(…, {withQueues:
  true})`) rather than a second hand-rolled scan, so the Phase-1 code path is
  exercised on live data. It is a separate read of the Transfer tab from the
  occupancy scan above because they answer different questions ("do these
  columns carry data historically" vs "how much landed in the window"); both
  ride the same `scanQueues` gate.
  **"Jump to source" (Tier 1):** the panel
  header carries an `Open AuditLog ↗` deep-link to the AuditLog TAB
  (`res.auditLogUrl` = `auditSheet.getParent().getUrl() + '#gid=' +
  auditSheet.getSheetId()`, built in a try/catch) — the raw source of the
  sync-fail + automation-last-seen evidence. The EOD/weekly/urgent/training-overdue
  digests still write
  no audit rows (deliberate — the hourly EOD digest would crowd the
  bounded AuditLog tail scans); instead each run stamps a Script-Property
  heartbeat (`stampDigestLastRun_` → `AUTOMATION_DIGEST_LAST_RUNS`) and
  the panel renders a "Digest heartbeats" block with per-digest staleness
  flags (EOD stale > 2h, urgent > 26h, weekly > 8d, trainingOverdue > 26h),
  so a silently-dead digest trigger is visible without reading logs.
  **Detector liveness (Turn C, cycle 7):** the panel also renders a "Detector
  liveness" block from `automationDetectorChecks_()` — pure writer↔parser
  round-trips (coaching-overdue stamp, audit-staleness stamp, DR SLA stamp, the
  CN timestamp boundary, both form-token cell shapes) plus a CDR
  `offRosterAgents` channel-presence check appended by the existing CDR read.
  "The job ran" says nothing about "the job's detector works" — twice in cycle
  7 a detector shipped dead (H-1, M-11) and nothing surfaced it. A failing
  check renders DEAD in the panel, rides `sendAutomationHealthDigest` as a
  failure, and fails the `automationDetectorLiveness` smoke test; a Node
  tripwire pins the compute→return→digest wiring + the seven check keys
  (cycle 8 added `briefConfig` — a CONFIG-coherence check, not a parser
  round-trip: the `managerDailyBrief` flag ON without a fresh
  `managerBrief` heartbeat = the brief trigger was never installed; the
  fail-safe suppression keeps the individual digests sending meanwhile,
  and this check emails the misconfiguration via the failure digest —
  and F9 added `managerSource`: MANAGER_EMAILS ↔ roster `isManager` drift.
  The dual manager-source split is intentional (`assertManagerCaller_` gates
  triggers on the MANAGER_EMAILS property because a trigger runs as the
  INSTALLER; in-app endpoints gate on the roster `isManager` column) but the two
  can drift — a demoted/off-boarded manager removed from the roster yet still in
  MANAGER_EMAILS retains trigger + purge power via `google.script.run`. The pure,
  Node-pinned `managerSourceDrift_(propEmails, rosterPairs)` flags exactly those
  emails (in MANAGER_EMAILS AND a roster row marked NOT a manager); an email with
  NO roster row — a legit non-roster deployer/service account — is deliberately
  never flagged, so the check is false-positive-free and never nags a clean
  deployment. It changes NO gate logic (the split stays) and needs no new
  trigger — it only surfaces the hazard).

  **Batch 4 (2026-09-18, F-20): every daily trigger has a liveness signal.**
  Three daily jobs wrote no audit row and had no heartbeat — the missed-punch
  alerts, the ADP export CHECK (its `AdpExportAuto` row lands only at a period
  end, deliberately absent from JOB_CHECKS) and the failure digest itself — so
  each could die silently. They heartbeat now (`missedPunch` / `exportCheck` /
  `automationHealth`, 26h) rather than gaining JOB_CHECKS rows, because a
  JOB_CHECKS row needs an audit action to compare against and a row per run
  would be two AuditLog rows a day for jobs whose only signal is "I ran".
  Each stamps its own failure, `automationProblems_` carries a stamp under ANY
  key (the table's rows stay with the table), and the Admin finding shows the
  stamp's message — it had read the wrong field and rendered every stamped
  failure as "unknown error".
- <a id="open-email-button-round-2-8f"></a>**"Open Email" button (Round 2 · 8f).** The Phase-4 "External"
  button on the Log view's action row was renamed "Open Email"
  (still binds `cn-ext-email-btn` → opens the external composer
  modal — customer/provider emails). Save & Compose still opens
  the department composer. Both composer modals share a tab-strip
  (see the next decision) so reps can flip between them without
  losing note context.
- <a id="email-composer-internal-external-tab-merge"></a>**Email composer Internal/External tab merge.**
  `cnRenderComposerTabStrip_(active, noteId)` renders a shared
  Department | External segmented control at the top of BOTH the
  department composer (`cn-compose-overlay`, in both form + preview
  steps) and the external composer (`cn-ext-overlay`).
  `cnSwitchComposerTab_(target)` captures the active composer's
  `noteId` from `CN_STATE.composer` / `CN_STATE.extComposer` and
  preserves it across the transition. The Department
  tab is disabled when no noteId is in scope (rep clicked "Open
  Email" from an unsaved form — there's no saved note to attach
  EmailedAt/EmailDepartments stamps to); `cnSwitchComposerTab_` also
  guards defensively with a toast. **Flicker-free ordering:** the
  TARGET modal is mounted BEFORE the SOURCE is torn down (the prior
  close-then-open order exposed a bare empty-backdrop frame). The
  synchronous direction (→ Department, and → External once the form
  catalog is cached) mounts target + removes source in one JS tick,
  so the browser never paints the in-between state. For External's
  async first open (form-catalog fetch) the Department overlay stays
  mounted until the fetch resolves — `cnOpenExternalEmailModal_` takes
  an optional `onMounted` callback that `cnSwitchComposerTab_` uses to
  call `cnCloseComposerModal_` only after the external modal is in the
  DOM. (The full one-shell consolidation is still unbuilt, but the
  observable flash is gone without it.) CSS in `styles.html`:
  `.cn-composer-tabs` + `.cn-composer-tab(.on,.disabled)` — the
  segmented-pill vocabulary (originally modeled on the Time/PTO mode
  toggle, RETIRED by the 2026-08-18 consolidation; the Coaching
  Mine ⇄ Team toggle is the surviving sibling).
- <a id="tag-taxonomy-rename-merge-archive-batch-edits-across-reps"></a>**Tag taxonomy rename/merge/archive batch-edits across reps.**
  Three new manager-gated endpoints in `Code.js`:
  `renameCallNoteTag(oldTag, newTag)` and
  `mergeCallNoteTags(sourceTag, targetTag)` walk every enrolled
  rep's Sheet via `applyTagTransformAcrossReps_` and rewrite
  `subformData.tags[]` in place — dedupe handles the case where
  both tags already exist on the same note. `archiveCallNoteTag(tag,
  archived)` only toggles membership in the `CN_ARCHIVED_TAGS`
  Script Property (JSON-encoded array of lowercase tags) and does
  NOT modify any notes — archived tags continue to render their
  chips on existing cards; archive only flags the tag for future
  tag-suggestion surfaces (none exist today) and visually segregates
  it in the Admin taxonomy table. All three: acquire a single
  project-level `ScriptLock` (INV-01), write a `CallNoteTagAdmin`
  audit row with the manager's email + counts, and isolate per-rep
  Sheet failures via try/catch in the rep loop. Rename + merge
  share the same row-level transform logic; the separate endpoint
  names exist purely for audit-trail clarity ("merge" tells future
  investigators that the manager expected the target to already
  exist on some notes).

  **Batch 5 (2026-09-18, F-10): the per-rep try/catch REPORTS.** Isolating a
  failure per rep is right — one unreachable Sheet must not fail the other
  N−1 — but the catch was empty, so a rename that missed a rep returned
  success, wrote `reps=N−1` in the audit row with nothing marking the gap, and
  left that rep's notes on the old tag for good. The walk returns
  `skippedReps: [{id, error}]`; both callers append the ids to the audit row
  (`cnTagSkippedNote_` — ids only, INV-32) and ship the list; the Admin toast
  turns WARN and names the reps to re-share and re-run. INV-220 generalises
  it: a cross-rep walk that skips a member owes all three.
  **AMENDED (cycle 23 ADM-12, 2026-10-02):** a rename/merge also walks each
  rep's NotesArchive tab, writes a "started" audit row BEFORE the walk (a
  started row with no completion row after it is a run that stopped partway),
  and a transport failure tells the admin it may have PARTLY applied and is
  safe to run again — the transform is idempotent.

- <a id="uiconfirm-uiprompt-replace-native-window-confirm-window-prom"></a>**`uiConfirm` / `uiPrompt` replace native `window.confirm` /
  `window.prompt`.** Promise-returning helpers in `script_core.html`
  that consume the existing `.overlay` + `.modal` vocabulary so
  dialogs match the Console-redesign typography and respect dark
  mode (native dialogs render with system-light chrome regardless
  of the app's theme). API:
  `uiConfirm({title?, message?, confirmLabel?, cancelLabel?, tone?})`
  → `Promise<boolean>`;
  `uiPrompt({title?, message?, initialValue?, placeholder?,
  confirmLabel?, cancelLabel?, validator?})` → `Promise<string|null>`.
  Esc + click-outside resolve `false`/`null`; Enter on a confirm fires
  OK unless the Cancel button is focused (then it cancels); Enter inside
  the prompt input submits. `tone:'danger'` paints
  the OK button destructive (red bg via `.ui-dialog-ok.is-danger`) —
  applied to delete / archive / cancel / deny-bulk actions.
  `validator` on uiPrompt returns an error string and the dialog
  shows it inline WITHOUT closing so the rep can fix and retry —
  cleaner than the prior prompt→confirm→toast loop. A `resolved`
  sentinel inside each helper prevents double-resolution if Esc +
  click-outside fire in quick succession. All 14 native-dialog
  callsites across `tc/script_clock.html`, `tc/script_manager.html`,
  `tc/script_timeoff.html`, `cn/script_callnotes.html` are
  converted — no `window.confirm` / `window.prompt` usage remains.
  Multi-statement continuations were extracted into helpers
  (`cnDoDeleteNote_`, `cnDoToggleFlag_`, `cnDoSelfUndo_`,
  `handleBulkActionConfirmed_`) so the click-handler signatures stay
  synchronous from the dispatcher's perspective.

  **Batch 6 (2026-09-18, F-40 + F-30): every overlay goes through the two
  functions, static ones included.** `uiConfirm`/`uiPrompt` and the dynamic
  overlays had the focus lifecycle from the day it was built; the six STATIC
  modals in `modals.html` never did, because they predate `ensureOverlay` and
  were opened with `classList.add('open')`. They kept their aria attributes
  (which is why the a11y sweep never flagged them) and quietly lacked the
  behaviour those attributes promise: focus stayed put on open and landed at
  the top of the document on close, on five dialogs a manager opens daily.
  Routing them through `ensureOverlay`/`closeOverlay` is additive — the helper
  writes `role`/`aria-*` only when asked — and it is now INV-221. The one
  wrinkle is worth the entry: `ensureOverlay` ASSIGNS `className`, so
  `day-overlay`'s `hover-mode` (it doubles as the calendar's tethered popover)
  had to be read off the node and handed back through `extraClass`, or a hover
  preview would have become a focus-stealing modal (g134).
- <a id="training-rides-on-the-reference-kb-layer-t1"></a>**Training rides ON the Reference/KB layer (T1).** Training content is
  just KB items — no second content store, editor, or renderer. The
  tracking overlay is two auto-provisioned tabs in the KB spreadsheet
  (`TrainingAssignments`, `TrainingCompletions` — PHI-free, deployer-only
  sheet access, the KbViews posture; zero new operator state).
  Assignment targets are roster ids or `'*'` (everyone); rows are never
  deleted (revoke stamps `RevokedAt`). **Completion = a completion row
  strictly newer than the latest live assignment row**, so re-assigning
  an item resets it — annual re-certification with no extra machinery
  (an edited KB article does NOT auto-reset; re-assign if a re-read is
  required). The rep checklist's reader modal reuses the global `kbMd_`
  / Drive `/preview` and fires `kbRecordView(itemId,'training')` into
  the existing usage loop. Mark-complete is honor-system by design
  (`via='read'`; KbViews corroborates) until T2 quizzes add
  server-graded completion (`via='quiz'`). The full module phasing
  (T2 quizzes, T3 per-employee signable docs with `HR_DOCS_SS_ID` +
  roster column M team scoping) lives in
  `docs/training-employee-docs-spec.md`; operator decisions are resolved
  in its §9. See INV-120 / S67.
  **AMENDED (cycle 23 TRN-1, operator 2026-10-05) — quiz retries are capped.**
  A failed attempt shows which questions were wrong, never the right option;
  with unlimited retries that is an answer key by elimination, so after
  `TRAIN_QUIZ_MAX_ATTEMPTS` (3) failed attempts in a row the rep waits
  `TRAIN_QUIZ_LOCK_HOURS` (24) from the last before a fresh set. A pass, a
  re-assignment (§3a) or a manager reset (`resetQuizAttempts`, an append-only
  `QuizResets` row) starts the count over. The limit is checked INSIDE the
  submit's lock, over the read the attempt count uses, and a locked submit is
  refused unrecorded. Rejected: score-only feedback (S10 — the operator wants
  reps to see what they missed) and a cap with no wait (a rep who failed three
  times would be stuck until a manager noticed).

- <a id="operator-feedback-round-2026-06-12-note-template-ergonomics"></a>**Operator feedback round (2026-06-12) — note-template ergonomics for the
  pinned pop-out workflow.** The operator runs the compact pop-out pinned
  via PowerToys "Always On Top" beside the CRM, which drove a density +
  input-flow batch on the Call Notes form: Callback/Caller/Relationship
  share one `.cnv-trio` row (labels above values; 2-up in compact);
  Issue/Resolution default to ONE line and auto-grow; every field carries a
  visible `var(--line)` border (the old transparent-until-focus styling hid
  the field boundaries); flag buttons tint their icons per type even when
  OFF; the Clear button uses the danger style (`.cn-form-clear-btn`).
  Input flow: **Enter advances to the next field** (CN_FIELD_NAV_ORDER,
  ending at the tag input; Shift+Enter = newline; Ctrl/⌘+Shift+C saves
  as of r3), and a **fresh focus selects the field's content** (Sheets-style
  overwrite — `cnSelectAllIn_`; a drag-select on the focusing click wins,
  a second click collapses to a caret). **Ctrl/⌘+Z after a save is a TRUE
  undo**: the submit path arms `CN_STATE.lastSaveUndo` (live note ref +
  restore snapshot); within 30s on an empty form, undo deletes the
  just-saved note (server 5-min delete window applies; pending notes ask
  you to retry in a second) and restores the text — the manual-Clear
  snapshot keeps precedence. **Heuristic tag suggestions**
  (`cnSuggestTagsFromText_`, Node-pinned): the rep's OWN tag vocabulary
  (from `getCallNoteTagSuggestions`) matched against Issue/Resolution
  text renders one-click chips under the tag input — the AI version is
  deliberately NOT built (it would send note text to a vendor, the exact
  INV-119 boundary; revisit only with an explicit operator privacy
  decision). **Search-term highlight** in KB results (`kbHlRegex_`
  Node-pinned + `kbHighlightTerms_`): walks TEXT NODES of the rendered
  chunks and wraps matches in `<mark class="kb-hl">` (var(--selection-bg))
  — DOM-walk, never string-level HTML surgery, so the kbMd_ escaping
  boundary stays intact. **`managerDeleteCallNote(repEmpId, noteId)`**
  (manager-gated, locked, NO time window — the rep window stays 5 min
  INV-60): the path `deleteCallNote`'s error always pointed at; surfaced
  as an audited danger button on the Team Notes per-rep card. PowerToys
  itself can't be "integrated" (it's an OS utility) — the pop-out button's
  tooltip now carries the Win+Ctrl+T tip; an in-app 8x8 queue-status
  widget would need the 8x8 realtime API (future spec, on demand).
  **Round 2 (same day):** the save card is a 2×2 quadrant grid (Save &
  Copy / Save & Compose / Open Email / Clear; kbd-chips hidden (cycle-12 V-3
  made that rule actually WIN — it had been dead at equal specificity, so the
  chips rendered and the longest clipped in the 480px pop-out; both shortcuts
  now ride the buttons' `title`) — tooltips
  carry the hints) with the **?** shortcuts button moved to a circular
  `.cn-help-fab` in the Log header, shortening the rail so the filter bar
  + notes sit higher; saved-note card action icons carry the same
  per-type tints as the form's flag toolbar; the composer's department
  chips use an adaptive `repeat(auto-fit, minmax(140px,1fr))` grid (3-up
  at default width); **Save & Compose mounts the composer overlay
  immediately with an envelope animation** (`cnShowComposerLoading_` —
  same `cn-compose-overlay` id, so the real composer replaces it on
  confirm and `cnRevertPendingSubmit_` tears it down on failure — no
  re-click ambiguity); **arrow keys hop fields at text boundaries**
  (`cnCaretAtEdge_` — Down at end → next, Up at start → previous;
  line-by-line behavior inside multi-line text is untouched); the
  Reference drawer shows an in-flight auto-search spinner
  (`kbDrawerSetSearching_`, sequence-guarded), and KB links get a
  **Docs-style hover card** (`kbLinkCardShow_` — singleton fixed div,
  URL via textContent + Copy link / Open ↗; document-level delegated
  mouseover scoped to `.kb-article`/`.kb-chunk-body`/`#kbd-body` links
  only). An interactive onboarding tour was assessed as feasible
  (coach-marks overlay + per-rep seen flag) but deferred to its own
  pass; AI auto-tagging stays deferred on the INV-119 privacy decision.
  **Round 3 (same day):** **Save & Compose is TRANSACTIONAL** — the form
  KEEPS its text while the composer is open (`opts.keepForm` +
  `CN_STATE.composeFlow`); send success completes the action (form
  clears then); cancelling/Esc-ing the composer ROLLS THE SAVE BACK
  (the just-saved note is deleted via `cnDoDeleteNote_` — server 5-min
  window — with the text still in the form; a cancel while the save is
  in flight sets `_deleteOnConfirm`, honored when the server confirms;
  the Department→External tab-switch detaches the flow first — it is
  NOT a cancel). **AMENDED (cycle 22 C4, 2026-09-23): the tab switch no
  longer DETACHES the flow — it MOVES it.** Detaching left nothing to finish
  the transaction. The external send never cleared the form, timer or draft,
  the re-entry guard ("Still saving…") was off while the external composer
  was open, and the next Save wrote a duplicate note with untouched fields
  carried into the next patient's. `composeFlow` now carries an `owner`
  (`'dept'` by default, `'ext'` after a switch, back again on the reverse
  switch). Each composer's close rolls back only a flow it owns
  (`cnRollbackComposeFlow_`), and either composer's SEND completes it
  (`cnCompleteComposeFlow_`). So a switch is still not a cancel, but cancelling
  the External composer the flow moved into IS one: the save is undone and
  the text stays, the department composer's contract. The confirm handler also RE-POINTS held references
  (`lastSaveUndo.note` / `composeFlow.note`) at the server's confirmed
  note object — the array slot is REPLACED on confirm, so the prior
  round's undo-save held a stale pending object and reported "still
  saving" forever (fixed). **Save & Copy moved to Ctrl/⌘+Shift+C**
  (plain Ctrl/⌘+Enter unbound; Ctrl/⌘+Shift+Enter keeps Save &
  Compose; the inline-edit save keybind is untouched). Deleting a note
  shows an in-flight state (`.is-deleting` — dim + desaturate +
  breathe pulse, pointer-events off so the RPC can't double-fire; both
  the rep path and the manager per-rep path). The Review flag icon is
  now `thumbsUp` (was `star`). Loader/animation vocabulary so far:
  CSS-keyframe micro-animations only (spinner, envelope `cnEnvFly`,
  card `cnCardDeleting`, drawer `kbdSpin`) — deliberately no Lottie/
  GIF deps; new loaders should extend this set with thematic
  keyframes.
- <a id="onboarding-tour-hand-rolled-coach-marks-script-tour-html"></a>**Onboarding tour — hand-rolled coach-marks (`script_tour.html`).** A
  spotlight overlay (`#tour-block` click-catcher + `#tour-spot` box-shadow
  ring that dims everything but the target + `#tour-pop` tooltip) walks a
  declarative `TOUR_STEPS` registry (`{tool, view, selector, title, body,
  managerOnly?}`). The engine navigates to each step's tab via `enterTool`
  then spotlights its selector. Because views render ASYNCHRONOUSLY
  (e.g. `enterCallNotesView` shows a spinner and only builds `#cn-frame`
  after its RPCs return), the engine POLLS for the target after navigating
  (`tourGoTo_`, ~1.9s) rather than checking synchronously — a sync check
  wrongly skipped every async-rendered Call Notes step and jumped managers
  straight to the closing step. Only a genuine timeout skips a step (never
  strands); `managerOnly` steps are filtered for non-managers (the
  tab-gating pattern). The tooltip fades out before each transition and
  fades back in once repositioned (`.in` opacity class) so the new text
  never flashes at the old position. Mounted on `document.body` (the
  KB-drawer lesson — Call Notes' `#view-area` re-renders would wipe it).
  **Auto-starts once per `TOUR_VERSION`** on first load (gated on
  `umsTour.seenVersion`; never in the compact pop-out, never on a
  deep-link — the `?tool=` landing is honored instead); **replayable** from
  the Call Notes ? (shortcuts) overlay via `tourStart()`. On finish/skip the
  tour **restores the rep's entry view** (`tourStart` captures `currentView`,
  `tourEnd_` re-enters it) so it doesn't strand them on the last step's tab. Bump `TOUR_VERSION` to re-offer after a material UI
  change. Adding a step = one `TOUR_STEPS` entry; a Node tripwire asserts
  every step's `view` is a registered TOOLS tab key (a tab-key rename
  can't silently orphan a step — the M3 view-key discipline). v1 covers
  Time Clock (clock hero / actions / ribbon, Time-off tab), the shell
  (sidebar / tab bar / pop-out with the PowerToys pin tip), Call Notes
  (template / flags / tags / save quadrant / filter bar / ?+drawer), and
  a managers-only closing step. Interactive gating ("now type here…") was
  deliberately deferred — the passive spotlight teaches the same things
  without fighting the optimistic re-renders.
  **Since T1 (2026-11-11) see the entry below — `managerOnly` is gone (the
  gate is the step's tab) and replay moved to Settings.**
- <a id="t1-tour-by-role-and-whats-new"></a>**The tour visits every tool, each step gated by its TAB; someone who saw an older version gets only the newer steps; replay is in Settings (T1, operator 2026-11-11)**
  - **The gate is the tab, not a flag on the step.** `tourStepVisible_` asks
    `tabVisibleForUser_(TOOLS[tool].tabs[view])` — the tab bar's own rule
    (adminOnly, managerOnly, the `also` flags) — so a manager, Spanish, QA or
    admin step follows its tab, View-as included, and a new gate needs no tour
    edit. A step naming no registered tab is never shown.
  - **Versioned steps, not a versioned tour.** Each step carries `since` (the
    tour version it arrived in); `TOUR_VERSION` is the current one. A first load
    gets the full tour (the `welcome` card first); an older stored version gets the
    what's-new run — the `whatsnew` card, then only the visible steps with
    `since` above it — with its own kicker ("What's new · 1 of N"); a stored
    version at or above the current one gets nothing. Finishing OR skipping
    stamps the current version, so neither is offered again.
  - **Replay is Settings → Replay the tour** (not in the compact pop-out, which
    holds one tool); the Call Notes ? link stays. The button hands focus to the
    gear before the tour starts, because the tour returns focus to whatever had
    it when it began and the pressed button is in the panel that closes.
  - **A tall target gets the card BESIDE it.** When neither below nor above
    fits, the card sits to the side; before, it was centred on the target —
    over the very thing the step described. Steps anchor on a part of a view
    (its controls, its headline), not the whole page.
  - **Every step's target is checked in a real browser.** `test/visual/tour-check.mjs`
    (in CI) walks the full tour as the fixture admin, then as View-as Manager,
    Spanish CSR and CSR, and on a phone, and loads the page as someone who saw
    version 1; it fails on a step whose target never appears (the engine skips
    those silently), a card off screen, or a step a role's tabs do not allow,
    and photographs every step. Its first run found the v1 Tags step aimed at
    the suggestion strip, which is empty until you type — skipped for everyone
    since it shipped. A Node pin checks every selector's classes and ids appear
    in the markup.
  **AMENDED (cycle 23 SH-04, 2026-10-02):** the popover is a modal dialog in
  everything but name, so it now says so — `role="dialog"`, `aria-modal`,
  named by the step title and described by its body. Each step focuses its
  primary button, Tab / Shift+Tab cycle the popover's buttons, and the element
  focused when the tour started gets focus back when it ends. It stays outside
  the overlay lifecycle (its own dim layer and keys), so it carries this
  contract itself.
  **AMENDED (FO-28-90, operator 2026-12-29): version 3.** The tour had not been
  brought up to date since 2026-11-11.
  - **What is new:** the New day card, a manager's Team half of Needs you, team
    badges, the OOP Order tool, praise with the review badge. Re-worded AND shown
    again: Settings (email choices), Flags (Urgent, Escalate), Team Notes
    (escalations), QA (Take next, dropped-in recordings, how long audio is kept).
    Re-worded only: Dept Requests, Manage, Admin.
  - **A step re-worded for something new moves its `since`.** The Flags step had
    been re-worded for Escalate and kept its old version, so nobody who had taken
    version 2 would ever have been shown it.
  - **A step may need a second tab (`also`).** The Dashboard and Coaching are
    everybody's pages with a manager's part on them. Still the tab bar's gate,
    never a role flag; a second tab nobody registered hides the step.
  - **The light is put where the target stops, and follows it.** Found by looking
    at the pictures: a flat 180 ms after a smooth scroll measured the target on its
    way, so on a phone the Flags step lit Tags; and the Stats figures arrived after
    "Your badges" was lit and pushed it off screen. The walk had passed on both,
    because it asked whether something was lit, not whether it was the target. It
    asks that now, and walks the what's-new runs to their end.
  - Rejected: waiting for the whole view to finish loading before lighting a step —
    one widget that never fills in would hold every step for the full cap.
  - INV-632, S287.

- <a id="the-script-property-budget-badge-has-one-home-propbudgethtml"></a>**The Script-Property budget badge has ONE home (`propBudgetHtml_` +
  `.prop-budget`, Batch Q).** Eleven Admin editors and the Reference synonyms
  modal each save into a capped Script Property, and a size the operator cannot
  see is a cap they can only discover by hitting it — so every one of them shows
  the SERIALIZED size against the ~9KB per-value cap, built by one shell helper
  over one shared stylesheet rule (the `mtRenderTable_` / `mtDateRange_`
  precedent: a twelfth editor is a call, not a copy). The server ships the
  budget rather than the client computing it — `getAdminConfig.propBudget` for
  the 13 operator keys plus `propValueMax`, `kbGetSearchConfig` its own — because
  the size that matters is the STORED value's, which only the server can measure,
  and a client-side estimate of a JSON blob would drift from it. Two properties
  make it safe: it renders **NOTHING** without a server budget (an older
  client/server pair degrades to no badge rather than a fabricated "0%"), and the
  tone thresholds live in exactly one place, so no editor can disagree with
  another about what "nearly full" means. The synonyms modal reads the SOLE
  budget value rather than naming the server's property constant — no second name
  to keep in step.
- <a id="shared-mtrendertable-table-component-script-core-html"></a>**Shared `mtRenderTable_` table component (`script_core.html`).** One
  config-driven `.m-table` renderer (columns + rows + sort + sticky header +
  per-cell tone) backs BOTH the Metrics Team table AND the Call Notes manager
  Stats table, so the two scannable tables can't drift in markup/escaping/
  sort behavior — the same parallel-source discipline as `mtRenderTable_`'s
  callers each `esc()`-ing their own cell strings. The earlier ad-hoc
  `mTh_` header helper was removed when the two tables were unified onto this
  component. New manager tables should reuse it rather than hand-rolling
  `<table>` markup. **Optional `opts.rowClass(r)`** (Tier 2) adds a per-`<tr>`
  class for row-tone tinting — additive/backward-compatible (callers that omit
  it render an unclassed `<tr>` exactly as before). **Cycle-12 V-11 added the
  third caller:** the Coaching "By employee" table was the one manager table
  still hand-rolled (`tr-table coach-rep-table` — no header treatment, hover, or
  sticky header, contradicting this decision); it now renders through the
  component with its overdue tint via `rowClass`, and the Coaching KPI strip was
  left-aligned to match its `.telemetry` twin (it was centred). A Node pin
  asserts the hand-rolled markup does not come back.
  **Cycle-14 Phase 2 added the second optional hook: `detailRow(r)` + `rowId(r)`
  emit a collapsed `<tr class="mt-detail" hidden>` beneath a row.** Additive
  like `rowClass` — a caller passing neither renders byte-identically, which is
  what makes it safe to extend a component with three live callers. The CALLER
  owns the disclosure `<button>` (so it can sit in whichever column suits) and
  must point its `aria-controls` at the row id; the id is charset-restricted in
  the component for the same reason the sort handler is (cycle-11 L-15 —
  entity-escaping is the wrong neutralizer in an attribute the browser decodes
  before use).
- <a id="shared-date-range-control-mtdaterange-percent-band-mtpcttone"></a>**Shared date-range control `mtDateRange_` + percent band `mtPctTone_`
  (`script_core.html`, design handoff PR 1 — 2026-09-02).** Three range controls had
  drifted (Metrics: pressed presets + a `Custom…` disclosure; Punctuality:
  `.punct-preset` with no pressed state; Coverage: no presets at all). The Metrics
  vocabulary is now the shared `mtDateRange_(opts)` — the STRIP only (real
  `type="button"` chips, `data-preset` + `aria-pressed`, a Custom chip that is BOTH a
  state chip and a disclosure with `aria-expanded`/`aria-controls`, INV-173/174) —
  plus `mtDateRangeRow_(rowId, open, innerHtml)` for the inputs row,
  `mtDateRangeSync_(scope, active)` to re-press after a manual edit, and
  `mtDateRangeToggle_(scope, rowId)`, which returns the new open state so the CALLER
  remembers it (the helper owns markup and DOM, never state — Metrics keeps its
  `M_STATE.customOpen`; Punctuality (`PUNCT_STATE`) and Coverage (`COV_STATE`)
  adopted it in PR 3 the same day). Metrics is the first
  consumer (`mMyPresetBtn_`/`mTeamPresetBtn_`/`mCustomChip_` retired, INV-184); the
  `.m-custom-row` + its load-bearing `[hidden]` companion moved to the tokens partial
  with the control. `mtPctTone_(p, hi, lo)` is the ONE tri-tone band rule:
  `mPctClass_(p, thr)` delegates as `(thr|80, 50)` byte-identically (pinned across the
  grid), and Punctuality passes its own 90/75 — the doc's "reuse the mechanism, not
  the numbers", which the old `mPctClass_` could not do because its lower band was a
  hardcoded 50. Pinned by PR1-2/PR1-3 + the rewritten `#2` metrics pin.
  **AMENDED (28post Batch 1, 2026-12-22):** `mtPctTone_` still serves
  Punctuality's three colours; % Answered goes through `mtAnswerTone_`, and
  Transfer % and coverage through the five-step `mtBandTone_` — [p28-b1](#p28-b1).
- <a id="admin-sheet-viewer-tier-2-getadminsheetview"></a>**Admin sheet viewer (Tier 2 — `getAdminSheetView`).** A manager-gated
  (INV-02/31), read-only, PHI-free in-app table view of a SAFE, **allowlisted**
  tab, surfaced as the Call Notes → Admin **"Sheets"** sub-tab
  (`cnLoadSheetView_` → `cnRenderSheetView_` via the shared `mtRenderTable_` +
  the new `rowClass` tint). **The view KEY is the security boundary:**
  `adminSheetViewKeys_()` is the allowlist — a caller can only request a
  pre-vetted, column-projected, PHI-free view; PHI/payroll/HR tabs
  (Intake/Forms/per-rep Notes/Timesheet/Employees/EmpDocs, and the Quizzes
  answer key) are deliberately ABSENT (INV-32/121/122), and there is NO write
  path (read-only). v1 (2a) ships ONE view — `auditLog` (the PHI-free shared
  AuditLog, INV-32): a newest-first bounded tail scan (the
  `cnReadCallNoteAuditRows_` pattern, capped `ADMIN_VIEW_MAX_ROWS`=300), every
  row tone-flagged by the pure `adminAuditRowTone_(action)` (danger =
  purge/delete/void; warn = sync-fail/PtoReconciliationFix; info =
  reconcile/export/archive/provision/install/remove/digest; else neutral) and
  carrying a per-row `#gid=…&range=A<n>` deep-link to that exact Sheets row (the
  Tier-1 pattern, per-row). Lazy-loaded on first open of the sub-tab
  (`CN_STATE._sheetsLoaded` — no AuditLog scan on every Admin landing). Every
  server string `esc()`'d before `innerHTML`. The client `CN_SHEET_VIEWS` picker
  list is a coupling-tripwired subset of the server allowlist (a Node test
  asserts client keys ⊆ `adminSheetViewKeys_()` — the picker can't offer a view
  the server won't honor). **2b (shipped):** three more PHI-free views via the
  shared `adminSheetViewBuild_` (bounded newest-first read + per-row deep-link +
  a `rowMapper` projection) — `kb` (the KB content tab, projected to metadata
  only — NO `BodyMd` — with review-due rows warn-tinted via the pure
  `adminKbReviewTone_`, mirroring INV-126), `trainingAssign` (revoked rows
  muted), and `trainingComplete` (browse). Each view returns its own
  server-driven `legend` (auditLog tones differ from kb/training), rendered by
  the client. The Quizzes answer key (`QuestionsJson`) + all PHI/HR tabs stay
  OUT of the allowlist. Pinned by the `adminAuditRowTone_` / `adminKbReviewTone_`
  + allowlist-subset Node tests + the `getAdminSheetView` case in
  `test_managerGates_rejectNonManager`.
- <a id="icon-library-additions-script-icons-html"></a>**Icon library additions (`script_icons.html`).** The redesign added
  `clipboardList`, `accessibility`, `airflow`, `outbox`, and `fileText` to the
  `ICONS` set, repointed the Intake tab + sidebar icons, and switched
  `kbItemIcon_`'s article glyph to `fileText` (and `image` was later added for
  the Clock-card background picker). The dashboard-feedback batch RENAMED the
  punch glyphs to semantic names (single source of truth — `PUNCH_META` + the
  history render are the only consumers): `headset` (was `clockIn`), `coffeeMug`
  (was `lunchOut`/`lunchIn`, collapsed to one), `doorExit` (was `clockOut`).
  PUNCH_META idle icons are now `headset` (ClockIn) / `coffeeMug`
  (LunchOut+LunchIn, history) / `doorExit` (ClockOut). The `coffeeMug` glyph was
  re-drawn so the handle sits on the RIGHT with the curve facing outward, joined
  to the cup frame (the earlier mirror-to-left read wrong). Same rule as before —
  add one path-data entry to `ICONS` and pass the name to `icon()`; never inline SVG.
- <a id="punch-button-motion-dashboard-feedback-batch"></a>**Punch-button motion (dashboard-feedback batch).** Two transform/opacity-only
  effects, both reduced-motion-safe. (1) **Tactile press/hover** on every
  `.actions .prime`/`.sec` (`styles.html`): a `:hover` `translateY(-1px)` lift +
  an `:active` `scale(.96)` press — composited, free, snapped by the global
  reduced-motion block. (2) **Lunch icon morph** (`tc/script_clock.html`): the
  IDLE glyph of the LunchOut/LunchIn buttons is the rep's CURRENT state
  (`PUNCH_MORPH[a].from` via `clkIdleGlyph_` — LunchOut idle = `headset`, LunchIn
  idle = `coffeeMug`), and on punch the in-flight loading state (in `submitPunch`,
  in place of the dots loader) cross-fades the icon to its destination
  (`clkPunchMorphHtml_`: two stacked `.cm-from`/`.cm-to` glyphs, `clkMorphOut`/
  `clkMorphIn` keyframes, .42s, holds the destination until the state re-render).
  The destination glyph EQUALS the next state's PRIMARY idle glyph (LunchOut→mug,
  then On-Lunch's primary is LunchIn, idle = mug; **LunchIn→`doorExit`**, because a
  lunch RETURN sets `afterLunch`, which makes ClockOut — idle = `doorExit` — the
  primary, NOT LunchOut), so the morph carries seamlessly through the re-render.
  (F7: `PUNCH_MORPH.LunchIn.to` was `headset` — the old pre-`afterLunch` primary's
  idle — and lagged the re-render by a half-step until it was set to `doorExit`.)
  Reduced motion snaps `.cm-to` on (the partial's existing prefers-reduced-motion
  block). Other punches keep the `lo-dots` "Working…" loader.
- <a id="unified-loader-motion-system-2nd-pass-styles-html-script-cor"></a>**Unified loader + motion system (2nd-pass; `styles.html` + `script_core.html`).**
  One shared CSS+helper set for loading states and purposeful micro-animations,
  spec in `docs/design_handoff_team_tools_redesign_update/loaders_and_motion.md`.
  Principles: CSS-only where possible (animate `transform`/`opacity`/
  `stroke-dashoffset`), reveals are one-shot via `animation-fill-mode:both`, and
  a single global `@media (prefers-reduced-motion: reduce)` block (already in
  `styles_design_tokens.html`) neutralizes everything — don't add a second.
  **Loaders (4 roles):** Role A glyph-pulse via `renderLoading(area, label,
  iconName)` (the optional 3rd arg shows the module glyph pulsing; 2-arg keeps
  the spinner) — pass each tool's icon (Call Notes log = `adjust`/pencil,
  history/queues = `list`, sent forms = `outbox`, Clock/Manager/Time-Off =
  `clock`, Metrics = `chart`, Training = `check`, EmpDocs = `fileText`); Role B
  `loSkeleton(n)` shimmer rows (CN list/stack loads); Role C `loSweep()`
  indeterminate bar (admin/coverage/intake panel reloads — the DASHBOARD no
  longer uses it: operator pick 2026-07-10 replaced its loaders with
  card-shaped skeletons, `clkDashSkeleton_`/`clkDashSkelKpis_` composing the
  shared `.skel` shimmer into carousel/KPI shapes so loading holds the layout;
  a Node tripwire pins zero `loSweep(` in `tc/script_clock.html`); Role D `.lo-dots`.
  **Motion:** §1 view-enter fade+rise hooked ONCE in the router (`showView` adds
  `.view-enter` on each nav — optimistic re-renders call render fns directly so
  they're unaffected); a shared `MOTION_IO` IntersectionObserver +
  `observeReveals(container)` re-fires `.js-anim` on scroll-in; §6 settle
  (`settleRow_(row, labelSel, {dim,check,transient})` + `unsettleRow_` — dim +
  strike + drawn check, wired at Training mark-complete (persistent), CN flag
  resolve (transient, in the SUCCESS handler so the optimistic re-render can't
  clobber it, INV-48/56 revert untouched), and PPD status (accept→check,
  reject→dim)); §7 `.popping` + `flashCopied()` (flag/chip pop, copy-button
  flash); §3 `.ring-arc` (`--circ`/`--target` inline) on Training + Clock rings;
  §4 `.spark` (`--len` inline) on Metrics sparklines; §5 `.hm` (`--d` inline)
  coverage-heatmap stagger; **list-swap** (operator 2026-08-06) —
  `animateListSwap_(container, selector?)` in `script_core.html` stamps
  `.swap-in` + a per-item `--d` stagger (capped 12) on a list a filter/tab
  switch just re-rendered IN PLACE (`@keyframes listSwapIn`, opacity/transform
  only, in `styles.html` beside the shared `.sp-task` block); wired at the DR
  status + dept chips, the Spanish tab chips, and the Team Metrics scope
  switcher — decoration only (blanket try/catch), reduced-motion-neutralized,
  pinned incl. a keyframes property whitelist; §8 `.kb-dept-body` /
  `.cn-qa-cards` max-height
  accordion (KB dept toggles its class LIVE now, not a re-render, so it can
  animate); §10 two stacked `.sky-layer`s cross-fade the Clock big-clock card
  (CSS can't transition between two gradients). **Night-sky decor (operator
  picks a+b+d, 2026-07-10):** `clkSkyFor_` walks night SUB-phases (Dusk /
  Nightfall / Midnight / Late night / Pre-dawn — overnight-local IST reps now
  cross ≥4 distinct looks per shift) each carrying a `stars` density 0–3;
  `clkSkyDecor_` renders a deterministic (index-hashed, never re-scatters)
  twinkling star field inside `.clk-sky-layers` (under the z-1 content). **The
  moon phase and the clock-card background photo were RETIRED by the operator
  on 2026-08-12** — `clkMoonPhase_`, the shade-disc render, the whole
  `umsClockBg` upload path and every `.clk-bg-*` / `.has-bg` / `.clk-moon`
  selector are gone (INV-184: a dead selector is the next reader's false lead),
  and the localStorage key count fell by one. The star field and the
  shooting star are UNCHANGED; `clkShootMaybe_` (1Hz-tick piggyback) fires a shooting star
  every ~2.5–4.5 min ONLY in deep night (density ≥ 2) after the rep-local
  shift midpoint, and skips entirely under `prefers-reduced-motion` (a
  non-animating streak would linger — the twinkle keyframes are killed by the
  global block as usual). Overlay/modal entrance was
  already handled by `.overlay.open` (fadein) + `.modal` (modalin) + the
  `#kb-drawer` slide — NOT re-declared. Inline animation params
  (`--circ/--target/--len/--d`) carry defaults so the INV-128 token tripwire
  stays green. **Empty vs ERROR states (batch J; ENFORCED cycle-13 A12,
  GENERALIZED cycle-16 F10):** the empty-state classes are identified by
  CONVENTION, not by a list — **any class whose name ends `-empty`, plus the
  shared `.no-data`** (so `.cn-stack-empty`, `.m-empty`, `.tr-empty`,
  `.kb-empty`, `.kbd-empty`, `.dr-empty`, `.dash-empty`, `.intk-empty`, and any
  a future tool invents) — and they render as quiet
  dashed/muted cards; a LOAD FAILURE must render `errorStateHtml_(msg)`
  (script_core — warn-toned card + glyph + `role="alert"`, escapes
  internally) so "the fetch failed" never reads as "there's nothing here";
  `renderError` (boot) carries a Retry button. New tools should reuse
  `renderLoading` + `errorStateHtml_` + these classes rather than
  hand-rolling spinners/animations. **The decision was stated as universal but
  honored in only 2 of 11 tool partials (CN + Clock) until cycle-13 A12:**
  Metrics, Training, and EmpDocs routed 16 failure sites — RPC failures AND
  server-returned `data.error` — into their tool-local EMPTY-state container,
  so a transient CDR outage rendered as a quiet day with no data (the likeliest
  Metrics failure, on a rep-facing tab). All 16 now use `errorStateHtml_`.
  **Call sites must DROP the outer `esc()`** — `errorStateHtml_` escapes
  internally, so keeping it double-escapes.
  **AND THEN 28 MORE, because the tripwire scanned a LIST rather than the rule
  (cycle-16 F10).** Cycle 13 fixed the three partials it had looked at and
  pinned exactly those three by name, with a hand-copied list of THEIR
  empty-state classes — so six further partials sat behind a green CI:
  `kb/script_kb.html` (10 — the Reference tree AND the Ctrl/⌘+K drawer, i.e. a
  failed load read as an empty knowledge base *during a call*), `cn` (4),
  `tc/script_manager.html` (4), `tc/script_clock.html` (3),
  `train/script_coaching.html` (4), `intake` (2), `metrics/script_deptrequests.html`
  (1). Coaching is the sharpest illustration: it uses `.tr-empty`, a class the
  tripwire already knew, in a file it did not scan. The tripwire now derives
  BOTH sets — files from `A11Y_SCAN_PARTIALS` (INV-179), and classes from the
  markup by this codebase's own naming convention (any class ending `-empty`,
  plus `no-data`), so a new tool inventing `foo-empty` is covered the day it
  ships. A companion pin fails CI on `errorStateHtml_(esc(…))`, which is the
  mistake converting FROM the escaped empty-state form invites — 28 times over.

- <a id="cross-view-hints-are-parked-on-window-consumed-and-nulled-on"></a>**Cross-view hints are PARKED on `window`, consumed-and-nulled on the target's
  enter, never persisted (design handoff C8 — named 2026-09-02).** The pattern the
  app already used four times without a name: `COACH_PREFILL` (Call Notes "Coach on
  this" → the Coaching composer; `cnMgrCoachOnNote_`), `CLK_NAV_HINT` (the Clock
  coverage strip's "File N missing" → the Call Notes Log; `fileMissingCalls_` →
  `cnConsumeNavHint_`), `CN_STATE.mgrPendingRepDrill` (the audit panel → Team Notes
  Per-Rep), and `TO_PENDING_DAY_OPEN` (the Time/PTO quick-actions card → another
  month's day modal via `calNavTo_`). Rules: the SOURCE sets the hint then calls
  `enterTool`/`showView`; the TARGET's enter reads it FIRST, nulls it, then acts (so a
  stale hint can never fire on a later plain navigation); nothing is written to
  localStorage (a hint is one gesture, not a preference — the `umsLastView` boot
  restore must not replay it); the hint carries ids and prefill only, never a
  server-owned decision. The QA→Coaching and Punctuality→Coaching hand-offs (PRs 3/5)
  reuse `COACH_PREFILL`; a NEW hand-off adds a hint to this list rather than a fifth
  shape. The URL is NOT an alternative here — INV-78 (the HtmlService iframe
  sandboxes `window.location`) is why the in-memory hint exists.
Items identified during the V1–V4 + Round 2 redesign work that
were intentionally deferred. The redesign itself is complete; these
are polish/expansion items captured here so the next session can
pick them up without re-deriving the context.

- <a id="tag-suggestion-autocomplete-on-the-log-view"></a>**Tag-suggestion autocomplete on the Log view.** *(Implemented, B3.)*
  The Log-view tag input (`#cn-tag-input`) carries a `<datalist>`
  (`#cn-tag-suggestions`) populated on view enter by `cnLoadTagSuggestions_`
  → `getCallNoteTagSuggestions` (rep-callable, caller-scoped, read-only): a
  column-bounded read of the caller's own `SubformData` column that returns
  their unique, non-archived (`getArchivedTagsSet_`) tags. Cross-rep / shared-
  vocabulary suggestions were intentionally left out (the manager taxonomy
  aggregate is the expensive, manager-gated path); own-history keeps it cheap
  and leak-free. A future enhancement could surface team-wide active tags via
  a short-TTL cached cross-rep variant.

- <a id="the-answer-standard-is-the-department-dashboard-s-published"></a>**The answer standard is the Department Dashboard's, PUBLISHED and read -- never mirrored, and no standard means no verdict (H2, 2026-09-17)**

  A CSR rep opens this app every day; their manager opens the Department
  Dashboard (`call-data-reporting`). Both show the same DQE row's answer rate,
  and until H2 they disagreed three ways: the formula (rung vs answered+missed,
  and one decimal vs the dashboard's whole percent -- the same rounding now),
  the target (a CONFIG `85` here vs the dashboard's per-dept standard, CSR 92
  with a 2-pt amber band, which its admin can change without a redeploy), and
  the team benchmark (the dashboard subtracts a manager's token volume; this
  app did not). The decision has three parts.

  **The dashboard owns the standard; this app reads it.** The target, band and
  exclusions live in the dashboard's Script Properties and its Dept Config
  sheet -- nothing an external reader can see -- so the dashboard PUBLISHES its
  resolution into a `Dashboard Standards` tab in the CDR Report workbook (its
  Operator State #37), and `getCdrDashboardStandard_` reads that tab for
  `CONFIG.CDR_DASHBOARD_DEPT` (the dashboard's roster header, overridable by
  Script Property) with the `*` global row as the fallback. Publishing beats the
  alternatives: mirroring a number here re-creates the drift the moment the
  admin edits it; asking the dashboard's server for it is not viable (both apps
  resolve identity from `Session.getActiveUser()`, so one app's UrlFetch to the
  other arrives as the deployer); and a shared sheet is the channel the two
  apps already use for holidays (H1).

  **No standard means no verdict.** When the tab is absent, empty, unreadable
  or has neither the dept row nor `*`, the endpoints ship a NULL target and the
  clients render no target line, no tone and no sidebar badge -- the
  `getMetricsAmbient` response says `unavailable: 'standard'`. The legacy
  80/50 band and the 85 cutoff were verdicts on numbers nobody set (g122's
  rule, INV-187's spirit): a colour is a verdict, and a wrong one on a rep's own
  KPI is worse than none.

  **Exclusions leave the benchmark, never the totals.** The dashboard's R18
  ruling: `TEAM_AVG_EXCLUDES` applies to per-agent averages and benchmarks
  only, while dept totals and rates keep everyone. Here that is
  `dashboardTeamAggregate_` / `metricsTeamAvgSeries_` (the anonymized team
  line and the cohort benchmark) vs `getTeamMetrics.teamTotals`. An excluded
  rep still sees their OWN numbers against a benchmark that does not include
  them.

  **Batch 3 follow-through (cycle-20 scan, 2026-09-17).** H2 shipped the
  band and the source and left two things undecided: what a NULL band means
  (each consumer decided alone -- 0 pt on the table, the local 5 pt on the
  Clock card) and who reads `standardSource` (nobody). `mtAnswerBand_` is now
  the ONE null-band rule -- no published band means no amber tier, on every
  surface, because a band the dashboard did not publish is a number nobody
  set (the same reasoning as the null target); Transfer % keeps its local
  slack because it has no published standard at all. The source is rendered
  wherever the verdict is: beside the target on both heroes, and on the
  Admin → System CDR row with a finding. The badge tooltip's residual `|| 85`
  is gone (a badge exists only with a published target, so the caption needs
  no fallback). And a window with nothing answered or missed has NO rate --
  `cdrAnswerPct_` returns null, which every surface dashes -- because the 0
  it returned read as "every call missed". Gotcha g131; INV-216..218.

  Recorded in `.cycle/config.md` as INV-211 and scenario S111; the gotcha is
  g124. The formula change bumped every rate-carrying cache key (INV-85).

- <a id="a-sparkline-day-has-three-states-and-the-unknown-one"></a>**A sparkline day has THREE states, and the unknown one is drawn (Batch 7 of the cycle-20 scan, F-48, 2026-09-18)**

  The manager's live-status card carries a 7-workday hours sparkline. Its
  source map is sparse: a day lands in it only when both a Clock In and a
  Clock Out exist and `calcHours_` returns a number. The card filled the
  missing slots with `|| 0`, which merged three genuinely different days into
  one bar — the rep did not work, the rep is clocked in RIGHT NOW, and the
  rep's stamps would not parse.

  The alternatives were to drop the unknown day from the series, to leave it
  as a zero, or to draw it as itself. Dropping it was rejected because the
  strip is a WEEK: six bars where there should be seven silently shifts every
  other day's position, which is the V-10 mistake in a different costume.
  Leaving it as zero was the defect. So the unknown is drawn — a hatched
  full-height bar, its tooltip reading "no data", visibly not a measurement.
  Full height rather than a stub because the slot's job is to hold the day's
  place, and a hatch cannot be misread as a value.

  Three consequences follow, and all three are deliberate. The server tells
  the states apart by PRESENCE in the map rather than truthiness, so a genuine
  `0.0h` day is still a measured zero. The card's total counts only the days
  it could measure and carries a `·N?` suffix saying how many it could not,
  because a quietly under-reported total is the same lie one step on
  (INV-187). And a week of nothing BUT unknowns renders, where the old
  `totalHrs === 0` early return would have hidden it — that is the week most
  worth seeing, since it usually means a rep has not clocked out in days.

  Recorded as gotcha g136, scenario S10's third-state expectation, and the
  visual fixture's own null day (INV-185: a fixture that never produces null
  can never photograph the difference).

- <a id="one-voicemail-fold-serves-the-spanish-list-and-the"></a>**ONE voicemail fold serves the Spanish list and the Spanish stats card (Batch 7 of the cycle-20 scan, F-34, 2026-09-18)**

  8x8 sends its A_Q_Spanish voicemail notifications to each member's
  individual inbox, never to the Spanish group address, so a voicemail cannot
  match `spanishSearchQuery_`. The operator round of 2026-08-25 taught
  `getSpanishInboxPending` to run a second sender-and-subject search and fold
  those threads in. It did not teach `getSpanishInboxStats`, which computes
  from the same mailbox and renders directly ABOVE that list. The two had
  disagreed every day since: four pending cards under a card that said three.

  The fix could have been a second fold in the stats function. It is one
  shared fold instead, because the two had already drifted once on their own
  and the fold is where every judgement lives — which threads count, which are
  hang-ups, what counts as resolved. `spanishVmFold_` returns the surviving
  threads with a resolution stamp, and each caller builds its own shape from
  the thread, so the list pays for `getPermalink()` and the stats card does
  not.

  Two ordering decisions inside it. The SP4 duration gate runs BEFORE the
  resolution check, so a hang-up is work on neither surface; the cost is that
  `vmSuppressed` now counts a short voicemail that was later resolved, and
  the counter's meaning becomes "hang-ups the gate hid from both surfaces".
  And the fold reports `on` separately from an empty result, so a caller can
  tell "not configured" from "none came in" — the stats card renders those two
  differently rather than both as nothing (INV-187).

  The visual fixture had been photographing the disagreement for a month with
  nobody reading it as a bug, so the pin now requires the fixture's stats count
  to equal the number of cards it renders. Recorded as INV-223.

  **AMENDED (cycle 23 SP-1 + SP-3, 2026-10-02): the state the fold reads.**
  The manual-resolve fold keeps the LATEST stamped row per thread, not the
  first, so a voicemail that arrives after a resolve is new work and can be
  resolved in its turn (a legacy unstamped row still resolves the whole
  thread). The resolve and claim tabs are read over a 180-day TIME span
  (`SPANISH_STATE_SPAN_DAYS`), not a 1000-row tail, so a busy inbox cannot push
  a live claim out of view. And claims that could not be read are UNKNOWN, not
  none: the list still renders (who is working what is advisory) but says so,
  and every action that would act on "unclaimed" — claim, release,
  auto-assign — refuses. A resolve map that could not be read fails the list
  outright, because without it every resolved request would read as pending.

  **AMENDED (cycle 23 SP-2, 2026-10-05): the Resolved list reads it too.** It
  had its own `msgs[0]` voicemail loop that listed only manual resolves; it
  now lists one row per resolved voicemail from this fold, a member reply
  timed and credited, a click untimed — what the stats card already counted.
  Each row carries `resolverFrom` and its thread's claim `floorMs`.

- <a id="a-gate-claim-is-derived-from-the-refusal"></a>**A gate CLAIM is derived from the refusal, never written by hand (Batch 7 of the cycle-20 scan, F-26 + F-51, 2026-09-18)**

  Twenty-one places in this repo said "manager-gated" about an endpoint that
  enforces `callerEmp.isAdmin`: nine doc comments the scan named, ten more it
  did not, INV-31 for nineteen endpoints, INV-82, and two paragraphs in this
  file. A manager who is not also in `ADMIN_EMAILS` is refused by every one of
  them. The cost is not academic — INV-31 is what an operator reads when
  deciding how wide `ADMIN_EMAILS` needs to be.

  The same hand-carrying ran through the generated counts block from the other
  end. "Manager-gated endpoints" counted the `'Manager access required.'`
  literal alone, so every endpoint gated by `assertManagerCaller_` — which
  THROWS rather than returning, and covers the trigger handlers — was missing
  from a figure captioned as the size of the manager surface, along with the
  whole QA tier.

  So the rule is one rule for both: the gate claim is DERIVED from what the
  endpoint refuses with. The doc-comment check walks every server function and
  compares the comment ending immediately above the declaration against the
  refusal literal in the body; the counts derive three families the same way.
  `canSeeQa_` gets a row of its own rather than joining manager, because it
  admits `isManager OR QA_MEMBERS` and folding it in would swap an undercount
  for a wrong claim about who may call. And a family is counted by its
  REFUSAL, never by a mention of its helper: `getEmployeeState` calls
  `canSeeQa_` to ship a flag to the client and gates nothing at all.

  Recorded as INV-224.
- <a id="every-sheet-write-crosses-one-boundary-and-plain-text"></a>**Every sheet write crosses ONE boundary, and plain-text cells are the one exception (cycle 22 S2, 2026-09-23)**
  — Sheets parses a written string as if typed, so text starting `=`, or
  `+`/`-`/`@` before a non-number, becomes a formula (g144). The audit found
  the class on a few rep-typed fields. The obvious fix was to wrap THOSE
  fields, and that is the approach that had already failed: every site was
  written by someone who judged its value "not user-supplied", and the
  judgement was wrong for callback notes, issue text, reasons, labels,
  roster-sourced names, QA comments and more. So the boundary is BLANKET.
  Every `setValue` / `setValues` / `appendRow` in the fourteen server files
  and `DevTools.js` goes through `sheetSafe_` / `sheetSafeRow_` /
  `sheetSafeRows_`, whatever the value. The helper is a no-op for numbers,
  Dates, booleans and ordinary text, so wrapping a value that could never be
  hostile costs nothing and requires no judgement. The SHEET-SAFE lint rule
  makes an unwrapped write a CI failure rather than a review comment.
  **Plain-text (`@`) cells are the exception, and the reason is the
  apostrophe.** An `@` cell never evaluates a formula, so the format IS the
  neutraliser, but it also stores input literally, so `sheetSafe_`'s
  apostrophe would be kept and read back. The scratchpad, the KB data-table
  import and the QA text columns therefore re-assert `@` on the cells they
  write and then write raw (`sheetText_` / `sheetTextRows_` /
  `appendRowsTextSafe_`). The format is re-asserted because one lost or never
  inherited by an appended row would otherwise turn the raw write back into
  a typed one. `Tests.js` is exempt: its fixtures write raw by design. The
  boundary cannot reach back, so formulas stored before it shipped are FOUND
  (Admin → System → Stored formulas, read-only) and fixed by hand, never
  rewritten by code. Verify: `npm run lint:server` (SHEET-SAFE), the S2 pins
  and the F2 mirror pin.
- <a id="a-range-s-average-talk-time-is-weighted-by-the-calls"></a>**A range's average talk time is weighted by the calls behind each day (cycle 22 M3, 2026-09-23).**
  The DQE tab holds ONE row per agent per day, and its ATT column is that day's
  average. Over a range, both readers (`getCdrAgentMetrics_`,
  `getCdrDailyBreakdown_`) averaged the daily averages with equal weight, so one
  2-call day at 10 minutes pulled a week of 60-call days at 2 minutes up
  sharply. Each day now counts by its answered calls, and a row with an ATT but
  nothing answered carries no weight. That is what the team aggregate
  (`dashboardTeamAggregate_`) already did, so a rep's own figure and the team
  figure beside it now share one definition. Single-day figures are unchanged.
  `CDR_CACHE_KEY` is now `cdr_metrics_v5` (INV-85). Verify: the M3 pin, driven
  through both readers (a 2-call 10-minute day and a 60-call 2-minute day read
  135 s, not 360).
- <a id="automation-health-has-one-problem-list-and-liveness-reads"></a>**Automation health has ONE problem list, and liveness reads a run ledger rather than the AuditLog tail (cycle 22 A1 + A2, 2026-09-25).**
  Three surfaces report automation health: the shell's health dot
  (`getAutomationHealthBadge`), the 9am failure digest and the Admin System tab.
  The first two already shared `automationProblems_`; the tab derived its own
  findings and missed three kinds, so it read clean under a red dot (g151). Now
  `automationProblems_(report, {items:true})` returns `{kind, key, text}` —
  the digest's strings are the items' text — and `getAutomationHealth` ships
  that list. The tab keeps richer branches for the kinds it renders itself
  (stable finding ids, specific fix lines) and renders every other kind
  generically, so the default for a new kind is "shown", not "dropped". The
  deliberate asymmetry that remains: the tab may show MORE than the dot (the CDR
  feed, a blind ClientErrors read), never less.
  **Liveness** used to be one bounded AuditLog tail read. That bound is right
  for a panel but wrong as evidence of absence (g152), so each automation audit
  row now also stamps `AUTOMATION_RUN_<action>` — one Script Property per job,
  so two jobs finishing together never race a shared blob and no lock is
  needed — and the newer of ledger and tail wins. The tail stays as the
  bootstrap source and for the per-job notes. Where neither can see a run, the
  report says how far back it looked (`auditWindow`) and a monthly job is
  "not run" only if that reaches the 1st; otherwise the panel says it cannot
  confirm. A daily job with no run on record is flagged only once the window
  read reaches back past its stale hours (`auditWindowProvesAbsence_`, the
  follow-ups) — a fresh AuditLog proves nothing, so the fresh-deploy posture
  holds. Verify: the A1 and A2 pins, and FU-B6d.
  **AMENDED (Script Property consolidation, operator 2026-11-02).** One key per
  job was ten keys, and with the PTO ledger's one-per-rep keys they filled the
  Apps Script editor's Script Properties page, where the operator sets
  everything else. The jobs now share ONE key, `AUTOMATION_RUNS` =
  `{action: {ts, notes}}`. That brings back the shared read-modify-write the
  per-job keys avoided, so the stamp is serialised on the A8 user lock — the
  one the error map already uses: every stamping job runs as the trigger
  installer, and none of the user-lock holders writes an automation audit row,
  so the lock is never taken twice. It fails open on contention like the error
  map: a lost stamp leaves the AuditLog tail to answer, which is where liveness
  stood before the ledger, never a false alarm. The legacy per-job keys are read
  beside it (the newer stamp wins) until `moveLedgersOutOfScriptProperties()`
  folds them in, reads the ledger back and deletes only what verified. The PTO
  accrual ledger's side copy moved to a tab rather than one key, because it
  grows with the roster and a JSON map of every rep would near the 9KB
  per-value cap: the ADP sheet's `PtoAccrualLedger`, one plain-text row per rep,
  written under the accrual job's ScriptLock (S2 now checks that the writer's
  caller chain reaches that lock). Verify: A1, F17 and the two consolidation pins.
  **AMENDED (cycle 23 Batch 4a + follow-ons, 2026-10-01).** A send that did
  not happen is a stamped failure for every digest (the clean stamp lands only
  after the send); a health badge that could not compute is UNKNOWN —
  `{failing:null, unknown:true}`, never cached, and the dot keeps its state;
  every stamp ships a human label from ONE map (`AUTOMATION_ERROR_LABELS`, the
  job table's label first); and a stale digest whose job stamped a failure
  inside its window names that failure rather than the trigger
  (`DIGEST_ERROR_KEYS`, `automationFailedWithin_`). Still one list, three
  readers — the new fields ride the report, not a second derivation.

  **AMENDED (cycle 23 ADM-09 + ADM-07, 2026-10-01):** two more readers ride the
  list. The deploy-readiness checklist reads `automation.problems` for its health
  row, and the Reference-lookups diagnostics are judged by `cnOopFindings_` among
  the System findings (storage area), so the tab, its badge and the cards count a
  missing price column or an unreadable eligibility cell instead of leaving it to
  a panel below.

  **Amended (cycle 26 F2 + F17).** The monthly job's line could never read
  clean: "ran this month" was a prefix test on the run's DISPLAY string. A
  last-run record is now built by one function (`automationRunRecord_`) and
  carries the run's month in the manager's timezone; the check compares
  months. The grace days apply to the liveness line only — a failure the job
  stamped is on the list from the 1st.

- <a id="a-half-day-is-graded-on-the-hours-worked"></a>**A half day is graded on the hours worked, not on a start it does not have (cycle 22 T5 rework, operator 2026-09-25).**
  The operator's rule: a half day "could really start and end at any time, as
  long as at least half the typical hours are worked (at least 4 hours)". So
  there is no expected start to be late against, and no scheduled lunch to be
  late for. Punctuality therefore splits a rep's days in two: FULL days keep the
  start-time grade (on time / late, lunch, the weekly bars, the previous range);
  HALF days get an hours verdict of their own — met, under, or not known — and
  never enter the on-time percentage. The minimum is `CONFIG.PTO_HOURS_PER_DAY /
  2`, the same basis PTO is charged on, rather than half of each rep's own
  shift length: the rule is about the hours a half day of PTO leaves owed, and
  one number keeps the page, the reminders and the policy saying the same
  thing. A day that is not over is "not known", never "short", because the
  outlier list is a list of people to talk to. The reminder ticker follows the
  same rule: it cannot know which hours the rep will choose, so it infers
  nothing it cannot know (breaks, a clock-out time) and nudges only when the
  hours can no longer fit. The first version (mid-shift start) was replaced
  rather than kept as a default, because a default that encodes the wrong rule
  would grade every morning half day. Verify: the T5 (rework) pins (g154).
  **AMENDED (cycle 23 TC2-3, 2026-10-02):** the coverage planner reads a half
  day by the same rule — the rep is a tentative presence across the shift,
  never absent and never placed in a half of it.
- <a id="dept-request-sla-targets-are-working-days"></a>**Dept Request SLA targets
  are WORKING DAYS, and the stored map carries its unit (cycle 22 M6, operator
  2026-09-25).** The tracker has measured a request's age in BUSINESS time
  since 2026-08-31, so a target in hours had to mean business hours, and
  nobody sets a deadline as "18 business hours". The operator chose working
  days. `CONFIG.CALL_NOTES.DR_SLA_DEFAULT_DAYS` is 2, and the Admin editor
  takes 0.5 to 30 in half days. A working day is one span of the business
  window (`businessHours_`, so `drBusinessDayHours_` is 9 today), and the band
  rule is unchanged: `drSlaStatus_` still compares business minutes with
  at-risk from 75%. Only the target is converted (`drSlaBizHours_`). The
  property keeps its name, `DR_SLA_TARGETS`, and the value now carries
  `_unit: 'days'`. A value without it is read as the old hours map at the
  calendar intent it was set with (÷ 24, to the half day), not at its
  business-hours reading, because the targets were chosen when age was
  wall-clock. The editor says so ("set in hours — shown converted, review and
  save") until someone saves. Every label reads "N working days": the
  tracker, the stats, the digest, the daily brief and the pending-task
  detail. Rejected: relabelling the hours as "business hours" (the numbers
  stay wrong), and converting at the business-hours reading (48 would become
  5.3 days, the loose value this fixes). See g158.
- <a id="a-close-order-names-its-reason"></a>**A Close Order names its reason, from a CONFIG list, and the server refuses without one (22post A-1, operator 2026-09-27).** The operator asked for a required reason so a closed order can be
  understood and, for "changing suppliers", won back. The list is
  `CONFIG.CALL_NOTES.CLOSE_ORDER_REASONS`, shipped to the composer by
  `getCallNotesDepartments` as `closeReasons` rather than mirrored in the
  client, so it has one home; with no list, only Other is offered. The client
  stops before the preview, but the rule lives in `validateEmailSelections_`
  (`cnCloseReasonError_`), so both the preview and the send refuse, whatever a
  client sends. The subform stores `{reason, reasonCode}`: `reason` is the text
  the email prints, and the win-back nudge keys on the code, so only the
  "Changing suppliers" preset nudges. A saved free-text reason reopens as
  Other. Rejected: an Admin-editable list (the operator did not ask, and CONFIG
  is the convention for short enumerations).
- <a id="the-scratchpad-is-a-floating-non-modal-panel"></a>**The Scratchpad is a floating, non-modal panel, and the server sanitizes what it stores (22post B, operator 2026-09-27).** The operator uses the Scratchpad while writing a note, and a modal with a
  blurred backdrop made that impossible. So it is not an overlay at all:
  `#cn-scratch-panel.cn-float-panel` is appended to `<body>` above the overlay
  layer, with `aria-modal="false"`. It therefore owns its own close rules:
  Escape is handled on the panel and stops there (it never closes a modal
  underneath), and the shell's focus trap and a dialog's Enter handler both
  exempt `.cn-float-panel`. Its geometry is clamped to the current window on
  every open (`cnScratchGeomFor_` over the shared `dragClamp_`). Formatting is
  stored as allowlisted HTML: colours and sizes are palette CLASSES
  (`cn-sp-c-*`, `cn-sp-s-*`) over theme tokens, so they flip in dark mode,
  never inline styles. The SERVER is the sanitizer authority
  (`scratchpadSanitizeHtml_` runs before the size cap); the client twin
  `cnScratchSanitize_` exists so a paste is clean before it is inserted, and
  both are held to one case table. Rejected: Markdown markers (the operator
  wanted visible formatting) and keeping the modal with its backdrop removed
  (the focus trap would still have taken the rep's typing).
  **AMENDED (operator 2026-11-02).** A colour or size chosen with NOTHING
  selected now applies to what is typed next, as Bold already did
  (`cnScratchPendingStyle_`). The palette classes are the app's, so the browser
  cannot carry them. Instead, an empty span of the chosen class opens at the
  caret, splitting the current run when the caret is inside one, holding a
  zero-width placeholder. The save copies the editor and strips the placeholder
  and any span left unused (`cnScratchHtmlOf_`). The panel was already
  resizable (`resize: both`); a visible grip is now drawn over the browser's
  own handle, with `pointer-events: none` so the drag still reaches it.
  **AMENDED (Batch S, operator 2026-11-02): the Scratchpad grows.**
  - **Named pages, one ROW each** of the rep's Scratchpad tab (A the page, B
    its save time, C its format, D its name, E its id; at most 10). Row 1 stays
    the legacy page `main`, so a pad from before pages is the first page and an
    older client keeps writing row 1. Every save names the page its text was
    typed on, so a switch mid-save never writes one page's text into another,
    and a page load overtaken by another switch is dropped. A save whose page
    was deleted in another window is REFUSED (`pageGone`); the client puts the
    text on a new "Recovered text" page rather than into another page or the
    bin.
  - **New formatting:** checklists (`ul.cn-sp-check` / `li.cn-sp-done`, ticked
    by clicking the box), highlights (`span.cn-sp-h-*`, the pending-style path
    of Batch A), headings (`h3`), and links. A link keeps ONLY an http(s) href
    on both sanitizers. A finished URL is wrapped as it is typed, and
    Ctrl/⌘+click opens it; a blocked open says so (g135).
  - **New tools:** Time inserts the time in the rep's zone. Issue / Resolution
    append the selection to the note being written, firing input so the draft
    and auto-tags follow. Find counts and steps through matches, drawn with the
    CSS Highlight API, so the text is never rewritten. Ctrl/⌘+Shift+S opens and
    closes the panel from any page.
- <a id="a-spanish-assignment-tells-the-assignee"></a>**A Spanish assignment tells the assignee by email and on Needs you, and the email carries no request content (22post C-8, operator 2026-09-27).** The operator asked for both. The email builder takes only a count, the
  assigner's name and a link (`spanishAssignEmail_(count, actorName, url)`), so
  no subject, sender, body or thread id can reach it; it is sent after the
  lock, best-effort, one per assignee per action, and never to the person who
  acted. The Needs-you item is one aggregate row, not one per thread, so a
  busy member's list is not flooded. Knowing which claims are still pending
  needs the Gmail read, so `getSpanishInboxPending` caches the pending THREAD
  IDS only for 15 minutes and the Needs-you producer reads that set first,
  and reads Gmail live only on a miss and only for a rep who holds a claim.
  A failed read is "couldn't check", never "nothing to do" (g53).
  **Amended (Batch C, operator 2026-11-02 — "in-app notification for
  auto-assigned to assigned agent in addition to email notification"):** the
  assignee also gets a count on the Spanish Inbox tab, its tool in the sidebar
  and the phone's bottom nav, and a sticky toast with **Open** when a NEW
  request is assigned to them while the app is open. One reader serves both
  this and the Needs-you item (`spanishMyOpen_`, g126); the endpoint
  (`getMySpanishAssignments`) ships ids, times and the assigner only. The
  toast is for news from someone else: a rep's own claim never toasts, the
  first answer in a browser is a silent baseline (what was already assigned is
  not news), and the seen ids live in `umsSpanishAssignSeen`, shared by every
  window, so the pop-out and the main window announce once between them. A
  failed or `{error}` poll keeps the last count (METUI-1). The same batch added
  **Resolve selected** — one locked call, `resolveSpanishThreads`, judged per
  thread by the single resolve's rule (no open request — `spanishWalksOpen_`); a
  thread it cannot resolve is named and stays selected, and Select all takes
  only the cards a reader can see (not behind Show more, not in a closed
  group). Past `SPANISH_GROUP_MIN` (15) cards a section groups under
  collapsible headers by received day or sending department
  (`umsSpanishGroupBy`); the department is the sender's department mailbox or
  roster department (`spanishSenderDeptIndexFrom_`, never by domain), "Other"
  otherwise, and a failed read is said beside the count rather than shown as
  Other.
  **REVERSED IN PART (26post R2, operator 2026-12-01 — "when assigning a task
  to an agent, the email notification should include the task's details as
  well"):** the email now lists each request it hands over — from, when,
  subject, the start of the text, the Gmail link — at most
  `SPANISH_ASSIGN_DETAIL_MAX`, then how many more. The rest of this decision
  stands: one email per assignee per action (a bulk assign is one action),
  never to the actor, after the lock, a subject that is a count, PHI-free
  audit rows. A request is described only to an address inside the org's
  domains; anyone else is sent the count, as before (g36).
- <a id="app-activity-counts-as-in-outside-the-philippines-team"></a>**App activity counts as IN outside the Philippines team, and it rides `status` (22post C-3, operator 2026-09-27).** The operator's rule: a rep active in the app with no clock-in is IN,
  except the Philippines team, who get the amber "active · not clocked in".
  One pure function decides it for both views (`presenceDisplay_(status,
  present, isPh, isSelf)`), and a rep's own card is never re-labelled, so no
  one reads "In" about a day they have not clocked into. The teammates' view
  carries activity-IN in `status` rather than a new key, so it keeps its four
  keys and ships no time (INV-24); the manager's view adds `punchStatus`,
  `activityIn` and `lastSeenMgr`, and its card says "by app activity · no
  clock-in", so a manager can always tell. The presence stamp's value became
  the gesture time for that "seen" line. The team is read from roster
  PayCycle `biweekly`, because every roster timezone is CST since the
  2026-08-28 policy and cannot separate the teams. Accepted cost: a
  non-Philippines rep who opens the app on a day off reads IN for up to the
  stamp's lifetime.
- <a id="a-department-reply-resolves-by-four-rules"></a>**A department's reply resolves its request by four rules, and a question never does (22post D, operator 2026-09-27).** The operator asked that a department's reply count as a resolution, but not
  one that asks a question, and what else could be required. The four rules are
  one pure function (`drReplyVerdict_`): after the send and any reopen; not the
  agent, the deployer / CC mailbox or an automatic sender; from the department
  (a department address, a roster member of it, or its address's domain — the
  domain clause was the operator's choice, with Mark unresolved as the
  recovery); and new text, quoted history and signature removed, that neither
  asks nor holds. Failing only the last rule is "Responded — needs a look", never
  a resolve, and the question test deliberately over-matches (a line opening
  with a question word counts), because a false "needs a look" costs a click and
  a false resolve hides unfinished work (g159). The reply is read from the
  mailbox the app runs as, so the send puts that mailbox on Reply-To, and it
  records the thread id at send time through a Gmail draft (MailApp returns
  nothing). Gmail is read outside the lock and each decision is applied under it
  after re-reading the row. Nothing of a reply's text is stored. Rejected: a
  per-department keyword list (operator upkeep for a small gain) and resolving on
  any reply (the operator ruled out questions).
  **AMENDED (cycle 23 DR-2 + DR-1, 2026-10-02): which reply, and whose.** The
  LATEST counting reply decides: if it needs a look, the request needs a look,
  whatever an earlier reply said; otherwise it resolves, timed at the first
  resolving reply after the last needs-look one (the answer that settled it, not
  a later "thanks"). A fifth rule applies only on a thread two requests share
  (Gmail threads same-subject mail): a reply counts for a request when it names
  that request's id, which the resolve link carries and a reply quotes; one that
  names only another sharer is not this request's, and one that names none
  cannot be attributed, so it is a look, never a resolve.
  **AMENDED (cycle 25 E4, ST1, 2026-10-15): a look is answered, and the
  answers are counted.** A held reply names the rule that held it
  (`drReplyHoldReason_`: question, asks, not-done, ack, empty, unattributed)
  and waits under "Replies to check" until a person answers Resolved or Still
  open; Still open is `kept-open`, so that reply is never raised again. The
  answers are counted per rule for the operator, never fed back into the rules
  — see "A held reply waits for a person, and the answers are counted, not
  learned from".
  **Amended (Batch D, operator 2026-11-02 — "consolidate multiple open
  requests for the same trx #, marking it in some way as having follow-up(s)
  w/o response"):** in the three OPEN lists, two or more open requests to one
  department for one TRX # are drawn as ONE fold — the newest on top, "N open
  requests for this TRX · M follow-ups with no response", the earlier ones
  behind a remembered toggle. It is display only (`drFoldList_`); every
  request stays its own row with its own reply scan, Mark resolved and
  Expand. The key is the TRX number (`drTrxKey_`: what follows "TRX", else the
  cell's one 5+ digit run), never a name — a cell without a number does not
  fold. A follow-up counts as unanswered only when no earlier request on the
  fold had a department reply before it was sent, so a request the
  department already answered is not reported as ignored.
- <a id="the-dashboard-is-a-widget-grid-that-is-never-empty"></a>**The Dashboard is a widget grid resolved own → team default → standard, and it is never empty (22post E, operator 2026-09-27).** The operator wanted customization with an optional manager default and a
  base everyone falls back to. The widget ids are one registry on each side
  (`CLK_DASH_WIDGETS`, `DASH_WIDGET_IDS`, pinned equal), and each widget keeps
  the slot id its loader already painted into, so the change is a frame, not a
  rewrite, and a hidden widget has no slot and makes no request. One pure
  resolver (`clkDashResolveLayout_`) normalizes each candidate (unknown or
  unavailable ids dropped, new widgets appended) and skips one that would show
  nothing. (28post Batch 9 added an eighth widget, Team badges, which every saved
  layout gained at its end by that rule.) A rep's layout is stored per browser, the operator's choice; a team
  default is a compact Script Property keyed by manager email, capped and
  written through `propSetBounded_`. Rejected: server-stored personal layouts (a
  property per rep would not fit the store) and drag-to-reorder (up/down buttons
  are keyboard-complete).
- <a id="the-procedures-manual-is-imported-not-authored-in-the-app"></a>**The procedures manual is imported, not authored in the app — drafts by stable id, a two-hash ledger, and skip-and-report (22post M1, operator 2026-09-28).** The CSR Procedures Manual is the team's most important reference, and it
  already had a source (`manual/`: markdown, data files, diagrams and a build
  that prints the HTML manual and the Word packets). Retyping it into the
  editor would give it two sources. So the build exports its sections
  (`manual/export_reference.py`) and an admin imports the file. Each section is
  keyed by a stable `man-…` id derived from its number, so a re-import updates
  the same row. New sections arrive as DRAFTS, so an admin vets before reps see
  anything; an update keeps the row's status and snapshots a `manual-import`
  revision. The `ManualImport` ledger records per id the export's SourceHash and
  a hash of what the import WROTE (BodyHash): an unchanged source is not written,
  and a row that no longer hashes to its BodyHash was changed in the app, so it
  is skipped and REPORTED, never overwritten (a hand-made `man-` row and a
  deleted one likewise). A file with any invalid article writes nothing. Publish
  touches only the import's drafts and staggers ReviewedAt across the review
  window, since sections published on one day would all come due on one day. Callouts are a rendering of the escaped markdown (a bold label
  inside a quote), never HTML carried in the file. Rejected: converting the
  Word/HTML output with the Doc converter (lossy, and one-way) and a sync
  that overwrites (it would silently discard an admin's fix).
  **AMENDED (cycle 23 KB2-8, 2026-10-02): a fourth class, REPAIR.** An import
  that wrote a section's KB row and stopped before its ledger row left the
  section looking "foreign" — skipped on every later import, so it never
  updated again. A `man-` row with no matching ledger row whose text already
  EQUALS the file's is the import's own unfinished work: Check reports it,
  Import writes only its ledger row (never the KB row), and the result panel
  and the audit row (`repaired=`) count it. A row whose text differs is still
  foreign, and is skipped and reported as before.

- <a id="the-procedures-manual-is-its-own-surface-and-the-repo-is-its-one-source"></a>**The procedures manual is its own surface, and the repo is its one source (22post M2, operator 2026-09-28).** The operator asked whether a different shape would make a better manual than
  the per-department guides Reference started with, and confirmed they alone
  maintain it. So the app is READ-ONLY for manual sections: `kbSaveItem`,
  `kbDeleteItem` and `kbRevertItem` refuse a `man-` id, and an agent's correction
  goes through "Suggest an edit" (the review-queue flag with a note) to the
  source. The storage stays KB rows — search, the drawer, view counts, comments
  and feedback work on it unchanged — but the reading is the manual's: one
  upload (`manual.json`, format `ums-manual/1`) carries the sections, the
  version, the call router and the changelog (the last three in the `ManualMeta`
  tab, validated so every target is a section in the same file); a section
  opens as its whole PART, because the manual is written to be read in
  sequence and its cross-references are local; the call router lives in the
  drawer, where an agent is mid-call; Updated badges come from the changelog, not
  from row edit dates. Rejected: a separate manual store (it would duplicate
  search and the drawer) and in-app editing with export back to the repo (two
  writers for one document).
- <a id="the-manual-s-diagrams-are-code"></a>**The manual's diagrams are CODE — a build-generated, allowlisted partial — not data carried by the import (22post M3, 2026-09-29).** A diagram is markup the browser draws, and an SVG can carry script, event
  handlers, external fetches and page-wide styles. Sending it through the
  import would put markup from an admin-writable sheet into the page and need a
  server-side SVG sanitizer. Instead the manual build writes
  `web-app/kb/script_manual_diagrams.html`: every element and attribute from a
  fixed list, `href` only `#`, each `<style>` scoped to its own diagram, colours
  renamed `--dg-*` (one CSS block maps them onto the design tokens, so light,
  dark and the palettes follow), fonts the app's, section links turned into the
  same inert cross-reference shape `kbMd_` emits. The renderer draws a diagram
  only when the fence names one of the partial's own keys. A harness pin re-checks
  the committed file against an allowlist of its own and a hash of the source
  SVGs, so an edited diagram with a stale partial fails CI. Cost accepted: a
  diagram change is commit + deploy, not an import; and ~139 KB rides every page
  load, chosen over an on-demand fetch so diagrams draw synchronously with no
  server read. Full size exists because the reading column is 760px and the
  densest diagram's labels shrink to ~6px there.
- <a id="the-manual-s-images-ride-the-upload-into-drive"></a>**The manual's images ride the one upload into Drive, and are served by key, ledger-scoped (22post M3, 2026-09-29).** `manual.json` carries every image a section cites, so one upload still
  carries everything. The import checks each (PNG or JPEG, its kind matching its
  key, and every cited key present — any bad one refuses the file), then
  uploads the new or changed ones OUTSIDE the lock, named
  `manimg-<key>-<hash>`, so an interrupted run reuses what reached Drive and a
  changed image gets a new file rather than overwriting the old; a four-minute
  budget leaves the rest pending for the next Import. The `ManualImages` ledger
  maps key → file under the lock; only after it names the new file is the old
  one moved to Drive's trash (operator 2026-09-29), and only if it is a
  `manimg-` file of that key inside the KB Images folder. Readers ask
  `getManualImages` for a page's keys in batches: it reads only the files the
  ledger names (so no caller can reach another Drive file by id), answers "not
  imported" apart from "could not read", and caches data URLs by content hash.
  Rejected: rewriting article bodies to Drive URLs at import (an image change
  would not change a section's source hash, so the ledger would call it
  unchanged and keep the stale link) and Drive thumbnail URLs (blocked on this
  domain — every image would have gone through the per-image fallback).
  **Superseded in part by M4-FU3 (operator 2026-09-29): the domain's
  administrator has DISABLED Apps Script's Drive service** — the first real
  import failed with "The feature you are attempting to use has been disabled
  by your domain administrator" once the scope was granted. So the one upload
  now arrives as TEXT from the admin's browser (a file picker, no Drive link),
  and the images are stored IN the `ManualImages` tab: each image's base64
  split into rows of at most `KB_MANUAL_IMAGE_CELL_MAX` characters (a cell holds
  50,000), keyed by key + content hash, the whole tab rewritten under the lock
  only when an image changed or was dropped. `getManualImages` reads that tab
  (never the Data column for the ledger; one Data read per batch) and
  re-checks the bytes before they leave. Kept: one upload, a re-import writes
  nothing, "not imported" apart from "could not read", the content-hash cache.
  Rejected: chunking the upload through CacheService (the file is ~1.6 MB,
  well within one call) and storing images in Script Properties (~9KB a
  value).
  **Amended (cycle 26 F40).** The images tab — and the quizzes' and forms'
  tabs beside it — is rewritten in place by `sheetReplaceBody_`: one write
  over the old rows, the header after. It was `clearContent()` then a write,
  so a write that failed left the handbook with no images at all.
- <a id="the-manual-s-recent-changes-ride-getwhatsnew"></a>**The manual's recent changes ride `getWhatsNew` — one payload, one renderer, for the panel and the landing (22post M4, operator 2026-09-29).** Two surfaces show the same
  list: the What's new panel and the Reference landing. A second reader of the
  changelog would have been a second rule for "recently changed" (g126), so the
  server builds it once. `kbManualRecent_` keeps entries dated within
  `KB_MANUAL_RECENT_DAYS`, drops a malformed date or id rather than guessing,
  sorts newest first and caps at `KB_MANUAL_RECENT_MAX` with the uncapped total.
  `kbManualRecentPayload_` keeps only PUBLISHED sections, because both are
  broadcast surfaces (the getWhatsNew draft rule). `getWhatsNew` carries the list
  beside its article. `whatsNewEnsure_` shares ONE call between the shell and
  the landing and never caches a failure (g129). `manualRecentListHtml_`
  renders both. A read failure is `manualError`, which the landing says out
  loud, because an absent list reads as "nothing changed" (g53). A manual
  change joins the seen-stamp, so it lights NEW like an article edit. The
  status column is read only when some entry falls in the window, since this
  runs on every page load. Rejected: a client-side filter over
  `getManualMeta` + the tree (the tree is not loaded outside Reference, and
  two clients would own the rule), and a separate endpoint (a second call on
  every load for a list the What's new call can carry).
- <a id="a-preview-shows-the-part-a-link-is-about"></a>**A preview shows the part of a section its link is about — one scorer, and no clear winner means the opening (22post M5a, operator 2026-09-29).** 249 of the manual's 466 cross-references
  carry no heading anchor, so their preview was the target's opening — the
  ramps row of 0.7 previewed 4.11 FAQ's cup-holder row. The link's CONTEXT is
  its own block (row / item / paragraph, a callout whole) minus the link's text;
  `kbManualBlocks_` splits the target (or its anchored sub-section, in full) into
  the same kinds of block in `kbMd_`'s own grouping; `kbBestBlock_` weighs each
  shared word by its rarity inside the target (ln(1 + N/df)) and accepts a
  winner only with at least `KB_CTX_MIN_SHARED` shared words AND a
  `KB_CTX_MARGIN` lead over the runner-up. No winner → the excerpt exactly as
  before: fail toward what exists, never a guess dressed as the answer. The
  preview, the click and the card's Open all re-derive the ONE winner from the
  same inputs, and `scripts/manual-xref-report.mjs` — run by the export — reads
  those functions out of `script_kb.html` rather than carrying a Python copy
  (g126), so its warning list is exactly the links a rep sees open on the
  opening. Measured on the real manual: 242 of 465 links focus; the two-word
  minimum was added after a sample showed one shared word ("insurance") picking
  wrong blocks. The rendered context (`kbXrefContext_`) and the source context
  (`kbMdLinkContexts_`) are pinned equal, and every block is pinned findable
  where it rendered, so a landing cannot silently miss. Back to the section:
  the drawer's trail is pushed whenever its section view is replaced and popped
  by Back (a browser Back — it never pushes); the tab's chip exists only for a
  jump to ANOTHER part, because within a part the page is still there. Rejected:
  embedding-style semantic matching (no model on this path, and a wrong focus
  is worse than the opening), and per-link anchors generated at export (they
  would change the manual source's links, which the operator owns).
  **Follow-ons (2026-09-30):** a link whose TEXT names exactly one table row of
  its target (`kbNamedRow_` — Appendix B's contacts, 13 links, every one right)
  focuses that row ahead of the context score: the name is the part, and it is
  an exact match, not a guess. Scoring whole numbered SUB-SECTIONS was measured
  as a second tier and rejected for the reader — it would focus 16 more links
  but roughly six in ten correctly ("I want to pay my bill" → "10.20.4
  Troubleshooting") — and kept only as the report's SUGGESTION beside each
  warning, where a person decides. The report counts an opening as by design
  when the link is anchored or the target has fewer than two numbered
  sub-sections, so its WARNING is the links an anchor could actually fix (41
  on the real manual, down from a noisy 119). The tab's chip became a sticky
  opaque band reaching past `.kb-main`'s padding (a bare sticky pill let the
  section title show around it).
- <a id="manual-search-finds-forms-phrases-and-the-caller-s-words"></a>**Manual search finds a word's forms, the glossary's phrases and the caller's words — and reads a cached index keyed by the code and the KB generation (22post M5b, operator 2026-09-29).** Four
  changes to `searchReference`, each ADDED beside what was there so nothing
  that matched before stops matching. (1) A light stemmer (`kbStem_`: one
  common ending, never below four letters, never a word with a digit or a
  space) counts only when the word itself is absent, and only at a WORD START
  (`kbTermCount_`) — substring stems would have made "rental" match
  "current"; `-ly` was measured out ("supply" became "supp"). (2) The
  glossary's abbreviations are built by the export (`build_synonyms`: the
  initials of the definition's leading words spell the term, or the whole
  definition is a short name; 97 on the current manual) and matched as
  PHRASE tokens — the old synonym groups split a multi-word term into words,
  which would have made "ABN" match every "notice". The reverse direction adds
  the abbreviation as a WHOLE-WORD token (`=abn`), only for three letters or
  more, and a two-letter all-letter term only when typed in capitals (the
  `kbGlossaryAnnotate_` acronym rule). (3) The call router joins search
  (`kbRouterSearchHits_`) when most of the typed words are in a row's phrase
  or answer and one is in the phrase itself; its targets are filtered by the
  same visibility as every other hit. (4) The section index is cached in
  pieces under a key made of the KB generation — `invalidateKbCache_`, which
  every KB-tab writer calls, bumps it; a derived net (M5b-I2) finds the
  writers in the server source, with `kbMarkReviewed` a named exception
  because a bump would discard paid-for AI guidance for a column search never
  reads — and a hash of the index builder's own SOURCE, because the script
  cache is shared by every deployment (g157). A short TTL bounds a by-hand
  sheet edit. The response carries the matched `terms`, so the client marks a
  stem or a phrase instead of mirroring the stemmer (g120). Rejected: a
  Porter stemmer (too aggressive for a small medical vocabulary, and a wrong
  match costs more here than a miss), and caching per query (the query space
  is open; the index is what repeats).

- <a id="a-break-adjustment-says-which-break-it-means"></a>**A break adjustment says which break it means — "add a missing break" or "correct the one at HH:MM" — and the server refuses rather than guesses (cycle 23 TC-02, operator 2026-10-02).** Multi-break days are legal, and a break adjustment
  used to carry only a date, a type and a time, so every writer rewrote the
  LAST punch of that type. Three options were weighed: (a) ask the rep and carry
  the answer; (b) always append, with corrections through a manager's Day Edit;
  (c) refuse a break adjustment on a day that already has one. The operator
  chose (a): (b) is the same silent wrong write pointed the other way (a
  correction becomes a duplicate, and Apply now has no reviewer), and (c) drops
  self-service for the common case of a forgotten second break. The choice shows
  only when the day already has that punch (`getMyDayBreaks`, caller-scoped, one
  date inside the adjust window); nothing is preselected, and a break cannot be
  filed while that read is loading or after it failed — fail-closed, never a
  guess. The request stores `add` or `correct@HH:mm` (prefixed so the cell is
  never coerced to a time). ONE resolver, `breakAdjustTargetRow_`, serves Apply
  now, the request submit, the approval and the shared writer: a correction
  must name a punch the day still has, and an unstated break on a day that has
  one is refused — at submit with "choose…", at approval with the row left
  Pending and the reason shown, which is how a request filed before this
  shipped is handled. Two server callers keep the last-row rule, through a
  frozen sentinel matched by IDENTITY so no RPC payload can reach it
  (`BREAK_INTENT_LAST`): the editor-run split-day repair, whose dry run already
  names the row it updates, and range mode — which first refuses the whole
  range when any day in it has more than one break of a type it sets, because
  one slot applied across many days cannot say which break it means.
  ClockIn and ClockOut are one per day and keep their rule unchanged.
- <a id="the-resolve-link-opens-a-confirm-page"></a>**The Dept Request resolve link opens a confirm page, and the sender's own click is recorded as `self` (cycle 23 RES-1, 2026-10-02).** The link in the department email used to
  resolve on load. A link in an email is a GET that anyone's software may
  follow — a mail scanner's preview, the sender opening their own sent or BCC
  copy — and each of those closed the request as a timed department response.
  The page now only reads: it names the request (or says not found, already
  resolved, or sign in) and offers a button; the button calls the public
  `confirmDeptRequestResolve`, whose credential is the token, exactly as the
  link's was, and which still refuses an unidentifiable caller. The token is
  shape-checked and embedded in the page as script-safe JSON. A click by the
  request's own SENDER is recorded with via `self`: it is a clear, not a
  response, so it is untimed and counted with the manual clears ("marked by
  the sender" on the card). Rejected: keeping the write on the GET behind a
  filter for known scanners (an unbounded list, and the sender's own click is
  not a scanner). **Amended (28post Batches 2 + 3, 2026-12-23):** the page also
  takes a comment, optional, and required for an urgent request: its button
  alone then resolves nothing and the page asks for the words
  ([p28-b2](#p28-b2), [p28-b3](#p28-b3)).
- <a id="a-qa-exemption-applies-to-the-next-period"></a>**A QA exemption applies to the period AFTER the one that earned it, and a quarter's holds in its months (cycle 23 QA2-1, 2026-10-02).**
  Eligibility reads two COVERED periods in a row (the viewed one and the one
  before it, at 4.5+ with no criterion under 4). The grant used to be written
  for the viewed period — already covered — so it never saved a single review.
  It is now written for the next period (`qaNextPeriod_`); the coverage row
  shows "Exempt for <next>" until granted, then "Revoke for <next>", and the
  next period's own view shows the rep at target 0. Every reader asks ONE rule
  (`qaExemptFor_`): the period's own key, or — for a month — the quarter it
  falls in; a month's exemption does not exempt its whole quarter. Rejected:
  exempting the CURRENT period's remainder (the rep may already have been
  sampled, and the target math would need partial periods).
  **Seams F1 (cycle 24, 2026-10-05):** a REVOKE clears the key that GRANTED
  the exemption (`exemptKey` / `exemptNextKey` on the coverage row, from
  `qaExemptKeyFor_` — the rule `qaExemptFor_` reads), and `qaSetExemption`
  refuses a revoke of a key with no active grant. Rejected: revoking every key
  that touches the viewed period (a month revoke would silently clear a whole
  quarter the manager never looked at); the button names the quarter instead.
- <a id="an-editor-overlay-asks-before-it-discards"></a>**An editor overlay asks "Discard changes?" before Escape, the backdrop or Cancel throws typed work away — `unsaved` on `ensureOverlay`, and "dirty" is an event since open (cycle 23 UI-ESC, 2026-10-02).**
  The shell's Escape closes the topmost overlay wherever the key is pressed,
  which is right for a viewer and wrong for an editor. Rather than exempt
  textareas from Escape (a viewer with a search box would stop closing) or add
  a per-module check (four modules, each forgetting a path), the guard is ONE
  option on the shared lifecycle: `ensureOverlay(id, { unsaved: { what, busy?,
  dirty? } })`, honoured by `closeOverlay` before the hook runs, so every close
  path that already goes through it — Escape, the backdrop, a Cancel / × wired
  to it (SH-02) — asks the same question. Dirty means an `input` or `change`
  event inside the overlay since this open, a module's `overlayMarkDirty_` for
  work no key produced, or the overlay's own `dirty()`; it is not a diff, so
  typing a field back to its original value still asks. `busy()` true (a save
  in flight) hands the answer to the hook's refusal (INV-145). A module's close
  after a successful save calls its hook directly. Guarded: the KB article
  editor, the quiz editor, the Employee Docs reader and the coaching composer.
  Rejected: a snapshot diff (async-rendered editors have no stable "clean"
  moment, and a structural edit changes the field set) and a native
  `beforeunload`-style prompt (an in-app dialog must be a `uiConfirm`,
  the native-dialog replacement decision).
  **Seams F7 (cycle 24, operator-approved 2026-10-05):** both call-note email
  composers (external and department) are guarded too, with the same rule
  (an event since open; `busy` = sending). Discard runs the existing close
  unchanged — the Save & Compose rollback included — and Keep editing changes
  nothing; a send and the Internal/External tab switch close through the hook
  directly. Rejected: suppressing Escape inside the message box only (the
  backdrop and × discard the same work).
- <a id="and-in-an-eligibility-cell-means-either-area"></a>**"and" in an Area Eligibility cell means EITHER area; a phrase that could mean "both" is unreadable, never guessed (cycle 23 KB2-6, operator 2026-10-05).**
  The scan flagged that `oopEligibilityParse_` reads "listed cities and 100
  miles of Dallas" as `any[radius, cities]` — either one qualifies — and asked
  whether the operator meant both. The operator reviewed the parser's reading
  of every "and" shape in use and confirmed each: "100 miles of Dallas and San
  Antonio" is near either warehouse, "TX and OK" is either state (an address is
  never in both), "Open and listed cities" is open, and a radius "and" the
  city list is either. For place names "and" lists areas, so "either" is its
  meaning, not a fail-open. The phrasings where "and" could narrow ("TX and
  listed cities", "100 miles of Dallas and TX only", "listed cities and
  surrounding areas") already parse as UNKNOWN, so the rep is told to check —
  the g41 fail direction, unchanged. No grammar change; the Batch 11 KB2-6
  grid pins every reading above, so a later edit cannot flip one silently.
  Rejected: reading "and" as an intersection (wrong for every confirmed cell)
  and refusing every "and" (would turn correct cells unreadable).
- <a id="article-images-live-in-the-kbimages-tab"></a>**Article images live in the KbImages tab, keyed by content and append-only — the browser fits a paste, Save keeps what it cannot store yet (cycle 23 DRV-3, operator 2026-10-05).** *(Amended by FO-26-98, 2026-12-09: an admin may remove the images no stored text names — see p26-batch-de.)*
  The domain disables Apps Script's Drive, and the IT request may take long or
  be declined, so article images move to the storage the procedures manual
  already uses (M4-FU3): a `KbImages` tab in the KB spreadsheet with the
  ManualImages row shape (Key, Sha, Type, Kind, Part, Data, ImportedAt) —
  base64 split across rows under the cell limit. One ledger, one reader and one
  header check serve both tabs (`kbImageTab*`), parameterised by header, key
  charset, types, size and cache prefix. Three differences from the manual,
  each deliberate: the tab is APPEND-ONLY (an article holds a key for good, and
  revisions cite old keys), the key is the CONTENT hash (`kbimg-` + 24 hex, so
  storing the same bytes twice stores them once), and the batch is 6 (an
  article image can be 1.5 MB, a manual icon a few KB). A changed header row is
  refused by name rather than appended to (g142). Size is decided in the
  browser, because Apps Script has no image library: a paste inside 1600 px
  and 1.5 MB goes byte for byte (a GIF stays animated); a bigger one is redrawn
  at ≤1600 px on a white canvas, as PNG if that fits, else JPEG at falling
  quality. The server re-checks type and size. At Save a converted Doc's image
  that cannot be stored YET — the Doc will not open, the store failed, it is
  over 1.5 MB — keeps its `kbdoc:` token with a named reason (DRV-5's rule), so
  a later save can store it; only an image the Doc does not have becomes the
  placeholder. Rejected: Script Properties (capped — g07), a new spreadsheet
  per image (Drive again), and a data URL in the article body (the body cell
  holds ~49,000 characters).

- <a id="a-spanish-thread-is-a-sequence-of-requests"></a>**A Spanish thread is a sequence of requests; a reopened one comes back unclaimed, and a thank-you does not reopen (cycle 23 SP-2, operator 2026-10-05).**
  An email to the Spanish inbox was one request for ever: the first member
  reply resolved it, and a manual resolve hid it. A requester's follow-up
  question after the answer was invisible to the pending list, the stats and
  Needs-you. One pure rule now reads a thread as requests over its messages'
  roles — the requester writing (or an 8x8 voicemail) opens or joins one, a
  member reply closes it, the manual resolve closes what was open at its
  stamp, a cc'd non-member is neutral — and the pending card, the Resolved
  list and the stats card all read it, so they cannot disagree.

  Three choices. **The first close wins:** a reply after a click closes
  nothing, so that request counts as resolved by hand and untimed (before, a
  later reply timed it); the operator accepted this. **A reopened request is
  unclaimed** (the operator's call): the claim was on the request that was
  answered, so a claim older than the thread's last close is read as none on
  every surface that reads claims — the card, Needs-you, auto-assign and the
  steal guard — rather than being released by a write. **A courtesy reply is
  not a request** (the operator's call, after Batch 13 reported the noise): a
  message wholly of courtesy words is neutral, and anything else stays a
  request, so the filter fails toward a look (g159). Rejected: a reply-count
  rule (a double-send would look like two requests) and releasing claims on
  reopen (a write on a read path, and lost history).

- <a id="every-timesheet-range-read-goes-through-one-reader"></a>**Every Timesheet range read goes through ONE archive-aware reader, gated on the archive's own reach (cycle 23 TC2-9, 2026-10-05).**
  Cold archiving (INV-153) moves old payroll rows to `TimesheetArchive`. Cycle
  12 F1 taught the export to read through it, and the accrual copied that walk;
  the pay statement, both calendars and Punctuality never learned, and showed
  short periods once archiving was on. Both read-throughs gated on "the range
  starts before the live tab's oldest row", which a single late back-filled
  live row defeats. `timesheetRowsInRange_` is now the one reader: live rows
  first (g14), archive rows when the range reaches what the archive holds, an
  identical row counted once (INV-132), a `keep` filter applied while
  walking, and the caller's own live values reused.

  The gate is the archive's OWN newest date, not the configured cutoff: a
  window lowered or switched off after a move leaves rows in the tab that a
  cutoff-only gate would never read. Reading that date costs one column, so it
  is cached for 6 hours (a data value — g157) and cleared by the archiver; the
  current window's date is unioned in so a missed clear cannot hide a fresh
  move. A failed archive read is the caller's to judge: payroll and the
  accrual pass `strict` and refuse rather than read short; the display
  surfaces keep their live rows and say the archive could not be read
  (INV-187). Rejected: a per-surface archive read (the drift this replaces),
  and reading the archive whole on every range read (the common
  current-period case would pay for history it never shows).

- <a id="the-manual-reader-follows-the-design-handoff"></a>**The manual reader follows the design handoff, adapted to the repo: a bar for the section in view, a masthead per chapter, a reading trail and resume, a manual home, Contents on a narrow screen (manual reader design, operator 2026-10-09).**
  The handoff (`docs/design_handoff_manual_reader/`) was implemented in eight
  phases, one deploy each; the plan and every operator decision are
  `.cycle/manual-reader-design-plan.md`, and **the repo won every conflict** —
  the adaptations are recorded there per phase. The shape: one sticky reader bar
  names the chapter and the section in view, with Bookmark, Print and previous /
  next for THAT section (a scroll listener bound once and rAF-throttled, not an
  IntersectionObserver, so a short last section can still be named); each chapter
  opens with a masthead (kicker, badge, name, meta line, "In this chapter") drawn
  by ONE renderer for the skeleton and the painted page, so nothing moves when the
  bodies land, and a failed load keeps it; the chapter ends with its neighbours.
  Footnote markers, glossary terms and cross-references share ONE popover and ONE
  binding. **The trail is the tab's** (the last five sections opened on purpose —
  never by scrolling — replacing the "Back to" chip); the Ctrl/⌘+K drawer keeps
  its Back (decision 3). **Resume** lands a chapter-level open (a chapter row, a
  tile, a neighbour) on the section and numbered sub-heading last read there, for
  seven days, inside `umsKbPanel` — ids and numbers only, no new key. The landing
  opens with a **manual home** (version, the call router's real openers, "Go to a
  section", a tile per chapter); it is inserted ONCE and only its read-only parts
  repaint, so the jump box survives a re-render (T1). Below 680px the lookups come
  first (operator: keep the narrow-only order). In the pop-out and at ≤720px (both
  triggers, A2) the side is one row — search and **Contents**, a named dialog over
  the whole library — and the tree shows only while a search has a query.
  Rejected: a trail in the drawer (it has its own short Back), resume by scroll
  position (a re-imported section moves), and a separate storage key per feature
  (g112's budget).

- <a id="a-quick-card-prints-as-a-card"></a>**A chapter's quick card rides its masthead and prints as a card with its diagram on the reverse; the dark chapter and semantic colours are for the screen (manual reader design Phase 8, operator decisions 2 + 4, 2026-10-09).**
  Card N (the Appendix C article `man-c-N`) closes chapter N's masthead as a
  disclosure, read from the session's prefetched manual only — before that lands
  the masthead simply has none, never a wait or a server call. It is open unless
  the rep closed it for that chapter (`umsKbPanel.cardOpen` keeps only the closed
  ones). **The card diagrams are in the manual SOURCE** (Cards 4, 5, 8 —
  decision 2), so the card carries its diagram in Reference, the HTML manual and
  Word alike, with no app-side map. **The diagram is the card's reverse:** one
  shape pass (`kbManualCardShape_`) puts the card's text in a columns wrapper and
  the diagram AFTER it in the document; the screen lifts the diagram first with a
  flex order, and a printout is a plain block, so the diagram lands on the next
  sheet. The HTML manual does the same (`.qrrev`, counted in its folios and its
  pagination check), and Word holds the diagram until the card's text has run so
  its landscape page follows the card. Print card, the Appendix C bar and Print
  all cards mark the root `data-print-card`; rule (5) of the one print block lays
  it out (band, two columns, a card a sheet). **Dark mode prints light**
  (decision 4): the dark semantic and chapter colours live in `@media screen`
  blocks, so paper takes the light values declared once — no second copy of any
  hex, and the chapter-style tripwire still reads both sets; the neutrals are
  forced on `:root, body` (g168). **The accent prints light too** (2026-10-12): the picker's swatch tokens already hold each palette's light accent once, so their dark copy became screen-only and rule (6) points a dark-mode printout's `--accent` at them, with `--accent-2` mixed 20% toward black; a printed cross-reference takes `--accent-2` in either mode (the accent alone reads 4.4:1 on white). Rejected: an app-only card→diagram map (the
  printed and Word cards would lack it), re-declaring the light hexes inside the
  print block (a second source the tripwire cannot see), and a lazily rendered
  card body (per-copy diagram ids, g169, made hiding safe).

- <a id="manual-feedback-rides-the-reader-bar"></a>**A manual section's feedback rides the reader bar, not a row under every section (operator 2026-10-12)**
  A row closing each section repeated "Was this helpful? Yes No Suggest an edit"
  fifteen times down a chapter, between sub-sections a rep reads as one page. The
  bar already names the section in view and carries its Bookmark and Print, so
  Helpful / Not helpful / Suggest an edit join them there — still keyed to that
  section's id, so the votes and the review queue are unchanged. The bar is
  painted in place (`kbManualBarFbPaint_`, attributes only, so a focused button
  keeps focus); what this session already sent is remembered by id
  (`KB_STATE.manualFb`) so scrolling back shows the vote pressed rather than
  asking again; a vote's answer repaints only while the bar still shows the
  section it was cast for (g147), and F-45 holds (disabled in flight, thanks on
  success, the buttons back on failure). Under 560px of bar the buttons take a
  second row — with three more icons the title had kept one letter. Rejected: a
  smaller row on every section (still fifteen footers), feedback only on a
  chapter's last section (votes would stop being per section), and a "⋯" menu
  (one more tap for the commonest action).


- <a id="every-automation-job-ends-through-one-run-outcome-contract"></a>**Every automation job ends through ONE run-outcome contract — ok, idle, partial or failed (cycle 25 E1, ST2, operator 2026-10-15)**
  The F4/F5 failure class — a job that caught its error, or skipped a rep Sheet,
  then cleared its key or returned in silence — had been fixed one job at a time
  across four cycles, and each fix was a pair of hand-written `stampAutomationError_`
  / `clearAutomationError_` calls a new job could forget. Now every job (each
  `installAutomationTriggers` target and each `TRIGGER_GROUPS` handler — the
  operator chose all of them at once, not only the dispatched eleven) gates with
  `assertManagerCaller_`, then returns `runAutomationJob_(KEY, body)`; the body
  RETURNS `automationOutcome_(status, message, skipped)` and the one recorder
  (`recordAutomationOutcome_`) decides: `ok` clears, `partial` and `failed` stamp,
  `idle` leaves the record alone. `idle` exists because some runs prove nothing —
  an hour that matched no rep's EOD hour, an out-of-hours Spanish run, no manager
  recipients — and clearing there would wipe a failure before the 9am digest
  reads it (the seams F2 rule, now one rule). `partial` exists because "the run
  happened but skipped Ana's Sheet" is neither clean nor a dead job: it stamps
  with `status: 'partial'` and the skipped names, reads "ran only in part" on the
  dot and is a WARNING (not a failure) on the System tab. A disabled job is an
  `ok` run (it clears a stale failure). A throw, or a body that returns no valid
  outcome, is FAILED — the guard that makes the contract hold for a job nobody
  has written yet. The dispatcher no longer clears on a job's behalf (`owns` went
  with the hand stamps); it verifies an outcome came back. Two jobs report their
  failure through a finding of their own — the open-punch scan's stamp and the
  self-test result — so their entry is marked `ownFinding` and said once. The
  Admin button's manual reconcile stays outside the contract (F57). Rejected:
  wrapping only the eleven dispatched jobs (the standalone twelve held most of
  the history of this class); a dispatcher-only check (it cannot see a
  standalone trigger); `partial` as `failed` (a nightly purge that skipped one
  rep would read as dead, and the operator would reinstall triggers — g142).

- <a id="digest-deliveries-are-logged-per-manager"></a>**Digest deliveries are logged per manager, PHI-free, on the ADP sheet, for 90 days (cycle 25 E1, G3, operator 2026-10-15)**
  "Did my digest go out, and why not?" had no answer short of the Logger: a
  digest suppressed by the daily brief, an empty morning and a failed send all
  left the same trace — nothing. Each manager digest (weekly, urgent, daily
  brief, training-overdue, dept-request reminder, automation health, the
  missed-punch summary) now writes one `DigestDeliveries` row per recipient per
  decision: `sent`, `suppressed` (it rode the brief), `failed` (with the send
  error) or `empty` (nothing to report), the item count (blank, never 0, when
  unknown) and a short reason. The tab sits on the ADP sheet beside ClientErrors
  and ViewUsage because it holds staff addresses and fixed phrases only — no
  note, patient or request content — and it is purged at 90 days by the nightly
  diagnostics purge, which is therefore always enabled. The writer takes no lock
  and never throws (a digest's delivery must not depend on its own log). Manage →
  Admin → System shows the last 14 days beside Automation Health
  (`getDigestDeliveries`, admin-gated): a summary per digest and the rows, with
  a cut tail and a fresh deploy stated. **Since the E1 follow-ups (operator
  2026-10-15) every AUTOMATED email is logged**, not only the manager digests:
  the rep's end-of-day flag reminder (a row per reminder due, and a failed row
  for a Sheet that could not be read — never an hourly "empty" per rep), the
  missed clock-out reminder, the overdue-documents nudge, the agent's coaching
  recap, the self-test failure alert and the client-error spike alert (a row per
  SEND — the threshold and the cooldown decide per beacon and are not rows). ONE
  server map, `DIGEST_DELIVERY_LABELS`, names every key and rides the payload,
  so the panel (now "Email deliveries") keeps no label copy. A row the log could
  not WRITE is counted (`DIGEST_DELIVERY_LOG_FAILS`) and named on the panel —
  on a missing tab too — so a lost row never reads as "nothing was sent". On a
  phone the table reads as one card per row (`mtRenderTable_`'s opt-in
  `dataLabels`). Rep-initiated mail (call-note emails, intake sends, form links)
  stays out: each already has its own audit row. Rejected: a Script Property ring (the 9KB cap — g07); the AuditLog
  (it is the payroll audit trail, and a daily row per manager per digest would
  push the job rows out of its 4,000-row tail — g152); logging only failures (a
  missing row would then mean both "sent" and "never ran").

- <a id="a-pay-period-closes-against-one-checklist"></a>**A pay period closes against ONE checklist — open days and pending requests, offboarded reps included (cycle 25 E2, G1 + F19, operator 2026-10-15)**
  Nothing said what stood between a pay period and a clean export: the daily
  open-punch check watched the adjust window, not a period, and nothing named
  pending requests that a later approval would change. And an offboarded rep was
  invisible to all of it — offboarding clears the roster email, every walk
  skipped them by INV-183, and no Day Edit entry point listed them — while the
  export, which selects punches by employee ID, shipped their half-punched last
  period (F19). The operator chose: **find and fix** (not "warn at offboarding",
  not "hold their incomplete days out of the export", which would drop paid hours
  silently); a **standing card** in Manage Time → Periodic (not inside the export
  dialog); and **open days plus pending requests** as the contents.
  `getPayPeriodClose` (manager-gated, read-only, no lock) covers, per pay cycle
  with reps, the period that just ended and the current one — the calendar month,
  and the org-anchor biweekly period through `biweeklyRangeFor_`, now the export's
  own rule too. It lists every payroll subject (`payrollSubjectId_`, offboarded
  labelled) with an open or incomplete day — counted through today minus the
  open-punch grace, so a shift in progress is not a defect — and each pending
  time-off or punch-adjustment request dated inside the period. An open day inside
  the Day Edit window is a button that opens Day Edit for that rep and date (on the
  rep's roster timezone, since an offboarded rep has no Live Status card); an older
  one says it is a hand-edit. A pending request for an ID no roster row carries is
  named, never dropped. The Periodic summary row states the result: critical for a
  period that has ENDED with work left, a warning for the current one, "ready"
  when clean, "check failed" when the read failed — never ready from a failed
  read. The open-punch check walks payroll subjects too and names an offboarded
  rep as offboarded in the 9am digest. Rejected: blocking the export (the
  automated export must still run — the checklist informs, it does not hold
  payroll); a second, checklist-only period rule (the export and the card must
  agree on what "the period" is).

- <a id="the-handbook-s-feedback-reaches-its-source"></a>**The handbook's feedback reaches its source, and a section's new text is its review; the Log offers handbook sections for the Issue text (cycle 25 E3, G2 + ST3, operator 2026-10-15)**
  The handbook is edited in the repo and imported read-only, so a rep's
  "Suggest an edit" was only useful once it reached `manual/src` — and it
  could not: it was written as an "out of date" flag, it sat in a manager
  queue keyed to app ids, and fixing the source and re-importing left the
  flag open until someone clicked Reviewed. Three changes close the loop.
  **A suggestion is its own kind** (`suggest`): handbook sections only,
  refused (never cut) when empty or over 500 characters, counted apart from
  "out of date" in Review due (a blue chip with its words, where out of date
  stays red), and open on the same strictly-newer-than-the-review rule.
  **A section whose TEXT an import changed counts as reviewed** — ReviewedAt/By
  become the import's — so whatever was raised before the fix closes; Check
  says how many would. A retitle or reorder alone keeps the old review,
  because it is not a fix. **Admin → Reference → Handbook → Export feedback**
  writes a new Google Sheet (the call-note and payroll export pattern — the
  app has no download path, and a Sheet is something the operator can read
  before it reaches the repo): one row per section with its source
  (`src/p5.md §5-9`, `kbManualSourceRef_`, derived against the real headings),
  votes, comment count, last review and the open items, text cells '@'; an
  About tab says how far back the feedback tab was read. No rep names: the
  worklist is about the text, and it may be committed beside it.
  `manual/feedback_report.py` turns the tab's CSV into a Markdown worklist by
  source file (`--check` runs in CI). Rejected: a JSON download (a new
  pattern for one admin button), writing the worklist into the repo from the
  app (the app has no repo access, by design), and clearing flags on ANY
  re-import (an unchanged section was not fixed).
  **ST3 — the Log's handbook strip.** The drawer already suggested articles
  from the Issue text, but only while it was open. A slim "Handbook:" line now
  sits under the Issue field: 700 ms after the rep stops typing (two real words
  at least) it asks `searchReference(text, {publishedOnly: true})` — the
  drawer's own path, our server only, never logged — and offers up to three
  published handbook sections, one per section at its best-matching part; a
  chip opens the drawer at that section, × turns suggestions off (the same
  `umsKbPanel.suggest` the drawer's box sets). A stale answer is dropped, one
  text is searched once, Clear Note empties it, and a failure shows nothing —
  the strip is an offer, so its absence claims nothing (unlike g53's
  reassuring absences), and a message could only say something by quoting the
  patient's words (g146). Rejected: a "Find in handbook" button (one more step
  mid-call), and ranking handbook sections first inside the drawer only (still
  invisible until the drawer is opened).

- <a id="a-held-reply-waits-for-a-person"></a>**A held reply waits for a person, and the answers are counted, not learned from; a Spanish request is escalated at 7 calendar days (cycle 25 E4, ST1 + G5, operator 2026-10-15)**
  **ST1.** The reply check marked a held reply "Responded — needs a look" on its
  card and nowhere else, with no reason and no way to say "yes, it's done" other
  than Mark resolved, and no record of how often each rule held back finished
  work. Now the scan names the rule that held the reply (`drReplyHoldReason_` —
  the same tests, in the same order, so no verdict changed) and stores the code
  in a trailing ReplyReason column; the Dept Requests tab opens with "Replies to
  check", one row per held reply, longest-waiting first, saying why, with
  **Resolved** (the shared in-app resolve, untimed) and **Still open**
  (`kept-open`: the scan never raises that reply again; the department's next
  reply is read afresh). Every answer is logged to DeptReplyReviews (id, rule,
  answer, who — no reply text, no patient), and Admin → System counts per rule
  how often people overrode it. The operator chose the tab only (no Needs-you
  item), and that the check **never loosens itself**: an automatic loosening
  turns "people often say this kind of reply was fine" into closed requests
  nobody looked at, the exact failure g159 exists to prevent — the report
  tells a person which rule to ask about. Rejected: admin phrase lists (an
  allowlist of user text with its own drift), and a Needs-you item per look.
  **Amended (28post Batch 3, 2026-12-23):** Resolved here opens the comment
  dialog (FO-28-76), and a reply that would have resolved an URGENT request is
  held here too, reason `urgent` ([p28-b3](#p28-b3)).
  **G5.** A Spanish request had no age past which anything happened; the tab
  toned anything over a day red and stopped there. At 7 calendar days (the
  tab's own wall-clock age, the operator's choice over 5 working days) the
  server flags it `escalated`; the tab and Dashboard draw the flag (the client
  never decides), the claimant's Needs-you item turns overdue, and an 8am
  digest — riding `runDailyChecks`, so no trigger is added against a quota that
  has bitten once — lists them to the managers with age, kind, claimant and the
  Gmail link, and nothing of the request's content: the inbox's gate stays the
  only way to read it. An unread inbox throws (a failed run, never "none
  escalated", g53); a morning with none logs `empty` and sends nothing. It reads
  the tab's widest window (90 days) so a request older than the 30-day default
  is not dropped from the very list meant to catch it. Rejected: a section in
  the manager daily brief (off by default), and the tab's own 24-hour red as the
  threshold (it would email every morning).


- <a id="saved-audit-reports-stay-off-the-public-repo"></a>**Saved audit reports stay off the public repository; the blocks that describe finished work are still committed (command sync v1.56.0, operator 2026-11-23)**
  Since template v1.56.0 `/broad-scan`, `/audit` and `/targeted-audit` write their
  whole output to `.cycle/blocks/` (`<cycle>-scan.md`, `<cycle>-audit-<subsystem>.md`,
  `<cycle>-targeted-audit-<subsystem>.md`) so a later session can read a batch
  or a finding back instead of being handed a paste, and `/seams-audit` writes
  its block (`<cycle>-<letter>-seams.md`). A report holds every finding in
  full, unfixed security findings included, and this repository is public. The
  operator chose to keep them on the machine that ran the audit: four
  `.gitignore` patterns cover those names and nothing else. Implement, reflect
  and verification blocks describe work already done and stay committed.
  **The cost, accepted:** sessions here run in containers that are reclaimed,
  so a saved report does not outlive the session that wrote it — a later
  `/broad-implement Batch N` asks for the scan to be pasted, as it did before
  the sync. Making the repository private, or committing the reports, would
  remove that cost; both were on the table and declined. The commands
  themselves are unchanged (they are copied byte-identical), so the rule lives
  in `.gitignore` and in CLAUDE.md's sync note, not in a command file.
- <a id="the-close-out-is-a-command-and-the-visual-gate-a-subset"></a>**A cycle's standing is derived and its close-out is a command; CI gates on the visual matrix's measurements over a fixed subset (cycle 25 E5, ST4 + ST5, 2026-10-15)**
  **ST5.** The close-out was three hand steps that each went stale on its own
  schedule — PROJECT_HEALTH named cycle 21 for four cycles (F26), and cycle 24's
  STATE was still interleaved with cycle 25's two weeks after it closed. The
  counts block's rule applies: the standing is DERIVED from `metrics.csv` and
  STATE's `Cycle:` line into a marked region, the Score History gains a row for
  every reflected cycle it lacks, and CI's `--check` fails on drift. Existing
  history rows are never rewritten — the hand-written ones say more than a CSV
  row can — and only the two generated lines are owned by the script; the rest of
  Current Standing stays the author's. The HISTORY move runs as `/reflect`'s last
  step (`--close --write`), because an audit may write only STATE's fields; it
  carries the not-struck Pending / follow-on / decision bullets, since an owed
  deploy walk that vanished with the cycle would be the silent loss the move must
  not cause. Rejected: regenerating the whole file (destroys the prose), and
  closing at audit time (the audit cannot write).
  **Amended, cycle 26 F4 (2026-11-13).** "An audit may write only STATE's
  fields" cut the other way too: the region named the cycle STATE is on, so the
  audit's own CYCLE OPEN left `--check` red, and the pin beside it was satisfied
  only by a hand-written sentence, so the script's `--write` could not turn it
  green — the first CI step red, every later step skipped, on the commit that
  opened cycle 26. The standing now follows the last REFLECTION only; the cycle
  in progress is written in one place, STATE's `Cycle:` line. The same commit
  made the job's checks independent (`!cancelled()`, the dependent ones waiting
  on `npm ci`), so one red step no longer hides the others. Rejected: letting
  the audit write PROJECT_HEALTH (the command's one-write rule is the template's,
  synced byte-identical), and an `--open` script (a new capability — the scan's
  ST1 — and the check must be right without it).
  **ST4.** The page-height and column-width measurements already shipped with
  F69; what was missing was anyone running them. A fixed subset (every tool at
  phone and pop-out width, the wide reader of F67) runs in its own CI job and
  fails on a measurement; findings owned elsewhere sit in a `KNOWN` list with a
  reason that fails once the finding stops firing, so it can only shrink. The
  subset is by EXACT name and an unknown name is refused before the browser
  starts — a filter that matches nothing would pass by shooting nothing (g116).
  A plain console.error is reported but not gated: an error-state scenario logs
  one on purpose. Rejected: the whole matrix in CI (~12 minutes, and its real
  output is screenshots a person must look at).

- <a id="the-search-signal-counts-vocabulary-terms-only"></a>**The Reference search signal counts admin-vocabulary terms only — team-level, 90 days, admin view; a content request's hint replaces the raw query (cycle 25 E6, G4, operator 2026-10-14)**
  Reference had no record of what reps search for and fail to find, by design:
  a query typed mid-call can carry a patient's name, and the self-improving-KB
  decision chose an explicit "Request an article" over logging queries. F9
  showed that position leaked anyway (the request carried the raw query), and
  closed it. The operator then chose to collect a signal, on option (a): a
  search is reduced to the terms of a vocabulary the ADMIN wrote — HCPCS codes
  from OopPricing, the handbook glossary, the auto-tag rules, published
  handbook headings — and only those terms are stored. That makes the store
  PHI-free by construction rather than by a scrubber: the code cannot write a
  word the vocabulary does not already hold (the KB-2 lesson, g167, is why the
  vocabulary is never built from anything a rep typed — their tags, notes or
  requests). One collision is accepted: a surname that is also a vocabulary
  word ("Walker") counts as that word — the count is team-level and carries no
  link to the search or the person. Rejected: hashed queries (countable but
  unreadable), raw queries in a PHI store (a new PHI dataset with its own
  retention and access rules). **Granularity:** team-level — no rep id is stored,
  and one person's repeat within six hours counts once, through an expiring
  hashed cache key (per-rep counts would turn it into monitoring). **What counts
  as a search:** only the Reference box and the drawer opt in (`signal: true`);
  the Issue-field strip and the drawer's Issue suggestions pass rep text about a
  caller and never count, nor does the AI guidance's retrieval. **Retention and
  view:** 90 days through the nightly diagnostics purge, shown to admins on the
  Reference landing, with terms that found nothing first and a term listed once
  searched at least twice (the default the operator left to build time). **The
  hint:** an admin sees, under each content request, which vocabulary terms in
  its TOPIC people searched for — the operator's replacement for the raw query
  F9 removed. The append takes the script lock with a one-second tryLock and
  skips when busy, so a search never waits behind a punch.

- <a id="note-saves-are-serialised-per-rep"></a>**Note saves are serialised per rep on a lease, not on the project lock; the day's email allowance is on Admin → System (25post, operator 2026-10-16)**
  The team rollout put about ten reps in the app at once. Every punch and
  every note save queued on the ONE project ScriptLock, held through a Sheet
  open, a row write and an audit row, though each rep's notes are a Sheet of
  their own. Apps Script has no per-resource lock that fits: the web app runs
  as the deployer, so the user lock is one lock, and it is bound to no
  document. So the lock is built: a Script Property lease per rep Sheet,
  check-and-set under the ScriptLock (milliseconds), held for the save. A
  Script Property rather than CacheService because a cache entry can be
  evicted while held, which would let two writers into one Sheet — and its
  writes go through `propSetBounded_`. **Alternatives rejected:** shortening
  the ScriptLock's hold alone (still one queue for the whole team); a
  per-rep lease for the six rep actions only, with the other writers left on
  the ScriptLock (a manager delete or the nightly archive would then run
  beside a rep's save on the same Sheet) — hence every ScriptLock holder that
  opens a rep Sheet waits for its lease first. The email allowance reads
  `MailApp.getRemainingDailyQuota()` on the admin-gated Storage Health call:
  Google gives the remaining figure only, so the line names what counts
  (every recipient, a MAIL_BCC_ALL copy included) and warns at 300 left.
- <a id="intake-team-recipients-from-the-cdr-roster"></a>**The intake Send-to picker reads the Sales and PAP teams from the CDR roster, builds first.last addresses, and re-checks them at send (25post B6, operator 2026-10-16)**
  The Sales team receives most PMD/PAP intakes but does not use the app, so
  the picker (which listed only app users) could not name them. Their names are
  already maintained in one place: the CDR Report's `DO NOT EDIT!` tab, the
  Department Dashboard's roster (department names across row 1 from column F,
  "Name, ext" cells below). The operator confirmed every company address is
  first.last@universalmedsupply.com, so the address is BUILT from the name
  (`intakeTeamEmail_`: nickname in parentheses dropped, accents and punctuation
  removed, a Jr/Sr suffix skipped) rather than stored anywhere new. Because a
  built address can be wrong for an off-pattern name, the picker shows the
  address before sending, and a send is refused unless today's roster still
  produces that address — the client's copy is never trusted. A failed read is
  named beside the app users and never cached (g129). **Alternatives
  rejected:** an Admin list of Sales addresses (a second roster to keep in
  step); the CDR workbook's Access Control tab (it lists dashboard viewers, not
  the department's people); onboarding Sales as app users (they would never
  sign in).
- <a id="the-idle-alert-is-in-app-and-break-aware"></a>**A clocked-in rep idle 30+ minutes is flagged in the app only, measured from the last punch or gesture with scheduled breaks taken out (25post B8, operator 2026-10-16)**
  The operator asked for a manager-only signal when a team member shows no
  activity for a while, breaks taken into account, in-app to start, 30 minutes.
  "Activity" is the only thing the app can see: a punch, or a gesture inside
  the app (the presence beacon). So the measure is the later of the day's last
  punch and the last gesture, in the rep's timezone, minus the minutes of that
  stretch that fall in the rep's scheduled breaks; a rep inside a break is not
  idle. Only a rep CLOCKED IN by punch is measured — lunch, "in by app activity"
  and not-in are never flagged — and a rep the rule cannot measure is never
  flagged (best-effort, the presence posture). It rides the manager dashboard
  only (`idleMin` on Live Status; g33) as an amber chip and a line under Live
  Status. The known blind spot is stated in the chip's tooltip: a long call or
  work outside the app reads as idle. **Alternatives rejected:** an email or
  digest (a 15-minute trigger, one more installable trigger, and a mail per
  false alarm — the operator chose in-app first); measuring from the
  30-minute presence stamp alone (it expires exactly at the threshold, g172).
  **Batch G (operator 2026-11-02 — "condense, archive condensed, then delete;
  the goal is accurate long-term data without bloat"):** the activity record
  the alert and Day Edit read is kept in two tiers. Each night every FINISHED
  day (the rep's own) is condensed into ONE `ActivitySummary` row per rep —
  first and last ping, active minutes and the day's 10-minute map, so Day Edit
  draws exactly what it drew from the raw pings — kept indefinitely; the raw
  pings then age out at 14 days instead of 60. A ping is purged only once its
  day is on file, and a condense that fails purges nothing (a partial run), so
  nothing is ever deleted before it is kept. Day Edit reads the summary first —
  it is the whole day by construction, where raw pings at the window's edge can
  be a part-day — and says from when activity was kept, so "no activity" is a
  verdict only inside that span. The purge has its own budget: at ~55 pings per
  rep per day it would have outgrown the 2,000-row budget it shared with three
  other tabs.
- <a id="a-named-button-shows-its-screenshot"></a>**A button the handbook names shows its locator screenshot on hover, focus or a tap; the full-size viewer is the slideshow (25post round 5, operator 2026-10-23)**
  The operator asked that the screenshots showing where a CRM button is appear
  where the text names it ("Edit Patient (bottom-left)"), everywhere it is
  named. The source marks a mention `{{peek:figure|text}}` — the figure is one
  already in `figures.json`, so there is one image per button and the build
  refuses an unknown one. The three readers each take what they can show: print
  and Word keep the words; the HTML handbook carries each named image once
  (`PEEK`, with its size, so the popover is placed before the image decodes);
  the app gets a `peek:fig-…` link drawn as a focusable span, and the image is
  the manual image the import already stores, fetched only when first shown
  and cited like any `manimg:` key, so the import refuses a file missing one.
  Only the seven small locator crops are named this way: a full-window
  screenshot is unreadable at popover size. The popover is a tooltip, never a
  dialog — it takes no pointer, and Escape takes it down without closing the
  drawer or overlay under it. In the same round the full-size viewer kept the
  caption and opened a slide as its slideshow (count, steps, ← / →, the page
  kept on the same slide), so every slide can be enlarged. **Alternatives
  rejected:** the image inline in each span (twenty copies of seven images in
  the HTML); a CSS-only `:hover` popover inside the text (clipped by the
  scrolling tables the mentions sit in, and nothing on a touch screen).
- <a id="the-handbook-rendering-layer-is-a-shared-partial"></a>**The handbook's rendering layer is one shared partial, and its reach into Reference is a named contract (handbook app HB1.1a, operator 2026-10-28)**
  The stand-alone handbook web app must draw the handbook exactly as Reference
  does, and two copies of a renderer drift (g126). The reader was not separable
  as one block — its 97 declarations reached 48 Reference names, and the
  transitive closure was almost the whole module — so the operator chose a split
  along a seam: `web-app/shared/script_manual_render.html` holds the RENDERING
  layer (`kbMd_` and every block it draws, the image hydrators, the full-size
  viewer, the peek, footnotes, callouts and their styles, including the base
  `.kb-article` typography), moved verbatim and in order, and is included BEFORE
  `kb/script_kb.html`. Its remaining reach into Reference (`kbXrefOpen_`,
  `KB_STATE`) is a list a pin holds and that only shrinks; HB1.1b replaces it
  with host hooks and moves the reader screen behind the same contract. The CSS
  move was checked rule by rule for cascade flips (same specificity, same
  target, an earlier Reference rule that would now win) — one real one, the
  editor preview's decision-checklist labels, is held by a preview-scoped rule
  — and by an old-vs-new pixel comparison of every Reference scenario. Test
  reads of `kb/script_kb.html` go through the harness's `CLIENT_ALIASES`, the
  client twin of the server's `'Code.js'` alias (g113), so no pin depends on
  which file holds a function. **Alternatives rejected:** copying the reader into
  the new app (two readers that drift); shipping the whole Reference client to
  the new app with features switched off (6,800 lines and stubbed server calls).
- <a id="the-handbook-reader-reaches-its-host-through-manual-host"></a>**The handbook reader reaches its host only through `MANUAL_HOST`, and keeps its own state on `MANUAL_STATE` (handbook app HB1.1b, operator 2026-10-28)**
  The reader screen — the chapter masthead and quick cards, the reader bar and
  its feedback, chapter navigation, the scroll-spy, the trail and resume, the
  cross-reference previews and footnote/glossary cards, and their pure helpers
  (block finding, the link scorer, highlighting, natural sort) — moved into the
  shared partial beside the renderer. It had reached Reference by 17 function
  names and 27 reads of `KB_STATE`; each became a named HOOK on `MANUAL_HOST`
  (`state`, `openItem`, `prefs`/`savePrefs`, `markCurrent`, `revealInTree`,
  `treeUpdated`, `printSection`, `printAllCards`, `publishItem`, `suggestEdit`,
  `bookmarkBtnHtml`/`bookmarkBtnPatch`, `recordOpen`, `loadComments`,
  `drawerOpenItem`, `drawerOpen`, `drawerTitle`). Team Tools installs them once
  at load in `kb/script_kb.html`, LATE-BOUND (each calls the Reference function
  by name when it runs), so behaviour is unchanged and a test's stub is still
  what gets called; the handbook app installs its own. Of `KB_STATE`'s fields
  only four are the host's (`tree`, `isAdmin`, `currentId`, `landing` — through
  `state()`); the reader's own (`manual*`, `resume*`, `trail`) moved to
  `MANUAL_STATE`, and Reference reads two of them (`manualMeta`, `manualPart`)
  there. `install` throws on a misspelt hook rather than ignoring it, and an
  uninstalled hook is a harmless default. A pin holds both directions: the
  shared file names nothing Reference declares, and the hooks it calls, the
  hooks it declares and the hooks Team Tools installs are one set. **Alternative
  rejected:** passing the host's whole state object and calling Reference's
  functions directly from the shared file (no seam — the handbook app would have
  had to define forty Reference names to run it).
  **HB1.1c:** what the file needs from its PAGE beyond the hooks — eleven
  `script_core` names (`esc`, `showToast`, `ensureOverlay`/`closeOverlay`,
  `errorStateHtml_`, `loSweep`, the copy helpers, `currentView`, …), `icon`,
  `KB_MANUAL_DIAGRAMS` and nine server functions — is stated in its header as
  SHELL NEEDS, and a pin derives the real list from the code, so the handbook
  app (HB1.2) builds against a list that cannot drift. The rules that style a
  HOST piece inside the reader stay with the host: the bookmark button in the bar
  (`.kb-man-bar .kb-bm.on` — the button is `bookmarkBtnHtml`'s) and Reference's
  page layout around the reader (`.kb-main:has(> .kb-man-top)`).


- <a id="the-handbook-app-is-a-second-project-fed-by-a-derived-copy"></a>**The handbook app is a second project fed by a derived copy of Team Tools' readers — it supplies the environment and never writes (handbook app HB1.2, operator 2026-10-28)**
  `handbook-app/` is its own Apps Script project, because its audience (every
  employee of the domain, ~150) is not Team Tools' roster and a roster gate is
  the first thing every Team Tools endpoint does. It runs as the deployer with
  domain access and two scopes (read-only spreadsheets, the reader's address),
  and reads the same KB spreadsheet by `HANDBOOK_KB_SS_ID`; importing and
  publishing stay in Team Tools. **What it owns** is `Handbook.js`: four
  ENVIRONMENT functions under Team Tools' names — `getEmployeeInfo_` (any
  signed-in caller, never an admin, so drafts are never served),
  `getKbSS_`, `getOrCreateKbSheet_` (reads; a missing tab is named, never
  created) and `fmtDate_` (Team Tools' storage timezone) — plus the public
  endpoints. **What it copies** is written by `scripts/handbook-sync.mjs`: the
  reader partials byte for byte, and `kb_shared.js` — every name `Handbook.js`
  uses that Team Tools' server declares, with everything THAT reaches, by an
  acorn dependency walk that stops at every name `Handbook.js` declares. A name
  shaped `ttXxx_` copies Team Tools' `xxx` under that private name, so the
  handbook's public endpoint of the same name decides what is served
  (`getReferenceItem` answers handbook sections only; `getManualParts` adds a
  chunked cache). The walk REFUSES a copied write (a sheet, property, lock, mail
  or Drive mutation) and a reach into `CONFIG` (the values it needs are picked
  as literals into `HB_TT_CONFIG`); `--check` in CI fails while any copy is
  stale. The handbook's cache is its own, so Team Tools' clears never reach it:
  a publish shows there within five minutes (`HB_CACHE_TTL`, and the copied
  meta cache's `KB_CACHE_TTL`). Feedback, Drive thumbnails and warehouse
  distances answer "not available in the handbook app yet" in the shape their
  caller reads as failure; search arrives with its UI in HB1.4, because Team
  Tools' search writes the search signal and reads synonyms that live in Team
  Tools' Script Properties. **Alternatives rejected:** a hand-written read-only
  server (a second copy of the draft rule, the image checks and the meta cache
  — exactly the two-readers shape of g126); a Library shared between the
  projects (a library runs in the caller's project but its version is pinned
  separately, so the handbook could serve an older reader than Team Tools
  without anything saying so); and copying whole server files (`70_kb.js`
  alone would bring every KB writer and the roster).

- <a id="the-handbook-app-frame-hosts-the-shared-reader"></a>**The handbook app's page hosts the shared reader through the contract, copies Team Tools' page shell, and keeps the chapters in the browser (handbook app HB1.3, operator 2026-10-28)**
  `handbook-app/script_handbook.html` is the reader's second HOST: it installs
  all 18 `MANUAL_HOST` hooks (a pin derives the list from the contract, so a
  hook left to its idle default fails), gives the reader `#kb-main` and
  `#toast-stack`, and owns the frame — the contents, a department picker
  (`umsHbDept`), and a home page with that department's chapter first and the
  changelog entries since the last visit (`umsHbVisit` moves only on a new day,
  so a reload keeps "since"; a first visit shows 30 days; only sections in the
  published tree count). **What the page does not own it copies:** the sync
  extracts the overlay, toast, copy and print functions from `script_core` and
  Reference (`shell_shared.html`) by the same dependency walk as the server —
  now SCOPE-ANALYSED (eslint-scope), so a local that shares a top-level name is
  not a use — and refuses a reach into `KB_STATE` or a call to a server
  function the app does not serve; the page declares `errBeaconSend_` itself
  (Team Tools' beacon writes to its ClientErrors tab). Team Tools' two
  anonymous overlay listeners became `overlayEscapeClose_` / `overlayFocusTrap_`
  so the page can register them. The tokens and styles partials are copied
  whole, so the reader looks exactly as in Reference; the page styles only its
  frame plus `.kb-main` and `.kb-btn`, whose rules are Reference's (the HB1.1c
  host-styling rule). **The chapters are kept in IndexedDB** as the last
  `getManualParts` answer with the server's stamp of it; a visit asks only for
  `getManualStamp` (one cache read while the server's copy is warm) and reads
  the chapters again only when it moved — a failed read falls back to the kept
  copy and says it may be out of date. **Links:** `?s=6.9.3` reaches the page
  through doGet (the page cannot read its own address, g107), resolved by the
  reader's own `kbManualNumberTarget_`; every open pushes the top window's
  address through `google.script.history`, and Back/forward come through its
  change handler; an unknown section says so and shows home. Section feedback
  is hidden until HB1.4 routes it. **Alternatives rejected:** hand-copying the
  shell helpers (two copies of the overlay lifecycle — the g100 family), and
  localStorage for the chapters (a full manual approaches its quota).

- <a id="the-handbook-app-searches-and-takes-feedback"></a>**The handbook app searches with Team Tools' search and takes section feedback into Team Tools' tab — appending only, with the settings it cannot read mirrored into the spreadsheet (handbook app HB1.4, operator 2026-10-29)**
  The operator chose three things: feedback goes to the **same KbFeedback tab**
  (so the existing export and worklist carry it), search uses **mirrored
  synonyms**, and the app's searches are **counted** in the search signal.
  What that took: (1) **Writes, by `appendRow` only.** Two Apps Script projects
  cannot share a ScriptLock, so anything that computes a row position
  (`getLastRow() + 1`, `appendRowsTextSafe_`) could overwrite the other
  project's row. `appendRow` is an atomic server-side append, safe beside Team
  Tools' appends and its purge's deletes. The feedback row is checked by Team
  Tools' own `kbFeedbackEntry_` (split out of `kbFlagItem`, g126 — one rule for
  two writers) and names the reader by address (no roster id). (2) **The
  signal in its own tab, `KbSearchSignalHb`.** Team Tools writes
  `KbSearchSignal` by position under its lock, so a second writer there could
  lose rows; the report (`kbSearchSignalRows_`) and the nightly purge read both
  tabs. The term rides a leading apostrophe — the '@' rule without a position
  to format. The plan (`kbSearchSignalPlan_`: vocabulary terms, no person,
  dedupe) is Team Tools' own. (3) **The mirror.** The synonym groups and the
  auto-tag rules (the signal's vocabulary) live in Team Tools' Script
  Properties, which are per project; `kbMirrorSearchConfig_` writes them as
  one JSON to `KbSearchConfig` A2 when either is saved and on every handbook
  import — only when changed, so a re-import still writes nothing — and the
  save or import says when it could not. The app supplies
  `getKbSearchSynonyms_` / `getAutoTagRules_` from it through Team Tools' pure
  normalizers. (4) **Search** is Team Tools' `searchReference`, copied; the
  app's wrapper drops ordinary Reference articles (it could not open them).
  The scope widened from `spreadsheets.readonly` to `spreadsheets`; a pin holds
  that the hand-written server's only write calls are `appendRow` and creating
  a tab, onto those two tabs. **Alternatives rejected:** a per-chapter owner
  email (no owner list exists, and it spends the deployer's mail quota), and
  writing `KbSearchSignal` directly (the position race above).
- <a id="the-handbook-app-keeps-its-own-people"></a>**The handbook app keeps its own people in its own spreadsheet — a reader picks a department and a manager, the manager confirms, the admin keeps the list of managers (handbook app HB2.1, operator plan 2026-10-28)**
  Training plans, sign-offs and quiz results (Phase 3) need to know whose team a
  reader is on, and the domain has ~150 people nobody wants to type in. So the
  READER says it: on a first visit the home page asks for a department (a
  chapter of the handbook) and a manager, and the manager confirms — or says
  "not my team", and the reader is asked again. A new department or manager
  asks again; saving the same choice keeps a confirmation. (1) **Its own
  store, `HANDBOOK_SS_ID`.** Employee records do not belong in the Knowledge
  Base, which is patient-data-free by policy and shared with Team Tools, and
  the operator controls who can open the Handbook spreadsheet. Only this
  project writes it, so — unlike the KB, where it only appends — this
  project's ScriptLock serialises every write and a row is updated in place;
  each write reads the tab fresh under the lock, and the caller is checked
  before the lock (g17). (2) **Roles.** Admins are `HANDBOOK_ADMIN_EMAILS`, or
  the deploying account while it is unset (the operator, who deploys it —
  HB7.1 moves the deployment, so the property is the lasting form); managers
  are People rows the admin marks, in the app. A manager the admin unmarks
  leaves their people "choose again", DERIVED on read — nothing is rewritten.
  (3) **Honest states** (g128, g122): unset (`setUp: false` — the page asks
  nothing, an admin is told the property), unreachable ("Could not open the
  Handbook spreadsheet") and an edited header row ("…has been edited", read
  as nothing) are three answers, and none of them stops the handbook reading.
  Status is a word, never TRUE/FALSE (g09). (4) **The page** paints the
  profile, "Your team" and the admin's lists as separate sections, so an
  answer to one action never wipes an unsaved choice in another (g141), and
  every action answers with the caller's whole view, applied unless a newer
  one already arrived. **Alternatives rejected:** importing Team Tools'
  roster (most of the domain is not on it, and the projects cannot share a
  store without sharing a lock); managers as a Script Property list like Team
  Tools' `MANAGER_EMAILS` (the admin would have to open the editor; g153 is
  the cost of a list nobody sees); asking the reader for a name (the address
  gives one — `maria.lopez` reads as Maria Lopez).
- <a id="one-quiz-engine-and-the-handbook-s-question-bank"></a>**One quiz engine serves both apps, and the handbook's official quizzes are written in the repo beside the sections they test (handbook app HB3.1, operator plan 2026-10-28)**
  (1) **One engine.** `80_training.js`'s `quizQuestion_` / `quizValidate_` /
  `quizGrade_` / `quizStripQuestion_` / `quizReview_` are pure and read no
  CONFIG, so the handbook app's sync can copy them; Team Tools'
  `trainValidateQuizDef_`, `trainGradeQuiz_` and `trainStripQuizForRep_` are
  the same engine in Team Tools' stored shape, with byte-identical results for
  its single-answer quizzes (their existing pins pass unchanged). The retry
  limit, `trainQuizLockout_`, was already pure and keyed by nothing — the
  handbook keys its attempts by address (HB3.2). The engine adds what the plan
  asked for: multi-select (right only as exactly the right set — partial
  credit would make "choose all" a guessing game) and true/false, an
  explanation per question and the section it tests. The stripped shape is
  whitelist-built (the key, the explanation and the section never leave a
  server before a submit); `quizReview_` gives a wrong answer its explanation
  and section, never the right option (TRN-1's rule: no answer key by
  elimination). (2) **The bank is repo data.** `manual/data/quizzes.json`
  names sections the way the chapters do (`§8-2.3`), so a quiz changes in the
  same commit as its section, and `manual/quizzes.py` fails the export on a
  section that does not exist — the cross-reference rule. Its limits mirror the
  engine's and are pinned equal (g126: two readers, one rule). (3) **It rides
  the one upload.** `manual.json` carries the checked quizzes with each section
  resolved to the app's `{id, anchor}`; Team Tools' Import checks them again
  with the engine (a section must be one of the file's own articles) and
  stores them in `ManualQuizzes` — text cells, rewritten only on a change, so
  a re-import writes nothing (M1's rule). The tab holds the keys and never
  reaches a client. **Alternatives rejected:** quizzes in `ManualMeta`'s one
  JSON cell (it is already near its limit, and every reader would pay for the
  keys it must not see); a separate quiz upload (two files to keep in step);
  writing the bank before HB3.5 (questions need the operator's review first).
  **HB3.5 (operator 2026-10-30):** every quiz carries a REQUIRED `status`,
  `draft` or `published`; a draft is checked like any quiz and never exported,
  so approval is one field and a quiz with no status is an error rather than a
  silent publish. Rejected: a separate drafts file (two copies to move a quiz
  between, and a draft that skipped the section check).
- <a id="quizzes-are-taken-in-the-handbook-app"></a>**Quizzes are taken in the handbook app: shuffled in the browser, graded by the shared engine, attempts and resets in the app's own spreadsheet (handbook app HB3.2, operator plan 2026-10-28)**
  (1) **The quizzes are read, the attempts are the app's.** `Quiz.js` reads the
  KB's `ManualQuizzes` (Team Tools publishes it — HB3.1) and appends attempts
  and resets to `QuizAttempts` / `QuizResets` in the Handbook spreadsheet, under
  the app's own lock; the reader is named by address, times are numbers and
  Passed a word (g09). The engine, the retry limit and the tab reader are Team
  Tools' functions copied by the sync — a pin holds that Quiz.js declares none
  of them. (2) **The shuffle is the browser's.** The page shuffles questions
  and options (`hbQuizOrder_`; a true/false keeps True, False) and sends the
  answers in the quiz's ORIGINAL order (`hbQuizAnswers_`), so the server keeps
  no sitting between open and submit, and a reload is simply a new shuffle.
  (3) **TRN-1's rules, unchanged:** three failed attempts, then 24 hours from
  the last; a pass starts the count over; a submit while locked is refused
  and NOT recorded; a wrong answer shows its explanation and a link to its
  section, never the right option. (4) **A reset is the confirmed manager's**
  (still a manager) **or an admin's** — not a pending request's chosen
  manager, not another manager's; the attempts are kept, a reset row only
  starts the count over. The people view lists each manager's own locked-out
  people. (5) **Honest states:** no Handbook spreadsheet lists the quizzes but
  cannot take one; an unreachable one is said; a quiz row that will not parse
  is counted, never served; a failed list load keeps the quiz bar it had and
  says so in the list (g129); every answer is for its own view (g81).
  **Alternatives rejected:** recording attempts in Team Tools' QuizAttempts
  (keyed by roster id, and two projects cannot share its lock); a
  server-remembered shuffle (state per sitting for no gain); showing the right
  option after a final attempt (the next 24-hour set would start with the key).
- <a id="training-plans-reach-the-authors-own-team"></a>**Managers write their own quizzes and build training plans; a plan reaches the author's own confirmed team, resolved when it is read (handbook app HB3.3, operator plan 2026-10-28; answers 2026-10-29)**
  The operator's three answers: (1) **a chapter or section item is done when
  the reader marks it read** — a button, honest about what it proves; HB3.4's
  versioned sign-off upgrades it. A quiz item is done when it is passed.
  (2) **A manager's department assignment reaches their own confirmed team in
  that department; the admin's reaches everyone in it** — and people named one
  by one are likewise the manager's own team. (3) **A manager's quiz is seen
  only by the people a live plan assigns it to, its author and the admin**, so
  the Quizzes list stays the official ones for everyone else. Mechanics:
  `Training.js` keeps three Handbook-spreadsheet tabs (TeamQuizzes, Plans,
  ReadMarks), each record's body one JSON cell — a title like "3/4" or a due
  date never coerces (g144/g13) — updated in place under the app's lock after
  the caller is checked (g17). **Recipients are resolved at READ time** from
  the author's current team (`hbAuthorTeam_` → `hbPlanRecipients_`): a new
  confirmed member in a department picks its plans up, someone who changes
  team stops receiving the old manager's, and an unmarked manager's plans reach
  nobody — nothing is rewritten. A team quiz is graded by the same engine and
  taken through `Quiz.js` by id under the visibility rule; its key reaches only
  the editor of its author or the admin. Read marks are append-only (the latest
  per reader and item wins), so one mark serves every plan that names the item.
  Archiving keeps attempts and marks; an archived quiz is never offered and an
  archived plan reaches nobody. The editors are overlays that ask before
  discarding (g166). **Alternatives rejected:** freezing recipients at save
  time (the team changes; a plan would silently miss new people); counting a
  section as done on opening it (proves a click); team quizzes in the Quizzes
  list for everyone (the operator's choice — and a manager's quiz is written
  for one team).
- <a id="sign-offs-are-versioned-and-reminders-ship-off"></a>**"I've read this" is recorded against the section's version and asks again only for a retraining change; reminder emails ship built but off (handbook app HB3.4, operator plan 2026-10-28; answers 2026-10-29)**
  The operator's two answers: (1) **the sign-off REPLACES HB3.3's Mark as read**
  — one "I've read this" in the bar above every section and on each reading
  item in My training, so there is one notion of "read", not two; (2)
  **reminders are built, and off** — the code and its two permissions ship,
  nothing is sent until `HANDBOOK_REMINDERS=on` and the trigger is installed.
  Mechanics: the sign-off appends to `ReadMarks` with the section's VERSION
  (`hbStamp_` of its text; a chapter's is the stamp of its sections' stamps),
  so the record says WHAT was read, not only that a button was pressed. **What
  asks again is the changelog's retraining flag, not the version**: a
  retraining-flagged entry dated after the day it was signed (in the app's
  timezone) turns the item to `resign` and its plan item back to not done; a
  version change without the flag only adds "it has been updated since" — a
  typo fix must not send the whole team back to re-read. The manager view
  (`hbTeamProgress`) derives everything from the same context as My training
  (`hbProgressCtx_` / `hbPlanProgress_`), so the two cannot disagree. Export is
  **Copy table** (`tsvRow_`, formula-safe — g144) with Download CSV beside it,
  because a download from inside the Apps Script iframe is not guaranteed.
  Reminders: `hbSendTrainingReminders` and `installHandbookReminders` are
  reachable by `google.script.run` (g143), so both refuse any caller whose
  active user is not the effective user — only the deployer, or the deployer's
  trigger (g26); one email per reader per day (`HANDBOOK_REMINDERS_LAST`), plan
  titles escaped, no answers or typed text. **Alternatives rejected:** asking
  again on every version change (punishes typo fixes); a separate sign-off
  beside Mark as read (two buttons that mean nearly the same); reminders on by
  default (they spend the deployer's shared email allowance — the operator's
  call to make).
  **Amended (cycle 26 F49).** What asks again is still the changelog's
  retraining flag and never a bare version change — but it is no longer
  judged by a date. A mark records the retraining state it saw, and the page
  sends the version of the text it showed; see
  [the Batch 7 decision](#c26-a-handbook-sign-off-is-of-the-text-shown).
  The reminder ledger, outcome and link changed in the same batch (F54).
- <a id="bookmarks-follow-the-account-notes-stay-in-the-browser"></a>**Bookmarks follow the reader's account; notes stay in the browser unless the reader turns on syncing behind a patient-information warning (handbook app HB2.2, operator plan 2026-10-28)**
  The plan's two answers: bookmarks are synced to the account, and notes are
  "kept in the browser by default; syncing is optional and warns against
  patient information". A bookmark names a published section and carries the
  handbook's title (never the page's); the reader bar's star reaches it through
  `MANUAL_HOST`'s bookmark hooks, the same contract Team Tools fills with its
  own. `Saved.js` keeps one Bookmarks row per reader (a JSON list, updated in
  place) and one Notes row per reader and section (a JSON body, so a note never
  coerces — g144). **Sync is a merge, not a copy:** per section the later note
  wins, and a deletion is a tombstone (empty text, its time) so it reaches the
  other side; the page's merge mirrors the server's and a pin holds them equal
  (g120). Turning sync on sends this browser's notes and keeps the answer;
  turning it off REMOVES the account's copies, because "off" should mean the
  spreadsheet no longer holds them. While the Handbook spreadsheet is unset the
  browser keeps the bookmarks and syncing is not offered; an unreadable
  bookmark row is an error, never "none" (g53). **Alternatives rejected:**
  syncing notes by default (the operator's choice — the spreadsheet is not a
  PHI store); a last-write-wins upload of the whole map (a second computer's
  older copy would erase newer notes); keeping the account's copies when sync
  is turned off (a reader who turned it off to remove them would be surprised).
- <a id="display-settings-stay-in-the-browser-and-read-aloud-is-the-browsers"></a>**Display settings are attributes on `<html>`, kept in the browser and applied before first paint; read aloud is the browser's own speech, a block at a time (handbook app HB2.3, operator plan 2026-10-28; answers 2026-10-29)**
  The operator's answers: the settings are remembered **in this browser** (no
  server, no tab); the easier-reading font is **Atkinson Hyperlegible**; read
  aloud may use **any voice** the browser offers (the handbook is PHI-free, so a
  network voice is acceptable). Mechanics: each setting is one `data-hb-*`
  attribute on `<html>`, and `hbDisplayAttrs_` is the ONE place that decides
  them — the page stores the attributes beside the prefs, and `index.html`'s
  head applies exactly what was stored (names `data-hb-[a-z]+`, plain values
  only) before first paint, so the page never flashes the old look; a pin holds
  the head's filter and the stylesheet to every attribute the page can write.
  Text size scales the ROOT font size, so the rem-sized reader grows while the
  px-sized chrome stays put; high contrast re-points the neutral tokens for
  light and for dark (each scoped, so neither overrides the other); reduced
  motion is the tokens partial's reduced-motion rule, forced. Read aloud speaks
  the section's title, then each paragraph, list item, heading, table row and
  caption — hidden slides, buttons and screen-reader-only text left out — in
  pieces short enough that Chrome does not cut an utterance off (a sentence
  ends at punctuation followed by a space, never inside "3.1" or "$1.50");
  every navigation stops it, and a late `onend` after Stop speaks nothing
  (a sequence guard). **Alternatives rejected:** the account for the settings
  (the operator's choice — one more request per visit for something a reader
  sets once); scaling the whole page with CSS zoom (it breaks the layout's
  breakpoints); speaking a section as one utterance (Chrome stops a long one
  part-way).

- <a id="axe-gates-every-handbook-screen-and-the-accent-ink-is-darker-in-light-mode"></a>**axe gates every handbook screen in CI, focus follows the reader, and link and primary green is `--accent-ink` — the darker accent in light mode, in both apps (handbook app HB2.4, operator plan 2026-10-28; answers 2026-10-30)**
  The operator's answers: fix the contrast in **both apps** (the shared rules,
  so Team Tools' links and modal primary buttons are the darker green in light
  mode too; dark mode untouched), and give an overflowing table a Tab stop **in
  the shared reader**, only when it actually overflows. Mechanics: axe-core is a
  pinned dev dependency of `test/visual`, and `shoot.mjs --axe` runs it over
  every `handbook-*` scenario (WCAG 2.1 A + AA tags) after the scenario's post
  hook — no screenshots, exit 1 on any violation or when no scenario matched —
  in the visual-layout CI job, after the layout gate and even when it failed.
  The accent `#0f8a52` is 4.4:1 under white text and on white, so
  `--accent-ink` is `--accent-2` in light mode and `--accent` in dark; it is
  declared on both `html` and `body` because a `var()` resolves where it is
  declared and the palettes and mode are set on both. The Profile badge's count
  is drawn by `::after { content: attr(data-n) }` because axe's
  label-content-name rule reads an `aria-hidden` child's text as visible text
  all the same. Focus moves only on a navigation the reader made (a click, a
  link, a search result) — never on Back, a repaint or a scroll — and a
  section's heading takes it straight after
  `kbOpenManualSection_` paints it. The reading area stopped
  being a live region: every repaint was being read out whole. **Alternatives
  rejected:** axe on Team Tools' scenarios too (the plan scoped this to the
  handbook; Team Tools' screens have not had the pass, so the gate would start
  red); a darker `--accent` itself (it is the fill of every chip, badge and
  ribbon, and only text needs the 4.5:1); a Tab stop on every table (a reader
  tabbing through a section would stop on tables that do not scroll).

- <a id="the-form-library-reads-the-repo-s-forms-folder"></a>**The handbook's form library reads the repo's existing `forms/` folder, rides the manual import into a ManualFiles tab, and is drawn by pdf.js on the page's own thread (handbook app HB4.1, operator plan 2026-10-28; answers 2026-10-30)**
  The operator's answers: the EAA and the PT/OT Rx; the PDFs come from the
  `forms/` folder Team Tools already attaches to external emails (one copy of
  each, not a second set under `manual/`); build everything now, and the
  operator tests Download after deploying (the plan's "test a download first"
  could not be run from the repo). Mechanics: `manual/data/forms.json` lists
  the forms and the sections that offer them; `manual/forms.py` checks the
  list at export; `manual.json` carries each PDF as a data URI; the import
  stores them in `ManualFiles` in the `ManualImages` row shape, so the images'
  ledger (`kbImageTabLedger_`) and reader (`kbImageTabServe_`) serve them
  unchanged — the title, summary and sections ride trailing columns because
  the `ManualMeta` cell, the obvious home, is at 42,000 of its 45,000
  characters. The viewer loads pdf.js 3.11.174 from a CDN only when a form is
  first opened, and loads its worker code as a plain script so it runs on the
  page's thread: the Apps Script sandbox cannot start a Worker from another
  origin. `isEvalSupported: false` keeps a PDF's font code from being
  evaluated. Download is a blob link; the page cannot tell when the sandbox
  blocks it, so its message says what to do if nothing arrives. The visual
  harness serves the same pdf.js build from `node_modules` in place of the CDN.
  **Alternatives rejected:** the browser's own PDF viewer in an iframe
  (Chrome will not run it inside a sandboxed frame); pdf.js inlined into the
  page (a megabyte on every visit for a page most readers never open);
  `manual/forms/` copies (two copies to keep in step); a separate catalog tab
  (a second tab to keep consistent with the bytes); filling forms (HB4.2).
- <a id="the-handbook-app-wears-team-tools-frame"></a>**The handbook app wears Team Tools' frame, and its home is a shelf whose default view is the team's lookups on calls (handbook refresh HBR1, operator 2026-11-02)**
  The operator asked for a less basic handbook app. Four mockup rounds (the
  handoff in `docs/design_handoff_handbook_refresh/`) settled it:
  - **Team Tools' styling, not a second product.** A bold direction with a dark
    rail read as a different app; the agreed middle ground keeps its layout and
    colour (a hero, tinted chapter tiles, chapter-coloured headers) inside Team
    Tools' chrome — Inter Tight, the spaced mono labels, the light rail with its
    `inset 3px` active row, the green dot, `#0f8a52`, its radii and light
    shadows. A light rail in both modes: a dark rail in one app is the biggest
    tell, and a light rail in dark mode glares.
  - **No dark-gradient header cards.** The operator found them "too striking …
    cheap looking"; hero C is a plain card in both modes, and every later
    header (the section banner, quiz heads, the result) takes a wash of its
    chapter colour instead (Batches 2–4).
  - **The shelf's default is "On calls".** A shelf of the reader's progress stops
    saying anything once everything is read. The app has no record of call
    TYPES — DQE is one row per agent per day, transfers cover four queues, and
    call notes are PHI in per-rep sheets — so the default view counts what IS
    recorded and PHI-free: Team Tools' drawer opens of handbook sections
    (`KbViews`, context `drawer:<view>`), per chapter, team-wide, over 30 days,
    labelled *most looked up on calls*. My reading is the alternate. Fewer than
    50 lookups opens on My reading and says why; the read is by date, cached an
    hour, and a failure is never cached.
  - **Late answers patch, never redraw.** Home holds a search box; the shelf, Due
    for you, the meta and the reader's name arrive after it and each repaints
    only its own box (g141). Typing there hands over to the bar's box, words and
    caret, when the results replace home.
  - **The reader's scroller keeps Reference's padding** (18px / 22px): the shared
    reader's sticky bar sits at exactly that offset (g162).
- <a id="the-handbook-app-dresses-the-shared-reader-on-its-own-side"></a>**The handbook app dresses the shared reader on its own side, and a reader's missing topic reaches Team Tools' request queue (handbook refresh HBR2, operator plan 2026-11-02)**
  The section page in the mockup is Team Tools' shared reader. Changing that
  partial would change Team Tools' Reference too, so Batch 2 is host-side only:
  - **CSS on the reader's own markup**, scoped to the handbook page — the
    masthead as a banner (its `kb-man-pN` class gives the colour and, one rule a
    chapter, the faint number; it needs `flex-shrink: 0` and is the container
    for its index's `@container` query), the section heads' rule. Print keeps
    its own block: the banner is screen-only.
  - **What the host owns, rebuilt** — the tools bar (#hb-quizbar) and a side
    column painted from what the page already holds: the quiz list, the form
    library, and the section's own rendered headings and `.kb-xref` links. It
    follows `MANUAL_HOST.markCurrent`, so it is always the section in view.
  - **Previous / next** are the reader's own ‹ › and its end-of-chapter card;
    nothing new was drawn.
  - **Suggest a topic** appends to Team Tools' `KbContentRequests` in its own row
    shape, so the requests land in the queue managers already work — the
    handbook-app posture of HB1.4 (appendRow only; the projects' locks do not
    exclude each other). The reader is named by address (there is no roster),
    the topic rides an apostrophe (g144), and the search typed is never sent or
    stored (F9, g146): the dialog starts empty.
- <a id="the-handbook-app-quizzes-are-cards-and-a-sitting-is-one-question-a-screen"></a>**The handbook app's quizzes are cards, a sitting is one question a screen, and the result lists every answer — never the right option (handbook refresh HBR3, operator plan 2026-11-02)**
  Batch 3 of the handoff (`docs/design_handoff_handbook_refresh/`), all in the
  handbook app's own page; Team Tools is untouched.
  - **The list is cards**, in the contents' order: a light head washed in the
    quiz's chapter colour (its `kb-man-pN` class) with the chapter's big faint
    number, a kicker (the chapter, or "Team quiz · author"), a pill for where
    the reader stands (Passed / Try again / Locked; none before a first try), a
    score ring (the best score; "—" never taken, red under the pass mark), one
    action, and Last taken / the section to review / Locked until. One pure rule
    decides the card (`hbQuizCard_`), one the filter (`hbQuizFilter_` — All, To
    do (anything not passed, a locked quiz included), Passed). "More quizzes"
    names the chapters that have no official quiz. The server adds one field,
    `lastMs`, to a reader's standing.
  - **A sitting is one question a screen** with a progress strip (answered,
    current, to come), Back / Next — Next asks for an answer, Back keeps every
    choice — and Submit on the last. The inputs stay real radios and
    checkboxes, visually hidden INSIDE their positioned label (g171); focus
    moves to each question, and a heading that took focus from script shows no
    ring (HBR1's rule). **Leave quiz** goes straight back with nothing chosen and
    asks first when answers would be lost (g166's spirit — leaving uses no try,
    nothing is recorded until Submit).
  - **The result** is a light card in the chapter colour with the score ring and
    what happens next (tries left, the lock, Try again only when one is left),
    then every answer in the order the reader saw it: the question, what they
    chose in words, right or missed, and for a miss its explanation and a link
    to its section; Review opens the first miss's section. **Never the right
    option** (TRN-1, unchanged): only what the reader chose is named, and a
    right answer carries no review even if the server sent one.
  - **Decision 4 over shot 09.** The mockup's sitting header is a dark gradient
    bar; the handoff's decision 4 says every header card is light with a chapter
    wash, never a dark gradient — the decision wins. **Since 2026-11-11 there is
    no gradient at all** (the operator: the gradient look read as cheap — the
    handoff's decision 13): the quiz card heads, the sitting header and the
    reader's chapter banner are a flat light tint, the result card and the home
    chapter tiles a white card with a chapter-colour rule along the top. The
    score ring and the shelf spines keep their fills (a ring, a level — no fade);
    the `Handbook flat` pin holds it. "Your manager
    has been told" (shot 10) is not said: nothing tells a manager.
- <a id="the-handbook-app-training-profile-saved-forms-and-display-are-cards"></a>**The handbook app's Training, Profile & team, Saved, Forms and Display pages are flat cards, and the panel gains a theme (handbook refresh HBR4, operator plan 2026-11-02)**
  Batch 4 of the handoff, the last of its screens, all in the handbook app's
  own page and flat throughout (decision 13). Nothing it stores changed but one
  display setting.
  - **Training** opens on My training for a reader and on **My team** for a
    manager or the admin, with a switch between them (`hbTrTabs_`). My team
    leads with four tiles counted by ONE pure function from the progress
    payload (`hbTeamTiles_`: on track = no overdue plan and nothing to re-read;
    the pass rate is passed over assigned quizzes, `null` with none). The
    table keeps every column and the Copy / CSV and reminders, now with an
    avatar, a bar, and chips. An overdue row is marked by an inset red rule,
    not a tint — a tint under the red and amber chips failed axe's contrast in
    dark mode.
  - **Profile & team** is a profile card (avatar, tags, the Department and
    Manager rows) with a Display row that says the current settings; a join
    request is a card with Not my team / Confirm (`hbPersonCardHtml_`), the
    confirmed team a grid.
  - **Saved** is Bookmarks and My notes side by side; a note is drawn as a
    sticky note in a FIXED yellow with a fixed ink (g58 — the colour does not
    flip, so neither does its text). The star that removes a bookmark says what
    it removes to a screen reader.
  - **Forms** are cards with a drawn page in the chapter colour (CSS, not a
    thumbnail of the PDF — drawing one would load pdf.js for the list, which
    HB4.1 loads only when a form is opened). The viewer names its pages and
    steps through them; which page is in view is one pure rule
    (`hbFormPageIndex_`, the last page whose top is within 8px of the scroll),
    and the scrolling body is a focusable labelled region (axe).
  - **Display** gains a **theme** — System, Light, Dark — the one new stored
    field (`theme`, '' = follow the device), applied by `hbApplyTheme_` and by
    the page's head script before paint, so a dark choice never flashes light.
    Size is a slider whose `aria-valuetext` is the size's name; the three
    toggles are switches (`role="switch"`). The System swatch is split by a
    pseudo-element, not a hard-stop gradient (decision 13).
  - **Visually hidden headings** use `.hb-vh`, which is NOT absolutely
    positioned (g171).
- <a id="coaching-keeps-a-one-on-one-log-and-a-cadence"></a>**Coaching keeps a 1-on-1 log with a per-manager cadence, and a coaching item may carry one screenshot in the HR store (Batch F, operator 2026-11-02)**
  The operator asked for a "Last 1-on-1" date, reminders for managers, an
  adjustable cadence, and an optional screenshot on a logged issue.
  - **A log, not a date field.** Each 1-on-1 is a row in the HR store's
    `OneOnOnes` tab (the date it was held, the rep, who logged it, an optional
    note in a plain-text cell). "Last 1-on-1" is DERIVED — the newest row that
    is not void and not after today — so a mistaken entry is voided, never
    edited, and the history is the HR record. Only the rep's roster manager
    (column M) logs one; the logger or that manager may void it.
  - **The cadence is the manager's** (`CoachingSettings`, one row per manager,
    default `CONFIG.COACHING_ONE_ON_ONE_DAYS`, 0 = off) — a tab, not a Script
    Property (g07: the editor's page had filled).
  - **One due rule** (`coachOneOnOneStanding_`) serves the board, Needs-you,
    the daily brief and the standalone overdue digest the brief suppresses —
    so the two digests carry the same line (g151). A rep with no 1-on-1 on
    record is DUE: "never" is not "not yet", and the reminder ends the moment
    the manager logs one or sets the cadence to 0. Needs-you is ONE item per
    manager (a count and the first names), overdue only once someone is past a
    real due date. No reminder carries a 1-on-1's note.
  - **The screenshot** is fitted in the browser by the article-paste fitter and
    stored in the HR store's `CoachingImages` tab in the KbImages row shape
    (Drive is disabled on this domain, DRV-1) — BEFORE the coaching row that
    names it, so an item never points at bytes that are not there, and a
    screenshot that cannot be stored logs nothing. It is read only through
    `getCoachingImage`, which asks the item's own visibility rule (the rep
    while the item is not void, or a manager `coachCanManagerSee_` admits),
    and is never put in the shared ScriptCache (`spec.noCache`). Kept forever,
    like the rest of the HR store. **Alternatives rejected:** a "last 1-on-1"
    cell per rep (no history, and a typo erases the real date); counting a
    rep's first 1-on-1 from the deploy (a team with none on record would never
    be reminded); attaching a screenshot after the item is logged (not asked
    for — a later ask).
- <a id="an-employee-doc-may-be-issued-as-a-pdf"></a>**An employee document may be issued AS A PDF: its bytes are bound by SHA-256 through the frozen body, its fields may be highlighted boxes on its pages, and a signed one has a certificate PDF (Batch H, operator 2026-11-02)**
  The operator's PIP is a Google Doc they can export, "future forms could be
  PDFs, so it needs to at least work with PDFs", and they wanted "highlighted
  text boxes to indicate those are the ones that need to be completed (like a
  date field)".
  - **Storage without Drive** (DRV-1): the PDF is stored in the HR store's
    `EmpDocFiles` tab in the KbImages row shape, keyed by its SHA-256 and
    append-only, BEFORE the document row that names it (a trailing `PdfKey`
    column) — a PDF that cannot be stored issues nothing. Cap 4 MB.
  - **The signature binds the exact bytes.** The SHA-256 is computed over the
    file's BYTES (so anyone can check it with a standard tool) and the frozen
    body ENDS with a line naming it (`empDocPdfLine_`), so the existing content
    hash — and through it every signature hash — covers the PDF without a new
    hash format. Every read (`getEmpDocPdf`) and every signature
    (`acknowledgeDoc`) re-hashes the stored bytes against that line; a file
    that is missing, unreadable or different is said and never signed, and
    `verifyDocSignature` reports it (unreadable as unknown, g128).
  - **Field boxes** are ordinary fields with a `box` — a page and a rectangle as
    fractions of the page, rounded to four places so the hashed JSON is stable
    — drawn by the manager on the pdf.js-rendered pages and filled in place by
    the employee (an input sized to the box, named for a screen reader); their
    answers are the same validated, attested responses as any field. A box is
    refused on a written document and on a template.
  - **The certificate** (`getEmpDocCertificate`) is HTML made into a PDF by Apps
    Script's own conversion — the route the forms module already uses on this
    domain: the document, employee, issue and signature times, the PDF's and the
    signature's hashes, the signature image and every response. A failed
    conversion is named. Downloading it, like the handbook's forms (HB4.1), may
    be blocked by the page's sandbox; the viewer says so.
  - **Alternatives rejected:** stamping the signature and answers INTO the PDF
    (needs a PDF library server-side, which Apps Script lacks, or Drive);
    converting the PDF to markdown (loses the layout the boxes point at);
    hashing the base64 text (not checkable against the file with a standard
    tool); PDF templates (not asked for — templates stay written documents).
- <a id="ed1-signature-boxes-and-page-sized-box-text"></a>**A signature or initials box is filled by the sign panel, and a box's text is sized in points of its page (ED1, operator 2026-11-05)**
  The operator's notes after the first real use of Batch H: "box type
  'signature' … that allows for mouse-drawn signature", "color-code by box
  type", "sizing those boxes is a bit hard to gauge and may appear awkwardly",
  and "a 'paragraph' box … overfills the allotted box size; what happens?"
  (answer before this: the read-only view cut it off).
  - **Signature and Initials are box types, not typed fields.** They exist only
    as boxes on a PDF that requires a signature (`empDocValidateFields_`,
    `empDocValidateIssue_`), store no response, and are filled by what the
    employee draws in the sign panel — the signature once, the initials once on
    a second, smaller pad shown only when the document has an initials box —
    painted live into every such box. The initials are kept in DocSignatures'
    trailing `InitialsDataUrl` column and appended to the signature hash behind
    their own tag ONLY when present, so every signature made before them still
    recomputes to its stored hash. A pad's export is trimmed to the ink, so a
    signature fills its box.
  - **Colour says the type.** Fixed colours (the page is paper in every theme,
    g58) with a legend in the issue form and above the reader's pages; an
    optional box is dashed, a required one solid.
  - **A box's text is sized against its PAGE.** Each drawn page is a size
    container carrying its width in points, and box text is `100cqw × size ÷
    page width`, so 10pt is 10pt of that page on any screen — what the manager
    sees when placing a box is what the employee types into. The text shrinks
    to a 7pt floor before it overflows; a fill box is capped at what fits at
    the floor (a counter appears near the limit); a read-only answer that still
    overflows is marked on the page and listed in full beneath the pages.
  - **Boxes are made in points.** A tap places its type's standard size in
    points (the same box on Letter and A4) and a drag shorter than one line is
    raised to it; each box field states its size in inches and roughly how many
    characters it holds.
  - **Deferred to ED2/ED3:** moving and resizing a box, zoom, detecting a PDF's
    own form fields, and a filled PDF with the answers stamped in.
- <a id="ed2-box-editor-and-zoom"></a>**A placed box moves and resizes on a 1/8-inch grid of its page, the pages zoom, a chosen PDF is warned about, and a fillable PDF's own fields are offered as boxes (ED2, operator 2026-11-06)**
  The plan's ED2: "move and resize handles, snap to 1/8 inch, arrow-key nudge,
  duplicate; zoom (fit width / 100% / in / out) in the issue form and the
  reader; warnings on upload (non-Letter/A4 pages, rotated pages, tiny text),
  boxes off the page refused; a fillable PDF's own form fields offered as boxes".
  - **The grid is the page's, in points.** A box is still a page and fractions
    of it (Batch H), so the grid is 9 points of THAT page (`ED_BOX_GRID_PTS`):
    dragging a box moves its corner onto the grid, dragging its corner handle
    moves the bottom-right edge onto it, and Alt places it freely. The pure
    `edBoxMoved_` / `edBoxResized_` clamp the whole box onto its page and never
    make it smaller than one line of its type or 1/4 inch wide. Creating a box
    by a drag is unchanged (ED1's point sizes), so a box is snapped the first
    time it is moved. A box stays on its page; moving it to another page is
    remove-and-place.
  - **The keyboard is the precise path.** A placed box is focusable; the arrow
    keys move it one grid step and Shift with them resizes it (`edBoxNudge_`).
    Each change repaints the layer and puts focus back on the box (g141).
  - **Duplicate copies under.** The copy goes one grid step under the original
    (the next row of a form), else above, else beside it (`edBoxDuplicate_`), is
    named the next in its series (`edBoxDupLabel_`), listed after it and
    selected. It and the form-field offer stop at the server's field cap
    (`ED_FIELD_CAP`, pinned to `EMPDOC_FIELD_CAP`).
  - **Zoom redraws canvases only.** The pages are kept on the host
    (`host._edPdf`); a zoom sets each page's width (100% = 96 px an inch, + and
    − step 50%–300%, Fit width = the column) and redraws only the canvases, so
    the box layers — and in the reader what the employee has typed — stay the
    same nodes. Box text was already sized in container units of the page
    (ED1), so it scales with it. A zoomed document scrolls sideways inside its
    column.
  - **Warnings advise, never block.** After a PDF is drawn, pdf.js's own
    reading of each page gives `edPdfWarnings_` its size (neither Letter nor
    A4, either way up), its stored rotation, and its text sizes (a median under
    7 pt). Each warning says what may go wrong and what to do; pages with the
    same warning are named together. A scan has no text and is not judged.
  - **A fillable PDF's fields are offered, not applied.** `edPdfFormBoxes_`
    reads pdf.js's widgets: a text or choice field becomes a text box (a
    paragraph when multi-line, a date or initials when its name says so), a
    signature field a signature box; checkboxes, radios and buttons have no box
    type and are counted in the offer; a field shown twice is one box. Each is
    named by its tooltip, or its name made readable, and sized up to one line.
    The manager presses "Use them as boxes" and checks each.
  - **Off the page is refused twice.** The client refuses an Issue whose box is
    past the PDF's last page or edge (`edBoxesOffPage_`) and sends the page
    count pdf.js read; the server bounds every box by the bytes' own page count
    where the page tree is written in the clear (`empDocPdfPageCount_`), else
    the browser's count, else only `EMPDOC_PDF_MAX_PAGES`
    (`empDocPdfPagesOf_`) — a PDF that keeps its page tree in a compressed
    object stream cannot be counted on the server, and that is said rather than
    guessed. A box on a page the PDF does not have would never show, and a
    required one could never be completed.
- <a id="ed3-finished-documents"></a>**A finished document's copy is built in the browser from the verified original, printed or emailed from a preview, and labelled a copy — the certificate stays the record (ED3, operator 2026-11-06)**
  The plan's ED3: "Filled copy built in the browser (answers and signature
  drawn in, an overflow page, the certificate appended, labelled a copy);
  Print with preview; Email with preview (the employee, optionally managers,
  an outside address only after a confirm, audit row, attachment size limit)".
  - **Made in the browser, never stored.** A signed or completed document's
    reader offers Print… and Email…; both open a preview of a copy made then
    by pdf-lib (`edBuildCopy_`): for a PDF document, the original re-fetched
    (the server re-hashes it) and hashed again in the browser against the
    SHA-256 the document names — a mismatch makes no copy — with every answer
    and the signature and initials drawn into their boxes; for a written
    document, its text set on Letter pages (`edMdBlocks_`: headings, list
    items, paragraphs), its answers and drawings after it. The certificate
    (`getEmpDocCertificate`) is appended. Nothing about the copy is kept on
    the server; the HR record and the certificate are unchanged.
  - **The same box rules as the screen.** `edFillLayout_` sets an answer at
    10 pt shrinking to 7 (ED1's sizes) against the real font's widths; what
    still does not fit is cut with "…" and set in full on an answers page,
    which also carries any field with no box. A date is written MM/DD/YYYY.
    A character the standard font cannot write becomes "?" (`edWinAnsi_`),
    never a failed build.
  - **A page stored turned is followed.** A box was placed on the page as
    pdf.js shows it; `edFillPoint_` maps that point into the PDF's own space
    for a stored rotation of 0/90/180/270 and an offset crop box (pinned
    against pdf.js's own conversion), and text and drawings are turned the
    same, so they read upright where they were placed. ED2's upload warning
    for rotated pages stays — it still helps the issuer check.
  - **Every page says it is a copy.** `edCopyLabel_`: "COPY · made <date>
    from the signed original (PDF SHA-256 …) · the certificate is the record",
    at the foot of every page, the certificate's included; the file's title
    and name say copy.
  - **pdf-lib is pinned like the intake reader.** Fetched only when a copy is
    first made, from `cdn.jsdelivr.net/npm/pdf-lib@1.17.1` (the npm file, so
    the bytes are the package's), its SHA-256 checked before it runs and run
    from those bytes; a failed load is not kept (g129). The test harnesses
    install the same version, and a pin hashes the installed file.
  - **Print through the one print block.** The pages are drawn as images
    into a print-only container that becomes the one print subject
    (`kbPrintEls_`, print rule 8) — measured in Chromium: one page a sheet,
    the preview and its buttons left out. Download gives the PDF itself.
  - **Email: one builder for the preview and the send.** `emailEmpDocCopy`
    with `preview` returns exactly what would be sent (To: the employee; Cc:
    the issuer and the roster manager when chosen, and up to five other
    addresses); an address off the org's domains is shown and needs a
    confirm, and the server refuses it without `outsideOk`. The send attaches
    the copy's bytes (a PDF within `EMPDOC_COPY_MAX_BYTES`, 10 MB — larger is
    refused with "download it and attach it yourself", and the client
    disables Email), through `sendRepEmail_` (the sender's identity and their
    own copy), and writes an `EmpDocCopyEmailed` audit row with the document,
    the copy's SHA-256 and size, the org addresses and only the domain of an
    outside one (g36) — never contents. Who may email it is who may read it:
    the owner, or a manager `empDocCanManagerSee_` admits.
- <a id="ed4-letterheads-and-formatting"></a>**A letterhead dresses an employee document — the admin keeps them, the roster's Company picks one, the issuer may change it, and it is not hashed; a written document carries alignment, page breaks and a signature block as plain markers (ED4, operator 2026-11-09)**
  The plan's ED4: "Two letterheads in Admin (UniversalMed Supply, Infimed
  Solutions: name, logo upload, address, footer); roster Company column;
  per-document picker; Write / Preview switch; alignment, signature block,
  page breaks; letterhead on the certificate and printouts" — Infimed
  Solutions for the India-based employees.
  - **Kept by the admin, in one place each.** The letterheads are ONE Script
    Property (`EMPDOC_LETTERHEADS`, through `propSetBounded_`, at most six) of
    {id, name, address, footer, logoKey}; until the first save the two
    companies are offered by name (`EMPDOC_LETTERHEAD_SEED` — real names, no
    invented address, g122). Logos are rows of the HR store's
    `LetterheadLogos` tab in the KbImages row shape, keyed by content, PNG or
    JPEG only (what both the certificate and pdf-lib draw) and checked to start
    like one; the browser shrinks a chosen logo first. Editing is admin-gated;
    the list is readable by any manager (the issue form's picker).
  - **The roster says the company, the issuer decides.** Column S (`Company`,
    cache key v12) names a letterhead by id or name, case and spacing ignored
    (`empDocLetterheadFor_`); blank or unknown gets the first. The issue form's
    picker follows the employee until the manager picks, and offers "No
    letterhead". A failed read is said under the picker and the document goes
    out with none — never a guessed one. The issue refuses an id that no longer
    exists (`empDocLetterheadPick_`).
  - **Presentation, not content.** The chosen id rides EmpDocs' trailing
    `LetterheadId` column and is NOT in the content hash: a letterhead is how a
    document is dressed, and changing an address must not make every signed
    document "altered". The cost, stated: an edited letterhead shows on older
    documents, and a deleted one leaves them without one.
  - **Formatting as plain markers.** A written body may hold `:::center` /
    `:::right` … `:::`, `[page break]` and `[signature]`, each on a line of its
    own (`edDocSegments_`). They are text in the frozen body, so the hash covers
    them, and they mean the same on the screen (`edDocBodyHtml_`: aligned
    blocks, a marked break, a signature block with the drawing, the employee's
    name and the date once signed — `getMyDoc` carries the drawing for a
    document with a `[signature]` line), in Preview and in ED3's printed copy
    (`edCopyWritten_`: aligned lines, a new page, the block where it stands).
    Insert buttons write them; kbMd_ is untouched, so the handbook is not.
  - **Write / Preview.** The issue form's body switches to a preview of the
    document on the picked letterhead with the employee's name in the
    signature block — what the employee will read.
  - **Where the letterhead shows.** A written document's reader (its paper:
    the logo, name and address above, the footer below), the certificate of
    every document (a table head, escaped, a PNG/JPEG data-URL logo only) and
    a written document's printed copy (the head on the first page, the footer
    on every page of the document). A PDF document is its own paper, so the
    letterhead shows on its certificate only.
- <a id="pf1-cdr-reads-cached-against-a-stamp"></a>**Call data is read through the columns used and cached until the data changes, and an hourly job reads the Dashboard's windows ahead (PF1, operator 2026-11-09)**
  The operator: "the 'Your Numbers' and 'Department' metrics cards on the
  dashboard take a very long time to load, as does the 'Stats' page … optimize
  without compromising function or accuracy."
  - **Where the time went.** Every DQE window (each period, its comparison,
    the Stats trend and day) re-read the whole Date column, then read its span
    34 columns wide twice — values and display text — where eight columns are
    used and only the two durations need display text. The shared window cache
    lived five minutes, the per-rep dashboard cache is skipped all morning
    until the daily import lands (MET-5), and the 30-day breakdown behind Stats
    had no cache at all — so the year-to-date window was re-scanned per person.
  - **Narrower reads, the same numbers.** `cdrDqeReadSpan_` reads column 1
    through TOTAL_ANSWERED as values (so `values[i][CDR.X - 1]` is unchanged)
    and TTT..ATT as display text only (g00 / INV-64); the transfer read takes
    its first seven columns unless the per-queue block is asked for. The date
    column is read once per execution per tab (`cdrDateColIsos_`), keyed by the
    spreadsheet, the sheet, the row count and tz — a sheet that cannot be named
    is never memoized. Pinned value for value against the 34-column read.
  - **Cached until the data changes, not for five minutes.** Each window
    aggregate (DQE, transfer, the 30-day breakdown) is keyed by a STAMP of the
    CDR data and kept six hours: each tab's row count and a digest of its
    newest 300 rows (where the import writes — a re-import of yesterday
    changes it), and the alias tab whole (an alias edit changes who a row
    counts for). The stamp is re-probed at most every two minutes across all
    users, so new data reaches every reader sooner than the old five-minute
    tier did. No stamp (the probe failed) is the old key family and TTL; a
    named failure, a round read without the aliases (F16) and every test-override
    read are never kept. An edit deep in history — older than the newest 300
    rows, with the row count unchanged — is the one change the stamp cannot
    see; it shows within six hours, the same bound the dashboard's per-person
    cache already had.
  - **Read ahead.** `warmCdrMetricsCache` rides the hourly dispatcher: when
    the stamp differs from the one it last warmed, it reads the Dashboard's
    three windows and the Stats default 30-day trend for the one cohort list
    (`cdrCohortNames_`, now shared by the cards and Stats so the keys match)
    and remembers the stamp only when every read worked; otherwise idle.
  - **Measured where it runs.** Both endpoints log "cached" or "read" with
    their milliseconds to the execution log, so the before and after can be
    read on the real sheets.
  - **Amended (cycle 26 F25).** A year of per-day transfer rows for the team
    does not fit a 100 KB cache value, so that window was never kept. The
    Dashboard needs only the totals: the transfer reader takes
    `aggregatesOnly` and keeps that shape under its own key. Any window too
    large to keep is skipped on purpose, noted, and makes the read-ahead a
    partial run; a deployment with no CDR store is `ok`, and the optional
    Transfer tab's absence is not a failed read.
- <a id="dr1-audit-list-and-resolved-reply"></a>**A manager checks Dept Requests against the CRM from an audit list with a per-request mark kept in its own tab; a person's Mark resolved replies on the request's email thread (DR1, operator 2026-11-09)**
  The operator: "make a list of 'Close Order' requests, so I can use that list
  and check the status in the CRM", and "can the 'Mark Resolved' button … then
  send a 'system' reply email that says it's been marked as resolved?" — with no
  inbox pull, outside emails being rare.
  - **The list reads a span, not the tail.** `getDeptRequestAudit` (managers —
    the rows name patients) reads the CreatedAt column once, finds the first and
    last rows inside the chosen days (`drAuditSpan_`, the H3 span rule) and reads
    only that run, so a range reaches past the tracker's `DR_MAX_SCAN` tail. Past
    `DR_AUDIT_MAX_ROWS` the newest are kept and the page says so; a range is at
    most `DR_AUDIT_MAX_DAYS`, the default the last 30 days. Type, department,
    status and CRM mark filter in the browser over the one answer.
  - **A mark is a row in its own tab, never a DeptRequests column.** The live tab
    may carry an operator note column past `DR_HEADERS`, and a column added there
    would write over it; so `DeptRequestCrmChecks` is append-only (Timestamp,
    RequestId, yes/no, who, when) in the Dept Requests store and the latest row
    per request wins (`drCrmFold_`) — the QaExemptions shape, and its own record
    of who checked what. A box is disabled while it saves, put back if the save
    fails, and patched in place (g141).
  - **Copy table and CSV are one column list.** `drAuditColumns_` serves the
    table, the TSV (through `tsvRow_`) and the CSV, whose cells keep the
    `tsvCell_` formula guard before RFC 4180 quoting — a spreadsheet opening the
    file parses a cell as a paste does.
  - **The reply is the request email's reply-all, after the lock, never thrown.**
    `drSendResolvedReply_` runs once `markDeptRequestResolved_` has released the
    lock (g34), for a fresh resolve only, from the email link's confirm page, the
    in-app button and a Replies-to-check "Resolved". It replies-all to the
    request's OWN email — Reply-To the sender and the deployer, To the
    department, CC the deployer — so it reaches the people on the request,
    never whoever wrote last; the newest thread of a re-sent request.
    **Amended (cycle 26 F9):** it used to be the thread's FIRST message, which
    on a thread two requests share (DR-1) is the other request's email. The
    target is now the newest message the app sent whose body carries the
    request id (`drReplyTargetIdx_`); none is `unmatched` — nothing sent, the
    person told. It goes through `appReplyAll_` (F33), so `MAIL_BCC_ALL`
    rides it. A request
    sent before thread tracking has none: the person is told it got no reply,
    and its Mark resolved button says so beforehand. A missing thread or a
    failed send is said, and the resolve stands. Off with the
    `deptResolvedReply` toggle. The reply carries the label, who and when — the
    thread already holds the note.
    **Amended (28post Batch 2, 2026-12-23):** and what the person said about how
    it was resolved, when they left a comment ([p28-b2](#p28-b2)).
- <a id="sp1-spanish-resolve-with-reply"></a>**A Spanish request is resolved with an outcome and an optional note, and the resolve replies on its email thread; auto-assign hands requests only to members who are clocked in (SP1, operator 2026-11-09)**
  The operator: a resolve should record how the request ended — reached the
  patient, left a voicemail, no answer, wrong number — with a short note, and
  send a "resolved by" reply on the thread; a voicemail-only request from the
  phone system has no email to answer; and auto-assign should not hand work to
  someone who is not working.
  - **The outcomes are the server's.** `SPANISH_RESOLVE_OUTCOMES` (00_config)
    is the one list; it rides `getSpanishInboxPending` as `resolveOutcomes`
    with `resolveNoteMax`, and the dialog draws exactly those, in that order.
    The server refuses an unknown key before any Gmail read; no key at all (an
    older page) still resolves, with no outcome named. The outcome is the
    resolve row's fifth cell (an `Outcome` column the tab gains by itself);
    the NOTE is never stored or audited — it is free text that may name a
    patient, and it goes only into the reply on the thread it is about.
  - **One dialog for one request and for many.** Mark resolved and Resolve
    selected both open `spanishResolveAsk_`: Resolve stays off until an
    outcome is picked, and a typed note asks "Discard changes?" before Escape
    or the backdrop throws it away (g166). Resolve selected asks once; every
    request gets the same outcome and note, and ITS OWN reply.
  - **The reply.** After the lock is released (g34), `spanishSendResolveReply_`
    replies-all on the thread's latest request message (a requester's
    follow-up is the request being resolved), as "UMS Team Tools", saying who
    resolved it, when, the outcome and the note, escaped. A voicemail thread is
    resolved with no reply; a failed send is said in the toast and the audit
    row, and the request stays resolved. The `spanishResolveReply` toggle turns
    the reply off. **Amended (cycle 26 F12 + F33 + F11):** a reply-all reaches
    everyone on the message and this one carries free text, so it is NOT sent
    when any address it can reach (From, Reply-To, To, Cc) is outside
    `CONFIG.ORG_EMAIL_DOMAINS` — the resolver is told, and the dialog says the
    reply goes to everyone on the request's email. Withheld rather than sent
    without the note: the app had never mailed outside the company from this
    path, and a "resolved" notice naming an employee is not owed to an outside
    address. It goes through `appReplyAll_`, so `MAIL_BCC_ALL` rides it. And a
    resolve on a thread with no open request (a member already answered by
    email) is "already": no row, no reply.
  - **The app's own reply never reopens the request.** The reply carries a
    marker line (`SPANISH_APP_REPLY_MARKER`); a message carrying it is neither a
    requester's follow-up (`spanishThreadRoles_`) nor new activity on the
    thread, so the
    SP-2 rule — a requester who writes again after a resolve is a new request —
    still holds for every message a person writes. **Amended (cycle 26 F3 +
    F10):** "carrying it" was too wide — a person who replies to the app's
    email quotes the marker, so their follow-up was hidden. The app's reply is
    the message that OPENS with `SPANISH_APP_REPLY_LEAD` and carries the
    marker. And the requester's out-of-office, which answers the reply-all
    from the requester's own address, is neutral too (`spanishIsAutomatic_`).
  - **Auto-assign reads who is working.** `spanishWorkingMembers_` counts a
    member as working when their LAST punch today, in their own timezone, is a
    Clock In or a Lunch In (the latest time, never the last row — g14). The
    button and the scheduled run hand requests only to them; nobody clocked in
    assigns nothing (the button says so, the scheduled run is idle), and a
    Timesheet that cannot be read refuses by name rather than guessing (g128).
- <a id="pt1a-source-format-payor-import"></a>**The payor upload takes the source sheet's own export and converts it in the one import parse; the source's top-left rule rides every insurance answer (PT1a, operator 2026-11-09)**
  The operator updates `InsurancePayors` from another department's "Payor/HCPCS
  Order Acceptance" sheet, whose export is not the tab's shape: two header rows
  (the codes on the second), a rule for every plan in its top-left cell, and a
  key ("X = Yes", "Z = Hawaii Only") as trailing column headers. Every refresh
  needed a hand conversion, and an unconverted file was quietly wrong rather
  than refused: "Network Last Update" would have filled the network-status slot
  (blank or "Done" for every plan), "OON reimbursement (% …)" the reimbursement
  slot, and three code headers could not be read as codes.
  - **Converted where the import already parses**, before every limit and the
    preview, so the preview reports what is written (`insPayorFromSource_` in
    `kbImportDataTable`). Recognised by its codes — three or more code headers
    on row 2 and more than on row 1 — so a file already in the tab's shape
    imports untouched.
  - **Every step is listed in the preview**: the merged header row, each
    rename and why, each dropped column (the key, and any column with no data —
    the key columns' cells are a side list, not a plan's data), each dropped row
    by source row number, and each cell rewritten from the key.
  - **The key is read, not guessed.** A cell that is exactly a key letter
    other than X and NO (the sheet's yes and no, which every reader reads)
    becomes "<meaning> (<letter>)" — "Hawaii Only (Z)". "Y" had been left as
    stray shorthand when the file carried no key; the source's key now defines
    it. Values the key does not define stay verbatim (g41/g156).
  - **A slot taken twice is warned for every upload**: `insPayorSlotOf_` is the
    reader's own if-chain, and two columns in one slot mean the later replaces
    the earlier on every row.
  - **The note**: a source upload stores its top-left text (`INS_PAYOR_NOTE`,
    through `propSetBounded_`, capped) after the table write; an empty cell
    clears it; a tab-shaped file leaves it. `searchInsurancePayors` returns it
    and a note that cannot be read by name, and the lookup draws it above a
    match and above "not in the payor sheet" alike — it applies to every plan,
    listed or not. No seed (g122): until the first source upload there is none.
- <a id="pt1-payor-tables"></a>**Payor tables are allowlisted tabs searched as one, each with its own note and its sheet's own key (PT1, operator 2026-11-09)**
  The source sheet has a tab per payor family; the second to arrive is Primary
  Medicaid — the same layout as Medicare / MA, its own rule in A1 (it names
  nursing-home patients and facilities) and its own key, which defines TRY
  differently ("Try = Create account and insurance team will verify").
  - **A payor table is an allowlisted `KB_DATA_TABLES` entry with a
    `payorTable` label** — `MedicaidPayors` beside `InsurancePayors`. The
    allowlist stays the security boundary; adding a table is a code change.
    Each takes its source export through PT1a's converter, which now also names
    an "Out-of-Network" title as Network Status (its cells are the status).
  - **One search, one ranking.** `searchInsurancePayors` scans every payor
    table's name column and ranks the matches together (a tie keeps the
    configured order); each plan carries its table. A table not imported yet is
    skipped; none imported is "not set up". A rep does not choose a table — a
    plan's name says what it is, and "Molina" can be in either.
  - **A group per table.** The lookup draws, per table with matches and in
    configured order: its name, its standing note ("For every plan in Primary
    Medicaid: …"), its plans, and the key from its own sheet. The app's
    acceptance legend is unchanged; the sheet's key sits beside it because two
    tables can mean different things by one value. "Not listed" shows every
    table's note.
  - **One note map** (`INS_PAYOR_NOTE`): `{tableKey: {text, key, at, by}}`,
    written by a source import for its own table only; PT1a's single-table
    value reads as InsurancePayors'. An unreadable map is said on every result
    group and, on import, the loss of the other tables' notes is said too.
- <a id="c26-a-handbook-sign-off-is-of-the-text-shown"></a>**A handbook sign-off is of the text shown and records the retraining state it saw; a plan counts only what can be done; per-reader limits; a reminder run records its outcome; the push finds its script id (cycle 26 Batch 7: F49, F50, F48, F52, F53, F54, F57).**
  - **The versions ride the chapters answer; the page hashes nothing (F49).**
    The server must know which text the reader saw. A client twin of
    `hbStamp_` would be a mirror whose drift refuses every sign-off (g120);
    instead `getManualParts` sends each item's version WITH the text, the
    browser keeps both together (IndexedDB), and a sign-off hands the item's
    back. The chapters' stamp gained a format prefix so a copy kept from
    before — text without versions — is refetched rather than trusted.
  - **A mark records the retraining state it saw (F49).** The alternatives
    for "has a flagged change happened since this was signed" were a date
    compare (the changelog's date is authored, the import comes later — the
    finding), a version compare alone (a typo fix would send everyone back,
    which the HB3.4 decision ruled out), and a ledger of which version each
    flagged entry produced (the handbook app only reads the KB; it would be
    guessing from two caches). Recording `latest flagged date # count` on
    the mark is exact with what the app can see: the changelog and the text
    are published together, the sign-off is refused unless the reader's text
    is the sheet's, so "the flagged changes present when I signed" IS "the
    flagged changes I have read".
  - **A flagged item is judged against the sheet, not the cache (F49).** The
    changelog and the chapters are cached separately for five minutes; a mark
    must not pair a new flagged change with the text before it. So the
    changelog is read from the sheet at every sign-off (one cell), and the
    chapters too when it flags the item or the versions differ — a second or
    two on those sign-offs only. The read refreshes the cache, so the reader
    told to reload gets the new text at once.
  - **Older marks fail toward asking (F49, g159).** A mark made before the
    state was recorded cannot say what it saw. Signed on the text as it is
    now: signed. Signed on other text, and the section has a flagged change
    at all: asked again, once (the new mark records the state). This asks a
    few readers who had in fact read the flagged text and then saw a later
    typo fix — chosen over leaving unasked the readers who signed the old
    text while an import was pending, which is the case the record exists for.
  - **A missing item leaves the count; it does not block or vanish (F50).**
    Refusing to archive a quiz a live plan lists was rejected (the manager
    archives because the quiz is wrong); dropping the item from the plan was
    rejected (restoring the quiz should bring it back). The item stays in the
    plan, is shown as "No longer available", and is counted nowhere.
  - **The search option is narrowing-only and lives in Team Tools' search
    (F48).** The handbook cannot edit its copy, and a second search would
    drift. `manualOnly` is honoured only when exactly `true`, cannot show a
    caller anything they could not already see, and Team Tools itself does
    not use it.
  - **Limits live in the script cache and fail open (F52).** Six hours is the
    cache's longest life, so the window is that. A Script Property per reader
    was rejected (g07); a sheet scan per write was rejected (it is the tab
    being protected). An unreadable cache lets feedback through: the limit
    guards against a flood, and must not be the reason a real suggestion is
    lost. Team Tools still reads `KbFeedback` over a row tail — a follow-on.
  - **The reminder ledger is today's list in a few pieces (F54).** A tab in
    the Handbook spreadsheet was the alternative; properties were kept
    because the run must record who it emailed even when the spreadsheet is
    the thing failing, and the pieces are bounded (twenty), not one per reader.
  - **One run at a time by a claim, not by holding the lock (F54).** The
    project lock for the length of a mail loop would refuse every reader's
    save with "The handbook is busy". The claim is a property set under the
    lock and held for at most fifteen minutes.
  - **The script id can stay on the machine (F57).** A script id is not a
    secret, and committing it (the documented way) still works; but the file
    had held a placeholder since HB1.2 while the app was deployed from a
    hand-edited copy that any checkout puts back. `handbook-push.mjs` reads
    the id from the environment, then a gitignored `.clasp.local.json`, then
    the committed file, writes it into `.clasp.json` only for the push, and
    restores the committed bytes. clasp is the version Team Tools' push pins.
- <a id="c26-the-handbook-page-says-what-it-could-not-load"></a>**The handbook page says what it could not load, asks before a quiz is left, marks a kept copy for as long as it shows and keeps its toolbar on the section in view; note sync off is the account's (cycle 26 Batch 8: F45, F46, F47, F55, F65, F66).**
  - **One "bar's section", decided in one place (F45).** The scan's sketch was
    an accessor reading the scroll-spy's id, falling back to the section
    opened. The spy's id outlives the chapter (it is still set on Home), so a
    late answer would have painted a toolbar for a section no longer on
    screen. Instead the bar remembers the id it was last told
    (`hbMarkCurrent_` — which both an open and the spy already call, and
    which every other view calls with null), and every repaint asks for
    "where it is". No success toast was added: the toolbar itself now shows
    the section just signed as signed, which is the confirmation.
  - **A failed read is a third state, shown where the answer would be (F47).**
    Not a page-level error and not a toast: each surface that would have shown
    the data says it could not be loaded and offers Try again in place — the
    toolbar, My reading, Due for you, My training, Saved. A count that would
    leave things out is "?" rather than a smaller number. A failure after a
    good load changes nothing on screen except, on the page the reader asked
    to refresh, a line saying the list is the earlier one. On the server the
    changelog read THROWS rather than flagging the answer: a sign-off state
    computed without the list is wrong in one direction only (it says
    "signed"), so there is no partial answer worth sending.
  - **The chapters' answer takes, but only the placeholder routes (F55).** The
    alternative — keeping the reader out until the chapters arrive — would
    put a seconds-long wait in front of Profile and search, which need no
    chapters. So late chapters are taken wherever the reader is and each view
    repaints the part that named a section.
  - **One guard at the door of every view, not a flag on the quiz (F55).** The
    views are plain functions that replace `<main>`; there is no router to
    hook. The guard is the first line of each, and a pin derives the list
    from the functions that leave a quiz, so a new view cannot be added
    without it. It re-runs the switch with its own arguments rather than
    recording "where the reader was going". "Leave quiz" lost its own dialog:
    one question, one wording.
  - **A banner, and the retry replaces the text on screen (F55).** A sticky
    toast can be dismissed, after which nothing marks the page. The banner
    stays until a read succeeds; the retry then redraws the section in view
    from the new text rather than asking for a reload — a sign-off made from
    the old text is refused by the server anyway (Batch 7).
  - **"Off" is a row, not the absence of rows (F55).** An account with sync on
    and no notes yet has no rows either, so "no rows" cannot mean off. The
    marker lives in the `Notes` tab (no new tab, no Script Property per
    reader — g07) under an id no section can have; turning sync on removes
    it. An account that turned sync off BEFORE this change has no marker:
    another browser of theirs still uploads once, until they turn it off
    again. Scoping the browser's keys to the signed-in account (a second
    person on the same profile) is left as a follow-on — it changes where
    every reader's existing notes are found.
  - **Two fold points, measured (F65).** One number would have been simpler.
    The hero's own column needs about 350px (a 2rem heading and the search
    box), which the window gives from 1100px; the results list beside its
    filters is 463px at 1041. Folding results at 1100 too would put the
    chapter filters under the whole list for no gain. Profile's own grid
    (900px) was not part of the finding and is unchanged.
  - **The focus is returned by what a control does, not by position (F66).**
    The bar is rebuilt from a string; patching it in place would mean a
    second renderer. Each control carries `data-hb-bar`, the bar is rewritten
    only when its HTML changed, and the control with the same key takes the
    focus. Reduced motion is asked by the shared reader itself
    (`kbMotionReduced_`: the device's setting, or the handbook's
    `data-hb-motion` attribute, which Team Tools never sets) rather than
    through a new host hook — Team Tools' reader gains the device's setting
    for free.
- <a id="c26-batch-8-follow-ons"></a>**The Batch 8 follow-ons: manager surfaces follow a late profile, a dead link leaves the reader in place, and the DOM harness runs a named subset for bite-checks (cycle 26: FO1–FO5, FO7–FO11).**
  - **Four states, and redraw only on a change (FO2).** The simple fix —
    repaint the team surfaces on every profile answer — rebuilds Team training
    under a manager each time they confirm someone. Each surface records the
    state it was drawn for and is redrawn only when the profile's answer
    changes it. "Could not be read" is its own state: it is not "not a
    manager", and it is said.
  - **Refuse before leaving, not after (FO3).** `kbOpenManualSection_` already
    answers false for an id it does not know — after `hbOpen_` had torn the
    view down. The check moved in front of the teardown; the old message
    stays as the fallback for a failure inside the reader.
  - **The kicker, not the token (FO1).** `--danger-deep` has other consumers
    in Team Tools' dark mode, none under an accessibility gate; changing the
    token would recolour them unseen. The one rule that was measured failing
    is the one that changed.
  - **A link's text is expanded, never its URL (FO7).** The single-pass restore
    is a safety property (a sentinel in a URL is never expanded); it stays,
    and the expansion happens where the text is known to be text.
  - **A subset is never a result (FO10).** The DOM harness needed a way to run
    one drive for a bite-check; the risk is a green subset read as a green
    run. So the summary line says SUBSET, `counts.mjs` clears the variable,
    an empty or malformed pattern is refused, and `bite.sh` refuses a subset
    that leaves out the test its needle names. CI sets it nowhere.
  - **Scenarios first, fixes when named (FO11).** Shooting Team Tools at 800
    and 960px found one defect (the Reference reader's chapter-end card at
    800px). It is recorded, not fixed here: the follow-on was "nothing looks
    at these widths", and choosing a breakpoint for Team Tools' Reference
    layout is its own change.
  - **Browser storage per account, adopted once (FO6; operator 2026-11-17).**
    The page cannot know who is signed in until `hbGetMe` answers, and the
    notes are read before that — so the account's key rides `doGet`, with the
    section. It is a hash, not the address. The open question was what to do
    with notes already in a browser, which have no owner recorded: the
    operator's answer — one person per browser profile — makes "the first
    account to open the handbook there takes them, and the shared copy goes"
    correct; on a shared profile it would hand them to whoever came first,
    which is why it was asked. Only the three keys with personal content or
    consent are scoped (notes, the bookmark copy, the sync switch).
    **F51** stays deferred, as the scan recorded.
- <a id="c26-second-pass-follow-ons"></a>**The second pass over the Batch 8 follow-ons: Reference folds at the shell's breakpoint, the dark deep tones mix toward the ink at the token, the matrix measures contrast itself, and a sign-off names its section (cycle 26, 2026-11-17).**
  Four decisions, each the smaller of two options.
  - **Where Reference folds: at the shell's breakpoint, not at a width of its
    own.** The alternative was a container query on `.kb-wrap`. The shell
    already decides, at 1024px, between "sidebar and a wide view" and "bottom
    nav and a view capped at 600px"; a 600px view cannot hold a 280px tree and
    a reader, so there is nothing for Reference to decide in between. One
    number, the shell's, and the pin derives it. Above 1024px the reader is
    480px at its narrowest (tree beside it), which the reader's own container
    queries handle.
  - **The reader's queries get containers, not media queries.** The reader
    runs in three frames — Team Tools' Reference, its Ctrl/⌘+K drawer, and the
    handbook app — whose widths have nothing to do with the window's. That was
    why the rules were written as container queries; they were only missing
    the containers. The masthead and the chapter-end nav are small leaf
    regions, so `container-type` on them changes nothing else (a container on
    the whole chapter would have made it a containing block for every popover
    in it). The nav became a flex row because a container cannot restyle
    itself: the query now sets its cards' basis.
  - **The dark `-deep` tones mix toward the ink, 30% (35% for blue).** These
    are the proportions FO1 measured inside the reader, where they have been
    under axe since; the alternative, restating the fallback hexes, would have
    cut the tones loose from their base colours and from the palettes' inks.
    In dark mode a `-deep` tone is now lighter than its base everywhere, as its
    comment always said. The reader's scoped copy is deleted rather than left
    as a belt: two definitions of one recipe is how FO1's three red runs
    started (a rule per consumer).
  - **The contrast sweep is reported everywhere and GATED where there is a
    gate.** The handbook app is the surface held to WCAG 2.1 AA (HB2.4), so
    `--axe` fails on the sweep there. Team Tools is not under that gate, and
    the first full run says why it cannot simply be put under it: light mode
    has 1,595 low text elements, on about four of every five screens shot, most of them one
    colour (`--accent` green as text on white, 4.4:1 — the pair the handbook
    replaced with `--accent-ink`). That is a decision about Team Tools'
    palette, not a tooling one; the report now lists it by pair on every run.
    After this batch dark mode has 111 (it had 346), none of them a `-deep`
    tone.
  - **The sign-off names its section with a visible number, and the button's
    words stay.** "I've read this" and "You read this on …" are what readers
    and every existing test know; the number in front disambiguates without
    rewording, and the accessible name carries the full title after the
    button's own words (WCAG 2.5.3).
  INV-427; S186.

- <a id="c26-batch-9-time-clock"></a>**Batch 9 (Time Clock): activity counts are kept beside a ping and judged at read; the idle time is from the last gesture and a failed check says so; lost activity rows are counted; a day is condensed once nothing more can arrive; the close card is in the manager's day (cycle 26, 2026-11-18).**
  - **Counts are vetted where they are READ, not where they are written
    (F27).** The alternative was to refuse, at `recordActivityCounts`, a block
    with no ping near it. That needs a read of the rep's recent rows on every
    send — on the one path that is deliberately read-free and lock-free,
    because every rep's gestures go through it — and it would protect only
    rows written after the deploy. The readers and the nightly condense
    already hold a day's pings beside its counts, so the rule costs nothing
    there and also applies to what is already stored, including summaries
    condensed before it (judged by their own block map). The rule itself —
    a ping in the block or the one either side — follows from how the page
    works: a window pings at its first gesture after a ten-minute gap, so any
    counted gesture has that window's ping within the ten minutes before it;
    the block after allows for a client clock a few minutes off the server's
    block boundaries. A ping's time is the server's and cannot be back-dated.
    What a rep can still do is inflate counts in blocks where they really
    were present, up to the per-block cap; that is why the cap is on the
    block's total and the bars are captioned "context, not a score".
  - **Blocks that were not drawn are said.** A filter that silently hides
    what it rejects would make a lost ping row look like a quiet rep. Day Edit
    says how many blocks' counts had nothing beside them. It does not say
    why: a fabricated send and a ping row that failed to write look the same,
    and F30's note covers the second.
  - **The idle stamp follows the gesture, and only forward (F29).** The pause
    flush already fires two minutes after a rep stops; it now says when the
    last gesture was. It sends that as a time on the client's clock beside its
    own send time, and the server uses only the difference, so a wrong clock
    cancels out. The stamp is moved with a read-then-write on the cache
    (another window's later ping must not be undone); it is a cache stamp
    read once per dashboard load, so a lost race costs a minute of precision.
    The flush still never writes the 30-minute presence key — that rule (a
    flush is not a gesture) is why the idle stamp is a separate key.
  - **A failed idle check gives NO verdict, and says so.** "Fail toward no
    flags" alone would leave an empty line that reads "nobody is idle".
  - **The lost-row counter is a Script Property, read like
    `DIGEST_DELIVERY_LOG_FAILS` (F30).** One key, bounded, lock-free, written
    only on a failure. It records first and last failure and a count; it does
    not know about successes, so Automation Health reports it for 48 hours
    after the latest and then lets it age out, and a day's view shows it only
    when the failures' span touches that day.
  - **The condense waits six hours past midnight (F30).** That is
    `ACTIVITY_COUNTS_MAX_AGE_MS`, the age up to which the server still takes
    a block — one constant, so the two cannot drift. At the usual 2 am run
    this condenses a day one night later than before; nothing reads the
    difference (a day not yet summarised is read from the raw rows, which are
    kept 14 days).
  - **The close card: the manager's today for the periods, the rep's for
    "editable" (F31).** Periods and "checked through" are the manager's
    question and share the 8 am scan's frame. Whether a day can still be
    opened in Day Edit is the server's rule, which is the rep's own today — so
    the card asks the same question the click will.
  - **Day Edit's state is three-valued and defaults to "not loaded" (F16).**
    A boolean would have conflated "still loading" with "failed", and they
    need different words. The renderer suggests only on an explicit
    `'loaded'`, so a caller that forgets to say gets the safe behaviour.
  - **The lock gate went into the helpers, not the wrappers (F26)** — two
    wrappers share `punchAdjustDecideAll_`, and a third would have inherited
    the defect. The pin checks either placement.
  INV-428; S187.

- <a id="c26-batch-10-stats"></a>**Batch 10 (Stats): the outbound read is stamped and shared; the adjusted average is given beside its own basis, only when the forms ran longer; a Team window with no call data has no call figures (cycle 26, 2026-11-18).**
  - **The outbound reader joins PF1 rather than keeping a cache of its own
    (F24).** It is keyed by the CDR data stamp, and the stamp now probes the
    Outbound Calls tab. The alternative — leave the stamp alone and only
    share the key — would have kept a six-hour entry blind to the morning's
    export. The cost is one more tab in the stamp probe (the newest 300 rows,
    every column, every two minutes at most), and that a failure of that
    probe is a failure of the stamp: every CDR reader then caches for five
    minutes, as with any other probe. The tab is optional; a missing one is a
    stable part of the stamp, not a failure.
  - **One cohort list, one key.** My Stats needs one rep's outbound calls and
    now reads the cohort's and takes its row, exactly as the Dashboard card
    does for inbound. The answer is a few numbers per rep, far under the
    100 KB limit, and Team Metrics asks with the same set, so a manager's
    open warms every rep's.
  - **The newest day is kept against the stamp.** `through` needs the whole
    date column; a window that starts after it needs nothing else. Kept under
    `…:obthrough:<stamp>`, it answers every "today" without opening the
    workbook. It is only trusted for a window that STARTS after it — a range
    that reaches back into the data is read.
  - **Not done: reading ahead.** The hourly read-ahead (`warmCdrMetricsCache`)
    does not warm the outbound windows. The first reader after new data pays
    one read per window; that was judged cheaper than another way for the
    job to be partial.
  - **"Avg talk excl. intake" is one-sided (F34).** A form's time is the
    least its call lasted. The figure is given when the timed forms averaged
    longer than the rep's own talk ÷ answered — then the true figure is at
    most what is shown — and not otherwise, where it could only mislead. It
    is drawn beside talk ÷ answered ("… with them"), not beside the sheet's
    ATT column, because the two are the same sum only by construction. When
    the forms were shorter the panel says nothing about intake; the count of
    intake calls stays on its own row above.
  - **An amendment is not a call.** Its note still counts as an intake note
    (the app cannot tell an amendment's note from a call's once it is
    written), but it carries no form time, so it is never a "timed intake
    call". Notes written before this keep the time they have.
  - **No call data is one row, not four dashes (F35).** With no rep holding a
    call-data row, the rail draws "Calls —" and why. "Not in yet" is claimed
    only for a window that ends on the previous workday or later, by
    CONFIG.TIMEZONE's day — the payload is cached for every caller, so
    nothing in it may be the caller's. A Saturday viewed on Saturday reads
    "not in yet" until Monday, then "no call data"; that was accepted over a
    holiday-calendar read for a caption.
  - **The outbound notice follows the M1 decision's own words.** "A window
    past the export's newest day says 'data through …'" is now true whatever
    was placed. On a day the export has not reached, every rep sees the row —
    including the many who never place an outbound call. That is the honest
    reading of an export that has not run, and it clears when it does.
- <a id="c26-batch-pd-partial-days"></a>**Batch PD (Partial Days): the Department Dashboard's marks are read three columns wide; the divisor is this app's workdays less the uncredited share; counts are compared over the same share; the Team card is not adjusted (cycle 26, operator 2026-11-18).**
  call-data-reporting's Department Dashboard lets its admins mark a day an
  agent worked only part of, in the CDR Report's `Partial Days` tab
  (`Date | Agent | Credit | Reason | Added By | Added At`), and handed this
  app the matching change. Its rule is "pace while present": wherever a call
  count is divided by days, a marked day counts as its Credit. The handoff
  was adjusted for this app before it was built; the operator accepted the
  four recommendations.
  - **Only columns A–C exist, as far as this app is concerned.** The Reason
    is for the dashboard's admins. Every read — the reader's and the data
    stamp's — is `CDR_PARTIAL_COLS` wide from column 1, so the Reason is
    never asked for and cannot leak through a log, a cache or a later
    change. The tab is read only when row 1 names those three columns.
  - **The divisor is WORKDAYS, less the uncredited share (A1).** The
    dashboard divides by days with calls. This app's pace line has divided
    by workdays since cycle 25 F12 — a day off is a zero day. Taking the
    dashboard's divisor would have changed every rep's pace on the day this
    shipped. Instead a marked day the rep took a call on comes out of the
    workday divisor by `1 − credit`. The handoff's worked example (21 days,
    marks of 0.5 and 0.25) gives 19.75 either way; an unmarked rep's numbers
    do not move at all. A mark on a day with no call, on a weekend or on a
    company holiday changes nothing — that day was a zero day, or never in
    the divisor.
  - **A partial day in the daily trend keeps its count and is marked (A2).**
    The handoff would show a dash under one credited day; a single partial
    day is always under one. The rep's count is real, so it is drawn, with a
    ring and "Partial day: Nov 10 (0.5 day)" in words. The team average for
    that day is per credited rep-day: a partial rep's calls stay in the sum
    and they count as their share. The cohort guard still counts people.
  - **Month-to-date deltas stay in calls (A3).** Last month's Answered and
    Missed are multiplied by (this window's credited share ÷ last window's)
    before the difference — exactly 1 with no mark, clamped month or not —
    and the delta's hover says "adjusted for partial days". Rates and talk
    time are not day-based and are compared as they are. Under one credited
    day in either window, totals are compared as before.
  - **The Team card is not adjusted (A4).** Partial days are an individual
    matter; the department's pace is over the calendar's workdays.
  - **Names go through the alias map (A5)** — a mark written under the phone
    system's spelling counts for the roster name the call data counts for.
    A mark for a name not on this roster is ignored; Storage Health counts
    such agents as a fact, not a warning (the phone system is shared).
  - **A missing tab is silent; a failed read is said and never cached (A6).**
    See the gotcha amendment under "never cache a failure".
  - **Three cache layers (A7).** The tab's three columns are part of the CDR
    data stamp, so every window total turns over when a mark changes; the
    marks themselves are kept against that stamp; the Dashboard card's
    six-hour key carries a digest of the caller's own marks; My Stats' key
    is `v6`.
  - **Only the caller's own partial days leave the server.** Dates and
    shares; no manager view of other reps' marks was built — the dashboard
    is where an admin sees those.
  - **Not done:** a manager-facing list of marks; partial days on Team
    Metrics or the Department card; the range view's own sparkline; any
    change to the adjusted (M1) figures.
- <a id="c26-fq-follow-ons"></a>**The follow-ons after Batches 9, 10 and Partial Days: one cohort read for My Stats, name pairs for outbound calls and for marked agents, Refresh keeps the painted view (cycle 26 FQ1–FQ10, 2026-11-18).**
  - **My Stats reads the cohort's totals and takes its own row (FQ6).** The
    day every rep opens Stats on is now the window Team Metrics reads and the
    hourly read-ahead already keeps (the Dashboard's "yesterday"), so the first
    Stats open of the morning is usually served from the cache. The range's
    per-day breakdown is still read for the one rep: a cohort's ninety days of
    per-rep rows would not fit the 100 KB cache limit.
  - **A name pair is the only actionable name signal, twice more (FQ7, FQ9).**
    On a phone system shared with other departments, "agents not on this
    roster" is always a long list. The pairing rule Team Metrics uses for
    inbound calls (two shared name tokens) is applied to the Outbound Calls
    tab (managers, on Team Metrics) and to the Partial Days tab (admins, on
    Storage Health). The second shows agent NAMES from the tab to this app's
    admins — never a date, a share or a reason. A roster name that already
    has outbound calls, or already has a mark, is not offered.
  - **The rep view is built field by field (FQ7).** See the gotcha amendment.
  - **Refresh is a refetch, not a blank (FQ5).** It keeps what is painted and
    shows the refreshing pill; `force` no longer changes what is drawn. The
    cost: no loader flash to confirm the press — the pill is the confirmation.
  - **"Yesterday" means yesterday (FQ4).** The preset chip still reads
    Yesterday (it is the name of the shortcut); the hero names the day it
    landed on.
  - **Not done, and why:** a manager's view of partial-day marks (the handoff
    limits them to the rep; an operator decision); counting an amendment out
    of the Intake count (is an amendment a call? an operator decision, and a
    new marker on the note); reading ahead the outbound windows (decided in
    Batch 10); a server rate limit on activity counts (measure on DEV first);
    confirming an inferred punch without changing its time (needs a design);
    a bulk approval's per-request reasons and Team Punches after a failed
    re-read (not investigated in this pass).
- <a id="c26-dq-decisions"></a>**The operator's three decisions after the follow-ons: managers see partial days on Team Metrics, an amended intake note is not an intake call, an inferred time can be confirmed as is (cycle 26 DQ1–DQ3, operator 2026-11-19).**
  - **Managers see their reps' partial days — on Team Metrics, as marks, not
    as adjusted figures (DQ1).** The handoff from call-data-reporting limited
    a rep's partial days to that rep; the operator widened it to managers in
    this app. The marks are shown where a manager judges call figures: a chip
    beside the rep's name and, under the table, the days as text (a chip's
    hover is not reachable on a phone or by keyboard). Team Metrics' figures
    were deliberately not adjusted in Batch PD and still are not — the line
    says so, so a manager reads a low count next to its reason rather than a
    silently changed number. A round in which the marks could not be read
    says that instead of showing rows with no chip. Reps: unchanged — the rep
    view has no rows at all. Reasons: never read.
  - **An amended intake send is a correction, not an occurrence (DQ2).** The
    note is still logged (it is what the rep pastes into the CRM, and the
    history should show the correction), but it is marked and left out of the
    intake count and of the timed intake calls. The mark is on the NOTE, not
    looked up from the submissions tab, so the count stays a two-column read
    of the rep's own Sheet. Not back-filled: amendments sent before the deploy
    carry no mark.
  - **"Confirm as is" keeps the time and changes the mark (DQ3).** Column J
    gains a third state, `Confirmed (app activity)`, instead of being cleared:
    the Timesheet row keeps where its time came from, and the AuditLog's
    PunchConfirm row keeps who vouched for it. **The export:** the uploaded
    file is byte-for-byte what it was — it never carried column J, and a
    confirm does not touch the time. Beside the file, the "inferred from app
    activity" list (the export link and the automated email) now holds only
    the punches nobody has confirmed, so it works as a to-do list before
    payroll; the confirmed ones are a count on their own line. Only a time
    already SAVED as inferred can be confirmed, so applying and confirming
    are always two saves.
  - **Alternatives not taken:** adjusting Team Metrics' figures for partial
    days (a separate decision — Batch PD left the team view unadjusted on
    purpose); clearing column J on confirm (loses the provenance once the
    AuditLog row scrolls out of the tail); requiring a reason or a second
    manager to confirm (the audit row names the manager; the reason is
    recorded when given).
- <a id="c26-fr-follow-ons"></a>**The follow-ons after the decisions: unconfirmed inferred times on the close card beside its state, a bulk decide's reasons in a notice, kept views that say they were kept (cycle 26 FR1–FR4, 2026-11-19).**
  - **Unconfirmed inferred times are a list to check, not a blocker (FR1).**
    DQ3 made the export's inferred list a to-do list, but the export is the
    last step — the first place the list was gathered was the email sent with
    the file. The Pay Period Close card now names them per period, each a
    button into Day Edit (where Confirm as is lives). They are NOT part of
    "Ready to close": the export file is identical whether a time is inferred
    or confirmed, so calling the period unready would be a false alarm of the
    g02 kind — the Periodic summary names the count beside its state and
    keeps its tone. The list comes out of the Timesheet read the card already
    makes; the mark read is the day's SHOWN row, so the card and Day Edit
    cannot disagree about which time is inferred.
  - **A partial failure is answered where it can be read (FR2).** A notice
    with one button rather than a toast: a manager who approved ten requests
    needs to know WHICH two did not land and why before deciding whether to
    retry. `uiConfirm` gained `hideCancel` for it — a notice has nothing to
    cancel, and a second button that does the same thing is a question the
    reader should not have to answer.
  - **A kept view says it was kept (FR3, FR4).** See the gotcha amendment.
    Team Punches states the age of the bars rather than a clock time, so no
    timezone is implied.
  - **Not done, and why:** a rep confirming their own inferred time (it would
    remove the one control DQ3 kept — a second person); Team Metrics'
    figures adjusted for partial days (Batch PD left them unadjusted on
    purpose; a separate decision); partial days on Day Edit and Team Punches
    (it would put a call-data read on the Timesheet path for a mark that
    judges call figures, not hours — say if it is wanted); a back-fill of
    `intakeAmend` onto amendments sent before DQ2 (a heuristic write into the
    reps' PHI Sheets, matching notes to submissions by time; the count
    corrects itself as the 92-day windows roll); a server rate limit on
    activity counts (measure on DEV first); the read-ahead warming outbound
    windows (decided in Batch 10); My Stats' range sharing its per-day
    breakdown (a cohort's ninety days does not fit the 100 KB cache).
- <a id="c26-ds-decisions"></a>**The second round of decisions: a rep asks and a manager approves — the confirm request; answered per credited day on Team Metrics (cycle 26 DS1–DS2, operator 2026-11-19).**
  - **A rep's "confirm" is a request (DS1).** The operator's words: the rep can
    confirm it, "but want that to submit it for manager approval instead of
    just applying it". So the rep's press never touches the Timesheet. It
    rides the punch-adjustment queue rather than a new one, because every
    part of that queue is what a confirm needs: the manager email on filing,
    the approval card and its bulk bar, the pending line on the rep's
    Dashboard and statement, the decision email, the pay-period close card's
    count of pending requests, and the one-open-request-per-punch guard. The
    cost of reuse is a third value in one column, read in one place.
  - **What approval writes is what the manager's own Confirm as is writes.**
    Column J and a PunchConfirm audit row — never a time. The audit note says
    it was "at the rep's request, approved by manager", so the two routes are
    distinguishable in the log and identical on the Timesheet.
  - **The rep's button is on the pay statement,** the one rep-facing surface
    that already shows the Inferred chip and each day's requests. Not on the
    Dashboard: an inferred time is by definition a past correction, not
    something the rep meets mid-shift.
  - **Answered per credited day is an added figure (DS2).** See the gotcha
    amendment under g148. The basis is days with calls (the Department
    Dashboard's rule), not this app's workday count, so the two products'
    per-day figures for a rep agree, and PTO does not lower one.
  - **Decided NOT to build (operator, the same day):** partial days on Day
    Edit and Team Punches ("can skip for now"); a back-fill of the amended
    mark onto older intake notes (the count corrects itself as the 92-day
    windows roll).
- <a id="c26-fs-follow-ons"></a>**The follow-ons after the second round of decisions: the close card names an inferred time a rep asked to confirm; a limit on activity rows per person (cycle 26 FS1–FS3).**
  - **The close card says a request is waiting (FS1).** After DS1 the same
    time could appear twice on the Pay Period Close card with nothing tying
    the two together: once in the list of times set from app activity, and
    once as "1 pending punch adjustment". The list entry now says the rep has
    asked, and one line says where to approve it. The match is exact on
    purpose — rep, day, punch type and the time still shown — because a
    request that names a time since changed cannot be approved (DS1), and the
    card must not say the rep vouched for a time they never saw.
  - **The row limit is a ceiling derived from the client, not a measurement
    (FS3).** See the amendment under g167. The limit is per person and per
    ten-minute block because that is the unit everything downstream already
    reads activity in; forty is five windows at the most a window can send.
    The refusal is recorded in the AuditLog, not in the lost-row counter:
    the counter cautions every rep's day, and a limit hit is one person's
    page. Nothing is charged to a rep for it — the row says rows "were not
    kept", which is all the server knows.
  - **Checked and left (FS2):** Recent Activity and the PTO drift card have
    no bulk action, so FR2's pattern does not apply; the one defect found
    there (a button left reading "Reconciling…") is fixed.
  - **Not built — the operator's to decide:** the rep's Confirm button on
    surfaces that do not show the Inferred mark today (the Time / PTO day
    popover, the Dashboard); a "confirm all"; a per-day figure on the Team
    rail and for "Handled (adj.)".
- <a id="c26-dt-decisions"></a>**The third round of decisions: Handled (adj.) per credited day; four things left as they are (cycle 26 DT1, operator 2026-11-19).**
  - **Built — `Handled / day` (DT1).** The operator's answer to "a per-day
    figure on the Team rail, or for Handled (adj.)?" was "maybe just for
    Handled (adj.) for now". It is a column, like `Ans / day`, because that is
    what makes it sortable and copyable; it divides by the same credited days
    (see the amendment under g148 for why not "days with any call", and what
    that costs).
  - **Its width is a known cost.** With every optional column showing
    (Outbound, Handled (adj.), ATT excl. intake, Transfers) the table was
    already 21px wider than its 1,192px frame at a 1440px window and scrolled
    inside it; the new column makes that 135px. Without ATT excl. intake it
    fits with a pixel to spare. The frame scrolls by design; if the scroll is
    felt, the figure can move into the Handled (adj.) cell's hover.
  - **Left as they are, by the operator's decision the same day:** the rep's
    Confirm button stays on the pay statement (the other rep surfaces do not
    show the Inferred mark); no "confirm all"; no per-day figure on the Team
    rail; the Dashboard's Department card is not adjusted for partial days.
- <a id="c26-batch-11-shell-and-call-notes"></a>**Batch 11 — the Scratchpad keeps unsaved text per page and in the browser; a declined draft is parked; the tour waits on a loading view; a reminder's punch is tied to the punches it saw (cycle 26 F58–F63).**
  - **Per page, not per pad (F58).** The fix could have been narrower — stop
    the draining save from re-reading the editor — but the slot would still
    hold one page's text, and typing on a second page while the first's
    waits is exactly what a rep does. `pending` by page id removes the
    question of which page a text belongs to. The single session copy
    (`cache`) is unchanged: it is a paint-at-once convenience, not the
    record.
  - **The mirror is settled, not trusted.** Text kept across a reload may be
    older than the server's copy (the same rep, another computer). It is
    shown at once — losing sight of it would be the worse failure — but not
    saved until its page is read, and the test is the page's own stamp, not
    a time: "is the server copy the one this was typed on top of?" If not,
    the text goes to a "Recovered text" page; nothing is overwritten and
    nothing is dropped. The mirror holds unsaved text only, so a saved pad
    leaves nothing at rest in the browser.
  - **Parking, not a second slot per window (F59).** One parked draft per
    originating window, the three newest, 24 hours. It bounds what two live
    windows can pile up, and "Not now" becomes a real answer: kept, and
    offered again.
  - **The tour waits on the view's own loader (F60).** `renderLoading` is the
    one full-view loader every tool uses, so "is it visible" is the loaded
    signal the tour needed and nothing had to be added to the views. A run
    that had to give up on a step is offered again rather than stamped — the
    point of the stamp is that the rep saw the tour.
  - **A reminder asks the server before it punches (F61).** One extra read on
    a click that writes payroll. The signature (day, count, last punch) is
    what makes a second lunch refusable when the state machine allows it.
  - **Chosen dirt for the three static modals (F63).** See the amendment
    under g166 — "any input" would have asked about a date pick or the time
    the Adjust modal opens with.
- <a id="c26-ft-follow-ons"></a>**The follow-ons after Batch 11 — recovered text is held when no page can take it, Day Edit's date picker asks, the tour reads both loaders (cycle 26 FT1–FT4).**
  - **Held, not "last write wins" (FT1).** Batch 11 recorded that a pad
    already at ten pages cannot take a "Recovered text" page, and that the
    text then "stays pending for its own page". That is an overwrite of what
    another computer saved — the recovery's whole purpose undone at the
    limit. The alternatives were to raise the limit for a recovered page (a
    server change, and an eleventh page nobody can add to) or to write the
    text into an existing page (which one?). Holding it changes nothing on
    the server: the text waits in the browser mirror, in plain sight, until
    the rep makes room, copies it or discards it. It is not retried against
    a pad known to be full — the server would refuse, and the row already
    says what to do.
  - **The picker asks; it does not keep two days (FT2).** Remembering each
    day's unsaved edits while the manager moves between dates would be a
    second copy of the form to keep honest. The modal already has one
    question for unsaved work, and the picker now asks it.
  - **Two loaders, named; skeletons left out (FT3).** A view's "loading" is
    not one signal in this app, and the tour reads the two SHARED ones. A
    skeleton is not a promise that data is coming, so it is not a reason to
    hold a step for twenty seconds and then leave the tour unstamped.
  - **A capture removed (FT4).** `cnScratchSwitchPage_` and the close each
    read the editor into `pending` and then called the save, whose first act
    is the same read. Batch 11 kept the two captures "for the case of a URL
    auto-linked on keyup" — but that path calls the input handler itself.
    The drive that was written to pin the captures showed they could be
    deleted, so they were; what is pinned is that the save reads the editor
    while it still shows the page, and before the panel goes.
  - **Left as they are:** two live Call Notes windows still offer each other
    their parked drafts (a per-window slot, or a liveness check between
    windows, is a design change to F40(e)); "Handled / day" still divides by
    the days a rep took inbound calls (whether an outbound-only day counts is
    the Department Dashboard's rule to set); the Scratchpad's session copy is
    still one page.
- <a id="c26-batch-12-server-small-items"></a>**Batch 12 — the department's own address is the department; a held reply resolves and logs under one lock; list reads are numbered against local changes; the Scratchpad has its own per-rep lease; the leading apostrophe is left (cycle 26 F41–F43).**
  - **The department map, read at the click (F41).** The row could have
    started storing full addresses — but the ToEmail cell keeps domains on
    purpose (a "Other" recipient may be a patient's address), and the map is
    already the app's record of which address is which department. Today's
    map is used: a department whose address changed since the send is
    recognised by its new one.
  - **Resolve first, under the same lock (F41).** Two locks in sequence is
    not a transaction. `drResolveRowLocked_` is the write for a caller that
    already holds the lock; `markDeptRequestResolved_` is the wrapper every
    other caller keeps using.
  - **Re-apply in the Spanish inbox, drop in Dept Requests (F41).** The
    Spanish re-read costs two Gmail scans, so its answer is kept and patched
    with the changes made since it was asked for. A Dept Requests read is
    cheap and the local patch is exact for a rep (a manager's reconcile is
    already on its way), so its stale answer is dropped and the stamp left
    cleared.
  - **A kept answer has a key (F41).** What was typed for one request is
    given back for that request only; a partly failed bulk resolve re-keys it
    to the requests still selected.
  - **A second lease prefix, not the note lease (F42).** One lease per rep
    would have made an autosave wait for the same rep's note save. No
    ScriptLock holder writes the Scratchpad tab, so nothing waits on the new
    key but another Scratchpad save of the same pad. It costs two Script
    Property writes per save, as a note save does.
  - **Eight seconds for a lock holder (F42).** Long enough for any healthy
    save; short enough that the punches and saves queued behind the holder
    (15 s each) outlast it. The holder refuses rather than writing over a
    save that may still be running.
  - **The decode hoist was already done (F42).** Batch 6 (F44) moved the PDF
    and screenshot decode-and-hash ahead of the lock; this batch only pins
    that it stays there.
  - **The leading apostrophe is left (F43).** See the amendment under g144.
    `sheetSafe_` must be idempotent, and it cannot tell its own marker from
    the author's apostrophe. Recorded so the one-line fix is not tried again.
- <a id="c26-fu-follow-ons"></a>**The follow-ons after Batch 12 — a save checks its lease before it writes, the Scratchpad lease is guarded by the user lock, expired unsaved text is said (cycle 26 FU1–FU3).**
  - **Refuse, do not renew (FU1).** A save near the end of its lease could
    extend it instead. That needs a check-and-set under the lock for every
    slow save, and a save that has taken fifty seconds is not healthy — it is
    better stopped, with nothing written and the note still in the form,
    than given more time. The check costs nothing: the holder knows its own
    `until`.
  - **The user lock as what it is (FU2).** Batch 12 took the Scratchpad off
    the user lock because it is not per person. That same fact makes it a
    second global mutex, separate from the project lock, and a few
    milliseconds under it is all the Scratchpad lease's check-and-set needs.
    The note lease stays under the project lock: writers that hold it rely on
    no new note lease starting.
  - **Said to its owner only (FU3).** A shared computer may hold another
    account's expired copy; removing it is right, announcing it to whoever
    is signed in is not.
  - **Left:** the leading apostrophe (a decision is wanted — Batch 12); the
    reply scan's by-domain rule, a fold's "resolve all", the kept resolve
    answer across a reload, parked drafts between two live windows, the
    "Handled / day" divisor — each a design choice.
- <a id="c26-batch-13-intake-remainder"></a>**Batch 13 — attached images are grouped into cards, one suggestion each; intake feedback from any org sign-in; the Intake store is kept, and says so; no regex lookbehind in a literal (cycle 26 F21–F23, F67).**
  - **Group, then merge (F21).** The alternative was to keep one suggestion
    and refuse to merge values that disagree. But two cards are two answers —
    primary and secondary — and the form has a field for each, so each card
    gets its own boxes, line and buttons, and using one leaves the other
    offered. What makes two reads one card is a value they share; a read with
    nothing to compare goes with the image before it, which is how a rep
    attaches a front and its back.
  - **The doubt goes toward withholding (F21).** An Advantage read that
    carries no payer, ID or group of its own could be the back of the Medicare
    Advantage card before it or a stray image. It is taken as the back, and
    that card's Medicare ID is not offered — a rep types a number that was
    withheld; nobody notices one that was offered wrongly.
  - **An org sign-in, not the recipient list (F22).** The endpoint could have
    required that the caller be the address the submission was sent to. An
    intake email is forwarded inside the team, and the person with something
    to say about the recommendation is often not the first recipient. An org
    account plus a submission id that exists is the bar; the row names who.
  - **Say "kept"; do not build the purge here (F23).** A purge for the Intake
    store is the scan's G1, an expansion item with its own decisions (what
    age, which tabs, opt-in). This batch corrects the label and pins it to the
    fact, so the day a purge exists the label has to change with it.
  - **Compile in a try; do not rewrite the patterns (F67).** The lookbehinds
    could have been rewritten as a captured prefix. Seven patterns tuned
    against real card reads would each change shape for a browser the team
    may not use; keeping the sources byte-for-byte and moving only WHERE they
    are compiled costs nothing in a current browser, and an old one loses the
    card reader alone.
  - **Left:** the opt-in Intake purge (G1); a limit on feedback rows per
    sender; the reader's toasts and "Replace?" dialog are English on the
    Spanish form (as before); other syntax newer than old Safari is not
    scanned for.
- <a id="c26-fv-follow-ons"></a>**The follow-ons after Batch 13 — a split card is joined by the rep, feedback calls are limited per sender, client scripts are held to ES2015 (cycle 26 FV1–FV3).**
  - **The rep joins; the reader does not guess (FV1).** The grouping could
    have been loosened instead — treat two IDs one character apart as the
    same card. That is the F21 defect coming back by another door: two
    people on one plan can hold IDs one character apart, and the reader
    cannot tell that from a misread. So the rule stays strict and the person
    holding the cards says when it was wrong.
  - **Mark the disagreement, keep the upper value (FV1).** Showing both
    values side by side would need a new control; the box already exists,
    and "Check this one" already means "compare this with the card".
  - **Never across a Medicare ID (FV1).** The merge withholds an MBI beside
    an Advantage read. A join that would do that is not offered, so the
    button cannot undo what F21 fixed.
  - **Every identified call counts (FV2).** Counting only successful rows
    would leave id-guessing unlimited; counting before identification would
    let an outsider spend a real sender's allowance. The count is per
    address, taken once the address is known.
  - **Pin the level the code already keeps (FV3).** Choosing which browsers
    to support is the operator's decision and was not made here. What could
    be done without it: measure the level every script already parses at,
    and hold it, so the question is asked the day someone needs newer
    syntax rather than the day an old browser shows a blank tool.
  - **NOT taken — the reader's toast and "Replace?" in Spanish.** It was in
    this pass's estimate. On reading the module, every Intake toast and
    dialog is English on the Spanish form — the Spanish is for the questions
    read to the patient — so translating these two would have made them the
    exception.
  - **Left:** the Intake purge (G1); a server-side check that the feedback
    sender was a recipient (deliberate); an undo for a join (Dismiss and read
    again); APIs a browser may lack, which a syntax level cannot see.
- <a id="c26-batch-14-docs-and-tooling"></a>**Batch 14 — the commands a session reads say what CI runs and what a deploy is; hand-carried lists are held to the tree; a waiver names its finding; an overwritten setting is stashed; the block is written by a command (cycle 26 F68–F71, F73, FW1–FW6).**
  - **Hold the fact, do not just correct it (F70, F71).** Each stale
    statement was a hand-carried list or count outside the generated block:
    seven files, two scopes, five twins, "NOT in CI", "runs LAST". Correcting
    them fixes today. So each is now derived by a pin from the thing that
    defines it — the workflow's own commands, the sync's own copy list, the
    manifest's scopes, the suite's own properties, `RETIRED_TOOLS` — and the
    doc states the list without a count where it can. A second generated
    block was the alternative; pins were cheaper and say WHY in their
    message.
  - **The handbook app's deploy is a line of its own (F70).** The Deploy
    Command is what every implement step reads last. It had no line for the
    second project, and batch after batch added "the handbook app is / is
    not affected" by hand. The line says how to tell: `handbook-sync.mjs
    --check`.
  - **A waiver carries `match`, required (F69).** Optional would have left
    the one existing shape — kind only — legal. There are no waivers today,
    so requiring it costs nothing and the next one is narrow by
    construction.
  - **One verdict for the axe run, in the gate module (F69).** The verdict
    was three conditions spelled out in `shoot.mjs`. It is `axeFailures` in
    `ci-gate.cjs`, beside the layout verdict, where the Node harness can
    drive it — a Chromium run is not needed to test the rule.
  - **A stash in Script Properties, not a smarter `finally` (F73).** A
    killed execution runs no code, so anything that must survive it has to
    be written somewhere durable BEFORE the change. The stash is two
    prefixes (a value, or "was absent"), raw, removed on restore. It is not
    re-entrant for one key, by choice: no test nests one.
  - **F68 was already done.** The scan's phone-width squeeze and its waiver
    were fixed by this cycle's FP1 (the masthead is a size container; the
    KNOWN list is empty). Verified here by the CI subset, not re-fixed.
  - **`--write` in two steps (FW3).** The harness that supplies two rows
    holds the pins that compare the other rows with the tree, so a stale row
    made the harness red and a one-step write refused itself. The rows that
    need no harness go in first.
  - **The follow-ons added at the operator's request** were the docs-and-
    tooling ones that needed no decision: FW1 (a clock-delayed DOM step
    released by the test), FW3, FW4 (an editor test for the feedback limit
    against the real cache), FW5 (the two-card scenario in CI's subset), FW6
    (Team Training's fixtures and scenario) and two stale facts. Two items
    on the list turned out to be done already and were struck: the
    resume-request test's one-minute-a-day failure (its clock was pinned in
    an earlier pass) and the outbound tab's data stamp (F24).
  - **Left:** product follow-ons, each small but not docs or tooling (the
    Reference drawer's blocked-copy dialog under the drawer; the rep's Search
    not showing its 200 cap; `archiveError` shipped and not drawn); a local
    command equal to CI and a cycle-open script (the scan's ST1); the
    handbook app's build stamp (ST2's other half).
- <a id="c26-fx-follow-ons"></a>**The follow-ons after Batch 14 — a restore says what it replaced, the blocked-copy dialog above every panel, a cut search and an unread archive said, reminder ids as data (cycle 26 FX1–FX8).**
  - **Report, do not refuse (FX1).** The backstop could decline to restore
    an old stash and ask. But the value sitting in the property after a
    killed run is usually a TEST's — one test address in `ADMIN_EMAILS`,
    every toggle at its default — and leaving that in place until someone
    reads a log is the worse outcome. So it restores, and puts the value it
    replaced in the log when that value was not the original. "The last
    value the suite wrote" would have made an exact check possible; it is
    not knowable, because some tests change a property through an endpoint.
  - **The layer is the dialog's, not the caller's (FX4).** An option every
    caller must remember is how the drawer's copy buttons came to open the
    dialog under the drawer. There is no case where "nothing was copied"
    should sit beneath a panel, so the option went.
  - **Team Training's narrow top cards were left (FX2).** The summary strip
    and the assign form are capped at 860px by their own rules — a form kept
    at a readable width above full-width tables. Not a defect; only the
    fixture's names were aligned with the roster fixture's.
  - **A condition that could not be false was removed, not pinned (FX7).**
    `voidCoaching` returns early for an item already void, so its later
    `status !== 'void'` guarded nothing. There is no behaviour to pin; the
    existing retraction pin follows the line.
  - **Left:** an undo for a card join, Day Edit not drawing `archiveError`
    (its date range never reaches the archive), a local command equal to CI
    (the scan's ST1), and everything that needs a ruling — F36, F39, F51 and
    the leading apostrophe.
- <a id="p26-payor-1"></a>**26post Payor 1: the payor sheet tool against the real workbooks — rows after the last state section are filed by their own name, every layout guess is said, the lookup reads the sheet's L; reps are not sent the team's outbound totals (F39 + F36, operator 2026-11-24)**
  The operator supplied the two source workbooks (the PMD payor sheet and the
  Manual Mobility team's). The app's real converter and the lookup's real
  colouring were run over all five payor tabs before anything was changed.
  **What was decided, and why:**
  - **After the last state section, a plan is filed by the state its own name
    begins with** ("Washington D.C MCOs" → District of Columbia, "Florida MCOs"
    → Florida). Only after the LAST section: mid-sheet a plan that names another
    state is said and never moved (PT3 stands), because there a wrong guess
    moves a real plan out of the section its neighbours explain. At the bottom
    there is no next section, so the sheet's own grouping says nothing.
  - **An "all other states" row is filed as "Not state specific"** wherever it
    sits, and does not end the group around it. It is the rule for every state
    the sheet does not list; a state on it is always wrong.
  - **An explicit "Not state specific" section keeps what the sheet put in it**
    — the BCBS tab ends with one, and a plan there whose name begins with a
    state is the sheet's choice, not a guess to correct.
  - **The preview says what the section reading decided** — one line each for
    the sections that begin above their "not listed" row, the rows filed by
    name, the "all other states" rows, a state listed in two places, the open
    end of the last group, and a sheet with too few sections to group. They are
    lines in the list the admin already reads, not warnings: none of them stops
    an import.
  - **Untitled columns are one line.** The real UHC tab has ten to the right of
    its codes; ten lines hid the two that mattered. The BCBS tab's untitled
    column of 567 cells stays dropped (the operator: a stray column).
  - **The lookup reads "L" as location-based and an X with a bracket as an
    accept with a condition.** Both are the sheet's own vocabulary, defined on
    its key tab. A bare "Y" stays neutral — an earlier operator rule, kept (reversed by 26post R7: a Y is read like X).
  - **F36: reps are sent nothing about the team's outbound calls.** The
    operator's ruling. The copy drops by key prefix and rebuilds the adjusted
    figures from their intake half; it does not null the whole adjustment,
    because "Avg talk excl. intake" is every answering rep's figure.
  **Not decided here:** what the Reimbursement Status words mean for a rep; the
  two District of Columbia sections on the Medicaid tab (a sheet fix); the 81
  BCBS plans listed before the first state section.
- <a id="p26-payor-2"></a>**26post Payor 2: searches driven over the real tables — the District of Columbia read as DC, another state's plans after the searched state's, the nearest names said to be that, blank codes named (FO-26-3 + FO-26-4, 2026-11-24)**
  Payor 1 checked the upload against the operator's workbooks. This batch
  drove the real search endpoint over the five converted tabs, with sheet
  stand-ins, and read what each query returned before changing anything.
  - **The District of Columbia is one state, however it is written.** The
    readers tried one- and two-word names; `insDcPad_` rewrites "District of
    Columbia", "D.C" and "Washington DC / D.C / District of Columbia" as DC at
    the same length. Rejected: adding a three-word pass to each reader — three
    readers, and "Washington" before it would still have read as the state.
  - **With a state in the search, a plan that is certainly another state's
    comes last** (before only a plan that EXCLUDES the state). The score alone
    let a Pennsylvania plan lead an Arkansas search. Only a certain state
    counts: a bare PA, MA, ID and the like are words on these sheets, and a
    wrong demotion hides a plan. The 20-point loss for any named state stays.
  - **A plan no sheet carries gets the not-listed rule.** The cards are kept —
    a misspelling still finds its plan — but when no plan holds every word the
    lookup says so first, gives the TRY rule, and names a catch-all row as
    coming before it. With a table not searched it is "not yet" not listed
    (cycle 26 F5's rule). Rejected: dropping the weak cards — the rep judges
    near-misses, and a one-word typo would then show nothing.
  - **A blank code is said, not omitted.** The card names the codes its plan's
    row leaves blank, by item category where the sheet has one; every code
    blank is said on the card without opening it. It says "blank on the
    sheet", not "not accepted" — what a blank means is the sheet owner's.
  - **Left as measured, for the operator:** a lower-case "in", "or" or "me" in
    a search is a word, so "in medicaid" finds Wisconsin; the twelve BCBS rows
    named only "medicaid" (a payer ID and no answers) lead a "<state>
    medicaid" search; cards are drawn grouped by table in the tables' order,
    not in rank order.

- <a id="p26-qa-r1"></a>**26post QA-R1: call recordings without Drive — dropped on the Recordings tab, cut into pieces in the browser, each piece a message in the deploying account's mailbox (operator 2026-11-30)**
  The QA module was built around a Drive folder, and this domain's
  administrator has disabled Drive for Apps Script. The operator wants to add
  dozens of call recordings at a time. This is part 1 of 2: getting recordings
  in, and playing them. Part 2 is "Take next" and removing audio after its
  retention period.
  - **Where the audio lives: the mailbox.** A spreadsheet was the first idea
    (it is where article images and HR PDFs went) and was rejected on size:
    a pool of a hundred recordings is hundreds of megabytes of text in cells.
    Google Cloud Storage is the right tool and needs billing and IT. Gmail
    needs neither: the operator ran a proof in the editor (1, 3 and 10 MB
    stored, read back byte for byte, removed for good) before anything was
    built. A piece is placed with Gmail's web API (`messages` upload), not
    sent — no email allowance is used and nothing lands in the inbox or in
    Drafts — and labelled `QA-Recordings`.
  - **Pieces of 3 MB, the playback chunk size.** One request to the server
    cannot carry a whole recording (the largest the app takes is about 5 MB
    of text), so a recording goes up in pieces, and a piece is exactly one
    playback chunk: playing chunk i reads message i. Nothing is assembled on
    the server, and the 40 MB playback cap is the upload cap.
  - **The ZIP is opened in the browser.** A ZIP of dozens of recordings is
    far over one request. The page reads the ZIP's own directory from its
    end, reads each file's bytes out by offset, and inflates a compressed
    one with the browser's `DecompressionStream`. No library is loaded. A
    Zip64 archive, a password-protected entry, and a browser with no
    decompressor are each refused by name; loose audio files can always be
    dropped instead.
  - **Audio is known by its first bytes, not its name.** The phone system's
    recordings have no ".mp3" in their names. The page checks before reading
    a file out and sending it; the server checks the first piece again and
    its answer is the one that counts.
  - **The agent and the call time come from the file name.** "users.359"
    is the agent's extension; the call report's roster tab lists each agent
    as "Name, ext". The 13-digit number after it is the call's time. The
    agent is never guessed: no extension, one the tab does not list, or one
    it lists for two people leaves the agent blank and the row says why. The
    call's time goes where a Drive file has its created time, so the audit
    period a recording counts for is the call's.
  - **Managers upload; reviewers review.** The three upload endpoints are
    manager-gated. A recording with the same name and size is not uploaded
    twice, and one that stopped half way is picked up where it stopped.
  - **What is where, for privacy.** The audio is PHI and sits in the
    deploying account's mailbox. The messages' subjects and attachment names
    carry the upload's id and piece number only. The recording's own file
    name — which holds the caller's phone number — is in the QA store only.
    The audit row has the id and the piece count.
  - **The manifest now declares the Gmail service.** The upload calls the
    web API with `UrlFetchApp`, so the `Gmail` symbol is not used; the
    declaration is there so a `clasp push` does not drop what the operator
    switched on in the editor. Drive stays undeclared (KBI-2's rule).
  - **Not built yet (QA-R2):** nothing removes stored audio. Until the
    clean-up exists, recordings stay in the mailbox.

- <a id="p26-qa-r2"></a>**26post QA-R2: an extension two people have held is chosen from, with the one who took calls that day offered; Take next; a recording's shown name; stored audio removed 30 days after a review is done and 90 days when it never is (operator 2026-12-01)**
  Part 2 of the recordings work. The operator's trial of part 1 on production
  added and played recordings, and attributed none: for a former employee and a
  current one, the extension in the file name was listed for two people on the
  roster tab. The operator's explanation: an extension is handed on when
  someone leaves, and the tab keeps both. They asked for a choice between the
  matching people, approved a pre-selected suggestion, and asked for the files
  to be shown under cleaner names with the caller's number in them.

  **The agent is chosen by a person, offered by the call report.** Nothing
  picks between two people. The server names them, and the queue groups the
  unattributed recordings so one choice sets many: one group per extension
  and per suggested person. The suggestion is the one candidate the call
  report's DQE tab shows taking calls on the call's own day; a day both took
  calls, or neither, suggests nobody. It is pre-selected in the group's
  select and marked on the detail's buttons, with its reason, and it is set
  only when a person presses the button. Grouping by the suggested person
  matters because an extension handed on in the middle of a batch has two
  right answers: the days before the hand-over and the days after it come out
  as two groups. The suggestion is refused outright when the call report
  cannot be read whole (no tab, drifted columns, the aliases unreadable) —
  half the data would favour whoever happened to be readable — and the panel
  says so instead of showing an empty suggestion.

  *Reading the name from the audio* was asked about and not done. The audio
  is patient information: a speech service is outside the current agreement,
  and a model run in the browser is a large download that is weakest on
  names. The date-based suggestion gets most of the benefit with no audio
  leaving anywhere.

  **One agent on many recordings is one endpoint, not sixty calls.**
  `qaSetRecordingsAgent` applies the two rules of the single write — a
  reviewer's own call is not theirs to move, and a changed agent withdraws a
  share — to each recording, counts what it could not set, and writes
  neighbouring rows as one range. The first draft read and wrote row by row
  under the lock; sixty recordings would have held it for about twenty
  seconds, longer than a punch waits for it.

  **Take next is "one at a time".** A reviewer's own open recording comes
  back first; only when they hold none is the oldest call they may review
  assigned to them. A recording with no agent is never handed out: without an
  agent the app cannot know it is not the reviewer's own call. The answer
  carries the recording in the queue's own shape, because the oldest call is
  exactly the one the page's newest-200 list may not hold.

  **The shown name is built, the file's name is kept.** The label is made on
  the server from the file name's call time, the agent, the extension, the
  other party's number and the length, by one function every list uses.
  Renaming the stored name would have broken the duplicate check and a
  resumed upload, which key on name and size; so `name` stays the file's and
  `label` is what is drawn, with the file's name a hover away in the queue
  and on a line under the detail's title. A name with no call time in it is
  not relabelled. The number shown is the operator's decision; it stays out
  of mailbox subjects and the audit log as before.

  **Audio goes, reviews stay.** The nightly job removes the mailbox messages
  of a dropped-in recording 30 days after its review was marked done, or 90
  days after it was added when no review was finished, and the pieces of an
  upload that never became a recording after two days. The windows are the
  operator's; each is a CONFIG seed with a Script Property override, and 0 —
  or a value that is not a number — keeps the audio, the direction a bad
  setting must fail in. The recording's row, scorecards and comments are
  never deleted: the row is stamped `AudioRemovedMs`, and a recording nobody
  finished becomes "skipped" with a reason, so neither Take next nor the
  sample hands out a recording with no audio. Messages are removed outside
  the lock and the sheet is changed under it, a recording at a time, and a
  recording is marked removed only when every one of its messages is gone —
  one that failed is tried again the next night. The run stops itself on a
  message budget and a clock and reports "partial" with what it left, since
  it shares its execution with the other nightly purges and rides before the
  cross-rep walk that must stay last.

  **The clean-up acts only in its own mailbox.** The web app runs as the
  account that deployed it, so that account's mailbox holds the pieces. The
  nightly job runs as the account that installed the triggers. Where those
  are two accounts, the job's mailbox has none of the messages, every removal
  answers "not found", and "not found" is what a message already removed
  answers too — the first draft would have marked every expired recording as
  having lost its audio while the audio sat untouched in the other mailbox.
  Found by reading the job against how triggers run, not by a test. Each
  piece row now records the mailbox it went into, and the job leaves a
  recording alone unless every one of its pieces names the account it is
  running as (a piece stored before the column exists counts only when this
  mailbox holds the QA label at all). A recording it will not touch makes the
  run "partial", with both accounts named and the fix: the account that
  deploys the web app must be the one that runs `installAutomationTriggers`.

  **Not verified:** nothing of part 2 has run in a deployed project. The
  DQE read, the mailbox removals and the real roster tab are exercised only
  through stand-ins in the test harness. Whether production's triggers were
  installed by the deploying account is not known here.

- <a id="p26-r1"></a>**26post R1: routine scheduled mail goes out on workdays, and the next workday answers for the days skipped; the India team's clock nudges are off (operator 2026-12-01).**
  The operator's report was two lines: automated emails fire on weekends and
  holidays, and the employees in India do not need clock-in / clock-out
  reminders at the moment. Four decisions shaped the fix.
  - **One rule, asked by the job — not a change to the triggers.** The
    triggers could have been re-created as weekday triggers, but that needs
    an editor step on every deployment, cannot know a company holiday, and
    costs trigger slots (five weekday triggers for one daily one, against a
    quota that has already bitten). `mailRunToday_` reads the day in the
    reader's timezone and the ONE holiday calendar; each job asks it before
    it reads a store or sends.
  - **Deferred, never dropped.** The operator was asked what a payroll export
    due on a weekend should do and chose "wait for the next workday". The
    same answer is applied to everything with a "yesterday" window: the first
    run after a weekend or a holiday covers the days since mail last went
    out. State-based digests (overdue training, overdue department requests,
    Spanish requests past seven days) need nothing — what was overdue on
    Saturday is still overdue on Monday.
  - **Only the admin failure alert still sends every day.** A dead trigger or
    a failed job on a Saturday is still worth an email to the admin; nothing
    else is. The pay-week reminder is left as it is — its day is already a
    computed workday.
  - **The India team is "not on the biweekly pay cycle".** The roster has no
    country column, and every roster timezone is Central by policy. The
    operator was offered the pay cycle or the Company column and chose the
    pay cycle (`empIsIndiaTeam_` = not `empIsPhTeam_`), knowing it also takes
    in anyone else paid monthly. "At the moment" is a toggle, not a deploy:
    **Admin → Config → Feature toggles → Clock reminders for the India team**
    (off by default = silenced). It silences the two in-app clock nudges
    (still clocked in after the shift; working but not clocked in), the
    missed clock-out email to the rep, and that rep's line in the managers'
    missed-punch summary and brief. Break reminders, the rep's own scheduled
    reminders and the pay-week reminder are not clock nudges and are
    untouched — the last is how they are told to check ADP, where they punch.
    The page is sent the answer (`getEmployeeState.clockRemindersOff`) and
    carries no copy of the rule (g131).

  Not done here: the handbook app's reminder emails are a separate project
  with their own trigger and are not gated (FO-26-31).
  The operator confirmed afterwards (2026-12-02, FO-26-33) that break
  reminders stay for the India team, and that the manager surfaces — the
  open-punch scan, the pay-period close card, Team Punches — need no change.

- <a id="p26-r2"></a>**26post R2: the Spanish Inbox — resolve for a member, assignment mail with the request, bulk assign, each member's reply time, the Dashboard share (operator 2026-12-01).**
  Six asks from the operator's testing, built as one batch.
  - **A manager can mark a request resolved FOR a teammate** — a request a
    member handled by phone, for instance. "Resolved by" in the resolve dialog
    (a manager's only; Me by default) credits the member: the resolve tab's
    ResolvedBy is theirs, so the share chart, the stats and the reply on the
    thread name them, and a new trailing **EnteredBy** column records the
    manager. The server refuses a non-manager and anyone not configured as a
    member (`spanishResolveActor_`) rather than guessing.
  - **The expand control says what it does** — "Show the full request" /
    "Collapse the request", chevron and words, on its own line under the
    request — and Open in Gmail stays in the actions row. The operator offered
    moving Open in Gmail into the expanded view instead; separating the two
    keeps Open in Gmail one press away on a card with nothing more to show.
  - **The assignment email carries each request** (reversing part of 22post
    C-8 — see that entry). To an org address only.
  - **Bulk assign** — the selection bar gains "Assign selected to…" for a
    manager and "Claim selected" for a member: ONE call
    (`assignSpanishThreads`), the single claim's rules per request, and ONE
    email to the assignee for the lot.
  - **Each member's median reply time** rides the resolution-share chart:
    business hours from the request to the member's own reply, the team
    figure's basis, from the same resolved rows the chart counts — so a manual
    resolve is counted and never timed (INV-187). A manager sees every row's;
    anyone else sees their own. **Since FO-26-37 (operator 2026-12-02 —
    "should be for managers only") this is a gate:** the resolved list sends a
    non-manager their own reply times and no one else's
    (`spanishResolvedTimesFor_`), each withheld row marked `timeHidden`, and its
    card reads "resolved" with a title saying why.
  - **The Dashboard Spanish card states the caller's share** of the week's
    resolved requests against an even split, by the chart's rules
    (`spanishMyShare_`), from per-member counts the stats now carry
    (`byResolver`, cache key v6). Facts, no tone — a member may be part-time.
    "Share of what" was read as resolved requests, the quantity the chart has
    always split.

- <a id="p26-r2b"></a>**26post R2b: an assignment can be told as a note on the request's own email thread — behind a toggle, off (operator 2026-12-01).**
  The operator asked whether the assignment notice could be "a response to the
  received email that generated the request", so the assignee answers from the
  conversation instead of opening the app, and whether the notice could say
  that answering there resolves it. Planned as a spike; built as one, behind
  `spanishAssignOnThread`, so it can be tried on real mail first.
  - **The note is sent through Gmail's web API**, the QA-R1 route (UrlFetchApp
    with the script's own token), with the request's `threadId`, `In-Reply-To`
    and `References` — so it joins the request's thread in the deploying
    mailbox, and the assignee's mail program files it in the copy of the
    conversation they already have (the inbox's mail reaches every member; a
    voicemail notification reaches each member's own mailbox, and threads the
    same way).
  - **To the assignee only, never a reply-all.** A reply would have gone to the
    requester. `Reply-To` is set to the requester and the Spanish inbox, so a
    Reply on the note reaches them, and the note says to Reply all on the
    conversation — a member's reply that reaches the inbox is what resolves a
    request. A voicemail note says to call back and mark it resolved in the app.
  - **The note must never answer the request** (g159): the walk reads it as
    neutral by how it opens. Without that, any deploying account that is also a
    member — and every thread with no member list — closed the request on
    assignment.
  - **Anything that cannot take a note falls back to the R2 email:** an
    address outside the org (it is sent the count), a thread with no
    Message-ID, a refusal from the API (a thread in another account's mailbox
    — the scheduled auto-assign runs as the trigger's installer, which the
    operator confirmed is the deploying account, FO-26-40), a throw.
    The assignee is told either way.
  - **A note for a single assignment, one email for several** (FO-26-42,
    operator 2026-12-02 — "notes for single assigns only and one email for
    bulk"): an assignee handed exactly one request by an action — Assign on a
    card, a bulk assign of one, an auto-assign run that gave them one — gets the
    note; one handed several gets the one email that lists them.
  - **The R2 email now says how a request is answered** — Reply all on its
    original email resolves it; a voicemail is called back — whichever way the
    assignee is told.

- <a id="p26-r3"></a>**26post R3: Team Notes opens on every rep's notes; the Issue field's handbook sections are collapsed; Dept Requests open on the last 30 days (operator 2026-12-01).**
  Three requests from testing the app, each about what a page shows first.
  - **Team Notes gains an "All" tab, and lands on it.** It lists every
    enrolled rep's notes for one day, newest first, on the Per-Rep view's own
    read-only card — which now names the rep and carries the note's own rep id
    to Comment, Reply, Coach, Delete and the form viewer. `managerGetTeamCallNotes`
    walks the roster through the one inclusion predicate (g03) and reads each
    rep through the same bounded one-day slice as `managerGetCallNotes`; an
    unreadable rep Sheet is named (INV-187) and a day past `CN_MGR_ALL_CAP` is
    "the newest N of M" (g152). The old landing, the training queue, walked
    every rep's whole history; the day's slice is lighter.
  - **No last-good paint on All.** The queues paint the last clean round and
    refresh behind the pill; All's cards carry comment and reply boxes, and a
    repaint behind the manager's typing would wipe them (g141). It loads like
    Per-Rep, and a comment, reply or delete patches the one card — found by its
    rep AND note id, since a note id is one rep's.
  - **The handbook sections are a toggle in the Issue label** — a count, with
    the list behind it. The strip had been a row under the field, which wrapped
    and grew the note card. The toggle sits in the label's own line (20px, no
    height added); the list opens OVER the form when asked, anchored to the row,
    and closes on Escape (inside it — the Log's clear-the-note Escape never
    sees that key), a press or focus outside, or opening a section. New picks
    paint it closed.
  - **Dept Requests default to the last 30 days, and say what that hides.** A
    request sent more than 30 days ago — resolved or not — leaves every list
    while the range is the default. Hidden, not deleted (the operator was open
    to deleting; nothing needs it): "All loaded" in the range control brings
    them back, and a line above the lists counts the hidden requests and how
    many of them are still open (g53), with "Show all loaded". The summary
    cards still count every loaded request — they are the period's figures,
    not the list's.

- <a id="p26-r4"></a>**26post R4: Intake — the language switch rides the rail, the Sent view is in English, and a diagnosis named in the wrong answer is OFFERED for its own question, never moved (operator 2026-12-01).**
  Three requests from testing the forms. The third started, as the operator
  asked, from a built starter list of terms for the operator to review.
  - **The English / Spanish switch sits on the rail.** It had been in the top
    bar, which scrolls away; a rep half-way down the PPD scrolled back to flip
    it. It is the first thing on the sticky rail of the PPD and both account
    forms. A flip re-draws the form, so it keeps three things the re-draw would
    lose: the typed answers (as before), the question at the top of the window
    — measured BEFORE the flip, because rows change height with the language,
    and restored with `scrollBy` — and the focus, on the switch. On a phone
    the rail sits above the form and does not stick, so there the switch is
    at the top of the form (FO-26-45).
  - **The Sent view is drawn in English whatever language the form was filled
    in.** The email always was (g43); the Sent view drew a Spanish form's
    labels in Spanish, so the rep's copy and the department's differed. A
    Spanish form says so in one line above the answers. The stored `language`
    still drives an amendment, which re-opens the form as it was filled. The
    same holds for PMD and PAP, which had the same defect.
  - **A diagnosis is offered, never moved.** The engine reads neurological
    diagnoses from Q43 alone (INV-112, unchanged); MS picked in Q41 counted
    for nothing. `INTAKE_DX_TERMS` lists, per category, the items of the
    question that holds it — neuro (Q43), heart or lung (Q42), vascular (Q29)
    — each with its plain names, Spanish names and short forms; every item is
    a value of that question's own list, so Add can only pick a chip that
    exists. Q41, Q42, Q29 and the notes are read; an exact list value is its
    own item, otherwise the longest matching term wins (whole words, accents
    and case folded; a short form matches only as written, so "MS" and not
    "ms"). A match shows a prompt under the answer — "Add to Q43: Multiple
    sclerosis (MS)" or "Not this" — and nothing changes until the rep
    presses one. "Not this" is kept for the patient and forgotten with it
    (g173). Only a neurological one changes the recommendation, so only it is
    toned as a warning and only it makes Preview ask ("Preview as is" / "Go
    back", which lands on the Add button); the others are offered quietly.
    Rejected: moving the value on its own — a rep who wrote "family history
    of MS" would have the patient treated as having it; a free-text match in
    the ENGINE — it would change every recommendation the app has sent.
    The list is a starter: the operator reviews it, and a term is added in
    `INTAKE_DX_TERMS` alone.

- <a id="p26-r5"></a>**26post R5: the handbook's reading column is centred in its area; the Reference drawer's missing images in the pop-out are NOT fixed — the cause found is a lead, not a reproduction (operator 2026-12-01).** The new dark desktop scenario also found a pre-existing contrast miss: `--muted-2` is AA on the dark paper, not on the chapter banner's tint (4.49:1), so the handbook's banner draws its meta line and index heading in `--muted` — a handbook-side dressing, like the banner itself (HBR2). **Amended (26post R12, 2026-12-08):** the banner had a third `--muted-2` line, the kicker ("Policies & Procedures Handbook · Chapter N", 4.497:1), and it takes `--muted` in the same rule — axe failed it on main's CI; the project's own contrast sweep rounded it to 4.50 and passed it (g116's twenty-ninth, FO-26-56).
  - **The empty band.** The shared reader's column is 900px (`.kb-man-mast`,
    `.kb-man-part`), left-aligned in `#kb-main`. In Team Tools that is fine —
    the view area is capped — but the handbook's reading area runs from the
    252px rail to the 264px side column, so at a 1920px window the column
    stopped ~480px short of the side column, and the band grew with the
    window. The handbook centres the column (`margin: auto`, `width: 100%` in
    the flex column) and pads the sticky band's rows — the bar, the reading
    trail, "Back where you left off" — by `max(own padding, 50% − 450px)`, so
    their contents start and end on the column's edges while the band's line
    and background stay full width. The 450px is half the shared column and a
    pin derives it from the shared rule. **Centred, not moved beside the side
    column:** capping the area and pulling the side column in moves the blank
    band to the right of the window instead of removing it; centring splits
    it, and the prose keeps its 610px measure inside the column (a table
    still fills 900px). **Scoped to the handbook app** (`styles_handbook.html`):
    Team Tools' Reference is untouched, and a pin holds the shared reader and
    Reference's styles to centring nothing. At or below a 944px area every
    value is the old one, so the 1440px scenarios did not move.
  - **The measurement.** A width check passed the old layout — nothing was
    too narrow, it was in the wrong place. The matrix gained `offCentre`: a
    scenario names boxes that must sit centred in their parent's content box
    (`HB_CENTRED([...])`), and one more than 2px off — or gone — is reported
    and fails CI's gate. Two scenarios at a new `DESKTOP` width (1920×1000);
    `handbook-section-light-desktop` is in the CI subset. Without the fix it
    reads −230px for both boxes.
  - **The pop-out (not fixed).** The drawer draws images and slideshows in the
    compact pop-out exactly as in the main window in the mock: the image
    observers are page-wide, no compact rule hides them, and a drawn
    ```gallery and a manual image measured the same at 480px as at 1440px.
    The difference is OUTSIDE the code a window runs: the pop-out opens
    `SERVER_WEB_APP_URL`, which is `WEB_APP_URL` or
    `ScriptApp.getService().getUrl()` passed through `normalizeWebAppExecUrl_`
    — and that rewrites a trailing `/dev` to `/exec`. A main window on the
    `/dev` test URL (the newest push) therefore pops out onto the last
    versioned deployment, which may predate slideshows (2026-10-19) and the
    ManualImages tab (M4-FU3); a `WEB_APP_URL` naming another deployment does
    the same. The deploy beacon cannot see it — each window compares against
    its own deployment. Unconfirmed against the live deployment, so no
    change was made: FO-26-48 asks which URL the operator works from.
    **Answered 2026-12-03 — the lead is ruled out:** the operator opens Team
    Tools from `/exec`, and `WEB_APP_URL` is that deployment's `/exec`
    address under `/a/macros/<domain>/`. Two differences remain open in
    FO-26-48: a pop-out left open runs the code it loaded until reloaded,
    and `normalizeWebAppExecUrl_` drops the `/a/<domain>/` prefix, so the
    pop-out opens the address Google serves to the browser's DEFAULT
    account (unlikely alone — the drawer's text and images share one
    server gate). Still nothing changed: the operator's report of what the
    drawer shows where an image belongs decides between them.
- <a id="p26-r6"></a>**26post R6: a manager deletes a recording from the QA queue — the row is kept and stamped `DeletedMs`, a dropped-in recording's audio is removed at once, and any review is kept (operator agreed 2026-12-01).**
  - **Hidden, not removed.** `qaDeleteRecording` stamps the trailing
    `DeletedMs` column (the header self-heals). Every list read —
    `getQaQueue`'s list, its count and the attribution panel, Take next (in
    its list and again under the lock), the sample — passes the row over,
    and the four single-row writes (status, assign, agent, share) and the
    group agent-set refuse it. The ROW stays because a Drive sync keys on
    the ids the tab holds: a removed row would be added again from the
    folder on the next sync. Rejected: deleting the row (the sync, and the
    review's scorecards and comments would point at nothing).
  - **The review is kept.** Coverage, the Log, Stats, My Reviews and the
    sample's "already reviewed" count read every row, deleted or not —
    a finished review is work that was done, and an agent's target is met
    by it whatever happens to the queue.
  - **The audio goes at once, by the clean-up's own path.** For a
    dropped-in recording the pieces are removed from the mailbox OUTSIDE the
    lock and `qaAudioForget_(…, 'deleted')` forgets their rows under it,
    stamping `AudioRemovedMs` without turning the recording "skipped". A
    piece the mailbox will not give up leaves its rows, and the nightly
    clean-up's plan expires a deleted recording at once whatever the windows
    (a window of 0 keeps a QUEUED recording's audio, never a deleted one's).
    Pieces in another account's mailbox are left whole and the page says so
    (the QA-R2 rule: "not found" there is not "removed"). A Drive file is
    never touched — the folder is the operator's.
  - **Who.** A manager only (`Manager access required.`, before any read
    or lock): a QA member reviews; a manager decides what leaves the pool —
    the upload's rule. The audit row is `QaRecordingDelete` with the id and
    the outcome (`audio=removed|pending|elsewhere|none`), never the file's
    own name.
  - **A file dropped again after a delete is a new recording:** the
    duplicate check passes a deleted row over, but its id stays known, so
    any of its leftover pieces are never taken up into the new upload.
  - **Not done:** an undo, a list of deleted recordings, and a bulk delete
    (not asked for).

- <a id="p26-r7"></a>**26post R7: the payor lookup colours and explains the sheet's status words and its Y, finds in / or / me only as states in capitals or as the whole search, and ranks its groups by their best card (operator 2026-12-03 — FO-26-1, FO-26-7, FO-26-9, FO-26-10).**
  - **Three spellings, one meaning (FO-26-1).** The operator: "Testing",
    "Need Test" and "Testing (Hold)" all mean there are not yet enough
    precedent cases with that insurance to put it in another category. They
    are one term, `Testing / Need Test / Testing (Hold)`, toned `info` and
    explained once; the sheet is not rewritten (the app never writes the
    payor tables). "Acceptable" (good) and "Rejected" (bad) were never wrong —
    they were drawn bare, with no colour and no explanation. The
    reimbursement line on a card is the same clickable term pill as the
    codes now.
  - **Y is read like X (FO-26-7).** A bare `Y` is accepted (good, the
    `Accepted / X` term, whose explanation says so); `Y ( 285-325 lb)` is an
    accept with a condition (warn), the X-with-a-condition rule. This
    REVERSES the 26post Payor 1 rule ("a bare Y stays neutral"): the
    operator said they should be coloured, and confirmed on 2026-12-07 that
    Y means the same as X — yes, acceptable (FO-26-50 closed).
  - **in / or / me (FO-26-9).** A lower-case `in`, `or` or `me` is the
    state only when it is the whole search; `IN`, `OR`, `ME` in capitals
    still are. The agreed rule alone did not stop "in medicaid" ranking
    Wisconsin plans, because the token matched INSIDE a word — so a search
    word of one or two letters now matches only at a word start, in the
    every-word test and in the score. Rejected: dropping short words from
    the search (a two-letter plan code is a real search).
  - **Rank order (FO-26-10).** The groups (one per payor table) were drawn
    in the tables' configured order whatever the search; they are drawn in
    the order of each table's best card, the tables' order breaking a tie.
    Each group keeps its own note and its sheet's key.
- <a id="p26-payor-3"></a>**26post Payor 3: the payor tables checked as their real CSV exports, through the upload's own reader — the key's letters are read in the code columns only; "Testing Hold" is the Testing term (FO-26-5, operator 2026-12-07; Medicare / MA first).**
  - **Why.** The upload takes a CSV, but Payor 1 and 2 measured the operator's
    workbooks as .xlsx — the CSV reader (`kbParseCsv_`) had never seen the
    real files. Each export is driven through `kbParseCsv_` →
    `insPayorFromSource_` → the lookup's tone and terms, in a scratch folder;
    the files are never committed (the repository is public).
  - **Medicare / MA (1,165 rows → 1,158 plans).** The CSV read cleanly: CRLF
    lines, five quoted cells holding line breaks and 178 with edge spaces are
    all trimmed by the conversion. Two defects, both fixed:
    - the conversion wrote the key's meaning over EVERY column but the plan
      name, so the six plain "Y" answers in "Plan Inserted Under Payor In UMS
      System?" (a Yes / No column) read "Yes, if Branch or Driver is located
      within 100 miles (Y)". The key's letters are now expanded in the code
      columns only (`keep[].code`);
    - "Testing Hold", without brackets, was drawn uncoloured — the Testing
      term takes it now.
  - **Left as written:** three cells that look like typos in the sheet
    ("hris" and "0" under Reimbursement Status, "1/13/23" under K0005) are
    shown neutral, as every unrecognised value is.
  - **Primary Medicaid (408 rows → 405 plans, 51 state sections)** needed no
    conversion change. Its one unexplained value, "OON Denial", is the bare
    out-of-network refusal (the operator, 2026-12-07) — red, explained as
    out-of-network.
  - **UHC (641 rows → 633 plans, 51 state sections)** needed none either: all
    45 answer values are coloured and explained. The TRY cells that run past
    K0005 into the key and untitled columns are dropped by the existing rules
    and named in the preview.
  - **BCBS (831 rows → 721 plans, 51 state sections)** needed no conversion
    change; two lookup readings were added: "OON wPA" is the OON w/ PA note,
    and "UMS- INN" — UMS is in network — is green like In-Network (the
    company's own name before an accept is no condition; any other word still
    is).
  - **Manual Mobility (42 rows → 26 payors)** needed no conversion change.
    Its standing note's Austin / San Antonio line named a person ("Must be a
    … Referral"); the operator chose the role (FO-26-6, 2026-12-07), so that
    line reads "Must be an Austin/San Antonio Field Ops Manager Referral" —
    applied on a line about Austin / San Antonio only, never to a word that is
    not a name ("Priority").

- <a id="p26-seams-pins"></a>**26post Seams pins: the seams audit's nine candidates written with their pins — the library checked against the code, the handbook page's rules, typed work guarded by a derived net, the jobs that need the deployer's mailbox named (FO-26-52 + FO-26-53, 2026-12-07).**
  - **The library is checked against the code (INV-472, INV-473, INV-480).**
    The audit found 73 rows whose wording the code had moved past. Rather than
    trust the next audit to notice, three pins read `.cycle/config.md` itself:
    every code name a row quotes exists in the tree (a name quoted on purpose —
    a removed key, an abbreviated test name — is listed with why, and the list
    only shrinks); a cache key stated as current is the code's; a gate tier a
    row gives an endpoint is its refusal's; a row a later one supersedes says
    so. **Not done:** rows with no quoted name, and supersessions no row
    writes down, are still an audit's to find.
  - **The handbook page (INV-475).** It states the DEFAULT frame mode, and the
    shared reader's print rule moved into `styles.html`'s one block (rule 9),
    which both apps load. The canvas-fallback part of the candidate was
    dropped: the handbook's own files read no canvas colour, so the check
    would pass on nothing (g138).
  - **Typed work (INV-476).** A derived net over every `ensureOverlay` call
    replaced the hand list and found three overlays with no guard; they ask
    now. **Waived, each with why:** two export date ranges, the blocked-copy
    dialog (the app's own text) and the day popover — its close also runs on
    mouse-leave, so a guard there needs the hover path told apart first
    (FO-26-55).
  - **The deployer's mailbox (INV-478).** The four jobs that read a mailbox
    are one list, derived by a pin from the trigger handlers that reach Gmail,
    and Admin → System names the two accounts when the triggers do not run as
    the deployer. It is said on the Admin page only: inside a trigger the two
    accounts are the same, so no job can see it.
  - **The payor round trip (INV-479)** is one synthetic export of every value
    class the five real ones showed, through the upload's own reader to the
    lookup's tone — the real exports cannot be committed to this repository.
  - **Pin names (FO-26-53).** Two pins whose names said the opposite of what
    they assert were renamed (g138), INV-305 got the DOM drive it never had,
    and the M-7 allowlist says why `emailFromCallNote` may hold the lock now
    that note saves hold a lease.

- <a id="p26-r11"></a>**26post R11: the day popover asks before a typed request is lost, and the resolved replies tell the time in the managers' timezone (operator 2026-12-08 — FO-26-55 and the IST stamp).**
  - **The day popover (FO-26-55).** A hover popover is not a dialog — it
    follows the mouse and closes when the mouse leaves — so it could not ask
    "Discard changes?" without asking on every hover-out. **Chosen:** the
    first focus inside a hover popover PINS it (as a click on its day already
    did); only a popover still in hover mode closes by hover; the pinned one
    asks on Escape, Cancel or the backdrop, from what its form holds (a type
    other than Full Day, a through date or notes — it is a static modal, so no
    input listener marks it dirty); a submit closes as saved. **Rejected:**
    asking from a hover popover (a question popping up as the mouse passes),
    and keeping the waiver.
  - **The resolved replies' time.** Both the Dept Request and the Spanish
    resolved replies stamped the time in `CONFIG.TIMEZONE` — the India storage
    frame — so a department read "resolved … 1:02 AM IST" for a resolve at
    1:32 PM Central. They stamp through `mailStampNow_`, in
    `CONFIG.MANAGER_TIMEZONE` with the zone's own abbreviation (CST, CDT in
    summer). The Spanish reply was not reported but had the same line, so it
    moved too.

- <a id="p26-r13"></a>**26post R13: Dept Requests is one list of rows, chosen by a view (operator 2026-12-08).** The page had grown four card grids, one per list the server ships (`allOpen`, `incoming`, `recentResolved`, `mine`), each a 300px-minimum card grid capped at twelve. A request the caller sent to their own department sat in three of them, and a manager scrolled about 1,600px to reach their own requests. **Chosen:** keep the server payload as it is and read it through ONE client view model — `drViewItems_(data, view)` lists each request once from every list a view draws on — with a chip per view (Needs attention · All open · Incoming · Mine · Resolved) whose count is the list it opens. **Needs attention is overdue or at risk only:** a reply the hourly check held back already leads the page under "Replies to check", and a second copy in the list was the repetition being removed. **Default:** a manager lands on Needs attention (what needs them), a rep on All open (their own work); a reader's choice lasts the session. **Rows, not a new component:** each row is still the shared `.sp-task` card (the Spanish Inbox vocabulary, its head/subject/actions slots, the data-req every in-place repaint finds), laid out as a line by `.dr-reqs` — so the optimistic resolve (g84), the fold, the expand and reply panels and the in-place repaint all carry over unchanged. Only Overdue keeps its tint; the others keep the tone bar, so a list of on-time requests is quiet. **The figures fold to one line,** read through the same counter as the cards (`drKpiCounts_`), and the line tones an overdue count, because a fold that hides a problem is worse than a long page (the Manage Time Periodic rule). **Rejected:** a Compact/Cards switch (the operator chose rows only), and a server change to merge the lists (the payload's lists feed the Needs-you count, the reminders digest and the audit, and the view model needs none of that to change). INV-482.

- <a id="p26-r14"></a>**26post R14: Admin → Config is grouped and folded (operator 2026-12-08).** Nineteen cards stood one after another, about 8,000px, each with a full-width green Save, and related cards far apart (Spanish members, QA reviewers and Team members are all about people). **Chosen:** write the cards as they were — each now keyed `data-cfg` — and ARRANGE them after the write (`cnCfgArrange_`): six groups (People & access, Email & departments, Schedules, Reference & AI, Features & QA, Data & retention) under a sticky bar with "Find a setting…", a link per group and Open all / Close all. Arranging after the write, rather than rewriting nineteen card builders, kept every bind-by-id, every save handler and every pin on a card's own markup as it was: the nodes move, they are not rebuilt. **Each card folds** to its heading and a summary from the payload (`cnCfgSummary_`); a summary that is a finding — no Spanish members, no AI key, a value at 80% of its Script-Property limit (the badge's own threshold) — is amber, because a fold that hides a problem is worse than a long page. Team members opens on arrival (the card the operator adds people from); the open set lasts the session. **Unsaved:** a settings card is marked from its first edit until its save's success clears it — one `cnCfgSaved_` call per save, pinned against the list; action cards (letterheads, data tables, team members, reconcile, enrollment) save their own way and carry no chip. **Not done:** asking before LEAVING the Admin view with unsaved edits — the shell has no navigation guard to hang it on (FO-26-58); sending a baseline with the other ten saves, as the toggles and retention do (FO-26-59). QA scorecard criteria sits with the feature toggles — the plan's six groups had no place named for it. INV-483.

- <a id="p26-r15"></a>**26post R15: Admin → System and Overview fold to one line per section (operator 2026-12-08).** System led well with Needs attention, then ran every reference section at full length — the store table, the lookups diagnostics, about thirty job and digest rows, a 200-row email log — about 5,400px. **Chosen:** keep Needs attention first and open; fold every section under it to a heading and a line, and take the line from the findings list the health dot is already derived from (g151's rule: a second derivation is how a surface reads clean under a red dot). Each finding belongs to exactly one fold. Email deliveries and the reply check, whose rows are not findings, read their own payloads, and a row the delivery log could not write is said on the line. The Email deliveries fold shows its per-email lines and keeps the row table behind "Show the log". Deploy readiness moves to the bottom of Overview, folded to its pill — the ADMIN_HANDOFF proposal ("you've deployed, so a permanent All clear no longer earns the top of the page"). A status card's link opens its section; when the section's read failed and drew no anchor, the link opens the fold by name, where the failure is said. The visual matrix keeps the folded default in its plain scenarios and opens every fold in the content ones (dark, error, no-Drive, Drive-disabled, tablet), so the content is still measured. The faint `--muted-3` text on System (the area label, the passing checks' reasons) and the usage table take `--muted-2`; `--muted-3` is decoration only. **Not done:** merging "Automation last seen" and "Digest heartbeats" into one jobs table — the folds took the page from about 5,400px to 1,700px, and the merge would rewrite the panel the run-ledger pins read (FO-26-60). INV-484.

- <a id="p26-r16"></a>**26post R16: Manage Time — the queues as counted tabs, a Live Status list, the week strip, Trends folded (operator 2026-12-08).** The page ran about 2,600px: three queue cards, a grid of Live Status cards, a month calendar and its day table, two charts. **Chosen:** (1) Needs you today is one area with a tab per queue — Time off, Adjustments, Missed clock-outs — each tab's count in view whichever is open, so no queue hides behind another; it opens on the first that has something, and an adjustments count still loading is "…" and counted as possibly something, never passed over as 0 (INV-187's rule for an operational queue); a tab the manager presses stays chosen for the session. This replaces the operator's 2026-09-03 two-column time-off/adjustments row. (2) Live Status opens as a list — one line a rep with the same chips and buttons; the cards with their sparkline are one press away. (3) Team Punches opens on the selected day's week (Sunday to Saturday, the grid's own columns) with Show month; prev/next move a week in week view and a month in month view; a week crossing a month edge shows the loaded month's days and moves into the next month's read. (4) The punch-activity and time-off charts fold under Trends, beside Periodic, with a line that says what is inside. All four are session state, like the existing groups. The tour's Manage step points at the new area. INV-485.

- <a id="p26-r17"></a>**26post R17: unusual punches are flagged for managers — the Philippines team's app punches (operator 2026-12-08).** The operator asked whether to flag punches well before or after the expected time, a long lunch, a day well over or under its hours, and a timesheet that disagrees with app activity, and decided: 15 minutes either side of the scheduled start and end, a lunch 5 minutes past its scheduled length, a day an hour off, activity 30 minutes away; manager-only (not on the rep's pay statement), and the Philippines team only (the India team punches in ADP). **Chosen:** ONE pure server rule, `punchFlags_`, reads each rep-day the Team Punches calendar already builds against the rep's schedule from the one resolver; the numbers are one server constant, `PUNCH_FLAG_RULES`, shipped as `flagRules`. **Expected hours are the shift less its LUNCH** — the short breaks are paid time; a rep who punches one out and back is deducted for it, and the day's line says so. A weekend, a company holiday and a day with approved time off have no schedule to read against and carry nothing. The activity flags are computed on the page, from the activity read Team Punches already makes for the selected day — never from a read that failed — and app activity counts clicks and keys in this app only, so the wording is "worth a look". **Where:** under the rep's name on Team Punches, a marker on each flagged calendar day (said to a screen reader), and today's flags on the Live Status line. **Not done:** the count on the pay-period close card and a line in Day Edit (FO-26-61) — the close card reads its period through the accrual's shared reader, which carries no punch times, and a second Timesheet read for a count was not worth its cost in this batch. INV-486.

- <a id="p26-r18"></a>**26post R18: a lunch is offered for a long day with none punched, and only a manager adds it (operator 2026-12-08).** The operator asked whether Manage Time should take out a 30-minute lunch automatically from a shift of 8 hours or more when no lunch was punched, noted subtly and perhaps requiring confirmation; decided: a confirm-to-add suggestion at 8.5 hours, 30 minutes, the manager confirms, placed from the scheduled lunch and a ~30-minute gap in app activity around it. **Why not deducted on screen:** the ADP export ships the raw punch rows, not hours — a lunch subtracted only in the app would leave the pay statement and payroll disagreeing, and US wage rules treat a silent meal deduction as risky unless the break was taken. **Chosen:** Day Edit (where a manager already applies app-activity suggestions) shows the offer under Breaks once the day's punches are known; "Add this lunch" fills a break row the manager can still change; the save writes real ADJ-Lunch rows, so every surface and the export carry the same hours, and column J's fourth state, `Suggested lunch (none punched)`, records where they came from — written only when the server finds the day still as offered (no break rows before, the clocks 8.5 h apart, exactly the 30-minute pair). A changed time saves as the manager's own entry. **Placement:** the scheduled lunch (the break named Lunch, else the longest — the Punctuality rule, now one helper, `schedLunchBreak_`), moved to the start of an inactive run at least 30 minutes long that begins within an hour of it; with no scheduled lunch, the middle of the day on a five-minute mark; never within half an hour of the clock-in or clock-out. Team Punches' no-lunch flag opens Day Edit, and an added lunch reads "Suggested". **Not done:** listing unconfirmed no-lunch days on the pay-period close card (FO-26-61, with R17's count). INV-487.

- <a id="p26-r19"></a>**26post R19: a manager's Needs-you has a Team half (operator 2026-12-08).** The operator asked for the manager dashboard to show escalations, urgent calls, pending training flags and the like, perhaps on the Needs you card; decided per the plan: one card, Yours then Team, the costly items loaded after, held replies left out. **Chosen:** a separate manager-gated endpoint, `getTeamPendingTasks`, rather than more sources inside `getMyPendingTasks` — the rep's list is cached per rep and busted by every flow that completes a rep's task, and the team's reads (every rep's note Sheet, the pay-period close) would have made every rep's list wait on them. Two parts: **fast** reads what Manage Time already reads (time off, adjustments, missed clock-outs) plus the Spanish Inbox's cached escalations; **slow** walks the reps' Sheets for flagged action notes and unanswered training questions (the last 30 days, so it is bounded) and reads the pay-period close for app-activity times to confirm. The page asks for both after the manager's own list and draws each as it lands. **Honest gaps:** the Spanish count comes from the inbox's own cached read — before anyone has opened the inbox that day there is nothing to count, and the card says it could not check rather than "0 waiting"; a rep Sheet that could not be read makes the count a lower bound, and the card says so. Each part is cached per manager for two minutes, clean rounds only — a decision made on Manage Time leaves the Team half within two minutes, not at once (the rep-side busts were not widened to every manager's team key). INV-488. **Amended (FO-28-79, 2026-12-23):** the fast part starts with the notes escalated to this manager, added outside the two-minute cache, so a resolved one goes at once — see [p28-b4](#p28-b4).

- <a id="p26-fo-round"></a>**26post FO round: the System jobs table, flagged punches on the close card and in Day Edit, and the shell's leave guard (operator 2026-12-08 — FO-26-60, FO-26-61, FO-26-58).** **FO-26-60:** Automation detail's two lists — "Automation last seen" (jobs that leave a run on record) and "Digest heartbeats" (jobs that only stamp a heartbeat) — said the same thing two ways; they are one table with a Status column. **Chosen:** the status is READ, not judged again — a heartbeat's own `stale` / `neverRan`, and a run job's entry in the server's problem list, whose text rides the pill's title — because a second verdict beside "Needs attention" is the g151 drift this panel was made to avoid. **FO-26-61:** R17's plan had a flag count on the close card and a flag line in Day Edit; neither was built, because the close card's reader kept no punch times. **Chosen:** the reader hands out the punch maps it already built (no second read), and the flags are read by the same rule Team Punches uses — `punchFlags_`, with weekends, company holidays and approved time off skipped — through one helper the close card and Day Edit share. They sit BESIDE the period's state, like FR1's inferred times: a flag is a thing to look at, and the export is the same either way. A day still without a lunch is counted apart, and leaves the count once R18's lunch is added. Day Edit reads the flags from its OWN punch read, so its line and R18's lunch offer work from the close card and Live Status as well as Team Punches (R18's offer had needed Team Punches' month loaded). R18's "Add this lunch" button took `--accent-ink` on the way (3.91:1 on its amber strip, first measured by this batch's scenario). **FO-26-58:** the decision recorded for it was "a shell-wide 'leave with unsaved changes?' guard"; the operator naming it is the answer. **Chosen:** a registry — a view registers a function that names what would be lost — consulted by `enterTool` and `showView` before anything moves, so Stay is free; re-entering the same view asks too, since an enter rebuilds its page; a guard that throws is nothing to lose, so a bug cannot trap navigation; closing the tab gets the browser's own prompt. Only Admin → Config registers today; another page with typed work can join with one line. INV-489, INV-490, INV-491.

- <a id="p26-fo-round-2"></a>**26post FO round 2: the operator's answers of 2026-12-08 — activity flags on the close card, holidays for the handbook, the BCBS hidden rows, a bare plan stops leading, the Accepts cell, and the follow-on sort.** **FO-26-62 (recommended, accepted):** the activity flags are read on the close card too, because the ActivitySummary tab already keeps each rep-day's first and last ping — one read, not one per day. A date is *condensed* when any rep has a row for it; only then is a rep's missing row "no activity". The server twin of Team Punches' rule is pinned to agree with it over one grid. **FO-26-49:** Team Tools already mirrors settings to the handbook through one KbSearchConfig cell; the holidays ride it, refreshed nightly, with their source. A copy over a week old is not trusted — the run then sends on weekdays and says the holidays were not known, rather than silently treating every day as a workday. **FO-26-2:** the rows above Alabama on the BCBS sheet are hidden by its owner — left out on that table only, and named in the preview. **FO-26-11:** a plan with no answer on any code stops leading — **chosen narrower than "last":** it moves below the answered plans of its OWN tier only, because "last" put an exact-name plan under two partial matches and a right-state row under another state's plan. **The Accepts cell:** the operator said "No" must be answered as written, and that the column is about scooters — the only items that ask the city list — so a word of refusal means not served, by token. **AMENDED the same day from the real values:** a first cut also read text with no word of acceptance as "cannot tell", but the real city rows all say "Exact City We Can Take Scooter" — a description of the row — so every listed city would have read "cannot tell". Anything without a refusal now serves. The warehouse rows' Accepts cells ("With 100 Miles Of This Address", and the Hawaii warehouse's "No Scooter in HI or K0827") are not read; the Hawaii note is an open question for the operator. **FO-26-56:** the contrast sweep compares the exact ratio. **The sort:** the 87 follow-ons recorded before FO IDs were given one disposition each — 62 closed (done, decided, superseded or a recorded limit) and 41 kept as FO-26-64 to FO-26-104; the proposal file listed every closure and its reason, and the block for this round keeps it. INV-490 (amended), INV-492, INV-493, INV-494.

- <a id="p26-fo-99"></a>**26post FO-26-99: the brand green as text is `--accent-ink` app-wide (operator 2026-12-08).** The handbook had done it since HB2.4; Team Tools still drew links, carets, labels and white-on-green buttons in `--accent`, 4.39:1 in light mode. **Chosen:** text and fills under text only — a green bar, dot, ring or progress fill carries no text and keeps the brand green; the success green (`--good`, the same hex in light mode) gets the same treatment through `--good-ink`, because it stays green in every palette. Hovers that went to `--accent-2` would have stopped moving (`--accent-2` IS the ink in light mode), so they take `--accent-ink-hover`. Dark mode is untouched by construction. **Measured, not assumed:** all 242 light-mode screens shot before and after — 949 elements under 4.5:1 before, 375 after (the rest are greys and other families, FO-26-63); before/after samples were shown to the operator. A search highlight inside a link now reads in ink (the link's green was 4.02:1 on it). **Left:** the Scratchpad's green swatch (it shows the colour), the public form page (its own palette), and completed training rows faded to 72% (FO-26-105). INV-495.
- <a id="p26-fo-106"></a>**26post FO-26-106: a warehouse's "No …" note takes the items it names out of its radius (operator 2026-12-08).** The Hawaii warehouse row's Accepts cell says "No Scooter in HI or K0827", and the operator confirmed it means that warehouse delivers neither; a scooter four miles from it was answered yes. **Chosen:** the note is read per warehouse and applied per ITEM — the endpoint gives each item its own location with the warehouses its note excludes, and the radius measures from the rest, naming the note. Scooters are matched by name or POV code (K0800–K0812) because the sheet's scooters are not all named "scooter"; a code on its five-character base, so a modifier does not hide it. The state in the note is passed over: a warehouse delivers from its own state, so "in HI" on the Hawaii row adds nothing. A word the reader does not know is kept, not dropped — the row is named in the diagnostics and a yes that ONLY that warehouse gives is "cannot tell", the g41 direction; a no is never weakened by it. **Rejected:** changing the sheet's wording to Yes/No (the operator's own suggestion, which would lose which items) and reading the note as a state exclusion for every warehouse. INV-496.
- <a id="p26-batch-ab"></a>**26post Batches A + B: the payor answer first and dated; a withheld reply that sends nobody outside; a failed image that says why (operator 2026-12-09).** **FO-26-100:** on a no-match the answer leads — the tables' standing notes run to several lines each and the results area scrolls at 360px, so "not listed" sat below its fold. **FO-26-97:** every payor import is dated in the same `INS_PAYOR_NOTE` map — chosen over a new property because the note and the date describe the same upload, and one bounded value keeps one writer; the threshold (90 days, `INS_PAYOR_STALE_DAYS`) is the server's and rides the answer (g131). A source upload before this change dated only its note, at the same moment, so that stamp stands in. **FO-26-101:** the operator's rule — nobody outside the org is involved — so the resolver is no longer told to tell an outside requester by hand; the reply stays withheld (F12). **FO-26-102:** intake drafts keep the member IDs as they are (won't do: a draft without them is nearly useless, and the 24-hour browser-only slot is the existing bound, F72). **FO-26-48:** the operator reloaded the pop-out and the images still did not draw, so the cause cannot be read from here; a failed image now shows the server's reason on its chip and reports it to ClientErrors through a new host hook (`reportImageError`, a no-op in the handbook app), naming the pop-out — the fix waits for what it says. INV-497, INV-498.
- <a id="p26-batch-de"></a>**26post Batches D + E: unused article images removable by an admin; the handbook reminder run's cut-off and failures reach its admins (operator 2026-12-09).** **FO-26-98:** `KbImages` was append-only because an article holds its key for good; it now gives up a key no stored text names. **"Names"** is searched, not inferred: every tab of the KB spreadsheet and of the HR spreadsheet (employee documents and templates may embed an article image) but the image tabs themselves, by a regular-expression TextFinder — wider than "the KB and KbRevisions columns" on purpose, so a comment, a quiz or a new surface that cites an image is covered without a list to keep. A spreadsheet that could not be searched is an ERROR and removes nothing (g128). **The grace period (30 days)** exists because a paste is stored before the article that cites it is saved; an undated row is never old. **Only a person's press removes**, never a job; the press removes only the keys the report listed, searches again before the lock, and is refused when the KB generation moved since the report (an article saved meanwhile may now cite one). **Left open:** an editor holding an unsaved citation of a byte-identical image that is both old and unused (the reuse path writes nothing) would lose it — rare, and said in the confirm dialog ("paste it again"). **FO-26-95:** Apps Script ends an execution at six minutes, so a record still `running` past seven minutes describes a run that was cut off; its 15-minute claim is released then, and the run that finds it records `previousCutOff`. A failed or partial run, or that finding, emails the handbook admins — counts and the reason, no reader addresses — and records `alert`; the page reads the run length from the server (g131). INV-499, INV-500.
- <a id="p26-s2"></a>**26post S2: Stats load speed — one read per rep Sheet, finished days kept, the read-ahead warms the Stats page's own windows, the browser keeps the last view (operator 2026-12-09).** The slow part was measured, not guessed: on every team cache miss each rep's Sheet was opened TWICE and three whole columns read (DateLocal for the notes, DateLocal and SubformData for the intake calls); the Team presets ask for windows the read-ahead never warmed (Today's 30-day breakdown, transfers with queues, outbound), so the first viewer each hour paid for them; Me's range read transfers for the rep alone, a key nobody else warmed; the intake-volume table was asked for only after the main table had painted; and the page's last answer lived in memory only, so a reload started from nothing. **One read:** `cnRepWindowCounts_` serves both counts from one open — DateLocal whole (it is the only way to find the window's rows when a reconciled or hand-entered row sits out of order, g152) and SubformData only over the rows between the window's first and last. **Kept days:** a day two UTC days back is finished on every roster timezone, so its counts are kept six hours; today and yesterday are always read. A hand edit to an older day's note in the Sheet itself shows within those six hours; a manager's delete clears its day at once (a rep's own delete window is minutes, so it only ever touches today). A rep whose Sheet fails is unavailable, as before, and kept by nobody — so the next load re-reads that rep alone while everyone else's finished days come from the cache; the team payload itself is still not kept while any read is degraded (g129). **The read-ahead** now warms, for the manager's and the storage "today", every window `statsWarmWindows_` lists, in the four families the endpoints read, with the cohort list — so the keys are the ones Team and Me ask for; Me's range now reads transfers with queues for the cohort, which is Team's kept window. It stops at four minutes and names what it left, and a new day is new work even when the data stamp has not moved. **The browser copy** (`umsStatsLast`) is keyed by the account AND the role, so a view-as preview never paints a manager payload; it carries no patient data (names, counts and times). **Note coverage over 100%** was checked, not changed: coverage is notes ÷ inbound answered calls, and notes include outbound and follow-up work that the inbound count does not — a rep with one answered call and three notes reads 300%. No note is counted twice (the live Notes tab only); a note logged after midnight in the rep's own timezone is dated that day while its call is the CDR's day, which can move a note across a day boundary. Whether to add connected outbound calls to the denominator is the operator's (FO-26-107). INV-501, INV-502, INV-503.
- <a id="p26-l"></a>**26post L: Manage Time and Admin → Config two to a row, an All tab on Needs-you, one animated fold (operator 2026-12-09).** **The pairs** are `auto-fit` grids, so they fold to one column by the room the view has — the pop-out, a phone and the shell's 600px cap below 1024px all fold on their own, with no breakpoint for g50 to catch. Manage Time pairs a queue with Live Status, Export with the Timesheet Doctor and Recent Punches with Recent Activity; a lazy card that renders nothing when clean takes no column (`:empty`), so Export keeps the row most days. The pay-period close and PTO cards stay full width — they were not named, and the close card is a checklist that needs the width. **The All tab** lays the three queues three wide; it is a choice, never the opening tab, because the R16 rule (open the queue that has something, beside Live Status) is still the better first look, and with All open Live Status takes the row below. Its count is the three summed and, like every count here, "…" while one is unknown and "!" while one failed (INV-187). **Config** pairs the folded cards in the three groups the operator named, at most two to a row (three appeared at 1440px under a plain 380px minimum — measured), and an OPEN card spans its row so an editor keeps the width it was written for; the order is kept, so an open card can leave a gap beside the card before it rather than pull a later one into it. **The fold** is one helper, `foldAnimate_`, for Manage's groups and Admin's Config and System folds: a short height-and-fade — the one exception to the transform/opacity motion rule, because the height is the thing that changes — off under reduced motion. `hidden` remains the state: a close sets it when the animation ends, so the toggles read their button's `aria-expanded` and a second press mid-close reverses it; a forced open (a link into a fold, Open all) is immediate. Dept Requests and the other folds can adopt it when they are next touched (the DR batch). INV-504, INV-505, INV-506.
- <a id="p26-p1"></a>**26post P1: the pay statement says why a day was adjusted, and marks paid holidays, PTO and adjusted days (operator 2026-12-09).** The statement already showed an adjustment REQUEST's reason (25post B4), but a manager's Day Edit and a rep's immediate fix left only an "ADJ" chip — the reason was in the AuditLog, where no rep can read it and a bounded tail eventually loses it. **The reason now lives on the row it explains:** Timesheet column K, "AdjReason", past the nine columns the ADP upload carries (the export still copies A–I, so ADP sees nothing new) and after J's inferred mark. Every writer of an `ADJ-` row writes it through one helper: the rep's own words for an immediate fix or an approved request (never the break-intent note, which is the audit row's), the manager's for Day Edit. A Day Edit UPDATE always writes — an edit with no reason clears the old one, because a reason that outlives the change it explained would explain the wrong thing. It is a plain-text cell (g144). Deleting a punch leaves no row, so its reason stays in the AuditLog only. **The colours** are tint, a left bar and a word together, never colour alone: a paid holiday (green, named from the ONE calendar, H1), PTO (blue), an adjusted day (amber), ranked in that order when a day is two of them; a key names only the kinds the period has. **A company holiday with no punches is the office closed**, so it no longer offers "Request edit" or shows a dash — before this it read as a missing day. P2 will credit its hours. A reason the day's request line already shows is not repeated. INV-507, INV-508.
- <a id="p26-p2"></a>**26post P2: paid holidays credited, overtime by rule and by a manager's mark (operator 2026-12-09, two rounds of answers the same day).** **The rules are the operator's:** a company holiday (the ONE calendar, H1) on Monday–Friday credits 8 hours with no punches — every rep works Monday to Friday, so "a rep who normally works that day" is any weekday; a weekend holiday credits nothing. Hours worked on a holiday are overtime. A manager may mark any day overtime: on a regular weekday the hours past 8 count (a day holds ONE clock-in/out pair, so extra time extends the same shift — a second pair would have been a change to every reader of the Timesheet), on a weekend or holiday every hour. Everything else counts toward 40 worked hours in a Sunday–Saturday week, and what passes 40 is overtime on the day it passes (the end of the week, where the hours were actually worked over). The credited holiday hours do not count toward the 40 — worked hours only, the FLSA reading the operator chose — and overtime already taken out never counts toward 40 again. **One pure split** decides all of it, over whole weeks: the statement reads its timesheet from the first week's Sunday to the last week's Saturday and cuts the period out, so a week that straddles two periods is judged whole and its overtime lands in the period of the day that passed 40. **The mark is a row of its own** (`OvertimeDays`, append-only, latest wins), not a Timesheet column: the punches stay ordinary rows, nothing moves a row index, and nothing reaches the upload. Day Edit sends it only when it read the day's mark (a save cannot clear a mark it never saw) and only for one day (range mode leaves marks alone); it is written after the punches, and a failure is said beside them. **ADP:** holiday hours are typed in by hand today, so they are LISTED beside the export link and in the automated email — one line per holiday with the reps it credits (everyone on the roster today — since Cycle 27, the people `payHolidayCovers_` credits: inside their roster dates, a leaver only up to an end date) — never added to the file; the overtime mark stays in Team Tools. **The estimate** adds holiday hours at the rate and pays overtime at the base rate, as the operator chose; it still says it is an estimate. INV-509, INV-510.
- <a id="p26-dr"></a>**26post DR: Dept Requests resolves several requests at once, and its top is three rows shorter (operator 2026-12-09).** **Select several:** every OPEN request carries a box, and a bar beside the view chips says "Select all shown", how many are selected, "Resolve selected" and Clear — the Spanish Inbox's bar (Batch C) on this page, its classes reused. The selection is state, by request id, so a re-render keeps it; it is pruned to the requests still open on every render, and only the requests in the list on SHOW are resolved — one selected under another view chip, or a filter, is never resolved unseen; "Select all shown" skips a request inside a closed fold. **One call, the single resolve's rules:** `resolveDeptRequests` checks the caller before the lock (g17, F58), then holds ONE lock, reads the RequestId column ONCE for the whole selection, and judges each request by the same rule (`drCanAct_`) and writes it with the same writer (`drResolveRowLocked_`, which now takes the row found) — so each still gets its own `DeptRequestResolved` audit row, plus one `DeptRequestResolveBulk` row (written FIRST since FO-28-15); every reply on an email thread goes AFTER the lock (g34), and what became of them is counted by reason. It asks first. A request it could not resolve stays selected and is NAMED with its own reason in a notice that stays until it is read (g142, FR2); the rest flip in place, from the patched cached payload (F41 numbers the change). **A compact top:** the title, a one-line subtitle and the Tracker / Audit list switch share ONE row; the paragraph that explained tracking — a full-width box above every list — folds behind "How tracking works", open for the session once opened; the department chips share the sort and date row; the view chips share theirs with the bulk bar. Every row wraps on a narrow screen. **The page's folds** (By department, a TRX fold's earlier requests, How tracking works) open and close through the shell's one animation (`foldAnimate_`, 26post L). INV-511, INV-512. **Amended (28post Batches 2 + 3, 2026-12-23):** the press takes no comment and its confirm says to resolve one on its own to leave one; an urgent request in the selection stays open and is named ([p28-b3](#p28-b3)).
- <a id="p26-s1-s3"></a>**26post S1 + S3: the Stats headline card in the partner dashboard's layout, and bilingual reps' Spanish-queue calls shown beside whole totals (operator 2026-12-09).** **The card** follows call-data-reporting's Company snapshot (`ovRenderCompanyAggregate_`): an accent edge; the % answered with its target line; a grid of the call figures — Rung, Answered, Missed, Avg talk, Total talk, and on Team "Active N of M"; and the trend shaded against the target as the partner's `irSparklineGoal_` draws it — a 70–100% band widened to hold every point, green between the line and the target above it, amber below, a no-data day skipped and joined across (M9). With no published target there is no goal chart: the plain line is drawn (H2 — no standard, no verdict). The Adjusted figures are the card's footnote, and the old rail's other rows — Notes, Intake, Transfers, Outbound — are tiles under it; the per-figure mini sparklines are gone (the trends section below carries them). "Active N of M" is the partner's denominator: M is the roster reps with call data in the 30 days the single-day trend already reads (the roster holds people who take no calls); a range shows N alone. Team ATT is answered-weighted like each rep's (M3). **The Spanish queue** comes from the DQE tab's Queue Split column — found BY ITS HEADER (g121), JSON per agent-day `{queue: {u, r, m, a, t, n}}`. The operator chose whole totals with the Spanish share beside them, not a CSR / Spanish split: no count, rate or talk time is reduced; a Spanish cell says how many of the answered came in on A_Q_Spanish and that they are inside the totals. The partner's rule decides a split day: an empty cell is a day built before the column (no split), `{}` a split day with nothing in it (a measured 0). Days in a window before the first split day are named on a chip — "per-queue detail starts <date>" — and a window with none, or a tab with no such column, says that instead. A manager sees the team's Spanish figure, a Spanish column on the per-rep table (a dash, never a 0, for a rep with no split day) and in Copy table; a rep's view of the team carries none of it — the bilingual reps are one or two people, so that total is theirs (g33, F36). Every cache that holds the new shape is bumped (INV-85). INV-513, INV-514.
- <a id="p26-o1"></a>**26post O1: the OOP Order tool — an item from the OOP pricing sheet, its delivery method one of its price columns, a quantity, the delivery area warned and confirmed, the price re-read from the sheet at Preview and Send (operator 2026-12-09).** The department email's OOP Order subform (it was Base Cost, Shipping and an optional tax) now searches the pricing sheet by item name or HCPCS (`searchOopPricing`, the picker the external composer uses) and offers the item's own price columns as the delivery methods — pick-up, with shipping, with tech delivery, each a total in the operator's sheet; a cell that is not one amount ("Call for price") cannot be ordered at a price. With a quantity the total follows on the page; the server computes every figure the email carries. **The price is a commitment (OOP-B):** `oopOrderVerify_` reads the sheet again at Preview and at Send — the send BEFORE it takes the lock (g17) — finds the row by name AND code (K7), the price by its column, compares it with the price the page showed, and refuses a change with what the price is now; an unreadable sheet refuses (the fail direction is closed). **The delivery area** is the Reference drawer's own check (`checkOopEligibility`) run on the shipping address, the out-of-pocket answer for this item (by name and code); it runs when the item is chosen if an address is in, and on a button. The operator chose warn-and-confirm: "outside" shows an alert and a box — the customer was told, and the order goes ahead — and the server refuses an outside order without it; the email states the answer, confirmed or not (an order with no answer said "Not checked" until Cycle 28: it is refused now, and an answer must be for the address the order ships to — see [c28-batch-1](#c28-batch-1)). **Recent items** are this browser's last six (`umsOopRecent`), searched again when picked — a price is never remembered. **By hand** stays for an item the sheet does not carry: the old fields, and the email says the price was entered by hand and is not from the sheet; a draft from before the tool opens there. The sales-tax toggle (`oopSalesTax`) still applies, to the subtotal. INV-515, INV-516. **Amended (28post Batch 6):** an order holds up to ten items, each checked this way — see [p28-b6](#p28-b6).
- <a id="p26-o2"></a>**26post O2: the OOP items' pictures — read from the pricing sheet's image cells by an admin press, kept in the KB store by content, shown in the OOP Order picker (operator 2026-12-09).** The operator puts pictures IN the OopPricing cells (an in-cell image, by upload or URL). A picture placed in a cell is served from a Google-hosted content URL **tagged with the deployer's account** — anyone holding it sees the picture as the deployer — so no page is ever given it: `syncOopItemImages` (admin) fetches each picture on the server and keeps the bytes in the KB spreadsheet's `OopImages` tab (the KbImages row shape and ledger, keyed `oopimg-` by content hash), with an `OopImageIndex` from item (name AND code, K7) to key; `searchOopPricing` carries each item's KEY, and `getOopItemImages` serves the bytes by key (the KbImages reader). **A press, not a read on every search:** fetching pictures per lookup would cost a fetch per item per rep. A press keeps a picture whose source is unchanged (the index stores a hash of the source, never the address) and fetches at most 250, saying how many are left. **The token goes only to Google:** a Google host may be asked again with the script's token after a 401/403; another host never is. A Google-hosted cell picture is asked for at 600px first, under the 1.5 MB store limit. **Every outcome is named**, in words that never quote the address — read, unchanged, none, later, failed (with why); a failed read keeps the picture read before. The tabs are skipped by the article-image clean-up (FO-26-98), whose keys they never were. The picker draws a picture once it is read, a quiet box while it loads, and "no picture" with its reason when the read failed — never a broken image. INV-517, INV-518. **Amended (28post Batch 7):** the pictures are larger in the OOP Order window and also travel inside the department email — see [p28-b7](#p28-b7).
- <a id="p26-n"></a>**26post N: each person chooses which automated emails they are sent, by type — the in-app notice is always on; documents to sign, coaching and the app's own alarms are always emailed (operator 2026-12-09); FO-26-112: the item pictures in the other two price pickers; FO-26-113 settled.** A registry, `NOTIFY_EMAIL_TYPES`, names every optional email with who is offered it (everyone, managers, Spanish Inbox members) and **where it still shows in the app** — so turning an email off never hides the thing it was about. `NOTIFY_ALWAYS` lists what is always emailed, with the reason and the functions that send it: documents to sign and their reminders, coaching (both the operator's), a form submission that could not be saved (what the patient typed is lost unless the rep sends it again) and the app's alarms. **One question at every sender:** `notifyEmailWanted_(email, type)`, and `notifyKeep_` / `notifyOff_` over a list, which log each person who turned the email off as an **`off`** delivery row — the delivery log never reads a choice as a gap. A digest everyone turned off sends nothing and is an ok run. A pin derives the senders from every `appSendMail_` call: each asks its preference, is named on `NOTIFY_ALWAYS`, or is a helper whose every caller filters the list it hands it; documents and coaching never ask. **Fail direction:** a store that cannot be read SENDS (a nuisance beats a miss) and is read once per run; the page, though, says it could not read the settings rather than drawing every switch on. **Stored** on the ADP sheet's `NotifyPrefs` tab — one row per person, the types they turned off (no row is everything on); only offered keys survive a read, so no cell can switch off an always-emailed kind. A switch sends ONLY its change and the server merges it under the lock (F18). The panel (Settings → Email notifications) is buttons, not checkboxes, so the overlay's discard guard never asks about work already saved. **The manager daily brief** is one more switch; while the brief is on, the four digests that ride it are not sent apart, and the panel says so. **FO-26-112:** the external composer's price picker and the Reference drawer's lookup draw the O2 picture by key — one helper, `oopAttachImageKeys_`, for every endpoint that lists OopPricing items. **FO-26-113 (the operator: "go with your recommendation") — the press stays:** pictures change rarely and the press sits where an admin has just edited the sheet; a nightly read would add a trigger, a run row and an unattended fetch with the deployer's token for no gain. INV-519, INV-520, INV-521. **Amended (Cycle 28 F30, operator 2026-12-14):** "while the brief is on, the four digests that ride it are not sent apart" holds for a manager the brief reaches; one who turned the brief off is sent the digests they left on, and an email a manager turned off is left out of their brief — see [c28-batch-4](#c28-batch-4).
- <a id="p26-g"></a>**26post G: the first use of a window last used on an earlier day shows a "New day" card — Start my day reloads the app and starts the day's activity from that click; the clock-in status, fetched fresh, for everyone (operator 2026-12-10); FO-26-114.** The operator asked whether the app should require a sign-in each work day: a window left open overnight runs yesterday's code and data, and its first gesture counted as today's activity before the rep had decided to start. The app cannot make Google ask for a sign-in, so the card is the confirmation. **When:** the window's last use was on an earlier day in the rep's own timezone AND at least four hours ago (`newDayDue_`), checked on the first gesture, on the window becoming visible and on focus. The idle half is load-bearing: the India team's evening shift crosses midnight in IST, and a shift never stops for four hours, so the card never lands on a call; a long idle on the SAME day is the deploy beacon's business, not this card's. **Activity:** the presence handler asks the card first, so a gesture behind it is neither counted nor pinged; Start my day sends the one server-timed presence ping (with no counts) and reloads when it is answered, or after four seconds. **Required:** the card's close hook refuses — Escape, the backdrop and every close path leave it open; Start my day is the one way out. It rides the layer above the floating panels (the Scratchpad cannot cover it). Before reloading it asks when the page's leave guard or an open editor overlay holds unsaved work ("Keep this window" keeps the card); a beforeunload prompt is not asked twice. **The clock line** reads a fresh `getEmployeeState`: not clocked in, clocked in since the first clock-in, on lunch, clocked out — the India team, whose hours are kept in ADP, is told so rather than "not clocked in"; a day off says so; a failed read says Start my day loads it. Each open window shows its own card. **FO-26-114:** the composer's price-picker sub-line (code, effective date) is sized on its base rule — it inherited the form's size and read larger than the item's name. INV-522.
- <a id="p26-fo-round-3"></a>**26post FO round 3: note coverage capped at 100% with filler notes counted out and listed for managers (FO-26-107); overtime and holiday hours on Team Punches and the pay-period close card (FO-26-108); roster start and end dates that bound the holiday credits (FO-26-109); offboarded reps out of the manager queues (FO-26-44); light-mode text that reads (FO-26-110, FO-26-63) — operator 2026-12-10, the three choices on their defaults.** **Coverage** is notes less filler over answered calls, never over 100% (`cnNoteCoverage_`). A note is **filler** (`cnNoteFillerReason_`) when Issue and Resolution together hold fewer than two words of two letters, only placeholder words (`CN_FILLER_WORDS`, or one character repeated), or the same caller, patient, issue and resolution as an earlier note that rep saved that day — a template used for another caller is not a copy. Filler is counted OUT of coverage (the operator's default). A **burst** — five or more notes each within 20 seconds of the last — is LISTED, never counted out: catching up after a busy stretch looks the same. The count rides the one window read (Caller → SubformData across the window's rows) and the kept day (`cnwin:v2`). Managers see "· N thin" beside a coverage figure on Team Metrics and the Call Notes manager table; it opens the list (`managerGetThinNotes` — dates, times and reasons, no note text). A rep sees only their own capped percentage. **Not built: the per-day cap** the plan named — each day counting at most as many notes as calls that day. Team Metrics reads each rep's calls as one total per window, so a per-day cap needs another call-data read on every Team load; the 100% cap and the filler rule are what was asked for (FO-26-115). **Overtime and holidays for managers** use the pay statement's own rules: `payOvertimeSplit_` over WHOLE Sunday–Saturday weeks (the close card and Team Punches read the weeks around their span — `payWholeWeeks_` — and keep their own lists to the span), `payHolidayCredits_` up to today. Team Punches marks each day's rep row "OT h" with its reason and a weekday holiday's credit line; the close card lists each period's overtime and holiday hours per rep (`payCloseOvertime_`). A failed read is said (`otError`, `payError`), never "none". Only hours, never a pay rate. **Start and end dates** are roster columns T and U (`EMP.START_DATE`, `EMP.END_DATE`, `ROSTER_CACHE_KEY` v13): Add team member writes the start (today by default), Offboard writes the end (the managers' today) when none is set, and an admin edits both in Team Members (`adminSetEmployeeDates`). A blank start is "since before records began", a blank end "still here". A company holiday is credited only inside them — on the export's holiday lines (an offboarded rep WITH an end date is credited the holidays before it; one with none is left out, as before), on the person's pay statement, on the close card, and named as an exception on Team Punches. **Contrast:** text that must be read is never faded — the crumb separator, a weekend date, a taken break, a done training row, an acknowledged coaching card and an archived tag are shaded or struck through instead; amber TEXT is `--warning-deep` (OUT, the Team table's Missed, the Scratchpad's amber); a placeholder dash is `--muted-2`, never the decoration-only `--muted-3`. The light-mode matrix went from 18 low pairs to none. INV-523, INV-524, INV-525, INV-526.
- <a id="c27-payroll-seam"></a>**Cycle 27 A1–A6: one rule for who a holiday credits; every ADJ- writer writes its reason; an approval re-asks the closed-day rule (the Time Clock payroll seam audit, 2026-12-11).** `payHolidayCovers_(bounds, offboarded, date)` decides who a company holiday credits on the export's list, the close card, the pay statement and Team Punches: inside the person's roster dates, and someone off the roster only up to an EndDate. Without one, when they left is not known — the export had always left them out and the close card had credited them; the rule takes the export's side, because the export's list is what is typed into ADP, and the close card NAMES a leaver with no date who worked in a crediting period (`payCloseHolidayUndated_`) rather than crediting or hiding them. Team Punches' note is the server's (`teamCalendarHolidayCredits_`): credited up to the managers' today — the close card's frame — and "will be credited" after, so the page decides neither a weekday nor a credit. The resume conversion rewrites the retyped row's column K (an UPDATE always writes, INV-507) and writes the Lunch In's; the writer set is derived from the source, because the P1 pin's hand list was why the conversion was missed. `updateTimeOffStatus` asks `timeOffClosedDayReason_` before the lock for an approval only — deny and un-approve stay open, so a request on a day that became a holiday can still be closed. A roster email beside a past EndDate (a hand re-onboard) is a detector and a Team Members chip from one rule, `rosterPastEndDates_`; nothing is cleared automatically, since the date may be a planned leaving. **Settled after (operator 2026-12-11):** ADP calculates the overtime it pays, so the app's overtime is said to be its own reading on the statement, the close card and Day Edit, and no mark rides beside the export (FO-27-2, closing A7); Offboard asks for the last day worked, today by default (FO-27-5). INV-529, INV-530, INV-537; S256.
- <a id="c28-batch-1"></a>**Cycle 28 Batch 1 + FO-28-1: a near spelling is found before "not listed"; a payor column's role is said by the server; an OOP Order's delivery-area answer belongs to its address and is required before the preview (the Cycle 28 /broad-scan's F2, F1, F3, F11; the operator's answer of 2026-12-11).**
  - **A near spelling is a plan to check, never the answer (F2, FO-26-12).** The lookup is read aloud on a call, and its wrong answer for a typo was the confident one: "not in the payor sheet — follow TRY". The fix sits in the last step, not in the matcher: only when no row holds every word, a typed word that NO searched row carries is read as a sheet word one slip away (two for a word of eight letters or more), the query is rewritten as that row spells it and scored by the one matcher. The plan leads when it then holds every word (`nearAll`, between `other` and the score), carries a "near spelling" chip, and the notice names the word that was read. `full` is deliberately not raised: the not-listed rule still follows, because the plan the rep meant may really be unlisted. Rejected: fuzzy matching inside `insPayorScore_` (every search would then rank near-words, and a plan code one digit off would match another plan); correcting a word the sheets already know (so "medicare" is never read as "medicaid" while any row says Medicare); correcting numbers, codes, states or synonym terms. The bounds are CONFIG (`INS_PAYOR_NEAR_*`). Limit, stated on the gotcha: a long word no row carries can be read as a different real word two slips off.
  - **The role is the header's shape, said once (F1).** The server marks each detail `code` or `info` by the predicate the blank-code list already used, rather than the page keeping a list of informational headers — a new column on the operator's sheet is then information by default unless its header is a code, which fails toward "not coloured" rather than toward a red "Not Accepted" nobody wrote. A card with only informational columns says "Other columns on the sheet".
  - **An answer for another address is no answer (F3).** The page drops it on the edit and the server refuses it; the email's wording did not change, because the refusal is what makes "Inside the delivery area" true of the address printed above it. The comparison ignores case and runs of spaces only — a looser one could pass an answer for a different address.
  - **No answer, no preview (FO-28-1).** The operator: an OOP Order needs a delivery-area answer or confirmation before the email is sent, and the check can be made before the preview is created. So the server refuses an unchecked order from the sheet at the preview and the send, and the first Preview press makes the check when none exists, builds nothing, and asks the rep to preview again once the answer shows — the rep reads the answer before the email exists. "Could not be decided" is an answer (the email says so); "outside" still needs the tick box; an order by hand has no sheet answer and is not asked for one. Consequences accepted: a pick-up order needs at least a ZIP, and while the check cannot run an order from the sheet cannot be previewed. Rejected: previewing automatically when the answer arrives (a preview appearing while the rep is doing something else).
  - **An update that is not an OOP order carries no OOP details (F11).** The page sent none; the verifier now says so. INV-542, INV-543, INV-544; S257.

- <a id="c28-batch-2"></a>**Cycle 28 Batch 2 + FO-28-7: a failed automated export fails its check, until the period is exported; a PDF is signed only once its pages are drawn; a Day Edit range writes workdays unless ticked; the export credits holidays up to today; the adjustment reason is a text cell; an amendment survives a reload (the Cycle 28 /broad-scan's F68, F54, F64, F76, F39, F38, F53, F63).**
  - **The export's outcome is the check's outcome (F68).** `sendAutomatedExport_` still never throws — one pay cycle's failure must not stop the other's export — but it returns how it ended, and `runDailyExportCheck` ends `failed` with each failure named. Chosen: the heartbeat is stamped on a failed run too (the check ran; what failed is the export, and the stale-heartbeat line would otherwise blame the trigger — g142); "no manager address configured" is a failure, not "nothing to send", because a period's export then reaches nobody; the message says whether the export Sheet exists all the same, so a manager does not make a second. Not changed: an export that was not generated for want of punches ends `ok` (FO-28-6 asks about an unreadable archive). INV-547.
  - **A failed period export stays failed until the period is exported (FO-28-7, operator 2026-12-11 — the recommendation, taken).** The check runs every morning but a period's export is attempted once, so "the next clean run clears the stamp" meant a missing payroll export left the health dot after about a day. The check now keeps its own list of failed periods (`EXPORT_FAILED_PERIODS`) and ends `failed` on every run while one is listed. Chosen: nothing is retried automatically — a retry could mail a second Sheet where the first was created, and a period's export is something a person should see through; a period is cleared by a manual export that covers the WHOLE of it (a manual export carries every pay cycle, so the range is the test), or by the same period going out on a re-run of the check; the stamp is still cleared only by the run contract, so the dot clears at the next check and the export dialog says so; a list that cannot be read ends the run `idle` rather than `ok`. Accepted: where the export Sheet was created and used anyway, the failure is dismissed by exporting the period again or by deleting the property (FO-28-12); an instance with no `MANAGER_EMAILS` shows a failed check from its first period end until that is fixed and the periods exported.
  - **A PDF is signed with what the page drew (F54).** The page's gate is the fix; the server's check is what keeps a later change to the page from reopening it. The server takes the page's own report of the hash and page count — it cannot see a screen, the signer is the signed-in owner, and the hashes already bind the bytes (FO-28-8, won't do). The cost accepted: a tab open from before the deploy sends no report, so its PDF signature is refused with a message that says to reload, and a signature drawn there is drawn again. INV-546.
  - **The PDF check walks the payload (F64).** A regex over a few million characters can overflow the stack when the engine has not optimised it; the walk accepts exactly what the regex accepted. The flaky "Batch H" pin was this, not the harness (g116).
  - **A range skips closed days by default, on both sides (F76).** The server skips unless told `true` rather than the page filtering the dates it sends: a caller that says nothing — an old tab, a future caller — then gets the safe reading. The box is in range mode only and unticked on every open, so the wider write is asked for each time. A calendar that cannot be read means weekends only, said in the answer, rather than refusing every range. The whole range is still held to the edit window and the future-date rule, skipped days included. INV-545.
  - **Holiday hours are listed once the day has come (F39).** The export's list now follows the pay statement's and the close card's rule, and names the holidays still to come so nobody reads their absence as "not a holiday". "Today" is the managers' day. A period exported before its holiday is exported again after it for those hours — the dialog says so.
  - **The reason is text wherever it is stored (F38).** The two columns are named once (`PAR_TEXT_IDX`, `ADP_TEXT_IDX`) and passed to the shared appender and mover rather than formatted by hand at each writer. The queue's append became a positional write under the same lock (the shared appender grows the grid first — g145). Cells Sheets had already converted are left (FO-28-9).
  - **An amendment in progress is part of the draft (F53).** The flag rides the working draft only; a draft saved by name already carried it. Detach writes the draft at once.
  - **Test dates are computed (F63).** The two drives take a weekday three or more days back; a 60-day clock-shift run of both harnesses found no other. The sweep itself is not in the repository (FO-28-11). S258.

- <a id="c28-batch-3"></a>**Cycle 28 Batch 3 + FO-28-13: a Spanish resolve is of the request the card showed; the app's note and an automatic message answer nothing; a claim of a resolved request is `gone`; the bulk Dept Request resolve reads once and writes in runs; a bulk press takes the ticks on screen; a pin that drives a scheduled job names its clock (the Cycle 28 /broad-scan's F22, F20, F21, F24, F23, F25).**
  - **The token is the TIME of the newest request the card showed, not a message id (F22).** A voicemail card and an email card are built by two different walks; a time compares across both, and a message id would have tied the check to one of them. Chosen: stale means EVERY walk the list could have shown the thread by holds something newer — the rule refuses a resolve, so like the open-request rule (cycle 26 F11) it errs toward allowing one, and a card the list shows must stay clearable; a voicemail the duration gate hides is not "newer", since no refresh would ever show it. The refusal is decided inside the lock, after the "already resolved" answer, with the Gmail reads made before it. No token — a tab from before the deploy — resolves as before, so the deploy refuses nobody who has not reloaded. The pending list is a live read, never cached, which is what makes "the list is refreshing — read the new request, then resolve" true. The cost accepted: a resolve that used to go through is refused once, and the person presses again after reading. INV-548.
  - **One rule for what does NOT answer, asked by both readers (F20 + F21).** The roles walk and the voicemail fold read the same threads and had drifted: only the walk knew the app's own note, and neither asked the automatic-message rule of anyone but the requester. `spanishAnswerNeutral_` is the one rule; both ask it, of any message that would otherwise answer. Neutral, never a resolve — the direction g159 asks for — so a member's real reply that carries an automatic header stays open for a person rather than closing. F21 is suspected, not observed: no instance was looked for in the live mailbox. The extra Gmail reads (a body and two headers per such message, in the list walk and the stats fold) were not timed (FO-28-14). INV-550.
  - **`gone` is not `failed` (F24).** A claim or an assignment of a request that is already resolved is not an error the person can act on — the card was stale. So the single claim answers `gone: true` with its own sentence, the bulk lists such requests in `gone` beside `failed`, and the page removes the card and says so as a caution, where a failure keeps the card and its tick. Asked before the lock, with the resolve's own rule, so the three actions on a card cannot disagree about whether there is work. The scheduled auto-assign reads the list it has just built and is left as it was. INV-370, INV-463.
  - **The bulk resolve plans for the selection (F23).** One covering read and run-grouped writes replace a lookup, a read and four writes per request under the project lock — QA-R2's shape (`qaRowRuns_`), reused. Status is written last in each run so a half-written row never reads resolved. The audit rows moved AFTER the lock: they are an append nothing under the lock reads, and they were most of the remaining lock time. That opens two windows, recorded rather than closed (FO-28-15): a run whose first block went in and whose Status block failed, and an execution that dies between the write and the append. The single resolve writes the same cells from the same helper, so the two cannot drift. INV-549.
  - **A hidden tick is kept, and neither counted nor acted on (F25).** The alternative — clearing a tick when its group closes — loses a selection to an accidental fold. Keeping it but acting only on what is on screen means the bar's number is always the number the press takes, and the question before a bulk press gives it. For a Dept Request fold the fold's own state decides, not the DOM, because a fold animating shut is still in the document. An "already" answer is painted as what it is — resolved, by someone else — and the list is read again for the rest; for a rep too, where only a manager's view used to reconcile. INV-392, INV-512.
  - **A pin names its clock (FO-28-13).** Three handbook reminder pins ran the job on the real clock and were red every weekend once 26post R8 made the run skip weekends. They take a workday computed from today rather than a typed date (a typed one ages — g116's thirtieth) and rather than the real clock shifted in place (the worlds are frozen at one instant, so a test cannot straddle midnight). A derived net over the test file holds every test that calls the run to a clock. The weekday sweep that found and confirmed it uses a preload kept outside the repository (FO-28-11). S259.

- <a id="c28-batch-4"></a>**Cycle 28 Batch 4: one rule for which emails the daily brief stands in for, and it stands in only for a manager it reaches; the digests stand down on the brief's delivery, which a day without a brief only carries; a quiet reminder run carries a cut-off run; the jobs table reads a stamped failure before OK; delivery-log failures on the health dot; a budget skip is idle (the Cycle 28 /broad-scan's F30, F32, F60, F14, F34, F35; the operator's answer of 2026-12-14).**
  - **`BRIEF_STREAMS` is the rule, and it has three readers (F30).** Per stream: the email type, the delivery key of its standalone digest, the brief sections that carry it. The brief reads it to build each manager's own email (`briefForManager_`), the four digests to decide who they stand down for (`briefStandDown_`), and the settings payload to say what rides the brief (`viaBrief`, `briefKey`). Before, each of the three held its own list — and the page's was gated on a flag key that does not exist, so it never showed. Rejected: fixing the key alone. The note would then have told a manager that turning an email off does nothing while the brief is on, which was true and was the defect.
  - **The brief stands in for a digest only for a manager it REACHES (F30; kept by the operator, 2026-12-14 — FO-28-20).** A manager who turned the brief's own email off is `apart`: each digest they left on is sent to them, as before the brief existed. One who keeps the brief and turned a stream off loses that stream inside it and is recorded `off`. The alternative — the brief's switch silences all five emails — is what the code did by accident, with no label saying so; the operator chose each email's own switch. This amends 26post N's "while the brief is on, the four digests that ride it are not sent apart": true for a manager the brief reaches, no longer for one who turned it off. Cost accepted: on a morning when some manager is apart, the urgent digest reads every rep Sheet again, as it did before the brief. An unreadable source is named only to a manager who wants its stream — a banner about training records is noise to someone who turned training mail off.
  - **A delivery beat beside the heartbeat, not a missing stamp (F32).** The scan's line was "a skip day does not stamp the brief's heartbeat". Not done that way: the heartbeat is the trigger's liveness (R1 — a quiet weekend must not read as a dead trigger), and with no stamp every Monday would bring the 7 am digests and the 8 am brief together. So the digests read a second key, `managerBriefSent`, stamped when a brief run ends with no failed send; a skip day stamps it only to carry an unbroken one. The read happens before the heartbeat is stamped because, until a brief first delivers under this code, the delivery beat falls back to the heartbeat — which keeps a deploy from changing anything until the first brief goes out. The trigger detector asks for the heartbeat (`{liveness: true}`): reading the delivery beat there alarmed for a day after the brief was switched back on, found in the batch's own regression check. Left: a trigger that does not run on a Saturday breaks the chain and Monday doubles once — the fail-safe direction. Also left: the brief's window starts at the previous workday, not at the last delivery (FO-28-18). INV-552.
  - **A quiet run reports nothing, so it must not erase anything (F60).** Only a run that sends emails the handbook admins, so a cut-off run found on a weekend, a holiday or with reminders off is carried (`cutOffPending`) rather than reported by the quiet run — an alert from a run that sent nothing would be the one email of a day meant to have none. A record still `running` inside the limit is left alone: that run is alive and records its own ending. While reminders stay off the pending sentence stays on Team progress; true while it shows (FO-28-22, won't do). INV-553.
  - **The jobs table reads the findings, and partial is its own word (F14).** FO-26-60 made a RUN row's Status come from the problem list; a heartbeat row still judged itself by its own flags, and a fresh heartbeat is not a good run. The row matches a `jobError` by its `errorKey` and says "Ran in part" when the stamp does. Stale and never-ran rows keep their wording — they already name a failure. Run rows still say "Failed" for a partial run (FO-28-19). INV-489.
  - **48 hours for the delivery log, the activity log's window (F34).** Long enough for the 9 am failure digest to carry a failure from any hour of the day before, short enough that a one-off does not sit on the dot for the 14 days the Email deliveries fold looks back. INV-265.
  - **A budget skip is `idle`, and the marker is not kept (F35).** `ok` would clear an earlier failure the run did not look at; `partial` is a failure. `idle` is the contract's word for "nothing to report". The marker is what lets the next run skip a store it has already warmed — keeping it after an unfinished run would skip exactly the windows that were left. Given up: a read-ahead that never finishes is quiet (FO-28-17). INV-502.

- <a id="c28-batch-5"></a>**Cycle 28 Batch 5: a count that opens a screen counts that screen's population; activity flags only for a day the store holds; an Issue Docs draft reset in one helper; a reload after the manager's own action keeps what it did not touch; a failed employee list is said, and the coaching drawer reads its own (the Cycle 28 /broad-scan's F37, F69, F71, F13, F40, F42, F77, F78).**

  - **`{everyone: true}` is for the screen, not the mail (F40).** `computeMissedClockOuts_` leaves out a rep whose clock nudges are off — the India team while `indiaClockReminders` is off. That is a rule about who is emailed. Needs-you's Team half used the same reader, so its "N reps with a missed clock-out" left out reps who were on the Manage Time list the row opens. The reader takes an option; the Team half passes it; the email job and the daily brief call as before. *Not taken:* removing the exclusion from the reader (it would email the India team against the operator's toggle), or a second reader (two rules for one question). The count is of reps and Manage Time lists rep-days — that difference was there before and is left.
  - **"Held" is asked before "flagged" (F37).** Activity is kept 14 days and Team Punches reaches 30. One guard, `actDayHeld_`, replaces Day Edit's own copy and Team Punches' absence of one. The server adds `noLog` to the team payload rather than the page inferring it from an empty map — an empty map is also a day nobody was active. Left as follow-ons: Team Punches says nothing when there is no log at all (FO-28-23), and draws the flags on a weekend or holiday where Day Edit and the close card do not (FO-28-24).
  - **Keep and restore, not skip-while-dirty (F42, F78).** These reloads carry the result of the manager's own action — the revoked assignment, the deleted quiz, the saved letterhead, the decided request — so they cannot be skipped while a form is dirty, as a background loader can (g141's earlier answer). The targeted alternative: capture what the action did not touch, render, put it back. The adjustment queue keeps its state by request id (`ADJ_DECIDING`), not by DOM node, because the node is replaced by the reload; its reads are numbered so an older answer cannot repaint over a newer one. Two reloads reset on purpose: the assign's own success resets the Assign form, and the saved letterhead card shows the saved copy (the server trims; the card should show what is stored).
  - **A failed read of the adjustment queue still replaces the card (FO-28-25, won't do).** The error card is the deliberate loud state — "the queue may NOT be empty" — and keeping ticked rows under it would show requests the page can no longer vouch for. The next good read dims the rows still being decided.
  - **The drawer reads the roster itself (F71).** From Mine nothing had loaded the employee list, so Log coaching opened on an empty picker. Loading the whole Team board to fill one picker is four reads for one list; the drawer makes the one read, shows "Loading employees…" meanwhile, and fills the picker in place so what was typed stays. After a save the Team board is reloaded only in Team mode — from Mine the reload replaced the manager's own list with a loader nothing ever finished.
  - **One reset for an Issue Docs draft (F69)** — g173's rule on a second form; the helper also moves the file read's sequence, because "the form was replaced" is exactly when a late PDF read must be dropped.
  - **The unresolved-action count follows the roster predicate (F13)** — no decision beyond INV-183's; recorded because two numbers move once on the deploy: the Team Notes badge and the Admin KPI may fall, and Needs-you's missed clock-out count may rise.

- <a id="c28-batch-6"></a>**Cycle 28 Batch 6: a QA recording opened by its id past the list, a tail caution that counts what it hid, a deleted recording that still lets a share be withdrawn, the done time in its own column, the Assign list from the server (the Cycle 28 /broad-scan's F46, F47, F48, F51, F49, F50).**

  - **Fetch one, rather than ship more (F46).** The queue shows its newest 200 recordings, and three surfaces open a recording by id — a Log card, a Coaching chip, a pending pick in "Log an audit". Raising the cap moves the edge and makes every queue load heavier; paging the queue is the scan's G1 and is not this fix. One read-only endpoint, `qaGetRecording`, answers the single row in the queue's own item shape, so the detail needs no second renderer. It returns a deleted row too — the Log still lists a deleted recording's audit, and the detail is where its share is withdrawn (F48). INV-558.
  - **Count what the cut hid (F47).** The plan's line was "say when the 2,000-row tail cut the queue, the coverage join or the sampler". Said literally — a flag whenever the tab is longer than the tail — it would be on for ever once a team has that many recordings, and a caution nobody can clear is read past (g02). The question a reader has is narrower: *is anything I am counting missing?* So the server reads three columns of the unread rows and counts the ones dated in the viewed period or the one before, and the finished reviews among them. The coverage table speaks only for finished reviews; the sampler for any recording of its period; the list's own line states the cut plainly, as a description, not a warning. *Given up:* one more narrow read per queue load past 2,000 rows. *Not taken:* reading the whole tab (the tail exists for a reason), or a time-span read like the Spanish tabs' (QaRecordings is not in time order — a Drive sync and a drop add old calls late). INV-559.
  - **A deleted recording allows what only withdraws (F48).** R6 froze a deleted row against every change, which also froze a share made before the delete: the agent kept a review of a recording that no longer played, and no manager could take it back. Unshare and release are let through because neither adds anything; share, assign, status and agent stay refused. The agent's playback of a deleted recording answers with its own sentence, after the scope checks, so it says nothing to anyone the review is not shared with. *Open:* the deleted detail's scorecard and comment forms are live, and the server has always taken both — whether to freeze the review is the operator's (FO-28-32).
  - **A column for the done time, and the later of two windows (F51).** The plan said "key on the latest done stamp"; there was none to key on, because StatusMs is rewritten by a reopen. A trailing `DoneMs` follows AudioRemovedMs and DeletedMs — self-healing header, no operator step. For a reopened review the first draft used the reviewed window alone, which is wrong in the other direction: a review finished on day 2 and reopened on day 3 would lose its audio on day 32, where the old code kept it to day 90. It takes the later end of the two windows, and a 0 in either setting keeps it. A review reopened before the deploy cannot be recovered (the time was overwritten) and is left as it was (FO-28-35, won't do). INV-560, INV-461.
  - **The page offers the server's list (F49).** `assignable` is built by the test the server's own check applies, shipped to managers only; the prompt no longer validates membership, so a mistyped address costs one round trip and gets the server's sentence. *Given up:* the instant refusal of a wrong address. INV-196.
  - **Name the route that works (F50).** Replacing a recording's audio in place is the scan's G4 and is not built. Until it is, the true route is delete, then drop — and the message says that. INV-461. **(Built in 28post X5: the message now names "Put the audio back…".)**

- <a id="c28-batch-7"></a>**Cycle 28 Batch 7: a rep's team figures named by an allow-list behind a floor of three contributors, a card reading dropped when its images change, a paste attached only where it landed, the reader refusing a linked image, per-person limits on three writers (the Cycle 28 /broad-scan's F29, F70, F73, F55, F61, F12).**

  - **The floor is 3, and it counts contributors (F29).** Three is the number the My Stats team line has used since it shipped (INV-124); a second number for the same question on the next tab would be a second rule to explain. The first draft counted roster rows, which is the wrong population: a team of nine with two people on shift is a cohort of two. Each group of figures is judged by who MADE it — a rung call, a call on the transfer report, a note, a timed intake form — so calls can be shown on a day transfers are not. *Nobody* made it is allowed (a zero discloses no one); an UNKNOWN count is withheld, because a payload cached before the counts existed must not be read as "enough" — and the cache key was bumped so none is served. *Given up:* on a small team, reps see dashes on thin days (a holiday, a weekend shift), and a figure they saw last month for such a day is gone. The page says why in a sentence, from the floor the payload carries. INV-561.
  - **An allow-list, and less of it (F29; SF-8 of FO-27-4).** The rep's totals were every key not on a deny-list. Naming the fields the rep page draws means a total added for managers reaches no rep until someone adds it there on purpose. The queue and department rows are no longer sent to a rep: the rep page never drew them, and a queue one rep transfers to is that rep's count. A trend day under the floor is nulled and marked, and the per-day count is not sent — the count beside a date is the disclosure. *Not changed:* the Dashboard's Team / Department card has no floor, by the operator's decision of 2026-08-06 for a period aggregate; the two surfaces now differ, and whether the card takes the same floor is the operator's (FO-28-36).
  - **An image-set change drops the reading (F70).** The alternative was to keep the suggestion and mark it stale. A marked suggestion still has a "Use as primary insurance" button one press from the field, and the mark is the thing a rep on a call does not read. Dropping it loses a correction typed into its boxes; the line beside the read button says the reading was cleared, and reading again takes seconds. *Given up:* that typed correction. INV-562.
  - **A paste with nothing focused still attaches (F73).** The scan sized this as "attach only when the paste lands in the form". A rep who opens the tab and presses Ctrl+V has no focus in the form, and that is the common way a card image arrives. So the rule is by where the paste LANDED: inside the form's view, or on nothing in particular in the shell, attaches; anything mounted outside the shell (the Scratchpad, the Reference drawer, a dialog) or a field elsewhere does not. *Given up:* a card pasted while the cursor is in the drawer's search box is not attached, and nothing says so — the rep clicks the form and pastes again. INV-563.
  - **The reader refuses; the record is not touched (F55, FO-26-70).** A document issued before cycle 26 F44 may link an image by web address. Rewriting the stored body would break its hash and the signature over it; refusing to open it would hide a signed record. The reader replaces the image with "[Image not shown]" before the body is drawn — so the address is never requested — and says so above the document. Verify and the certificate say what they said: the text is intact. *Open:* Verify and the template validator do not look for a linked image (FO-28-37); the Issue Docs preview draws one before the server refuses (FO-28-38). INV-423.
  - **Limits sized for a person, counted after the write (F61, F12).** 300 sign-off changes and 40 quiz submissions a reader per six hours; 240 article opens a person per clock hour. Each is far above what a person does and far below what a loop does. Each counts only a row that was written, asks before the lock, and lets the write through when the cache cannot be read — a guard, not an accounting, and never the reason real use is lost. The view count's key names its clock hour: the first draft's single key was renewed by every write, which made it a daily cap for anyone who opens an article at least once an hour. *Given up:* at an hour boundary a person may add up to twice the hourly figure across the two hours. The usage beacon still has the self-renewing shape (FO-28-39). INV-424, INV-117.

- <a id="c28-batch-8"></a>**Cycle 28 Batch 8: a wide table folds to cards below the shell's breakpoint and pins its actions above it, one scroll cue for every table, a sticky bar below the tab strip, the matrix measures what must be in reach, a deleted recording's review frozen, the usage beacon's hour (the Cycle 28 /broad-scan's F91, F93, F87, F92, F85, F86; FO-28-39 and FO-28-32 on the operator's word of 2026-12-15).**

  - **Two answers, because there are two ranges (F93).** The scan sized this as "a fold or a sticky last column per table". Measured, a table is cut below 1024px, where its card is about 568px and a pinned column would leave the rest of the row a sliver, and again on a laptop, where the card is 700–850px and folding a row into a card would waste the width a manager has. So both: cards below the shell's breakpoint, a pinned action column above it, each opt-in (`mt-cards`, `mt-pin`) by the table that needs it — the tables whose cut columns hold buttons. A data-only table (QA Stats below 1024px) keeps scrolling, with the cue. *Given up:* in card mode the header row is gone, and with it the sort (FO-28-45, the operator's).
  - **One cue, at boot, for every wrapper (F93).** A cue wired per table would miss the hand-written wrappers and every table drawn later. One captured scroll listener, a resize and one MutationObserver on body mark every `.m-table-wrap` with the side that holds more; the CSS fades it. The attribute is written only when it changed, and the re-read runs at most once a frame. A pinned table does not fade — the fade would fade the buttons — so its cue is a rule on the pinned cell's edge. *Open:* the observer's cost on the Call Notes form was not profiled (FO-28-49); a data-only wrapper is not keyboard-scrollable (FO-28-47).
  - **The pinned cell paints the row's surface under the row's tint.** A sticky cell needs an opaque background or the scrolled columns show through it, and a row tint is translucent in dark mode. So the pinned cell paints `--mt-pin-tint` laid over `--mt-pin-bg` (the surface the table sits on), and a tinted row sets the tint. One background for every row would have lost the warning tint on exactly the rows that carry one.
  - **A grid that clips folds by its own width (F93: Team Members).** It was listed as cut at 960px; it clips rather than scrolls, and was cut up to a 1123px window — a width no media rule names, because what matters is the grid's room, not the window's. A container query folds it under 860px; the 1023px media rule stays for a browser without container queries.
  - **The tab strip's height is a token (F92).** The jump bar had to stick below the strip; a hand-carried 50px would be wrong in the pop-out (41px) and wrong again when the strip changes. `--tool-tabs-h` is declared beside the strip's own rules and read without a fallback.
  - **The form viewer is a flex column (F85).** Its pages' height was guessed from the window (`calc(100vh - 200px)`), and at 1440×900 the dialog was 54px taller than its box. The pages take the room the header and footer leave, at every size, with no number.
  - **The matrix measures what a screen needs in reach (Batch 8).** None of these defects moved a number the matrix measured, so a scenario may name boxes that must be usable, and CI gates on the three laptop scenarios. The bite-checks found two faults in the new check itself; both are recorded in g116 (INV-566). *Open:* text cut by an ellipsis is still not measured (FO-28-44).
  - **A deleted recording's review is frozen (FO-28-32, the operator's choice).** Batch 6 let a deleted recording withdraw — unshare, release — and left adding to its review open. The operator chose to freeze it: a scorecard or a comment is refused by name, and the page draws the review as it stood with a line where the forms were. Removing a comment stays allowed; it withdraws, which INV-468 already allows. *Given up:* a reviewer finishing a review after a manager deleted the recording — they would need it restored, and there is no restore.
  - **The usage beacon's hour (FO-28-39).** The same fix as F12's, for the same reason: a count whose expiry every write renewed limited the day, not the hour. Folded into this batch because it was one line of the same shape.

- <a id="c28-batch-9"></a>**Cycle 28 Batch 9: a table whose first column names the row keeps it, native controls draw for the app's mode, the shared card is a non-modal dialog a keyboard opens, the shared reader's classes styled in both apps, icon-only buttons named, an altered document offers no copy (the Cycle 28 /broad-scan's F90, F80, F94, F88, F96, F72, F83, F89; FO-26-66 and FO-26-86 confirmed as F88 and F80).**

  - **A sticky first column, not a pin or a fold (F88).** Batch 8 answered a table whose cut columns hold BUTTONS — pin them, or fold to cards. The Team table holds figures; what it lost while scrolling was whose row it was. Its figures are read across a row, so a card per rep would break the comparison down a column, and pinning the last column pins a figure. So the column that names the row sticks (`mt-stick`, opt-in through `mtRenderTable_`), on the row's own surface laid under its tint as Batch 8's pin is, with a rule on its edge while scrolled and no left fade, which would fade the names.
  - **`color-scheme` on the root, per mode, light in print (F94).** The four input-type rule covered the controls someone had noticed; a select, a checkbox, a radio, a file chooser and a scrollbar are drawn by the browser, not the tokens. The mode is on the root, so the scheme is too, and the print block forces light — a printout is a light surface whatever the screen was.
  - **A non-modal dialog, never `aria-modal` (F80).** The card holds an Open link and Go-to buttons, which a tooltip may not, and the page stays live under it — a reader goes on scrolling, and a second mark replaces it. `aria-modal` would tell a screen reader the page is gone. The mark is a `role="button"` and answers Enter and Space through one document listener, so a mark drawn later needs no wiring.
  - **The shared reader's classes are styled in the shared partial, and a derived net holds it (F83).** The handbook app loads only what it is sent, so a rule for a class the shared reader emits belongs where the reader is. The net derives the classes from the reader and fails on one Team Tools styles and the handbook does not. *Its limit, recorded:* like the T6 ratchet it asks whether ANY rule names the class, so a rule for one context satisfies it (g116's thirty-sixth).
  - **Icon-only buttons by a derived net with a list that only shrinks (F89).** The two found were named; the net finds a `<button>` whose content is only a symbol or an icon and which carries no name. Three Reference close buttons are on its known list, named in the next pass (FO-28-50).
  - **An altered document offers no copy at all (F96b).** The refusal inside `edOpenCopy_` already held; the buttons beside "No copy can be made from it." said otherwise. They are not drawn for an altered text or signature record. The Certificate stays — it reports the verdict, which is what an altered document needs said.
  - **Chip names from every loaded department, counts from the range shown (F96d).** Counting by the range brings the department chips into line with the view chips; taking the names from the range too would make a filter in use vanish when its department had nothing in the range.
  - **The Reference cap from the shell's chrome (F96e).** A hand-carried height was 18px off; the cap is the window less `--tool-tabs-h` and the shell's padding, so it follows the strip as the jump bar does (F92).
  - **The email preview is drawn as the email (F90).** It is a picture of what the recipient sees, so it is a fixed-palette surface — white, dark text — in both modes (g58), not a card that follows the theme.

- <a id="c28-batch-10"></a>**Cycle 28 Batch 10: a city Accepts cell that cannot tell says so, an import confirms against the table it replaces and writes in place, a code in a plan name is certain only in parentheses or alone, the Reference tails say when they were cut, a failed picture re-read is tried again (the Cycle 28 /broad-scan's F4–F10; FO-26-13, FO-26-69, FO-26-72 and FO-26-73 closed; 2026-12-16).**

  - **"Cannot tell" rather than no (F5).** The operator decided that a listed city serves unless its cell refuses (26post R7), and that stands: a plain note still serves. What was not decided is a cell that limits the city to a part of it, excludes items, or is unsure. Calling those no would refuse customers the cell does serve; calling them yes was the defect. The engine's own rule for an unreadable cell is to say so and ask a person (g41), so the third answer is "cannot tell", with the cell quoted. Any serving row for the city still wins, so a second row that serves answers yes. The vocabulary is a guess at the sheet's words, and its cost is a false "cannot tell", never a false yes — the reason the lists are the operator's to settle (FO-28-53), against ST4's typed column.
  - **The fingerprint covers the table, and the write reads it under the lock (F6).** A file-only fingerprint proved the file was the one previewed, not that the preview was of the table being replaced. Adding the table's hash makes the confirm a confirm of the change. The comparison has to be made under the lock, or a second import between the check and the write slips through; the write already read the old table there for its width, so the check costs no new read in the write. The preview's own read is new (FO-28-54).
  - **Header and rows in one write, every column text, nothing restored (F7).** `sheetReplaceBody_` already wrote over the old rows in one call (cycle 26 F40); the data-table import was its last hand-written sibling, because its header row was written separately. The helper takes the header now, so the import has nothing to clear and nothing to put back, and a killed run leaves the old table. `textIdx` null means every column, which is what a data table is (g144), in one format call rather than one per column.
  - **A code in a plan name is certain only in parentheses, alone, or as the District (F8).** Certainty only RANKS (Payor 2): a plan certainly another state's goes to the back. Two capitals in a name are as often an abbreviation as a state, and a wrong "certain" hides a right plan; a wrong "loose" only leaves it in its score's place. Parentheses of their own are how the sheets write a state into a name; the whole text is a State cell; the District is marked by `insDcPad_`'s rewrite having changed the text. "(MA)" and "(PR)" stay loose — Medicare Advantage and prior auth are written that way too.
  - **A cut tail is said even over an empty list (F9).** "Nothing to review" from a tail is a claim about the rows read, and the section that would carry the note is the one an empty list hides — so the section is drawn with the note. The note gives the first date read, which is what a manager can act on (open the tab), not a row count.
  - **A failed re-read keeps the old picture and the old signature (F4).** The signature is a record of what the stored picture was read FROM. Pairing the old picture with the new source's signature made the record false, and every press believed it. Keeping the old signature makes the next press try again — the honest default for a read that failed.

- <a id="c28-batch-11"></a>**Cycle 28 Batch 11: every Config save sends what its page loaded, the Team table and its copy read one column list, a failed coaching recap is owed to the next run, auto-assign asks the presence rule, and the voicemail fold and the data stamp read what they missed (the Cycle 28 /broad-scan's F15, F36, F27, F28, F33, F56; FO-26-59, FO-26-81 and FO-26-89 closed; 2026-12-16).**

  - **Maps and sets merge; whole-value cards refuse (F15).** F18 merged the toggles and the retention windows because a key's meaning does not depend on its neighbours. The same is true of a department's address, a state's rate, a link, a rule, an SLA target and the AI settings — so they merge, and a key two admins moved differently is the one thing refused, by name. A member list is a set: an add and a remove from two pages compose, so it never conflicts. Email templates, break schedules and scorecard criteria are lists whose entries are edited in place and reordered; there is no key to line two edits up by, so a merge could put one admin's text under the other's name. Those cards refuse when anyone saved since the page loaded and ask for a reload — a step, never a loss (FO-28-57 asks whether to merge them by entry).
  - **The stamp is an MD5 of the stored properties, not a counter (F15).** A counter would need its own write on every save, and a property written by the editor or a script would not move it. Hashing what is stored catches every change, whoever made it, and costs one read of the card's properties.
  - **No stamp is a stale page (F15).** A page loaded before the deploy sends no baseline. Treating that as "nothing changed" would be the old behaviour; refusing asks for the reload that brings the stamps.
  - **One column list for the table and its copy (F36).** A second list is a second source of truth (g131); each new column had to be added twice and was not. The copy takes the table's columns and order — a pasted spreadsheet changes shape once, then follows the screen.
  - **An owed recap rather than a held window (F56).** Holding the team window back for one failed rep would resend everyone else's week. The window moves for the reps who were sent theirs; a failed rep's start is kept beside it, and their next recap covers both weeks and says so.
  - **Working means what the live views mean (F27).** Two answers to "is this member working?" on one screen is the defect; the presence rule is the operator's (22post C-3), so auto-assign asks it, Philippines team included.
  - **Read what decides (F28, F33).** The fold's `seen` set and the data stamp each judged with less than the reader they serve: the walk had read more threads than it passed on, and the Spanish share reads a column the stamp did not. Each now reads what its consumer reads.

- <a id="c28-batch-12"></a>**Cycle 28 Batch 12: a read asked before a punch or a note action answers nothing after it, "Keep this window" puts the New day card away behind a bar, a void keeps its dialog, saves close through closeOverlay, a moved suggested lunch loses its mark, three failed reads are said, and ten cut texts are measured and fixed (the Cycle 28 /broad-scan's F95, F81, F45, F16, F43, F41, F44, F19; FO-26-85 closed; 2026-12-16).**

  - **Re-ask, do not drop, and cap it at two (F16).** The live refresh drops an answer F22's sequence says is stale, because the next poll comes anyway. The pinned tray and History have no next poll — a dropped answer is an empty tray. So they ask the same read again; two re-asks bound a page whose actions never settle, and the third answer is painted, since a list one action behind is better than none, and the action's own reload corrects it.
  - **A punch's state wins over a refresh asked before it (F81a).** The punch response carries the state; a refresh is a reconcile. Dropping a refresh answered across a punch loses nothing — the reconcile runs again in a few minutes — while painting it puts back buttons the rep has just pressed past.
  - **Keep this window is a bar, not the card again (F45).** The card's job is to stop the day's activity from starting by accident; its hook refuses every close for that. Once the person has chosen to keep the window, the card has done its job and is in the way of the work they kept. A bar keeps Start my day one press away, and gestures stay held, so the rule the card enforced still holds. The card focuses itself, not its button: it is raised by a gesture that is often a keypress, and the next key must not answer it.
  - **A moved suggested lunch is the manager's entry (F41).** The mark says the app offered this lunch and a manager confirmed it. A changed time is a lunch the manager typed — it keeps the rows (they are real punches) and loses the claim. One half moved is enough: the pair was offered as a pair.
  - **Failed reads are said where the answer would have been (F43).** The close summary names the failed period beside the counts; the Adjust list says it could not check; the pay statement says its dates were unread. None of them blocks the action — each says what it does not know.
  - **The role is read when drawing (F44).** View-as changes `empState`; a cached answer for another role is not redrawn under the new one.
  - **The fixes for cut text are at the rule that cut it (F95).** Each was measured before and after; a wrap or a floor rather than a smaller font, so the text is still the size the reader set.

- <a id="c28-batch-13"></a>**Cycle 28 Batch 13: a push is of a commit and puts its config back on a signal, a test run on its own refuses production, the stash net sees endpoint writes, every public lock-taker is gated before its wait, a DOM test that never settles fails the run, and the matrix's bottom frame is of the box that scrolls (the Cycle 28 /broad-scan's F65, F66, F82, F84; FO-26-64 and FO-26-83 closed; 2026-12-16).**

  - **A prod push is always of a commit; a dev push may opt out (F65).** The deployed code must be a commit someone can check out — a prod push of a dirty tree is the bug, so it has no override. A dev push of work in progress is how the dev instance is used, so `PUSH_ALLOW_DIRTY=1` opens it and the script says what it pushes. The handbook push takes the same switch; a handbook `.clasp.json` that differs from its commit is refused whatever is set, because the likeliest cause is an interrupted push that left the real script id in a tracked file of a public repository.
  - **The restore is a trap, set after the guard (F65).** `bite.sh` and the push scripts restore on every exit, a signal included. The trap is set after the dirty-file guard, so a refused run never checks out the work it refused to touch.
  - **A test on its own refuses prod; smoke is the prod check (F82).** The runners each made the WHERE check, but a single test picked from the editor's menu did not. Refusing every test outside a runner on prod, rather than listing the dangerous ones, needs no list to keep; `runSmokeTests` stays the routine on prod and the rest belongs on DEV.
  - **The stash net exempts bookkeeping by name (F66a).** A key the app writes for its own book-keeping — run ledgers, spend counters, cached geocodes — is not a setting a test can lose. Each is named in the net with its reason, rather than stashed, so a new key an endpoint writes fails the net until someone decides which it is.
  - **A per-test timeout on the real clock (F66c).** The DOM tests fake `setTimeout` for their own timing, so the runner captures the real one when it loads; 60 s is far past any test today, and `DOM_TEST_TIMEOUT_MS` moves it.
  - **The bottom frame only where there is a bottom (F84).** A scroller a hook has already scrolled to its end shows its bottom in the main frame; a second frame of it can only repeat. The picker takes a scroller with room left — an open dialog's own first, never the page behind it — and none is no second frame. A frame identical to the main one is then a real finding, and CI says so.
  - **The editor cases wait for DEV (F66d).** The missing editor cases (a real mailbox, a real non-workday, the Spanish Gmail readers) need the DEV instance; they are recorded (FO-28-61) rather than written against production.

- <a id="c28-batch-14"></a>**Cycle 28 Batch 14: CLAUDE.md is held to bytes and its index lines to a rule's length, a skipped run is marked as skipped, an end-of-day failure is cleared only by its own hour, a rerouted form notice reaches the managers, and a busy handbook lock is not a failed run (the Cycle 28 /broad-scan's F75, F67, F17, F79, F62; FO-26-35 closed; 2026-12-17).**

  - **Bytes, not lines (F75).** The line ceiling was met by making lines longer: the file sat at 999 of 1,000 lines and 246 KB, its longest index line about 20,000 characters, because each new instance of a gotcha rode its rule line as one more clause. A byte ceiling (180,000) holds what a reader has to read; a per-line cap (600 characters) in the two index sections holds the index's shape, so a line cannot become the narrative. The incidents were already in `docs/gotchas.md` — a coverage script checked that before the rewrite — so moving them behind their links lost nothing. The narratives elsewhere in the file (the storage map, the inventory, the `.cycle/` notes) are outside the cap; FO-28-63 asks the next audit to look at them.
  - **A skip mark beside the heartbeat, bound to its stamp (F17).** R1 stamps the heartbeat on a skipped day, because the trigger ran; the jobs table could not tell that run from one that sent. The mark is a key of its own, `skipped:<key>`, carrying the heartbeat's own stamp, and `digestSkipOf_` honours it only while the two match — so the next run that sends ends it without anyone clearing it, and a mark can never describe a later run. Putting a status into the heartbeat's value was rejected: every reader of the map takes that value as a time.
  - **A clean hour clears only what it proved (F79a).** The end-of-day digest runs hourly and sends in each rep's own timezone, so a clean pass in one timezone proves nothing about another's send an hour earlier. A clean pass leaves a stamped failure alone until `EOD_CLEAR_AFTER_HOURS` (23) after it, by when every timezone's hour has come round. Recording the failing timezone in the stamp was the alternative; it would change a shape every job's stamp shares, for one job.
  - **A rerouted notice is not the managers' own mail (F79b).** When the rep who sent a form has left, its filled-in notice goes to the managers. Their "a form you sent was filled in" choice is about forms THEY sent, so it does not filter this one; the rep's own choice still applies while they are on the roster. Every notice writes a `formSubmission` delivery row, so a reroute — and a failed send — is visible on Admin → System.
  - **A busy lock is not a failed run (F62a).** The handbook's reminder claim waited the page's 10 s; the trigger now waits 60 s (`HB_REMINDERS_CLAIM_WAIT_MS`). When the lock is still busy and the recorded run is in progress and not cut off, the run returns skipped and writes nothing — stamping `failed` would overwrite the run in progress and email the admins about nothing. A busy lock with no run in progress, or a cut-off run, still fails: then something a person should look at holds the lock.
  - **The per-reader count is added to as it stands (F62b).** The window read the count, let the request through and wrote `read + 1`, so a burst that read the same count wrote the same number. `hbWindowBump_` re-reads and adds one under the user lock. The lock is best-effort (2 s, and a refused lock still writes), because the limit must never be what blocks a reader.
  - **Four statements made true, one put to the operator (F67).** The doc map and the routing paragraph name `ROADMAP.md`; `archiveOldTimesheetRows`' comment says archived rows are read back; the `indiaClockReminders` description says only the managers' missed clock-out email leaves the India team out — Manage Time still lists anyone clocked in and never out. Whether employee-document templates sit inside the HR store's "never purged" promise is FO-28-62, a decision.

- <a id="c28-batch-15"></a>**Cycle 28 Batch 15: a quiz sitting is graded against the version it showed or refused, a duplicate recording is decided at finish, who took a call counts outbound calls and says why when nobody is suggested, an intake send carries what its preview showed, and a template is not a document (the Cycle 28 /broad-scan's F52, F59, F57, F58; FO-28-62; FO-26-19, -26, -27, -28 closed; 2026-12-17).**

  - **Refuse, never re-grade (F59).** A quiz edited or re-imported during a sitting was graded against questions the person never saw, and a failure counted toward the lock. Every rep-facing quiz ships a `version` — the first 16 hex characters of an MD5 over the questions, options, answer key and pass mark — and the submit refuses a mismatch with `QUIZ_CHANGED_REFUSAL`, before the lock, the answer-count check and the handbook's per-reader window, recording and counting nothing. Grading against the version the sitting started would mean storing every past version; refusing is the honest answer without them, and the page reopens the current questions. The hash reveals nothing about which option is right (INV-121). An EMPTY version — a page opened before the deploy — is graded as before, so the deploy does not refuse every open sitting.
  - **A duplicate decided where it is written (F52a).** The name-and-size check at begin stays, because it saves a whole upload in the common case; the one that decides is made again at finish, under the lock that writes the row, and a match writes nothing. The losing upload's pieces wait for the abandoned-upload sweep (`QA_UPLOAD_ABANDON_DAYS`, 2) rather than costing mailbox calls inside the lock — FO-28-64, won't do.
  - **Outbound calls widen, never narrow (F52b).** The Outbound Calls tab joins the DQE rows in "who took calls", read by header over a date span and best-effort: unreadable, it leaves the DQE answer as it was and the page says only inbound calls were counted. A recording nobody is suggested for names one of five reasons, because "the report has not read that day in yet" — most mornings' case — had read the same as a real tie.
  - **A run's toast is about the run (F52c), the timeline waits for a length (F52d), and the sort is by the name shown (F52e).**
  - **The preview is the contract (F57).** An intake account send carries exactly the images its preview showed — a send whose images changed is refused and asks for a new preview, and a paste while the preview is open is refused rather than deferred. The stored and audited image count is the number actually inlined, and the page names any that could not be attached. An image still being read when the form changes patient is dropped, by a sequence the one reset helper bumps (g173).
  - **The dialog reports the copy (F58).** The note-draft dialog opens first and its status line is written by the copy's own answer; `copyWithFeedback_` gained an optional `done(ok)` and every other caller is unchanged.
  - **A template is not a document (FO-28-62, operator 2026-12-17).** The HR store's "never purged" (INV-122/INV-134) covers issued documents; each issued document keeps its own copy of its text, so a manager may delete a template. Only the wording changed.

- <a id="c28-batch-17"></a>**Cycle 28 Batch 17: a weekend reminder goes to the rep who worked, an unreadable holiday calendar is weekends only for mail and said, payroll says when the federal list stood in, and a table folded to cards can be sorted (the Cycle 28 /broad-scan's F18, F31; F-09; FO-28-45; the operator's decisions of 2026-12-17).**

  - **Ask the rep's day, not the team's (F18).** The workday rule keeps routine mail off weekends and company holidays. For the end-of-day reminder that was wrong for one person: a rep who clocked in on a Saturday took notes that day and was not reminded about them. A non-workday now asks one more question: did this rep clock in today? It does not ask whether they have notes, because the reminder exists for a day with none. The Timesheet is read once a run, and only on the days it matters. A failed read reminds nobody it could not check and says how many. Reminding everyone would break the rule the operator chose, and saying nothing would read as "nobody worked".
  - **Weekends only where the comment promised it (F31).** A routine-mail rule that errs toward sending cannot keep a federal-only holiday quiet because the company calendar could not be read. `mailHolidayMap_` reads the calendar as empty in that one state, and the health dot says so. It is not done for an absent or empty tab: those are a deployment's standing state, the operator kept the federal fallback for them (F-09), and Storage Health already names them. Changing them would make mail and working-day counts disagree in every deployment without the tab. The handbook app's copy of the calendar follows the same rule (FO-28-67, operator 2026-12-17): it carries "unreadable" with no dates, instead of the federal list, so both apps' reminders behave the same and say why.
  - **Say it where it is paid (F-09).** The federal fallback stays for working-day maths. A wrong holiday is cheapest to catch where it costs money, so the export dialog, the automated export email and the pay-period close card each carry one sentence when the federal list stood in: the cause, and "check each holiday … before it is paid". The close card says it only when the close covers a period. Nothing is refused, because a payroll run cannot wait on the CDR Report.
  - **The cards keep the headers' sort (FO-28-45, operator 2026-12-17).** A table folded to cards has no header row, so the QA queue kept whatever order it last had. The card fold now draws a "Sort by" select and a direction button that call the SAME handler the headers call: one sort, two controls. They are hidden wherever the headers are drawn. Focus is put back on the control used, because the table is redrawn under it (g141).

- <a id="c28-batch-18"></a>**Cycle 28 Batch 18: the seams audit's open defects, rebuilt from their descriptions — the script's token stays on Google, an assignment note asks the assignee's choice, a rep's capped lists say so, a count beside a rate shares its basis, kept counts are cleared by every writer, and a warning the server sends is shown (FO-27-4; the operator's word "Rebuild Batch 18", 2026-12-17).**

  - **Rebuilt, not restored.** The seams block `26-c-seams` that named these defects is lost. Each was re-derived from its one-line description in STATE, the roadmap and the held-numbers line, found in the code, then fixed. The library entries written for them (INV-527, -531, -532, -533, -535, -538) are new wording under the held numbers.
  - **The token follows no redirect by itself (SF-9).** A fetch carrying `ScriptApp.getOAuthToken()` reads a redirect and follows it by hand, with the token only while the next host is Google's; four hops at most. Chosen over dropping the token retry, which Google-hosted cell images need. See g174.
  - **One choice per email type, whatever sends it (SF-1).** The on-thread assignment note asks the same `spanishAssigned` preference as the summary email; an assignee who turned it off is told by Needs you and the inbox only.
  - **Name the list that was cut (SF-5).** A rep's Needs attention and All open merge two capped lists (their own, the desk's incoming), so the note names each one cut short with both counts, rather than one total that could not say which.
  - **The server decides the missing count (SF-6).** `noteMissing` ships beside the percentage on the same basis (filler out); the rep is still told no filler count — FO round 3's decision stands. A payload without the field falls back to the raw difference, for a five-minute cached result from before the deploy.
  - **Every writer is classified (SF-7).** Clears the kept day, touches only today, or writes nothing counted — a derived net holds the list. A hand-typed dated row waits out the six hours; RM-3 carries it (FO-28-70).
  - **A warning has a reader (SF-10).** The import-date warning joins the sticky toast, and the preview says when it could not read the standing note.

- <a id="p28-b1"></a>**28post Batch 1: Transfer % and note coverage are coloured in five steps at the operator's cut-offs, by one rule on every surface, and the cut-offs are edited in the app (operator 2026-12-22).** The Dashboard's Transfer % was toned in three colours against a 20% target in CONFIG and Stats did not colour it at all, so one figure read differently on two pages. Coverage was three colours at 80 and 50, typed into two files.
  - **The bands are the operator's.** Transfer % (lower is better): up to 25 green, to 29 light green, to 32 amber, to 35 light red, above that red. Coverage: 90 and up green, from 75 light green, from 60 amber, above 50 light red, 50 and below red. A figure ON a cut-off takes the better colour, except coverage at its last one, as the operator wrote it.
  - **One rule, one way to ask it.** `mtBandTone_(value, cuts, lowerIsBetter)` and `kpiTone_('transfer' | 'coverage', value)` in the shell; no surface holds a number (INV-616). `mtAnswerTone_` is the same for % Answered, which keeps THREE colours: its target is the Department Dashboard's published one (H2), and two more steps would be cut-offs nobody published. `dashPctTone_`, `DASH_TONE_SLACK_PP` and `CDR_TRANSFER_TARGET_PCT` are gone.
  - **Editable, and off by emptying.** `CONFIG.KPI_BANDS` holds the defaults; the `KPI_BANDS` Script Property, written by Admin → Config → KPI colours, replaces them. An emptied metric is EMPTY, never its default (g122), and a stored value that cannot be read colours nothing and is said on the card.
  - **Shipped on the employee state, not on a metrics payload.** Metrics payloads are cached for hours, so a changed cut-off would have waited for them. A page left open keeps the old ones until its next state refresh.
  - **Counts carry no colour.** Stats toned Answered green and Missed amber whatever they were. A colour is a verdict and a count has no target, so both now read as on the Dashboard cards.
  - **The Team table has a Transfer % column (FO-28-75, operator's word).** Beside the Transfers count, as a column of its own rather than a suffix, so it sorts and copies like % Ans. A rep with no transfer row reads "—", never 0%, and sorts below a real 0%. It is drawn when the Transfers column is.
  - **The two greens are held apart by measurement.** The first pair differed by 6.8 (OKLab distance ×100) in light mode. The operator asked for more, so green went deeper and light green yellower: 13.2 light, 16.2 dark. A pin keeps both modes at 12 or more, beside the 4.5:1 contrast each tone keeps on its own tint. A lighter light green was not possible: as text on white it would fail that contrast.

- <a id="p28-b2"></a>**28post Batch 2: a person resolving a Dept Request can say how, and the automatic reply carries the words (operator 2026-12-22).** The reply told the department and the agent that a request was marked resolved and never how. Mark resolved in the app now opens a small dialog, and the email link's page has a box; both take one optional comment.
  - **The words go in a tab of their own.** `DeptResolveComments` (Dept Requests store: Timestamp, RequestId, Comment, By, Via), append-only, every cell plain text. Not a DeptRequests column, for DR1's reason: the live tab may carry an operator column past the headers. Not an audit row or a log line either: the words may name a patient.
  - **Never lost in silence, never cut.** Over 500 characters is refused before the request is touched. The comment is written after the resolve and under its lock; if it cannot be kept the request stays resolved and the person is told. Undoing a resolve because its comment failed would reopen finished work.
  - **The reply stops saying "No further action is needed" when there is a comment.** The person's own words may say otherwise.
  - **A request already resolved records no comment,** and both places say so: the reply had gone, so nobody would read it.
  - **No comment on several at once.** The same words would go on every request's email, and one patient's words on another's.
  - Expand shows the newest five, inside the request's own access check. INV-617, S276.

- <a id="p28-b3"></a>**28post Batch 3 + FO-28-76: Urgent means an urgent Dept Request — marked on the email, listed first, resolved only with a comment, and on the managers' daily list until it is (operator 2026-12-22).** The Urgent flag was a mark on the note that only the managers' digest read. The operator: make it the flag of an urgent department email, set it when the Issue says "urgent", and do not count the request resolved until someone says how.
  - **What the department sees.** `[URGENT]` at the start of the subject and a red banner first in the body, in the preview and the send alike, because the hash covers both.
  - **The mark is a row in its own tab.** `DeptRequestUrgent` (Timestamp, RequestId, Urgent, By), append-only, ids only; the latest row per request wins, so sending the email again can raise or drop it. Rejected: reading the note's flag live — it is in another person's Sheet, and changing the note later would change a request already sent.
  - **The comment rule has one home.** `drResolveRowLocked_`, the one writer behind the email link, the in-app button and Replies to check. Without a letter or digit in the comment it writes nothing and no reply goes out: a press alone is not a resolve. The comment is saved FIRST here, the reverse of Batch 2, because the comment is the condition.
  - **It fails closed.** Marks that cannot be read refuse the resolve; "not urgent" would let the rule be skipped on the day the sheet is slow.
  - **What a department's own reply does (settled while building).** A reply of "Done" is held for a person, reason `urgent`. The reply scan judges a reply finished, never explained, and copying its words into a comment would put them where nobody chose to. Resolve selected leaves an urgent request open and names it, since it takes no comment.
  - **FO-28-76: Resolved under Replies to check takes a comment.** It sent the same automatic reply as the other two places and was the one that could not carry words. The same dialog; Still open stays one press.
  - **The word is read on the page, and a person's press wins.** A whole word, not denied ("not urgent"). The flag goes off again if the word goes, unless the rep pressed it. Not read on the server: a note typed into a Sheet would then be flagged with nobody there to disagree.
  - **The managers' daily list holds what is unresolved.** A flagged note whose requests are all resolved drops out, and an open urgent request stays however old it is. If the requests cannot be read, every flagged note is listed and the email says so.
  - INV-618, S277.
  - **Amended (28post Batch 4, FO-28-77, 2026-12-23): the lists that were left out now say it.** The audit list has an Urgent pill beside the type and an Urgent column in its copy and CSV; the overdue-request reminder and the managers' daily brief put urgent requests first with the word URGENT. Marks that cannot be read stop the audit list and the reminder; the brief goes out and names that section as not read. For the reminder that is a new way to fail: it used not to read them. Mailing an urgent request as an ordinary one was judged worse than a run Admin → System reports as failed.

- <a id="p28-b4"></a>**28post Batch 4: a rep can escalate a call note — it stays at the top of their own log and their own manager's until either marks it resolved, and the manager gets one email about it a day (operator 2026-12-22).** The operator: a flag with hover text saying what it is, for the rep's own manager only, and no repeat emails when a rep flags and unflags.
  - **The flag is in the note's data, like Urgent.** `'escalation'` joins `subformData.flags` and never the FlagType column. The server stamps who and when; the page cannot.
  - **A list of ids finds the note.** `NoteEscalations` (Time Clock spreadsheet: Timestamp, NoteId, EmpId, State, By, AtMs, Detail) is append-only and holds no word of the note. Rejected: opening every rep's Sheet once a minute to look for the flag; and copying the note's text into the list, which would put patient text on the payroll spreadsheet. The text is read from the rep's Sheet for the person entitled to it.
  - **"Own manager" is roster column M as it is now.** A rep who changes manager takes their open escalations along. No manager, or one the app does not count as a manager, is a warning on the save, not a refusal: the note is still worth keeping at the top of the rep's log. A manager's own note stays on their log and goes to their manager, if they have one.
  - **One email per note and manager in 24 hours, claimed before it is sent.** Counting presses would not do: flag, unflag, flag is the case the operator named. The claim is a row in the same list, so two windows cannot both send, and it is given back when the send fails or the note could not be written. A manager who RESOLVED the note is told if it comes back; a rep resolving their own does not reset the day, or that would be the way round it.
  - **The order of the two writes is chosen by what a failure leaves.** Opening writes the list first, so a note never says "Escalated" while no log can find it. Closing writes the note first, and a log leaves out a note that says it is closed.
  - **Listed, never dropped.** A note since deleted, or in a Sheet that will not open, is on the list and says so.
  - **The email names the rep and the call's date, nothing else.** The note may name a patient. It is one of the emails a manager can turn off in Settings; the log still shows it.
  - **Archiving waits for it (FO-28-80, 2026-12-28).** The nightly note archive leaves an open escalation in the live tab, where both logs open it, and moves it once it is resolved. INV-620, S279.
  - **The permanent purge waits for it too (FO-28-86, operator 2026-12-29).** The choice was the retention limit or the open question. A delete cannot be undone and a kept note can still be deleted, so the note is kept until either person resolves it, and goes the next night. The cost is a patient note past the window for as long as nobody resolves it, so every run counts the kept ones in its audit row. This replaced FO-28-80's rule for both being on (archive it in the last week before the purge), which took it off the logs' reach to save it.
  - **Amended (FO-28-79, operator 2026-12-23): it is counted where a manager looks.** A manager learned of an escalation from the email or by opening the Log. Now a red count sits on Call Notes (sidebar, the phone's bottom bar, the Log tab) and "N call notes escalated to you" leads the Team half of Needs you.
    - The count, the Log and the Needs-you line share one rule for whose notes a person sees (`cnEscVisible_`). The count reads the id list alone, never a rep's Sheet, because every open window asks for it every three minutes.
    - The Needs-you line is added after the two-minute cached answer is read. Rejected: clearing every manager's cached answer on each resolve.
    - A failed count keeps the last one; it is never shown as zero.
    - A note marked closed whose id-list row was lost would keep the count up for good, though the Log hides it. The Log puts that right (`cnEscHeal_`) once the entry is five minutes old, under the rep's lease. The wait is there because opening writes the list before the note. INV-622, S280.

- <a id="p28-b5"></a>**28post Batch 5: the OOP Order window and its email say less and lose nothing — a short delivery-area answer, the rep's own resolution kept, every missing field marked, the payment steps beside the order (operator 2026-12-22, with a screenshot on 2026-12-23).**
  - **The short answer is a second field.** `short` ships beside `why`. The order needs the fact and what to act on; the Reference lookup is where a rep asks why, so its text is unchanged. Rejected: shortening `why`, which would take the reasoning out of the lookup.
  - **What the short form keeps.** The distance and the limit, then one line for each thing the rep must act on: close to the limit, a delivery note the check cannot read, a warehouse with no usable address, and on an answer that is not yes the warehouse that excludes the item. On a yes, another warehouse's exclusion, the fastest route and "either rule qualifies" change nothing the rep does.
  - **The rep's words come first and the details add to them.** The details used to replace the Resolution in the email, so what a rep wrote was silently missing from what the department read. A blank detail is left out rather than printed empty.
  - **Preview marks; it stops nothing new.** `cnComposerProblems_` lists what the server or the page already refused. Marking a field that is allowed to be blank would teach people to ignore the outline. The one suggestion, a blank Patient & TRX, still asks, and "Go back" marks it in amber.
  - **A hint only for a header it knows.** The delivery methods are the operator's own column headers, so an unknown one gets no hint rather than a guess.
  - **The tutorial opens over the window, never in place of it.** The Reference drawer is not a dialog, so the order stays as it was. In the window only, on the operator's word: a department has no use for the link.
  - **The effective date is gone from the order.** The price is read again from the sheet at the send (INV-515), so the date told nobody anything. INV-619, S278.
  - **Amended (FO-28-78, operator 2026-12-23): gone from the customer's price line too.** The external composer's line is "Item (Column) — $X". The date is still in the audit row. A page opened before the deploy still sends its dated line, because the new line is the start of the old one. For the same reason, words typed straight after a price ("$129.00 or so") no longer refuse the send; a changed price still does.
  - **The three delivery-method hints are confirmed as drafted (operator 2026-12-23).**

- <a id="p28-b6"></a>**28post Batch 6: several items on one OOP order — each priced and checked for its delivery area on its own, one tax and one total (operator 2026-12-22).**
  - **The order is a list, and one function on each side reads it.** `oopOrderItems_` (server) and `cnOopItems_` (page) turn an order from before into a list of one, so nothing had to be migrated: a saved note, an old draft and a page opened before the deploy all still work. The reverse does not: an old page that reopens a NEW order shows no item until it reloads.
  - **All or nothing.** The server checks every item against the sheet at the preview and the send; the first that cannot go stops the order and is named. Sending the rest was rejected: the customer agreed to one total.
  - **One tax, on the sum, rounded once.** Tax per item, rounded each time, can differ from the total by cents. "Rx present" is the order's, since the prescription exempts the whole order.
  - **Ten items at most.** Each needs its own delivery-area check, which may cost a map lookup, and the email must stay readable. The number is a constant on both sides, not a setting.
  - **The same item may be added twice,** for example one picked up and one shipped.
  - **Delivery-area questions go one at a time.** Each is sent with the drives the last one looked up, so one address is not looked up once per item. An answer is taken only by the item still asking that question, at that address.
  - **A one-item email reads exactly as before.** Several items are numbered, each with its own delivery area.
  - **The page's own keys never leave it** (`cnOopToSend_`). The preview and the send transmit the same thing, or the preview hash would refuse every send.
  - **Fixed on the way:** an order already filled in (Back to edit, or a note reopened) showed a total of $0.00 until something was changed.
  - INV-621, S280.

- <a id="p28-b7"></a>**28post Batch 7: the OOP items' pictures — larger in the order window, and inside the department email and its preview (operator 2026-12-22).**
  - **The pictures travel inside the email.** A link to a stored picture was not possible: a cell picture's address is tied to the deployer's account (see [p26-o2](#p26-o2)), and the stored copy is served only to a signed-in page. So the bytes go with the message, as the insurance card pictures in the intake emails do.
  - **The server finds them, never the page.** The order's check looks each item's picture up by name and code, as the search does. A key the page sends is ignored, so an email cannot be made to carry another item's picture.
  - **A picture never stops an order.** One that cannot be read, or that takes the email past 8 MB of pictures, is taken out with its row, and the rep is told which item went without. A broken image in the email was the alternative.
  - **Which picture is sent is part of what was previewed.** Its key is in the previewed body, so the preview hash covers it: a picture replaced between Preview and Send asks for a new preview. The picture index failing to read in that moment asks for one too. That is the cost of not sending something the rep did not see.
  - **Read before the lock,** like the price: a send waiting on a spreadsheet read would hold up every other save.
  - **The preview draws them itself.** A browser cannot open a picture that is inside an email, so the page shows its own copy at the size the email uses (220 px), and says in words when it cannot.
  - **Sizes.** Search results 72 px, an item on the order 148 px. The external composer's price picker and the Reference drawer stay at 40 px: they are lookups in a narrow list, and the operator asked about the order window.
  - **The plain-text copy is unchanged,** and an order with no pictures is the same email as before.
  - INV-623, S281.

- <a id="p28-b8"></a>**28post Batch 8: handbook sections on a coaching item — picked by search or by number, opened from the card (operator 2026-12-22).**
  - **The page sends ids; the server writes the title.** Each section is found in the published handbook and kept under the handbook's own title, so a coaching record cannot name a section that was never there.
  - **One it cannot find, or cannot check, refuses the save by name.** Coaching is kept forever. A link to nothing in it is worse than being asked again, and the message says how to log the item without the link.
  - **The title is the one that was true when the item was logged.** A section renumbered or removed afterwards does not rewrite the record. Its chip then opens the section without finding the part, or says it is not found.
  - **The section's number is what the link keeps,** where it has one. A heading's words change more often than its number, and the reader finds a heading by either.
  - **A typed number offers only parts the section really has.** Asked for one it does not have, it says so and lists the ones it does.
  - **The search is not counted as a call lookup.** It passes `publishedOnly` and `manualOnly` and never the search signal, which measures what reps look up.
  - **Not on praise,** which has no coaching point to support, and at most five on one item.
  - **Not in the recap email at first** (the operator's choice). The rep sees them on the card.
  - **The audit row carries how many, never which.** A section's title says what the coaching was about.
  - INV-624, S282.

- <a id="p28-b9"></a>**28post Batch 9: team badges, drawn as patches ("look B") — a 100% day for its holder and managers, Most answered and Positive review for everyone, never a number (operator 2026-12-22, mocks chosen 2026-12-28).**
  - **A 100% day needs 30 calls (the operator's minimum) and not one missed.** It is judged on the two counts. A rate that rounds to 100% is not one.
  - **Most answered is the raw total, and a tie names everyone tied.** The operator chose the raw total over a per-day figure. Partial days are not weighed.
  - **A month is closed by data, not by the date.** Its winner is named when a call of the next month is in the CDR Report, because the last day of the month arrives late. The month before is asked too, so a job that was down over a month's end catches up.
  - **A badge stays once given.** A later correction to the call data does not take it back: losing a badge days later is worse than one that would not be given today. Only voiding the praise takes back the badge that praise gave.
  - **The tab is the record, and its latest row wins.** Rows are never edited or removed, so one taken back is still known and the job does not give it again.
  - **Two people with one name earn neither.** The call data names agents, and it cannot say whose the calls were.
  - **A review badge comes with praise.** A manager is already writing down what the customer said; a second form would be forgotten. The words stay between the rep and managers, and the team sees the badge.
  - **The team sees who, never how many.** That was already the rule for a colleague's call figures. The 100% days stay with their holder and managers, as the operator asked.
  - **It emails nobody.** The holder of a 100% day finds a note on the Dashboard they can dismiss.
  - **Amended (operator 2026-12-30): every badge has a note, and it stays until it is dismissed.** The note showed for a
    100% day only, and only through the next workday, so a day off or late call data hid it; the holder of the other two
    was never told.
    - **It goes by when a badge was GIVEN** (`AtMs`), not by the day it is for. A day corrected a week later is news.
    - **31 days at most** (`AWARD_NEWS_DAYS`). Putting a note away is kept in the browser, so without a limit a new
      computer would show every badge the person ever had.
    - **One note, however many badges.** Each kind is one line, several of a kind are counted, and one press puts it all
      away. A badge given later is a new note.
  - INV-625, S283.

- <a id="p28-b10"></a>**28post Batch 10: badge history — a managers' summary, past winners, and ×2 for a second review in a month (operator 2026-12-28).**
  - **It reads the record that was there.** Batch 9 kept every badge as a row, so none of this needed a new tab, a job or a backfill.
  - **The summary has two numbers per badge: in the dates, and in all.** The Stats page reaches back 92 days at most, so without the second a manager could not see a year's.
  - **A month's win counts on the month's last day.** A range that holds half of a month holds no win of it.
  - **People who have left are counted, not named,** in the summary and in Past winners. A month whose winner has left reads "A former team member" — leaving the month out would look like nobody won it.
  - **Past winners are for everyone; the counts per person are for managers.** The first is what the card already showed, one month at a time. The second is a ranking.
  - **×2 is a count the team may see,** because it counts reviews and not calls.
  - **Its own read, beside the main one.** Team Metrics' kept answer is shared and does not change when a badge is given, so the counts do not ride in it.
  - INV-626, S283.

- <a id="p28-x3"></a>**28post X3: a page says the day a recording's audio goes, by the clean-up's own rule (G4, operator 2026-12-28).**
  - **One rule, two readers.** `qaAudioEnd_` was the clean-up's own arithmetic, inside `qaAudioCleanupPlan_`. The clean-up removes by it and `qaAudioEndsFor_` says a day from it, so a page cannot promise a day the clean-up does not keep. The windows are the live ones (`qaAudioKeepDays_`), not a number on the page (g131).
  - **The day given is the last WHOLE day.** The job runs in the hour from 2 am in the managers' timezone, so audio whose time ends before that hour is over goes that night, and the day before is the one said. The hour is one constant, `NIGHTLY_PURGES_HOUR`, which the trigger is installed at. The job can be late (a run over its budget); it is not early.
  - **The queue marks only the last week.** A pill on every row would be read on none. The open review and My Reviews always say the day.
  - **The review says what the days are counted from** — done, or added — because Mark done and Reopen move the day. `qaSetRecordingStatus` answers with the new one, worked out from the row it just wrote.
  - **The agent is told too** (the operator's choice), and that the review stays.
  - **Nothing is said** for a Drive file, an audit with no recording, audio already gone, a deleted recording, a window of 0, or a date that cannot be read: in each the clean-up does nothing on a day a page could name.
  - INV-629, S284.

- <a id="p28-x4"></a>**28post X4: a manager puts removed audio back on its recording (G4, operator 2026-12-28).**
  - **Under the recording's own id.** The scorecards, comments, share and Log all key on `FileId`, so new pieces stored under that id need nothing moved. It rides the upload the app already had: `qaUploadBegin`, `qaUploadPart` and `qaUploadFinish` with `restore: true` and the id. No new endpoint, so no new gate.
  - **The same file, by name and size.** Nothing else of the file is kept, so nothing else can be compared. The phone system's names are unique to a call; a different file given the same name and length would be taken.
  - **Two ways in, one run.** The open review has the button. The drop list offers it on a file whose recording lost its audio, which used to be a dead end ("already in the queue"). It is offered, not done: dropping a month's ZIP again to add one call should not bring back a month of audio the clean-up had removed. The buttons wait for the run to end, because the list is redrawn all through it.
  - **30 days from the day it came back, or later.** `qaAudioEnd_` has the rule. By its old dates alone the audio would go the same night. When the ordinary rule gives a later day — the review is marked done twenty days after — that one holds, so a restore never shortens anything.
  - **What the clean-up skipped goes back to New; what a person skipped does not.** Both can carry "not reviewed in time", since the clean-up writes that reason on a skip that had none. They are told apart by time: the clean-up's skip has the same moment as `AudioRemovedMs`. The reason text is cleared in both, because it is no longer true.
  - **Unfinished means still removed.** Until the last piece is in, the recording says "audio removed" and nothing about it has changed. The clean-up reads pieces under such a recording as an upload somebody began: left alone, then removed after two days without touching the recording. `AudioRestoredMs` is written before `AudioRemovedMs` is cleared, so a run killed between them can be done again.
  - **The page redraws the player and the head only.** A comment or a score being typed stays (g141).
  - INV-630, S285.

- <a id="p28-x5"></a>**28post X5: a manager replaces damaged audio in place, from the open review (G4, last part, operator 2026-12-28).**
  - **Damaged means what playback cannot serve.** `qaUploadPieceRead_` reads one stored piece; playback and `qaUploadDamage_` both use it, so the button and the refusal cannot disagree with the player. It covers a piece gone from the mailbox, never stored or the wrong length, and a recording none of whose pieces is stored (which read "Recording not found"). A mailbox that fails for a moment reads as damage too: the same file is then stored again, and nothing is lost by it. The message says to open the recording again first.
  - **Stored apart, then changed over.** The new pieces go up as an upload of their own, with an id that belongs to nothing. Until the last one is in, the recording has exactly the pieces it had. Storing them under the recording's id, as X4 does, would have left old and new pieces with the same numbers side by side.
  - **One write.** `qaUploadSwap_` gives the new rows the recording's id and the old rows a retired one by writing one span of the id column. A run killed at any point leaves the old pieces or the new ones. The date the audio came back is written before it, as in X4.
  - **The nightly clean-up removes the old pieces.** Under the retired id they are an abandoned upload, which that job already removes, with its mailbox check, its retry and its warning. Nothing is deleted at the press. Their file name is blanked, because an upload is picked up by its name and damaged pieces must never be.
  - **The mailbox is read before the lock** and what it found holds under it only while the recording still has those very messages. Two windows replacing the same audio end as one replacement.
  - **Not in the drop list.** Finding damage reads the mailbox, up to 40 MB for one recording; a dropped month of recordings would read it for every one. The drop list still says "already in the queue", and the player's message says where to go.
  - INV-631, S286.

- <a id="p28-ba"></a>**28post Batch A: a Dept Request nobody answers closes by itself after 30 days, as "no confirmation" (operator 2026-12-29).**
  The daily past-SLA email listed every late request, every day, and nothing
  ended one that was never answered, so it only grew.
  - **Closed is not resolved.** Status says `resolved`, so every reader already
    treats it as over; ResolvedVia says `expired`, and every figure counts it
    apart. A new Status word would have had to be taught to each reader, and
    one that missed it would have shown the request as open.
  - **It is the department's work.** The operator: the receiving department
    answers a request, not its sender, and the SLA figures are for visibility.
    So a closing is told to the sender on the page, folded, and is never a task
    on Needs you; the email says who is being waited on.
  - **Never closed:** an urgent request, and one whose reply is held for a
    person — the department did answer (g159). Marks that cannot be read, or a
    setting that is not a number, close nothing.
  - **Not under 30 days.** The hourly reply check reads a request's replies for
    30 days; closing sooner would shut one that could still resolve itself.
  - **The email names what is new.** Newly late since the last mailing, and
    urgent ones; the rest are one line of counts. The mark is the previous
    workday at the mailing hour, so a late run may name one twice, never skip it.
  - **The clean-up is a button, not a migration.** A manager sees the count per
    department first; it closes 300 a call and the page asks again until none is left.
  - **The two known limits are fixed** (a re-send kept the first send's date; a
    failed mailing's news was only counted next time) — see
    [28post follow-ons Batch 1](#p28-fo1).
- <a id="p28-bb"></a>**28post Batch B: Reference and Intake, five small fixes from use (operator 2026-12-29).**
  - **"Deleting…" is kept by article id, not on the button.** The reader is
    drawn again whenever an article opens, so a flag on the button would be lost
    by opening the same article twice. The answer sends home only a reader still
    on the deleted article; one who opened another keeps it.
  - **"Go to a section" searches the handbook only.** The Reference search box
    beside it already looks everywhere. A number that names nothing is refused,
    not searched: "9.99" as words finds whatever holds a 9. Its misses are left
    out of the search signal, since "nothing in the handbook" is not a missing
    article. Enter before the answer opens the first section when it arrives.
  - **The progress circle opens a list, and a press closes it.** It lies over the
    form's right side, where the answers are, so staying open would cover the
    field it just went to. The circle and the list share one list of questions.
  - **The image box is its own panel straight after Insurance**, not inside it:
    it keeps its own heading, and the card reader's suggestions open there,
    beside the answers they fill. It closed the page before (25post B3).
  - **260px, two to a row, in a table of fixed halves.** They were 340px, one
    under another. The operator meant the email, not the form's thumbnails,
    which stay as they are. The preview draws the server's own grid.
- <a id="p28-bc"></a>**28post Batch C: the insurance-card reader — several cards in a photo, any way up, plan names, photo faults, and a Medicare ID line (operator 2026-12-29).**
  The operator: photos with several cards came back mixed or empty, "United
  Healthcare Silver Gold Plus Plan X" as "United Healthcare", and a card in
  portrait gave nothing at all.
  - **The test set came first.** `test/cards` draws eighteen made-up cards and 55
    photos of them, and runs the page's own reader over them. The reader before
    this batch got 88 of 199 details right, seven wrong with no mark; after it,
    193, and none wrong without a mark. Ten of the photos were drawn after the
    tuning, to see it on layouts it was not made for: 14 of 36 before, 32 of 36 on
    the first try (all 36 after general fixes they pointed to). Drawn cards are
    cleaner than real ones: this compares two versions, it does not promise a rate.
  - **The recognition model is the same.** PP-OCRv4 read the text well when it was
    given one upright card. What failed was what it was given, and what was made
    of its answer. So nothing new is downloaded.
  - **A card is found by its rim, not by its text.** The table round it is
    whatever colours reach the photo's edge; what is left and is card-shaped is
    cut out, straightened and enlarged. Text far from any card found is read
    separately. A photocopy has no rim: there the lines are parted, and each part
    is read again from its own crop.
  - **Parting needs a disagreement.** Two halves that name the same insurer and
    number are one card's front and back. In a picture with a card's own shape the
    bar is higher (an insurer and a number on both sides), since one card is what
    it most likely is.
  - **Turning is tried on a few lines first.** Text boxes taller than wide mean a
    card on its side: both ways are tried on its seven largest lines and the better
    one is read in full. A sideways photo took 6 to 12 seconds here against about 3.
  - **A look-alike letter in a Medicare ID is put right by rule, and marked.** The
    ID never uses S, L, O, I, B or Z, and some places take only a digit or only a
    letter. Where that leaves more than one answer nothing is offered. No
    reference picture of the card was needed: its fixed wording ("Entitled to",
    "Con derecho a") identifies it when the title is unreadable.
  - **"MEDICAL" is not Medi-Cal.** Insurers were matched with the spaces out, and a
    longer list made that dangerous. Short names (Medica, UMR, HAP) match only as
    whole words, and names that are also surnames (Molina, Clover, Kaiser) do not
    count on a line that is only a person's name.
  - **Photo faults are said only when something is missing.** A dark photo read in
    full is good enough. The line names the fix, not only the fault.
  - **The Medicare ID line is the last question of both forms.** An answer is known
    by its question's number — in drafts, in the store, in Sent — so a question put
    in the middle would have moved every later one. `placeAfter` says where it is
    drawn. It is optional: the progress circle does not count it.
  - **Not done:** reading a number under glare, or print too small to see. The bench
    holds one of each, and the page says to retake the photo. Running the
    reader off the page's own thread stays on the roadmap (ST5b).
- <a id="p28-fo1"></a>**28post follow-ons Batch 1: payroll exports that could not be built, and emails nobody got (FO-28-6, -9, -12, -18, -68, -91, -92; FO-26-88 closed; operator 2026-12-29).**
  - **A digest starts where the last one was DELIVERED.** The urgent digest, the
    daily brief and the past-SLA mail started at the previous workday, so what
    came up on a day the mail failed was in no email. Each now records when the
    managers were last told, and the next one reaches back to it, 14 days at
    most. A record of deliveries was chosen over a list of failures because it
    also covers a run that was killed or never started. A quiet run counts as
    told; a failed one, a skipped day and an unread source do not. A digest that
    went out with some rep Sheets unread does count: it named them, and one Sheet
    that never opens would otherwise repeat two weeks of notes every day.
  - **The brief's readers and the others have separate records.** A manager who
    turned the brief off is told by the separate digest. One record would let
    either success hide the other's failure.
  - **Missed clock-outs are left alone.** After a brief that fails, that job's
    own summary goes to every manager the same day.
  - **An export that could not be built is a failed export.** Only "no employees"
    and "no punches" are marked as nothing to export; any other answer from the
    builder, one added later included, fails.
  - **Owed means nobody has it.** When only the attachment failed, the managers
    were sent the finished Sheet and told not to run it again, and then asked
    every day to export it by hand. That run still fails; the period is not owed.
    So no "mark as handled" button was needed.
  - **A re-send restarts the 30 days, not the clock.** The department was asked
    again, so the request closes 30 days after that. Its age and SLA still count
    from the first send. The time is a row in `DeptRequestUrgent`, which every
    re-send now writes: a new DeptRequests column could write over an operator's
    own (DR1's rule). A re-send made before this ships is not on record.
  - **A reason that became a date reads as a date.** What was typed ("12/5",
    "8:05") cannot be recovered from the cell, so nothing is repaired.
  - **FO-26-88 was not a defect.** Day Edit is the only manager view behind
    `getEmployeeTimesheetForManager`; its days are at most 30 old, and the archive
    holds none under 120. A pin fails if that stops being true.
- <a id="p28-fo2"></a>**28post follow-ons Batch 2: QA reads what it is asked about, a parked open belongs to its visit, and one Spanish "already resolved" rule (FO-28-15, -30, -31, -33, -34; FO-26-18, -76, -91; FO-26-84 closed; operator 2026-12-30).**
  - **Read the rows the question names, instead of a longer tail with a better
    warning.** The Log, the coverage table and Stats each read "the newest N rows"
    and said "Scan capped" when the tab was longer. That warning never clears once
    a tab is long, and it named nothing a person could do. Each now starts from
    what it needs: the entries' recordings, the range's first day, the counted
    recordings' scores. The exemption ledger is read whole, being one short row
    per grant.
  - **Stats still counts the newest 2,000 recordings, and says so as a fact.**
    Averages over every recording ever kept would move less and less, and cost a
    whole-tab read. The line gives the date the figures start from, in the quiet
    note style, and is absent while the list is shorter than that.
  - **A parked open is taken on the enter, not when the list has loaded.** It is
    kept for that visit, so Try again after a failed load still opens it, and a
    later visit does not.
  - **A deleted recording's audio is refused by the server, and so is audio while
    the recordings list cannot be read.** The page had stopped asking; a file in
    Drive could still be fetched by its id. "Could not look" is not "not deleted".
  - **Audio stored without its mailbox label is told, not undone.** It plays. Only
    whoever owns the mailbox can fix what refused the label, so the uploader is
    told whom to tell, and that nothing needs dropping again.
  - **One rule decides "already resolved".** The Spanish resolves asked two: is the
    last resolve newer than every message, and is any request still open. Whatever
    the first calls resolved, the second does too (checked over a driven grid),
    so the first is gone, with the reading of the app's own addresses it needed.
  - **The bulk Dept Request row is written first.** One append names every request
    the run resolved, so a run cut off after the write still has a trail. It no
    longer counts the replies, which are not sent yet; each has its own row. The
    half-written request the item asked about cannot read as resolved: Status, time
    and resolver are one write.
  - **FO-26-84 closed: nothing to build.** The item was a person CC'd on a
    department email pressing its resolve link and being recorded as unnamed. The
    app puts only the configured copy address in CC, and that address is already
    recognised. Someone added later in a mail program is in no record the app could
    have made, and a signed-in person is recorded by their address either way.
- <a id="p28-fo3"></a>**28post follow-ons Batch 3: a coaching link can be a whole section or a whole chapter, and screens that did not say what happened now do (FO-28-97, -17, -19, -23, -24, -28, -40, -41, -56, -93, -96; FO-26-74; operator 2026-12-30).**
  - **A section is always offered whole, first, with its parts under it.** The
    search ranks PARTS of the handbook, so "walkers" offered 2.5.1 and 2.5.2 and
    not 2.5. Asked for each of the 154 sections by its own title, the picker
    offered the whole section for 97, and for 37 as the first result; it now
    does for all 154, and for 133 first.
  - **A chapter is a link too, with no id of its own in the handbook.** Its id is
    made from the name every one of its sections carries ("Chapter 10 — …" →
    `man-ch-10`), by one rule on the page and on the server. It is valid while
    the chapter has a published section. A handbook section cannot have that id.
    The card opens the chapter's list of sections in the Reference drawer.
  - **The section list re-sorts an answer, it does not ask again.** The list may
    land after the search. What is held is drawn again with it; a second search
    would cost a server call to learn nothing. Nothing is redrawn while the
    keyboard is on a row.
  - **An unfinished read-ahead is a failure only when it repeats.** One busy hour
    is not (Cycle 28 F35). The fourth unfinished run in a row is, because then the
    same windows are never read ahead and someone waits for them all day. The
    count is in the cache: if it is lost, the warning comes late, never wrongly.
  - **A rep is told that transfers could not be read, not why.** Managers see the
    error. A deployment with no transfer tab says nothing to either, as before.
  - **A range too large to keep says it will be slow each time (FO-26-74).** The
    log was the only place that said so. The hint is on My Stats and Team Stats,
    on a range, and names the remedy: a shorter one.
  - **A merged Config save redraws its own card only.** "Reload to see both" cost
    whatever was typed on the other cards. A card that was typed in while it saved
    is left alone and keeps the old words. The Spanish and QA member cards already
    showed both.
  - **A single resolve writes in the bulk's order.** Status, the time and the
    resolver are one write, the last. A write that fails before it leaves the
    request open, so a retry works.
  - **A card reading goes on when the form is only redrawn.** Leaving Intake and
    coming back used to drop it. It stops when the images change, and says so.
- <a id="p28-bd"></a>**28post Batch D: a coaching item can carry one call recording — sent whole before the item is logged, played by whoever may read the item, removed after a time (operator 2026-12-30).**
  - **The pieces are QA's, the ledger is not.** A recording is up to 40 MB, Drive
    is closed to Apps Script here and a sheet holds about 4 MB, so it is stored as
    QA's dropped-in recordings are: 3 MB pieces, each a message in the deploying
    account's mailbox. The same functions store, read and remove both
    (`audioPartPut_`, `qaUploadPieceRead_`, `audioCleanupRun_`), told whose they
    are by a small descriptor (`QA_AUDIO_STORE`, `COACH_AUDIO_STORE`). The label
    (`Coaching-Recordings`) and the ledger tab (`CoachingAudioParts`, HR store)
    are coaching's own, so QA's clean-up cannot take a coaching recording for an
    upload nobody finished.
  - **The recording goes first, the item last.** Log sends the pieces, then logs
    the item, and the server refuses to name a recording that is not whole. An
    item therefore never points at half a call. A failed or stopped send logs
    nothing and keeps everything typed; pressing Log again sends only what is
    missing. The form stays open to edit meanwhile, so what is logged is read
    from it when the sending is done.
  - **An upload can be named for a day, and is cleaned up after two.** With the
    same limit on both, the nightly run could remove a recording in the moment an
    item was being logged with it.
  - **One recording, one item.** Asked under the lock. It also makes a second
    press harmless when the first one's answer was lost.
  - **Kept 90 days after the acknowledgement (operator).** Praise, which nobody
    acknowledges, 90 days after it was logged; a voided item, 30 days after the
    void, or sooner when the setting is shorter. Never removed while nobody has
    acknowledged it. `coachAudioEnd_` is the one rule: the clean-up removes by it
    and the card says a day from it. The item itself is kept for ever.
  - **A void had no date.** `VoidedMs` is stamped from now on. An item voided
    before has no recording to time, so nothing is lost; one with a recording and
    no readable date keeps it, and the run counts it.
  - **The rule for playing it is the item's own, asked on every piece.** A void
    stops the rep's playback at the next piece.
  - **The file's name is never sent.** It can carry the caller's number. The page
    shows it to the manager who chose it; the ledger's Name column stays blank.
  - **WebM is taken here and not in QA.** A browser's own recorder makes it. The
    kind is read from the file's first bytes, never from its name.
  - **A coaching item opened from a QA review takes none.** It already links to
    that recording, and a second copy would outlive QA's own clean-up.
  - **A missing Coaching tab stops the clean-up.** Read as "no items", it would
    make every stored recording look abandoned.
  - **A list that has lost a recording is not a list that never had it
    (FO-28-99, 2026-12-31).** The clean-ups took "not on the list" for "an
    upload nobody finished". With the `QaRecordings` tab renamed, that was every
    stored recording, and their audio would have gone the same night. A missing
    tab now fails the run, as it already did for coaching. That alone is not
    enough: opening QA or Coaching makes a new empty tab in place of the
    renamed one. So each night the pieces are marked (`ListedAs`) with the id
    the list names them under, and a marked piece the list no longer names is
    kept and reported. The cell holds the id, not a tick, because pieces
    retired by "Replace audio" get a new id and must still go. The app never
    deletes a row from either list, so a lost one was always a person's edit.
    **What it cannot see:** a recording added and lost before its first
    2 am run, which was never marked.
- <a id="p28-fo4"></a>**28post follow-ons Batch 4: neither Medicare nor Medicaid is read as the other's misspelling; an import says how each column will be shown; a document's image named by its address is never "verified"; the PDF and card libraries come from the npm mirrors first (FO-28-100, -2, -3, -5, -37, -38, -54, -58; FO-26-14, -71, -79; 2026-12-31).**
  - **Two program names are never typos of each other.** They are two letters
    apart, and the only protection was "a word the loaded tables know": with one
    of the two tables missing, "medicare" was searched as "medicaid". They are
    now named (`INS_PAYOR_PROGRAM_WORDS`). A real misspelling is settled by its
    consonants: "medicade" is one letter from "medicare" and two from
    "medicaid", and it is Medicaid. **Rejected:** raising the letter limit,
    which would lose the misspellings the step exists for. Its cost was measured
    on made-up tables of 2,900 rows (13 to 21 ms); the operator's own tables are
    not in the repository, so it was not measured on them.
  - **The preview lists every column by how it will be shown.** A column's role
    comes from its header alone, and nothing said what it was. One function,
    `insPayorColRole_`, now decides it for the cards and the preview. A column
    whose cells are mostly item answers under a header that is no code is also a
    warning. The app still does not guess a role from the cells: a wrong guess
    would colour a fact as an acceptance.
  - **An uncovered image is a check not made, never tampering.** The issue has
    refused an image named by its web address since cycle 26 F44, and older
    documents may hold one. The text still matches its hash, so it is `unchecked`
    with its own reason. The reader keeps its own note for the image, so it does
    not say "no signature hash on record", which would be wrong. A template with
    such an image is refused when it is saved, not when someone uses it, and the
    issue form's Preview no longer asks for it.
  - **An order entered by hand says its delivery area was not checked.** The app
    has no item to look up for it, and said only that the price was not the
    sheet's. It is a sentence, not a block: the operator's gate (FO-28-1) is for
    orders from the sheet.
  - **The npm mirrors come first.** The pinned checksums are the npm packages'
    files. jsDelivr and unpkg serve those; cdnjs keeps its own copy, which nobody
    had compared, so it is last. pdf-lib and the card reader now have a second
    source, and pdf-lib goes through the PDF viewer's checked loader, which has
    the time limit it lacked. The npm files were hashed here and match; the CDNs
    themselves cannot be reached from the build container.
  - **A stored picture is drawn by the browser before pdf-lib reads it.**
    pdf-lib never returns from a PNG whose data is cut short, even when every
    checksum in the file is right, and the page stops with it. `edWholePng_`
    redraws the picture and hands over the fresh one. A logo that cannot be read
    is left out; a signature that cannot be read stops the copy and says so.
  - **A marker inside a fenced block is text,** by the article reader's own rule
    for what a fence is.
  - **Looked at and left:** the import's fingerprint of the table it replaces
    costs 37 ms on 5,000 rows of 60 columns (FO-28-54; reading the sheet itself
    was not timed). The "checkbox with no handles" in the box editor is the PDF's
    own checkbox, which is never offered as a box (FO-28-58); the names that ran
    out of small boxes were real and now stay inside.

- <a id="p26-r8"></a>**26post R8: the missed clock-out alert in the managers' morning, the handbook's reminders on workdays, assignment → resolution time for managers, a member's first name in a thank-you, a Q43 entry that is not neurological offered out, and Sync from Drive only where it can run (operator 2026-12-03 — FO-26-32, -31, -36, -46, -21 and the Spanish courtesy names).**
  - **The alert's hour is the managers' (FO-26-32).** `sendDailyMissedPunchAlerts`
    ran at 6 am IST — the managers' previous evening. Its trigger now runs at
    `CONFIG.AUTO_MISSED_ALERT_HOUR_MGR` (7) in `MANAGER_TIMEZONE`. What it
    computes did not move: each rep's "yesterday" is still in the rep's own
    timezone, and at 7 am Central every rep's previous workday has ended.
    The trigger must be reinstalled for the new hour to apply.
  - **The handbook's reminders follow the workday rule (FO-26-31).** The
    handbook app cannot read the company holiday calendar (it lives in the
    CDR Report, which this project does not open), so it skips Saturday and
    Sunday only, in the project's own day (`hbDay_`). A skipped day records
    `idle` with its reason, and Team progress says "not sent — a weekend".
  - **Assignment → resolution, managers only (FO-26-36).** The claim tab is
    read as each thread's history (`spanishClaimEvents_`); the assignment
    an answered request carried is the latest one made between the request
    and its resolve that still stood — a release, or another person's claim,
    ends it; the assignee claiming it themselves keeps it. The time is
    business minutes from the assignment to the resolve; a request marked
    resolved by hand is assigned but untimed (the click is not the answer —
    the reply-time rule). It is COMPUTED for managers only and stripped for
    anyone else, their own rows included (the operator: "that data should
    be manager-only"). The share chart files it under the member it was
    ASSIGNED to, whoever resolved it; a claim tab that could not be read is
    said, never read as "never assigned".
  - **A member's first name is a courtesy word (operator).** "Gracias Ana"
    reopened the request it thanked. The members' first names — from the
    roster name, or the first part of a first.last address — are added to
    the courtesy words, accents folded. A name with a question or a number
    is still a request.
  - **A Q43 entry that is not neurological is offered out (FO-26-46).** The
    engine counts every real Q43 entry as a neurological diagnosis, so
    "COPD" typed there qualified the patient. Q43 is now a source for the
    R4 prompts in the other direction: an entry naming a heart, lung or
    vascular item is offered "Move to Q42" (or "Remove from Q43" when Q42
    holds it already), engine-relevant, and Preview asks in both
    directions. Q43's own items are never prompted, and a neuropathy the
    form files under Q29 is marked `neuroToo` and never offered out. The
    engine is unchanged (INV-112) and nothing moves on its own.
  - **Sync from Drive only where it can run (FO-26-21).** The queue payload
    carries `driveSync` — `none` (no folder, and no Drive call), `closed`
    (the domain's refusal, DRV-1), `unknown` (another failure: the button
    stays and Sync says why), `ok` — from one side-effect-free read. The
    button, the "folder not configured" note and every empty-state mention
    of the Drive folder are drawn only for `ok` or `unknown`.

- <a id="c26-one-verdict-for-employee-docs"></a>**One verdict for Verify, the certificate and the copy; the copy email is capped and reaches only today's managers; pdf.js is checksum-checked (cycle 26 Batch 6: F13, F14, F15, F44, F56, F64).**
  - **`verified` is its own field, not "not tampered" (F13).** A check has
    three outcomes and the old flag recorded one of them. `empDocVerdict_`
    keeps `tampered` (something is provably wrong) and adds `verified`
    (everything was checked and matched) and `unchecked` (what could not be,
    by name), so a client cannot turn "we could not read the PDF" into a
    green tick by testing the wrong flag. Rejected: making an unreadable PDF
    `tampered` — it would call a Sheets outage tampering on every document.
  - **The certificate is still produced when its record fails, and says so
    (F14).** HR needs the document in hand exactly when something is wrong
    with it, so a certificate that does not verify is made with "NOT
    VERIFIED" and the reason in a red box under its title (and above the
    pages in the viewer) rather than refused. The COPY is different — it is
    the thing that gets emailed onward as "from the signed original" — so an
    altered record makes none; one that is merely short of verified (a legacy
    row with no hash) is made and labelled "record NOT verified".
  - **The reader learns the record's state without re-reading the PDF
    (F14).** `getMyDoc` runs the verdict with `{ pdf: false }`: the hashes
    are recomputed from cells already read, and the megabytes of the stored
    PDF are not fetched a second time per open (the reader's own PDF load
    re-hashes them anyway and reports through `integrity`).
  - **The copy email keeps outside addresses, behind the confirm it already
    had (F15).** ED3's operator decision stands: a signed document sometimes
    has to reach a personal address or a lawyer. What changed is around it —
    a per-person cap (`EMPDOC_COPY_WINDOW_MAX`, ScriptCache, failing open so
    a cache outage cannot stop HR sending a document), managers limited to
    people who are managers today, and a sentence in the message saying the
    attachment was assembled on the sender's computer and that the
    certificate in the app is the record. Restricting the endpoint to
    company addresses was the alternative and was not taken. Building the
    copy on the server (so the bytes could be vouched for) is not possible
    here: Apps Script has no PDF library and the domain blocks Drive. The
    audit row's SHA-256 stays the tie between a sent file and its send.
  - **A dropped manager is named, not rerouted (F15).** F41 reroutes a
    NOTICE to the current manager because somebody must act on it. A copy of
    a signed document is not a task; sending it to a person the sender did
    not choose would be a disclosure. The preview says who was left out and
    why, and the sender can add an address.
  - **A body image must be a stored one (F44).** Refusing at issue was
    chosen over fetching and hashing a linked image at issue: the fetch
    would have to be repeated at every read to mean anything. A document
    that needs pictures is issued as a PDF, whose bytes are hashed.
  - **A review-only document has no Submit (F44).** Adding a "mark as read"
    record would be a new capability; the defect was a button that could
    only fail, so the button is withheld and the document is simply shown.
  - **pdf.js is fetched, checked and injected — not `integrity` on a script
    tag (F56).** SRI on a `<script src>` would verify one source and stop: a
    blocked CDN is the common failure here, and the two apps need a second
    source. Fetch-then-hash gives both properties with one code path, and
    the hashes are derived from the `pdfjs-dist` the repo already installs
    for its tests, so the pin can recompute them offline. The worker is
    loaded the same way and run on the page's thread (as HB4.1 chose).
    Bundling pdf.js into the project was rejected again: about 1.4 MB of
    minified source in every page load of both apps, for a feature most
    sessions never open.
  - **Ctrl/⌘+Enter in the Scratchpad (F64).** Plain Enter must keep making a
    new line, and Space must keep typing a space, in an editor, so the
    action takes a chord. State on the tick
    box rides CSS alternative text because the Scratchpad's sanitizer
    (INV-307) strips every attribute it does not list, ARIA included, and
    widening a sanitizer allowlist for this was not worth the risk.
  - **"Add box" centres and selects (F64).** A keyboard user cannot point at
    a place on a page; ED2's arrow keys already move and resize a selected
    box on the 1/8-inch grid, so the missing step was only creating one.
- <a id="c26-payor-lookups-say-what-they-searched"></a>**A payor lookup says which tables it searched, a table import writes what its preview showed, and the handbook's import tabs are written in place (cycle 26 Batch 5: F5, F6, F7, F8, F37, F38, F40)**
  - **Coverage rides the answer (F5).** The lookup is ONE search over every
    payor table, so "not found" is a claim about all of them. Rather than
    fail the whole lookup when one table is absent (four tables answering is
    better than none), the answer carries `coverage` — each configured table
    as searched, missing or empty, with the rows read and any left unread —
    and the client decides what may be said: a gap is named above the cards,
    and a no-match under a gap is "not yet plan not listed", with the TRY
    instruction withheld. Rejected: an error when any table is missing (the
    by-state and Manual Mobility tables are imported one at a time, so the
    lookup would be down for days), and a quiet "searched N of M" count (the
    rep needs the table's NAME to know whether it matters for this caller).
  - **The cross-table check stays bounded, and says when it stopped (F38).**
    Twelve reads per search is the cost ceiling on a rep-facing lookup; the
    card it did not reach carries `alsoUnchecked` and tells the rep to search
    the plan by its full name, which narrows the list until the check covers
    it. Raising the bound was rejected — it moves the silence, it does not
    remove it.
  - **An exclusion is what directly follows the word (F6).** The grammar is
    narrow on purpose: a state list after "except / other than / not in /
    Non-…" (a few lead-in words allowed before the first state — "plans in",
    "the state of"), ended by the first other word or the closing bracket.
    "except HMO plans TX" excludes nothing; "except TX plans in Ohio" excludes
    Texas. A name that excludes a state in some other phrasing ("excluding
    all Medicare products sold in TX") is NOT detected and ranks as an
    ordinary plan, its own words still on the card — the direction chosen,
    because the old over-reading labelled a state's own plan as excluding it
    and ranked it last.
  - **Green means the whole value is an accept (F7).** The colour is read as
    the answer, so the rule fails toward amber: anything written beside an
    accept is a condition the rep must read. "No auth required" is neutral
    rather than green — it says a requirement is absent, not that the plan
    is accepted. More cells are amber than before; that is the point.
  - **A write is bound to its preview by a fingerprint (F37).** The dry run
    and the write already share one parse, but they are two requests: a
    deploy between them can change the converter, and the page resends the
    file. The preview returns a SHA-256 over what WOULD be written (table,
    every converted cell, the note and key); the write must hand it back and
    is refused before anything is cleared if it differs. A page from before
    the deploy sends none and is told to reload — refusing is safer than a
    last-write-wins replace of a table every lookup reads. Rejected: storing
    the previewed grid server-side (state to expire, per admin, per table).
  - **After the replace, nothing reports the import as failed (F37).** The
    note and the audit row are separate caught steps on an `imported`
    answer; the admin sees what could not be finished and how to finish it
    (upload the same file again).
  - **One write, not clear-then-write (F40).** `sheetReplaceBody_` writes a
    block that covers the old extent — new rows, then blanks — in a single
    `setValues`, so there is no moment, and no failure, in which the tab is
    empty. Chosen over ADM-05's capture-and-restore because these tabs hold
    megabytes of base64: reading them back to keep a copy would double the
    import's reads for a case one write avoids.
- <a id="m1-adjusted-metrics"></a>**Adjusted figures sit BESIDE the actual ones: outbound calls from the CDR Report, intake calls by their timed forms, and % Answered never adjusted (M1, operator 2026-11-11)**
  The operator asked for "adjusted" numbers that credit the work the actual
  figures miss — outbound calls (mostly the bilingual reps' Spanish
  call-backs) and the long intake / order-creation calls — clearly marked.
  - **Outbound calls are read, not estimated.** call-data-reporting exports
    every outbound call into the CDR Report's `Outbound Calls` tab (one row
    per call). Team Tools reads it BY HEADER (Call Date / Agent Name /
    Connected / Talk Sec), bounded by the date column, agent names through
    the same Agent Alias Overrides as the DQE reader, so the outbound figure
    and the inbound one count the same person. A missing tab or column is
    named, a failed read is never cached, and a window past the export's
    newest day says "data through …" (whatever was placed — cycle 26 F35;
    and the read is stamped and shared since F24: see the Batch 10 entry).
  - **An intake call is measured by its form.** The DQE data has one row per
    rep per day, so no single call's length is known. The intake form times
    itself from the first input to the send and the seconds ride the intake
    call note as `completionSeconds` (the field the Call Notes timer already
    writes). Only 30 s to 2 h counts as a call; an untimed note still counts
    as an intake call.
  - **One rule, `metricsAdjusted_`:** handled calls = answered + connected
    outbound; talk = inbound talk + outbound talk; average talk excluding the
    timed intake calls, only while a call is left to average. Null when there
    is nothing to adjust, so an Adjusted line never repeats the actual one.
  - **% Answered is never adjusted** — it is the Department Dashboard's
    inbound standard, and the ⓘ says so.
  - **Where it shows:** My Stats (day and range) gets an Outbound calls row
    and an Adjusted panel with an ⓘ disclosure; Team Metrics gets the team
    panel and Outbound / Handled (adj.) / ATT excl. intake columns, each only
    when it has something to say, an unread figure as a dash and exported
    blank. Exact per-call intake matching (M2) is call-data-reporting's work.
- <a id="ac1-activity-levels"></a>**App activity has a LEVEL: the clicks and keystrokes in each 10-minute block, counted and never read, drawn in Day Edit and beside every rep in Team Punches (AC1, operator 2026-11-11)**
  The operator asked to see how active a rep was through the day, not only
  whether they were. The two gestures the presence ping already listens to are
  counted per 10-minute block: a pointerdown is a click, a keydown a keystroke
  (a held key once). Nothing about the key or the thing clicked is read.
  - **The counts ride the ping**, and a window whose rep has PAUSED for two
    minutes sends the rest through `recordActivityCounts`. That flush stamps
    no presence — it fires after the last gesture, so a stamp from it would
    read a rep who has stopped as active — and its row (Kind `counts`) is
    never a ping: never a first or last time, never a suggested punch. A
    failed send puts its counts back; what a window still holds when it
    closes is lost, and the card says so.
  - **The server keeps only what a person could have done** (`activityCountsClean_`):
    the client's clock is corrected by whole blocks from the `at` it sends,
    a block older than six hours (a laptop asleep overnight) or ahead of now
    is dropped, a block's entries are summed, a count past 5,000 is capped.
  - **One cell, never coerced:** "48c12k40" — letters between the numbers,
    so Sheets cannot read it as a number, a date or a time (g10, g144).
  - **A count belongs to the day of the block it names** — a send just after
    midnight carries the evening's last block — so the read slice runs six
    hours past the day's end, and the nightly condense files each block by
    its own day.
  - **A day with no counts is drawn as it always was** (on/off), never as a
    level of zero: everything condensed before AC1, and a day whose counts
    never arrived.
  - **Where it shows:** Day Edit draws bars per 10 minutes or per hour; the
    Team Punches day table gets an App activity column — every rep's hours
    on one shared range, from ONE read (`managerGetTeamActivity`), filled in
    place so the calendar keeps its focus. Both say it is this app only — a
    phone call or another program reads as idle — and context, not a score.
- <a id="pt4-manual-mobility-items"></a>**The Manual Mobility items sheet is a fifth payor table: its categories ride with its codes, its key is read from below the table, and its own words stay as written (PT4, operator 2026-11-10)**
  A different department's sheet for non-PMD items: a row per PAYOR (not per
  plan), item categories on row 1 over 55 codes, no network status, and its key
  written beneath the table ("MO --> Medicaid Only") beside the delivery
  locations.
  - **Categories are kept only when they cover every code column.**
    "Walker: E0143 & E0156" in the tab; `insCodeGroupSplit_` hands the reader
    the category and the code, the card groups its code grid under each item,
    and every join and comparison still reads the code alone. A heading that
    starts a column late (Medicare / MA's "Power Chair (K0816)") or stops at a
    non-code column would file codes under the wrong item, so a partial set is
    dropped and said — Medicaid and BCBS keep Scooter / Power Chair / Complex
    Rehab, Medicare / MA and UHC keep none.
  - **The key below the table** (`insPayorBelowKey_`) is found by its arrow
    cells and becomes the table's sheet key; it is never written into the
    cells — "Yes" stays "Yes", never "We can process (Yes)". The other cells of
    those rows (the delivery locations) join the standing note, after "Use the
    row for the patient's primary insurance" (A1's title, which is never a
    rule).
  - **Tidied, and listed:** multi-line cells read as one line; obvious
    misspellings ("Refferal", "faclity", "if patience asks", "SanMarcos");
    a person's exception by role ("Need Nikunj's Exception" → "Needs a
    supervisor exception", the operator); "BAV" → "billed as"; the mistyped
    E1930 → E1390 (`INS_CODE_HEADER_FIXES`, operator-confirmed only).
  - **A column naming two chairs joins as neither.** `insCodeHeaderClean_`
    leaves "K0006 w/ E1226 (K0007 billed as K0006)" unreadable as one code
    (another code of the same family), while "K0001 w/ E1226" joins as K0001.
  - **No network status, no pill:** the search ships `hasStatus` per table.
  - **The legend reads its words** — amber for a qualified Yes, delivery only,
    DFW / SA / Austin, OOP, MO, MO/OOP, priority referral (the referral's
    source — some facilities get exceptions), Texas only, waiver, MA plan only,
    on request, NPC/NRC (no previous claims; may process) and a supervisor
    exception; red for "NO (…)". Each is explained by its own term.
- <a id="pt3-payor-cross-checks"></a>**A plan answered differently by two payor tables says so on its card; the upload names a row filed under another state; the network status's misspellings are corrected and listed (PT3, operator 2026-11-10)**
  Checking the four exports against each other found the same plan with
  different answers on two sheets (about two dozen), rows filed under another
  state's block, and K0816 answered twice on the Medicare / MA sheet. The data
  is the department's to correct; the app makes each case visible rather than
  choosing.
  - **"Also on … — answer differs."** `searchInsurancePayors` keys each name
    (`insPayorNameKey_`: case and punctuation ignored) and, for every matched
    plan, reads the same plan's listings in the OTHER payor tables — at most
    `INS_PAYOR_ALSO_MAX` per search (INV-46). `insPayorCrossDiff_` compares
    by CODE token, so differently titled columns line up; a code either side
    leaves blank is no disagreement, and spacing and case are not differences.
    The card shows that table, its state, the codes and both answers. Tables
    that agree add nothing.
  - **A misfiled row is named, never moved.** `insPlanStatesNamed_` reads
    every state a name names — a full name anywhere (longest first, so West
    Virginia is not Virginia), DC however written, a code in parentheses, a
    bare code, a plan-code prefix ("AR-S001"). Codes that are also words or
    other terms (ME, OR, IN, PA = prior auth, MA = Medicare Advantage, LA = Los
    Angeles, PR = patient responsibility) are loose: they never accuse a row,
    and a row whose own state is one of them is not accused. The preview lists
    each row with its source row, its section and what its name says.
  - **Misspellings, not variants.** `insNetworkTidy_` corrects "Out-f-Network",
    "outof" and a word two letters from "network" or "benefits"; every other
    status, including "OON w/ PA" and "OONB", is written as it was. Each
    correction is listed with its count.
  - **The legend learns two operator meanings:** OONB is out-of-network
    benefits (amber), and "cannot service state" means we can't provide it in
    that state (red).
- <a id="pt2-payor-tables-by-state"></a>**Payor tables grouped by state carry each plan's State and insurer; the converter reads what the sheet's layout says and lists every reading (PT2, operator 2026-11-10)**
  The source sheet's UHC By State and BCBS tabs differ from Medicare / MA and
  Medicaid: plans sit under state sections (opened by a "<State> … if it's not
  listed below" row on UHC, or a state name in column A on BCBS, where the plan
  name is column B and column A otherwise names the insurer), the editors left
  row-fill under no title, and some rows are reminders with nothing recorded.
  - **Two more allowlisted payor tables** — `UhcPayors` ("UHC by state") and
    `BcbsPayors` ("BCBS / Anthem"), through the ONE converter, searched with the
    others as one ranking (PT1).
  - **State is derived, never asked for.** Three or more sections make a sheet
    sectioned, and every plan then carries its section's State; a "not listed
    below / unlisted / unless … below" row also covers the rows just above it
    that begin with the same state. A misspelt state ("Conneticut") is read
    within one letter (two for a long name) and the reading is LISTED; a
    two-letter code alone never opens a section. Rows before the first section
    read "Multi-state / other"; a plan whose own name says a different state
    keeps its section's state, and the preview lists it. A section with no plan
    kept is not named.
  - **What is dropped is said.** An untitled column with data is dropped and
    named with its cell count (the row-fill; the operator confirmed it is
    accidental); a name with nothing recorded is dropped as a reminder (the
    operator: these rows help the sheet's own users remember rules — the
    "if it's not listed below" ones are read as catch-alls instead); the note
    loses its "Added:" wrapper and BCBS's run-in "Plan Name" title.
  - **The search reads the plan, its State and its insurer together**, so a
    plan whose name never says its state is found by it. A card shows its state
    chip and insurer; a catch-all row says it covers any plan of its state the
    sheet does not list by name.
  - **The legend learns the operator's meanings:** SI is secondary insurance;
    PR/SI is SI/PR, and SI/PR is the Sales team's rule word for word; INN and
    "In Network" are in-network (and "Not in network" never is); a combined
    value ("L ( Up To 285) & SI/PR") must meet both.
- <a id="p1-the-pay-week-reminder"></a>**The pay-week reminder is one rule on the export's own periods, shown in the app all window and emailed once on the day (P1, operator 2026-11-05)**
  The operator: "a reminder notification to team members to check their
  timesheet and request edits if needed on pay weeks — on the Monday of the
  pay week; Indian employees are paid monthly and their payroll is finalized
  on the last day of the month."
  - **One rule, the export's periods.** `payWeekReminder_` takes the rep's pay
    cycle (`empPayCycle_`) and the org biweekly anchor — the same
    `biweeklyRangeFor_` period the ADP export and the close checklist use —
    so a reminder can never name a different period from the one payroll
    closes. Biweekly: the Monday of the period's final week. Monthly: the last
    Monday with at least four days left (that Monday and the last day
    counted) — the operator approved the worked examples Nov 23 and Dec 28.
    A weekend or company holiday moves it to the next workday, never past the
    period's end.
  - **In the app for the whole window, by email once.** A Needs-you item and
    a Time / PTO banner from the day to the end of the period; Done hides the
    item for that period in the browser (a convenience, so `umsPayWeekDone`,
    not a server record). The email goes at 9am Central on the day — one time
    for everyone, inside working hours (operator 2026-11-06, replacing the first
    build's 9am in each rep's own timezone) — from the hourly dispatcher, with
    no new trigger against the quota, behind a server toggle that is on by default because the operator asked
    for it, with a heartbeat, a delivery row per send and the outcome contract.
  - **Not done:** naming what to check (an open day, a pending request) — the
    close checklist already finds those for the manager, and repeating them
    to every rep is a second reader of the same data.
  - **Amended (cycle 26 F28): at or after the hour, once per person.** The
    job acted only in the hour that was exactly 9 am Central, with no record
    of having sent, so one missed run lost the period's reminder. It now
    sends at any hour from 9 am on, to whoever is not yet in that day's
    `PAY_WEEK_REMINDER_SENT` record; a failed send is retried each hour that
    day. Switched off, the job is `ok` (not `idle`), which clears a failure
    stamped before it was switched off.
- <a id="i1-intake-safeguards-and-address-check"></a>**Intake safeguards warn and never block; the address check asks Google Maps only when an admin turns it on (I1, operator 2026-11-05)**
  The operator: "intake safeguards, e.g. phone formatting 4691113333 →
  469-111-3333, with +1 handled … proceed with warnings, flexible formats, e.g.
  a Medicare ID with or without dashes or trailing spaces … validate the
  address with Google Maps."
  - **Read loosely, tidy on leaving, never refuse.** Each PMD and PAP field the
    map `INTAKE_FMT_FIELDS` names is read by a pure reader on `change` (phone,
    date, email, insurance, address, height, SSN); a value it can read is
    rewritten in one shape and saved to the draft, a value it cannot is left
    exactly as typed with an amber note under the field saying what looks off.
    A height is asked IN INCHES (operator 2026-11-06): the label is "Height
    (inches)" in both banks, so the email names the unit whatever was typed,
    and 5'4", 64 in or 64" become 64.
    A two-digit year is ACCEPTED (operator 2026-11-06, replacing the first
    build's ask) and written out so the rep sees the century: a date of birth
    takes 20yy only when that is not past this year, else 19yy; a discharge
    date 20yy. The insurance line is tidied ONLY when it is cleanly "Medicare"
    and a valid MBI; anything else is kept as typed and never warned — a line
    that says Medicare may carry an Advantage plan's own member ID, which is not
    wrong for failing the MBI shape. The map is checked against the
    English banks by a pin, so a renumbered question cannot silently move a
    reader onto the wrong field.
  - **One question before Preview.** The blank-recommended ask and the format
    list are ONE `uiConfirm` (Go back / Continue anyway): a second dialog in a
    row is the one a rep learns to click through. Continue anyway always
    previews — a warning is advice, and a rep with the patient on the phone
    knows things the reader does not.
  - **The address check is opt-in and fails closed.** The `intakeAddressCheck`
    toggle starts OFF and the client sends nothing unless it reads `true` from
    the loaded flags (the generic flag reader defaults to ON when no flags are
    loaded, which is the wrong default for sending patient data out). On, only
    the address line goes to Google's geocoder — no name, no audit row, no
    log — cached for six hours by a hash of the text, under a 24-hour cap.
    "Found", "partly matched" (an area, not a street), "not found" and "could
    not check" are four different answers; only a full match is offered, as a
    suggestion the rep takes with Use suggestion, and an answer that arrives after the rep changed the field is
    dropped. Whether Google Maps may see a patient's address under the BAA is
    the operator's call before turning it on.
  - **The SSN is shown** (operator 2026-11-06): the first build masked it on
    screen, but the rep reads it back to the caller, and it stays inside the
    Google Workspace environment it is sent within.
  - **Not done:** the PPD form (its controls are engine values, not free
    text).
- <a id="i2-intake-saved-drafts"></a>**Intake drafts are saved in the browser, several per form, for 24 hours — the autosave stays as crash protection (I2, operator 2026-11-05)**
  The operator: save-draft for intake forms, "drafts per browser only".
  - **Two kinds of draft, kept apart.** The existing autosave (`umsIntakeDrafts`)
    is one silent copy per form, there so a closed tab or a crash loses
    nothing. A saved draft (`umsIntakeSaved`) is the rep PARKING a form to take
    the next call: **Save draft** stores it under the patient line or name and
    clears the form; the **Drafts** list (every form's, newest first) opens one
    back into its own form. Folding the two together would have made every
    keystroke a "draft" in the list.
  - **The autosave's PHI rules apply unchanged.** A saved draft carries patient
    answers, so it is the signed-in rep's only (INT2-3 — the boot sweep drops
    another rep's and an expired one), it lives 24 hours from its last save,
    and a send removes the draft it came from. At most 20 per rep, and a 21st
    is refused rather than an old one dropped silently. Insurance card images
    are not kept — localStorage is small and the images are the largest PHI on
    the form — and Save draft says so before it clears them.
  - **Opening rides the amend prefill.** An opened draft is parked on
    `INTAKE_AMEND_PREFILL` with its `savedId`, so the form is entered blank in
    the draft's language (the autosave restore is skipped — it is another
    call's work) and then filled; the autosave then mirrors it. Opening over a
    form with unsaved answers asks first. Re-saving an opened draft updates it;
    Clear only detaches the form from it.
  - **Amended, cycle 26 (F1, F19, F72 — 2026-11-13).** Three things the
    first version left open. *The amendment was not a subject change:* the
    amend path replaced the answers and nothing else, so the previous
    patient's card images, card suggestion and saved-draft id stayed on the
    form (an AMENDED email with another patient's insurance cards). Everything
    beside the fields is now reset by one helper on every such path, and the
    amend flow asks first when the form holds work (g173, INV-419). *The
    saved-draft id was memory-only:* a reload left the draft in the list after
    its send, to be opened and sent again; the autosave carries it now, and
    re-opening the draft on the form asks once anything was typed since. *"24
    hours" was a promise the browser could not keep:* a draft is plain text at
    rest and is removed only when Team Tools is next open there, so the SSN is
    never written to a draft (memory for the session; a reload or a parked
    draft asks for it again), the sweep runs on a timer, and the note says what
    the 24 hours mean. Rejected: dropping the insurance IDs as well (the draft
    would be nearly useless for the form it parks), and encrypting the draft
    (the key would sit beside it).
  - **Not done:** drafts that follow the rep to another computer — the operator
    asked for the browser only, and a server copy would be PHI at rest in a
    new place.
- <a id="i3-insurance-cards-read-in-the-browser"></a>**Insurance cards are read in the browser by PaddleOCR — every file checksum-pinned — and what is read is offered, never filled (I3, operator 2026-11-06)**
  The operator: "pull insurance details automatically from uploaded photos …
  save those details in a draft rather than the images"; then, choosing the
  in-browser route ("B or C are most likely out due to BAA questions") and
  "the most accurate option available for this particular task".
  - **Nothing leaves the browser to be read.** Google Cloud Vision and a Claude
    vision call would each send a card — PHI — to a vendor; both were ruled out
    on BAA grounds. The reader runs on the rep's computer, and the module makes
    no server call at all (pinned).
  - **The reader was chosen by measurement.** A spike rendered four specimen
    cards (original Medicare, a commercial PPO, a Medicare Advantage HMO, a
    commercial table layout — fake data) in four conditions (clean; a phone
    shot with glare; rotated 5° with glare, shadow and blur; small and
    compressed) and read them with both candidates in Chromium: PaddleOCR
    (PP-OCRv4 on ONNX Runtime Web) recovered 88 of 88 text fields, Tesseract.js
    with its best English model 67. PaddleOCR first failed every rotated photo —
    it boxed text level — until each box was cut along its line's own angle;
    the parser then read 72 of 72 card fields end to end, and the reader's
    real output is a committed fixture the pins parse.
  - **On the page's thread, from checked bytes.** The Apps Script sandbox
    cannot start a worker from another origin (the HB4.1 pdf.js posture), so
    ONNX Runtime runs single-threaded on the page. Its script, its WebAssembly
    and loader, the two models and the dictionary (~30 MB, first press only —
    the browser keeps them) come from jsDelivr (unpkg when it cannot answer —
    FO-26-71) at pinned versions, and each is
    checked against a SHA-256 in the code before it is used: the runtime is
    injected from the checked bytes, the WebAssembly is handed over as checked
    bytes, and a file that does not match is refused. A failed load is not
    kept (g129) — the next press tries again — and the rep is told to type
    the details instead.
  - **Amended, cycle 26 (F20, F75 — 2026-11-13).** A read belongs to the
    patient whose images it was started on: its sequence is per FORM and its
    result paints only on that form while it is on screen, so a read that
    outlives a Clear, a send or a switch to the other account form offers
    nothing (it had offered the previous patient's member ID on a blank form).
    And a failed load says which failure — the network, a file that is not the
    pinned file, or the browser; only a checksum failure is reported to the
    error log, by file key, because that is the event the pinning exists for.
  - **Offered, corrected, then used.** The parser finds labels glued to their
    values ("RxPCNMEDDPRIME"), values printed under their labels, and a card
    photographed at an angle (rows are levelled by the lines' typical tilt); a
    value must look like its field or it is left blank — never a guess. An
    Advantage card's number is its plan's member ID, never an MBI. Each value
    sits in a box the rep can correct, beside the line it will make; Use as
    primary/secondary writes that line into the field (asking before
    replacing), where I1 tidies and checks it and the I2 draft keeps it — the
    image itself is never kept in a draft.
  - **"Check this one", never a percentage (I3a, operator 2026-11-06).** The
    recognizer's per-character probabilities are not odds — a digit can come
    back at 97% and be wrong — and a number on screen invites the trust that
    stops a rep comparing it with the card. So a value is MARKED when one of
    its OWN characters (never its label, a colon or a space; the payer on its
    letters and digits) is below `INTAKE_CARD_SURE`, 0.8. Measured on the
    spike's reads: every true misread sat under 0.35, and 2 of 80 correctly
    read values are marked. Editing the box clears the mark; the mark travels
    with its value through the front/back merge. (Since cycle 26 F21 that
    merge runs only WITHIN a card: the attached images are grouped into cards
    first, each its own suggestion, and since FV1 the rep can join two the
    grouping split — see [Batch 13](#c26-batch-13-intake-remainder) and
    [its follow-ons](#c26-fv-follow-ons).)
  - **"Not found" and "could not read" are different answers (g128, g142).**
    An empty box says "Not found on the card — type it"; each image is read on
    its own, so a broken one is named ("Could not read image 2 — what is shown
    comes from the others") and a lone broken one says to try a clearer photo;
    "could not be read in this browser" is kept for a reader that will not
    start; a read that finds nothing says so, with only Dismiss.
  - **No Rx numbers (operator 2026-11-06: "we do not use those").** The Rx
    BIN, PCN and group are not offered; their labels are still RECOGNISED (a
    `skip` label), because a label the parser did not know would let its value
    run into the group or member ID beside it.
  - **Not done:** names and dates on the card (not asked for), and the PPD
    form (no card images).
  - **Amended, 28post Batch C (2026-12-29).** Each card in a photo is now found,
    cut out and turned before it is read, the plan's own name is offered, and a
    card can also be used as the Medicare ID or not at all — see
    [28post Batch C](#p28-bc).
