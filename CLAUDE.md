# Team Tools — CLAUDE.md

Internal tooling for the UMS CSR team. Each project ships as a Google
Apps Script project under its own directory, synced via `clasp`.

## Doc map — which file holds what

Batches D1 and D2 (2026-09-14) split this file. It had grown to 12,661 lines,
which is long enough that a reader stops reading and a `/sync-docs` pass starts
guessing where an update belongs; a pin caps its length now. Nothing was rewritten — every
entry moved VERBATIM and this file keeps an INDEX into each, so the thing you
need is one link away and the thing you are scanning past is one line.

**This file is maps and indexes.** A narrative that grows past a few lines
belongs in the file its index points at; the CLAUDE-SIZE pin (D2d) holds a BYTE
ceiling and caps every index line, so the map cannot silt back into a log — by
lines, or by line length, which is how it silted next (Cycle 28 F75).

<!-- DOCMAP:BEGIN -->
| File | Holds | Read it when |
|---|---|---|
| `CLAUDE.md` (this file) | The MAPS and INDEXES: the module map, the Common Gotchas index (rule · trigger · pointer), the Key Design Decisions index, the Operator State Checklist, Development, the running-totals block, Cycle State & Memory | You are about to change code and need to know what has bitten before |
| [`ROADMAP.md`](ROADMAP.md) | Every roadmap item, under its ID, with its status | Choosing the next piece of work; a follow-on marked "roadmap" |
| [`docs/design-decisions.md`](docs/design-decisions.md) | Every Key Design Decision in full — WHY the code is shaped as it is | You are about to change a decision, or want the reasoning behind one |
| [`docs/operator-log.md`](docs/operator-log.md) | The dated deploy-round entries — what each round changed for the operator | You are reconstructing when a setting or behaviour appeared |
| [`docs/modules.md`](docs/modules.md) | The per-module narrative behind the Projects map table | You need to know what a tool actually does, or why |
| [`docs/gotchas.md`](docs/gotchas.md) | Every Common Gotcha in full — the incident, the reasoning, the pin | The index rule is not enough and you need the story |
| [`docs/operator-state.md`](docs/operator-state.md) | Every operator item in full — setup, defaults, failure modes, run order | You are deploying, or a Script Property / roster column needs setting |
| [`.cycle/config.md`](.cycle/config.md) | Cycle Workflow Config: Test Command, Health Dimensions, Axis B, Subsystems, the Invariant Library, the Visual Audit Stage, Policy, Seams cadence, Regression Scenarios, Frozen Subsystems, Deploy Command | A workflow command says "read CLAUDE.md's Cycle Workflow Config" |
| [`.cycle/STATE.md`](.cycle/STATE.md) | The CURRENT cycle only | Resuming work; `/cycle-status` |
| [`.cycle/HISTORY.md`](.cycle/HISTORY.md) | Closed-cycle STATE blocks, newest first | Reconstructing a past cycle |
| [`PROJECT_HEALTH.md`](PROJECT_HEALTH.md) | Current Standing + Score History | `/health-pulse`, portfolio reporting |
| [`test/client/README.md`](test/client/README.md) | How the Node + DOM harnesses work | Writing or debugging a pin |
| [`test/cards/README.md`](test/cards/README.md) | Measuring the insurance-card reader on made-up cards | Before changing the reader |
| [`test/visual/README.md`](test/visual/README.md) | How the visual matrix works | Before a `/broad-scan`'s Visual Audit Stage |
| [`docs/test-harness-log.md`](docs/test-harness-log.md) | What each batch added to each harness; the editor-test hazards; the fixture rules | A pin's history, or why a harness rule exists |
| [`docs/deployment.md`](docs/deployment.md) · [`docs/handbook-app.md`](docs/handbook-app.md) | Blue-green: the dev instance alongside prod · the handbook app: how it is built, what it writes, deploying | Standing up the DEV project · touching `handbook-app/` |
<!-- DOCMAP:END -->

**Append-only archives** — `.cycle/STATE.md`, `.cycle/HISTORY.md`,
`PROJECT_HEALTH.md`. A count written in one of these is a FACT OF ITS DATE
("the post-push run read 315/315"), not a live claim, so the running-totals ban
skips them; every other file above is live guidance and must cite the block.
Adding an archive means naming it on this line — the pin derives the exclusion
from here, so an undeclared file is scanned.

**Where a `/sync-docs` update belongs:** a new gotcha → a RULE line in this
file's index plus the narrative in `docs/gotchas.md`; a new instance of an
existing one → its narrative only. A change to how a module
behaves → `docs/modules.md`. New operator state → `docs/operator-state.md`, with
its line in the inventory here. A decision and its reasoning → `docs/design-decisions.md`
(add a line to the index here). A roadmap item → `ROADMAP.md`, under its ID. A dated round note → `docs/operator-log.md`,
newest-first at the top. A new invariant, scenario or subsystem →
`.cycle/config.md`. **Every number any of them quotes → nowhere: cite the
generated running-totals block below, which CI checks.**

## Projects

**`web-app/` is Team Tools** (`handbook-app/` is below the map). It is a
multi-module browser web app served at ONE Web App URL; every module is an entry
in the `TOOLS` registry in `script_core.html`, and `Object.keys(TOOLS).length` is
the authority on how many there are (it read "six" in the docs for a whole cycle
after the Manage module shipped — the MODULE-MAP pin now derives this table's
rows from the registry, so the two cannot drift again).

