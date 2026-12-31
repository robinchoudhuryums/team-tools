# Common Gotchas — full entries

Moved VERBATIM out of CLAUDE.md by Batch D2 (2026-09-14). Nothing was
rewritten: the section had grown to 2,124 lines, long enough that a reader
looking for "does this bite what I am about to change?" stops reading. CLAUDE.md
keeps the RULE, the TRIGGER and a pointer here, grouped by family and ordered by
how often a change hits it; this file keeps every word of the reasoning, the
incident that produced it, and the pin that holds it.

Order here is the ORIGINAL document order, so a `git log -L` on the old section
still reads straight. The index is CLAUDE.md's `## Common Gotchas`.

---


<a id="g00-cdr-duration-columns-must-use-getdisplayvalues"></a>

- **CDR duration columns MUST use `getDisplayValues()`.** The CDR
  Report spreadsheet has a timezone mismatch (spreadsheet TZ
  `America/Mexico_City` vs script TZ `America/Chicago`). Duration
  columns (TTT col I, ATT col J) get a phantom offset if read via
  `getValue()`. (`AvgAbdWait` col AG / `CsrAvgAbdWait` col AH are also
  duration columns but were removed from the `CDR` enum as unused — if
  you ever wire them in, they MUST use `getDisplayValues()` too.) `getCdrAgentMetrics_()` and `getCdrDailyBreakdown_()`
  both read the full range with `getDisplayValues()` and parse the
  H:MM:SS strings via `cdrParseHms_()`. Never use `getValue()` for
  these columns. Same gotcha exists in `call-data-reporting`'s
  `Data.gs` — see that repo's CLAUDE.md for the full explanation.

<a id="g01-dqe-has-one-row-per-agent-date"></a>

- **DQE has ONE row per (agent, date) — per-queue rep metrics do not exist
  (cycle-14 Phase 0).** Measured against the operator's live sheet, not
  assumed. Two consequences worth knowing before anyone re-opens this:
  (a) `answered`/`missed`/`% answered`/talk-time can never be broken down by
  queue, because the row carrying them is not queue-scoped; (b) **`CDR.QUEUE_EXT`
  (col 4) is NOT a queue key** — it holds comma-separated MEMBERSHIP lists
  (`103,108`, and `108,103` / `103,138,108` — the same sets in different
  orders), i.e. which extensions an agent covered that day. It is a dimension
  of the AGENT, not of the call, and anything reading it must treat it as an
  unordered set. Per-queue attribution exists only for TRANSFERS — see the
  Phase 1 Key Design Decision. The `A_Q_*` queue-aggregate rows
  `isCdrQueueSentinel_` skips are real but far too sparse to build a series on
  (8 queues / ~12 rows in a week).

<a id="g02-a-diagnostic-that-can-never-be-clean"></a>

- **A diagnostic that can never be clean is worse than none — the CDR
  name-match card (cycle 15).** Both roster↔CDR mismatch directions are
  PERMANENTLY non-empty on this deployment, so neither can drive a status
  card: `unmatchedAgents` lists every CDR agent not on our roster, but the CDR
  Report covers the WHOLE phone system (it is owned by `call-data-reporting`)
  while our roster is one team — **there is no department filter;
  `CONFIG.CDR_DEPARTMENT` is declared and read NOWHERE** (its only other
  mention was a `getCdrAgentMetrics_` doc comment claiming it filtered, now
  corrected). Reported 78 strangers in practice. The reverse list
  `rosterWithNoCdr` fails identically: the roster set is every NAMED employee
  row, so managers, admin staff, and anyone on PTO across the whole window are
  in it forever — swapping the tone to it just moves the always-amber problem.
  The **intersection** is the signal: a roster rep with no call data whose name
  resembles an unmatched CDR agent is one person spelled two ways, which means
  their calls are silently missing from every metric. `cdrLikelyNameMismatches_`
  (pure, Node-pinned) pairs them on **normalized-equal OR ≥2 shared name
  tokens** — two, not one, because a shared surname is a coincidence on any
  real roster; a nickname sharing only a surname ("Robert Smith" vs "Bob
  Smith") is a deliberate false NEGATIVE, since under-reporting is the safe
  direction for something that raises a warning. That set is normally EMPTY,
  so the card reaches green, and it names the exact `Agent Alias Overrides`
  row to add. **The general rule: before toning a health indicator off a
  count, ask what that count reads on a healthy production system — if the
  answer is not zero, it is reference detail, not a signal.**

  **A second instance, 2026-09-18 (Batch 7, F-33):** `cdrQueueInventory_` set
  its `truncated` flag from the SHEET's length rather than the WINDOW's, so on
  a DQE tab longer than `CDR_QUEUE_SCAN_MAX` the Phase 0 panel warned
  "possibly incomplete" on every run, for ever — including every run that had
  read every row the window asked for. Same shape, one level down: the flag was
  computed from something that is permanently true on a real deployment, so it
  carried no information and taught the reader to scroll past it. Span-bounding
  the read made the flag mean what it says.
  **AMENDED (cycle 23 ADM-08, 2026-10-01): a THIRD instance — the stored-formula
  scan.** It reported an UNSET no-fallback store (Employee Docs, QA) as "Could
  not open", so on a deployment without those features the scan could never read
  clean. A target may now carry a `configured()` predicate (`hrDocsConfigured_`,
  `qaStoreConfigured_`); an unset store is `notConfigured`, is not opened, and
  renders muted as "Not set up on this deployment". A SET store that will not
  open is still an error. Verify: the ADM-08 pin (server walk + panel).

  **A FOURTH instance (cycle 26 F2): the monthly accrual line.** The check
  for "the monthly PTO accrual credit ran this month" tested the run's
  `timestampMgr` for a `2026-11` prefix. `timestampMgr` is a DISPLAY string
  ("Nov 1, 6:02 PM"), so the test was false for every run there has ever
  been: from the 3rd to the end of every month the health dot was red and the
  daily failure email said the credit "has not run this month — the trigger
  may be missing", beside a credit that had been paid on the 1st. It trained
  the reader to ignore the dot, and it sent the operator checking whether
  September had been credited. Two earlier fixes to this same alarm (cycle 22
  A1, 25post) each corrected a different cause and neither could have made it
  clean. A run's record now carries its MONTH (`ym`, in the manager's
  timezone), built from the stored stamp by ONE builder
  (`automationRunRecord_`), and the check compares months; a stamp that cannot
  be read is "unknown", said as such. Verify: the F2 pin, driven through the
  real builder.

  **A FIFTH instance (cycle 26 F50): a plan nobody can finish.** A handbook
  training plan lists chapters, sections and quizzes. Its progress counted
  every item, and "missing" was decided only for a quiz, by whether a TITLE
  could be found — among archived quizzes too. So a plan that listed a quiz
  its author later archived showed "Take the quiz" (refused: "not in the
  handbook"), could never reach done = total, turned Overdue for good, sat in
  the manager's overdue tile, and — reminders on — emailed its reader every
  day. A section an import removed did the same through "I've read this".
  `hbItemMissing_` decides for every kind (a quiz that cannot be TAKEN now; a
  chapter or section not published); a missing item is shown and said, and
  is not in the total, the done count or the overdue test. A plan with
  nothing left is "Nothing to do", never Overdue. Archiving a quiz answers
  with the live plans that still list it, and the author's plan card says
  how many items are gone. Verify: the F50 pin and DOM drive.

  **A SIXTH instance (Cycle 28 F35, 2026-12-14): work deferred, reported as
  work failed.** Since S2 the call-data read-ahead stops at
  `CDR_WARM_BUDGET_MS` and leaves the remaining Stats windows for the next
  hour's run. It pushed the windows it left onto the same list as the reads
  that failed, so any run that hit its budget ended `partial`, stamped
  `AUTOMATION_LAST_ERRORS` and sat on the health dot — every hour of a busy
  morning, for a job doing exactly what it was built to do. Windows left are
  counted apart; a run where nothing failed ends `idle` (an earlier failure
  is neither cleared nor repeated) and does not keep its marker, so the next
  run reads the rest. A read that did fail is still `partial`, with the
  count of windows left beside it. What this gives up: a read-ahead that
  never finishes is now quiet (FO-28-17). Verify: "Cycle 28 F35" (INV-502).

<a id="g03-roster-inclusion-goes-through-emprosteremail-row-the"></a>

- **Roster INCLUSION goes through `empRosterEmail_(row)` — the one predicate
  (cycle-15 F3).** Offboarding here means clearing the email while KEEPING the
  name, so a name-only row is not a person to count. FOURTEEN walks each decided
  that for themselves and did not agree: NINE tested raw truthiness
  (`if (!rows[i][EMP.EMAIL]) continue;`), THREE trimmed, and TWO tested nothing.
  A WHITESPACE-ONLY email cell therefore made the first two groups DISAGREE —
  the identical shape column L had before `cnEnrolledSheetId_` (INV-167), on a
  second column. The un-guarded pair mattered unequally: `getTeamMetrics` ACTS
  on it (its gate is `if (cdr || noteCount > 0 || …)`, and an offboarded name
  still matching DQE history satisfies it, so a departed employee got a full row
  in the manager's team table AND their volume flowed into `teamTotals`), while
  `getPunctualityReport` was harmless only by coincidence downstream
  (`if (!dates.length) return` drops a rep with no punches). The predicate
  returns the TRIMMED email or `''`, so it can only NARROW the nine raw call
  sites — the correct direction, matching INV-167's resolution. It is NOT an
  authorization check; `getEmployeeInfo_` still identifies the caller. Pinned by
  the F3 tripwire, which bans the raw guard shape ANYWHERE in the server source (derived,
  not a hand list — INV-179) rather than enumerating today's fourteen walks.
  **Cycle 25 E2 (F19, operator 2026-10-15): a PAYROLL walk is the one exception,
  and it has a predicate of its own.** The ADP export selects punches by employee
  ID, so an offboarded rep's last period ships — but every walk that could have
  flagged their open days skipped them by this predicate, and no Day Edit entry
  point listed them. `payrollSubjectId_(row)` (the trimmed ID) walks payroll
  subjects; `empRosterEmail_` still says who is CURRENT, as an `offboarded`
  label. Only the two close-out walks use it — the open-punch check and the
  pay-period close checklist — and a pin holds that list.


**Who a holiday credits is one rule (Cycle 27 A1, 2026-12-11).** The payroll walks see offboarded reps by id (`payrollSubjectId_`), so each surface that credits a company holiday also had to decide whether a leaver is credited. The export's holiday list left out a leaver with no EndDate ("when they left is not known"); the pay-period close card credited every one of them — every rep offboarded before EndDate existed carried Thanksgiving hours on November's card. `payHolidayCovers_(bounds, offboarded, date)` is now the one rule (inside the roster dates; off the roster only up to an EndDate), asked by the export list, the close card, the pay statement and Team Punches; `empDatesCover_` is asked only through it (a derived pin), and the close card names a leaver with no date who worked in a crediting period rather than crediting or hiding them (INV-530).

**When a holiday credits is one rule too (Cycle 28 F39, 2026-12-11).** The pay statement and the close card credit a company holiday only once the day has come ("up to today"); the export's holiday list credited every holiday inside its range. A manual export of a period that holds Christmas, run before it, listed eight hours a rep to enter in ADP for a day that had not happened — and, for anyone who then left before it, hours never owed. `exportHolidayCredits_` now takes the managers' today and returns `{credits, later}` (`exportHolidaySplit_`); `generateExportSheet_` and `exportAdpRange` pass the later ones on, and the dialog says "Not credited yet — the day has not come: …. Export again after it for its hours." "Today" is the managers' day (`CONFIG.MANAGER_TIMEZONE`), the pay statement's rule. RULE: when two surfaces show one credit, WHO and WHEN are both asked of one rule. Verify: the pure pin "Cycle 28 F39" (the export itself driven, the managers' timezone asked for) + the P2 export DOM drive (INV-524, INV-530).

**One more walk that did not ask (Cycle 28 F13, 2026-12-14).** `managerGetUnresolvedActionCount` skipped a roster row only when it had no Sheet id. Offboarding clears the email and KEEPS the Sheet id, so a leaver's open action flags were counted on the Team Notes badge and the Admin KPI for ever — beside a list that left them out (FO-26-44), so the badge could say more than the list held. The walk asks `empRosterEmail_` now, and an offboarded rep's Sheet is not opened. Verify: the pure pin "Cycle 28 F13" (INV-183).

<a id="g04-a-declared-but-unread-config-key-enum"></a>

- **A declared-but-unread CONFIG key / enum member is a defect, not clutter
  (cycle-15 F1/F2).** The next reader assumes it is wired. Removed:
  `CDR_DEPARTMENT` (whose `getCdrAgentMetrics_` doc comment CLAIMED it filtered
  the read — it never did; there is no department filter, which is why the CDR
  name-match diagnostic is permanently non-empty), `TRAINING_DIGEST_WEEKDAY` /
  `REVIEW_DIGEST_WEEKDAY` (the weekly-digest trigger hardcodes
  `ScriptApp.WeekDay.FRIDAY`, so editing these was a SILENT no-op for an
  operator trying to move the digest), and `CALL_NOTES.SUBFORM_COL_JSON` (a
  toggle that never existed). `EOD_WARNING_WINDOW_MINUTES` is deliberately
  retained and is now marked `DEAD` at its declaration — the allowlist entry in
  the F1 tripwire REQUIRES that marker, so "retained on purpose" and "forgotten"
  stay distinguishable. Same class in the enums: `CDR.QUEUE_EXT` was read by
  cycle-14 Phase 0 yet stayed dead because the read used bare positional
  offsets — now DERIVED from the enum, so the read follows a column move
  instead of silently reading its neighbour. **Col 4 remains the one CDR column
  absent from `CDR_EXPECTED_HEADERS`, deliberately and temporarily:** that
  validator substring-matches, so an entry whose text is not in the real header
  raises a FALSE "Column drift" warning and flips the CDR health card amber —
  the same always-wrong-signal class this cycle removed. The real col-4 header
  text in the `call-data-reporting`-owned sheet has never been recorded, and
  guessing it is worse than the gap. **Operator: read the col-4 header off the
  DQE tab and add `4: '<that text>',`** — a one-line close. Exposure meanwhile
  is small (an INSERT at col 4 shifts 5..10 and IS caught; only an in-place
  repurpose slips through, into a manual diagnostic rather than a metric).
  Pinned by the F1 tripwire (every CONFIG key has a reader, allowlist must
  self-declare).

  **AMENDED (cycle 26 F35): `sortable: true` is a declaration too.** The Team
  table's Intake column (Batch 6, 2026-08-25) was marked sortable, and
  `mSortReps_` had no `intakeNotes` case — its `default` returns 0, so every
  row compared equal. The header drew ▼ and `aria-sort="descending"`, the
  rows stayed in the server's name order, and Copy table exported that order
  as the sorted one. The three M1 columns got cases two months later; this
  one was never noticed because nothing fails. The pin derives the sortable
  keys from the column definitions and requires a case for each.

  **AMENDED (Cycle 28 F30, 2026-12-14): a flag key nothing declares.** The
  mirror image of a declared key nobody reads: `getFlag_('managerBrief')` in
  `getMyNotifyPrefs`. The registry's key is `managerDailyBrief`;
  `managerBrief` is the brief's EMAIL TYPE and its heartbeat key, so the
  literal looked right in review. `getFlag_` answers falsy for an unknown
  key, so the settings note it gated was simply never drawn — no error, no
  failing test, for the life of the feature. The seams audit of 2026-12-11
  named it (SF-2); the pin now derives every `getFlag_('…')` literal in the
  server source and requires each to be a `FEATURE_FLAGS` key (INV-528).

<a id="g05-cdr-enrichment-in-managergetshiftstats-is-best-effort"></a>

- **CDR enrichment in `managerGetShiftStats` is best-effort.**
  The CDR overlay that adds `cdr` and `noteCoverage` fields to each
  rep's shift-stats card is wrapped in a try/catch. If the CDR
  spreadsheet is unreachable (missing `CDR_SS_ID` Script Property,
  deployer account lost access, etc.) the existing call-notes stats
  still return normally — the `cdr` field is simply absent. Client
  rendering checks `r.cdr` before showing CDR rows.
  **AMENDED (cycle 23 TC2-2, 2026-10-01): best-effort, and it SAYS so.** The
  overlay read `getCdrAgentMetrics_` bare, so a read that failed BESIDE an empty
  agents map (`meta.error`, the M7 class) rendered every call column as "—" — a
  shift with no calls — and the client cached that round as its instant paint.
  It now reads through `cdrAgentsOrThrow_`; the catch nulls every rep's `cdr` and
  `noteCoverage` (a half-enriched list is never partly right) and ships
  `cdrUnavailable`, which the client renders as a notice above the table and
  never caches. Verify: the TC2-2 pin.

<a id="g06-secrets-via-script-properties-not-config"></a>

- **Secrets via Script Properties, not CONFIG.** `getAdpSS_()`,
  `getCdrSS_()`, `getManagerEmails_()`, `getDepartmentEmails_()`, and
  `getStateTaxRates_()` read `ADP_SS_ID`, `CDR_SS_ID`,
  `MANAGER_EMAILS`, `CN_DEPARTMENT_EMAILS`, and
  `CN_STATE_TAX_RATES` from Script
  Properties first, falling back to the CONFIG placeholders.
  Set the real values once in Apps Script editor → Project Settings
  → Script Properties (or use the Admin tab for dept/rate config);
  clasp pull/push leaves Script Properties untouched, so the
  committed server source never has to be scrubbed.
  Projects that haven't migrated can still set CONFIG values directly,
  but then every clasp pull will pull real values and require a scrub
  before commit.

<a id="g07-script-properties-are-capped-9kb-per-value"></a>

- **Script Properties are CAPPED — ~9KB per value, 500KB per store — and the
  advertised entry caps were never the binding constraint (Batch Q, 2026-09-11).**
  `saveEmailTemplates` admits 50 templates × 4000 chars, i.e. ~200KB into a slot
  that holds ~9KB; `saveQaScorecardCriteria`, `saveBreakSchedules`,
  `saveUpdateSuggestions` and ten more are the same shape. A `setProperty` past the
  cap throws, and every one of those endpoints writes its `AdminConfigChange` audit
  row BEFORE the save returns — so the operator saw an opaque platform error with an
  audit row claiming the change landed. **`propSetBounded_(key, value, opts)` is the
  ONE writer for every JSON-blob property**, and the split is deliberate: the 14
  OPERATOR-edited blobs **REFUSE by name with nothing written** (the error names the
  key, the byte size, the cap and what to shorten — there is a person to tell, so
  telling them beats guessing what to drop), while the 6 AUTO-MANAGED blobs
  **DEGRADE** through a caller-supplied shrinker (`propShrinkDropOldest_` for the
  stamp maps, `propShrinkStripFields_` for the self-test result, two custom ones) —
  nobody is watching a heartbeat write, so refusing would just lose it. **Size is
  measured in BYTES via `utf8Len_`, never `.length`:** a JS string length counts
  UTF-16 units, so it under-counts every non-ASCII character (an emoji in a template
  is 4 bytes, not 2). Three rules for anything new: (a) a blob write goes through the
  helper — the Q-1 pin is DERIVED, so a bare `setProperty` of a known blob key fails
  CI; (b) a SCALAR write (a day count, a dollar cap, a model key, a folder id, a
  generation counter) may stay on `setProperty` but must be allowlisted BY NAME with
  a reason; (c) a degrade that cannot shrink **deletes the property and logs why**
  rather than leaving a stale value — every degrade target is a cache or heartbeat
  that regenerates, and "no heartbeat recorded yet" is honest where a frozen old
  stamp is not. `propShrinkDropOldest_` drops oldest-first UNTIL IT FITS rather than
  one entry per call, because a caller's retry loop is a safety net and a large map
  would exhaust it and clear the property. See INV-201.
  **A third cap is the PAGE, not the store (operator 2026-11-02).** The Apps
  Script editor's Script Properties page is where the operator sets ids, gate
  lists and secrets, and it stopped letting them add or edit one long before
  the store was full: a key PER REP (`PTO_ACCRUAL_LEDGER_<empId>`) and a key PER
  JOB (`AUTOMATION_RUN_<action>`) had filled the list. A family of keys that
  grows with the roster or the job list does not belong in Script Properties:
  a per-entity record goes in a tab (the PtoAccrualLedger tab), and a small
  fixed family goes in ONE bounded blob (`AUTOMATION_RUNS`). Both moved; the
  owner's `moveLedgersOutOfScriptProperties()` takes the old keys off the page
  once each copy reads back. A property you must set past the page's limit can
  be set from a one-line editor function
  (`PropertiesService.getScriptProperties().setProperty(k, v)`).

  **AMENDED (cycle 26 F54): a ledger that grows with the audience.** The
  handbook's reminders kept `{email: day}` for every reader still overdue in
  ONE property, written once after the whole loop. About two hundred
  addresses fill a value: the write then failed with a warning in a log, and
  any second run that day emailed everyone again; a run cut off part-way had
  recorded nobody. The list is today's addresses only now, split into pieces
  of whole addresses (`HANDBOOK_REMINDERS_LAST` is `{day, pieces}`; the
  pieces are `…_1`, `…_2` — a fixed few, not a key per reader), written every
  25 emails and at the end, pieces before the head. A list too long to keep
  is said in the run's outcome. The older shape is still read. Verify: the
  F54 helper pin (600 readers, a 9 KB property).

<a id="g08-a-test-function-defined-twice-silently-wins"></a>

- **A test function defined TWICE silently wins, and the registration count stays
  right (Batch S, 2026-09-11).** `Tests.js` is one file of top-level `function
  test_X()` declarations; a second declaration of the same name HOISTS OVER the
  first, so both registrations run the later body, the earlier test's assertions
  never execute, and the summary still reports the full count — the failure is
  invisible in every direction a reader looks. It fired: #239 added
  `test_triggerGate_weeklyDigests_nonManagerThrows` for the `runWeeklyDigests`
  DISPATCHER beside the existing one for `sendCallNotesWeeklyDigests`, so that
  digest's own gate went unverified while the suite read a clean 315. The dispatcher
  test is `test_triggerGate_runWeeklyDigests_nonManagerThrows` now, and the S1/S4
  pin fails CI on ANY test function defined twice — the net, not the rename.

<a id="g09-sheets-coerces-true-false-strings-to-native"></a>

- **Sheets coerces `'TRUE'`/`'FALSE'` strings to native booleans.** On
  write, `setValue('FALSE')` stores boolean `false`; on read,
  `getValues()` returns the boolean. Naive `String(value || '').trim()`
  then short-circuits `false` to `''` and downstream `=== 'false'`
  checks miss — `ptoEnabled` defaulted to TRUE for contractors marked
  FALSE until this was fixed. Always handle null/undefined/`''`
  explicitly before stringifying any TRUE/FALSE column.

<a id="g10-sheets-auto-coerces-hh-mm-ss-strings"></a>

- **Sheets auto-coerces `HH:mm:ss` strings to Date objects.** On
  read, `row[ADP.TIME]` may come back as a JavaScript Date —
  `String(date)` produces `"Sat Dec 30 1899 ..."` and breaks all
  downstream display logic. Always read times through
  `normalizeTime_()`, which detects Dates and re-formats them via
  the spreadsheet's timezone.

<a id="g11-auditlog-timestamp-cells-coerce-to-dates-too"></a>

- **AuditLog timestamp cells coerce to Dates too — read via
  `normalizeAuditTs_()`.** `writeAuditLog_` appends a
  `yyyy-MM-dd HH:mm:ss` string (CONFIG.TIMEZONE wall time) that Sheets
  coerces to a datetime; `String(cell)` yields `"Tue Jun 10 2026 ..."`,
  which silently fails every `substring(0,10)` date filter and
  `convertAuditTs_` parse. The compliance audit panel returned ZERO rows
  in this state until the first full `runAllTests` exposed it.
  `getManagerDashboard` (recent audits), `cnReadCallNoteAuditRows_`, and
  `getAutomationHealth` all route through `normalizeAuditTs_` now —
  any new AuditLog timestamp read must too. **And until the
  2026-09-18 seams batch, nothing enforced that.** The global scan that bans a
  raw coerced-AUDIT read covered `PUNCH_DATE`, `PUNCH_TIME` and `IS_ADJUSTMENT`
  — the three columns the cycle-7/8 rounds added as they were found — and NOT
  `AUDIT.TS`, the column this entry is named for. A raw `r[AUDIT.TS]`, and a raw
  `r[AUDIT.TS] === y` comparison, both passed CI; bite-checked. No live defect
  (all five reads already routed through the helper), but the net could not have
  said so. It covers TS now, and a derived companion requires every column a
  recovery helper touches to be in the scanned set, so the next column cannot be
  guarded in code and unguarded in the net. **The AuditLog's OTHER coerced
  columns bit the same way (cycle 7 M-3/M-4):** the `PunchTime` cell (col 7,
  written `HH:mm:ss`) coerces to a time-of-day Date — read it via
  `normalizeTime_` (a raw `String()` rendered a constant "12:00 AM" in the
  manager Recent Activity feed) — and `IsAdjustment` (col 8, written
  `'TRUE'`/`'FALSE'`) coerces to a native boolean, so `String(x) === 'TRUE'`
  is always false (compare case-insensitively; the ADJ badge + adjustment
  reason never rendered until fixed). **The `PunchDate` cell (col 5, written
  `yyyy-MM-dd`) coerces to a Date the SAME way (F cycle-8):**
  `cnReadCallNoteAuditRows_` read it raw into `dateLocal`, so the compliance-panel
  "View note" deep-link handed a `"Wed Jul 15 2026 …"` string to
  `managerGetCallNotes` (whose `^\d{4}-\d{2}-\d{2}$` guard rejects it) → the
  drill-through silently died while the panel looked fine (the visible timestamp
  uses the correctly-normalized `timestampMgr`). Now read via `normalizeDate_`,
  matching `getManagerDashboard`'s col-5 read; pinned by a `dateLocal`-shape
  assertion in `test_auditPanel_searchAndHistory`. **Batch 3 (cycle-8) gave the
  AuditLog the named `AUDIT` column enum it lacked plus a single typed reader
  `auditRowObj_(row)` — the ONE coercion-recovery point (TS / PunchDate /
  PunchTime / IsAdjustment recovered once via the normalize helpers). All four
  AuditLog readers now route through `AUDIT.*` (the two coerced-column readers,
  `getManagerDashboard` + `cnReadCallNoteAuditRows_`, via `auditRowObj_`; the two
  non-coerced ones, `computeAutomationHealth_` + `adminSheetView`, via `AUDIT.*`
  for TS/action/name/notes). A GLOBAL Node tripwire (the INV-142 pattern) now
  fails CI on ANY raw read of a coerced `AUDIT` column outside `auditRowObj_` —
  the F1-catching net the old per-function M-3/M-4 tripwire (replaced) couldn't
  provide. NEW AuditLog reads must go through `auditRowObj_`, never a bare index
  (`auditData[i][5]`) — the bare-index style was the root cause F1 exposed.** The
  SAME class applies to
  every other `yyyy-MM-dd HH:mm:ss` column in the ADP spreadsheet:
  `TO.SUBMITTED_AT` (a raw `String()` read flattened the manager
  pending-trend sparkline to zero since it shipped, and it doubles as
  the row-match key for `updateTimeOffStatus` / `cancelTimeOffRequest` —
  BOTH the key-producing reads and the matchers normalize identically)
  and `PAR.SUBMITTED_AT` (sort/display). A Node tripwire fails CI on any
  raw `String(rows[i][TO|PAR.SUBMITTED_AT])` read in the server source / `Tests.js`.

<a id="g12-cn-coercion-recovery-formats-in-the-host"></a>

- **CN coercion recovery formats in the HOST sheet's own tz — a drifted
  per-rep sheet tz no longer breaks note reads (Part A, operator
  2026-08-27).** A coercing sheet interprets stored digits in ITS OWN tz, so
  recovery must format in that SAME tz or the digits shift by the tz delta.
  This bit LIVE twice at once: the operator's per-rep sheet (tz
  America/Chicago) coerced a `…T14:16` timestamp to 14:16 Chicago, and the
  old recovery in the ADP tz (Asia/Kolkata) displayed it as **1:46 AM the
  next day**; a PH rep's `DateLocal` (midnight Asia/Manila) recovered in IST
  as **21:30 the previous day**, so their just-logged note vanished from the
  rolling stack and surfaced under yesterday in History. (The first diagnosis
  — a blank roster Timezone cell — was FALSIFIED by the operator checking
  column H; the write side was always correct, the stored strings were never
  wrong, only the read-side recovery tz was.) Now: `getCallNotesSheet_` (the
  single per-rep opener, INV-167 boundary) memos the host sheet's tz per
  execution (`cnHostTz_`, degrading to the ADP tz on a failed read — the
  pre-fix behavior, never worse); `cnTimestampString_` and the new
  `cnDateLocalString_` (the CN twin of `normalizeDate_`, swapped in at all
  26 CN-region `CN.DATE_LOCAL` sites) format in it. Round-trip holds BY
  CONSTRUCTION for any sheet tz — a no-op on pinned sheets, and it
  retroactively corrects the DISPLAY of every historical note on a drifted
  one. "Last-opened wins" is safe: every cross-rep walk converts rows INLINE
  within its own rep's iteration (verified). `provisionCallNotesSheet` /
  `setupTestEnvironment` still pin new sheets to the ADP tz (defense in
  depth — non-CN consumers like `parseRetentionDateMs_`'s purge windows
  still assume it, an accepted off-by-hours on day-granularity windows).
  Pinned by PTA-1/2/3 (both symptoms driven against a real Intl oracle +
  a derived ban on `normalizeDate_` over `CN.DATE_LOCAL`).

<a id="g13-sheet-locale-not-just-timezone-can-coerce"></a>

- **Sheet LOCALE (not just timezone) can coerce stored ISO-T strings to
  Dates — and `SpreadsheetApp.create()` inherits the SCRIPT tz + deployer
  locale.** Two sides of one class (cycle 7 H-2/M-14): (a) some locales
  coerce the `yyyy-MM-dd'T'HH:mm:ss` form on read (the reason
  `formTokenCellMs_` exists) — the CN `Timestamp` column now routes through
  `cnTimestampString_` (recovers a coerced Date back to the as-written
  T-form digits **in the HOST sheet's own tz** — Part A 2026-08-27, see the
  host-tz gotcha above; raw `String()` silently broke sorting/shift-span/EOD
  displays and FAIL-OPENED the 5-min delete window); Storage Health surfaces
  each store's locale with a warn pill when it differs from the ADP sheet's.
  (b) `createPinnedSpreadsheet_(name)` is the ONLY sanctioned way to create
  a spreadsheet — it pins BOTH tz and locale to the ADP sheet's (a bare
  `SpreadsheetApp.create()` inherits the script tz `America/Chicago`, which
  shifted raw coerced Date/time cells copied into the ADP payroll export).
  A Node tripwire fails CI on any bare `SpreadsheetApp.create(` outside the
  factory and pins the factory's tz+locale calls + the three call sites
  (export, CN export, provisioning).

<a id="g14-timesheet-rows-are-in-append-order-not"></a>

- **Timesheet rows are in APPEND order, not time order.** A same-day
  back-fill (approved adjustment request, manager Day Edit add,
  employee immediate-adjust) appends its row AFTER later punches, so
  raw sheet order scrambles any "last punch wins" / state-machine
  consumer — live status read "On Lunch" after a rep had clocked out
  until this was fixed. `getTodayPunches_` and `getManagerDashboard`'s
  per-emp collector now sort chronologically at the source (normalized
  `HH:mm:ss` strings, lexicographic = chronological); `getTeammateStatus`
  max-time-selects. Any NEW consumer of same-day punch rows must sort
  by time (or reuse `getTodayPunches_`) — never derive order from raw
  row position. Pinned by `test_getTodayPunches_sortsOutOfOrderBackfill`.

<a id="g15-the-live-punch-path-enforces-the-client"></a>

- **The live punch path enforces the client's own state machine; Day Edit
  reconciles duplicates (cycle-10 M-1).** `recordPunchCore_`'s live (non-adjust)
  path (the guarded body behind the public `recordPunch` wrapper since
  2026-08-17 — the wrapper attaches a fresh `state` AFTER the lock releases so
  a punch confirms in ONE round trip) validates the punch type against `getNextActions_(todayPunches)` —
  the SAME function the client renders its buttons from — so a STALE window
  (second browser / pinned pop-out that missed a punch made elsewhere, or a
  direct RPC) can no longer append a duplicate ClockIn/ClockOut or an
  out-of-sequence lunch punch. A fresh client is never rejected; multi-lunch
  stays legal (LunchOut is re-offered after LunchIn); adjustments bypass (their
  own window/format guards apply); the guard runs AFTER the min-interval check
  so rapid-fire keeps its friendlier error. For rows that predate the guard:
  `findExistingPunch_` returns the LAST matching row (agreeing with
  `managerSaveDay`'s snapshot — first-match updates used to land on a
  different row than the one displayed), and `managerSaveDay` snapshots ALL
  rows per type — a blank slot deletes EVERY row of that type, a kept slot
  collapses extras to the displayed (last) row with `duplicate collapsed`
  audit rows (the S7 full-day-reconcile contract; note this also collapses a
  legitimate multi-lunch day to the 4 displayed slots — the modal can only
  express one pair). RELATED DECISION (C3, retracted finding): `calcHours_`'s
  overnight wrap (`out < in` → +24h; STRICT since Batch 1, 2026-09-17 — an
  EQUAL minute pair is zero hours, see g127) is DELIBERATE, pinned by
  `test_calcHours_overnight` — it trades mis-keyed AM/PM pairs rendering as
  long days for same-date overnight pairs computing correctly; don't "fix"
  one direction without an operator decision. Pinned by
  `test_recordPunch_liveSequenceGuard` +
  `test_managerSaveDay_collapsesDuplicateRows` + the M-1 Node pins.
  **AMENDED (cycle 22 T1 + follow-on F5, 2026-09-23): the reconcile is only
  as lossless as its INPUT, and the break list must carry every break stamp
  on the day.** The save treats the submitted list AS the day, so a stamp
  the prefill never showed was deleted. Two shapes were missing. The OPEN
  break: a rep on lunch has a LunchOut with no return, and `breaks` shipped
  pairs only. A manager fixing a mistyped clock-in therefore deleted the
  leave, the rep flipped to "clocked in", their LunchIn was refused, and the
  lunch was paid. The day now ships `openBreak` (`breakOpenLeave_`), rendered
  as the trailing half row the parser accepts. The STRAYS: unpaired stamps
  that are not the open break, which is damage the punch flow cannot make.
  The day now ships `strayBreaks` (`breakStrays_`). Day Edit renders each as
  a FLAGGED half row placed before the open break, and the save refuses until
  the manager completes the row or removes it on purpose. Verify: the T1 and
  F5 Node/DOM pins, `test_managerSaveDay_openBreakRoundTrips` and
  `test_managerSaveDay_strayBreakRefused`.
  **AMENDED (cycle 23 TC-08, 2026-10-02): the sheet doctor's collapse keeps
  the stamp the hours COUNT.** It kept the last row APPENDED per (rep, date,
  type), and append order is not time order (g14) — so on a day with one leave
  and two returns it could delete the return the break was paired with and keep
  a stray, lengthening the unpaid break. `tsDoctorKeepIndex_` keeps the
  last-appended Clock In / Clock Out (the stamp `punchDayAdd_` pays — INV-155
  unchanged) and, for a break type, the stamp `breakPairs_` pairs or the open
  leave, so a collapse never changes paid hours; the detector ships the kept
  stamp and the card names it. Verify: the TC-08 drive (calcHours_ before and
  after the collapse).

  **AMENDED (cycle 26 DQ3, operator 2026-11-19): confirming an inferred time
  is not an edit.** A time saved from app activity kept its Inferred mark until
  somebody CHANGED it, so a manager who had checked a correct time had to
  nudge it by a minute to clear the mark. Day Edit now has "Confirm as is".
  Three rules keep it from becoming a way to launder a guess: (1) the button
  is offered only on a time the day was LOADED with as inferred — never one
  applied from the activity panel in the same open, which nobody has checked;
  (2) the save sends an explicit `slots.confirmed[type] === true`, and
  `managerConfirmPlan_` writes only when the day's shown row carries the
  Inferred mark and the slot still holds its HH:mm — a changed time is an
  ordinary edit, a row with no mark is nothing; (3) the time cell is never
  written: column J moves to `Confirmed (app activity)` and a `PunchConfirm`
  audit row names the manager. Range mode confirms nothing.

  **AMENDED (cycle 26 DS1, operator 2026-11-19): a rep may ask; only a
  manager confirms.** The operator's rule for a rep's own inferred time: the
  rep can "confirm" it, and that submits it for manager approval rather than
  applying it. So it is a REQUEST on the punch-adjustment queue with a third
  action, `confirm` (beside `resume` and the ordinary `set`), read in one
  place (`parAction_`). Filing writes one Pending row and nothing else. It is
  checked against the day twice — at submit and again at approval, because
  the day can change while it waits — by one pure rule,
  `confirmRequestTarget_`: the day's shown row of that clock type must still
  be Inferred at the requested HH:mm. A changed time, or a time that was
  never inferred, is refused with its reason and the request stays Pending
  for the manager to deny (g163: a writer that cannot tell refuses). A time a
  manager already confirmed in Day Edit is the one case that simply
  succeeds — the request's purpose is met, and denying it would tell the rep
  "denied" about a time that IS confirmed. Approval writes what the manager's
  own Confirm as is writes: column J, and a PunchConfirm audit row.

  **AMENDED (cycle 26 F61): a reminder's punch is for the punches it saw.**
  A reminder toast is sticky and carries the punch as a button. The click
  re-checked that the punch was ALLOWED — but Lunch out is allowed again
  once the rep is back from lunch (a second break is legal), so a lunch
  reminder left on screen through lunch recorded a second one. And "where
  the rep is" was this window's own copy: a lunch punched in the main window
  left the pop-out's reminder live. The button now carries a signature of
  the day's punches as offered (`remindPunchSig_` — the day, the count, the
  last punch); the click asks the server for the rep's state first and
  punches only when that signature is unchanged. A failed ask judges on what
  the window has.

**AMENDED (Cycle 28 F41, 2026-12-16): a column-J mark describes the row it was written for.** 26post R18 writes "Suggested lunch (none punched)" in column J on the two Lunch rows a manager saves from the offered suggestion, and only while the day still qualifies. Two later edits left the mark on rows it no longer described. (1) *A moved suggested lunch.* A manager who opened the day again and changed the lunch's time saved the manager's own lunch — but the update rewrote the time and type and left J, so the export's suggested-lunch list still named it. `managerSaveDay` now reads each lunch row's mark into its snapshot, and an update that rewrites a marked lunch row (`managerSugLunchRow_`, pure) clears the mark on BOTH lunch rows: one moved half is enough, the pair is no longer the suggestion. (2) *A resumed shift.* `resumeShiftForEmployee_` converts the Clock Out into a Lunch Out and rewrote its column K (Cycle 27 A2) but not J, so an Inferred or Confirmed mark that described the Clock Out stayed on a break — and an Inferred one put that break on the export's inferred list. It clears J beside K. A save that leaves the lunch alone keeps the mark. Verify: "Cycle 28 F41" (driven over a fake Timesheet; bitten) and the T3 resume pin's column-J record (bitten) (INV-587).

<a id="g16-cn-date-local-is-a-sheets-coerced"></a>

- **`CN.DATE_LOCAL` is a Sheets-coerced Date on read.** The
  `DateLocal` column is written as a `yyyy-MM-dd` string but Sheets
  coerces it to a Date object on read, so `String(row[CN.DATE_LOCAL])`
  produces a JS Date `toString` that never matches a `yyyy-MM-dd`
  comparison. Always read it via `cnDateLocalString_` (the host-tz CN twin
  of `normalizeDate_` since Part A 2026-08-27 — `normalizeDate_` formats in
  the ADP tz, which shifted a Manila-coerced midnight a day back). The
  Metrics module (`getMyMetrics` / `getTeamMetrics`) regressed on the raw
  read — note coverage silently reported 0 — fixed in cc58d53. Every
  CN-region `CN.DATE_LOCAL` read routes through `cnDateLocalString_`
  (a PTA-3 derived scan bans `normalizeDate_` over that column); ADP/TO/
  PAR/AUDIT date reads keep `normalizeDate_` — the ADP sheet is its own
  host.

  **The PTA-3 scan bans the wrong HELPER over this column; nothing banned a RAW
  read until the 2026-09-18 seams batch.** Those are different guards: PTA-3
  catches `normalizeDate_(row[CN.DATE_LOCAL])` (right shape, wrong timezone),
  while a bare `row[CN.DATE_LOCAL] === x` — the Date-versus-string compare that
  is always false, the original defect — went through both it and the INV-142
  global scan, which covered `CN.TIMESTAMP` and `CN.EMAILED_AT` and not this
  column. Bite-checked. It is the most recovery-guarded column in the codebase
  — fifteen sites route through `cnDateLocalString_`, more than every other
  column combined — which is the irony worth remembering: the column the code
  was most careful about was the one the net had never heard of.

<a id="g17-scriptlock-around-every-mutating-op"></a>

- **ScriptLock around every mutating op.** Every server function
  that writes to a sheet (`recordPunch`, `submitTimeOffRequest`,
  `updateTimeOffStatus`, `deletePunch`, `managerSaveDay`,
  `cancelTimeOffRequest`, `managerSubmitTimeOff`, `selfDeletePunch`)
  wraps its body in `LockService.getScriptLock().waitLock(15000)`
  and releases in `finally`. Skipping the lock causes interleaved
  approvals to double-deduct PTO balances.
  **A second lock for a stamp nested inside a job (cycle 22 A8, 2026-09-25).**
  A trigger handler's `catch` often runs while its own ScriptLock is still
  held, and re-acquiring then releasing that lock from a helper would release
  the JOB's lock early. So `stampAutomationError_` / `clearAutomationError_`
  serialise their read-modify-write of `AUTOMATION_LAST_ERRORS` on the USER
  lock (`withAutomationErrorLock_`, tryLock 3s, fail-open): every caller is a
  trigger running as the one installer, so the user lock serialises them all,
  and nothing else takes that lock inside a job. Verify: the A8 driven pin (the
  script lock is never touched; a contended lock still writes).
  **AMENDED (cycle 25 F62): what runs INSIDE the lock is every rep's wait.** A
  bulk approval dropped its per-employee Timesheet index after each resume or
  break write and re-read the whole tab for the next request, and a 31-day
  time-off range read its tab once per day. The adjust writers now keep the
  index current (`adjustIndexAppend_`, `adjustIndexRetype_`, the resume writing
  through it), and the range reads once (`timeOffActiveDates_`) and writes one
  block. Verify: the F62 drive. The time-off approval's dup-date check re-read
  the tab it already held; it reads those rows now (cycle 25 Batch 7 FU1).
  **AMENDED (cycle 25 F58, 2026-10-14): the caller is checked BEFORE the lock.**
  Seventy public endpoints took the one project ScriptLock and only then read
  `getEmployeeInfo_` and refused, so a caller with no access (a rep on a
  manager endpoint, a stranger) waited up to 15 seconds and then held the lock
  that every punch and note write needs. The gate now runs first. A roster read
  that throws is a transport failure, which these callers already handle
  because a `waitLock` timeout has always surfaced that way. A per-user lock
  (`kbRecordView`, `saveMyScratchpad`) is out of scope: it blocks nobody else.
  Verify: the F58 (cycle 25) pin — derived from every public function that
  takes the ScriptLock and reads the caller, and driven with no caller and a
  LockService that throws if touched.


  **Cycle 25 E1 (G3, 2026-10-15): the digest delivery log takes NO lock.**
  `logDigestDelivery_` runs from inside the digest jobs — a helper on a job's
  path never re-takes the script lock (A8) — and writes each row with an atomic
  `appendRow`; it never throws into the digest. Verify: the G3 rows pin (no
  lock, `appendRow(sheetSafeRow_(row))`, a store that will not open returns 0).

  **25post (operator 2026-10-16, the team rollout): a note save holds its
  REP's lease, not the project lock.** Every punch and every note save across
  the team queued on the one ScriptLock, though two reps' notes live in two
  different Sheets. Apps Script offers no lock per resource here — the web app
  runs as one user (so the user lock is one lock) and is bound to no document
  (so there is no document lock) — so the six note actions a rep makes all day
  (submit, edit, flag, resolve, delete, pin; since 28post Batch 4 a seventh,
  escalate) take a LEASE on their own Sheet:
  `CN_REP_LEASE_<sheetId>` = {token, until}, checked and set under the
  ScriptLock for milliseconds, held for the save, released in `finally` by
  token. **The rule that keeps it correct:** every function that holds the
  ScriptLock and opens a rep Sheet opens it through
  `getCallNotesSheetForWrite_`, which first waits out that rep's lease — the
  manager actions, the email senders, the form submit, the tag transforms and
  the nightly archive / purge / reconcile — because a lock holder's write
  through a HELPER (the purge's `purgeSheetRowsOlderThan_`) is invisible to a
  scan of its own body. A leased action never takes the ScriptLock as well. A
  killed save's lease expires after 60 seconds. Verify: the 25post lease pins
  (the derived writer net, driven acquire / release / wait).

  **AMENDED (cycle 26 F18): a save that replaces a stored map from a page's
  copy is a lost update.** The Admin page sends EVERY feature toggle it shows,
  and `saveFeatureFlags` replaced the stored map with them; the retention
  panel sends every window, and `saveRetentionConfig` wrote them all. So a
  page left open since morning put back whatever another admin had changed
  since — a flag turned off came back on, and a purge window set to 0 came
  back as 365 days: an irreversible PHI delete re-armed by someone who never
  touched it. Neither save took the lock. Both now take what the page LOADED
  as a second argument and write only the keys the caller changed
  (`adminSettingsMerge_`), onto what is stored NOW, inside the lock; a
  retention window someone else moved meanwhile refuses the save by name with
  its current value (a toggle has two values, so two admins who both flipped
  one have made the same change); a call with no baseline — a page from
  before the deploy — is refused with "reload". The other blob saves
  (department emails, templates, links, …) still replace whole maps; that is
  the scan's ST3, not this fix. Verify: the three F18 pins + the F18 DOM
  drive.

  **AMENDED (cycle 26 F44): work that changes nothing runs before the
  lock.** `issueDoc` took the project lock and THEN decoded the uploaded PDF
  (up to 4 MB of base64), hashed it, counted its pages and validated the
  payload; `createCoaching` did the same with a screenshot. None of that
  writes, and all of it is slow — every punch and note save in the building
  waited on it. The checks now run first; only the store and the append are
  inside the lock. (A refused caller is still refused before any of it —
  F58.) Verify: the F44 "heavy checks" pin, which reads each function's
  order.

  **AMENDED (cycle 26 F52): the caller before the person named.** The
  handbook's `hbConfirmPerson` took the lock, looked up the address it was
  given, and answered "That person has not chosen a manager" before it asked
  whether the CALLER could answer for anyone — so any signed-in reader could
  learn, address by address, who had picked a manager, and held the lock to
  be told. A caller who is neither an admin nor a manager is refused before
  the lock, and every non-admin refusal is one sentence whatever the reason;
  only an admin (who sees everyone anyway) is told what is actually wrong.
  The same finding's other halves are limits, not order: synced notes are
  capped per ACCOUNT (the check counted the keys in one call) and taken only
  for a published section, new ones written in one block; and the two writers
  into Team Tools' tabs (section feedback, topic requests) take a per-reader
  count in the script cache — a window that does not slide, the same thing
  once — failing OPEN when the cache cannot be read. Verify: the two F52 pins.

  **AMENDED (cycle 26 F26): one hop down.** F58's net derived its set from
  PUBLIC functions that call `waitLock` themselves. `recordPunch` does not —
  it calls `recordPunchCore_`, which does — and `updatePunchAdjustStatus` /
  `…Bulk` call `punchAdjustDecideAll_`. Both helpers took the lock and THEN
  read the caller, so a signed-in domain user who is not on the roster, or any
  rep calling a manager endpoint, waited up to 15 s on the one project lock
  and then held it through a roster read, in front of every punch. The gate
  still refused; the rule was about who waits. Both helpers read the caller
  first now (in the helper, so both wrappers are covered at once), and the
  decide helper refuses a bad status before the lock too. The F26 pin follows
  the hop: every private helper that takes the project lock, and every public
  function that reaches one, must be gated before the lock — by the helper
  ahead of its lock, or by the wrapper ahead of the call (`getEmployeeInfo_`,
  `assertManagerCaller_` or the suite's `_assertSuiteCaller_`). A new wrapper
  with no gate over a locking helper fails it.

  **AMENDED (cycle 26 F42 + F41): whose lock, how long, and how many.**
  `saveMyScratchpad` and `scratchpadPageOp` took the USER lock, with the
  comment "the user lock still serializes one rep's double-fires". The web
  app runs as the deployer (`executeAs: USER_DEPLOYING`), so there is ONE
  user: `getUserLock()` is a single lock shared by every rep. The pad
  autosaves 800 ms after typing stops, and each save held that lock across
  an `openById`, a page read and three writes — with ten reps typing, the
  tail waited past its 15 seconds and failed. They now hold a per-rep lease
  of their own (`CN_SCRATCH_LEASE_<sheetId>` — the note lease's machinery
  under a second key, so an autosave and the same rep's note save do not
  wait on each other either). The caller is checked before anything is
  waited for, and a wait that times out is an `{error}` the pad shows.

  The note lease had a wait of its own that was too long.
  `getCallNotesSheetForWrite_` — used by every writer that HOLDS the project
  lock and touches a rep's Sheet — waited for the lease's whole life plus a
  second. One killed save (or a release that failed) left the lease for 60 s,
  and the next manager comment, tag rename or nightly job on that rep slept
  for up to 61 s with the project lock held: every punch, time-off and note
  save in the app timed out behind it. The wait is capped at
  `CN_REP_LEASE_HOLDER_WAIT_MS` (under the 15 s the other waiters give the
  lock, far past a healthy save) and then REFUSES by name; a cross-rep job
  already names a rep whose Sheet it could not write.

  And `answerDeptReplyLook('resolved')` wrote its two facts under two locks:
  the answer row, release, then the resolve — which waits for the lock again.
  A timeout there left "resolved" on the review report for a request that
  was still open, and the retry counted it twice. The resolve write is split
  out (`drResolveRowLocked_`, for a caller that holds the lock) and runs
  first, under the same lock as the answer row.

  **AMENDED (cycle 26 FU1 + FU2): a lease ends on its own.** A lock is held
  until it is released; a lease is held until it is released OR its time is
  up — that is what lets a killed save's lease free itself. The other side
  of that: a save still RUNNING when its 60 seconds end no longer has the
  Sheet to itself, and nothing told it. A second window could start, and the
  two would both run a positional append (whose contract is "the caller is
  the only writer") or one would write by row index after the other's
  delete. The holder is now told when its lease ends (`until`), and every
  leased function calls `cnAssertLeaseLive_` right before it writes: with
  less than `CN_REP_LEASE_GUARD_MS` left it refuses, having written nothing.
  The check reads nothing — the guard covers the write's own time and any
  difference between clocks.

  Batch 12 moved the Scratchpad onto a lease and, with it, onto the project
  lock for the lease's check-and-set — a few milliseconds, but a wait behind
  whatever holds that lock. A tag rename walks every rep's Sheet with it
  held; for that long every pad autosave timed out. The NOTE lease needs the
  project lock there (a holder of it must know no new note lease can start).
  The Scratchpad's needs only a mutex, and the "user" lock is one — a single
  lock for everyone, apart from the project lock — so its check-and-set is
  taken under that instead.

**AMENDED (26post QA-R1, 2026-11-30): seconds of work on another service are done before the lock, and undone if the locked write fails.** Storing one 3 MB piece of a dropped-in recording is a web request to Gmail of about two seconds (measured by the operator's proof). `qaUploadPart` checks the caller and the piece, places the piece in the mailbox, and only then takes the ScriptLock for the one row that says where the piece is. Two things follow from doing it in that order. A second window may have sent the same piece meanwhile, so the rows are read again under the lock and a second copy is removed from the mailbox instead of gaining a second row. And if the row cannot be written, the piece already in the mailbox would be audio that nothing points at — the catch takes it back out. Pins: the QA-R1 driven pins ("the mailbox write comes BEFORE the lock", "a piece sent twice is stored once", "taken back out of the mailbox").

**AMENDED (26post QA-R2, 2026-12-01): a write to many rows is planned before the lock and made in runs under it.** `qaSetRecordingsAgent` sets one agent on a group of recordings. Its first draft looked each recording up, read its row and wrote two cells, in a loop under the ScriptLock: about a third of a second a recording, so a group of sixty held the one project lock for some twenty seconds — longer than a punch waits for it. It now resolves the roster id and finds the rows before the lock, covers them with ONE read under it (each row re-checked by its id, g164), and writes each column as one range per run of neighbouring rows — recordings dropped in together are neighbours, so sixty are two writes. `qaTakeNext` reads the whole tab before the lock and re-reads only the chosen row under it. `removeExpiredQaAudio` removes a recording's mailbox messages outside the lock and changes the sheet under it, one recording at a time. Pinned by the write log of the "QA-R2 (driven)" tests: which calls fall between `lock` and `unlock`, and how many.

**AMENDED (Cycle 28 F23, 2026-12-12): the bulk resolve was the single resolve in a loop, under the lock.** `resolveDeptRequests` looked each selected request up, read its row and wrote its cells one request at a time — fifty requests were fifty reads and about two hundred single-cell writes while every punch and note save in the project waited. It now reads the RequestId column once and the selected rows in ONE covering read, judges each request from that block (the row must still carry its id — g164), and writes the resolve cells as blocks of neighbouring rows × neighbouring columns (`drRunWrites_`, built on QA-R2's `qaRowRuns_`): fifty requests sent one after another are two writes. The block that holds Status is written LAST in each run, so a row never reads resolved before the rest of its cells are in; a run whose write throws is named in `failed`, request by request, and its Status is left open. The audit rows are appended after the lock is released — they change nothing a lock holder reads — and the list cache is bumped once. Two windows this opens are known and left (FO-28-15): a run whose first block went in and whose Status block failed keeps resolved-at / by / via on rows still open, and an execution that dies between the write and the append leaves resolved rows with no audit row. How long the lock is now held was not timed. RULE: under the lock, plan the reads and writes for the SELECTION, not for each member of it. Verify: the two "Cycle 28 F23" pure pins — the plan, and the endpoint driven with its read and write counts (INV-549).

**AMENDED (Cycle 28 F12 + F61, 2026-12-15): the caller before the lock, and the allowance before it too.** `kbRecordView` took the user lock and only then read who was calling — F58's rule (a refused caller must not wait on a lock, then hold it), on the user lock. That lock is a single lock for everyone (F42), so a caller who would be refused anyway waited behind, and then held up, every rep's view rows and Scratchpad lease checks. The caller and the arguments are read first now, then the hourly allowance (g167), and the lock is taken for the one append. The handbook's two writers that gained a limit — `hbMarkRead` and `hbSubmitQuiz` — ask it before `hbWithLock_` for the same reason: a refusal that needs no sheet must not cost a lock. Both COUNT only after the row is written, outside the lock: a write that failed has spent nothing. RULE, extended: everything that can refuse without the store — who, what, and how often — is asked before the lock. Verify: the pure pins "F12 (Cycle 28)" (the order read off a call log) and "F61 (Cycle 28)" (a refusal takes no lock) (INV-117, INV-424).

**AMENDED (Cycle 28 F6, 2026-12-16 — FO-26-73): the confirm must cover what the write REPLACES.** `kbImportDataTable` is two presses: Preview parses the file and returns a fingerprint, Import sends it back and the server writes only when the file still hashes to it (cycle 26 F37). The fingerprint was the FILE's alone. Two admins previewing the same table — or one admin whose page sat open while a colleague imported a newer file, or edited a row on the sheet — could each confirm, and the later press wrote its older file over the newer table, with every check passing. The tab is now read before the fingerprint is computed, and the fingerprint is `<file sha256>:<table sha256, first 16>`; the write repeats that read under the lock, and a press whose file part matches but whose table part does not is refused: "The <label> table was changed after your preview — another import, or an edit on the sheet. Nothing was changed. Pick the file again and check the new preview against the table as it is now." Reading the table in the write costs a full-tab read under the lock, which the write already made (it needed the old width); the preview's extra read was not timed (FO-28-54). RULE: a confirmation is of a CHANGE, and a change is a before and an after — fingerprint both. Verify: "Cycle 28 F6 (driven)" (bitten) and the F37 pin (INV-574).

**AMENDED (Cycle 28 F15, 2026-12-16 — FO-26-59): the F18 rule reaches every Config card.** Cycle 26 F18 made the feature toggles and the retention windows send what the page had loaded, so the server wrote only the difference. The other twelve Admin → Config saves — department emails, state tax rates, update suggestions, email templates, quick links, auto-tag rules, Spanish and QA members, break schedules, QA scorecard criteria, Dept Request SLA targets and the AI guidance settings — still sent the page's whole copy, so a tab left open wrote back over anything another admin had saved since. `ADMIN_CFG_PROPS` now names each card's Script Properties, `adminCfgStamp_` is the MD5 of their raw values, and `getAdminConfig` ships `cfgStamps`. Every save sends `{stamp, value}` and goes through `adminCfgSave_`: no stamp is a stale page, refused before the lock; under the lock a stamp that has moved is MERGED for a keyed map (`adminCfgMergeMap_` — what this page changed is applied onto the stored map, and a key somebody else moved differently is a conflict, refused naming "Card — key") or a member set (`adminCfgMergeSet_` — adds and removes, never a conflict), and REFUSED by name for a whole-value card (templates, break schedules, scorecard criteria), whose entries a merge could not line up. The caller gate and validation stay before the lock. Verify: the four "Cycle 28 F15" pins — the merge grid, the stale-tab drive of `saveDepartmentEmails` (bitten), the member set and the templates refusal, and the derived net that holds every save to `adminCfgSave_('<card>'` and the page to `cnCfgBaseline_` (INV-578).

**AMENDED (Cycle 28 F66b, 2026-12-16 — FO-26-83): the caller-before-lock net covers every gate.** F58's pin derived its set from the endpoints gated by `getEmployeeInfo_` — the trigger-handler endpoints gated by `assertManagerCaller_` (the purges, the digests, the hourly dispatcher) were outside it, so moving one of their gates after `waitLock` would have passed. The net now requires every public `getScriptLock` waiter to be gated by `getEmployeeInfo_`, `assertManagerCaller_` or to be the named token exception `submitFormByToken`; it checks the order for the `assertManagerCaller_` set and DRIVES it with nobody and with a signed-in rep (each refused, no lock asked for), drives the token endpoint with malformed tokens, and drives the role-gated F58 set with a signed-in rep. Verify: "F66(b)" (bitten by moving `purgeOldDiagnostics`'s gate after its lock) (INV-594).


**AMENDED (Cycle 28 F62b, 2026-12-17): a limit's count is a read-then-write too.** The handbook app's per-reader windows (`hbWindowTake_`, `hbWindowCount_`) read the count from the script cache, let the request through, and on commit wrote the count they had READ plus one. A burst of parallel requests each read the same count and each wrote the same number, so ten requests counted as one and the limit never held. `hbWindowBump_(key, windowMs)` re-reads the count and adds one under the user lock, as it stands when the row is written. The lock is best-effort — `tryLock(2000)`, and a refused lock still writes — because a limit must never be the thing that blocks a reader (F52's fail-open direction). RULE: a counter's write adds to the value it finds, never to the value its caller read. Verify: "F62(b)" (a driven burst; INV-603).

**AMENDED (Cycle 28 F52a, 2026-12-17): a duplicate is decided where the row is written.** A recording dropped into QA is refused as a duplicate at `qaUploadBegin` when a live row has the same name and size. Two managers dropping the same file within seconds both passed that check — neither row existed yet — and both finished, so the queue held the recording twice. `qaUploadFinish` now asks the same question again (`qaUploadDuplicateOf_`, pure) over the whole index UNDER the lock that writes the row, and on a match answers `{success, duplicate: true, fileId}` and writes nothing; the page counts it "already in the queue". The check at begin stays, because it saves a whole upload in the common case. The losing upload's stored pieces are left to the abandoned-upload sweep rather than removed inside the lock (FO-28-64, won't do). RULE: a uniqueness check made before the lock is advice; the one that counts is made where the write is. Verify: "F52(a) (driven)" (bitten) (INV-606).

<a id="g18-normalizetype-strips-the-adj-prefix"></a>

- **`normalizeType_` strips the `ADJ-` prefix.** Adjustments are
  stored in the COMMENTS column as `ADJ-ClockIn` / `ADJ-LunchOut` /
  etc. Reading `row[ADP.COMMENTS]` directly and comparing to
  `'ClockIn'` will silently miss adjustments. Always go through
  `normalizeType_()`.

<a id="g19-roster-cache-invalidation-key-bump"></a>

- **Roster cache invalidation + key bump.** Employee data is cached
  for 300s under `ROSTER_CACHE_KEY` (currently `employee_roster_v11`).
  After editing any Employees-sheet column (`adjustLeaveBalance_`,
  manual edits for test setup, etc.) call `invalidateRosterCache_()`
  or subsequent reads will return stale balances for up to 5
  minutes. Whenever the `EMP` enum changes shape (new column),
  bump the cache key — old cached entries would have wrong column
  indices.

<a id="g20-ptoenabled-defaults-to-true"></a>

- **`PtoEnabled` defaults to TRUE.** Column K (`EMP.PTO_ENABLED`)
  defaults to enabled when blank — for back-compat with rows
  added before the column existed. Someone who earns no paid leave at all
  needs an explicit `FALSE` / `no` / `n` / `0` in this
  column — note this is NOT the same as "does not get a fixed annual
  allotment": an ACCRUING rep (roster column Q, INV-194) must stay `TRUE`,
  or the accrual credit skips them entirely. The PTO UI then hides for them entirely (employee Calendar
  ring, decision email balance line, etc.). **The per-row gate also
  guards the DEDUCTION, not just display** — `adjustLeaveBalance_`
  returns `null` (no change) for a `FALSE` employee even when the
  global `enablePtoTracking` flag is on, so approving / manager-filing
  a request for a contractor can't drive their balance negative. (Until
  the M-1 fix the deduction gated only on the global flag, silently
  contradicting S15; the read-side `getEmployeeInfo_`/`lookupEmployeeById_`
  parse the same coercion-safe `FALSE`/`no`/`n`/`0` values.)

<a id="g21-sick-leave-is-ui-removed-but-backend"></a>

- **Sick leave is UI-removed but backend-dormant (deferred #2 / C1).**
  `'Sick Leave'` was dropped from `TIME_OFF_TYPES` (and the `day-type`
  `<select>` options), so no NEW sick request can be created — via the UI
  picker OR a direct `submitTimeOffRequest`/`managerSubmitTimeOff` RPC
  (`isValidTimeOffType_` rejects it, INV-95). But the SICK BACKEND IS KEPT
  ON PURPOSE: `getLeaveDeduction_`'s `sick` mapping (+ its mirror
  `LEAVE_DEDUCTION_CLIENT`), `adjustLeaveBalance_`'s sick column (J), the
  PTO-reconciliation sick handling, and roster column J all stay so
  historical Approved-sick rows still revert/reconcile to the SICK bucket.
  Removing them would silently restore legacy sick reverts into the ANNUAL
  bucket (a balance-corruption regression). Treat the sick path as
  read/revert-only legacy — don't re-add `Sick Leave` to `TIME_OFF_TYPES`
  without re-deriving this.

<a id="g22-a-test-fixture-that-writes-directly-to"></a>

- **A test fixture that writes DIRECTLY to a store behind a RESULT CACHE owes
  the production writer's invalidation (operator run, 2026-08-19).** The
  2026-08-18 load-time round gave `getDeptRequests` a per-caller CacheService
  result cache keyed by a generation salt that its two PRODUCTION writers bump
  (`emailFromCallNote`'s auto-log append and `markDeptRequestResolved_`).
  `test_deptReq_incomingAndMemberResolve` builds its fixture by appending a row
  to the `DeptRequests` tab directly — a path production never takes — so no
  bump happened, and the read-back was served from the entry the omnibus gate
  test had warmed for that same employee minutes earlier. Red suite, correct
  code: the FIXTURE was stale, not the endpoint. It sat undetected because the
  editor suite had not been run since the cache shipped. The fix is one line
  (`drBumpCacheGen_()` between the append and the read, and again after the
  cleanup delete), and the general rule is the one this entry's title states —
  when you add a result cache, check whether any test writes to that store
  outside the endpoints you just taught to invalidate it. Pinned by an
  ordering assert (bump strictly between the append and the read — a bump only
  in `finally` is too late, which is how the first version of the pin failed to
  bite).

  **The other direction, 2026-09-18 (Batch 7, F-31):** the fixture does not
  always get to reach the cache at all. `getCdrAgentMetrics_` is the LOWEST CDR
  tier — every cached reader above it sits on it — and it was the only one that
  did not bypass its cache under `_TEST_OVERRIDE_CDR_SS_ID`. So a fixture read
  was served production's numbers, and then wrote the fixture's numbers back
  under production's key for the TTL. The editor suite had been clearing those
  keys by hand instead, and its helper built the roster set from every row with
  a non-empty NAME rather than through `empRosterEmail_` (g03) — a different
  set is a different `cdrRosterHash_`, so the removal hit a key nothing had
  written. TWO rules: a test-override bypass must cover BOTH ends (a bypassed
  read with a live put still poisons the key, and that half-fix reads as done),
  and a fixture that clears a derived cache key must build that key exactly the
  way production builds it — or, better, not need to.

<a id="g23-test-override-email-only-intercepts-getactiveuseremail"></a>

- **`_TEST_OVERRIDE_EMAIL` only intercepts `getActiveUserEmail_()`.**
  Any code path that calls `Session.getActiveUser()` directly will
  bypass the test impersonation and use the real running user.

<a id="g24-test-prefix-is-the-cleanup-key"></a>

- **`TEST_` prefix is the cleanup key.** `cleanupTestData()` deletes
  every row in Timesheet / TimeOffRequests / AuditLog whose
  employee ID starts with `TEST_`. Production employee IDs must
  never start with `TEST_`. **The test ACCOUNTS live offboarded between
  runs (operator 2026-08-17):** with real agents on the app, an enrolled
  TEST_ account renders beside them on every team surface, so the operator
  offboarded them in the app — which clears ONLY the email (INV-183), and
  `setupTestEnvironment`'s old ID-keyed dedupe then never repaired them:
  every email-keyed impersonation resolved to null and 119 integration
  tests cascaded to "Employee not found." Now SYMMETRIC and self-healing:
  setup RE-ONBOARDS its rows (restores the canonical email when the cell
  disagrees) and cleanup RE-OFFBOARDS them at the end of every run, so the
  test accounts exist for the ~6 minutes of a run and are invisible
  everywhere `empRosterEmail_` guards otherwise. Offboarding them by hand
  is therefore always safe — the next run repairs itself. Pinned by the
  re-onboard/re-offboard Node pin. **The admin tier has the same shape since
  2026-09-11:** a narrowed `ADMIN_EMAILS` gets the test manager APPENDED for
  the run and stripped after (INV-21; the operator's real list is never
  touched).
  **And since 2026-12-30 the app does not show one whether or not it is
  offboarded.** The symmetry above needs the cleanup to run: a run cut off in
  the middle, or a production project where the suite (and so its cleanup) is
  now refused, left the accounts enrolled, and the operator saw them on Team
  right now again. `rosterWithoutTestRows_`, inside `getEmployeeRosterRows_`,
  reads a `TEST_` row as a BLANK row outside a test run — blank and not
  removed, because callers use a row's position as its sheet row. A test run
  is an execution the suite's owner check passed (`_SUITE_CALLER_OK`). A walk
  that reads the Employees tab directly and shows people must wrap its rows in
  it too (the open-punch check does). On production the three rows can be
  deleted from the sheet; on DEV setup adds them back.

<a id="g25-manager-only-operations-check-calleremp-ismanager"></a>

- **Manager-only operations check `callerEmp.isManager`.** Any new
  manager-gated endpoint MUST start with the same check used by
  `getManagerDashboard`, `updateTimeOffStatus`, `deletePunch`,
  `managerSaveDay`, `exportAdpRange`,
  `managerSubmitTimeOff`, `getEmployeesList`,
  `getEmployeeTimesheetForManager`, `managerGetCallNotes`,
  `managerSearchCallNotes`, `managerGetTrainingQueue`,
  `managerGetReviewCandidates`, `getEnrolledCallNotesReps`,
  `exportCallNotesRange`, `setCallNoteTrainingReply`,
  `managerGetShiftStats`, `managerGetUnresolvedActionCount`,
  `managerDeleteCallNote`,
  `getAutomationHealthBadge` (the shell health dot — batch K),
  `getTimesheetDoctor`, `fixTimesheetDuplicates` (the sheet doctor — INV-159),
  `getTeamMetrics` (since 2026-08-18 reps get the stripped team AGGREGATE —
  INV-66; the per-rep rows + diagnostics remain manager-only), `getMetricsAmbient`, `getIntakeVolumeStats`
  (the batch-6 intake-volume table, 2026-08-25), `getCoveragePlan`,
  `getTeamCalendar` (the Manage Time team-punches calendar, 2026-08-31),
  `getAdminConfig`, `saveDepartmentEmails`, `saveStateTaxRates`,
  `saveUpdateSuggestions`, `removeAutomationTriggers`,
  `getCallNotesTagTaxonomy`, `getCallNotesTagTrends`, `renameCallNoteTag`,
  `mergeCallNoteTags`, `archiveCallNoteTag`,
  `saveEmailTemplates`, `getCallNotesAuditLog`,
  `getCallNoteAuditHistory`, `getPtoReconciliation`,
  `fixPtoReconciliation`, `getFeatureFlags`, `saveFeatureFlags`,
  `managerGetPendingAdjustments`, `updatePunchAdjustStatus`,
  `updatePunchAdjustStatusBulk` (the multi-select approve, operator 2026-09-03 —
  both delegate to the private `punchAdjustDecideAll_`),
  `managerSaveDayRange`, `setCallNoteManagerComment`, `reconcileCallNotes`,
  `getCallNotesEnrollment`, `provisionCallNotesSheet`, `getAutomationHealth`,
  `getStorageHealth`, `getDeployReadiness`, `getAdminSheetView`,
  `getRetentionConfig`, `saveRetentionConfig`,
  `kbConvertDriveDoc`, `kbGetUsageStats`, `kbGetReviewDue`,
  `kbMarkReviewed`, `saveKbAiSettings`,
  `getTrainingDashboard`, `saveTrainingAssignment`,
  `revokeTrainingAssignment`, `getQuizzes`, `saveQuiz`, `deleteQuiz`,
  `getQuizAnalytics`, `importQuizFromForm`,
  `getPunctualityReport` (the four Spanish-inbox endpoints +
  `resolveSpanishThread` are NOT in this list — they gate on
  `canSeeSpanishInbox_` = manager OR `SPANISH_INBOX_MEMBERS`, the INV-31
  amendment; cycle-10 F1 removed them here after the stale double-listing
  nearly invited a gate regression; likewise `installAutomationTriggers` /
  `removeAutomationTriggers` are NOT in this list — both gate on the
  MANAGER_EMAILS Script Property (INV-15/44/61), not the roster `isManager`
  column, and the cycle-17 scan found the stale listing here inviting the
  same class of confusion),
  `issueDoc`, `getDocsDashboard`, `voidDoc`, `verifyDocSignature`,
  `releaseDoc`
  (these five are ALSO team-scoped per INV-122 — the gate alone is
  not the boundary),
  `getEmpDocTemplates`, `saveEmpDocTemplate`, `deleteEmpDocTemplate`
  (org-wide PHI-free form shells — gated but NOT team-scoped, INV-135),
  `createCoaching`, `getCoachingDashboard`, `voidCoaching`,
  `setCoachingFollowUp`, `nudgeCoaching` (design handoff PR 4),
  `qaSetExemption` (design handoff PR 5 — the ONE QA endpoint on the MANAGER
  tier rather than `canSeeQa_`: a QA member reviews, a manager decides who may
  skip a period),
  `autoAssignSpanishThreads` (operator testing note 4, 2026-09-10 — the ONE
  Spanish endpoint on the MANAGER tier rather than `canSeeSpanishInbox_`: a
  member claims for themselves, a manager DISTRIBUTES; writer shape)
  (also team-scoped via `coachCanManagerSee_` per INV-134 — the EmpDocs
  fail-closed model; the gate alone is not the boundary).
  Returning a dashboard or accepting writes without this check is a
  privilege escalation. **EXCEPTION — the admin tier (INV-136):** the **50**
  Admin-exclusive endpoints (33 Manage-module Admin-tab config/system/roster
  endpoints — incl. the 2026-08-07 team-member onboarding trio
  `addEmployee`/`offboardEmployee`/`getOnboardingPanel` — + the Reference
  content-authoring set
  `kbSaveItem`/`kbDeleteItem`/`kbUploadImage`/`kbConvertDriveDoc` + the five
  authoring-adjacent KB endpoints `kbGetRevisions`/`kbPublishItem`/
  `kbRevertItem`/`kbGetSearchConfig`/`kbSaveSearchConfig` — the
  authoritative list is in INV-136. **This count has now drifted five times
  (24→28→30→35); do NOT hand-maintain it again** — derive it, or add the
  machine check described in INV-136's note. All 35 are covered by a
  non-manager gate assertion today, but that coverage is also hand-listed)
  gate on `emp.isAdmin` (not `isManager`) and return `'Admin access required.'`.
  `isAdmin` == `isManager` until Script Property `ADMIN_EMAILS` is set, so the
  endpoints in the lists above that moved to the admin tier still reject
  non-managers; see INV-136 for the full admin-gated list.

<a id="g26-trigger-handler-endpoints-are-reachable-via-google"></a>

- **Trigger-handler endpoints are reachable via `google.script.run`.**
  The time-based trigger handlers — `sendDailyMissedPunchAlerts`,
  `runDailyExportCheck`, `sendCallNotesEodDigest`,
  `sendCallNotesWeeklyDigests`, `sendCallNotesUrgentDigest`,
  `sendTrainingOverdueDigest` (the T4 overdue-training/-docs nudge),
  `archiveOldCallNotes` (the non-destructive cold-archive tier),
  `purgeExpiredFormData` (the
  destructive PHI-retention purge), `reconcileCallNotes` (the
  non-destructive nightly Sheets back-fill), `sendAutomationHealthDigest`
  (the daily automation-FAILURE push), `sendDeptRequestReminderDigest`
  (the daily dept-request SLA reminder), `sendManagerDailyBrief`
  (the flag-gated consolidated morning brief, INV-151),
  `archiveOldTimesheetRows` (the Timesheet cold-archive, INV-153),
  `runNightlySelfTest` (the daily in-project self-test — smoke on prod,
  full suite on the dev instance; INV-162), `creditMonthlyPtoAccruals`
  (the monthly PTO accrual credit, INV-194) and `purgeOldQaReviews` (the QA
  review-record retention purge — QaComments + QaScorecards only, default
  OFF; INV-196), `sendCoachingRecapDigest` (the Friday agent coaching
  recap — design handoff PR 4), `purgeOldDiagnostics` (the ViewUsage /
  ClientErrors diagnostics-retention purge, both windows default OFF —
  2026-09-11) and `autoAssignSpanishThreadsScheduled` (the hourly Spanish
  Inbox auto-assign behind the `spanishAutoAssign` toggle, default OFF —
  2026-09-11) — plus the three same-slot DISPATCHERS `runHourlyJobs`,
  `runWeeklyDigests` and `runNightlyPurges` (operator 2026-09-11: Apps
  Script caps installable triggers at **20 per user per script**, the
  installer had reached 21 and threw on the LAST create after deleting every
  existing trigger; a trigger now belongs to a SLOT, and eight of the
  handlers above run inside a dispatcher instead of owning a trigger — see
  the trigger list in the Operator State Checklist) — are top-level
  (required: Apps Script
  time-based triggers won't bind to underscore-suffix functions), which
  also means a logged-in rep can fire them from the browser console.
  Each calls `assertManagerCaller_(label)` at the top — throws if
  `getActiveUserEmail_()` ∉ `getManagerEmails_()`. In a trigger context
  the active user is the installer (always a manager via
  `installAutomationTriggers`'s own check), so the gate is a no-op for
  triggers. Any new public function that walks the roster, hits Mail,
  or otherwise has side effects you wouldn't want a rep firing should
  apply the same gate. **That gate MUST be the MANAGER_EMAILS
  `assertManagerCaller_`, NEVER `emp.isAdmin` or the roster `isManager`** —
  the installer passes `installAutomationTriggers`'s own MANAGER_EMAILS
  check, so an admin/roster gate silently no-ops the nightly run under a
  narrowed `ADMIN_EMAILS` or a non-roster installer (the `reconcileCallNotes`
  F1/F2 cycle-6 regression — INV-109/INV-136). `removeAutomationTriggers` also uses this
  gate — without it, a non-manager rep could silently disable all
  automation triggers. **AMENDED (cycle 22 S1): the editor-suite runners are
  the same exposure and a DIFFERENT gate.** `runAllTests`, `runSmokeTests`,
  `setupTestEnvironment`, `cleanupTestData` and every `test_*` were public
  too (see g143). They gate on the OWNER (`_assertSuiteCaller_`), not
  `assertManagerCaller_`, because a manager is exactly who must not be able to
  seed or sweep TEST_ rows on a live store from a browser.
  `runNightlySelfTest` keeps the trigger gate, since it runs as the
  installer.

  **AMENDED (cycle 23 CORE-03, 2026-10-02): a MANAGER gate is not enough for a
  job that runs as the owner.** A manager could call `runNightlySelfTest` from
  the browser; it stamped the heartbeat, failed the suite's owner check, stored
  a false red and emailed every manager — and the fresh heartbeat masked a dead
  1am trigger. It now refuses anyone but the script owner (`callerIsScriptOwner_`)
  BEFORE stamping. The trigger-owner record names the account the triggers RUN
  AS (the effective user), not whoever pressed the button, and removing the
  triggers writes an `AutomationTriggersRemoved` audit row. Verify: the CORE-03
  drive.

  **Seams cycle 24 F11 (operator-approved 2026-10-05):** the full suite's
  instance guard failed OPEN — `assertNotProdInstance_` refused only
  `INSTANCE_IS_PROD='true'`, so an unmarked instance (production's state) ran
  `runAllTests` against live payroll and PHI, the opposite default of
  `isDevInstance_`. It now refuses an unmarked instance unless the owner
  opened the expiring override, `allowFullSuiteHere()` (two hours,
  `SUITE_UNMARKED_OK_UNTIL`, never on a project marked prod). Verify: the
  instance-guard pins.

**AMENDED (Cycle 28 F82, 2026-12-16): the production guard reaches a test run on its own.** `runAllTests` and its parts refuse a project marked prod, but a single `test_*` function picked in the editor's function menu, or `cleanupTestData` run by hand, checked only WHO was calling — so one integration test run alone on production wrote its TEST rows to the live stores. The four runners now set `_SUITE_RUNNER_` after their own checks; `_assertSuiteCaller_()` with no label, which every `test_*` calls first, refuses prod outside a runner, and so does `cleanupTestData`. The WHO check still runs first (cycle 22 S1). `runSmokeTests` is unchanged — it is the prod check, and its integration cases SKIP. No stashing test can now run on prod, so restoring a killed run's stash is a DEV step. Verify: "F82" (driven over the real guard; both checks bitten) (INV-596).


<a id="g27-pto-balance-transitions"></a>

- **PTO balance transitions.** `updateTimeOffStatus` only changes
  balances on Pending→Approved (deduct) or Approved→non-Approved
  (restore). `managerSubmitTimeOff` with `autoApprove=true` skips
  the Pending stage and deducts immediately. Skipping the
  transition guard double-deducts on re-approval or fails to
  restore on revert.
  **AMENDED (cycle 23 TC-04, 2026-10-02): a transition restores what the
  approval TOOK, not what the type implies.** The restore on Approved→other
  credited the type's deduction whenever the row had been Approved, so a request
  approved while tracking was off, or while the rep's PtoEnabled was FALSE —
  nothing deducted — credited a day back on a later Deny once either was on. An
  approval now records what `adjustLeaveBalance_` actually moved in the
  trailing `TO.DEDUCTED` cell (`annual:1`, `sick:0.5`, or `none`), un-approving
  restores exactly that and clears the cell, and `managerSubmitTimeOff`'s
  auto-approve records the same. A row approved before the column existed is
  blank and keeps the by-type rule — nothing says what it took. Verify: the
  TC-04 drive (tracking off then on, PTO off, half day, unpaid, legacy blank, a
  recorded bucket that differs from the type).

<a id="g28-time-off-submit-has-a-duplicate-date"></a>

- **Time-off submit has a duplicate-date guard + leave-type
  whitelist — and the multi-day `submitTimeOffRange` shares BOTH,
  atomically** (operator 2026-08-18: one Pending row per weekday in the
  range, weekends skipped, a conflict on any day rejects the whole batch
  naming the dates — see INV-94). `submitTimeOffRequest` and `managerSubmitTimeOff`
  reject a request when the employee already has a Pending or
  Approved row for that date (`hasActiveTimeOffOnDate_`) — without it
  two sibling rows for one day each pass the per-row transition guard
  above and double-deduct on dual approval (INV-03 is per-row only).
  Both also validate `type` against `TIME_OFF_TYPES`
  (`isValidTimeOffType_`, case/space-insensitive) before writing, so a
  garbage/typo'd type can't silently fall through `getLeaveDeduction_`'s
  annual/1.0 default. Denied/cancelled rows never deducted, so they
  don't block a re-request (INV-94 / INV-95). Two cycle-11 extensions:
  (a) the dup-date guard ALSO runs on `updateTimeOffStatus`'s →Approved
  transition (own row excluded) — flipping an old Denied row to Approved
  beside an existing Approved row was the last double-deduct creator;
  (b) both submit paths bound the date to a sanity horizon
  (`TIMEOFF_MAX_DAYS_AHEAD`=370 / `_BACK`=90, in the rep's/target's tz) —
  a typo'd year used to create an approvable, balance-deducting row no
  month view ever showed.
  **AMENDED (cycle 23 TC-03, 2026-10-02): the single-date paths share the
  range path's CLOSED-DAY rule.** The range path skipped weekends and company
  holidays (T7, cycle 22), but `submitTimeOffRequest` and `managerSubmitTimeOff`
  filed a single date on either, and approving it deducted a day the office was
  closed. Both now refuse through `timeOffClosedDayReason_` ("2026-11-26 is a
  company holiday (Thanksgiving Day) — no time off is needed for it."), which
  reads the ONE calendar (g123) and degrades to weekends only when the calendar
  cannot be read. The editor suite's time-off fixture date is moved onto a
  working day for the same reason. Approval does not re-check it (a follow-on).
  Verify: the TC-03 drive.

  **AMENDED (Cycle 28 F76, 2026-12-11): a range of DAYS is a submit path
  too.** Day Edit's range apply set the same punches on every date from From
  to To and asked no closed-day rule. That was harmless until 26post P2 made a
  punch on a weekend overtime and one on a company holiday a holiday worked: a
  manager filling Monday to Friday across two weeks wrote four weekend shifts,
  and each counted as overtime. `rangeApplyPlan_` now splits the range —
  workdays written, each closed day skipped with its reason — and
  `managerSaveDayRange` includes closed days only when its sixth argument is
  exactly `true`, which the page sends only when the manager ticked "Also
  write on weekends and company holidays". The default is the safe one on
  purpose: a call with five arguments (a tab from before the deploy) skips. A
  range with no workday is refused by name; a calendar that cannot be read
  means weekends only, and the answer says so. The confirm and the toast give
  the days in numbers, because "the range" no longer says which days. RULE:
  any write across a range of dates asks the closed-day rule, or says in so
  many words that it does not. Verify: the pure pin "Cycle 28 F76" and the
  "Cycle 28 F76 DOM" drive (INV-545).

<a id="g29-bi-weekly-anchor-read"></a>

- **Bi-weekly anchor read.** `getCurrentBiweeklyRange_` reads the
  FIRST row whose PayCycle is `'biweekly'` AND whose `PAY_ANCHOR` cell is
  non-empty (cycle-11 doc fix — a blank-anchor biweekly row is silently
  skipped, so accidentally blanking the intended anchor makes a LATER
  rep's anchor the pay-period boundary with no warning). Multiple biweekly
  anchors in the Employees sheet are not supported — the second
  one is silently ignored.
  **AMENDED (cycle 25 F18): the anchor is the ORG's, and every biweekly rep
  reads it.** Onboarding allows one anchor on the roster, so only its holder had
  a `payAnchor` — every other biweekly rep's Time / PTO rail fell back to the
  calendar month under an 80-hour target. `orgBiweeklyAnchor_` (the rule the
  biweekly export already used) now fills a biweekly rep's blank cell in both
  employee lookups, and the rail's 80 hours is the target of a 14-day range
  only. Verify: the F18 drive. With NO anchor anywhere there is no period at
  all, so adding a biweekly rep to such a roster now warns the admin (sticky)
  and names the cell to set (cycle 25 Batch 7 FU2).

<a id="g30-future-punches-are-rejected-by-recordpunch"></a>

- **Future punches are rejected by `recordPunch`.** Both
  `date > todayStr` and same-day `time > nowTime` checks must
  remain in place; the manager edit-day flow has its own future-
  date guard (`daysBack < 0`).

<a id="g31-min-interval-debounce-on-live-punches-only"></a>

- **Min-interval debounce on live punches only.** `recordPunch`
  rejects a non-adjustment punch within `MIN_PUNCH_INTERVAL_SECONDS`
  (30s) of the previous one. Adjustment punches (`custom` set)
  bypass this check intentionally — back-fills need to land
  arbitrarily close to other times.

<a id="g32-self-undo-is-narrow-on-purpose"></a>

- **Self-undo is narrow on purpose.** `selfDeletePunch` only
  removes (a) punches dated today or yesterday in the rep's tz —
  yesterday exists solely for the midnight wrap (punch 23:58, undo
  00:02; cycle-8 made the server honor what the client always
  offered), (b) within `SELF_UNDO_WINDOW_SECONDS` (5 min) of REAL
  elapsed time, (c) that are NOT adjustments. Older or remote
  mistakes must go through Adjust so they leave a clear `ADJ-*` row
  in the audit log. Self-undo writes a `PunchSelfUndo` audit row
  before deletion.
  **AMENDED (cycle 25 F61): only the day's LAST punch.** Inside the 5-minute
  window a rep could undo a Clock In under a Lunch Out made two minutes later,
  leaving a break with no clock-in — an orphan day no hours are read from. The
  server refuses an undo with a later punch on the day (`selfUndoLaterPunch_`,
  across midnight too) and the punch list shows the button on the last punch
  only. Verify: the F61 drive.

<a id="g33-getteammatestatus-is-the-low-privilege-view"></a>

- **`getTeammateStatus` is the low-privilege view.** Returns name +
  status + isSelf only. Adding email, employee ID, last-punch
  time, or tz to the response would leak data to non-managers who
  can call this. Add fields only after auditing what the Clock
  page actually needs.

  **AMENDED (22post C-3, 2026-09-28): the view's `status` can now be
  activity-derived.** A non-Philippines teammate who is active in the app with
  no clock-in reads `clocked_in` (`presenceDisplay_`). That was chosen over a
  new key so the view keeps exactly `{ name, status, isSelf, activeNotIn }` and
  ships no presence time. The time, `punchStatus` and `activityIn` ride the
  MANAGER dashboard only. The four-key pin (D-N10) and the editor test's
  allow-list both hold it.

  **AMENDED (cycle 26 Batch PD): the same boundary, drawn for partial days.**
  The Department Dashboard marks a day an agent worked only part of, with a
  Reason "for admins only". Two rules follow here. (1) THE REASON IS NEVER
  READ: every range on the tab is `CDR_PARTIAL_COLS` (3) wide from column 1
  — the reader's two reads and the data stamp's probe — and the pins drive a
  six-column tab whose `getRange` throws on anything past column C. Not
  "read and dropped": never asked for, so it cannot be logged, cached or
  shipped by a later change. (2) A REP'S PARTIAL DAYS GO TO THAT REP ONLY.
  `getCdrAgentMetrics_` returns them in a `partial` map BESIDE `agents`,
  never as a field on an agent's object — Team Metrics, the shift stats and
  the Dashboard all pass those objects on, and a field added there would
  ride every one of them. `getDashboardMetrics` takes `partial[emp.name]`
  and nothing else; the My Stats series marks only the caller's own point;
  Storage Health ships counts.

  **AMENDED (cycle 26 FQ7): a whitelist that copies an object.**
  `teamMetricsRepView_` names every field a rep may see, and for `outboundMeta`
  it named the object: `outboundMeta: full.outboundMeta`. That was a
  whitelist while the object held three scalars. FQ7 added
  `likelyMismatches` — colleague names — to the manager's object, and the
  rep view would have shipped them on the same line without a character of it
  changing. It is built field by field now (`available`, `error`, `through`),
  and the pin drives a manager payload carrying a pair through the view.
  **The check when adding a field to a nested object:** grep for who copies
  the parent whole.

  **AMENDED (cycle 26 DQ1, operator 2026-11-19): managers see their reps'
  partial days.** Batch PD kept a rep's marks to that rep, as the handoff from
  call-data-reporting asked. The operator decided managers should see them in
  Team Tools too. They ride ONE place: `reps[].partialDays` on the manager's
  Team Metrics payload (dates and shares, newest first), built from the same
  `partial` map of the cohort read. `teamMetricsRepView_` lists its fields and
  `reps` is not one of them, so the rule above still holds for a rep — the
  DQ1 pin drives a manager payload with marked rows through the view and finds
  no row, no date and not even `partialDaysUnavailable` in it. The Reason
  column is still never opened. **No figure is computed from the marks on
  Team Metrics** — the line under the table says so.

**AMENDED (26post Payor 1, F36 — operator 2026-11-24): a team total that one or two people make is theirs.** The rep view of Team Metrics shipped `teamTotals` whole, and since M1 that object carried the team's outbound calls — placed, connected, talk — which on this team are made by one or two bilingual reps. A "team" figure with one contributor is that person's figure. The operator's ruling: reps do not need it. `teamTotalsForRep_` copies the totals without any key that begins `outbound`, and rebuilds `adjusted` with only its intake half — Handled calls and Talk incl. outbound give the outbound figure back by subtraction, so they go too. The rep view carries no `outboundMeta` at all (the field-by-field copy FQ7 added went with it). Managers get the whole object, and a rep's OWN outbound calls on My Stats are untouched.

**AMENDED (Cycle 28 F29, 2026-12-15 — SF-8 of FO-27-4): a team total is theirs on ANY day one or two people made it — and a deny-list is not a whitelist.** F36 took the outbound totals out of the rep view by name, because one or two bilingual reps make them. Two things were left. (1) *The builder was still a copy.* `teamTotalsForRep_` copied every key that was not on its deny-list, so the next total added for managers would have reached every rep with no line of the rep view changing — the FQ7 lesson above, one level up. It is an allow-list now: the fields the rep page draws are named, and nothing else is sent. (2) *Every figure is one or two people's on a thin day.* On a weekend shift, a holiday, or any day two reps took calls, "Team: answered 41, missed 6" is those two colleagues' day, read by everyone. The My Stats team line has had a floor of three since it shipped (INV-124); the Team tab had none. Each group of figures now rides behind the count of reps who MADE it — a rung call, a call on the transfer report, a note, a timed intake form — and is sent only when nobody made it or at least three did. An unknown count is withheld, never assumed. The count is of contributors, not roster rows: a team of nine with two people on shift is a cohort of two. The payload says what it withheld and the floor it used, so the page draws a dash with the reason ("Fewer than 3 reps took calls in this day, so the team figure is not shown — it would be one or two people's own") rather than an empty cell that reads as missing data, and carries no floor literal of its own (g131). A trend day under the floor is nulled and marked; the per-day count is not sent, since "2" beside a date is itself the disclosure. The queue and department rows are no longer sent to a rep at all — the rep page never drew them, and a queue one rep transfers to is that rep's count. *Not changed:* the Dashboard's Team / Department card shows a period aggregate with no floor by the operator's decision of 2026-08-06, so the two surfaces now differ (FO-28-36, the operator's). **The check when a figure is labelled "team":** ask how many people it can be on the quietest day it will be shown for. Verify: the six "Cycle 28 F29" pure pins and the "F29 DOM (Cycle 28)" drive (INV-561).

**AMENDED (Cycle 28 F27, 2026-12-16 — FO-26-81): who is working is one rule.** Since 22post C-3 a member outside the Philippines team who is using the app counts as in on every live view (`presenceDisplay_`). Spanish auto-assign (SP1) asked its own question — an open punch on today's Timesheet — so a member present by activity was never given a request, and the two surfaces disagreed about the same person. `spanishWorkingMembers_` now asks `presenceDisplay_` with the member's Philippines flag and the presence map `spanishMembersOnShift_` reads once; on lunch or clocked out is never working, the Philippines team is by punches, and an unread presence map falls back to punches. Verify: "Cycle 28 F27 (driven)" (bitten) (INV-581).

<a id="g34-fire-and-forget-email"></a>

- **Fire-and-forget email.** Decision emails
  (`notifyEmployeeOfDecision_`), missed-punch alerts, and
  automated exports are wrapped in try/catch — the API call
  returns success even when the email fails. Failures are logged
  to `Logger.log` / `console.warn` only. `emailFromCallNote`
  is more careful: it sends first (failure returns
  `success: false`), then stamps EmailedAt / EmailDepartments /
  Subform metadata in a separate try/catch. A stamp failure AFTER
  a successful send is logged to console but the call still returns
  `success: true` so the rep doesn't re-send a duplicate.
  **Rep-initiated sends go through `sendRepEmail_(emp, opts)` (pilot
  round 1 + follow-ons):** all SIX routes — `emailFromCallNote` ×3,
  `sendExternalEmail`, `intakeSendPPD`, `intakeSendAcct_` — merge
  `repSenderOpts_(emp)` (From display name = **the agent's name ALONE** +
  Reply-To the agent; `{}` for a missing emp so the send proceeds with
  system identity — operator correction 2026-08-27: the former
  "· Universal Medical Supply" suffix was the WRONG company name and
  fired live on a pilot send — **the company is "UniversalMed Supply"**
  (operator-supplied 2026-08-27), and the same wrong form shipped in 14
  more user-facing strings (external email bodies, the public form page)
  before the sweep; the derived BRAND tripwire now bans the wrong literal
  across every shipped web-app file. Do not re-add an org suffix here —
  internal mail doesn't need one), then send via MailApp — or via
  GmailApp with `from` when the optional `REP_SENDER_FROM` alias is
  configured and validates against `GmailApp.getAliases()` (fail-safe:
  any problem falls back to MailApp). **The wrapper also self-BCCs the
  sending AGENT (operator 2026-08-27)** so they get their own copy in
  their inbox — a true Sent-folder entry in the agent's mailbox is
  impossible (the app sends as USER_DEPLOYING; only the DEPLOYER's Sent
  folder records the send, which the GmailApp path does when the alias
  is active). The self-BCC APPENDS to any caller bcc (the intake
  `INTAKE_BCC_EMAIL` shape), never clobbers it, and dedupes
  case-insensitively. Automated digests/alerts/exports
  deliberately keep the plain system identity. A NEW rep-initiated
  send should use the wrapper, never a bare MailApp call (pinned).
  **The SPLIT-SEND partial contract (cycle-17 C17-11):** a mixed
  dept+'Other' selection fires TWO sends; when the internal copy
  succeeded and the external/Other copy then failed, the call no longer
  returns a bare failure (which invited a duplicating full re-send) — it
  stamps EmailedAt for the DELIVERED internal depts only, writes the
  CallNoteEmail audit row with an `externalCopyFailed` marker, keeps the
  DR row/token live, and returns `success: true` + a `warning` telling the
  rep to send to the external recipient separately; the client surfaces
  the warning as a warn toast in place of the success toast.
  **NO mail inside the global ScriptLock (cycle-9 M-7).** A MailApp send
  is ~0.3–0.5s and every mutating write shares ONE lock with a 15s
  `waitLock` ceiling — an `'*'` training assignment looped the WHOLE
  roster's emails inside it. Nine locked mutators now defer their
  best-effort notification via a `notifyAfter` closure the `finally`
  invokes AFTER `lock.releaseLock()` (updateTimeOffStatus,
  managerSubmitTimeOff, submitCallNote, saveTrainingAssignment,
  acknowledgeDoc, issueDoc, releaseDoc, createCoaching,
  acknowledgeCoaching). A Node tripwire inventories every function
  touching `MailApp.` and fails CI on any locked try-region that
  reaches one outside a `notifyAfter` closure; the ONE allowlisted
  exception is `emailFromCallNote` (INV-42 — send-then-stamp is
  deliberately a single locked unit). New in-lock mail = move it to a
  post-lock closure or allowlist it WITH a reason.

  **AMENDED (cycle 26 F33): a reply on a thread is a send.** `MAIL_BCC_ALL`
  rides every mail the app sends because every send goes through
  `sendRepEmail_` or `appSendMail_`, and the MAIL-SWEEP pin fails on a third
  `sendEmail`. The two "resolved" replies (DR1, SP1) called
  `message.replyAll(…)` themselves — not a `sendEmail`, so the sweep never
  saw them and the BCC list never rode them. `appReplyAll_` (10_core) is the
  third sanctioned sender: it merges the BCC list (never an address the reply
  already reaches), sends as "UMS Team Tools" from the alias when one is set,
  and the sweep now counts `replyAll` / `reply` / `forward` too. Verify: the
  F33 pin (driven + derived) and MAIL-SWEEP.
  **AMENDED (28post Batch 4, 2026-12-23): an email CLAIMED before it is sent
  must be given back by every failure after the claim, not only a failed
  send.** The escalation email is limited to one per note a day by a row
  written before the send, so that two windows cannot both send it. The first
  draft gave the row back when the send failed and not when the NOTE could not
  be written: the rep's retry then said "they were already emailed", and
  nobody had been. Every exit between the claim and the send now gives it back
  (`mailfail`). **And where one action writes two stores, choose the order by
  what a failure between them leaves behind:** opening writes the list first
  and closing writes the note first, so neither says something the other
  cannot show. Verify: the "28post Batch 4" escalation pins (INV-620).

<a id="g35-callnoteemail-audit-row-is-deliberately-phi-free"></a>

- **CallNoteEmail audit row is deliberately PHI-free.**
  `emailFromCallNote` writes its audit row as
  `noteId=<uuid>; depts=<label>; recipients=<count>` — NOT the email
  subject (which embeds the patient name / TRX) or the raw recipient
  addresses. The shared AuditLog tab must not carry PHI; the `noteId`
  lets an investigator open the rep's own Sheet for full detail
  (INV-32 still holds — the row keeps `noteId`). Don't "helpfully"
  re-add the subject / recipients to this audit row.

<a id="g36-externalemailsent-audit-row-logs-only-the-recipient"></a>

- **ExternalEmailSent audit row logs only the recipient domain.**
  `sendExternalEmail` writes `recipientDomain=<domain>; type=...;
  pdfForms=...; interactiveForms=...; noteId=...` — NOT the raw
  recipient address (a customer's personal email is PII; for a patient
  it can be PHI-adjacent). The full recipient lives on the linked note's
  `subformData.externalEmails[]`, surfaced to the sending rep on their own
  card AND to a manager in the Team Notes Per-Rep view via the shared
  `cnExtEmailPillHtml_` pill (the manager-only recipient lookup — F20).
  Logging only the domain in the shared AuditLog is therefore intentional
  PII/PHI minimization, not a forensic gap.
  Same discipline as the PHI-free `CallNoteEmail` row above. The
  `FormTokenCreated` / `FormSubmissionReceived` audit rows follow the
  same rule (`toDomain=` / `fromDomain=` — the full recipient lives on
  the FormTokens row, reachable via the token), and the submission row's
  synthetic actor identity is likewise de-identified ("External
  recipient" + domain, never the recipient's name or raw address).

  **AMENDED (cycle 23 CN-3, 2026-10-02):** the internal composer's "Other"
  recipient mails the full note to any address, and its CallNoteEmail row
  recorded only "Other" and a count. It now records the recipient's DOMAIN
  (`otherDomain=`), the same rule; the address stays on the note itself.
  **AMENDED (cycle 25 F3, 2026-10-14):** "Other" takes a COMMA LIST, and the
  domain helper (`intakeEmailDomain_`) returns everything after the FIRST "@",
  so a second recipient's whole address rode into the log. The row now goes
  through `drRecipientDomains_` (one deduped domain per address — the Dept
  Request row's helper). Use the list helper wherever a field can hold several
  addresses.

  **AMENDED (cycle 26 F12): a reply-all goes to everyone on the message.** The
  Spanish resolved reply (SP1) carries the resolver's free-text note — which
  may name a patient — and it was a reply-all to the latest request message,
  with no look at who that reaches; the dialog said "to the requester". A
  copied outside address, an outside Reply-To or an outside requester got the
  note. `spanishSendResolveReply_` now reads everyone the reply can reach
  (`mailReplyAudience_`: From, Reply-To, To and Cc — the widest reading, by
  pattern, never by splitting on commas) and sends NOTHING when any address
  is outside `CONFIG.ORG_EMAIL_DOMAINS` (`spanishReplyLeavesOrg_`; nobody to
  judge is not "inside"). The resolver is told (`outside`), the audit row says
  `reply=outside`, Resolve selected counts it apart from a failed reply, and
  the dialog and the Admin toggle say who the reply reaches. The Dept Request
  reply carries no free text (the label, who and when), so it is unchanged.
  Verify: the F12 pin + the F11 + F12 DOM drive.

  **AMENDED (26post R2, operator 2026-12-01).** The Spanish assignment email
  was a count by design (22post C-8): no subject, sender or body could reach
  it. The operator reversed that — an assignee should see what they were
  handed — so it now lists each request (who it is from, when, its subject,
  the start of its text, its Gmail link). The request may name a patient, so
  the same line F12 drew for the reply-all is drawn here: the details go only
  to an address inside `CONFIG.ORG_EMAIL_DOMAINS` (`isOrgEmail_`), and anyone
  else is sent the count. The subject stays a count and the audit rows stay
  ids and counts. Pinned by the R2 notify drive.
<a id="g37-buildcallnoteemailhtml-must-esc-every-user-supplied-field"></a>

- **`buildCallNoteEmailHtml_` must `esc_` every user-supplied field.**
  The email-preview modal injects the server-rendered body raw via
  `innerHTML` (`cn/script_callnotes.html` `cnRenderComposerPreviewStep_`,
  the `${p.htmlBody}` slot). That's safe ONLY because every note field
  is HTML-escaped in the builder. Adding a new field to the email
  builder without `esc_` is stored XSS in the preview (and the sent
  email). Pinned by `test_cn_buildEmailHtml_escapesUserFields`.

<a id="g38-note-marker-formatting-runs-post-escape-and"></a>

- **Note marker formatting runs POST-escape, and its regexes are a
  client↔server MIRROR (operator 2026-08-25).** `cnFmtHtml_` (client) and
  `cnFmtEmailHtml_` (server) turn `**x**`/`__x__`/`==x==` in ESCAPED text
  into `<strong>`/`<u>`/`<mark>`(/inline-hex `<span>` for email — the
  CN_EMAIL_PALETTE rule), so the formatter can only WRAP inert text, never
  revive markup — the input contract is escaped text, always
  `cnFmtHtml_(esc(...))` / `cnFmtEmailHtml_(esc_(...))`, never raw. The
  three marker regexes are pinned BYTE-EQUAL across the two files (a
  MIRROR_INDEX entry — the INV-72 family), markers never span lines, an
  unpaired marker is content, and the CRM copy strips them via
  `cnStripFmt_` (the paste is plain text). The server applies it on the
  FREE-TEXT Resolution branch + the three digest issue lines only — the
  server-generated OOP details are never marker-processed (since 28post
  Batch 5 the rep's own words stand above them in the same Resolution, and
  those are: two parts, each by its own rule). Adding a
  marker = one `CN_FMT_RULES` entry + its server twin + the mirror pin.
  **LINE BREAKS are a SERVER-SIDE step and the ORDER is load-bearing
  (operator 2026-09-02).** The `.ce` fields are `white-space: pre-wrap`, so
  Enter stores a real `\n` that `textContent` carries to the sheet — but HTML
  collapses a bare newline, so a Resolution written as paragraphs reached the
  email (and its preview, which injects the SAME server body) as one run-on
  block while the CRM paste stayed correct. `cnNlBr_` converts them and
  `cnFmtEmailHtml_` calls it **LAST**: every marker regex is written
  `[^…\n]+` precisely so a pair cannot span lines, so converting first would
  delete the `\n` those classes exclude on and `**a\nb**` would silently start
  matching. The rule already existed inline on the OOP branch; both callers
  share the helper now. **It is deliberately NOT in the client `cnFmtHtml_`** —
  that formatter also feeds the note CARDS, which are `white-space: nowrap` +
  ellipsis one-line previews by design, and a `<br>` breaks out of that
  regardless of nowrap. The three OTHER sites that wrote the same replace
  inline (external customer/provider message body ×2, the form-submission
  table cell) were routed through `cnNlBr_` on 2026-09-04 as their own
  follow-on (NLBR-2 pins ZERO inline `\n`→`<br>` replaces in the server source; the
  helper also folds CRLF, a small widening for those three).

<a id="g39-metrics-client-must-esc-every-server-string"></a>

- **Metrics client must `esc()` every server string before `innerHTML`.**
  `metrics/script_metrics.html` renders `repName`, CDR agent names
  (`unmatchedAgents` / `rosterWithNoCdr`), and `data.error` /
  `err.message` into the DOM via `innerHTML`. Each MUST route through
  `esc()` (defined in `script_core.html`) — same discipline as
  `buildCallNoteEmailHtml_`'s `esc_`. CDR agent names originate from the
  shared CDR Report's `Agent Alias Overrides` sheet (written by the
  `call-data-reporting` repo), so they cross a repo trust boundary — an
  unescaped name like `<img src=x onerror=…>` is stored XSS in the
  manager's session. These were unescaped until the F5 fix; keep any new
  Metrics field consistent. The Metrics client also derives "today" from the
  employee roster timezone via `empTz()` / `isoDateTz()` (`script_core.html`)
  — never `new Date()` browser-local time — as do the Coverage planner +
  Punctuality date defaults since cycle 7 (L-5) — so offshore reps (IST/PHT) and
  near-midnight users see the correct day's CDR data, matching how Clock /
  Time Off / Manager / Export derive dates (F6).

<a id="g40-intake-offerings-catalog-is-read-a2-f"></a>

- **Intake Offerings catalog is read `A2:F` in a FIXED column order.**
  `getIntakeOfferings_()` returns the raw 2D array `[features, HCPCS,
  weightCapacity, seatType, pdfLink, imageUrl]` and `intakeFilterRecommendations_`
  indexes those positions directly (e.g. `row[1]` = HCPCS for substitution
  lookups, `row[4]/row[5]` = pdf/image of the substitution target). Reordering
  or inserting an Offerings column silently corrupts recommendations — keep the
  A–F contract, or update the engine + the fixture catalog in the tests
  together. The catalog is cached in-memory per execution (`_intakeOfferingsCache`).
  **THERE IS NO "DISABLED ROW" — the ONLY inert state is an EMPTY column B
  (HCPCS)**, because `intakeFilterRecommendations_` drops a row solely on
  `hcpcsNum === 0`. Surfaced by the cycle-16 F9 operator check: the live catalog
  held one scratch/exception row (`E1161`, capacity blank) that the operator did
  not consider a product, but the engine did — pre-F9 its unreadable capacity
  passed the weight gate for every patient, and post-F9 it is STILL eligible
  whenever **Q38 weight is blank**, since the fix guards with
  `if (patient.weight > 0)`. To retire a row: delete it, or clear its HCPCS
  cell. Do NOT just blank the capacity — that is the fail-closed path, which
  only suppresses the row for patients who HAVE a recorded weight.
  **RELATED, and unfixed: the engine's HCPCS ladder is K-code-only.**
  `hcpcsNum = parseInt(hcpcs.replace(/\D/g, ''), 10)` maps `K0821`–`K0864` to
  821–864, and `isGroup3 = hcpcsNum >= 848` encodes exactly that range — so an
  **E-code clears the Group-3 cutoff by arithmetic accident** (`E1161` → 1161).
  Nothing in the code states the assumption. Adding any non-K HCPCS to this
  catalog needs a deliberate decision (reject non-K rows? a real category
  column?) — it is an operator/clinical call, not a code one.

<a id="g41-an-operator-maintained-data-source-that-a"></a>

- **An operator-maintained data source that a DECISION ENGINE reads needs a
  shape check, and the fail direction on unreadable data must be CHOSEN (F9,
  cycle-16 — FIXED).** The PPD weight filter did
  `maxCap = parseInt(product.weightCapacityStr, 10); if (weight > maxCap) return false;`.
  `parseInt('')` is `NaN` and **every** comparison against `NaN` is false, so a
  blank / `'n/a'` / `'300-'` / `'-450'` capacity cell passed the filter for ANY
  patient weight — the engine read an unreadable capacity as **unlimited** and
  could recommend a chair that cannot carry the patient. Both branches now
  `isFinite`-guard and EXCLUDE the product.
  **The deeper defect was an inconsistency nobody had noticed: the same engine
  already had the opposite behaviour for the same class of missing data.** Forty
  lines above, a catalog with no `K0821` row returns `{standard:[], complex:[]}`
  rather than silently dropping the mobile-home constraint — fail closed. The
  weight filter failed open. When one function handles "catalog data I cannot
  read" two opposite ways, at least one of them is wrong; pick the direction
  deliberately and say so at both sites.
  **Fail-closed is silent, so it ships WITH a detector.** Excluding the row
  turns a data-entry slip into a chair that quietly stops being recommended, so
  `intakeCatalogIssues_` (pure, Node-pinned) names the offending SHEET rows in
  an "Intake Offerings catalog" card in Admin → Automation Health. It checks
  only what the engine actually reads and only what is objectively wrong —
  never taste: unreadable/inverted capacity and a seat type containing neither
  `s` nor `c` are ERRORS; a non-ASCII dash (`300–450` reads as a flat 300 cap,
  since the range branch splits on ASCII `-` only), a blank seat type and blank
  pdfLink/imageUrl are WARNINGS. A well-formed catalog produces ZERO issues, so
  the card genuinely reaches green — the cycle-15 rule for any health
  indicator. `getIntakeCatalogHealth_` carries `ok:false` on a failed read so an
  unreachable Intake store cannot render as a clean catalog (INV-129). The scan
  rides the SAME opt-in gate as the cycle-14 queue inventory (`scanCatalog`,
  default OFF) because it opens the Intake spreadsheet and
  `getAutomationHealthBadge` polls every 10 minutes PER MANAGER; it is
  deliberately NOT in `automationProblems_` (no daily nag, and the field is null
  on that path anyway). **Known limit: the detector requires a manager to OPEN
  the panel — it is not pushed.**

  **AMENDED (cycle 22 K1 + K3, 2026-09-23): a parser that REMOVES what it
  understood must fail on what is LEFT, never drop it.** The Area Eligibility
  grammar stripped the parenthetical from "Open (except Hawaii and Alaska)" and
  answered yes for Hawaii. Its radius branch removed the distance and the
  warehouse names and then looked only for a leftover uppercase state code, so
  "100 miles of Dallas except Oklahoma" read as a clean radius. And it read the
  FIRST distance in a cell and applied it to every name, so "100 mi of Dallas,
  50 mi of San Antonio" answered yes at 80 miles from San Antonio. Every one of
  those drops broadened a yes on a surface where a yes is a commitment. The
  distance clause is now its own unit (`oopRadiusClause_`): each distance
  governs the names after it, and any word left over beyond the connectives
  makes the clause unknown. A restricting Open parenthetical is unknown too.
  The operator's "Cannot read" list in Admin → System is where such cells
  surface. Verify: the K1 and K3 pins (the live phrasings still parse; the
  restricting ones do not).
  **The seat cell, read by WORD (cycle 22 I2 + I6, 2026-09-25).** The
  catalog's seat-type cell was read with a letter test (`includes('s')`), so
  "Captain's seat" read as solid AND captain. `intakeSeatKinds_` (and its client
  twin, held equal by a grid pin) reads word by word — s / solid, c / captain /
  captain's, filler words ignored — and an unknown word matches NOTHING and is
  named on the catalog card: the fail direction is chosen (exclude and say so).
  The codes that are solid whatever the cell says live in ONE list,
  `intakeInherentlySolidCodes_`, read by the engine and the validator alike.
  Verify: the I2 and I6 pins.

  **AMENDED (cycle 23 Batch 2, 2026-10-01): the operator's CONNECTIVES and
  QUALIFIERS are not rules.** Five more shapes read as a broader yes:
  (1) the STATES branch upper-cased every token, so "TX or OK" added OREGON and
  "TX in OK" Indiana — lowercase "or"/"and" are now connectives, and any other
  lowercase everyday-word token is not trusted as a code (KB-1); (2) a state
  beside the city clause ("listed cities, TX", "(TX)") parsed as T7's either-one
  union, whose state branch lifts out of pocket and opened a city-only item
  nationwide — the union now needs the operator's own "or" and no parentheses
  (KB2-1); (3) the Open parenthetical's deny-list could not be finished ("lower
  48", "continental US", "call to confirm") — every word must now ELABORATE
  "anywhere in the US", and a place name counts only beside an including-word
  (KB2-2); (4) "Dallas" matched inside "Dallas North", so the radius was also
  measured from Dallas, order-dependently — names match longest-first and
  consume their span (KB2-4); (5) a city row with a blank State matched that
  city in EVERY state — it is now "cannot tell" (KB2-5). Every one moves toward
  unknown, and unknown never lifts. Verify: the KB-1 and KB2-1/2/4/5 drives,
  bite-checked.

  **AMENDED (cycle 23 INT2-1, 2026-10-02):** the seat validator said a "Not
  solid" row "matches no seat branch" while the engine recommended it AS solid
  — a diagnostic that pointed away from the real effect (g142). With the
  negation read, the engine and the validator now agree.

  **AMENDED (cycle 26 F6): a marker's scope is what directly follows it, in
  its own cell.** A payor name can exclude a state ("UHC (all states other
  than TX)"), and the lookup ranks such a plan last and labels it "TX
  excluded". The reader matched an exclusion word and then took EVERY state
  from there to the end of the text — and the text was the name joined to the
  row's State and Company cells. So "UHC Community Plan Non-Dual", in the
  Texas section of the by-state table, read as a plan that excludes Texas: the
  word was "Non", the state was the next cell. `insPayorNameStates_` now
  takes only the states that DIRECTLY follow the word (`insLeadingStates_`: a
  list of states joined by "and"/"or", after at most a few lead-in words —
  "plans in", "the state of", "for members in" — ended by the first other
  word or the closing bracket); a word followed by anything else excludes
  nothing. And
  `insPayorMatch_` is handed the name and the other cells separately, each
  read for states on its own. Verify: the F6 pin — the grammar grid, the
  matcher, and the endpoint over a by-state table.

**AMENDED (26post Payor 1, F39 — measured on the operator's real workbook, 2026-11-24): the last section of a sheet has no next section to end it.** The by-state converter gives each plan the state of the section it sits in, and a section ends where the next one starts. The LAST one therefore runs to the end of the sheet, and whatever is added at the bottom lands in it. On the real Primary Medicaid tab four rows follow Wyoming's two — "Washington D.C MCOs", "Florida MCOs", "Traditional Medicaid in ALL Other States" and "MCO's in ALL Other States" — and all four were written with State = Wyoming. The lookup scores the State cell with the plan name, so the fallback rule for every unlisted state was ranked and shown as a Wyoming plan. The preview's misfiled-row notice caught the first two (their names name another state) and said nothing of the two that mattered. The scan had recorded this as F39 with the words "needs the real source exports to confirm which shapes occur", and that was right: of the four silent guesses it named, the real data showed one happening and three not.

What changed: after the last section start, a plan whose name BEGINS with another state starts that state (as a section's own first row does), an "all other states" row is filed as "Not state specific" wherever it sits and does not split the group around it, and an explicit "Not state specific" section at the bottom keeps what the sheet put in it. Mid-sheet a plan naming another state is still said and never moved (PT3). The preview now says each thing the section reading decides without being told: the sections that begin above their "not listed" row, the rows filed by their own name, the "all other states" rows, a state the sheet lists in two places (District of Columbia, twice, on that tab), the open end of the last group, and a sheet with only one or two sections. A payor file that was not converted at all says so even when no note is stored.

**THE LESSON: a finding that says "needs the real data" is a request, not a deferral.** F39 sat deferred for a cycle. One xlsx settled it in an hour, and turned up four things no reading of the code could: an untitled column of 567 acceptance cells, a state listed twice, a date in a code column, and ten spilled columns that made fifteen lines of preview noise.

**AMENDED (Cycle 28 F5, 2026-12-16): a third answer for a listed city — "cannot tell".** The operator's decision of 26post R7 made a listed city's Accepts cell serve unless it held a word of refusal, and the refusal list was the warehouse note's (`LOC_ACCEPTS_NO_`). That list knew "no", "not", "never", "except" — not the words a person writes when a city is only partly served: "N. Dallas only", "Downtown", "Excludes PMD", "Call to confirm". Each read as served, and the rep was told yes for every address in the city. The fail direction had been chosen for the whole cell (serve unless refused); it had not been chosen for a cell the reader does not understand, and the default answered for it. `locCityAccepts_` now reads three ways by token: a refusal (`LOC_CITY_REFUSE_` — the warehouse list plus won't, unable, closed, declines, discontinued, suspended, nobody …) is no, except no/not/none before a no-limit word ("No restrictions", "No minimum"); a part-of-city, exclusion or unsure word (`LOC_CITY_PART_`, `LOC_CITY_UNSURE_`) is "cannot tell"; a single letter counts only as the whole cell ("N" is no, so the "N." in "N. Dallas" is not); anything else serves, as the operator decided. The check answers yes when any row for the city serves, then "cannot tell" naming the cell and asking to confirm, then no; the city line says "cannot tell — confirm" under the warning. The vocabulary is the scan's guess at the real sheet's words, not a reading of it (FO-28-53 — the operator's: these lists, or ST4's typed column). Verify: "Cycle 28 F5 (driven)" (four mutations, all bit) and the 26post Accepts pin (INV-575).

<a id="g42-intake-ppd-controls-are-engine-safe-via"></a>

- **Intake PPD controls are engine-safe via CANONICAL-ENGLISH VALUES, not
  free-text (redesign Phase 2).** PPD questions render through TWO configs in
  `script_intake.html`: the legacy `INTAKE_PPD_TYPE` (`'yn'`/`'sev'`/`'num'`/
  `'text'`) AND the richer `INTAKE_PPD_CONTROL` (checked FIRST by
  `intakePpdRowHtml_`) for the new string-valued kinds — `choice` (single-select
  multi-button), `multi` (multi-select + optional exclusive option, comma-joined
  in OPTION order), `numunit` (number+unit), `reveal` (option → free-text box),
  `condition` (Phase-3 curated multi-select picker — a filter box over
  `INTAKE_CONDITION_LISTS[ctrl.list]` + option buttons + a selected-chip row + an
  "Add <typed>" escape for off-list values; value = comma-joined selected strings
  in `data-val`, round-trips exactly like `multi`), `ynreveal` (Phase-4 — a Yes/No
  whose `revealOn` reveals a sub-multi-select; value `''`/`No`/`Yes`/`Yes: SubA, SubB`
  — Q45 arthritis type), `ynnum` (operator feedback 2026-07-09 — a Yes/No whose
  Yes reveals a number-only field + unit text; value `''`/`No`/`Yes`/`Yes: 12 hours`,
  pure `intakeYnNumSerialize_`/`Parse_` Node-pinned — Q40 attendant hours, NOT
  engine-read). The same feedback round made `choice` groups render as separated
  pill buttons (the `multi` look — the joined segmented box wrapped awkwardly on
  Q2–Q6's long labels; CSS-only), added DISPLAY-ONLY `tone` per multi option
  (`warn`/`danger`/`no` selected-state colors on Q25/Q31a/Q34 — never part of the
  stored value, so the engine contract is untouched; Node-pinned tone map), and
  replaced the help glyph's native `title` with a tokened CSS tooltip
  (`data-tip` + `.intk-help::after`, hover + keyboard focus). EVERY
  kind serializes to/from a STRING via `intakePpdGetVal_`/`SetVal_`, so drafts,
  `intakeCollectPpd_`, the engine, and the email builder are unchanged. **The
  engine-critical questions Q25 (numbness), Q31a (stroke), Q34 (amputation) are
  now `multi` controls whose option VALUES are exactly the substrings
  `intakeDeriveClinicalFactors_` parses** (`Feet`/`Legs`; `Paralysis Left Arm`…
  comma-joined; `Left (Above Knee)`… with no stray `no`), Q38 (weight) is
  `numunit` (the engine parseFloat-parses it keeping the DECIMAL — cycle-8:
  the old `\D` strip turned "250.5" into 2505 lbs, failing every weight cap
  and reading as ≥285 for the Q39a mobile-home rule; units/commas still
  drop), and **Q39a (dwelling — operator rule
  2026-07-09) is an ENGINE-READ `choice`** (`House`/`Apartment`/`Mobile Home`;
  the engine substring-matches `mobile` → `livesInMobileHome`, and Mobile Home
  + weight under 285 lbs short-circuits the whole filter to **K0821 only** —
  the HOME constraint wins over the clinical gates by operator decision;
  ≥285 lbs / blank weight / no answer → standard logic; a catalog with no
  K0821 row → empty result). Never renumber around Q39a — the `39a` key rides
  stored answers + the engine, like 31a/33a. UNLIKE 31a/33a, Q39a COUNTS in
  the PPD progress ring/stepper (cycle-8: the bare-digit `mainQNums` filter
  excluded it, so a rep could see "45/45 complete" with the engine-critical
  dwelling answer blank — it's a full-weight primary question that's lettered
  only to avoid renumbering; the ring denominator is now 46). All of this is MORE reliable than the old free-text (no
  typos) and pinned by the Phase-0 engine-contract tests + the Phase-2 config
  drift-guard (`test/client/run.js` feeds the live config values back through the
  engine). **CANONICAL-ENGLISH VALUE RULE (load-bearing):** the stored value is
  always the option's English `v`; only the displayed `l` label is/ can be
  localized — the engine matches ENGLISH substrings, so a Spanish PPD emits the
  same engine-safe values (this also FIXED a latent bug where Spanish free-text
  never matched). **Phase 3 (shipped):** **Q29** (peripheral vascular disease),
  **Q41** (qualifying diagnoses), **Q42** (heart/lung), and **Q43** (neuro Dx) are
  now `condition` curated pickers backed by `INTAKE_CONDITION_LISTS`
  (`vascular`/`qualifying`/`cardiopulmonary`/`neuro`). Q29/Q41/Q42 are NOT read by
  the engine (display-only); **Q43 is engine-critical but read ONLY as
  truthy-vs-the-exclude-list** (`['no','n/a','none','','no.']`), so ANY non-empty
  curated (or custom-typed) value = valid neuro Dx and an empty selection = no Dx —
  pinned by the Phase-3 drift guard (feeds every `neuro` list value through the
  engine + asserts none collide with the exclude list). The condition lists are a
  **pure content constant SEEDED FOR CLINICAL REVIEW** — editable with zero engine
  risk; keep entries **comma-free** (the value is comma-joined). STILL free-text:
  **Q13** (falls — `isPositive` reads `'yes'`, result unused by the recommendation
  logic). NEVER change a Q25/Q31a/Q34 option value without re-running the
  drift-guard; NEVER reintroduce a bare `Yes`/`No` for those (it would feed the
  engine no location/side); NEVER add a Q43 `condition` option that lowercases into
  the exclude list. The server email builder already expects the comma-joined multi
  values (`INTAKE_PPD_YESNO_QS` coloring + the Q25/Q31a/Q34 chip split) — a
  server-only list, no client mirror; Q29/Q41/Q42/Q43 render as plain escaped
  comma-joined text (the `else` branch), so no server edit is needed. **Phase 4
  (shipped) — display-only polish, engine untouched, no server edit:** a hover-help
  glyph on select labels (`INTAKE_PPD_HELP`, e.g. Q32 spasticity), conditional-hide
  of secondary rows (`INTAKE_PPD_REVEAL` → `intakePpdApplyReveals_`, e.g. Q33a shows
  only when Q33=Yes — hidden rows are cleared), the Q45 `ynreveal` control (arthritis
  type sub-multi), and a Q37 numunit `parse:'height'` that normalizes a feet-inches
  entry (`5'1"` → `61`) to total inches on blur (`intakeParseHeightInches_`, pure).
  None of Q32/Q33a/Q37/Q45 are engine-read, so no drift-guard is needed; the pure
  serialize/parse helpers are Node-pinned. Optional Q31a body diagram DEFERRED.

<a id="g43-the-intake-payload-s-labels-are-always"></a>

- **The intake payload's LABELS are always the English bank — the email is
  English whatever language the form was completed in (operator 2026-09-04,
  FIRED LIVE: a testing agent sent a PPD to the Power dept with Spanish
  labels).** The server renders `payload.rows` verbatim (that is how the
  notes section and the amend banner got in with zero server edits), so the
  ROWS decide the email's language, and both collectors
  (`intakeCollectPpd_` / `intakeCollectAcct_`) used to read the bank by the
  DISPLAY language. They now read `INTAKE_PPD_Q.EN` / `intakeAcctBank_(form).EN`
  (+ `INTAKE_PPD_NOTES.EN`), pairing each English label with the answer
  collected by qNum / index from the rendered form — safe ONLY because the EN
  and ES banks are positionally equivalent, which INTK-EN pins (same qNums at
  the same positions; same PMD/PAP lengths). Answer VALUES were never the
  problem (the CANONICAL-ENGLISH VALUE RULE); free text stays as typed.
  `language` still records the COMPLETION language — the Sent tab re-renders
  against it and the amend replay is language-matched — and the in-app
  confirm list (`intakeRecwarnLabel_`) stays localized: only what LEAVES the
  app is forced English. Pinned by INTK-EN + INTK-EN-DOM (both collectors
  driven under `lang = 'ES'` in jsdom).

<a id="g44-intake-email-builders-must-esc-every-patient"></a>

- **Intake email builders must `esc_` every patient field; the justification
  is the ONE raw exception.** `intakeBuildPpdBodyHtml_` / `intakeBuildAcctBodyHtml_`
  inject the body into the preview modal via `innerHTML` and into the sent
  email, so every answer/label is `esc_`'d (INV-89; pinned by
  `test_intake_buildPpdBody_escapesAnswers`). The recommendation
  `justification` is server-generated (a fixed vocabulary + `Left`/`Right`
  hemiplegia side) and intentionally carries inline markup (`<strong>`,
  underline span), so it is injected raw — never put a user-supplied value into
  a justification string. HCPCS / pdfLink / imageUrl (from the Robin-owned
  Offerings sheet) are still `esc_`'d in attributes defensively.

  **Batch 5 (2026-09-18, F-27): the rule is now held SERVER-side.** Until
  then the server rendered whatever LABEL text arrived in `payload.rows`, so
  "the labels are always English" was a CLIENT convention — the one thing a
  client cannot be trusted to keep, and exactly what failed live. The server
  holds `INTAKE_PPD_Q_EN` / `INTAKE_PPD_NOTES_EN` / `INTAKE_PMD_Q_EN` /
  `INTAKE_PAP_Q_EN` (00_config.js), builds every preview and send's rows from
  the bank plus the client's ANSWERS map (`intakePpdRowsEn_` /
  `intakeAcctRowsEn_`, reproducing the client collectors' walk — headers,
  the indent-derived secondary flag, the notes pseudo-question), labels the
  amend banner from it (`intakePpdLabelEn_`), and reads `payload.rows`
  NOWHERE. The banks are a byte-for-byte client↔server MIRROR and the F-27
  pin holds them equal by value; a drift costs a wrong LABEL in an email and
  never a refused send, so the mirror is the cheap side of g120's question.
  Edit the client bank, then copy it across.

<a id="g45-intake-pmd-pap-layout-is-duplicated-client"></a>

- **Intake PMD/PAP layout is duplicated client↔server — keep them equal.**
  The server `INTAKE_PMD_LAYOUT` / `INTAKE_PAP_LAYOUT` (email rendering,
  authoritative) and the client `INTAKE_PMD_CLIENT` / `INTAKE_PAP_CLIENT`
  (input rendering) carry the same HEADER/CHECKBOX/SECONDARY row sets (the
  client headers are 0-based; the server's are 1-based — they differ by +1).
  A Node tripwire (`intake — client render layout mirrors the server`) fails CI
  if they drift. Adding/removing a PMD/PAP question means updating BOTH the
  question banks (client `INTAKE_*_Q`) AND both layouts. Same discipline as
  `LEAVE_DEDUCTION_CLIENT` ↔ `getLeaveDeduction_`.

  **AMENDED (28post Batch C, 2026-12-29): a new question goes LAST in its bank.**
  An answer is known by its question's number — in a saved draft, in the stored
  submission, in Sent and in an amendment — so a question put in the middle
  gives every later answer of an older form the wrong question. Append it, and
  say where it is drawn with `placeAfter` (client) and `PLACE_AFTER` (server):
  the optional Medicare ID is the last question of both forms and is shown under
  the secondary insurance. A question most forms leave blank goes in
  `OMIT_BLANK_ROWS`, so the email does not carry an empty row. Pinned by the
  "28post Batch C" order and email pins (INV-635).

<a id="g46-intake-account-yes-no-toggles-read-write"></a>

- **Intake account Yes/No toggles read/write through `.intk-yn` groups
  (deferred #10).** PMD/PAP account answers are gathered by
  `intakeAcctGetVal_` and re-applied by `intakeApplyAcctAnswers_`, both of
  which handle ANY `.intk-yn` group: a checkbox-style toggle stores
  `TRUE`/`FALSE`, while a select-style toggle marked `data-ynsel` (the
  `['', 'Yes', 'No']` shape, e.g. PAP's CPAP-history conditional) stores
  `Yes`/`No`. The server `INTAKE_PMD_LAYOUT` / `INTAKE_PAP_LAYOUT` select
  keys are UNCHANGED — only the client input control changed shape, so the
  layout-mirror tripwire still passes. New account Yes/No fields should
  reuse the `.intk-yn` (+ `data-ynsel` where a Yes/No string is needed)
  pattern rather than a raw checkbox/select.

<a id="g47-call-notes-sheet-enrollment-one-click-auto"></a>

- **Call Notes Sheet enrollment — one-click auto-provision (or manual).**
  A rep has no Call Notes panel until column L (`CallNotesSheetId`) of the
  Employees roster has their per-rep spreadsheet ID. `getCallNotesSheet_(emp)`
  throws "Your call-notes Sheet is not configured" if missing; the
  client renders the enrollment-missing splash. A manager can now
  one-click enroll a rep from **Call Notes → Admin → Call Notes
  Enrollment**: `provisionCallNotesSheet(repEmpId)` (manager-gated,
  locked, INV-110) creates a fresh Spreadsheet owned by the deploying
  account, provisions the `Notes` tab with `CN_HEADERS`, writes the new
  ID into column L, invalidates the roster cache, and audits
  `CallNotesProvision`. It is **idempotent** — a rep who already has a
  sheetId is returned unchanged; it NEVER clobbers an existing Sheet
  (that would orphan their note history). The manual path (Robin copies
  the template Sheet and pastes the ID) still works for anyone who
  prefers it; auto-provision just removes the per-rep busywork.
  **The "is this rep enrolled?" predicate is `cnEnrolledSheetId_(row)` — the ONE
  reader of column L (cycle-9 L-11 → cycle-12 F14, now enforced).** It returns
  the trimmed id or `''`, so a WHITESPACE-ONLY cell reads as NOT enrolled
  everywhere. History worth keeping: the test was hand-written 21 times and 11
  copies tested RAW truthiness (`if (!sheetId) continue;`) while 10 trimmed, so
  such a cell made the two groups DISAGREE — the trimmed group correctly showed
  the rep the enrollment splash and offered the Admin provision button, while
  every untrimmed cross-rep walk called `openById(' ')`, threw into its per-rep
  try/catch, and **silently omitted the rep from the aggregate** (tag taxonomy,
  tag trends, the tag-transform walk, cross-rep search, shift stats, the
  unresolved-action badge, the CN export, team metrics, the EOD digest) — or, in
  Storage Health, reported a false "unreachable per-rep Sheet" for a rep who
  simply is not enrolled. A manager reading any of those numbers had no way to
  know a rep was missing. A Node tripwire now bans EVERY raw
  `EMP.CALL_NOTES_SHEET_ID` read outside the predicate (the only exemptions are
  the predicate body and `provisionCallNotesSheet`'s `setValue` WRITE) — the
  INV-142 / INV-154 boundary pattern. The employee-object builders
  (`getEmployeeInfo_`/`lookupEmployeeById_`/`submitFormByToken`) route through it
  as `cnEnrolledSheetId_(row) || null`, preserving their `null`-when-absent
  contract exactly.

<a id="g48-a-failed-note-count-read-must-be"></a>

- **A failed note-count read must be SURFACED, never rendered as 0 (cycle-12
  F5).** `countCallNotesInRange_` swallowed every error as `return 0`, which is
  indistinguishable from "the rep logged zero notes" — so `cnNoteCoverage_`
  produced 0% and the Clock shift-strip rendered "0% logged" in CRIT tone plus
  a **"File N missing"** CTA where N was every answered call, telling a rep to
  redo work they had already filed. Use the outcome-carrying
  **`cnCountNotesResult_(emp, from, to)` → `{count, unavailable, unenrolled}`**
  for anything user-facing. **`countCallNotesInRange_` NO LONGER EXISTS (A4,
  cycle 13).** F5 kept it as "a thin numeric wrapper for the callers that only
  want the number", but there were none — the sole remaining references were its
  own two tests, which ASSERTED it returns 0 on an unreadable Sheet. That left
  the silently-degrading variant alive under the most obvious name, pinned by
  tests enshrining the exact behaviour F5 existed to remove, waiting for the
  next author to reach for it. There is now ONE count path by construction; take
  `.count` off the result and decide what to do with `.unavailable`, which is
  the whole point. `unenrolled` (no
  Sheet configured, INV-35) is deliberately DISTINCT from `unavailable` (the
  Sheet exists but could not be read) — only the latter is an error. Every
  coverage surface nulls `noteCoverage` and sets `noteCountUnavailable` /
  `noteCountPartial` on an unavailable read, all THREE result caches skip their
  `put` on a degraded round (the L-3 / INV-129 rule), and the clients render
  "notes unavailable" / an em dash instead of a confident zero. This is the
  cycle-10 "error reads as empty" class (D1/D2a) in the one server helper it
  had never been applied to.
  **TWO SURFACES ESCAPED THAT SWEEP UNTIL CYCLE 16 — and the reason is worth
  knowing, because it is how the next one will escape too.** The sentence above
  ("every coverage surface") was written against the set of functions that CALL
  `cnCountNotesResult_`, and both misses were outside it:
  (a) **`managerGetShiftStats` counts INLINE** — it needs flags, emails and the
  completion median off the same read, so a count-only helper cannot serve it,
  and it therefore appeared in no search for the helper. Its per-rep catch
  swallowed the failure and pushed the rep with `totalNotes:0`, every
  `flagCount` 0 and `emailsSent:0`, then computed `noteCoverage` from that zero
  against the rep's REAL CDR answered count — so the manager's END-OF-SHIFT
  PERFORMANCE table showed a rep whose Sheet could not be opened identically to
  one who logged nothing all shift, CRIT-toned 0% badge included. It now carries
  `notesUnavailable` on the stats object, nulls the coverage, and the client
  renders an em dash across all six note-derived columns (Notes / Action /
  Training / Review / Emails / Median — they all come from that one read) with
  the sort comparator returning −1 so they group with the other unknowns.
  (b) **`getTeamMetrics` nulled the PER-REP coverage but computed the TEAM total
  unconditionally**, so the rail row said "partial — at least one rep Sheet was
  unreadable" while the hint four lines below it rendered a confident
  "Team-wide coverage below 80%" from the same contaminated numerator.
  **The generalizable rule: an aggregate is a coverage surface even when it
  never touches the helper.** Ask what a function DERIVES from a best-effort
  read, not which helper it calls.

  **AMENDED (Cycle 28 F96c, 2026-12-16): the Log's filter chips.** After a
  read of today's notes failed with none held, the chips under the stack
  each read 0 — beside tiles that still showed the day's counts, which a
  reviewer saw in `cn-log-error-light-wide.png`. A chip whose population
  could not be read now shows a dash titled "Today's notes could not be
  loaded" (`aria-label` "not loaded"), and a good read counts again. Verify:
  the DOM drive "Cycle 28 F96(c)…" (bite-checked).

<a id="g49-a-value-written-to-a-data-attribute"></a>

- **A value written to a `data-*` attribute comes back DECODED — never re-render it
  raw (cycle-18 F1).** `setAttribute`/an HTML attribute stores TEXT, so the parser
  entity-decodes it on the way in and `getAttribute` hands back the decoded string.
  Write `data-x="&lt;img&gt;"` and you read back a literal `<img>`. That is fine for a
  comparison, a URL (`encodeURIComponent` re-encodes) or a `textContent` sink, and it is
  **stored XSS the moment the value re-enters `innerHTML`** — which is exactly what the
  roster and decision KB blocks did on every mode switch, Expand and decision answer
  (INV-193). Three rules: (a) a stored SOURCE gets re-escaped on read through one named
  boundary (`kbFenceSrc_`), never at each call site; (b) if you re-escape the source you
  must also re-escape every SIBLING channel the render MATCHES against (`data-opt`,
  `data-path`, `data-name`) or the comparison silently stops matching — the failure looks
  like a dead button, not like an escaping bug; (c) the INVERSE case exists too — a CSS
  attribute selector matches the DECODED value, so a selector built from escaped parsed
  data must be decoded first (`kbFenceDecode_`). **Attribute escapers are also easy to
  under-build:** `kbRosterAttr_` escapes quotes but NOT `&`, which is correct here only
  because every consumer compensates — an attribute that is compared against parsed data
  needs the `&` too. The glossary block is the SAFE shape to copy: it uses `setAttribute`
  + `textContent` throughout, so decoding is harmless by construction. A pin for this class
  cannot live in the pure harness — it has no HTML parser, so it cannot decode; use the DOM
  harness.

<a id="g50-root-data-compact-is-the-pop-out"></a>

- **`:root[data-compact]` is the POP-OUT, not a viewport breakpoint (A2,
  cycle-13; FOUR MORE instances found and fixed in cycle-16 F3).**
  `data-compact="1"` is set from `?compact=1` by the pop-out button (INV-38); it
  says nothing about how wide the window is. Cycle 13 found three components
  that declared a fixed multi-column grid plus a `:root[data-compact]` override
  and NO media query, so they never stacked on a phone: `.m-layout`
  (`1.4fr 1fr` with a 42px hero numeral — and `metrics/script_metrics.html`
  carried **zero** media queries, on a REP-facing tab), plus the shared
  `.telemetry` strip and `.coach-kpis`, both `repeat(4, 1fr)`. The shell's own
  breakpoints (`styles.html` 1023px / 540px) adapt `.metric-grid` and
  `.emp-grid` but never reached these. Fixed with real media queries —
  `.m-layout` stacks at ≤720px (before either column gets narrower than the
  hero numeral), `.telemetry` + `.coach-kpis` go 2×2 at ≤540px.
  **Cycle 16 found FOUR more, all MEASURED at 390px rather than reasoned about:**
  `.kb-wrap` 280px tree / **70px reader** (a fixed `280px` track does not
  yield, so the `1fr` column absorbs the entire shortfall — and
  `kb/script_kb.html` had **zero** media queries, the same shape as metrics in
  cycle 13, on the rep-facing mid-call lookup tool); `.cnv-trio` 114 / 104 /
  94px on the app's most-used form; `.intk-row` 157 / 157px on a 46-question
  clinical intake; `.cnv-row` holding a 130px fixed label column. All now carry
  breakpoints (kb ≤720px; trio 2-up ≤720px then stacked ≤480px; intk-row
  ≤560px — the existing 760px query stacks the PPD *layout*, which still leaves
  ~350px per half, so 2-up only fails further down).
  **Pop-out geometry is unchanged because `:root[data-compact] .cnv-row` is
  specificity `(0,3,0)`** — `:root` pseudo-class + `[data-compact]` attribute +
  class — not `(0,2,0)` as this entry claimed until cycle 16. It out-specifies a
  `.cnv-row.full` media rule at `(0,2,0)`; VERIFIED BY MEASUREMENT (compact at
  480px and 700px both still render `84px 1fr`), which is the only way to be
  sure of a specificity claim you are relying on.
  **A grid that stacks in compact almost always needs a viewport breakpoint too
  — the two triggers are independent.**
  **Pinned by the A2 tripwire, which since cycle-16 F3 SCANS THE RULE rather
  than asserting three known fixes** (it previously hard-checked `.m-layout` /
  `.telemetry` / `.coach-kpis`, which is exactly why four more accumulated with
  CI green — the INV-179 lesson, and the same promotion A1/A11 got in cycle-13
  batch 5). It derives its file set from `A11Y_SCAN_PARTIALS` + `styles.html`
  and brace-matches every `@media` block.
  **Cycle-17 C17-1 (High, test integrity): the scan's regex was BLIND to
  `styles.html` in effect** — it matched only the bare `:root[data-compact]`
  the partials write, while every one of styles.html's ~67 compact overrides
  writes `:root[data-compact="1"]`, so the shared stylesheet contributed ZERO
  selectors and the file-set claim above was untrue (the `checked >= 8` floor
  was satisfied by the partials alone; INV-179's "a derived scan is only as
  wide as what it derives from", in regex form). The regex now matches both
  attribute forms, and the 9 obligations styles.html then surfaced were
  resolved per-selector: `.actions` (the LIVE punch grid — four fixed tracks
  at every real viewport) and `.field-row` (modal field pairs) gained REAL
  540px breakpoints; DEAD compact overrides for `.actions-grid`, `.ledger`
  (×3), `.ts-summary`, `.leave-balance-row` were REMOVED (INV-184 — zero
  markup emits them); `.preset-grid`'s compact `grid-template-columns` was
  dropped (it re-stated the base's identical tracks — a gap-only change that
  read as a re-columning). Carve-outs, all deliberate:
  `A2_INVERSE_OK` now holds THREE entries — `.rail-flags` (widens 2-up → 4-up
  in the pop-out — the INVERSE of stacking, so no breakpoint is owed),
  `.ts-recent-row` (base `auto 1fr auto` — content-sized tracks, one flexible
  middle; the compact override only drops the leading icon column), and
  `.hero` (the only live consumer, `.dash-hero`, sets `display:block`, so the
  base 2-col grid never applies — verified by the 390px clock scenario) —
  and `A2_INTRINSIC` (a base using `auto-fill`/`auto-fit`/`min()`/`clamp()`
  already reflows — `.m-kpi-grid` is `repeat(auto-fill, minmax(140px,1fr))` and
  its compact override exists only to PIN 3 columns). The last is a property
  of the RULE, so it lives in the rule, not the allowlist.
  **A side effect worth remembering: stacking a row can EXPOSE a latent
  overflow elsewhere in it.** Stacking `.intk-row` moved the help glyph to the
  end of a full-width question, and its `left:-10px` / 58vw tooltip then ran
  past the row — measured as document `scrollWidth` 468 against a 390 viewport,
  i.e. the whole page scrolled sideways. Right-anchoring the bubble inside the
  same breakpoint restores 390/390. Re-measure `scrollWidth` vs `clientWidth`
  after any stacking change; a squeezed layout and an overflowing one look
  identical in a screenshot.

<a id="g51-a-same-day-compare-between-a-config"></a>

- **A "same day" compare between a CONFIG.TIMEZONE stamp and a MANAGER-tz
  "today" must CONVERT the stamp first (post-deploy `runAllTests`, 2026-09-02).**
  `nudgeCoaching` wrote `NudgedAt` via `fmtDate_`/`fmtTime_` (Asia/Kolkata) and
  guarded "once per day" with `nudgedAt.substring(0, 10) === todayIso` where
  `todayIso` is the Chicago day. Kolkata is 10.5 hours ahead, so from 13:30 CDT
  every afternoon the stamp reads TOMORROW's date and a second nudge is
  allowed; the next Chicago morning the stale stamp matches and a fresh nudge
  is refused. `coachStampDayMgr_(ts)` parses the stamp in `CONFIG.TIMEZONE` and
  formats it in `CONFIG.MANAGER_TIMEZONE`; both the guard and the dashboard's
  `nudgedToday` flag use it. The suite caught it only because the run happened
  after 13:30 CDT (the same frame class as the editor-test hazards). Any new
  "did this happen today" check over a `fmtDate_` stamp owes the same
  conversion. Pinned in PR4-1.

  **AMENDED (cycle 26 F53): whose day.** The handbook app copies Team Tools'
  readers, and with them `fmtDate_` — Team Tools' storage timezone, India.
  It used that for its OWN days: a plan's due day against today, and the day
  a sign-off was made. Its readers are the whole domain and its project is
  in Chicago (appsscript.json; the reminder trigger's 8 am), so a plan due
  on the 13th read "Overdue" from about 12:30 pm Central ON the 13th.
  `hbDay_` formats in `Session.getScriptTimeZone()`; `fmtDate_` stays for
  what the app writes into Team Tools' tabs. Verify: the F53 pin, which runs
  with real timezones and a clock set to 1 pm Central.

  **AMENDED (cycle 26 F31): the pay-period close card was a third frame.**
  `getPayPeriodClose` computed today with `fmtDate_` — CONFIG.TIMEZONE, India
  — while `checkOpenPunches`, which shares its grace constant, uses the
  manager's timezone. From about 12:30 pm Central the card was a day ahead: a
  period was "(just ended)" on its last afternoon, the card and the 8 am scan
  disagreed about which days were open, and a day exactly thirty days back was
  "past the 30-day edit window: hand-edit the Timesheet" while Day Edit, which
  judges by the REP's own today, still took it. And it captioned the list
  "Dates in IST" — the dates are Timesheet dates, each in that rep's roster
  timezone. Today is the manager's now; `editable` is judged by each rep's own
  today (`roster[].todayIso`), which is what Day Edit will do with the click;
  and the caption names the roster's zone when there is one, says "each date
  is in that person's own timezone" when there are several, and claims nothing
  otherwise. Three frames, as the family heading says — the fix was to name
  which one each number is in.

  **AMENDED (26post R11, operator 2026-12-08): a time written into an EMAIL is
  read by a person too.** The Dept Request and Spanish resolved replies said
  "marked resolved … on Dec 8, 2026 1:02 AM IST" — `CONFIG.TIMEZONE`, the
  storage frame, with its zone label — to a team that had resolved it at
  1:32 PM Central. Both stamp through `mailStampNow_` now, in
  `CONFIG.MANAGER_TIMEZONE`, and a pin bans any zone-labelled `formatDate` in
  the storage frame alone. Verify: the 26post R11 pin (INV-481).

<a id="g52-the-test-roster-rows-keep-their-fixture"></a>

- **The TEST roster rows keep their FIXTURE timezones, and setup restores them
  (operator 2026-09-02).** The ALL-CST runbook says "every agent row →
  America/Chicago", and the operator applied it to `TEST_IN_001` /
  `TEST_PH_001` too — but the suite hardcodes `Asia/Kolkata` / `Asia/Manila`
  for them (the IST/PHT fixtures ARE the multi-timezone coverage, kept by
  design). Four tests failed on the frame mismatch (a fixture ClockOut written
  on the Kolkata date while `recordPunch` read today in Chicago; the note-hour
  bucket expected in Kolkata). `setupTestEnvironment` now restores column H on
  re-onboard exactly as it restores the email, so a flipped test row heals on
  the next run. Do not flip the TEST rows by hand; if you do, nothing breaks
  beyond one red run.

<a id="g53-a-best-effort-overlay-whose-absence-is"></a>

- **A best-effort overlay whose ABSENCE is reassuring must announce itself
  (F4, cycle-16 — FIXED).** `getCoveragePlan`'s PTO read was wrapped in
  `catch (e) { /* best-effort — coverage still renders */ }`. Best-effort was
  the right call (a coverage grid with no PTO overlay still beats no grid), but
  SILENT was not: with `ptoMap` empty **every rep counts as working**, so the
  hourly strip renders green/adequate on a day half the team is off, and the
  "All business hours meet the N-rep minimum" all-clear becomes *guaranteed
  rather than earned*. A planner whose entire purpose is understaffing
  detection had, as its failure mode, the single most reassuring answer it can
  give — with no signal anywhere in the response for the client to render.
  It now returns `ptoUnavailable` (additive; an older client ignores it), the
  manager view shows a `role="alert"` banner stating PTO is not reflected and
  the bands are an UPPER BOUND, and the green all-clear is downgraded to a
  neutral "No understaffed hours found — but time-off data is missing, so this
  is not an all-clear." **The test to apply to any `catch` around an overlay:
  if the empty overlay makes the output MORE reassuring rather than less, the
  degradation must be visible.** Same family as the note-count entry above and
  INV-129; the difference is that here the swallowed read feeds a *judgement*
  (a staffing band, an all-clear) rather than a number, so suppressing the
  judgement matters as much as flagging the data.
  **Two more instances (cycle 22 A4 + A6, 2026-09-25):** a failed tag-taxonomy
  load rendered "No tags in use yet" (an `{error}` payload) or a blank pane (a
  transport failure left the slot `null`), and a failed ClientErrors read
  reported "No client-side errors" — both read as the reassuring answer. The
  taxonomy failure now lands as `{error}` and renders "could not be loaded —
  this is not an empty list"; `clientErrorsSummary_` carries `error` beside its
  zero count, and the System finding and the detail panel say "could not be
  read". Verify: the A4 and A6 pins, and the `admin-tags-fail-light-mobile`
  scenario.
  **Two more (cycle 22 I4 + D8, 2026-09-25):** the intake Sent tab skipped a
  submission tab it could not read and showed the rest (or "No matching intake
  submissions") as complete; Team Training dropped a failed source and read
  "no assignments". Both now name what could not be read — the Sent tab via
  `failedTypes`, the dashboard via `trainMgrSourceWarnHtml_` ("incomplete, not
  empty") — and the quiz editor keeps the current Reference link as its own
  option while the article tree is unavailable, so saving cannot unlink it.
  **And the health dot itself (follow-ups, 2026-09-25):** an unreadable
  ClientErrors tab was named on the panel but counted as zero errors on the dot
  and in the digest; `automationProblems_` now emits it as a problem.
  **AMENDED (cycle 23 HR-3 / MAIL-3 + MAIL-4, 2026-10-01): a SEND is a read
  too.** `coachSendMail_` returns `false` on a failed send (it never throws),
  and the weekly recap counted every call as sent; four other digests caught a
  failed send, logged it and stamped a clean run. A delivery that did not happen
  now stamps the job's failure (`stampAutomationError_`), and the clean stamp
  lands only after the send. Verify: the HR-3/MAIL-3, MAIL-4 and CORE-02 drives.
  **AMENDED (cycle 23 METUI-1 + KBUI-1 + ADM-11, 2026-10-01): three more
  absences that read as answers.** The Metrics alert badge was CLEARED by a
  failed poll and by a CDR read that could not be done — "the team is fine" for
  "could not tell"; it now keeps its last verdict on both (`getMetricsAmbient`
  ships `unavailable:'cdr'`). A Reference search the server failed (`{error}`
  returned) rendered "No matches" plus "Request an article on this", in the tab
  and in the mid-call drawer; it now renders the failure, carrying the server's
  message only (g146). A note's lifecycle history ignored the server's
  `truncated` flag, so a history the bounded scan cut short read as the whole
  one; it now says older history was not scanned. Verify: the KBUI-1, METUI-1
  and ADM-11 DOM pins.
  **AMENDED (cycle 23 SP-3, 2026-10-02): a failed STATE read is not an empty
  state.** The Spanish Inbox's manual-resolve and claim maps returned `{}` on
  any read failure — so a resolve tab that could not be read put every resolved
  request back on the pending list, and a claims tab that could not be read let
  the steal guard pass and auto-assign treat every request as unclaimed. No tab
  yet still reads as empty; a FAILED read now throws. The pending list fails as
  a whole on the resolve map, and on the claims map it renders with
  `claimsUnavailable` named in both headers and Auto-assign disabled; a claim,
  release or auto-assign refuses ("nothing was assigned"). Verify: the SP-3
  pins (both maps driven over a throwing sheet; the auto-assign refusal).
  **AMENDED (cycle 23 CN-5, 2026-10-02): a stream that read only PART of its
  source is partial.** The patient timeline searched the live Notes tab only,
  and a capped search said nothing, so a patient whose older notes had been
  cold-archived showed a short history marked complete. It now reads the
  archive (archived notes are marked), and a search that hit its 200 cap ships
  `truncated`, which the timeline names in `truncatedSources`. Verify: the CN-5
  drive.

  **Seams cycle 24 F2 (2026-10-05):** the EOD digest was the MAIL-4 sibling
  nobody converted — a failed reminder send or an unreadable rep Sheet reached
  only the log, then a fresh heartbeat read healthy. It stamps
  `CallNotesEodDigest` (one message naming both counts), and clears it only on
  a run that REACHED a rep: most hours match nobody, and an idle hour would
  wipe a failure before the 9am failure digest reads it. Verify: the Seams F2
  drive.
  **Cycle 25 F4 + F5 (2026-10-14): the rest of the siblings.** The weekly and
  urgent digests' shared sender caught a MailApp throw and only logged it, so
  both stamped a healthy heartbeat and CLEARED their error key after sending
  nothing; it now returns `{ error }` and both stamp it and withhold the
  heartbeat. The five retention / archive / reconcile jobs (`purgeOldCallNotes`,
  `archiveOldCallNotes`, `purgeArchivedCallNotes`, `reconcileCallNotes`,
  `purgeExpiredFormData`) logged a run that died and a rep Sheet they could not
  open — the audit row then read like a clean run with a smaller count, and the
  dispatcher cleared two of their keys after the swallowed failure, so the only
  trace was a stale line blaming the trigger (g142). Each now stamps under its
  job-table action (the "FAILED on …" line beside its liveness line), names the
  skipped reps, counts them on the audit row, clears on a clean run, and owns its
  key in `TRIGGER_HANDLER_JOB_KEYS`. Verify: the F4 and F5 (cycle 25) drives.
  **Cycle 25 Batch 3b (2026-10-14): three more ways a quiet record read as
  healthy.** (F60) A digest with NO heartbeat was the fresh-deploy posture for
  ever, so a trigger that was never created, or a job that died before its first
  stamp, never reached the dot. Once the triggers have been installed longer than
  the digest's window (`AUTOMATION_TRIGGER_OWNER.at`, through
  `digestNeverRanOverdue_`), the missing heartbeat is stale, and the line says
  "no run on record since the triggers were installed" rather than inventing a
  last run. An install with no record keeps the old posture. (F54) The Dept
  Request reply scan reads at most `DR_REPLY_SCAN_MAX` threads an hour, newest
  first. Past the cap the oldest open requests were never read, and the run
  still cleared `DeptReplyScan`. It now stamps how many it left unread. (F57)
  The Admin "Reconcile Sheets" button ran the nightly job itself: it wrote the
  `CallNotesReconcile` audit row, refreshing the job's run-ledger liveness, and
  cleared its failure, so one press hid a dead 5am trigger for another 30 hours.
  The button now calls `reconcileCallNotesNow` (audit action
  `CallNotesReconcileManual`, outside the run ledger). It never touches the job's
  key, and its toast names the reps it could not open. Verify: the F60, F54 and
  F57 (cycle 25) drives.
  **Cycle 25 F24 (2026-10-14): the reminders modal.** It read "No upcoming
  reminders" while the list was still loading, and again after the read failed,
  so a rep took a real scheduled call to be gone. `schedFetch_` now keeps the
  read's error, and the modal says Loading, Could not load (with Try again), or
  — after a failed refresh — the last list read under a note. "No upcoming
  reminders" is said only for a list that came back empty. Verify: the F24
  (cycle 25) DOM drive.
  **Cycle 25 F40 (2026-10-14): the Training Answers tray.** A failed read left the
  tray empty, which reads as "no manager has answered yet". It now says it could
  not load, keeps any answers read before, and asks again on the next Log visit.
  Verify: the F40 (cycle 25) DOM drive.
  **Cycle 25 F53 + F56 (2026-10-14): Metrics.** My Stats ignored `cdrUnavailable` and
  `trendUnavailable`, so it showed the quiet "No call data found" card for a read failure
  and left out a sparkline it could not read without saying so. Both now state the
  failure. And a server `{error}` on a background refresh repainted a painted last-good
  view as an error card; it now keeps the view and toasts, as the transport-failure
  path did. Verify: the F53 and F56 (cycle 25) DOM drives.
  **Cycle 25 F47 (2026-10-14): QA sampling.** `qaSampleRecordings` swallowed an
  unreadable exemption list and an unreadable roster. The pick then sampled
  exempt agents, or ignored targets, and still read as a clean target-aware pick.
  The answer now carries `unread`, the audit row names the inputs, and the toast
  warns. Verify: the F47 (cycle 25) drive.
  **Cycle 25 F30 (2026-10-14): the manager cross-rep search.** It kept the
  newest 500 matches and dropped the rest with no flag, so a broad search read
  as complete. The result now carries `total` and `truncated`
  (`CN_MGR_SEARCH_CAP`), and the count line says "Showing the newest 500 of N".
  Verify: the F30 (cycle 25) drive.

  **Cycle 25 E1 (ST2, 2026-10-15): the class closed by construction.** Every
  instance above was fixed one job at a time — a job that caught its failure,
  or skipped a rep Sheet, and then cleared its key or said nothing. Now every
  automation job (each `installAutomationTriggers` target and each
  `TRIGGER_GROUPS` handler) gates, then ends through `runAutomationJob_(KEY,
  body)`, and the body RETURNS an outcome: `ok` (clears), `idle` (an hour or a
  recipient list that proves nothing — neither stamps nor clears), `partial`
  (stamps, names what it skipped, reads "ran only in part" on the dot and as a
  warning on the System tab) or `failed` (stamps). A throw is a failed run; a
  body that returns NO valid outcome is recorded as failed, so a new job cannot
  bring the silence back. The stamp and clear primitives have no other callers
  than the recorder and the dispatcher's own checks. Two jobs with a finding of
  their own (the open-punch scan, the self-test) are marked `ownFinding`, so
  their failure is said once. Verify: the four ST2 (cycle 25 E1) pins — the
  contract driven, the derived net over every job, the partial reading, and each
  job's status choice.
  **Cycle 25 E1 follow-ups (2026-10-15): the delivery log's own absence.** A
  delivery row that could not be written used to reach only the Logger, so a
  failing log read as "nothing was sent". `logDigestDelivery_` now counts the
  lost row (`DIGEST_DELIVERY_LOG_FAILS`) and the Email deliveries panel names it
  — on a missing tab too, the case where it matters most. Verify: the E1
  follow-ups write-failure pin.

  **AMENDED (cycle 26 F17 + F25 + F28): the contract's outcome must be the
  TRUE one.** One contract for every job (E1) closed "a job that says
  nothing"; three jobs still said the wrong thing. (F17) The monthly check's
  grace days — "before the 3rd its absence is normal" — were a `return` out of
  the whole job, so the failure the accrual job STAMPED on the 1st was not
  reported until the 3rd. The grace days now hold back only the liveness line.
  (F25) The hourly call-data read-ahead said `ok` although its year-to-date
  transfer window was never kept (the cache put threw — see g157); it was
  `partial` every hour for ever on a deployment without the OPTIONAL Transfer
  tab, and `failed` every hour on one with no CDR store at all. It now reads
  the totals the Dashboard reads, calls a window that was read but too large
  to keep a partial run (named), treats a missing optional tab as no failure,
  and is `ok` where there is no store. (F28) The pay-week reminder acted only
  in the exact hour, with no record of having sent: a 9 am run that was
  missed lost that period's reminder silently. It now sends at or after the
  hour, once per person per day (`PAY_WEEK_REMINDER_SENT`), so a later run
  makes up a missed or failed one; and with its toggle off it returns `ok`,
  because `idle` leaves a stamped failure in place and nothing else would
  ever clear it. Rule of thumb: `idle` is for "nothing to do this time";
  "switched off" and "not set up here" are `ok`. Verify: the F17 pin, the PF1
  read-ahead pin, the P1 email-job pin.

  **AMENDED (cycle 26 F5 + F37): a source that was not read must be named.**
  The payor lookup searches every payor table as one. A table whose tab had
  not been imported yet, or held no rows, was skipped with a bare `return` —
  and a search that then found nothing told the rep the plan "isn't in the
  payor sheet" and to follow the TRY rules: a claim about every table, made
  after reading some of them. `searchInsurancePayors` now returns `coverage`
  — every configured payor table as searched (rows read, rows left unread),
  missing or empty — the client names a table that was not searched above the
  cards, and a no-match under a gap says it is NOT YET "plan not listed" and
  withholds the TRY instruction. The same batch found the server building a
  warning (`noteWarning`) that no client code read: an import's standing note
  could be lost with nothing on screen. It is shown now, as a sticky warning.
  Verify: the F5 pure pins (server and client) and the F5 DOM drive; the F37
  client pin.

  **AMENDED (cycle 26 F54): a trigger reads nothing.** The handbook's daily
  reminder run ended `return { sent, failed, overdue }` — and on a store that
  would not open, `return { error }`. Run from the editor that is a log line;
  run from its trigger it reaches nobody, and the app has no health surface.
  Every path past the owner check now writes `HANDBOOK_REMINDERS_OUTCOME`
  (status ok / partial / failed / off, the counts, the first error) — and
  `running` at its start, which is what a run the platform cut off leaves
  behind. Team progress shows the last run beside "Reminder emails are on",
  and says so when NO run is on record. The same batch: one run at a time (a
  claim taken under the lock, held past it, fifteen minutes at most); the
  sent list written as the run goes; and the link made the deployed address
  (`/dev` → `/exec`, or the `HANDBOOK_URL` property). Verify: the two F54
  pins and the F54 DOM drive.

  **AMENDED (cycle 26 F47 + F55): the handbook page.** Three boot reads ended
  `if (!r || r.error) return;` with an empty failure handler, and each "nothing
  loaded" state was drawn as an answer. Sign-offs: no "I've read this" on any
  section for the whole visit (the comment claimed the button was offered),
  home's My reading a loading bar that never ended, and re-reads missing from
  "Due for you". Training: "Nothing is due — you're up to date" and an empty
  count for a reader with an overdue plan — and one failed open of the
  Training page REPLACED the plans home had loaded. Bookmarks: "Nothing
  bookmarked yet" under "Kept in your account". Each read now keeps its
  failure apart from "not loaded" and from "loaded, and empty": the bar, the
  shelf, Due and Saved say "could not be loaded" with a Try again; the rail's
  Training count reads "?"; a refresh that fails keeps the plans that loaded
  and says they may be out of date; Saved shows a loading bar until its answer
  arrives. A failure after a good load still changes nothing (g129). F55, the
  same shape: a kept copy of the chapters shown because the server could not
  be reached was marked by a toast that left after 3.5 seconds — superseded
  text for the whole visit with nothing on the page saying so. It is a banner
  now, there for as long as the copy is, with a Try again that replaces the
  copy, the contents and the text on screen. Verify: the three F47 DOM drives
  and the F55 kept-copy drive; the visual scenarios `handbook-failed-light-wide`,
  `handbook-saved-failed-light-mobile` and `handbook-stale-dark-mobile`.

  **AMENDED (cycle 26 F30): the activity record could fail without a trace.**
  Every gesture ping appends a row to ActivityLog, best-effort: the presence
  stamp must not depend on its record. But "best-effort" was `console.warn`
  and nothing else. `recordPresence` returned `success: true` whether or not
  the row was written; `recordActivityCounts` returned `success: false`
  through a success handler that ignored its argument. So the counts in a lost
  row were gone (the page only put them back when the CALL failed), and if
  appends kept failing — a protected tab, the workbook at its cell limit —
  Day Edit and Team Punches read "No app activity recorded" for everyone,
  indefinitely, with nothing anywhere saying why. Now: both endpoints return
  `logged`; the page restores a send's counts on `logged: false`
  (`actSent_`), dropping blocks the server would refuse as too old; each lost
  row increments `ACTIVITY_LOG_FAILS` (the DigestDeliveries counter's shape);
  Automation Health reports it for 48 hours after the latest; and the two
  activity views name it on a day the failures touch — "none recorded" is
  then not "none happened". The counter does not know about later successes,
  which is why it ages out rather than clears.
  The same batch found two quieter losses in the nightly condense: a day was
  summarised at 2 am although the server still takes a block up to six hours
  old, so an evening's counts arriving at 2:30 were decoded and then skipped
  for ever (a day is now condensed only once it ended more than that long
  ago); and a counts-only row sent just after midnight on a day the rep never
  pinged was keyed for purging by its own day, which is never summarised — it
  is purged by the days of the blocks it names.

  **AMENDED (cycle 26 FR3 + FR4): a kept last-good view must say it was
  kept.** The stale-while-revalidate tabs paint the last complete round and
  refresh behind it; when the refresh fails, keeping the painted round is
  right — and saying nothing about it is this gotcha again, because the
  absence of a notice reads as "this is current". Two places did: **Team
  Punches** re-reads today's app activity on every select, and a failed
  re-read left the earlier bars under the note "App activity is clicks and
  keystrokes…" (the failure message was written only for a day with nothing
  kept); and the **Spanish inbox**, where a transport failure toasted but a
  server `{error}` on the stats, and either list half failing in the
  background, were silent. Team Punches now prefixes the note with how old
  the bars are (`tcalActStaleText_`, timed from `TEAMACT.at`); the Spanish
  inbox says "showing last loaded" once per round (`spanishRefreshFailed_`).
  **The check when you keep last-good:** find the branch that keeps it and ask
  what the page says there.

  **AMENDED (cycle 26 FX5 + FX6): two more absences.** `searchMyCallNotes`
  keeps the newest 200 matches and has shipped `truncated` since cycle 23 —
  added for the patient timeline, which reads it. The rep's own Search view
  never did: a search with five hundred matches read "200 results", and the
  older calls were simply not there. It now says "Showing the newest N
  results … there are more. Narrow by date range to see older ones", as the
  manager's cross-rep search has since F30.

  `getTimesheetData` has shipped `archiveError` since TC2-9, and the calendar
  beside it says so (seams F8). The pay-period tile — total hours against a
  target, "all complete" — drew the same payload without a word, so a period
  whose older days sat in an archive that would not open read as a short one.
  The tile carries the same note now. (Day Edit also receives the field and
  does not draw it: its date range never reaches the archive.) Verify:
  `FX5 DOM`, and the `FX4 + FX6` pin.

**AMENDED (26post Payor 2 — measured on the operator's real tables, 2026-11-24): a search answer made of weak matches, and a blank cell that is simply not drawn, are both absences that read as answers.** The real search endpoint was driven over the five converted payor tabs (about 2,900 plans). (1) The scorer counts a row that shares ONE word with the query, and nearly any plan name a rep can type shares "health", "plan" or "care" with hundreds of rows: "bright health" — a plan on no sheet — came back as eight cards for Aetna plans and "Showing 8 of 795 matches". The operator's rule for a plan that is not listed (follow TRY) was given only when a search shared no word with any row, which on these tables almost never happens. The server now counts the plans that hold EVERY word (`full`, `insPayorHasAll_`); when there are none the lookup says so above the cards, gives the rule, and calls the cards the nearest names; beside plans that hold every word, a card that holds some is marked; the count a rep is told to narrow is of plans with every word. (2) `insPayorRowObj_` keeps only the cells that hold a value, so a code the sheet leaves blank for a plan was missing from the card — about one code cell in six, and 44 plans with every code blank. A rep looking for that code could not tell "blank on the sheet" from "not shown". Each card now names its blank codes (`insPayorBlankCodes_`), and a plan with every code blank says so on the card itself. Pins: the Payor 2 driven pins + three DOM drives.

**AMENDED (Cycle 28 F68, 2026-12-11): the job that sends payroll said ok when it had not.** `sendAutomatedExport_` caught every failure — no manager address, a Sheet that would not generate, an attachment or a send that threw — emailed a failure notice, and returned nothing; `runDailyExportCheck` then ended `ok`. So the one sign that a period's export never arrived was an email, and where the cause was the mail itself (no recipients, the day's quota) there was no sign at all. The function now returns how it ended, and the check ends `failed` through the run-outcome contract with each failure named by `automatedExportFailure_`: the period, the cause, whether the export Sheet exists all the same (so nobody re-runs it and makes a second), and whether the failure email itself could not be sent. The heartbeat is still stamped — the check ran; the stamp says the export did not. Left as they are: an export that was not generated at all still ends `ok` ("no punches" is fine; FO-28-6 asks about the unreadable-archive case). **And it stays said (FO-28-7, operator 2026-12-11):** the export is attempted only on the morning after its period ends, so the NEXT morning's check had nothing to do, ended `ok`, and cleared the stamp — the failure was on the health dot for about a day. Each failure is now recorded by period (`EXPORT_FAILED_PERIODS`) and the check keeps ending `failed`, naming it, until a manual export covers the whole period (or the same period is sent on a re-run); a list that cannot be read ends the run `idle`, so the stamp stands rather than being cleared on a guess. RULE: a helper that catches its own failure RETURNS it, and a job that runs daily over a once-a-period task must remember the task's failure itself — its next run is not evidence the task was done — a `catch` that only emails has told nothing the job can count. Verify: the pure pin "Cycle 28 F68" (INV-547). **AMENDED (28post, 2026-12-29):** the unreadable-archive case is closed (FO-28-6) — the export's builder RETURNED its refusal, and the sender read every refusal as "nothing to send", so a payroll export that did not happen was mailed as an empty one and the check ended `ok`. Only an answer the builder marks `nothingToExport` is benign now. RULE: where one return value carries both "nothing to do" and "could not do it", mark the harmless one, so a refusal added later fails loudly. And a period whose Sheet the managers were sent is not kept as owed (FO-28-12).

**AMENDED (Cycle 28 Batch 4 — F14, F34, F60 — 2026-12-14): three places a run that went wrong read as one that went well.** (1) *The jobs table.* A heartbeat row's Status came from its own `stale` / `neverRan` flags, so a job that ran this morning and stamped a failure — or a partial run — read "OK" in the table, directly under the finding that named it. A fresh heartbeat says the trigger ran; the row now also reads the problem list by its `errorKey` and says "Failed", or "Ran in part", with the finding's own text (INV-489). (2) *The delivery log.* `DIGEST_DELIVERY_LOG_FAILS` counted rows the log could not write, and the Email deliveries fold was its only reader — an admin who did not open that fold saw a clean dot over a log with holes in it. It is one `deliveryLog` line on the problem list for 48 hours after the latest failure (INV-265). (3) *The handbook's reminder run.* A run the platform cut off on a Friday left a `running` record for the next run to find and report (FO-26-95); Saturday's run, which sends nothing on a weekend, wrote "not sent" over it, and Monday's run found nothing to report. A run that sends nothing now leaves a run in progress alone and carries a cut-off one as `cutOffPending` until a run that sends reports it (INV-553). Verify: the "Cycle 28 F14", "F34" and "F60" pins.

**AMENDED (Cycle 28 Batch 5 — F77, F37 — 2026-12-14): an empty picker, and a flag drawn from a day nobody holds.** (1) *The employee list.* `getEmployeesList` answering `{error}`, or failing, drew "Pick an employee…" over nobody in Issue Docs and an empty board with an empty filter in Coaching — a manager read it as "no employees". Both now say "Could not load the employee list" with the reason, and what that leaves incomplete; the next good read clears the sentence without touching the form (INV-557). (2) *Team Punches' activity flags.* The activity store keeps 14 days; Team Punches reaches 30. For a day older than the kept activity the read ANSWERS — with no rows — and the flag rule read that as "no app activity while clocked in" for every clocked-in Philippines-team row. Day Edit already asked whether the day is held; Team Punches did not. One guard, `actDayHeld_(read, dateIso)` (not `noLog`, and not before `keptFrom`), is asked by both, and `managerGetTeamActivity` ships `noLog` so the page can tell "no log exists" from "nobody was active" (INV-187). RULE: before drawing a judgement from a read, ask whether the read COVERS the thing judged — an answer with no rows is not coverage. Verify: the two "Cycle 28 F37" pure pins and the "Cycle 28 F77 DOM" drive.

**AMENDED (Cycle 28 F62a, 2026-12-17): a busy lock at a run's start is not a failed run.** The handbook app's reminder run claims its run under the handbook lock. It waited the page's 10 s and, refused, stamped the outcome `failed` — over a record that said another run was IN PROGRESS — and emailed the admins. A slow 8 am (a long run the day before still writing, a busy reader burst) produced a failure alert about nothing and erased the evidence of the run that was working. The claim now waits `HB_REMINDERS_CLAIM_WAIT_MS` (60 s; a trigger, not a page, is waiting), and `hbWithLock_` says `busy` when refused. Busy while the outcome reads `running` and `hbRunCutOff_` says it is not cut off → the run returns skipped and writes nothing. Busy with no run in progress, or with a cut-off one, still fails: then whatever holds the lock is what a person should look at. RULE: an outcome a run writes about itself must not overwrite one that describes another run. Verify: "F62(a)" (driven with a busy lock that records its wait; INV-602).

**AMENDED (Cycle 28 F52b, 2026-12-17): an added source that cannot be read must not shrink the answer.** "Who took these calls?" counted only the DQE rows — inbound calls — so a rep who only placed calls that day was never suggested. `qaActiveDaysFor_` now also reads the CDR Report's Outbound Calls tab, by header and over a date span, into the same per-day map. The read is best-effort in ONE direction: an absent or unreadable tab sets `outbound: false` and leaves the DQE answer exactly as it was — it never fails the read and never empties a suggestion — and the page says so ("the Outbound Calls tab could not be read, so only inbound calls were counted"), so the narrower answer is not taken for the whole one. RULE: when a second source WIDENS an answer, its failure returns the narrower answer, labelled — never no answer. Verify: "F52(b) (driven)" (bitten) (INV-607).

**AMENDED (Cycle 28 Batch 18 — SF-10, 2026-12-17): a warning the server sends must have a reader.** The payor import built `importDateWarning` ("the table was replaced, but its import date could not be saved") and sent it, and the page never showed it; the preview's `currentNoteError` was the same. The toast now includes the import-date warning and the preview says it cannot tell whether the standing note changes. A derived net checks that every server property named …Warning(s) is read by some page; …Error properties are FO-28-71. Verify: the SF-10 drive and net (INV-535).

<a id="g54-an-unknown-duration-is-not-the-same"></a>

- **An UNKNOWN duration is not the same as an elapsed one — never substitute
  "now − start" for a missing END timestamp (F8, cycle-16 — FIXED).**
  `getDeptRequests` computed a request's elapsed minutes as
  `(resolvedMs && createdMs) ? resolved − created : (createdMs ? now − created : null)`.
  Read the fallthrough carefully: it fires not only for an OPEN request (where
  "how long has this been waiting" is exactly right) but also for a request
  marked **resolved** whose `ResolvedAt` cell is blank or unparseable — where the
  honest answer is "unknown". That row then reported its **full age** as its
  resolution time, and because the age grows every day, it inflated the
  department's `avgMinutes` and `medianMinutes` a little more on each read,
  forever. Those are the numbers the per-dept SLA targets (`DR_SLA_TARGETS`) are
  chosen against, so the corruption feeds back into the thresholds. It is
  reachable two ways: a manual sheet edit, or a failure between
  `markDeptRequestResolved_`'s two `setValue` calls. The fix is one line —
  branch on the status FIRST, and yield `null` when a resolved row has no usable
  end stamp. **The general rule: when a duration needs two timestamps and one is
  missing, the result is `null`. A plausible substitute is worse than a gap,
  because a gap is visibly a gap and a substitute silently becomes data** —
  the same instinct as the note-count and PTO-overlay entries above, applied to
  arithmetic rather than to a read outcome.

  **AMENDED (cycle 26 F34): a lower bound is not a length.** M1's "Avg talk
  excl. intake" took each timed intake form's seconds (first input to send)
  out of the rep's talk time and the form out of the call count. A form's
  time is the LEAST its call can have lasted — the call began before the
  first keystroke and usually ran past the send. When the forms averaged
  less than the rep's own average, removing those "calls" RAISED the
  average: forty calls at 4:00 with forms of 60 s and 90 s read "Avg talk
  excl. intake 4:09", on the panel that exists to explain a long talk time.
  `metricsAdjusted_` now gives the figure only when the timed forms averaged
  longer than talk ÷ answered (`isec × ans > ttt × timed`), and ships that
  average (`attSec`) so the line reads "3:25 · 4:00 with them" — both on the
  same sum, where the actual "Avg talk" above is the sheet's own ATT column
  and can differ by a second. An amended intake send no longer logs a form
  time at all (`intakeNoteTimedSec_`): correcting a sent form is not a call.
  **The check:** before subtracting an estimate from a measure, ask which
  way the estimate is biased, and what the result reads as when it is small.

<a id="g55-timetomins-returns-null-never-nan-and-an"></a>

- **`timeToMins_` returns `null`, never `NaN` — and an ARITHMETIC caller must
  guard EXPLICITLY (A3, cycle-13 — FIXED).** It used to return `NaN` on an
  unparseable Timesheet TIME cell, which is the worst possible sentinel here
  because every `NaN` comparison is FALSE and `NaN` arithmetic is contagious:
  `getPunctualityReport` did `if (lateMin > grace) late++; else onTime++;`, so a
  bad row fell through to the else and was scored **ON TIME** — and its
  earliest-punch pick (`mins < r.days[d].in`) was also false against `NaN`, so
  ONE bad row pinned the whole day even when a valid ClockIn existed on it;
  `calcHours_` returned `NaN` and `totalHours += NaN` turned an entire
  timesheet's total into `NaN`. Now `null`, so the callers' explicit
  "not computed" branches fire: punctuality `continue`s, the timesheet counts
  the day INCOMPLETE (**not** 0 hours — that would understate payroll
  silently), the dashboard sparkline and the calendar omit it. `calcHours_`
  propagates `null` for a corrupt CLOCK pair but a corrupt LUNCH pair only
  drops the deduction (the "no lunch recorded" shape) rather than voiding an
  otherwise-valid day. **THE TRAP:** `getCoveragePlan` does
  `dayDelta * 1440 + timeToMins_(...)`, and `x + null` **coerces to `x`** —
  placing the rep's shift at midnight, strictly WORSE than the `NaN` it
  replaced (which merely dropped them from the buckets). Any new caller that
  does arithmetic on the result needs an explicit `=== null` check, not a
  truthiness test (`0` is a valid midnight). Pinned by the A3 behavioural +
  caller-shape tripwires and the `timeToMins_nullOnUnparseable` smoke test.

<a id="g56-color-mix-for-a-semantic-colour-must"></a>

- **`color-mix` for a SEMANTIC colour must interpolate `in oklab`, never
  `in oklch` (V-1, cycle-12 visual audit — FIXED).** The four `-deep` aliases
  declare correct fallback hexes (`--warning-deep: #8a4500` amber,
  `--danger-deep: #8a1f1f`, `--success-deep: #0b6e40`) and then an `@supports`
  block replaces them with a `color-mix`. With `in oklch` the hue interpolates
  **on the polar arc**, and light-mode `--ink` (`#0f1623`) sits at hue ≈264, so
  amber (h 70) travelled 70→0→264 — *through red*. Measured in Chromium before
  the fix: `--warning-deep` resolved to **hue 354.8 (RED)**, `--danger-deep` to
  330 (magenta), `--success-deep` to 204 (cyan); `--info-deep` was fine only
  because blue already matches `--ink`'s hue. Dark mode mixes 25% against
  `--paper-card` and was correct, so **the same token was a different hue family
  per theme** across 254 consumers — concretely `.actions .sec.act-lunchout`
  painted Lunch Out destructive-red in the default theme. All four now use
  **`in oklab`** (rectangular, no hue arc): worst remaining drift 10°.
  `--selection-bg` / `--border-strong` / `--ring-focus` deliberately stay on
  `in oklch` (hue-safe — they mix with `transparent` or a low-chroma neutral
  pair). Two things made this invisible: reading the token file suggests the
  fallbacks are what ship, and the `--muted-2` tripwire measures LUMINANCE,
  which a pure hue rotation leaves untouched. Now pinned by the V-1 tripwire
  (source-level `in oklab` + a computed ≤20° hue-drift bound, both modes) —
  don't add a `-deep` alias, or "correct" a fallback hex, without re-running it.

  **AMENDED (cycle 26 FO1): "deep" goes the other way in the dark.** In light
  mode a `-deep` tone is the semantic colour mixed toward the ink — darker, for
  text on the colour's own `-soft` tint. In dark mode the tokens mix it toward
  the PAPER instead, which is darker too: the handbook reader's CRITICAL
  callout kicker (`--danger-deep` on `--danger-soft`) measured 3.34:1, under
  axe's 4.5 for 10.5px text. It was found by accident — a scenario added for
  another reason happened to shoot a section with a CRITICAL callout in dark
  mode without high contrast, which none had. The first fix was a rule for
  the kicker alone (`color-mix(in oklab, var(--destructive), var(--ink) 30%)`,
  the light mode's recipe), leaving the token as it was (the watch-out kicker
  is at 4.53:1 and passes). Verify: axe on
  `handbook-stale-dark-mobile` (section 0.11), which fails without the rule.
  **A second instance, the same day, found by CI and not here:** with that
  scenario on section 0.11, CI's axe failed an HCPCS code chip
  (`a.kb-hcpcs`: `--info-deep` on `--info-soft`, 4.34:1 in dark mode,
  measured) that the SAME command had passed locally — axe reports a contrast
  it cannot fully determine as "incomplete", not as a violation, and which
  elements those are depends on the browser build. The chip was given its
  own dark rule — and the NEXT run failed the "Updated" badge, the same pair
  again. The pair is the problem, so the fix moved to the pair: inside the
  reader (`.kb-main`, `.kb-article`) the three `-deep` tones are redefined for
  dark mode, mixed toward the ink, and every consumer follows; the
  per-consumer rules are gone, and Team Tools' app-wide tokens are untouched.
  Every text element of nine dark handbook screens was then measured directly
  (its colour against its composited background) rather than trusted to the
  local gate: nothing under 4.5 but three masthead labels at 4.50, which CI
  has always passed. A local axe PASS is not CI's; a colour pair is measured,
  and fixed where the pair is defined.

  **AMENDED (cycle 26 FP2): the fix moved to the token.** FO1 fixed the three
  tones inside the reader, because the reader was what axe was pointed at. The
  numbers were the same everywhere else: with the contrast sweep kept in the
  matrix (g116), Team Tools' dark screens showed `--info-deep` (#5995c0) under
  4.5:1 on 75 scenario-pairs — avatars, claim pills, "you" tags — and
  `--danger-deep` (#bd5261) on 57: "Overdue", "4 overdue", "1 escalated", the
  critical KPI delta, 3.99:1 on a PLAIN card, not only on a tint. The dark
  block's own comment said the tones "read as lighter shades against the dark
  canvas", and its pre-color-mix fallback hexes are lighter; the color-mix
  under them mixed 25% toward `--paper-card`, which is darker. So the recipe
  now mixes toward `--ink` (30%; `--info-deep` 35%), for all four, and the
  reader's scoped copy is deleted — one definition. Computed from the token
  file as the browser computes it (the FP2 pin) and held to 4.5:1 in every
  palette; in Console the lowest pair is now 7.08:1 on its own tint (it was
  3.32:1). Two things to know when you
  use a `-deep` tone: in dark mode it is now LIGHTER than its base, so (1) as
  TEXT it is safe on a card, the canvas and its own tint, and (2) as a FILL
  its text must be a token that flips (g170) — four hover fills use it, and
  one of them carried a literal white.

<a id="g57-a-var-x-fallback-on-a-token"></a>

- **A `var(--x, fallback)` on a token the tokens partial DEFINES is banned (design
  handoff C4, PR 1 — 2026-09-02).** A redundant fallback is a second source of truth
  for the value: `var(--success-deep, var(--accent))` meant "green" in one file and
  the deep alias everywhere else, and `var(--warning-deep, #b86e00)` froze a hex the
  palette round had already moved. Thirty-odd were swept (train ×3, tc, styles, tour,
  qa ×17, kb ×5, cn ×9). The ONLY exempt names are the inline animation parameters
  (`--d`, `--len`, `--circ`, `--target`) — set per element via `style="--d:…"`, defined
  in no tokens file, and their defaults ARE the value (the INV-128 note). Pinned by
  PR1-1, a DERIVED comment-stripped scan over every shared partial (INV-179/188):
  add a fallback to a defined token and CI names the file. NOTE the index's own
  examples were wrong (`--accent-deep` on `.tr-complete-btn`, a `--danger-soft`
  literal) — neither existed; the sweep list came from the tree, not the doc.
  **The CANVAS twin (TW-B, 2026-09-11):** a `<canvas>` cannot read `var(--x)`,
  so the QA waveform and the EmpDocs signature pad read the token through
  `getComputedStyle(...).getPropertyValue('--t') || '#hex'` — and the hex is
  the same second source of truth. Writing the scan found all THREE stale: the
  waveform fell back to `#0b6e40` for `--accent` (that is `--accent-2`'s
  value), the pad to `#101418` for `--ink`, the muted to `#9aa3b2` — values
  no token declares. The rule: a canvas fallback must EQUAL its token's
  Console-light value (`#0f8a52` / `#0f1623` / `#a5acb8` now), so a palette
  change fails CI here until the fallback moves. TW-B also bans any hex
  literal that EQUALS a declared token value anywhere in a scanned partial
  outside two named categories (those canvas fallbacks and INV-166 freezes
  listed with their reason — `.instance-banner` `#8a4500`, exactly once,
  inside its selector). `form_public.html` is excluded (the INV-128
  standalone-palette exemption). **Its third half — a two-sided per-file
  RATCHET counting every OTHER chromatic literal (hex / rgb / hsl) against a
  hand-reasoned baseline — was RETIRED in Batch P (2026-09-11):** cycle 19's
  reflection named it should-have-been-deferred, a maintenance obligation on
  every colour edit in exchange for guarding literals that fire on no real
  page. The one token candidate it had recorded — the clock ribbon's rgba
  fallback twins of `--accent`/`--warn` under their `color-mix` declarations,
  CONSOLE-ONLY, so a Sage/Plum browser without `color-mix` drew the wrong hue —
  rides `--accent-glow` and its new warn-family sibling `--warn-glow` now
  (declared in the two BASE blocks only: a palette never redefines a semantic
  colour), with the `color-mix` line still setting the real strength, so the
  render is byte-identical (re-shot and pixel-compared against the pre-edit
  baseline). Pinned by the P2 ribbon-token pin; the token-equality ban still
  catches a literal that duplicates a token, which is the case the ratchet was
  actually for. See INV-200.

<a id="g58-text-on-a-fixed-palette-surface-must"></a>

- **Text on a FIXED-palette surface must use a fixed colour, not a theme token
  (V-2, cycle-12 visual audit — FIXED).** The clock card's sky gradient does not
  flip with the theme, but `styles.html`'s
  `.hero .clk-time .ampm { color: var(--muted) }` (specificity 0,3,0) beat
  `tc/script_clock.html`'s (0,2,0) `.clk-sky .clk-time { color: #fff }`, so the
  AM/PM span alone tracked the theme while its background didn't — measured
  **1.20–2.00:1 across the whole card in dark mode**, i.e. illegible AM/PM on
  the live clock of a time-tracking app. Fixed by one rule,
  `.clk-sky .clk-time .ampm { color: rgba(255,255,255,.88) }` (theme-identical
  now: 3.89 / 2.45 / 1.52 against the gradient's blue end / midpoint / amber
  end). NOTE the amber-end ratio is a CARD-level question — `.clk-time` itself
  is white-on-amber at the same ~1.5:1 — so it needs an operator design call
  (scrim, or a darker gradient end), not a per-span patch.

  **AMENDED (cycle 23 TRUI-2, 2026-10-02): a canvas whose pixels are STORED is
  a fixed palette by definition.** The Employee Docs signature pad drew in the
  theme's `--ink`, which is near-white in dark mode — so a signature made in
  dark mode was stored as a near-invisible PNG on the HR record and on paper.
  The pad is now white in both themes, its placeholder a fixed grey, and its
  ink a fixed `#101418` (`ED_SIG_INK`) for drawn and typed signatures alike.
  Fires when you draw anything that is exported, printed or stored. Verify: the
  TRUI-2 Node pin + the DOM drive (dark mode, `--ink` near-white, stroke and
  fill both read `#101418`).

  **AMENDED (Cycle 28 F90 + F94, 2026-12-16): two more surfaces that do not
  flip.** The finished-copy email preview in Issue Docs is a picture of an
  email, which is white wherever it is read, yet it drew on the theme's card
  with the email's own `#555555` paragraph — 2.6:1 in dark mode. It is drawn
  on the email's white with dark text now. And a NATIVE control is drawn by
  the browser from `color-scheme`, which no token reaches: it was set for four
  input types only, so in dark mode a bare select, every checkbox and radio,
  the file chooser and the scrollbars were light on dark panels. It is set
  per mode on the root, and the print block forces `light` (INV-569). Four
  more dark-mode text pairs F90 fixed were the `-2` grey on a tinted surface
  (`--muted-2` is AA on the paper only) and the chapter colour on a selected
  row — measured by the matrix's contrast sweep, six pairs before and none
  after. Verify: the pure pins "Cycle 28 F90…" and "Cycle 28 F94…".

  **AMENDED (Cycle 28 Batch 16, FO-28-29 + FO-28-27, 2026-12-17): the `-2`
  grey on a tint, twice more — and an inline colour no dark rule can reach.**
  QA → Log's "No" check chip drew `--muted-2` on its tint, 4.08:1 in dark mode
  (the "Yes" chip was one of F90's six). Team Punches' "—" placeholder on a
  flagged (amber) row read 3.7:1 in dark mode; it was written as an inline
  `style="color:var(--muted-2)"`, which a `[data-mode="dark"]` rule cannot
  override, so the three dashes now carry `.tcal-dash` and take `--muted`
  inside a dark `.tcal-row-warn`. RULE: a colour that must change by mode or by
  row lives in a class, never inline. Verify: the pure pins "Cycle 28 F90 +
  FO-28-29…" and "FO-28-27 (Cycle 28 Batch 16)…".

<a id="g59-the-coverage-planner-counted-a-rep-on"></a>

- **The Coverage planner counted a rep on lunch as PRESENT until 2026-09-03 —
  a schedule consumer that reads `breaks` must SUBTRACT them, and a DRAFT
  preview must go through the ONE resolver.** `getCoveragePlan` pushed each
  shift as one `[absStart, absStart+lengthMin)` interval; `r.sched.breaks`
  rode along unread, so an hour where the whole desk was at lunch drew green.
  `coverageSplitAtBreaks_` (pure) now splits the interval at shift-RELATIVE
  offsets (`b.startMin − sched.startMin` — an offset is tz-free, so no second
  conversion), and the 15-minute strip on the Admin card is the granularity at
  which a quarter-hour break is visible at all (an hourly band still shows a
  rep present for an hour they left for 15 minutes — stated in the code).
  **The strip previews UNSAVED editor state through the SAME resolver** —
  `withBreakSchedulesProp_(prop, fn)` swaps the per-execution memo the tz
  layer (`getShiftSchedule_`) and the per-agent layer (`empShiftSchedule_`)
  both read, then restores it in `finally`; a second "merge the draft" code
  path would be the parallel-source class INV-149 exists to prevent, and the
  draft is run through `breakSchedSanitize_` first, so what the admin sees is
  exactly what a Save would store. **The demand layer's PST→CST shift is a
  HAND-MIRRORED constant** (`CDR_INBOUND_PST_TO_CST_HOURS` ↔ the CDR repo's
  `INBOUND_HEATMAP_CST_SHIFT_HOURS`; both zones observe DST, so a fixed 2h
  holds) and its columns are found BY HEADER NAME (the Phase-1 rule) with a
  missing column NAMED — a pre-extension export renders no bars, never a
  strip of zeros. Pinned by BCV-1..4 (11 mutations bite-checked).
  **AMENDED (cycle 23 TC2-4, 2026-10-02): a shift override trims the
  defaults.** The tz layer's breaks were laid out for the DEFAULT shift, and a
  column-O override kept them whole — a 1 pm–9 pm rep was reminded of, and
  graded against, a 12:00 lunch. `empShiftSchedule_` now keeps only the tz-default
  breaks that lie wholly inside an overridden shift (`shiftBreaksInside_`)
  unless the rep has a per-employee list, which is never trimmed; the ticker
  also reminds only of a break inside the shift (`remindBreakInShift_`).
  Verify: the TC2-4 drive.

<a id="g60-a-max-height-on-a-grid-container"></a>

- **A `max-height` on a GRID CONTAINER does not constrain its row (V-9,
  cycle-12 visual audit).** The Reference two-column shell (`.kb-wrap`) needs
  two things at once: a SHORT landing must hug its content (a fixed height left
  ~535px of empty card, reading as a half-failed load) while a LONG article must
  scroll INSIDE its panel rather than growing the page. Moving the fixed height
  to `max-height` on the WRAP looks like the fix and is not: measured in
  Chromium, the grid ROW grew to 13.7k px, the panel overflowed the capped
  container, and the reader's internal scroll was GONE. The cap belongs on the
  grid ITEMS (`.kb-wrap > * { min-height: 0; max-height: … }`) plus
  `align-items: start` so the shorter column doesn't stretch. Verified both
  directions after the fix (landing panel 260px hugging 241px of content; a
  400-paragraph article capped at the viewport and scrolling internally). Any
  new capped-but-content-sized grid here must be MEASURED, not reasoned.

<a id="g61-the-app-has-one-primary-button-vocabulary"></a>

- **The app has ONE primary-button vocabulary: `--accent` green (V-8,
  cycle-12).** `.btn-modal-ok` — the SHARED modal primary behind ~25 call sites
  — was `--ink` on `--ink`, the only inverted button in the app: a near-black
  full-width bar in light mode (on "Generate ADP Export", the money-facing
  action, where near-black reads as disabled/error) and near-WHITE in dark,
  where it visually out-competed the real green primary above it. It now matches
  `.actions .prime` / `.cn-action-prime` exactly. `.ui-dialog-ok.is-danger`
  still overrides at (0,2,0), so destructive confirms stay red. A new primary
  action belongs on this class, not a bespoke one — and never inverted.
  **HB2.4 (2026-10-30):** axe measured `--accent` (`#0f8a52`) at 4.4:1 under
  white text and on white, short of AA's 4.5:1, so `.btn-modal-ok` and the
  reader's links now take `--accent-ink` — `--accent-2` in light mode, the
  accent itself in dark — declared on both `html` and `body` (a `var()` resolves
  where it is declared). The vocabulary is still the accent; the ink is its
  readable shade.

**AMENDED (FO-26-99, 26post, 2026-12-08): app-wide.** The rule had been kept
in the handbook (HB2.4) and a few Team Tools rules; the rest of Team Tools
still drew text and white-on-green buttons in `--accent` — 949 low elements on
the light-mode screens. Every text colour and every fill under text is
`--accent-ink` now (the success green `--good-ink`); a hover takes
`--accent-ink-hover`, because `--accent-2` IS the ink in light mode and a
hover to it no longer moved. Verify: INV-495's derived pin.

<a id="g62-a-state-that-can-be-zero-must"></a>

- **A state that can be ZERO must not be painted in a SURFACE colour (V-10,
  cycle-12).** The live-status sparkline drew a zero-hour day in `--paper-2` at
  1px — 1.10:1 against the card in light mode and ≈ the card in dark — so a rep
  with 3 days off rendered as a 4-bar sparkline instead of 7 bars with 3 empty,
  making "didn't work" indistinguishable from "no data for that day". Now
  `--muted-3` at 3px (2.28:1 light / 2.20:1 dark). `--muted-3` is the
  DECORATION-ONLY tone per the token contract, which is exactly what a
  visible-but-quiet baseline is — don't reach for a text tone here, and don't
  reach for a surface tone either.

<a id="g63-two-chip-rows-with-the-same-shape"></a>

- **Two chip rows with the same shape must not do different things (V-12,
  cycle-12).** The CN Log view rendered a FILTER row (toggle pills with real
  `aria-pressed` state, filtering today's stack in place) and, ~400px below, a
  JUMP row (navigating to History for the week) — same 999px pills, same
  colours, same count-badge vocabulary, DIFFERENT numbers and DIFFERENT
  behaviour, distinguished only by an 11px mono kicker. The navigating row is
  now a link affordance (no pill outline, `--info-deep`, a per-chip chevron,
  underline on hover, and a label naming the destination); the filter row keeps
  the pill because it genuinely carries toggle state. Rule: reserve the pill for
  stateful toggles, use link treatment for navigation.

  **AMENDED (Cycle 28 F96d, 2026-12-16): two chip rows must count the same
  population.** Dept Requests' view chips counted what the 30-day range
  shows; the department chips beside them counted every request loaded, in
  every list, a request in two lists twice — so a department could read 12
  and show 4. `drDeptCounts_` counts each request once, inside the range
  shown; the chip names still come from every loaded department, so a filter
  in use never vanishes (it may read 0, which is true for the range). Verify:
  the pure pin "Cycle 28 F96(d) (driven)" (two mutations, both bite).

<a id="g64-the-app-prints-through-one-media-print"></a>

- **The app prints through ONE `@media print` block, and its two
  non-obvious rules are load-bearing (cycle-18 batch 8).** There were no print
  rules at all until then, and the defect that mattered was silent: every modal
  is `max-height: 86vh; overflow-y: auto`, so printing produced exactly one
  screenful — MEASURED, a 2359px pay statement printed 772px, dropping 1587px
  of payroll data with no indication anything was missing. (a) **The neutral
  tokens are forced with `!important`.** Browsers default to
  `print-color-adjust: economy` and drop background fills, so a dark-mode page
  prints a white sheet with `--ink` still near-white — invisible ink, not merely
  ugly. `!important` rather than specificity because the palette blocks are
  `:root[data-palette="x"][data-mode="dark"]` at (0,3,0) and would out-specify a
  plain `:root`; that set grows every time a palette is added. (b) **Chrome is
  hidden BY NAME, never by blanket-hiding `<button>`** — several surfaces use
  buttons to carry DATA (the transfer-count disclosure, KB roster person chips),
  and hiding them all would delete content from the printout. `.no-print` is the
  escape hatch for controls INSIDE printed content, and `body:has(.overlay.open)`
  makes an open modal the print subject so the page behind it does not print
  with it. Verify with `test/visual/print-check.mjs` — a print block cannot be
  checked by reading it, since `print-color-adjust` and `:has()` only exist in a
  real engine.

  **Rule (4), 22post M4 (2026-09-29): ONE subject, marked by its Print button.**
  `kbPrintSectionById_` (since the manual reader design's Phase 2 the reader
  bar's Print, aimed at the section in view; through `kbPrintEls_` since Phase
  8) marks a manual section `.print-one` and the root `[data-print-one]`,
  prints, and clears both on `afterprint` (a timer behind it). Inside the same block, everything that neither holds the subject nor sits
  inside it is removed by DISPLAY, not visibility, so the hidden page leaves no
  blank sheets. Every ancestor collapses to a plain block, so the Reference
  rail's grid column cannot keep its width on paper. The subject's own buttons,
  feedback bar and comments are dropped. `print-check.mjs` measures it in both
  themes (the section alone, full width, dark ink). M4-P1 pins that the rules
  live inside the one block.

  **Rule (5), manual reader design Phase 8 (2026-10-09): a Quick Reference Card
  prints AS a card.** `kbPrintEls_` adds `[data-print-card]` for a card (its
  Appendix C page, a chapter masthead's Print card, or Print all cards): the
  chapter colour as a band, two columns, one card a sheet (`.print-one ~
  .print-one`), and the card's diagram on the NEXT sheet — the shape pass put it
  after the text in the document, and the print rules make the body a plain
  block so the screen's flex order no longer lifts it. **And (a) above was half
  true until then:** the neutrals were forced on `:root` only, while `<body>`
  also carries `data-mode` — see g168. The forcing selector is `:root, body`,
  and `print-check.mjs` reads `--ink` on `<body>` and measures a card print.

  **Rule (6), 2026-10-12: dark mode prints the LIGHT accent.** Each palette's
  dark block redefines the accent, so links printed pale. The rule points
  `--accent` at the swatch token `--pal-<palette>-accent` (whose dark copy is
  screen-only) per palette — the list is checked against the token file by
  MRD-9 — and printed cross-references use `--accent-2`. `print-check.mjs`
  measures a link's printed contrast in every palette.

  **Rule (7), 2026-10-19: a tutorial slideshow prints EVERY slide.** A
  ` ```gallery ` shows one slide at a time on screen by CLASSING the others off
  (`.kb-gal-off`, never the `hidden` attribute — g73), so the print block can
  show them all (`display: block !important`) and drop the Previous / Next row
  and the counter: paper has no Next. Pinned by the 2026-10-19 slideshow pin,
  which reads the rule inside the one block.

  **Found by the seams audit of 2026-12-07: a second print rule outside the
  block.** `web-app/shared/script_manual_render.html` (the handbook reader
  both apps share) carries its own `@media print` rule for `.kb-peek-pop`
  (line 107; its handbook-app copy at 108), which the print pins never see —
  they read `styles.html` only. It hides a section-preview popover, so
  nothing prints wrong today; folding it into the one block, or waiving it by
  name, was held as INV-475; 26post Seams pins (2026-12-07) made it rule (9)
  of the one block, which both apps load, and the INV-475 pin counts the
  print blocks across every partial each page includes.

<a id="g113-read-the-server-through-serversource-never-by"></a>

- **Read the server through `serverSource()` — never by FILENAME, and never by
  POSITION (Batch F2, 2026-09-14).** The server is fourteen files now
  (`web-app/.clasp.json`'s `filePushOrder` is the declaration; Apps Script loads
  them into ONE global scope in that order). A pin that reaches for the server
  has two ways to be coupled to a layout that will move again:
  **(a) BY FILENAME.** `readFileSync(… 'web-app/Code.js')` was in 73 places and
  would have been 73 edits; they go through `serverSource()`, and
  `extractRawFunction('Code.js', name)` still works because `'Code.js'` is an
  ALIAS for "the server" (`isServerFile` is the one place that decides). The F1a
  pin fails CI on a filename read, in `run.js` AND in `scripts/counts.mjs` —
  the latter because a derived COUNT that reads a path is coupled the same way
  (INV-202).
  **(b) BY POSITION.** TQ-3 grabbed three constants with
  `slice(indexOf('const AUTOMATION_TRIGGER_QUOTA'), indexOf('function runTriggerGroup_'))`
  — two landmarks that were neighbours in `Code.js` and are now in different
  files, so the slice swallowed everything between them and evaluated it. Extract
  BY NAME. A pin that depends on two declarations being adjacent is a pin the
  next move breaks, and nothing warns you: it kept parsing, it just read the
  wrong text.
  **The trap inside the fix:** the by-name extractor first truncated a multi-line
  `const X = Object.keys(Y)\n  .reduce(…)` at the first depth-0 newline, leaving
  `Object.keys(Y)` — a VALID expression, so it failed with a WRONG VALUE (3
  retired trigger handlers instead of 8) rather than a parse error. A declaration
  continues while the next line is indented or starts a method chain.
  Verify: the F1a filename ban, F2c (move-only + no duplicate top-level name
  across files), F2d (Code.js is gone, constants load first, filePushOrder runs
  in the numeric order the filenames advertise).

<a id="g65-a-bite-check-ends-in-git-checkout"></a>

- **A bite-check ends in `git checkout`, so never run one against a file with
  uncommitted edits (cycle-18 batch 5B).** The helper mutates a file, runs the
  suite, then restores it with `git checkout -- <file>` — which reverts the file
  to HEAD, discarding any uncommitted work in it. This is the same class as the
  cycle-17 incident that cost an uncommitted `Code.js` block, and it fired THREE
  more times during the 5B sweep. The rule is: **commit before bite-checking**,
  which also makes an imprecise reverse-edit a safe `git checkout` recovery
  instead of lost work. The A14 ratchet caught the last occurrence.
  **It fired a FOURTH time in Batch F1** — the discarded edit was then committed
  as a revert, and only the next full harness run caught it — so the helper is
  committed as `scripts/bite.sh` now and REFUSES a file with uncommitted changes
  before touching it. It also refuses a mutation that changed nothing (a no-op
  mutation proves nothing while reading as a passing bite) and refuses to bite
  ITSELF: bash reads a script incrementally, so mutating it mid-run makes the
  shell resume mid-token and die with the restore never firing. The rule is
  still commit-before-biting; the difference is that the tool now enforces it
  instead of the rule living only in this paragraph. Verify: the F1-followon pin
  (the guard precedes the mutation, the restore is still last).

  **AMENDED (cycle 26 F43): the same checkout in the deploy script.**
  `scripts/push-env.sh` restores the committed `web-app/.clasp.json` with a
  `git checkout` — before every prod push, and on exit of every dev push. An
  operator who had just added a server file to `filePushOrder` and pushed
  before committing lost the edit without a word, and the push went out with
  the old order. The script now refuses while that file differs from HEAD
  (staged or not) and says why; nothing is pushed.

**AMENDED (Cycle 28 F65, 2026-12-16): the restore runs on EVERY exit, and a push is of a commit.** `bite.sh`'s `git checkout` was the last line of the script, so a Ctrl-C (or a killed CI step, or a closed terminal) while the harness ran left the MUTATION in the file — a broken file, committed by the next `git add -A`. The script now sets `trap 'git checkout -- "$file"' EXIT` and an INT/TERM/HUP trap that says `INTERRUPTED: <file> restored` and exits 130 — both set AFTER the dirty-file guard, so a refused run never checks out the work it refused to touch. The push scripts had the other half: `push-env.sh` and `handbook-push.mjs` swap `.clasp.json` and push the WORKING TREE, so uncommitted work went live in no commit, and a signal mid-push left the swapped file (for the handbook, the real script id in a tracked file of a public repository). Both now refuse uncommitted work under their app folder — a prod push always, a dev or handbook push unless `PUSH_ALLOW_DIRTY=1` (a dev push then lists what it pushes) — and put the committed `.clasp.json` back on a signal; a handbook `.clasp.json` that differs from its commit is refused whatever is set. Verify: the three "F65:" pins, each driven through the real script with a real signal (all bitten; the `bite.sh` trap by hand, since the tool cannot mutate the script it is running).


<a id="g66-an-outerhtml-patch-replaces-one-element-so"></a>

- **An `outerHTML` patch replaces ONE element, so that element must contain
  everything its renderer emits (operator 2026-08-31).** `drRepaintKpi_` does
  `host.outerHTML = drKpiStripHtml_(DR_LAST_DATA)` — the in-place resolve path
  that exists so marking a request resolved doesn't blank the list. When the
  business-hours round made that renderer emit an explanatory note AFTER the
  `.telemetry` div carrying `id="dr-kpi"`, the first render was correct and
  every SUBSEQUENT resolve appended another copy of the note beside the old
  one: the patch replaced the grid it was pointed at and left the sibling
  behind. The fix is structural, not a cleanup call — the id moved onto a
  WRAPPER around strip + note, so the element being replaced IS the whole
  rendered unit. The general rule: **when a renderer grows a new sibling,
  check whether anything patches it by id.** The failure is invisible on
  first paint and compounds once per interaction, which is exactly the shape
  that survives a screenshot review. Same family as the class-vs-identity
  entry below, one level up: there the SELECTOR was too broad, here the
  REPLACEMENT was too narrow. Pinned by the BIZ-3 wrapper-shape assertion.

<a id="g67-a-per-rep-result-cache-on-a"></a>

- **A per-rep result cache on a surface that lists TASKS owes an invalidation
  from every flow that COMPLETES one (F4, cycle 19).** The user's next act
  after finishing a task is to go and look, so a TTL that is fine for a
  read-only aggregate is a visible lie on a to-do list: `getMyPendingTasks`
  backs the Needs-you block, the first thing on the Dashboard, and a rep who
  had just marked training read, passed a quiz, acknowledged a coaching note,
  signed a doc, closed a call-back or resolved a dept request went back to a
  list still naming it for up to `PENDING_TASKS_CACHE_TTL` (120s). Seven call
  sites drop that rep's entry via `pendingTasksBust_(empId)`:
  `markTrainingComplete`, `submitQuizAttempt` (on a PASS — hooking only the
  read path would be a half-fix that looks whole), `acknowledgeCoaching`,
  `acknowledgeDoc`, `setScheduledCallStatus`, and BOTH dept-request resolve
  paths — the shared writer `markDeptRequestResolved_` clears the SENDER (both
  paths route through it) and the in-app `resolveDeptRequest` also clears the
  RESOLVER, the one case where the acting rep is not the owner. Keyed per rep,
  so a targeted `remove` is enough and no generation salt is needed (a salt
  would evict every rep's entry on every resolve — too blunt for a 2-minute
  cache on the busiest surface). Best-effort by construction: a cache miss is
  the correct fallback, so it can never throw into a write that already
  succeeded. TWO deliberate residuals: another member of the same receiving
  desk keeps a resolved request in their incoming list for the TTL (closing it
  needs the salt), and `submitCallNote` is NOT hooked — the notes row derives
  from `getMyMetrics`'s own 5-minute cache, so busting this key alone could not
  change the answer, which would be a claimed fix that does not fix.


  **Second instance (operator 2026-09-16, Spanish Inbox).** `spanishResolve_`
  ended in `card.remove()` — the DOM node went, `SPANISH_STATE.pendingRes.pending`
  did not. That array is what the Auto-assign button's count folds, what the
  "Pending · N" header counts, and — because `cacheHalf` stores the SAME object
  reference — what the SWR cache serves on re-entry. So the button advertised
  requests that were gone, the header disagreed with the list, and leaving the
  tab re-rendered the card that had just been resolved. Its siblings Claim and
  Release already routed through `spanishSetClaimLocal_`; resolve was the ONE
  action that skipped the pattern.

  **What generalises is the shape, not the module.** Both instances are an
  action that COMPLETES a task, on a surface whose list is cached, taking a
  shortcut that updates only what the user can see. The fix both times was to
  mutate the STATE the list is derived from and re-render. **When you add an
  action to a task list, find the actions that already exist and route through
  whatever they route through** — a new one that touches the DOM directly is
  not a simpler version of them, it is a missing invalidation.
  **Every flow that CREATES, withdraws or completes a task, and every window
  (cycle 22 T9 + T10 + follow-ups, 2026-09-25).** Completing was only one
  direction. A released or voided document, a voided coaching item and a revoked
  assignment (for an everyone-assignment, every rep, through
  `pendingTasksBustAll_`) left the list naming a task that was gone; and an
  assignment, an issued document or a new coaching item did not appear until
  the cache aged out. All of them now bust. The CLIENT has a copy of the list
  too: `clkNeedsYouInvalidate_()` marks it stale, called on a Needs-you click
  and by every completing partial, and it broadcasts on a `BroadcastChannel`
  (no persisted key) so a task finished in the pinned pop-out refreshes the
  main window's list as well. Verify: the T9/T10 pins and FU-B7a/FU-B7c.
  **AMENDED (cycle 23 CNUI-08 / TC2-5, 2026-10-02): CREATE was the missing
  flow for reminders.** Mark-done and cancel busted and refetched Needs you;
  creating a scheduled call did neither, so the new task appeared only after a
  reload. `createScheduledCall` busts the server cache and `cnSchedCreate_`
  broadcasts the client invalidation. Verify: the CNUI-08 pins.

**AMENDED (Cycle 28 Batch 18 — SF-7, 2026-12-17): a kept COUNT owes the same as a kept list.** A finished day's note counts are kept six hours (`cnwin:v2`), and only a manager's delete cleared them. A rep's text edit (which can make a note filler, or stop it being one) and the reconcile pass (which dates a hand-entered row onto a day) left the count stale for six hours. `updateCallNote` and `reconcileCallNotesCore_` now call `cnWinCountBust_` for the day they changed. A row typed straight into the Sheet with its own date has no app code to clear it (FO-28-70, carried by roadmap RM-3). RULE, extended: every writer of the store a count is kept from is classified — clears the day, touches only today (never kept), or writes nothing counted. Verify: the SF-7 drive and the SF-7 derived net over every Notes-sheet writer (INV-533).

**AMENDED (FO-28-79, 2026-12-23): a count read from an INDEX inherits the index's lost writes.** The Log reads each escalated note and leaves out one that says it is closed, so an id-list row that was never written cost nothing — until a badge counted the list alone, and would have shown one more than the Log for good. RULE: before counting an index that a list reader corrects as it reads, make that reader put the index right too — after a wait longer than the gap between the two writes, and under the lock its writers take. And what must go the moment it is done is added OUTSIDE a cached answer, not cached and cleared (the Needs-you line). Verify: the FO-28-79 Node pin (INV-622).

<a id="g68-an-async-prefill-must-fill-only-the"></a>

- **An ASYNC prefill must fill only the fields the user has not typed into,
  and a FAILED prefill must not leave a saveable blank form (operator
  2026-09-03).** Day Edit opens blank and `getEmployeeTimesheetForManager`
  fills it about a second later; a manager who typed a corrected Clock In
  before that response landed had it OVERWRITTEN by the stored value, so the
  save sent the old time as a no-op while the lunch and clock-out typed
  afterwards landed — "it kept the old clock-in". Two guards now: a per-open
  sequence (`_deLoadSeq` — a superseded response never applies, even when its
  date matches) and a per-field TOUCHED flag (`_deTouched` — the prefill fills
  only untouched fields). The empty failure handler was the second half of the
  hazard: a blank slot DELETES that punch on save (S7), so a prefill that
  failed silently left a form whose Save would wipe the day; it now disables
  Save and says "reopen to retry". Apply the same two guards to any modal that
  prefills asynchronously. Pinned by the Day Edit DOM test.

  **AMENDED (cycle 26 F16): a suggestion is a read of the form, too.** Day
  Edit opens with two reads — the day's punches (the prefill) and the rep's
  app activity (the suggestion panel) — and either can land first. The panel
  offers "In 7:56 AM [Apply]" for a slot the day left EMPTY, and it decided
  "empty" by looking at the inputs, which are blank until the punches arrive.
  With the activity first, Apply was offered over a real 08:00 Clock In;
  applying marked the slot touched, so the prefill (rightly, by the rule
  above) skipped it, the 08:00 was never shown, and Save rewrote the punch to
  07:56, marked Inferred. The prefill was correct and the user's action was
  respected — the defect was a THIRD reader of the same fields that did not
  know they were unfilled. The state of the punches read now rides the panel
  (`_dePunches`: loading, loaded, failed): nothing is suggested, and Apply
  itself refuses, until it is `loaded` for this open. A day with no Timesheet
  row is `loaded` too (known empty), and the panel is redrawn when it lands.
  The pure renderer treats anything but `'loaded'` — including "not said" — as
  "do not suggest": the safe direction is the default.

<a id="g69-location-reload-reloads-the-iframe-not-the"></a>

- **`location.reload()` reloads the IFRAME, not the app — and that URL is
  session-bound (operator 2026-09-01).** The shell renders inside
  HtmlService's cross-origin iframe, so `window.location` is the
  `script.googleusercontent.com/userCodeAppPanel` URL. Refetching it paints a
  BLANK inner frame while the real `/exec` page above it never moves — which
  is what the deploy-beacon's Reload button did until an operator reported
  having to press the browser's own reload afterwards. This is the THIRD
  instance of one class: the iframe sandbox already poisoned
  `window.location.search` (INV-78, which silently no-op'd every deep link)
  and `origin + pathname` (which shipped the pop-out broken), and both were
  fixed by using the server-injected `SERVER_WEB_APP_URL` instead. **Any code
  that navigates or reloads the app must go through `reloadApp_()` /
  `SERVER_WEB_APP_URL`, never `window.location`.** `reloadApp_` moves the TOP
  window via `Location.replace` — one of only two members a cross-origin
  Location exposes, and a click supplies the user activation a sandboxed
  top-navigation needs — then falls back to a `'_top'` open and only last to
  the in-frame reload. Note the ordering is the contract, not decoration: an
  "obvious" simplification that reloads first short-circuits straight back to
  the blank frame, which is why the pin COUNTS the reloads rather than
  checking that one appears last (the first version of it did, and a
  reload-first mutation passed). Pinned by BCN-3.
  **Batch 6 (2026-09-18, F-14): it is a TRIPWIRE now, not a convention.** The
  rule had survived as a habit, and the one surface that still broke it was
  the worst possible one — `renderError`'s Retry button, the BOOT failure
  screen, where the app has nothing else to offer and the rep's only move is
  to press it. Pressing it refetched the iframe and painted blank. The pin
  budgets `location.reload()` at exactly TWO occurrences, both inside
  `reloadApp_` (the not-framed/no-base fallback and the final escape hatch),
  and ZERO anywhere else in `script_core` or the eight view partials — so a
  new call site is red the day it lands rather than the day an operator
  reports a white screen.

<a id="g70-a-class-wide-attribute-write-assumes-every"></a>

- **A class-wide attribute write assumes every member of the class is yours
  (operator 2026-08-11).** `index.html`'s theme reflector did
  `querySelectorAll('.sb-theme-btn')` and wrote `aria-pressed` on every hit —
  correct while that class had exactly two members, wrong the moment the
  reminder-alert toggles reused it for its look. The toggles rendered
  `aria-pressed="true"` in markup and read `false` in the live DOM on every
  load, so the sound toggle silently reset itself each session. The reflector
  now selects `.sb-theme-btn[data-theme-target]` — the attribute that actually
  means "this is a theme button". **Reusing a class for its APPEARANCE is
  normal; what is not safe is a writer keyed on that class rather than on the
  thing it identifies.** The bug is invisible to source review (the markup is
  right) and was found only by reading the attribute back in a real browser.

<a id="g71-a-pill-tab-strip-must-scroll-inside"></a>

- **A pill tab strip must scroll inside itself, or it pushes the whole page
  sideways (operator 2026-08-11).** `.toolbar-tabs` is an `inline-flex` pill
  with no wrap and no scroll; the Admin sub-tabs are five of them, which
  measured 415px against a 390px viewport — the entire page scrolled
  horizontally. It now carries `max-width: 100%; overflow-x: auto` with
  `flex: 0 0 auto` tabs, so the strip scrolls internally and wide layouts are
  byte-identical (max-width only binds when the row would overflow). The
  Admin tab had never been shot at a mobile width, which is how a shared
  component used on several surfaces kept a phone-width defect — see the
  Visual Audit Stage's list of still-uncovered scenarios.

<a id="g72-two-layout-lessons-that-only-measurement-found"></a>

- **Two layout lessons that only MEASUREMENT found, both from one chip
  (operator testing note 10, 2026-09-10).** (a) **An inline
  `white-space: nowrap` pill inside a `1fr` grid track propagates its
  min-content width through the track.** The first presence chip on the Team
  Right Now card was a nowrap inline span; `report.json` flagged +34px page
  overflow on `clock-light-mobile`, and an element walk (skipping every element
  with an `overflow-x` ancestor — the misdiagnosis rule from the Manage Time
  gap) found both `.dash-foot` cards at 412px on the 390px phone: the shell's
  ≤540px `.emp-grid` could not shrink the track below the pill. The chip became
  a wrapping BLOCK (`display:block; width:fit-content; max-width:100%;
  white-space:normal`) and the page went 390/390. A squeezed card and an
  overflowing one look IDENTICAL in a screenshot — read `overflowPx`. (b) **A
  shared descendant rule beats a plain class rule at lower specificity, and the
  loss is invisible in source.** `.card-label > span:first-child { flex: 1;
  min-width: 0 }` is (0,2,1), so the (0,2,0) class rule written to keep the
  "Team Right Now" title on one line LOST to it — measured: title 10px wide,
  "Team / Right / Now" on three lines with the longer summary drawn over it.
  The head rules are (0,3,1) now (the title `flex: 0 0 auto; nowrap`, the
  summary the flexible, right-aligned, wrapping half — title 108px on one
  line, summary two lines beside it). Before fixing a layout under a shared
  rule, compute the specificity you are competing with; the reasoned fix was
  wrong here and the measured one right. Pinned in D-N10 (chip never nowrap,
  both head rules present).
  **A third, cycle 25 F68 (2026-10-14, measured): an unshrinkable SIBLING
  squeezes the text column.** A Call Notes card put its actions (up to six
  buttons, 178–243px, `flex-shrink: 0`) beside a `flex: 1; min-width: 0` text
  column in one row that could not wrap. At 390px the text was 22–88px wide:
  the caller read "P…", the issue one word a line, and the Q&A bubble 49px,
  in the 480px pop-out too. `min-width: 0` lets a column shrink; nothing
  stopped it shrinking to nothing. The text column now claims `flex: 1 1
  160px` and the row wraps the actions below it. The Q&A thread is its own
  container, and under 280px it puts the message on a full-width line (A2:
  a container query, never a viewport rule). Measured 22–88 → 250–276px at
  390px, and the bubble 49 → 150px in the pop-out. Pinned in F68 (cycle 25),
  which cannot measure. Re-measure with Chromium after any change to the row.
  **AMENDED (cycle 25 F69, 2026-10-15): the third lesson is measured too.** Each
  visual scenario reports `narrowText` — an element with 16+ characters of its
  own text laid out under 48px wide — and the run prints SQUEEZED TEXT, so a
  `min-width: 0` column squeezed by an unshrinkable sibling no longer needs an
  eye on the right screenshot to be found.

  **AMENDED (cycle 26 F65): a breakpoint set where the rail goes.** The
  handbook's only narrow breakpoint was 760px — where its 252px rail is
  hidden. Every two-column layout therefore kept two columns for as long as
  the rail was on screen: MEASURED in Chromium, the home hero's own column
  (the greeting, the heading, the search box) was 48px beside the 360px shelf
  at an 800px window, 9px at 761 and 208px at 960; the results list 222px
  beside its 260px filters. No sideways overflow, no console error, and the
  matrix shot the handbook only at 390 and 1440. The hero folds from 1100px
  (its column is 349px at 1101), results and home's two cards from 1040, in
  blocks BEFORE the 760 one so the phone's rules still win. The matrix has the
  widths in between now (`TABLET` 800, `HALF` 960) and two of those scenarios
  ride CI's gate. **And the first version of that guard could not fail:** the
  matrix's squeezed-text measure reports text under 48px — narrower than a
  word — and the unfolded column was EXACTLY 48px at 800 (208 at 960). CI's
  gate passed on the old stylesheet; it was run there because a scenario that
  has never failed has not been shown to work (g116). A scenario now names the
  boxes that carry its content and the width each needs (`minWidth`); one
  that is narrower, or no longer found, is `tooNarrow` in the report and a
  finding in the gate, which fails on the old stylesheet with the measured
  widths. Verify: the F65 pin; `handbook-home-light-tablet`.

  **AMENDED (cycle 26 FO8 + FO11): the same shape twice more, and where
  nobody had looked.** Profile's two columns folded at 900px: at 960 the team
  column was 304px beside the 340px profile card (measured). It folds at 1040
  with the others — and the first attempt at that did nothing: the override
  was written into the 1040 block that sits BEFORE the base rule in the
  sheet, and a same-weight rule earlier in the sheet loses. Measuring after
  the edit is what showed it. Team Tools itself had never been shot between
  480 and 1440px; it has a landing view per tool at 800 and two at 960 now.
  They are clean except one: the Reference reader's handbook chapter at 800px
  squeezes its chapter-end card's text to 5px (open — a Team Tools layout
  finding, not part of these follow-ons). Verify: the FO8 and FO11 pins;
  `handbook-people-light-half`.

  **AMENDED (cycle 26 FP1): a fifth, and the fold is the container's.**
  Reference stacked at `@media (max-width: 720px)`. But below 1024px the shell
  is the phone layout — bottom nav, and `.view-area { max-width: 600px }` — so
  from 721 to 1023px the view was 568px wide whatever the window was, holding a
  280px tree, a 16px gap and what was left: MEASURED at an 800px window,
  `.kb-main` 272px, a chapter's text column 226px. A viewport breakpoint is a
  proxy for "the container has run out of room", and this container stops
  growing at 600px; the fold is the shell's own, 1023px, and the FP1 pin
  DERIVES it from the shell's rule rather than restating it. Found by FO11's
  800px scenarios — nothing had ever been shot between 480 and 1440px.
  The same scenarios showed the chapter-end cards with a 5px title, which is a
  different mechanism: **an `@container` rule with no container above it never
  matches.** The reader's queries were written for "a narrow reader", but in
  Team Tools nothing above the masthead or the chapter-end nav declared
  `container-type`, so their one-column forms never applied at any width (the
  handbook app had given the masthead a container on its own side, which is why
  it looked right there). The masthead is a container now; the nav is one whose
  CARDS the query restyles, because a container cannot restyle itself. The FP1
  pin maps every class a reader query restyles to the container it sits under
  and fails on one that has none. Fixing the fold then put the reader bar at
  566px, where its chapter name had 9px — its narrow form starts at 640px now
  (measured: the name has a word's room from about 630px).

  **AMENDED (cycle 26 DS1): a sixth, the same shape as the third.** The
  rep's "Confirm Clock In" button was first put beside the day's hours on
  the pay statement — an unshrinkable sibling in the same row as the
  `min-width: 0` column that holds the day's times. At 390px the times were
  laid out in 44px ("8:02 AM – 5:02 PM · lunc…" one word a line). No
  overflow, no error; the matrix's `narrowText` measured it on the first
  shot. The button now sits on its own line under the day
  (`.pay-stmt-confirm-row`), where the adjustment lines already are.

  **AMENDED (Cycle 28 F93 + F87, 2026-12-15): a seventh — a table cut in two
  ranges, its buttons in the part that is cut.** The QA queue, QA coverage,
  Team Punches' day table and Team Members were wider than their cards, and
  each scrolled (or clipped) inside it with nothing to say so. Measured, a
  table is cut in TWO ranges that need different answers: below the shell's
  1024px a card is about 568px (the QA queue's 1456px of table in it), and
  from 1024px to about 1400px — a laptop, half a 1920px screen — it is
  700–850px (1155px of queue in 852 at 1100px). The matrix shot nothing
  between 960 and 1440px, and no measurement it had fired: no page overflow,
  no squeezed text. So the shared table answers each range: below 1024px a
  row folds into a card of label/value pairs with its actions last
  (`mt-cards`); from 1024px the action column is pinned at the right edge
  (`mt-pin`), painting the row's surface under its tint; and every
  `.m-table-wrap` fades the side that holds more. Team Members was a grid
  that CLIPS, cut from 901px to 1123px — wider than any media fold could
  name — so it folds by its own width, a container query. The Coaching board
  dropped its two columns below 720px and was cut from 721 to 1023px; its
  folds are the shell's breakpoint now. RULE: a table whose columns can hold
  buttons says which range it is cut in, and answers that range — a fold
  where the container runs out of room (the fifth lesson, again), a pinned
  column where only the columns do. Verify: INV-564 + the `covered`
  scenarios (INV-566).

  **AMENDED (FO-28-88, 2026-12-28): an eighth — an inline pill adds no height to
  its line.** The padding and border of an inline element are drawn but not laid
  out, so a pill at the start of a note, or wrapped to its own line, covers its
  neighbours. QA's "audio removed" pill covered the second line of the note it
  opens by 3 px, at every width, and touched the name above it in the queue; one
  `display: inline-block` in the shared rule cured all seven places. It had been
  reported in the queue alone: measure every place a class is used before fixing
  one. That measurement also found the queue's "Skipped" pill 3 px over its
  reason (FO-28-89, the same cure). Verify: the "FO-28-88 + FO-28-89" pin; the
  overlap itself is measured by probe.

  **AMENDED (Cycle 28 F88, 2026-12-16 — FO-26-66): a table whose first
  column names the row.** Team Metrics' Team table is 1474px of figures in a
  366px wrapper on a phone and a 1192px one on a desk; scrolled to a figure,
  the names were gone. It is not a table whose cut columns hold buttons, so
  neither of the seventh lesson's answers fits: its FIRST column is kept in
  place (`mt-stick` on the shared table) on the row's own surface, the left
  fade is dropped so the names are not faded, and a rule on its edge says the
  table is scrolled. Measured at 390 and 1440px: scrolled 400px, the Rep cell
  sits at the wrapper's left edge, on top. Verify: INV-568.

  **AMENDED (28post Batch 5, 2026-12-23): the shared `label` rule caught a
  tick box.** `.field label` draws a field's caption: small capitals, and an
  input inside it at full width. The OOP Order's "The customer was told" box
  is a label INSIDE a field, so its box was a full-width line above words in
  capitals, from the day it shipped (26post O1). No measurement fires on it:
  nothing overflows and nothing is squeezed. It was seen only when a scenario
  first drew an unconfirmed "outside" answer. RULE: a label that holds a
  control sets its own case and its input's width, and each state of a form
  that asks for something has a scenario.

**AMENDED (Cycle 28 F95, 2026-12-16): ten cut or covered texts, measured before and after.** The scan's visual pass named ten places where text was cut or covered; each was measured with `probe.mjs` and fixed at the rule that cut it. (1) The sidebar user card's id read "E-10…" and the Settings label "Se…" when the What's-new star took its row: the row wraps (`.sb-theme`, `.sb-user-meta`) and the label and id do not shrink. (2) The Time / PTO Recent activity rail ellipsized its detail at laptop width: the detail takes its own grid row at every width, and the two pop-out overrides went (the A2 allowlist entry with them). (3) The Manage Time stat-tile captions were cut at 800–960 px: they wrap, and the pending caption's date is "Dec 20", since "12-20" broke at its hyphen once it could wrap. (4) The Log's handbook popover opened at a fixed 36 px and lay over the Issue field on a phone, where the label sits above it: it opens under the row (`top: calc(100% + 4px)`). (5) In the pop-out the Scratchpad's held-text banner squeezed a `flex: 1; min-height: 0` editor to one line: the editor keeps 7.5 em and the body scrolls. (6) The intake card placeholder was cut to "Not found on the card — ty": it is "Not on the card". (7) On a phone a small PDF box was hidden under its own handles: the box is a size container and one under 64 × 24 px draws its handles above it. (8) The Dept Requests audit list broke an address mid-word (`anywhere`): `break-word` breaks at its parts. (9, 10) At large text on a phone a handbook table overflowed, and a plain three-column one did not fold at 390 px: `kbManualDecorate_` marks such a table `kb-man-3col` and labels its body cells, and the reader's narrow container rule folds it to labelled rows. RULE, again: a cut text and a fitting one look the same in the source — measure. Verify: the "Cycle 28 F95" source pins (the popover's rule bitten) (INV-591 for the fold).

<a id="g73-the-hidden-attribute-loses-to-any-class"></a>

- **The `hidden` attribute LOSES to any class rule that sets `display`
  (operator #2 batch, 2026-08-06 — MEASURED).** The UA stylesheet's
  `[hidden] { display: none }` is ordinary specificity, so
  `.m-controls { display: flex }` beats it and the element renders visible
  with `hidden` set — the Metrics Custom… date rows shipped visible on the
  first shoot exactly this way. Any element that BOTH carries a
  display-setting class AND is toggled via the `hidden` attribute needs an
  explicit `.the-class[hidden] { display: none; }` companion rule
  (`.m-custom-row[hidden]` is the in-tree example, pinned by the #2 pin).
  The alternative idiom — toggling a `.collapsed`/`.open` class — avoids the
  trap but then owes the A11 tripwire its aria-expanded bookkeeping; either
  is fine, half-and-half is not.

**AMENDED (Cycle 28 F52d, 2026-12-17): `hidden` used where it wins.** The QA detail's timeline was drawn before the audio gave a length, as an empty bar. Its host is now drawn `hidden` and `qaRenderTimeline_` sets `host.hidden = !(dur > 0)`. That is safe only because `.qa-timeline` sets no `display`; give it one and the timeline shows empty again unless a `.qa-timeline[hidden]` rule comes with it. Verify: "F52(d)/(e)" (bitten).

<a id="g74-notes-tab-provisions-on-first-touch"></a>

- **`Notes` tab provisions on first touch.** `getCallNotesSheet_`
  creates the tab + header row if it doesn't exist, so a freshly
  enrolled rep's first `submitCallNote` "just works." The header row
  comes from `CN_HEADERS` — any change there must be paired with a
  schema migration plan because existing reps' tabs won't auto-rewrite.

<a id="g75-cn-email-palette-is-hand-resolved-from"></a>

- **`CN_EMAIL_PALETTE` is hand-resolved from design tokens.** Email
  clients strip `<style>` blocks and don't honor CSS variables, so the
  call-note email bodies inline literal hex from a CN_EMAIL_PALETTE
  constant in the server source. If `styles_design_tokens.html` palette values
  change in a meaningful way (e.g., the Console → next palette swap),
  re-resolve the hex equivalents in CN_EMAIL_PALETTE or the email
  aesthetic drifts from the in-app aesthetic. Plus three UMS-brand
  entries (`brand` =
  navy `#223b5d`, `brandSoft` = pale blue `#e6f2ff`, `logoUrl` = the
  UMS Presentation Logo) — these are NOT design-token-derived; they're
  the legacy `closeOrderEmail.js` / `updateOrderEmail.js` identity
  carried forward into the new web-app emails (Call Details table
  header, alternating row tint, top-of-email logo bar). Subform
  detail borders (shipping, resupply, OOP) also use resolved hex —
  `#b1d1c4` for good-transparent and `#e7bda3` for warn-transparent.
  The 2nd-pass email restyle EXTENDED this palette with semantic email
  tokens (`accentBorder`/`dangerBorder`/`warnBorder`, `info` link, `star`,
  `muted2`/`muted3`, `navyTint`) and **routed the Intake/PPD builders onto
  it** (`intakePpdAnswerStyles_`, `intakeBuildPpdBodyHtml_`,
  `intakeBuildAcctBodyHtml_`, the PAP `CONDITIONAL_FORMATTING_ROWS` constants)
  — they previously hardcoded Material/Google hexes. Keep ALL email color on
  this palette; new email color belongs here, not inline. **Email-safe rule
  (re-affirmed by the PPD fix): NO `display:flex` / `gap` / `filter`** —
  Outlook drops them; `intakeRecListHtml_` was rebuilt from a flex `<li>` +
  `filter:grayscale` into 2-cell table rows with explicit grey for rejected.
  **A second email-safe rule (2026-08-11): never place `logoUrl` on a coloured
  fill** — it is a JPEG with no transparency, so a navy band frames it as a
  white rectangle. Every email puts the mark on the light card over a navy
  rule; and because most clients block remote images by default, the `alt`
  text carries the cell's own type styling so a blocked logo still reads as
  the brand.

<a id="g76-clipboard-api-often-fails-in-htmlservice-iframes"></a>

- **Clipboard API often fails in HtmlService iframes — and a copy helper that
  cannot report failure is one that LIES (2026-09-21).** Copying goes through
  `navigator.clipboard.writeText` first and falls back to a `<textarea>` +
  `document.execCommand('copy')` shim. Both fire from the user gesture so
  permissions are usually granted, but never assume one path alone works.

  **The second half of this rule cost far more than the first.** Until
  2026-09-21 this app had SEVEN text-copy call sites across five partials, each
  with its own hand-written helper, and every one of them ran its success path
  unconditionally. Two reasons, both invisible in a code read:

  - `document.execCommand('copy')` **returns `false`** when denied. It does not
    throw — so the `try/catch` four of them had caught nothing, and the
    success branch ran anyway.
  - `navigator.clipboard.writeText` returns a promise that **rejects** when the
    permission is refused. One site (`kbRosterCopy_`) attached no handler at
    all, and flashed "copied" on the next line.

  What that costs is not a button that lied. The rep pastes and gets whatever
  was on the clipboard **before**. On the Call Notes save path — automatic,
  unwatched, and followed seconds later by a paste into the CRM — that is the
  PREVIOUS patient's note. On the Reference price panel it is a stale figure
  read to a customer. Neither surface shows anything wrong.

  **The fix is not "more fallbacks", it is one success path nobody else owns.**
  `copyText_` (in `script_core.html`) reports the outcome; `manualCopyModal_`
  shows the text pre-selected and says plainly that nothing was copied;
  `copyWithFeedback_` owns the success branch, so a call site **cannot express
  "copied" independently of it**. Six hand-written success paths were the
  defect; six hand-written fallbacks were only the symptom.

  Two cross-partial reaches went with it: Metrics and Reference both called
  Call Notes' fallback through a `typeof` guard, and that fallback was the one
  that swallowed failure outright — so reaching for it made them less honest,
  not more.

  **The pin DERIVES.** A hand-list of call sites is only as good as the day it
  was written: the survey that opened this work said five sites, and a grep
  found seven (g116's sixth direction). So the net sweeps every partial for
  `navigator.clipboard` / `execCommand('copy')` and exempts by NAME with the
  reason beside each — today `copyText_` itself, and `intakeCopyImage_`, which
  copies image BYTES via `ClipboardItem` and already degrades visibly by
  opening the image in a tab.

  Verify: the T5-1 pin (the derived sweep plus its non-vacuity checks), the T4
  and T5 DOM pins driving a denied `execCommand` and a rejected `writeText`,
  bite-checked eight ways.

  **AMENDED (cycle 23 CNUI-07, 2026-10-01): the TOAST was a second claim.** The
  helpers reported failure correctly after T5, but the save path still showed
  "Saved · copied to clipboard" synchronously — before the copy had settled,
  and beside the "nothing was copied" box when it failed. A message that says
  the copy worked is part of the copy: the save path now passes its toast to
  `copyWithFeedback_` as `ok`, and a `fail` toast ("Saved — but nothing was
  copied to the clipboard") rides beside the manual-copy box, so the rep still
  learns the note saved. Verify: the CNUI-07 DOM pin (a blocked clipboard never
  shows "copied"; a working one does), bite-checked.
  **AMENDED (cycle 25 F21, 2026-10-14): a claim about an EARLIER copy is the
  same lie.** When a save failed while the rep was already typing the next note,
  the toast said the failed note was "on your clipboard". It meant the save-time
  auto-copy, which may have failed and which the rep had very likely copied
  over since. The note was then nowhere: not in the form, the draft slot or,
  reliably, the clipboard. It now opens in the copy dialog (the CNUI-01 branch's
  `cnShowUnsavedNote_`), and the toast says so. Verify: the F21 (cycle 25) DOM
  drive.

**AMENDED (Cycle 28 F16, 2026-12-16 — FO-26-85): the last clipboard claim.** Cycle 25 F21 stopped the failed-save toast from saying the note was on the clipboard when the rep had typed the next note. The third branch of `cnRevertPendingSubmit_` — the form is gone, so the note is parked in the sticky-draft slot — still ended "…and is on your clipboard". The save-time copy may have been refused (g76's own rule) or copied over since; the draft slot is the one place the note is known to be. The toast now says "kept as a draft (it restores on the Log view)". Verify: "Cycle 28 F16 DOM: a save that fails after the rep has LEFT the Log view" (bitten) (INV-584).

**AMENDED (Cycle 28 F58, 2026-12-17): a dialog's sentence about the copy is a claim too.** The intake note-draft dialog said the note had been "copied to your clipboard, and added to your Call Notes history" as fixed text, whatever the clipboard did. `copyWithFeedback_` now takes an optional `done(ok)` and calls it with the copy's real outcome; `intakeAutoLogNote_` shows the dialog FIRST and then copies, so the dialog's own status line (`#intk-note-copy`, role=status) can say "Copied to your clipboard" or "Not copied — the browser refused the clipboard; copy it from the box above". The title is "Note drafted for the CRM"; the Call Notes save keeps its own line. RULE, extended: open the surface that will report the outcome before starting the action it reports. Verify: "F58 DOM" (bitten) and the "F58 + FO-28-62:" pure pin.

<a id="g77-showtoast-msg-type-normalizes-the-variant-pass"></a>

- **`showToast(msg, type)` normalizes the variant — pass either form.**
  Most callers pass the full class (`'toast-success'` / `'toast-error'` /
  `'toast-warn'` / `'toast-info'`), but the Training / EmpDocs partials pass
  bare names (`'success'` / `'error'` / `'warn'` / `'info'`). `showToast`
  (`script_core.html`) now normalizes via
  `cls = /^toast-/.test(cls) ? cls : (cls ? 'toast-' + cls : '')` so both
  render the colored rail + correct glyph. Before the 2nd-pass fix, bare
  names rendered with NO accent rail and fell through to the info glyph
  (18 Training/EmpDocs callsites). `.toast-info` was added at the same time
  (only success/error/warn existed). Either calling form is fine now —
  don't "fix" callers to one style.

<a id="g78-call-notes-flag-enum-vs-blank"></a>

- **Call-notes flag enum vs. blank.** `FlagType` is `''` / `'action'`
  / `'training'` / `'review'`. `sanitizeFlagType_()` lowercases + range-
  checks; bad values fall back to `''` rather than throwing, so
  experimental UI tweaks can't write garbage into the column.
  `Resolved` is only meaningful when `FlagType=action`; the resolve
  endpoint rejects calls on other flag types. Switching flag types
  (e.g. action → training) clears `Resolved` as a side-effect, so
  stale `resolved=TRUE` from a prior action cycle doesn't resurface
  if the rep flips back to action.
  **Urgent and Escalate to manager are not in this column** (28post Batch 4
  added the second): they live in `subformData.flags`, so a reader of
  `FlagType` alone sees neither, and an escalation is resolved by its own
  endpoint (`setCallNoteEscalation`), not the action-only resolve.

<a id="g79-eod-digest-runs-hourly-and-matches-each"></a>

- **EOD digest runs hourly and matches each rep's local EOD hour.**
  `sendCallNotesEodDigest` is triggered `everyHours(1)`; on each run it
  walks the roster and emails a rep only when their local hour equals
  `CONFIG.CALL_NOTES.EOD_WARNING_HOUR` (hour-equality, not a ±minute
  window). This reliably reaches reps in every timezone — the prior
  once-at-manager-5pm window silently skipped offshore reps (IST/PHT)
  whose local 5pm never coincided with the manager's. Most hourly runs
  send nothing (no reps at their EOD hour with unresolved flags), so the
  cost is just a cached roster walk. `EOD_WARNING_WINDOW_MINUTES` is
  retained in CONFIG but is no longer used by the gate. A rare
  trigger-jitter could double-match a rep within the same local hour — a
  benign duplicate reminder, not a miss.

  **AMENDED (26post N, operator 2026-12-09 — "allow users to adjust notification
  settings").** Each person turns the automated emails they receive on or off by
  type. A sender asks `notifyEmailWanted_` (or `notifyKeep_` over a list, which logs
  an `off` row), and a pin derived from every `appSendMail_` call holds it: a new
  automated email either asks, or is named on `NOTIFY_ALWAYS` with its reason. A
  digest everyone turned off is an ok run, not a failure; an hourly job records an
  off person as handled for the day so its make-up runs do not log them again.

  **AMENDED (26post R1, operator 2026-12-01 — "automated emails are firing
  on weekends/holidays").** Every trigger here is `everyDays(1)` or hourly, so
  every digest and reminder went out on a Saturday, a Sunday and a company
  holiday exactly as on a Tuesday. One rule now decides for every scheduled
  job that sends ROUTINE mail — `mailRunToday_(tz)` → `mailRunPlan_`: Monday
  to Friday, and not a day `companyHolidayMap_` lists (the CDR Report's
  `Company Holidays` tab, g123). Three things about it are easy to get wrong:

  - **A skipped day must not be a LOST day.** A job whose window was
    "yesterday" would never mention Friday: Saturday's run was the one that
    read it. The plan carries `since` (the last workday) and `daysBack`, and
    the first run after a weekend reaches back — the missed clock-out alert
    and the brief ask `computeMissedClockOuts_(day.daysBack)`, the urgent
    digest and the brief read from `day.since`, the payroll export check
    looks at every morning since (an export due on a Saturday goes out on
    Monday, once), and a Friday weekly digest looks back a further week for
    each Friday before it that was a holiday (`mailWeeklyLookbackDays_`).
    The coaching recap already started where its last run ended (g115) — but
    its window read the HEARTBEAT, so the window now has a stamp of its own
    (`coachingRecapThrough`) that a skipped Friday does not move.
  - **A skipped run still stamps its heartbeat, and ends `idle`.** The
    heartbeat is the proof the trigger is alive; without it every Monday
    would open with "has not run in 26 hours" for each daily digest, on the
    one alert that still sends at the weekend. `idle` because a run that
    proves nothing must neither clear a failure stamped on Friday nor stamp
    one. The daily brief's skip stamp has a second job: it is what keeps the
    standalone digests standing down on Monday morning (the 7 am training
    digest would otherwise arrive an hour before the brief that carries it).
  - **The day is the READER's.** The manager digests are judged in
    `MANAGER_TIMEZONE`; the end-of-day reminder in each rep's own timezone,
    per rep, so one hourly run can pass over a rep on their Saturday and
    remind another still on Friday. The 6 am-IST missed clock-out job is the
    managers' evening, and is judged as that.

  **What is not gated, on purpose:** the admin failure alert
  (`sendAutomationHealthDigest` — the operator kept it), the pay-week
  reminder (its day is already computed, and moves off a holiday), the
  Spanish auto-assign notice and the Dept Request reply scan (event mail,
  not routine), and the nightly self-test's failure notice. A holiday
  calendar that cannot be read is weekends only — the rule errs toward
  SENDING, and so does a date it cannot parse. Pinned by a net that derives
  the job list from the installer and `TRIGGER_GROUPS`: a scheduled job that
  sends mail asks the rule or is named in the pin's exemption list with its
  reason.

  **AMENDED (Cycle 28 F32, 2026-12-14): the heartbeat a skip day stamps is
  not a delivery.** R1 has every job stamp its heartbeat on a day it does not
  send, so a quiet weekend never reads as a dead trigger. But the daily
  brief's heartbeat was ALSO what the four digests stood down on (INV-151),
  and CORE-01's rule — a failed brief withholds the stamp, so the digests
  resume — was undone by the next skip day: Friday's brief fails, Saturday's
  and Sunday's runs stamp, and on Monday at 7 am the digests read Sunday's
  stamp as "the brief delivered yesterday" and stand down. Two keys now. The
  heartbeat `managerBrief` is stamped on every run and is what the liveness
  row and the trigger detector read. The delivery beat `managerBriefSent` is
  stamped when a brief run ends with no failed send, and a skip day stamps it
  only to CARRY an unbroken one — yesterday's or today's — read before the
  heartbeat is stamped. Nothing to carry after a failed Friday, so Monday's
  digests send. Not done as the scan's line put it ("a skip day does not
  stamp the heartbeat"): with no stamp at all every Monday would bring the
  digests and the brief together, and a quiet weekend would read as a dead
  trigger. Left: a trigger that does not run on a Saturday breaks the chain
  and Monday doubles once. RULE: one stamp cannot say both "the trigger ran"
  and "the mail went out" — when a second reader needs the second meaning,
  give it its own key. Verify: "Cycle 28 F32" (INV-552).

**AMENDED (Cycle 28 Batch 14 — F17, F79 — 2026-12-17): a skipped run that read as a sent one, another timezone's clean hour, and a notice rerouted past the person who chose.** (1) *The skip.* A skipped run stamps its heartbeat (above) and so read on Admin → System exactly like one that had sent — only the execution log said otherwise. `stampDigestLastRun_(key, null, day.why)` now also writes `skipped:<key>` = `{at, why}` with the heartbeat's own stamp; `digestSkipOf_` returns the reason only while that stamp is still the heartbeat, so the next run that sends ends the mark; the jobs table reads "Skipped — skipped: <why>; routine mail goes out on workdays". Every `mailRunToday_` skip passes its reason. (2) *The clearing.* The end-of-day job's clean pass cleared `CallNotesEodDigest` — but a clean 17:00 in India proves nothing about a US send that failed at its own 17:00 an hour earlier, and the failure left the dot before anyone saw it. A clean pass now leaves a stamp younger than `EOD_CLEAR_AFTER_HOURS` (23) in place and ends `idle` (`eodCleanHourClears_`). (3) *The choice.* `notifyKeep_` asks each recipient's choice — but a filled-in-form notice whose sender has left goes to the managers, whose "a form you sent was filled in" switch is about forms THEY sent; filtering by it could leave the notice with nobody and wrote no delivery row. A rerouted notice skips that filter, and every notice writes a `formSubmission` row (`sent`, or `failed` before the error is rethrown). RULE: a stamp a later run can move must carry what that run proved and no more, and a recipient's choice governs only mail that is theirs. Verify: the pure pins "F17: a run skipped", "F79(a)" and "F79(b)" (INV-599..601).

**AMENDED (Cycle 28 Batch 17 — F18, F31 — operator 2026-12-17): the weekend rule skipped a rep who worked, and "weekends only" was not true.** (1) *Who worked.* `mailRunToday_`'s rule kept a weekend or company holiday quiet for every rep — so a rep on a Saturday shift got no end-of-day reminder for the notes they took that day. The reminder now asks `eodReminderDue_`: a workday as before; any other day, only a rep with a ClockIn row for that day. The Timesheet is read once a run, and only when some rep's hour falls on a non-workday (`eodClockedInDays_`, yesterday to tomorrow in `CONFIG.TIMEZONE`). A failed read sends those reps nothing and is named in the run's problems — never read as "nobody clocked in". (2) *The promise.* The paragraph above said "a holiday calendar that cannot be read is weekends only". It was not: `companyHolidayMap_` serves the US federal list while the tab is unreadable, so Veterans Day silenced routine mail with nothing said. Routine mail now reads `mailHolidayMap_`, which is `{}` while `holidayCalendarUnreadable_()` names a reason, and the health dot raises `holidays` / `unreadable`. An ABSENT or EMPTY tab is not "unreadable": the federal fallback stays there, as the operator kept it (F-09). RULE: a mail rule that errs toward sending must say what it could not read, and "no day off" for the team is not "no day off" for a rep who worked. Verify: the pure pins "F18 (Cycle 28 Batch 17)" and "F31 (Cycle 28 Batch 17)" (INV-612, INV-613).

**AMENDED (Cycle 28 Batch 18 — SF-1, 2026-12-17): a second send for the same event asks too.** A Spanish assignment with on-thread notes on (R2b) is told in a note on the request's own thread, sent through the Gmail REST API, not `appSendMail_`, so the preference net derived from `appSendMail_` calls never saw it. An assignee who had turned assignment mail off still got the note. `spanishNotifyAll_` now asks `notifyEmailWanted_(to, 'spanishAssigned')` before the note and hands an off assignee to the summary path, which asks the same and sends nothing. THE NET now also derives every function that posts to the Gmail send endpoint, with the on-thread sender's preference delegated to its one caller. RULE, extended: every automated email asks its recipient's choice, whatever sends it. Verify: "SF-1 (Cycle 28 Batch 18)" and THE NET (INV-527, INV-519).

<a id="g80-subformdata-column-p-is-a-generic-per"></a>

- **`SubformData` (column P) is a generic per-note metadata JSON blob.**
  Every client-writable input into it is size-bounded: the submit-path keys
  via `sanitizeCallNotePayload_`'s caps (INV-143), and — since cycle 11
  (L-1) — the four email-composer subform detail objects via
  `CN_EMAIL_DETAILS_MAX_CHARS` (16k combined serialized, enforced in
  `validateEmailSelections_` so BOTH Preview and Send reject identically;
  `sanitizeEmailSelections_` also coerces non-object details to null). They
  were the one unbounded input: a huge pasted specialNote rode into the
  ~50k-cap cell, the post-send stamp failure was swallowed (INV-42), and a
  near-cap blob made every later pin/flag/feedback write on that note throw.
  **Cycle-12 F11 closed the same class in the LENGTH dimension:** the two
  APPEND-ONLY arrays (`feedback[]` — one entry per manager reply / comment /
  rep ack / clarification — and `externalEmails[]` — one per external send)
  had no bound at all, so a long coaching thread on one note, or a note
  emailed repeatedly, walks the cell toward the same limit. All FOUR appends
  now go through `cnAppendBounded_`, which enforces an entry-count cap
  (`CN_FEEDBACK_MAX_ENTRIES` 200 / `CN_EXTERNAL_EMAILS_MAX_ENTRIES` 100) AND a
  serialized-size check (`CN_SUBFORM_MAX_CHARS` 45k, under the cell limit),
  REFUSING with an actionable error and popping the entry back off rather than
  silently dropping the oldest (these arrays are the coaching/send RECORD — the
  INV-96 posture). **The non-growing writes (flag / resolve / pin) are
  deliberately NOT size-gated** — they set scalar fields and are the recovery
  path for an already-oversized note; gating them would make such a note
  unfixable. The `externalEmails[]` stamp runs after a successful send, so a
  refusal there only logs (INV-42) and skips the cell write.
  Originally introduced to persist email-composer subform selections
  (so a "re-send same departments" flow can re-open the composer
  pre-populated), the blob now also stores: `trainingQuestion`
  (set on submit when training flag is selected),
  `trainingReply` / `trainingReplyBy` / `trainingReplyAt`
  (set by `setCallNoteTrainingReply` when a manager answers),
  `pinned` / `pinnedAt` (set by `setCallNotePinned`),
  `completionSeconds` (form-start-to-submit duration captured on
  submit, used by `managerGetShiftStats`'s median calc), and — the
  pilot round-1 pair (2026-08-21), both client-writable and
  INV-143-whitelisted/bounded — `reviewComment` (optional free text on
  a review flag, trimmed + 2000-char cap, set at submit or via
  `setCallNoteFlag`'s 4th arg) and `callDirection` (stored ONLY as
  `'outbound'`; absent = inbound, a bounded enum like `intakeType` so
  no migration and no garbage values). Future
  per-note metadata should also live here rather than spawning new
  columns. `callNoteRowToObject_` tries `JSON.parse` and returns
  `null` on failure rather than throwing — corrupted blobs should
  never break a read.

  **AMENDED (cycle 26 DQ2, operator 2026-11-19): a key that changes what a
  note counts as.** The intake count is "notes whose SubformData has an
  `intakeType`". An amended send logs a note too, so correcting a form was
  counted as a second intake call. The amended send's note now carries
  `intakeAmend: true`, and `cnIntakeNoteCounts_` — the one test the counter
  asks — leaves it out (not counted, not timed). Because the key changes a
  metric, the whitelist is narrow: only the boolean `true`, and only when the
  same payload has a valid `intakeType`. Notes saved before DQ2 have no mark
  and count as they did; nothing is back-filled. The chip on the note reads
  "PMD amended", which is where a rep or a manager can see why a note is not
  in the count.

<a id="g81-late-google-script-run-successhandlers-in-call"></a>

- **Late `google.script.run` successHandlers in Call Notes loaders
  guard on `currentView`.** Every Call Notes loader (`cnLoadToday_`,
  `cnLoadDateRange_`, `cnFireSearch_`, `cnMgrLoadQueue_`,
  `cnMgrLoadRepNotes_`) captures `const requestedView = currentView;`
  and skips the render branch on success/failure when
  `currentView !== requestedView`. (The dead `cnLoadDate_` wrapper was
  REMOVED in cycle-17 batch ⑥ together with this list's mention of it —
  the A4 precedent.) Without this guard, a slow-network
  nav-away clobbers the new view's innerHTML because every view writes
  into the same `#view-area` node. State updates (CN_STATE.*) still
  happen unconditionally so the cache stays warm for when the rep
  returns. Apply the same pattern to any new Call Notes loader.
  **A structured `{error}` response is NOT a wipe (cycle-17 C17-5):** only
  the not-configured (enrollment) branch may clear
  `rollingNotes`/`historyNotes`; any other `{error}` — and every transport
  failure — PRESERVES last-good, sets
  `rollingLoadFailed`/`historyLoadFailed`, and NULLS the SWR stamp
  (`rollingEntry`/`historyEntry`) so a failed round is never served as
  fresh (the INV-129 cache-only-on-success rule applied client-side). A
  failed load with NO last-good renders `errorStateHtml_` in the stack,
  never the empty-day state (the skip-render/INV-187 variant the A12
  tripwire cannot see). Pinned by the C17-5 pin.
  **The same shape outside Call Notes (cycle 22 D9, 2026-09-25):** a QA comment
  post whose success arrived after the reviewer had opened a DIFFERENT
  recording cleared that recording's composer and pin and resumed its player.
  The handler now returns (with a toast) unless the same recording is still
  open. A late handler must check the ITEM it acted on, not just the view.
  **AMENDED (cycle 23 CNUI-03, 2026-10-02): a viewer is a loader too, and its
  stale FAILURE is dropped as well.** The patient timeline and the form-
  submission viewers (rep and manager) painted whatever answer arrived: a late
  one re-opened a viewer the rep had closed, or drew the previous patient under
  the next one's title — and a stale failure closed the viewer that replaced
  it. `CN_VIEWER_SEQ` moves on every open and every close; a handler whose
  number is no longer current returns. Verify: the two CNUI-03 DOM pins.
  **AMENDED (cycle 25 F36 + F38 + F39, 2026-10-14): three more handlers that
  answered for the wrong request.** (F36) The search guard compared the query text, so
  a slower answer for the old field tab, range or archive scope painted under the new
  one; it now compares the request (`CN_STATE.searchSeq`). (F38) The manager's per-rep
  load guarded its success but not its failure, so rep A's late error replaced rep
  B's notes. (F39) History's background refresh cleared its "Refreshing…" pill only in
  the callback a dropped (stale-range) answer never reaches. `cnLoadDateRange_`'s
  `always` now runs on every settle path — and clears only History's own pill, since
  another view's shares the id. Verify: the F36, F37 + F38 and F39 (cycle 25) DOM
  drives.

  **AMENDED (cycle 26 F55): the answer that routes.** The handbook's boot
  asks for the chapters and, when they arrive, `hbReady_` opened Home (or the
  link's section). On a first visit the whole handbook is one answer and takes
  seconds — and the bar's search, the avatar and the phone's tabs work from
  the first paint. A reader who had opened Profile, typed a search or started
  a quiz was put back on Home when the chapters landed: the search in flight
  dropped, the sitting discarded. Only the boot placeholder (`#hb-boot`) is
  routed away from now; with any other view on screen the chapters are taken
  (the contents, the versions) and the view repaints only what needed their
  names — Profile's department list, Saved, My training, the quiz list, Forms,
  Home's tiles (`hbChaptersLanded_`). A failure with the reader elsewhere is a
  sticky toast, not a message in place of their view. Verify: the F55 "the
  chapters" DOM drive (a slow `getManualParts`, each view opened meanwhile).

  **AMENDED (cycle 26 FO2): a view that branched on an answer not yet here.**
  The handbook's Training and Profile pages decide what a MANAGER sees — Team
  training, the Mine / My team switch, quiz lock-outs — from the profile
  (`HB_ME`). A manager who opened either before `hbGetMe` answered got a
  reader's page, and the answer's arrival repainted only the profile's own
  sections; the team surfaces stayed empty until the view was left and
  re-entered. A profile that FAILED to load looked the same. The page now
  holds four states (`hbLeadState_`: wait, error, yes, no), each surface
  records the state it was drawn for, and `hbApplyMe_` redraws one only when
  that changed — so an ordinary profile answer rebuilds nothing under the
  reader. "Could not tell whether you manage a team" is said, with Try again.
  Verify: the FO2 pin and DOM drive (the profile held on a gate).

  **AMENDED (cycle 26 F58 + F60): an answer older than the screen, and a
  wait that guesses.** The Scratchpad paints from its session copy and
  refreshes behind it. A refresh asked for before the rep typed and saved
  could answer AFTER that save, with the text as it was before — and it was
  painted over the newer text, so the next keystroke saved the old text plus
  one character. Each page has a `touched` count (a keystroke, a save
  landing); a load compares it with the count when it was asked for, and an
  answer the screen has moved past is neither painted nor kept as the
  session copy. A page that will not open now offers "Try again" instead of
  an empty, disabled pad.

  The tour had the opposite mistake: it did not wait for an answer at all,
  only for ~1.9 seconds. A view that took longer — any cold read — lost its
  step, and the run then stamped the tour seen. The ~1.9 s now counts only
  while the view is NOT showing its loader; a view still loading at 20 s is
  given up on, and that run is not stamped.

  **AMENDED (cycle 26 FT3): which loader.** F60's "is the view still
  loading" read one thing — `renderLoading`'s full-view
  `.state-center[role=status]`. The app has a second shared loader: My
  Stats, Team Metrics and Training draw their frame at once and put the
  inline `.m-loading` inside it. The tour's Stats step targets something
  inside that frame, so the cold read F60 was written about was still given
  the plain ~1.9 s and skipped. `TOUR_VIEW_LOADERS` names both, each scoped
  to `#view-area` — a reader or quiz overlay's own loader is not the view's.
  Skeleton blocks are deliberately not a signal: a Dashboard widget may keep
  one for as long as its data is absent, and a step would wait out the cap.

**AMENDED (Cycle 28 F81 + F43, 2026-12-16): an answer is to the request it was made for.** Three more late answers painted over newer state. (1) *The clock.* `clkRefreshState_` (focus, the periodic reconcile, a day rollover) could be answered after a punch the rep pressed meanwhile; the punch's own response carries the new state, and the older answer painted the pre-punch buttons back. `CLK_PUNCH` counts punches in flight and settled: a refresh answered while one is in flight, or after one settled since it asked, is dropped — the next reconcile asks again. (2) *The Adjust dialog's "Awaiting approval" list* kept the previous open's content until its read answered, and drew nothing at all when the read failed: it empties on open, numbers its reads (`ADJ_PENDING_SEQ`) so an earlier open's late answer is dropped, and says "Couldn't check for requests already awaiting approval — one you filed earlier may still be waiting." on a failure or an `{error}`. (3) *A Google Forms import* wrote into `TRAIN_STATE.qed` when it answered — whichever editor was open then, or a new blank one: it keeps the editor it was asked for, and one closed meanwhile is told "The quiz editor was closed — the import was not used." Verify: "Cycle 28 Batch 12 DOM" (three bites) and the UI-ESC drive's import case (bitten) (INV-585, INV-588, INV-589).

<a id="g82-cnrendersubforms-is-shape-keyed-via-host-dataset"></a>

- **`cnRenderSubforms_` is shape-keyed via `host.dataset.shapeKey`.**
  Re-rendering the same shape is a no-op so typing into the Update
  Type field doesn't wipe in-progress subform values on every
  keystroke. When the shape changes (e.g. user switches from
  "Verified Shipping" to "Close Order"), the function first calls
  `cnGatherComposerSelections_()` in a try/catch to snapshot the
  prior DOM into state — so flipping back to the original shape
  restores their values.

<a id="g83-cntogglecomposerdept-updates-the-modal-in-place-no"></a>

- **`cnToggleComposerDept_` updates the modal in place, no full re-render.**
  Earlier versions re-rendered the entire modal innerHTML on every
  chip click, which flashed visibly. The current implementation calls
  `cnUpdateComposerDeptUI_` which mutates only the parts that depend
  on dept selection: chip `aria-pressed` states, the conditional
  "Other" email row, and the update-type datalist's option set. The
  `cnGatherComposerSelections_()` call up front is still defensive —
  it snapshots any in-progress subform values into state so a future
  re-render (e.g., subform shape-key change) doesn't lose typing. Any
  new dept-dependent UI must be added inside `cnUpdateComposerDeptUI_`,
  not in `cnRenderComposerFormStep_` alone, or it won't track toggles.

<a id="g84-optimistic-ui-for-submit-flag-resolve-on"></a>

- **Optimistic UI for submit / flag / resolve on Call Notes.**
  Submitting, flagging, and resolving notes are optimistic — the
  client mutates `CN_STATE.rollingNotes` and calls render BEFORE the
  server RPC fires. Pending notes carry `_pending: true` and render
  with reduced opacity + a "Saving" badge in place of action buttons.
  Server failure triggers `cnRevertPendingSubmit_` (for submit) or
  restores the prior flag/resolved state (for toggles), and surfaces
  a clear toast. Flag/resolve/pin attempts on a pending note show
  "Just a moment — still saving" since the server has no record of
  it yet. A per-note `_flagInFlight` guard drops rapid double-clicks
  on flag / resolve / pin toggles — the second click is silently
  ignored while the first RPC is in flight. Edits and emails remain
  pessimistic — they require a server-issued noteId.
  **AMENDED (cycle 22 C10, 2026-09-23): the optimistic contract has to
  survive the live refresh too.** `cnRefreshRollingStack_` (g98) replaces the
  stack with the server's list, so a poll requested BEFORE a save confirmed
  carried a list without that note, and the just-saved note vanished for up to
  a minute. Each confirm now stamps a monotonic `_confirmSeq` (a
  client-transient key the render signature ignores). A refresh keeps every
  confirmed note newer than its own request, alongside the `_pending` ones. It
  is a counter, not a clock: a confirm and a poll can share a millisecond.
  Verify: the C10 DOM pin, both ways (kept against an older poll, dropped by a
  newer one).
  **AMENDED (cycle 23 CNUI-02 + CNUI-06, 2026-10-02): an optimistic UNDO
  claims nothing before the server answers.** Undo-save said "note deleted" and
  restored the text at once, so a refused delete left the saved note's text in
  the form and the next Save filed it twice; it now announces and restores on
  the delete's success, and keeps text typed meanwhile. A Save & Compose
  cancelled past the 5-minute window had the same shape: `deleteCallNote` names
  that refusal (`windowClosed`), and the cancel keeps the note and clears the
  form when it still holds that note. Verify: the CNUI-02 and CNUI-06 DOM pins.
  **AMENDED (cycle 25 F22, 2026-10-14): C10's rule covers every WRITE, not just
  a save.** A live refresh requested before a delete (Ctrl+Z's undo of a save
  included), an edit or a flag/urgent/pin/resolve toggle carried the server's
  earlier state. A deleted note came
  back onto the stack, and a toggle reverted. Every such write now calls
  `cnMutBegin_` / `cnMutEnd_` (one sequence counter, bumped at the start and
  the end), and the refresh drops a list that predates one; the next poll reads
  the settled state. A list answered while a write is in flight needs no guard:
  deletes and edits are not optimistic, and an in-flight toggle keeps its local
  object (INV-56) — a mutant without that half was measured equivalent. Verify: the F22 (cycle 25) DOM drive.

  **AMENDED (cycle 26 F41): a read asked for before the change.** The
  Spanish inbox paints its session cache and re-reads behind it, and each
  re-read is two Gmail scans that take seconds. A resolve, claim, release or
  auto-assign made in that window was applied to the page — and then the
  read landed, computed before it, and replaced the list and the cache: the
  resolved card came back (and could be resolved, and replied to, a second
  time) and the claim pill vanished. Changes made here are now NUMBERED
  (`spanishNoteLocal_`); a read notes the number when it is asked for, and
  the changes made since are re-applied to its answer before it is used.
  Dept Requests had the same shape in a narrower window, and its stale
  answer also stamped the round fresh for 45 seconds; there the answer is
  simply dropped (`drLocalChange_` / `drAnswerPredatesChange_`) — the local
  patch is exact for a rep, and a manager's reconcile is already on its way.

  The resolve dialog had the mirror problem: it closes BEFORE the server
  answers, so a "Resolve failed: Lock timeout" left the member with a toast
  and up to 500 typed characters gone. The outcome and note are kept until
  the answer is a success, and given back when the dialog is opened again
  for the same request(s) — keyed, so a note written about one request is
  never offered on another.

  **AMENDED (Cycle 28 F25, 2026-12-12): what a bulk press takes, and what an
  answer is painted as.** Two more of the same shape on the two shared lists.
  (1) *A tick out of sight.* Select all shown had always skipped a closed
  group, but a card ticked and THEN hidden — its group closed, its TRX fold
  folded, pushed behind the display cap — stayed in the selection: the bar
  counted it and Resolve selected or Assign selected acted on a request the
  person could no longer see. `spanishSelIds_` and `drSelIds_` are now the
  ticked boxes on screen (`spanishSelVisibleBoxes_`, `drSelVisibleBoxes_` —
  for a Dept Request fold its own state decides, so one still animating shut
  does not count). The tick itself is kept and counts again when its group
  opens; the bar is re-synced after a fold toggle and each repaint. (2) *An
  "already" answer.* A Dept Request someone else had just resolved came back
  `already`, and the page painted it as this press's: "marked in app", a
  resolution time taken from its open age, one more hand-marked resolve in the
  strip. `drApplyResolved_(id, true)` paints plain "resolved" with none of the
  three, and the list is read again for how it really ended — for a rep as
  well as a manager, from the single button and the bulk alike. RULE: an
  optimistic paint claims only what this press did, on only what this press
  could see. Verify: the three "Cycle 28 F25 DOM" drives — the Dept Requests
  one holds a closing animation open, since jsdom hides a closing fold at once
  and the fold's own state was never asked (INV-392, INV-512).

**AMENDED (Cycle 28 F16, 2026-12-16 — FO-26-85): the two loaders F22 missed.** Cycle 25 F22 numbered the note actions (`_mutSeq`) so the live refresh drops a list asked for before one. The pinned tray (`cnReloadPinnedTray_`) and History (`cnLoadDateRange_`) did not ask: a tray read overtaken by an unpin put the note back, and a History list overtaken by a delete brought the deleted note back, until the next load. Dropping the answer would leave them empty, so each asks the same read again when `_mutSeq` moved — at most twice, so a page whose actions never settle still gets a list — and History's `then` / `always` ride the answer that is painted. Verify: "Cycle 28 F16 DOM: a pinned-tray or History read" (two bites) (INV-584).

<a id="g85-form-completion-timer-is-persisted-to-localstorage"></a>

- **Form-completion timer is persisted to localStorage.**
  `cnFormTimerStartIfNeeded_` writes the start ms to
  `localStorage['umsCallNotesFormStartedAt']` on the first form
  input event; survives reloads (refresh mid-note shouldn't reset
  the clock). On submit, `cnFormTimerEndAndGet_` returns the elapsed
  seconds — capped at 30 min as null (rep walked away mid-note,
  shouldn't pollute the median). The value rides into the server
  payload as `subformData.completionSeconds`; the manager Stats tab
  medians over notes that captured one. Any new form-clearing path
  must call `cnFormTimerReset_` or the next note will inherit the
  prior session's elapsed time. **AMENDED (cycle 22 C4):** "a form-clearing
  path" includes every way a Save & Compose transaction COMPLETES, and there
  are two: the department send and, since C4, the External send the flow
  follows the rep into. Both go through `cnCompleteComposeFlow_` (form, timer,
  draft), so a third completion path should call it rather than clear by hand.

<a id="g86-sticky-form-draft-is-auto-saved-on"></a>

- **Sticky form draft is auto-saved on every input.**
  `cnPersistActiveFormDraft_` writes the active form contents to
  `localStorage['umsCallNotesActiveFormDraft']` debounced 400ms.
  `cnRestoreActiveFormDraft_` runs on Log view enter and surfaces a
  "Draft restored" toast when a draft was present. Both the
  successful-submit path and the explicit Clear Note button call
  `cnClearStickyFormDraft_`. **If you add a new form-clearing code
  path, call it there too** or the draft will resurrect on next load
  even though the rep meant to start fresh. **AMENDED (cycle 22 C4 + C11):**
  the External send was such a path and did not clear. The Save & Compose flow
  was dropped on the tab switch, so the next Save wrote a DUPLICATE note and
  untouched fields carried into the next patient's. Every completion now goes
  through `cnCompleteComposeFlow_`. And a clear is only a clear if nothing is
  still writing: `cnClearActiveForm_` first ends any running dictation
  (`cnVoiceStopAll_`, handlers detached BEFORE `abort()`), because a session
  captured the field's text when it started and wrote it back on its next
  result. Verify: the C4 and C11 DOM pins.

  **AMENDED (cycle 23 CNUI-01, 2026-10-01): the slot holds ONE draft.** A save
  that failed after the rep had left Log parked its snapshot in the draft slot
  — over the NEXT note the rep had already started there — and the toast said
  the failed note "was kept as a draft". `cnRevertPendingSubmit_` now asks
  `cnStickyDraftHasOtherText_(snapshot)` first: live, DIFFERENT typing is kept,
  and the note that did not save opens in the manual-copy box instead. A slot
  holding nothing, or the failed note itself (Save & Compose keeps its text in
  the form), takes the old park-as-draft path. Verify: the two CNUI-01 DOM pins,
  bite-checked.
  **AMENDED (cycle 25 F40(e), operator option 1, 2026-10-14): the slot is shared by
  WINDOWS.** The main window and the pop-out wrote one draft. A save in either wiped the
  other's unsaved note, and a reload loaded the other window's note silently, which may
  be a different caller. Each draft now records the page that wrote it (`CN_WINDOW_ID`,
  in memory only). A window clears and empties only its own draft. Another window's
  draft, or one from before a reload (the two cannot be told apart), is offered
  (Restore / Not now), and a Restore into a form already typed into opens the copy
  dialog instead. Verify: the F40(e) (cycle 25) DOM drive.

  **AMENDED (cycle 26 F59 + F58): one slot, and what gets written over.**
  F40(e) made another window's draft something this window OFFERS. But the
  slot still held one draft: after "Not now", the rep's next keystroke in
  this window persisted this window's form into the slot, over the declined
  one — and with it gone, it was never offered again. Before this window
  writes the slot it now PARKS a draft that is another window's
  (`umsCallNotesParkedDrafts` — one per originating window, its newest, the
  three newest, the slot's own 24 hours). "Not now" parks at once and says
  the note is kept; a parked draft is offered on the next Log enter that has
  nothing foreign in the slot; Restore unparks; a window's own entry leaves
  the list when its note is saved or cleared.

  The Scratchpad had the same shape in memory: ONE `latest` / `latestPage`
  pair for the text not yet saved. Type on page A while a save is in flight,
  switch to B, and the save that drained re-read the editor — by then
  showing B — and stored B's text; A's last typing was never sent. Typing on
  B replaced A's waiting text outright. Unsaved text is now `pending`, by
  page id, kept until a save of exactly that text lands; the editor is read
  only as the page it shows; a save sends an off-screen page first.

  **AMENDED (cycle 26 FT1): recovered text with nowhere to go.** F58 sends
  unsaved text whose page changed elsewhere (or was deleted) to a NEW page,
  "Recovered text", rather than over what is there. A scratchpad holds ten
  pages. With ten already, the add was refused, the refusal reached only the
  status line, and the text stayed pending under the page it could not go
  back onto — so the next save wrote it there: the overwrite the recovery
  exists to prevent. (For a DELETED page it was every later save finding the
  page gone and asking for another new page.) A narrower race had the same
  end without a full pad: the text became sendable the moment the conflict
  was seen, and a keystroke in the second the add took armed a save.

  The text is now HELD: moved in `pending` to a key no page has (`held~…` —
  page ids are `main` and `p…`), which the browser mirror keeps across a
  reload and no save ever picks (`cnScratchNextPage_` skips it by its key).
  The pad goes back to showing the page as the server has it, and a row
  above the toolbar says what is kept, with Move to a new page, Copy and
  Discard. It is given its page without being asked as soon as there is room
  — after a page is deleted, or at the next open — and never asks the server
  for a page the pad is known not to have room for. While the new page is
  being made the text is not sendable, and one add runs per text.

<a id="g87-voice-dictation-routes-audio-outside-the-baa"></a>

- **Voice dictation routes audio outside the BAA boundary.**
  `CONFIG.CALL_NOTES.VOICE_INPUT_ENABLED` is off by default. When on,
  the mic button uses `webkitSpeechRecognition`, which in Chrome
  routes the audio to Google's speech-to-text service — and the Web
  Speech API is NOT covered by a typical Google Workspace BAA. The
  operator must confirm the org's HIPAA stance before flipping the
  flag; patient names, device types, and addresses dictated into the
  mic leave the browser. The flag is surfaced via
  `getCallNotesDepartments` → `CN_STATE.deptConfig.voiceInputEnabled`,
  so the UI never renders the mic when the flag is false.

<a id="g88-safetimezone-validates-roster-timezone-strings"></a>

- **`safeTimezone_` validates roster timezone strings.**
  `safeTimezone_(tz)` shape-checks the id first (IANA `Area/Location`
  or a `UTC`/`GMT±h[:mm]` token) and only then probes
  `Utilities.formatDate(new Date(), tz, 'z')`, falling back to
  `CONFIG.TIMEZONE` with a `Logger.log` warning. The shape gate is
  load-bearing: the V8 runtime's `formatDate` no longer throws on an
  unknown tz id (it silently resolves it to GMT), so the try/catch
  probe alone stopped catching roster typos. Residual gap: a
  well-shaped-but-unknown id like `Not/ATimezone` still passes (it
  formats as GMT). Used by `sendCallNotesEodDigest` and
  `sendDailyMissedPunchAlerts`. New code reading timezone values from
  the roster for trigger/automation contexts should route through this
  helper rather than raw `|| CONFIG.TIMEZONE` fallback.
  **AMENDED (cycle 23 TC2-6, 2026-10-02): onboarding closes the residual
  gap.** A well-shaped misspelling ("America/Chicgo") passed the shape check
  and became GMT for every punch the new rep made. `addEmployee` now injects
  `tzIdKnown_` — an Intl.DateTimeFormat probe, which THROWS on an unknown id
  where `Utilities.formatDate` silently uses GMT — into the pure validator, and
  a definite "unknown" is refused by name. The probe answers null (cannot
  judge) for a UTC/GMT offset token, which Intl does not read, and when the
  runtime fails a zone it must know, so a missing Intl never blocks onboarding.
  `safeTimezone_` itself is unchanged. Verify: the TC2-6 drive.

<a id="g89-personal-sheet-sync-failures-log-to-the"></a>

- **Personal-sheet sync failures log to the audit trail.**
  `writeToEmployeeSheet_` and `clearFromEmployeeSheet_` write a
  `PersonalSheetSyncFail` audit row on failure — it means a rep's
  personal Sheet is inaccessible and drifting from the ADP source of
  truth. These are surfaced (count + recent entries, 30-day window) in
  **Call Notes → Admin → Automation Health** (`getAutomationHealth`),
  so a manager sees the drift without reading the raw AuditLog.

<a id="g90-tag-admin-operations-hold-the-global-scriptlock"></a>

- **Tag admin operations hold the global ScriptLock across all
  enrolled rep Sheets.** `renameCallNoteTag` / `mergeCallNoteTags`
  iterate the roster via `applyTagTransformAcrossReps_`, open each
  rep's Sheet, parse + rewrite `subformData.tags[]` — all inside one
  project-level `ScriptLock` held for the full iteration. Concurrent
  submits / flag toggles / pins across other reps wait until the
  tag mutation completes. Acceptable today (admin ops are rare and
  the working set is small), but if you add reps in volume re-
  evaluate. Per-rep Sheet failures are swallowed via try/catch so one
  broken Sheet doesn't fail the whole rename, but the audit row's
  `repsTouched` / `notesUpdated` counts reflect only successfully
  rewritten reps. `archiveCallNoteTag` is cheap — only the Script
  Property changes — but it still acquires the same lock so it can't
  race with a rename/merge that depends on the current archive set.

<a id="g91-cn-card-buttons-use-data-cn-action"></a>

- **CN card buttons use `data-cn-action` delegation, not inline onclick.**
  `cnInstallCardDelegation_(area)` installs a single click listener on
  the view container that dispatches to `cnToggleFlag_`,
  `cnToggleResolved_`, `cnTogglePinned_`, `cnCopyNoteAgain_`,
  `cnOpenEmailComposer_`, `cnBeginEdit_`, `cnSaveEdit_`,
  `cnCancelEdit_`, `cnDeleteNote_`, `cnFindPriorCallsForTrx_`, and
  `cnToggleMoreMenu_` via the button's `data-cn-action` attribute.
  The note's ID is read from the closest `[data-note-id]` ancestor.
  A `_cnDelegationInstalled` flag on the area element prevents
  duplicate listeners when the user navigates between CN views
  (Log / History / Search share the same `#view-area` DOM node).
  Action handlers call `cnReRenderActiveView_()` instead of
  `cnRenderStack_()` directly — the dispatcher routes to
  `cnRenderStack_` in Log and `cnRenderHistoryStack_` in History so
  flag/pin/edit/delete updates render correctly in both views.
  `cnInstallCardDelegation_` also installs a delegated `keydown` on the
  same container: Cmd/Ctrl+Enter inside any `[id^="cnE-"]` inline-edit
  field saves that note (`cnSaveEdit_`). It's delegated (not a
  per-element listener) so it survives a mid-edit re-render — an
  optimistic flag toggle or ambient refresh recreates the edit field,
  which would otherwise drop a per-element listener; `cnBeginEdit_` only
  focuses the field.

  **AMENDED (cycle 26 F64): a pointer action needs a keyboard path.** Three
  things could only be done with a mouse. In the Scratchpad, a checklist
  item is ticked by clicking its box — hit-tested by the click's x-offset
  inside the list item — and a link opens on Ctrl/⌘+click; a keyboard user
  could do neither, and a screen reader heard no state on the box. Ctrl/⌘+
  Enter now does what the click does for whatever the cursor is in
  (`cnScratchEditorKeydown_`, sharing `cnScratchOpenLink_` and
  `cnScratchToggleItem_` with the click), and the box carries its state as
  CSS alternative text ("Not done: " / "Done: ") — the sanitizer strips ARIA
  attributes from stored HTML, so the state cannot ride one. In Issue Docs,
  a field box could only be DRAWN on the PDF by dragging: "Add box" beside
  the box type places one of that type in the middle of the page typed next
  to it and selects it, and the arrow keys ED2 already gave a selected box
  take it from there. Verify: the F64 pure pin and the two F64 DOM drives.

  **AMENDED (Cycle 28 F80 + F89, 2026-12-16): a keyboard path, and a name.**
  A glossary mark in the shared reader was `role="button" tabindex="0"` and
  answered only a pointer — Enter and Space did nothing — and the card it
  opens, which holds an Open link and Go-to buttons, was `role="tooltip"`, so
  a screen reader was told it held nothing to press. The card is a non-modal
  dialog named for what it shows, and one document listener opens a mark's
  card on Enter or Space (INV-572), in both apps. And two icon-only remove
  buttons were announced as "button"; they are named for what they remove,
  and a derived net fails on any other icon-only button with no name — three
  Reference close buttons are its known list, which only shrinks (INV-571,
  FO-28-50). Verify: the MRD-4 DOM drive and the pure pin "Cycle 28 F89…".

  **AMENDED (Cycle 28 Batch 16, FO-28-50, 2026-12-17): the net excuses
  nothing.** The three Reference close buttons are named, the known list is
  gone, and the pin asserts that no icon-only button lacks a name (INV-571).

<a id="g92-training-questions-email-managers-immediately"></a>

- **Training questions email managers immediately.**
  `submitCallNote` calls `notifyManagerTrainingQuestion_()` (best-
  effort, try/catch) when `flagType=training` and
  `subformData.trainingQuestion` is non-empty. Previously, managers
  only saw training questions in the weekly digest.
  **AMENDED (cycle 25 F31, 2026-10-14): from a card too.** Only `submitCallNote`
  sent the immediate mail. A question added when flagging an existing note as
  training (`setCallNoteFlag`) was stored and told nobody. The card path now
  mails the managers after the lock, once per question (a re-flag with the same
  question does not mail again). Verify: the F31 (cycle 25) drive.

<a id="g93-setcallnoteflag-accepts-an-optional-trainingquestion"></a>

- **`setCallNoteFlag` accepts an optional `trainingQuestion`.**
  When flagging an existing note as `training` from a card button,
  the client prompts for a question and passes it as the third arg.
  The server merges it into `subformData.trainingQuestion` inside
  the same lock. This parallels the active-form path where the
  question is set during `submitCallNote`.

<a id="g94-getmycallnotesrange-caps-at-90-days"></a>

- **`getMyCallNotesRange` caps at 90 days.** The date-range History
  endpoint validates both dates and rejects spans > 90 days. The
  client presets (Last 7, Last 30) stay within this cap; custom
  ranges could hit it. Returns notes sorted newest-first with the
  same response shape as `getMyCallNotes`. **AMENDED (cycle 22 C3):** the cap
  is MIRRORED client-side (`CN_HISTORY_MAX_SPAN_DAYS`, the same span
  arithmetic), so an over-long range is refused with its reason and never
  round-trips. A Node pin reads the server's literal, so the two cannot drift.
  The same batch made the loaded notes carry the range they describe
  (`historyNotesKey`): a failed load for a NEW range used to leave the previous
  range's notes under the new range's label.

<a id="g95-call-note-delete-window"></a>

- **Call-note delete window.** `deleteCallNote` enforces
  `CONFIG.CALL_NOTES.DELETE_WINDOW_SECONDS` (5 min). Reps can only
  delete notes within 5 minutes of creation — older notes must be
  edited in place. The window matches the time-clock `selfDeletePunch`
  pattern. The client's delete button (via `cnDeleteNote_`) shows the
  server's error if the window has passed.

<a id="g96-getcallnotesdepartments-requires-an-enrolled-employee"></a>

- **`getCallNotesDepartments` requires an enrolled employee.** Added
  an auth check so unregistered domain users can't read internal
  department email addresses. The CN client calls this after employee
  state loads, so the auth is always present.

  **AMENDED (cycle 26 F22): a gate narrower than the people its link is sent
  to.** The intake email carries a "Send feedback on this recommendation"
  button for every recipient at an org address (`isOrgEmail_(recipient)`).
  The page it opens collects text; `submitIntakeFeedback` then required a
  roster employee. That held while recipients were resolved from the roster —
  and stopped holding with 25post B6, which reads the Sales and PAP teams
  from the CDR roster: the button's usual readers are not on this app's
  Employees sheet, and each got "Not authorized." after typing their
  feedback. The endpoint now takes a roster employee or anyone signed in to
  an org account (`intakeFeedbackCaller_`), records the address, and marks
  the audit line "sender not on the roster". An account it cannot identify
  is told so — a different answer from an outside account's refusal (g128).
  The forged-id rule is unchanged: the submission must exist. Verify: the
  `F22` pin (driven, with the refusals before the lock).

<a id="g97-call-notes-ambient-polling-stops-on-tool"></a>

- **Call Notes ambient polling stops on tool switch.** `showView()`
  calls `cnStopAmbientPolling_()` when navigating to a non-Call Notes
  tool. Without this, the 60-second `getCallNotesAmbient` interval
  fired continuously even in Time Clock views.
  `cnStartAmbientPolling_()` restarts it on return to any CN tab —
  `showView` calls it symmetrically for `callNotes`-tool views (cycle-8
  fix; previously only the Log enter started it, so a deep-link/
  refresh-restore into History/Search left the badge + flag propagation
  dead). The start is IDEMPOTENT (a live timer is left alone) so
  CN-internal tab hops don't fire an extra RPC per nav.

<a id="g98-the-log-rolling-stack-live-refreshes-3"></a>

- **The Log rolling stack live-refreshes (#3).** The Log view is a
  today-only, fetch-on-enter view (`getMyCallNotes` returns one day);
  `cnRefreshRollingStack_` re-fetches today's notes + re-renders so a note
  logged in ANOTHER context (the pop-out / a second window — they share the
  server Sheet but NOT in-memory `CN_STATE`) surfaces without a manual nav.
  Triggered from the 60s ambient poll (Log only) + window `focus`/
  `visibilitychange` (`cnEnsureLiveRefreshBound_`, 2s throttle, idempotent
  bind). It preserves optimistic `_pending` notes (filters them back on top of
  the server set) and is SKIPPED while an inline edit is open
  (`CN_STATE.editingNoteId`) so it can't wipe an editor. It re-renders only
  `#cn-stack` + the filter bar, not the form/modals. (NOTE: nav-back already
  re-fetched; this closes the cross-window staleness gap. The whole-stack
  re-render could diff-before-render to avoid a scroll jump — accepted as-is
  since the stack is small.) **AMENDED (cycle 22 C10):** "preserves `_pending`
  notes" was not enough. A note that CONFIRMED while the poll was in flight is
  no longer `_pending`, and the poll's list predates it. See g84's amendment:
  confirmed notes newer than the request are kept too.

<a id="g99-sidebar-badge-selectors-use-data-tool-not"></a>

- **Sidebar badge selectors use `data-tool`, not `data-view`.**
  The sidebar renders `data-tool="callNotes"` / `data-tool="metrics"`
  on its buttons. Badge pollers that query the sidebar must use
  `.sb-link[data-tool="..."]`, not `data-view`. A prior mismatch
  caused the CN stale-flag badge to silently never render. The
  Metrics alert badge follows the same `data-tool` pattern.
  **AMENDED (cycle 23 CNUI-09, 2026-10-02): a badge goes on EVERY nav form.**
  The stale-flag count looked up `.sb-link … || .nav-btn …`, and the sidebar
  link is always present (hidden, not removed, at phone width), so the phone's
  bottom nav never got it. `cnRenderStaleBadge_` writes every form, the health
  dot's pattern; on the column-shaped bottom-nav button it sits on the icon's
  corner. Verify: the CNUI-09 DOM pin.
  **AMENDED (Batch E, operator 2026-11-02): a THIRD instance, and the
  `data-tool="metrics"` above is gone.** The answer-rate alert badge was written
  to the sidebar link only, so no phone user ever saw it; when the Metrics tool
  folded into the Dashboard the badge moved to `VIEW_TO_TOOL.metricsTeam`'s tool
  and is written to every nav form (`mAlertBadgeLinks_`). The Spanish assignee
  count (Batch C) was built the same way from the start. Verify: the Batch E DOM
  drive.

  **AMENDED (cycle 26 F61): what a re-render of the shell takes with it.**
  View-as calls `renderShell`, which rebuilds the sidebar and the header.
  Everything ADDED to them since boot went with the old nodes: the
  What's-new star (rendered once, at boot) for the rest of the session, and
  each poller's badge until that poller's next round. The switch now carries
  across every child of a nav button the shell's own template does not write
  — keyed by nav form and tool, so a badge whose tool the previewed role
  cannot see goes nowhere — and re-renders the star.

**AMENDED (28post Batch 9, operator 2026-12-22): a colleague may be named, with no figure.** The badges tell every rep who answered the most calls in a month and who was named in a review. `getTeammateStatus` gained nothing for it: the badges are their own read (`getTeamBadges`), matched to the cards by name, and its pin still holds the four keys. What rides that read is a name, a kind and a month — `awardsViewFor_` builds each entry field by field, so the tab's count, and a colleague's 100% day, cannot ride along (INV-625).

**AMENDED (Cycle 28 F44, 2026-12-16): a view asks the role it is drawn for now.** View-as "CSR" replaces `empState`'s role flags (`viewAsReapply_`) and redraws, but `clkNeedsYouHtml_` drew the manager's Team half whenever `CLK_TEAM_NEEDS` held an answer — read before the switch — so the CSR preview showed the team's queues under the rep's list. It asks `empState.isManager` at draw time. Verify: "Cycle 28 F44 (driven)" (bitten) (INV-590).

<a id="g100-modals-close-on-escape-through-their-close"></a>

- **Modals close on Escape THROUGH their close hook — dynamic overlays
  must be created via `ensureOverlay`.** The shared keydown handler in
  `script_core.html` closes the **topmost** `.overlay.open` (last in
  DOM order, matching the focus trap) via `closeOverlay(el)`, which
  runs the close function registered in `OVERLAY_CLOSE_HOOKS` and only
  falls back to a plain `open`-class strip for static modals with no
  module state (Adjust, Day Detail, Day Edit, Export, Manager
  Time-Off, Call Notes Export). Dynamically-created overlays (CN
  dept/external composers, CN form-sub viewer, Intake preview, KB
  editor) are created via `ensureOverlay(id, { onClose })`, which
  ALWAYS re-asserts `overlay open` on reuse and registers the module's
  close function. This closed a real bug class: Esc used to strip only
  the class, leaving the node hidden-but-stateful — the CN composers
  then rendered into the hidden node forever (email flow dead until
  reload) and the Intake modal's document-level paste listener leaked
  app-wide, silently swallowing image pastes. Any NEW dynamic overlay
  must use `ensureOverlay` (never hand-roll `createElement` +
  `className = 'overlay open'`), and its `onClose` must be idempotent
  (safe to call when already closed). The `focusin` handler still
  returns focus to the topmost open overlay's first focusable element
  (the KB drawer is exempt). **Focus lifecycle (a11y batch H):** on a
  closed→open transition `ensureOverlay` stashes the trigger element and
  defer-focuses the first focusable inside the dialog (skipped for
  hover-mode popovers and when the module already placed focus inside);
  `closeOverlay` restores the trigger ONLY when the overlay actually
  closed — a hook may legitimately refuse (the INV-145 mid-send guard),
  and yanking focus then would fight the module (DOM-pinned).
  `uiConfirm`/`uiPrompt` also restore the trigger on cleanup.
  **Batch 6 (2026-09-18, F-40 + F-30): the STATIC modals joined too.** The
  focus lifecycle above was built into `ensureOverlay`/`closeOverlay`, and the
  six static modals never went through either — they were opened with
  `classList.add('open')` and closed with `classList.remove('open')` in
  thirteen places, so a keyboard user's focus stayed wherever it was when the
  dialog appeared and landed at the top of the document when it closed, on
  every open of the five modals a manager uses daily. Five of the six
  (`adjust-overlay`, `export-overlay`, `mgr-timeoff-overlay`,
  `day-edit-overlay`, `day-overlay`) plus the Call Notes shortcuts overlay now
  open through `ensureOverlay(id)` and close through `closeOverlay(el)` on
  EVERY path — cancel, backdrop, Escape and post-submit. They keep the
  `role` / `aria-modal` / `aria-labelledby` they already carried in
  `modals.html`, because `ensureOverlay` writes those only when told to.
  `cn-export-overlay` is the one that was NOT in the finding's list and still
  opens by hand — the known exception until it is fixed. RULE: no overlay,
  static or dynamic, is opened or closed by `classList` any more.

  **Cycle 22 U1 + U2 (2026-09-25): the exception closed, and the list became a
  derivation.** `cn-export-overlay` now opens through `ensureOverlay` and closes
  through `closeOverlay` on Cancel, the backdrop and Escape. The shell's
  Ctrl/⌘+/ and `?` handlers were a SECOND path to the shortcuts overlay that
  the F-40 list never named; they call `cnOpenShortcutsOverlay_` now. A hand
  list is what missed both, so the pin no longer carries one. It finds every
  static overlay id in the markup (`class="overlay"` with an id, in any
  partial or `modals.html`) and fails on a `classList.add/remove('open')`
  against it in any file, the variable-bound form included
  (`const el = $('x'); … el.classList.add('open')`). Verify: the derived
  overlay net.

  **AMENDED (22post A-2a + B, 2026-09-28): two edges of the lifecycle.**
  (1) `ensureOverlay`'s backdrop closes only on a press that STARTED on the
  backdrop: a text selection dragged out of the Scratchpad ended its click on
  the backdrop and closed the modal. (2) The Scratchpad left the overlay
  lifecycle on purpose. It is a non-modal panel (`.cn-float-panel`), so it
  handles its own Escape (stopped at the panel, so it never closes a modal
  underneath), and the shell's focus trap and a dialog's Enter both exempt it.
  A future non-modal panel takes the same class rather than an overlay.

  **AMENDED (28post Batch 5, 2026-12-23): a non-modal panel opened FROM a
  dialog.** The OOP Order window opens the payment section in the Reference
  drawer over itself. The shell's Escape closed the last open overlay, which
  is the window underneath, while the rep was reading the drawer. Escape with
  the focus inside `#kb-drawer` closes the drawer and nothing else; with the
  focus back in the window it is the window's again. Such an open also bumps
  the drawer's search sequence, or a remembered search answers late and
  paints over the section (g81). Verify: the "28post B5 DOM" tutorial drive.

  **AMENDED (cycle 23 SH-01, 2026-10-01): a REOPENED overlay goes on top.**
  Every overlay shares one z-index, so DOM ORDER decides which paints above —
  and the Escape handler and the focus trap both take the LAST open overlay as
  the top. `ensureOverlay` appends a node only when it creates it, so a reused
  node kept its old place: the hook-less "Copy it by hand" box (its close only
  drops `open`) came back BENEATH any overlay created since, which on a second
  clipboard failure during Save & Compose was the composer. Now a closed→open
  transition of a direct child of `<body>` moves it to the end; an overlay
  re-rendered while open is left where it is. Verify: the SH-01 DOM pin,
  bite-checked.

  **AMENDED (cycle 23 SH-02 + SH-03 + SH-04, 2026-10-02): every close BUTTON
  goes through `closeOverlay` too.** Escape and the backdrop did, but a dozen
  Close / Cancel / × / "Got it" buttons called the module's hook directly —
  the timeline, both submission viewers, both composers, What's new, the
  training reader and quiz, the quiz editor, the doc reader, the intake modal
  and the KB editor — so focus was never handed back, and since UI-ESC (g166)
  the discard question would have been skipped as well. They now call
  `closeOverlay(…)`; a module's own close after a SAVE may still call its hook
  (or `closeOverlay(el, { discard: true })`). The keyboard-shortcuts dialog's
  container is `.cn-shortcuts-modal`, so the focus trap (which looked for
  `.modal` / `.cn-compose-modal`) returned early and Tab walked into the page
  behind; the trap now falls back to `.cn-shortcuts-modal` and then to the
  overlay's first child. The onboarding tour is NOT an overlay (it has its own
  dim layer), so it carries its own dialog contract: `role="dialog"`, named by
  the step title, focus on the primary button each step, Tab cycling inside,
  and focus handed back on end. Verify: the SH-02 DERIVED net (every hook
  registered through `ensureOverlay(…, { onClose })` is collected, and no
  `onclick="hook()"` or delegated `closest(…)) hook()` may call one) + the SH-02
  / SH-03 / SH-04 DOM drives.

  **Seams cycle 24 F4 (2026-10-05):** an INLINE hook has no name for the SH-02
  net to match, so the Search synonyms and Revision history × repeated the
  hook's body (`ov.remove()`) and skipped `closeOverlay` — focus fell to
  `<body>`, INV-358 violated, invisible to the net. Both now call
  `closeOverlay(ov)`, and the net also flags any delegated close click that
  removes or un-opens a node by hand. Verify: the widened SH-02 net + the
  Seams F4 DOM drive.
  **AMENDED (cycle 25 F40, 2026-10-14): a dialog that closes ITSELF owes focus too.**
  `closeOverlay` returns focus, but both email composers also close themselves — after a
  send, on a switch to the other composer, as the loading stub gives way — through their
  hook, and focus was left on `<body>`. They now hand it back (`cnComposerReturnFocus_`):
  deferred a tick, since a send re-renders the Log after the close; found again by id if
  rebuilt; never while another dialog is open, nor when focus already sits somewhere
  real. Verify: the F40 (cycle 25) composer-focus DOM drive.

  **AMENDED (cycle 26 F62): the layer above the overlay layer.** Two
  non-modal panels sit above the overlays on purpose — the Reference drawer
  (55) and the floating Scratchpad (56) — so a rep can read or type while a
  modal is open. A confirm or prompt is not that kind of modal: it is the one
  thing that must be answered, and the Scratchpad's own "New page" and
  "Delete page" dialogs opened UNDER the pad (in the pop-out the pad covers
  most of the window). `.overlay.ui-dialog` is 57. The same finding: the
  delete confirm passed `danger: true`, which the dialog does not read — the
  option is `tone: 'danger'` — and a pin now refuses the wrong spelling.

  **AMENDED (cycle 26 FX4): the blocked-copy dialog and the drawer.** The
  two non-modal panels sit above the overlay layer on purpose (the Reference
  drawer at 55, the floating Scratchpad at 56, an overlay at 50). F62 gave
  confirms and prompts a layer above both; FT1 gave it to the manual-copy
  dialog too, but only when the caller asked (`opts.above`), and only the
  Scratchpad asked. The Reference drawer's "Copy link" and the reader's
  snippet copy did not — so a blocked copy there opened "nothing was copied"
  UNDER the panel the rep had open. The dialog now takes that layer for
  every caller; the option is gone. A dialog that says a copy failed is never
  the thing to hide. Verify: `FX4 DOM` and the `FX4 + FX6` pin, which reads
  the four z-indexes from the rules.

**AMENDED (Cycle 28 F81 + F45, 2026-12-16): a save closes through `closeOverlay`, and a card raised by a key does not focus its accept button.** `coachCreate_` and the quiz editor's save closed by calling their hooks, so the focus stashed at open was never returned — it fell to the page after every coaching item a manager logged. Both close through `closeOverlay(…, {saved: true})`. The quiz editor could also be closed mid-save (Escape, Cancel): `TRAIN_QED_SAVING` makes its hook refuse ("Saving — one moment…") and its `unsaved.busy` skip the discard question. The New day card is raised by the first gesture of the day — often a keypress — and focused "Start my day", so the next Enter or Space accepted it unread: the card's own box (`tabindex="-1"`) takes the focus, and a status repaint keeps it where it was. Verify: the UI-ESC drive (three bites) and the 26post G drive's focus case (bitten) (INV-589, INV-586).

<a id="g101-public-form-endpoints-have-no-employee-auth"></a>

- **Public form endpoints have no employee auth — token is the
  credential.** `getFormByToken` and `submitFormByToken` are the
  only server functions accessible without `getEmployeeInfo_()`
  auth. They validate via UUID token (checked against the
  `FormTokens` sheet tab). Never add PHI-returning logic to these
  endpoints beyond what the token already authorizes. The token
  contains the form type and prefill data — it does NOT grant
  access to the rep's call notes, employee roster, or any other
  internal data. `serveExternalForm_` serves `form_public.html`
  which is a standalone page with no `include()` of internal
  partials. `submitFormByToken` also bounds the recipient-supplied
  payload before writing — field-count (≤200) and per-cell char caps
  (~45k, under the 50k Sheets cell limit) on the data JSON and the
  signature — returning a specific, actionable error and leaving the
  token `pending` for retry instead of throwing mid-append on an
  oversized signature (INV-96).
  **AMENDED (cycle 23 FORM-1, 2026-10-02): the token lookup is two reads, and
  a row can move between them.** `findFormTokenRow_` scans the Token column,
  then fetches the row by index — unlocked on the public route. A purge that
  deleted rows between the two put ANOTHER token's row under the index, and the
  visitor got that patient's prefill. Both form lookups now re-check that the
  fetched row carries the token it was found by (g164). Verify: the FORM-1
  drive.
  **AMENDED (cycle 25 F34, 2026-10-14): a shape check first on the read path
  too.** `submitFormByToken` refused a string not shaped like a v4 UUID before
  any read (cycle 22 S9), but `getFormByToken` read the whole token column for
  any string. It now runs the same `formTokenShapeOk_` check first. Verify: the
  F34 (cycle 25) drive.

<a id="g102-form-submissions-are-phi-and-segregated-hashed"></a>

- **Form submissions are PHI and segregated, hashed, and consent-stamped.**
  (Forms-hardening pass.) `getFormsSS_()` resolves `FormTokens`/`FormSubmissions`
  to Script Property `FORMS_SS_ID` (point it at `INTAKE_SS_ID` to move PHI off
  the ADP/payroll sheet) and falls back to the ADP SS only for back-compat — a
  fresh deploy that wants segregation MUST set `FORMS_SS_ID` and migrate the two
  tabs. `submitFormByToken` pulls `signature` AND `_meta` out before storing
  responses, **server-enforces consent** (the payload must carry
  `_meta.consentAgreed === true` — an absent `_meta` is now rejected too,
  closing the prior back-compat hole where a hand-crafted payload could omit
  it), stamps the **server-authoritative** `CONFIG.FORM_CONSENT_VERSION`
  (never trusts a client-sent version), and writes a **tamper-evident
  `SubmissionHash`** + a `Certificate` JSON into trailing `FS` columns. The hash
  (`computeFormSubmissionHash_`) covers responses+signature+token+consentVersion
  — **NOT `submittedAt`** (Sheets coerces an ISO datetime to a Date on read,
  which would break recompute); the timestamp's independent witness is the
  append-only `FormSubmissionReceived` audit row (which now carries `hash=` +
  `submittedAt=`). `verifyFormSubmissionIntegrity_(token)` (manager-gated,
  read-only) recomputes and compares — a mismatch means the stored row was
  altered. `FS_HEADERS` grew by trailing columns (back-compat like `CN_HEADERS`:
  old 6-col rows read back with the new fields undefined; `verify`/the viewer
  treat a missing hash as "legacy, can't verify", not a failure). **The invite
  email stays PHI-minimal** — prefill lives in the token, never the email body
  (pinned by the `forms — invite email builders` Node guard); the rep's freeform
  `subject`/`message` must not carry clinical PHI. **Suitability:** this pipeline
  is appropriate for patient-self-submission (EAA, self-serve PPD, demographics);
  it is NOT a signature-of-record for provider-signed clinical documents
  (PT/OT Rx, seating evals) submitted to payers — those need a certified e-sign
  vendor or a DMEPOS platform (CMS signature-validity + the supplier-can't-author
  rule + corroborating-record requirements are out of this tool's reach).

  **AMENDED (cycle 26 F44): a hash vouches only for the bytes it covers
  (Employee Docs).** Four places where the signed record said more than it
  could prove. (1) A written document's body could embed an image by web
  address: the content hash covered the ADDRESS, so what a signed document
  shows could change after signing with every hash still matching. A body
  image must be a stored one (`kbimg:`) — `empDocBodyLinkedImage_` refuses
  anything else at issue, and a converted Google Doc's `kbdoc:` placeholders
  (which nothing resolves for a document, so they were frozen into the body
  as text) are taken out by the converter's Employee Docs path and said. (2)
  A signature was accepted if it BEGAN `data:image/png;base64,` — a
  hand-made call could sign with the prefix alone; the row said signed,
  hashed it, and every reader drew nothing. `empDocDrawnPng_` checks the
  whole shape. (3) The certificate printed the CURRENT acknowledgement text
  under any signature; it prints the text of the version on the signature
  row (`EMPDOC_ACK_TEXTS`), or says that version's text is not on file. (4)
  Answers were capped per field but stored together in one cell, so several
  long answers failed in the spreadsheet with its raw error —
  `EMPDOC_RESPONSES_TOTAL_MAX` refuses first, naming the longest. Also: a
  review-only document (no signature, no fields) showed a Submit that could
  only fail — `canComplete` withholds it; and a written document signed
  without a `[signature]` block never drew its signature in the copy — the
  signature image now rides every signed document. Verify: the F44 "sign
  path" pin and the F14 + F44 DOM drive.

  **AMENDED (cycle 26 F49): a record of what was read must be of what was
  SHOWN (the handbook's sign-offs).** "I've read this" appends a mark with
  the section's version — the stamp of its text — so the record says WHAT was
  read. Two holes. (1) The version was the SERVER's at the moment of the
  click. A reader's page holds the chapters it loaded (kept in the browser,
  checked against a stamp the server caches for five minutes): a reader who
  pressed the button on text opened before an import was recorded as having
  read the import. (2) What asks a reader to sign again is a changelog entry
  flagged for retraining — judged by "dated after the day it was signed".
  The date is AUTHORED in the repo; the import comes later. Anyone who signed
  the old text between the two — or the same day, the compare being strict,
  or across midnight in India, where the day was taken — was never asked.
  Now the chapters answer carries each item's `versions`, the page hands back
  the one for the text it shows, and `hbMarkRead` refuses a sign-off whose
  version is not the handbook's (reading the sheet, not the cache, where the
  changelog flags the item — and refreshing the cache, so a reload gets the
  new text). The mark also records the RETRAINING STATE the handbook was in
  (`hbRetrainStamp_`: the latest flagged date and how many are flagged, read
  from the sheet at that moment), and a mark is asked again exactly when the
  changelog flags something it has not seen (`hbRetrainNewer_`) — no dates.
  A mark from before this cannot be exact, so it fails toward asking (g159):
  other text than now's, and the item has a flagged change at all — asked
  once. A changelog that cannot be read refuses the sign-off rather than
  record "nothing flagged". Verify: the two F49 pure pins and the F49 DOM
  drive.

  **AMENDED (Cycle 28 F54, 2026-12-11): a signature on a page that was not
  there.** A PDF document's Sign button was built enabled, and the loader
  disabled it only once it started — so there was a moment to sign before any
  page was drawn, and after a failed load "Try again" enabled the button
  before the reload had finished. The hash bound the bytes on record; nothing
  bound them to what the signer had in front of them. Now the button is built
  disabled with a line saying why, only the loader's "every page drawn" answer
  for this document opens it, and the sign call carries what the page drew:
  the file's SHA-256 as the server gave it, and the page count.
  `empDocPdfSeenError_` refuses a PDF with no report, another file's hash, or
  fewer pages than the highest box's page, before anything is recorded. The
  server takes the page's own word — it cannot see a screen (FO-28-8, won't
  do) — so the rule holds the app's own page, which was the defect. A tab open
  from before the deploy sends no report and is told to reload. RULE: a
  signature covers what was shown; record enough of what was shown to refuse
  when it was not. Verify: the pure pin "Cycle 28 F54" and the "Cycle 28 F54
  DOM" drive (INV-546).

  **AMENDED (Cycle 28 F55, 2026-12-15 — FO-26-70): the reader drew what the
  hash could not vouch for.** F44 stopped a written document from being
  ISSUED with an image linked by web address: the hash covers the address,
  and what the address serves can change after the signature. Nothing was
  done for a document already stored. The reader drew its image — fetching
  today's picture into a record the employee is asked to sign or has signed.
  The reader now applies the issue rule to what it draws: every image that is
  not a content-addressed stored image is replaced by "[Image not shown]"
  before the body is rendered, so no request for the address ever leaves the
  page, and a line above the document says an image was left out and why.
  Reader only — the stored body, its hash, Verify and the certificate are
  untouched; the text is as issued and still verifies. Still open: Verify and
  the template validator do not look for a linked image (FO-28-37), and the
  Issue Docs preview draws one before the server refuses the issue
  (FO-28-38). RULE: a rule enforced where a record is MADE is also owed where
  an older record is SHOWN. Verify: the pure pin "F55 (Cycle 28)" — the
  reader's rule beside the server's over a corpus — and the "F55 DOM (Cycle
  28)" drive (INV-423).

<a id="g103-leave-deduction-client-mirrors-the-server-s"></a>

- **`LEAVE_DEDUCTION_CLIENT` mirrors the server's `getLeaveDeduction_`
  exactly.** Powers the live balance-after preview in the PTO day
  modal (`tc/script_timeoff.html`). Adding a new leave type means
  updating BOTH maps — plus `TIME_OFF_TYPES`, the server-side submit
  whitelist (INV-95), and the `day-type` `<select>` options in
  `modals.html` (a Node-harness tripwire pins that the options stay a
  subset of `TIME_OFF_TYPES`); the server still does the actual balance
  deduction on submit, so a drift causes the UI to mis-preview
  without corrupting state, but the rep sees a wrong projected
  number on hover/select. Same maintenance discipline as the
  `CN_EMAIL_PALETTE` constant.

<a id="g104-clock-view-coverage-strip-is-swr-cached"></a>

- **Clock view coverage strip is SWR-cached per day (cycle-9 M-6).** The
  Clock view's `loadCoverageStrip_` paints `CLK_COVERAGE_CACHE` (date-keyed)
  instantly, then ALWAYS background-refetches `getMyMetrics(today)` and
  re-renders — the `CLK_NOTEVOL_CACHE` pattern. (The pre-cycle-9 cache-hit
  early-return froze "N% logged · File N missing" for the WHOLE day: the
  formerly documented nav-away-and-back refresh path re-entered the loader
  and hit the cache, so a rep who filed the missing notes kept seeing the
  stale CTA until reload/midnight — worst in the pinned all-shift pop-out.)
  Freshness is now bounded by `getMyMetrics`'s 5-min server result cache
  (L-1), and an error/failed refetch keeps the last-good render (blank only
  on a cold miss). Don't reintroduce a cache-hit early-return here.

<a id="g105-getmymetrics-is-also-server-result-cached-l"></a>

- **`getMyMetrics` is ALSO server-result-cached (L-1).** Independent
  of the client cache above, the endpoint caches its assembled result
  in `CacheService` for `CONFIG.CDR_CACHE_TTL` (5 min) keyed by
  `metrics_my_v2:<emp.id>:<date>`. It's the only rep-facing CDR read
  and per INV-124 it scans the WHOLE roster's per-rep matrix +
  the Transfer sheet UNCACHED on every open — the result cache keeps a
  Metrics-tab re-enter / date toggle from re-scanning. The cache is at
  the ENDPOINT layer, so INV-67 ("`getCdrDailyBreakdown_` is uncached")
  stays literally true — the helper just isn't re-called on a hit. Keyed
  by `emp.id` so no rep reads another rep's cached self-view; error
  results are never cached; same ≤5-min staleness tradeoff as
  `getMetricsAmbient` and the Clock strip. The cache is BYPASSED (read +
  write) whenever a test CDR override (`_TEST_OVERRIDE_CDR_SS_ID`) is active —
  the same special-casing `getCdrSS_`/`getIntakeSS_`/`getKbSS_` apply — so a
  fixture test's cached success can't mask a later test's CDR state (it was
  masking the `metrics_getMyMetrics_cdrUnavailableErrors` error-path test,
  since `_resetCdrCaches_` only clears the in-memory CDR caches, not this
  CacheService entry). Production is unaffected (the override is undefined).

<a id="g106-metrics-enters-call-stopclock-to-avoid-an"></a>

- **Metrics enters call `stopClock` to avoid an interval leak.**
  `enterMetricsMyStatsView` and `enterMetricsTeamView` call
  `stopClock()` at the top (guarded by `typeof`) so the Clock view's
  1Hz live-time + 60s ribbon-now-cursor intervals don't keep firing
  in the background after navigating from Clock to Metrics — matching
  the Time Off / Manager / Call Notes enters. (Before this they didn't,
  a bounded leak: both tick functions early-return when their target
  elements aren't in the DOM, so it was wasted timer fires, no
  functional bug.)

<a id="g107-apps-script-s-htmlservice-iframe-sandboxes-window"></a>

- **Apps Script's HtmlService iframe sandboxes `window.location.search`.**
  The user-facing deploy URL's query string (`?compact=1`, `?tool=X`,
  `?prefill=...`) is invisible to client JS via `window.location.search`
  inside the iframe (`script.googleusercontent.com`). Read URL params
  from `window.SERVER_QUERY_PARAMS` instead — `doGet` evaluates
  `index.html` as a template with `serverQueryParams = e.parameter`,
  and the `<head>` script injects it into the window global. The XSS
  escape replaces `<` with `<` to prevent attacker-controlled query
  values containing `</script>` from breaking out. `__URL_PARAMS` in
  `script_core.html` consumes it with a `window.location.search`
  fallback for local dev. Pre-Round-2 deep-link contracts (compact
  pop-out, `?tool` deep-link) silently no-op'd in production because
  of this; the fix unblocked them all simultaneously. The SAME sandbox
  also poisons `window.location.origin + pathname`: it's the
  session-bound `googleusercontent.com` iframe URL, which renders a
  BLANK page when opened as a top-level window — the pop-out button
  shipped broken on exactly this until operator testing caught it.
  `doGet` now also injects `window.SERVER_WEB_APP_URL` (the normalized
  `/exec` base via `getWebAppExecUrl_`, shared with `buildFormUrl_`) and
  `popOutCurrentView` opens THAT. Any future client code that needs the
  app's own URL must use `SERVER_WEB_APP_URL`, never `window.location`.
  Pinned by a Node tripwire.

<a id="g108-form-public-html-must-inject-form-token"></a>

- **`form_public.html` must inject `FORM_TOKEN` via the unescaped
  `<?!=` scriptlet.** The standalone public form page receives its
  token through `serveExternalForm_`'s `tpl.formToken`. It must print
  via `<?!= JSON.stringify(formToken||'').replace(/</g,'<') ?>` —
  the escaping `<?=` variant HTML-encodes `JSON.stringify`'s
  double-quotes into `&quot;`, yielding invalid JS
  (`var FORM_TOKEN = &quot;…&quot;;`) and a mangled/empty token, so
  `getFormByToken` finds no row and the page shows "Form not found."
  Same `<`→`<` XSS guard and rationale as the
  `SERVER_QUERY_PARAMS` injection (INV-78). Pinned by
  `test_tpl_formToken_usesUnescapedScriptlet` +
  `test_tpl_noEscapedJsonInjection` (the latter forbids any escaping
  `<?=` JSON injection across HTML templates).
  ALSO: never write the literal scriptlet delimiters (`<?` / `?>`) or a
  literal closing `</script>` tag inside a JS *comment* in any
  HtmlService template (`form_public.html`, `index.html`). The template
  engine scans the raw file for scriptlet delimiters regardless of JS
  comments, so a comment containing one opens a spurious scriptlet whose
  body begins with stray text → a server-side "Unexpected token" error
  at `tpl.evaluate()` (`serveExternalForm_`). This regressed the
  fillable-form link until fixed — the page failed to load with
  `SyntaxError: Unexpected token ')'`. Now also pinned by
  `test_tpl_formPublic_evaluatesWithoutError`, which `.evaluate()`s the
  template (not just string-matches the raw file) so this class of bug
  is caught.

<a id="g109-form-public-html-s-signature-canvas-must"></a>

- **`form_public.html`'s signature canvas must be resized when its
  section becomes visible.** The signature `<canvas>` lives in
  `#sig-section`, which is `display:none` until the HIPAA-consent checkbox
  is checked. `initSignaturePad`'s `resizeCanvas()` reads
  `parentElement.getBoundingClientRect()` — while hidden that's a 0-width
  box, so the canvas gets a 0-width drawing bitmap and the first strokes
  land nowhere. Symptom: "I couldn't draw until I hit Clear" (Clear was the
  only other path that re-ran the resize). Fix: the consent `change`
  handler calls `SIG_PAD.resize()` when it reveals the section (guarded on
  `SIG_PAD.isEmpty()` so an uncheck→recheck can't wipe a drawn signature,
  since setting `canvas.width` clears the bitmap). A `.sig-placeholder`
  overlay ("Tap or click and drag here to sign") hides on first stroke /
  shows on Clear. Any new code path that toggles the section's visibility
  must re-resize the canvas the same way. **Typed-signature alternative
  (a11y):** both pads (this one and the EmpDocs twin) expose
  `setTypedName(name)` behind a "Can't use the pad? Type your signature
  instead" disclosure — the typed name renders ONTO the canvas in a script
  face, so the exported artifact stays the same PNG data-URL class as a
  drawn signature and the whole downstream pipeline (600px export cap,
  size caps, hashes, certificates, C13 dual-verify) is untouched. Node
  parity pin `both pads carry setTypedName` keeps the twins in lockstep.

<a id="g110-form-public-html-s-local-esc-escapes"></a>

- **`form_public.html`'s local `esc()` escapes quotes (F cycle-8) — don't
  "simplify" it back to `textContent`→`innerHTML`.** Unlike the shell's `esc()`,
  the standalone public page had its own copy that escaped only `&`/`<`/`>` (the
  `textContent`→`innerHTML` round-trip doesn't encode `"`/`'`), yet it's used in
  ATTRIBUTE contexts (`value="' + esc(x) + '"`). Every value there is a hard-coded
  literal today, so it was latent — but a future server/recipient string rendered
  into an attribute would break out. `esc()` now escapes `& < > " '` explicitly;
  keep it that way (matches the shell `esc()`).

<a id="g111-call-notes-form-fields-are-contenteditable-ce"></a>

- **Call Notes form fields are contenteditable `.ce` divs, not
  input/textarea.** Read via `cnGetFieldValue_(id)` and write via
  `cnSetFieldValue_(id, value)` — both dispatch on `el.isContentEditable`
  so the helpers work transparently for the `.ce` divs AND legacy
  input/textarea (`cn-tag-input`, `cn-fld-training-q`, email modal
  fields). The setter also toggles the `.empty` class (for the
  `data-placeholder` pseudo-element) and dispatches an `input` event
  so persistence + completion-timer + phone-formatter listeners react
  the same way as user typing. Paste is sanitized to plain text via
  `execCommand('insertText')` on each `.ce`. A bound `copy` event on
  `#cn-frame` writes the full formatted CRM template via
  `cnFormatNoteForCopy_` — since 2026-08-13 ONLY when the selection is
  collapsed; a real selection copies what is selected (see the
  manual-copy-failover Key Design Decision for why the blanket
  intercept inverted into a bug once the fields became contenteditable).
  COROLLARY: any document-level keyboard handler that exempts form
  fields must check `document.activeElement.isContentEditable` in
  addition to the `INPUT`/`TEXTAREA`/`SELECT` tagName check — the `.ce`
  divs are DIVs, so a tagName-only guard misses them. The shell's
  bare-`?` shortcuts-overlay handler (`script_core.html`) regressed on
  exactly this (a literal `?` typed into Issue/Resolution opened the
  overlay and swallowed the keystroke) until the isContentEditable
  check was added.

<a id="g112-client-side-localstorage-keys"></a>

- **Client-side localStorage keys — the full list (the COUNT is the running-totals
  block's `localStorage keys` row; seams F16, cycle 24, removed a hand-carried
  "Eighteen" that had drifted, and added the two live keys it lacked).** All per-browser, all
  wrapped in try/catch so a privacy-mode browser doesn't break:
  - `umsTimeClockMode` — dark/light preference (read by the boot
    script in `index.html`).
  - `umsCallNotesActiveFormDraft` — the in-progress Call Notes form
    auto-saved on every input (debounced 400ms); restored on next
    Log view enter with a "Draft restored" toast. Cleared on
    successful submit or explicit Clear Note. Round 2 · 8e extended
    the persisted shape to include `flags[]` (multi-select) + `tags[]`;
    pilot round 1 (2026-08-21) added `reviewC` (the review-flag
    comment) + `direction` (the outbound toggle) — the full
    persist/restore/clear/snapshot/park round-trip carries both.
    Drafts carry an `at` ms stamp and expire after 24h
    (`CN_FORM_STICKY_MAX_AGE_MS`) — a stale draft from a prior shift
    is silently discarded (and the completion timer reset) instead of
    resurrecting day-old patient details into a fresh session.
  - `umsCallNotesFormStartedAt` — start-ms of the active form's
    completion timer; persists across refresh so a mid-form reload
    doesn't reset the clock. Captured into `subformData.completionSeconds`
    on submit.
  - `umsSidebarW` — sidebar width in px (Round 2 · 8a); range-checked
    on restore (56–280px). Default 168px when absent or out of range.
  - `umsKbPanel` — KB drawer preferences as ONE JSON blob:
    `recents[]` ({id, title}, capped 5, deduped) + `suggest` (bool,
    default true — the context-suggestions toggle) + `aiSeen`
    ({hash, date} — the Phase A guidance card's collapse-after-seen
    marker; same facet combo renders collapsed for the rest of the
    day) + `deptCollapsed` ({deptName: bool} — the Reference tab's
    collapsible-department open/closed state, written by `kbToggleDept_`)
    + `bookmarks[]` ({id, title}, capped 12, deduped — #5 per-rep favorites,
    toggled via the reader/drawer star `kbToggleBookmark_`/`kbBookmarksToggle_`,
    surfaced in a Bookmarks block atop the Reference landing + the drawer home).
    Sanitized on read (corrupt blob → `{}`); deliberately a
    single key so drawer prefs don't multiply the key count.
  - `umsLastView` — the active tab key, written by `showView` on every
    navigation EXCEPT in the compact pop-out (cycle-10 D8 — a pinned
    pop-out must not steer the main window's boot tab). On boot (when no
    `?tool=` deep-link is present) the shell
    re-enters this tab instead of defaulting to Time Clock, so an
    accidental refresh mid-note lands back on the Log view where the
    sticky form draft restores the typed fields. `enterTool`'s
    managerOnly bump makes a stale manager-tab value safe for reps.
  - `umsTour` — onboarding-tour state: `{seenVersion}`. The coach-marks
    tour auto-starts once per `TOUR_VERSION` (bump to re-offer after a
    material UI change); stamped on finish/skip. Replayable anytime from
    the Call Notes ? menu regardless of this flag.
  - `umsPopoutGeom_<tool>` — compact pop-out window geometry `{w,h,x,y}`,
    **keyed per tool** (#4 + per-tool windows). Written by
    `popoutPersistGeometryInit_` (compact window only, debounced on resize +
    on `beforeunload`) under the tool the window was opened for; read by
    `popOutCurrentView` (in either window — same-origin localStorage is shared)
    via the pure, range-guarded `popoutParseGeom_` (corrupt/out-of-range → null
    → default 480×800). A legacy single-window `umsPopoutGeom` blob seeds the
    SIZE only (not position) so a fresh per-tool window doesn't stack on an
    existing one. So each tool's pop-out remembers its own size/position across
    launches. Position is best-effort (browsers restrict programmatic move of an
    existing window).
  - `umsIntakeDrafts` — in-progress Intake form answers (PPD / PMD / PAP)
    as ONE JSON blob keyed by form type (`INTAKE_DRAFT_KEY`), auto-saved on
    input, restored on the form's view enter, cleared on send + Clear. Like
    the Call Notes draft it carries an `at` ms stamp and expires after 24h.
    NOTE this is **PHI at rest in the browser** (patient answers) — the same
    posture as the Call Notes active-form draft; it lives only in the rep's
    own browser and is wiped on send/clear/expiry.
  - `umsCoachingMode` — the merged Coaching tab's Mine/Team mode (managers
    only; `'mine'` | `'team'`, default `'team'`). Reps never write it (they're
    always pinned to `'mine'` and never see the toggle). Read by
    `coachReadMode_`, written by `coachSwitchMode_`.
  - `umsCoachingFilter` — the manager Team Coaching feed's filter strip choice
    (`'all'` | `'ack'` | `'overdue'` | `'praise'` | `'voided'`, default `'all'`;
    design handoff PR 4). Validated against `COACH_FILTERS` on read — a corrupt
    value falls back to All. Written by the strip's click handler.
  - `umsWhatsNew` — the "What's new" seen-stamp (`{seenStamp}` — the designated
    KB article's edit timestamp at last panel dismissal, INV-152). Since the
    operator-feedback round (2026-07-09) the panel NO LONGER auto-opens:
    updates surface as rotating slides in the Dashboard greeting bar
    (`clkGreetRot*` + the pure `whatsNewItems_`), and the stamp gates the NEW
    accent on those slides. Clicking a slide / the sidebar star opens the full
    panel; ANY dismissal path (Got it, Esc, backdrop — the modal renders no
    separate X button) stamps it via
    `whatsNewClose_`. Corrupt blob = never seen (NEW accent shows — fail-open).
  - `umsNotify` — reminder-alert channels as ONE blob (`{sound, desktop}`,
    operator 2026-08-11). `sound` DEFAULTS ON (a corrupt/absent blob reads as
    sound-on, desktop-off); `desktop` is only ever set true after the browser
    actually GRANTS permission, so it can't promise a channel that will never
    fire. Read by `notifyPrefs_`, written by the sidebar/mobile-header bell +
    pop-out toggles. Being localStorage, it is shared origin-wide, so setting
    it in the main window also governs the compact pop-out (whose sidebar is
    hidden).
  - `umsTheme` — the colour PALETTE (operator 2026-08-12): `'sand'` / `'plum'`
    / `'teal'`, or ABSENT for the default Console. Console deliberately stores
    NOTHING rather than the string `'console'`, so an untouched browser and a
    deliberately-reset one look identical in localStorage — and the boot script
    validates against `PALETTE_KEYS`, so a corrupt value degrades to Console
    rather than being reflected onto `<html>`. Read + applied SYNCHRONOUSLY in
    the `<head>` (the `data-mode` discipline — a palette flash on every load
    would be worse than no palette), written by `setTimeClockPalette`.
  - `umsTzWarnedDay` — the roster-vs-browser timezone-mismatch warning's
    once-per-day stamp (operator 2026-08-13; the 9:30 PM note diagnosis).
    Written by `tzMismatchCheck_` when the browser's UTC offset disagrees
    with the roster timezone's; the sticky warn toast then fires at most
    once per browser-local day. Absent/corrupt = the check may warn today.
  - `umsDashMetrics` — the Dashboard metric cards' same-day SWR blob
    (`{day, data}` — the last COMPLETE, fully-successful
    getDashboardMetrics round for all three periods). Seeded on a same-day
    cold boot so a reload paints instantly; the refetch still runs
    (freshness is never inherited — INV-156), and partial/failed rounds
    are never persisted (INV-129). Aggregate call metrics only — no PHI.
  - `umsRemindFired` — the reminder ticker's CROSS-WINDOW fired-set
    (`{day, keys}`, operator 2026-08-17: the main window and a pinned
    pop-out each run `remindersTick_`, so every break/clock-out reminder
    toasted + chimed TWICE). `remindOnce_` checks + writes it, so a
    reminder fired in ANY window is marked for all; a different `day`
    resets it (the in-memory set's own rollover rule), and a
    localStorage-throwing privacy-mode browser degrades to per-window
    dedupe — the pre-fix behavior, never worse.
  - `umsQaPeriod` — the QA Recordings tab's audit-period pick (design
    handoff PR 5, 2026-09-02): a `yyyy-MM` or `yyyy-Qn` key VALIDATED against
    the options the server shipped before it is stored; the server's echoed
    `period` always wins on load (an unknown key lands on the current
    month), so a stale pref can never pin a period the server would not
    compute. Absent = the current month.
  - `umsDashLayout` — the rep's own Dashboard widget layout (22post E): the
    order, sizes and hidden widgets; resolved own → the manager's team default
    (`DASH_TEAM_LAYOUTS`) → the standard layout, so an empty or unreadable value
    falls through and the Dashboard is never empty.
  - `umsScratchGeom` — where the floating Scratchpad panel was left (22post
    B-2b): position and size, fitted back inside the window on restore
    (`cnScratchGeomFor_`).
  Clearing browser data wipes them all. (`umsMergeMode` — the Time/PTO
  Time Off ⇄ Timesheet mode — was RETIRED with the 2026-08-18 consolidation:
  the two modes were one page with a swapped 240px rail, so the rail now
  stacks both; a stale stored value is simply ignored.) (`umsCallNotesLastDept` — the
  composer's last-dept default — was REMOVED by operator decision 2026-08-13:
  pre-selecting the previous note's departments on an unrelated note invites a
  mis-send, and the failure mode is an email leaving the building rather than
  retyping. A re-send still restores the note's OWN stored departments. The KB
  AI facet-gather's department facet, which piggybacked on this key, is simply
  absent now.) (A prior key,
  `umsDashboardCompact` — an in-page Dashboard compact toggle — was REMOVED in
  the dashboard-feedback batch: the toggle button lived inside the column it
  hid, so once collapsed there was no way back, and the `?compact=1` pop-out
  already covers compact.)
  **AMENDED (cycle 26 F72, 2026-11-13): what a key keeps at rest is a choice,
  and "24 hours" is not a clock.** The intake drafts (`umsIntakeDrafts`,
  `umsIntakeSaved`) stored every field in plain text, the SSN included, and
  the UI said "24 hours from the last save" — but the expiry ran only at boot
  and when an intake view opened, so on a loaner or a shared profile that
  never opened Team Tools again the draft stayed for good. The SSN is now
  never written to either store (`intakeDraftSplit_`: held in memory for the
  session, so a tool switch keeps it and a reload or a parked draft does not,
  and says so); drafts stored before the rule are scrubbed by the sweep, which
  also runs on a timer while the app is open; and the Drafts note says a draft
  is removed the next time Team Tools is open in that browser. RULE: before a
  field goes into a stored draft, ask what it costs if the draft is never
  swept. Verify: the F72 pure pins + DOM drive.

  **AMENDED (cycle 26 F55): a per-browser switch is not the account's.**
  "Keep my notes in my account" was `umsHbNotesSync` in each browser. Turning
  it off on one computer deleted the account's copies and said so; the other
  computer's own flag was still on, so its next visit sent every note back
  into the spreadsheet the admin can open. Off is the ACCOUNT's now: a row in
  the `Notes` tab whose SectionId is `sync-off` (never a section's id).
  `hbSyncNotes(local, turnOn)` refuses with `off` while it is there, unless
  `turnOn` is exactly `true` — the reader's own choice on the Saved page,
  which removes the marker. A browser that is refused turns its own switch
  off, says so once in a toast that stays, and keeps its notes. (The keys are
  still per deployment origin, not per signed-in account — a second person on
  the same browser profile sees the first's notes; a follow-on.) Verify: the
  F55 "note sync" pin and DOM drive.

  **AMENDED (cycle 26 FO6): per site is not per person.** localStorage is
  keyed by the page's origin, so the handbook's `umsHbNotes`,
  `umsHbBookmarks` and `umsHbNotesSync` belonged to whoever used that browser
  profile: a second person saw the first's notes on Saved, and with the
  first's sync switch still on their own first visit uploaded those notes
  into their account. `doGet` now hands the page a short key for the
  signed-in account (`hbAccountKey_`: twelve hex digits from two hashes of
  the address — never the address, which would sit in the storage keys) and
  the three are `umsHbNotes:<key>` and so on (`hbKey_`). What a browser held
  before is ADOPTED once, by the first account to open the handbook there,
  and the shared copy removed (`hbAdoptLegacy_`) — the operator's answer was
  one person per browser profile; on a shared profile the first person would
  take them. Notes are merged into any the account already has (the later
  note wins), because a tab still on the old page can write the shared key
  after the adoption. With no key the page uses the shared keys, as before.
  The department, the resume point, the visit day and the display settings
  stay the browser's. Verify: the FO6 pin (the key; the net that no read or
  write of the three bypasses `hbKey_`) and the FO6 DOM drive.

  **AMENDED (cycle 26 F58 + F59): two keys that hold a rep's words.**
  `umsScratchUnsaved` mirrors the Scratchpad's UNSAVED text only — a reload
  or a closed tab inside the autosave's 800 ms, or after a failed save, used
  to lose it. It is keyed to the account that typed it (another account on
  the same computer neither sees nor removes it), removed the moment the
  text is saved, and dropped after the sticky draft's 24 hours. On the next
  open the text is shown at once but saved only after its page has been
  read: if the page's server stamp is still the one the text was typed on
  top of, it is saved; if the page was saved from somewhere else since, the
  text goes onto a new "Recovered text" page. The comparison uses two SERVER
  stamps — a computer clock that is off cannot decide it.
  `umsCallNotesParkedDrafts` is the parked call-note drafts (g86).
  - `umsBadgeNews` — `{<empId>: <ms>}`, how far each person at this browser has
    put their badge notes away: the time the newest one shown was given, so a
    badge given later is a new note (28post Batch 9; until 2026-12-30 it was one
    `<empId>|<date>`, which still reads as that 100% day put away).

  **AMENDED (cycle 26 FU3): the end of the 24 hours.** Unsaved Scratchpad
  text (and, since FT1, text held because no page could take it) is kept in
  `umsScratchUnsaved` for 24 hours and then removed at the next start-up —
  without a word, so its owner found the pad without it and no explanation.
  The removal is now said, in a notice that stays until dismissed, to the
  account the text belonged to; another account's expired copy is removed
  silently, as before. Nothing is kept longer.

<a id="g114-a-zero-that-could-mean-three-different"></a>
- **A computed ZERO that could mean three different things must say WHICH —
  the accrual audit row (operator 2026-09-14).** `creditMonthlyPtoAccruals`
  writes an audit row for a rep who earned nothing, which is the right instinct:
  a month of unexpected silence should be visible. But the row said only
  `hoursWorked=0; … no worked hours in the period`, and that single sentence
  covered three unrelated situations with three unrelated remedies:

  1. the rep genuinely did not work that month — nothing to do;
  2. the rep HAS punches, but not under the employee id the roster carries for
     them, so `hoursIdx.byEmp[p.emp.id]` missed entirely (`if (!rec) return;`) —
     fix the id, then re-credit;
  3. the rep has punches that never formed a complete clock-in/clock-out pair —
     an open day (counted as INCOMPLETE) or, worse, a clock-OUT with no
     clock-in, which `workedHoursByEmpForRange_` used to skip counted as
     *nothing at all*, leaving no trace anywhere.

  Case 3's second half is the sharp edge: a rep with real punches produced a
  row byte-identical to a rep who never clocked in. The operator hit this on a
  live `2026-09-01` run and could only tell cases apart by reading the
  Timesheet by hand — and by then the stamp in column R had already advanced,
  so the month was closed and the daily job would never retry it.

  The rule: when a number can be zero for several reasons, the record carries
  the REASON, not just the zero. Here that is `accrualZeroReason_` (three
  distinct sentences, and the "no rows at all" one NAMES the employee id it
  looked for) plus `accrualUncountedNote_` (the "… NOT counted" tail, one
  builder so the credited row and the zero row cannot disagree), and the index
  now counts clock-out-only days instead of dropping them. Prospectively, the
  same question is answered before the fact by `previewPtoAccruals` — see
  [the dry-run decision](design-decisions.md#the-accrual-dry-run-shares-the-one-resolver-and-writes-nothin).
  The family this belongs to is the one above it: a degraded or ambiguous read
  must never render as data.

  **AMENDED (cycle 22 D2, 2026-09-23): an EMPTY set has no median.**
  `coachMedian_([])` returned 0, so the coaching board read "median 0 business
  days to ack" (the best possible score) for a team that had acknowledged
  nothing. It returns null, and the card reads "nothing acknowledged yet"
  through `coachMedianAckText_`. The server fix alone was not enough: the card
  rendered through `coachNum_`, which maps null to 0. Verify: the
  `coachMedian_` pin (empty is null) and the D2 client pin.

**AMENDED (Cycle 28 F43, 2026-12-16): a period that could not be counted is not zero.** `payCloseSummary_` counted open items across the periods, and a period whose check failed contributed none — so a failed previous period read "0 items · a period that has ended" in red. A failed period is now named ("a period could not be checked", "N periods could not be checked") beside any count the others gave, and "0 items" is never written. Verify: "Cycle 28 F43: the Pay Period Close summary" (bitten) (INV-588).

**AMENDED (Cycle 28 F52c, 2026-12-17): a run's summary counts the run.** The QA upload's end-of-run toast tallied the whole upload list, which keeps the items of earlier runs; dropping a folder whose recordings were all already in the queue ended on a green "N recordings added" — the earlier run's N. `qaUploadRun_` marks the items already listed as `prior` and the pure `qaUploadEndToast_` tallies only this run's: "No recordings added" (info) when nothing was added, a count each for already in the queue, skipped and not added, and a warn tone with "— see the list" when anything was skipped or failed. Verify: "F52(b)/(c)" (bitten).

<a id="g115-a-job-that-closes-a-period-must"></a>
- **A job that CLOSES a period must RECONCILE it afterwards — the data it read
  was not final (operator 2026-09-15).** `creditMonthlyPtoAccruals` ran on the
  1st, valued the month from the Timesheet, credited it, and advanced the
  column-R stamp. The stamp is what makes the daily cadence safe — it is why a
  re-run owes nothing — but it also made the month's valuation PERMANENT at the
  instant of the first run. The Timesheet is not final on the 1st. Three things
  routinely land later: a missing-punch adjustment approved by a manager, a
  manager day edit, and a direct Sheet edit (which this project supports by
  design, via the reconcile pass). Every one of them was silently lost.

  It fired: on 2026-09-01 all three PH reps were credited ZERO for 2026-08 on
  days that were still clock-in-with-no-clock-out at 18:00. The credit was
  RIGHT to refuse them — inventing a clock-out is worse. The approvals landed
  days afterwards, the days became complete, and nothing ever looked again.
  There was no error, no red dot, and no retry; the operator found it by
  reading an audit row and asking why it said zero.

  **The rule: pick the idempotency key that matches what can still change.**
  "This period was processed" is only safe when the period's inputs are frozen.
  When they are not, the key must be the VALUE already committed — here, the
  hours already paid for — so a later change is a difference to settle rather
  than a fact that arrives too late to matter. The accrual now re-values a
  trailing window on every run and credits the difference.

  Three properties the reconciliation needs, and they generalise:
  **upward only** (fewer readable hours is reported, never clawed back — a
  script does not quietly take back something a person has been told they
  have); **fail closed** (a period it cannot value, or a ledger it cannot
  fully read, is reported and skipped — "cannot read what was committed" must
  never collapse into "nothing was committed", which would commit it all
  again); and **a ledger that is the record itself** rather than a second
  store that can disagree with it. Verify: the R pin's four verdicts, the
  round-trip mirror, and the editor suite's replay of the 2026-08 sequence.

  **AMENDED (cycle 26 F44): a recurring job's window starts where its last
  run ended.** The weekly coaching recap mailed each rep the non-critical
  items "logged in the last 7 days" — `now − 7×24h`. A trigger does not fire
  at the same second each week: a run an hour later than the week before
  dropped the items logged in that hour, for ever (they were older than the
  window when it finally ran, and the previous run was before them); a run
  made up a day late dropped a day. `coachRecapCutoff_` starts the window at
  the previous recap's heartbeat (`AUTOMATION_DIGEST_LAST_RUNS.coachingRecap`)
  minus `CONFIG.COACHING_RECAP_OVERLAP_MIN`, when that heartbeat is between a
  day and four windows old; otherwise the fixed window stands (a first run, a
  manual re-run minutes later, a job dormant for months). The overlap means
  an item logged in the minutes around a run can appear in two recaps — at
  least once, chosen over at most once. The email says "since your last
  recap" when that is the window. Verify: the F44 "heavy checks" pin (the
  cutoff grid and the digest's wiring).

  **AMENDED (Cycle 28 F56, 2026-12-16): a failed send must not move ITS
  reader's window.** `sendCoachingRecapDigest` advances one team window per
  run (cycle 26 F44). A rep whose recap failed — the send threw — had that
  week's items behind the new window, so the next week's recap started past
  them and they were never sent. The team window still advances; each rep
  whose recap failed is recorded in `COACHING_RECAP_OWED` with the cutoff
  their window started at (`propSetBounded_`). The next run buckets items
  from the earliest owed cutoff, gives each rep their own start
  (`coachRecapRepCutoff_`), says "in the last N days" in an owed rep's email,
  and clears a rep whose recap went out (`coachRecapOwedNext_`); the
  property is deleted when nothing is owed. Verify: the "Cycle 28 F56" pure
  grid and drive (two bites) (INV-580).

  **AMENDED (28post follow-ons, 2026-12-29): the two daily digests and the
  brief had the same hole.** Their windows began at the previous WORKDAY, which
  is where the last run ended only if that run was delivered. An urgent note
  filed the day before a brief that failed was in no later email (FO-28-18), and
  a request that went late on a day the past-SLA mail failed was only ever a
  number in the next one (FO-28-92). `digestWindow_` starts at the last telling
  recorded by `stampDigestTold_`, bounded by `DIGEST_REACH_DAYS`. The heartbeat
  could not serve: it is stamped by a skipped day and, in the past-SLA mail,
  before the send. Verify: the "FO-28-18" and "FO-28-92" drives (INV-636).

<a id="g116-your-test-tooling-lies-in-both"></a>
- **Your test TOOLING lies in both directions, and a green pin is not the same
  as a checked one (operator 2026-09-15).** Four separate times in one session
  the harness or the bite-checker gave an answer that was not about the code.
  They are listed together because the lesson is one thing: the tool is not the
  evidence — what it DOES with a deliberate defect is.

  1. **A pin that asserts a guard's error MESSAGE stays green when the `if`
     around it is deleted.** `previewPtoAccruals`' month guard was written
     inline and pinned with `assert.ok(/month must be yyyy-MM/.test(body))`. The
     bite-check that replaced its condition with `if (false && …)` left the
     harness green — the message string was still sitting in the source. Every
     *structural* assertion has this shape to some degree; the cure is to make
     the guard a PURE function and RUN it (`accrualInspectMonthError_`), so the
     pin exercises behaviour rather than the presence of a string.
  2. **`deepStrictEqual` against a value returned from the vm sandbox compares
     REALMS, not values.** A sandbox array's prototype is the vm context's
     `Array.prototype`, so `deepStrictEqual(sandboxArr, ['2026-08'])` fails on
     an array that is element-for-element identical, with a diff that shows two
     apparently equal arrays. `run.js` already worked around this in older pins
     without naming it — compare `.join('|')`, or lengths and members.
  3. **`scripts/bite.sh` silently mangled any mutation containing a double
     quote.** The mutation is embedded in a double-quoted `python3 -c "…"`
     string, so an inner `"` closed it early and handed python a wrecked
     program. The wreckage usually still EDITED the file, so the no-op guard
     passed, the harness went red for an unrelated reason, and the run printed
     `BITES` having proved nothing. It refuses such a mutation now.
  4. **`bite.sh`'s `grep -q` over a pipe reported a REAL bite as NO BITE.**
     Under `set -o pipefail`, `grep -q` exits the moment it matches; when the
     harness output exceeds the pipe buffer (~64KB — it is ~83KB) the writing
     `echo` then dies of SIGPIPE and the pipeline returns 141. It was
     size- AND position-dependent, so the same bite-check answered differently
     on different runs. A herestring has no writer to kill. The direction is the
     merciful one (a real bite under-reported, never a false `BITES`), but it is
     still corrosive: the answer you get is "this pin does not work", and acting
     on that means weakening a pin that was fine.

  The first two make a pin claim more than it checks; the second two make the
  bite-check claim more or less than it proved. Both halves matter, because a
  bite-check is the ONLY evidence that a pin can fail — and a project that
  writes pins as its main defence has no second line when the checker is wrong.
  **A third direction, 2026-09-17:** a pin that is RED but never RUN counts
  as green. `test_oop_verifyQuotes_currentStaleAndDeleted` used the operator's
  real-shape fixture and would have failed on the column-A verifier (g126),
  but it is an integration test, the deploy walk ran smoke only, and the walk
  recorded "green". A round's integration pins are owed a run from the editor
  after the push until the dev instance makes the nightly full run real.

  **A fourth direction, 2026-09-18 (Batch 4, F-49):** a bite mutation is a
  REGEX over a whole file, and `scripts/bite.sh` reports on whichever match
  it changed. The F-49 mutation ("read the time-off tab by name again")
  matched a two-line shape that `getTeamCalendar` shares with an unrelated
  function 700 lines earlier, changed THAT one, and reported NO BITE — a true
  statement about the wrong code. Anchoring the regex on a line unique to the
  function under test (its own `monthIso` filter) made both F-49 pins bite.
  RULE: a bite mutation names something only the pinned function contains,
  and a NO BITE is first checked against `git diff` to see WHAT changed.
  **Both halves are now the TOOL's job rather than the reader's (2026-09-18),
  after this direction fired a second time:** `scripts/bite.sh --fn <function>`
  resolves that function's span and applies the mutation inside it, refusing a
  name that is missing, ambiguous or malformed rather than guessing; and a NO
  BITE prints the real diff before restoring the file, so the hunk header names
  the function that was actually edited. On the case that fired, that header
  read `test_getTodayPunches_sortsOutOfOrderBackfill` where the intended target
  was `test_accrualReconcile_topsUpLateData`.

  **A fifth direction, 2026-09-18 (Batch 7, F-52) — see g138:** a mutation can
  land, and the pin can stay green, because the CLAIM is not observable rather
  than because the pin is weak. Three NO BITEs in that batch were three
  different things: two real pin weaknesses (a fake kinder than production, an
  assertion that varied the input it meant to hold fixed), one unobservable
  claim that was deleted, and a fourth that was an equivalent rewrite. The
  verdict is a question, not an answer.

  **A SIXTH direction (2026-09-18 seams audit): a pin's hand-list is only as
  good as its INTENT, and measuring the list against reality over-reports.** The
  audit swept the enumerated-reader pins — the ones shaped
  `['a','b','c'].forEach(fn => assert(/marker_\(/.test(…)))` — and flagged six of
  ten sampled as "guards fewer callers than exist". Reading each pin's contract,
  five were correct as written: one scopes its list to "the cross-rep walks that
  had the bug" in its own comment and carries a complete global scan as its
  strong half; one asserts globally that its banned function has exactly one call
  site; one names the extra caller in its comment already; one lists rendering
  surfaces while the extra caller is the helper beneath them; one lists readers
  while the extra caller writes. Only one was a real gap. A broader automated
  sweep was worse — it flagged thirteen, mostly false, because some markers are
  BANS (a caller outside the list is the expected case) and some lists are
  deliberately narrow.

  The rule that generalises: **a derived check over a hand-list needs the list's
  intent, and intent is not in the source.** Where a list means "every caller",
  pair it with `serverCallersOf()` (the harness helper added for exactly this)
  and it becomes self-maintaining. Where it does not, say so in the comment —
  the five correct pins were all readable as correct precisely because someone
  had written down what the list was for. An audit that skips that reading
  produces confident, wrong findings; this one did, and the implementation block
  carries the correction.

  **A SEVENTH direction (T6, 2026-09-21): a non-vacuity check that the DEFECT
  also satisfies is not a non-vacuity check.** The unstyled-class pin derived
  three sets and guarded itself with "the hook extractor works: is `modal` a
  hook?" It was — but because the extractor was harvesting every `class="a b"`
  attribute as though it were a selector, which is the precise failure the guard
  existed to rule out. The pin passed its first run while checking almost
  nothing, and `.mono` — fifteen elements with no CSS rule — sailed through it.

  A bite-check found it: deleting the `.mono` rule left the pin GREEN. Nothing
  else would have. The guard had been written by asking *"what would be true if
  the extractor worked?"* — and the answer was also true when it did not.

  **Ask the other question instead: what is true ONLY if it works?** The
  replacement DRIVES the extractor over a synthetic snippet whose only content
  is a class attribute, and asserts nothing is harvested from it. That statement
  is false under the defect and true under the fix, which is what a guard has to
  be. Pair it with a band check (`hooks.size < defined.size`) so a future
  over-capture has somewhere to fail.

  The shape to watch for: a self-check whose assertion is a MEMBERSHIP or an
  existence test (`X is in the set`, `the set is non-empty`) over a set the bug
  makes LARGER. Over-capture satisfies both. Under-capture is what such a check
  catches, and under-capture is usually the less likely failure.


  **AN EIGHTH direction (cycle 22 Batch 5, 2026-09-23): a check whose
  PATTERN never matched the text it guards.** K12's doc check asserted that
  operator-state.md no longer said warehouse names match "as substrings", with
  a regex that did not match the sentence actually there ("is matched as a
  SUBSTRING of the Area Eligibility text"). It passed before the doc was fixed.
  A negative assertion (`!/…/.test(doc)`) is vacuous until something shows its
  pattern CAN match; the rewritten check requires the new sentence as well as
  banning the old one.

  **A NINTH direction (22post C-3, 2026-09-28): a key reader that splits
  per LINE reads two keys on one line as one.** D-N10's INV-24 check read the
  peer view's row literal one line at a time, so a fifth key added beside
  `activeNotIn:` on the same line was invisible to it. A bite found it, and it
  splits on commas too now. Parse the shape the way the language does, not
  the way the file happens to be laid out.

  **A TENTH direction (22post E, 2026-09-28): an EARLIER guard in the same
  function can shield the line a pin exists for.** The "a hidden widget is not
  fetched" check hid BOTH extras widgets, so the function's first guard ("neither
  is shown → return") ran before the per-widget gate the pin was written for;
  deleting that gate left the pin green. Drive the case where only the guarded
  line decides (one neighbour shown, one hidden).

  **An ELEVENTH direction (22post M2, 2026-09-28): a brace inside a server
  COMMENT moves where the harness thinks a function ends.** Several pins cut a
  function's body out of `serverSource()` by counting braces, and that counter
  does not know about comments. One unbalanced `{` in a doc comment in
  `70_kb.js` made a function appear to run to the end of the file, so the M-7
  no-mail-in-lock tripwire reported mail inside a lock that was not there, and
  the admin-endpoint count moved. The code was right; the extractor was reading
  a different function than the one named. Reword the comment (no bare braces
  in server comments) and, when a body-extracting pin fails on code you did not
  touch, print the body it extracted before believing it.

  **A TWELFTH direction (22post M3, 2026-09-29): a "hostile input" case that
  fails two guards at once proves neither.** The trash step checks that a file
  is inside the KB Images folder AND named for its key; the only foreign-file
  case was a payroll spreadsheet in another folder, so deleting the folder check
  left the pin green (NO BITE). A file named exactly like a manual image but
  living elsewhere now isolates it. For each guard, drive a case that ONLY that
  guard stops.

  **A THIRTEENTH direction (22post M4, 2026-09-29): an assertion on the FINAL
  state cannot see a transient the code must never produce.** A keyboard preview
  must not pop up when focus merely passes through a link. The pin focused a
  link, moved focus away, flushed the timers and asserted the card was hidden.
  With the "is focus still here?" guard deleted, the card showed and was then
  hidden again by the pending blur, which ends in the same final state (NO
  BITE). The pin now uses a link whose preview is not cached and asserts that
  nothing was FETCHED. When the defect is "X happened and was undone", observe a
  side effect of X, not the state after the undo.

  **A FOURTEENTH direction (22post M5a + follow-ons, 2026-09-30): a fixture the
  code's own filter ERASES cannot tell two paths apart.** Three NO BITEs in one
  batch had this shape. A callout's table of one-letter cells was dropped by the
  tokenizer (words of three letters or more), so the paragraph-only context and
  the whole-callout context scored identically. A "Back" pressed from the
  drawer's home could not see "a Back never pushes", because leaving is already
  a no-op there. And a list item could not test "only a table row is named",
  because an item's label is the heading above it, never its own text. Before
  you trust a fixture, ask what the code does to it FIRST (tokenize, filter,
  label, early-return) and whether the difference survives that. The sibling
  (M5b): an EQUIVALENT mutant, a check that a later `catch` re-establishes
  (every cache piece present before the parse; a missing piece makes the JSON
  invalid anyway), is recorded as equivalent and the check kept. It is not
  "fixed" by weakening the code to make a test fail.

  **A FIFTEENTH direction (cycle 23 Batch 9, SH-04): the harness does not do
  what the browser does.** The tour pin dispatched Tab and asserted focus was
  "still inside the popover" — which held with the Tab handler REMOVED, because
  jsdom never moves focus on Tab by itself. The assertion must be one only the
  handler can satisfy: Tab is `defaultPrevented`, and focus MOVES to the other
  button and wraps back. Before you assert a state, ask whether the harness
  would have produced it anyway.

  **A SIXTEENTH and a SEVENTEENTH (cycle 23 Batch 11).** `stripJsComments_` is
  a per-function tool: run over a WHOLE HTML partial it mis-reads a string and
  drops everything after it (it loses `intakeAcctSend_` from
  script_intake.html, before and after the change), so a regex over the
  stripped partial can pass vacuously or fail for nothing — read the raw source,
  or extract the function first. And an earlier pin leaves `Date.now` frozen in
  the harness while `new Date()` keeps running, so a fixture built on
  `Date.now()` was a week behind the code it drove (which reads `new Date()`):
  the retry-limit drive read "unlocked" for a rep locked an hour ago. Build a
  fixture's clock from the SAME source the code reads.

  **Seams cycle 24 (an EIGHTEENTH and NINETEENTH direction):** a net that
  reads a file the CLOSE-OUT rewrites stops running when the wording changes —
  the reserved-number guard matched a STATE.md sentence the cycle-23 close-out
  reworded, came back null and silently skipped (F5: the held numbers now live
  on a library line the pin must parse or fail); and a NO BITE can be about
  the MUTATION — renaming `getQaQueue` to `getQaQueueX` kept the substring the
  gate net matches by `indexOf`, so the mutant was still "covered" (F10's re-
  bite used a name that removes the substring).
  **A TWENTIETH and TWENTY-FIRST (cycle 25 F66 + F29, 2026-10-15): a check that
  cannot run must not read as a pass, and a build CI never runs is not
  checked.** The handbook's `check_pdf.py` and `validate_render.py` print-check
  "skipped" with exit 0 when a tool was missing — a clean result by default.
  They now exit 3 ("not run"), `make_all.sh` names them under NOT CHECKED, and
  `MANUAL_STRICT=1` fails on it. And the Python build had never run in CI, so a
  broken `[[§…]]` reference and a stale generated diagram both reached a green
  commit; CI now runs the browser-free build and fails on any diff to the
  committed diagrams or the diagram partial.
  **A TWENTY-SECOND (cycle 25 E5, 2026-10-15): the step that closed the
  twenty-first was itself red for eight pushes, and a pin said it was fine.**
  The new CI step installed only `markdown`; `make_html.py` imports `bs4`, so
  every run from Batch 9 to E4 failed at that step. Every batch reported green,
  because "green" meant the LOCAL harness, where bs4 happened to be installed —
  and the F29 pin asserted "the ONE Python dependency is pinned", a claim it
  never measured. The pin now DERIVES the step's third-party imports (following
  local modules through `manual/`, dropping `sys.stdlib_module_names`) and
  requires each to be installed and pinned in the step. Two rules: a pin that
  states a COUNT of dependencies must compute it; and a batch is not green until
  the workflow run on its pushed commit is — read it after the push.

  **A TWENTY-THIRD direction (cycle 26 F2): a fixture typed by hand in a
  shape production never emits.** Every pin of the monthly liveness check fed
  it a last-run record written out in the test — `{ ms, timestampMgr:
  '2026-08-01 06:00:00' }` — and the code tested `timestampMgr` for a
  `2026-08` prefix. The fixture satisfied the code; production's value
  ("Aug 1, 6:00 AM") never could. Five pins across three cycles were green
  over a check that was false for every real run. A fixture of a server-built
  record is now BUILT: `autoRunRec_(stamp)` runs the real
  `automationRunRecord_` over a timezone-aware stand-in for the two
  `Utilities` calls it makes (`gasUtilities_`), so a pin sees what the Admin
  panel and the digest see. The visual fixture carries the real shape too.
  When a pin needs a value some other function produces, produce it with that
  function.

  **AMENDED (cycle 26 Batch 8): a TWENTY-FOURTH direction — the clock in a
  drive.** Several of Batch 8's DOM drives had to assert what the page shows
  WHILE an answer is on its way ("still loading", "Profile before the chapters
  arrive", "the list is not drawn yet"). They were written with the harness's
  `__delay` — the fake server answers after 90 ms — and an assertion made
  after the boot's own awaits. On this machine those awaits take about 50 ms.
  CI's run 1785 passed the DOM step and then FAILED the same harness inside
  `counts.mjs --check` a minute later: on a busier runner the awaits took
  longer than the delay, the answer arrived first, and "still loading" was
  false. The fix was correct; the drive was a race. `hbBoot_` now takes
  `{ __hold: gate, value }` — the answer waits until the test calls
  `gate.release()` (every answer held on that gate, oldest first) — and no
  Batch 8 drive uses a clock to order two things. The one wait left is a
  lower bound (the search's 300 ms debounce, waited 340): a timer scheduled
  earlier with a shorter delay fires first whatever the load. Verified by six
  concurrent runs of the DOM harness on four cores — the load that produced
  it. A green run on an idle machine says nothing about a test that orders
  events by time.

  **AMENDED (cycle 26 FO9 + FO10): the subset, and one more clock.** Batch 8
  bit its DOM drives through a filter patched into the runner in each
  worktree — tooling in a state the repo does not have. It is the tool's now:
  `DOM_ONLY=<regex>` runs the DOM tests whose name matches, and
  `scripts/bite.sh --dom --only <regex>` uses it. Three guards keep a subset
  from lying: a pattern that matches nothing (or is not a regex) is refused
  rather than run as "0 failed"; the summary line says SUBSET and how many of
  how many; `counts.mjs` clears the variable for its own run; and bite.sh
  refuses a subset that did not RUN a test the needle names (it could only
  ever say NO BITE), restoring the file first, and clears an inherited
  `DOM_ONLY` when `--only` is not given. One older drive (the form viewer's
  two answers) asserted between a 30 ms and a 120 ms answer; it is released by
  the test now. The other clock delays in the handbook drives were re-read:
  each only waits LONGER than a delay scheduled earlier, which holds under
  any load.

  **A TWENTY-FIFTH (cycle 26 FP3): a local `--axe` PASS was not CI's.** axe's
  colour-contrast rule marks a pair it cannot resolve "incomplete", which is
  not a violation, and which pairs it can resolve differs between Chromium
  builds. Run on the old tokens, this container's axe reports ONE low pair on
  the dark handbook section (the CRITICAL kicker); CI's reported the kicker,
  then an HCPCS chip, then the "Updated" badge — one per red run, three runs.
  `test/visual/contrast.cjs` does not ask axe: for every text element it reads
  the colour and every ancestor's background and opacity, composites them as
  the browser does (through a canvas, so `color-mix()` and `oklab()` values are
  read rather than parsed) and computes the WCAG ratio. On the same old tokens
  it lists all three pairs at once. `shoot.mjs` reports it for every scenario
  and `--axe` fails on it; `contrast-check.mjs` runs the sweep over a page of
  pairs whose answers are known (CI), because a sweep that sees nothing passes
  everything. What it cannot judge — text over an image — is COUNTED, not
  passed (g128). Its first version stopped walking at the first opaque
  ancestor and so missed a see-through GROUP above it; the known-pairs page is
  what caught that, before any screen was trusted to it.

  **AMENDED (cycle 26 F41): a twenty-sixth — the fixture production never
  writes, again.** `drEmailClickVia_` had a rule "an address the email was
  sent TO is the department", read from the row's ToEmail cell — which
  stores only the recipient DOMAINS (`ums.com`). A full address can never
  equal one, so the rule never fired; its pin fed a row with full addresses
  there and asserted the opposite of what production did. The pin now builds
  the cell through the real writer (`drRecipientDomains_`), and the rule
  reads the department map's addresses instead.

  **AMENDED (cycle 26 F69): the gate that checked the wrong screen.** The
  handbook's axe run evaluates each scenario's navigation hook inside a
  `try`, logs "post hook threw" and carries on. So when a hook names a page
  function that has since been renamed, the page stays on Home, axe audits
  Home, finds nothing, and the scenario — "the quiz screen" — is reported
  clean. The run kept the console lines in its report and never read them.
  Its pin asserted "fails on a violation or on nothing checked"; the defect
  satisfied both. The verdict is now one function in the gate module
  (`axeFailures`): a scenario whose page broke fails, and the log says
  "NOT CHECKED — the page broke".

  Two smaller holes in the layout gate, same file. A KNOWN waiver matched a
  finding by scenario and kind, so the one there has been — a masthead index
  squeezed at 390px — excused any squeezed column on that screen, including
  the next. A waiver must now carry `match`, a piece of the finding's own
  detail line; one without it excuses nothing and is reported. And the
  report kept the first eight console lines, so eight `console.error`s ahead
  of an uncaught error cut the one line the gate reads; the broken-page
  lines are kept first, and never cut. (The waived squeeze itself, the scan's
  F68, had already been fixed by this cycle's FP1 — the list is empty.)

  The eighth direction again, F73: `assert.ok(!/opts\.signal/.test(<the body
  of kbGetFacetGuidance>))` — a function with no `opts`. It could not fail
  whatever the AI path did. It now asserts what must hold: the path
  searches, never asks for the search signal, and searches `publishedOnly`.
  Verify: the two `F69` pins.

**AMENDED (26post QA-R1, 2026-11-30) — a twenty-eighth direction: the pure harness does not await.** `test(name, fn)` in `test/client/run.js` calls `fn()` and counts a pass if it does not throw. An `async` function never throws to its caller: it returns a promise at its first `await`, and whatever it asserts after that is an unhandled rejection nobody reads. One new pin was written `async` (it drove the browser's `DecompressionStream`), and it was green. Two bite-checks named it — the wrong decompressor format, and base64 slices one byte short — and neither bit. The NO BITE was true and the pin was worthless. Three things changed: the runner refuses a test whose function returns a promise, by name ("this test is asynchronous, and the pure harness does not wait for one"); the synchronous half of the pin stayed in the pure harness; and the asynchronous half is a DOM-harness test, which awaits, driven through the real drop path with Node's `DecompressionStream` standing in for the browser's. Its settle helper waits on the OUTCOME with a time bound, not on a count of ticks — the decompressor answers from the thread pool. Pins: "QA-R1 (tooling): this harness REFUSES an asynchronous test" + "QA-R1 DOM: a COMPRESSED ZIP entry…".

**AMENDED (26post R12, 2026-12-08) — a twenty-ninth: the sweep and axe judged one pair differently.** `test/visual/contrast.cjs` rounds the ratio to two decimals before it compares (`Math.round(got * 100) / 100 < want`), under a comment that says "4.496 is under 4.5" — which the rounding makes false: 4.496 rounds to 4.50 and passes. axe-core compares the exact ratio (`contrast > expected`) and only TRUNCATES it for display, so it reports "4.49". The handbook chapter banner's kicker in dark mode (`--muted-2` `#7b8496` on the tint `#171d27`) is 4.497:1: the sweep passed it on every run, and axe failed it on main's visual-layout run at d279c5b (and at ea36394) while the branch runs, where axe left the pair "incomplete", passed. So the twenty-fifth's claim — that the sweep lists every pair axe would — held only above the second decimal. The kicker takes `--muted` (7.51:1, R12); the sweep's comparison is FO-26-56. Pin: "26post R5: the handbook's chapter banner draws its meta line and index heading in --muted" (now asserting the kicker).

**AMENDED (FO-26-56, 26post, 2026-12-08): the twenty-ninth is fixed.** The
sweep compares the exact ratio and shows it rounded DOWN, so a failing pair
never reads as its threshold; the known-pairs check carries a 4.497:1 pair
(`#71787a` on white) that the old rounding passed. The CI gate is unchanged —
it gates contrast on the handbook scenarios only, and none newly failed.

**AMENDED (FO-26-98, 26post, 2026-12-09): the fourteenth again — a fixture
with nothing for the guard to leave out.** The unused-image removal takes only
the keys the report listed; the pin asked for one unused key and two used ones,
and the only unused image in the fixture WAS the listed one. Mutating the
"only the listed keys" check removed nothing more, so it reported NO BITE. The
fixture now holds a second unused image the press does not list, and the pin
asserts it stays; the mutation bites.


**A thirtieth instance — a fixed date in a today-relative window (Cycle 27, FO-27-1, 2026-12-11).** The 26post R18 DOM drive opened Day Edit on a hand-typed `2026-11-10`. Day Edit accepts a day only inside the manager window (the last 30 days), so on 2026-12-11 the fixture's day left the window: the lunch suggestion was never offered, the drive failed, `counts.mjs --write` refused to write while a DOM test failed, and CI's counts check could not pass on any branch — with no code change at all. The drive now takes a weekday a few days back. A date that a today-relative rule judges (an edit window, an adjust window, a pay period, "today") is computed from today in the fixture; a fixed date belongs only where the code compares dates with each other. FO-27-3 sweeps the rest; INV-541 is the held candidate.

**Three more from Cycle 28 Batch 2 (2026-12-11).** *A fixed date, again (F63, FO-27-3).* Two more Day Edit drives (FO-26-61, FO-26-62) held hand-typed December dates that leave the 30-day window in early January; they now take a weekday three or more days back (`deRecentWeekday_`). To find any others, both harnesses were run with every clock moved 60 days on — Node's Date and each jsdom window's, by a preload — and passed in full; the same run over the previous commit failed exactly those two drives, so the sweep was not vacuous. The preload is not in the repository (FO-28-11). *A flaky pin that was telling the truth (F64).* "Batch H: a PDF is checked…" overflowed the stack about one run in many and passed on the rerun, so it had been filed as a harness quirk (FO-26-111, FO-26-43). It was the code: `empDocPdfItem_` matched the whole data URL with one regex, and the engine's backtracking matcher recurses per character when its optimiser has not run — "Maximum call stack size exceeded" at a few million characters, a PDF of about 3 MB. The payload is walked a character at a time now (`empDocPdfBase64Of_`), and the pin runs the large case in a child process with the optimiser off. *Two NO BITEs that were about the pin's reach.* The F39 pin drove the pure split and read the endpoint's source, and a mutation that dropped the "still to come" list from the export survived — nothing drove the export; it does now. The F54 DOM pin asserted the Sign button was disabled, and a mutation that built it ENABLED survived — the loader's first act disables it too, so the markup was never seen alone; the pin now reads it with the loader stubbed out. RULES: before calling a pin flaky, find the input at which it fails; a helper pinned beside its caller's source is not the caller driven; when two pieces of code set the same state, observe each with the other out of the way.

**A thirty-third instance — a pin on the real clock inherits the job's calendar (Cycle 28 FO-28-13, 2026-12-14).** Since 26post R8 the handbook's reminder run sends nothing on a Saturday or Sunday. Three pins written before that — "F54 (cycle 26)", "F47 (cycle 26)" and "FO-26-95" — drive `hbSendTrainingReminders()` for other reasons (its outcome record, the unreadable changelog, a cut-off run) and ran it on the real clock, so each expected emails on a day the run sends none. They were red every weekend (UTC), on every branch, and with them `counts.mjs --check` and CI's client-tests job: found on Saturday 2026-12-12, when the Batch 3 push went red on tests it had not touched. The same commit before the batch failed the same three on the same clock, which is how it was told apart from the batch. Each world now takes a clock (`hb34Clock_`) set to a workday computed from TODAY — now on a weekday, the same time on Monday after a weekend (`hbWorkdayMs_`) — and the one outer read of "today" in F54 uses the same instant. The first draft of the helper read `Date.now()` and got 2026-09-28: an earlier pin leaves this realm's `Date.now` frozen while `new Date()` runs on (the seventeenth instance, met again), so the helper reads `new Date()`. A new pin drives the helper and holds a DERIVED net over the test file itself: every test that calls the run hands its world a clock. Checked by running the pure harness on each of the seven days of the week, and the DOM harness on a Saturday and a Sunday, with every clock moved by a preload that is not in the repository (FO-28-11). RULE: a pin that drives a scheduled job names its clock; "today" is an input like any other. Verify: the pure pin "FO-28-13 (Cycle 28)".

**A thirty-fourth and thirty-fifth — a layout check that measured the wrong moment, and a hook that did the fix's work (Cycle 28 Batch 8, 2026-12-15).** The matrix gained a measurement, `covered` (INV-566): a box a scenario names must be in reach. Its first bite-checks — a fix undone, the page rebuilt, its scenario shot — gave two answers that were about the tool. *The moment.* The check ran after the matrix scrolls a clipped (mobile, compact) view to its bottom for the `-bottom` frame, so a button in plain reach when the page settled read as "under the edge of the window", and the finding was the matrix's own scroll. It runs right after the post-hook wait now, before either screenshot. *The hook.* The new scenarios brought their target into view with `scrollIntoView`, which scrolls EVERY scrollable ancestor — the table's own wrapper sideways included, and an `overflow: hidden` box — so with the fix undone the hook itself brought the cut button into reach, and six scenarios still passed. The hooks move the window only (`window.scrollTo`); then six of seven visual bites fired, across ten scenarios. RULES: a measurement taken after the harness acts on the page measures the harness; a scenario's set-up must not do what the code under test is supposed to do. Verify: the pure pin "Cycle 28 Batch 8: the matrix measures a box that must be in reach…".

**A thirty-sixth — a net whose question a partial defect answers (Cycle 28 Batch 9, 2026-12-16).** The F83 net asks whether a class the shared reader emits has a rule in the handbook app. Its bite-check renamed the base `.kb-draft-pill` rule in the handbook copy and the net stayed green: `.kb-man-ix .kb-draft-pill` still named the class, and the net — like the T6 ratchet it copies — counts ANY rule that names a class, though a rule for one context leaves the class unstyled everywhere else. Taking every rule away bites. Recorded rather than "fixed", because asking for a context-free rule would fail classes that are only ever styled in context. Separately, `bite.sh` refuses a mutation holding a double quote (it would close the `python -c` string); ten of the batch's mutations were re-run from mutation files, each checked to apply before it ran.

**A thirty-seventh, thirty-eighth and thirty-ninth — a runner that stopped short and said nothing, a second frame that repeated the first, and a NO BITE about the needle (Cycle 28 Batch 13, 2026-12-16).** (1) The DOM runner awaited each test; a test whose promise could never settle emptied node's event loop, node exited 0, and no summary line was printed — CI's step read the exit code, so a run that stopped at test 300 of 604 was green. `test/client/dom/runner.js` now gives each test a timeout (`DOM_TEST_TIMEOUT_MS`, 60 s, on the real `setTimeout` captured at load, so a test's fake clock cannot disarm it) and, on `beforeExit` before the run has finished, names the test that stopped it and exits 1 with no summary (F66c, INV-595). (2) The matrix's `-bottom` frame scrolled the WINDOW; where the page fits the window and an inner panel scrolls — the handbook, a dialog's body — the second frame was the first one again, and a person reading the pair saw "nothing below". The frame now scrolls the box that scrolls and has room left, an open dialog's first, and a frame byte-identical to the main one is a CI finding, `bottomSame` (F84, INV-598). Its first run flagged eleven scenarios "moved 0px": a hook had already scrolled their panel to its end, so the main frame WAS the bottom — the picker now takes only a scroller with room left, and none is no second frame. (3) A bite-check of the handbook push's signal handlers said NO BITE with the harness at 2119 / 1 failed: the needle named "F65: handbook" and the test is "F65: the handbook push puts…". A NO BITE beside a red run is about the needle first — read which test failed before reading the verdict.


**A fortieth — a ceiling met by making lines longer (Cycle 28 F75, 2026-12-17).** The D2d pin held CLAUDE.md under 1,000 lines, and the file obeyed it: 999 lines, 246 KB, one index line about 20,000 characters long. Each `/sync-docs` that could not add a line added a clause to an existing one, so the pin was green over exactly the growth it existed to stop. It now measures what a reader pays for — `Buffer.byteLength` under 180,000 — and caps every line of the two index sections at 600 characters, and it fails if either section heading is missing (a renamed heading would otherwise leave the line cap checking nothing). The index was rewritten to rule · trigger · pointer, with the incidents moved behind their Detail links after a coverage check confirmed this file already held them. RULE: a size limit must measure the quantity that grows, not the one that is easiest to count. Verify: D2d and "F75:" (the m9 bite appends clauses to one gotcha line; INV-604).

**A forty-first — a finding that depends on the day it is shot (Cycle 28 Batch 16, FO-28-27, 2026-12-17).** The scan measured Team Punches' "—" on a flagged row at 3.7:1 in dark mode. In this batch it measured clean: on today's date, at Batch 5's own commit, and within three days either side. Sweeping the shot's date fourteen days either way, in a scratch worktree with every clock moved by a preload not in the repository (FO-28-11), found it on two of 29 days (today +4 and +11, both Mondays): only then does the fixture's flagged row fall inside the week the table shows. The fix was re-shot on those two dates. And shooting a dimmed "deciding" row for FO-28-26 reported two low pairs that were the row's faded text — the row was not marked inactive, which was the defect (INV-611). RULES: a matrix finding that will not reproduce is a question about the date before it is a fixed bug; a contrast finding on a faded element asks first whether the element says it is inactive. Verify: the FO-28-27 pin, re-shot on the two failing dates (FO-28-65).

**A forty-second instance — a test that measures from its own clock, one tick before the code reads another (28post Batch 7, 2026-12-23).** The "Cycle 28 F56 (driven)" recap pin set what was owed to exactly fourteen days before the time it started, then asked for "in the last 14 days". The run reads the clock again, and rounds UP, so one millisecond later the span was fourteen days and a millisecond, and the email said 15. It passed when both reads fell in the same millisecond, which is how it got through its own batch and CI, and then failed eight times out of eight. The app is right: a span a moment past fourteen days does reach into a fifteenth. The pin now sets the start half a second inside the fourteenth day. RULE: when code rounds a span measured from "now", a fixture must not sit on the rounding boundary; put it clearly to one side, and pin the boundary itself in a pure test that passes the time in. Verify: "Cycle 28 F56 (driven)".

<a id="g117-a-recovery-is-not-a-prevention"></a>
- **A recovery is not a prevention, and shipping one can make the other feel
  done (operator 2026-09-15).** The reconcile pass (g115) makes late punch data
  heal itself, which is the right fix for *"the month closed before the data
  arrived"*. It does nothing about the thing that put the data late: Anne's
  2026-08-27 sat clock-in-only for five days, and no surface said so. The
  in-progress month had no open-punch visibility at ALL — the accrual only ever
  looked at months it owed, so a day broken today was invisible until the month
  it was in had already closed and been recovered.

  Both halves are needed and they are different jobs. The recovery keeps the
  balance correct; the prevention keeps the rep's timesheet correct, which
  matters to the ADP export, the pay statement and the punctuality report long
  before it matters to PTO. **When you fix a "the data arrived too late" bug,
  ask separately what made it late — the answer is usually a missing signal,
  not a missing retry.**

  Two design rules the check had to choose rather than inherit, both about
  keeping a report worth reading:
  - **Leave the tail alone.** The window ends `OPEN_PUNCH_GRACE_DAYS` before
    today. A rep clocked in right now has an open day BY DEFINITION, and a rep
    twelve hours ahead of the manager anchor looks open for most of a manager's
    day. A report that cries wolf on both is a report nobody opens.
  - **Only report what can still be fixed.** The lookback IS
    `CONFIG.ADJUST_WINDOW_DAYS`, because past it both `managerSaveDayRange` and
    the adjustment queue refuse the date — the remedy the finding implies does
    not exist. So the report states its own boundary and flags the days about
    to cross it, rather than listing days whose only fix is a hand-edit.

  And it reaches a person without inventing a channel: it STAMPS at 8am inside
  `runDailyChecks`, and the 9am `sendAutomationHealthDigest` already emails
  whatever `automationProblems_` returns. A failed scan stamps the FAILURE, so
  an empty list is never mistaken for a clean board (the honest-failure family,
  pointed at a diagnostic rather than at data). Verify: the T pin's two bounds
  driven, plus the read-only / no-mail / no-PTO-flag assertions.

<a id="g118-a-structural-pin-cannot-see-a"></a>
- **A structural pin cannot see a ReferenceError — every Node pin reads the
  server as TEXT, and text that LOOKS right resolves to nothing (operator
  2026-09-15).** `creditMonthlyPtoAccruals` shipped passing a `perDay` that no
  scope declared. When `planPtoAccrualRun_` was extracted as the ONE resolver,
  the credit's own `const basis = …, perDay = …;` moved into it and only
  `basis` was re-declared at the call site. The accrual credit threw
  `perDay is not defined` on **every** run — including the 18:00 run that was
  supposed to top August up — and it surfaced only when the editor suite ran on
  the real runtime, a day later, as three failures reading
  `{"success":false,"error":"perDay is not defined"}`.

  Four Node pins stand over that exact function (hours-driven, the dry run, the
  reconcile, the ledger round-trip) and all four stayed green, because **that is
  what they are for**. A pin built on `serverSource()` asserts that the source
  contains a shape: the shape was perfect. Nothing in `test/client/` executes
  server code, and `node --check` parses each file in isolation, where an
  undeclared identifier is legal. The defect lived in the one gap between
  "parses" and "runs" — name resolution — and this repo had no check there at
  all.

  The net is [`scripts/lint-server.mjs`](../scripts/lint-server.mjs)
  (`npm run lint:server`, wired into CI after `npm ci`): eslint with `no-undef`
  and nothing else, over the CONCATENATION of every `web-app/*.js` file. The
  concatenation is the point — Apps Script loads them into ONE global scope, so
  a name declared in `00_config.js` is in scope in `90_qa.js`, and linting them
  separately would report every cross-file helper as undeclared. Membership is
  the DIRECTORY, not `filePushOrder`: clasp pushes `Tests.js` and `DevTools.js`
  too, which is why their globals need no hand-list, and why a new server file
  is covered the day it lands. The ONE hand-maintained list is the Apps Script
  platform's own services, which live in no file we can read — **an entry added
  there silences a real bug, so add one only against the Apps Script reference.**

  Its first run found three more, all pre-existing: `_TEST_OVERRIDE_KB_SS_ID`,
  `_TEST_OVERRIDE_FORMS_SS_ID` and `_TEST_OVERRIDE_QA_SS_ID` were read by their
  resolvers and declared nowhere. The reads never threw (they sit behind
  `typeof … !== 'undefined'`), but `_withTestKb_` **assigns** the KB one, and
  that only worked because Apps Script runs sloppy mode and an assignment to an
  undeclared name creates an implicit global. All eight overrides are now
  declared together in `Tests.js`. Note what the other two mean: nothing assigns
  FORMS or QA, so those two resolver branches cannot fire — a read-but-never-
  written override is the g04 defect with the arrow reversed.

  **The rule: a check that reads source can only ever find what source LOOKS
  like.** Before trusting a wall of structural pins over a function, ask what
  class of defect leaves the source looking correct — and whether anything in
  the repo would notice. Verify: revert `const basis = run.basis, perDay =
  run.perDay;` to `const basis = run.basis;` and `npm run lint:server` names
  `20_timeclock.js:780 'perDay' is not defined` (bite-checked at the time of
  writing, against the real defect).

  One postscript, because it is the same lesson twice. The wiring pin's own
  "the net step comes after `npm ci`" assertion anchored on `indexOf('npm ci')`
  — and `npm ci` appears in three PROSE comments in that workflow, two of them
  above the step. The compare was vacuously true wherever the step sat. It was
  caught by ONE thing: bite-checking it, which reported NO BITE when the step
  was moved above the install. Six assertions, six bite-checks, one of them
  wrong — and the wrong one was in the pin written to guard against pins that
  cannot see what they claim to (g116). **Anchor an ordering compare on the
  executable line, never on a mention of it.**

  **AMENDED (cycle 26 F67): a syntax the browser cannot parse.** A
  ReferenceError at least waits for its line to run. A regex LITERAL the
  engine cannot parse is an early error: the whole `<script>` is rejected and
  none of its functions exist. The card reader's seven label patterns began
  `(?<![a-z])` — "not after a letter" — and Safari and iOS before 16.4 have no
  lookbehind, so on those browsers `script_intake.html` defined nothing: PPD,
  PMD, PAP, Sent and Catalog were all gone, for a feature that is optional.
  Node and Chromium parse it, so every harness and every screenshot was green.

  The patterns are now SOURCE strings compiled with `new RegExp` inside a try
  (`intakeCardRx_`); where that fails the card reader says it cannot read in
  this browser — before it downloads anything, and without "Try again" — and
  the rest of Intake works. A pin tokenizes every script block of every client
  partial in both apps (the served pages' scriptlets read as values) and
  refuses a lookbehind in a regex literal. It checks that one construct, not
  browser support in general: the same class exists for any syntax newer than
  the oldest browser the team uses. Verify: the two `F67` pins + `F67 DOM`.

  **AMENDED (cycle 26 FV3): the level, not the construct.** The F67 pin
  looks for one thing, a lookbehind in a regex literal. The class is wider:
  any syntax newer than the oldest browser someone opens the app in is the
  same early error — optional chaining, `??`, an object spread, `async`, a
  `catch` with no binding. Measured after F67, every script block in every
  client partial of both apps parses as ES2015 and several do not parse as
  ES5, so ES2015 is the floor the code already keeps. A pin now parses each
  block at that level (acorn checks regex syntax by level too, so it covers
  F67's case) and fails on anything newer; it first shows that the parser
  refuses seven newer constructs at the floor, and that the level is not a
  stale number. This is SYNTAX only — an API a browser lacks (`fetch`,
  `crypto.subtle`, `Array.prototype.includes`) parses fine and is not seen.
  Which browsers the app must support is still written nowhere; raising the
  level in the pin is where that decision now has to be made. Verify: the
  `FV3` pin.

<a id="g119-a-store-override-that-is-read"></a>
- **A store override that is READ but never ASSIGNED is not isolation — it is a
  resolver that LOOKS isolated while every test writes to production
  (2026-09-16).** `getFormsSS_` and `getQaSS_` both open with
  `if (typeof _TEST_OVERRIDE_X !== 'undefined' && _TEST_OVERRIDE_X) return
  SpreadsheetApp.openById(_TEST_OVERRIDE_X);`. Neither name was assigned
  anywhere. The `typeof` guard means the read never throws, so the branch was
  silently unreachable — and five forms integration tests wrote FormTokens and
  FormSubmissions rows to the LIVE forms store, which is the **ADP/payroll
  spreadsheet itself** when `FORMS_SS_ID` is unset.

  This is [g04](#g04-a-declared-but-unread-config-key-enum) with the arrow
  reversed. There, a declared-but-unread CONFIG key is a defect because
  something was meant to consume it. Here a read-but-unwritten override is
  worse than dead code, because the reader is a SAFETY mechanism: anyone
  auditing `getFormsSS_` sees a test-redirect branch and concludes the tests
  are isolated. The code documents a property it does not have.

  The evidence was already in the tree and read as diligence instead of a
  symptom: `cleanupTestData` carries a hard-kill backstop that sweeps
  FormTokens/FormSubmissions by the reserved `@example.invalid` domain, with a
  comment explaining that those tabs have no `TEST_`-prefixed column and that a
  6-minute kill skips `finally`. **A cleanup routine that has to reach into a
  production store to undo test writes is telling you the test was never
  isolated.** Read a growing backstop as a question about the write, not as
  the answer to it.

  QA hid differently and is the more general warning. Its branch was equally
  dead, but nothing had noticed because every QA test in the suite asserts a
  REFUSAL — the store is never reached, so the dead branch left no trace. An
  untested safety mechanism reads exactly like a working one; the module had no
  coverage past its gates at all, and the first integration test anyone wrote
  would have gone straight to the live store. So the fixture shipped WITH a
  test that drives it (`qa_reviewFlowOnFixture`), which asserts the redirect
  before it writes anything — a wrapper that silently failed would otherwise
  append to the live QA store, where QaComments may name a patient, and every
  later assertion would pass identically.

  **The rule: a test-only escape hatch is wired only when something ASSIGNS it,
  and it is trustworthy only when a test EXERCISES it.** Verify: the `fixtures:
  every _TEST_OVERRIDE_* a resolver reads is also ASSIGNED by a fixture` pin,
  which derives the names from the resolvers' `typeof` guards. It needed two
  tightenings, both found by bite-check — a declaration is itself an
  assignment, and every fixture ends `finally { X = null; }`, so the first
  version passed for a name nothing ever set. g116, inside the pin written to
  prevent a g116-shaped bug.

<a id="g120-a-client-server-mirror-whose-drift"></a>
- **A client↔server MIRROR whose drift BLOCKS is a different animal from one
  whose drift DEGRADES — and the blocking kind needs a behavioural pin, not an
  eyeball (OOP-B, operator 2026-09-16).** The two mirrors this project already
  had both degrade on drift: `LEAVE_DEDUCTION_CLIENT` (g103) mis-previews a
  balance, the note-marker regexes (g38) render a marker wrong. Annoying,
  visible, survivable.

  `oopQuoteLine_` is not like that. The composer price picker builds the line it
  inserts into an email; `sendExternalEmail` rebuilds that same line from the
  LIVE pricing sheet and refuses the send unless the message still contains it.
  **The two agreeing character for character IS the verification** — that is the
  whole mechanism, not an implementation detail. So an em dash quietly becoming
  a hyphen on one side does not render slightly differently: every send carrying
  a price refuses with "the inserted price line was edited", and the rep has no
  way to satisfy it. A formatting nit becomes a hard outage on a payment path.

  Two consequences worth carrying. First, **pin it behaviourally** — load BOTH
  functions into one vm context and drive them over a table of inputs, rather
  than asserting the shape of either. A structural pin over the client half
  cannot see the server half drift away from it. Second, when you write one of
  these, say in the code that the agreement is load-bearing; the next reader
  sees two functions that look duplicated and the obvious "cleanup" is to make
  one of them prettier.

  **The rule: before you mirror anything client↔server, ask what a drift COSTS.
  If the answer is "the feature stops working entirely", the mirror needs a
  behavioural tripwire and a comment saying why it exists.** Verify: the OOP-B
  mirror pin (both sides driven over a shared table, including an em dash inside
  a NAME so the separator cannot be inferred from the data), bite-checked by
  turning the server's em dash into a hyphen.

  **AMENDED (cycle 23 KB2-7, 2026-10-01): the line must be found WHOLE.** The
  verifier checked `body.indexOf(line)`, so "Scooter — $100" verified inside
  "Scooter — $1000" — the send went out and the audit row recorded "$100
  verified" beside a tenfold quote. `oopBodyHasLine_` now requires the line not
  to run on into more of a number (a digit, or "."/"," + digit) and not to start
  mid-word; a run-on figure falls to the existing "was edited" refusal. Verify:
  the KB2-7 grid + wiring pin.

  **AMENDED (FO-28-78, 2026-12-23): a mirrored line may be SHORTENED from its
  end, and nothing else, without breaking open pages.** Dropping "(price
  effective …)" from the end leaves the new line as the start of the old one, so
  a page opened before the deploy still verifies. A change at the front or in the
  middle would refuse every open page's send until it reloads. The cost: the
  text that used to follow the price no longer guards it, so words typed
  straight after the price pass. Verify: the FO-28-78 cases in the OOP-B
  pins (Node and DOM).

<a id="g121-a-positional-tab-read-is-correct"></a>
- **A positional tab read (`getSheets()[0]`) is correct right up until the
  spreadsheet gains a second purpose — and then it fails SILENTLY (OOP-A → the
  KB-store move, both 2026-09-16).** The OOP pricing reader shipped in a
  spreadsheet of its own, so "the first sheet" needed no operator decision and
  could not drift out of step with a constant. That reasoning was written down
  and it was correct for the store it was written for.

  The same day the operator asked to fold that spreadsheet into an existing one.
  In the KB store, sheet 0 is the `KB` tab. **The reader would not have thrown:**
  columns are discovered BY HEADER, so it would have found the KB tab, matched
  no `price` header, and rendered every row "no price on file" — the exact
  output a correctly-read sheet with an empty price column produces. A rep would
  have reported "no prices are showing" and the diagnostics would have reported a
  missing price column, both true and both pointing away from the cause.

  The fix is a named tab (`OOP_PRICING_TAB`) that throws and names what to
  create. Note the pairing that makes this dangerous: **header-discovered columns
  plus a positional tab is a reader that cannot tell "wrong sheet" from "right
  sheet, missing column".** Either mechanism alone is fine. Together they turn a
  wrong-file error into plausible data.

  **The rule: name the tab, even when there is only one. A spreadsheet with one
  purpose today is a spreadsheet someone consolidates tomorrow, and the cost of
  the constant is one line.** Verify: the `NAMED TABS in the KB store` pin
  (`getSheetByName`, no `getSheets()[0]`, a throw that names the tab, and the
  `InsurancePayors` precedent asserted alongside so all three stay in step) plus
  `test_oop_pricingTab_isNAMEDnotTheFirstSheet`, which renames the tab aside on
  a real spreadsheet and requires the error rather than a fall-through.

  **AMENDED (cycle 26 Batch PD): a named tab is not a known shape.** The
  Partial Days tab is owned by call-data-reporting and named, so the rule
  above is met — but its columns are a contract between two repos: A–C are
  Date, Agent and Credit, and D is a Reason this app must never read. If the
  other repo ever moves a column, a positional read would silently take the
  Reason for the Credit (or worse, ship it). `getCdrPartialDays_` therefore
  checks row 1 for `Date | Agent | Credit` by name and, when it is anything
  else, reads NOTHING further (`source: 'bad-header'`, said on Storage
  Health) — the fail direction is "no day is partial", which leaves every
  number as it was. The header read itself is three columns wide.

<a id="g122-a-config-seed-that-is-a"></a>
- **A CONFIG seed that is a PLAUSIBLE substitute for real config is worse than
  no seed — it turns "unconfigured" into "configured slightly wrong", which
  nothing reports (ELIG, shipped and removed 2026-09-16).** The warehouse
  registry shipped as a Script Property with a CONFIG seed,
  `{'Dallas': 'Dallas, TX', 'San Antonio': 'San Antonio, TX'}`, so the radius
  grammar would work before the operator set anything. It reads like ordinary
  defensive design.

  A bare city name geocodes to the city CENTRE. A warehouse twenty miles out of
  town therefore measured every distance from downtown — so a "100 miles of
  Dallas" verdict was wrong by up to twenty miles near the boundary, in the
  permissive direction, on a surface whose entire job is telling a rep whether a
  delivery is possible. Nothing could report it: the property parsed, the
  geocode succeeded, the arithmetic was right, and the answer was confident.
  **It was the plausible-substitute failure (g114) sitting inside the one
  verdict built to avoid it.**

  The replacement has NO seed and NO fallback: a missing `LocationAcceptance`
  tab yields an EMPTY registry, every radius rule parses as UNKNOWN, and the
  missing tab is named both in the diagnostics and on the rep's screen — because
  an unreadable registry left to quietly produce UNKNOWNs reads like caution
  rather than like a tab nobody created (g02).

  **The rule: a default is only safe when being wrong about it is VISIBLE. Ask
  what the seed produces when nobody replaces it — if the answer is a confident
  number rather than an obvious blank, delete the seed and fail closed.** Note
  this is a refinement of g41 rather than a restatement: there the fail direction
  on unreadable data had not been chosen, here it HAD been chosen and the choice
  was wrong, because the fallback looked like data. Verify: the `NO seed and NO
  fallback` pin, whose first three assertions all watched for the OLD shape of
  the defect (a property, a `CONFIG.` fallback) — a bite-check showed none of
  them would have caught a warehouse hard-coded one layer down, so it now
  asserts the registry is BUILT EMPTY.
  **The same shape as a FALLBACK (cycle 22 A3, 2026-09-25).** `getDeptRequestsSS_`
  wrapped `openById` in a bare `catch`, so a `DEPT_REQUESTS_SS_ID` that was set
  but could not be opened fell through to the ADP sheet: reads came back empty
  from a tab that was never the store, writes created a second `DeptRequests`
  tab beside payroll (patient TRX included), and Storage Health probed the
  fallback and read "reachable". A fallback is for an UNSET store; a configured
  store that will not open is an outage and throws by name. Verify: the A3
  driven pin (the ADP resolver is never called).
  **AMENDED (cycle 23 HR-3, 2026-10-01): a third instance — the HR sweeps.**
  `empDocsOverdueAll_` and `coachUnackedAll_` returned `[]` on ANY throw, so an
  `HR_DOCS_SS_ID` that was set but unreadable read as "nothing overdue" in the
  daily brief and the training digest — the same answer as a deployment with no
  HR store at all. `hrSweepFailed_` now returns `[]` only while the property is
  UNSET (`hrDocsConfigured_`; can't tell → configured) and otherwise throws by
  name, and both callers catch per source and SAY what they could not read.
  Verify: the HR-3 drives.
  **AMENDED (cycle 23 ADM-04, 2026-10-01): a FALLBACK is not a configured
  store.** Storage Health set `configured: !!spec.id`, and the Forms and Dept
  Requests id IS the ADP sheet's whenever their property is unset — so "PHI on the
  payroll sheet" read configured and OK on the panel, the readiness checklist and
  the System findings, and F-11's client warning on `configured:false` could never
  fire against the real server. The mock had modelled `configured:false`, a shape
  the server never shipped (INV-185's reason for existing). The probe now takes
  `configured` from the PROPERTY (`!!formsProp`, `!!drProp`) and still opens the
  fallback, so its reachability and timezone stay visible. Verify: the ADM-04 pin
  (drives `getStorageHealth` with and without the properties).

  **AMENDED (cycle 23 CORE-04, 2026-10-02): a CLEARED setting is not an unset
  one.** Saving an empty department map wrote `{}`, and the read fell back to
  CONFIG's eleven real department addresses, so the composer kept offering
  departments the admin had removed. A deliberately-cleared map now stays empty
  — the cycle-10 C5 rule tax rates and update suggestions already had; only an
  all-junk object degrades to CONFIG. Verify: the CORE-04 pin.

<a id="g123-the-holiday-calendar-is-the-cdr-report-s"></a>

- **The holiday calendar is the CDR Report's `Company Holidays` tab, and it
  REPLACES the federal list rather than adding to it (H1, 2026-09-17).** A
  cross-repo evaluation against `call-data-reporting` found the two apps on
  different calendars: the Department Dashboard walked its business days over
  an operator-curated holiday list that lived in a Script Property nothing
  outside that project could read, while this app's Metrics "previous workday"
  (`prevWorkdayIso_`, `mPrevWorkdayIso_`, `metricsWorkdayIsos_`) walked
  WEEKENDS ONLY -- so the morning after every company holiday, My Stats
  "Yesterday" landed on the holiday, an empty CDR day, and every rate read
  zero -- and every OTHER business-day walk here (coverage, punctuality, PTO
  conflict labels, the business-minutes core) used a hard-coded US-FEDERAL
  list (`getUsHolidays_`) the company does not close for (Columbus Day,
  Veterans Day). Two calendars inside one app, a third in the other. The
  dashboard now publishes its list as a `Company Holidays` tab in the CDR
  Report workbook (its Operator State #27: one range per row, `2026-12-25` or
  `2026-11-26..2026-11-27`, a comma list in one cell also parses, `Active`
  FALSE parks a row). `getCdrCompanyHolidayRanges_` (40_metrics.js) reads it
  BY HEADER NAME with a one-hour CacheService tier that the
  `_TEST_OVERRIDE_CDR_SS_ID` seam bypasses, keys a coerced Date cell in the
  SPREADSHEET's tz (the g00 twin for dates), and reports a `source` --
  `sheet` / `empty` / `no-tab` / `unavailable` -- rather than a bare `[]`, and
  an `unavailable` read is never cached so the next request retries.
  `getCompanyHolidays_(year)` (10_core.js) is the ONE accessor every consumer
  reads: the tab WINS the moment it holds one range, and the federal list is
  only the fail-open for `empty` / `no-tab` / `unavailable`. **Never a union:**
  merging would keep Columbus Day a holiday after the operator listed the real
  closures, which is the bug being closed; and the dashboard has NO federal
  fallback at all, so an unlisted year is a year with no holidays on both
  sides and the tab is maintained yearly. The client gets the same list as
  `window.SERVER_COMPANY_HOLIDAYS` (doGet → index.html, catch → `[]`), so
  `mPrevWorkdayIso_` and the server agree; `test/visual/build.mjs` strips that
  scriptlet BEFORE the straggler strip, the SERVER_BUILD_STAMP rule.
  `getUsHolidays_` is referenced exactly twice in the server -- its own
  definition and the fallback -- and the H1-3 pin counts them. **The
  fallback was SILENT until Batch 3 of the cycle-20 scan (F-09, 2026-09-17):**
  an absent, empty or unreadable tab swapped in the federal list with a
  Logger line nobody reads, so a deployment on the wrong calendar looked
  identical to one on the right calendar. Now `cdrHolidayProbe_` rides the
  CDR row of `getStorageHealth` (`holidays: {source, ranges, thisYear, year,
  error}`; a `sheet` source with no range is reported as `empty`, the shape
  the accessor actually falls back on) and `cnHolidayFindings_` raises ONE
  CDR-area finding on Admin → System: ok when the tab lists dates this year,
  warn when it has ranges but none this year (the yearly-maintenance
  reminder), warn naming "the computed US-federal list is in use" for
  `empty` / `no-tab`, warn with the reader's error for `unavailable`. The
  fallback rule itself is unchanged (deferred to the operator: keep the
  fail-open, or match the dashboard's no-fallback). The manager sidebar badge
  also judges `prevWorkdayIso_` now (F-35) -- it read calendar-yesterday, so
  it was silent every Sunday and Monday and judged the morning after a holiday
  on an empty CDR day. Fires when you
  compute a "previous workday", walk business days, or read `getUsHolidays_`
  directly. Verify: the H1-1..H1-5 pins, `test_companyHolidays_tabWinsElseFederal`,
  `test_companyHolidays_readsFixtureTab`, the F-08/F-09 server + client pins and
  the F-35 vm-driven `getMetricsAmbient` pin; the dashboard side is pinned in
  call-data-reporting's `util.test.js` / `setup.test.js`.

  **AMENDED (cycle 22 M2, 2026-09-23): the Dashboard's Yesterday card was a
  third reader of calendar-yesterday.** `dashboardPeriodRange_('yesterday')`
  subtracted one day, so every Monday the card asked the CDR about Sunday and
  read "No call data", and the morning after a holiday it asked about the
  holiday. That empty answer was then cached for the dashboard's 6-hour TTL.
  It now resolves through `prevWorkdayIso_` (the company calendar), labels a
  day that is not literally yesterday by its date ("Fri Sep 18"), and a window
  nobody reported in is never cached. Verify: the rewritten
  `dashboardPeriodRange_` pin (weekend, holiday, literal yesterday) and the
  M2/M8 endpoint pin.
  **Two more readers joined the one calendar (cycle 22 T7 + T8, 2026-09-25).**
  A multi-day time-off range charged a company holiday as a PTO day (the
  server now skips `companyHolidayMap_` days and returns `skippedHolidayDays`;
  the balance preview skips `SERVER_COMPANY_HOLIDAYS`), and the reminder ticker
  nagged "not clocked in" on Labor Day (`remindIsDayOff_` reads the same list).
  Verify: the T7 and T8 pins.
  **Three more readers (cycle 23 TC2-8 + MET2-2, 2026-10-02).** The manager
  sparkline, punch trend and missed-punch trend walked weekdays only, so Labor
  Day sat in each as a workday bar the whole team "missed" (`mgrWorkdaysEnding_`
  now takes the `companyHolidayMap_` map); the coverage planner drew a holiday as
  an open, understaffed day (now closed like a weekend); and the inbound-volume
  average counted a holiday's few calls as a working weekday in its
  denominator (`inboundVolumeBuckets_` skips `opts.holidays`). Verify: the TC2-8
  and MET2-2 drives.
  **AMENDED (cycle 25 F15, 2026-10-14):** Team Metrics' "Yesterday" preset was the calendar
  yesterday — My Stats' had read the previous workday since M2 — so every Monday and
  post-holiday morning showed an empty team table. It now reads `mPrevWorkdayIso_`.
  Verify: the F15 (cycle 25) drive.

  **AMENDED (Cycle 28 Batch 17 — F31, F-09 — operator 2026-12-17): the fallback stays, and the places that pay or send on it say so.** The operator kept the federal fail-open for working-day maths (F-09), so `getCompanyHolidays_` and `companyHolidayMap_` are unchanged. Two readers now treat it differently. *Routine mail* reads `mailHolidayMap_`: an UNREADABLE tab (`source: 'unavailable'`, or a probe that throws) is weekends only there, and Admin → System's health dot says the calendar could not be read (g79, INV-612). An absent or empty tab is still the federal list for mail too. *Payroll* — the ADP export dialog, the automated export email and the pay-period close card — carries `holidayFallbackNotice_`'s sentence whenever the company tab did not supply the holidays, naming the cause and asking that each holiday be checked before it is paid (INV-614). The handbook app's copy followed the same day (FO-28-67, operator 2026-12-17): `kbHolidayMirror_` asks `holidayCalendarUnreadable_` and, when the tab cannot be read, carries `source: 'unreadable'` with no dates, so the handbook's reminders also go out on weekdays and say why. One reader has NOT moved: `payWeekForEmp_`, whose comment still says an unreadable calendar is no holidays (FO-28-68). Verify: the F31 and F-09 (Cycle 28 Batch 17) pins.

<a id="g124-answer-is-the-dashboard-s-formula-and"></a>

- **Answer % is the Department Dashboard's formula (`answered / (answered +
  missed)`), and the target, amber band and team-average exclusions it is
  judged against are READ from the dashboard's published `Dashboard
  Standards` tab -- never a hand-carried number (H2, 2026-09-17).** The
  cross-repo evaluation found a CSR rep's "% Answered" here divided by
  `totalRung` while the manager's dashboard divides by `answered + missed`;
  in the DQE build rung counts EVERY window leg and answered/missed are two
  specific dispositions, so the two rates differ whenever a leg carries a
  third. On top of that this app warned at a single CONFIG `85` where the
  CSR dashboard tints against 92 with a 2-pt amber band, and its anonymized
  team line included the manager's token call volume the dashboard's INV-26
  subtracts. A rep at 88% was green here and amber to their manager. Now:
  `cdrAnswerPct_` is the ONE formula and every rate site routes through it
  (the H2-1 pin bans any surviving `/ rung` division) -- and it rounds to a
  WHOLE percent, because the dashboard's Answer % cell does: a 91.7 here
  beside a 92 there is the same row tinted amber and green; the dashboard repo
  publishes its resolution into a `Dashboard Standards` tab in the CDR
  Report workbook (its Operator State #37 -- one row per dashboard dept plus
  a `*` global row), and `getCdrDashboardStandard_` (40_metrics.js) reads it
  BY HEADER NAME for `CONFIG.CDR_DASHBOARD_DEPT` (Script Property override;
  the dashboard's roster HEADER, not this app's dept labels), falling back
  to the `*` row, with a `source` verdict (`sheet` / `global` / `no-row` /
  `empty` / `no-tab` / `unavailable`) and a NULL target on every non-sheet
  verdict. The four metrics endpoints ship `alertThreshold` / `alertBand` /
  `standardSource` through the one `cdrStandardShip_` shape; a null target
  renders NO target line, NO tone (`mPctClass_` and `dashPctTone_` both
  refuse) and NO sidebar badge (`getMetricsAmbient` returns
  `{ badge: null, unavailable: 'standard' }`) -- the old legacy 80/50 band
  and the 85 cutoff were verdicts against numbers nobody set (g122). The
  excludes leave the BENCHMARK only (`dashboardTeamAggregate_`,
  `metricsTeamAvgSeries_`); `teamTotals` keeps everyone, matching the
  dashboard's R18 ruling. The formula change bumped every cache key that
  carries a rate (`cdr_metrics_v4`, `dash_metrics_v5`, `metrics_my_v3`,
  `metrics_range_v3`, `team_metrics_v3`, `metrics_ambient_v2`) -- INV-85:
  a rate under the old formula must never serve under the new shape for the
  TTL. **Four leftovers of H2 closed by Batch 3 of the cycle-20 scan
  (2026-09-17):** (F-07) H2 let the band be NULL and left each consumer to
  decide what null meant -- `mPctClass_` said 0 pt, `dashPctTone_` fell back
  to the local 5-pt slack -- so the same value toned red on the table and
  amber on the Clock card the moment a standard published without a band;
  `mtAnswerBand_` (script_core) is now the ONE rule (no band = no amber tier
  on both; Transfer % keeps its local slack because it has no published
  standard at all). (F-08) `standardSource` was shipped and never read;
  `mStandardSourceHtml_` renders it beside the target on both heroes (muted
  for a missing standard, warn for an unreadable tab), the badge tooltip
  drops its residual `res.threshold || 85` (a badge captioned "below 85%"
  while judging against 92), and `cdrStandardProbe_` + `cnStandardFindings_`
  put the verdict on Admin → System's CDR row. (F-32) `cdrAnswerPct_`
  returned 0 when answered + missed was zero, so a window of rung legs with a
  third disposition read "every call missed"; it is NULL now and every
  surface dashes it (`mPctValueHtml_`, the team cell) while every average
  already skipped it -- `0 / 3` is still a real 0%. (F-35) the badge judges
  the previous workday, see g123. Fires when you compute or tone an answer
  rate, add a KPI band, or read `CONFIG` for a threshold. Verify: the
  H2-1..H2-4 pins (H2-1 expects null for nothing-to-divide), the F-07 grid
  pin, the F-08 client + server pins, the F-32 consumer pin,
  `test_cdrAnswerPct_isTheDashboardFormula`,
  `test_teamBenchmark_subtractsPublishedExcludes` (86, a whole percent --
  it said 85.7 and had never run),
  `test_dashboardStandard_readsFixtureTab`; the dashboard side is pinned in
  call-data-reporting's `answer-targets.test.js` / `setup.test.js` /
  `system-health.test.js`.

  **AMENDED (cycle 22 M1, 2026-09-23): the null rate reached the Team
  Metrics ROW late.** The formula returned null when there was nothing to
  divide, but `getTeamMetrics` built each rep's row with
  `cdr ? cdr.pctAnswered : 0`. So a rep with no CDR row in the range read as a
  red 0% beside colleagues answering nine in ten: a rep on PTO, and EVERY rep
  on the Today default, since the CDR is never populated same-day. The row
  ships null; the cell already drew null as "—"; `mSortReps_` sorts it below a
  real 0%. The fixture never showed it because it put call data on Today (X3).
  A range ending today now returns the no-call-data payload, photographed by
  `metrics-team-today-light-wide`. Verify: the M1 pin (the server literal and
  the driven sort).

  **AMENDED (28post Batch 1, 2026-12-22): `dashPctTone_` is gone.** Every
  % Answered tone goes through `mtAnswerTone_` (script_core), still on
  `mtAnswerBand_`'s one rule for a null band. Transfer % lost its local 5-point
  slack with its 20% target: it and note coverage are judged by the KPI cut-offs
  (INV-616), which are the operator's own, not a published standard — so "never
  read `CONFIG` for a threshold" stands for the answer rate and does not cover
  them. Verify: the 28post Batch 1 pins.

<a id="g125-a-dqe-read-is-bounded-by-a-span"></a>

- **A DQE read is bounded by a date-column SPAN, never a tail scan -- and a
  bare Sheets serial in the Date column is a date, not a dropped row (H3,
  2026-09-17).** The cross-repo evaluation found both DQE readers reading the
  WHOLE `DQE Historical Data` tab at full width TWICE per call (`getValues` +
  `getDisplayValues`, ~31k rows and growing daily) where the dashboard reads a
  span, shielded here only by the 5-min / 6-h caches -- a cold Dashboard open
  paid four full scans -- and `cdrRowDateIso_` had no branch for a NUMBER, so
  a date cell that had picked up a number format read as `'46000'`, matched
  neither string shape, and the row vanished from My Stats with no error (the
  dashboard's F-8 class; rare, since its nightly sort check refuses such
  columns, but silent). Now `cdrDqeWindowSpan_` scans the DATE column alone,
  finds the FIRST and LAST row inside the window, and each reader reads only
  that span at full width. Two rules ride with it. (1) The per-row date
  filter in every reader STAYS: a span is correct whatever the row order is
  because an out-of-order backfill merely WIDENS it, so the span bounds the
  read and the filter still decides what counts. (2) Never "optimize" it to a
  tail scan: the tab is appended at `getLastRow()+1` and only re-sorted
  afterwards, so a backfilled older date can sit below newer rows and a tail
  scan stops early and silently drops it -- quietly wrong numbers, strictly
  worse than slow. The serial branch formats in UTC on purpose: the derived
  instant is UTC midnight of the calendar date, and the CDR workbook's
  `America/Mexico_City` would render the previous evening and shift every such
  row back a day. Fires when you read a dated CDR tab, add a DQE reader, or
  touch `cdrRowDateIso_`. Verify: the H3-1..H3-4 pins (serial + UTC, the span
  behavioural, the real reader over an out-of-order fixture equal to the old
  full scan, both readers routed with the filter kept) and
  `test_metrics_cdrRowDateIso_serial`.
  **The transfer tab joins the rule (cycle 22 M10, 2026-09-25).** The per-rep
  CSR transfer read took the whole `CSR Transfer Historical Data` tab on every
  call, uncached. It now reads only its Date-column span (`cdrDqeWindowSpan_`
  takes the date column) behind a result cache in the DQE key family, and never
  caches an error. Verify: the M10 pin.


  **AMENDED (cycle 26 F24): a reader keyed by who asked.** M1's outbound
  reader shipped two days after PF1 and beside it, and took none of it: its
  key was `cdr_outbound_v1:<roster hash>:<from>:<to>`, My Stats passed
  `[emp.name]` as the roster, and the entry lived `CDR_CACHE_TTL` (five
  minutes). So the key was per rep, nothing was shared, and every rep with a
  Dashboard open (the coverage strip and Needs-you both call
  `getMyMetrics(today)`) re-read the Outbound Calls tab's whole Call Date
  column about every five minutes — for a `today` the export never holds. The
  span rule above was followed; what was missing was everything around it.
  The reader is now keyed through `cdrWindowCacheSpec_('ob', …)` by the data
  stamp, the stamp probes the Outbound Calls tab (every column — the tab is
  read by header, so no fixed width is ours to name), all three endpoints ask
  with `cdrCohortNames_` and take the rep's row out of the answer, and the
  tab's newest day is kept against the stamp so a window that starts after it
  opens no sheet. **The check when adding a CDR reader:** who is in the key?
  If it is the caller, the cache is a per-person memo, not a cache.

<a id="g126-two-readers-of-one-operator-sheet"></a>

- **Two readers of ONE operator sheet share ONE column resolver (Batch 1 of the
  2026-09-17 /broad-scan, F-01 + F-04).** OOP-C (2026-09-16) taught
  `searchOopPricing` to find the item name BY HEADER because the operator's real
  `OopPricing` sheet has `HCPCS` in column A and the item in C. Two sibling
  readers of the same tab were not taught: `oopVerifyQuotes_` — the send-time
  re-verify that INV-208 makes load-bearing — still keyed its lookup on
  `rows[i][0]`, so on the real sheet `byName` held billing codes, the picker's
  name never matched, and EVERY price-quoted external send was refused with
  "The pricing sheet no longer lists…" for an item that was listed; and
  `checkOopEligibility` still scored column A, so a filtered eligibility query
  said "No item matched — do not check a similar item" about a listed item. The
  fail direction was closed both times (no wrong price shipped), but the
  features were dead on the deployed sheet, and the OOP-B Node pin could not
  see it because ITS fake sheet had the item in column A — the exact shape the
  OOP-C entry in `docs/test-harness-log.md` warns "cannot test it". g120 frames
  the mirror hazard as client↔server; this one was server↔server: two functions
  reading one operator tab through different column assumptions. RULE: an
  operator-maintained tab gets ONE row resolver (`oopRowObj_`) and ONE scorer
  (`oopMatchScore_`), every reader goes through them, and no OOP function reads
  a cell at position 0. The fixture rule follows: a fake sheet for that tab
  carries the OPERATOR'S column order, never the code's assumption. Fires when
  a second function reads an operator-maintained tab another function already
  reads by header. Verify: the F-04 shared-scorer pin (behavioural on the
  scorer, structural on all four readers — no `rows[i][0]` / `row[0]`), the
  OOP-B grid guard (`column A is never the item`), and the editor test
  `test_oop_verifyQuotes_currentStaleAndDeleted` against the real-shape fixture.

  **A THIRD instance, and the one that reached production (R, 2026-09-18).**
  Batch 1 unified the column RESOLVER and the SCORER, which is where the
  attention was — and the two readers still shipped different SHAPES and drew
  them with different renderers. `searchOopPricing` returned the whole row
  object and rendered every priced column labelled; `checkOopEligibility` hand-
  picked a subset whose `price` is `prices[0]`, the LEFTMOST price column, and
  rendered that one number bare. On the operator's real sheet the leftmost
  price is the PICK-UP total, so the surface whose entire subject is delivery
  answered "how much is it?" with the one price that is never right for a
  delivery, and silently dropped "W/ Shipping" and "W/ Tech Delivery". It was
  live for the working day between the 2026-09-16 round shipping and this one;
  it did not show on the operator's own check because the item they tried has a
  single price column. RULE EXTENSION: one resolver is NOT enough. Two readers
  of one operator tab must ship the SAME SHAPE and render through the SAME
  function — an endpoint that hand-picks fields is choosing, per reader, which
  of the operator's columns exist, and a per-reader renderer is a second place
  for that choice to be made differently. `checkOopEligibility` now returns the
  whole `oopRowObj_` result and one client renderer (`oopItemRowHtml_` →
  `oopPriceHtml_`) draws both payloads. Verify: R-1 DERIVES the required field
  list from `oopRowObj_`'s own object literal, so a column added there cannot
  be dropped by an endpoint unnoticed; R-2 pins one price emitter and one row
  call site; and the R DOM eligibility pin DRIVES the three-price row — which
  matters, because R-2's structural assertions stayed GREEN against truncating
  the map to `[prices[0]]`, the exact defect, and R-2 now says so in place
  (g138).

  **AMENDED (cycle 22 K7, 2026-09-23): the verifier keyed on the FIRST row
  with a name.** Two rows can share an item name (one product under two codes),
  and the picker offers a price from either; the send compared the second row's
  quote with the first row's price and refused it as "changed". Keying ONE row
  per name is this gotcha again, inside one reader: the verifier now indexes
  every row per name, the quote carries its code to narrow them, and a line
  verifies if any candidate still produces it. Verify: the K7 pin (by code,
  without a code, an unknown code named, a changed price still refused) and the
  OOP-B DOM payload assertion.
  **A THIRD writer of the verified text (cycle 22 C9, 2026-09-25).** The
  composer inserts a price line that the send re-verifies; the template picker
  and the win-back nudge then REPLACED the message body, deleting the line, so
  the send refused a quote the rep never touched. `cnExtBodyWithQuotes_`
  re-appends every inserted line, in order and never twice. Anything that
  rewrites a body carrying verified text must carry that text through.
  **AMENDED (cycle 25 F46, 2026-10-14): one capacity reader.** The engine and the
  catalog validator each read a weight capacity with `parseInt`, so "1,000" was 1:
  the engine excluded a 1,000 lb chair for every patient, and the validator, reading
  the same way, saw a valid number. Both now read through `intakeCapLbs_`, which
  takes the leading number as a token, thousands commas included. The validator
  also names a capacity below any patient weight ("1.000", "1 000"). Verify: the
  F46 (cycle 25) drive.


  **AMENDED (cycle 26 F8): a second renderer of the payor rule dropped most
  of it.** A price row cross-references the payors on screen: "what does this
  payor say about this item's code". The payor card draws the column's own
  label ("K0827 (451- 600) No In HI"), the plan's state and its table; the
  cross-reference kept only the payor's name and the value — so a column
  whose qualifier says "No In HI" showed as a bare green X. The rule now
  carries where it came from (`oopPayorRulesFor_`: the column label, the
  state, the table's label, an excluded state) and the row draws all of it,
  escaped. Verify: the F8 pure pin and DOM drive.

  **AMENDED (Cycle 28 F1, 2026-12-11): a column's ROLE is the reader's to say.**
  The same seam, one step further along: not two readers resolving a column
  differently, but ONE reader sending a column on without saying what it read
  it as. `insPayorRowObj_` sent every column that was not a named slot as a
  "detail", and the card toned and explained every detail with the vocabulary
  written for acceptance cells. The Medicare / MA export keeps a column headed
  "Plan Inserted Under Payor In UMS System?" — a Yes / No about the billing
  system — so its "No" was drawn red and explained as "Not Accepted — don't
  accept orders" on a plan whose codes said X, and its "Y" green (R7's bare-Y
  rule widened it). The server already had the rule: `insPayorBlankCodes_`
  counts a column as a code column when `hcpcsParse_(label).shaped`. Each
  detail now carries that as `role` (`code` or `info`), and the page tones,
  explains and counts `code` cells only (`insDetailIsCode_`); the rest are
  plain text under "Also on the sheet for this plan — not acceptance answers".
  RULE: when a payload carries cells a second surface will INTERPRET, the
  payload says what kind each is; a renderer never infers a column's meaning
  from the fact that it was sent. Stated limit: the role is the header's
  shape, and nothing shows it at import (FO-28-3). Verify: the two "Cycle 28
  F1" pure pins and the "Cycle 28 F1 DOM" drive (INV-543).

<a id="g127-calchours-wraps-out-in-as-overnight"></a>

- **`calcHours_` wraps `out < in` as overnight; an EQUAL minute pair is ZERO
  hours (Batch 1 of the 2026-09-17 /broad-scan, F-03).** `timeToMins_` drops
  seconds, so a clock-in at 09:00:10 and a clock-out at 09:00:45 — legal on the
  live path the moment the 30-second debounce clears — compared EQUAL, and the
  C3 wrap (`out <= in` → +1440) paid a 24-hour day into the timesheet total,
  the pay statement's estimated gross, the accrual hours index and the manager
  sparkline. The sheet doctor did not see it: its inverted-pair test compared
  full `HH:mm:ss` strings, where `09:00:45 <= 09:00:10` is false. Executed in
  the scan: `calcHours_('09:00:10','09:00:45')` → 24. The rule now has three
  parts, each pinned: the wrap is STRICT (an equal pair is a genuine zero, not
  a shift that ended a day later and not `null`); both manager writers refuse an
  equal Clock In / Clock Out by name through the one pure rule
  `managerClockOrderError_`, after format validation and before the plan; and
  the doctor compares at MINUTE granularity — the frame `calcHours_` pays in —
  so an equal-minute pair is reported (report-only, Day Edit is the fix). The
  live punch path still ACCEPTS a same-minute clock-out (a rep may legitimately
  clock straight back out); it now pays zero and the doctor lists it. Fires when
  you compare two clock stamps at minute granularity, or add a clock writer.
  Verify: the A1 pin's equal-minute cases (both sides of the boundary), the
  `managerClockOrderError_` pin (behavioural + both writers + the strict wrap +
  the doctor's minute compare), and the smoke test
  `calcHours_equalMinuteIsZeroNotADay`.
  **AMENDED (cycle 23 TC-05, 2026-10-02): a REP's adjustment is bounded,
  because the wrap pays an AM/PM slip.** A rep could adjust Clock Out to 05:00
  on a day clocked in at 08:00, and the deliberate wrap paid a 21-hour shift.
  The wrap stays (overnight-local reps exist); what changed is that a rep's own
  adjustment — Apply now, a request at submit, and the request again at
  approval — is refused when it leaves an equal pair or a shift longer than
  `ADJUST_MAX_SHIFT_HOURS` (16), through one pure rule, `adjustShiftSpanError_`
  ("Clock In 8:00 AM and Clock Out 5:00 AM would make a 21-hour shift — check AM
  and PM."). Manager Day Edit is not bound. Verify: the TC-05 span grid (the
  16-hour boundary both sides, an overnight shift allowed) and the submit drive.

<a id="g128-not-found-and-could-not-look-up"></a>

- **"Not found" and "could not look up" are DIFFERENT answers (Batch 2 of the
  2026-09-17 /broad-scan, F-15).** `kbGeocodeOne_` returned `null` for every
  non-OK outcome — a place that does not exist (ZERO_RESULTS), the shared daily
  quota (OVER_QUERY_LIMIT), a denial, a service error, and a thrown "Service
  invoked too many times" alike — and both callers turned `null` into "Could
  not find that location — try a 5-digit ZIP code." So a quota event mid-shift
  told every rep that every customer's address was wrong, and the eligibility
  box and the map block, which share the geocoder with no cap between them,
  degraded each other into the same false message. The two answers ask the rep
  to do different things (fix the address / wait and retry), and collapsing
  them sends the rep to fix the wrong one. RULE: a lookup's MISS and its
  FAILURE never share a return value. `kbGeocodeOne_` returns
  `{unavailable:true, status}` for a service failure (ZERO_RESULTS stays
  `null`), `kbGeocodeUnavailableMsg_` is the ONE message every caller uses
  (names the status; says "not a problem with the address"; mentions the
  quota), both query callers return it BEFORE the bad-address branch, and the
  shared coordinate cache never stores a failure. The same shape closed seven
  more sites in the same batch (F-06, F-13, F-18, F-41, F-47, F-25, F-45): a
  failed read rendered as an empty config, "No call data", "No", a blank
  coverage chip, zero missing calls, no usage, and a premature "Thanks". Fires
  when a lookup's miss and its failure share one return value, or a failure
  handler renders the success path's empty state. Verify: the F-15 geocoder pin
  (a stubbed Maps through OK / ZERO_RESULTS / OVER_QUERY_LIMIT / REQUEST_DENIED
  / throw; the cache; both callers' branch order) and the Batch 2 DOM pins.

  **AMENDED (cycle 22 M7, 2026-09-23): a reader that NAMES its failure beside
  an empty result has only moved the problem to its callers.**
  `getCdrAgentMetrics_` returns `{agents: {}, meta: {error}}` when the DQE tab
  is missing, and three callers read only `.agents`. The onboarding readiness
  panel reported every rep as absent from the phone system, the Dashboard drew
  (and cached for 6 hours) "No call data", and Team Metrics drew a team that
  took no calls. `cdrAgentsOrThrow_(res)` turns the named error into a throw
  that each caller's existing catch handles, none of which caches. RULE: when a
  reader returns an error field BESIDE a plausible empty value, give its callers
  one helper that refuses the empty value, rather than trusting each to check.
  Still open: `getMetricsAmbient`, `managerGetShiftStats`' enrichment, and
  `getCdrDailyBreakdown_`, which returns no error field at all. Verify: the M7
  pin (the helper both ways, the onboarding endpoint driven, and a ban on a
  bare `.agents` read in all three).

  **AMENDED (cycle 22 K5, 2026-09-23): "partly found" is a THIRD answer.**
  The geocoder took its first result even when Google flagged it
  `partial_match`, so "500 Main St, Irving TX 750" resolved to somewhere near
  the city centre and a distance was measured from the guess. The client made
  it likely: it geocoded whatever was typed after a 700 ms pause from the
  fourth character. `kbGeocodeOne_` now returns `{partial, formatted}`, which
  every caller refuses with the guess shown (and the warehouse cache treats as
  not placed), and the client geocodes a street address only on Enter or blur;
  a complete ZIP still checks by itself. Verify: the K5 pins, server and
  client, and the ELIG DOM pin (no request before Enter).

  **AMENDED (cycle 23 KB2-3, 2026-10-01): "outside the US" is a FOURTH
  answer.** `setRegion('us')` only BIASES the geocoder, and nothing read the
  country, so a Canadian or Mexican address got an `open` verdict ("available
  anywhere in the US") and a radius said yes across the border. `kbGeocodeOne_`
  now returns `country` (additively — the map block reads only lat/lng), and
  `checkOopEligibility` refuses a non-US geocode before reading any rule, with a
  message that names no part of the address (g146). The US list is named
  explicitly (`KB_GEO_US_COUNTRIES`): looking the country up in
  `US_STATE_CODES` read Canada's ISO "CA" as California — which the new pin
  caught in the first draft of the fix. Verify: the KB2-3 pin.
  **AMENDED (cycle 23 MET-1 + MET-3 + TC2-2, 2026-10-01): three more callers,
  and the breakdown reader names its miss.** `getMyMetricsRange`,
  `getMetricsAmbient` and `managerGetShiftStats` read the aggregate's `agents`
  bare beside a `meta.error`; all three go through `cdrAgentsOrThrow_` now. And
  `getCdrDailyBreakdown_` returned bare empty maps for a MISSING DQE tab — it
  ships `error` beside them, which both trend readers throw on (a failed trend,
  never an empty one). Verify: the MET-1 pin (drives `getMyMetricsRange` over a
  meta.error, a missing-tab trend and a clean read).

  **Seams cycle 24 F20 (2026-10-05):** an image tab whose header row someone
  EDITED made every article image read "not stored" while the store named the
  header. `getKbImages` now answers every valid key as could-not-read
  (`headerChanged`). The ManualImages tab keeps "an old layout reads as not
  imported" on purpose — the next import rewrites it. Verify: the Seams F20
  drive.

  **AMENDED (cycle 26 F13 + F14): "could not check" is not "checked".**
  Employee Docs' Verify recomputes three things: the content hash, the PDF's
  SHA-256 (Batch H) and the signature hash. Each can come back true, false
  or NULL — null meaning the check could not be made (no hash on record; the
  stored PDF could not be read). The verdict was `tampered`, built from the
  falses alone, and the client toasted green whenever it was not tampered: a
  signed PDF document whose file could not be read at all said "Integrity
  verified — signature, content and PDF hashes match". And only Verify ran
  the recompute. The certificate was produced straight from the stored row
  (an altered response printed beside the ORIGINAL signature hash, under a
  title that reads as proof), and the finished copy was built from a document
  the reader already knew was altered, then stamped "from the signed
  original". Now there is ONE verdict, `empDocVerdict_(d, sigRow, opts)`:
  `verified` is true only with a signature row, nothing mismatched AND
  nothing left unchecked, and `unchecked` names each check that could not be
  made. Verify, the certificate (`empDocVerdictLine_`, printed on it and
  returned beside it) and the reader's `record` state all read it; the copy
  refuses an altered record and labels one that is short of verified; an
  UNSIGNED document's PDF mismatch is reported too (it was computed and
  dropped). Verify: the F13 and F14 pure pins and the two F14 DOM drives.

  **AMENDED (cycle 26 F47): an unreadable changelog is not an empty one.**
  Every read of where a handbook sign-off stands — the bar, My training, Team
  progress, the reminder run — took the changelog as
  `meta && !meta.error && Array.isArray(meta.changelog) ? meta.changelog : []`.
  With the list unreadable nothing is flagged for retraining, so every "read
  it again" read as "signed", a plan waiting on a re-read as done, and the
  reminder run found nobody overdue and said ok. (Batch 7's F49 had closed the
  WRITE side: a sign-off is refused when the list cannot be read.) All four go
  through `hbChangelogRead_` now, which throws; each caller's answer is then an
  error its page shows, and the reminder run records `failed`. A handbook with
  no meta at all has flagged nothing — that is an answer, not a failure.
  Verify: the F47 changelog pin (the control: a flagged change asks again).

  **AMENDED (cycle 26 F29): "could not read the stamps" is not "no stamps".**
  The idle alert measures a clocked-in rep from the later of their last punch
  and their last gesture (a six-hour cache stamp). `presenceLastTimes_` caught
  a failed `getAll` and returned `{}`, and its own comment said the rule would
  then "measure from the last punch" — for EVERY rep. At 3 pm the manager's
  card read "N reps have been idle 30+ min", each "idle 2 h 30 min", because
  the cache had a bad moment. Its sibling `presenceMap_` fails toward no
  flags; this failed toward flagging everyone. It returns `null` now, the live
  view gives no idle verdict at all, and the card says "Idle time could not be
  checked just now" — an empty line would read "nobody is idle" (g53). A rep
  with no stamp in a read that WORKED is still measured from the last punch:
  that is the documented rule, and after six hours it is true.
  The other half was precision. The stamp was written only by the presence
  ping, at most once per ten minutes per window, so a rep active 10:00–10:09
  was "idle 30 min" at 10:30 after 21. The pause flush now carries the time of
  the last gesture counted (`last`, on the client's clock beside its `at`, so
  only the difference is used and a wrong clock cancels out) and moves the
  stamp forward — only that stamp, never the 30-minute presence one, and never
  backwards. A window that closes before its flush still leaves the stamp up
  to ten minutes old, so the chip says "about" and says why.

**AMENDED (26post QA-R2, 2026-12-01): "not found" in the WRONG place is not "gone".** The nightly audio clean-up removes a recording's mailbox messages and treats a message that answers "not found" as already removed — correct for a message a person deleted by hand. But the job runs as the account that installed the triggers, and the messages are in the mailbox of the account the web app runs as. Where those differ, EVERY message is "not found", and the first draft would have stamped every expired recording as having lost its audio and deleted its piece rows, while the audio stayed in the other mailbox with nothing left pointing at it. Each piece row now records its mailbox, and `qaMailboxMismatch_` refuses a recording whose pieces are not all in the running account's (a legacy piece: only when this mailbox has the QA label). Found by reading the job against how triggers run — no test could have shown it, because the harness has one mailbox.

**AMENDED (FO-26-98, 26post, 2026-12-09): an unread reference is not a missing one.** Removing the article images nothing names rests on a search of the KB and HR spreadsheets for their keys. A spreadsheet that could not be searched would make every image it cites look unused — and the removal cannot be undone. `kbImageReferences_` returns an ERROR for an unsearchable spreadsheet (an HR store that is simply not set up is the only "nothing to name"), and both the report and the removal stop on it. Pin: "FO-26-98", which throws from the HR read and asserts nothing is removed.

**AMENDED (Cycle 28 F43, 2026-12-16): unread dates are not absent dates.** The pay statement reads the roster for a rep's start and end dates, which bound the holidays it credits (FO-26-109). A read that threw left `ownBounds` null — the answer for a rep with no dates — so every holiday was credited and nothing said why. `getMyPayStatement` ships `boundsError`, and the statement says "The start and end dates on the roster could not be read, so a holiday credited here may fall before a start date or after an end date." Verify: the "Cycle 28 F43" pay-statement pin (bitten) and DOM drive (INV-588).

**AMENDED (Cycle 28 F52b, 2026-12-17): "not read in yet" is not "nobody".** A recording whose extension two people had held was not suggested for anyone when the call report had no row for that day — and the page said only "nobody is suggested", exactly as it did for a genuine tie. Most mornings' recordings are of yesterday's calls, which the report reads in that morning, so the common case read as the rare one. `qaReportDays_` keeps the days the DQE rows hold at all, and `qaNoSuggestWhy_` names one of five reasons — the file name gives no call time; the call is too long ago to check; the report holds nothing for that day yet; none of them took calls then; more than one did — counted per group and written by the page. Verify: "F52(b)" and "F52(b)/(c)" (the reason and the page text each bitten) (INV-607).
  **Another instance, built in from the start (28post Batch 3, 2026-12-23):**
  "is this request urgent?" is read from its own tab, where NO TAB means no
  request has ever been urgent, and a tab that cannot be READ means nobody
  knows. `drUrgentSet_` answers the first with an empty set and throws the
  second; the resolve then refuses, and the managers' list shows every flagged
  note and says so. Verify: the 28post Batch 3 mark pins (INV-618).

<a id="g129-never-cache-a-failure-as-a-value"></a>

- **Never cache a FAILURE as a value (Batch 2 of the 2026-09-17 /broad-scan,
  F-06).** `cnFetchDeptConfigIfNeeded_` guarded on `if (CN_STATE.deptConfig)`
  and its failure handler assigned an EMPTY config `{departments: [], …}` —
  truthy, so the guard honoured it for the rest of the session. One transient
  RPC failure on the first Log enter (a routine event) left the composer with
  zero Recipients, Preview refusing ("Pick at least one recipient first"), no
  state options, no templates, no quick links and no auto-tags until a reload —
  and the structured `{error}` shape was stored as the config verbatim. The
  external composer had already fixed its own copy of this class
  (`CN_STATE.formCatalog = null` on failure, F(L-26)); this was the sibling.
  RULE: a failure handler stores NOTHING in a slot a truthiness guard reads;
  every consumer of that slot already tolerates null, and the next open re-asks.
  A structured `{error}` from the success handler is a failure too. Fires when
  a failure handler assigns a default into a cache slot, or a success handler
  stores a payload without checking `.error`. Verify: the F-06 DOM pin
  (failure → null → refetch; `{error}` → null; a real config → stored and then
  honoured).
  **AMENDED (cycle 23 MET-2/3/4 + TC2-2, 2026-10-01): a DEGRADED round is a
  failure too.** My Stats cached its result while `cdrUnavailable` (the flag was
  honest; pinning it for the TTL outlived the blip); the ambient badge cached the
  silence of a `meta.error` read; Team Metrics cached a range whose trend read
  had thrown; the shift-stats client cached a round whose call data was
  unreadable. None of them caches such a round now. Verify: the MET-2/3/4 and
  TC2-2 pins.
  **AMENDED (cycle 25 F11, 2026-10-14): the handbook's metadata.**
  `kbEnsureManualMeta_` mapped an `{error}` to "no meta" and kept it for the
  session, and a transport failure dropped its waiters without an answer. The
  call router then read "No phrase matches" or showed nothing. Now only an
  answer is cached. A failure tells each waiter `failed`, the router says it
  could not load, and the next open asks again. An import or a publish forgets
  the meta, and a read in flight across one is answered but not kept (its own
  generation counter, since the chapter prefetch bumps the parts counter).
  Verify: the F11 (cycle 25) DOM drive.
  **AMENDED (cycle 25 F16, 2026-10-14): the alias map.** `getCdrNameMap_` memoised `{}`
  when its read threw, so every aliased rep dropped out as off-roster, and
  `getDashboardMetrics` pinned that round for six hours. A failed read is now answered
  but not memoised, and the run is marked degraded (`cdrNameMapDegraded_`, which stays
  set even if a later read succeeds); the dashboard doesn't cache a degraded round.
  Verify: the F16 (cycle 25) drive.
  **AMENDED (cycle 25 F20, 2026-10-14): the intake agent list.** The PPD preview
  stored a failed `getIntakeAgents` read as `[]`, and the account form stored an
  `{error}` the same way. `[]` is truthy, so no later preview asked again, and the
  "send to agent" list stayed empty for the session. Only a list that was read is
  cached now. A failure opens the preview without agents, says so, and the next
  preview asks again. Verify: the F20 (cycle 25) DOM drive.
  **AMENDED (25post B6, 2026-10-16): the intake Sales/PAP team.** The
  recipients endpoint now ships the CDR roster's Sales and PAP people beside the
  app users. A failed roster read is named in `teamError` and the client keeps
  the team only from a read that succeeded, so the next preview asks again; the
  server caches the parsed roster only after a read that parsed. Verify: the B6
  DOM drive (a failed read is said, nothing cached, the next preview re-asks).

  **AMENDED (cycle 26 F56): a failed library load, kept — and a loaded one,
  unchecked.** Both apps draw PDFs with pdf.js, loaded on first use by a
  `<script src>` from cdnjs. Two defects in one loader. (1) A failed load set
  the loader's state to `failed` and every later call answered from it: one
  blocked request and no PDF employee document could be read — or signed —
  and no handbook form opened, until the page was reloaded. The state is now
  `ready` or nothing; the next open tries again, and Team Tools' reader
  offers "Try again" (and "Download the PDF" once the bytes are in hand).
  (2) The script ran whatever the CDN served, in the page that holds an HR
  signature pad. The loader now FETCHES each file, checks its SHA-256
  against the hash pinned in the source (`ED_PDFJS_FILES` / `HB_PDFJS_FILES`
  — the installed `pdfjs-dist` files', which a pure pin recomputes), and
  runs only bytes that match; a source that fails, times out or serves
  something else is passed over for the next (jsDelivr, unpkg, then cdnjs —
  the npm package's own mirrors first, since FO-26-71). An
  `integrity` attribute was not used: a script tag gives one source and no
  second try. Upgrading pdf.js means changing the version AND both hashes;
  the F56 pin fails until they agree with `node_modules`. Verify: the F56
  pure pin and DOM drive, and the rewritten HB4.1 failed-load drive.

  **AMENDED (cycle 26 Batch PD): a read that could not see the marks.** A
  Partial Days read that throws returns no marks — for nearly every rep that
  is the right answer, and for a marked rep it is last week's pace. So the
  failure is carried, not just logged: `cdrPartialDaysDegraded_()` is true
  for the rest of the execution, and `getCdrAgentMetrics_`,
  `getCdrDailyBreakdown_`, `getDashboardMetrics`, `getMyMetrics` and the
  marks' own cache all decline to keep what they computed. The hourly
  read-ahead reports `partial` ("the windows read ahead were not kept")
  rather than `ok`. A MISSING tab is not this — it is the steady state
  before anyone marks a day, and it is cached like any other answer.

  **AMENDED (Cycle 28 F71, 2026-12-14): a failed roster read is not a held
  copy.** The Log-coaching drawer reads the employee list itself when it has
  none. Its "do I already hold one" test asks three things — a copy exists, it
  carries no error, it has a list — because an `{error}` answer stored as the
  copy would otherwise be "the roster: nobody" for the rest of the session. A
  failed read is named under the picker and asked again on the next open. The
  first drive of this could not tell the last two clauses apart (a failed read
  fails both — g116's twelfth direction); it now asks each on its own.
  Verify: the "Cycle 28 F71 DOM" drive (INV-557).

<a id="g130-a-registered-onclose-hook-owns-the-close"></a>

- **A registered `onClose` hook OWNS the close, removal included (Batch 1 of
  the 2026-09-17 /broad-scan, F-02).** `closeOverlay` delegates ENTIRELY to a
  hook registered through `ensureOverlay(id, {onClose})` — it strips the `open`
  class itself only when no hook exists or the hook throws — because INV-145
  lets a hook REFUSE (the composer mid-send). The Scheduled-reminders and
  Scratchpad modals registered hooks that cleared module state and returned,
  so Close, Escape and the backdrop click all ran the hook and nothing else:
  the overlay stayed `open`, `aria-modal`, focus-trapped over the Log view, and
  the only exit was a reload (g69's blank iframe). Both shipped that way on
  2026-09-02 and were deployed twice; the pin asserted the hook EXISTED and the
  visual scenario only OPENED the modal (g116). Reproduced in jsdom: after
  `closeOverlay` and after an Escape keydown, both overlays still read
  `overlay open`. RULE: a hook that does not refuse must REMOVE its overlay (the
  sibling pattern — `cnCloseComposerModal_`, `cnCloseFormSubOverlay_`,
  `cnCloseTimelineOverlay_` all `overlay.remove()`); `ensureOverlay` recreates
  the node on the next open. Fires when you register an `onClose` hook, or add
  a dynamic overlay. Verify: the F-02 DOM pin — both modals through
  `closeOverlay`, Escape and the Close button's wiring, the scratchpad's
  flush-on-close, and a SWEEP that closes every hook registered at that moment
  (a floor, not a claim that no hook may ever refuse).

  **AMENDED (cycle 23 INTUI-1, 2026-10-02): two more hooks refuse mid-send.**
  The intake preview and the coaching drawer closed while their send was in
  flight; the rep was put back on the still-filled form and a second send went
  out — a duplicate PHI email, or a second never-purged HR record.
  `intakeCloseModal_` refuses while `INTAKE_STATE.sending`, and
  `coachCloseDrawer_` while `COACH_SENDING` ("Sending — one moment…" / "Saving —
  one moment…"); each send sets the flag before its RPC and clears it in both
  handlers, before its own close. A guarded overlay's `busy()` (g166) hands the
  answer to this refusal rather than asking "Discard changes?". Verify: the
  INTUI-1 DOM drives.

<a id="g131-a-null-a-payload-ships-is-a-rule"></a>

- **A NULL a payload ships is a RULE one helper decides, never a per-consumer
  default — and a caption that names a published number never carries a
  literal of it (Batch 3 of the 2026-09-17 /broad-scan, F-07 + F-08).** H2
  made the amber band a PUBLISHED value that can be null, and shipped it to
  two consumers with no rule for null: the Metrics table read it as 0 (no
  amber tier), the Clock card as "not passed" and fell back to the local
  5-pt slack. Both were reasonable readings; together they toned the same
  number two ways on the same morning, and no pin could see it because each
  surface was pinned alone. The same round replaced the hand-carried 85
  everywhere except one caption -- `'below ' + (res.threshold || 85) + '%'`
  -- so the badge said 85 while judging against 92, and the H2-4 ban on
  `alertThreshold || \d` did not cover the word `threshold`. RULES: (1) when a
  shipped field can be null, ONE shared helper decides what null means
  (`mtAnswerBand_`: null = 0 = no amber tier) and every consumer calls it --
  a per-surface `x != null ? x : <default>` is a mirror of a rule, and g120
  says what a mirror costs; (2) a client string that interpolates a server
  number carries NO literal fallback -- if the number can be absent, the
  string is absent (a caption that exists only because the number does needs
  no fallback at all). Fires when two surfaces read the same shipped field,
  or a client string interpolates a server number with a `|| N`. Verify: the
  F-07 pin (the two vocabularies agree on nine (value, target, band) triples,
  the null-band and Transfer % branches, both delegations) and the F-08 pin's
  `threshold || \d` ban over the Metrics partial.
  **AMENDED (cycle 25, the Batch 6b follow-on): a card that shows two WINDOWS
  names each.** The Dashboard's Spanish card put a 30-day pending count beside
  a 7-day median and labelled neither ("Resolved · 7d" was a literal). Each
  figure now names its window from its own payload's `days`, and an older
  payload with none shows none. Verify: the Batch 6b follow-on drive.

  **AMENDED (cycle 26 FQ1): the idle line's "30+ min".** Batch 9 moved the
  idle chip onto the server's `IDLE_ALERT_MIN` and left the summary line under
  Live Status with the number typed into its sentence. The two agree today
  because the constant is 30. `getManagerDashboard` now ships `idleAlertMin`
  and the line names it; a payload without it names no number ("have been
  idle while clocked in") rather than a guess.

  **AMENDED (28post Batch 1, 2026-12-22):** the Clock card's and the table's
  separate tone functions are one now, `mtAnswerTone_`, so rule (1) holds by
  construction for % Answered. The same shape held for Transfer % and coverage:
  no cut-offs shipped means no colour, decided in `kpiTone_` (INV-616).

  **AMENDED (Cycle 28 F30, 2026-12-14): which emails ride the daily brief.**
  26post N gave the settings panel a note — "while the daily brief is on,
  these arrive inside it" — and three places each held their own idea of what
  "these" were: the sentence on the page, the brief's section list, and the
  four digests' stand-down. The page asked for the flag as `managerBrief` (an
  email type; the flag is `managerDailyBrief`), so the note never showed. The
  brief asked only its own switch, so turning "Overdue training" off changed
  nothing inside it. And the four digests stood down for EVERY manager on the
  brief's heartbeat, so a manager who turned the brief off got no daily
  manager email at all. One rule now, `BRIEF_STREAMS` — per stream its email
  type, its digest's delivery key, the brief sections that carry it — read by
  the brief (`briefForManager_`), by the digests (`briefStandDown_`: only the
  managers the brief reaches are stood down for) and by the payload
  (`viaBrief` on each stream row, `briefKey`); the page builds its note and
  each row's "inside your daily brief" / "on its own" line from those and
  names no email itself. The operator kept the brief-off behaviour
  (2026-12-14): each email's own switch decides. Verify: the six "Cycle 28
  F30" pins (INV-551, INV-528).

  **AMENDED (Cycle 28 F49, 2026-12-15): who can be assigned a recording.**
  The server admits a `QA_MEMBERS` entry or any roster manager
  (`qaCanReviewEmail_`, since operator note 8). The Assign prompt carried its
  own test — the address had to be in the members list the payload shipped —
  so it refused the managers the server would have taken, and refused
  everyone while the list was empty, with a message that pointed at a Script
  Property. A second copy of an admit rule, one side behind. `getQaQueue` now
  ships `assignable` to managers, built by the same row test, and
  `assignableUnread` when the roster could not be read; the prompt lists it,
  checks only that an address was typed, and leaves the refusal to the
  server, whose sentence is the toast. Verify: the pure pin "Cycle 28 F49
  (driven)" and the "Cycle 28 F49 (DOM)" drive (INV-196).

  **AMENDED (Cycle 28 F36, 2026-12-16): a table's copy is the table.** Team
  Metrics' Copy table built the TSV from a column list of its own, written
  beside the table's. As the table gained columns — Partial days, Ans / day
  and Credited days, the adjusted figures — the copy followed some, in
  another order, and gave Handled by a rule of its own. `mTeamRepColumns_`
  is now the ONE list: each column carries its cell and its `tsv` (head and
  values); the table draws the columns that have a cell and the copy
  flattens the same columns' `tsv`. Verify: "Cycle 28 F36 (driven)" (bitten)
  and the four DOM drives that read the copy (INV-579).

**AMENDED (Cycle 28 Batch 18 — SF-6, 2026-12-17): a count beside a rate is on the rate's basis.** The Clock strip's coverage percentage counts filler notes out (FO-26-107), but its "File N missing" and the Needs-you "N calls without a note" each subtracted the raw note count in the browser — ten notes for ten calls, four of them filler, read "60% logged · ✓ covered". `cnNoteMissing_` now decides it once on the server and `getMyMetrics` ships it as `noteMissing` (null when the notes were unread or no calls were answered); both consumers read it and fall back to the old difference only for a payload without the field. RULE, extended: two figures drawn side by side come from one basis, decided where the payload is built. Verify: the SF-6 drive and the SF-6 DOM drive (INV-532).

<a id="g132-a-test-that-appends-to-a-gate"></a>

- **A test that APPENDS to a gate property or a LIVE tab owes
  `cleanupTestData` a by-key backstop (Batch 4 of the 2026-09-17
  /broad-scan, F-21 + F-22).** Five trigger-gate tests append
  `_TEST_MGR_EMAIL` to `MANAGER_EMAILS` for their run and restore it in
  `finally`; three DeptRequests tests and the ClientErrors test append probe
  rows to LIVE tabs and delete them in `finally`. Both are correct until the
  execution is killed — and this suite IS killed, by the six-minute limit,
  which is why Part A / Part B exist. A killed run left a non-routable
  `@example.invalid` address holding the `assertManagerCaller_` gate, and
  TEST_ rows on tabs `cleanupTestData` never swept. Worse, the DeptRequests
  tests deleted BY POSITION (`deleteRows(before + 1, after - before)`): a real
  request landing during the seconds a test held its probe rows would have
  been the row deleted, on a live tab, silently. RULES: (1) every property a
  test appends to is stripped by `cleanupTestData` through the ONE
  `@example.invalid` predicate (`_testAdminEmailsSplit_`; ADMIN_EMAILS and
  MANAGER_EMAILS both, now); (2) every live tab a test writes to is swept by
  `cleanupTestData` by its TEST_ KEY (`_cleanupRowsByPrefix`) through
  `getSheetByName` — never provisioning the tab; (3) a test's own tidy-up
  deletes by the same key, never by row position; (4) (cycle 22 follow-on
  F1) a delete by KEY still happens BY POSITION, snapshot then `deleteRow(i)`,
  so it is only correct while nothing else deletes between the read and the
  last delete. Every live-tab delete in the suite therefore goes through
  `_deleteRowsWhereLocked_`, which holds the ScriptLock from the snapshot to
  the last delete (production writers hold it too, g17). It is the suite's
  ONLY lock, so there is no re-entrancy. `TEST_` is the cleanup key
  on properties and tabs alike (g24). Fires when a test writes outside the
  TEST_ rows' own tabs, or restores a Script Property in `finally`. Verify:
  the F-21/F-22 pin — the strip form is the only cleanup write to
  MANAGER_EMAILS, both sweeps by key on the right store, no positional delete
  survives in `Tests.js`, every DeptRequests probe row is `TEST_DR_`-keyed —
  plus the F1 pins (the helper driven; a ratchet naming the only other
  deletes, all over TEST-only fixture stores).

  **AMENDED (cycle 26 F73): a replaced value has no key to strip by.** The
  by-key backstop works for a list a test APPENDS to: `cleanupTestData` can
  find the test address in `MANAGER_EMAILS` and take it out. It cannot work
  for a value a test REPLACES. `test_adminEmails_subsetOfManagersEnforced`
  set `ADMIN_EMAILS` to one test address; `_withFeatureFlags_` (eleven
  callers) rewrote the whole flags blob; others set the archive window to 30
  days and the What's-new article to a fixture id. Each kept the real value
  in a local variable and put it back in a `finally` — which a killed
  execution never reaches. After that the real value was nowhere: every admin
  toggle at its default, the admin tier reduced to nobody, and nothing to
  restore from.

  The original is now written to a second property before the first change
  (`_stashProp_`, which returns the value like the `getProperty` it
  replaces) and removed only after it has been put back (`_unstashProp_`,
  value first, stash second). `setupTestEnvironment` and `cleanupTestData`
  begin with `_restoreStashedProps_`. A stash that is already there is the
  original — a re-run after a kill must not stash the test's value over it.
  The value is stored as it is, with no wrapper, so a property at the size
  cap still fits. What it does not cover: a test that changes a property
  only THROUGH an endpoint and never names it, and real requests reading the
  overridden value while the test runs. Verify: the `F73` stash pin (driven,
  with a derived net over every literal property write in `Tests.js`) and the
  editor test `suite_stashRestoresAnOverwrittenProperty`.

  **AMENDED (cycle 26 FX1): what a restore replaces.** F73's stash has one
  hazard of its own. After a killed run, the backstop puts back the value
  from BEFORE the run — and if a person changed that setting by hand in the
  hours between, their change is what gets replaced. The stash cannot tell
  their edit from a test's (a test can change a property through an endpoint,
  so "the last value the suite wrote" is not knowable). What it can do is say
  so. A stash is dated (`TEST_STASH_AT_<key>`); the backstop reads the value
  it is about to replace and logs one line per property — how long ago the
  stash was taken, and, when the replaced value was not the original, that
  value. Past `TEST_STASH_OLD_MS` it adds, in capitals, that a hand-made
  change may be what was lost. Nothing is refused: leaving a test's value in
  `ADMIN_EMAILS` would be worse than replacing an edit that can be read back
  from the log. Verify: the `FX1` pin (driven on a moved clock).

**AMENDED (Cycle 28 F66a, 2026-12-16 — FO-26-64): a property an ENDPOINT writes is a replaced value too.** F73's stash saw a test that wrote a live property itself. The manager-gate test called the real save endpoints (`saveFeatureFlags`, `saveDeptEmails`, the retention windows, the templates — 23 properties) as a refused caller, so nothing should have been written; but a gate that regressed would have written the test's payload over the operator's setting, and a killed run kept it. Every live property those endpoints can write is stashed before the cases are built and unstashed in a `finally` (`GATE_TEST_LIVE_PROPS`); the two tag tests stash `CN_ARCHIVED_TAGS` and the KB AI settings test its two keys. A derived net reads each public endpoint's property writes — a literal or const key, `propSetBounded_`, a Config card through `ADMIN_CFG_PROPS`, one hop into a `_` helper — and requires every Tests.js call to that endpoint to follow a stash of each; the app's own bookkeeping keys (`AUTOMATION_RUNS`, `KB_AI_SPEND`, …) are exempt by name, each with its reason. Verify: the "F66(a)" net (bitten by dropping one key) (INV-593).


<a id="g133-an-onclick-literal-cannot-carry-a-name"></a>

- **An `onclick` LITERAL cannot carry a name — `esc()` has already encoded the
  apostrophe, so the `.replace()` beside it is a no-op and the button throws
  on click (Batch 5 of the 2026-09-17 /broad-scan, F-17).** The QA coverage
  table built its exemption buttons as
  `onclick="qaSetExemption_('" + esc(r.name).replace(/'/g, "\\'") + "', true)"`.
  It reads like a belt-and-braces escape and is neither: `esc()` turns `'`
  into `&#39;` FIRST (script_core's `esc` escapes both quote kinds), so the
  `.replace` finds no apostrophe to escape — and the browser decodes `&#39;`
  back to `'` when it parses the attribute, closing the JavaScript string
  early. Every agent whose name carries an apostrophe got a button that threw
  a SyntaxError on click, silently, on a manager-only path nobody screenshots.
  The two escaping layers are ordered against each other and cannot be fixed
  by adding a third. RULE: a handler that needs a VALUE takes it from a
  `data-*` attribute through a DELEGATED listener (the `data-cn-action`
  pattern, g91) — the attribute value comes back DECODED (g49), which is
  correct here because it goes to a function ARGUMENT and never back into
  `innerHTML`. Fires when you build a handler call by string concatenation.
  Verify: the F-17 pin — no `onclick="qaSetExemption_` survives, both button
  forms carry `data-qa-exempt` + `data-qa-exempt-on`, ONE document listener
  dispatches on `closest('[data-qa-exempt]')`, and the `esc()` round trip is
  asserted on a name carrying both quote kinds.

  **AMENDED (cycle 26 FX8): the reminders list.** Its Mark done and Cancel
  buttons were built the same way: `onclick="cnSchedStatus_(this, '` +
  `esc(it.id)` + `', 'done')"`. `esc()` turns an apostrophe into an entity,
  the attribute turns it back, and the handler's string ends early. The ids
  are generated by the server and hold no apostrophe today, so it had not
  fired — it was the shape waiting for a different id. The buttons carry
  `data-sched-id` and `data-sched-status`, and the list has one click
  listener (`cnSchedListClick_`) that reads them and ignores a button that
  is waiting on the server. Verify: `FX8 DOM`, driven with an id that holds
  an apostrophe, a quote and an angle bracket.

<a id="g134-ensureoverlay-rewrites-classname-so-a-second"></a>

- **`ensureOverlay` REWRITES `className`, so any class an overlay carries
  beyond `overlay` is lost unless it rides `extraClass` (Batch 6 of the
  2026-09-17 /broad-scan, F-40).** The helper's second line is
  `overlay.className = 'overlay open' + (opts.extraClass ? ' ' + opts.extraClass : '')`
  — an assignment, not a `classList.add`, because it must also re-assert the
  open state on reuse. That is invisible for the modals that carry only
  `overlay`, and it bites the one that does not: `day-overlay` doubles as the
  calendar's HOVER POPOVER, and `openDayPopover_` sets `hover-mode` on it
  BEFORE calling the open path. Routing that open through `ensureOverlay`
  naively would have silently dropped the class, turning a tethered
  transparent preview into a centred modal with a backdrop that steals focus —
  and `ensureOverlay`'s own "skip the focus move for hover-mode popovers"
  guard would have stopped working, because by the time it ran the class was
  gone. The fix reads the class off the live node and hands it back:
  `ensureOverlay('day-overlay', dayHover ? { extraClass: 'hover-mode' } : {})`.
  Fires when you route an overlay that carries any class beyond `overlay`
  through `ensureOverlay`. Verify: the F-40 pin's hover-mode assertions.

<a id="g135-a-blocked-window-open-returns-null"></a>

- **A blocked `window.open` returns NULL — it does not throw, so a `catch`
  around it can never see the block (Batch 6 of the 2026-09-17 /broad-scan,
  F-37 + F-36).** `popOutCurrentView` wrapped its `window.open` in a
  `try/catch` whose handler showed "Pop-out blocked by browser". The handler
  was unreachable: a pop-up blocker returns `null`, quietly, and the only
  thing that throws there is a malformed feature string. A rep whose browser
  blocked the window got NO feedback of any kind — the button simply did
  nothing. Checking the RETURN is the whole fix, and it is worth stating as a
  rule because the wrong shape reads as careful code. The sibling case is
  worse: the ADP export called `window.open(result.url, '_blank')` inside an
  RPC success handler, which is OUTSIDE the user gesture — exactly where
  blockers fire — and the dialog had already closed, so the generated sheet's
  URL existed nowhere on screen and the manager's only recourse was to
  regenerate it. RULES: (1) capture the return and treat `null` as the
  blocked case, with a message naming the remedy; (2) when the URL comes back
  from an async call, RENDER it as a link FIRST and keep its surface open —
  the `window.open` is then a convenience that can fail harmlessly.
  Fires when you open a window or tab, especially after an async RPC.
  Verify: the F-37 return check and the F-36 link-before-open ordering.

  **Two more instances (cycle 22 U1 + U3, 2026-09-25).** The Call Notes export
  opened its generated sheet from the RPC success handler with the return
  unchecked and the dialog already closed: the ADP export's exact shape, one
  module over, carrying a PHI export URL. It now renders an "Open the export
  sheet" link into `#cn-exp-result`, keeps the dialog open to hold it, only
  then tries `window.open`, and toasts which of the two happened. The Intake
  "Copy image" fallback toasted "Opened image" whatever `window.open`
  returned, and passed `noopener` in the feature string, which makes the
  return null in some browsers even when the tab opens. It now sets
  `opener = null` on the returned window and says which failure it was
  (`intakeCopyImageFallbackMsg_`). Verify: the U1 and U3 pins.
  **AMENDED (cycle 25 F59, 2026-10-14): `reloadApp_`.** Its second fallback
  called `window.open(url, '_top')` and returned whatever happened, so a blocked
  open did nothing at all — no reload, no message. It now reads the return and
  falls through to the in-frame reload. Verify: the F59 (cycle 25) drive.

<a id="g136-a-per-day-series-must-tell-no-data"></a>

- **A per-day series must tell "no data" apart from a real zero — the manager
  live-status sparkline (Batch 7 of the 2026-09-17 /broad-scan, F-48,
  2026-09-18).** `getManagerDashboard` built each rep's 7-workday
  `recentHours[]` as `hours: sparkHoursMap[key] || 0`. That map is SPARSE by
  construction: a key lands only when the day had both a Clock In and a Clock
  Out *and* `calcHours_` returned non-null. So three different days collapsed
  onto one bar — the rep did not work, the rep is still clocked in right now,
  and the rep's stamps would not parse. The first is a fact. The other two are
  the absence of a fact, and the card told the manager "0 hours worked" about
  both. V-10 had already given the zero day a deliberately visible dim bar so
  "didn't work" could not be mistaken for "no data", which is exactly the
  distinction the `|| 0` then erased one layer up.

  The general shape is g54's ("an UNKNOWN duration is not the same as an
  elapsed one") applied to a SERIES rather than a single value, and the series
  form is easier to miss: the chart still renders, every slot is filled, and
  nothing looks degraded. The fix is three states, not two, and the middle one
  has to be carried all the way to the pixel: a day with NO punch rows is a
  real `0`; a day WITH punch rows and no computable total is `null`; a measured
  day is its number, told apart from the first by PRESENCE in the map rather
  than by truthiness (so a genuine `0.0h` day is still measured). The renderer
  paints `null` as a hatched full-height gap with a "no data" tooltip, the
  total counts only the measurable days and SAYS how many it could not measure,
  and a week of nothing but unknowns renders instead of collapsing to nothing —
  it is the week most worth seeing.

  RULE: before writing `|| 0` against a lookup, ask whether the map is sparse.
  If it is, the fallback is inventing a measurement. Fires when you fill a
  fixed-length series from a keyed map, or default a missing datum for a chart.
  Verify: the F-48 server three-state assertion plus the `renderEmpSparkline_`
  drive (bar classes, tooltips, the unmeasurable count, the all-unknown week),
  and the visual fixture's own null day — INV-185, because a fixture that never
  produces null can never photograph the difference.

  **AMENDED (cycle 22 M9, 2026-09-23): a second instance, in the Metrics
  trends.** The four CDR trend builders (My Stats, the range self-view and
  both Team trends) filled a workday with no CDR row as
  `rung/answered/missed: 0` while its rate was already null, so the rail
  sparklines drew a PTO day as a dive to zero calls. They ship null, which
  every consumer already skipped. The visual fixture carries one null day.
  Verify: the M9 sweep (no `: 0` default across the three endpoints, all eleven
  null fields found) and the sparkline gap, driven.

  **AMENDED (cycle 26 F35): a total is a series of one.** Team Metrics opens
  on Today, and the call report is imported the next morning, so
  `teamTotals` was the zero it was initialised to. The rail drew "Rung 0 ·
  Answered 0 · Missed 0 · Total talk 0:00:00" with Answered and Missed in
  green — a team that missed nothing — and the manager's table gave every
  rep listed through their notes a row of zeros. M1 (cycle 22) had already
  made the RATE null; the counts beside it stayed. The server now says
  whether any listed rep has a call-data row (`teamTotals.hasCallData`) and,
  when none has, whether the window ends on the previous workday or later
  (`callDataPending`, `teamCallDataState_`); the rail draws one "Calls —"
  row with the reason, a rep with `hasCdrData: false` draws "—" in Rung,
  Answered, Missed and ATT, and Copy table exports those blank.

  **AMENDED (cycle 26 FQ3): the Transfers row was the same zero.** F35 took
  the call rows off a window with no call data and left "Transfers 0" under
  them — a second source with the same lag. The server says whether any
  listed rep has a transfer row (`teamTotals.hasTransferData`); with none,
  the row is absent beside "Calls —" and a dash with its reason when the
  calls are in and the transfers are not.

<a id="g137-a-static-net-that-pre-declares-names"></a>

- **A static net that PRE-DECLARES names the runtime does not provide silences
  the class it exists to catch (Batch 7 of the 2026-09-17 /broad-scan, F-50,
  2026-09-18).** `scripts/lint-server.mjs` runs `no-undef` over the fourteen
  server files as one scope — the only static net for a ReferenceError in this
  codebase (g118). Its globals list carried `Drive`, `Docs`, `Sheets`, `Gmail`,
  `BigQuery` and `People` beside `DriveApp` and `GmailApp`, as though all eight
  were the same kind of thing. They are not. The first six are ADVANCED
  services: each is a global ONLY while `appsscript.json` enables it, under the
  `userSymbol` the manifest names. This project's manifest reads
  `"dependencies": {}`. So a use of any one of the six would have linted clean
  and thrown `ReferenceError` on its first real call in production — the net
  pre-approving exactly the defect it was built to find.

  Nothing had fired, because nothing uses them yet. That is the reason to fix
  it rather than not to: the trap is armed for whoever reaches for `Drive.Files`
  because `DriveApp` could not do the thing, sees green, and ships.

  RULE: a name is in a static analyser's globals list because the RUNTIME
  provides it unconditionally. Anything conditional on configuration is DERIVED
  from that configuration, so enabling a service is what makes it lintable and
  disabling one puts its uses back under the net. Fires when you add a name to
  an allowlist to make a linter quiet. Verify: the F-50 pin drives
  `advancedServiceGlobals()` over manifests the repo does not have (none
  enabled, two enabled, an entry with no `userSymbol`) and separately checks no
  un-enabled service is used in the server, over comment- and string-stripped
  source.

<a id="g138-a-pin-whose-name-promises-a-behaviour"></a>

- **A pin whose NAME promises a behaviour must DRIVE it — and an assertion that
  cannot be made to fail is deleted, not dressed up (Batch 7 of the 2026-09-17
  /broad-scan, F-52, 2026-09-18).** Four pins in `run.js` were named for
  behaviours and asserted only source shapes. "archiveSheetRowsOlderThan_
  honors a per-run bound" matched the `break` line; a `break` that never fires
  reads identically in source and moves the whole tab in one run past the
  six-minute ceiling. "dept-email config is sanitized on read" matched
  `clean[name] = email`; a whitelist that assigns before validating matches it
  too. "the deploy-version beacon's derived hash" matched the derivation; a
  hash that reads index.html and then digests a constant matches every one of
  those assertions, and a beacon that never changes never prompts, which is the
  entire failure mode it exists to prevent. All three are drivable, so all
  three are now drives against a fake sheet, a fake PropertiesService and a
  fake HtmlService, and the originals were RETIRED rather than left beside
  them: a weak pin that stays green under the mutation is the finding, and
  keeping it means keeping a green light on a broken claim.

  The fourth is the honest one. "Punctuality + Admin fill the view width" is an
  ABSENCE assertion — there is no function to call, and it cannot see the cap
  arrive by another route (a class that sets `width`, a grid track, an inline
  style built at render time), which is how the cap got in the first time. It
  stays structural, SAYS it cannot be driven, and asserts that the measured
  visual scenarios carrying the real claim still exist, so nobody deletes the
  measurement and leaves the grep behind.

  Writing the replacements taught the sharper half, and it is g116's fifth
  direction: **a mutation that lands while the pin stays green does not always
  mean the pin is weak — sometimes it means the claim is not observable at
  all.** The build-hash pin asserted that a missing partial's marker NAMES the
  file it lost. Two attempts to isolate that failed, and the third reading was
  the right one: the markers sit at different POSITIONS in the concatenation,
  so two broken builds digest differently even with every marker collapsed to
  one constant. Naming the lost file is a debuggability property of the string,
  not of the fingerprint. The assertion was deleted with the reasoning left in
  place. Two other NO BITEs in the same batch WERE real: a fake archive sheet
  accepted a zero-row `setValues` that Sheets refuses, and an assertion varied
  the input it was meant to hold fixed. A fourth was an equivalent rewrite
  (`ceil(n/14) === floor((n+13)/14)` for every integer), verified rather than
  assumed.

  RULES: (1) if the function can be driven, drive it, and retire the structural
  pin rather than stacking one on the other; (2) if it cannot, say so in the
  pin and name where the real check lives; (3) a NO BITE is a question, not an
  answer — check `git diff` for what the mutation changed, then ask whether the
  claim is observable before weakening or deleting anything. Fires when you
  write a pin, and every time you read a bite-check's verdict.

<a id="g139-a-test-that-asserts-on-an-aggregate"></a>

- **A test that asserts on an aggregate computed from an APPEND-ONLY log
  inherits every sibling test's rows (operator's first full editor run,
  2026-09-18).** `accrualReconcile_topsUpLateData` failed its first ever
  execution: it expected one rep topped up and got zero, against production code
  that was entirely correct.

  The reconcile compares the hours a month has NOW against the hours the ledger
  says were already paid for, and that ledger is read back out of the
  `PtoAccrualCredit` audit rows. `readAccrualLedger_` keeps the HIGHEST hours per
  (employee, month) — deliberately, because the high-water mark is what makes the
  credit idempotent on hours already paid for. Taking the most recent row instead
  would let a stale or out-of-order row make a credited month read as
  never-credited and then double-credit it, which is the exact failure mode
  cycle 19's reflection recorded for Batch R.

  `test_previewPtoAccrual_predictsTheCredit` runs earlier in the same execution,
  credits the SAME test employee for the SAME month from an eight-hour day, and
  clears only the Timesheet afterwards. The AuditLog is append-only and
  `cleanupTestData` sweeps it at the END of the suite, not between tests. So the
  reconcile test's own zero-hour row was written into a ledger that already held
  the sibling's eight, the high-water mark stayed at eight, the delta came out
  zero, and the run reported nothing topped up.

  Note the asymmetry that hid it: the test's OTHER assertions read
  `_findLatestAuditNote`, which takes the most recent row and therefore saw this
  test's own work. Only the ledger reads the maximum. A test can be looking at
  its own output in one assertion and a sibling's in the next.

  RULE: if a test asserts on an aggregate over a log nothing clears between
  tests, it owes itself a known baseline first. `_clearTestState(empId)` exists
  for exactly this and its own comment says so. Fires when you assert on any
  running total, high-water mark, count or "latest N" drawn from the AuditLog.
  Verify: the reconcile-baseline pin, which requires any test asserting on the
  reconcile outcome to clear its rep before crediting — bite-checked in both
  directions, absence and wrong ordering.

  The wider lesson is about WHEN this surfaced. The test was written on
  2026-09-15, reasoned about carefully, and never once executed until the
  operator ran the full suite three days later. The integration tier had never
  run against the deployed project, which is the same gap that let F-01's red pin
  count as green. A test that has not run is a hypothesis.

<a id="g140-a-class-in-the-markup-is-a-claim"></a>

- **A class in the markup is a CLAIM that a rule exists for it — and a class
  whose rule means something ELSE is the same defect wearing a hat.** Fired
  twice in three batches, in one file, and neither instance overflowed anything
  or raised a console error. Both were found by READING a screenshot.

  **Instance one (`0743f07` → fixed in PR #264, live for weeks).** The
  Ctrl/⌘+K drawer wrapped both lookup sections in `.kbd-sec`. That class is a
  HEADING BAR — mono, 10px, uppercase, `display: flex` — built for the
  one-word labels ("Bookmarks", "Recent") that sit ABOVE a list of siblings. So
  the heading, the inputs and the results became three flex items in a ROW,
  every result rendered in uppercase mono, and the ~340px drawer scrolled
  sideways. **A container class is a contract about what it holds, not just
  how it looks.**

  **Instance two (T2 → fixed in T5, 2026-09-21).** The term popover invented
  `.modal-head` and `.modal-x` and never wrote a rule for either. With no rule
  at all, the heading and the close button stacked as two unstyled block
  elements — in the popover, and then in the manual-copy failover that reused
  them. **A class with nothing behind it looks like a styling choice, not a
  missing one**, which is exactly why it survives review.

  The same file had already been bitten by `.kb-ins-row`, which carried no CSS
  rule at all for its whole life.

  **Why the tests could not see any of it.** The DOM pins asserted each section
  MOUNTS — and it did, inside a heading bar. A mount check cannot see WHERE
  something mounted (the g138 lesson in a new place). The visual matrix had
  never opened the drawer, and the mock had no fixture for any lookup endpoint,
  so the matrix could only ever have photographed empty boxes. Overflow was 0px
  throughout.

  **A RATCHET now holds it (T6, INV-235)** — and the reason it took three
  instances is that the obvious sweep looks unworkable. It is not: 118 classes
  are used without being defined, and two mechanical derivations (a class
  attribute carrying a template break holds VARIABLE names; a class named in a
  JS selector string is a hook) take that to 33 — a hand-auditable list, not
  noise. **I said it would over-report badly before measuring it. It does not.**

  Three things the audit taught, none of them guessable:

  - **The harnesses select on classes too.** Leaving `test/` out of the hook
    derivation called `agreed` a defect — a marker T4 added and the T4 DOM pin
    asserts against.
  - **A hook comes from the CALL, never the string.** The first draft counted
    any plain quoted word, which is right for `classList.add('foo')` and
    catastrophic here: this app builds its markup in JS, so every `class="a b"`
    IS a quoted string. ~3,500 tokens were harvested, the pin passed its first
    run while checking almost nothing, and its non-vacuity check passed BECAUSE
    of the over-capture. Caught by a bite-check that should have gone red.
  - **Some bare classes are CORRECT and must stay.** `.mh-emp`, `.qa-det-right`
    and `.cn-ob-chip.is-mut` are each the DEFAULT member of a styled set — they
    need the class precisely to be the thing their siblings are distinguished
    from, and a rule for any would restate the base. A sweep that called these
    defects would have you adding empty rules.

  The audit found two real ones: `.mono` (fifteen elements asking for monospace
  with no rule, the token having existed all along) and `.m-vol-note` (a
  `role="alert"` degraded-read warning rendering as plain body text while its
  MUTED sibling was styled).

  Verify: the T6 pin, whose hook extractor is DRIVEN over a synthetic class
  attribute and asserted to harvest nothing from it; the `.kbd-sec` container
  pin (each control NOT inside one, and `.kbd-sec` carrying no control); the
  five `reference-drawer-*` scenarios; and the `manual-copy-*` pair. The net
  that catches the SECOND kind — a rule that means something else — is still a
  shot of the surface, because no derivation can read intent.

  **AMENDED (Cycle 28 F83, 2026-12-16): a rule the other app never loads.**
  The shared reader writes `kb-draft-pill` and `kb-draft-banner` into its
  markup in both apps, and their rules lived in `kb/script_kb.html`, which
  only Team Tools loads — so the handbook app's "Draft" was plain text. The
  rules are in the shared partial now, and a derived net asks of every class
  the shared reader emits: if Team Tools' CSS has a rule for it, does the
  handbook app's? It bit on its first run, on `kb-draft-banner`, before the
  copy was re-synced. Its limit is the T6 ratchet's: any rule that names the
  class counts, so a rule for one context satisfies it (g116's thirty-sixth).
  Verify: INV-570.

<a id="g141-an-async-loader-that-re-renders-a-view"></a>

- **An ASYNC loader that re-renders a view DESTROYS what the user has typed
  into it — and restoring the VALUES is not enough, because focus and the
  caret go with the nodes (T1, 2026-09-21).** The Reference landing rebuilt
  itself with `main.innerHTML = h`, and three manager-only loaders called that
  renderer on completion. A manager who opened Reference and started typing an
  address into the lookup lost it 0.5–3s later — which is the normal way to
  use a mid-call lookup, and the delay is exactly long enough that the rep
  blames their own typing.

  This is g68's sibling, not a restatement of it: g68 is a modal prefilling
  ITSELF asynchronously, this is an unrelated loader wiping a field it has
  nothing to do with. **The renderer simply owned too much.**

  The fix splits the surface: the band that holds the inputs renders ONCE, the
  content blocks rebuild freely, and the band survives **as nodes** rather than
  being re-created and re-filled. Writing the values back would have left the
  rep's caret at the end of a field they were typing in the middle of, and
  focus somewhere else entirely.

  Verify: the T1 input-survival pin, which asserts the address element is
  literally the same object after a re-render, not merely that its value
  matches.

  **AMENDED (cycle 22 Batch 3, 2026-09-23): three more instances, and the
  rule for choosing a fix.**
  - **The Reference DRAWER (K6)** had the landing's bug in its own renderer:
    the tree response rebuilt `#kbd-body` and wiped a payor, item or address
    typed mid-call. It was visible in the matrix shots for a cycle (typed
    inputs, photographed as placeholders). The home re-render now patches only
    the blocks around the lookups; the drawer OPEN still builds fresh, because
    that is the next caller.
  - **Employee Docs (D6)**: release, void and template save or delete each
    re-fetched and rebuilt the whole manager page, wiping a half-written
    review.
  - **Coaching (D7)**: a filter chip, the search box or the reload after
    acknowledging another item wiped the reply the rep was typing.

  **A targeted patch beats a skip-while-dirty guard when the re-render
  carries the result of the user's own action.** Training's Team Training
  guard skips the refresh render while its form is dirty, which is right for a
  background refresh. It is wrong for Employee Docs, where the refresh shows
  the draft the manager just released, so skipping it would hide the action's
  result. There the form is built once and patched around: the dependent
  pickers re-sync their options in place keeping the selection, and a failed
  refresh lands BESIDE the form, never over it. The one action that resets the
  form is the one that consumed it (a successful issue). Where the input is
  small and keyed (a reply per coaching item), holding the draft in state and
  re-rendering it is enough, plus restoring focus and caret.

  Verify: the K6 + K2, D6 and D7 DOM pins. D6's reset is driven through the
  real `edSubmitIssue_`, after a first draft that set the flag by hand passed
  with the reset deleted (a NO BITE, g138).
  **AMENDED (cycle 23 CNUI-04 + CNUI-05, 2026-10-02): two more instances.**
  Saving a manager comment or reply reloaded the whole per-rep stack, wiping a
  reply half-typed on every other card — it now patches the saved card only
  (`cnMgrPatchCard_`, the whole renderer root, g66). A rep's Clarify follow-up
  was closed and lost on any stack re-render — the box (open state, text,
  focus, caret) now rides the existing edit snapshot (`cnClarifySnapshot_` /
  `cnClarifyRestore_`), and a SENT follow-up leaves the box before the
  re-render so it is never put back. Verify: the CNUI-04 and CNUI-05 DOM pins.
  **AMENDED (cycle 23 ADM-10 + KBUI-5, 2026-10-02): two more instances.** An
  offboard reloaded the Team Members panel and wiped an "Add team member" form
  being filled in; the form (values, checked state, open state, `aria-expanded`,
  focus, caret) now rides the re-render, and only a completed ADD asks for an
  empty form (`cnAdminLoadOnboarding_({ resetForm: true })`). Editing or
  deleting a KB comment refreshed the block and wiped a new comment being typed
  below; the draft rides the re-render, and a POSTED comment leaves the box
  before its refresh so it is never put back. Verify: the ADM-10 and KBUI-5 DOM
  drives.
  **AMENDED (cycle 25 F51, 2026-10-14): a repaint that runs while you READ
  counts too.** The handbook's scroll-spy repaints the reader bar at every
  section boundary, and it replaced the bookmark button with `outerHTML`, so a
  keyboard reader on the star lost focus as the page scrolled. The button is now
  patched in place (`kbBookmarkBtnPatch_`), as the feedback buttons beside it
  already were. Verify: the F51 (cycle 25) DOM drive.
  **AMENDED (cycle 25 F37 + F40, 2026-10-14): two more.** A manager's delete reloaded
  the whole per-rep stack and wiped comments half-typed on other cards; it now removes
  its card only (`cnMgrRemoveCard_`, CNUI-04's shape). And History's date groups all
  re-opened on every re-render. A collapsed group is now remembered for the visit
  (`CN_STATE.histCollapsed`). Verify: the F37 + F38 and F40 (cycle 25) DOM drives.

  **AMENDED (cycle 26 F66): the toolbar is a view too.** The handbook's bar
  above a section (`#hb-quizbar`: the sign-off, the note, Listen, a quiz, a
  form) was `bar.innerHTML = …` on every call — and it is called by every load
  answer at boot, by the scroll-spy at every section boundary, and at the end
  of every action its own buttons start. A keyboard reader who pressed Listen
  was on a button that no longer existed: the focus fell to `<body>`, and Stop
  was a Tab from the top of the page away. `hbPaintQuizBar_` now keeps what it
  last drew (`HB_BAR.html`) and rewrites only when that changed; when it does,
  the control the focus was on gets it back BY WHAT IT DOES (`data-hb-bar`:
  sign, note, listen, stop, quiz:<id>, form:<key>) — Stop gives way to Listen,
  a control the new section has not to the bar's first. A press whose button
  was disabled meanwhile (browsers drop the focus from a disabled button) is
  remembered for that one answer (`HB_BAR.pressed`) and never pulls the focus
  back from somewhere the reader has since gone. Opening a quiz was the one
  view that moved no focus at all; it goes to the quiz's heading. Verify: the
  F66 DOM drive, and the pure pin that every button the bar draws carries
  `data-hb-bar`. (jsdom will not blur a disabled button — the drive moves the
  focus to `<body>` through another element; g116's fifteenth direction.)

  **AMENDED (Cycle 28 F78 + F42, 2026-12-14): three reloads after the
  manager's own action.** (1) Team Training reloaded its whole view after a
  quiz save, a quiz delete, an attempts reset or a revoke, and a half-filled
  Assign form — the item, the ticked employees, the due date — was rebuilt
  empty. (2) Saving, deleting or changing the logo of one letterhead card
  re-read the list and rebuilt every card, so a footer typed and not yet saved
  on another card was gone. (3) The adjustment queue's reload after one
  decision un-ticked the requests selected for a bulk decision, and drew a
  fresh, pressable copy of a row whose own decision was still on its way.
  None of these can skip the reload — it carries the action's result — so
  each captures what the action did not touch and puts it back over the fresh
  render: `trainLoadMgr_(painted, {keepAssign: true})`, `edLetterheadsMount_`
  with `edLhTypedCapture_` / `edLhTypedRestore_` (a field is typed-in when
  `value !== defaultValue`), and `adjPaintQueue_` over `ADJ_DECIDING`, by
  request id. Two reloads reset on purpose and must stay bare: the assign's
  own success, and the saved letterhead card, which shows what was saved.
  RULE: a reload after an action is asked "what did this action NOT do?" —
  that part of the screen is the user's and comes back as it was. Verify: the
  pure pin "Cycle 28 F78", the two "Cycle 28 F78 DOM" drives and "Cycle 28 F42
  DOM" (INV-556).

<a id="g142-a-diagnostic-that-names-the-wrong-source"></a>
### g142 — A diagnostic that names the WRONG source is worse than a vague one, because it is actionable and the action is destructive

**Rule:** when a read fails, say which INPUT failed. A message that confidently
names the wrong file gets acted on.

**The incident (operator, 2026-09-22).** The operator's `LocationAcceptance`
tab had its headers in row 2 and no `Name` column. The reader takes headers
from row 1, so no column got a role, every row read as blank, and
`getLocationAcceptance_` returned an empty warehouse registry **with `error`
left empty**. An empty registry makes every `100 miles of <warehouse>` rule
parse as `unknown`, and the rep-facing message for an unknown rule said:

> The eligibility column says "100 miles of Dallas warehouse, 100 miles of San
> Antonio warehouse", which this check cannot read — confirm manually.

Every word of that is about the pricing sheet, and the pricing sheet was
correct. The operator did the only thing the message suggested: they rewrote
those cells to a shorter value (`Local`) that they hoped the app would
understand. It did not — `Local` is also `unknown` — so the symptom did not
move, and the distances and warehouse names were now gone from the sheet.

**Three separate failures stacked, and all three are the same shape.**

1. **The degraded read was silent.** A tab that exists and yields zero
   warehouses and zero cities is a finding, not an empty registry. It now
   states which of three reasons applies (no `Name` column · no rows with a
   name or address · rows present but none classifiable).
2. **Two distinguishable failures shared one message.** "I cannot parse this
   value" and "I parsed a 100-mile rule naming a warehouse I do not have" are
   different problems in different files. The parse now flags the second
   (`noWarehouse`), and the verdict names the warehouses the registry *does*
   hold and says *fix `LocationAcceptance`, not the pricing sheet*.
3. **The diagnostic that had the answer was unreachable.**
   `getOopPricingDiagnostics` reported the registry, the dropped rows and every
   eligibility value grouped by how it parsed — and had **no caller anywhere in
   the client**, so in practice it reached nobody. Per-row drops now render on
   the rep's own panel, and since T8 (the next day) the full report has a home
   at Manage → Admin → System — its DOM pin fails the RPC and drives the
   loader, because a first draft that called the renderer directly stayed green
   with the loader's failure branch deleted.

**The generalisation.** Ask of every failure message: *if the reader believes
this literally and acts on it, what do they change?* If the answer is a file
that might be fine, the message needs the cause, not more hedging. This is
g02's family — a diagnostic that can never be clean — pointed the other way:
one that is always clean about the thing that is actually broken.

**The corollary that keeps the fix honest:** the new warning line must be
ABSENT when the delivery table is clean. A banner that is always there is the
g02 defect again, so the pin drives a clean table and asserts no line at all.

Verify: T7-3 and the T7 DOM pin (both directions — the warnings rendered, and
absent on a clean table), plus INV-238. Bite-checked five ways, including
restoring the silence and restoring the misdirected message.
**Again in deploy readiness (cycle 22 A5, 2026-09-25).** When the automation
health read failed, `getDeployReadiness` got `{}` or `{error}`, and both rows
then blamed the deployment: "No digest has run yet — run
installAutomationTriggers()" and "CDR unreachable/unset". Following either
instruction changes nothing, because the triggers and the CDR store were never
looked at. Both rows now say "Could not check — the automation health read
failed (…). This says nothing about …". Verify: the A5 pin, driven over
`{error}`, `{readFailed}` and no report.
**AMENDED (cycle 23 DRV-1 + QA-1 + DRV-2 + DRV-4, 2026-10-01): a check of the
PERMISSION cannot see the SERVICE.** This domain disables Apps Script's Drive
(M4-FU3). The token still carries `/auth/drive` — the scope is auto-detected
from the code — so the Admin → System Drive line, which only introspected the
token, read **Drive access granted** while every `DriveApp` call threw "disabled
by your domain administrator". Each surface behind it then named the wrong
cause, and each named cause was actionable: QA Sync said *check
`QA_RECORDINGS_FOLDER_ID`* (a correct id), playback said *Recording not found*
(about every recording), the embed scan listed every embed as *deleted/moved or
the deployer lost access*, the folder line's advice was *clear the property*,
and `getOrCreateKbImagesFolder_` treated ANY open failure as a dead folder and
created a replacement, which would re-point the property away from every image
already exported (the reader's fallback reads only the folder the property
names). The fix is the rule above applied to each: `driveAccessStatus_` makes
one side-effect-free call (`DriveApp.getRootFolder().getId()`) and reports
`service` ok / disabled / error; folders are not probed while the service is
off; one message (`DRIVE_DISABLED_MSG`) is used wherever the disabled rule
(`driveDisabledError_`) matches; and the folder is replaced only on Drive's own
"No item with the given ID" (`driveItemGoneError_`). **The question to ask of a
capability check: does it exercise the thing, or only the precondition for it?**
Verify: the cycle-23 DRV-1 / QA-1 / DRV-2 / DRV-4 / DRV-5 drives and the
`admin-system-drivedisabled-*` shots.
**AMENDED (cycle 23 CORE-01 + 4a-FU1, 2026-10-01): a STALE HEARTBEAT has two
causes, and naming only one is the same defect.** A job that fails withholds
or ages its heartbeat (the urgent digest since FU-B6a, the health digest since
F-20, and since CORE-01 the daily brief, where the heartbeat is what makes the
four standalone digests stand down). Every stale line then said "the trigger
may be disabled — re-run installAutomationTriggers()" beside a stamp saying
the job had just RUN and failed, and the `briefConfig` detector said the same.
Following it changes nothing. `DIGEST_ERROR_KEYS` maps each heartbeat to the
key its job stamps; `computeAutomationHealth_` ships `failedAt` when that stamp
lies inside the digest's stale window (`automationFailedWithin_` — an older
failure is NOT offered, because the trigger may have died since), and the
problem line, the System finding and the detail row name the failure instead.
Verify: the 4a-FU1 drive + CORE-01's `briefConfig` assertion.

  **AMENDED (cycle 23 DRV-3, Batch 12).** The article-image surfaces this entry
  lists no longer depend on Drive: pasted and converted images are stored in
  the KbImages tab, and the "Drive is disabled" finding now names only Drive
  embeds and file imports, legacy image links, the embed check and QA. A
  converted image that cannot be stored yet keeps its token and names why
  (the Doc did not open, the store failed, over 1.5 MB) — never "check the
  folder".

  **Seams cycle 24 F3 (2026-10-05):** the trigger dispatcher's own backstop
  stamped an unexpected throw under the raw HANDLER name, which no label map
  knew (the digest showed "checkOpenPunches failed…") and no heartbeat read,
  so the stale line still blamed the trigger. `TRIGGER_HANDLER_JOB_KEYS` maps
  each grouped handler to its job key and whether the job OWNS it; the
  dispatcher stamps the job key and never clears one the job owns (that would
  erase the job's own stamp). Verify: the Seams F3 two-sided net.

  **25post (operator 2026-10-16), the first health email after the cycle-25
  deploy.** Three lines told the operator to re-run `installAutomationTriggers()`
  and none was a missing trigger. (1) The Spanish escalation digest, added to
  `runDailyChecks` by E4, was judged "never ran" from the trigger INSTALL three
  weeks earlier — the deploy landed after that morning's 8am slot, so it had
  never had a chance to run. (2) The diagnostics purge, watched only since E1
  made it always-on, was judged from an AuditLog window that reached back past
  its 30 hours — before the deploy it had never written a row to find. (3) The
  accrual line said "has not run this month" although the job had run in
  October (its reconcile stamp, rewritten on every path, carried September)
  and simply wrote no credit row. **Absence is evidence only from when the
  check started watching, and a check that can see the run says so.**
  `AUTOMATION_WATCH_SINCE` records each digest and each enabled job's first
  watch (seeded with the install time, so shipping it masked nothing); a
  digest's "never ran" counts from the later of the install and its first
  watch, a daily job's "no run on record" waits out its stale window from its
  first watch, and a monthly job first watched this month makes no claim. A
  job table entry can carry `ranAt` — the accrual's is the reconcile stamp — and
  a run this month with no row reads "ran on … but wrote no row this month, so
  its trigger is running", with the remedy (column R, `previewPtoAccruals`).
  Verify: the six 25post pins.
  **AMENDED (cycle 26 F75, 2026-11-13): the intake card reader.** Its files
  come from a CDN and each is checked against a SHA-256, but the rejection
  reason was discarded: a firewall blocking the CDN, a file that failed its
  checksum and a browser that cannot run the reader all read "The card could
  not be read in this browser". Two of the three name the wrong source, and
  the checksum failure — the one event the pinning exists to catch — reached
  nobody. The fetch now tags each failure (`download` / `checksum` / `start`),
  the message follows the kind, and a checksum failure is beaconed with the
  file KEY only (an allowlisted name — never an image, a value or a URL).
  Verify: the F75 pure pin + DOM drive.

  **AMENDED (cycle 26 FR2): a bulk decide's failure named the wrong reason,
  or none.** Approving several requests at once can partly fail — another
  manager decided one, a date fell out of the edit window. The time-off bar
  answered "1 succeeded, 1 failed" and refreshed; the punch-adjustment bar
  answered "1 approved, 1 failed — " followed by the BATCH's `res.error`,
  which is not any one request's reason (and is empty when the batch itself
  succeeded). The per-request reason was in each result all along. Both bars
  now open a notice (`mgrBulkFailDialog_`: one button, stays until read)
  listing each undecided request — who, the date, its own reason — and the
  landed ones still leave the list.

  **AMENDED (cycle 26 FS2): a button that says it is still working.** The
  follow-on was to check the two manager panels FR2 had not reached — Recent
  Activity and the PTO drift card — for a bulk action that answers a partial
  failure with a count. Neither has one: Recent Activity is a read-only list,
  Recent Punches deletes one row and restores its button, and "Credit &
  reconcile" acts on one rep and toasts the server's own reason. What the
  check did find is the same family one step down. The press set the button
  to "Reconciling…" and, on a refusal ("PTO tracking is off…") or a failed
  call, re-enabled it WITHOUT putting its label back — so the card kept a
  live button that said the reconcile was under way. The label and icon are
  restored on both paths.

  **AMENDED (cycle 26 F61): the wrong cause on a failed save.** The dialog
  that shows text "to copy by hand" was written for a blocked clipboard, and
  says so: "This browser blocked the clipboard, so nothing was copied." It
  is also where a call note that did not SAVE is put when it cannot go back
  into the form — and that rep was told about a clipboard. The dialog takes
  the reason from its caller now; the failed save says the note was not
  saved and to log it again.

  **AMENDED (cycle 26 F23): a label that names a setting nobody has.**
  Storage Health's Intake row and CLAUDE.md's storage map both read
  "Optional purge". There is no purge of the Intake spreadsheet — every PPD,
  PMD and PAP submission, and every feedback row written about one, is kept
  until someone deletes it by hand. An operator weighing PHI at rest reads
  "optional" as a switch that is off by choice. Neither place named the
  `IntakeFeedback` tab, whose text may name a patient. The row now reads
  "Kept — no purge exists" and names the tab; the pin holds the label true by
  deriving that no function which opens the store removes a row, so building
  a purge turns it red until the label is changed with it. Verify: the `F23`
  pin.

**AMENDED (26post QA-R1, 2026-11-30): a service that is switched off for the PROJECT is named as that.** The operator's proof met it first: Gmail's web API answered 403 "Gmail API has not been used in project … before or it is disabled" until "Gmail API" was added under Services in the editor. Left as it came, that refusal reads like a permissions problem with the mailbox, and the natural response is to look at the account. `qaUploadGmailRefusal_` gives it its own sentence — the API is not switched on for this Apps Script project, add "Gmail API" under Services — and `qaUploadStorePart_` marks a 401 or 403 `fatal`, so the page ends its run on the first one instead of reading and sending every remaining recording into the same answer; the rows it never reached say why. Pin: "a mailbox that refuses says what to fix" + the DOM drive of a fatal refusal.

**AMENDED (Cycle 28 F50, 2026-12-15): a remedy that does not work is a wrong source with a to-do attached.** When a dropped-in recording's mailbox piece is missing, playback said the piece "could not be read from the mailbox — a manager can drop the file again", and the operator notes said the same. Dropping the same file in again is answered "already in the queue": `qaUploadBegin`'s duplicate check keys on the file's name and size, and the row is still there. The message was acted on, did nothing, and left the manager with a second message that contradicted the first. Both "cannot be played" answers now end with one sentence, `QA_AUDIO_REPLACE_NOTE`: the re-drop does not replace it; a manager deletes the recording and then drops the file in, which arrives as a new recording while the old one keeps its review. The upload's own "drop the file again to finish it" messages are about an UNFINISHED upload, which does resume, and were left. Before writing "do X" into an error, do X. Verify: the pure pin "Cycle 28 F50 (driven)", which drives the named route — the same file refused on a live row, accepted after the delete (INV-461). **Since 28post X5 the named route is "Put the audio back…" on the open recording**, and the same pin drives that one: the server takes the file there, and the button carries the name the message uses (INV-631).

<a id="g143-a-leading-underscore-is-not-private"></a>

- **A LEADING underscore is not private — `google.script.run` reaches every
  top-level function whose name does not END in `_`, in EVERY file clasp
  pushes, `Tests.js` and `DevTools.js` included (cycle 22 S1 + X2,
  2026-09-23).** The web app executes as the deployer, so a reachable
  function runs with the owner's access to every store. Two blind spots
  combined. First, the suite's helpers were named `_clearTestState`,
  `_clearPunchesForDay`, `_appendTestPunch`, which LOOKS private and is not:
  Apps Script hides only a TRAILING underscore. Second, every gate net read the
  server through `serverSource()`, which is built from `filePushOrder`, and
  that list omits `Tests.js` and `DevTools.js`. The pushed set is the whole
  directory; `filePushOrder` sets load ORDER, not membership. So the whole
  editor suite (runners, setup/cleanup, 337 `test_*` functions, and
  positional-delete helpers over live payroll tabs) was callable by any
  signed-in rep from the browser console. RULES: (1) every public function in
  every pushed `.js` file carries a gate token in its OWN body, or is a named,
  reasoned `ALLOW` / `DELEGATE` entry whose callee gates; (2) in `Tests.js`
  the gate is `_assertSuiteCaller_()` as the FIRST statement. That is an owner
  check, `Session.getActiveUser()` equal to `Session.getEffectiveUser()`, and
  it reads Session directly, so `_TEST_OVERRIDE_EMAIL` cannot satisfy it (g23);
  (3) `runSingleTest` resolves `test_…` names only, never an arbitrary global.
  Fires when you add a top-level function to any file in `web-app/`, name a
  helper with a leading underscore, or trust a gate net that reads
  `serverSource()`. Verify: the PUBLIC-GATE pins (a directory scan that
  refuses a `.claspignore` it cannot honour, plus the owner-predicate pin),
  bite-checked.
  **AMENDED (cycle 23 RES-1, 2026-10-02): a GET that WRITES is reachable by
  everything that fetches a link.** The Dept Request email's resolve link
  resolved the request on load, so a mail scanner's preview, or the sender
  opening their own sent copy, closed it as a timed department response. The
  page is read-only now and offers a button; the write moved to a public,
  token-gated `confirmDeptRequestResolve` (a named PUBLIC-GATE exemption — the
  token is the credential, an unidentifiable caller is refused), and the
  sender's own click is recorded as `self`, untimed. RULE: a link in an email is
  a GET anyone's software may follow; it may show state, never change it.
  Verify: the RES-1 pins (the page writes nothing; the button's token is
  shape-checked and script-safe; `self` for the sender).
  **AMENDED (cycle 25 F55): the link reaches more than the sender and the
  department.** The CC mailbox, every MAIL_BCC_ALL address and anyone a copy is
  forwarded to holds the same button, and their click was recorded as a timed
  department response. `drEmailClickVia_` now places the clicker: the sender is
  `self`; an address the email went TO, or a roster member of a receiving
  department (column N), is the department (`email`); a roster member outside
  it, or a CC/BCC-all address, is `copy` — untimed and counted manual, like
  `self`. Someone the app cannot place stays `email`: the departments' own
  staff are mostly not on this roster, and refusing them would untime every
  real response. Verify: the F55 drive.

  **AMENDED (cycle 23 CORE-06, 2026-10-02):** DevTools.js gained two editor
  entry points (`devScrubRosterForMe`, `devShowConfig`) — the documented
  `devScrubRoster_('…')` could not be run, because the editor's Run button
  hides `_` functions and passes no arguments. Being public, each is gated
  owner-first by `_assertSuiteCaller_`, and the PUBLIC-GATE pin holds
  DevTools.js to the Tests.js rule (the owner check is the first statement).

  **AMENDED (cycle 26 F73): the second project.** The PUBLIC-GATE net reads
  `web-app/`'s directory. `handbook-app/` is a second deployed project whose
  audience is the whole domain, and its public functions were held only by
  pins that each named a handful. A helper added to `People.js` without a
  trailing underscore would have been callable by every domain user with
  lint, the syntax check and every pin green. The same derived net now runs
  over every pushed file of `handbook-app/`: a public function gates with
  `getEmployeeInfo_` or one of the four helpers that begin with it
  (`hbAdminCall_`, `hbAuthorCall_`, `hbSavedCall_`, and the owner check
  `hbOwnerCall_`), or is a named delegate whose callee in the generated
  `kb_shared.js` gates, or is one of four named exceptions — the two page
  entries and two stubs that return a constant refusal and may read no
  store. The lists only shrink. Verify: the `F73` PUBLIC-GATE pin.

<a id="g144-a-string-written-to-a-cell-is-parsed"></a>

- **A string written to a cell is parsed AS IF TYPED: `=…`, and `+`/`-`/`@`
  before anything that is not a number, becomes a live formula, and the
  failure is silent (cycle 22 S2, 2026-09-23).** `setValue`, `setValues` and
  `appendRow` do not store text; they store what a person typing that text
  would have produced. A callback note starting `- call back after 3` came
  back as `#ERROR!`. A time-off note typed as `=HYPERLINK(…)` became a live
  link in the payroll sheet. Any rep-typed field was a formula an operator
  would later open. RULES: (1) every server write goes through the boundary:
  `sheetSafe_` / `sheetSafeRow_` / `sheetSafeRows_` add a leading apostrophe,
  which Sheets treats as a literal marker and does not keep in the value;
  (2) a plain-text (`@`) cell is the ONE exception, because it takes input
  literally and would keep the apostrophe. Those writers re-assert `@` and
  then write raw through `sheetText_` / `sheetTextRows_` /
  `appendRowsTextSafe_`; (3) the boundary is BLANKET rather than per-field,
  because judging "which text is user-supplied" was the failure mode (see the
  design decision); (4) the CLIENT twin is `tsvCell_`: "Copy table" hands the
  same text to a manager's clipboard, and a Sheets PASTE parses it the same
  way; (5) S2 closes the door, not the room. Formulas already stored before
  it shipped are found by Admin → System → Stored formulas
  (`adminScanStoredFormulas`, read-only), and each hit is fixed by hand.
  Fires when you add a sheet write, a TSV/CSV export, or a plain-text column.
  Verify: the SHEET-SAFE rule in `npm run lint:server` (Tests.js exempt:
  fixtures write raw by design), the S2 pins, the F2 mirror pin (`tsvCell_`
  driven against `sheetSafe_` over one grid) and the F3 scan pins.
  **AMENDED (cycle 23 HR-1 + CN-7, 2026-10-02): COERCION is the other half of
  "parsed as if typed".** The neutraliser stops a formula, but a value that reads
  as a number or a date is still converted on write: an Employee Doc titled
  "3/4" was stored as a Date, so the content hash recomputed from the cell never
  matched and the doc could not be signed — it verified as TAMPERED; a callback
  "0123…" lost its zero; "12/5" in a note became a Date. The free-text columns
  of notes (`CN_TEXT_IDX`), Employee Docs (`EMPDOC_TEXT_IDX`) and coaching
  (`COACH_TEXT_IDX`) are now '@' cells, written through `appendRowsTextSafe_` /
  `setNumberFormat('@')` + `sheetText_`. Rows written before the fix keep what
  Sheets made of them (a note re-formats on its next edit). Verify: the
  HR-1 + CN-7 pin, the S2 writer lists, and the editor suite's
  `cn_textColumnsKeepTheirText` round trip.
  **AMENDED (cycle 25 F6 + F49, 2026-10-14): a '@' column must stay '@' wherever
  the row is COPIED to.** The cold archive (`archiveSheetRowsOlderThan_`) and the
  manager's call-notes export wrote the note text sheet-safe into ordinary
  cells, so the archived callback lost its zero again and "3/4" became a Date in
  the copy; both now format the text columns '@' and write them raw (the mover
  takes `opts.textIdx`). The intake account backup row's typed DOB was stored
  the same way ("3/4/28" → 2028-03-04) and is now a '@' cell
  (`INTAKE_ACCT_TEXT_IDX`). Verify: the F6 and F49 (cycle 25) pins.

  **AMENDED (cycle 26 F44): three more free-text cells.** A document
  template's Name and Body and a quiz's Title went through `sheetSafe_` into
  plain cells — safe from formulas, but a template named "3/4" or a quiz
  titled "10-12" was stored as a date and read back as one. They are '@'
  cells now (`EMPDOC_TPL_TEXT_IDX`, `TRAIN_QUIZ_TEXT_IDX`), written by
  `appendRowsTextSafe_` / a re-asserted format on edit, and S2's named list
  of raw-text writers gained `saveEmpDocTemplate` and `saveQuiz`.

  **AMENDED (cycle 26 F43): the apostrophe `sheetSafe_` cannot fix.** Text
  that itself begins with an apostrophe (`'Bud' Smith called`, `'til
  Friday`) written to a non-'@' cell reads back without it: Sheets takes a
  leading apostrophe as its literal-text marker. The scan's sketch was one
  line — prefix another apostrophe. It was written, and reverted: a pin and
  two callers showed why it is wrong. `sheetSafe_` is applied MORE THAN ONCE
  to some values (a row helper over cells already made safe), and it must
  leave `'=already literal` alone — with the extra rule, a second pass turns
  `'=x` into `''=x` and a literal apostrophe is stored in front of every
  neutralised formula. And the handbook app prefixes an apostrophe by hand
  to force a search term to text, then passes the row through
  `sheetSafeRow_`. A string cannot say whether its apostrophe is a marker or
  the author's. The loss (one leading character, in the few free-text
  columns that are not '@' cells) is LEFT; the fix, if wanted, is to make
  the column an '@' cell, as the note, document and coaching text already
  are.

  **AMENDED (Cycle 28 F38, 2026-12-11): the reason was a text cell only at its
  last stop.** 26post P1 made Timesheet column K an '@' cell
  (`adpSetAdjReason_`), but the reason reaches K from the request queue, where
  `submitPunchAdjustRequests` wrote it with `appendRow` into an ordinary cell
  — so "12/5" or "8:05" was a Date before a manager ever saw it — and leaves K
  for the archive through the shared mover, which was given no text columns
  for the Timesheet tier. `PAR_TEXT_IDX` and `ADP_TEXT_IDX` name the two
  columns once; the queue appends through `appendRowsTextSafe_`, and the
  archive passes `textIdx` when the live tab has column K
  (`timesheetArchiveTextIdx_`). A reason converted before this is not repaired
  (FO-28-9). RULE: a free-text value is an '@' cell at EVERY tab it passes
  through — follow the value from where it is typed to where it is archived.
  Verify: the pure pin "Cycle 28 F38" (INV-507, INV-153).

<a id="g145-a-positional-write-at-getlastrow-1"></a>

- **A positional write at `getLastRow() + 1` THROWS once the tab outgrows its
  grid — `appendRow` would have extended it, `getRange` does not (cycle 22 C1
  + follow-on F4, 2026-09-23).** A new tab has a 1000-row grid. The
  call-notes/Timesheet archive mover wrote its block at `getLastRow() + 1` and
  grew only the COLUMNS. The first run with 1000+ eligible rows therefore
  threw before any write, and the per-rep catch skipped that rep every night
  while the audit row just read smaller. The Spanish auto-assign claim batch
  had the same shape, and would have failed every run, button and hourly
  trigger alike, once `SpanishClaims` passed 1000 rows. The mirror hazard
  sits on the delete side: Sheets refuses to delete EVERY non-frozen row, so
  a purge that empties a tab threw on its LAST delete, after N-1 PHI rows
  were already gone (C5; `purgeSheetRowsOlderThan_` now keeps a spare row).
  RULE: a multi-row append goes through `appendRowsSafe_` (or
  `appendRowsTextSafe_` for `@` columns), which grows the grid first, writes
  once and expects the caller to hold the ScriptLock. A hand-rolled mover
  grows ROWS as well as columns before its write. Fires when you write a
  block at the next free row, or delete rows in bulk. Verify: the F4 pins
  (driven against a full grid that throws past its edge, plus a DERIVED net:
  every server function that writes at `getLastRow() + 1` calls
  `insertRowsAfter(` before its `setValues(`), the C1 pin's small-grid fake,
  and the C5 spare-row pin.

  **AMENDED (cycle 23 TC-01 + ADM-05, 2026-10-01): a NEW or CLEARED sheet is
  the same fixed grid.** `SpreadsheetApp.create()` returns a 1000-row sheet,
  and the payroll export wrote its punch rows with
  `getRange(3, 1, matched.length, 9)` — so a period past ~998 rows threw, the
  automated run told the operator to "export manually", and the manual run
  threw the same way. It now goes through `appendRowsSafe_`. The data-table
  import was worse: it `clear()`ed the live lookup tab and THEN wrote a block
  sized to the CSV (limits 5000×60 against a 1000×26 tab), so the throw left
  InsurancePayors / OopPricing / LocationAcceptance EMPTY. It now refuses an
  over-long cell before the dry-run return, grows rows AND columns
  (`kbEnsureGrid_`) before the clear, and puts the previous table back if the
  write still fails. The F4 derived net cannot see either — neither writes at
  `getLastRow() + 1` — which is why both have their own drive. Verify: the
  TC-01 drive + wiring and the ADM-05 drive (grow, restore, unrestorable,
  first import, over-long cell) + wiring, bite-checked four ways.
  **AMENDED (cycle 23 QA-3 + 4a-FU2, 2026-10-01): the hand-written sibling.**
  The QA review purge had its own bottom-up `deleteRow` loop with no spare row,
  so a full grid whose every row had expired threw on its last delete — after
  which the purge's audit row was never written and every later run threw on
  the survivor. It now rides the shared `purgeSheetRowsOlderThan_`, which takes
  an optional `msOf` cell reader (the default date-string reader would have read
  a `0` ms cell as a year-2000 date and deleted it) and, since 4a-FU2, deletes
  descending CONTIGUOUS runs with one `deleteRows` each (`contiguousRowRunsDesc_`)
  instead of one call per row under the global lock. Verify: the QA-3 and 4a-FU2
  drives + C5's fake grid, which now refuses per `deleteRows` call.

  **AMENDED (cycle 26 F40 + F37): clear-then-write with nothing to put back,
  and a failure reported about the wrong step.** The manual import's three
  tabs — `ManualImages`, `ManualQuizzes`, `ManualFiles` — were each rewritten
  by `clearContent()` on the old rows and then a write. ADM-05 gave the
  data-table import a restore for exactly this; these had none, so a write
  that failed left the handbook with no images, quizzes or forms until the
  next successful import. `sheetReplaceBody_` (10_core.js) replaces a tab's
  data rows in ONE `setValues` that covers the old extent — the new rows,
  and blanks over whatever the tab held past them — so the tab goes from the
  old table to the new one in a single step or stays the old one. The header
  is written after the rows. The other half is `kbImportDataTable`: once the
  table write had succeeded, the standing-note write and the audit row ran
  inside the same `try`, so a throw in either answered "Import failed" over
  a live table that had just been replaced. Each is its own step now,
  reported on the answer (`noteWarning` / `noteSaved: false`,
  `auditWarning`), and the answer says `imported`. Verify: the two F40 pins
  (the helper driven, and an import whose image write fails over an existing
  tab) and the F37 pin.

  **AMENDED (Cycle 28 F7, 2026-12-16 — FO-26-72): the data-table import
  cleared first, and put back by hand.** `kbImportDataTable` cleared the
  tab, then wrote the new header and rows, and on a throw wrote back a copy
  of the old table it had captured — two more writes that fail for the same
  reasons the first did (quota, a killed execution, the 1000-row grid before
  `kbEnsureGrid_`). A killed run left an empty tab and no copy anywhere. It
  now writes through `sheetReplaceBody_`, which gained a `header` argument:
  the header and rows go in ONE setValues over the old ones, with the rows
  and columns past the new table blanked in the same call, and `textIdx`
  null formats every column '@' in one `setNumberFormat` first. Nothing is
  cleared, so a write that throws leaves the previous table in place, and
  the error says so — only when there was a previous table. The frozen
  header row is set after, in a catch of its own, and is not reported as a
  failed import (cycle 26 F37's rule). `kbEnsureGrid_` went with the clear.
  Verify: the ADM-05 + F7 driven pin (a 1,200-row import over a 1000-row
  grid, and a failing write that leaves the old rows), the "Cycle 28 F7"
  wiring pin and DT-3 (INV-574).

<a id="g146-a-failure-message-that-echoes-typed-input"></a>

- **A failure message that echoes what the rep TYPED must not ride the error
  beacon — `errorStateHtml_` reports its message to ClientErrors, a shared
  tab (cycle 22 S3, 2026-09-23).** The Call Notes search error state showed
  "No results for <query>" and beaconed the same string. The query is a
  patient name or TRX number more often than not, so every failed search
  wrote PHI into a PHI-free diagnostics tab that every admin reads. RULE:
  `errorStateHtml_(msg, beaconMsg)`. When `msg` carries rep input, pass a
  `beaconMsg` that does not. The rep still sees what they typed; the beacon
  gets the shape of the failure only. The ClientErrors / AuditLog rows
  written before the fix may still hold typed queries, and redacting them is
  an optional operator task. Fires when an error state interpolates anything
  the rep typed. Verify: the S3 pins (the override is what reaches the
  beacon, the markup escapes once, and a derived scan of every partial finds
  every interpolating call site passing a beacon-safe message).

  **AMENDED (cycle 23 KBUI-2, 2026-10-02): a SERVER message that QUOTES the
  input is the same leak.** The eligibility check's partial-geocode error says
  where "the closest place found was" — the typed address, read back — and the
  panel rendered it through `errorStateHtml_`, which beaconed it verbatim. The
  three eligibility render paths now pass a fixed beacon line
  (`OOP_ELIG_BEACON`); the rep still reads the server's message (g128). Ask of
  every error a surface beacons: could the SERVER have echoed what was typed?
  Verify: the KBUI-2 DOM drive.

<a id="g147-a-repaint-cache-keyed-per-host-dies"></a>

- **A repaint cache keyed per HOST dies with the host: a rebuilt host
  forgets it, and a response for a host no longer mounted is dropped (cycle 22
  K2, 2026-09-23).** The Reference lookups keep the last result each panel
  PAINTED (`KB_OOP.last` / `KB_INS.last`, keyed `''` for the landing and `-d`
  for the drawer), so the payor panel and the item panel can cross-reference
  each other whichever the rep searches first. The cache is a repaint aid, not
  a result cache, but it outlived every rebuild. So when the drawer was reopened
  for the NEXT caller, that caller's first payor lookup repainted the item panel
  from the PREVIOUS caller's verdicts, under two empty inputs. The matrix
  photographed exactly that for a cycle: empty inputs over full results. The
  seq token (INV-156) did not help, because it orders keystrokes; it cannot
  tell that the panel a response was meant for no longer exists. RULES: (1) a
  host built FRESH clears its own repaint cache (`kbLookupsForget_(suffix)`, on
  the drawer open and the landing band's first render); (2) a response lands
  only in the results node it was requested for, checked by node identity
  (`kbLookupHostLive_(host)` is `host.isConnected`). A rebuilt panel is a
  different node, so a late answer for the last caller paints nothing. Fires
  when you cache anything per host or panel, or paint an async response by
  looking its target up by id AFTER the wait. Verify: the K6 + K2 DOM pin (a
  fresh open forgets both caches, and a late payor answer paints nothing) and
  the `reference-drawer-xref-light-wide` shot, which now shows its typed inputs
  above its results.
  **AMENDED (cycle 23 KB2-9, 2026-10-02): an editor is a host too.** A file
  dropped into the KB editor is read, then converted on the server; when either
  was slow and the admin had opened another item meanwhile, the result landed
  in THAT editor, and Save overwrote the other article. `kbIngestFile_` now
  captures the editor (`KB_EDIT`) it was dropped into, and the read's handlers
  and the RPC's both drop a result for any other. Verify: the KB2-9 DOM drive (a
  late read and a late conversion).
  **AMENDED (cycle 26 F20, 2026-11-13): a sequence counter kept ON the host
  dies with it too.** The intake card reader guarded a read in flight with
  `host._seq` — a property of `#intk-card-read`. Clear, a saved draft, a send
  and a language switch all re-render the form, which replaces that node; the
  read went on checking the detached node, whose counter never moved again, and
  then painted through a lookup by id. So the read finished over the PREVIOUS
  patient's images and offered their payer and member ID, with a working "Use
  as primary insurance", on the next patient's blank form. PMD and PAP also
  share the ids `intk-card-read` and `intk-gallery`, so a PMD read finishing
  after a switch to PAP painted there. RULES: the sequence is state
  (`INTAKE_CARD_SEQ[form]`), bumped by a new read, a change to the images and
  every subject change; every paint looks the host up AGAIN through
  `intakeCardHost_(form)`, which answers only while that form's drop zone is on
  screen. Verify: the F20 DOM drive (Clear mid-read; PMD → PAP mid-read; an
  undisturbed read still lands).

  **AMENDED (cycle 26 F45): two "current sections".** The handbook reader has
  the section OPENED (`HB.currentId` — set by an open, kept while the reader
  scrolls) and the section IN VIEW (the scroll-spy's). The bar above the
  reader is painted for the one in view; twelve other callers repainted it
  with `hbPaintQuizBar_(HB.currentId)`. Open 3.1, scroll to 3.4, press "I've
  read this": 3.4 is signed, and the answer repaints the bar for 3.1 — an
  unsigned "I've read this" under the reader's hand, reading as "it didn't
  take". A second press signs 3.1, a versioned attestation a manager's table
  counts. Listen read 3.1 from the top; a note saved on 3.4 left "Add a note"
  showing; every boot answer flipped the bar back. The bar's section has ONE
  writer now (`hbMarkCurrent_` sets `HB_BAR.id`) and one reader
  (`hbBarId_()`; `hbRepaintBar_()` for "repaint where it is"). Verify: the F45
  net (the painter is called with nothing else) and the F45 DOM drive.

  **AMENDED (Cycle 28 F3 + FO-28-1, 2026-12-11): an ANSWER belongs to the
  input it was computed for.** The OOP Order checks the delivery area for the
  item at the shipping address and keeps the answer in the composer's state.
  The address field is the Shipping section's — another part of the form — and
  editing it did nothing to the answer: "Inside the delivery area" (or an
  "outside" the rep had confirmed for the first address) stayed on the page
  and was printed in the department's email beside the new address. The answer
  was right when computed; what was missing is that it was FOR something.
  RULES: (1) the answer carries the address it was checked for; (2) the field's
  own `oninput` drops an answer — or a check still on its way — for any other
  address, repainting only the answer's line (the field being typed in is
  never rebuilt, g141), and `onchange` asks again; (3) a reply is kept only if
  the field still holds the address it was asked for; (4) the SERVER compares
  too (`oopAddrKey_`, the page's `cnOopAddrKey_`: case and runs of spaces are
  not another address) and refuses an answer for another address by name —
  the page's drop is a courtesy, the refusal is the rule; (5) since FO-28-1
  (operator 2026-12-11) no answer is a refusal as well: an order from the
  sheet is previewed only with one, and the first Preview press makes the
  check. Bite-checks found the drop's seq bump looked redundant beside (3) —
  it is what keeps a dropped check's FAILURE from painting "could not be
  checked" over the new address; that is driven now. Fires when a computed
  answer sits beside an input a person can still edit. Verify: the "Cycle 28
  F3" and "FO-28-1" pins and DOM drives (INV-544).

  **AMENDED (Cycle 28 F4, 2026-12-16): a signature belongs to the picture
  that was read from it.** `syncOopItemImages` keeps each item picture under
  a content key and records the source cell's signature beside it, so the
  next press skips an item whose signature is unchanged. When the source
  changed and the new picture failed to download, the run kept the OLD key —
  right — beside the NEW signature — wrong: every later press saw an
  unchanged signature and said "kept (unchanged)", and the new picture was
  never read. The plan now carries `prevSig`, and `oopImageFailRow_` keeps
  the stored key with the signature it was read from (none, when nothing was
  stored), so the next press fetches again; the row says the earlier picture
  is kept. Verify: "Cycle 28 F4 (driven)" (bitten) and the 26post O2 plan
  pin (INV-573).

**AMENDED (Cycle 28 Batch 15 — F59, F57b — 2026-12-17): a submission belongs to the version its page showed.** (1) *A quiz.* A quiz changed while a rep or reader was mid-sitting — an edit, or a re-import in the handbook app — was graded against the NEW questions and answer key, which the person never saw, and the attempt counted toward the three-fail lock. Every rep-facing quiz now ships `version` (`quizVersion_`, a 16-character hash of the questions, options, key and pass mark) and the page sends it back; `submitQuizAttempt` and `hbSubmitQuiz` refuse a mismatch with `QUIZ_CHANGED_REFUSAL` BEFORE the lock, the count check and the per-reader window, record nothing, and the page reopens the current quiz. Past versions are not stored, so refusing is the only honest answer. A page opened before the deploy sends no version and is graded as before. (2) *An intake send.* The email carried the images in the form at the moment of Send, which could differ from those the preview had shown. The preview keeps a copy; `intakeAcctSend_` refuses a send whose images differ (`intakeSameImages_`), and a paste while the preview is open is refused. RULE, extended: a submission carries the version of what was SHOWN, and the server refuses rather than re-interprets one that no longer matches. Verify: "F59 (driven)" (both refusals bitten) and the "F57:" pure test (bitten) (INV-605, INV-608).

<a id="g148-a-lagged-source-s-windows-count-days"></a>

- **A period-to-date window over a LAGGED source counts days of DATA, not
  days of calendar, in the comparison and the projection both (cycle 22 M8,
  2026-09-23).** The CDR Report is never populated same-day, so Month to date
  (the 1st → today) holds d-1 days of calls. `dashboardPrevRange_` compared it
  with days 1..d of last month, handing the prior window a day the current one
  could not have. Every volume delta therefore read about 1/d low, every day.
  The run-rate projection made the same mistake the other way: it divided by d
  elapsed days and under-projected. RULES: (1) the comparison covers the same
  number of days WITH DATA (1..d-1, clamped down into a shorter month; none on
  the 1st, when there is no complete day); (2) the payload says which days hold
  data (`dataThrough`), and anything that divides by elapsed time uses it. The
  endpoint owns the lag, not the client. Still open: the MTD note coverage
  counts today's notes against calls through yesterday. Fires when you compare
  a to-date window with an earlier one, or project one forward, over a source
  that lags. Verify: the `dashboardPrevRange_` pin (1..d-1, the clamp, the 1st,
  a one-day window), the `dashboardPeriodRange_` pin's `dataThrough` and
  projection assertions, and the M2/M8 endpoint pin (both cards project from
  `res.dataThrough`).

  **AMENDED (cycle 23 MET-5, 2026-10-02): and a window read BEFORE its data
  lands is not cached.** M8 assumes yesterday's data is in; before the daily
  import it is not, so the deltas read ~1/d low and the run-rate divides by an
  empty day — and the Dashboard's 6-hour cache pinned those numbers past the
  import. A period-to-date window is now not cached while its newest data day
  is earlier than the previous WORKDAY (`dashboardImportPending_`; the DQE
  reader's meta carries `latestDate`). Verify: the MET-5 grid + the gated put.

  **AMENDED (cycle 23 Batch 11 — the MET-5 follow-up).** Not caching the
  pre-import round stopped it being PINNED; the load itself still compared
  d−2 days of this month with d−1 of last. Before the import, both windows now
  end on the newest DATA day (`dashboardAlignToData_`: `dataThrough` is
  `latestDate`, and `dashboardPrevRange_` is anchored the day after it), and
  the card says "calls through Mon Oct 5 — the latest day is not imported
  yet". With no data day in the window yet there is no denominator and no
  comparison. Verify: the Batch 11 MET-5 drive (the Oct 7 case).
  **AMENDED (cycle 25 F12, 2026-10-14): a day of data is a WORKDAY.** Calls accrue
  on no other day, and a month's first days differ in how many are weekends or a
  holiday. August 2026 opens on a Saturday: on the 4th its data (Aug 1–3) holds
  one workday, while Jul 1–3 held three, so every volume read −67%. The prior window
  now ends on last month's same-numbered workday (`dashWorkdayCount_` over the one
  company calendar), and the run-rate projects over workdays shipped by the server.
  Verify: the rewritten dashboardPrevRange_ pin and the F12 (cycle 25) pin.

  **AMENDED (cycle 26 F35): the lag notice rode the wrong branch.** The
  outbound row's "data through MM-DD" was appended inside the branch that
  draws a placed call. In exactly the lagged case — the day's inbound calls
  imported, its outbound export not yet — nothing was placed as far as the
  tab knew, so no row was drawn: the same page as a rep who placed none, and
  the design decision said the window "says data through …". `mOutboundLag_`
  is now the one rule for the rail row, the Team column and the export: a
  window that starts after the export's newest day has no figure ("—, not in
  yet"), one that only reaches past it keeps its count and names the day,
  and a covered window with no call still draws nothing.

  **AMENDED (cycle 26 Batch PD): a day is not always a whole day.** Three
  figures here divide or compare call COUNTS by days: the Dashboard's "on
  pace" line, its month-to-date deltas on Answered and Missed, and My Stats'
  daily Answered / Missed trend against the team. A rep who worked half a
  day counted as a full one in each. call-data-reporting's handoff gave its
  own rule (days with calls, a marked day as its credit); this app's divisor
  is WORKDAYS — a day off already counts as a zero day — so adopting theirs
  would have moved every rep's pace. The rule here: a marked day the rep
  took a call on comes out of the workday divisor by its uncredited share,
  and nothing else changes. The two repos agree on a marked rep's credited
  days and may differ on an unmarked rep's divisor, as they did before.
  **The check:** before copying another system's formula, find what its
  divisor already is here.

  **AMENDED (cycle 26 DS2, operator 2026-11-19): the Team table's one
  day-based figure.** Batch PD left Team Metrics unadjusted because nothing
  on it was day-based: every column is a count, a rate or a total, and those
  never move for a partial day. The operator asked for the manager's per-rep
  figures to be adjusted too, and the honest form of that is to ADD the
  figure a partial day belongs in rather than bend one that it does not:
  `Ans / day` — answered over the rep's CREDITED days. Here the basis is the
  Department Dashboard's own (the days the rep took a call, a marked day as
  its share), not this app's workday divisor: a table that compares reps
  should not lower a rep's rate for a day of PTO. Under one credited day
  there is no figure — a lone half day would read as double its calls. The
  column exists on a range only; its title gives the divisor.

  **AMENDED (cycle 26 DT1, operator 2026-11-19): the twin for Handled
  (adj.).** Asked whether the adjusted figures should have a per-day form
  too, the operator said "maybe just for Handled (adj.) for now". So a range
  gains `Handled / day`, directly after `Handled (adj.)`: the handled count
  (answered plus connected outbound) over the SAME credited days as
  `Ans / day`. The divisor is deliberately not widened to "days with any
  call": the Outbound Calls read keeps totals per rep, not days, and carrying
  each rep's dates in a cached window is what the 100 KB cap (g157) argues
  against. The cost is stated rather than hidden — a day a rep spent ONLY on
  outbound calls adds its calls and no day, so that rep's figure reads high;
  a rep with outbound calls and no inbound day at all has no figure. A rep
  with nothing adjusted reads their answered figure, as the Handled column
  itself does, and the hover says "no outbound call". Not on the Team rail,
  and the Department card is still not adjusted (the operator, the same day).

<a id="g149-a-stamp-parser-documented-as-differences-only"></a>

- **A timestamp parser documented as "only used for differences" is a claim
  that a later caller cannot see (cycle 22 D1, 2026-09-23).** `coachParseTs_`
  read the coaching stamps (CONFIG.TIMEZONE wall-clock, written by `fmtDate_` +
  `fmtTime_`) as UTC. Its comment said the zone cancelled out because only
  ack − created was ever computed. By the time of the audit five callers
  compared its output with the real clock: the overdue ages, the weekly recap
  window, and the injected business-minute counter, which needs the true
  instant to know which hours were working ones. On an Asia/Kolkata deployment
  every item turned overdue 5.5 hours late. It now parses through
  `Utilities.parseDate` in CONFIG.TIMEZONE; loaded without an Apps Script
  runtime (the Node pins) it keeps the wall-clock-as-UTC reading. RULE: a
  parser returns an INSTANT, read in the zone the writer used. Still open: the
  client twin `coachTsMs_` reads the same stamps as UTC for the board's 30-day
  and quarter windows. Fires when you parse a stored wall-clock stamp, or
  compare a parsed stamp with now. Verify: the D1 pin (an Intl-backed
  `parseDate`: 09:00 IST is 03:30 UTC, an item exactly seven days old on the
  real clock is overdue at 7, and a DST zone resolves through its own offset).
  **AMENDED (cycle 23 COA-2, 2026-10-02): the client twin is fixed.**
  `coachTsMs_` now reads the stamp in CONFIG.TIMEZONE, which `doGet` ships as
  `window.SERVER_STORAGE_TZ`, through the shell's `tzOffsetMinAt_` — the offset
  taken at the stamp's own instant and refined once (a stamp just after a DST
  change lands on the other side of it at the first guess). No zone shipped, or
  one the browser cannot resolve, reads as UTC, the old answer. Verify: the
  COA-2 drive (IST; both sides of a CDT→CST fall-back; no zone).

<a id="g150-a-client-rpc-with-no-mock-fixture"></a>

- **A client RPC with no mock fixture is invisible to the visual matrix, and
  the matrix is not in CI (cycle 22 X1, 2026-09-23).** T8 added
  `getOopPricingDiagnostics` and the panel that calls it without a fixture.
  The mock routes an unknown endpoint to the failure handler and logs it to
  `window.__MISSING__`, so all 16 Admin scenarios reported it missing for a
  cycle and the panel was only ever photographed as "no fixture". Nothing
  failed, because the matrix runs by hand. The guard is a Node net: it derives
  every RPC name from every `google.script.run` chain in every partial, DRIVES
  each through the real mock dispatcher, and holds the missing set to two named
  lists (reads not yet photographed, writes no scenario performs). A new RPC
  without a fixture fails; a listed one that gains a fixture or stops being
  called must leave the list, so the list only shrinks. A fixture must mirror
  the server (INV-185): the diagnostics fixture's header roles are pinned to
  the real resolvers. Fires when you add a `google.script.run` call, or a
  fixture. Verify: the two X1 pins (bite-checked with a removed fixture and a
  renamed RPC).

  **Seams cycle 24 F9 (2026-10-05):** the X1 derivation itself had blind spots
  — it stopped at a `//` comment between two chain links, never read a name
  computed in brackets, and missed a runner stored in a variable, so ten
  client RPCs were photographed as "no fixture" with nothing failing. The
  walker now sees all three shapes (a bracketed ternary yields its branches,
  never its condition). Verify: the Seams F9 pin.

  **AMENDED (cycle 26 FW6): the list of reads owed a fixture is a list of
  views never drawn.** X1's ratchet names the client RPCs that have no
  fixture "because no scenario photographs them yet". Three of them —
  `getTrainingDashboard`, `getQuizzes`, `getQuizAnalytics` — are every read
  the manager's Team Training view makes. With none answered, the view drew
  its error state in the matrix and in the tour walk, and the tab sat on the
  visual-gap list as "the manager half of Training". It has its fixtures
  now, in the server's shape: a pin drives the three real endpoints and
  compares their keys with what the mock answers. The scenario is in CI's
  subset. Verify: the `FW6` pin + `training-team-light-wide`.

<a id="g151-a-health-surface-that-derives-its-own-subset"></a>

- **A health surface that derives its OWN subset of the list the dot counts can
  read clean under a red dot (cycle 22 A2, 2026-09-25).** The shell's health
  dot and the daily failure digest both read `automationProblems_`. The Admin
  System tab, where the dot sends a manager, built its findings from the raw
  report with a hand-written branch per signal, and had none for job
  staleness, open punches or accrual shortfalls. So on any morning the
  open-punch scan found a day, the dot was red and the page it pointed to read
  "Nothing needs attention". The tab now receives the dot's own list
  (`getAutomationHealth` attaches `automationProblems_(report, {items:true})`
  — `{kind, key, text}`, the strings the digest emails being the items' text),
  keeps its richer branches for the kinds it knows (`CN_SYS_CLIENT_KINDS_`),
  and renders every OTHER kind from `CN_SYS_PROBLEM_KINDS_` or a generic line,
  so a kind added later reaches the tab by default. Fires when two surfaces
  report the same health, or you add a problem kind. Verify: the A2 driven pin
  — its fixture must fire every kind DERIVED from the server source, and each
  item must appear among the tab's findings; a kind the client claims must
  have a branch the pin checks.
  **AMENDED (cycle 23 ADM-09 + ADM-07, 2026-10-01): a third reader, and a panel
  that was not a reader at all.** The Overview's deploy-readiness checklist
  checked stores, heartbeats and CDR — never the problem list — so its headline
  read "All clear" under a red dot. `deployReadinessItems_` now adds a `health`
  row from `automation.problems`: warn with a count and the first three lines, ok
  on an empty list, and "Could not check" when the report carries no list (g53).
  And the Reference-lookups diagnostics (missing price columns, an empty delivery
  registry, unreadable eligibility cells and delivery rows) rendered as a panel
  BELOW the findings and never reached "Needs attention"; `cnOopFindings_` turns
  them into storage-area findings (`oop:*`, a failed load `oop:load`) that the
  tab, its badge and the cards all count. Verify: the ADM-09 and ADM-07 pins.

<a id="g152-a-bounded-tail-scans-absence-is-evidence"></a>

- **A bounded tail scan's ABSENCE is evidence only inside the window it read
  (cycle 22 A1, 2026-09-25).** Job liveness read the last `CN_AUDIT_MAX_SCAN`
  AuditLog rows. On a busy log the 1st of the month is out of that window
  within days, so the monthly accrual credit read "has not run this month"
  every day until month end, while a DAILY job that died went silent the
  moment its last row scrolled out (no row = the fresh-deploy posture).
  `auditScanComplete` was computed and never read. Two fixes, one per
  direction: the evidence no longer scrolls — `writeAuditLog_` stamps a
  per-job run ledger (`AUTOMATION_RUN_<action>`, one Script Property per job,
  so no shared read-modify-write — ONE key, `AUTOMATION_RUNS`, under the A8
  user lock since the 2026-11-02 Script Property consolidation) and `automationLastRunMerge_` keeps the newer
  of ledger and tail — and a missing row is weighed against the window
  actually read: the report ships `auditWindow` (a truncated scan names its
  OLDEST row), and `auditWindowCoversMonth_` lets "not run this month" stand
  only when that window reaches back past the 1st. Otherwise the answer is
  UNKNOWN, and the panel row says "cannot confirm". Fires when a check reads a
  bounded tail and treats "not found" as "did not happen". Verify: the A1 pins
  (window cases driven; the ledger stamped by `writeAuditLog_` for automation
  rows only; the merge in both directions).
  **The daily half (follow-ups, 2026-09-25).** A DAILY job with no run on
  record was never flagged — the stale check ages a last run, and there was
  none. The report now ships the oldest row's instant (`auditWindow.startMs`),
  and `auditWindowProvesAbsence_` treats "no run on record" as evidence only
  when the window read reaches back past the job's stale hours; a fresh AuditLog
  or an unparseable oldest row proves nothing. Known gap: a job whose flag was
  switched on moments ago reads "no run on record" until its first run. Verify:
  FU-B6d.
  **AMENDED (cycle 23 SP-3, 2026-10-02): a ROW-COUNT tail drops evidence that a
  TIME span keeps.** The Spanish resolve and claim tabs were read as their last
  1000 rows, so on a busy inbox an old claim or resolve fell out of the tail and
  its thread read as unclaimed or pending again, inside the very window the
  list shows. Both tabs are now read over a TIME span (`SPANISH_STATE_SPAN_DAYS`,
  180): `stampSpanStartRow_` starts after the last row stamped before the
  cutoff, and an unstamped (legacy) row is always kept, since nothing says when
  it happened. Verify: the SP-3 span pin (cutoff, legacy rows, empty tab).
  **AMENDED (cycle 23 CN-1, 2026-10-02): a per-REP read of a TEAM-WIDE tab
  is the same blind spot.** Scheduled-call reminders were read from the last
  2,000 rows of the shared ScheduledCalls tab, so a reminder set weeks ahead
  scrolled out behind everyone else's rows, stopped firing, and stopped counting
  toward the active cap. They are read by CREATION TIME now
  (`SCHED_STATE_SPAN_DAYS`, longer than the furthest a reminder may be set;
  `stampSpanStartRow_` over one CreatedAtMs column read — the Spanish tabs' own
  start rule, ONE function since FO-26-91). Verify: the CN-1 drive.
  **AMENDED (cycle 23 QA-5, 2026-10-02): a LOOKUP bounded by the tail fails
  as "not found".** `qaFindRecordingRow_` read the last 2,000 rows of the QA
  index, so every action on an older recording said "Recording not found.",
  and My Reviews dropped a released review once 2,000 newer recordings were
  indexed. The lookup now reads the tail first, then the rest of the one id
  column; My Reviews picks the caller's shared rows from three narrow column
  reads (`qaMySharedRowIdxs_`). Verify: the QA-5 drive.
  **AMENDED (cycle 23 TC2-9, Batch 14): a coverage GATE is the same blind
  spot.** The payroll export and the accrual read the Timesheet archive only
  when the range started before the live tab's OLDEST row — so one late
  back-filled live row for an old date made the live tab look complete, the
  archive was skipped, and the period read short. The other four timesheet
  readers never read the archive at all. The gate now asks the archive how far
  back IT reaches (`timesheetArchiveReach_`: its newest date, cached, unioned
  with the window's), and all six readers share `timesheetRowsInRange_`.
  Verify: the TC2-9 reader drive (the back-filled-row case).
  **AMENDED (cycle 25 F14): a reader whose WINDOW is narrower than the list's
  is the same blind spot.** The Spanish tab lists 30 days of pending requests,
  but the Dashboard's Needs-you, the scheduled auto-assign and the Dashboard's
  "N pending" card read 7 — so a request a rep claimed and left for eight days
  dropped off their Needs-you (its absence from the 7-day ids read as "not
  pending") while the tab still listed it, and the scheduled run never
  assigned it. Every reader that is not the tab's own select now reads
  `SPANISH_PENDING_WINDOW_DAYS`, which IS the tab's default. RULE: two surfaces
  that say "pending" read the same window. Verify: the F14 drive (the real
  Needs-you block over a 10-day-old claim).
  **AMENDED (cycle 25 F17): the accrual reconcile's own LEDGER was a row-count
  tail.** `readAccrualLedger_` reads the newest 5,000 AuditLog rows for the
  `PtoAccrualCredit` rows, and the reconcile walks only the (rep, month) keys it
  found — so on a busy log a month whose row scrolled out was never re-valued,
  and the "truncated" finding stayed on for good. Each PtoAccrualCredit row now
  also records its month in a per-rep side copy (`PTO_ACCRUAL_LEDGER_<empId>`,
  the cycle-22 A1 run-ledger pattern); the read merges the two (the higher
  hours win), and once the side copy began at or before the window's oldest
  month a cut-short tail is no longer reported. A failed side write drops the
  coverage claim. Verify: the F17 drive. The side copies grow with the roster,
  so Storage Health's Script Properties line names their count and bytes
  (cycle 25 Batch 7 FU3). **Since the Script Property consolidation (operator
  2026-11-02)** the side copy is the ADP sheet's `PtoAccrualLedger` tab, one
  plain-text row per rep. A row that cannot be read is a hole, so it claims no
  coverage and is never overwritten. A legacy per-rep key is read beside the tab
  (the higher figure wins) until the owner's one-time
  `moveLedgersOutOfScriptProperties()` copies it, reads the tab back and deletes
  it; Storage Health names any key still to move.
  **AMENDED (cycle 25 F42 + F43, 2026-10-14): QA reviews and intake volume.** A
  shared QA review's scorecards and comments were read from 4,000-row tails, so an
  old review rendered with no scores and no comments once newer reviews pushed its
  rows out. The one-recording and my-recordings reads now find rows by recording
  (`qaRowsForFiles_`: one read of the id column, then only the runs that match).
  The queue's coverage and Stats read the same way since FO-28-31, by the
  recordings they count. The intake volume
  table read a 4,000-row tail per form and counted a busy tab's oldest months
  short without saying so. It now reads back block by block until it passes the
  window's first month; a tab still inside the window after `INTAKE_VOLUME_SCAN_BLOCKS`
  is named in `truncatedTypes`, and the table says so. Verify: the F42 and F43
  (cycle 25) drives.
  **AMENDED (cycle 25 F33, 2026-10-14): Sent Forms.** `getMySentForms` reads a
  2,000-row tail of FormTokens and keeps 200, and said neither, so a rep's older
  forms vanished and the patient timeline called itself complete. It now ships
  `truncated`; the view says it shows the most recent forms only (and never
  "No fillable forms sent yet" over a cut list), and the timeline names sent
  forms among its truncated sources. Verify: the F33 (cycle 25) drive.

  **AMENDED (cycle 26 F38 + F5): a bounded CHECK's silence is evidence only
  for what it checked.** The lookup compares each matched plan with the same
  plan in the other payor tables, at most `INS_PAYOR_ALSO_MAX` (12) reads per
  search. The loop's condition was the bound itself, so past 12 it simply
  stopped — and a card with no "answer differs" note read as "the tables
  agree". A card the bound stopped short of now carries `alsoUnchecked` and
  says it was not compared; a plan no other table lists is not flagged. The
  row cap is the same shape: rows past `INS_PAYOR_MAX_ROWS` are counted as
  `unread` on the table's coverage, never dropped in silence. Verify: the
  F5 + F38 pin (the bound set to 1, three cards flagged, the one with no twin
  not).

  **AMENDED (cycle 26 F48): cut, then filtered.** The handbook app searches
  with Team Tools' own search, copied, and serves handbook sections only. It
  did that by FILTERING the answer: the search scored every row of the KB tab
  — Team Tools' ordinary Reference articles included — cut the list to its
  twenty best, and the handbook's wrapper then dropped whatever was not a
  handbook section. A query where twenty article hits (an article gives up to
  three) outscored the handbook left the reader nothing, under "Didn't find
  it?", though sections matched; and "nothing found" was computed before the
  filter, so the search signal never counted those searches as zero-result.
  The search now takes `manualOnly` (true only — narrowing, like
  `publishedOnly`) and skips every other row BEFORE it scores, makes a row
  visible to the call router, or cuts; the handbook's wrapper always passes
  it and keeps its filter as a second check. Verify: the F48 pin, driven
  through the handbook's copy with twenty-five better-scoring articles.

  **AMENDED (Cycle 28 F46 + F47, 2026-12-15 — FO-26-90): the QA queue's two
  cuts.** (1) *A cap is a blind spot for a lookup by id.* `getQaQueue` ships
  the newest 200 recordings. A Log card's title, a Coaching chip and a pending
  pick in "Log an audit" each open a recording by its id, and the opener
  looked the id up in the page's copy of that list and returned when it was
  not there — no detail, no toast, no error. The list had no way to say it
  was partial either: "(list capped)" beside a count. The opener now asks the
  server for the one row (`qaGetRecording`: QA-gated, read-only, the queue's
  own item shape) and tells "no such recording" from "could not look it up"
  (g128); an answer that arrives after the reader moved on is dropped (g81).
  The line under the table says which recordings are shown, from the
  payload's numbers. (2) *A row-count tail, unsaid.* The queue, the coverage
  join and "Sample the gaps" read the last 2,000 rows of the tab. Past that,
  a finished review of the current period could be missing from coverage and
  an agent read under target — and the sampler could assign more of that
  agent's calls. The obvious flag, "the tab is longer than the tail", is the
  permanent caution g02 warns about: once a team has 2,000 recordings it is
  true for ever. So the server counts what the cut HID — one narrow read of
  the unread rows, counted for the viewed period and the one before — and the
  coverage table and the sampler speak only when finished reviews (or, for
  the sampler, recordings) of those periods are behind the cut, or the count
  could not be made. Verify: the "Cycle 28 F46" and "Cycle 28 F47"
  pure pins and DOM drives (INV-558, INV-559).
  **AMENDED (28post follow-ons Batch 2, 2026-12-30 — FO-28-30, FO-28-31): where
  the question names its rows, read those rows and there is no cut to announce.**
  The Log joined its entries to the newest 2,000 recordings, so an entry for an
  older call lost its name, its agent and its link; scores came from the newest
  5,000 rows whatever range or recordings were asked about; and the page
  answered both with "Scan capped", a line that would have been permanent on a
  long tab (g02). The Log now looks up the recordings its entries name
  (`qaOlderRecordings_`), its scores are read back to the first day of the range,
  Stats and the coverage table read the scores OF the recordings they count, and
  the exemption ledger is read whole. What is left is a choice, not a cut: Stats
  counts the newest 2,000 recordings and says so, with the date they start.
  Verify: the "FO-28-30" and "FO-28-31" drives (INV-637).

  **AMENDED (Cycle 28 F9, 2026-12-16 — FO-26-69): Reference's three tails,
  said.** The review queue reads the KbFeedback tab's newest rows for its
  out-of-date flags and suggested edits, the most-used block counts helpful
  votes over the same tail, and the content-request list reads the newest
  rows of KbContentRequests. None said so: an older flag or vote past the
  tail did not exist, and an empty queue read "nothing to review".
  `kbStaleFlags_` and `kbFeedbackCounts_` return `cutFrom` — the first row
  read, when rows sat above it — and the endpoints ship it (`feedbackFrom`,
  `cutFrom`). The page's `kbTailCutNote_` says "… from <when> — the newest
  rows of their tab; anything older is not shown." in each section, and
  draws an empty queue or request list as a section with that line rather
  than hide the section. Verify: "Cycle 28 F9 (driven)" (both halves bitten)
  (INV-577).

<a id="g153-clearing-the-roster-email-does-not-reach-the-gate-lists"></a>

- **Clearing the roster email revokes every IN-APP gate, but not the Script
  Property gate lists (cycle 22 S7, 2026-09-25).** `offboardEmployee` cleared
  column A and stopped: the roster `isManager` check failed from then on, but
  `MANAGER_EMAILS` (the trigger gate `assertManagerCaller_` and the daily
  brief's recipient list, PHI included) and `ADMIN_EMAILS` still named the
  person. The drift detector could not see it either, because it matched list
  entries to roster rows BY EMAIL, and offboarding had just removed the email.
  Offboarding now removes the address from both lists (`offboardFromGateLists_`,
  pure core `gateListWithout_`) — except a list's LAST entry, because an empty
  `ADMIN_EMAILS` makes every manager an admin and an empty `MANAGER_EMAILS`
  stops every trigger; that refusal is returned as `keptIn`, audited and named
  in the toast. The address is recorded in `OFFBOARDED_EMAILS`, and
  `managerSourceDrift_` keys on the LIST: a listed address the app recorded as
  offboarded and not back on the roster is drift (still false-positive-free —
  only offboarding writes the record). Re-onboarding does NOT restore list
  membership; that is re-granted by hand. Fires when you remove a person, or
  add a gate that reads a Script Property list. Verify: the S7 driven pin.
  **The trigger INSTALLER is a person too (follow-ups, 2026-09-25).**
  Installable triggers run as the account that installed them, so offboarding
  that manager (the account is then disabled) stops every job at once, and each
  surfaced only as a stale heartbeat, one by one, with nothing naming the cause.
  `installAutomationTriggers` records `{email, at}` in
  `AUTOMATION_TRIGGER_OWNER`, and the `triggerOwner` detector names an
  installer who is on the offboarded record and not back on the roster.
  `QA_MEMBERS` / `SPANISH_INBOX_MEMBERS` need no edit: both gates require a
  roster employee, so an offboarded member has no access. Verify: FU-B6e.
  **AMENDED (cycle 23 FORM-5, 2026-10-02): an address STORED on a record
  outlives the person too.** A form token carries its creator's email, and a
  submission — PHI — was mailed there after the rep was offboarded.
  `formNotifyRoute_` mails the creator only while they are on the live roster
  (`empRosterEmail_`); otherwise MANAGER_EMAILS, with a line saying why.
  Verify: the FORM-5 route grid.
  **AMENDED (cycle 25 F41, 2026-10-14): HR notices.** The document-signed notice
  went to the doc's stored issuer, and the coaching-acknowledged notice to the
  item's creator, even after that person was offboarded or demoted. Both now
  route through `hrNoticeRoute_`: the stored address while it is a manager on the
  live roster; otherwise the rep's current manager, or MANAGER_EMAILS, never the
  departed address, with a line saying why the notice came to them. An unreadable
  roster sends where it always did. Verify: the F41 (cycle 25) drive.

  **AMENDED (cycle 26 F32): the ADMIN_EMAILS half was handed an empty
  roster.** `managerSourceDrift_` clears an offboarded address once it is
  "back on the roster". The MANAGER_EMAILS call passed the roster; the
  ADMIN_EMAILS call passed `[]` (its demotion half does not apply — an admin
  without the manager bit simply has no power), so nobody was ever "back on
  the roster" and a re-onboarded admin was named in the health digest every
  day, with nothing they could do short of editing `OFFBOARDED_EMAILS`. The
  roster now rides along, every row as a manager (`adminDriftRoster_`).
  Verify: the F32 pin.

  **AMENDED (cycle 26 F15): an address stored on a record, in a copy
  email.** A finished document's copy can be emailed "to the managers": the
  document's issuer and the employee's roster manager. The issuer is an
  address stored on the EmpDocs row when the document was issued — F41 had
  rerouted the NOTICES for a departed or demoted issuer, but this path read
  the cell raw, so a signed HR document went to someone who had since left
  the manager role (or the company, where the mailbox still delivers).
  `empDocCopyManagers_` admits an address only if it is a manager on the
  roster TODAY (`rosterManagerEmails_`, the list F41's routing reads); one
  that is not is left out and NAMED on the preview with the reason — never
  rerouted to somebody else, because who receives an HR document is the
  sender's decision. An unreadable roster confirms nobody, and says that.
  The same endpoint took any bytes from any employee with no limit: it now
  caps one person at `EMPDOC_COPY_WINDOW_MAX` copies while the count's
  `EMPDOC_COPY_WINDOW_SECS` lasts (ScriptCache; an unreadable cache does not
  block a send), and the message says the attachment was put together on the
  sender's computer and that the certificate held in the app is the record.
  Verify: the F15 pure pin.

  **AMENDED (seams audit 2026-12-07, INV-478): the installer can be gone, or
  just DIFFERENT.** The triggers run as the account that installed them, while
  the department replies, the Spanish inbox and the dropped-in recordings are
  in the DEPLOYING account's mailbox. Installed from the editor by another
  account, the reply scan read no replies and the audio clean-up found no
  pieces to remove — each a quiet run, nothing failed. `TRIGGER_RUNS_AS_DEPLOYER`
  names the four jobs that read a mailbox (derived by a pin from the trigger
  handlers that reach Gmail), and the `triggerRunsAs` check on Admin → System
  names the two accounts when they differ. Verify: the INV-478 pin.

<a id="g154-a-half-day-has-no-fixed-start"></a>

- **A half day is neither a day off nor a normal day, and it has NO fixed start
  (cycle 22 T5 + the follow-up rework, operator rule 2026-09-25).** The shell's
  day-off check read any approved PTO as a whole day off, so a rep on a half day
  got no reminders at all for the half they worked; Punctuality graded that same
  day against the full shift start, so a morning half day read as half a shift
  late. The first fix assumed a morning half day starts at mid-shift — which is
  also wrong: the operator's rule is that a half day may start and end at ANY
  time, as long as at least half the typical hours are worked
  (`CONFIG.PTO_HOURS_PER_DAY / 2`). So a half day is graded on HOURS WORKED
  (`punctHalfDayVerdict_`, through `calcHours_`): `half` met, `halfshort` under
  (no clock-in at all is 0 hours), `halfopen` not known — no clock-out, an
  unparseable stamp, or a day that is not over yet (never "short" before the day
  has passed, or it is a false entry on "Worth a conversation"). It is never
  start- or lunch-graded, and the previous-range comparison excludes half days
  too, because the PTO overlay is now read over both ranges BEFORE the timesheet
  walk. The reminder ticker (`remindDayPlan_`) assumes no half: no break
  reminders, no inferred clock-out, and the not-clocked-in nudge only once the
  minimum can no longer fit before shift end and nothing has been worked.
  `timeOffDayKind_` is the one reader of the kind ('full' / 'morning' /
  'afternoon'); the minimum ships as `halfDayMinHours` so the client carries no
  literal. Fires when you read approved time off, grade or remind against a
  schedule, or treat PTO as a yes/no. Verify: the T5 (rework) pins, both driven.
  **AMENDED (cycle 23 TC2-3 + TC2-1, 2026-10-02): two more readers.** The
  coverage planner treated an approved half day as a full day OFF; it now counts
  the rep as a TENTATIVE presence across the whole shift (when they work is
  theirs to choose, so no hour is assumed), labelled "Half day — works part of
  the shift", while a morning plus an afternoon half is still a full day off
  (`timeOffKindsCombine_`). And the reminder ticker applied the half-day plan
  from whatever state snapshot it held — in a window left open overnight,
  yesterday's half day (or day off) shaped today's reminders; it now uses a
  snapshot only for the day it describes (`remindStateIsToday_`). Verify: the
  TC2-3 and TC2-1 drives.

<a id="g155-the-first-message-is-not-the-thread"></a>

- **The first message of a thread is not the thread (cycle 22 M5 + follow-up,
  2026-09-25).** Gmail threads same-subject mail, so a caller's repeat 8x8
  voicemails can land in one conversation. The Spanish voicemail fold read only
  the FIRST message: once it was answered or marked resolved, every later
  voicemail in the thread vanished from the pending list. Each voicemail message
  is now a request of its own, resolved only by a member reply AFTER it or a
  manual resolve stamped at or after it (`spanishVmResolution_`; a legacy
  unstamped manual row still resolves all). The card stays one per thread and
  shows the newest pending voicemail with `vmPending` ("2 voicemails"), and
  Expand reads the newest voicemail (`spanishThreadBodyMessage_`), not the
  first message, so the body matches the snippet above it. The scope guard
  still runs on the first message. Whether 8x8 really threads is UNVERIFIED on
  the live inbox; a single-voicemail thread reads exactly as before. Fires when
  you read a mail thread as one request. Verify: the M5 pins and FU-B7b.
  **AMENDED (cycle 23 SP-1, 2026-10-02): the RESOLVE fold had the same
  first-message bias.** M5 made each voicemail its own request, but the manual
  resolve fold kept the FIRST row per thread and `resolveSpanishThread` answered
  "already resolved" whenever any row existed — so a repeat voicemail that
  arrived after a resolve could never be resolved, and stayed pending, counted
  and assignable for the whole window. The fold now keeps the LATEST stamped row
  (a legacy unstamped row still resolves all), "already" means the resolve
  covers the thread's newest message (since FO-26-76: that no request on the
  thread is open, `spanishWalksOpen_`, which says the same and more), and the
  Needs-you list asks the pending ids rather than "a resolve exists". Verify:
  the SP-1 pins (the fold, the endpoint's already-test, the Needs-you wiring).

  **AMENDED (cycle 23 SP-2, operator 2026-10-05): the first REPLY is not the
  end of the thread either.** An email request was resolved for ever by the
  first member reply, and a manual resolve hid the thread for good, so a
  requester's follow-up question never became pending. A thread is now a
  sequence of requests (`spanishEpisodes_`): a requester message opens one, a
  member reply closes it, a click closes what was open at its stamp, and a
  later message from the requester is new work — unclaimed, because the claim
  was on the request that was answered. A courtesy reply is not a request
  (g159). Verify: the SP-2 pins (INV-369/370/371).

  **AMENDED (cycle 25 F13): the LATEST resolve is not every resolve.** SP-1
  made the fold keep the latest manual resolve instead of the first — but
  still only one. Once SP-2 let a thread carry several requests, a thread
  resolved by hand twice read as ONE request from the first message to the
  second click: the first resolve vanished, two requests merged, and the
  first one's time ran to the second click (a voicemail likewise took the
  second clicker's name). The fold keeps every stamp (`all`, oldest first;
  `by`/`ms` stay the latest for the "already" check), and the episode walk
  and the voicemail rule place each at its own time (`spanishManualStamps_`).
  Verify: the F13 drive (fold → episodes, and the voicemail rule).

  **AMENDED (cycle 26 F9 + F11): the first message is not the REQUEST'S email,
  and a resolve asks the walk the list asks.** Two instances on the reply
  side of the same class. (F9) A Dept Request's resolved reply went to the
  thread's first message — "the request email itself". But two requests can
  share one Gmail thread (DR-1: same subject), and then the first message is
  the OTHER request's email: that request's department was told "this request
  was marked resolved". The reply now answers the request's own email —
  `drReplyTargetIdx_`: the newest message the app sent whose body carries the
  request id (its resolve link; a re-send carries the same id). None found is
  `unmatched`: nothing is sent, and the person is told. (F11) The Spanish
  resolve endpoints asked only "is there a manual resolve at least as new as
  the newest message". A card left on screen after a MEMBER answered by email
  has no manual resolve at all, and a thank-you is "newer mail" — so the stale
  click wrote a resolve row and sent a second "this request was resolved"
  reply on a thread with nothing open. Both endpoints now also ask the walk
  the pending list asks (`spanishWalksOpen_` over `spanishThreadWalks_`, read
  before the lock, judged inside it): no open request is "already". A
  voicemail thread is judged under BOTH walks the list can show it by, and
  open under either is open — the rule refuses a resolve, so it errs toward
  allowing one (a card the list shows must stay clearable).
  Verify: the DR1 reply pin + the F9 grid; the F11 drive through both
  endpoints.

  **AMENDED (Cycle 28 F22 + F24, 2026-12-12): the card is not the thread
  either.** The page sent a thread id and the resolve stamped "now" over
  everything open on it. A card painted at 9:00 and pressed at 9:40 closed the
  second voicemail — or the requester's follow-up — that arrived at 9:20,
  which nobody had read. Each pending card now carries `shownMs`, the time of
  the newest request it shows; Mark resolved sends it back, Resolve selected a
  map of them, and the server refuses (`SPANISH_STALE_CARD_MSG`, `stale:
  true`) when EVERY walk the list could have shown the thread by holds a
  request newer than that — every, not any, for F11's reason: the rule
  refuses, so it errs toward allowing. The token is a TIME, not a message id:
  a voicemail card and an email card are built by different walks and a time
  compares across both. A hang-up the duration gate hides is not "newer" — no
  refresh would ever show it, and the card could never be cleared. Nothing is
  written and no reply goes out; the page keeps the card and the typed note
  and reads the list again — the pending list is a live read, never cached, so
  the re-read shows the new request. A tab from before the deploy sends no
  token and resolves as before. The mirror case (F24): a claim, or a manager's
  assignment, of a request already resolved wrote a claim row and sent an
  assignment email for work that no longer existed. Both now ask the resolve's
  own open-request rule before the lock and answer `gone` — which is not
  `failed`: nothing went wrong, the card was stale, so the page removes it and
  says so as a caution. Fires when an action from a card names a thread.
  Verify: the four "Cycle 28 F22" and two "Cycle 28 F24" pure pins and their
  DOM drives (INV-548, INV-370, INV-463).

  **AMENDED (Cycle 28 F28, 2026-12-16 — FO-26-89): the fold's `seen` set is
  what the walk read.** The voicemail fold skips a voicemail whose thread the
  email walk has already accounted for. The stats card handed it every thread
  the walk read; the pending list handed it the PENDING threads only, so a
  voicemail on a thread the walk had read and found resolved was counted
  again as pending. `spanishPendingCore_` builds `seen` from every thread.
  Verify: the derived "Cycle 28 F28" net — every call to `spanishVmFold_`
  gets a `seen` built from the walked threads (bitten) (INV-582).

<a id="g156-read-a-word-or-a-number-by-token"></a>

- **Read an operator's word or a rep's number by TOKEN, never by character
  (cycle 22 I2 + I3, 2026-09-25).** Two intake reads went wrong the same way.
  The seat-type cell was tested for letters, so "Captain's" matched both seat
  kinds (see g41 for the word read). The weight answer had every non-digit
  stripped, so "250 lbs (was 265)" read as 250265 lbs and failed every capacity
  check, and "about two-fifty" read as nothing at all with no one told.
  `intakeParseWeight_` now takes the FIRST number (a thousands comma tolerated)
  and reports `unreadable` when the answer has no number; the explain factors
  and, since the follow-ups, the recommendation screen itself say that NO
  weight-capacity check ran (`intakeWeightWarnHtml_`). Fires when you parse free
  text an engine then acts on. Verify: the I2/I3 pins and FU-B8b.

  **AMENDED (cycle 23 INT-1 + INT2-1 + INT2-2, 2026-10-02): three more, on the
  server.** Any non-empty Q43 text was a neuro diagnosis, so a chip reading
  "Not sure" switched on the solid-seat and Group-3 rules; Q43 is now read entry
  by entry, and a leading negation or an uncertainty token anywhere is not a
  diagnosis (`intakeNeuroEntryIsDx_`, the client chip guard its pinned twin).
  "Not solid" read as SOLID (the engine dropped the word it did not know and
  kept the one it did); a negation now cancels the seat word after it. And a
  weight was the first number whatever its unit — "120 kg" read as 120 lbs,
  "5'6", 250" as 5 lbs; it is now read BY UNIT, heights are not weights, and
  several bare numbers are UNREADABLE rather than a guess. Verify: the
  INT-1 / INT2-1 / INT2-2 drive (server and client grids, the engine, the
  explain row).

  **AMENDED (28post Batch C, 2026-12-29): a name found inside another word.** The
  card reader looks for insurers with the spaces taken out, because a photo often
  drops them. With a longer list, "Medi-Cal" was found in the word MEDICAL that
  every Medicare card prints, so Medicare cards were offered as Medi-Cal. That
  name is off the list; short names (Medica, UMR, HAP) count only as whole words;
  and a name that is also a surname (Molina, Kaiser) does not count on a line that
  is only a person's name. Before adding an insurer, run `test/cards/bench.mjs`.

  **AMENDED (cycle 23 Batch 11, operator 2026-10-05).** A number read by its
  unit can still be no patient's weight: "12" meant as 120, an "18 st" read as
  pounds. A reading under `INTAKE_WEIGHT_MIN_LBS` (20 — nothing in the catalog
  is pediatric) or over `INTAKE_WEIGHT_MAX_LBS` (1000), checked AFTER the kg
  conversion, is UNREADABLE and names itself ("reads as 12 lbs, outside
  20–1000 lbs") on the explain row and the recommendation screen; it never
  reaches the capacity filter. Verify: the Batch 11 weight drive.

  **AMENDED (cycle 26 F7): a word found inside a value is not the value.**
  The payor tone map (K11, cycle 22) reads words, not substrings — and still
  toned on a word's PRESENCE. "Cannot be accepted" carries "accepted" and no
  negation the list knew, so it was green; "Accepted except HI" was green;
  "No auth required" opens with "No", so it was red. A colour on a compliance
  field is read as the answer. Now: green only when the WHOLE value is an
  accept (`INS_IS.acceptedExact` — X, Yes, Accepted, In-Network, INN, alone
  or together); an accept with anything beside it is amber and explained as
  "Accepted, with a condition"; the refusals gained cannot / can't / unable
  to / will not / does not, "be accepted" and "acceptable"; and a leading
  "No" that only says something is not required (`INS_IS.noRequirement`) is
  no verdict — neutral, verbatim. Verify: the F7 pin (a sweep: no value is
  green unless all of it is an accept) and the DOM drive.

  **AMENDED (cycle 26 F41 + F43): two more words read as numbers.** The TRX
  fold took whatever followed "TRX" as the key, so "Maria Lopez TRX pending"
  and "John Smith trx pending" both keyed `pending` and were folded into "2
  open requests for this TRX" — one patient's card hidden behind the
  other's. A key must hold a digit. And the agent's self-BCC was skipped
  when their address was a SUBSTRING of the list (`ann@x.com` inside
  `maryann@x.com`); the test is by whole address (`mailListHasAddress_`).

**AMENDED (26post Payor 1 — measured on the real workbook, 2026-11-24): the sheet's own letter is a token too.** The lookup's colour and explanation were driven over every distinct acceptance value in the operator's five real tabs (about 49,000 cells). The location rule matched the WORD "location" — and the sheet writes it as a letter: "L" (16 cells) and "L ( 285-325 lb)" (105). Neither had a tone, and the bare letter had no explanation either, though the workbook's own key tab defines both. "X ( 350 lb)" and "X ( 285-325 lb)" had no tone, because only the bare X was an accept — and the second was explained as "Location-based (285–325 lb)", which it is not. `INS_IS.location` now also reads a leading L before a bracket, an "&" or the end; an X followed by a bracket is an accept with a condition (amber); the weight-range term no longer attaches to an X. A bare "Y" was deliberately NOT added: the operator's earlier rule is that it renders verbatim and neutral, never a guessed verdict, and its pin caught the attempt. **Reversed by 26post R7 (operator 2026-12-03):** the operator asked for the Y cells to be coloured — a bare Y now reads as X (accepted) and a Y with a weight as an accept with a condition; the operator confirmed on 2026-12-07 that Y means the same as X — yes, acceptable. The Reimbursement Status column's words (Testing, Need Test, Acceptable, Rejected — about 680 cells) are still shown as written with no explanation; what they should say is the operator's to define.

**AMENDED (26post Payor 2 — measured on the operator's real tables, 2026-11-24): a name of three words is a token too, and a two-letter code that is also a word is a state only loosely.** The search's state readers split a text into words and tried one- and two-word state names. "District of Columbia" is three: a State cell reading it named nothing, in all four by-state tables. "Washington D.C Medicaid" read as WASHINGTON — the word, then two stray letters. So "dc medicaid" ranked the District's own rows below every plan that names no state, under "Traditional Medicaid in ALL Other States", and "washington medicaid" listed the District's rows as Washington's. `insDcPad_` rewrites every form of the District as the code DC, padded to the same length so offsets into the text still hold, and the three readers (`insStatesIn_`, `insLeadingStates_`, `insPayorNameStates_`) read through it. The same run showed "bcbs arkansas medicaid" putting a Pennsylvania plan first: another state's row lost only 20 points and its name held the words in the order typed. A plan that names another state FOR CERTAIN now ranks after every plan for the searched state or for none. "For certain" is the import preview's own list (`insPlanStatesNamed_`): a bare PA (prior auth), MA (Medicare Advantage), ID (member ID), CO, IN, OR, ME, OK, HI, DE, MD, LA or PR still reads as its state, so a search for it finds the row, but never sends a plan to the back; "(IN)" in parentheses of its own is certain, "(MA)" and "(PR)" are not. Pins: the five Payor 2 state pins.

**AMENDED (26post QA-R2, 2026-12-01): the field beside the one you want is a token too.** A recording's file name ends "…-<13-digit stamp>-<the other party's number>-x359u1". The display name reads the number as the run of digits directly before "-x359u1". A name with NO number has the phone system's own 13-digit stamp in that place, and the first draft showed it as a phone number. The stamp is a time in milliseconds, so a 13-digit run inside the range a call time may have is not a number (`qaUploadNameParse_`). Found by the pin written for the no-number case, before any real file showed it.

**AMENDED (Cycle 28 F2, 2026-12-11 — FO-26-12): a word one slip from the sheet's word is a token too.** The matcher reads exact words, so "humanna gold" shared only "gold" with any row: the lookup led with another insurer's Gold plan, and "humanna" alone was answered "isn't in the payor sheet — follow the TRY rules" about a plan the sheet lists as Not Accepted. The step before "not listed" is now a near-spelling pass (`insPayorNearWords_`), and it is narrow on purpose, because what it finds is offered as a plan to check: a typed word is read as a sheet word only when it is letters (a plan code or a number is never corrected), five letters or more, not a state, not a synonym term, and found in NO searched row — a word the sheets know is never a typo; the sheet word is one slip away (a letter added, dropped, changed, or two neighbours swapped), two for a word of eight letters or more. The rewritten query is scored by the one matcher, the plan is ranked first when it then holds every word and is marked "near spelling" with the word that was read, and `full` stays 0 — so the not-listed rule still follows it: a near spelling is something to check, never the answer. Stated limit, pinned: where no searched row carries a long word at all, it can be read as a different real word two slips away ("medicare" as "medicaid") — marked, with the rule beside it; not measured on the five real tables (FO-28-2). Verify: the five "Cycle 28 F2" pure pins and the DOM drive (INV-542).

**AMENDED (Cycle 28 F8, 2026-12-16 — FO-26-13): two capitals in a plan's NAME.** Payor 2 made a plan that names another state FOR CERTAIN rank after the searched state's plans, and the import's list of loose codes kept PA, MA, ID and the like from doing it. Every other two-letter code in capitals was still certain — so "Champus VA" (Veterans Affairs) was Virginia's, a San Diego plan's "SD" South Dakota's, and a search in any other state sent them to the back. In a plan NAME a code is now certain only in parentheses of its own ("(TX)", never "(MA)" or "(PR)"), as the whole text, or as the District's written-out name — `insDcPad_` writes it as DC, so that one is marked by the text having changed. A full state name stays certain, and so does a State cell (its whole text is the code); a query is read as before. This ranks only: the code is still read as its state for finding the row. Verify: "Cycle 28 F8 (driven)" (bitten) and the Payor 2 certain-state pin (INV-576).

<a id="g157-scriptcache-is-shared-by-every-deployment"></a>

- **A ScriptCache entry is shared by HEAD and every versioned deployment, so
  it must never hold a value that depends on the code version (cycle 22 U4,
  2026-09-25).** The deploy beacon's `clientBuildHash_` fingerprints the
  client a page was served with, and it kept that fingerprint in ScriptCache
  under one fixed key for five minutes. ScriptCache belongs to the SCRIPT, not
  to a deployment: the project's `/dev` test URL (HEAD code) and every
  versioned `/exec` deployment read and write the same entries. So a `/dev`
  visit stored HEAD's hash, and for up to five minutes the prod clients'
  `getDeployStamp` polls read a hash that matched nothing they had booted
  with, and prompted a pointless reload. The reverse happened too, and after
  a real deploy a cached old hash could hold the prompt back for the TTL.
  The fix keeps the per-execution memo and drops the cache;
  `BUILD_HASH_CACHE_KEY` and its TTL went with it (the g04 rule: no declared
  but unread key). The cost is a second pass over the partials per boot, with
  no quota behind it. RULE: before caching in CacheService or writing a Script
  Property, ask whether the value would differ between two deployments of the
  same script. If it would, key it by something only that deployment knows,
  or do not share it. Fires when you cache a value derived from the code, or
  from anything a deployment changes. Verify: BCN-1 and BCN-1b (a hash another
  deployment left in the cache is never served, and nothing is written there).

  **Seams cycle 24 F18 (2026-10-05):** a cache key that hashes the code must
  hash ALL of it. `kbSearchIndexKey_` hashed the builder and two helpers but
  not `kbSlug_`, which names every cached section's anchor, so a deploy
  changing only the slug served old anchors from the shared cache. The key now
  hashes `kbSlug_`, and a pin derives the builder's call closure and requires
  the key to hash exactly that set. Verify: the Seams F18 pin.

  **AMENDED (cycle 26 F25): a `put` over 100 KB throws.** CacheService caps a
  value at 100 KB. The transfer reader cached its whole answer — the per-day
  map for every rep — and for the Dashboard's year-to-date window that is
  several hundred KB: the `put` threw into `catch (_) {}`, the window was
  never cached, every Dashboard open re-read the year, and the hourly
  read-ahead reported `ok`. The Dashboard reads only the per-agent totals, so
  the reader takes `aggregatesOnly` and keeps that small shape under its own
  key (and returns no `perRepDaily` key at all, never an empty one). Every
  CDR window reader now checks the payload against one headroom constant
  (`CDR_CACHE_VALUE_MAX`), skips an oversize one ON PURPOSE and notes it
  (`cdrCacheOversizeNote_`), and the read-ahead reports what it could not
  keep. Verify: the F25 pin.

  **AMENDED (Cycle 28 F33, 2026-12-16): a stamp sees only what it reads.**
  The CDR windows are cached against `cdrDataStamp_`, a probe of each tab's
  tail (PF1). The DQE probe read the columns up to ATT; the Spanish share
  reads the Queue Split column further right (26post S3), and the import can
  fill it after the rest of the row, so a share went on being served from
  the cache with the old split. The probe reads the header row when the tab
  is wider, and when the Queue Split column lies outside the probe it reads
  that column beside the tail rows; a tab without the header reads no more.
  Verify: "Cycle 28 F33 (driven)" (bitten) and the FQ10 read list (INV-583).

<a id="g158-a-threshold-changes-meaning-with-its-basis"></a>

- **A stored threshold silently changes meaning when what it is compared
  against changes (cycle 22 M6, 2026-09-25).** Dept Request SLA targets were
  set in HOURS while a request's age was wall-clock time, so the default 48
  meant "two days". On 2026-08-31 the age became business minutes (a weekend
  stopped counting), which was right, but the targets were compared unchanged.
  Against a 9-hour business day, 48 business hours is about 5.3 working days.
  Nothing threw, and the label "48h SLA" still read as true, so every deadline
  on the tracker and in the manager digest ran about 2.5x loose for a month.
  The fix names the unit in the value. Targets are WORKING DAYS (default 2),
  stored as `{_unit: 'days', …}` and converted to business hours through the
  one business window (`drSlaBizHours_`, `drBusinessDayHours_`). A stored map
  without `_unit` is the pre-M6 hours map. It is read at the calendar intent
  it was set with (hours ÷ 24, to the half day, never below half a day), and
  the Admin editor flags it until an admin reviews and saves. RULE: when you
  change the basis a quantity is measured in (wall time to business time, UTC
  to local, gross to net), every stored threshold in the old basis changes
  meaning with it. Find them, convert or relabel them, and store the unit
  beside the value so the next basis change is visible. Fires when you change
  how a measured quantity is computed and anything stored is compared against
  it. Verify: the M6 pins (the legacy blob read raw, wall-clock hours, the unit
  not stored).

<a id="g159-a-heuristic-that-closes-work-fails-toward-a-look"></a>

- **A heuristic that CLOSES work must fail toward "a person should look"
  (22post D, 2026-09-28).** The Dept Request reply scan resolves a request when
  the department's reply reads as done. Its first question test looked for a
  "?" and a list of hold phrases, and a reply of "Is this the right patient"
  (no question mark) would have RESOLVED the request. A resolve hides the work
  from every list; a false "needs a look" costs one click. So the test
  over-matches on purpose: a line opening with a question word counts too, an
  empty new text (only quoted history) is "needs a look", and anything failing
  the department or timing rules is not a reply at all. RULE: when an automatic
  rule closes, resolves, approves or dismisses something, pick the direction of
  its errors deliberately — the costly error is the silent close — and make the
  ambiguous cases land on the visible side. Fires when you write a heuristic
  that ends a task or moves it out of view. Verify: the D-2 rule grid (the
  question-line case, the empty-text case, rule 4 alone failing is
  'needs-look').
  **AMENDED (cycle 23 DR-2 + DR-1, 2026-10-02): the LATEST reply decides, and
  a shared thread needs the request NAMED.** The pick took the EARLIEST
  resolving reply, so "Done" followed by "wait — which patient?" in one scan
  window closed the request and the question was never seen; now a latest reply
  that needs a look wins, and a resolve is timed at the first resolving reply
  after the last needs-look one. And two requests can share one Gmail thread
  (same subject), where one "Done" resolved both: on a shared thread a reply
  counts for a request only when its body names that request's id (the resolve
  link carries it, and a reply quotes it); naming only another sharer is not a
  reply to this one, and naming none is a look, never a resolve. Verify: the
  DR-2 pick grid and the DR-1 scan drive (`c23DrScan_`).
  **AMENDED (cycle 25 F2, 2026-10-14): "holds" was the narrow half.** The
  hold list knew "working on", "pending" and "waiting for", so "Not yet, still
  waiting", "On it!", "Will do", "I'll take care of it today", "Let me check
  with the warehouse" and "We cannot process this" all RESOLVED their requests,
  on by default. Rule 4 now treats a reply as a look when it is not done yet,
  promises work (`I'll` / `we will` / `will do|update|send…` / `let me
  check…`), refuses (`cannot`, `unable`, `denied`…), passes the request on
  (`escalat…`), or only acknowledges it ("Received.", "Got it", "Ok"). A bare
  thank-you still resolves — it is how a department signs off after the answer,
  and the latest reply decides (DR-2). Verify: the F2 (cycle 25) grid + verdict
  + pick drive.
  **A SECOND instance (cycle 23 SP-2 follow-up, operator 2026-10-05): the
  Spanish courtesy filter.** A thank-you from a requester no longer reopens
  their answered request, which makes the filter a heuristic that HIDES work.
  So it is built the same way round: a message is a courtesy only when EVERY
  word of its new text is on a short courtesy list (or it is a lone courtesy
  emoji); a "?", a digit, a name, any other word or an empty new text keeps it
  a request. "Gracias Ana" reopens — one click — rather than "gracias, ya
  está?" hiding. Verify: the courtesy grid (`spanishIsCourtesyOnly_`).

  **A THIRD and FOURTH instance (cycle 26 F3 + F10): two rules that HIDE a
  message on a Spanish thread.** (F3) The app's own resolved reply must not
  read as a requester's follow-up, so a body carrying the reply's marker line
  was neutral. A requester who replies to that reply QUOTES it — marker and
  all — so "no me llamaron, por favor intenten otra vez" was read as the app
  talking and never became a request. The reply is now known by how it OPENS
  (`SPANISH_APP_REPLY_LEAD`, the constant the reply is built from) plus the
  marker; a message that quotes it opens with the person's words or a quote
  header, whatever the reply's note holds. (F10) The opposite error: the
  requester's out-of-office answers the app's reply-all on the same thread,
  from the requester's address, and reopened the request it was resolved on,
  unclaimed, every time. An automatic message (`spanishIsAutomatic_`: the
  Auto-Submitted / X-Autoreply headers, an auto-reply subject in English or
  Spanish) is neutral — built to fail toward a look: the Precedence header is
  NOT read (mail delivered through the group inbox carries `Precedence:
  list`, so it would call every follow-up automatic), the sender's address is
  not read, a header that cannot be read is a request, and a sender whose
  FIRST message is itself automatic (a phone system, a form mailer) keeps the
  old rule for its later mail. Verify: the F3 and F10 drives.

  **AMENDED (26post R2b, operator 2026-12-01).** Telling an assignee on the
  request's own thread puts a NEW message on that thread from the deploying
  mailbox. The Spanish walk reads any message from a configured member — or,
  with no member list, from anyone but the requester — as the ANSWER, so the
  note would have closed the request the moment it was assigned, wherever the
  deploying account is a member (often) or the list is empty. The note is the
  app's own message and is read as neutral by how it OPENS
  (`spanishIsAppNotice_`: the lead and the marker — F3's rule, so a member's
  answer that quotes the note is still an answer); the body is read only for a
  message that would otherwise answer. The Expand body skips it too. Pinned by the R2b
  walk drive, with the deploying account a member, no member list, a thread
  the deploying account opened, and a voicemail thread.

  **AMENDED (Cycle 28 F20 + F21, 2026-12-12): one neutral rule, and both
  readers ask it.** R2b made the app's own assignment note neutral in the
  roles walk; the voicemail fold — the other reader of the same threads — had
  no such test. So with `spanishAssignOnThread` on, assigning a voicemail took
  it off the list (the note counted as a member's reply) while the resolve
  walk still called it open: the list and the resolve disagreed about one
  thread. And the automatic-message rule (F10) was asked of the requester's
  messages only, so a MEMBER's out-of-office answering a reply-all — or, with
  no member list, where any other sender answers, a bounce — closed the
  request it answered (F21, suspected: no instance was looked for in the live
  mailbox; this closes FO-26-75). `spanishAnswerNeutral_(m)` is the one rule
  now — the app's note by how it opens, or an automatic message by header or
  subject — asked of any message that would otherwise ANSWER, by
  `spanishThreadRoles_` and `spanishVmFold_` alike. The direction is the
  heuristic's own: a member's real reply that happens to carry an automatic
  header no longer closes its request, and stays for a person. The cost is a
  body and two headers read for each such message, in the list walk and the
  stats fold; it was not timed on the real inbox (FO-28-14). RULE: two readers
  of one thread ask ONE rule for what answers it (g126's shape, on mail).
  Verify: the pure pins "Cycle 28 F20" and "Cycle 28 F21" (INV-550). Deploy
  this before turning `spanishAssignOnThread` on.
  **AMENDED (28post Batch 3, 2026-12-23): where the closing needs a REASON, a
  rule cannot supply it.** An urgent Dept Request is resolved only with a
  person's comment on how. The four rules can still read a department's "Done"
  as finished, so that verdict becomes a look (`urgent`), and urgency is read
  again under the lock because the email can be re-sent as urgent while the
  scan runs. Verify: the 28post Batch 3 reply pins (INV-618).

<a id="g160-an-escape-first-renderer-must-match-escaped-markers"></a>

- **An escape-first renderer must match the ESCAPED marker (22post M1,
  2026-09-28).** `kbMd_` escapes the whole body first and then turns markdown
  into tags, which is what keeps an article's `<script>` inert. Its blockquote
  rule tested each line for a leading `>` — a character the escape had already
  turned into `&gt;` — so no quote had ever rendered as one, in any article, and
  no pin rendered a quote to notice. The manual leans on quoted callouts, which
  is how it surfaced. RULE: in a renderer that escapes first, every marker regex
  that involves `& < > " '` must match the escaped form (`QUOTE_RE =
  /^\s*&gt; ?/`), and each marker needs a pin that renders it from source text,
  not from a pre-built fragment. Fires when you add or change a markdown rule in
  `kbMd_`, the note-marker formatter (g38) or any other escape-then-format
  pass. Verify: M1-R1 (a callout holding a paragraph, a table and a
  list; each label's tone; HTML inside a callout still inert).

  **AMENDED (cycle 26 FO7): a stash inside a stash.** `kbMd_` stashes each
  finished link or image as a sentinel and restores them in ONE pass at the
  end — one pass is also what stops a sentinel smuggled into a URL from being
  expanded. But a link's TEXT can hold an image: `[![logo](…)](…)`. The image
  was stashed first, the link stashed with the image's sentinel inside it, and
  the single pass restored only the outer one: the page drew the sentinel.
  The text of a link — never its URL — is expanded when the link is stashed
  (`linkText`), and an image inside a link is the `<img>` alone (its own
  anchor would nest). Verify: the FO7 pin, driven, with hostile quotes.

<a id="g161-inline-svg-is-not-encapsulated"></a>

- **Inline SVG is not encapsulated — its `<style>` styles the whole page, and a
  component's `svg { … }` rule reaches every icon inside it (22post M3,
  2026-09-29).** An SVG inserted into the document is ordinary DOM: a `<style>`
  inside it is a page stylesheet, so fifteen manual diagrams each defining
  `.dg-arr` would override each other wherever two share a page (the generator
  scopes every selector to `.kbdg-<name>`). The other direction bit during the
  batch: `.kb-diagram svg { min-width: 600px }` also matched the icon inside
  the new Full size button, since `icon()` returns an `<svg>` — caught by a
  test before it shipped; the rule is `svg.kbdg` now. RULE: scope an inline
  SVG's styles to a class on its own root, and never write a bare `svg`
  descendant rule in a container that can hold an icon. Fires when you insert
  SVG markup, or style one by element name. Verify: M3-D1 (every selector
  scoped) + M3-D3 (the sizing rule is `svg.kbdg`).

<a id="g162-a-sticky-element-stops-at-its-scroller-s-padding"></a>

- **A sticky element stops at its scroll container's PADDING edge — the padding
  above it stays a window that content scrolls through (22post M5a follow-on,
  2026-09-30).** The Reference tab's "Back to" band was `position: sticky;
  top: 0` inside `#kb-main`, which scrolls with 18px of top padding. The band
  stuck 18px below the scroller's top, and the section title showed in the gap
  above it. At phone width that read as the chip overlapping the text. Found
  by PROBING the scroller in Playwright (the band's top against the scroller's
  top and padding), not by reading. The drawer's row had the same gap against
  `.kbd-body`'s 10px padding. The same batch also caught a second trap: a
  later, less specific rule (`.kbd-item { background: none }`) cleared the
  sticky row's background, so text scrolled visibly behind it. RULE: a sticky
  bar's `top` is minus its scroller's top padding, its sides reach past the
  side padding, and its background is opaque in a selector that outranks the
  element's own class. Fires when you make anything sticky inside a padded
  scroller. Verify: M5a-FU2 (derived from the scrollers' own padding rules) +
  the `reference-manual-backchip-*` and `reference-drawer-backto-*` shots.

  **AMENDED (Cycle 28 F92, 2026-12-15): the strip above is sticky too.** The
  tool tab strip sticks at the top of the page, so a bar inside a view that
  sticks at `top: 0` sticks UNDER it: Admin → Config's jump bar lost its top
  50px (41px in the pop-out) to the strip on every scroll, at every width —
  covered, not overflowing, so nothing measured it. The strip's height is a
  token, `--tool-tabs-h` (50px; 41px under `:root[data-compact="1"]`), and
  the bar sticks at `top: var(--tool-tabs-h)`. RULE, extended: a sticky
  bar's `top` is every sticky thing above it, not only its scroller's
  padding. `.qa-det-left` sticks at 12px and was not measured (FO-28-42).
  Verify: INV-565 + `admin-config-scrolled-light-*` (`covered`).

<a id="g163-an-adjustment-that-names-a-type-must-say-which"></a>

- **An adjustment that names a punch TYPE on a day that may hold several of
  that type must also say WHICH — and a writer that cannot tell must refuse,
  never pick the last (cycle 23 TC-02, operator 2026-10-02).** Multi-break days
  are legal (Lunch Out is re-offered after Lunch Return), but a rep's break
  adjustment — Apply now, or an approved request — carried only a date, a type
  and a time, and every writer resolved it with "the LAST punch of that type"
  (`findExistingPunch_`, `buildAdjustPunchIndex_`). So a forgotten second break
  rewrote the first, and a correction of the first moved the second. Appending
  instead is the same defect pointed the other way: a correction becomes a
  duplicate. The intent now rides the request (`BreakTarget`: `add` or
  `correct@HH:mm`), ONE resolver (`breakAdjustTargetRow_`) decides the row for
  every writer, and a target that has moved, or an unstated break on a day
  that already has one, is REFUSED with nothing written — at submit, at Apply
  now, and again at approval. The last-row rule survives only where it is
  unambiguous, behind a sentinel no RPC payload can produce
  (`BREAK_INTENT_LAST`): the editor-run split-day repair, and range mode after
  it has refused any day with more than one break of a type it sets. Fires
  when a write identifies a punch by its TYPE, or you add a punch type a day
  can hold more than once. Verify: the TC-02 pins (the resolver grid, the
  writer over a fake Timesheet, submit, approval/range, the modal DOM pins).
  **AMENDED (cycle 25 F63): two ADDS are two requests.** The pending-duplicate
  key was `date|type|add`, so a rep who forgot two breaks could file only one;
  an add's key now carries its time (`add@HH:mm`), and the same add at the same
  time is still one request. Verify: the F63 drive.

<a id="g164-a-row-fetched-by-index-must-carry-its-key"></a>

- **A row fetched by INDEX after an unlocked scan must still carry the key it
  was located by (cycle 23 FORM-1, 2026-10-02).** The bounded lookups (L9) scan
  one column, then read the one full row at the index they found — two reads.
  Without the lock, a delete between them (the nightly purge) shifts another
  row under that index, and the caller acts on the wrong record: the public
  form route served another patient's prefill. `formLocatedRowIs_` re-checks
  the fetched row's key; a mismatch is located once more, then refused. Fires
  when you add a scan-then-fetch lookup that can run without the lock, or
  reuse one from a public endpoint. Verify: the FORM-1 drive (a table that
  shifts between the two reads, once and for ever).

  **Seams cycle 24 F6 (2026-10-05):** the rule now covers notes.
  `findCallNoteRow_` made the same two reads, and `getDeptRequestDetail`
  reaches it WITHOUT the lock, so a note delete or the archive pass between
  them could put another patient's note under a department member's Expand. It
  takes the FORM-1 shape (`formLocatedRowIs_`, one re-locate, then refuse).
  Verify: the Seams F6 drive.
  **AMENDED (cycle 25 F32, 2026-10-14): pinned notes.** `getMyPinnedCallNotes`
  scans the SubformData column without the lock, then fetched each pinned row by
  index. A delete in between put another note under that index. The scan now
  reads the NoteId column too; a fetched row must carry that id and still be
  pinned, otherwise the note is found again by its id (`findCallNoteRow_`).
  Verify: the F32 (cycle 25) drive.

  **AMENDED (cycle 26 F43): What's new.** `getWhatsNew` scans the KB id
  column, then fetches the matching row by its index — unlocked, on every
  Dashboard load. An article deleted between the two reads moves every row
  up one, and the row under that index is another article: its title and
  body would open for every rep as "What's new". The fetched row is checked
  against the id it was found by; a mismatch shows nothing.

<a id="g165-a-grant-earned-by-a-covered-period-applies-forward"></a>

- **A grant EARNED by a period that is already covered must apply FORWARD
  (cycle 23 QA2-1, 2026-10-02).** QA exemption eligibility needs two covered
  periods in a row, the viewed one included — so the viewed period's reviews
  were already done when the Grant button appeared, and the grant was written
  for that same period. It saved nothing, ever. It is now written for the next
  period (`qaNextPeriod_`). The same audit found the key read in two shapes: an
  exemption granted from the quarter view did not hold in the month view; ONE
  reader (`qaExemptFor_`) now answers for both. Fires when you grant, waive or
  reward something computed from a period's own results, or key a record by a
  period another view reads at a different grain. Verify: the QA2-1 drive (the
  row before the grant, after it, and in the next period's own view).

  **Seams cycle 24 F1 (2026-10-05):** a REVOKE must clear the key that GRANTED
  the exemption. The one reader made a quarter's grant read as exempt in its
  months, but the month view's revoke button sent the viewed month, so the
  server appended an inactive row for a key no row had granted, answered
  "revoked", and the rep stayed exempt. The coverage row now ships `exemptKey`
  / `exemptNextKey` (`qaExemptKeyFor_`, the rule `qaExemptFor_` reads), the
  button carries and names it, and `qaSetExemption` refuses a revoke of a key
  with no active grant. Verify: the Seams F1 drive.

<a id="g166-a-close-that-discards-typed-work-must-ask"></a>

- **A close that DISCARDS typed work must ASK — Escape is pressed for other
  reasons (cycle 23 UI-ESC, 2026-10-02).** The shell's Escape closes the
  topmost overlay even when the key is pressed inside a textarea (to dismiss an
  autocomplete, a browser suggestion, a habit), and a backdrop click does the
  same. Four editors threw their work away that way with no question: the KB
  article editor, the quiz editor, a fillable HR document and the coaching
  composer — and "Add item" resets the editor state on reopen, so nothing came
  back. An editor overlay now opens with `unsaved: { what, busy?, dirty? }`;
  while it is DIRTY, every close through `closeOverlay` puts up one
  `uiConfirm` "Discard changes?" (Discard / Keep editing) and refuses until the
  answer is Discard. "Dirty" is an EVENT since this open, never a diff:
  `ensureOverlay` marks any `input` / `change` inside the overlay, a
  closed→open transition starts clean, a module marks work no key produced
  (`overlayMarkDirty_`: a converted Doc, an ingested file, imported questions,
  a structural quiz edit), and `dirty()` covers what fires no event (a drawn
  signature). A prefill is not work. `busy()` true means a save is in flight
  and the hook's own refusal answers (g130). A module's close after a SAVE
  calls its hook directly and is never asked. Fires when you add an overlay a
  person types into, or a close path to one. Verify: the UI-ESC Node pin (the
  four editors register `unsaved`; the guard runs first in `closeOverlay`) +
  the UI-ESC DOM drives (Escape inside a field, the backdrop, the ×, Keep
  editing, Discard, a prefill, a reopen, a module mark, mid-save).

  **Seams cycle 24 F7 (operator-approved 2026-10-05):** both call-note email
  composers (external and department) are guarded too. Escape inside the
  external message box threw the email away and, in a Save & Compose flow,
  rolled the just-saved note back. Keep editing leaves the composer, the email
  and the transaction exactly as they were; Discard runs the existing close
  unchanged (rollback and toasts included); a send and the Internal/External
  tab switch close through the hook directly and never ask. Verify: the Seams
  F7 DOM drive + scenario S137.
  **AMENDED (cycle 25 F44, 2026-10-14): the quiz.** The quiz-taking overlay had
  no guard, so Escape or the backdrop threw picked answers away. It now opens with
  `unsaved`. A grade in flight is `busy` (the attempt is recorded either way), and
  the result view, the lock view and a retake start clean. Verify: the F44
  (cycle 25) DOM drive.

  **AMENDED (cycle 26 F55): a view switch is a close.** A handbook quiz is a
  view, not an overlay, so `closeOverlay`'s guard never saw it. Its own "Leave
  quiz" asked; nothing else did — two characters typed in the bar's search
  (the results replace the view 300 ms later), Back, a rail item, a phone tab,
  the brand, Profile each ran `HB_QZ.taking = null` on question 9 of 12. One
  guard, `hbHoldSitting_(again, stay)`, opens EVERY view switch (the F55 net
  derives them: every function that calls `hbLeaveQuiz_()`); it asks once
  however many ways out are tried, re-runs the switch if the reader leaves,
  and on "Keep going" undoes what the attempt left behind — the search box is
  emptied, a quiz popped off the history by Back is pushed again. Answers
  already SENT are not asked about (the attempt is the server's); if the
  reader has left when the result arrives it is said in a sticky toast and the
  quiz list refreshed — it used to be dropped without a word. Verify: the F55
  net (pure) and the F55 "a quiz in progress" DOM drive.

  **AMENDED (cycle 26 F63): the three static modals.** The punch-adjustment
  batch, Day Edit and the manager's time-off form are nodes in `modals.html`,
  not overlays `ensureOverlay` creates — and the "typed into since this
  open" listener is attached only in the creation branch, so none of the
  three could ever be dirty, and one Escape lost a filled Day Edit. Each now
  opens with `unsaved`. Their dirt is chosen per modal rather than "any
  input": the Adjust modal opens with today's date, a punch type and the
  time NOW, so its rule is a queued entry, a changed time or a typed reason;
  Day Edit's date picker is how a manager moves between days, so it never
  marks the modal dirty and a date change clears it (the form is replaced);
  a slot filled by a BUTTON (Apply, + Add break, Confirm as is) fires no
  input event and is marked through `deMarkTouched_`. A hook-less modal
  closing after its own save passes `{ saved: true }` — it has nothing to
  discard.

  **AMENDED (cycle 26 FT2): the way out F63 left.** F63 made Escape, Cancel
  and the backdrop ask before Day Edit's unsaved edits are lost, and noted
  that the date picker "loads another day and clears the mark". That was the
  one way left to lose them without a word: a manager fixing a clock-out who
  then picks another date. The picker's change now asks the same question
  (naming the day whose edits would go) when the modal is dirty; "Keep
  editing" puts the picker back on the day being edited and loads nothing.
  A clean modal, and a pick of the day already shown, ask nothing.

  **AMENDED (seams audit 2026-12-07, INV-476): three more, found by a DERIVED
  net.** The list of guarded overlays had been kept by hand (INV-357) and was
  eight behind; the net that replaced it reads every `ensureOverlay` call and
  its markup, and found three overlays a person types into with no guard —
  the scheduled-call reminder, the search-synonyms editor and a new QA log
  entry. Each opens with `unsaved` now; the reminder dialog is clean again
  once a reminder is saved, and the QA entry's Continue closes as `saved`.
  The day popover was left unguarded at first: its close also runs on
  mouse-leave, so a guard there would have asked on every hover-out
  (FO-26-55). **AMENDED (26post R11, 2026-12-08):** the first focus inside a
  hover popover now pins it, as a click on its day does, and only a popover
  still in hover mode closes by hover — so the guard asks about a typed
  request on Escape, Cancel or the backdrop, and a submit closes as `saved`.
  Verify: the INV-476 pin + the FO-26-55 DOM drive.

  **AMENDED (26post FO-26-58, 2026-12-08): a PAGE is the same case.** Admin →
  Config's cards are typed into in the page, not a dialog, and every way off
  the page — the sidebar, a tab, re-entering Admin, whose enter rebuilds it —
  dropped an Unsaved card's edits without a word. The shell has a leave guard
  now: a view registers what it would lose (`registerLeaveGuard_`), and
  `enterTool` / `showView` ask before anything moves; closing the tab gets the
  browser's prompt. Verify: INV-491's pin + DOM drive.

**AMENDED (Cycle 28 F81 + F45 + F19, 2026-12-16): an action that is not a close must not close, and an answer that keeps the work must lead to it.** (1) Voiding a past 1-on-1 closed the dialog with `discard` — the flag that skips the question — and took a note typed for the next 1-on-1 with it. The void now marks its row "voided" in place (`coachMarkOneOnOneVoided_`) and the dialog stays. (2) The New day card asks before a reload loses unsaved work; "Keep this window" led back to the card, whose hook refused every close, so the work it kept could not be reached. It now puts the card away (`newDayKeep_`) and shows a bar with Start my day; gestures stay held until then. (3) The Config page's leave guard counted typing in the tax-rate filter as an unsaved change: a control that only narrows what a card shows carries `data-cfg-notwork` and is not work. Verify: the Batch F 1-on-1 drive (bitten), the 26post G drive (bitten), the R14 drive's filter case (bitten) (INV-589, INV-586, INV-592).

<a id="g167-a-vocabulary-built-from-user-text-is-user-text"></a>

- **A VOCABULARY built from user text is user text — "enum-only" holds only if
  the enum is authored by someone who chose it (cycle 23 KB-2, 2026-10-02).**
  The AI guidance boundary whitelisted facets against a vocabulary, and called
  the vendor payload and its AuditLog row PHI-free by construction (INV-119).
  But the TAG vocabulary was every tag the caller had ever saved — free text in
  the per-rep PHI store — so a tag that was once a patient's surname became
  "established" and was sent to the vendor and written to the shared log. The
  vocabulary is now the admin's auto-tag taxonomy (`getAutoTagRules_`), which
  no rep can add to, and the audit row carries facet COUNTS, never values. Ask
  of any allowlist: who wrote the list? Fires when you whitelist input against
  a list, or call a payload safe because it is validated. Verify: the KB-2
  drive (`kbGetFacetGuidance` end to end).

  **AMENDED (cycle 26 F27): a count a page sends about its own user.** AC1's
  activity levels are clicks and keystrokes per 10-minute block, counted in
  the browser and sent with the next ping or after a pause. The server
  validated the SHAPE — integers, a per-send cap, blocks within the last six
  hours (a laptop asleep sends late) — and that validation read as safety.
  But any block of six hours was accepted whether or not the rep had been
  there, and the cap was per send: a rep back from two hours away could call
  `recordActivityCounts` from the console with counts for the whole gap, as
  many times as they liked, and the manager's bars showed steady work across
  it. A rep cannot back-date a PING (its time is the server's, and it is what
  first/last and the suggested punches use). So the counts are now believed
  only beside one: a block's counts are drawn when a ping sits in that block
  or the one either side, and a block's total is capped over every row. A
  window that counts a gesture has always pinged within the ten minutes
  before it, so real counts lose nothing; the ±1 allows for a client clock a
  few minutes off the server's block boundaries. It is judged where the pings
  are already in hand — the two readers and the nightly condense — not on the
  write, which is the hot path and reads nothing; so it also holds for rows
  and summaries stored before the rule. Blocks that were not drawn are
  counted and said on Day Edit, never silently dropped.

  **AMENDED (cycle 26 FS3): how often a page reports is a claim too.** F27
  made the COUNTS a page sends about its user trustworthy only beside a
  server-timed ping, capped per block at read time. The rows themselves had
  no limit: `recordPresence` and `recordActivityCounts` each append one
  ActivityLog row per call, lock-free, for any enrolled caller — so a stuck
  page or a console loop grew a tab that Day Edit, Team Punches, the idle
  card and the nightly condense all walk. The follow-on had been parked as
  "measure first", for want of the legitimate rate. That rate is in the
  client: a window sends at most one ping per ten-minute gap and one counts
  row per two-minute pause — six rows a block at the very most. The limit is
  forty rows a person per block (five windows at that ceiling, plus margin;
  the pin derives the floor from the client's own constants). It is a
  ScriptCache counter keyed by person and block: no lock, no property (g7),
  and an unreadable cache ALLOWS — the limit must never be why a working
  rep's day reads empty. Past it the presence and idle stamps still land, no
  row is written, and the answer is `logged: false`, which the window already
  treats as "keep these counts for the next send" (F30). The first refusal of
  a block writes one `ActivityRowsLimited` audit row naming the person, which
  Recent Activity reads as its note. It is deliberately NOT counted as a lost
  row (`ACTIVITY_LOG_FAILS`): that record puts a caution on every rep's day,
  and this is one person's page.

  **AMENDED (cycle 26 FV2): the feedback endpoint's callers.** F22 opened
  `submitIntakeFeedback` to any org sign-in, which is everyone in the domain,
  and nothing bounded what one caller could do with it: add rows to the
  Intake PHI store without end, or try submission ids (the endpoint answers
  "Submission not found" for one that does not exist). It takes the activity
  log's guard (FS3) — a cache counter per sender per hour, lock-free, a guard
  and not an accounting. Every IDENTIFIED call counts, refused ones too, so
  guessing ids spends the same allowance as writing rows. Past
  `INTAKE_FEEDBACK_MAX_PER_HOUR` the call is refused before the lock; the
  first refusal of an hour writes one AuditLog row (`IntakeFeedbackLimited`:
  the sender and the limit, nothing typed). A cache that cannot be read
  allows the call — the limit must never be why a recipient's feedback is
  lost. Verify: the `FV2` pin (driven).

  **AMENDED (Cycle 28 F61 + F12, 2026-12-15): three more writers with no
  limit.** The handbook's sign-off writer and quiz writer, open to the whole
  domain, and Team Tools' Reference view recorder each added a row a call,
  as often as called. The handbook's take the window its feedback writers
  already use, without the "same thing twice" memory — a sign-off withdrawn
  and signed again is three real rows, and each is a row: 300 sign-off
  changes and 40 quiz submissions a reader per six hours. The view recorder
  takes 240 rows a person per CLOCK hour. Its first draft kept the count
  under one key whose expiry every write renewed, which is a different
  limit from the one written down: a rep who opens an article at least once
  an hour all day never lets the count lapse, and is stopped after 240 in a
  DAY. The key names its hour instead (the intake feedback limit's shape),
  so the allowance ends with the hour whatever is written in it. The usage
  beacon `recordViewEnter` has the self-renewing shape today, and
  under-counts its heaviest users (FO-28-39). All three count after the row
  is written and let a write through when the cache cannot be read — a limit
  must never be why real use is lost. RULE, extended: a count kept in a cache
  entry has the window its EXPIRY gives it; if a write renews the expiry, the
  window is "since the last quiet spell", not the one in the constant's name.
  Verify: the pure pins "F61 (Cycle 28)" and "F12 (Cycle 28)" (INV-424,
  INV-117).

  **AMENDED (Cycle 28 FO-28-39, 2026-12-15): the usage beacon takes the
  hour's key.** `recordViewEnter` was the self-renewing shape the paragraph
  above names: its count's expiry was renewed by every row, so for a rep
  who changed tab at least once an hour the count never lapsed and the
  per-hour limit became a limit on the working day — past it, their tab
  changes went unrecorded, so ViewUsage under-counted the people who use the
  app most. Its key names its clock hour now, the count is read before the
  user lock and written after the row only when the row was written, and an
  unreadable count lets the row through. Verify: the pure pin "Cycle 28
  FO-28-39 (driven)" (INV-567).

<a id="g168-an-important-on-root-loses-to-a-declaration-on-body"></a>

- **An `!important` custom property on `:root` LOSES to a plain declaration on
  `<body>` — importance beats specificity among rules for the SAME element, but
  an inherited value never beats a declaration on the element itself (manual
  reader design Phase 8, 2026-10-09).** The print block forced the neutrals with
  `:root { --ink: #111 !important }` precisely so the palette blocks could not
  out-specify it (g64 (a)). But `index.html` sets `data-mode` on `<html>` AND
  `<body>`, and the dark blocks are `:root[data-mode="dark"], body[data-mode=
  "dark"]` — so `body` declared its own near-white `--ink`, every element below
  inherited `body`'s value, and every dark-mode printout in the app came out
  near-white on white. `print-check.mjs` had measured "dark ink" all along, by
  reading `--ink` on `document.documentElement`, which was the one element the
  defect did not reach. Found by PRINTING a dark-mode section to PDF. RULE: an
  override of a custom property goes on every element the theme blocks declare
  it on (here `:root, body`), and a measurement reads the value where the text
  inherits it. Fires when you override a token in a media block or a mode, or
  measure one. Verify: MRD-8 (the forcing selector) + `print-check.mjs`'s
  `bodyInk` and `textColor`.

<a id="g169-a-diagram-drawn-twice-must-not-share-its-ids"></a>

- **An inline SVG drawn TWICE on one page must not share its ids — `url(#id)`
  resolves to the FIRST element with that id, and nothing inside a hidden
  subtree draws (manual reader design Phase 8, 2026-10-09; measured).** The
  manual's diagrams find their arrowheads by `marker-end: url(#mk…)`. With a
  chapter's quick card in its masthead, the Power diagram appears twice — the
  card, then 5.1.1 — and a COLLAPSED card (display:none) held the first
  `#mkp2pane`, so 5.1.1's diagram lost every arrowhead; printing 5.1.1 alone did
  the same, since rule (4) hides everything else by display. A two-SVG test page
  in Chromium confirmed it before any design was built around it. Full size had
  always duplicated the ids too, harmlessly only because its copy came last.
  `kbDiagramScopeIds_` suffixes every real `id` and every `url(#…)` per drawn
  copy (a `data-kb-id` cross-reference is not an id); `kbDiagramHtml_` and Full
  size both draw through it. The same family as g161: inline SVG is page DOM,
  not a component. Fires when you draw an SVG that defines ids (markers,
  gradients, clip paths) in more than one place, or hide one copy. Verify:
  MRD-8 (driven, and over every diagram in the real partial) + the MRD-8 DOM
  drive (no duplicate id, each copy's markers its own).

<a id="g170-text-on-a-filled-colour-takes-the-token-that-flips-with-it"></a>

- **Text on a FILLED theme colour takes the token that flips with that fill —
  `#fff` is right in one mode and fails in the other (manual reader design
  Phases 1–5, 2026-10-09).** The accent is a deep green in light mode and a
  pale green (`#7af2a1`, Plum's `#e5d2fe`) in dark, so white text on a filled
  accent was far below AA in dark mode — five buttons in the reader, six more
  across Metrics, QA, coaching and Call Notes, and the toast's Reload. The
  semantic fills split the same way, and amber is the odd one: it is mid-light
  in BOTH modes, so white reads 3.64:1 on light-mode amber. The pairs are:
  `--paper-card` on `--accent` and on the other semantic fills (white in light,
  the dark card in dark); `--on-warn` on `--warn` (ink in light, the dark card
  in dark — declared beside `--warn` in the two base blocks only). RULE: never
  write a literal white on a theme fill; choose the token measured against that
  fill in both modes. Fires when you put text on `--accent`, `--good`, `--warn`,
  `--destructive` or `--info`. Verify: MRD-3 (no white on a filled accent,
  anywhere in `web-app/`), MRD-4 (none on a semantic fill), MRD-5 (amber text is
  `--on-warn`) — each a sweep over every themed partial.

  **AMENDED (operator 2026-11-02): a filled amber paints `--warn-fill`.** The
  dark text on `#b7791f` read muddy. `--warn` could not get lighter: it is also
  amber TEXT on white in ~30 places, where a lighter amber fails (2.26:1). The
  filled surfaces (the Lunch Out button, the pressed amber chips, the amber
  badges) now paint `--warn-fill`, a lighter amber in light mode (`#dda23a`,
  8.02:1 under the ink) and `--warn` itself in dark mode. MRD-5 now requires
  every `--on-warn` rule to sit on `--warn-fill`. Verify: MRD-5.

  **AMENDED (cycle 26 FP2): a `-deep` fill is light in dark mode.** Since the
  dark `-deep` tones mix toward the ink (g56), a rule that FILLS with one —
  the hover of Clock Out, Approve, a destructive confirm, the Call Notes Clear
  button — paints a light colour in dark mode. Three of the four already took
  their text from `--paper-card`; `.cn-form-clear-btn:hover` said `color:
  white`, which would have been about 2:1. It takes `--paper-card`. MEASURED on
  hover, dark mode, before → after: Clock Out 3.99 → 8.49:1, Approve 7.29 →
  13.64:1, Clear 4.62 → 8.49:1. The FP2 sweep fails on any rule in either app
  that fills with a `-deep` tone and sets a literal white.

<a id="g171-a-visually-hidden-absolute-element-escapes-its-scroller"></a>

- **A visually hidden element is still POSITIONED — `position: absolute` with no
  positioned ancestor inside its scroll container escapes it and extends the
  PAGE (cycle 25 F67, measured 2026-10-14).** Reader-design Phase 4 kept each
  callout's separator in the DOM as a screen-reader-only span (`.kb-co-sep`:
  absolute, 1px, clipped). Nothing between it and the document was positioned,
  so it was laid out against the initial containing block at its static
  position thousands of pixels down the reader's content. The document grew to
  match: 8,245px for a 900px window, and 14,313px at phone width. The app page
  then scrolled through blank space beneath the reader. Nothing showed in a
  screenshot of the reader, and the horizontal-overflow check could not see a
  vertical one. RULE: an absolutely positioned element, hidden or not, needs a
  positioned ancestor INSIDE the scroller it belongs to. The callout carries
  `position: relative`. Fires when you add a visually-hidden or absolutely
  positioned element inside a scrolling panel. Verify: the F67 (cycle 25) pin
  (the containing rule, and every separator made only inside a callout). The
  height itself needs Chromium (`document.documentElement.scrollHeight`), which
  is F69's planned matrix check.
  **AMENDED (cycle 25 F69, 2026-10-15): the matrix measures it now.** The visual
  harness had only `overflowPx` (sideways), so this runaway was invisible to it.
  Every scenario now reports `verticalRunawayPx` — the document's scroll height
  past the bottom of everything visibly laid out, visually hidden boxes
  excluded — and the run prints VERTICAL RUNAWAY over 200px. Verify: re-open a
  callout chapter with `.kb-co-sep` un-anchored and the reader scenarios report it.

<a id="g172-a-presence-stamp-that-expires-at-the-threshold"></a>

- **A stamp that EXPIRES at the threshold you measure against cannot tell you
  how far past it you are (25post B8, 2026-10-16).** The idle alert asks "how
  long since this clocked-in rep last used the app?", 30 minutes being the
  line. The only record of activity was the presence stamp, a CacheService entry
  that lives exactly `PRESENCE_TTL_SEC` (30 minutes): the moment a rep became
  idle enough to flag, the evidence of WHEN they were last seen disappeared,
  and "no stamp" could mean idle 31 minutes, idle 5 hours, or never seen. The
  same gesture now also writes `PRESENCE_LAST_PREFIX` with the cache's six-hour
  ceiling, and the measure starts from the later of that stamp and the last
  punch, so a missing stamp falls back to a real time rather than to nothing.
  RULE: a reading that decides "more than N" needs a record that outlives N;
  check the TTL of whatever you measure from against the threshold you compare
  it with. Fires when you build a "for how long" check on a cache entry, a
  heartbeat or any expiring stamp. Verify: the B8 pins (the driven
  `liveIdleMin_` grid, and `recordPresence` writing both stamps).

  **AMENDED (Cycle 28 F51, 2026-12-15): a stamp that a later action
  OVERWRITES cannot date the earlier one.** The nightly QA audio clean-up
  keeps a reviewed recording's audio 30 days from the day its review was
  finished, and an unreviewed one 90 days from the day it was added. "The day
  its review was finished" was read from StatusMs — the one stamp on the row,
  rewritten by every status change. Reopen a finished review and the row is
  not done, so the job measured it from the day it was added, removed its
  audio as never reviewed and set the row to skipped with "Audio removed —
  not reviewed in time": a false label on work a person had done. Same shape
  as the presence stamp, from the other side: the record did not expire, it
  was written over. The done time now has a trailing cell of its own,
  `DoneMs`: Mark done stamps it, and leaving done keeps it (copying a legacy
  row's StatusMs across first, while that still holds the done time —
  `qaDoneStampFor_`). The plan reads the later of DoneMs and a done row's
  StatusMs; a reopened review is kept until the LATER of the two windows —
  the reviewed window alone would have removed some audio sooner than the
  code it replaced — and is never relabelled. A review reopened before the
  column existed has no done time left to copy; marking it done again stamps
  it. RULE, extended: before a job measures "since X happened", check that
  the cell it reads is written by X alone. Verify: the pure pin "Cycle 28 F51
  (driven)" (INV-560, INV-461).

<a id="g173-what-belongs-to-the-patient-on-a-form"></a>

- **What belongs to the PATIENT on a form but lives outside its fields is
  reset in ONE helper, on every path that replaces the form's subject (cycle 26
  F1 + F19, 2026-11-13).** An intake form's fields are only part of what it
  holds. Beside them, in memory, sit the attached insurance-card images, the
  card reader's open suggestion, the id of the saved draft the form was opened
  from, and the sent submission it is amending. Four paths replace a form's
  patient — Clear, a send, opening a saved draft, amending a sent submission —
  and each reset its own subset by hand. The amend path reset NONE of it: it
  parked the sent submission's answers and navigated. So a rep who was mid-PMD
  for patient A with A's card photos attached, and pressed Amend & re-send on
  patient S, sent S's AMENDED email to Sales with A's insurance cards inline;
  the stale saved-draft id then made that send delete A's parked draft (or a
  Save draft overwrite it with S's answers); and after a send that answered
  while the rep was on another view, the amendment flag stayed on a blank form.
  The preview did say "N insurance card images will be sent" — on an
  amendment the rep expects images there, since the original's are not stored.
  RULES: (1) `intakeResetFormSubject_(form)` drops all of it, and it is the
  ONLY code that empties a form's images; every subject change calls it,
  including `intakeConsumeAmendPrefill_` itself, so a prefill parked by any
  path lands on a clean form. (2) The amend flow clears the working autosave
  and resets BEFORE it parks the prefill, and asks first (`intakeFormHolds_`)
  when that form — on screen, or its autosave — holds answers or images. (3)
  The autosave carries the saved-draft id, so a reload does not orphan the
  draft a send should remove. (4) Re-opening the draft already on the form
  skips the question only while nothing was typed or attached since
  (`intakeSameAnswers_`). Fires when you add state beside a form's fields, or
  a path that fills a form from somewhere else. Verify: the F1 derived net (the
  callers, the order in the amend flow, ONE place that empties images) + the
  F1 and F19 DOM drives.

  **AMENDED (cycle 26 F21): the card reader merged every image as one card.**
  The same shape one step along: not state that outlived its patient, but
  values that belong to DIFFERENT cards read as one. `intakeCardRead_` folded
  every attached image through `intakeCardMerge_`, whose rule — the first
  value found for a field wins — is right for a front and its back and wrong
  for anything else. A Humana card and an Aetna card gave "Humana · ID H123 ·
  Group 555": Humana's ID beside Aetna's group, a line that names no card
  anyone holds, offered to Sales as the patient's insurance. And because an
  Advantage read voids the MBI, attaching the plan card beside the red, white
  and blue card took the Medicare ID away. The design notes only ever
  described "front and back".

  Images are now grouped first (`intakeCardGroup_`, on `intakeCardRel_`): a
  read joins a card it shares an ID, group or payer with; one with nothing to
  tell it by goes with the image before it; a different ID, group or payer —
  or a plan card against a Medicare card — starts another. Each card is its
  own suggestion with its own line and buttons, and using one leaves the
  others offered. One doubt is resolved the old way on purpose: an Advantage
  read with no value of its own is taken as the back of the card before it,
  and that card's MBI is withheld. Verify: the two `F21` pins (one over the
  sixteen real reads in the fixture — every pair) and `F21 DOM`.

  **AMENDED (cycle 26 FV1): putting a split card back.** Grouping has the
  opposite failure to merging: a second photo of the same card whose ID is
  misread by one character, or a payer the reader's list does not know
  printed differently on front and back, is a `conflict`, and one card comes
  out as two near-identical suggestions. That was recorded against F21 as its
  new failure mode, with no way for the rep to say "these are one". Every
  card after the first now carries "Same card as Card N" (the one above it).
  `intakeCardJoinFields_` keeps the upper card's value for each field, fills
  a blank from the lower, and marks every field the two DISAGREED on "Check
  this one" — which read was right is the rep's call, and the box is where
  they make it. The joined card keeps both cards' image numbers; nothing
  reaches the form. The button is not offered where the join would drop a
  Medicare ID one of the two holds (`intakeCardCanJoin_`, derived from the
  merge itself): a Medicare card and a plan card are two cards, and one press
  must not lose the number F21 was written to keep. Verify: the `FV1` pin
  (over a real read with one character changed) and `FV1 DOM`.

  **AMENDED (Cycle 28 F53, 2026-12-11 — FO-26-77): the flag that says WHOSE
  form this is.** "This is an amendment of submission X" lived in memory only.
  The working draft restored every field after a reload and nothing else, so
  the rep carried on and sent — as a new submission, with no AMENDED banner,
  beside the one it was meant to replace. The deploy prompt asks every open
  tab to reload, so this fired on deploy days. The working draft keeps
  `amendOf` now (`intakeDraftAmendOf_` reads it back as two strings or
  nothing); a restored draft is an amendment again and the toast says so;
  Detach writes the draft at once, so a reload does not attach it again. The
  reset helper still drops it for a new subject. RULE: state beside a form's
  fields is reset with the subject AND saved with the draft — one without the
  other loses it in the other direction. Verify: the "Cycle 28 F53 DOM" drive
  (INV-419).

  **AMENDED (Cycle 28 F69, 2026-12-14): the same rule on a second form.** Issue
  Docs keeps a draft's field list, its PDF, the mode, the page sizes and
  widgets and the letterhead choice in `ED_STATE`, beside the form's inputs. A
  manager who added fields and left the tab came back to a blank title and
  body — the inputs are rebuilt — over the abandoned draft's fields, and those
  went into the next document issued. Two paths each reset part of that state
  by hand. `edIssueDraftReset_()` resets all of it wherever a blank form is
  built and after an issue, and moves the file read's sequence so a PDF still
  being read for the old form cannot land on the new one. RULE, unchanged:
  what sits beside a form's inputs is reset in ONE helper, and a new piece of
  such state is added there. Verify: the pure pin "Cycle 28 F69 + F77" and the
  "Cycle 28 F69 DOM" drive (INV-555).

  **AMENDED (Cycle 28 F70 + F73, 2026-12-15): what the form holds must be
  the patient's — the reading, and the images themselves.** (1) *A reading of
  images that are no longer the form's.* The card suggestion is computed from
  every attached image. A rep who read a card, then removed the wrong image
  or attached the right one, still had the suggestion from the OLD set under
  the gallery, one press from the insurance field. It is g147's rule — an
  answer belongs to the input it was computed for — where the input is a set
  of images: one helper, `intakeImagesChanged_`, is called where an image is
  kept and where one is removed, drops the suggestion (with anything typed
  into its boxes — the note says the reading was cleared), stops a read in
  flight from painting, and leaves a line beside the read button saying to
  read again. A plain re-draw changes no image and keeps the suggestion. A
  read in flight when the images change is dropped without a word
  (FO-28-40). (2) *An image that was never the patient's.* The paste listener
  is on the document, so it heard every paste in the app: a screenshot pasted
  into the Scratchpad, the Reference drawer or a dialog while a PMD/PAP form
  was open joined that form's images and would have gone to the department
  as an insurance card. `intakePasteWhere_` attaches only a paste inside the
  form's view, or one with nothing in particular focused (a rep who opens the
  tab and presses Ctrl+V has no focus in the form); a paste into anything
  mounted outside the shell, or into a field elsewhere, is that panel's.
  RULE, extended: a listener wider than its view must ask where the event
  landed before it writes to the view's subject. Verify: the "F70 DOM (Cycle
  28)" and "F73 DOM (Cycle 28)" drives (INV-562, INV-563).

**AMENDED (Cycle 28 F57a, 2026-12-17): state still on its way.** An image is read asynchronously before it joins the form. A rep who pressed Clear, or opened another patient, while a large card image was still being read had it land on the NEW form. `intakeResetFormSubject_`, the one reset helper, now also bumps `subjectSeq`; `intakeProcessImage_` captures the sequence before the read and its `keep` callback drops the image when it has moved. RULE, extended: what the helper resets includes work still in flight for the old subject — give it a sequence the helper bumps. Verify: "F57 DOM" (a late image dropped, the next patient's kept; bitten) (INV-609).

<a id="g174-the-script-s-oauth-token-goes-only-to-a-google-host"></a>

- **The script's OAuth token goes only to a Google host — a fetch that carries it follows no redirect by itself (Cycle 28 Batch 18 — SF-9, 2026-12-17).**
  `ScriptApp.getOAuthToken()` is the deploying account's credential: whoever
  receives it can act as that account against every scope the project holds,
  Gmail and Drive included. The OOP item-picture fetch (26post O2) retried a
  Google-hosted image's 401/403 with the token in an `Authorization` header and
  `followRedirects: true`, so a redirect answered to that retry — to any host —
  would have been fetched by `UrlFetchApp` with the same header. Nothing showed
  a Google image host redirecting off Google; it is a hardening, scored as one.
  `oopImageTokenFetch_` now fetches with `followRedirects: false`, reads a 3xx's
  `Location` itself (`oopImageRedirectTarget_`, pure: any letter case, a path
  made absolute against the host that answered, a scheme-relative or non-https
  address refused), and follows it by hand — with the token while the next
  address is a Google host, without it once it is not; four hops at most.
  Every other fetch that carries the token targets a fixed Google API address.
  RULE: a fetch that carries the token names a Google host, and a redirect is
  followed only by code that asks the host again. Verify: the SF-9 drive (a
  redirect off Google loses the token, one on Google keeps it, a loop stops)
  and the SF-9 derived net (every function that holds the token fetches only
  fixed Google addresses, the image retry excepted and shape-checked) (INV-538).