<!-- MODULE-MAP:BEGIN -->
| Tool (`TOOLS` key) | Tabs | Store | Gate | Detail |
|---|---|---|---|---|
| **Dashboard** / Time Clock (`timeClock`) | Dashboard · Stats (Me / Team) · Time / PTO · Spanish Inbox*† | ADP (`ADP_SS_ID`); CDR Report (`CDR_SS_ID`, read-only) | employee; Spanish `canSeeSpanishInbox_` | [modules.md](docs/modules.md#time-clock) · [Stats, Spanish](docs/modules.md#metrics) |
| **Call Notes** (`callNotes`) | Log · History · Search · Sent Forms · Dept Requests · Team Notes* | per-rep Sheet (roster col L); Forms PHI store; DeptRequests | employee; Team Notes manager | [modules.md](docs/modules.md#call-notes) |
| **Intake** (`intake`) | PPD · PMD Account · PAP Account · Sent · Catalog | Intake (`INTAKE_SS_ID`) — **PHI** | employee | [modules.md](docs/modules.md#intake) |
| **Reference** (`reference`) | Browse (+ the Ctrl/⌘+K drawer, shell-wide) | KB (`KB_SS_ID`) — PHI-free by policy | employee; authoring admin | [modules.md](docs/modules.md#reference) |
| **Training & Employee Docs** (`develop`) | My Training · Team Training* · Coaching · My Docs · Issue Docs* | KB (training tabs) + HR (`HR_DOCS_SS_ID`, never purged) | employee; manager surfaces team-scoped | [modules.md](docs/modules.md#training-employee-docs) |
| **QA** (`qa`) | Recordings · Stats · Log · My Reviews | QA (`QA_SS_ID`) + a Drive recordings folder | manager **or** `QA_MEMBERS` (`canSeeQa_`) | [modules.md](docs/modules.md#qa) |
| **Manage** (`manage`) | Manage Time* · Coverage* · Punctuality* · Admin** | every store (it is the admin surface) | manager; Admin tab `isAdmin` | see the multi-tool-registry decision |
<!-- MODULE-MAP:END -->

`*` manager-only · `**` admin-only · `†` also gated on `canSeeSpanishInbox_`.
Client partials per module: `.cycle/config.md`'s **Subsystems** section — the one
place that mapping lives. Server endpoints live in the FOURTEEN server files
`web-app/.clasp.json`'s `filePushOrder` names — `00_config.js` first, then one
per module in the numeric order the filenames advertise (Batch F2 split them out
of `Code.js`; they are ONE Apps Script global scope). The per-module narrative — what each tool actually does, the
redesigns, the operator rounds that shaped it — is [`docs/modules.md`](docs/modules.md).

**Adding a new tool:** append an entry to `TOOLS`, drop a partial in
`web-app/<tool>/script_*.html`, `include()` it from `index.html`, add server
endpoints to the module's server file (or a new one, listed in `filePushOrder`) —
and add a row to the map above, which the MODULE-MAP pin requires.
The Workspace Add-on path (the old `call-notes/` scaffold — **deleted from the
tree in cycle 13**, see Frozen Subsystems for what was removed and why) is abandoned
because admin policy on the org domain prevents install of Marketplace Add-ons
without ticket-driven allowlisting; the web-app pattern needs no admin.

**`handbook-app/` (HB1.2)** is a second clasp project: the handbook for the whole domain (its own People store since HB2.1). Its
hand-written files are `Handbook.js`, `People.js`, `Quiz.js`, `Reminders.js`, `Saved.js`, `Training.js` and the page (`index`, `script_handbook`, `styles_handbook`); the rest are
COPIES `npm run handbook:sync` writes from `web-app/` — never edit one; CI fails until re-synced ([why](docs/design-decisions.md#the-handbook-app-is-a-second-project-fed-by-a-derived-copy)).

## Development

`web-app/` is Team Tools; `npm run handbook:push` checks and pushes `handbook-app/`.

```bash
cd <project-name>
clasp pull         # sync the deployed Apps Script down to disk
clasp push -f      # push local changes back up
clasp open         # open the project in the Apps Script editor
```

After `clasp push`, the Web App URL still serves the previous version
until you cut a new deployment: Apps Script editor → Deploy → Manage
deployments → Edit → Version: **New version** → Deploy. Web app users
see the change on next page load.

**Blue-green (a personal dev instance alongside the team's prod):** run a
SEPARATE dev Apps Script project from this same source with `npm run push:dev`
(prod stays `npm run push:prod` / a bare `clasp push -f`). The dev instance has
its own copy Sheets + your-inbox email config so you can fully use it — send
emails, create notes — without touching the team's live data or inbox. Full
setup + operating procedure (incl. the `INSTANCE_LABEL` / `INSTANCE_IS_PROD`
Script Properties and the `DevTools.js` roster scrubber) is in
`docs/deployment.md`.

For Apps Script tests (`web-app/Tests.js`; the handbook app has none), run them from the
editor: pick a `runSmokeTests` / `runAllTests` function and click ▶.
**The runbook is smoke on prod, full on dev nightly (Batch S, 2026-09-11):**
`runNightlySelfTest` runs the full suite on the DEV instance every night, and
`runAllTests` on prod is the exception, not the routine (with
`INSTANCE_IS_PROD=true` it refuses outright). When a full run must be split —
a mid-shift manual run contends for the one project ScriptLock — run
`runAllTestsPartA` and `runAllTestsPartB` as two executions; together they are
exactly `runAllTests`. The summary's `Expected: N registrations` line is
DERIVED from the registration list — read the expected count off the run,
never off a doc — and the `── Suite environment ──` block at the top of the
log names every deployment setting the outcome depends on (instance markers,
`ADMIN_EMAILS`, `MANAGER_EMAILS`, the fixture properties, the TEST rows).

**Only `web-app/` and `handbook-app/` are clasp-synced / deployed.** Everything else in the repo is
local-only and never reaches a live Apps Script project: `test/` (the Node
harnesses) and `docs/` — including **`docs/design_handoff_team_tools_redesign/`**
(the redesign mockups: `*.dc.html` static mockups, `support.js`, screenshots,
`icons_snippet.md`). Those design-handoff files are **non-deployed reference
artifacts**: `support.js` is mockup-support JS for the standalone `.dc.html`
files, NOT app code — do not `include()` it from `index.html` or wire it into
the shell. A redesign lands in the real partials under `web-app/<tool>/` +
`styles*.html` + `script_*.html`; the handoff folder is the spec to implement
*against*, not code to ship.

## Common Gotchas

Each entry has bitten this project in production. **Read the family that covers
what you are about to change** — the families are ordered by how often a change
lands in one. The RULE is here; the incident, the reasoning and the pin are in
[`docs/gotchas.md`](docs/gotchas.md), one click behind each entry.

Adding one: write the rule here (rule · when it fires · how it is held) and the
narrative there, under an anchor. A later INSTANCE of a gotcha goes in its
narrative only — never as one more clause on the rule line (Cycle 28 F75). The GOTCHA-INDEX pin requires every entry here
to resolve to an anchor that exists, and every anchor there to be indexed here.

<!-- GOTCHA-INDEX:BEGIN -->

### Sheets coercion & typed reads

Read a cell the wrong way and it does not throw — it silently lies. This family has cost more cycles than any other.

- **A string written to a cell is parsed AS IF TYPED — `=…`, and `+`/`-`/`@` before a non-number, becomes a live formula, and a number- or date-shaped value is COERCED: every server write goes through `sheetSafe_` (or `sheetText_` into an '@' cell), "Copy table" through `tsvCell_`, and free text stays in '@' cells wherever its row is copied.** Fires when you add a sheet write, a TSV/CSV export, or a plain-text column. Verify: the SHEET-SAFE lint rule + the S2/F2/F3 pins. [Detail](docs/gotchas.md#g144-a-string-written-to-a-cell-is-parsed)
- **Sheets coerces `'TRUE'`/`'FALSE'` strings to native booleans.** Fires when you read a TRUE/FALSE column. [Detail](docs/gotchas.md#g09-sheets-coerces-true-false-strings-to-native)
- **Sheets auto-coerces `HH:mm:ss` strings to Date objects.** Fires when you read a `HH:mm:ss` column. [Detail](docs/gotchas.md#g10-sheets-auto-coerces-hh-mm-ss-strings)
- **AuditLog timestamp cells coerce to Dates too — read via `normalizeAuditTs_()`.** Fires when you read any AuditLog cell. Verify: the Batch-3 global scan. [Detail](docs/gotchas.md#g11-auditlog-timestamp-cells-coerce-to-dates-too)
- **CN coercion recovery formats in the HOST sheet's own tz.** Fires when you recover a coerced CN cell — the tz you format in is the HOST sheet’s. Verify: PTA-1/2/3. [Detail](docs/gotchas.md#g12-cn-coercion-recovery-formats-in-the-host)
- **Sheet LOCALE (not just timezone) can coerce stored ISO-T strings to Dates — and `SpreadsheetApp.create()` inherits the SCRIPT tz + deployer locale.** Fires when you create a spreadsheet, or read a stored ISO-T string. [Detail](docs/gotchas.md#g13-sheet-locale-not-just-timezone-can-coerce)
- **`CN.DATE_LOCAL` is a Sheets-coerced Date on read.** Fires when you read `CN.DATE_LOCAL`. Verify: the INV-142 global scan. [Detail](docs/gotchas.md#g16-cn-date-local-is-a-sheets-coerced)
- **A positional tab read (`getSheets()[0]`) fails SILENTLY once the spreadsheet gains a second purpose — name the tab even when there is only one, and read a named tab by position only when its header is checked.** Fires when you read a store by sheet POSITION, especially alongside header-discovered columns. Verify: the NAMED-TABS pin + `test_oop_pricingTab_isNAMEDnotTheFirstSheet`. [Detail](docs/gotchas.md#g121-a-positional-tab-read-is-correct)
- **Two readers of ONE operator sheet share ONE column resolver, ONE scorer, ONE payload shape and ONE renderer.** Fires when a second function reads an operator-maintained tab another function already reads by header — and again when it picks its own subset of the fields, or draws them with its own renderer. Verify: the F-04 shared-scorer pin + the OOP-B real-shape grid + R-1 + the R DOM three-price drive + the K7 pin + the F46 drive + the F8 pin + more in the detail. [Detail](docs/gotchas.md#g126-two-readers-of-one-operator-sheet)
- **`normalizeType_` strips the `ADJ-` prefix.** Fires when you compare a punch type read from COMMENTS. [Detail](docs/gotchas.md#g18-normalizetype-strips-the-adj-prefix)

### Timezone frames

Three distinct concepts (storage tz, manager anchor, the rep’s roster frame) that are easy to conflate and expensive to confuse.

- **A "same day" compare between a CONFIG.TIMEZONE stamp and a MANAGER-tz "today" must CONVERT the stamp first (post-deploy `runAllTests`, 2026-09-02).** Fires when you compare a `fmtDate_` stamp against a manager-tz "today". [Detail](docs/gotchas.md#g51-a-same-day-compare-between-a-config)
- **The TEST roster rows keep their FIXTURE timezones, and setup restores them (operator 2026-09-02).** Fires when you are tempted to normalise the TEST roster rows to CST. [Detail](docs/gotchas.md#g52-the-test-roster-rows-keep-their-fixture)
- **`safeTimezone_` validates roster timezone strings by SHAPE — a well-shaped misspelling still becomes GMT, so onboarding also asks the runtime (`tzIdKnown_`).** Fires when you read a roster timezone in an automation context, or accept one from a person. [Detail](docs/gotchas.md#g88-safetimezone-validates-roster-timezone-strings)
- **A stored threshold changes meaning when what it is compared against changes — store its unit with it.** Fires when you change how a measured quantity is computed and a stored value is compared against it. Verify: the M6 pins. [Detail](docs/gotchas.md#g158-a-threshold-changes-meaning-with-its-basis)
- **A timestamp parser documented as "only used for differences" is a claim a later caller cannot see.** Fires when you parse a stored wall-clock stamp, or compare a parsed stamp with now. Verify: the D1 pin. [Detail](docs/gotchas.md#g149-a-stamp-parser-documented-as-differences-only)

### Gates, auth & the PHI boundary

What a caller may reach, and what may be written where everyone can read it.

- **A LEADING underscore is not private — `google.script.run` reaches every function whose name does not END in `_`, in every pushed file, `Tests.js` and `DevTools.js` included; and an email link is a GET anyone's software follows.** Fires when you add a top-level function anywhere in `web-app/`, or trust a gate net that reads `serverSource()`. Verify: the PUBLIC-GATE pins. [Detail](docs/gotchas.md#g143-a-leading-underscore-is-not-private)
- **A failure message that echoes what the rep TYPED must not ride the error beacon.** Fires when an error state interpolates rep input. Verify: the S3 pins. [Detail](docs/gotchas.md#g146-a-failure-message-that-echoes-typed-input)
- **A VOCABULARY built from user text is user text — and a number a page reports about its own user, or how often it reports, is a claim the server times and limits per person.** Fires when you whitelist input against a list, or call a payload safe because it is validated. Verify: the KB-2 drive. [Detail](docs/gotchas.md#g167-a-vocabulary-built-from-user-text-is-user-text)
- **Clearing the roster email revokes every IN-APP gate, but not the Script Property gate lists — and an address stored on a record outlives the person too.** Fires when you remove a person, or add a gate that reads a Script Property list. Verify: the S7 driven pin + FU-B6e. [Detail](docs/gotchas.md#g153-clearing-the-roster-email-does-not-reach-the-gate-lists)
- **`_TEST_OVERRIDE_EMAIL` only intercepts `getActiveUserEmail_()`.** Fires when a code path calls `Session.getActiveUser()` directly. [Detail](docs/gotchas.md#g23-test-override-email-only-intercepts-getactiveuseremail)
- **Manager-only operations check `callerEmp.isManager`.** Fires when you add ANY manager-gated endpoint. [Detail](docs/gotchas.md#g25-manager-only-operations-check-calleremp-ismanager)
- **Trigger-handler endpoints are reachable via `google.script.run` — so the editor-suite runners gate on the OWNER, and a test run alone refuses prod.** Fires when you add a public function that walks the roster or sends mail. [Detail](docs/gotchas.md#g26-trigger-handler-endpoints-are-reachable-via-google)
- **`getTeammateStatus` is the low-privilege view — four keys and no time; a rep is never sent another rep's partial days, and is sent a team figure only when nobody or at least three people made it.** Fires when you add a field to the teammate-status response, or label a figure "team". [Detail](docs/gotchas.md#g33-getteammatestatus-is-the-low-privilege-view)
- **CallNoteEmail audit row is deliberately PHI-free.** Fires when you are tempted to add the subject or recipients to the audit row. [Detail](docs/gotchas.md#g35-callnoteemail-audit-row-is-deliberately-phi-free)
- **ExternalEmailSent audit row logs only the recipient domain — and a reply-all goes to everyone on the thread, so it is withheld when an address is outside the org.** Fires when you log an external recipient anywhere shared, or reply-all from the app. [Detail](docs/gotchas.md#g36-externalemailsent-audit-row-logs-only-the-recipient)
- **Voice dictation routes audio outside the BAA boundary.** Fires when you consider enabling voice dictation. [Detail](docs/gotchas.md#g87-voice-dictation-routes-audio-outside-the-baa)
- **`getCallNotesDepartments` requires an enrolled employee; a gate must admit everyone its link is SENT to.** Fires when an unregistered domain user calls it, or you put a link to a gated page in an email. [Detail](docs/gotchas.md#g96-getcallnotesdepartments-requires-an-enrolled-employee)
- **Public form endpoints have no employee auth — the token is the credential, a fetched row is re-checked against it, and a string not shaped like a token is refused before any read.** Fires when you add logic to the public form endpoints. [Detail](docs/gotchas.md#g101-public-form-endpoints-have-no-employee-auth)
- **Form submissions are PHI and segregated, hashed, and consent-stamped — and a hash vouches only for the bytes it covers.** Fires when you touch the form submission pipeline, or choose where its PHI lives. [Detail](docs/gotchas.md#g102-form-submissions-are-phi-and-segregated-hashed)
- **The script's OAuth token goes only to a Google host — a fetch that carries it follows no redirect by itself.** Fires when you send `ScriptApp.getOAuthToken()` with a fetch. Verify: the SF-9 pins. [Detail](docs/gotchas.md#g174-the-script-s-oauth-token-goes-only-to-a-google-host)

### Escaping & injection

Every one of these guards an `innerHTML` sink or a template injection.

- **`buildCallNoteEmailHtml_` must `esc_` every user-supplied field.** Fires when you add a field to the call-note email builder. Verify: `test_cn_buildEmailHtml_escapesUserFields`. [Detail](docs/gotchas.md#g37-buildcallnoteemailhtml-must-esc-every-user-supplied-field)
- **Note marker formatting runs POST-escape, and its regexes are a client↔server MIRROR (operator 2026-08-25).** Fires when you add a formatting marker, or convert newlines. [Detail](docs/gotchas.md#g38-note-marker-formatting-runs-post-escape-and)
- **A client↔server MIRROR whose drift BLOCKS needs a BEHAVIOURAL pin — and the send finds the mirrored line WHOLE.** Fires when you mirror any value client↔server — ask first what a drift COSTS. [Detail](docs/gotchas.md#g120-a-client-server-mirror-whose-drift)
- **Metrics client must `esc()` every server string before `innerHTML`.** Fires when you render a server string into the Metrics DOM. [Detail](docs/gotchas.md#g39-metrics-client-must-esc-every-server-string)
- **Intake email builders must `esc_` every patient field; the justification is the ONE raw exception.** Fires when you add a field to an intake email builder. [Detail](docs/gotchas.md#g44-intake-email-builders-must-esc-every-patient)
- **A value written to a `data-*` attribute comes back DECODED — never re-render it raw.** Fires when a value round-trips through a `data-*` attribute back into `innerHTML`. [Detail](docs/gotchas.md#g49-a-value-written-to-a-data-attribute)
- **`form_public.html` must inject `FORM_TOKEN` via the unescaped `<?!=` scriptlet.** Fires when you inject a value into `form_public.html`, or write `<?` in a JS comment. [Detail](docs/gotchas.md#g108-form-public-html-must-inject-form-token)
- **An escape-first renderer must match the ESCAPED marker (`&gt;`, not `>`).** Fires when you add or change a markdown rule in `kbMd_` or any escape-then-format pass. Verify: M1-R1. [Detail](docs/gotchas.md#g160-an-escape-first-renderer-must-match-escaped-markers)
- **`form_public.html`'s local `esc()` escapes quotes (F cycle-8).** Fires when you "simplify" the public page’s local `esc()`. [Detail](docs/gotchas.md#g110-form-public-html-s-local-esc-escapes)

### Locks, caches & invalidation

Who waits for whom, and what goes stale.

- **ScriptLock around every mutating op — the CALLER is checked before the lock, work that changes nothing runs before it, a rep's note saves hold that rep's lease instead, and an admin save sends what its page loaded so the server writes only the difference.** Fires when you add a server function that writes to a sheet, replaces a stored setting from a form, or a stamp called from a trigger's error path. [Detail](docs/gotchas.md#g17-scriptlock-around-every-mutating-op)
- **A positional write at `getLastRow() + 1` THROWS once the tab outgrows its 1000-row grid, and a purge that empties a tab throws on its LAST delete — use `appendRowsSafe_` / `appendRowsTextSafe_`, and replace a table with `sheetReplaceBody_`.** Fires when you write a block at the next free row, into a new spreadsheet, or into a tab you just cleared, replace a table, or delete rows in bulk. Verify: the F4 derived net + the C1/C5 pins + the TC-01/ADM-05 drives. [Detail](docs/gotchas.md#g145-a-positional-write-at-getlastrow-1)
- **A row fetched by INDEX after an unlocked column scan must still carry the key it was found by.** Fires when you add a scan-then-fetch lookup that can run without the lock. Verify: the FORM-1 drive + the Seams F6 drive. [Detail](docs/gotchas.md#g164-a-row-fetched-by-index-must-carry-its-key)
- **Roster cache invalidation + key bump.** Fires when you edit an Employees column, or change the `EMP` enum shape. [Detail](docs/gotchas.md#g19-roster-cache-invalidation-key-bump)
- **`timeToMins_` returns `null`, never `NaN` — and an ARITHMETIC caller must guard EXPLICITLY.** Fires when you do arithmetic on `timeToMins_` output. Verify: the A3 behavioural + caller-shape tripwires and the `timeToMins_nullOnUnparseable` smoke test. [Detail](docs/gotchas.md#g55-timetomins-returns-null-never-nan-and-an)
- **A per-rep result cache on a surface that lists TASKS owes an invalidation from every flow that completes, creates or withdraws one, in every window.** Fires when a flow creates, withdraws or completes a task that a cached list names. [Detail](docs/gotchas.md#g67-a-per-rep-result-cache-on-a)
- **Late `google.script.run` answers guard on the request they answer — a Call Notes loader on `currentView`, a viewer on its open, and a read asked before a punch or a note action answers nothing after it.** Fires when you add a Call Notes loader or viewer, or handle a structured `{error}`. Verify: the C17-5 pin. [Detail](docs/gotchas.md#g81-late-google-script-run-successhandlers-in-call)
- **Tag admin operations hold the global ScriptLock across all enrolled rep Sheets.** Fires when you add reps in volume, or add a cross-rep tag transform. [Detail](docs/gotchas.md#g90-tag-admin-operations-hold-the-global-scriptlock)
- **Clock view coverage strip is SWR-cached per day (cycle-9 M-6).** Fires when you cache the Clock coverage strip. [Detail](docs/gotchas.md#g104-clock-view-coverage-strip-is-swr-cached)
- **`getMyMetrics` is ALSO server-result-cached (L-1).** Fires when you wonder why a Metrics re-enter costs nothing. [Detail](docs/gotchas.md#g105-getmymetrics-is-also-server-result-cached-l)
- **A repaint cache keyed per HOST dies with the host — and an answer belongs to the input it was computed for.** Fires when you cache anything per host or panel, paint an async response by looking its target up by id after the wait, or keep a computed answer beside an input a person can still edit. Verify: the K6 + K2 DOM pin. [Detail](docs/gotchas.md#g147-a-repaint-cache-keyed-per-host-dies)
- **A stamp that EXPIRES at the threshold you measure against cannot say how far past it you are, and a stamp a later action OVERWRITES cannot date the earlier one.** Fires when you build a "for how long" check on a cache entry, a heartbeat or any expiring stamp, or measure from a cell more than one action writes. Verify: the B8 pins. [Detail](docs/gotchas.md#g172-a-presence-stamp-that-expires-at-the-threshold)
- **A ScriptCache entry is shared by HEAD and every versioned deployment — never cache a value that depends on the code version; and a `put` over 100 KB throws.** Fires when you cache a value derived from the code, or from anything a deployment changes, or a payload that grows with the team or the year. Verify: BCN-1/BCN-1b. [Detail](docs/gotchas.md#g157-scriptcache-is-shared-by-every-deployment)
- **Never cache a FAILURE as a value.** Fires when a failure handler assigns a default into a cache slot, or you load a library at run time. Verify: the F-06 DOM pin. [Detail](docs/gotchas.md#g129-never-cache-a-failure-as-a-value)

### Honest failure — a degraded read must never read as data

The recurring shape: a `catch` that returns 0, or a plausible substitute for a missing value. Both become data the moment they render.

- **A diagnostic that can never be clean is worse than none — and so is a task list that can never be finished.** Fires when you tone a health card off a count, set a caution flag from something that is permanently true in production, or count a task nobody can do. [Detail](docs/gotchas.md#g02-a-diagnostic-that-can-never-be-clean)
- **CDR enrichment in `managerGetShiftStats` is best-effort — and says so: a failed read ships `cdrUnavailable` and is never cached.** Fires when the CDR store is unreachable and shift-stats still render. [Detail](docs/gotchas.md#g05-cdr-enrichment-in-managergetshiftstats-is-best-effort)
- **An operator-maintained data source that a DECISION ENGINE reads needs a shape check, and the fail direction on unreadable data must be CHOSEN — a parser that REMOVES what it understood fails on what is left, never drops it.** Fires when an engine reads operator-maintained data it cannot parse, or strips the parts it recognises. Verify: the K1 + K3 pins + the KB-1/KB2-1..5 drives. [Detail](docs/gotchas.md#g41-an-operator-maintained-data-source-that-a)
- **A failed note-count read must be SURFACED, never rendered as 0 (cycle-12 F5).** Fires when a note-count read fails and a coverage surface still renders. [Detail](docs/gotchas.md#g48-a-failed-note-count-read-must-be)
- **A best-effort overlay whose ABSENCE is reassuring must announce itself — and every automation job ends through ONE run-outcome contract, `runAutomationJob_`.** Fires when you wrap an overlay read in a bare `catch`, skip a source you could not read, or add an automation job. [Detail](docs/gotchas.md#g53-a-best-effort-overlay-whose-absence-is)
- **An UNKNOWN duration is not the same as an elapsed one, and a LOWER BOUND is not a length.** Fires when a duration needs two timestamps and one is missing. [Detail](docs/gotchas.md#g54-an-unknown-duration-is-not-the-same)
- **A per-day SERIES must tell "no data" apart from a real zero.** Fires when you fill a fixed-length series from a keyed map, or default a missing datum for a chart. Verify: the F-48 three-state assertion + the `renderEmpSparkline_` drive + the fixture's own null day + the M9 sweep. [Detail](docs/gotchas.md#g136-a-per-day-series-must-tell-no-data)
- **A computed ZERO that could mean three different things must say WHICH.** Fires when you record or render a zero a reader could reach by more than one route. Verify: the `previewPtoAccruals` pin + the D2 pins. [Detail](docs/gotchas.md#g114-a-zero-that-could-mean-three-different)
- **A CONFIG seed that is a PLAUSIBLE substitute for real config is worse than no seed — and a FALLBACK is the same shape.** Fires when you seed a default or write a fallback — ask what it produces when nobody replaces it, and whether the store was UNSET or merely unreachable. Verify: the NO-seed pin + the A3 pin. [Detail](docs/gotchas.md#g122-a-config-seed-that-is-a)
- **"Not found" and "could not look up" are DIFFERENT answers — and so are "partly found" and "could not check".** Fires when a lookup's miss and its failure share one return value, or a check that could not run shares an answer with one that passed. Verify: the F-15 geocoder pin + the M7 pin + the K5 pins + the KB2-3 pin. [Detail](docs/gotchas.md#g128-not-found-and-could-not-look-up)
- **A job that CLOSES a period must RECONCILE it afterwards — a recurring job's window starts where its LAST run ended, and a run that failed for one person does not move theirs.** Fires when a job stamps a period as done and never looks again, or computes its window from the clock alone. Verify: the R reconcile pin + the editor suite's 2026-08 replay. [Detail](docs/gotchas.md#g115-a-job-that-closes-a-period-must)
- **A diagnostic that names the WRONG source is worse than a vague one — it is actionable, and the action is destructive; a remedy that does not work is the same defect.** Fires when a read fails and you write the message — ask what the reader will CHANGE if they believe it literally. Verify: T7-3 + the T7 DOM pin + INV-238 + the A5 pin + the cycle-23 DRV/QA-1 drives. [Detail](docs/gotchas.md#g142-a-diagnostic-that-names-the-wrong-source)
- **A health surface that derives its OWN subset of the list the dot counts can read clean under a red dot.** Fires when two surfaces report the same health, or you add a problem kind. Verify: the A2 driven pin. [Detail](docs/gotchas.md#g151-a-health-surface-that-derives-its-own-subset)
- **A bounded tail scan's ABSENCE is evidence only inside the window it read.** Fires when a check reads a bounded tail and treats "not found" as "did not happen". Verify: the A1 pins + FU-B6d. [Detail](docs/gotchas.md#g152-a-bounded-tail-scans-absence-is-evidence)
- **A grant EARNED by a period that is already covered must apply FORWARD, and a revoke clears the key that granted it.** Fires when you grant, waive or reward something computed from a period's results. Verify: the QA2-1 drive. [Detail](docs/gotchas.md#g165-a-grant-earned-by-a-covered-period-applies-forward)
- **A RECOVERY is not a PREVENTION, and shipping one can make the other feel done (operator 2026-09-15).** Fires when you fix a "the data arrived too late" bug — ask separately what made it late. Verify: the T open-punch pin. [Detail](docs/gotchas.md#g117-a-recovery-is-not-a-prevention)

### Punch, PTO & roster semantics

The payroll-facing rules. Getting one wrong costs money or a balance.

- **Roster INCLUSION goes through `empRosterEmail_(row)` — the one predicate; a PAYROLL walk uses `payrollSubjectId_(row)`, and who a holiday credits is `payHolidayCovers_`.** Fires when you read the roster email column to decide who counts as a person, or walk the roster for payroll. [Detail](docs/gotchas.md#g03-roster-inclusion-goes-through-emprosteremail-row-the)
- **Timesheet rows are in APPEND order, not time order.** Fires when you consume same-day punch rows. Verify: `test_getTodayPunches_sortsOutOfOrderBackfill`. [Detail](docs/gotchas.md#g14-timesheet-rows-are-in-append-order-not)
- **The live punch path enforces the client's own state machine; Day Edit reconciles duplicates — only as losslessly as its input, so the day ships the OPEN break and every STRAY stamp.** Fires when you add a punch path, reconcile a day, or change what the Day Edit prefill carries. Verify: the T1/F5 pins. [Detail](docs/gotchas.md#g15-the-live-punch-path-enforces-the-client)
- **`calcHours_` wraps `out < in` as overnight; an EQUAL minute pair is ZERO hours.** Fires when you compare two clock stamps at minute granularity, or add a clock writer. Verify: the A1 equal-minute cases, the `managerClockOrderError_` pin, `calcHours_equalMinuteIsZeroNotADay`. [Detail](docs/gotchas.md#g127-calchours-wraps-out-in-as-overnight)
- **`PtoEnabled` defaults to TRUE.** Fires when you touch PTO display OR the deduction. [Detail](docs/gotchas.md#g20-ptoenabled-defaults-to-true)
- **Sick leave is UI-removed but backend-dormant (deferred #2 / C1).** Fires when you are tempted to re-add `Sick Leave` to `TIME_OFF_TYPES`. [Detail](docs/gotchas.md#g21-sick-leave-is-ui-removed-but-backend)
- **PTO balance transitions — un-approving restores what the approval TOOK (the row's `Deducted` cell), not what the type implies.** Fires when you change a time-off status. Verify: the TC-04 drive. [Detail](docs/gotchas.md#g27-pto-balance-transitions)
- **Time-off submit has a duplicate-date guard + leave-type whitelist — and every write across a range of days asks the closed-day rule (no weekend, no company holiday).** Fires when you add a time-off submit path, or any write across a range of days. [Detail](docs/gotchas.md#g28-time-off-submit-has-a-duplicate-date)
- **Bi-weekly anchor read — the anchor is the org's, and every biweekly rep reads it (cycle 25 F18).** Fires when you blank or add a biweekly `PayAnchor` cell. [Detail](docs/gotchas.md#g29-bi-weekly-anchor-read)
- **Future punches are rejected by `recordPunch`.** Fires when you add a punch writer. [Detail](docs/gotchas.md#g30-future-punches-are-rejected-by-recordpunch)
- **Min-interval debounce on live punches only.** Fires when you wonder why an adjustment lands 2s after a punch. [Detail](docs/gotchas.md#g31-min-interval-debounce-on-live-punches-only)
- **Self-undo is narrow on purpose — only ever the day's last punch.** Fires when you widen what a rep may delete themselves. [Detail](docs/gotchas.md#g32-self-undo-is-narrow-on-purpose)
- **A schedule consumer that reads `breaks` must SUBTRACT them, and a DRAFT preview goes through the ONE resolver — the Coverage planner counted a rep on lunch as PRESENT until 2026-09-03.** Fires when a schedule consumer reads `sched.breaks`, or previews an unsaved draft. Verify: BCV-1. [Detail](docs/gotchas.md#g59-the-coverage-planner-counted-a-rep-on)
- **`LEAVE_DEDUCTION_CLIENT` mirrors the server's `getLeaveDeduction_` exactly.** Fires when you add a leave type. [Detail](docs/gotchas.md#g103-leave-deduction-client-mirrors-the-server-s)
- **An adjustment that names a punch TYPE on a day that may hold several must say WHICH — add, or correct the one at HH:MM; a writer that cannot tell REFUSES.** Fires when a write identifies a punch by its type. Verify: the TC-02 pins. [Detail](docs/gotchas.md#g163-an-adjustment-that-names-a-type-must-say-which)
- **A half day is neither a day off nor a normal day, and it has NO fixed start — it is graded on HOURS WORKED (at least `PTO_HOURS_PER_DAY / 2`), never on its start or lunch.** Fires when you read approved time off, or grade or remind against a schedule. Verify: the T5 pins. [Detail](docs/gotchas.md#g154-a-half-day-has-no-fixed-start)

### Email, audit rows & digests

What leaves the building, who it looks like it is from, and what the shared log may carry.

- **Fire-and-forget email — and a reply on a thread is a send: both resolved replies called `replyAll` themselves, past `MAIL_BCC_ALL` and the mail sweep, until `appReplyAll_` (cycle 26 F33).** Fires when you add a rep-initiated send or a thread reply, or put mail inside a lock. [Detail](docs/gotchas.md#g34-fire-and-forget-email)
- **`CN_EMAIL_PALETTE` is hand-resolved from design tokens.** Fires when a palette value moves, or you add colour to an email. [Detail](docs/gotchas.md#g75-cn-email-palette-is-hand-resolved-from)
- **EOD digest runs hourly and matches each rep's local EOD hour — every job that sends ROUTINE mail asks `mailRunToday_` first, and every automated email asks its recipient's choice (`notifyKeep_`).** Fires when you change the EOD hour or its trigger, or add a scheduled job that sends mail. [Detail](docs/gotchas.md#g79-eod-digest-runs-hourly-and-matches-each)
- **Personal-sheet sync failures log to the audit trail.** Fires when a rep’s personal Sheet drifts from the ADP source of truth. [Detail](docs/gotchas.md#g89-personal-sheet-sync-failures-log-to-the)
- **Training questions email managers immediately.** Fires when a note is flagged `training` with a question. [Detail](docs/gotchas.md#g92-training-questions-email-managers-immediately)
- **A heuristic that CLOSES work must fail toward "a person should look".** Fires when an automatic rule ends a task or moves it out of view. Verify: the D-2 rule grid. [Detail](docs/gotchas.md#g159-a-heuristic-that-closes-work-fails-toward-a-look)
- **The first message of a thread is not the thread.** Fires when you read a mail thread as one request, reply on one, or act on one from a card. Verify: the M5 pins + FU-B7b. [Detail](docs/gotchas.md#g155-the-first-message-is-not-the-thread)

### CDR / Metrics contract

A foreign spreadsheet owned by another repo. Its shape is a constraint, not a choice.

- **CDR duration columns MUST use `getDisplayValues()`.** Fires when you read any CDR duration column (TTT col I, ATT col J). [Detail](docs/gotchas.md#g00-cdr-duration-columns-must-use-getdisplayvalues)
- **DQE has ONE row per (agent, date).** Fires when you try to break a rep metric down by queue, or read `CDR.QUEUE_EXT`. [Detail](docs/gotchas.md#g01-dqe-has-one-row-per-agent-date)
- **Metrics enters call `stopClock` to avoid an interval leak.** Fires when you add a view enter that leaves the Clock view. [Detail](docs/gotchas.md#g106-metrics-enters-call-stopclock-to-avoid-an)
- **The holiday calendar is the CDR Report's `Company Holidays` tab, read through ONE accessor (`getCompanyHolidays_`) that REPLACES the federal list rather than adding to it (H1, 2026-09-17).** Fires when you compute a "previous workday", walk business days, or read `getUsHolidays_` directly. Verify: the H1-1..H1-5 pins + `test_companyHolidays_*` + the F-08/F-09 pins. [Detail](docs/gotchas.md#g123-the-holiday-calendar-is-the-cdr-report-s)
- **Answer % is the Department Dashboard's formula (`answered / (answered + missed)`), and the target, amber band and team-average exclusions come from the dashboard's published `Dashboard Standards` tab -- a null standard renders NO tone, line or badge, never a hand-carried number (H2, 2026-09-17).** Fires when you compute or tone an answer rate, add a KPI band, or read `CONFIG` for a threshold. Verify: the H2-1..H2-4 pins + the F-07/F-08/F-32/F-35 pins + the M1 pin + more in the detail. [Detail](docs/gotchas.md#g124-answer-is-the-dashboard-s-formula-and)
- **A DQE read is bounded by a date-column SPAN, never a tail scan, and a bare Sheets serial in the Date column is a date, not a dropped row (H3, 2026-09-17).** Fires when you read a dated CDR tab, add a DQE reader, or touch `cdrRowDateIso_`. Verify: the H3-1..H3-4 pins + `test_metrics_cdrRowDateIso_serial`. [Detail](docs/gotchas.md#g125-a-dqe-read-is-bounded-by-a-span)
- **A NULL a payload ships is a RULE one helper decides, never a per-consumer default.** Fires when two surfaces read the same shipped field, or a client string interpolates a server number with a `|| N`. Verify: the F-07 grid pin + the F-08 `threshold || \d` ban. [Detail](docs/gotchas.md#g131-a-null-a-payload-ships-is-a-rule)
- **A period-to-date window over a LAGGED source counts days of DATA, not of calendar.** Fires when you compare a to-date window with an earlier one, or project one forward, over a source that lags. Verify: the `dashboardPrevRange_` / `dashboardPeriodRange_` pins + the M2/M8 endpoint pin. [Detail](docs/gotchas.md#g148-a-lagged-source-s-windows-count-days)

### Intake contracts

A clinical recommendation engine reads these values. Changing one changes what is recommended.

- **Intake Offerings catalog is read `A2:F` in a FIXED column order.** Fires when you reorder an Offerings column, or retire a catalog row. [Detail](docs/gotchas.md#g40-intake-offerings-catalog-is-read-a2-f)
- **Intake PPD controls are engine-safe via CANONICAL-ENGLISH VALUES, not free-text (redesign Phase 2).** Fires when you change a PPD control value, or renumber a question. [Detail](docs/gotchas.md#g42-intake-ppd-controls-are-engine-safe-via)
- **The intake email's LABELS come from the SERVER's English bank, never the payload.** Fires when you touch either intake collector, the ES bank, or a question bank on either side. Verify: INTK-EN + INTK-EN-DOM + the F-27 mirror/walk pin. [Detail](docs/gotchas.md#g43-the-intake-payload-s-labels-are-always)
- **Intake PMD/PAP layout is duplicated client↔server.** Fires when you add or remove a PMD/PAP question. [Detail](docs/gotchas.md#g45-intake-pmd-pap-layout-is-duplicated-client)
- **Intake account Yes/No toggles read/write through `.intk-yn` groups (deferred #10).** Fires when you add an account Yes/No field. [Detail](docs/gotchas.md#g46-intake-account-yes-no-toggles-read-write)
- **Read an operator's word or a rep's number by TOKEN, never by character.** Fires when you parse free text an engine acts on, or colour it. Verify: the I2/I3 pins + FU-B8b. [Detail](docs/gotchas.md#g156-read-a-word-or-a-number-by-token)
- **What belongs to the PATIENT on a form but lives outside its fields — attached images, a card suggestion, the saved-draft id, the amendment — is reset in ONE helper on every path that replaces the form's subject.** Fires when you add state beside a form's fields, or a path that fills a form from somewhere else. Verify: the F1 derived net + the F1 / F19 DOM drives. [Detail](docs/gotchas.md#g173-what-belongs-to-the-patient-on-a-form)

### Call Notes contracts

The hot path: the form, the cards, the composer, the per-rep store.

- **Call Notes Sheet enrollment — one-click auto-provision (or manual).** Fires when a rep has no Call Notes panel, or you read roster column L. [Detail](docs/gotchas.md#g47-call-notes-sheet-enrollment-one-click-auto)
- **`Notes` tab provisions on first touch.** Fires when you change `CN_HEADERS`. [Detail](docs/gotchas.md#g74-notes-tab-provisions-on-first-touch)
- **Clipboard API often fails in HtmlService iframes — a copy helper that cannot report FAILURE is one that lies, and a toast that claims the copy rides its outcome.** Fires when you copy anything to the clipboard, write a fallback for one, or announce one. Verify: the T5-1 derived sweep + the T4/T5 DOM pins + the CNUI-07 DOM pin. [Detail](docs/gotchas.md#g76-clipboard-api-often-fails-in-htmlservice-iframes)
- **Call-notes flag enum vs. blank.** Fires when you write to `FlagType` or `Resolved`. [Detail](docs/gotchas.md#g78-call-notes-flag-enum-vs-blank)
- **`SubformData` (column P) is a generic per-note metadata JSON blob.** Fires when you add per-note metadata, or append to a `subformData` array. [Detail](docs/gotchas.md#g80-subformdata-column-p-is-a-generic-per)
- **`cnRenderSubforms_` is shape-keyed via `host.dataset.shapeKey`.** Fires when a subform re-render could wipe in-progress values. [Detail](docs/gotchas.md#g82-cnrendersubforms-is-shape-keyed-via-host-dataset)
- **`cnToggleComposerDept_` updates the modal in place, no full re-render.** Fires when you add dept-dependent UI to the composer. [Detail](docs/gotchas.md#g83-cntogglecomposerdept-updates-the-modal-in-place-no)
- **Optimistic UI for submit / flag / resolve on Call Notes — a refresh that predates an action is dropped, and an optimistic undo claims and restores only on the server's answer.** Fires when you add an optimistic action to a note card, or touch `cnRefreshRollingStack_`. Verify: the C10 DOM pin. [Detail](docs/gotchas.md#g84-optimistic-ui-for-submit-flag-resolve-on)
- **Form-completion timer is persisted to localStorage.** Fires when you add a form-clearing path. [Detail](docs/gotchas.md#g85-form-completion-timer-is-persisted-to-localstorage)
- **Sticky form draft is auto-saved on every input — every completion clears it through `cnCompleteComposeFlow_`, and the ONE slot is never loaded, cleared or written over by a window that did not write it.** Fires when you add a form-clearing or note-completing path (the draft is separate from the timer), or write to the draft slot from anywhere but the form. Verify: the C4, C11 and CNUI-01 DOM pins. [Detail](docs/gotchas.md#g86-sticky-form-draft-is-auto-saved-on)
- **CN card buttons use `data-cn-action` delegation, not inline onclick — and an action a pointer reaches needs a keyboard path and a name.** Fires when you add a card button or a keyboard handler to a CN view. [Detail](docs/gotchas.md#g91-cn-card-buttons-use-data-cn-action)
- **An `onclick` LITERAL cannot carry a name: `esc()` has already encoded the apostrophe, so the `.replace(/'/g, "\\'")` beside it is a no-op and the button throws on click (Batch 5, 2026-09-18).** Fires when you build a handler call by string concatenation. Verify: the F-17 pin. [Detail](docs/gotchas.md#g133-an-onclick-literal-cannot-carry-a-name)
- **`setCallNoteFlag` accepts an optional `trainingQuestion`.** Fires when you flag an existing note as training from a card. [Detail](docs/gotchas.md#g93-setcallnoteflag-accepts-an-optional-trainingquestion)
- **`getMyCallNotesRange` caps at 90 days — mirrored client-side and pinned against the server literal.** Fires when you widen a History range, or touch the History loader. Verify: the C3 Node + DOM pins. [Detail](docs/gotchas.md#g94-getmycallnotesrange-caps-at-90-days)
- **Call-note delete window.** Fires when a rep asks why they cannot delete an older note. [Detail](docs/gotchas.md#g95-call-note-delete-window)
- **Call Notes ambient polling stops on tool switch.** Fires when you navigate between tools with a CN poller running. [Detail](docs/gotchas.md#g97-call-notes-ambient-polling-stops-on-tool)
- **The Log rolling stack live-refreshes (#3).** Fires when a note is logged in another window. [Detail](docs/gotchas.md#g98-the-log-rolling-stack-live-refreshes-3)
- **Call Notes form fields are contenteditable `.ce` divs, not input/textarea.** Fires when you read or write a CN form field, or add a document-level key handler. [Detail](docs/gotchas.md#g111-call-notes-form-fields-are-contenteditable-ce)

### Shell: overlays, navigation & client state

The iframe sandbox, the overlay lifecycle, and what persists per browser.

- **An `outerHTML` patch replaces ONE element, so that element must contain everything its renderer emits (operator 2026-08-31).** Fires when a renderer grows a new sibling and something patches it by id. Verify: the BIZ-3 wrapper-shape assertion. [Detail](docs/gotchas.md#g66-an-outerhtml-patch-replaces-one-element-so)
- **An ASYNC prefill must fill only the fields the user has not typed into, and a FAILED prefill must not leave a saveable blank form (operator 2026-09-03).** Fires when a modal prefills asynchronously. Verify: the Day Edit DOM test. [Detail](docs/gotchas.md#g68-an-async-prefill-must-fill-only-the)
- **An ASYNC loader that re-renders a view DESTROYS what the user has typed into it, and restoring the VALUES is not enough — focus and the caret go with the nodes.** Fires when a background loader, or the reload after an action, re-renders a view that contains an input. Verify: the T1 input-survival pin + the K6/D6/D7 DOM pins. [Detail](docs/gotchas.md#g141-an-async-loader-that-re-renders-a-view)
- **`location.reload()` reloads the IFRAME, not the app, and that URL is session-bound — `reloadApp_`'s two fallbacks are the only ones allowed.** Fires when client code navigates or reloads the app. Verify: BCN-3 + the F-14 budget pin. [Detail](docs/gotchas.md#g69-location-reload-reloads-the-iframe-not-the)
- **A class-wide attribute write assumes every member of the class is yours (operator 2026-08-11).** Fires when a writer selects by a class that something else borrows for its looks. [Detail](docs/gotchas.md#g70-a-class-wide-attribute-write-assumes-every)
- **`showToast(msg, type)` normalizes the variant.** Fires when you call `showToast`. [Detail](docs/gotchas.md#g77-showtoast-msg-type-normalizes-the-variant-pass)
- **Sidebar badge selectors use `data-tool`, not `data-view` — and a badge goes on EVERY nav form.** Fires when a badge poller queries the sidebar. [Detail](docs/gotchas.md#g99-sidebar-badge-selectors-use-data-tool-not)
- **Modals close on Escape THROUGH their close hook — and EVERY overlay opens via `ensureOverlay` and closes via `closeOverlay`, a close button and a save included.** Fires when you create an overlay dynamically, or open/close one by hand. Verify: the F-40/F-30 pin + the derived overlay net. [Detail](docs/gotchas.md#g100-modals-close-on-escape-through-their-close)
- **`ensureOverlay` REWRITES `className`, so a second class on an overlay is lost unless it rides `extraClass`.** Fires when you route an overlay that carries any class beyond `overlay` through `ensureOverlay`. Verify: the F-40 hover-mode carry. [Detail](docs/gotchas.md#g134-ensureoverlay-rewrites-classname-so-a-second)
- **A blocked `window.open` returns NULL — it does not throw, so a `catch` around it can never see the block.** Fires when you open a window or tab, especially after an async RPC (outside the user gesture, where blockers fire). Verify: the F-37 return check + the F-36 link-first order + the U1/U3 pins + the F59 drive. [Detail](docs/gotchas.md#g135-a-blocked-window-open-returns-null)
- **A registered `onClose` hook OWNS the close, removal included.** Fires when you register an `onClose` hook, or add a dynamic overlay. Verify: the F-02 DOM close-path pin, which sweeps every registered hook. [Detail](docs/gotchas.md#g130-a-registered-onclose-hook-owns-the-close)
- **A close that DISCARDS typed work must ASK — an editor overlay opens with `unsaved`, and a page with typed work registers a leave guard.** Fires when you add an overlay a person types into, or a close path to one. Verify: the UI-ESC Node pin + DOM drives. [Detail](docs/gotchas.md#g166-a-close-that-discards-typed-work-must-ask)
- **Apps Script's HtmlService iframe sandboxes `window.location.search`.** Fires when client code reads the URL or the app’s own address. Verify: a Node tripwire. [Detail](docs/gotchas.md#g107-apps-script-s-htmlservice-iframe-sandboxes-window)
- **`form_public.html`'s signature canvas must be resized when its section becomes visible.** Fires when a hidden section containing a canvas becomes visible. [Detail](docs/gotchas.md#g109-form-public-html-s-signature-canvas-must)
- **Client-side persistence is localStorage only, every key `ums…`-prefixed and every read/write in a try/catch.** Fires when you add a client-side persisted key, or put a new field in a stored draft. [Detail](docs/gotchas.md#g112-client-side-localstorage-keys)

### CSS & layout

Nearly all of these were found by MEASUREMENT, not by reading. A squeezed layout and an overflowing one look identical in a screenshot.

- **`:root[data-compact]` is the POP-OUT, not a viewport breakpoint (A2, cycle-13; FOUR MORE instances found and fixed in cycle-16 F3).** Fires when you write a fixed multi-column grid with a `data-compact` override. Verify: the A2 tripwire. [Detail](docs/gotchas.md#g50-root-data-compact-is-the-pop-out)
- **`color-mix` for a SEMANTIC colour must interpolate `in oklab`, never `in oklch` — and a dark-mode `-deep` tone mixes toward the ink.** Fires when you add or "correct" a `-deep` colour alias. [Detail](docs/gotchas.md#g56-color-mix-for-a-semantic-colour-must)
- **A `var(--x, fallback)` on a token the tokens partial DEFINES is banned (design handoff C4, PR 1 — 2026-09-02).** Fires when you write `var(--x, fallback)` on a defined token, or a canvas fallback. Verify: the P2 ribbon-token pin. [Detail](docs/gotchas.md#g57-a-var-x-fallback-on-a-token)
- **Text on a FIXED-palette surface must use a fixed colour, not a theme token — a stored canvas, a picture of an email and a native control (drawn by `color-scheme`) are such surfaces.** Fires when text sits on a surface whose palette does not flip with the theme, or you draw anything exported or printed. [Detail](docs/gotchas.md#g58-text-on-a-fixed-palette-surface-must)
- **A `max-height` on a GRID CONTAINER does not constrain its row (V-9, cycle-12 visual audit).** Fires when you cap a grid that must also hug short content. [Detail](docs/gotchas.md#g60-a-max-height-on-a-grid-container)
- **The app has ONE primary-button vocabulary: `--accent` green — and a primary or link that carries text takes `--accent-ink`.** Fires when you add a primary action. [Detail](docs/gotchas.md#g61-the-app-has-one-primary-button-vocabulary)
- **A state that can be ZERO must not be painted in a SURFACE colour (V-10, cycle-12).** Fires when a chart state can legitimately be zero. [Detail](docs/gotchas.md#g62-a-state-that-can-be-zero-must)
- **Two chip rows with the same shape must not do different things, nor count different populations.** Fires when two chip rows share a shape but not a behaviour. [Detail](docs/gotchas.md#g63-two-chip-rows-with-the-same-shape)
- **The app prints through ONE `@media print` block, and its non-obvious rules are load-bearing — printing one subject is a rule in that block, never a second block.** Fires when you change what prints, or hide chrome from the printout. Verify: `print-check.mjs` + M4-P1 + MRD-8 + MRD-9. [Detail](docs/gotchas.md#g64-the-app-prints-through-one-media-print)
- **A pill tab strip must scroll inside itself, or it pushes the whole page sideways (operator 2026-08-11).** Fires when a pill strip can outgrow the viewport. [Detail](docs/gotchas.md#g71-a-pill-tab-strip-must-scroll-inside)
- **A squeezed layout and an overflowing one look alike — layout lessons are found by MEASUREMENT (`narrowText`, `tooNarrow`, a wide table cut below the shell's breakpoint).** Fires when a nowrap pill sits in a `1fr` track, you fight a shared descendant rule, or a flexible column shares a row it cannot wrap with fixed-width controls. [Detail](docs/gotchas.md#g72-two-layout-lessons-that-only-measurement-found)
- **The `hidden` attribute LOSES to any class rule that sets `display` (operator #2 batch, 2026-08-06 — MEASURED).** Fires when an element carries a display-setting class AND the `hidden` attribute. [Detail](docs/gotchas.md#g73-the-hidden-attribute-loses-to-any-class)
- **A class in the markup is a CLAIM that a rule exists for it.** Fires when you reuse a container class, or invent one. Verify: the T6 RATCHET + the `.kbd-sec` container pin + the `reference-drawer-*` and `manual-copy-*` scenarios. [Detail](docs/gotchas.md#g140-a-class-in-the-markup-is-a-claim)
- **Inline SVG is not encapsulated.** Fires when you insert SVG markup, or style one by element name. Verify: M3-D1 + M3-D3. [Detail](docs/gotchas.md#g161-inline-svg-is-not-encapsulated)
- **A sticky element stops at its scroll container's PADDING edge — its `top` is minus the scroller's padding, and a bar inside a view sticks below the tool tab strip (`--tool-tabs-h`).** Fires when you make anything sticky inside a padded scroller. Verify: M5a-FU2. [Detail](docs/gotchas.md#g162-a-sticky-element-stops-at-its-scroller-s-padding)
- **An `!important` custom property on `:root` LOSES to a plain declaration on `<body>`.** Fires when you override a token in a media block or a mode, or measure one. Verify: MRD-8 + `print-check.mjs`'s `bodyInk`. [Detail](docs/gotchas.md#g168-an-important-on-root-loses-to-a-declaration-on-body)
- **An inline SVG drawn TWICE must not share its ids.** Fires when an SVG with markers, gradients or clip paths is drawn in more than one place. Verify: MRD-8 + its DOM drive. [Detail](docs/gotchas.md#g169-a-diagram-drawn-twice-must-not-share-its-ids)
- **Text on a FILLED theme colour takes the token that flips with that fill.** Fires when you put text on `--accent`, `--good`, `--warn`, `--destructive` or `--info` — and a FILLED amber paints the lighter `--warn-fill`, `--warn` staying for amber text (operator 2026-11-02). Verify: the MRD-3/4/5 sweeps. [Detail](docs/gotchas.md#g170-text-on-a-filled-colour-takes-the-token-that-flips-with-it)
- **A visually hidden element is still POSITIONED.** Fires when you add a visually-hidden or absolutely positioned element inside a scrolling panel. Verify: the F67 pin; the height itself is measured in Chromium — every visual scenario reports `verticalRunawayPx` since cycle 25 F69. [Detail](docs/gotchas.md#g171-a-visually-hidden-absolute-element-escapes-its-scroller)

### Test & tooling hazards

Ways the suite can be green and wrong, and ways a tool can eat your work.

- **A declared-but-unread CONFIG key / enum member is a defect, not clutter (cycle-15 F1/F2).** Fires when you add a CONFIG key or an enum member. Verify: the F1 tripwire. [Detail](docs/gotchas.md#g04-a-declared-but-unread-config-key-enum)
- **Secrets via Script Properties, not CONFIG.** Fires when you add a secret, sheet id or recipient list. [Detail](docs/gotchas.md#g06-secrets-via-script-properties-not-config)
- **Script Properties are CAPPED — ~9KB per value, 500KB per store — so a key per rep or per job belongs in a sheet tab.** Fires when you write a JSON blob to a Script Property. [Detail](docs/gotchas.md#g07-script-properties-are-capped-9kb-per-value)
- **A test function defined TWICE silently wins, and the registration count stays right (Batch S, 2026-09-11).** Fires when you add a test to `Tests.js`. [Detail](docs/gotchas.md#g08-a-test-function-defined-twice-silently-wins)
- **A test fixture that writes DIRECTLY to a store behind a RESULT CACHE owes the production writer's invalidation (operator run, 2026-08-19).** Fires when you add a result cache, a fixture writes straight to a cached store, or a fixture clears a cache key by hand. Verify: an ordering assert + the F-31 pin. [Detail](docs/gotchas.md#g22-a-test-fixture-that-writes-directly-to)
- **A test that asserts on an aggregate computed from an APPEND-ONLY log inherits every SIBLING test's rows.** Fires when you assert on any running total, high-water mark, count or "latest N" drawn from the AuditLog; `_clearTestState(empId)` is the baseline. Verify: the reconcile-baseline pin, bite-checked for absence and for wrong ordering. [Detail](docs/gotchas.md#g139-a-test-that-asserts-on-an-aggregate)
- **`TEST_` prefix is the cleanup key — and outside a test run a `TEST_` roster row reads as blank, so a walk that reads the Employees tab itself wraps its rows in `rosterWithoutTestRows_`.** Fires when you name a production employee id, hand-offboard a TEST row, or read the Employees tab directly. Verify: the re-onboard/re-offboard + "test accounts" pins. [Detail](docs/gotchas.md#g24-test-prefix-is-the-cleanup-key)
- **A test that APPENDS to a gate property or a LIVE tab owes `cleanupTestData` a by-key backstop — and a value it replaces, an endpoint's write included, is stashed first.** Fires when a test writes outside the TEST_ rows' own tabs, or restores a Script Property in `finally`. Verify: the F-21/F-22 pin. [Detail](docs/gotchas.md#g132-a-test-that-appends-to-a-gate)
- **Read the server through `serverSource()` — never by FILENAME, and never by POSITION.** Fires when a pin reaches for server source: `'Code.js'` is an ALIAS for the fourteen files, and two declarations that were adjacent in one file no longer are. Verify: the F1a filename ban + F2c/F2d. [Detail](docs/gotchas.md#g113-read-the-server-through-serversource-never-by)
- **A bite-check ends in `git checkout`, so never run one against a file with uncommitted edits — `scripts/bite.sh` refuses one and puts the file back on every exit; SCOPE every mutation with `--fn <function>`; and a push is of a commit.** Fires when you bite-check a pin. Verify: the F1-followon guard-ordering pin, extended to the span guard. [Detail](docs/gotchas.md#g65-a-bite-check-ends-in-git-checkout)
- **Your test TOOLING lies in both directions — a green pin is not a checked one: ask what is true ONLY if it works, and DRIVE that.** Fires when you write a structural assertion, compare a value returned from the vm sandbox, or read a bite-check's verdict, or a matrix finding that will not reproduce. Verify: the FO-28-27 date sweep. [Detail](docs/gotchas.md#g116-your-test-tooling-lies-in-both)
- **A structural pin cannot see a ReferenceError — `no-undef` over the ONE global scope is the only static net for it — nor a syntax the browser cannot parse: every client script is held to ES2015.** Fires when you rely on source-shape pins over a function, or move a declaration out of the scope that uses it. Verify: `npm run lint:server`, bite-checked against the live `perDay` defect. [Detail](docs/gotchas.md#g118-a-structural-pin-cannot-see-a)
- **A static net that PRE-DECLARES names the runtime does not provide silences the class it exists to catch.** Fires when you add a name to an allowlist to make a linter quiet. Verify: the F-50 pin drives the derivation over manifests the repo does not have. [Detail](docs/gotchas.md#g137-a-static-net-that-pre-declares-names)
- **A pin whose NAME promises a behaviour must DRIVE it, and an assertion that cannot be made to fail is DELETED rather than dressed up (Batch 7, 2026-09-18).** Fires when you write a pin over a drivable function, and every time you read a NO BITE. Verify: the three rewritten pins + the width pin that says why it cannot be driven. [Detail](docs/gotchas.md#g138-a-pin-whose-name-promises-a-behaviour)
- **A store override that is READ but never ASSIGNED is not isolation.** Fires when you add a `_TEST_OVERRIDE_*` branch to a store resolver, or find a cleanup routine reaching into a production store to undo test writes. Verify: the `fixtures: every _TEST_OVERRIDE_*` pin, bite-checked three ways. [Detail](docs/gotchas.md#g119-a-store-override-that-is-read)
- **A client RPC with no mock fixture is invisible to the visual matrix, and the matrix is not in CI.** Fires when you add a `google.script.run` call, or a fixture. Verify: the two X1 pins. [Detail](docs/gotchas.md#g150-a-client-rpc-with-no-mock-fixture)

<!-- GOTCHA-INDEX:END -->

## Key Design Decisions

**The decisions themselves live in [`docs/design-decisions.md`](docs/design-decisions.md)**
— moved out of this file by Batch D1. This is the index: one line
each, one link on its own line, its text a title of at most 140 characters (Cycle 28 F75), linking to the entry. Read the index to find the decision; read the entry
for the reasoning, which is usually the part that matters.

- [Multi-tool registry with tab sub-navigation](docs/design-decisions.md#multi-tool-registry-with-tab-sub-navigation)
- [Tool view partials live in their own subfolder](docs/design-decisions.md#tool-view-partials-live-in-their-own-subfolder)
- [One `CONFIG` object](docs/design-decisions.md#one-config-object)
- [Audit log is append-only](docs/design-decisions.md#audit-log-is-append-only)
- [Best-effort email notifications](docs/design-decisions.md#best-effort-email-notifications)
- [The editor suite is SHARDED into three registrars, and its expected count is DERIVED (Batch S, 2026-09-11)](docs/design-decisions.md#the-editor-suite-is-sharded-into-three-registrars-and-its-ex)
- [Smoke vs. integration tests](docs/design-decisions.md#smoke-vs-integration-tests)
- [PTO bucket state lives in the Employees sheet](docs/design-decisions.md#pto-bucket-state-lives-in-the-employees-sheet)
- [Per-employee PTO opt-out via `EMP.PTO_ENABLED` column](docs/design-decisions.md#per-employee-pto-opt-out-via-emp-pto-enabled-column)
- [The accrual credit is idempotent on HOURS PAID, not on months processed — and the ledger is the audit row (operator 2026-09-15)](docs/design-decisions.md#the-accrual-credit-is-idempotent-on-hours-paid-not-on-months)
- [The accrual dry run shares the ONE resolver and writes nothing (`previewPtoAccruals`, operator 2026-09-14)](docs/design-decisions.md#the-accrual-dry-run-shares-the-one-resolver-and-writes-nothin)
- [Self-undo vs. Adjust split](docs/design-decisions.md#self-undo-vs-adjust-split)
- [Resuming a closed day CONVERTS the clock-out into a break — it never deletes it (B3, operator 2026-09-01 …](docs/design-decisions.md#resuming-a-closed-day-converts-the-clock-out-into-a-break-it)
- [Punch-adjustment requests are a TimeOffRequests-style queue (#4a)](docs/design-decisions.md#punch-adjustment-requests-are-a-timeoffrequests-style-queue)
- [`normalizeTime_` as the universal read shim](docs/design-decisions.md#normalizetime-as-the-universal-read-shim)
- [Timezone display split](docs/design-decisions.md#timezone-display-split)
- [Secrets via Script Properties](docs/design-decisions.md#secrets-via-script-properties)
- [Web app runs as the deployer, open to ANYONE_ANONYMOUS](docs/design-decisions.md#web-app-runs-as-the-deployer-open-to-anyone-anonymous)
- [Design tokens are the single source of truth for color, typography, radii, shadows, and motion](docs/design-decisions.md#design-tokens-are-the-single-source-of-truth-for-color-typog)
- [Colour palettes are a SECOND attribute overlay, orthogonal to light/dark (operator 2026-08-12)](docs/design-decisions.md#colour-palettes-are-a-second-attribute-overlay-orthogonal-to)
- [Dark mode is an attribute overlay, not a separate stylesheet](docs/design-decisions.md#dark-mode-is-an-attribute-overlay-not-a-separate-stylesheet)
- [Chrome icons are SVG via `icon(name, size)` from `script_icons.html`, never emoji](docs/design-decisions.md#chrome-icons-are-svg-via-icon-name-size-from-script-icons-ht)
- [The two Stage-0 partials are the shared foundation for future tools in this repo](docs/design-decisions.md#the-two-stage-0-partials-are-the-shared-foundation-for-futur)
- [Compact mode is a shell-level attribute, not per-tool CSS](docs/design-decisions.md#compact-mode-is-a-shell-level-attribute-not-per-tool-css)
- [Pop-out uses a PER-TOOL named window target](docs/design-decisions.md#pop-out-uses-a-per-tool-named-window-target)
- [Per-rep call-notes Sheets are the storage substrate](docs/design-decisions.md#per-rep-call-notes-sheets-are-the-storage-substrate)
- [Team-member onboarding is an Admin flow (operator request 2026-08-07, pre-pilot)](docs/design-decisions.md#team-member-onboarding-is-an-admin-flow-operator-request-202)
- [Settings live behind ONE gear, in a flyout panel (operator 2026-08-13)](docs/design-decisions.md#settings-live-behind-one-gear-in-a-flyout-panel-operator-202)
- [View-as is an ADMIN-ONLY, SESSION-ONLY, CLIENT-ONLY preview (operator 2026-08-13)](docs/design-decisions.md#view-as-is-an-admin-only-session-only-client-only-preview-op)
- [The slow tabs paint last-good INSTANTLY and refresh behind the pill (operator 2026-08-13 …](docs/design-decisions.md#the-slow-tabs-paint-last-good-instantly-and-refresh-behind-t)
- [Pre-pilot observability round (operator 2026-08-13 — "I want to know what is working, if any issues arise …](docs/design-decisions.md#pre-pilot-observability-round-operator-2026-08-13-i-want-to)
- [Deploy-version beacon — open clients PROMPT to reload after a New-version deploy (operator 2026-08-27)](docs/design-decisions.md#deploy-version-beacon-open-clients-prompt-to-reload-after-a)
- [Reminders are a SHELL capability, not a Clock-view one (operator 2026-08-11)](docs/design-decisions.md#reminders-are-a-shell-capability-not-a-clock-view-one-operat)
- [Two-way Sheet entry via the reconcile pass (#8)](docs/design-decisions.md#two-way-sheet-entry-via-the-reconcile-pass-8)
- [Two-stage email is the safety mechanism](docs/design-decisions.md#two-stage-email-is-the-safety-mechanism)
- [Auto-copy format is a CONFIG template](docs/design-decisions.md#auto-copy-format-is-a-config-template)
- [Client-side persistence is localStorage-based](docs/design-decisions.md#client-side-persistence-is-localstorage-based)
- [Optimistic UI is the perceived-speed mechanism for the Call Notes hot path](docs/design-decisions.md#optimistic-ui-is-the-perceived-speed-mechanism-for-the-call)
- [Pay statement — own-data payroll self-check (operator 2026-08-17)](docs/design-decisions.md#pay-statement-own-data-payroll-self-check-operator-2026-08-1)
- [Time / PTO merge (Round 2 · 8b) → ONE page (operator 2026-08-18)](docs/design-decisions.md#time-pto-merge-round-2-8b-one-page-operator-2026-08-18)
- [Day Edit modal on Live Status cards](docs/design-decisions.md#day-edit-modal-on-live-status-cards)
- [Team punches calendar (Manage → Manage Time, operator 2026-08-31)](docs/design-decisions.md#team-punches-calendar-manage-manage-time-operator-2026-08-31)
- [Manage Time is a GROUPED scroll — Needs you, then Periodic collapsed (design handoff PR 3, 2026-09-02)](docs/design-decisions.md#manage-time-is-a-grouped-scroll-needs-you-then-periodic-coll)
- [Personal pin is per-rep, capped at 3, stored in `subformData`](docs/design-decisions.md#personal-pin-is-per-rep-capped-at-3-stored-in-subformdata)
- [Auto-tag rules (operator 2026-08-13)](docs/design-decisions.md#auto-tag-rules-operator-2026-08-13)
- [Intake recommendation feedback (operator 2026-08-13)](docs/design-decisions.md#intake-recommendation-feedback-operator-2026-08-13)
- [Manager Q&A reply on training-flagged notes](docs/design-decisions.md#manager-q-a-reply-on-training-flagged-notes)
- [Manager comments on ANY note, not just training (item 9)](docs/design-decisions.md#manager-comments-on-any-note-not-just-training-item-9)
- [Automated notification emails are branded (item 2)](docs/design-decisions.md#automated-notification-emails-are-branded-item-2)
- [Email body restored to the UMS legacy aesthetic](docs/design-decisions.md#email-body-restored-to-the-ums-legacy-aesthetic)
- [Intake emails share the app's email chrome (operator 2026-08-11)](docs/design-decisions.md#intake-emails-share-the-app-s-email-chrome-operator-2026-08)
- [Department emails and state tax rates are editable via the Admin tab](docs/design-decisions.md#department-emails-and-state-tax-rates-are-editable-via-the-a)
- [Runtime feature toggles via a registry + the Admin tab](docs/design-decisions.md#runtime-feature-toggles-via-a-registry-the-admin-tab)
- [Stale-flag badge on the manager CN landing](docs/design-decisions.md#stale-flag-badge-on-the-manager-cn-landing)
- [Client-side undo window handles midnight wrap](docs/design-decisions.md#client-side-undo-window-handles-midnight-wrap)
- [Bulk approve/deny fires parallel RPCs](docs/design-decisions.md#bulk-approve-deny-fires-parallel-rpcs)
- [Dashboard analytics are computed from existing data](docs/design-decisions.md#dashboard-analytics-are-computed-from-existing-data)
- [PTO balance reconciliation (drift detection)](docs/design-decisions.md#pto-balance-reconciliation-drift-detection)
- [CN card actions use a primary/secondary split](docs/design-decisions.md#cn-card-actions-use-a-primary-secondary-split)
- [Card-level urgent toggle lives in the More menu](docs/design-decisions.md#card-level-urgent-toggle-lives-in-the-more-menu)
- [Email subforms are color-coded by type](docs/design-decisions.md#email-subforms-are-color-coded-by-type)
- [Email composer modal is draggable + resizable](docs/design-decisions.md#email-composer-modal-is-draggable-resizable)
- [Keyboard shortcuts accelerate the Call Notes hot path](docs/design-decisions.md#keyboard-shortcuts-accelerate-the-call-notes-hot-path)
- [Training Q&A tray surfaces manager answers on the Log view](docs/design-decisions.md#training-q-a-tray-surfaces-manager-answers-on-the-log-view)
- [History view supports date ranges](docs/design-decisions.md#history-view-supports-date-ranges)
- [Manager cross-rep search in Team Notes](docs/design-decisions.md#manager-cross-rep-search-in-team-notes)
- [Stats drill-down links to Per-Rep View](docs/design-decisions.md#stats-drill-down-links-to-per-rep-view)
- [Email department display on note cards](docs/design-decisions.md#email-department-display-on-note-cards)
- [A quoted price IS a commitment, so the picker inserts and the SEND re-verifies (OOP-B, operator 2026-09-16)](docs/design-decisions.md#a-quoted-price-is-a-commitment-so-the-picker-inserts-and)
- [Which eligibility restrictions LIFT out of pocket is a RULE, not a table (ELIG, operator 2026-09-16)](docs/design-decisions.md#which-eligibility-restrictions-lift-out-of-pocket-is-a-rule)
- [Price and area eligibility are ONE panel, because they are one question asked of one table (operator 2026-09-18)](docs/design-decisions.md#price-and-area-eligibility-are-one-panel-because-they-are)
- [The operator-maintained lookup tables are NAMED TABS in the KB store, not stores of their own (operator 2026-09-16)](docs/design-decisions.md#the-operator-maintained-lookup-tables-are-named-tabs-in-the)
- [External email for customers and providers](docs/design-decisions.md#external-email-for-customers-and-providers)
- [Interactive fillable web forms via token-gated public route](docs/design-decisions.md#interactive-fillable-web-forms-via-token-gated-public-route)
- [In-app form-submission viewer](docs/design-decisions.md#in-app-form-submission-viewer)
- [Sent Forms tab (rep-facing, read-only)](docs/design-decisions.md#sent-forms-tab-rep-facing-read-only)
- [Intake Sent tab (rep-facing, read-only) — same model for intake submissions; an amendment REPLACES the form since cycle 22 I1](docs/design-decisions.md#intake-sent-tab-rep-facing-read-only-same-model-for-intake-s)
- [Form-submission notification renders the completed form](docs/design-decisions.md#form-submission-notification-renders-the-completed-form)
- [Cross-rep manager aggregates are cached](docs/design-decisions.md#cross-rep-manager-aggregates-are-cached)
- [Paired-timezone chip + signal chip vocabulary](docs/design-decisions.md#paired-timezone-chip-signal-chip-vocabulary)
- [Time Clock → Dashboard (the Clock tab is a two-column Dashboard)](docs/design-decisions.md#time-clock-dashboard-the-clock-tab-is-a-two-column-dashboard)
- [Clock view: hero + shift-strip + ledger architecture](docs/design-decisions.md#clock-view-hero-shift-strip-ledger-architecture)
- [The DONE state NAMES the punch it was derived from (operator 2026-09-01)](docs/design-decisions.md#the-done-state-names-the-punch-it-was-derived-from-operator)
- [Day ribbon (Clock view)](docs/design-decisions.md#day-ribbon-clock-view)
- [Manager telemetry strip with sparklines](docs/design-decisions.md#manager-telemetry-strip-with-sparklines)
- [Live-status sparkline](docs/design-decisions.md#live-status-sparkline)
- [Metrics hero + rail layout](docs/design-decisions.md#metrics-hero-rail-layout)
- [Per-queue attribution exists ONLY for TRANSFERS (cycle-14 Phase 1)](docs/design-decisions.md#per-queue-attribution-exists-only-for-transfers-cycle-14-pha)
- [Note coverage + count have a single source of truth](docs/design-decisions.md#note-coverage-count-have-a-single-source-of-truth)
- [Cross-rep call-note reads are bounded too](docs/design-decisions.md#cross-rep-call-note-reads-are-bounded-too)
- [Manager day-edit date picker is bounded `[today-N, today]`](docs/design-decisions.md#manager-day-edit-date-picker-is-bounded-today-n-today)
- [The Call Notes pop-out's type is FLUID below its launch width (operator 2026-08-18)](docs/design-decisions.md#the-call-notes-pop-out-s-type-is-fluid-below-its-launch-widt)
- [Compact pop-out defaults to 480×800, then remembers (#4) — PER TOOL](docs/design-decisions.md#compact-pop-out-defaults-to-480-800-then-remembers-4-per-too)
- [Resizable sidebar with snap (Round 2 · 8a)](docs/design-decisions.md#resizable-sidebar-with-snap-round-2-8a)
- [Hover-triggered day modal (Round 2 · 8c)](docs/design-decisions.md#hover-triggered-day-modal-round-2-8c)
- [Rectangular PTO tile (Round 2 · 8d)](docs/design-decisions.md#rectangular-pto-tile-round-2-8d)
- [Coverage-strip nav hint (Round 2 · 8z)](docs/design-decisions.md#coverage-strip-nav-hint-round-2-8z)
- [Call Notes vertical layout + contenteditable (Round 2 · 8e)](docs/design-decisions.md#call-notes-vertical-layout-contenteditable-round-2-8e)
- [Manual-copy failover on `#cn-frame` (Round 2 deferred 8e; RESCOPED operator 2026-08-13)](docs/design-decisions.md#manual-copy-failover-on-cn-frame-round-2-deferred-8e-rescope)
- [Multi-select flag toolbar + free-text tags (Round 2 · 8e)](docs/design-decisions.md#multi-select-flag-toolbar-free-text-tags-round-2-8e)
- [Multi-turn Q&A thread on training notes (Round 2 · 8g)](docs/design-decisions.md#multi-turn-q-a-thread-on-training-notes-round-2-8g)
- [Admin tab augmented with KPIs + tag taxonomy (Round 2 · 8h; 2nd-pass consolidation; design handoff PR 2, 2026-09-02)](docs/design-decisions.md#admin-tab-augmented-with-kpis-tag-taxonomy-round-2-8h-2nd-pa)
- [External-email message template library (Admin tab)](docs/design-decisions.md#external-email-message-template-library-admin-tab)
- [Quick Links picker (Admin tab + external composer)](docs/design-decisions.md#quick-links-picker-admin-tab-external-composer)
- [Reference tool: native markdown articles + Drive embeds, one store](docs/design-decisions.md#reference-tool-native-markdown-articles-drive-embeds-one-sto)
- [KB Phase 2: per-item Doc→article converter, review-before-save](docs/design-decisions.md#kb-phase-2-per-item-doc-article-converter-review-before-save)
- [Interactive roster block (` ```roster `, operator 2026-08-11)](docs/design-decisions.md#interactive-roster-block-roster-operator-2026-08-11)
- [A fenced block is ATOMIC in search-chunk truncation (operator 2026-08-11)](docs/design-decisions.md#a-fenced-block-is-atomic-in-search-chunk-truncation-operator)
- [Decision / task-guide block (` ```decision `, operator 2026-08-11)](docs/design-decisions.md#decision-task-guide-block-decision-operator-2026-08-11)
- [Glossary block (` ```glossary `, operator 2026-08-11)](docs/design-decisions.md#glossary-block-glossary-operator-2026-08-11)
- [Warehouse map block (` ```map `, operator 2026-08-13 — Tier A, NO billing)](docs/design-decisions.md#warehouse-map-block-map-operator-2026-08-13-tier-a-no-billin)
- [Article images fall back to server-served data when Drive blocks the thumbnail (operator 2026-08-13)](docs/design-decisions.md#article-images-fall-back-to-server-served-data-when-drive-bl)
- [Apps Script's missing-SCOPE refusal is NOT an admin block, and a green `runAllTests()` does not vouch for Drive (operator 2026-09-09)](docs/design-decisions.md#apps-script-s-missing-scope-refusal-is-not-an-admin-block-an)
- [Sheet→article conversion (operator 2026-08-11)](docs/design-decisions.md#sheet-article-conversion-operator-2026-08-11)
- [KB Phase 2b — converter images export to Drive at SAVE time](docs/design-decisions.md#kb-phase-2b-converter-images-export-to-drive-at-save-time)
- [KB Phase 3 — paste-a-screenshot upload in the article editor](docs/design-decisions.md#kb-phase-3-paste-a-screenshot-upload-in-the-article-editor)
- [KB AI Phase A — facet-based guidance card in the Reference drawer](docs/design-decisions.md#kb-ai-phase-a-facet-based-guidance-card-in-the-reference-dra)
- [KB reference drawer — mid-call lookup as a shell capability](docs/design-decisions.md#kb-reference-drawer-mid-call-lookup-as-a-shell-capability)
- [KB usage feedback loop ("most referenced during calls")](docs/design-decisions.md#kb-usage-feedback-loop-most-referenced-during-calls)
- [Self-improving-KB loop — rep freshness signal + content-gap requests (INV-139)](docs/design-decisions.md#self-improving-kb-loop-rep-freshness-signal-content-gap-requ)
- [Win-back nudge on a "changing suppliers" close](docs/design-decisions.md#win-back-nudge-on-a-changing-suppliers-close)
- [Compliance audit panel (Admin tab)](docs/design-decisions.md#compliance-audit-panel-admin-tab)
- [Deploy-readiness checklist (Admin Overview headline)](docs/design-decisions.md#deploy-readiness-checklist-admin-overview-headline)
- [Patient/TRX timeline (rep-facing, read-only)](docs/design-decisions.md#patient-trx-timeline-rep-facing-read-only)
- [Storage Health leads with DRIVE, which no store row can see (operator 2026-09-09)](docs/design-decisions.md#storage-health-leads-with-drive-which-no-store-row-can-see-o)
- [Storage Health panel (Admin tab, #1)](docs/design-decisions.md#storage-health-panel-admin-tab-1)
- [Automation Health panel (Admin tab)](docs/design-decisions.md#automation-health-panel-admin-tab)
- ["Open Email" button (Round 2 · 8f)](docs/design-decisions.md#open-email-button-round-2-8f)
- [Email composer Internal/External tab merge](docs/design-decisions.md#email-composer-internal-external-tab-merge)
- [Tag taxonomy rename/merge/archive batch-edits across reps](docs/design-decisions.md#tag-taxonomy-rename-merge-archive-batch-edits-across-reps)
- [`uiConfirm` / `uiPrompt` replace native `window.confirm` / `window.prompt`](docs/design-decisions.md#uiconfirm-uiprompt-replace-native-window-confirm-window-prom)
- [Training rides ON the Reference/KB layer (T1)](docs/design-decisions.md#training-rides-on-the-reference-kb-layer-t1)
- [Coaching keeps a 1-on-1 log with a per-manager cadence, and a screenshot in the HR store (Batch F, 2026-11-02)](docs/design-decisions.md#coaching-keeps-a-one-on-one-log-and-a-cadence)
- [an employee document may be issued as a PDF — bytes bound by SHA-256, highlighted field boxes, a certificate PDF (Batch H)](docs/design-decisions.md#an-employee-doc-may-be-issued-as-a-pdf)
- [signature/initials boxes filled by the sign panel, box text sized to the page (ED1)](docs/design-decisions.md#ed1-signature-boxes-and-page-sized-box-text)
- [the pay-week timesheet reminder (P1)](docs/design-decisions.md#p1-the-pay-week-reminder)
- [intake fields are warned, never blocked; the Maps address check is opt-in (I1)](docs/design-decisions.md#i1-intake-safeguards-and-address-check)
- [intake drafts are saved in the browser, several per form, 24 hours (I2)](docs/design-decisions.md#i2-intake-saved-drafts)
- [insurance cards are read in the browser, checksum-pinned, offered to confirm (I3)](docs/design-decisions.md#i3-insurance-cards-read-in-the-browser)
- [boxes move and resize on a 1/8-inch grid, pages zoom, a fillable PDF's fields are offered as boxes (ED2)](docs/design-decisions.md#ed2-box-editor-and-zoom)
- [a finished document's copy is made in the browser and printed or emailed from a preview (ED3)](docs/design-decisions.md#ed3-finished-documents)
- [letterheads dress a document (not hashed); a written body's alignment, page breaks and signature block (ED4)](docs/design-decisions.md#ed4-letterheads-and-formatting)
- [Dept Requests: an audit list with a CRM mark per request in its own tab; Mark resolved replies on the email thread (DR1)](docs/design-decisions.md#dr1-audit-list-and-resolved-reply)
- [call data is read through the columns used, cached against a stamp of the data, and read ahead hourly (PF1)](docs/design-decisions.md#pf1-cdr-reads-cached-against-a-stamp)
- [Spanish resolve asks an outcome and a note and replies on the thread; auto-assign to clocked-in members (SP1)](docs/design-decisions.md#sp1-spanish-resolve-with-reply)
- [the payor upload converts the source export; its top-left rule rides every insurance answer (PT1a)](docs/design-decisions.md#pt1a-source-format-payor-import)
- [payor tables are searched as one, each with its note and sheet key (PT1)](docs/design-decisions.md#pt1-payor-tables)
- [a sheet grouped by state gives each plan its State and insurer (PT2)](docs/design-decisions.md#pt2-payor-tables-by-state)
- [a plan answered differently by two tables says so; misfiled rows are named (PT3)](docs/design-decisions.md#pt3-payor-cross-checks)
- [the Manual Mobility items table: categories with codes, the key below the table (PT4)](docs/design-decisions.md#pt4-manual-mobility-items)
- [app activity has a level — clicks and keystrokes per block, counted never read (AC1)](docs/design-decisions.md#ac1-activity-levels)
- [adjusted figures beside the actual ones: outbound from the CDR Report, intake by its timed form, % Answered never adjusted (M1)](docs/design-decisions.md#m1-adjusted-metrics)
- [a payor lookup says which tables it searched, a table import writes what its preview showed …](docs/design-decisions.md#c26-payor-lookups-say-what-they-searched)
- [one verdict for Verify, the certificate and the copy; the copy email is capped and reaches only today's managers …](docs/design-decisions.md#c26-one-verdict-for-employee-docs)
- [activity counts are kept beside a ping and judged at read; the idle time is from the last gesture; lost activity rows are counted …](docs/design-decisions.md#c26-batch-9-time-clock)
- [the outbound read is stamped and shared; the adjusted average is given beside its own basis, only when the forms ran longer …](docs/design-decisions.md#c26-batch-10-stats)
- [partial days: the Department Dashboard's marks, read three columns wide; the divisor is this app's workdays less the uncredited share …](docs/design-decisions.md#c26-batch-pd-partial-days)
- [the follow-ons after Batches 9, 10 and PD: one cohort read for My Stats, name pairs for outbound and for marked agents …](docs/design-decisions.md#c26-fq-follow-ons)
- [the operator's three decisions after them: managers see partial days on Team Metrics, an amended intake note is not an intake call …](docs/design-decisions.md#c26-dq-decisions)
- [the follow-ons after them: unconfirmed inferred times on the close card beside its state, a bulk decide's reasons in a notice …](docs/design-decisions.md#c26-fr-follow-ons)
- [the second round of decisions: a rep asks and a manager approves — the confirm request …](docs/design-decisions.md#c26-ds-decisions)
- [the follow-ons after them: the close card names an inferred time a rep asked to confirm …](docs/design-decisions.md#c26-fs-follow-ons)
- [the third round of decisions: Handled (adj.) per credited day; the Confirm button, "confirm all" …](docs/design-decisions.md#c26-dt-decisions)
- [Batch 11: the Scratchpad keeps unsaved text per page and in the browser; a declined draft is parked; the tour waits on a loading view …](docs/design-decisions.md#c26-batch-11-shell-and-call-notes)
- [the follow-ons after it: recovered text is held when no page can take it, Day Edit's date picker asks …](docs/design-decisions.md#c26-ft-follow-ons)
- [Batch 12: the department's own address is the department; a held reply resolves and logs under one lock …](docs/design-decisions.md#c26-batch-12-server-small-items)
- [the follow-ons after it: a save checks its lease before it writes, the Scratchpad lease is guarded by the user lock …](docs/design-decisions.md#c26-fu-follow-ons)
- [Batch 13: attached images are grouped into cards, one suggestion each; intake feedback from any org sign-in; the Intake store is kept …](docs/design-decisions.md#c26-batch-13-intake-remainder)
- [the follow-ons after it: a split card is joined by the rep, feedback calls are limited per sender …](docs/design-decisions.md#c26-fv-follow-ons)
- [Batch 14: the commands a session reads say what CI runs and what a deploy is; hand-carried lists are held to the tree …](docs/design-decisions.md#c26-batch-14-docs-and-tooling)
- [the follow-ons after it: a restore says what it replaced, the blocked-copy dialog above every panel …](docs/design-decisions.md#c26-fx-follow-ons)
- [26post Payor 1: rows after the last state section are filed by their own name and "all other states" under none …](docs/design-decisions.md#p26-payor-1)
- [26post Payor 2: searches driven over the real tables — the District of Columbia read as DC …](docs/design-decisions.md#p26-payor-2)
- [26post QA-R1: call recordings without Drive — dropped on the Recordings tab, opened and cut into pieces in the browser …](docs/design-decisions.md#p26-qa-r1)
- [26post QA-R2: an extension two people have held is chosen from, the one who took calls that day offered; Take next …](docs/design-decisions.md#p26-qa-r2)
- [26post R1: routine scheduled mail goes out on workdays and the next workday answers for the days skipped …](docs/design-decisions.md#p26-r1)
- [26post R2: the Spanish Inbox — a manager resolves for a member (credited to them, EnteredBy kept), assignment mail with each request …](docs/design-decisions.md#p26-r2)
- [26post R2b: an assignment can be told as a note on the request's own email thread — to the assignee only …](docs/design-decisions.md#p26-r2b)
- [26post R3: Team Notes lands on All — every rep's notes for a day; the Issue field's handbook sections behind a count toggle …](docs/design-decisions.md#p26-r3)
- [26post R4: Intake — the language switch on the rail keeps the place, the Sent view in English …](docs/design-decisions.md#p26-r4)
- [26post R5: the handbook's reading column centred in its area, measured by `offCentre` …](docs/design-decisions.md#p26-r5)
- [26post R6: a manager deletes a recording from the QA queue — the row kept and stamped `DeletedMs`, its audio removed at once …](docs/design-decisions.md#p26-r6)
- [26post R7: the payor lookup's status words coloured and explained (Testing, Need Test and Testing (Hold) one term), a Y read like X …](docs/design-decisions.md#p26-r7)
- [26post R8: the missed clock-out alert at 7 am manager time, the handbook's reminders Monday to Friday …](docs/design-decisions.md#p26-r8)
- [26post Payor 3: the payor tables checked as their real CSV exports through the upload's own reader …](docs/design-decisions.md#p26-payor-3)
- [26post Seams pins: the library checked against the code, the handbook page's frame and print rules, typed work guarded by a derived net …](docs/design-decisions.md#p26-seams-pins)
- [26post R11: the day popover pinned by a focus and asked about, the resolved replies' time in the managers' timezone (FO-26-55)](docs/design-decisions.md#p26-r11)
- [26post R13: Dept Requests is one list of rows chosen by a view chip — Needs attention, All open, Incoming, Mine, Resolved …](docs/design-decisions.md#p26-r13)
- [26post R14: Admin → Config in six groups under a search bar, each card folded to a summary that names what needs a look …](docs/design-decisions.md#p26-r14)
- [26post R15: Admin → System's sections fold to a line read from the same findings as the dot; deploy readiness last on Overview, folded](docs/design-decisions.md#p26-r15)
- [26post R16: Manage Time's queues as counted tabs (an unknown count never 0), Live Status a list, Team Punches a week, Trends folded](docs/design-decisions.md#p26-r16)
- [26post R17: unusual punches flagged for managers by one rule against the rep's schedule — the Philippines team's app punches](docs/design-decisions.md#p26-r17)
- [26post R18: a lunch offered for an 8.5 h day with none punched — real punches a manager's save adds, marked while the day qualifies …](docs/design-decisions.md#p26-r18)
- [26post R19: a manager's Needs-you shows Yours, then Team — its own gated reader in a fast and a slow part, an unread source named](docs/design-decisions.md#p26-r19)
- [26post FO round: Admin → System's jobs as one table with a Status read from the findings' facts …](docs/design-decisions.md#p26-fo-round)
- [26post FO round 2: activity flags on the close card from one ActivitySummary read, holidays mirrored to the handbook's reminders …](docs/design-decisions.md#p26-fo-round-2)
- [26post FO-26-99: the brand green as text and under text is --accent-ink app-wide, measured over every light-mode screen](docs/design-decisions.md#p26-fo-99)
- [26post FO-26-106: a warehouse's "No …" Accepts note takes the items it names out of its radius](docs/design-decisions.md#p26-fo-106)
- [26post Batches A + B: the payor answer first and dated, a withheld reply that sends nobody outside, a failed image that says why](docs/design-decisions.md#p26-batch-ab)
- [26post Batches D + E: unused article images removable by an admin; the handbook reminder run's cut-off and failures reach its admins](docs/design-decisions.md#p26-batch-de)
- [26post S2: Stats reads each rep Sheet once and keeps finished days, the read-ahead warms the Stats windows, the browser keeps the last view](docs/design-decisions.md#p26-s2)
- [26post L: Manage Time and Admin → Config two to a row, Needs-you's All tab, one animated fold](docs/design-decisions.md#p26-l)
- [26post P1: the pay statement says why a day was adjusted (Timesheet column K) and marks paid holidays, PTO and adjusted days](docs/design-decisions.md#p26-p1)
- [26post P2: a weekday holiday credits 8 h; overtime by rule (a holiday worked, past 40 in a Sun–Sat week) and by a manager's mark …](docs/design-decisions.md#p26-p2)
- [26post DR: Dept Requests resolves several at once, one lock, each named when it fails; a compact top](docs/design-decisions.md#p26-dr)
- [26post S1 + S3: the Stats card in the partner's layout; Spanish-queue calls beside whole totals, from the Queue Split column](docs/design-decisions.md#p26-s1-s3)
- [26post O1: the OOP Order from the pricing sheet — item, method, quantity, delivery area confirmed, the price re-read at Send](docs/design-decisions.md#p26-o1)
- [26post O2: item pictures read from the sheet's cells by an admin press, kept by content, never the deployer's URL](docs/design-decisions.md#p26-o2)
- [26post N: email notifications by type, per person — in-app always on, documents and coaching always emailed …](docs/design-decisions.md#p26-n)
- [26post G: a window last used on an earlier day opens with a New day card — Start my day reloads and starts the day's activity …](docs/design-decisions.md#p26-g)
- [26post FO round 3: coverage capped, filler counted out and listed; overtime and holiday hours for managers …](docs/design-decisions.md#p26-fo-round-3)
- [Cycle 27: one rule for who a holiday credits, every ADJ- writer writes its reason, approvals re-ask the closed-day rule …](docs/design-decisions.md#c27-payroll-seam)
- [Cycle 28 Batch 1 + FO-28-1: a near spelling found before "not listed", a payor column's role said by the server …](docs/design-decisions.md#c28-batch-1)
- [Cycle 28 Batch 2 + FO-28-7: a failed automated export fails its check until the period is exported …](docs/design-decisions.md#c28-batch-2)
- [Cycle 28 Batch 3: a Spanish resolve is of the request the card showed, the app's note and automatic messages answer nothing …](docs/design-decisions.md#c28-batch-3)
- [Cycle 28 Batch 4: one rule for which emails the daily brief stands in for, and only for a manager it reaches …](docs/design-decisions.md#c28-batch-4)
- [Cycle 28 Batch 5: a count that opens a screen counts that screen's population; activity flags only for a day the store holds …](docs/design-decisions.md#c28-batch-5)
- [Cycle 28 Batch 6: a QA recording opened by id past the list, a tail caution that counts what it hid …](docs/design-decisions.md#c28-batch-6)
- [Cycle 28 Batch 7: a rep's team figures named by an allow-list behind a floor of three contributors …](docs/design-decisions.md#c28-batch-7)
- [Cycle 28 Batch 8: a wide table folds to cards below the shell's breakpoint and pins its actions above it, one scroll cue for every table …](docs/design-decisions.md#c28-batch-8)
- [Cycle 28 Batch 9: a table whose first column names the row keeps it, native controls in the app's mode …](docs/design-decisions.md#c28-batch-9)
- [Cycle 28 Batch 10: a city Accepts cell that cannot tell says so, an import confirms against the table it replaces and writes in place …](docs/design-decisions.md#c28-batch-10)
- [Cycle 28 Batch 11: every Config save sends what its page loaded — maps and member sets merge, whole-value cards refuse by name …](docs/design-decisions.md#c28-batch-11)
- [Cycle 28 Batch 12: a read asked before a punch or a note action answers nothing after it …](docs/design-decisions.md#c28-batch-12)
- [Cycle 28 Batch 13: a push is of a commit and puts its config back on a signal, a test alone refuses prod …](docs/design-decisions.md#c28-batch-13)
- [Cycle 28 Batch 14: CLAUDE.md held to bytes, a skipped run marked skipped, an end-of-day failure cleared by its own hour …](docs/design-decisions.md#c28-batch-14)
- [Cycle 28 Batch 15: a quiz sitting graded against its version or refused, a duplicate recording decided at finish …](docs/design-decisions.md#c28-batch-15)
- [Cycle 28 Batch 17: a weekend reminder for the rep who worked, an unreadable calendar is weekends only for mail …](docs/design-decisions.md#c28-batch-17)
- [Cycle 28 Batch 18: the seams defects rebuilt — the token kept on Google, a count beside a rate on its basis, kept counts cleared …](docs/design-decisions.md#c28-batch-18)
- [28post Batch 1: Transfer % and note coverage in five colours by one rule on every surface, the cut-offs edited in Admin → Config](docs/design-decisions.md#p28-b1)
- [28post Batch 2: a comment with the Dept Request resolve goes on the automatic reply and into its own tab, never an audit row](docs/design-decisions.md#p28-b2)
- [28post Batch 3: Urgent is an urgent Dept Request — marked on its email, listed first, resolved only with a comment](docs/design-decisions.md#p28-b3)
- [28post Batch 4: a call note escalated to the rep's own manager, on both logs until either resolves it, one email a day](docs/design-decisions.md#p28-b4)
- [28post Batch 5: the OOP Order's short delivery-area answer, the rep's resolution kept, missing fields marked, the payment steps beside it](docs/design-decisions.md#p28-b5)
- [28post Batch 6: up to ten items on one OOP order, each priced and area-checked on its own, one tax and one total](docs/design-decisions.md#p28-b6)
- [28post Batch 7: the OOP items' pictures inside the department email, found and read by the server, left out and named when unreadable](docs/design-decisions.md#p28-b7)
- [28post Batch 8: handbook sections on a coaching item, found and titled by the server, opened from the card in the Reference drawer](docs/design-decisions.md#p28-b8)
- [28post Batch 9: team badges — a 100% day for its holder and managers, Most answered and Positive review for everyone, never a number](docs/design-decisions.md#p28-b9)
- [28post Batch 10: badge history — the managers' counts in the dates and in all, past winners, ×2 for a second review in a month](docs/design-decisions.md#p28-b10)
- [28post X3: a page says the day a recording's audio goes, by the clean-up's own rule; its last week marked in the queue](docs/design-decisions.md#p28-x3)
- [28post X4: a manager puts removed audio back on its recording — the same file, under the same id, kept 30 days from that day](docs/design-decisions.md#p28-x4)
- [28post X5: a manager replaces audio the mailbox no longer has — the new pieces stored whole first, then changed over in one write](docs/design-decisions.md#p28-x5)
- [28post Batch A: an unanswered Dept Request closes after 30 days as "no confirmation", never a resolve; the email names what is new](docs/design-decisions.md#p28-ba)
- [28post Batch B: deletes say so, "Go to a section" takes words, the progress circle lists what is blank, card images two to a row](docs/design-decisions.md#p28-bb)
- [28post Batch C: each card in a photo cut out and read alone, any way up; plan names; a Medicare ID line; measured on made-up cards](docs/design-decisions.md#p28-bc)
- [28post follow-ons Batch 1: a digest starts where the last one was delivered; an export that could not be built has failed](docs/design-decisions.md#p28-fo1)
- [28post follow-ons Batch 2: QA reads the rows it is asked about; a parked open belongs to its visit; one Spanish "already resolved" rule](docs/design-decisions.md#p28-fo2)
- [28post follow-ons Batch 3: a coaching link can be a whole section or chapter; screens that did not say what happened now do](docs/design-decisions.md#p28-fo3)
- [28post Batch D: a call recording on a coaching item — sent whole first, played by whoever may read it, removed by one rule](docs/design-decisions.md#p28-bd)
- [28post follow-ons Batch 4: Medicare never read as Medicaid; an import says how columns show; library sources; image checks](docs/design-decisions.md#p28-fo4)
- [Operator feedback round (2026-06-12) — note-template ergonomics for the pinned pop-out workflow](docs/design-decisions.md#operator-feedback-round-2026-06-12-note-template-ergonomics)
- [Onboarding tour — hand-rolled coach-marks (`script_tour.html`)](docs/design-decisions.md#onboarding-tour-hand-rolled-coach-marks-script-tour-html)
- [every tool, each step gated by its tab, a what's-new run for those who saw v1, replay in Settings (T1)](docs/design-decisions.md#t1-tour-by-role-and-whats-new)
- [The Script-Property budget badge has ONE home (`propBudgetHtml_` + `.prop-budget`, Batch Q)](docs/design-decisions.md#the-script-property-budget-badge-has-one-home-propbudgethtml)
- [Shared `mtRenderTable_` table component (`script_core.html`)](docs/design-decisions.md#shared-mtrendertable-table-component-script-core-html)
- [Shared date-range control `mtDateRange_` + percent band `mtPctTone_` (`script_core.html`, design handoff PR 1 — 2026-09-02)](docs/design-decisions.md#shared-date-range-control-mtdaterange-percent-band-mtpcttone)
- [Admin sheet viewer (Tier 2 — `getAdminSheetView`)](docs/design-decisions.md#admin-sheet-viewer-tier-2-getadminsheetview)
- [Icon library additions (`script_icons.html`)](docs/design-decisions.md#icon-library-additions-script-icons-html)
- [Punch-button motion (dashboard-feedback batch)](docs/design-decisions.md#punch-button-motion-dashboard-feedback-batch)
- [Unified loader + motion system (2nd-pass; `styles.html` + `script_core.html`)](docs/design-decisions.md#unified-loader-motion-system-2nd-pass-styles-html-script-cor)
- [Cross-view hints are PARKED on `window`, consumed-and-nulled on the target's enter, never persisted (design handoff C8 — named 2026-09-02)](docs/design-decisions.md#cross-view-hints-are-parked-on-window-consumed-and-nulled-on)
- [Tag-suggestion autocomplete on the Log view](docs/design-decisions.md#tag-suggestion-autocomplete-on-the-log-view)
- [The answer standard is the Department Dashboard's, PUBLISHED and read -- never mirrored, and no standard means no verdict (H2, 2026-09-17)](docs/design-decisions.md#the-answer-standard-is-the-department-dashboard-s-published)
- [A sparkline day has THREE states, and the unknown one is drawn (Batch 7, 2026-09-18)](docs/design-decisions.md#a-sparkline-day-has-three-states-and-the-unknown-one)
- [ONE voicemail fold serves the Spanish list and the Spanish stats card (Batch 7, 2026-09-18)](docs/design-decisions.md#one-voicemail-fold-serves-the-spanish-list-and-the)
- [A gate CLAIM is derived from the refusal, never written by hand (Batch 7, 2026-09-18)](docs/design-decisions.md#a-gate-claim-is-derived-from-the-refusal)
- [Every sheet write crosses ONE boundary, and plain-text cells are the one exception (cycle 22 S2, 2026-09-23)](docs/design-decisions.md#every-sheet-write-crosses-one-boundary-and-plain-text)
- [A range's average talk time is weighted by the calls behind each day (cycle 22 M3, 2026-09-23)](docs/design-decisions.md#a-range-s-average-talk-time-is-weighted-by-the-calls)
- [Automation health has ONE problem list, and liveness reads a run ledger rather than the AuditLog tail (cycle 22 A1 + A2, 2026-09-25)](docs/design-decisions.md#automation-health-has-one-problem-list-and-liveness-reads)
- [A half day is graded on the hours worked, not on a start it does not have (cycle 22 T5 rework, operator 2026-09-25)](docs/design-decisions.md#a-half-day-is-graded-on-the-hours-worked)
- [Dept Request SLA targets are WORKING DAYS, and the stored map carries its unit (cycle 22 M6, operator 2026-09-25)](docs/design-decisions.md#dept-request-sla-targets-are-working-days)
- [A Close Order names its reason, from a CONFIG list, and the server refuses without one (22post A-1, operator 2026-09-27)](docs/design-decisions.md#a-close-order-names-its-reason)
- [The Scratchpad is a floating, non-modal panel, and the server sanitizes what it stores (22post B, operator 2026-09-27)](docs/design-decisions.md#the-scratchpad-is-a-floating-non-modal-panel)
- [A Spanish assignment tells the assignee by email and on Needs you — and since 26post R2 the email describes each request …](docs/design-decisions.md#a-spanish-assignment-tells-the-assignee)
- [App activity counts as IN outside the Philippines team, and it rides `status` (22post C-3, operator 2026-09-27)](docs/design-decisions.md#app-activity-counts-as-in-outside-the-philippines-team)
- [A department's reply resolves its request by four rules, and a question never does (22post D, operator 2026-09-27)](docs/design-decisions.md#a-department-reply-resolves-by-four-rules)
- [The Dashboard is a widget grid resolved own → team default → standard, and it is never empty (22post E, operator 2026-09-27)](docs/design-decisions.md#the-dashboard-is-a-widget-grid-that-is-never-empty)
- [The procedures manual is imported, not authored in the app — drafts by stable id, a two-hash ledger, and skip-and-report (22post M1 …](docs/design-decisions.md#the-procedures-manual-is-imported-not-authored-in-the-app)
- [The procedures manual is its own surface, and the repo is its one source (22post M2, operator 2026-09-28)](docs/design-decisions.md#the-procedures-manual-is-its-own-surface-and-the-repo-is-its-one-source)
- [The manual's diagrams are CODE — a build-generated, allowlisted partial — not data carried by the import (22post M3, 2026-09-29)](docs/design-decisions.md#the-manual-s-diagrams-are-code)
- [The manual's images ride the one upload — into the ManualImages tab since M4-FU3 (the domain disables Apps Script's Drive) …](docs/design-decisions.md#the-manual-s-images-ride-the-upload-into-drive)
- [The manual's recent changes ride `getWhatsNew` — one payload, one renderer, for the panel and the landing (22post M4, 2026-09-29)](docs/design-decisions.md#the-manual-s-recent-changes-ride-getwhatsnew)
- [A preview shows the part of a section its link is about — one scorer, and no clear winner means the opening (22post M5a, 2026-09-30)](docs/design-decisions.md#a-preview-shows-the-part-a-link-is-about)
- [Manual search finds a word's forms, the glossary's phrases and the caller's words …](docs/design-decisions.md#manual-search-finds-forms-phrases-and-the-caller-s-words)
- [A break adjustment says which break it means — "add a missing break" or "correct the one at HH:MM" …](docs/design-decisions.md#a-break-adjustment-says-which-break-it-means)
- [The Dept Request resolve link opens a confirm page, and the sender's own click is recorded as `self` (cycle 23 RES-1, 2026-10-02)](docs/design-decisions.md#the-resolve-link-opens-a-confirm-page)
- [A QA exemption applies to the period AFTER the one that earned it, and a quarter's holds in its months (cycle 23 QA2-1, 2026-10-02)](docs/design-decisions.md#a-qa-exemption-applies-to-the-next-period)
- [An editor overlay asks "Discard changes?" before Escape, the backdrop or Cancel throws typed work away (cycle 23 UI-ESC, 2026-10-02)](docs/design-decisions.md#an-editor-overlay-asks-before-it-discards)
- [Article images live in the KbImages tab, keyed by content and append-only — the browser fits a paste …](docs/design-decisions.md#article-images-live-in-the-kbimages-tab) — amended by FO-26-98: an admin may remove the images no stored text names
- [A Spanish thread is a sequence of requests; a reopened one comes back unclaimed, and a thank-you does not reopen (cycle 23 SP-2 …](docs/design-decisions.md#a-spanish-thread-is-a-sequence-of-requests)
- [Every Timesheet range read goes through ONE archive-aware reader, gated on the archive's own reach (cycle 23 TC2-9, 2026-10-05)](docs/design-decisions.md#every-timesheet-range-read-goes-through-one-reader)
- ["and" in an Area Eligibility cell means EITHER area; a phrase that could mean "both" is unreadable (cycle 23 KB2-6, operator 2026-10-05)](docs/design-decisions.md#and-in-an-eligibility-cell-means-either-area)
- [The manual reader follows the design handoff, adapted to the repo: a bar for the section in view, a masthead per chapter …](docs/design-decisions.md#the-manual-reader-follows-the-design-handoff)
- [A chapter's quick card rides its masthead and prints as a card with its diagram on the reverse …](docs/design-decisions.md#a-quick-card-prints-as-a-card)
- [A manual section's feedback rides the reader bar, not a row under every section (operator 2026-10-12)](docs/design-decisions.md#manual-feedback-rides-the-reader-bar)
- [Every automation job ends through ONE run-outcome contract — ok, idle, partial or failed (cycle 25 E1, ST2, operator 2026-10-15)](docs/design-decisions.md#every-automation-job-ends-through-one-run-outcome-contract)
- [Digest deliveries are logged per manager, PHI-free, on the ADP sheet, for 90 days (cycle 25 E1, G3, operator 2026-10-15)](docs/design-decisions.md#digest-deliveries-are-logged-per-manager)
- [A pay period closes against ONE checklist — open days and pending requests, offboarded reps included (cycle 25 E2, G1 + F19 …](docs/design-decisions.md#a-pay-period-closes-against-one-checklist)
- [The handbook's feedback reaches its source, a section's new text is its review …](docs/design-decisions.md#the-handbook-s-feedback-reaches-its-source)
- [A held reply waits for a person under "Replies to check", and the answers are counted, not learned from …](docs/design-decisions.md#a-held-reply-waits-for-a-person)
- [A cycle's standing is derived and its close-out is a command …](docs/design-decisions.md#the-close-out-is-a-command-and-the-visual-gate-a-subset)
- [saved audit reports stay off the public repository; implement, reflect and verification blocks are still committed (command sync v1.56.0 …](docs/design-decisions.md#saved-audit-reports-stay-off-the-public-repo)
- [The Reference search signal counts admin-vocabulary terms only — team-level, 90 days, admin view …](docs/design-decisions.md#the-search-signal-counts-vocabulary-terms-only)
- [Note saves are serialised per rep on a lease, not on the project lock; the day's email allowance is on Admin → System (25post …](docs/design-decisions.md#note-saves-are-serialised-per-rep)
- [The intake Send-to picker reads the Sales and PAP teams from the CDR roster, builds first.last addresses …](docs/design-decisions.md#intake-team-recipients-from-the-cdr-roster)
- [A clocked-in rep idle 30+ minutes is flagged in the app only …](docs/design-decisions.md#the-idle-alert-is-in-app-and-break-aware)
- [A button the handbook names shows its locator screenshot on hover, focus or a tap; the full-size viewer is the slideshow (25post round 5 …](docs/design-decisions.md#a-named-button-shows-its-screenshot)
- [The handbook's rendering layer is one shared partial, and its reach into Reference is a named contract (handbook app HB1.1a …](docs/design-decisions.md#the-handbook-rendering-layer-is-a-shared-partial)
- [The handbook reader reaches its host only through `MANUAL_HOST`, and keeps its own state on `MANUAL_STATE` (handbook app HB1.1b …](docs/design-decisions.md#the-handbook-reader-reaches-its-host-through-manual-host)
- [The handbook app is a second project fed by a derived copy of Team Tools' readers …](docs/design-decisions.md#the-handbook-app-is-a-second-project-fed-by-a-derived-copy)
- [The handbook app's page hosts the shared reader through the contract, copies Team Tools' page shell …](docs/design-decisions.md#the-handbook-app-frame-hosts-the-shared-reader)
- [it searches with Team Tools' search and appends feedback to Team Tools' tab, the settings it cannot read mirrored (HB1.4, 2026-10-29)](docs/design-decisions.md#the-handbook-app-searches-and-takes-feedback)
- [it keeps its own people — a reader picks a department and manager, the manager confirms (HB2.1, 2026-10-29)](docs/design-decisions.md#the-handbook-app-keeps-its-own-people)
- [one quiz engine serves both apps; the official quizzes live in the repo beside their sections (HB3.1)](docs/design-decisions.md#one-quiz-engine-and-the-handbook-s-question-bank)
- [and quizzes are taken in the handbook app, shuffled in the browser, attempts and resets in its own spreadsheet (HB3.2)](docs/design-decisions.md#quizzes-are-taken-in-the-handbook-app)
- [managers write quizzes and training plans; a plan reaches the author's own team (HB3.3)](docs/design-decisions.md#training-plans-reach-the-authors-own-team)
- [a sign-off records the version read and asks again only for retraining; reminders ship off (HB3.4)](docs/design-decisions.md#sign-offs-are-versioned-and-reminders-ship-off)
- [bookmarks follow the account; notes stay in the browser unless synced behind a warning (HB2.2)](docs/design-decisions.md#bookmarks-follow-the-account-notes-stay-in-the-browser)
- [display settings live on `<html>`, kept in the browser; read aloud is the browser's speech (HB2.3)](docs/design-decisions.md#display-settings-stay-in-the-browser-and-read-aloud-is-the-browsers)
- [axe gates every handbook screen, focus follows the reader, light-mode links take the darker green in both apps (HB2.4)](docs/design-decisions.md#axe-gates-every-handbook-screen-and-the-accent-ink-is-darker-in-light-mode)
- [the form library: PDFs from the repo's forms/ folder, stored in ManualFiles, drawn by pdf.js on the page's thread (HB4.1)](docs/design-decisions.md#the-form-library-reads-the-repo-s-forms-folder)
- [and since HBR1 it wears Team Tools' frame, its home a shelf of the team's lookups on calls (handbook refresh, 2026-11-02)](docs/design-decisions.md#the-handbook-app-wears-team-tools-frame)
- [its section page dressed on its own side, its search a page whose missing topics reach Team Tools' queue (HBR2)](docs/design-decisions.md#the-handbook-app-dresses-the-shared-reader-on-its-own-side)
- [its quizzes as cards, a sitting one question a screen, every answer on the result — never the right option (HBR3)](docs/design-decisions.md#the-handbook-app-quizzes-are-cards-and-a-sitting-is-one-question-a-screen)
- [Training, Profile & team, Saved, Forms and Display as flat cards; Display gains a theme (HBR4)](docs/design-decisions.md#the-handbook-app-training-profile-saved-forms-and-display-are-cards)
- [a sign-off is of the text shown and records the retraining state it saw; unfinishable plan items are not counted; per-reader limits …](docs/design-decisions.md#c26-a-handbook-sign-off-is-of-the-text-shown)
- [the page says what it could not load, asks before a quiz is left …](docs/design-decisions.md#c26-the-handbook-page-says-what-it-could-not-load)
- [its follow-ons: manager surfaces that follow a late profile, a dead link that leaves the reader in place …](docs/design-decisions.md#c26-batch-8-follow-ons)
- [the second pass: Reference folds at the shell's breakpoint, the dark deep tones mix toward the ink at the token …](docs/design-decisions.md#c26-second-pass-follow-ons)

## Operator State Checklist

### Spreadsheet / storage map (one-screen reference)

NINE distinct stores (the ninth, Dept Requests, is a tab that defaults onto the ADP sheet — F-11), split deliberately along PHI / payroll / HR /
PHI-free / external lines and by retention policy — **consolidation is NOT
advised** (the boundaries are the point); manage them as a set instead. The
admin **Manage → Admin → System → Storage Health** panel (`getStorageHealth`)
shows each store's configured / reachable / **tz-vs-CONFIG** status live — the
one-pane-of-glass for this table. Keep them in one Drive folder for sanity.

| Store | Script Property (fallback) | Tabs | Class | Retention | Resolver |
|-------|----------------------------|------|-------|-----------|----------|
| Time Clock / ADP | `ADP_SS_ID` (CONFIG placeholder) | Employees (roster), Timesheet, TimesheetArchive (cold tier, INV-153 — **read back by every timesheet range reader** through `timesheetRowsInRange_` since cycle 23 TC2-9; the export since F1), TimeOffRequests, AuditLog, PunchAdjustRequests, ClientErrors (INV-150), ViewUsage (feature-usage telemetry, 2026-08-13), DigestDeliveries (the automated-email delivery log — PHI-free, 90 days, cycle 25 E1 G3 + follow-ups), ActivityLog (app-activity pings — ids and times, 25post round 12 E2; with each block's click and keystroke COUNTS since AC1; at most forty rows a person per ten minutes since FS3; 14 days since Batch G, condensed first into ActivitySummary — one plain-text row per rep per day, kept; Timesheet column J marks an inferred punch, or one a manager confirmed as is — DQ3; column K the reason an adjusted punch gives — 26post P1), SpanishManualResolved, SpanishClaims (advisory claim/assign, append-only PHI-free — pilot round 2), PtoAccrualLedger (the PTO accrual ledger's side copy, one plain-text row per rep — moved off per-rep Script Properties 2026-11-02), OvertimeDays (a manager's overtime mark per day, plain text, latest wins — 26post P2), NotifyPrefs (each person's switched-off email types, one row a person — 26post N), NoteEscalations (which call notes are escalated — ids and times, append-only, PHI-free; 28post Batch 4), TeamBadges (every badge given, one plain-text row each, append-only, the latest per badge wins — 28post Batch 9) | Payroll + shared audit | kept (archive moves, never deletes) | `getAdpSS_` |
| CDR Report | `CDR_SS_ID` (CONFIG placeholder) | DQE Historical Data (its Queue Split column read BY HEADER for the Spanish share since 26post S3), CSR Transfer Historical Data, Agent Alias Overrides, Inbound Calls (the break-coverage demand layer), Outbound Calls (every outbound call — read by header for the adjusted metrics since M1; watched by the data stamp since cycle 26 F24), Partial Days (the Department Dashboard's marks for a day an agent worked part of — Date · Agent · Credit, columns A–C ONLY; column D, the Reason, is never read — `getCdrPartialDays_`, cycle 26 Batch PD; no tab is the steady state), Company Holidays (H1 — the ONE holiday calendar, `getCompanyHolidays_`; federal fallback only while the tab is absent/empty/unreadable), Dashboard Standards (H2 — the answer target / amber band / team-avg excludes this app tones and benchmarks against, `getCdrDashboardStandard_`; no tab = no standard, never a fallback number), DO NOT EDIT! (the Department Dashboard's roster — read by the intake Send-to picker for the Sales and PAP teams since 25post B6, `intakeTeamRoster_`; a failed read is named beside the app users). **Since Batch 3 the Storage Health CDR row states which calendar and which standard are LIVE, with a CDR-area finding for every fallback state — and, since Batch PD, the Partial Days tab's state in counts** | External (read-only) | owned by `call-data-reporting` | `getCdrSS_` |
| Intake | `INTAKE_SS_ID` (CONFIG placeholder) | Offerings, PPD/PMD/PAPSubmissions, IntakeFeedback (what a recipient wrote about a recommendation — may name the patient; from a roster employee or, since cycle 26 F22, any org sign-in) | **PHI** | kept — NO purge exists (cycle 26 F23 corrected "optional purge") | `getIntakeSS_` |
| Dept Requests | `DEPT_REQUESTS_SS_ID` (**falls back to the ADP sheet**) — only while UNSET; a set but unopenable id THROWS by name since cycle 22 A3 | DeptRequests (the inter-department request tracker — its `PatientTrx` column names a patient, operator testing note 6; then ThreadId, ReopenedAt, RepliedAt, ReplyVerdict for the reply scan, 22post D, and ReplyReason, cycle 25 E4 — no reply text is stored), DeptReplyReviews (cycle 25 E4 — each answer to a held reply: id, rule, answer, who; PHI-free), DeptRequestCrmChecks (DR1 — the audit list's Checked-in-CRM marks: id, yes/no, who, when; append-only, the latest per request wins; PHI-free), DeptResolveComments (what a person wrote when resolving — may name a patient; append-only, 28post Batch 2), DeptRequestUrgent (which requests are urgent: id, yes/no, who, when; append-only, the latest wins; every re-send adds a row; PHI-free, 28post Batch 3) | **PHI-adjacent** | kept | `getDeptRequestsSS_` — Storage Health probes it since Batch 5 (2026-09-18) and warns while unset: set it to the Intake spreadsheet, the `FORMS_SS_ID` recommendation |
| Forms | `FORMS_SS_ID` (**falls back to the ADP sheet**) | FormTokens, FormSubmissions, ScheduledCalls (scheduled-call reminders — labels may name a patient, so PHI-class; epoch-ms NUMBER cells; pilot round 2) | **PHI** | 90-day purge (if enabled; ScheduledCalls is NOT purged) | `getFormsSS_` |
| Knowledge Base + Training | `KB_SS_ID` (CONFIG placeholder) | KB, KbViews, KbFeedback, KbContentRequests, KbComments (per-article discussion — append-only + soft-delete moderation, pilot round 3), KbRevisions, TrainingAssignments, TrainingCompletions, Quizzes, QuizAttempts, QuizResets (the retry limit's manager resets — ids only, cycle 23 TRN-1), **the operator-maintained, app-never-writes lookup tables:** InsurancePayors (payor acceptance, 2026-08-25; Medicare / MA) and MedicaidPayors (Primary Medicaid — PT1), UhcPayors and BcbsPayors (by state, with the insurer — PT2), ManualMobilityPayors (non-PMD items by payor — PT4; all uploaded from the source sheet's own export, PT1a), OopPricing (out-of-pocket prices — **every column discovered BY HEADER STEM, including the item name**: a name-ish header wins and column A is only the fallback, because the operator's real sheet has `HCPCS` in A and the item in C. EVERY price-role column is kept and labelled, since one item carries pick-up / with-shipping / with-tech-delivery totals that are all correct for different fulfilments; any other column passes through verbatim. **The Area Eligibility column is READ BY AN ENGINE** (and also shown verbatim, as an `area` chip on each price result — seams F16 corrected "not displayed") — see INV-209 — and a quoted price is re-verified against this tab at SEND time, see INV-208) and LocationAcceptance (delivery reach — headers in ROW 1; `Type` = warehouse rows with a geocoded Address, or city rows with State + Accepts; both 2026-09-16. Since T7 (2026-09-22) the city rows DECIDE for an item whose Area Eligibility says `listed cities`, and a tab that yields nothing usable is a named finding rather than an empty registry), ManualImport (the procedures-manual import ledger — per `man-…` id the export's SourceHash and the hash of what the import wrote, 22post M1) and ManualMeta (the manual's version, call router, changelog and — since M5b — the glossary's search synonyms, as JSON in A2, 22post M2) and ManualImages (the manual's images themselves — base64 split across rows by key and part, with the content hash; M4-FU3, since the domain disables Apps Script's Drive) and KbImages (article images — the same row shape, APPEND-ONLY and keyed by content hash; cycle 23 DRV-3; an admin may remove the ones no stored text names, FO-26-98) and KbSearchSignal (the Reference search signal — admin-vocabulary terms only, no rep, no query; 90-day purge; cycle 25 E6) and KbSearchSignalHb (the handbook app's searches, the same shape, appendRow only, read and purged with it — HB1.4) and KbSearchConfig (Team Tools' synonyms + auto-tag rules mirrored for the handbook app, A2 — HB1.4) and ManualQuizzes (the handbook's official quizzes with their answer keys, written by the manual import only when changed — HB3.1) and ManualFiles (the handbook's form PDFs in the ManualImages row shape plus title, summary and sections; written by the import only when changed — HB4.1) and OopImages + OopImageIndex (the OOP items' pictures, read from OopPricing's image column by an admin press, the KbImages row shape — 26post O2) | PHI-free by policy | kept (KbSearchSignal: 90-day purge) | `getKbSS_` |
| Employee Docs (HR) | `HR_DOCS_SS_ID` (**no fallback**) | EmpDocs, DocSignatures, EmpDocTemplates, Coaching (its trailing ImageKey since Batch F, HandbookJson since 28post Batch 8), OneOnOnes (the 1-on-1 log — voided, never deleted), CoachingSettings (each manager's 1-on-1 cadence), CoachingImages (a coaching item's screenshot, KbImages row shape) — the last three Batch F, auto-provisioned; EmpDocFiles (an employee document's PDF, KbImages row shape, keyed by SHA-256, named by EmpDocs' trailing PdfKey — Batch H), LetterheadLogos (the letterheads' logos, the same row shape, by content; EmpDocs' trailing LetterheadId names the letterhead — ED4), CoachingAudioParts (which mailbox message holds which piece of a coaching item's call recording, label `Coaching-Recordings`; Coaching's trailing AudioKey, AudioRemovedMs, VoidedMs — 28post Batch D) | HR — keep-forever; a coaching recording's audio is **PHI**, in the mailbox | **never purged** (INV-122/INV-134) — a template is not a document: a manager may delete one, and every issued document keeps its own copy; and a coaching recording's AUDIO goes 90 days after it is acknowledged (`COACH_AUDIO_KEEP_DAYS`, 0 keeps) | `getHrDocsSS_` |
| QA (recordings) | `QA_SS_ID` (**no fallback**) | QaRecordings (Drive-folder index: status/assignee/agent/shared — Phase 2 added the trailing Agent column; Phase 3 the SharedMs release stamp, 0 = unshared; design handoff PR 5 added DurationSec + SkipReason, header self-heals; 26post QA-R2 the trailing AudioRemovedMs — when a dropped-in recording's audio was removed; 26post R6 the trailing DeletedMs — a manager deleted it from the queue, the row and its review kept; Cycle 28 F51 the trailing DoneMs — when its review was last marked done, kept across a reopen; 28post X4 the trailing AudioRestoredMs — when a manager put removed audio back), QaExemptions (PR 5 — the audit-period exemption ledger: EmpName/Period/GrantedBy/GrantedMs/Active, append-only, latest row per (name, period) wins; written only by the manager-gated `qaSetExemption`), QaComments (timestamped review comments — soft-delete, append-only), QaScorecards (structured review scores — append-only, latest per (recording, reviewer) wins), QaUploadParts (26post QA-R1 — which mailbox message holds which 3 MB piece of a recording a manager dropped in, and since QA-R2 WHOSE mailbox: ids, sizes and the file's own name, which carries the caller's phone number; the AUDIO itself is in the deploying account's mailbox under the label `QA-Recordings`, never in a sheet) | QA/HR-adjacent (comments may name patients; reviews reference agents; a dropped-in recording's audio is **PHI**, in the mailbox) | optional review-record purge (`QA_REVIEW_RETENTION_DAYS`, default 0 — QaComments + QaScorecards ONLY; the recordings index + Drive files are never touched); dropped-in AUDIO is removed nightly — 30 days after a review is marked done, 90 after it was added when none was finished, a reopened review at the later of the two, audio a manager put back or replaced at least 30 days from then (`QA_AUDIO_KEEP_*_DAYS`, 0 keeps; 26post QA-R2, Cycle 28 F51, 28post X4–X5) — the review rows never | `getQaSS_` |
| Call Notes (per-rep) | `Employees` col L (`CallNotesSheetId`) | Notes, NotesArchive (cold tier), Scratchpad (one row per PAGE since Batch S, 2026-11-02 — A the page in a plain-text-pinned cell, B its save time, C its format (`html` or `text` since 22post B), D its name, E its id; row 1 is the legacy page `main`; at most 10 — the server-backed personal scratchpad, pilot round 3; PHI-plausible free text, so it rides the per-rep PHI store; NOT touched by the archive/purge tiers) — one Sheet **per rep** | **PHI** | optional archive + optional purge (live + cold) | `getCallNotesSheet_` |

**Every store's timezone MUST equal `CONFIG.TIMEZONE`** (coerced date/time reads
drift otherwise — the S1.1 tripwire `config_adpSheetTzMatchesConfig` enforces it
for the ADP sheet; Storage Health surfaces it for all). **Recommended
consolidation (the only one):** set `FORMS_SS_ID` to the Intake spreadsheet so
form PHI isn't co-located with the ADP/payroll sheet (the back-compat fallback) —
since pilot round 2 this recommendation also covers the `ScheduledCalls` tab
(reminder labels plausibly name patients, so they belong on the PHI store too).
Test-only twins: `TEST_CDR_SS_ID`, `TEST_INTAKE_SS_ID`, `TEST_HRDOCS_SS_ID`,
`TEST_KB_SS_ID` (cycle-10 M-9 — the KB fixture `_withTestKb_` provisions),
`TEST_FORMS_SS_ID` and `TEST_QA_SS_ID` (2026-09-16 — `_withTestForms_` /
`_withTestQa_`; before them the forms tests wrote to the LIVE forms store,
which is the ADP/payroll sheet when `FORMS_SS_ID` is unset). All six are
auto-provisioned on first use and reported by the suite's `── Suite
environment ──` block; delete one to force a fresh fixture.
Auto-managed diagnostics: `ACTIVITY_LOG_FAILS` (cycle 26 F30 — `{count, firstMs, lastMs, lastError}`, an ActivityLog row that could not be written; on the health dot and digest for 48 hours after the latest, and named on Day Edit / Team Punches for a day it touches; delete to reset) `DIGEST_DELIVERY_LOG_FAILS` (cycle 25 E1 follow-ups — `{count, firstMs, lastMs, lastError}`, a delivery-log row that could not be written; named on Admin → System → Email deliveries while its latest failure is inside the view window, and since Cycle 28 F34 on the health dot and the failure digest for 48 hours after the latest; delete to reset) `WITNESS_AUDIT_FAILS` (cycle-10 C4 — the
`{count, lastAt, lastAction}` lost-tamper-witness counter stamped by
`writeWitnessAuditLog_` after a failed retry; surfaced in Automation Health +
the failure digest's 48h window; delete the property to reset the counter)
`AUTOMATION_LAST_ERRORS` (cycle-18 F4 — `{job: {at, message}}` stamped by a trigger handler's own catch and cleared on its next clean run, because a handler that RETURNS an error object reaches nobody; since cycle 25 E1 (ST2) every job records through ONE contract, `runAutomationJob_` — `ok` clears, `idle` leaves it, `partial` / `failed` stamp, and a partial entry also carries `status: 'partial'` and the first `skipped` names; since Batch 4 (2026-09-18) the keys `MissedPunchAlerts`, `DailyExportCheck` and `AutomationHealthDigest` stamp too, a key the JOB_CHECKS table does not know still reaches the digest, and the Admin finding shows the stamped MESSAGE; since cycle 23 (Batch 4a) `ManagerDailyBrief` (send failures), `TrainingOverdueDigest`, `CoachingRecapDigest`, `DeptRequestReminderDigest`, `TimesheetArchive` and `QaReviewPurge` stamp too, every stamp ships a human label (`AUTOMATION_ERROR_LABELS`), and a stale digest whose job failed inside its window names that failure instead of the trigger (`DIGEST_ERROR_KEYS`); since cycle 24 (seams F2/F3) `CallNotesEodDigest` stamps a failed EOD send or unreadable Sheet, and a grouped job's unexpected throw lands under its job key (`TRIGGER_HANDLER_JOB_KEYS`), never the raw handler name; since cycle 25 (F4/F5) the weekly/urgent digests stamp a failed send, and `CallNotesPurge`, `CallNotesArchive`, `CallNotesArchivePurge`, `CallNotesReconcile` and `FormDataPurge` stamp a run that died or skipped a rep Sheet (named) under their job-table action; since cycle 25 Batch 3b `DeptReplyScan` also stamps a run whose per-run cap left open requests unread (F54), and the Admin "Reconcile Sheets" press (`reconcileCallNotesNow`, audit action `CallNotesReconcileManual`) neither stamps nor clears `CallNotesReconcile` (F57); read by `automationProblems_` onto the health dot + failure digest. Auto-managed — delete the property to clear a stale failure flag) `PTO_ACCRUAL_RECONCILE` (operator 2026-09-15 — `{at, window, toppedUp, days,
shortfalls[], skipped[], incomplete[], truncated}`, the last accrual reconcile
pass's outcome, stamped by `creditMonthlyPtoAccruals` and read by
`automationProblems_` onto the health dot + failure digest so a shortfall or an
unreconcilable month is visible without re-running two full sheet reads.
Since Batch 4 (2026-09-18) it is REWRITTEN on every path the job takes — an
early return (tracking off, no accruing reps) stamps an empty pass with a
`reason`, so a stale shortfall stops alarming. Auto-managed — delete the
property to clear a stale flag) `PTO_ACCRUAL_LEDGER_SINCE` (cycle 25 F17 — the month the accrual ledger's side copy began; the copy itself, `{YYYY-MM: hours credited for}` per rep, the newest 12 months, written beside every PtoAccrualCredit audit row so the reconcile still sees a month that scrolled out of the AuditLog tail, is the ADP sheet's `PtoAccrualLedger` tab since 2026-11-02 — a legacy `PTO_ACCRUAL_LEDGER_<empId>` key is still read until the editor function `moveLedgersOutOfScriptProperties()` copies, verifies and deletes it. Auto-managed — do NOT delete a rep's row or key by hand: it is part of what has been paid for, and the AuditLog tail is the only other copy) `OPEN_PUNCH_CHECK`
(operator 2026-09-15 — `{at, window, reps, days, expiring, detail[]}` or
`{at, error}`, the last daily open-punch scan, stamped by `checkOpenPunches`
at 8am and read by `automationProblems_` an hour later so the 9am health digest
emails it. A FAILED scan stamps the error, so an empty finding list is never a
clean board. Auto-managed — delete to clear) `CN_REP_LEASE_<sheetId>` (25post — `{token, until}`, a rep's note-save lease, present only while a save runs and gone when it ends; a killed save's lease expires after 60 s — never delete one by hand mid-shift; `CN_SCRATCH_LEASE_<sheetId>` is the same for a Scratchpad save or page change, cycle 26 F42) `AUTOMATION_WATCH_SINCE` (25post — `{'digest:<key>' | 'job:<action>': ms}`, when each liveness check was first watched; seeded with the install time, a key added by a deploy or a newly enabled job gets the time it was first read, so its absence counts only from then; auto-managed — delete to re-seed) `AUTOMATION_RUNS` (cycle 22 A1 — every automation job's last run, `{action: {ts, notes}}`, stamped by `writeAuditLog_` beside the job's audit row so liveness never depends on the row staying inside the AuditLog tail; ONE key since 2026-11-02, where each job had an `AUTOMATION_RUN_<action>` key — a legacy one is read until `moveLedgersOutOfScriptProperties()` folds it in; delete the ledger to forget every job's last run) `OFFBOARDED_EMAILS` (cycle 22 S7 — the lowercased addresses `offboardEmployee` removed, capped 100, read by the managerSource detector; auto-managed) `AUTOMATION_TRIGGER_OWNER` (cycle 22 follow-ups — `{email, by, at}`: since cycle 23 CORE-03 `email` is the account the triggers RUN AS and `by` whoever ran `installAutomationTriggers`; read by the triggerOwner detector, and since cycle 25 F60 its `at` dates the install, so a digest with no heartbeat past its window is reported as never run; auto-managed) `QA_SYNC_CONTINUATION` (cycle 22 D3 — `{folderId, token}`, the resume point of a capped QA Drive sync; cleared by a completed walk; delete to restart from the top) `EXPORT_FAILED_PERIODS` (Cycle 28 FO-28-7 — `{"<pay cycle>|<start>..<end>": {at, message}}`, the periods whose automated payroll export failed and nobody has had since; the Daily export check stays failed while one is listed; a manual ADP export covering the whole period removes it; auto-managed — delete it only to dismiss a failure that was handled another way) `PAY_WEEK_REMINDER_SENT` (cycle 26 F28 — `{day, to: [addresses]}`, who has been sent today's pay-week reminder, so a 9 am run that was missed or failed is made up by the next hourly run and nobody is sent it twice; one day only; auto-managed — deleting it during a reminder day sends that day's reminders again) `COACHING_RECAP_OWED` (Cycle 28 F56 — `{empId: cutoff}`, each rep whose weekly coaching recap failed and where their owed window starts; the next run sends them that span and clears them; absent when nothing is owed; auto-managed — deleting it drops what is owed) `TEST_STASH_VALUE_<key>` / `TEST_STASH_ABSENT_<key>` (cycle 26 F73 — the editor suite's copy of a live property a test is overwriting, with `TEST_STASH_AT_<key>`, when it was taken — FX1; present only during that test, or after a killed run until `setupTestEnvironment` or `cleanupTestData` puts the value back — do NOT delete one by hand: it is the only copy of the real setting) and `SELF_TEST_LAST_RESULT` (INV-162 — the nightly self-test outcome
`{date, mode, pass, fail, skip[, error]}`; delete to clear a stale failure
flag after fixing).

State that exists outside the codebase and must be set up
manually for a fresh deploy or environment:


### Inventory — what exists, and where it is documented

One line per standing item. The detail is the entry of the same name below;
the dated round entries that used to sit here moved to
[`docs/operator-log.md`](docs/operator-log.md) (Batch D1).

- [Blue-green (a personal dev instance alongside the team's prod) — see `docs/deployment.md`](docs/operator-state.md#operator-blue-green-a-personal-dev-instance-alongside-the-team-s-prod)
- [`CONFIG.ORG_EMAIL_DOMAINS` — the org's sign-in domains, read by doGet's outsider check (cycle 23 CORE-05), the intake outside-recipient confirm (Batch 11 INT-3) and the Spanish resolved reply's outside-address check (cycle 26 F12)](docs/operator-state.md#operator-config-org-email-domains-cycle-23)
- [The server is FOURTEEN files, and `filePushOrder` is load-bearing (Batch F2) — incl. the one-time fix to an existing `.clasp.dev.json`](docs/operator-state.md#operator-the-server-is-fourteen-files-and-filepushorder-is-load-bearing)
- [The Timesheet timezone REPAIR (operator 2026-09-02 — the PH roster flip done mid-shift)](docs/operator-state.md#operator-the-timesheet-timezone-repair-operator-2026-09-02-the-ph-ros)
- [The QA module Phase 1 (operator 2026-08-27) needs THREE Script Properties and one Drive folder before it does anything](docs/operator-state.md#operator-the-qa-module-phase-1-operator-2026-08-27-needs-three-script) · [recordings dropped into the app — no Drive: the Gmail API under Services on each project, the `QA-Recordings` mailbox label, the `QaUploadParts` tab (26post QA-R1); since QA-R2 the audio is removed nightly — `QA_AUDIO_KEEP_REVIEWED_DAYS` / `QA_AUDIO_KEEP_UNREVIEWED_DAYS` (30 / 90; 0 keeps), the `AudioRemovedMs` column, and the triggers must be installed by the deploying account; since R6 a manager deletes a recording — the `DeletedMs` column; since Cycle 28 F51 the `DoneMs` column, nothing to set](docs/operator-state.md#operator-qa-recordings-without-drive-26post)
- [Set Script Property `ADP_SS_ID`](docs/operator-state.md#operator-set-script-property-adp-ss-id)
- [Set Script Property `CDR_SS_ID`](docs/operator-state.md#operator-set-script-property-cdr-ss-id) · [the CDR Report's `Outbound Calls` tab feeds the adjusted metrics (M1)](docs/operator-state.md#operator-m1-outbound-calls-tab) · [the CDR Report's `Partial Days` tab — read A–C only, nothing to set (Batch PD)](docs/operator-state.md#operator-pd-partial-days-tab)
- [The `Company Holidays` tab (CDR Report workbook) — ONE holiday calendar shared with the Department Dashboard (H1, 2026-09-17)](docs/operator-state.md#operator-the-company-holidays-tab-cdr-report-workbook)
- [Script Property `TEST_CDR_SS_ID`](docs/operator-state.md#operator-script-property-test-cdr-ss-id)
- [Set Script Property `INTAKE_SS_ID`](docs/operator-state.md#operator-set-script-property-intake-ss-id)
- [Intake recipient addresses are Script-Property-backed](docs/operator-state.md#operator-intake-recipient-addresses-are-script-property-backed)
- [Script Property `TEST_INTAKE_SS_ID`](docs/operator-state.md#operator-script-property-test-intake-ss-id)
- [Set Script Property `KB_SS_ID`](docs/operator-state.md#operator-set-script-property-kb-ss-id)
- [The `KbImages` tab (KB spreadsheet) — article images since cycle 23 DRV-3; app-owned, append-only; the one-time DocumentApp check](docs/operator-state.md#operator-the-kbimages-tab-cycle-23) — since FO-26-98 an admin removes the unused ones from Storage inventory
- [Script Property `KB_IMAGES_FOLDER_ID`](docs/operator-state.md#operator-script-property-kb-images-folder-id) — since cycle 23 DRV-3 only for file ingest and legacy image links
- [Script Property `KB_SEARCH_SYNONYMS`](docs/operator-state.md#operator-script-property-kb-search-synonyms)
- [Quiz import from Google Forms requires the Google Forms OAuth scope](docs/operator-state.md#operator-quiz-import-from-google-forms-requires-the-google-forms-oaut)
- [KB Phase 2 converter requires the Google Docs OAuth scope](docs/operator-state.md#operator-kb-phase-2-converter-requires-the-google-docs-oauth-scope)
- [Set Script Property `KB_AI_API_KEY` to enable the KB AI guidance card (Phase A)](docs/operator-state.md#operator-set-script-property-kb-ai-api-key-to-enable-the-kb-ai-guidan)
- [Script Properties `KB_AI_DAILY_CAP` / `KB_AI_MODEL`](docs/operator-state.md#operator-script-properties-kb-ai-daily-cap-kb-ai-model)
- [Script Properties `KB_AI_GENERATION` / `KB_AI_SPEND`](docs/operator-state.md#operator-script-properties-kb-ai-generation-kb-ai-spend)
- [Script Property `KB_MAP_GEOCODE_CACHE`](docs/operator-state.md#operator-script-property-kb-map-geocode-cache)
- [The `Dashboard Standards` tab (CDR Report workbook) + `CDR_DASHBOARD_DEPT` — the answer target / amber band / team-avg excludes are the Department Dashboard's, published (H2, 2026-09-17; replaced `CDR_ALERT_THRESHOLD`)](docs/operator-state.md#operator-the-dashboard-standards-tab-cdr-report-workbook)
- [Set Script Property `MANAGER_EMAILS`](docs/operator-state.md#operator-set-script-property-manager-emails)
- [Script Property `ADMIN_EMAILS`](docs/operator-state.md#operator-script-property-admin-emails)
- [Punctuality tracking (Manage module tab)](docs/operator-state.md#operator-punctuality-tracking-manage-module-tab)
- [Coverage planner is business-hours/weekday scoped](docs/operator-state.md#operator-coverage-planner-is-business-hours-weekday-scoped)
- [Spanish-inbox tracking (Gmail) needs 3 things](docs/operator-state.md#operator-spanish-inbox-tracking-gmail-needs-3-things) · [the `spanishResolveReply` toggle, the resolve tab's `Outcome` column, auto-assign to clocked-in members (SP1)](docs/operator-state.md#operator-spanish-resolve-with-reply-sp1) · [the resolve tab's `EnteredBy` column, assignment mail with the request, bulk assign (26post R2); the `spanishAssignOnThread` toggle (R2b)](docs/operator-state.md#operator-spanish-inbox-r2-26post)
- [Elapsed time is BUSINESS hours, and ONE pure core computes it (operator 2026-08-31)](docs/operator-state.md#operator-elapsed-time-is-business-hours-and-one-pure-core-computes-it)
- [Inter-department request tracking (`DeptRequests` / Part B)](docs/operator-state.md#operator-inter-department-request-tracking-deptrequests-part-b) · [its audit list's `DeptRequestCrmChecks` tab and the `deptResolvedReply` reply on Mark resolved (DR1); its `DeptResolveComments` and `DeptRequestUrgent` tabs (28post)](docs/operator-state.md#operator-dept-request-audit-and-resolved-reply-dr1)
- [External fillable-form links must be the canonical anonymous `/exec` URL](docs/operator-state.md#operator-external-fillable-form-links-must-be-the-canonical-anonymous)
- [External anonymous web-app access is BLOCKED by Workspace admin policy on this domain — the `?form=<token>` fillable-form route is non-functional for external recipients](docs/operator-state.md#operator-external-anonymous-web-app-access-is-blocked-by-workspace-ad)
- [`Employees` sheet column E = `PayCycle` — also decides the live-view presence rule (22post C-3)](docs/operator-state.md#operator-employees-sheet-column-e-paycycle)
- [`Employees` sheet column K = `PtoEnabled`](docs/operator-state.md#operator-employees-sheet-column-k-ptoenabled)
- [Onboarding a NEW team member no longer needs a hand-edit of the Employees sheet (2026-08-07)](docs/operator-state.md#operator-onboarding-a-new-team-member-no-longer-needs-a-hand-edit-of)
- [Daily automation triggers](docs/operator-state.md#operator-daily-automation-triggers) · [the hourly Dashboard call-data read-ahead (PF1)](docs/operator-state.md#operator-cdr-read-ahead-pf1) · [routine mail goes out on workdays; the `indiaClockReminders` toggle (26post R1)](docs/operator-state.md#operator-routine-mail-on-workdays-26post-r1)
- [Call-notes retention is OFF by default](docs/operator-state.md#operator-call-notes-retention-is-off-by-default)
- [Call-notes cold-archive is the SAFE retention tier (also OFF by default)](docs/operator-state.md#operator-call-notes-cold-archive-is-the-safe-retention-tier-also-off)
- [Call-notes 3rd-tier cold-store purge (also OFF by default)](docs/operator-state.md#operator-call-notes-3rd-tier-cold-store-purge-also-off-by-default)
- [Include-archive search](docs/operator-state.md#operator-include-archive-search)
- [Admin "Retention" panel (Config sub-tab)](docs/operator-state.md#operator-admin-retention-panel-config-sub-tab)
- [Form-data retention is OFF by default](docs/operator-state.md#operator-form-data-retention-is-off-by-default)
- [Forms PHI store — set `FORMS_SS_ID` to segregate (forms-hardening)](docs/operator-state.md#operator-forms-phi-store-set-forms-ss-id-to-segregate-forms-hardening)
- [`FORM_CONSENT_VERSION` in CONFIG](docs/operator-state.md#operator-form-consent-version-in-config)
- [`MANAGER_TIMEZONE`](docs/operator-state.md#operator-manager-timezone)
- [Timezone model — three distinct concepts, don't conflate them](docs/operator-state.md#operator-timezone-model-three-distinct-concepts-don-t-conflate-them)
- [`CONFIG.COVERAGE_MIN_STAFF`](docs/operator-state.md#operator-config-coverage-min-staff)
- [`CONFIG.KB.REVIEW_DUE_DAYS`](docs/operator-state.md#operator-config-kb-review-due-days)
- [`CONFIG.SHIFT_SCHEDULE`](docs/operator-state.md#operator-config-shift-schedule)
- [`Employees` sheet column L = `CallNotesSheetId`](docs/operator-state.md#operator-employees-sheet-column-l-callnotessheetid)
- [`Employees` sheet column M = `ManagerEmail`](docs/operator-state.md#operator-employees-sheet-column-m-manageremail) — a rep's own manager: documents, coaching and, since 28post Batch 4, escalated call notes
- [`Employees` sheet column N = `Departments`](docs/operator-state.md#operator-employees-sheet-column-n-departments)
- [`Employees` sheet column O = `Schedule`](docs/operator-state.md#operator-employees-sheet-column-o-schedule)
- [Script Property `SPANISH_VM_MIN_SECONDS`](docs/operator-state.md#operator-script-property-spanish-vm-min-seconds)
- [The `InsurancePayors` tab (KB spreadsheet) — payor acceptance, and since T3 its HCPCS column headers are a JOIN KEY](docs/operator-state.md#operator-the-insurancepayors-tab-kb-spreadsheet) · [the upload takes the source export; the `INS_PAYOR_NOTE` standing note (PT1a)](docs/operator-state.md#operator-pt1a-payor-source-import) · [the `MedicaidPayors` tab (PT1)](docs/operator-state.md#operator-pt1-payor-tables) · [the `UhcPayors` and `BcbsPayors` tabs (PT2)](docs/operator-state.md#operator-pt2-payor-tables-by-state) · [the `ManualMobilityPayors` tab (PT4)](docs/operator-state.md#operator-pt4-manual-mobility-items)
- [The `OopPricing` and `LocationAcceptance` tabs (KB spreadsheet)](docs/operator-state.md#operator-the-ooppricing-and-locationacceptance-tabs-kb-spreadsheet) · [item pictures: the image column, the press, the `OopImages` / `OopImageIndex` tabs (26post O2)](docs/operator-state.md#operator-oop-item-pictures-o2)
- [Script Property `CDR_QUEUE_GROUPS`](docs/operator-state.md#operator-script-property-cdr-queue-groups)
- [Script Property `DR_SLA_TARGETS`](docs/operator-state.md#operator-script-property-dr-sla-targets) · [`DR_AUTO_CLOSE_DAYS`](docs/operator-state.md#operator-script-property-dr-auto-close-days) — days before an unanswered request closes (28post Batch A)
- [Script Property `KPI_BANDS`](docs/operator-state.md#operator-script-property-kpi-bands) — the KPI colours' cut-offs, written by Admin → Config (28post Batch 1)
- [Set Script Property `HR_DOCS_SS_ID`](docs/operator-state.md#operator-set-script-property-hr-docs-ss-id) · [its `OneOnOnes`, `CoachingSettings` and `CoachingImages` tabs — the 1-on-1 log, each manager's cadence (default 14 days, 0 = off) and coaching screenshots; team = roster column M (Batch F)](docs/operator-state.md#operator-the-coaching-one-on-one-tabs-batch-f) · [its `EmpDocFiles` tab — documents issued as PDFs (Batch H)](docs/operator-state.md#operator-the-empdocfiles-tab-batch-h) · [call recordings on coaching items — the `CoachingAudioParts` tab, the `Coaching-Recordings` label, `COACH_AUDIO_KEEP_DAYS` (28post Batch D)](docs/operator-state.md#operator-coaching-recordings-28post)
- [`Employees` sheet column P = `PayRate`](docs/operator-state.md#operator-employees-sheet-column-p-payrate)
- [`Employees` sheet column Q = `PtoAccrual`](docs/operator-state.md#operator-employees-sheet-column-q-ptoaccrual)
- [`CONFIG.PTO_ACCRUAL_BASIS_HOURS` (80) + `CONFIG.PTO_HOURS_PER_DAY` (8)](docs/operator-state.md#operator-config-pto-accrual-basis-hours-80-config-pto-hours-per-day-8)
- [`Employees` sheet column R = `AccruedThrough`](docs/operator-state.md#operator-employees-sheet-column-r-accruedthrough)
- [`ROSTER_CACHE_KEY` = `'employee_roster_v13'`](docs/operator-state.md#operator-roster-cache-key-employee-roster-v11) · [`Employees` columns T and U = `StartDate` / `EndDate` — they bound the holiday credits (FO-26-109)](docs/operator-state.md#operator-employees-columns-t-u-dates) · [`Employees` column S = `Company`, the `EMPDOC_LETTERHEADS` property and the `LetterheadLogos` tab — the letterheads (ED4)](docs/operator-state.md#operator-letterheads-and-roster-company-ed4)
- [Call-notes department list + state tax rates](docs/operator-state.md#operator-call-notes-department-list-state-tax-rates)
- [Script Property `CN_ARCHIVED_TAGS`](docs/operator-state.md#operator-script-property-cn-archived-tags)
- [Script Property `CN_EMAIL_TEMPLATES`](docs/operator-state.md#operator-script-property-cn-email-templates)
- [Script Property `CN_EXTERNAL_LINKS`](docs/operator-state.md#operator-script-property-cn-external-links)
- [Script Property `CN_FEATURE_FLAGS`](docs/operator-state.md#operator-script-property-cn-feature-flags)
- [Script Property `AUTOMATION_DIGEST_LAST_RUNS`](docs/operator-state.md#operator-script-property-automation-digest-last-runs) — since Cycle 28 F32 also `managerBriefSent`, the daily brief's delivery beat, and since F17 a `skipped:<key>` mark beside a heartbeat a weekend or holiday run stamped
- [Consolidated manager daily brief is OFF by default (INV-151)](docs/operator-state.md#operator-consolidated-manager-daily-brief-is-off-by-default-inv-151) — each manager's own since Cycle 28 F30: an email they turned off is left out of it, and one who turned the brief off gets the separate digests
- [`ClientErrors` sheet tab](docs/operator-state.md#operator-clienterrors-sheet-tab)
- [`ViewUsage` sheet tab](docs/operator-state.md#operator-viewusage-sheet-tab)
- [The `DigestDeliveries` tab (ADP spreadsheet) — the automated-email delivery log, auto-provisioned, PHI-free, kept 90 days; its lost-row counter `DIGEST_DELIVERY_LOG_FAILS` (cycle 25 E1 + follow-ups)](docs/operator-state.md#operator-the-digestdeliveries-tab-cycle-25) · [the `NotifyPrefs` tab — each person's email choices, `off` delivery rows (26post N)](docs/operator-state.md#operator-notify-prefs-n) · [the `TeamBadges` tab — every badge given; nothing to set (28post Batch 9)](docs/operator-state.md#operator-the-teambadges-tab-28post)
- [The `KbSearchSignal` tab (KB spreadsheet) — the Reference search signal: admin-vocabulary terms only, no rep, kept 90 days, admin view (cycle 25 E6)](docs/operator-state.md#operator-the-kbsearchsignal-tab-cycle-25)
- [The `ActivityLog` tab (ADP spreadsheet) and Timesheet column J — app activity (14 days, condensed nightly into the kept `ActivitySummary` tab since Batch G) and punches marked Inferred (app activity); the auto-managed `ROUTE_LOOKUPS_24H` counter (25post round 12 E2)](docs/operator-state.md#operator-the-activitylog-tab-and-timesheet-column-j) · [its Counts and Kind columns, ActivitySummary's Counts (AC1)](docs/operator-state.md#operator-ac1-activity-levels)
- [Script Property `WHATSNEW_KB_ID`](docs/operator-state.md#operator-script-property-whatsnew-kb-id)
- [Script Property `MAIL_BCC_ALL`](docs/operator-state.md#operator-script-property-mail-bcc-all)
- [Script Property `REP_SENDER_FROM`](docs/operator-state.md#operator-script-property-rep-sender-from)
- [Timesheet cold-archive is OFF by default (INV-153)](docs/operator-state.md#operator-timesheet-cold-archive-is-off-by-default-inv-153)
- [Call-notes EOD + weekly digest knobs](docs/operator-state.md#operator-call-notes-eod-weekly-digest-knobs)
- [`CONFIG.CALL_NOTES.VOICE_INPUT_ENABLED`](docs/operator-state.md#operator-config-call-notes-voice-input-enabled)
- [`FormTokens` and `FormSubmissions` sheet tabs](docs/operator-state.md#operator-formtokens-and-formsubmissions-sheet-tabs)
- [`PunchAdjustRequests` sheet tab (#4a)](docs/operator-state.md#operator-punchadjustrequests-sheet-tab-4a)
- [`TimeOffRequests` — the trailing `Deducted` column, what an approval took (cycle 23 TC-04)](docs/operator-state.md#operator-timeoffrequests-deducted-column-cycle-23)
- [Form catalog](docs/operator-state.md#operator-form-catalog)
- [The editor suite is OWNER-only (cycle 22 S1) — and refuses an UNMARKED instance unless `allowFullSuiteHere()` opened `SUITE_UNMARKED_OK_UNTIL` (seams F11, cycle 24)](docs/operator-state.md#operator-the-editor-suite-is-owner-only-cycle-22)
- [Stored formulas — a one-time clean-up (cycle 22 S2 + F3)](docs/operator-state.md#operator-stored-formulas-one-time-clean-up-cycle-22)
- [The automation run ledger — `AUTOMATION_RUNS`, once `AUTOMATION_RUN_<action>` (cycle 22 A1); the one-time `moveLedgersOutOfScriptProperties()` (2026-11-02)](docs/operator-state.md#operator-the-automation-run-ledger-cycle-22)
- [Offboarding edits `MANAGER_EMAILS` / `ADMIN_EMAILS` — and `OFFBOARDED_EMAILS` (cycle 22 S7)](docs/operator-state.md#operator-offboarding-edits-the-gate-lists-cycle-22)
- [Dept Request reply resolution — the `deptReplyResolve` toggle, the deployer mailbox on Reply-To (22post D)](docs/operator-state.md#operator-dept-request-reply-resolution-22post-d)
- [Script Property `DASH_TEAM_LAYOUTS` — the managers' team-default Dashboard layouts (22post E)](docs/operator-state.md#operator-script-property-dash-team-layouts-22post-e)
- [The `QuizResets` tab (KB spreadsheet) — the quiz retry limit's reset ledger: 3 failed attempts, then a 24-hour wait or a manager reset (cycle 23 TRN-1)](docs/operator-state.md#operator-the-quizresets-tab-cycle-23)
- [The CDR Report's `DO NOT EDIT!` roster tab feeds the intake Sales/PAP recipients — `CONFIG.INTAKE.TEAM_*`, first.last addresses (25post B6)](docs/operator-state.md#operator-the-do-not-edit-roster-tab-feeds-intake-recipients)
- [The procedures manual import — export, choose `manual.json` from the computer (no Drive — the domain disables it), Check → Import → Publish; the `ManualImport`, `ManualMeta` and `ManualImages` tabs; a diagram change is a deploy; the export's xref report, the search synonyms, (HB3.1) the quizzes and (HB4.1) the forms the file carries; since the cycle 24 renumber, deploy first, tick the removal box and publish by chapter (22post M1–M5b, M4-FU3)](docs/operator-state.md#operator-the-procedures-manual-import-22post-m)
- [The handbook app (`handbook-app/`, HB1.2) — `clasp create`, the `HANDBOOK_KB_SS_ID` Script Property, a domain-only deployment; re-sync and push it whenever the handbook reader or its server readers change; since HB2.1 `HANDBOOK_SS_ID` (the Handbook spreadsheet: People; QuizAttempts / QuizResets since HB3.2; TeamQuizzes / Plans / ReadMarks since HB3.3; Bookmarks / Notes since HB2.2) and `HANDBOOK_ADMIN_EMAILS`; since HB3.4 reminder emails, off until `HANDBOOK_REMINDERS=on` and `installHandbookReminders`; since cycle 26 the script id may live in `handbook-app/.clasp.local.json` or `HANDBOOK_SCRIPT_ID`, `HANDBOOK_URL` sets the reminder link, and `HANDBOOK_REMINDERS_OUTCOME` holds the last run; a `Notes` row whose SectionId is `sync-off` marks an account whose note sync is off (cycle 26 F55)](docs/operator-state.md#operator-the-handbook-app-hb1-2); since FO-26-95 a failed, partial or cut-off reminder run emails the handbook admins; since Cycle 28 F60 a cut-off found on a day nothing is sent is carried (`cutOffPending`) to the next run that sends

Documented ONLY in the operator log, because the round that introduced them is
the only place they are explained — all three are operator-settable, so they are
named here so the checklist is complete:

- `QA_AUDIT_TARGET_PER_PERIOD` — sampled calls per employee per QA audit period
  (CONFIG seed 3; Script Property overrides 1..50; unset is fine) —
  [design handoff PR 5](docs/operator-log.md)
- `QA_SCORECARD_CRITERIA` — the QA rubric; seeded in CONFIG, overridable by the
  same-named property, and edited in-app at Manage → Admin → Config → QA
  scorecard criteria — [the 2026-08-27 and 2026-09-04 rounds](docs/operator-log.md)
- `CN_AUTO_TAG_RULES` — auto-managed; written by Manage → Admin → Config →
  Auto-tag rules, seeded from `CONFIG.AUTO_TAG_RULES` —
  [the 2026-08-13 operator round](docs/operator-log.md)


**The entries themselves are [`docs/operator-state.md`](docs/operator-state.md)**
— every link above lands there. Nothing was rewritten in the move; the
OPERATOR-INDEX pin requires every link to resolve to an anchor that exists
and every anchor there to be listed above.

## Cycle State & Memory

Claude Code has no memory between sessions; this project runs on Claude Code
on the web (ephemeral containers, repo re-cloned each session), so the
cross-session state lives in **committed** files — `.cycle/` + `PROJECT_HEALTH.md`.
Two memory channels — keep the boundary:
- **Substrate (carry forward):** the systems map, the Invariant Library, Common
  Gotchas, and the score history. Always load these into a new session.
- **Judgment (re-derive fresh):** audit findings + severity calls. A new audit
  uses fresh eyes; never inherit the prior scan's conclusions as authoritative.

`/cycle-resume` continues an *in-progress implementation thread* (substrate +
objective facts: what changed, what's pending, decisions made) — never prior
judgments. Starting a new audit is always fresh.

**Cycle numbering (single source of truth):** the `Cycle:` field in
`.cycle/STATE.md` is authoritative; it increments by 1 when a NEW audit cycle
begins (a fresh `/broad-scan` or `/audit` after the prior cycle's `/reflect`).
Every phase within a cycle (audit → plan → implement → regression → reflect)
carries the same number. `/cycle-status` surfaces it.

### `.cycle/` state directory (committed — survives the ephemeral container)
- `.cycle/config.md` — **the Cycle Workflow Config** (Batch D1, 2026-09-14):
  Test Command, Health Dimensions, Axis B, Subsystems, the Invariant Library,
  the Visual Audit Stage, Policy, the Seams cadence, the Regression Scenarios,
  Frozen Subsystems, Deploy Command. It is the one file here that is NOT a
  rolling record — it is stable configuration, and it lives in `.cycle/` because
  that is what every workflow command already reads for cycle machinery.
  CLAUDE.md keeps a stub under the same heading so the commands (which are
  synced byte-identical and cannot be edited locally) still land somewhere that
  redirects. `scripts/counts.mjs` and `scripts/cycle-context.mjs` both PREFER
  this file and fall back to CLAUDE.md, so the move is safe in both directions.
- `.cycle/STATE.md` — the CURRENT cycle ONLY (template below); written by the
  implement commands' CHECKPOINT step, read by `/cycle-resume` + `/cycle-status`
  and the SessionStart hook. **Split (2026-07-24):** STATE.md no longer rolls —
  closed-cycle blocks live in `.cycle/HISTORY.md`. **Close-out procedure (scripted,
  cycle 25 E5):** as /reflect's last step run `node scripts/cycle-closeout.mjs
  --close --write` — it moves STATE's whole cycle into HISTORY.md (newest first),
  resets STATE from the template carrying the open Pending / follow-on / decision
  bullets, and derives PROJECT_HEALTH's standing region and Score History rows
  from `metrics.csv`; CI's `--check` fails while any of it is owed (an audit can
  write only STATE's fields, so wait for the reflect, never close mid-cycle). **Editing rule (a truncation
  bit this file once):** template headings repeat across cycles, so never locate
  a section by first-occurrence heading SEARCH in a multi-cycle file — the split
  makes STATE.md's headings unique, but the rule still applies to any edit of
  HISTORY.md, which is append-only and must never be edited in place.
- `.cycle/HISTORY.md` — append-only archive of closed-cycle STATE blocks
  (newest first). Never edited after a block lands; heading names repeat freely.
- `.cycle/metrics.csv` — per-cycle metrics appended by `/reflect` / synthesis.
  Header: `date,cycle,subsystem,phase,net_score,prod_fixes,new_failure_modes,category_d_ratio,axis_b_lowest,notes,defensive_count`
  **Local convention:** the canonical `/reflect` leaves `category_d_ratio` +
  `axis_b_lowest` blank (Health Synthesis fills them), but this project does
  not synthesize (`/health-synthesis` is installed, unused), so fill both at reflect time (cycles 1–3
  did) — `category_d_ratio` = the Category-D/Low share of the cycle's findings,
  `axis_b_lowest` = the weakest Axis-B horizontal category that cycle.
- `.cycle/estimates.csv` — estimate-vs-actual calibration, appended by `/reflect`.
  Header: `date,cycle,action,estimate,estimated_hours,actual_hours,calibration_note`
  **Its inputs are the implement blocks' `Estimate:` / `Actual:` lines and
  STATE.md's `Estimates:` line (Batch P, 2026-09-11)** — written BEFORE the
  first edit, so the row is a measurement rather than a memory. Five consecutive
  reflections (13, 16, 18, 19pre, 19) skipped the calibration row for want of
  exactly that line; the SessionStart hook now says so on every session.
- `.cycle/blocks/` — **the verbatim handoff blocks** (template R19, adopted
  2026-07-27). The three implement commands and `/reflect` write their summary
  block here at CHECKPOINT: `<cycle>-<version-or-scope>-broad-implement.md`,
  `…-targeted-implement.md`, `…-implement.md`, `<cycle>-<letter>-reflect.md`.
  **Every implement block carries `Estimate: S/M/L (h)` and `Actual:` lines
  directly under `Files modified` (Batch P)** — the estimate as it stood in the
  plan message, never reconstructed afterwards; the command template's block
  shape is untouched (it is synced byte-identical), so this is a project
  convention the hook reminds you of, not a template field.
  It exists because the blocks previously lived ONLY in chat scrollback while
  STATE.md carried prose *about* them — a Verification Pass or Health Synthesis
  runs in a FRESH session with none of that context, so a block that never
  reached disk could not reach them. Since v1.56.0 the audits save their report
  here too, but those files are git-ignored in this PUBLIC repo, so across
  sessions an audit's handoff still travels by paste. **Cycle 12 predates the
  adoption**, so its six implementation blocks + one cycle-summary block are not
  on disk. Cycle 13 is the first that writes them, and is the reference example
  of a complete set: four `*-broad-implement.md` blocks plus `13-a-reflect.md`.
  **Read the REFLECT block for a closed cycle's tally, not the implementation
  blocks** — cycle 13's reflection corrected its own batch reports in two
  directions (promoting eight interface fixes wrongly scored defensive, and
  counting one new failure mode the batches had reported as zero), so the two
  sources disagree by construction and the reflect block is the later, honest
  one.
- `PROJECT_HEALTH.md` (repo root) — Current Standing + Score History.

**Command templates: synced to `claude-workflow-tools` v1.56.0 (2026-11-23).** The 1.51.0 → 1.56.0 sync updated 15 commands: a follow-on item now carries an ID (`FO-<cycle>-<n>`) and exactly one disposition — this cycle, next audit, roadmap, decision, or won't do (reason) — recorded under STATE's Open follow-on items; `/broad-implement` takes FO IDs, the audits re-check the "next audit" ones (FOLLOW-ON REVIEW), `/cycle-status` counts them and `/cycle-close` asks for a new disposition; every audit SAVES its whole report to `.cycle/blocks/` (`<cycle>-scan.md`, `<cycle>-audit-<subsystem>.md`, `<cycle>-targeted-audit-<subsystem>.md`) and the implement commands, `/plan` and `/health-synthesis` read it back; `/audit` and `/targeted-audit` carry the broad scan's dead-code lens; `/seams-audit` reports on the project's own Axis B categories; `/verify` and `/health-synthesis` stop and ask without a reflect block, and the verification block is `<cycle>-verification.md`. **Local notes:** this repository is PUBLIC, so saved audit reports and the Seams block are git-ignored (`.gitignore`, operator 2026-11-23) — they last only as long as the container that ran the audit, and a later session asks for a paste as before; STATE's follow-ons carried from before this sync have no FO IDs or dispositions yet (a one-time pass, not done); the close-out here is still `scripts/cycle-closeout.mjs` (CI checks its output) — prefer it to `/cycle-close`; this project does not synthesize (`metrics.csv` has no synthesis row), so `/verify` and `/health-synthesis` are unused and `verification-pack.mjs` / `synthesis-pack.mjs` are not copied; `scripts/cycle-context.mjs` keeps its local form with the estimate reminder (the template's facts-only hook, v1.53.0, and its `CLAUDE_PROJECT_DIR` rooting, v1.45.0, were not ported). The v1.51.0 sync (2026-11-20) added frontmatter to every command, the closed `Phase` set, and `/verify`, `/seams-audit`, `/health-synthesis`, `/cycle-close` and `/pr-review`. Previously v1.43.0 (2026-10-13) and v1.33.0 (2026-09-09).
`.claude/commands/` carries all 24 of the template's commands, verified
byte-identical at sync time against the template's own generated files
(`/pr-review` was left out until the v1.51.0 sync). Record the version
here on every `/sync-commands` — before this line existed the previous version
had to be INFERRED from which features were missing (it was ≤1.18.0, five
releases of command semantics behind: R18's interface lens and R19's block
persistence were both absent). The 1.23.0 → 1.33.0 sync updated four commands,
all additively: **`/broad-scan`** gained a closing **IMPLEMENTATION BATCH PLAN**
(1.26.0) that groups every finding from Stages 1–3 into sequential
`/broad-implement`-sized batches ordered by impact then dependency — a guard
that would turn CI red goes AFTER the batch closing the gap it guards, and
every finding appears exactly once or under `Deferred`; **`/cycle-init`**
inlines the PROJECT_HEALTH.md skeleton instead of cross-referencing a §7 the
command file cannot see, and warns that `portfolio.mjs` / the console Dashboard
parse the labels `Overall (weighted avg):` and the two `Top … priority:` lines
verbatim; **`/reflect`** requires double-quoting ANY metrics field containing a
comma (the `subsystem` column especially — an unquoted comma shifts every later
column); **`/setup-cycle`** rewrites the `Policy threshold` recommendation for
1.33.0's RELATIVE policy trigger. That trigger is the substantive change: §6a
now fires on (a) a decline over `Consecutive cycles`, (b) a sharp drop of ≥1.5
in one cycle, (c) lowest-scoring for `Consecutive cycles` AND not improving, or
(d) the old absolute floor at `Policy threshold` — kept only as a backstop,
because a fixed floor never fired once in six cycles of the template repo,
including one where a category fell 9.0 → 7.0. Note a deliberate scoring discontinuity that
came with R18: cycles ≤11 scored user-visible interface defects as
defensive/structural and excluded them from `net_score`, while 12 onward counts
them as production fixes — nothing was rewritten retroactively, so cumulative
`net_score` spans two rules at that boundary.

Fully optional + additive: with no `.cycle/`, every command behaves as before
(emit the handoff/summary block in chat). `scripts/cycle-context.mjs` IS
installed here and wired as a **SessionStart hook** via `.claude/settings.json`
— it auto-loads the substrate (STATE Current / Where-I-left-off / Pending +
PROJECT_HEALTH Current Standing + invariant count) into each new session, and
since Batch P prints the estimate reminder (record S/M/L + hours per batch
BEFORE the first edit) beneath it
(fail-safe: prints nothing without `.cycle/`, never throws). The
`scripts/render-metrics.mjs` trend-report helper from workflow-tools is NOT
copied — add it if you want the metrics sparkline report.

`.cycle/STATE.md` template:

```
# Cycle State

## Current
Cycle: [N — single source of truth; increments only when a new audit cycle begins]
Phase: [audit | implement | reflect | idle]
Scope: [subsystem(s) or "broad"]
Test Command: [from Cycle Workflow Config]
Estimates: [per batch — "P: S (~2 h) · S: M (~4 h)" — written BEFORE the first edit; /reflect copies estimate vs actual into estimates.csv]
Subsystem cycles since last Seams audit: [K — /reflect increments, a Seams audit resets to 0]
Updated: [date]

## In progress (facts to carry forward — NOT judgments)
- [what is partially done]
- [the next concrete step]

## Completed this cycle
- [action ID] | [file(s)] | [one line]

## Pending / not yet done
- [action ID or description]

## Open follow-on items
- [File: area] — [what to check and why]

## Decisions made (so the next session doesn't re-litigate)
- [decision] — [rationale]

## Where I left off
[1–3 sentences: exactly what to do first on resume]
```

## Running totals (generated — do not hand-edit)

Every number below is DERIVED from the thing that defines it by
`scripts/counts.mjs`, and CI fails on drift (`node scripts/counts.mjs --check`).
**Do not restate one of these in prose.** Each has drifted at least once while
it was hand-carried — the visual-scenario count two high for weeks, INV-136's
admin-endpoint count four times, the harness totals through ~40 batch
paragraphs — and a `/sync-docs` pass that checks file paths and Script
Properties mechanically will still READ a sentence rather than check it. Cite
this block, or the command that prints the number.

<!-- COUNTS:BEGIN -->
<!-- GENERATED by scripts/counts.mjs — do not hand-edit; run `node scripts/counts.mjs --check`. -->

| Count | Value | Derived from |
|---|---|---|
| Pure harness tests | 2296 | `node test/client/run.js` |
| DOM harness tests | 671 | `node test/client/dom/runDom.js` |
| Visual matrix scenarios | 484 | `shoot.mjs`'s `SCENARIOS` |
| Editor suite registrations | 360 | `Tests.js`; a run prints its own `Expected:` line |
| Admin-tier endpoints (INV-136) | 67 | `'Admin access required.'` in the server source |
| Manager-gated endpoints | 129 | `'Manager access required.'` or `assertManagerCaller_` in the server source |
| QA-gated endpoints (`canSeeQa_`) | 20 | `'QA access required.'` in the server source |
| Installable triggers created | 16 | `installAutomationTriggers` |
| Jobs riding a dispatcher | 18 | `TRIGGER_GROUPS` |
| localStorage keys | 30 | `ums…` literals in `web-app/` (a per-tool key family counts once) |
| Invariant library entries | 622 | `.cycle/config.md` |
| Regression scenarios (S*) | 290 | `.cycle/config.md` |

Every figure above is DERIVED. Do not restate one in prose — a second
copy is a second source of truth, and each of these has drifted at least
once while it was hand-carried. Cite the block or the command instead.
<!-- COUNTS:END -->

## Cycle Workflow Config

**Moved to [`.cycle/config.md`](.cycle/config.md).** Commands that say "read
CLAUDE.md's Cycle Workflow Config" should read that file: it carries the Test
Command, Health Dimensions, the Horizontal (Axis B) Categories, Subsystems, the
Invariant Library, the Visual Audit Stage, Policy Configuration, the Seams Audit
Cadence, the Regression Scenarios, Frozen Subsystems and the Deploy Command.

**Test Command: `manual`** — restated here because every implement command reads
it first. The editor suite runs from the Apps Script editor; the Node harnesses
run in CI; the visual matrix is manual. `.cycle/config.md` has the full narrative.

The running-totals block above stays in CLAUDE.md deliberately: it is a
project-wide fact sheet rather than cycle machinery, and `counts.mjs --check`
compares it here.
