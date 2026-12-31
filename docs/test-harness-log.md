# Test harness log — what each batch added, and what bit

Moved VERBATIM out of `.cycle/config.md`'s Test Command section by Batch D2
(2026-09-14). Nothing here was rewritten: the section had grown to 1,065 lines,
which is a LOG of every batch's additions and every editor-test hazard, not the
configuration a workflow command needs when it reads "Test Command". The
command now finds `manual` plus a ~30-line summary; the reasoning, the dated
rounds and the hazards are here.

**How to read it:** `test/client/README.md` is the HOW-TO (writing a pin,
running the harnesses, the `extractRawFunction` contract). This file is the
WHY and the WHEN — it is a record, so a count inside it is a fact of its date,
not a live claim. Every live figure is in CLAUDE.md's generated running-totals
block.

---

The Apps Script suite (`web-app/Tests.js`) runs inside the editor
(`runSmokeTests()` / `runAllTests()`, automating scenarios S1–S2; no
Apps Script runtime exists off-editor). Pure client-side helpers also
have a dependency-free Node harness — `node test/client/run.js` (or
`npm test` from the repo root) — that loads the HtmlService `<script>`
partials into a `vm` sandbox with browser/GAS stubs and unit-tests pure
functions (`esc`, `empTz` / `isoDateTz`, the metrics date helpers,
`cnExtEmailPillHtml_`, `cnIsUrgent_` / `cnUrgentPillHtml_`, the
external-email template-picker helpers `cnExtTemplatesFor_` /
`cnExtTemplateOptionsHtml_`, `cnLatestManagerReply_` (the training
feedback[]-vs-legacy precedence helper), and the server-side
`cnExtractAuditNoteId_` parser, the `buildPatientTimeline_` (#3 patient/TRX
timeline merge — substring TRX match + noteId-linked forms + newest-first
sort) and `deployReadinessItems_` (#1 pre-deploy checklist banding — required
fail / optional warn / tz-mismatch warn / heartbeat warn) and
`retentionWarnings_` (the 3-tier retention safety-ordering warnings) pure
helpers, plus the `isValidTimeOffType_` leave-type
validator extracted from `Code.js` via `extractRawFunction` — the latter
with a coupling tripwire asserting the `day-type` `<select>` options stay
a subset of `TIME_OFF_TYPES`, the feature-flag layer
(`FEATURE_FLAGS` registry integrity + `getFlag_` Script-Property override
/ fail-safe semantics, run in a stubbed `PropertiesService` context), the
branded-email builders (`buildBrandedEmailHtml_` esc_'s the heading +
embeds the caller-escaped body raw; `brandedKvRows_` esc_'s both label
and value — INV-105), and a source-level coupling tripwire asserting the
automation **trigger wiring is self-consistent** (every
`ScriptApp.newTrigger('X')` handler in `installAutomationTriggers` appears
in BOTH the install and `removeAutomationTriggers` `TARGETS` dedupe arrays
— the exact class of bug that duplicated `purgeOldCallNotes` until it was
added to both), **plus a trigger-GATE-TYPE check (every install-`TARGETS`
handler calls `assertManagerCaller_` and references no `.isAdmin` in code — the
F1 class) and a declarative `COUPLING_REGISTRY` (the Axis-B drift net: each entry
extracts a `sub` + `sup` key-set from raw source and asserts `sub ⊆ sup`, so the
next parallel-source coupling is ONE entry — seeded with the F5 Automation-Health
label maps: `DIGEST_LABELS` ⊇ `DIGEST_STALE_HOURS` + `CN_HEALTH_RUN_LABELS` ⊇
`AUTOMATION_AUDIT_ACTIONS`; couplings needing a vm-loaded value or custom logic
keep bespoke tripwires)). Cycle 7 added the
next tripwire families: the spreadsheet-factory set (createPinnedSpreadsheet_
pins tz+locale; a comment-stripped count forbids bare `SpreadsheetApp.create(`
outside it; the three call sites route through it — INV-141), the CN-timestamp
boundary (the enumerated readers use `cnTimestampString_` PLUS, since cycle 8,
a GLOBAL whitelist scan of every `[CN.TIMESTAMP]` occurrence in Code.js — a
fifth reader added anywhere now trips it — INV-142),
the coaching-parser pin (H-1), the **AuditLog typed-reader family** (Batch 3,
cycle-8 — replaced the narrow dashboard M-3/M-4 pin: `auditRowObj_` recovers each
coerced `AUDIT` column via its normalize helper, both object-readers route through
it, and a GLOBAL scan fails CI on any raw coerced-`AUDIT`-column read outside it —
the F1-catching net + 2 runtime recovery tests),
the detector-liveness wiring (compute→return→digest + the check keys — five
at Turn C, six since cycle 8's `briefConfig`, seven since F9's `managerSource`
MANAGER_EMAILS↔roster drift check), the INV-72
`LEAVE_DEDUCTION_CLIENT` ↔ `getLeaveDeduction_`
BEHAVIORAL mirror (drives the real server function over every client key),
the `empShiftSchedule_` single-resolver check (zero bare `getShiftSchedule_`
calls — INV-149), and the cross-partial `intakeFlushDraftNow_` hook check
(INV-148). Cycle 8 generalized three tripwires that were narrower than their
invariants: the `TO/PAR.SUBMITTED_AT` raw-read scan is ANY-INDEX (the old
regex required the loop variable to literally be `i`), the CN-timestamp
boundary gained the global scan above, and the INV-72 mirror gained its
REVERSE direction (`TIME_OFF_TYPES` entries without a client preview entry
must resolve to the server's annual/1.0 default — a server-side branch added
without a client entry fails; default-served types like `Other` pass). The
harness itself was hardened in cycle 8: `extractFunction`/`extractRawFunction`
anchor on `'function name('` (a bare name-prefix match silently extracted the
wrong body when the name prefixes an earlier declaration — getQuiz vs
getQuizzes was a live latent collision), and the DOM harness's `flushTimers`
RETHROWS the first deferred-callback error instead of swallowing it (a
crashing deferred render used to pass silently). It also
parse-guards every JS-bearing `<script>` partial so a syntax error
anywhere in the client fails CI — **and since cycle 9 (M-10) the parse-guard
list (`PARSE_GUARD_PARTIALS`) is auto-tripwired against `index.html`'s
`include()` calls**, so a newly-included JS partial can't ship outside the
net (the class that let `metrics/script_deptrequests.html` +
`train/script_coaching.html` fall out of every harness list; both are now in
the parse-guard, DOM `PARTIALS`, and view-key scan lists). Cycle 9 also added
the **`enterTool` TOOL-key tripwire** (every `enterTool('…')` literal across
the partials must be a registered top-level TOOL key, extracted by a
brace-DEPTH WALK with comments stripped and `${…}` interpolations exempt —
the H-1 "Coach on this" dead-key class; do NOT simplify it to a regex char
class) and fixed the sibling `refreshViewIfCurrent` tripwire's `[^}]*` →
`[^{}]*` (it was capturing TOOL wrapper keys instead of leaf tab keys —
false-permissive for exactly that class; leaf-key asserts now pin the regex
itself). The six-rule `coachCanManagerSee_` unit pin (stubbed
roster, INV-134) also lives in the pure harness. **Cycle 9 (batch 7) added three more
nets:** a **no-mail-inside-the-lock tripwire** (M-7 — inventories every
function touching `MailApp.`, then fails CI on any locked try-region that
reaches one outside a post-lock `notifyAfter` closure; sole allowlist entry
`emailFromCallNote`, INV-42), a **payload-contract tripwire** (Strategic #2 —
every client-submitted `subformData` key, from `payload.subformData.X`
assignments + `subformData:{…}` submit literals across `cn`/`intake`, must be a
`rawSub.<key>` read in `sanitizeCallNotePayload_` — retires the M-3 drift class
where the client wrote keys a later whitelist silently dropped), and a
**`showView('…')` literal net** completing the `enterTool`/`refreshViewIfCurrent`
registry-key family. Plus L-35 behavioral/source pins:
`PUNCH_MORPH.LunchIn.to='doorExit'` (the F7 half-step class),
`spanishSearchQuery_`'s `{to: cc:}` brace-OR, `clkShootMaybe_` night-sky
gating, and the greeting-rotator `stopClock` teardown. CI's `node --check` step
covers `Code.js`, `Tests.js`, AND `DevTools.js`. It also runs a **design-token
hygiene tripwire** (INV-128) that fails CI on any `var(--token)` used in a shared
partial but defined nowhere in `styles_design_tokens.html` (the allowlist is
empty; `form_public.html` is excluded). The integration suite (`Tests.js`)
gained `test_cn_search_phoneTrxFieldScopes`, pinning the Phone/TRX search
field-scope isolation (INV-45). See `test/client/README.md`. It needs
no npm install and lives outside `web-app/`, so `clasp` never pushes it. A
GitHub Action (`.github/workflows/client-tests.yml`) runs this harness +
a `node --check` of `Code.js` / `Tests.js` on every push and PR — the
project's only automated check. **Cycle 10 additions:** the top-5/A–D fix
pins (M-1 recordPunch↔findExistingPunch_↔managerSaveDay agreement, M-2
target-tz Day Edit, M-3 tray routing, M-5 `intakeStoreOversizeError_`
behavioral + wiring, M-6 Metrics seq tokens, batch-C witness/guard wiring,
batch-D client guards); the INV-01 **structural scan** (every `waitLock(`
function finally-releases — ~60 sites, also closing the no-mail-in-lock
scan's skip-when-no-finally hole); `GmailApp.sendEmail` in the mail-sender
inventory; both coercion scans' write-exemption tightened to `=(?!=)` (a raw
comparison read no longer passes as a write); the INV-142 scan lost its
reconcile whole-line exemption (C1 made it unnecessary — and it was itself a
copyable false-pass hole). DOM harness: the two INV-83 pins (stacked-dialog
topmost Escape — bite-checked against the real guard — and the drawer-Enter
exemption). Editor suite: +7 (the M-1 pair + the five M-11 endpoint
contracts). **The post-scan a11y/visual/K/L batches added the next net:**
the `--muted-2` WCAG-AA contrast tripwire (computes ratios from the token
file, both modes × three surfaces), the CN flag-stripe exact-token pin
(deepStrictEqual — name-distinctness can't catch the `--accent`==`--good`
alias), the `mtRenderTable_` sortable-header a11y pin, two DOM
focus-lifecycle pins (restore-on-close + INV-145 no-restore-on-refusal),
the self-checking **MIRROR_INDEX** (every known parallel-source mirror in
one registry, each naming its live guard test — a renamed/deleted
tripwire breaks the index), the first AUTO_COPY_FORMAT machine check,
the batch-L pins (sheet-doctor coercion/last-row-wins/report-only; C13
NUL-default + dual-verify wiring), the typed-signature pad parity pin,
and the nightly self-test wiring pin. **Cycle 11 (the seams audit)
hardened the tripwire layer itself:** the payload-contract extractor is
balanced-brace + depth-masked (a nested object in a submit literal no
longer hides the keys after it — bite-checked); a new SUBMITTED_AT
LINE-whitelist scan over Code.js+Tests.js closes the one-variable-alias
hole (bite-checked); the no-mail-in-lock region extends to the last
`releaseLock()` (finally-before-release is scanned) and the sender
inventory is TRANSITIVE over notifyAfter-stripped bodies (bite-checked);
the registry-literal nets accept double-quoted literals and all three run
off ONE `REGISTRY_SCAN_PARTIALS` list derived from `PARSE_GUARD_PARTIALS`
(plus a `dom/boot.js` PARTIALS coverage check) — retiring the
four-hand-copies class; the INV-142 scan covers `[CN.EMAILED_AT]`;
MIRROR_INDEX gained its 3 missing entries (CN_INTERACTIVE_FORM_IDS,
errBeacon caps — now extracted from Code.js, not hardcoded — and a new
`KB_IMG_UPLOAD_MAX_CHARS` client-mirror guard) plus the
`CSR_TRANSFER_EXPECTED_HEADERS` ↔ `CSRT` behavioral pin. **Cycle 12 added five
bite-checked fix-pin groups (F1–F5):** the export archive read-through (gated,
live-duplicate-skipping, provenance-reporting), the sheet-doctor
truncation/bound contract on BOTH sides of the wire, the shared mover's
per-run bound + the CN callers' unchanged defaults, the no-email roster skip in
both Metrics walks (plus a guard that `getCoveragePlan` keeps its cycle-9 L-2
skip), and the note-read outcome across all four coverage surfaces and all
three result caches. **The rest of cycle 12 added five more pin groups across
five batches:** the V-1 hue-drift bound + V-2/V-3 specificity pins (batch A);
the F15 running-sentinel, F9 gate-coverage and F7 admin-count nets (batch B);
the F14 column-L ban, F11 bounded-append, F16 no-silent-blank and F18
truncation pins (batch C); and the F12 single-read, four F17 mirror guards and
the eight V-item source pins (batches D/E) — pure +26, DOM 66 (the DOM
addition is the F16 failure path driven in a real jsdom window). **Cycle 13
(batch 1) added six more — A1 (no span/div carries an inline `onclick`), A2
(every compact grid override has a matching viewport breakpoint), A3 (two:
`timeToMins_`/`calcHours_` behavioural + the caller-shape scan), A11 (nav +
toggles expose ARIA state), A12 (no failure renders into an empty-state
container) — DOM unchanged. Batch 2
added four more (A4 the removed 0-on-error wrapper stays removed, A6
`kbReloadTree_` surfaces both failure paths, A8 null-not-0, A9 the archive
stamps `hitPerRunCap` only on a genuinely truncated run). Batch 3 +
follow-ons added seven (A5 dev-detection, A7 header-only export guard, A10
grade-before-lock, FO-2 the last inverted primary, FO-3 the shift-header wrap,
FO-4 `_assertEq` NaN-vs-null, plus the FO-5 dead-field removals folded into the
A8 and F18 pins). Batch 5 GENERALIZED the two a11y pins from a hand-listed
file set to `A11Y_SCAN_PARTIALS` (derived from `PARSE_GUARD_PARTIALS`, so a new
tool's partial cannot ship outside the net) — the state-class rule then surfaced
eight instances the hand scan had missed → 374; batch 4 added the A13
heading-class scan → 375. Cycle 14's Phase 0 added four more (the queue
inventory's three-state verdict, its escaping of CDR-sourced strings, the
read-only/bounded reader shape, and — the load-bearing one — that the scan
stays OPT-IN so the 10-minute-per-manager health badge and the daily digest
never pay for a full-sheet read). Phase 1 added three more (header-name
column discovery with the REAL bounds read from source, the opt-in call-site
count, and the component-not-partition contract). Phase 2 added five
(queue colour determinism, the remainder segment, the stated fraction +
escaping, the shared component's optional detail row, and best-effort
degradation); Phase 4 added four (sum-not-max, Ungrouped-last,
count-once, sanitize-on-read + mode-only-with-data). DOM +3 and the
visual matrix +2 (Team Metrics had never been shot). Cycle 15 (seams) added
five → 396 — the CDR name-match pairing, the health-card tone source, the capped
name lists, the fixture-mirror pin and the every-CONFIG-key-has-a-reader scan
(this running total had stopped at 391 until cycle-16's /sync-docs caught up).
Cycle 16 added three: the F1 note-outcome pin (server field + catch +
null coverage + all six client columns), the F5 team-total-null pin, and the F4
PTO-surfaced pin (banner, `role="alert"`, and the all-clear gated on the read
having succeeded). It also GENERALIZED the A2 tripwire from three hand-listed
fixes to a derived rule-scan — see the A2 gotcha; that promotion immediately
surfaced a fifth candidate (`.m-kpi-grid`) which was verified NOT a defect and
resolved as a rule refinement, not an allowlist entry. Cycle 16's SECOND batch
added four more (the F9 malformed-capacity behavioural pin driving the
REAL engine, a well-formed-unchanged pin across seven cases, the catalog
validator, and the opt-in-gate + failed-read-distinguishable wiring). Cycle 16's
THIRD batch added four more (F6 `uiPrompt` accessible-name + announced
validator error; F7 the client `Ungrouped` sentinel mirroring the server's; F8
`getDeptRequests` normalize-once + the resolved-row elapsed fix; and the A12
double-escape companion) and GENERALIZED two more scans — A12 from three
hand-listed partials to a derived rule (which found 28 violations across six
files, see INV-175) and the cycle-15 F4 mirror pin from one named function to
whatever sits in `test/visual/mock.js`'s DO-NOT-EDIT region. **Two of those
three fix pins failed their FIRST write, and both times the pin was wrong about
the code rather than the reverse: F8's tripped on its own explanatory comment,
which quotes the raw read it removed — the exact trap the CDR name-match pin
already documents — and now strips comments before scanning; F6's sliced from
the wrong occurrence of `ui-dialog-err` (the id constant, not the div). Strip
comments before scanning a function that documents what it deleted.** DOM stays
69; the visual matrix +7 — every rep-facing tool gained a mobile
scenario and the two mid-task tools a compact one, and each scenario now reports
`overflowPx` (see the Visual Audit Stage).** Cycle 17's top-5 batch added four
more → **411** (C17-2 `updateTimeOffStatus` normalize-once — TO.STATUS read
exactly once, lowercase comparisons, raw-cell revert; C17-5 the CN loaders'
preserve-last-good + failed-round-never-fresh + cold-failure error render;
C17-6 the export's skippedReps on response + audit row + toast; C17-7 the
three manager lazy cards' error-vs-empty split on both failure shapes — all
four comment-stripped per INV-188 and bite-checked individually) and fixed the
A2 scan's `[data-compact="1"]` blind spot (see the A2 gotcha), which is pinned
by the scan itself rather than a fifth test. Batch ② added four more
(C17-4 attSeconds-null finalize; the five cross-rep walks' skippedReps +
partial-uncached contract incl. digest gating; the CN client partial-notes /
badge / query-guarded search error states; the four sibling-branch stragglers
C17-14/15 + side rail + kbDrawer + admin containment) and WIDENED F3 (the
positive bare-truthiness ban + two named additions). Batches ③+④ added four
more → **419** (tour/banner color rule; the .tr-head real viewport wrap;
switch semantics + both CN disclosures' aria; the fixture payload-shape pin)
and GENERALIZED three more scans (A13 derived classes + first-attr +
CSS-definition check; A12 statement-scope; V-1 derived -deep set) plus the
A11 disclosure vocabulary — every widening bite-checked. Batch ⑤ added six
more → **425** (C17-12 clear-on-hide helper + call sites; C17-11 partial-send
contract incl. the client warn toast; C17-13 leading-negation vocabulary; the
bounded-cells group — prefill/signature/notes caps; the dept-config group —
whitelist-rebuild + comma guard; the list-contract group — intake `total`/`cap`
on both sides, searchReference `status` ×3 + the Draft pill, the conditional
cache-buster). Batches ⑥+⑦ added eight more (⑥: the C17-9
one-read-index + memoized mirror, the getNextActions_ BEHAVIORAL
garbage-row cases, the Spanish named-cap + truncated ×3 + client note, the
three fan-ins' per-handler seq-guard counts, the dead-selector ban incl.
cnLoadDate_; ⑦: failrpc-before-fixture-lookup, scenario coverage for
admin/dark/error, and the getAutomationHealth fixture keys DERIVED from
computeAutomationHealth_'s return block — INV-185/179). The operator-feedback
rounds (2026-08-06) added three more (pop-out fit wiring; the
Spanish combined-view fan-in + tones; the Dept Requests rebuild — Spanish
vocabulary, `.dr-row` retirement ban, refetch-free dept filter), and the
metrics-improvements batch added ten more (`metrics — operator
improvements #1–#10`: range-trend fill seq/cache, control unification + the
`.m-preset-chip` ban + the `[hidden]` specificity fix, diagnostics
disclosure, threshold ships-×3 + behavioral banding + behavioral
spark-domain, transfer null-guards + `transferThrew`, CTA gating, behavioral
best/worst, span-cap + best-effort range trend, drill button + data-*,
behavioral TSV — 8 mutations bite-checked; the F5 range-cache pin and the
Phase-1 opt-out caller count (3→4) were updated for the deliberate contract
changes). The operator round-2 follow-ups added two more (the
dashboard-cohort scope pin — dashboard `MIN_COHORT = 1` + `dash_metrics_v2`
+ `getMyMetrics` KEEPS 3 + the hidden-message ban; and the list-swap motion
pin — helper + keyframes property whitelist + the four wired switch sites —
3 mutations bite-checked). The team-member onboarding flow (2026-08-07) added
two more → **450** (the `empValidateNewEmployee_` behavioral pin — real EMP
enum + parseShiftOverride_ in one vm ctx, 15 rejection/canonicalization
cases; and the gate/lock/convention pin — validate-under-lock ordering,
provision-after-release, offboard's single EMAIL-only cell write + self-guard,
best-effort CDR readiness — 4 mutations bite-checked incl. the INV-136
doc-count net itself). The F14 column-L scan gained a third write-shape
exemption (the validator's enum-derived row-builder slot). The 2026-08-11
pilot-feedback round added five more (the onboarding CDR split —
panel makes no CDR call, deferred≠failed, paint-before-patch, shared chip
builder; the readiness column grid + its 900px breakpoint + the `.toolbar-tabs`
overflow guard + the minmax'd action column; the three reminder channels
degrading independently; the shell ticker's once-per-rep-day firing and
server-quiet mid-shift behaviour incl. the theme-reflector scope and the
no-duplicate-ids rule; and the `.compact-header` ban, derived over
`PARSE_GUARD_PARTIALS` + both stylesheets — 10 mutations bite-checked). The
branded-email restyle (operator 2026-08-11) added two more (the
email chrome — styled logo alt, logo never on a coloured fill, heading at
heading size, CTA only when url AND label are present, no generic eyebrow, no
flex/gap/filter; and the CTA deep-link keys checked against the live TOOLS
registry with the empty-url suppression — 6 mutations bite-checked). The
Sheet→article converter (operator 2026-08-11) added five more (the
banded grid's column separation — the misrouting regression — driven
behaviourally; the table-vs-banded shape split incl. pipe escaping; the
highlight-preserved-and-legend-warned contract; a round-trip through the real
`kbMd_` proving the section anchors are real; and the gate/read-only/bounded/
getDisplayValues source pin — 6 mutations bite-checked). **TWO of those pins
were WRONG ABOUT THE CODE on first write and were corrected rather than the
code: one asserted a banded-only behaviour against the TABLE branch, and one
banned `.getValues()` across the whole function when the itemId branch
legitimately uses it to read OUR OWN KB sheet — scope a "never call X" pin to
the read it actually governs.** The interactive roster block added five more (parse structure/flags/escaped-separator/badge-travel; fence
recognition leaving other fences alone; inert + attribute-breakout; drawer
reflow + focus-visible tooltips + searchability; and the banded-sheet →
roster-block emitter — 8 mutations bite-checked). The 2026-08-13 operator round added seven more
(copy-scope + no-last-dept; the dashboard one-read-pair + paint-on-first-
arrival/skeleton-not-empty/patch-not-rerender contract; the clock-in
reminder's four gates incl. confirmed-snapshot-only; the auto-tag matcher
behavioural + read/save mirror; and the intake feedback loop's gate/
existence/PHI-free-audit/CTA-outside-the-hash contract — 32 mutations
bite-checked; FOUR pins were strengthened after failing to bite: a comment
broke a wiring regex (INV-188 again), an audit-notes scan stopped at a
quoted semicolon, an indexOf(-1) passed a < comparison, and an
adjacent-text match survived a reorder). The 2026-08-13 follow-up round
(image fallback + map block) added six more (the image-fallback
pair — server folder-scope-checked-BEFORE-bytes + same-generic-refusal +
no-lock, and the client capture-phase/thumbnail-scoped/retry-guarded/
failure-cached listener with the pure `kbImgFileId_` driven behaviourally;
and the map-block four — escaped-contract parse + cap/truncated, attribute
quoting + %26-not-&amp; URLs + real controls + honest copy, fence inertness
+ lazy-embed aria + esc-on-read-back, and `kbHaversineMiles_` behavioural
(Dallas→Houston ≈225mi) + the never-store-the-query server contract:
exactly ONE property write (the coordinate cache), placed BEFORE the query
geocode, hashed keys, no audit/log line, and `Maps.newGeocoder()` with zero
`UrlFetchApp` so there is nothing to bill — 8 mutations bite-checked).
The 2026-08-17 SECOND round (pay statement + Spanish share) added three more (the pay-statement pure pin — `payPeriodRange_` biweekly shift /
clamp / monthly year-wrap + Feb length, `empPayRate_` tolerant-parse +
legacy-15-col null; the rate-boundary pin — EVERY `[EMP.PAY_RATE]` read
lives inside `empPayRate_`, emp objects never carry a rate, the other-rep
branch is manager-gated, PTO status normalized, `archiveNote` wired, both
client failure shapes render the error card, the money line labeled an
estimate; and the Spanish share pin — zero-bars for idle members driven
behaviourally, manual attribution, case-insensitive keying, the
`(unattributed)` bucket, the server shipping `members`, the render slot on
the fan-in path, and a NO-VERDICT-TONE scan over the chart renderer — 5
mutations bite-checked; the rate-leak bite was reverted with `git checkout`
and WIPED the uncommitted server block, re-applied from context — the
batch-⑥ lesson re-learned: bites revert via python inverse edits ONLY, and
the unit commits BEFORE its bite-checks where possible).
The self-healing test-accounts fix added one more (setup restores
the canonical email on an existing TEST row instead of skipping it; cleanup
re-offboards every TEST_ row with the cache invalidated AFTER — the INV-183
corollary applied to the suite's own rows). The 2026-08-17 THIRD round
(full-width + display cap) added two more (the full-width pin —
`.sp-tasks` carries no max-width, both 1480px `:has()` widen rules live in
their own partials, `drRender_` emits `#dr-body` on BOTH branches, `.sp-top`
is a 2-col grid with a real viewport breakpoint (A2) and the 660px inline
caps are gone; and the display-cap pin — `spCappedTasksHtml_` driven
behaviourally (cap, step, final-page reveal, no button when complete,
extraStyle pass-through, real `<button>` per INV-173) plus wiring: all five
card sections capped with distinct keys, both shown-state resets, no
uncapped `.sp-tasks` list left, headers keep full counts per INV-169 — 7
mutations bite-checked). The 2026-08-18 operator round added four more (the Punctuality/Admin width pin — no 900px card caps, no
punct-table/card caps, uncapped summary strips; the compact auto-tag-rules
pin — no per-rule bordered box, internally-scrolling 2-up list, real labeled
remove button, save-contract classes unchanged; the Spanish-members pin —
the real `saveSpanishInboxMembers` driven in a vm (shape-reject before any
write, lowercase+dedupe+cap-30, empty-list valid), admin gate + audit +
`getAdminConfig` read + the client's empty-list danger-confirm and escaped
chips; and the load-time pin — the per-caller `dept_req_v1` key + gen salt
bumped at the resolve write and the auto-track append, success-only put,
an explicit guard that `getSpanishInboxPending` STAYS uncached (the
documented privacy decision), the DR SWR stamps (fresh-skip, failed-round
nulls, resolve busts before re-enter), `enterTimeoffView` riding
`calNavTo_`, and the `dash_metrics_v4` day-scoped key + `DASHBOARD_CACHE_TTL`
— 11 mutations bite-checked across the round). The same day's follow-up
(Team Metrics for reps) added one more (the exact-whitelist
`teamMetricsRepView_` strip driven behaviourally — an unknown future
manager-only field CANNOT leak because nothing rides unless named — plus
registry/client-guard/click-through wiring; the team-cache pin's gate anchor
moved to the auth check + a both-return-paths-strip assert — 4 mutations
bite-checked). The fluid-pop-out-type request added one more (the
exact clamp formulas for both groups — ceilings equal the base px so ≥480px
is byte-identical, floors carry the "to a certain extent" — plus a
no-bare-vw font-size scan over the partial; verified by MEASUREMENT at
480/400/360 and 3 mutations bite-checked, incl. a raised ceiling — the
mutation that would silently change the default launch look). The narrow
pop-out round (same day) added one more (the ≤400px compact-yield
block — brace-matched extraction, all six rules, compact scope on every
rule, the load-bearing source order, `.cn-card-time` hidden EXACTLY once,
plus a tzMismatchCheck_-declared-once guard against the duplicate-hoisting
near-miss this very round caught — 4 mutations bite-checked; stacked layout
verified by MEASUREMENT at 300/360, byte-identical at 480). The Time/PTO
consolidation round (same day) added one more (the toggle + key
retired from CODE — comment-stripped scans per INV-188; the rail composed
unconditionally + the unconditional pay-period fetch; the quick-actions
card's real buttons, today-floored picker, same-month vs pending-nav
branches and rendered-month guard; the pay-statement fix button's
fixable+in-window+own-statement gate, data-*+bound handler,
close-before-open order; and the openAdjustModal prefill bounds — 5
mutations bite-checked). The visual mock gained a `getTimesheetData`
fixture and the calendar fixture's `hoursByDate` → `workedHoursByDate`
INV-185 shape fix (the corner hour badges had never rendered in any
timeoff screenshot). The range + accrual round (same day) added one more (server: submitTimeOffRange's atomic conflicts-before-append order,
weekend skip, named-dates rejection, notes bound, span cap, both horizon
ends — comment-stripped per INV-188; client: the Through field's per-open
reset + preview multiplier + dual submit routing, the countWeekdaysIso_
BEHAVIOURAL cases, and the accrual tile — EMP.PTO_ACCRUAL declared AND
read ×2 (the INV-184 class), ROSTER_CACHE_KEY v10 (INV-28), empPtoAccrual_
BEHAVIOURAL fail-safe cases, variant gating with the legacy tile preserved
— 5 mutations bite-checked incl. the atomicity order and a behavioural
counter mutation). Editor suite +1 (`test_submitTimeOffRange_weekendSkipAtomicCaps`)
≈ 303. The accrual-credit follow-up added two more — ONE
auto-generated by the derived trigger-wiring/gate nets the moment
`creditMonthlyPtoAccruals` entered the TARGETS arrays (the INV-179 promise
paying out again), plus the accrual-credit pin (behavioural
`accrualMonthsToCredit_` incl. seed / in-arrears / year-boundary /
cap-reported cases with the cap READ FROM SOURCE, credit-before-stamp
order, through-the-mutator, stamp read coercion-safe, action registered
— the one direction the labels ⊇ actions coupling registry cannot see,
since REMOVING an action keeps the subset true) — 5 mutations
bite-checked. Editor suite +2 (`test_creditPtoAccrual_seedCreditIdempotent`
with an ABSOLUTE balance restore in finally — a relative un-credit would
corrupt the fixture on partial failure — + the trigger-gate case) ≈ 305.
The 2026-08-19 accrual REBUILD (operator: hours-driven, 3.08 per 80 worked)
kept the count at **556** — both pins were REWRITTEN in place rather than
added, which is the honest bookkeeping when a contract changes under a
test. The credit pin now drives the earn arithmetic behaviourally
(80h → 3.08 PTO hours → 0.39 days; 2080h ≈ 10 days/year; a genuine 0 earns
0 while an UNREADABLE hours figure returns null — `Number(null)` is 0, so
without an explicit guard an unread month would credit and audit as a real
zero) and pins the read shape the lock demands: ONE range-wide index, no
`buildTimesheetForEmployee_`, exactly two `getDataRange().getValues()`
(live + archive), archive read-through with live-key dedupe, `calcHours_`
for per-day arithmetic, INCOMPLETE-not-zero on an unparseable day, and NO
`catch` (a failed read aborts the run rather than crediting from partial
hours). The tile pin gained a scoped ban on a fill BAR inside the accrual
branch — the first write of it asserted the absent projection but not the
absent bar, and a re-added bar passed, so the pin was tightened until it
bit. 11 mutations bite-checked, one of which (the digit-strip rate parser
turning `3.08 h/80h` into **3.088**) was a live defect the pin caught while
being written — a silently wrong rate feeding real balance credits. Cycle 18's pre-audit batches added six more, then eight more, then six more (batches 5–7: the three A14 accessible-name pins — dialog naming, no nested `role="dialog"`, and the two-sided unnamed-control ratchet — plus one each for the `getTeamMetrics` span cap, the argument-dependent `getMyMetrics` fixture and the Time/PTO mobile scenario), then six more (batch 8: the Offerings browse endpoint's PHI/read-only/cap contract, the catalog view's naming + error-vs-empty split, a behavioural pin on the seat filter mirroring the ENGINE's letter test, the manager pay-statement wiring incl. the INV-191 class-vs-identity split and the card-actions row, the print block, and the liveStatus fixture-shape drift — 20 mutations bite-checked, of which THREE exposed a pin weaker than the property it guarded and were rewritten rather than accepted), and the DOM harness +4: the F1 fence-source pins are DOM tests by necessity (the pure harness has no HTML parser, so it cannot decode an attribute — which is why `run.js` had pinned the vulnerable line AS CORRECT), plus a source ban (exactly one `getAttribute('data-src')`, inside `kbFenceSrc_`, which must re-escape) and the derived `AUTOMATION_JOB_CHECKS` pins. **A HARNESS HAZARD worth knowing, which cost three silently-dead pins this session: `run.js` ends in `process.exit(fail ? 1 : 0)`, so a test block appended AFTER that line never executes and reports nothing.** It was caught only because every mutation was bite-checked — a block that never runs looks exactly like a block that passes. Append new tests ABOVE the SUMMARY line (which prints LAST since the 2026-09-10 Batch B — the rule was always "above whatever runs last", and the exit used to be it), and treat 'the pin did not bite' as the first symptom to check. jsdom carries its own version of the same trap: under `runScripts:'outside-only'` an inline `onclick` is never compiled, so dispatching a click runs NOTHING — two of the four new DOM assertions were vacuous until the handlers were called directly. The cycle-18 SEAMS round (F1–F5, 2026-08-21) added three more (the F1 server↔client `intakeHttpOnly_` scheme-whitelist pin — both routes asserted AND the regex literal pinned byte-equal in both files; the F3 derived fixture-shape pin — pay-statement + offerings field names extracted from the server's own return blocks, the INV-185 liveStatus class; and the F4 `AUTOMATION_JOB_CHECKS` ⊆ `AUTOMATION_AUDIT_ACTIONS` coupling entry — 6 mutations bite-checked, one of which trips TWO independent nets). THREE first-write corrections, each now documented inside the pin it fixed: the ban regex tripped on mock.js's own fix comment (INV-188 again), the naive `//`-stripper ate `https://…` fixture URLs and the rows' closing braces with them (so comment-strip the BAN view but extract SHAPES from raw source), and a line-anchored `/^\s*(\w+):/gm` key matcher captured only each line's FIRST key on the server's packed return block — a renamed `totalHours` passed until the bite-check exposed the pin as weaker than its property (colon-space over the whole block now, floor 8→12).
The pilot-feedback rounds (2026-08-21 → 2026-08-24) added twenty-two more across three batches, every one bite-checked (21 mutations, 21 bites): round 1 +10 (sanitize behavioural ×2 — the reviewComment cap + the callDirection bounded enum — the setCallNoteFlag review branch, the digest both-bodies Comment line, `repSenderOpts_` behavioural + the six-sender wiring/count, the client outbound filter + pill behavioural, esc/gating, and the draft round-trip + `data-direction` identity-attribute pin per INV-191); the follow-ons +5 (`repSenderFrom_` behavioural ×4 cases incl. unregistered-alias and GmailApp-throw fallback, `sendRepEmail_` dormant-vs-GmailApp behavioural with no positional-key repeats, the non-http E/F warning with https-plus-query staying clean, {callDirection} substitution + default-template-unchanged, the History outbound chip; TWO veteran intake ordering pins correctly FAILED on the `MailApp.sendEmail` → `sendRepEmail_` rename and were repointed at the wrapper with explicit -1 guards, and the F9 fixtures' placeholder 'pdf'/'img' E/F values — exactly the schemeless class the new warning flags — were upgraded to real https URLs, the test-doubles-encoding-old-behavior rule); round 2 +7 (`spanishClaimsFold_` behavioural, the claim/release endpoint contract — gate/scope/assign/steal/lock/PHI-free audit, the pending-payload additive fields, role-based claim UI behavioural incl. esc, `schedValidateShape_` behavioural, the sched endpoint contract — rep-tz parse, horizon, cap, and the id-only audit whose mutation planted the label into the audit note and bit — and `schedDue_` + ticker/fetch/hook wiring). Tests.js's omnibus Spanish gate set gained `claimSpanishThread` + `releaseSpanishThread` cases (run at the post-deploy `runAllTests()`).
The round-2 FOLLOW-ONS (2026-08-24) added five more (the Spanish pending fixture's claim-state trio + the matrix's FIRST modal scenario via the new shoot.mjs `post` hook, the sched editor-flow wiring, the dashboard claim pill — 7 mutations / 7 bites; TWO pins were strengthened when their first bite exposed them: a joined-string `indexOf` substring-matched `at` inside `atMs`, and a first-item-only shape check missed item 2). Pilot round 3 (2026-08-24) added seven more: the caret-edge behavioural pin (strengthened when its bite exposed a missing boundary-anchored-selection case) + arrow-nav wiring, the scratchpad server pin (USER lock + never the script lock, cap-refuse BEFORE the sheet touch, `setNumberFormat('@')`, ms NUMBER stamp, no audit row), the scratchpad client pin (named overlay, flush-on-close, failed autosave stays dirty + visible, A12 ×2), the comments server pin (draft invisibility via `KB_STATUS_DRAFT || !!emp.isAdmin`, ownership-not-gate-literal refusals, soft-delete, INV-169 total/cap, END-OF-LINE audit matching — the notes string itself contains `';'`, the INV-188 family), the comments client pin, the derived fixture-shape pin (comment item keys EQUAL the server's own push literal; scratchpad fixture keys ⊆ the return keys with string LITERALS blanked first — the fixture's content value contains "Dr. Alvarez: x4102", and a bare colon-space matcher read "Alvarez" as a key on first write), and the fabs/sched-style pin (the two visual defects the round's own full re-shoot measured: bare fab buttons scattering as separate `.cn-head` grid items, and the sched modal's `.cn-act-btn`s rendering UNSTYLED — `.cn-act-btn` is styled only under `.cn-card-actions`, so the dark modal scenario's FIRST shot showed white native buttons). The round-3 FOLLOW-ONS (2026-08-24) added one more — the Phase A "drawer stays comment-free" pin was REWRITTEN in place for Phase B drawer parity (the honest bookkeeping when a contract changes under a test: dual-host render with per-host suffixed input ids + closest()-scoped handlers, the drawer loader's own L-18 guards, ONE shared renderer), the server pin gained the `kbEditComment` contract (author-ONLY with NO manager escape — narrower than delete by design — active-only, cap-refuse, id-only audit), and the ONE new pin is the **derived icon-key tripwire**: every `icon('name')` literal across the partials must be a real `ICONS` key, because `icon('unknown')` SILENTLY returns `''` — the comment-edit pencil shipped as an invisible 4px empty button (`icon('pencil')`; the key is `adjust`, and "pencil" appears only in the ICONS comment, which is exactly what a grep-for-existence check matched — INV-188 pointed at markup; found only by measuring the live button rect after the reader screenshot looked one-button). The key extractor anchors on the VALUE shape (`: '<`), not indentation — a fixed-indent anchor matched only 19 of 57 keys — 5 mutations / 5 bites across the follow-ons. Editor suite +3 across the rounds (`scheduledCalls_flow`, `scratchpad_saveReadRoundTrip`, `kb_comments_flow` incl. the edit steps) ≈ 308. The POST-DEPLOY fixture round (2026-08-24) added one more — a pin on `_clearTestCallNotes` after a live `runAllTests` reported "expected 2, actual 21" and then, once the clear was made loud, 22 failures reading `Sorry, it is not possible to delete all non-frozen rows`. The count was never wrong: the fixture clear had failed and swallowed it, so the failure surfaced ~20 tests away in an unrelated assertion (INV-187 applied to the test infrastructure itself). **The root cause is a Sheets property worth knowing: `deleteRows` permanently SHRINKS the grid, so once `maxRows == lastRow` on a tab with a frozen header, `deleteRows(2, last-1)` IS "delete every non-frozen row" and Sheets refuses it outright** — the tab had been shrunk by every prior run. It clears CONTENT now, throws + flushes + VERIFIES semantically (counting rows still carrying a `CN.DATE_LOCAL`, not a bare `getLastRow`, so a cleared-but-formatted grid cannot throw falsely), and the count test asserts the fixture and the app are looking at the SAME sheet. The same shape is latent in `archiveSheetRowsOlderThan_` and is recorded rather than fixed — it is reachable only with an archive window enabled, and both default 0. The Dept-Requests in-place resolve (operator 2026-08-24) added one more: the stale DR SWR pin was REWRITTEN in place (it asserted the removed whole-view re-entry — the accrual precedent), and the new pin covers the ordering the feature rests on (the CACHE is patched before the DOM, because `DR_LAST_DATA` is what every filter re-render reads), all three lists patched, the two things the client must NOT fabricate (`resolvedBy` is server-owned; `elapsedMin` is already correct at that instant), no `drRender_` from a repaint, no selector built from the decoded `data-req` (INV-193), and the reconcile being manager-only + nav-guarded + stamp-nulling on failure — 5 mutations bite-checked.
The 2026-08-25 operator round (batches 1–6) added twenty more, every one bite-checked (~30 mutations / 30 bites across the round; commit-before-bite throughout): batch 1 (intake polish) +3 pure — the `INTAKE_RECOMMENDED` mapping drift guard (bank labels asserted at each index + header-exclusion + the exact PPD list), `intakeRecommendedBlanks_` behavioural (incl. the Q40-Yes-without-hours half-answer), and the warn-flow wiring — plus DOM +4 (unselect round-trips for choice + ynnum, the recommended gate driven through a stubbed `uiConfirm` with per-row self-clear, and the PPD notes render/ring-46/collect round-trip; jsdom lesson: `offsetParent` is ALWAYS null there, so visibility guards must read inline `style.display`). Batch 2 (Spanish VMs) +3 — `spanishVmMatch_`/`Caller_`/`Query_` behavioural (a sender-substring mutation SURVIVED the first bite and the pin was strengthened with a display-name-spoof case: `"no-reply@8x8.com" <evil@attacker.com>` must NOT match), the `spanishThreadInScope_` predicate behavioural (two veteran scope pins rewritten onto it — the honest bookkeeping), and the pending/resolved fold wiring (VM cards manual-resolve-only, `resolveMinutes: null`). Batch 3 (insurance lookup) +3 — `insPayorScore_`/`insPayorRowObj_`/`insToneCls_` behavioural, and the wiring pin incl. the `[hidden]` display companion (the documented trap, caught pre-measure). Batch 4 (intake amend) +3 — `intakeAmendDiff_`/`BannerHtml_` behavioural, the owner-only source resolution, and the post-hash placement pin, whose FIRST write was VACUOUS: `indexOf('expectedBodyHash)')` matched the function SIGNATURE, so any placement passed — caught when a properly-built pre-hash mutation failed to bite, re-anchored on the OPERATION `'!== expectedBodyHash'` (the INV-188 corollary: anchor on the operation, never a string that also appears in a signature). The veteran intake-chrome pin was rewritten twice (the send sites moved to `sendSubject`, then the bare split also matched the DEFINITION). Batch 5 (note formatting) +3 — `cnFmtHtml_`/`cnStripFmt_` behavioural (escape-first: markers wrap INERT text, `**<img>**` escaped stays escaped; unpaired markers are content; markers never span lines), the byte-equal client↔server marker-regex mirror (a new MIRROR_INDEX entry), and the wiring (7+ render sites route `cnFmtHtml_(esc(`, copy strips both fields, keyboard preventDefault-always in `.ce`, OOP branch excluded, 3 digest lines, warn-soft CSS). Batch 6 (intake analytics) +4 — `intakeVolumeBuckets_` behavioural (newest-first across a year boundary, junk skipped, bad anchor → empty), the `cnCountIntakeNotesResult_` contract (bounded 2-col read, `"intakeType"` pre-filter BEFORE JSON.parse, unenrolled ≠ unavailable, failed read never 0), server wiring (3 attach sites null-on-unavailable, teamTotals partial flag, gate-before-read, bounded tail, named failedTypes), and client wiring (rail null-gate, em-dash, manager-only both halves, errorStateHtml_ ×2, nav guards, empty-renders-nothing); the behavioural TSV pin was rewritten in place for the deliberate Intake-column contract change, and the fixture's `intakeNotes` placement fired V-14 (moved AFTER `missingCount` — the fixture moved, not the pin). Editor suite +1 (`test_insurance_search_requiresEmployee`) + the `getIntakeVolumeStats` omnibus gate case ≈ 309. The POST-DEPLOY composer round (2026-08-25) added four pure pins → **646** and two DOM tests → **81** (CMP-1 the Preview in-button loader restored on BOTH failure paths; CMP-2 the editable rows are named, raw-markered and read-only while the note is still saving — the raw-text assertion is the load-bearing one, since editing rendered HTML would destroy the markers on the way back; CMP-3 the updateCallNote reuse + the state-replace-BEFORE-instance-guard ordering + the c.note re-point; CMP-4 the save-then-preview order and the discard warning; the DOM pair covers what a source scan cannot — the dirty compare, the in-place repaint that leaves the field being typed in alone, the payload sending untouched fields verbatim, and the two-phase Preview chain incl. a failed save aborting it — 6 mutations bite-checked). The Reference file-ingest round (2026-08-25) added five more: `kbParseCsv_` behavioural (quoted commas, "" escapes, embedded newlines, CRLF, BOM, ragged padding — measured against the operator's real 1037-row export, which has all of them), `kbDataTableSummary_` behavioural (duplicates/blanks/odd headers REPORTED with sheet row numbers; a well-formed file warns about nothing — INV-186), the import contract (allowlist-not-arbitrary-tab, dryRun-default-TRUE, gate-before-write, plain-text-before-write, lock, audit, no client-side parser), `kbIngestPlan_` behavioural routing, and the ingest contract (converter reuse, no lock, KB-sheet-read-only, the REST-not-advanced-service path, nothing declared in appsscript.json, both degradations named) — 7 mutations bite-checked, TWO of which corrected the pins rather than the code: the naive // comment-stripper ate `https://` and took the URL assertion with it (the seams-18 F3 rule — scan the STRIPPED view for bans, the RAW source for shapes), and a phrase shared by both embed messages meant deleting either still passed until the pin counted them. The POST-DEPLOY gate-shape fix (2026-08-25) added one more: the live `runAllTests` reported `insurance_search_requiresEmployee` red with `{"error":"Not authorized."}` — the CORRECT rejection — because the test reached for `_assertFailure` (which requires `success===false`, the WRITER shape) on a READ endpoint. The derived GATE-SHAPE tripwire now resolves every `_assertFailure(<var>, 'Not authorized')` back to the endpoint the same test called and requires that endpoint to carry `success:false`; its first form was too coarse and false-alarmed on a sibling read, so it links the asserted variable to its call (1 mutation, bites — it reproduces the exact live failure). The SECOND post-deploy `runAllTests` then reported `managerGates_rejectNonManager` red on another correct rejection, and the fix added one more: the three Reference-ingest endpoints (`getKbDataTables`/`kbImportDataTable`/`kbIngestFile`) are ADMIN-gated exactly as INV-136 documents, but the omnibus's hand-maintained `ADMIN_GATED` map had not been updated, so the case asserted the MANAGER message — the tier-level sibling of the shape class above, and (because `_assertContains` throws) the one reported failure was masking all three. The derived GATE-TIER tripwire links every omnibus case to the tier `Code.js` actually enforces and fails in BOTH directions (2 mutations bite-checked: an admin endpoint dropped from the map, and a manager endpoint added to it). The 2026-08-27 sender-correction round kept the count at **653** — three pins REWRITTEN in place for changed contracts (the honest bookkeeping): the `repSenderOpts_` behavioural pin now `strictEqual`s the display name to the agent alone (the org suffix was the WRONG company name and fired live — ANY re-added suffix fails), the `sendRepEmail_` behavioural pin covers the agent self-BCC on both send paths (append-not-clobber over a caller bcc, case-insensitive dedupe), and CMP-4 follows the Preview chain's split into `cnComposerPreviewChain_` + the empty-TRX warning contract (live-field-first, Continue-anyway/Go-back, instance-guarded resume). 6 mutations bite-checked; bite C exposed CMP-4's live-field claim as string-presence rather than use and the pin was tightened to the ternary shape before it bit. The KB-editor loader round (same day) added one more — `kbBtnBusy_`/`kbBtnIdle_` (the composer-Preview `.lo-dots` pattern) on Save + BOTH convert paths (Save's label names the kbdoc image-export count; busy disables, extending the L13 double-fire guard to the converts, which had none), and the kbdoc-token preview pin REWRITTEN in place for the pending-chip contract (a converted Doc's images previewed as bare alt text, read as "missing"; they export at Save by design and the chip now says so). 4 mutations re-verified GENUINELY after a lesson: the first bite round was tainted — a broken onclick assertion kept KBL red for the wrong reason, so its "bites" proved nothing, and two mutations silently no-opped by matching the em-dash RENDERING instead of the file's literal `\u2014` escape BYTES. Match the bytes; confirm the pin is green before reading any bite. The deploy-version beacon (same day, the operator's mid-shift-deploy question) added two pure pins + one DOM test → **657** / DOM **82**: BCN-1 (derived hash — include() set from index's own calls, raw index read, finite cache TTL, doGet catch→'' boot safety, the INV-78 injection form, and build.mjs replacing the scriptlet BEFORE its straggler strip, which alone would leave `window.SERVER_BUILD_STAMP = ;` — a head SyntaxError in the harness page), BCN-2 (piggybacked on the reminders ticker above its early-returns, 15-min throttle with the first window starting at boot, empty-stamp disable, one sticky prompt with a real Reload button, silent failure path), and the DOM toast-action test (fires once, dismisses after, plain toasts unchanged) — 7 mutations bite-checked. Editor suite +1 ≈ 310. The brand sweep the same day added one more: the operator supplied the CORRECT company name ("UniversalMed Supply") and the wrong form turned out to ship in 14 MORE user-facing strings (the external customer/provider email greetings + sign-offs in both html and text twins, the public form page ×5, the Access-Restricted page) plus the visual fixture's retired From line (INV-185 — page.html had been rendering a From string the server can no longer produce). The derived BRAND tripwire scans every shipped web-app file + the fixture for the banned literal (the string is built by concatenation so the pin never trips on itself — the INV-188 family), bite-checked in both a Code.js string and the fixture. The Part A host-tz round (same day — the live "2:16 PM shows 1:46 AM" / "PH rep's note missing from today" reports) added three more: PTA-1/PTA-2 behavioural (BOTH live symptoms driven against a real Intl oracle — the Chicago-coerced 14:16 recovering as-written vs the degraded path reproducing the reported 00:46-next-day shift, and the Manila-midnight DateLocal keeping its day vs the IST fallback shifting it BACK a day — plus the pinned-sheet no-op equality against `normalizeDate_`) and PTA-3 wiring (memo set off the freshly opened handle, recovery never reaches `adpSheetTz_` — comment-stripped per INV-188, since the fn's own comment names the old helper — the null-degradation catch, the derived `normalizeDate_`-over-`CN.DATE_LOCAL` ban, and the typed reader's `cnDateLocalString_` route); the B6 `normalizeDate_` assertion was REWRITTEN in place for the changed contract (the honest bookkeeping). 4 mutations bite-checked (helper-tz revert ×2, typed-reader revert, memo kill). A vm-realm lesson worth keeping beside the deepStrictEqual-prototype one: an OUTER-realm Date fails `instanceof Date` inside a `vm` context, silently routing the fixture down the string branch — shadow the vm global with the outer constructor (`ctx.Date = Date`). The QA module Phase 1 (same day) added seven more (six QA pins + the parse-guard test the derived list adds automatically for the new partial): QA-1 `qaChunkRange_` behavioural (empty/negative/fractional/past-the-end → null, exact-multiple and remainder slices), QA-2 the Drive boundary ORDER (gate before Drive, folder parentage before `getBlob`, size cap from metadata, audio-only, pure-helper slicing), QA-3 the sync contract (consult-form idempotence before any write, bounded + truncated reported, counts-only audit — the audit match runs to the call's TAIL, the INV-188 quoted-semicolon trap this exact pin shape hit once before), QA-4 the comments contract (QA-gated not merely employee, target-must-exist before append, bounded anchor, refuse-over-cap, soft-delete author-or-manager, id-only audits), QA-5 wiring (per-endpoint gate-before-store, the `also:'canSeeQa'` registry flag, no-fallback store, seq-guarded chunk append, esc/errorStateHtml_ discipline, Blob-URL revocation), QA-6 the client pure helpers (`qaFmtClock_`/`qaMarkerPct_` — junk/negative/past-the-end clamp, never NaN in the UI). 6 mutations / 6 bites, TWO pins strengthened when their first bite exposed them: `indexOf('known[id]')` matched the map-BUILD site so deleting the skip passed (now the consult form `if (known[id]) continue;`), and a bare ≥2 occurrence count of the audioSeq guard passed with the one before the chunk APPEND deleted (now anchored between the handler and the append). The view-as + parse-guard + DOM-PARTIALS pins were extended in place for the new flag/partial. Editor suite +1 (`qa_gates_rejectNonMember`) ≈ 311; visual matrix +2 (`qa-queue-light-wide` + `-mobile`, both machine-clean and eyeballed). The same day's KB image-export diagnosability fix added one more (KBI-3 — the per-image catch NAMES the Drive error, the KbItemSave audit row records `imageWarnings=`, and the client renders image warnings STICKY; 3 mutations / 3 bites — the operator's live report was precisely that the reason auto-dismissed before it could be read). The break-schedule editor (same day) added four more (BRK-1 `breakSchedSanitize_` behavioural — lenient whitelist-rebuild, explicit-empty kept, save-accepts ⇒ sanitize-keeps round-trip; BRK-2 the `getShiftSchedule_` merge behavioural — property tz→DEFAULT precedence, explicit-empty honored ([] is TRUTHY, so the hazardous mutation is a `.length` guard, not bare truthiness — the bite target), CONFIG chain byte-preserved when no entry applies; BRK-3 `saveBreakSchedules` behavioural in a vm — gate, named errors, canonical write, delete-on-reset; BRK-4 wiring — memoized single-read getter, memo reset on save, `!== undefined` consults in order, adminView shared by getAdminConfig + the save return and resolved through `empShiftSchedule_(null, …)` after the INV-149 tripwire caught the first direct call — 4 mutations / 4 bites). NOTE from that build: an Edit landed a literal NUL byte in `Code.js` (the exact hazard the kbMd_ sentinel note warns about — grep started reporting the file as binary); replaced with a plain space sentinel by a python bytes-edit. QA Phase 2 added four more (QA-7 `qaPeaks_` behavioural + the derived ONCLICK-RESOLVES scan — every `onclick` handler name in the qa partial must be a defined function, the net that holds the Phase-1 defect this round fixed: the detail's status buttons called the SERVER helper name `qaStatus_` instead of `qaChangeStatus_`, a dead reference jsdom's outside-only mode can never catch and no detail scenario could shoot; QA-8 `qaLatestScorecards_` + `qaStatsAggregate_` behavioural — re-score supersedes, a createdMs tie keeps the LATER appended row, `(unassigned)` visible, null-not-0 per-criterion, a card for an un-indexed recording never invents an agent; QA-9 the scorecard save contract — criteria sanitize, reject-unknown-key by name, target-must-exist BEFORE append, id-only audit anchored to the call tail, append-only; QA-10 Phase-2 wiring — Agent trailing column + enum + sync's empty cell, agent-name-never-in-audit, stats gate-before-store + truncation, the waveform's seq-guard-before-peaks + size gate + the `.qa-wave[hidden]` companion rule, aria-pressed rating buttons + selected-click-unselects, the `qaStats` registry entry under `also:'canSeeQa'` — 6 mutations / 6 bites). Editor suite unchanged ≈ 311 (the omnibus gained the `saveBreakSchedules` case and the QA gate case grew to 12 endpoints, both IN PLACE); visual matrix +1 (`qa-stats-light-wide`). QA Phase 3 added four more (QA-11 `qaSamplePick_` coverage-fair behavioural with an injected rand — lowest reviewed+picked load first, the tie-break actually consults rand — + the sample endpoint contract: gate-before-store, new+unassigned candidates only, assignment writes SELF with a count-only signature, counts-only audit; QA-12 the Phase-3 privacy boundary — share REFUSES until attributed, `getMyQaReviews` employee-gated with the bare read {error} shape, the SharedMs + name-scope filter lines pinned verbatim, read-only/never-provisions, active-comments-only, capped, plus the Tests.js read-shape case; QA-13 `qaCalibration_` behavioural — 2+ computable reviewers only, spread arithmetic, a criterion rated once never sets the widest gap, spread-desc sort, 1-dp rounding; QA-14 client wiring — the UNGATED `qaMyReviews` registry entry beside the still-gated queue/stats, the read-only no-controls/no-audio My Reviews render, ONE shared scorecard builder for detail + My Reviews, seq guards + errorStateHtml_ ×2, share/sample buttons, empty-calibration suppression + em-dash gap, and the fixture keys DERIVED from the server's own `mine.push({...})` literal (INV-185/188) — 6 mutations / 6 bites, ONE of which exposed an EQUIVALENT MUTANT: weakening `cards.length < 2` in `qaCalibration_` changes nothing observable because the `reviewers.length < 2` guard below it is the load-bearing one — the bite was re-aimed at the real guard, and the pin now documents which guard it mutates). Editor suite unchanged ≈ 311 (the QA gate case grew to 14 endpoints + the `getMyQaReviews` bare-read-shape rejection, IN PLACE); visual matrix +1 (`qa-myreviews-light-wide`). The 2026-08-28 gate change + follow-ons round added two more with two REWRITTEN in place (the honest bookkeeping): QA-14 now pins `qaMyReviews` GATED like the reviewer tabs (the operator's hide-for-now — a re-opened tab fails CI until the pin is deliberately rewritten) plus the My Reviews Play button as the view's ONLY control, wired to the SCOPED endpoint with seq-guard + Blob-URL revocation and NO Drive-fallback link (agents have no folder access); QA-2 now pins the Drive byte boundary in the SHARED `qaAudioChunkFor_` with both callers (reviewer wrapper + agent path) banned from touching Drive directly; NEW QA-15 (`saveQaScorecardCriteria` behavioural in a vm — gate, named errors incl. the canonical-key duplicate, nothing-written-on-reject, delete-on-reset, and the strict-save ⇒ lenient-read round-trip driven through the REAL `qaCriteriaSanitize_`) and QA-16 (the agent-audio double scope — SHARED then NAME then the Drive delegate, in that order, generic not-found refusals ≥5, no direct Drive, plus the Tests.js read-shape case) — 7 mutations / 7 bites (registry gate undone → QA-14; criteria gate deleted → F7+QA-15; delete-on-reset removed → QA-15; SHARED filter dropped → QA-16; name scope dropped → QA-16; folder parentage deleted → QA-2; the agent player switched to the reviewer-gated endpoint → QA-14). One INV-188 recurrence caught at write time: the render fn's own comment names `qaGetAudioChunk` as the thing it must not call, so QA-14's ban scans the comment-STRIPPED body. Editor suite ≈ 311 unchanged (the `saveQaScorecardCriteria` omnibus admin case + the audio-chunk read-shape case grew IN PLACE); visual matrix +1 (`qa-detail-light-wide` — the standing detail gap, closed by a real 1-second 8 kHz WAV chunk fixture the mock serves, so the player, WAVEFORM, scorecard form and comment timeline are all on camera). The same day's follow-ons + perf round (#2) added four more — ONE auto-generated by the derived trigger-wiring/gate-type nets the moment `purgeOldQaReviews` entered the TARGETS arrays (682→683, the INV-179 promise paying out again — the accrual trigger's exact precedent), plus QA-17 (the My Reviews waveform paints through the ONE shared `qaDrawWaveOn_` painter — the detail's `qaDrawWave_` is now a thin delegate — size-gated, seq-guarded inside the decode callback, wired as DECORATION in its own try/catch AFTER the audio mounts, and ON CAMERA: the mock aliases the agent chunk endpoint to the reviewer WAV fixture — both server routes delegate to `qaAudioChunkFor_`, so one fixture serves both, INV-185 — and the myreviews scenario now PRESSES Play via the post hook), QA-18 (the retention purge — recordings index + Drive never touched, scanned comment-STRIPPED since the fn's own doc comment names the tab it must not touch (INV-188); `ms > 0 &&` fail-safe; bottom-up delete; early-returns before the lock; counts-only audit anchored to the CALL; the job-check row gated on window>0 AND store per INV-186; the getter driven behaviourally in a vm — property wins, negative/garbage → 0, never NaN), and the PERF pin (Training My/Team + Manage Time SWR: paint-from-session-state + refreshing pill, state-write-BEFORE-render-guard so a deferred render never loses data, `mgrSwrRenderBlocked_`/`trainMgrFormDirty_` consulted before any refresh render, failed refreshes keep last-good via warn toast (C17-5) while cold failures still render the error card, and argless post-mutation callers keep cold semantics) — 6 mutations / 6 bites. Editor suite +1 ≈ 312 (`test_triggerGate_qaReviewPurge_nonManagerThrows`); visual matrix stays **54** (the myreviews scenario grew IN PLACE — Play pressed, waveform on camera). The same day's #3 round (Team Notes SWR + the Storage Health QA line) added two more: TN-SWR (the queue/stats paint-last-good — per-kind and per-DATE key-exact caches written BEFORE the seq check (INV-156) and CLEAN-round-only (INV-129/187: an {error} or skippedReps round renders but is never the instant paint), the C17-5 painted/cold failure split on both response shapes, and Per-Rep + Search asserted OUTSIDE the caches — deliberately cold) and SH-QA (the Storage Health QA row's retention BUILT from the live `qaReviewRetentionDays_()` with both branches present + the never-purged clause, the muted not-set pill set, and the fixture row per INV-185) — 5 mutations / 5 bites.
The same day's #4 round (the ALL-CST policy companions) kept the count at **688** — the `tzOffsetMinAt_`/mismatch-check pin was REWRITTEN in place for the changed contract (the honest bookkeeping): it now asserts the profile-vs-`workAnchorTz` offset comparison, the anchor-unresolvable/absent silent-disable guards, a BAN on `getTimezoneOffset` returning to the function (the retired browser comparison), the `workAnchorTz: CONFIG.MANAGER_TIMEZONE` wiring in `getEmployeeState` (comment-stripped per INV-188), and `BY_TIMEZONE: {}` with the Manila-local entry banned from returning — 3 mutations / 3 bites (browser-compare restored; workAnchorTz dropped; Manila entry re-added).
The same day's punch-adjustment feedback round added two more (ADJ-1/2: the reconcile rides the EXISTING tick with a minutes-scale throttle and the view-open/visible gate — a dropped gate makes it a shell-wide poll — the window stamped inside `clkRefreshState_` BEFORE the RPC so no trigger double-fires, plus the chip's array guard, empty-renders-nothing, escaping, `role="status"`, its position ABOVE the punch buttons, and the INV-185 fixture field + `?pendingadj=1` scenario; ADJ-2/3: the helper is read-only + RANGE-bounded + never provisions the tab + normalizes status at the one read + fails toward `[]`, and the decision email fires for BOTH outcomes, carries no MailApp inside the locked body, runs after `releaseLock`, is branded/escaped/best-effort, and says the timesheet is unchanged on a denial) — 6 mutations / 6 bites (view/hidden gate dropped; chip moved below the buttons; deny notification dropped; throttle dropped; approve mail inlined into the lock — caught by the M-7 net AND the new pin; helper switched to provision + full-sheet read).
The same day's business-hours round added four more (BIZ-1 behavioural — the motivating case Fri 16:00 → Mon 09:00 = 2 business hours rather than 3 days, plus both clamps, a full day equalling the 9-hour window, a whole intervening weekday, holiday exclusion asserted in BOTH directions so the holiday set is proven load-bearing, the weekdaysOnly knob, and every null path (reversed / absurd-span / malformed date / inverted window); BIZ-2 wiring — ONE wrapper on the MANAGER tz with a bounded holiday build, the GUARDED push, all four surfaces (Spanish stats, the per-thread card, DR elapsed + SLA bands, and the daily digest) plus a BAN on a raw wall-clock age returning to `deptRequestsOverdueOpen_`; BIZ-3 client wiring — business headline with an old-server fallback, the note gated on `slaBusiness`, both dashboard render paths moved together, and the `#dr-kpi` WRAPPER shape that keeps `drRepaintKpi_`'s outerHTML patch from stacking a note per resolve) — 13 mutations / 13 bites, one of which exposed a pin weaker than its property: the null-push assertion passed against `bizMin == null ? 0 : bizMin` (which keeps both a `push(` and a `null` mention) until it was tightened to the guarded shape.
The 2026-08-31 coverage round added one more (VIS-COVER — the documented uncovered-tab list is DERIVED from the TOOLS registry vs `shoot.mjs`, checked against a `VISUAL-GAP-TABS:` marker line in this file, and bite-checked in BOTH directions: dropping a tab from the marker fails, and dropping a SCENARIO fails too).  The same round's DOM half grew the harness by +9 — the punch state machine, which had ONE test (the M-1 failure restore) for the app's most consequential client logic: the primary-CTA rules driven through the REAL `renderActions` into a live DOM (incl. the operator's afterLunch flip, where ClockOut takes the prime slot and LunchOut is DEMOTED rather than removed), the F3 clicked-vs-prime morph target, all FOUR `submitPunch` response shapes (state-in-response = no second RPC; older server = the refetch fallback; a `{success:false}` rejection restoring the button with the SERVER's reason; and the D2b case where the punch succeeded but the refresh died — restore + a WARN toast saying it was recorded, because an error toast there tells a rep to punch again at the exact moment a duplicate is wrong), the pending-adjustment chip, and self-undo's midnight wrap incl. the −1 sentinel. 9 mutations / 9 bites — the ninth exposed a weak assertion rather than a defect: dropping the `a !== 'Adjust'` filter renders Adjust TWICE (the row appends a trailing one unconditionally), and last-ness, non-primacy and the class all still held, so the pin now counts occurrences. jsdom note: `empState`, `renderActions` and `SELF_UNDO_WINDOW_SECONDS` are lexical module bindings, NOT window properties — read them through the harness's `h.read()` vm bridge. It also strengthened the derived GATE-SHAPE tripwire to follow a one-line DELEGATING wrapper through to its delegate — the four intake account endpoints are `return intakeSendAcct_(…)` inside a try/catch whose own `success: false` satisfied the check regardless of what the delegate returned, so the pin could not fail on them; found by bite-checking the new intake tests against it.
The same day's Workstream A (multi-break correctness) added four more (A1 — `calcHours_` deducts every pair, driven behaviourally through the real function: the operator's 08:00–21:00 split-shift day reads 10.5h and NOT the old 11.0, three pairs, an unpaired leave dropped, a malformed pair contributing nothing, the overnight ORDERING that is the whole reason `breakPairs_` normalizes onto the shift timeline, and every pre-existing string-param case byte-preserved; A2 — `punchDayAdd_` behavioural (breaks accumulate, a second ClockIn still REPLACES) plus a derived scan that all five hours builders route through it and NONE still inlines a last-wins map, and that the two publishing builders keep their scalars while adding `breaks`; A3 — `tsDoctorLegitBreaks_` behavioural over matched/unpaired/clock/unknown-day cases with BOTH the detector and the collapse asserted to consult it; A5 — the impact report is gated, writes nothing, reads through the archive, dedupes live-vs-archive, and reproduces the OLD figure by feeding the SAME `calcHours_` the last stamp of each type rather than re-implementing removed arithmetic). Two of the four failed on first run for reasons worth keeping: the vm-realm `deepStrictEqual` prototype trap (compare by value), and a count that was right about the code and wrong about the pin — `reportMultiBreakDays` is a SIXTH `punchDayAdd_` caller by design. Three EXISTING pins legitimately went red and were updated as part of the fix rather than reactively: two vm sandboxes needed the new helpers loaded, and the derived team-calendar fixture-shape pin read the word "Additive:" out of a COMMENT inside the push literal as a key — INV-188 in its shape-extraction direction, fixed by stripping line comments from that literal (safe: it carries no URLs, the shape the seams-18 F3 note warns a naive stripper would eat).
The same day's **A4** (the Day Edit N-pair rebuild — the last path that destroyed legal break data) added four more and the DOM harness +7. Pure: A4-1 `managerParseBreakSlots_` behavioural (the list shape, the legacy-scalar fallback and which wins when both are present, an EMPTY list as a valid "delete every break", a wholly blank form row skipped, then every refusal by name — half a pair, an inverted pair, an overlap detected ORDER-INDEPENDENTLY, a break outside the clock span with the overnight carve-out, and a stated cap); A4-2 the reconcile driven through the freshly extracted pure `managerPlanDay_` (the two-break no-op save that the old modal collapsed, add/remove/empty, an edit landing on the row it was DISPLAYED against across a scrambled append order, overnight pairing, a stray unpaired half removed, and the S7 clock semantics byte-preserved — plus the apply ORDER, updates → deletes DESCENDING → appends); A4-3 the range refusal by name with no reach for the full-day reconcile; A4-4 the client (the four fixed slots gone from markup AND every read, escaping, labels, real buttons, prefill-prefers-array, snapshot-before-render, the list in the submit, the range cap, every emitted class DEFINED in a stylesheet, and the client cap mirrored from the server constant). DOM: the round-trip, the snapshot property (typing in row 1 survives pressing Add), removing the FIRST row, the disabled add being inert, reopening after a range session re-enabling Add with no RPC (a defect found by READING the open path — `deRenderBreaks_` re-syncs range mode off the live "To", so rendering before clearing it left Add disabled from the previous session, and the prefill's early return on a day with no rows is exactly when a manager is entering punches by hand), and a hostile stored time staying inside its attribute — asserted on `getAttribute`, because an `<input type="time">` sanitizes `.value` to `''` and would report success even if the escape had failed. 18 mutations / 18 bites; TWO were corrected first — ONE pin — `indexOf` on a deleted needle returns −1 and `-1 < anything` is true, so removing the snapshot read passed an ordering check silently (a `before()` helper now asserts presence first), and ONE MUTATION was wrong rather than the pin: re-ADDING the early render left the correct later one in place, so it did not reproduce the defect at all — the honest inverse MOVES the call. Editor suite +1 (`managerSaveDay_multipleBreaks`, walking write → no-op re-save → remove one → empty → refuse-malformed against the real sheet) ≈ **304**; visual matrix +3 (`dayedit-{light,dark}-wide` + `-light-compact` — the modal had NEVER been shot, which is how a modal that silently collapsed a two-break day stayed invisible; measured 0 page overflow at 480 and 1440, the modal scrolling internally at 480 with Save reachable).
The same day's **follow-on + Workstream B** added four more and the DOM harness +3. The follow-on is FO-A2, a derived scan banning a STATIC inline `grid-template-columns` across the scanned partials — the A2 tripwire reads stylesheets, so it could not see the manager analytics pair's inline `1fr 1fr`, which beats every stylesheet rule INCLUDING the shell's own media queries and kept a 44px page overflow at 390px. Computed values are exempt by rule (the coverage heatmap and the training matrix compute their column counts, which CSS cannot express, and both sit in scrollers); one reasoned allowlist entry, exempt on construction because the block it guards renders only behind an opt-in scan no visual scenario reaches. **The misdiagnosis is the part worth keeping:** the first measurement blamed the team-punches `.m-table`, because `getBoundingClientRect().right` on a table inside an `overflow-x` scroller reports its full layout width and looks exactly like an overflow — to find a real overflower, walk the elements past the viewport edge and SKIP any with an overflow-x ancestor. Workstream B added B1/B2 (the done-state Adjust prefill; the manager notification that never existed — asserted post-`releaseLock` per M-7) and two B3 pins (the CONVERT-not-delete model with a ban on `deleteRow`, submit- and approval-side validation, a refused resume not marking the request Approved, back-compat on the trailing `Action` column across all four readers; and that every surface — confirm, chip, queue row, decision email — states the EFFECT rather than naming the punch it consumes). DOM: the Resume button's render conditions (including that an UNRELATED pending adjustment must not hide it), the chip's wording, and the confirm stating the unpaid gap before anything is filed — `uiConfirm` is a LEXICAL binding rather than a window property, so the stub reassigns the binding through the vm bridge. 15 mutations / 15 bites, plus 3 for the follow-on. TWO pins were corrected first, both the SAME trap: `indexOf` on a deleted needle returns −1 and `-1 < anything` is true, so an ordering check passed silently — the `assertBefore` helper is now hoisted and shared. INV-188 recurred a third time, again in a ban-shaped assertion tripping on the code comment that explains the ban. Editor suite +1 (`punchAdjust_resumeConvertsClockOut`) ≈ **305**; visual matrix +1 (`manage-light-mobile` — the tab had been wide-only, which is how the overflow survived).
The same day's **Admin sub-tab follow-on** added one more: VIS-ADMIN, which DERIVES the Admin pane set from the client's own `tab('key','Label')` call sites and requires a mobile scenario per pane (INV-179 — the VIS-COVER marker works at TAB granularity, and all five Admin panes live inside ONE covered tab, which is how they stayed wide-only). Its first run found a live defect the matrix could not previously see: `.cn-tax-head` shared `.cn-tax-row`'s `1fr` stacking rule at ≤720px, so the tag-taxonomy header rendered as six labels stacked in a column above the first row, aligned with nothing, with the first row's usage bar riding over the word "Usage". The header is hidden when the row stacks and the two bare numerics carry their own labels; the delta label is the LITERAL `Δ`, because CSS consumes the space after a hex escape and `'\0394 wk'` renders as the joined-up "Δwk". A `getAdminSheetView` FIXTURE landed with it — the Sheets pane had none at any viewport, so its scenario rendered a loader and its "0 overflow" meant nothing; it is a FUNCTION of `viewKey` (the INV-185 F14 rule — the key decides label, columns, rows and legend). 7 mutations / 7 bites, incl. the class-closing one (a sixth pane with no scenario). Visual matrix +5.
The 2026-09-02 operator round added one more (NLBR — the note email keeps the rep's line breaks: the `.ce` fields are `white-space: pre-wrap` so Enter stores a real `\n`, and HTML collapsed it, so a Resolution written as paragraphs arrived as one run-on block while the CRM paste was correct. The pin drives the real `cnFmtEmailHtml_` and asserts the ORDERING property that makes it safe — breaks convert LAST, because the marker regexes are `[^…\n]+` and converting first would make `**a\nb**` start matching. 3 mutations / 3 bites, incl. the breaks-first ordering. Its first write over-reached: a ban on any inline `\n`→`<br>` found THREE pre-existing correct sites outside this fix's scope, so the ban is scoped to `buildCallNoteEmailHtml_` and the other three are a logged follow-on.)
The design handoff's PR 4 (2026-09-02, the Coaching surface) added six more, then one more (PR4-1 the server contract — the 19 trailing
headers ↔ `CO` indices, the full-width appendRow, validate accepting the three
new fields, the reply written only after BOTH terminal-state guards, praise
never open, voided capped + reported, the follow-up/nudge gate-scope-lock-audit
shape and the nudge's once-per-day guard; PR4-2 K9 driven BEHAVIOURALLY with an
injected minute counter — a Friday-16:00 → Monday-09:30 item is 0.2 business
days old where wall clock said 2.7, unknown is never overdue, praise never nags,
follow-up-due is its own flag, the ack-rate denominator excludes praise, and a
raw `86400000` is BANNED in the two consumers; PR4-3 the `COACH_SEV_LABELS`
byte-equal mirror + every label sink routing through it; PR4-4 the critical
mail builder run in a vm with four NON-content inputs (no parameter through
which the narrative could pass), the notify gate, the create/void wiring past
the lock, and the recap's gate / dual heartbeat / brief-flag ban /
`coachRecapBuckets_` behavioural; PR4-5 `coachRepSignal_` tiers incl. the
25-day-old critical and the INFO-toned no-signal precedence, the retired
`.coach-modes`/`.coach-row-overdue`/`coachNarrativeHtml_` banned, the validated
filter key, voided out of All, praise routed away from the ack card, the
≤720px board columns, the `[hidden]` companions, the drawer via
`ensureOverlay`; PR4-6 the fixtures' keys DERIVED from `coachRowToObj_`, the
seven scenarios, the `?role=rep` hook, the note-date hand-off and the QA hint's
read→null→act order). 10 mutations / 10 bites. **PR4-5 was WRONG ABOUT THE
CODE on first write:** it banned `coachSwitchMode_(`, which legitimately
survives as the handler behind the Mine ⇄ Team strip — only the `.coach-modes`
CSS vocabulary was retired; the pin now asserts the strip renders as shared
`role="tab"` buttons dispatching to it. DOM +1 (the drawer opens
prefilled from `COACH_PREFILL`, is a NAMED dialog, closes on Escape through
the shell handler, its close hook is idempotent, and a fresh open carries no
stale prefill) — **a harness trap worth keeping:** `flushTimers()` also fires
the onboarding tour's auto-start, whose CAPTURE-phase Escape handler ends the
tour and `stopImmediatePropagation()`s the key before the shell's overlay
handler sees it, so the drawer stayed open with `defaultPrevented` true; seed
`umsTour` as seen before `bootShell` in any DOM test that flushes timers and
then presses Escape. Visual matrix +9 (nine coaching scenarios —
manager light/dark/mobile, the drawer, empty, the rep view light/dark/mobile
via the new `?role=rep` hook, and a forced-fail error state; all machine-clean
and eyeballed). Editor suite +2 (`triggerGate_coachingRecap_nonManagerThrows`,
`coaching_criticalMailOnlyAndMailedFalse` via the `_TEST_OVERRIDE_COACH_MAIL`
seam) ≈ **307**.
The design handoff's PR 5 (2026-09-02, the QA surface) added four more and REWROTE three in place (QA-10 for the 14-column header + the
self-heal, QA-11 for the target-aware pick + the period-scoped endpoint,
QA-14 for the gaps-count sampler — the honest bookkeeping): QA-19
`qaCoverageRows_` driven behaviourally (one row per roster name, a case-
insensitive attribution, the period split, `avg` null-never-0, the exempt
target 0, an out-of-range rating counting as sampled but not scored); QA-21
the period arithmetic (year wrap, leap February, the three options),
eligibility as the operator stated it, and the exemption / duration / skip
contracts (manager tier, name never in the audit row, write-once, reason
cleared off a non-skip, the coverage join's outcome carried); QA-22 the
client pure helpers (`qaParseClock_` — a blank is NOT zero; the tone rule;
the tier rule; the summary's capped-at-target coverage and call-weighted
average); QA-23 the wiring (period strip + pref, strip-from-the-same-rows,
skip reason on the row, the pin-not-playhead post, ONE transport renderer,
the hand-off shape, the write-back, the two-pane breakpoint, the three
scenarios, the fixture calling the VERBATIM join, and the recording keys
DERIVED from the server push literal). DOM +1 — QA-20 drives the
pause-and-pin composer against a stubbed media element (jsdom implements
none): the first keystroke pauses + pins, a drift of the playhead to 99s
still posts at 42, the edited pin wins, stay-paused stays paused, a typo is
refused, discard resumes only a player that was playing. 12 mutations / 12
bites. **Two pins were wrong about the code on first write and were
corrected rather than the code:** the target-aware pick's expected order
(the uncapped `(unassigned)` bucket at load 0 legitimately goes FIRST), and
a hand-summed weighted average (36.5/9 is 4.06, not 4.11) — arithmetic in an
assertion deserves the same check as arithmetic in code. And the DOM test's
first `h.click` on `#qa-comment-btn` posted NOTHING, because jsdom's outside-
only mode never compiles an inline `onclick` — the documented trap, hit
again; the handlers are called directly. `mock.js` gained eleven VERBATIM
copies (the period helpers, `qaCardStats_`, `qaExemptEligible_`,
`qaCoverageRows_`, `qaLatestScorecards_`) so the QA fixture's coverage rows
come from the server's own join over its recordings + cards (INV-185) — the
F4 mirror pin picked them up unasked. Visual matrix +3
(`qa-queue-dark-wide`, `qa-queue-empty-light-wide`,
`qa-detail-light-mobile`); the first wide shoot found the row-actions
column wrapping every row to three lines, a duplicated composer
placeholder, and a keyboard hint on a page with no key handler — fixed and
pinned. Editor suite unchanged ≈ **307** (the QA gate case and the omnibus
grew IN PLACE).
The design handoff's PR 6 (2026-09-02, the Time Clock surface) added three
more → **741** and REWROTE five in place (the honest bookkeeping when a
contract changes under a test — the L-35 shooting-star pin became the `PR6
(T2)` DERIVED ban over every retired selector and helper; the INV-184
photo/moon pin gained the shooting star; V-4 now asserts the lunch readout +
the state line's `nowrap`; the skeleton pin counts `<div class="dash-pair` and
the CONDITIONAL extras pair; ADJ-2 re-anchored on `.clk-actions-block`):
PR6-1 the `getMyPendingTasks` contract (bare read gate, six sources each
catching into `unavailable`, the notes source THROWING on
`noteCountUnavailable`, the clean-round-only `cache.put`, every route checked
against the live TOOLS registry, `prevWorkdayIso_` + `pendingTasksSort_`
driven behaviourally); PR6-2 the client (compact gate BEFORE any RPC,
degraded rounds never fresh, clean-empty renders nothing, the notes hand-off
through `fileMissingCalls_`, the render driven in a vm across
skeleton/error/list/unavailable, and the fixture keys DERIVED from the
server's `items.push({` + `var result = {` literals — INV-185); PR6-3 the
surface (rail order, the literal-colour scrim, hours ONCE, the trimmed
sentence, the rotator hold ORDERED after the hover check, the break-chip
states + the `_clkLastBreakMin = -1` reset, the `.actions` base grid + no
540px re-columning). The `clkSkyFor_` edge pin now walks sixteen hours. DOM
+1 (the Needs-you lifecycle on the booted Dashboard: precedes
`#dash-cards`, skeleton → list with `aria-label` + "2 overdue" + `is-past` →
error card → clean-empty '' → unavailable line → freshness stamps → the
hand-off LAST, because it navigates away). 15 mutations / 15 bites. **The one
defect the round found was found ON CAMERA, not by a pin:** the break chips
rendered with no state because a minute-guard survived a same-minute
re-render — reading `clkUpdateBreak_` in isolation it was correct, and only
the screenshot showed every chip plain. The fix (reset the guard when the
chips are rebuilt) is pinned, and the fold claim was MEASURED before and
after with `test/visual/fold-measure.mjs` rather than reasoned (704 → 367).
Visual matrix +2 (`clock-needsyou-empty-light-wide` via
`?fixture=empty`, `clock-needsyou-error-light-wide` via `?failrpc=`); editor
suite +1 (`pendingTasks_requiresEmployeeAndShape`) ≈ **308**.
The browser-timezone dimension (operator 2026-09-02, "can I see what the PH
reps see?") added one more (VIS-TZ — the 7th tuple entry reaches the
Playwright context as `timezoneId`, the frozen instant is per scenario, the
mock honours `?tz=` for the ROSTER zone with abbreviations checked against the
server's own `TZ_ABBR`, and the PHT scenario's two zones are asserted DIFFERENT
— a scenario where they agree tests nothing). The R2-FU pin was rewritten in
place for the seven-entry destructuring. Visual matrix +1
(`clock-light-wide-pht`, clean on its first shoot).
The tz-repair dry-run failure (operator 2026-09-03) added one more
(`F1-inverse` — every `CONFIG.<KEY>` read names a declared key; the existing
F1 only checked the other direction, and a misspelled key reads as
`undefined`, which surfaced as a null sheet twenty lines later; bite-checked
against the original typo).
The Manage Time feedback round (operator 2026-09-03, later that afternoon)
added four more (OPS-1 `mgrWorkdaysEnding_` behavioural + the three
consumers wired + pendingTrend pinned CALENDAR + the fixture walking workdays;
OPS-2 the bulk approve's one-lock/one-read/one-index-per-employee/per-id
contract + the optimistic client + the omnibus case; OPS-3 the pair grid + its
breakpoint, the wrapping rows, and the corner actions gated to ≥541px with the
base top row carrying NO right padding — the 78px mobile overflow the first
shoot found; OPS-4 `mailMergeBcc_` behavioural — unset untouched, append,
malformed dropped, never clobber, never duplicate against to/cc/bcc — plus
exactly two direct MailApp sends in the file). DOM +1 (the Day Edit
prefill race: typed field survives, stale response dropped by SEQUENCE not
date, failed prefill disables Save). Three ADJ/B3 pins followed the decision
body into `punchAdjustDecideAll_` and the M-7 inventory floor moved to the
TRANSITIVE set (the direct set is two functions now).
The boot-timing beacon (operator 2026-09-04) added two more (BOOT-1
the sanitizer/parser/aggregate driven behaviourally — junk, negative, over-cap
and NULL phases dropped, 7-day window only, medians null-never-0; BOOT-2 the
same-row wiring, the stateStart-before-RPC ordering, both landing-view paint
hooks, the 20s fallback, every hook try/caught, the panel's em dash and the
fixture's boot shape) and DOM +1 (BOOT-DOM: deferred at enter, a
foreign view's paint ignored, ONE send with all three figures, plain
navigation carries none). The QA-5 registry pin was repointed for the
`waveform` icon. BOOT-1's first run caught a live defect in the sanitizer
(`Number(null)` recording a fallback send as a 0 ms paint), and BOOT-DOM's
first run caught an ordering one (a synchronously-answered `getEmployeeState`
ran the success handler before `stateStart` was stamped) — both fixed before
the pins went green.
The QA Log round (operator 2026-09-04, the same afternoon) added four more (QA-24 the typed criteria — canonical shape, the non-numeric option
rule at read AND at strict save, the normalizer by type driven behaviourally,
`qaSaveScorecard` routing every rating through it, `qaCardStats_` asserted
type-blind, the Admin editor's type select; QA-25 `qaLogEntries_` behavioural
— reviewer scope, an inclusive day window, an unindexed recording KEPT, avg
null-never-0, comment counts keyed by (recording, reviewer), newest-first;
QA-26 the `getQaLog` / `qaCreateManualRecording` contracts — bare-read gate
before the store, self-scope for a non-manager, span cap, pre-slice total, the
full-width manual row, an id-only audit, the audio boundary carrying NO manual
branch; QA-27 the client — registry gate, the shared range control, seq + view
guards, refetch-free search, the derived strip, the manual pill and the
player skipped, the named dialog, five scenarios and fixture keys DERIVED from
`qaLogEntries_`'s push literal + `getQaLog`'s base block) and DOM +1 (QA-LOG-DOM: the Log lists a manual entry with typed chips, opening it
consumes the hint and never asks for audio, the Yes/No pair and dropdown
render + unselect, the running average counts only the scale answer, and the
save carries STRINGS). 11 mutations / 11 bites. The vm-realm `deepStrictEqual`
trap bit THREE times in one write (two pure, one jsdom) — compare by JSON or
`.join('|')`; it is now the first thing to suspect when a fresh pin fails
on "same structure". Visual matrix +5 (`qa-log-light-{wide,mobile}`,
`qa-log-empty-light-wide`, `qa-log-error-light-wide`, `qa-log-new-light-wide`
— the dialog via the `post` hook).
The English-email fix + follow-ons round (operator 2026-09-04, late) added six
more → **768** (INTK-EN — both collectors read the EN bank, the completion
language still recorded, EN/ES bank POSITIONAL parity asserted, the server
builder renders the labels it is given; MW-1 — `metricsWorkdayIsos_`
behavioural incl. the 22-of-30 count, all four trend walks wired, no calendar
loop survives, three cache keys bumped and no v1 left, the fixture skipping
weekends, the headings saying workdays; QC-TYPE — `cnQaCritRetyped_`
behavioural + the gate-before-RPC wiring; ARCH-GUARD — the spare-row guard
between the flush and the deletes; NLBR-2 — zero inline replaces in Code.js,
the three sites through the helper; QA-28 — the agent filter's select,
unattributed bucket, filter-before-search and stale-pick drop) and DOM +1 (INTK-EN-DOM drives both collectors under `lang = 'ES'` — every PPD
label is EN-bank, none is ES-only, the notes rows are English, PMD rows pair
index-for-index with the EN bank; QA-LOG-DOM grew the agent filter — a
non-match hides every card and says so, the match is case-insensitive, three
filter changes make ZERO refetches). 10 mutations / 10 bites. Visual:
`metrics-light-wide`, `metrics-team-light-wide`, `metrics-light-mobile`,
`qa-log-light-wide` re-shot clean (the trend lines now continuous).
The Drive-capability round (operator 2026-09-09) added four more
(DRV-1 the shared scope-error shape rule; DRV-2 `getOrCreateKbImagesFolder_`
driven behaviourally — unset property vs unopenable stored folder, hint only
on a scope error, the replacement path preserved, a good id creating nothing;
DRV-3 `driveAccessStatus_` behavioural — granted/denied/unknown, folder
states, side-effect freedom, clean-round-only cache, the token never in the
URL, the deploy-readiness opt-out; DRV-4 the findings severities + the
inventory line + escaping + the scenarios), DOM unchanged at **108**, and the
visual matrix +2 (`admin-system-nodrive-light-{wide,mobile}` via a
new `?drive=denied` mock hook — the failing state carries the longest string
the line can render, so it is where wrapping breaks first; **the running
total above is the MEASURED one — `shoot.mjs`'s own SCENARIOS list is the
authority, and the hand-carried chain had drifted two high before cycle 19
caught it, which is the same reason the Visual Audit Stage tells you to read
the count off the run rather than from prose**). 13 mutations /
13 bites — **one did not bite on the first pass and the pin was wrong, not
the code: routing the probe through `getOrCreateKbImagesFolder_` provisions a
replacement, but its thrown message CARRIES the open reason, so the pin's
`/gone/` check passed the mutation; the side-effect assertion had to become a
create-count on the dead-folder path (plus a scoped source ban).** A
pre-existing pin (PR2-3) legitimately went red because the renderer it drives
gained a sibling helper — loaded into its sandbox as part of the fix, the
update-the-test-doubles rule.
Cycle 19's four implementation batches added five more, DOM
unchanged at **108**, visual matrix unchanged at **99**. Batches 1+2 (+2
named: the F2 `storeConfigured_` behavioural and the F4 wiring pin; A1 /
PR6-1 / B3 / PR6-2 grew IN PLACE) — the A1 pin gained the IN-direction break
cases it had never had, which is exactly why F1 survived the round that wrote
it, and every pre-existing `calcHours_` case was re-verified BY EXECUTION as
byte-identical. Batches 3+4 (+3 named: F3, F7, F8; F5 grew QA-24 in place,
and PR2-3 / DRV-4 / the intake-feedback pin were updated as test doubles of
the changed code rather than reactively). 20 mutations / 20 bites across the
four, every one against a COMMITTED tree per the `git checkout` hazard. Two
lessons worth keeping: a fixture-drift mutation first read as NO-BITE because
it was checked against the DOM harness when it is the PURE harness's PR6-2
derived key check that holds it (INV-185), and DRV-4's ordering assertion was
loosened to an explicit Drive-BEFORE-mail check rather than a regex that only
worked while nothing sat between the two capability lines.
The 2026-09-10 operator testing-notes round (Batches A–D, notes 1–10) added
eight more → **785**, DOM +5, visual matrix +3, editor suite
+2 (the follow-ons round below then took the pure harness to
**796** and the editor suite to **312**). Batch A (+1 → 778; DOM +2 → 110; matrix +2 —
`cn-teamnotes-rep-light-wide`, `spanish-expanded-light-wide`): PR4-3 extended
to the six coaching label sinks + the derived validation message, the A9
derived `cn-mgr-*-btn` definition check (the A13 shape), the Spanish
expand-toggle DOM test A5 and the quiz-editor block-swap DOM test A7 (the
`.modal` node IDENTITY survives an option add). Batch B (+3 → 781): N2 drives
the pure `drDeptStats_` fold over a Fri-16:00 → Mon-09:00 pair (business 120,
wall 3900 — the fold must never see the wall figure; a department whose only
resolve was manual reads null); N3-DR the `ResolvedVia` one-reader + the
timed/untimed item contract on both sides of the wire; N3-SP the
manual-resolve exclusion from BOTH Spanish series, the `spanish_inbox_v2` key
bump, and a pin that the resolver-share chart still ATTRIBUTES manual resolves
(so nobody "fixes" it to drop them); BIZ-2 (b) rewritten in place for the
changed literals. Batch C (+3 → 784; DOM +2 → 112; matrix +1 —
`deptreq-expanded-light-wide`): C-N4 the auto-assign pick driven (round-robin
/ existing load / balancing / empty), gate-before-core, the lock + live
re-derivation + batched write + counts-only audit, the client
button/confirm/one-render, and the fixture routing through the VERBATIM pick;
C-N6 `drCanAct_` driven, the detail read's ONE not-found on scope refusal, the
whitelist note, the digest + audit trail label-only, fixture-as-a-function;
C-N8 `saveQaMembers` + `qaCanReviewEmail_` driven in a vm incl. a failed roster
read — with N3-DR (a) rewritten for the new trailing slot and the cycle-17
batch-3 fixture-shape pin's mock-WIDE ban on `patientTrx:` SCOPED to the
coaching rows, because the Dept Requests item's server field IS spelled that
way. Batch D (+1 → 785; DOM +1 → 113): the D-N10 presence pin — the pure rule,
`presenceMap_` failing toward NO flags, the row literal's EXACT four keys read
per LINE (the literal uses ES shorthand, which the colon-only key extractor is
blind to: its first write read two keys out of four), the three polls +
`getTodayPunches_` NOT stamping, the beacon's stamp-BEFORE-send, the chip as a
wrapping block and both (0,3,1) head rules. 38 mutations / 38 bites across the
four (A 6, B 8, C 13, D 11), every one against a COMMITTED tree. **Two harness
lessons:** `run.js` now prints its summary line LAST (Batch B), so the hazard
note above reads "above the SUMMARY line", not "above the exit"; and jsdom's
outside-only trap bit a THIRD time (the A5 / C-N4 / C-N6 handlers are called
directly).
The 2026-09-11 follow-ons round (RT / BP / SA / TW / DR — the deferred
diagnostics retention tier + the suggestion follow-ons) added eleven more, DOM unchanged at **113**, visual matrix unchanged at **102** (re-shot
clean: 0 missing, 0 overflow), editor suite +2: RT-1 (the purge's
fail-safe / contiguous-bottom-up / budget / gate / windows-default-0 contract),
BP-1 (the verbatim positional pairing yields ZERO pairs on the F1 day where the
greedy rule yields one, defined once and called once), BP-2 (the report driven
behaviourally — the F1 day at 9.0h → 8.5h and nothing else; ONE `calcHours_`),
BP-3 (`getTimesheetDoctor` driven with a stubbed scan — the `unpaired` finding
names the dropped stamps, the duplicate group stays a duplicate group), BP-4
(the client all-clear + summary + the "Unpaired break stamps" render), SA-1
(the handler driven with stubs — heartbeat BEFORE the flag, the business-hours
gate, the refused run stamped, registry/wiring/labels/mock asserts), TW-A (the
derived numeric-guard-width scan), TW-B (the token value set derived from the
tokens partial; canvas fallbacks pinned EQUAL; the frozen-literal list; the
two-sided per-file ratchet — RETIRED in Batch P the same day, below), DR-1 (a recording stub sheet asserts the
column-then-row read shape `'2,1,3,1 | 4,1,1,14'`, a padded id matches, a miss
costs one read, a blank id none) — plus TWO auto-generated by the derived
TARGETS/gate-type nets when `purgeOldDiagnostics` and
`autoAssignSpanishThreadsScheduled` entered the arrays (INV-179 paying out
twice more); A2/A3/A5 grew or were rewritten IN PLACE as test doubles of the
changed code. 26 mutations / 26 bites, every one against a COMMITTED tree.
Two lessons: a bite script's RESTORE check must not assume the replacement
string is unique (`count("\n") == 1` can never hold — one restore silently
failed and `git checkout` of the whole file was the recovery, which is exactly
the hazard the commit-first rule exists for), and a `const` inside
`vm.runInContext` is a lexical binding, not a context property — declare
sandbox globals with `var`.
**Batch Q (2026-09-11, the Script-Property size guard) added five pins → 804**
(Q-1 the DERIVED writer scan — every `setProperty` outside `propSetBounded_`
writes an allowlisted scalar, every blob key IS bounded, and the refuse-vs-degrade
mode is asserted per key, so a new blob property fails CI until it picks one;
Q-1b the helper and both shrinkers driven in a vm — refuse writes NOTHING and
names key/size/cap, degrade keeps the NEWEST entry, an unshrinkable value deletes
rather than leaving a stale one, `utf8Len_` counts BYTES; Q-2 every save endpoint,
the one-home badge rule, the derived no-second-tone-rule scan, and the WORST-CASE
arithmetic so a raised entry cap reads as the over-budget it is; Q-3 the Storage
Health line; Q-5 the bounded DeptRequests resolve lookup). Editor suite +1
(a `saveEmailTemplates` over-size case). **9 mutations, 8 bites — and the 9th is
worth keeping: widening the scalar allowlist ALONE is an EQUIVALENT MUTANT**,
because the entry is inert unless something also bypasses the guard; re-run as
bypass + allowlist together it bit on both halves of Q-1 and on Q-2. The lesson is
the one this project keeps re-learning from the other direction: a mutation that
does not bite is sometimes a property of the mutation, not a weak pin — establish
which before tightening anything.
**Batch S (2026-09-11, suite operability) added three pins → 799** — all DERIVED
from `Tests.js` itself: the three shards kind-pure, disjoint, and unioning to every
registration in the file, with every registered function defined EXACTLY ONCE; the
counter driven behaviourally in a vm with every `test_*` stubbed to THROW (so
counting is proven to touch none of them), asserting per-shard sums, a duplicate
name reported, and no `Expected:` line printed without an expectation; and
`_suiteEnvCheck_` naming every `getProperty('…')` literal the rest of the file
reads, using the app's own predicates, never writing and never throwing, and
running FIRST in setup. 8/8 bites. **Its FIX is the reason the once-only clause
exists:** `test_triggerGate_weeklyDigests_nonManagerThrows` had been defined twice
since #239, the later declaration hoisted over the earlier, both registrations ran
the dispatcher body, and `sendCallNotesWeeklyDigests`'s own gate went unverified
while the count read a clean 315 — invisible in every direction a reader looks.
**Batch P (2026-09-11, the first batch of the post-cycle-19 next-steps plan)
REWROTE TW-B in place** — the per-file ratchet half is gone, the token-equality
ban / FROZEN list / canvas-fallback rule stay (a re-added token-equal literal
and a moved canvas fallback both still bite) — and added ONE pin, P2 (the
ribbon's three fallbacks ride `--accent-glow` / `--warn-glow`, the new token
declared in exactly the two base blocks and in no palette block, `--accent-glow`
still 5 × 2, and no Console-only rgba twin left in the clock partial), verified
by a pixel-compare of `clock-light-wide` + `clock-dark-wide` against the
pre-edit baseline rather than by eye. The pure total is read off the run's
summary line from here on (this batch added one pin; the trigger-quota round's
derived gate tests had moved the total twice without a doc edit, which is the
drift this rule exists to stop) — Batch C landed the derivation, so the count
lives in the generated block and in no sentence.
The split-day punch repair (operator 2026-09-03, the same afternoon) added two
more → **752** (TZR-3 — `splitDayRepairPlan_` driven behaviourally: the kept
row is the earliest TIME, not the last APPENDED row (the sheet doctor's rule,
wrong here), deletes come back bottom-up, a non-ClockIn pair and an
unparseable pair are named and untouched, out-of-window rows never plan;
TZR-4 — the contract: gate, dry-run default, the shared resolver, ONE read,
adds validated → dry-run return → lock, adds through the adjust writer BEFORE
bottom-up deletes BEFORE the mirror re-point, `PunchDelete` rows naming the
kept time, untouched groups reported) with TZR-2 rewritten in place for the
shared `tzRepairResolveTargets_`. 7 mutations / 7 bites; one first-draft
assertion was wording-only (a refusal message beside `if (false)` passed) and
was tightened to the live guard shape before it bit.
The break coverage planner (operator 2026-09-03) added four more
(BCV-1 `coverageSplitAtBreaks_` + `breakCoverageSlots_` behavioural — a
partial overlap counts as away, offsets are shift-relative, the 16:45 slot is
on shift for a 17:00 end; BCV-2 `inboundVolumeBuckets_` behavioural against a
REORDERED header row — name discovery, the PST→CST shift with midnight wrap,
internal/weekend/queue filters, the distinct-weekday denominator, a missing
column NAMED with no slots; BCV-3 the server contract — bare read gate, draft
through the sanitizer, memo swap restored in `finally`, display-value reads
only, clean-untruncated-round cache with the test bypass, five named
failures, and the planner's whole-shift push BANNED; BCV-4 the client — one
collector for Save AND the strip, both handlers seq+view guarded, volume once,
last-good on failure, real pressed cells, computed grid columns, own scroller,
the `[hidden]` companion, and fixture keys DERIVED from three server literals)
with BRK-4 rewritten in place (the collection moved into the shared
collector). 11 mutations / 11 bites. Two pins were wrong about the CODE on
first write: the vm-realm `deepStrictEqual` trap (again) and a return-literal
regex that ran past the endpoint's own `catch` and read `{ error }` as a
missing fixture key — anchor a shape extraction on the literal's FIRST key.
Visual matrix +1 (`admin-config-covfail-light-wide`); the demand
bars were too faint on the first crop and were darkened on camera, not by
reasoning.
The per-agent break schedules (operator 2026-09-02) added one more
(BRK-5 — `empShiftSchedule_` driven behaviourally: the per-employee layer
wins over the tz layer, an explicit-empty list is honoured, no id falls to
the tz layer, a column-O override composes with it) and GREW BRK-1..4 IN
PLACE (sanitizer employees map + key/count caps; the resolver stub; the save's
map shape / malformed id / unknown id / per-break rule / offboarded-id
acceptance / canonical persist / read ≡ write / no-key-when-empty /
employees-only-is-not-a-reset; the callers' `id`, the admin view fields, the
client's custom-only collection, the picker and the warn pill). 6 mutations /
6 bites — one first mutation was an EQUIVALENT MUTANT (`!== undefined` →
bare truthiness changes nothing, because `[]` is truthy; the hazardous form
is a `.length` guard, which bites). The fixture's `breakSchedules` mirrors
the server view (`employees` / `roster` / `workAnchorTz`, INV-185).
The Timesheet timezone repair (operator 2026-09-02, the same afternoon) added
two more → **743**: TZR-1 drives the pure `tzRepairPlanRow_` with INJECTED tz
functions (a fixed 13h offset — the pre-flip shift collapses onto one date, a
post-flip row and the boundary itself are left alone, garbage is null, an
identity conversion is a no-op; compared by JSON value — the vm-realm
`deepStrictEqual` trap, hit again), and TZR-2 pins the applier's contract
(gate, `dryRun !== false` default, required flip instant, archive read-through,
bound, dry-run return BEFORE the lock, finally-release, exactly TWO `setValue`
per row so COMMENTS is untouched, no append/delete, per-employee counts-only
audit, collisions reported, mirror re-pointed, ambiguous names refused). 3
mutations / 3 bites.
The design handoff's PR 3 (2026-09-02, the Manage surface) added five more (PR3-1 `punctDayState_` + `punctWeeklyBuckets_` driven behaviourally —
the five states incl. `nopunch`, weekends null, buckets clipped to the range,
a bucket with no graded day reading null not 0 — plus the endpoint's cap in its
LIVE guard shape (a presence check survived `if (false && …)` on the first bite
and was tightened), the additive contract beside `days`, the fixture's
`dayDetail` keys DERIVED from the server's own push literal (INV-185) and the
fixture being a FUNCTION of the range (F14); PR3-2 `punctOutliers_`/
`punctTrend_` behavioural, the empty-panel rule, the chip words, and the
Coach-on-this hand-off through `COACH_PREFILL` + the registered `develop` tool
key; PR3-3 the Manage Time ORDER, the disclosure aria, the `[hidden]` companion,
`MGR_STATE` session-only, the summary feeds on clean/drift/FAIL, and
`mgrSwrRenderBlocked_` keeping exactly two `return true;`; PR3-4 the shared
control on both views — forward vs backward presets, seq guards, D5 — with the
retired `.punct-*`/`cov-controls`/`toneCol`/dead locals banned and the ≤720px
breakpoints; PR3-5 the coverage fixture's keys derived from the return block +
the rep push literal, the six new scenarios, the VIS-COVER marker). 9 mutations
/ 9 bites. Visual matrix +6 (Coverage had never been shot — its tab
left the gap marker). **The first mobile shoot found the one defect of the
round in a SHARED component:** `.app-bar` had no viewport breakpoint, so its
`flex-shrink: 0` right-hand control kept its full width at 390px and squeezed
the Punctuality subtitle into a ~150px, seven-line column beside the preset
strip. The tokens partial now wraps the bar at ≤540px (the shell breakpoint)
with `.app-bar-right` taking the full row — Intake's EN/ES toggle drops under
its title the same way (verified on camera, no regression) — pinned inside
PR3-4 and bite-checked. **A derivation trap worth keeping: the fixture's return
anchor `return { from: from, to: addIso(from, n - 1),` CONSUMED `to`, so the
derived key set lacked it and the pin was red against correct code — an
anchor must consume the same keys on both sides, or re-add what it ate.**
The design handoff's PR 2 (2026-09-02, the Admin surface) added four more (PR2-1 `cnHealthFindings_` driven behaviourally — an all-clear payload
raises nothing, a failed load is a `fail` finding and a `degraded` marker,
not-loaded is distinct from failed, and each per-signal rule fires on exactly the
count that is zero when healthy; PR2-2 the cards, badge and list derive from the
ONE function, both loaders re-derive on success AND failure, X7 `errorStateHtml_`
on all four Admin loaders, the retired derivation/disclosure banned; PR2-3 the
storage inventory through `mtRenderTable_` with the INV-182 detail row, the
retired row classes banned, and a hostile label escaped; PR2-4 the two all-clear
empty fixtures and the five System scenarios) and REWROTE the INV-186 card pin
in place onto the findings function (the honest bookkeeping when a contract moves).
9 mutations / 9 bites. Visual matrix +5. **A vm-realm reminder, hit
again here: `assert.deepStrictEqual` compares prototypes, so an array `.map`'d
inside the sandbox fails against a plain literal — compare by `.join('|')`.**
The design handoff's PR 1 (2026-09-02, the cross-cutting sweep) added five more (PR1-1 the derived no-redundant-fallback scan; PR1-2 `mtPctTone_` +
`mPctClass_` byte-identical across the grid; PR1-3 `mtDateRange_` driven
behaviourally — real buttons, pressed/expanded/controls, escaped labels, the row's
hidden attribute; PR1-4 the `?fixture=empty` hook consulted BEFORE `FIXTURES`;
PR1-5 the three CSS fixes), and REWROTE three in place for the deliberate contract
change (the `#2` metrics-control pin now asserts the shared control and bans the
retired builders; the previous-workday pin reads the preset LIST; the batch-7 mock
pin re-anchors on the `FIXTURES[name]` read) plus widened the `.toolbar-tabs`
overflow pin with the ≤480px wrap.
**The operator's post-push `runAllTests` then reported 302/305, and one of the three was a REAL REGRESSION the suite caught (2026-09-01).** `managerSaveDay_mixedChanges` — a test predating A4 — submits a break with a leave and a blank return, which A4's `managerParseBreakSlots_` refused as a malformed pair. The refusal was wrong: a TRAILING leave with no return is an **in-progress break**, the state the punch clock creates every day at lunch, so Day Edit became unsavable for any rep who was out at that moment. Fixed at both layers (the parser accepts a trailing open break; `managerPlanDay_` matches each half at its own index so the blank REMOVES the return row instead of writing an empty time into it, and an existing lone leave is never deleted-and-re-added), and the A4-1 pin — which had encoded the wrong rule — was rewritten to assert the accepted shape plus the two that stay refused (a leading return, a half followed by more rows). 3 mutations / 3 bites. The other two were test-side: a helper I invented (`_clearAdjustRequests`) that never existed, and the calendar-dependent accrual fixture (see the editor-test hazards). **The lesson is the one the template already states and I did not follow: scan for a module's test doubles BEFORE editing it. `managerSaveDay_mixedChanges` encoded the old contract in plain sight, and reading it first would have surfaced the in-progress-lunch case during design rather than after a push.**
The 2026-09-01 operator round added two more (CLK-DONE — the shift-complete verdict names the ClockOut it was derived from: call-site wiring, the conditional clause, and the hint class being DEFINED in a stylesheet; and BCN-3 — `reloadApp_` escapes the HtmlService iframe rather than reloading its session-bound URL, with the fallback ORDER pinned by COUNTING reloads rather than checking that one appears last, because the first version of that assertion passed against a reload-first mutation). The same round grew three existing blocks IN PLACE: the accrual pin gained the forward-stamp no-op + the caller's conditional write (PR #211), BCN-2 now requires the action to delegate to `reloadApp_` and BANS a bare `location.reload()` in the tick, and the behavioural `getNextActions_` block gained the operator's own question as a test — a stray earlier ClockOut plus an approved `ADJ-ClockIn` (INV-09 strips the prefix, so it IS a state) yields `LunchOut / ClockOut / Adjust`, which is the property the backward scan provides and a forward-scan mutation breaks. DOM stays **91** — the done-state assertions (the named clock-out, the way-out line, and both degradation paths) grew inside the existing punch-state block rather than adding one. 11 mutations / 11 bites across the round; two exposed a pin weaker than its property and were rewritten before they bit.
The 2026-08-31 team-punches-calendar round added two more: the behavioural `getTeamCalendar` pin (the REAL endpoint driven in a vm with the real EMP/ADP/TO enums + `empRosterEmail_`/`normalizeType_`/`calcHours_` — gate + bare-{error} read shape, last-punch-per-type wins, garbage COMMENTS types are not punches, a corrupt time cell reads INCOMPLETE never 0, padded `" Approved "` overlays count, offboarded rows excluded from rows AND rosterCount, archiveNote on a pre-live-tab month) and the client wiring pin (loader beside the lazy cards, key-exact clean-round cache write BEFORE the seq check, the C17-5 painted/cold failure split, role/tabindex/aria-pressed day cells, manager-tz date derivation, future-nav refusal, the bounds-checked Day Edit prefill, the honest no-punches merge, `mtRenderTable_` per V-11, and the fixture's rep-row keys DERIVED from the server's own `repRows.push` literal per INV-185) — 6 mutations / 6 bites, TWO of which exposed the pin as weaker than its property on the first run (the null-hours mutation was UNOBSERVABLE until a corrupt-time fixture row exercised the `calcHours_`-null path — mutate against the property, not its neighbourhood — and the fixture-key drop had to remove the key from EVERY row before the presence check could see it). The omnibus gate test gained the `getTeamCalendar` case IN PLACE.
The 2026-08-17 post-deploy operator round added seven more
(the `mPrevWorkdayIso_` behavioural pin — Monday lands on Friday, weekends
step back, zero-arg defaults to employee-tz today; the My-Stats-preset pin —
Yesterday preset + previous-workday default + the range-trend fill following
the warmed key, with Team Metrics' Today asserted KEPT; the PPD
custom-recipient pin — footer option + empty-guard + the SHARED server
resolver validating custom for every form type; the one-round-trip punch pin
— lock-free wrapper, state attached only to success, try/caught assembly,
client inline-apply + surviving fallback refetch (the M-1 pin repointed at
`recordPunchCore_`); the cross-window reminder-dedupe pin — vm-driven with
two windows over one stubbed localStorage, day rollover, corrupt-blob
degradation; the tz-audit S2 pin — both ends of the ambient week window in
the rep tz; and the `kbSearchScore_` rebalance pin — density, title cap, and
the motivating tied-at-7 flooding case — 10 mutations bite-checked; the
in-lock wrapper mutation was ALSO caught by the M-7 transitive mail scan,
and the old #1 range-fill pin was updated for the deliberate
previous-workday fill source and re-bitten).
The 2026-08-13 pre-pilot observability round added five more
(the digest-chrome pin — all three Call Notes digests through
`buildBrandedEmailHtml_` with real `safeWebAppUrl_` CTAs and per-digest
tones; the errorState-beacon pin — `errorStateHtml_` fires `errBeaconSend_`
with the new three-value source enum accepted by BOTH normalizers; the
spike-alert pin — called post-`releaseLock` (M-7), threshold + window +
cooldown constants asserted from source, recent-messages escaped, and the
`automationProblems_` (g) entry + `last24h` cutoff; the
`viewUsageAggregate_` behavioural pin — vm-driven with real events across
the 7d/30d windows, distinct-rep counts, top-view resolution, and the
malformed-event guard; and the usage-beacon wiring pin — server gate +
shape regex + rate cap + USER lock, client 5-min throttle +
`VIEW_AS.active` skip, panel esc()/A12/A2 asserts — 9 mutations
bite-checked, with one matcher lesson worth keeping: the bite-check
harness must match on the TEST NAME in the ✗ line, not a section-header
console string, or a biting mutation reads as NO-BITE).
The 2026-08-13 settings/speed round added seven more (the settings
flyout — attribute-keyed gears, capture-phase Esc + stopPropagation, all
three control groups inside the panel, the `[hidden]` display companion, and
the single-render-site + shell-root-mount contract folded into the rewritten
palette-picker pin; view-as — `viewAsFlags_` behavioural per role,
admin-gate, no-localStorage session-only, all four `empState`-refresh
reapply sites, banner + real-role row; `tzOffsetMinAt_` behavioural
(CDT −300 / IST +330 / unknown → null) + the offset-not-id compare, UTC
sanity probe, once-a-day key and sticky toast; the dashboard first-frame
4-card skeleton + parallel extras kick + `extraBusy` guard;
`clkDashSeedFromLs_` behavioural — same-day complete rounds only, freshness
never inherited, partial rounds never persisted; the three slow tabs'
paint-any-cache + Spanish head-only refresh + background last-good; and the
`getTeamMetrics` endpoint cache — read after the gate, put gated on a clean
round, test-override bypass — 12 mutations bite-checked; two pins updated
for the deliberate layout/contract changes rather than the code, both
verified to still bite). The colour palettes added seven more
(all seven are DERIVED, so adding the fifth palette (Sage) required no test
edit at all — the AA, constant-luminance, contract, swatch, key-list,
specificity and hue-drift pins all swept it in, which is the INV-179 promise
actually paying out; two Sage-specific mutations were bite-checked to confirm
the scan reaches it. The palette contract — neutrals + accent only, never a semantic colour, and a
block declares the FULL neutral set so it is verifiable alone; the
constant-luminance construction, which catches a hand-edited hex even when it
stays above 4.5:1; the swatch-equals-its-palette pin; the three key lists
agreeing + a corrupt value degrading to Console; the specificity form that
beats the base dark block in both directions; the picker's button semantics +
settings-row adjacency; and a DERIVED check that boot.js stubs every global
index.html defines — 13 mutations bite-checked). The **AA tripwire was
rewritten** from "exactly two hex declarations, light then dark" to a derived
block scan, and the V-1 hue-drift pin now runs per PALETTE (the -deep tokens
mix toward `--ink`/`--paper-card`, which a palette changes).
The 2026-08-12 operator round added seven more
(the clock-card photo + moon stay deleted, selector AND render — the star field
is asserted by its ASSIGNMENT, since a surviving CSS rule proves nothing about
what renders; `dashPctTone_` banding by direction with NO tone absent a target;
`dashDelta_` where an absent comparison is not "no change" and volumes carry no
verdict; `dashboardPrevRange_` like-for-like elapsed days clamped DOWN; the
one-shaper/best-effort-prev/uncached-degraded server contract; both cards
defaulting to a DERIVED MTD index; and the sticky-toast shape — 23 mutations
bite-checked, one of which exposed a pin weaker than its property and was
rewritten). DOM +2 (the sticky lifecycle: survives the auto-dismiss
window, × dismisses, the cap evicts routine toasts first — 4 more bite-checks).
The intake email restyle added two more (the shell's chrome
asserted against `buildBrandedEmailHtml_`'s own source so the two cannot drift
apart again, plus per-form module labels at all four call sites; and the ledger
vocabulary — mono-uppercase band on tint not centred, hairline separators, no
bordered grid, the shared band in BOTH bodies — with the email-safety and
`esc_` guarantees riding the same test — 10 mutations bite-checked).
The decision block added five more (parse; unwalkable-guide reporting;
path resolution incl. a stale answer; one-question-at-a-time + trail + fresh
ticks; fence inertness — 9 mutations bite-checked). The glossary block added three more (parse/aliases/duplicate-refusal,
fence + inertness + attribute quoting, first-mention-only + acronym case + skip
set + both readers wired — 8 mutations bite-checked). The join/reciprocal round added two more, then extracting the pure
classifier folded three source-shape pins into one behavioural one → **484**
(6 geometry decisions bite-checked). The skip/direction correction added one more (column+row
attributes, adjacency deciding step-vs-skip, phase-bypass arcs, source-anchored
arrows — 5 mutations bite-checked). The process-graph round added two more
(measured edges + left-edge classification + redraw + stacking; dangling steps
reported and malformed lines counted — 7 mutations bite-checked). The first
deployed-screenshot round added four
more → **480** (fence-atomic chunk truncation with constants DERIVED from
Code.js; separators surviving kbMd_ escaping — the pin that caught a SHIPPED
sub-team defect; Flow-only-when-recorded; the Expand overlay — 11 mutations
bite-checked). Roster Tier 1 added five
more → **472** (person index folds a multi-team person; three views from one
source + coverage-states-no-verdict; exact tag matching; unique person ids
with a canonical first; tablist ARIA + distinct-people count — 7 mutations
bite-checked), and the chart view four more → **476** (tree roles + all-collapsed
+ CSS disclosure + vertical leaves; structure-not-reporting; own-scroller with
notes OUTSIDE it + the 560px node width; aggregate views bypass the row count —
10 mutations bite-checked). **TWO of those pins did not bite on the first
write, both because the assertion was weaker than the property: an ordering
check (`note index < wrap index`) survived renaming the wrap, and an
initial-render check said nothing about whether the TOGGLE keeps aria-expanded
in step. Mutate against the property, not its neighbourhood.** **A pin that does not bite is not a pin: the verdict-word scan
passed against a mutation until the FIXTURE was given a single-point-of-contact
row, because the sentence it guards only renders in that case.** **A vm-realm trap worth
knowing: `assert.deepStrictEqual` compares PROTOTYPES, so an array created
inside a `vm` context fails against a plain `[]` even when the values match —
compare by value (`.join('|')`) instead.** TWO
lessons from that round's bite-checks, both about the REVERSAL rather than the
pin: a `python` inverse edit must anchor on a string that is unique in the file
— `flex: 0 0 auto` restored into `.instance-banner svg` instead of the grid
rule it came from, and `.sb-theme-btn` restored into a COMMENT — so verify the
restore by re-reading the anchor lines, not just by re-running the suite.
Two of
those six did NOT bite on the first attempt and were tightened: the A1 scan was
line-by-line and missed multi-line markup (it now scans the whole source, where
`[^>]` matches newlines), and the A3 input list held only no-colon cases, all
caught by the length guard, so it passed with the `isNaN` guard deleted (added
`'ab:cd'`, `':'`, `'x:30'`, `'09:mm'`). **Editor-suite hazard found while
writing the A3 smoke test: `_assertEq` compares via `JSON.stringify`, and
`JSON.stringify(NaN)` is the string `"null"` — so `_assertEq(NaN, null)`
PASSES.** Any null-vs-NaN assertion in `Tests.js` must use a strict
`=== null` check via `_assertTrue`, or it is blind to the exact regression it
exists to catch. Editor suite
+6 in cycle 10 (sheet-doctor flow, legacy-hash dual-verify, self-test gate + 3
omnibus gate cases) ≈ 297, +2 cycle-11 (updateTimeOff_dupApproveRejected;
rejectsBadDate horizon cases) ≈ 299, +cycle-12: assertions folded into the
existing `archiveSheetRowsOlderThan_behavioral` (a maxRows case proving bounded
AND monotonic progress), `test_sheetDoctor_detectsAndCollapsesDuplicates` and
the `cnCountNotesResult_` smoke tests (renamed from `countCallNotesInRange_*`
by cycle-13 A4), PLUS two new smoke tests for the
cycle-12 pure helpers (`cn_enrolledSheetId_trimsAndNullGuards`,
`cn_appendBounded_capsAndRollsBack`) ≈ 301, +1 cycle-13
(`timeToMins_nullOnUnparseable`) ≈ 302. Use
the Regression Scenarios below as the canonical full-system
verification path.

A second, **DOM-lifecycle** harness now sits alongside the pure one:
`node test/client/dom/runDom.js` (or `npm run test:dom`; `npm test` runs BOTH).
It loads the FULL `<script>` of the chosen partials into a real **jsdom**
window — the project's only dependency, dev-only, so `clasp` still never
pushes it — and tests the layer the pure harness can't reach: innerHTML
render/escape, overlay lifecycle (`ensureOverlay`/Esc), optimistic-UI
submit + revert (INV-48), `_flagInFlight` double-fire (INV-56), late-callback
`currentView` guards, and the focus trap. Mechanics (see
`test/client/README.md`): `runScripts:'outside-only'` →
`getInternalVMContext()` (window === globalThis, real document; no auto
`DOMContentLoaded`, so module-top init stays dormant); partials share lexical
scope so a trailing **bridge** (`h.t`) get/sets the `const`/`let` module state
(`CN_STATE`, `currentView`, `empState`); a programmable `google.script.run`
mock (`run.resolve`/`reject`/`lastFor`/`countFor`) drives the RPC paths;
`opts.markup:['modals.html']` mounts shared modal DOM for the `tc/` views. The
escape-discipline tests are proven to bite (reverting an `esc()` fails them) —
this is the regression net for the client overlay/lifecycle bug class that
every prior cycle shipped blind. The CI workflow runs it as a second step
(after `npm ci`); the zero-install pure step stays first as the always-on floor.

A third, **static-render VISUAL harness** lives in `test/visual/` (adopted from
the cycle-11 visual audit): `node build.mjs` inlines the production partials
into a standalone `page.html`, and `node shoot.mjs` renders a 102-scenario (at last count — `shoot.mjs`'s own SCENARIOS list is the authority)
matrix (tool × wide/compact/mobile × light/dark) in headless Chromium with a
fixture-backed `google.script.run` mock, writing `shots/*.png` + `report.json`.
It is **manual / on-demand like the editor suite — NOT in CI** (needs a
Chromium install; findings need human eyes). Run it before deploying changes to
`styles*.html` or any view partial. Two rules from its own README: **fixtures
MUST mirror the real server contract** (two fixture-shape bugs — a wrong
`coachAnalytics_` shape and a pre-formatted `lastPunchTimeMgr` — produced
convincing fake defects before this rule), and a `report.json` `missing` entry
means the scenario rendered a loader, not the real view — add the fixture
before trusting the screenshot. **A fixture must never REIMPLEMENT server logic
(cycle-15 F4):** the Team Metrics fixture hand-rolled the queue→department fold
and had already drifted — it omitted the per-group `queues.sort()` — so every
screenshot showed an ordering the server cannot produce. `mock.js` now carries
VERBATIM copies of `groupQueueRows_`, `CDR_QUEUE_UNGROUPED` and the
`CDR_QUEUE_GROUPS` seed under a DO-NOT-EDIT banner, pinned byte-identical by the
F4 mirror test. Copy server logic in and pin it; never paraphrase it.
See `test/visual/README.md`.

**The PTO accrual batches (2026-09-14 → 15) added two pure-harness pins and
two editor registrations, and the harness log has a GAP before them.** Batches C, D1, D2, F1 and F2 are not
written up here; their harness work is recorded in `.cycle/blocks/` instead
(`19-batchD1-…`, `19-followons-D2-…`, `19-F1-…`, `19-F2-followons-…`). This
entry is not backfilling those — it records the accrual work and names the gap
so a reader does not take this file's last dated entry as the harness's last
change. Read the blocks for anything between 2026-09-11 and 2026-09-14.

What the accrual round added:

- **`previewPtoAccruals` is a READ-ONLY dry run that shares the ONE accrual
  resolver** — the shared-resolver claim (one `planPtoAccrualRun_` call, no
  re-derivation of the plan) and the writes-nothing claim (no `setValue` /
  `appendRow` / `deleteRow`, no `adjustLeaveBalance_`, no `writeAuditLog_`, in
  the preview OR the resolver) asserted on both bodies, plus the zero-reason
  split and the report's wording driven behaviourally.
- **`R: the accrual RECONCILES late data`** — the note round-trip mirror
  (builders ↔ `parseAccrualLedger_`, including the fail-closed nulls), the
  window incl. the year boundary and the current-month exclusion, all four
  verdicts of `planAccrualReconcile_` driven in a vm (topup / ok / shortfall /
  skipped), and the structural rules: only a topup reaches the balance mutator,
  one range index build per run, the ledger read bounded and reporting
  `truncated`, the max-hours-wins rule.
- **The editor suite gained `accrualReconcile_topsUpLateData`** (+1
  registration; the run prints its own `Expected:` line), which replays the live 2026-08 sequence end to end rather
  than asserting the parts: open day credits zero → the approval lands late →
  the next run tops up → a re-run does not → a deleted punch reports instead of
  clawing back. It is the acceptance test for the whole change.
- **`serverDecls()` moved into `harness.js`** so the F2c pin and
  `scripts/split-manifest.mjs` share ONE declaration canonicalization. Two
  implementations of the same hash is what produced 43 spurious mismatches
  while F2 was being built.

**Three hazards this round put in the gotcha index rather than here**, because
they are rules for writing pins and not facts about a batch: a pin that asserts
a guard's MESSAGE instead of RUNNING it, `deepStrictEqual` against a
vm-sandbox value comparing realms, and the two ways `bite.sh` misreported a
verdict. See g116 — all four were found by bite-checking, which is the only
reason they are known at all.

## 2026-09-16 — the FORMS and QA fixtures

The `no-undef` net (g118) reported three `_TEST_OVERRIDE_*` names declared
nowhere. Declaring them was the fix; what the declaration EXPOSED is this
round. Two of the three — `_TEST_OVERRIDE_FORMS_SS_ID` and
`_TEST_OVERRIDE_QA_SS_ID` — were read by `getFormsSS_` / `getQaSS_` and
assigned by nothing, so neither redirect could ever fire.

- **`_withTestForms_`.** Five integration tests (`publicForm_tokenLifecycle`,
  `publicForm_blankExpiryFailsClosed`, `cn_getFormSubmission_callerScoped`,
  `cn_managerGetFormSubmission_gatedAndScoped`, `scheduledCalls_flow`) were
  writing FormTokens / FormSubmissions rows to the LIVE forms store — which,
  when `FORMS_SS_ID` is unset, is the ADP/payroll spreadsheet itself. The
  tell was already in the tree: `cleanupTestData` carries a hard-kill backstop
  that sweeps those two tabs by the reserved `@example.invalid` domain, which
  exists because those tabs have no `TEST_`-prefixed column for the standard
  sweep and a 6-minute kill skips `finally`. The backstop STAYS — rows from
  earlier runs are still out there — but it is now belt and braces rather than
  the only thing standing between a killed run and orphaned PHI-class rows in
  the payroll sheet.
- **`_withTestQa_` + `qa_reviewFlowOnFixture`.** QA's dead branch was invisible
  for a different reason: every QA test in the suite asserts a REFUSAL, so the
  store was never reached. That is its own gap — the module had no coverage
  past its gates, and the next person to write an integration test would have
  written it against the live store while `getQaSS_` read as though isolation
  existed. The new test drives manual recording → comment → list → scorecard →
  soft-delete, and **asserts the isolation FIRST, before writing anything**: a
  wrapper that silently failed to redirect would append to the live QA store
  (where QaComments may name a patient) and every later assertion would pass
  identically. It is store-only by construction — a manual recording needs no
  Drive file — so it runs on a deployment with neither `QA_SS_ID` nor
  `QA_RECORDINGS_FOLDER_ID` configured.

**Wrapping idiom:** rename the body to `_test_X_body_` and add a one-line
`function test_X() { return _withTestForms_(_test_X_body_); }` (the
`test_kb_comments_flow` shape). Every wrapped body stays byte-identical, so the
diff is the wrapper and nothing else.

**The pin, and what bite-checking did to it.** `fixtures: every
_TEST_OVERRIDE_* a resolver reads is also ASSIGNED by a fixture` derives the
names from the `typeof … !== 'undefined'` guards in the server and requires
each to be assigned. It took two tightenings, both found by bite-check and
neither by reading:

1. `var X = null;` is itself an assignment, so the first version passed for a
   name nothing else touched — it needed a negative lookbehind on the
   declaration keywords.
2. Every fixture ends `finally { X = null; }`, so deleting the line that sets
   the REAL id STILL left a matching assignment. The bite-check reported NO
   BITE, which is the only reason this was found. The match now has to be an
   assignment to a VALUE.

Both are the g116 shape, in the pin written to prevent a g116-shaped bug. The
three bite-checks that pass now: the QA override unassigned, the FORMS override
unassigned, and the KB override reduced to its declaration plus its reset.

## 2026-09-16 — the operator round (SP · SP2 · PTO)

Three batches, 16 mutations / 16 bites; three new pure pins and three new DOM
pins (the live totals are CLAUDE.md's running-totals block, not this sentence).
What the harness added is below; what it CAUGHT is the more useful record.

**Three defects the pins caught before they shipped**, none of which reading
found:

1. **A regex whose trailing lookahead rejected only the delimiter.**
   `spanishVmDurationSec_` matched `Duration:\s*((?:\d{1,3}:){1,2}\d{1,2})(?!\s*:)`.
   Against `Duration: 00:00:00:01` that returned **0 seconds**: the seconds
   group backtracks to ONE digit, and the next character then being a *digit*
   satisfies a colon-only lookahead, so `00:00:0` matched. A malformed duration
   reading as zero would have SUPPRESSED the card — the one direction that
   feature must never fail in. The lookahead now rejects a following digit too.
   **The rule worth carrying: a fixed-width group plus a delimiter-only
   lookahead can always backtrack into a shorter, wronger match. Anchor on
   "not a digit AND not a delimiter", and drive the malformed case.**
   *(Considered for a gotcha entry and deliberately NOT given one: the Common
   Gotchas bar is "has bitten this project in production", and this never
   shipped. The lesson lives here instead.)*
2. **A shared helper declared in the wrong scope.** `mgrLeaveBalanceText_` was
   first nested inside `renderManagerView`, where `tcalDayTableHtml_` — a
   sibling, not a child — could not see it. PTO2 would have thrown on every
   calendar render.
3. **A DOM pin asserting against SKELETON cards.** The PTO pin's first version
   used `enterTool('timeClock','manager')`, which leaves `currentView='clock'`;
   `loadManagerDashboard` then skips the render behind its own guard, and
   `.emp-card` matches the loading skeleton, so `cards.length === 3` passed
   against placeholders. **The manager landing is the MANAGE tool's `manage`
   tab.** The selector now requires a real `.emp-name` child. It passed the
   count assert and failed the first real one — which is the only reason it
   was caught rather than shipping as a green pin over nothing.

**Harness additions.** `SP1/SP2 DOM` (resolve mutates STATE: the count and
header follow, a failed resolve keeps the row and clears the in-flight class,
and a re-render from the same state does not resurrect the card); `SP4 DOM`
(two suppression counts, separately toned, on the full list AND the empty one);
`SP4`/`SP5` pure pins (the duration parser right-to-left with every branch
driven, the fail-open verdict, the transcript extraction); `PTO1/PTO2 DOM`
(the balance on both surfaces, with the ABSENT cases as the load-bearing
assertions). The A5 toggle pin was updated in place for the chevron — it
asserts the ACCESSIBLE NAME now, because a `textContent` assertion would have
passed against an unnamed icon button.

**Two harness facts this round established.** `scripts/bite.sh` drives the
PURE harness only, so a DOM pin must be bite-checked by hand (mutate, run
`runDom.js`, grep for the ✗, restore). And jsdom does not run CSS animations,
so an `animationend` listener is never exercised there — the SP2 pin verifies
the TIMEOUT fallback, and says so rather than implying coverage it does not
have.

## 2026-09-16 — OOP pricing, the price picker, area eligibility, the store move

This round ADDED sixteen pure pins, four DOM pins and six editor registrations
(the live totals are CLAUDE.md's running-totals block, not here). Thirty-two
mutations bite-checked across it — 19 via `scripts/bite.sh`, 13 by hand on the
DOM harness, which `bite.sh` does not drive.

**What the harnesses gained.** Pure: the `oopQuoteLine_` behaviour pin; the
client↔server MIRROR pin, which loads BOTH `oopQuoteLine_` and
`cnOopQuoteLine_` into one vm context and drives them over a shared table
(including an em dash inside a NAME, so the separator cannot be inferred from
the data); `oopVerifyQuotes_` against a FAKE sheet installed per case, so every
refusal branch is reachable without a spreadsheet; the eligibility
parse/transform/verdict trio driven against the operator's REAL column values;
`locHeaderRole_` / `locRowKind_` / `locCityMatches_`; and the NAMED-TABS and
NO-SEED structural pins. DOM: three for the composer price picker, one for the
eligibility verdicts on both hosts, and one for the delivery-city line.

**SEVEN pins caught defects before the code shipped**, two of them in pins
written in the same batch — the compact-mode grid override without its viewport
twin (g50, in the very file that has been bitten by it, under a comment citing
g50), an input shipped with a placeholder and no accessible name, and the
`_withTestOop_` fixture that shipped with OOP-A and was never called by anything
(g04, and a worse instance than a CONFIG key because a fixture LOOKS like
coverage).

**SIX pins did not bite on first check, and the repairs are the lesson:**

1. **`deepStrictEqual` on a value out of the jsdom sandbox compares
   PROTOTYPES** and failed on an identical payload. Compared as JSON instead —
   g116 verbatim, in a harness that already carries g116's warning.
2. **A host-wide regex for "straight-line"** stayed green with the warehouse
   strip's caveat deleted, because those same words appear inside a
   near-boundary verdict's own reason. Anchored on the strip ELEMENT.
3. **The "could not place a warehouse" branch had no coverage at all** — the
   fixture placed every warehouse, so the branch was unreachable and deleting it
   bit nothing. The fixture now carries an unplaceable one.
4. **`locCityMatches_`'s blank-city guard** passed for the wrong reason: a blank
   query fails to equal any real name anyway, so the assertion was vacuous. The
   fixture now carries a NAMELESS row, which is what the guard exists for.
5. **The NO-SEED pin could not see a hard-coded seed.** All three of its
   assertions watched for the OLD shape of the defect — a Script Property, a
   `CONFIG.` fallback — and none would have caught a warehouse written straight
   into `getLocationAcceptance_`. It now asserts the registry is BUILT EMPTY.
6. **The unreadable-registry render had no assertion behind it**, so deleting it
   bit nothing while on screen every radius rule would read "cannot tell" with
   the items still rendering around it.

Items 2–6 share a shape worth naming: **a pin written from the code rather than
from the failure tends to assert what the code DOES, not what would be wrong if
it stopped.** Four of the five were only found because the bite-check is a
separate step from writing the pin.

**One thing no pin caught, found by re-reading:** a comment claiming the
radius-first ordering in `oopEligibilityParse_` is what stops a state code inside
a radius phrase parsing as a state rule. It was wrong about today's code — the
whole-value-is-codes rule already rejects it. The ordering is defence against a
plausible future relaxation, and the comment now says that. An overclaiming
comment is worse than none: the next reader trusts it and removes the thing that
is actually load-bearing.

## 2026-09-16 (late) — OOP-C, and five pins that agreed with the bug

Added five pure pins; the round's live totals are CLAUDE.md's running-totals
block. Eleven mutations bite-checked, but only AFTER five repairs — and the
repairs are the entry, because they share one shape.

**The fixture agreed with the assumption it was supposed to test.** The OOP
fixture had `Item` in column A, which is exactly the layout that let "column A
is the item name" survive OOP-A and OOP-B unchallenged. The operator's real
sheet has `HCPCS` there. **A fixture built from the same belief as the code
cannot falsify it** — it is not coverage, it is a second copy of the assumption.
The fixture now mirrors the operator's real header row, and the editor tests
search by name AND by code.

**Four more pins could not see their own subject:**

1. The `Image` drop was unobservable because the fixture's Image cell was
   BLANK — an empty cell is filtered by the blank guard whether or not the
   `image` role exists. Now a real Drive URL, plus an assertion that the URL
   reaches no field at all.
2. The code half of the search was covered ONLY by an editor test this
   container cannot run, so deleting the code lookup left the pure harness
   green. `searchOopPricing` is now driven against a fake sheet.
3. The diagnostics' name-column report had no pure pin whatsoever — and that
   report IS the fix for the panel reading `missing: []` while every lookup
   returned nothing.
4. **The client↔server mirror table drove three arguments when the label is the
   fourth.** That is g120's failure mode with a new field: if the two sides
   disagree about the label, every multi-price OOP send refuses with a message
   the rep cannot satisfy. The table now carries the operator's real labels
   verbatim — including the slash and parenthesis a "tidy this up" edit would
   touch — plus an assertion that the label reaches the line, so the new rows
   are not vacuous.

**Two harness-side mistakes worth recording**, both the same shape and both
caught only because the harness went red immediately: replacing a test block by
slicing from "this test" to "the next test" DELETED the `vm.runInContext` loader
lines that sat between them — once taking out every ELIG and OOP-B pin, once the
ELIG function loaders. **The region between two tests is not empty**; anchor a
block replacement on the block, not on its neighbours.

And one mechanical one, outside the harness: a branch whose PR had merged was
recreated by `git push` from the stale pre-merge tip, silently diverging from
`main`. GitHub deletes the branch at merge; a push recreates it wherever the
local ref happens to point. Restart from `origin/main` after a merge — it is now
a Decisions entry in STATE.md rather than something to rediscover.

## 2026-09-17 — the cycle-20 /broad-scan, Batches 1 and 2, and two Dashboard error scenarios

Pure +6, DOM +5, visual +2, one smoke registration; the live totals are
CLAUDE.md's running-totals block. Fifteen mutations bite-checked, fifteen bite
(eleven through `scripts/bite.sh`, four DOM by hand). Three things worth
recording.

**The pin that would have caught the High never ran.** Batch 1's F-01 (the
send-time price verifier keyed column A) had an editor pin against the
real-shape fixture that would have FAILED — but it is an integration test, the
2026-09-17 deploy ran smoke, and the walk recorded green (g116's third
direction). The Node twin could not see it either: its fake sheet had `Item`
in column A. The OOP-B grid now carries the operator's shape with a guard that
the item is never in A, and the F-04 pin forbids a position-0 read in any of
the four OopPricing readers.

**`bite.sh` refuses a mutation with a double quote — quote the JS with regex
instead.** Six Batch 2 bites were silently skipped on the first pass because
the mutation strings quoted JavaScript string literals (`'…'` inside `"…"`),
which the helper refuses by design. Rewriting each as `re.sub(r'…', …, s,
count=1)` with `.` for the quote characters (and `chr(39)` in a lambda when the
replacement needs one) got every bite through. A refused bite prints REFUSING
and exits 2; a loop that only greps for BITES reads that as silence — grep for
`BITE|REFUS|FAILED`.

**jsdom under `runScripts: 'outside-only'` never executes inline `onclick`
attributes.** The first F-02 DOM pin clicked the modal's Close button and
asserted it closed; it did not, because the handler never ran. The pin now
asserts the button's WIRING (`onclick` routes through `closeOverlay`) and
exercises the same path via `closeOverlay` and the document Escape handler.
Any DOM pin that clicks an inline-handler button is testing nothing.

**Visual:** `clock-dash-error-light-wide` (`?failrpc=getDashboardMetrics`) and
`clock-coverage-error-light-wide` (`?failrpc=getMyMetrics`) put Batch 2's two
Dashboard warn states on camera; both rendered clean on the first shoot.

## 2026-09-18 — Batch 3 of the cycle-20 scan, and one editor test that had never run

**Pure harness — seven pins (see the running-totals block for the count):**
`F-07` drives the two tone vocabularies (`mPctClass_` → `m-pct-*`,
`dashPctTone_` → good/warn/crit) over nine (value, target, band) triples and
asserts they AGREE, then the null-band and Transfer % branches and both
delegations to `mtAnswerBand_`; `F-08` renders every `standardSource` string,
the warn/muted split, both heroes' call sites, and bans `threshold || \d`
over the Metrics partial (H2-4's ban named `alertThreshold` and missed the
tooltip); `F-08/F-09 server` runs `cdrStandardProbe_` and `cdrHolidayProbe_`
in a vm through sheet / no-row / empty / unavailable / throw and pins the
reachable-only gate in `getStorageHealth` — cross-context objects are compared
by `JSON.stringify`, not `deepStrictEqual` (a vm context's `Object` is not the
harness's, so a shape-equal object fails the prototype check — the g116
class); `F-08/F-09 client` drives `cnHealthFindings_` through every source for
both findings and asserts an older payload raises neither; `F-35` executes
`getMetricsAmbient` in a vm with stubbed roster / cache / standard / CDR
reader and asserts the DATE it asks for — Monday asks Friday, a Friday holiday
steps to Thursday — the first behavioural pin on that function (H2-4's was
structural); `F-32` pins null from the formula, the team aggregate, both
heroes, the cell, the two averages and the editor smoke; `F-38` bans "US
holiday" / "Federal observance" in the two tc partials (comments stripped
first). H2-1 now expects null for nothing-to-divide; H2-4's Clock-card regex
follows the delegation; the stale "mid band floor stays 50" message in the #4
pin is replaced by the rule it now asserts.

**Bite-checks:** ten mutations, ten bites — incl. the two that matter most:
`mtAnswerBand_` null → 5 (the old card behaviour) and the `unavailable`
message rewritten to say "not set" (the g128 split).

**Fixtures (INV-185):** the three Metrics fixtures carry `standardSource:
'sheet'`; the Storage Health fixture's CDR row carries both probe shapes in the
all-clear state, so the System tab still reaches "Nothing needs attention" and
the passing-check count rises by two.

**Editor suite:** `test_cdrAnswerPct_isTheDashboardFormula` expects null for
`(0, 0)`; `/test-sync` found `test_teamBenchmark_subtractsPublishedExcludes`
expecting 85.7 where `cdrAnswerPct_` has rounded to a whole percent since H2
(run.js H2-2 expected 86 all along) — an editor test that was red as written
and had never run, because the integration tier has never run against the
deployed project (cycle 19 step 8). The pure harness now pins the editor
assertion's text too.

**Visual:** the `metrics` and `admin-system` scenarios were re-shot (0 missing,
0 overflow); the two WARN states of the new CDR findings are pinned but not on
camera — a `?fixture=` variant of `admin-system` is the follow-on.

## 2026-09-18 (later) — Batch 4 of the cycle-20 scan, and a bite that hit the wrong function

**Pure harness — five pins (see the running-totals block for the count):**
`F-20` pins the three `DIGEST_STALE_HOURS` windows, the heartbeat's PLACEMENT
(index arithmetic: missed-punch after the read and before the early return;
the digest's after `if (!report) return`), both digest stamps, then DRIVES
`sendAutomationHealthDigest` in a vm through a throwing and a clean report
(stamp / no heartbeat vs heartbeat + clear + no mail) and `automationProblems_`
with an untabled and a tabled stamp (each reported exactly once), and asserts
the client finding shows the stamp's `message`; `F-19` drives
`accrualEarnedByMonth_` on two 5-hour months (0.02 + 0.02 = 0.04 where the
once-rounded 10 h says 0.05), `accrualMonthRows_`'s split with emp/plan
carried, and round-trips a per-month credit note and a per-month zero note
through the unchanged builders to single-month keys; `F-46` drives
`creditMonthlyPtoAccruals` through both early returns with a stubbed lock,
flag and planner (stamp reason + window, error cleared, lock released,
`stampAutomationError_` a throwing stub so an accidental failure stamp fails
the pin); `F-21 / F-22` reads `cleanupTestData` for the MANAGER_EMAILS strip
form, both by-key sweeps on the right store, no provisioning, and sweeps
`Tests.js` for any surviving positional delete and every DeptRequests probe
row's `TEST_DR_` key; `F-49` is structural plus a fresh-deployment run APPENDED
to the calendar's behavioural pin (the by-name tab returns null, the
provisioner serves an empty tab, the calendar renders). Five existing pins
repointed; the F5 coupling pin, which read only the detail panel's
`DIGEST_LABELS`, made the miss visible when the first edit updated only
`CN_DIGEST_LABELS_`.

**Bite-checks:** twelve mutations, twelve bites — after one lesson. The
un-anchored F-49 mutation ("read the time-off tab by name again") matched a
two-line shape `getTeamCalendar` shares with an unrelated function 700 lines
earlier, changed THAT function, and `bite.sh` reported NO BITE — a true verdict
about the wrong code. A `git diff` showed it; anchoring the regex on
`getTeamCalendar`'s own `monthIso` filter made both F-49 pins bite. g116's
fourth direction; a `--fn` span guard for `bite.sh` is the follow-on.

**Fixtures (INV-185):** both Automation Health fixtures carry the three new
heartbeats fresh, so the all-clear System scenario still reaches "Nothing
needs attention".

**Editor suite:** four tests changed their tidy-up (by key through
`_cleanupRowsByPrefix`), none its assertions; `cleanupTestData` gained the
MANAGER_EMAILS strip and the DeptRequests + ClientErrors sweeps. Registrations
unchanged.

## 2026-09-18 (later still) — Batch 5 of the cycle-20 scan, and two harness lessons

**Pure harness — seven pins (see the running-totals block for the count):**
`F-16` drives the pure `qaRowIsMine_` through six shapes (id wins, a
non-matching id is refused even under my own name, a legacy row under a unique
name, a legacy row under a SHARED name, unattributed, no caller name) and
`qaRosterIdsForName_` over a roster carrying a duplicate and an offboarded row;
`F-10` drives `applyTagTransformAcrossReps_` in a vm whose `getCallNotesSheet_`
THROWS for one rep of three, so the skip list is measured rather than read;
`F-11` checks the probe's fallback + recommendation, that no server comment
still says "PHI-free", the storage map, both fixtures, and drives
`cnHealthFindings_` to confirm the unset store is a WARNING (not the
no-fallback ok); `F-17` bans the `onclick` literal, pins both `data-*` forms
and the single delegated listener, and asserts the `esc()` round trip on a name
carrying both quote kinds; `F-24` pins the refusal BEFORE the mismatch check
(by index), that the conditional gate is gone, both `warning` returns and the
client copy; `F-23` drives six eligibility values; `F-27` compares the three
server banks and the notes pair against the client's BY VALUE, then drives the
server's PPD and PMD/PAP walks (first header, an answered question, the
indent-derived secondary 31a, an unanswered blank, the notes tail, 49
non-header rows, numeric vs string keys, the 1-based secondary rows) and
asserts no preview or send path reads `payload.rows`.

**Two lessons, both about the harness rather than the code.** (1) Arrays
evaluated in two vm realms are never `deepStrictEqual` — the prototypes differ
— so the F-27 bank mirror compares `JSON.parse(JSON.stringify(...))` on both
sides; the same rule the R-reconcile pin learned about `months.join(',')`
(g116). (2) The GATE-SHAPE pin follows the FIRST `return helper_(` inside an
endpoint as a DELEGATING wrapper; F-27's first draft put a `return` inside a
`.map()` callback in `intakeSendPPD` and the pin resolved the callback's
helper as the delegate and failed on it. Hoisting the callback's result into a
local fixed it, and the pin's regex would be better anchored on a top-level
return.

**Bite-checks:** twelve mutations, twelve bites — including the three that
matter most for a PHI-adjacent boundary (an id that is not mine falling
through to the name; a legacy row ignoring name uniqueness; an ambiguous name
resolving to the first roster row) and the server bank drifting by one word.

**Fixtures (INV-185):** both Storage Health fixtures and the deploy-readiness
fixture carry the Dept Requests row; the default Admin System shot gains a
fourth "Needs attention" item (the unset store), which is the finding, and the
all-clear fixture stays clear. `admin-system` and `qa` re-shot: 0 missing, 0
overflow.

## 2026-09-18 (last) — Batch 6 of the cycle-20 scan, and the shot that caught what the pins could not

**Pure harness — eight pins (see the running-totals block for the count):** the
one worth describing is `F-14`'s, which is a BUDGET rather than a match: it
counts `location.reload()` across `script_core` (exactly two, both inside
`reloadApp_`'s documented fallbacks) and asserts ZERO across eight view
partials, so a new call site is red the day it lands. `F-40/F-30` sweeps six
overlays for four properties each (opens through `ensureOverlay`, closes
through `closeOverlay`, no bare `classList` open, no bare `classList` close)
plus the `hover-mode` carry. `F-12` is behavioural: it drives
`cnRenderAdminAugmentHtml_` with the admin's OWN counts present and asserts
they reach no cell, then walks the complete / partial / unreadable / null /
real-zero states. `F-29` is a regex SWEEP for any `<input>` carrying two
`aria-label` attributes rather than a check of the one that was wrong. `F-43`
pins the ABSENCE of `aria-modal` — the drawer does not trap focus, and a pin
that only demanded a role would have invited the lie. `F-36` pins ORDER (the
link is in the DOM before the blockable call) and `F-42`/`F-28` are
straightforward attribute and copy pins. One existing pin repointed: the D1
modal-ordering pin followed `classList.remove('open')`, which no longer exists
in that path, and `indexOf` returning −1 made the comparison silently false —
it follows `closeOverlay` now.

**The lesson of the batch is that the VISUAL matrix caught what eight pins
could not.** Every pin passed and `admin-light-wide` photographed the new KPI
strip's first cell as an em dash: the server has always returned
`getCallNotesTagTaxonomy.totalNotes`, and the visual fixture had never carried
it, so the cell rendered its honest "absent" branch. Nothing in the pure
harness could see it — the pin drove the function with a fixture of its own —
and nothing in the fixture was WRONG in a way a shape check would catch; it was
simply less than the server returns. INV-185's rule ("a fixture mirrors the
real contract") is now pinned for this field too. It is the third time a shoot
has found a fixture gap that a pin could not, and the second where the gap
rendered as a plausible-looking state rather than a crash.

**Bite-checks:** thirteen mutations, thirteen bites, anchored per the g116
fourth-direction rule (each names something only the pinned code contains).
Two are worth keeping: reverting the `hover-mode` carry (the trap g134
describes), and adding `aria-modal` to the drawer (the honesty assertion — a
pin that only checked for a role would have gone green).

**Companion harness:** `a11y-names.mjs` re-run over all twelve surfaces
including the three public forms — `unnamed 0` everywhere, with the shortcuts
close button and the five accordion toggles newly in scope. The `admin`,
`clock` and `reference` scenario groups were re-shot: 0 missing, 0 overflow.

## 2026-09-18 (final) — Batch 7 of the cycle-20 scan: the batch about the pins themselves

The last batch in the scan's plan, and the only one whose subject was the test
layer. Three pins were RETIRED and replaced rather than supplemented, three
bite-checks reported NO BITE and each was a different kind of problem, and two
fixtures turned out to have been photographing defects for weeks.

**Three structural pins became drives, and the originals were deleted (F-52).**
Each had been named for a behaviour and asserted a source shape, and each stayed
green under a mutation that broke the thing its name promised.

- `archiveSheetRowsOlderThan_` runs against a fake source sheet and a fake
  archive sheet. The bound really stops the scan; a second run drains the NEXT
  batch rather than re-appending the one before it (the monotonic-drain property
  the bound exists for); an unbounded run takes every eligible row and only
  those; a slack bound is not a truncation; a tab with nothing eligible appends
  nothing and flushes nothing. The fake archive REFUSES a zero-row `setValues`,
  because Sheets does — see the bite-check note below.
- `getDepartmentEmails_` and `saveDepartmentEmails` run against a fake
  PropertiesService. An array, a number, a blank, a bare name and a
  whitespace-only key are each dropped entry-wise; an all-junk map falls back
  whole rather than to `{}`; names and emails are trimmed; and not one refusal
  on the write path reaches the property.
- `clientBuildHash_` runs against a fake HtmlService plus a fake CacheService
  that hands back SIGNED bytes, as Apps Script does. The hash moves when a
  partial's bytes move, moves when index.html moves, is stable when nothing
  does, and a lost partial is a different build. A warm cache is served and not
  re-put, and a planted cache value wins — so the read is real rather than
  decorative.

The fourth pin, the width-cap one, stayed structural and now says why: it is an
ABSENCE assertion with no function to call, and it cannot see a cap arrive by
another route, which is how the cap arrived the first time. It asserts the
measured visual scenarios that carry the real claim still exist, so nobody
deletes the measurement and leaves the grep behind.

**Three NO BITEs, three different lessons.** The bite-checker was right every
time; what it was right ABOUT differed.

1. Deleting the mover's `if (!toMoveRows.length) return 0;` guard reported NO
   BITE because the fake archive accepted a zero-row range that real Sheets
   refuses. A fixture kinder than production let a mover that appends an empty
   block read as correct here while it would throw on the first nightly run with
   nothing eligible. The fake asserts the range has at least one row now.
2. Collapsing every missing-partial marker to one constant reported NO BITE
   because the assertion varied the FILENAME inside index.html to produce its
   two cases — so the digest input differed whatever the marker did. Holding
   index.html fixed and removing the partials from the fixture instead isolated
   it.
3. After that isolation, the same mutation STILL reported NO BITE, and the third
   reading was the right one: the claim is not observable. The markers sit at
   different positions in the concatenation, so two broken builds digest
   differently even with every marker collapsed. Naming the lost file is a
   property of the log string, not of the fingerprint. The assertion was
   DELETED with the reasoning left in place rather than dressed up into
   something that looks like a check. This is g116's fifth direction and the
   substance of g138.

A fourth NO BITE was not a problem at all: rewriting the client's
`Math.floor((daysDiff + 13) / 14)` as `Math.ceil(daysDiff / 14)` is an
equivalent expression for every integer, verified over the range rather than
assumed, and the follow-up mutation with a genuinely different index bit.

**Two fixtures had been photographing defects.** `test/visual/mock.js`'s
`recentHours` could not produce a null day, so no screenshot could ever show the
sparkline's third state; it ships one now. Worse, the Spanish stats fixture said
`pending: 3` directly above a pending list of four cards, and every Spanish
screenshot for a month showed the two disagreeing with nobody reading it as a
bug. It agrees with itself now, and a pin requires it to: the stats count must
equal the number of cards the list fixture renders. Both are INV-185 — the
fixture has to be able to produce the state the pin claims, and it has to
satisfy the arithmetic a reader would do by eye.

**Two derived walks replaced hand lists.** The gate-tier check walks every
server function and compares the doc comment ENDING immediately above the
declaration against the refusal literal in the body — the first version took
the nearest comment behind the declaration, which resolves to the previous
function's and reports a phantom. The gate counts re-derive all three families
independently of `counts.mjs` and require the generated block to agree with both
derivations. Together they found ten mislabelled endpoints the scan finding had
never named.

**The rest of the batch's pins.** The linter's advanced-service derivation is
driven over manifests the repo does not have; the CDR cache-bypass boolean is
evaluated under three override states and `cdrRosterHash_` is driven to show one
extra name really is a different key; `cdrQueueInventory_` is driven end to end
against a fake sheet for three window shapes; `spanishVmFold_` is driven for the
unconfigured fold, suppression, resolution and the already-seen skip; and the
timesheet mirror is driven on BOTH sides over 70 consecutive days spanning three
period boundaries.

## 2026-09-18 (after the merge) — the first full editor run, and the tool that was lying about it

The operator ran `runAllTestsPartA` and `runAllTestsPartB` against the deployed
project. Part A was clean. Part B reported one failure out of 122, and the
expected-registration line matched, so the suite itself was intact.

**The failure was real and the production code was not at fault.**
`accrualReconcile_topsUpLateData` expected one rep topped up and got zero. The
reconcile compares a month's hours now against what the ledger says was already
paid for, and `readAccrualLedger_` keeps the HIGHEST hours per (employee,
month). `test_previewPtoAccrual_predictsTheCredit` runs earlier in Part B,
credits the same test employee for the same month off an eight-hour day, and
clears only the Timesheet in its `finally`. The AuditLog is append-only and
`cleanupTestData` sweeps it at the end of the suite, so the reconcile test wrote
its own zero-hour row into a ledger that already held the sibling's eight, and
the delta came out zero.

The asymmetry worth remembering: the same test's other assertions read
`_findLatestAuditNote`, which takes the most recent row and therefore saw this
test's own work. Only the ledger takes the maximum. A test can be reading its
own output in one assertion and a sibling's in the next, and nothing about the
failure message says which.

The fix is `_clearTestState(_TEST_INDIA_ID)` before the test reads any baseline,
which is precisely what that helper's own comment says it is for. The
alternative considered was moving the test onto the Philippines test employee;
clearing won because it survives reordering and any future third accrual test.
The pay-cycle difference between the two test identities turned out to be
irrelevant — the accrual path never reads pay cycle. A new pin requires any test
asserting on `toppedUp` / `shortfalls` / `topUpDays` to clear its rep before the
first credit.

**The bite-checker was wrong twice about that fix, in the same way, and it is
now the tool's problem rather than the reader's.** The first two bite attempts
both reported NO BITE. Both had landed: the mutation
`_clearTestState(_TEST_INDIA_ID);` matched the first of TWENTY-FOUR identical
call sites and edited `test_getTodayPunches_sortsOutOfOrderBackfill`, a true
verdict about code that was never under test. That is g116's fourth direction,
and it had already fired once in Batch 4 on `getTeamCalendar`. Two instances in
two sessions is a tooling defect, not a discipline problem.

`scripts/bite.sh` now takes `--fn <function>`. It resolves that function's span
by brace-matching from its declaration, applies the mutation inside it, and
splices the result back; a name that is missing, ambiguous or malformed is
refused rather than guessed. And on a NO BITE it prints the real diff before
restoring the file, because the file is gone a moment later and checking by hand
is then too late. On the case that fired, the printed hunk header names
`test_getTodayPunches_sortsOutOfOrderBackfill` outright, which is the whole
diagnosis in one line.

Six branches were verified by direct execution rather than by a pin, because
bash reads `bite.sh` as it runs and it cannot bite itself: the scoped hit, a
missing name, an ambiguous name, a malformed name, the unscoped fallback, and
the diff output. The pin assertion added to `F1-followon` is structural and says
so, in the posture Batch 7 set for the width-cap pin.

**What this run is really evidence of.** The failing test was written on
2026-09-15, reasoned about carefully, and never executed until three days later.
The integration tier had never run against the deployed project, which is the
same gap that let F-01's red pin count as green. One run, one real find, and the
find was in the tests rather than the product. That is the outcome a first run
should have.

---

## 2026-09-18 — batch R, the Reference two-panel restructure

**Five pure pins (R-1..R-5) and six DOM pins** — the three-price drive, the
degraded path, item-alone, the band, the labels, and R-6. Two existing pins
(ELIG client, OOP-A DOM) were rewritten for the merged panel rather than added
to. Every new pin bite-checked; the two NO BITEs are the point of this entry.

**R-1 derives its field list rather than listing it.** It reads `oopRowObj_`'s
own `const out = {…}` literal and requires each field to appear as `o.<field>`
in `checkOopEligibility`. A hand-written list would have been a second copy of
the contract that drifts the first time a column is added — which is the exact
failure the pin exists to prevent. It carries a `fields.length >= 5` sanity
assert, because a derivation that matches nothing makes every assertion below
it vacuously true (g116).

**NO BITE #1 — a structural pin cannot see a truncated loop.** R-2 is named for
the one-renderer rule and asserts `m.prices` is read and labelled past one
entry. Truncating the map to `[prices[0]]` — the literal defect the batch
exists to fix — left both regexes green. The R DOM eligibility pin goes red on
that mutation, so the net is real, but R-2 now carries a NOTE saying which half
it holds. The general shape: a regex over source can pin that the right DATA is
reached and not that all of it is USED. g138 said a pin whose name promises a
behaviour must drive it; this is the narrower corollary — when a structural pin
and a behavioural pin split a claim, the structural one should say where its
half ends, or the next reader assumes it covers more than it does.

**NO BITE #2 — a guard nothing drives cannot bite.** Removing the item guard
from `oopLookupInput_`'s FAILURE handler changed nothing, while the identical
removal on the success branch bit immediately. The cause was not the pin: the
DOM fixture returned a structured `{error}` for every eligibility call, so the
thrown-RPC channel had no coverage at all. `run.clearResponder` +
`run.flushFailure` now drive it, and the guard bites. Two guards need two
pieces of evidence, and a NO BITE that is confined to one of a pair of
symmetric branches is a coverage report, not a pin report.

**R-6 found its own defect, which is the argument for writing it.** It drives
`kbRenderLanding_` with every manager block seeded — deliberately including the
partial-read branches (`items` present AND a count source unavailable) that a
happy-path fixture never enters — and requires every direct child of `.kb-land`
to be a `.kb-land-sec` or the `.kb-lookups` band. It went red on first run: the
review-due partial-read warning was emitted after its section closed, so it had
always been a direct child of the landing. It rendered correctly for months
only because `.kb-land` and `.kb-land-sec` were both 760px — widening the
landing for the band separated the two measures and would have rendered that
one warning at full band width. Nothing could have caught it before, because
until the band there was no observable difference between being inside the
section and merely sharing its width.

**g65 fired a fifth time, on a hand-rolled bite.** `scripts/bite.sh` refuses a
dirty file precisely because it ends in `git checkout`. A one-off shell helper
written inline for the DOM harness (which `bite.sh` does not drive) had no such
guard, and its restore discarded the uncommitted R-6 fix; the next run's red
was read as a bite before the cause was traced. The fix is procedural and
already in the tool for the pure harness: commit first, then bite. Worth
extending `bite.sh` to run the DOM harness so there is no reason to hand-roll
one — noted, not done.

---

## 2026-09-18 — batch S, the seams round (F1–F5)

**Five pins added or rewritten, eleven bite-checks, all BITE.** No `web-app/`
file changed: this batch is entirely test surface.

**The two-sided net shape, and the derivation that must NOT be built.** F1's
obvious fix was to derive the guarded coerced-column set from the code —
"whatever columns a recovery helper is applied to". That is self-defeating:
delete the last `cnDateLocalString_(row[CN.DATE_LOCAL])` call and the column
leaves the derived set at the same moment the raw read appears, so the net goes
quiet exactly when the defect lands. The shape that works is the one the CN
boundary already used: an EXPLICIT list (which keeps a column guarded whatever
the code does) plus a DERIVED assertion running the other way (every column a
recovery helper touches must be in that list). The list was hoisted to one
place both scans read, so the two can no longer drift apart from each other
either. Bite-checked four ways, including the one that proves the property:
shrinking the list fails the derived half rather than silently narrowing cover.

**`serverCallersOf()` (harness.js), and why it is applied to exactly one pin.**
It derives the set of server declarations calling a marker, for the
enumerated-reader pins whose lists mean "every caller". It is deliberately not
retrofitted: some of those pins BAN their marker, and some guard a narrow set
on purpose, so a blind sweep over all of them over-reports. Measured — a naive
completeness assert flagged thirteen contracts and most were false. The one pin
that needed it (H-1, coaching's parser boundary) was the one with no
global-scan sibling.

**An exemption written as a fact, not a convenience.** H-1 bans
`parseTimestampMs_` in coaching consumers, and `automationDetectorChecks_`
calls it — because it is the runtime self-check that drives BOTH parsers to
prove each still works. Listing it would fail the ban; dropping it from the
derivation silently would hide a real consumer if it ever became one. It is
named in an `EXEMPT` array with the reason beside it, so both facts stay visible.

**Two audit corrections, both the same direction.** The audit that produced
these findings over-reported twice, and the implementation block carries both.
F2 was one real gap of six, not six: five lists were correct as written and
readable as correct because someone had written down what each was for (see
g116's sixth direction). F5's count of entries carrying no `Verify:`
clause was nearly double the real one — most of the difference names its
verification as "Pinned by …", a named tripwire, or a `test_` function, which a
`Verify:`-only scan cannot see. That correction improved the outcome: no
backfill was needed, and the ratchet floor went to INV-139 rather than the
planned INV-213, covering close to three times the span. The three clauses the
plan budgeted for were already written, in the other phrasing.

**The ratchet accepts the phrasings already in use.** Requiring the literal
`Verify:` would have forced a rewrite of 74 entries that already say where
their proof lives — churn, not rigour. Deliberately-vacant numbers
(INV-163/164, claimed by a reflection whose proposals were lost and left
unreused so the metrics note stays traceable) are exempt by shape, not by name.

## T1–T5, the between-cycles Reference round (2026-09-21)

**`scripts/bite.sh --dom`.** Bite-checking a DOM pin used to mean hand-rolling
the mutate → run → `git checkout` loop in a shell one-liner. The one time that
was done, the hand-rolled version had no dirty-file guard and discarded an
uncommitted fix — g65's FIFTH firing, logged then as a follow-on rather than
fixed. `--dom` picks the harness; every guard the tool already had (dirty file,
double quotes in the mutation, the no-op check, `--fn` scoping, the diff on a
NO BITE, the herestring instead of a pipe) now covers both, and the verdict
names which harness ran so a NO BITE cannot be read against the wrong one.
Twenty-one of this round's thirty-two bite-checks were DOM ones.

**Two jsdom limits these pins had to state around, rather than assert through.**
Both matter because the alternative is a pin that asserts the harness:

- **Inline `onclick` attributes are not evaluated.** `el.click()` does not run
  them, so a pin cannot open the term popover by clicking its button. The pins
  assert the wiring (`getAttribute('onclick')`) and then drive the handler
  directly — two assertions where one would have looked sufficient and proved
  nothing. The T4 keyboard pin does the same for Enter: it spies on the primary
  control's `click`, and says in the comment that what the disclosure DOES when
  clicked is the T2 pins' business.
- **`navigator.clipboard` is read-only.** Stubbing it needs
  `Object.defineProperty(..., { configurable: true, writable: true })`; a plain
  assignment throws.

**Three NO BITEs in T4, and every one was a real gap.** The pattern in all
three is the same and worth naming: *the pin READ the source where it should
have DRIVEN the function.*

1. `eligVerdictsAgree_` — the pin asserted the source mentions `.why`, so a
   mutation making the why-comparison compare verdicts sailed through. No
   fixture anywhere had two verdicts matching on verdict and `near` but
   differing in REASON, which is a real case (insurance yes because the address
   is inside the radius, out of pocket yes because the state limit does not
   apply) and collapsing it would print one reason as covering both.
2. The scalar price fallback — same shape. Asserting `m.price` appears in the
   source left a mutation that made the branch unreachable green, because
   nothing ever put a scalar-only payload through it. That payload is what an
   older deployment answers a newer client with, i.e. what every already-open
   tab gets during a New Version deploy.
3. `oopPriceHtml_`'s `idx == null` guard could not be made to fail at all — its
   one caller always passes an index. Dead defensive code, DELETED rather than
   dressed up (g138), with the refusal path that already covered it left to do
   the job.

**A NO BITE in T3 that was NOT a gap, and what was done about it anyway.** The
client's `certain` guard in `oopPayorRulesFor_` could not be made to fail,
because `hcpcsParse_` structurally cannot emit tokens without certainty. That
made it untested defence — unreachable defence is not the same as safe
defence — so the pin now hands the client a payload the server *cannot*
produce (`certain: false` WITH matching tokens) and asserts it still refuses.

**The hand-list that was wrong before it was written.** T5's survey of copy
call sites said five, from a note made one batch earlier; a grep found SEVEN.
So the T5 pin sweeps every partial for `navigator.clipboard` /
`execCommand('copy')` and exempts by NAME with the reason beside each, rather
than listing the callers. This is g116's sixth direction turning up in the same
session that documented it.

**Fixtures that carry one of each.** The ELIG DOM fixture already held one
disagreeing verdict pair among three agreeing ones, which is why T4's collapse
could be pinned on both branches without inventing data. The T3 payor fixture
was built the same way on purpose: one code that names an item, one the pricing
tab lacks, one two rows carry, the shorthand, and a column that is not a code —
every branch of `insCodeItemHtml_` in one result, so a pin over it is never
accidentally exercising only the easy one.

**What the numbers could not see, three times.** Every visual scenario in this
round reported 0px overflow and no console errors while showing something
wrong: the payor cross-reference squeezing a long payor name's rule into a
twice-wrapped column; the manual-copy failover's close button stacked below its
title because `.modal-head` had no CSS rule at all; and that failover's field
scrolled to its END, so the rep saw the tail of a price line instead of the
price. All three were found by READING the shot.

## T6 — the unstyled-class ratchet (2026-09-21)

**The pin passed its first run while checking almost nothing, and a bite-check
is the only reason anyone knows.** The hook derivation counted any plain quoted
word as a selector — correct for `classList.add('foo')`, and catastrophic in an
app that builds its markup in JS, where every `class="a b"` is itself a quoted
string. ~3,500 tokens were harvested as "hooks", i.e. nearly every class in the
app. `.mono` — fifteen elements with no rule — went straight through.

**The non-vacuity check passed BECAUSE of the bug.** It asked whether `modal`
was a hook. It was, for entirely the wrong reason. That is g116's first
direction inside a pin written three batches after that gotcha was last
extended, and it is worth stating plainly: *a non-vacuity check that the defect
also satisfies is not a non-vacuity check.*

The replacement DRIVES the extractor over a synthetic snippet whose only
content is a class attribute, and asserts nothing is harvested from it. Plus a
band check — more hooks than defined classes means over-capture has returned.

**Numbers from the measurement, because the plan had guessed them wrong.**
1,871 classes defined, 1,645 literal tokens used, 118 used-but-never-defined.
Two derivations take that to 33. I had told the operator a naive sweep "would
over-report badly"; it does not, and the claim was retracted.

**Three of the candidates are correct as-is, and a sweep that called them
defects would have you adding empty rules.** `.mh-emp` is the left default
beside a centred `.mh-num` and a right-aligned `.mh-cov`; `.qa-det-right` is
the plain column beside a sticky `.qa-det-left`; `.cn-ob-chip` is ALREADY
muted, so `.is-mut` is the default that `.is-ok` and `.is-warn` override. The
shape recurs: **the default member of a styled set needs its class precisely to
be what the others are distinguished from.**

**Known limits, both erring permissive** — the safe direction for a ratchet, and
recorded so the next reader does not mistake them for coverage: an EMPTY rule
satisfies the pin (deleting a rule's declarations does not bite; renaming its
selector does), and a class defined only as a descendant (`.kb-ins-cell .v`)
counts as globally defined.

## T7–T9 — the eligibility rules and the operator's answers (2026-09-22)

**Two NO BITEs, both real, both mine.** Each was a claim the code did not make.
- A comment said the any-warehouse test ran *first* to stop a name match
  "silently narrowing a broad rule". Mutating the order left the pin green —
  because the returns key off the flag, so order never mattered (g138). The
  comment was rewritten to say what is true, and chasing it found the real
  defect underneath: the warehouse-name match was a bare SUBSTRING, so a site
  called `Ware` matched inside the word "warehouse".
- The T8 panel pin called the RENDERER with an error and asserted the markup.
  Deleting the LOADER's failure branch left it green: it proved the renderer can
  draw an error, not that a failed read produces one. It now makes the RPC throw
  (a responder that throws routes to the failure handler in `boot.js`) and
  drives the real path.

**A fixture the server can no longer produce tests nothing.** T9 made
`hcpcsParse_` read `K0821/23/16`. Three pure pins and two DOM fixtures had used
exactly that string as their canonical UNCERTAIN code — so after T9 they stubbed
a payload the server would never send. Each now uses a range (`K0800-K0803`),
which the server still refuses, so the refusal path is still driven. Category A
(the rule changed deliberately); no assertion was weakened.

**Driving the new engine before pinning it paid for itself.** A scratch vm
harness over the real `oopEligibilityParse_` / `oopEligibilityCheck_` showed the
operator's `100 miles of any warehouse` reading `unknown` under the old grammar
BEFORE T7b was built — which is how the advice to write `…of Dallas warehouse,
or listed cities` for scooters was caught as wrong for the operator's actual
rule. A scratch harness needs the constants the real one supplies
(`OOP_ELIG_NEAR_BAND`); a ReferenceError there is the harness, not the code.

**`--force-with-lease` refused a push as "stale info" after a merge** — the
remote branch had been deleted on merge and the local tracking ref still named
its merged head. `git fetch --prune`, confirm the remote ref is gone and that
nothing on it was unmerged, then push without force.

## Cycle 22 — Batch 1, S2, Batch 2 and the follow-ons (2026-09-23)

Four blocks (`.cycle/blocks/22-{B1,S2,B2,FO}-broad-implement.md`) carry the
per-finding detail. What each added to each harness, by delta:

- **Batch 1:** the PUBLIC-GATE pins (a directory scan of every pushed `.js`,
  the owner predicate driven, `runSingleTest`'s name guard) and the S3/S4/S9
  pins. The Tests.js gate is a FIRST-STATEMENT `_assertSuiteCaller_()` in every
  non-pure public function (337 tests plus 18 helpers), chosen over renaming
  337 functions and every doc that cites them.
- **S2:** the SHEET-SAFE lint rule (`npm run lint:server`) and the S2 pins; 183
  write sites wrapped by an AST pass, not by hand. A hand tokenizer misread
  regex literals, and the first AST script matched `Object.prototype` method
  names through a bare `WRAP[name]` lookup. Both were reverted before anything
  shipped.
- **Batch 2:** Node +4 (T1, T3, T2, T6, C1, C5), DOM +1, editor +1
  (`managerSaveDay_openBreakRoundTrips`), plus the resume editor test
  rewritten. Two OLD pins had encoded the defect as correct: the A3 pin's E2
  case (an open break read as a double punch) and the resume editor test (it
  asserted the INCOMPLETE day). Both were rewritten to the right reading
  (Category A: the rule changed deliberately).
- **Follow-ons:** Node +10 (F1–F5), DOM +1 (F5), editor +1
  (`managerSaveDay_strayBreakRefused`) and one omnibus admin-gate entry. The
  F1 ratchet found nine live-tab positional deletes where the plan named four.
- **Batch 3:** Node +1 (the C3 cap mirror, which reads the server literal),
  DOM +9 (I1, C4, K6 + K2, C3, C6, C10, C11, D6, D7), and three pins updated
  to the new shapes (the amend order pin, CMP-4's close toast, R3 #5's
  flush-on-close). Every fix was driven in jsdom against the real partial.
  One NO BITE: D6's first pin set `ED_STATE.mgrFresh` by hand, so deleting the
  flag from the submit left it green. It now issues through `edSubmitIssue_`
  with a stubbed `uiConfirm` (g138). C10's first draft ordered confirms by
  `Date.now()`, which a confirm and a poll can share; a monotonic counter
  replaced it before any pin could flake on it.
- **Batch 4:** Node +8 (M4, M1, the M2/M8 endpoint, M3, M7, M9, D1, the D2
  client), 5 updated. The `dashboardPeriodRange_` pin had asserted the
  calendar-day defect as correct (Category A: the rule changed deliberately),
  and the prior-window, cache-key, median and empty-analytics pins moved to the
  new shapes. Two driven harnesses are new: `m3CdrCtx_` (both DQE readers over a
  stubbed sheet, the H3-3 shape) and `d1ParseDateStub_` (an Intl-backed
  `Utilities.parseDate`, so the coaching tz read is driven rather than
  asserted). The visual mock's `getTeamMetrics` became a function of the range
  (X3), and the dashboard fixture began shipping `periodKey`, so the run-rate
  line is photographed for the first time. 16 bite-checks, all BITE.
- **Batch 5:** Node +13 (K1, K3, K4, K5 server + client, K7, K9, K10, K11,
  K12, K13, X1 ×2), 5 updated (the ELIG sandbox loads the new helpers, T7-3's
  flag check follows `oopRadiusClause_`, the two tone sandboxes load `INS_IS`,
  R3 #6's cap note, R-5's input filter); DOM 2 updated (the ELIG DOM pin now
  drives K5's Enter confirm; the OOP-B quote fixture carries its code). New
  harness pieces: `x1ClientRpcNames_` (a paren-balanced walk over every
  `google.script.run` chain) and `x1MockWindow_` (the real mock in a vm, so the
  net drives the dispatcher rather than reading fixture keys). One vacuous
  check caught: K12's doc regex never matched the sentence it banned (g116,
  the eighth direction). 19 bite-checks, all BITE.
- **Batch 6:** Node +11 (A1 ×3 — the window cases, the ledger + merge, the
  "cannot confirm" caption; A2 — the server's list driven into the client
  findings, with the fixture required to fire every kind DERIVED from the
  server source; C2, A3, S7, A4, A5, A6, A8, each driven), 1 updated (the
  open-punch pin's `automationProblems_` regex takes the new `opts` argument).
  Visual +1 scenario (`admin-tags-fail-light-mobile`); the populated
  `getAutomationHealth` fixture now carries one open-punch item and a
  TRUNCATED audit window, so the Admin scenarios photograph the new paths.
  14 bite-checks, all BITE.
- **Batch 7:** Node +11 (T4 nearest lunch; T5 half-day kinds + the state
  endpoint + the ticker; T7 the range server + preview; T8 the reminder
  holiday; T9 the client invalidation wiring across five partials; T10 the
  void / release / revoke busts incl. the everyone bust; T11 one training
  today; D3 resume + walk outside the lock; D5 the ranged chunk read; M10 the
  transfer span + cache; M5 per-message voicemail resolution). 6 pins updated
  for deliberate rule changes. Fixture: `halfDayOff`. 23 bite-checks, all BITE
  (one first aimed at a pin that does not assert the line, re-aimed).
- **Batch 8:** Node +12 (I2 word-level seat read + the client twin grid; I3
  first number; I4 named failed tabs; I5 three-state Yes/No; I6 solid-by-code;
  I8 0-based secondary rows; C7 tokens after the PDFs + void; C8 clear-reply;
  C9 quotes survive a template; I7 the retention floor; S5 unshare on
  re-attribution; D8/D4/D9). 4 pins corrected that asserted the defect (F9 seat
  row, F-27 `isSecondary`) or an old shape. 20 bite-checks, all BITE.
- **Follow-ups:** Node +11 net (the T5 pin rewritten as two DRIVEN pins —
  `getPunctualityReport` over fake tabs incl. the not-over-yet day, and the
  client strip / outliers; FU-B6a–e, FU-B7a–c, FU-B8a–b). Updated: A2's
  `punchDayAdd_` call count (7 → 8), the A1 caption pin, C7 (void audits), the
  voicemail pill wiring, three sandboxes that load `automationJobProblems_`.
  Fixtures: `halfDayMinHours`, a met and a short half day on the punctuality
  reps, `vmPending: 2` with the stats counting both, `auditWindow.startMs`, the
  `triggerOwner` detector. 21 bite-checks, all BITE.
- **Batch 9:** Node +9 (U1, U3, U4 via BCN-1/1b, U5, U6, A7, A9, M11 and a
  DERIVED overlay net). The net finds every static overlay id in the markup
  and checks every file for a direct or variable-bound `classList` open/close
  against it; the F-40 hand list had missed `cn-export-overlay`. BCN-1 and
  BCN-1b were rewritten for the removed cache (Category A), and the
  business-hours copy pin moved to "company holidays". 13 bite-checks, all
  BITE (one malformed M11 mutation re-run).
- **Deferred findings (S6, S8, S10, M6, C12):** Node +5, and two assertions
  added to the editor suite's existing quiz test (no new registration). The
  `drSlaForToDept_` and N2 `drDeptStats_` pins moved from hours to working
  days (Category A). Fixtures: `slaDays` on the tracker items and stats, and
  `defaultDays` on the admin SLA view. 11 bite-checks, all BITE. The sandboxes
  for the S10/C12 client pins needed an `esc` stub; a `var(--text-xs, 12px)`
  fallback was caught by the g57 pin and removed.

**Two NO BITEs, both acted on (g138).** T2's first wiring pin asserted the
refusal message existed, and an `if (false)` beside it stayed green. The pin
now asserts the throw is guarded by `drift.length`. T6 carried a
`li.length >= 1` guard no input could reach, and the guard was deleted rather
than pinned.

**The fake is the pin (C1, C5, F4).** A grid-growth pin over a fake sheet
whose `getRange` never throws proves nothing. Each of these fakes is a real
small GRID that throws past its edge the way Sheets does ("outside the
dimensions"), or that refuses the final delete of every non-frozen row. Only
against that grid does a missing `insertRowsAfter` fail.

**`scripts/bite.sh` refuses a mutation containing a double quote** (it is
passed through the shell); spell quotes as `chr(34)` / `chr(39)`. A refused
mutation prints the usage line, not NO BITE, so read the verdict line, not
the exit code.

**`counts.mjs --block` refuses while the harness is red**, which is right,
because a red tree has no honest counts. Mid-batch, update the one row by hand
and let `--check` confirm it once the tree is green.

## 22post — the operator's testing notes, Batches A–C (2026-09-28)

Three blocks (`.cycle/blocks/22post-{A,B,C}-broad-implement.md`) carry the
per-change detail. By delta:

- **Batch A:** Node +4, DOM +2, visual +3 scenarios (`deptreq-light-compact`,
  `deptreq-dark-wide`, `cn-scratchpad-dark-wide`). Updated for deliberate
  changes: the L-1 validator base carries a close reason, the DR dept-filter
  pin reads the `drListView_` pipeline, the cache-key pin reads `dept_req_v2`,
  and two repaint pins read the split manager renderers. 19 bite-checks; two
  NO BITEs acted on (g138): the A-1 server pin asserted only that the
  validator CALLED the helper, and the client pin only the guard's text order.
  Both now drive `validateEmailSelections_` / `cnComposerGoToPreview_`.
- **Batch B:** Node +3, DOM +1, visual +1 (`cn-scratchpad-light-compact`).
  The two Scratchpad sanitizers are held to ONE case table
  (`SCRATCH_SANITIZE_CASES` in run.js; the same rows in the DOM pin). Four
  pins moved because the Scratchpad left the overlay lifecycle (R3 #5, F-02
  DOM, C6, A-2a DOM). 11 bite-checks, all BITE. The shot caught what no pin
  could: the purple swatch rendered orange and amber brown (the wrong tokens).
- **Batch C:** Node +4; the editor presence test now asserts a gesture-time
  stamp (no new registration). D-N10 and B8 moved to the new shapes. 11
  bite-checks, all BITE after one fix: a leaked fifth key on the peer view
  first read NO BITE against D-N10, whose INV-24 row-key reader split the row
  literal per LINE, so two keys on one line read as one. It splits on commas
  too now (g116, the ninth direction). The new C-3 pin had caught it.

## 22post — Batches D and E (2026-09-28)

- **Batch D:** Node +5, DOM +1; one editor test extended (the member-resolve
  test now reopens what it resolved — no new registration). Driven over a fake
  sheet: the reply scan (only open + threaded + recent rows read, a reply before
  a reopen ignored, idempotent on a second pass) and the reopen. The send path
  is driven over fake MailApp / GmailApp services, so the draft-send, the
  Reply-To merge and the option stripping are behaviour, not text. Updated for
  the deliberate change: OPS-4, N3-DR, C-N6, the cache-key pin (v3), F18 (a
  fourth capped list) and T6. One of my own grid cases failed first — a question
  without a "?" would have resolved — and the question-line rule was added
  (g159). 25 bite-checks, all BITE.
- **Batch E:** Node +3, DOM +2, visual +3 (`dash-customize-light-wide`,
  `dash-customize-dark-mobile`, `dash-custom-layout-light-wide`). The client
  widget ids are pinned equal to the server's `DASH_WIDGET_IDS`. PR6-2 and the
  PR6 DOM pin moved to the widget frame (Needs you leads the BASE layout). 21
  bite-checks; one NO BITE acted on: the "hidden widget is not fetched" check
  also had its neighbour hidden, so an EARLIER guard in the same function
  returned first and shielded the line under test (g116, the tenth direction);
  a second DOM pin with the neighbour shown now bites. The first panel shot
  made the selected width nearly invisible; fixed before commit.

## 22post — Batches M1 and M2, the procedures manual (2026-09-28)

- **Batch M1:** Node +11, DOM +1, visual +3 (`reference-manual-light-wide`,
  `reference-manual-dark-wide`, `reference-manual-import-light-wide`); the
  editor gate test gained `kbImportManual` and `kbPublishManual`. The importer
  and the publisher are driven over a fake book (a re-import writes nothing, an
  in-app edit is skipped and reported), and M1-E1 runs the real exporter and
  pins its mirrors of the server (the body cap, the id pattern) and of
  `build.py` (the scaffolding strippers). Two harness facts cost time and are
  worth knowing: **the DOM harness runs no inline `onclick`** — call the handler
  through `h.read` — and **an auto-responded RPC is not recorded** in the call
  log, so count calls inside the responder. The first quote pin found that no
  blockquote had ever rendered (g160). 33 bite-checks, all BITE.
- **Batch M2:** Node +8, DOM +2, visual +5 (`reference-manual-part-light-wide`,
  `reference-manual-xref-light-wide`, `reference-manual-router-light-wide`,
  `reference-manual-router-dark-wide`, `reference-manual-jump-light-wide`).
  Updated for the deliberate change: M1-R3 (a `kb:` link is a real link now), the
  glossary-annotator wiring count, M1-S5's audit row, the M1 DOM tree order, X1
  and T6. A `{` in a server doc comment made the brace-counting extractor read
  one function to the end of the file, so the M-7 mail tripwire and the
  admin count failed against correct code (g116, the eleventh direction).
  Cross-realm values from the vm sandbox are compared through `JSON` /
  `Array.from`. The first M2-R1 draft's injection assertion was too loose to
  catch a widened anchor charset; it now asserts the exact safe tag. 30
  bite-checks, all BITE.

## 22post — Batch M3, the manual's diagrams and images (2026-09-29)

- Node +11, DOM +2, visual +6 (`reference-manual-diagram-light-wide`,
  `-dark-wide`, `-light-mobile`, `reference-manual-diagram-full-dark-wide`,
  `reference-manual-images-light-wide`, `-dark-wide`). The partial is checked
  by an allowlist the pin writes for itself, not the generator's, plus a hash
  of `manual/diagrams/*.svg` so a stale partial fails CI. The image import is
  driven over a fake Drive folder whose `createFile` asserts the lock is NOT
  held, and whose files assert the same when trashed. The visual mock serves
  real images from the export (`test/visual/manual-images.json`, injected by
  `build.mjs`).
- Two failures were the tests' own: a hostile-input check matched inert caption
  TEXT (now an attribute inside a tag), and a DOM re-render step drove a stale
  path (now a freshly inserted chip). One real defect was caught by a test: the
  diagram sizing rule also sized the Full size button's icon (g161).
- 43 bite-checks. One NO BITE, acted on: the trash's folder check was shielded
  by a foreign-file case that also failed the name check (g116, the twelfth
  direction); a lookalike-name case now bites.

## 22post — Batch M4, the manual in use (2026-09-29)

- Node +5 (M4-S1, M4-S2, M4-C1, M4-C2, M4-P1) plus PAYSTMT-1 for the same day's
  Pay Statement fix; DOM +5; visual +5 (`reference-landing-manual-light-wide`,
  `reference-landing-manual-dark-mobile`, `whatsnew-manual-light-wide`,
  `reference-manual-hcpcs-light-wide`, `reference-manual-xref-focus-dark-wide`).
  The visual mock's `?whatsnew=manual` hook seeds a manual-only What's new
  payload. `print-check.mjs` gained rule (4): one manual section, measured in both
  themes.
- Inline `onclick` handlers do not run in the DOM harness (`runScripts:
  'outside-only'`), so the pins assert the attribute and call the named handler
  with the element, exactly as the attribute would.
- 33 bite-checks. One NO BITE, acted on: the tab-through case asserted the final
  card state, which the defect also reaches (g116, the thirteenth direction). It
  now asserts nothing was fetched. One equivalent mutant is recorded (`fresh`
  home render inside `kbHcpcsOpen_`: the lookups exist only on the home view).
- Reading the shots caught three layout problems, all fixed before commit. The
  worst was a three-column row squeezing the summary to one word per line at
  phone width.

## 22post — M4-FU1..FU3, the manual import without Drive (2026-09-29)

- FU1 (a missing Drive scope named as re-authorization) shipped and was then
  REMOVED with FU3: once the scope was granted, the domain's administrator
  turned out to have disabled Apps Script's Drive, so no Drive call remains in
  the import to classify. FU2 (the locked Import button) stayed, extended to the
  file picker. Node net −1 (FU1 gone; M3-I2/I3/I5 rewritten in place for the
  tab-backed images), DOM +1 (FU2/FU3, driven through a real jsdom `File` and
  `FileReader`).
- The importer helper wraps `kbImportManual` so the tests keep naming the file
  `M1_LINK` while the importer receives `{text}`, as the browser sends it.
- 14 bite-checks; two NO BITEs acted on. The only dropped-image case also
  changed an image, which triggers the rewrite by itself; and the header check
  was shielded by the row checks, which reject an old-layout row anyway. A
  drop-only import and a reordered-column header now isolate each (g116, the
  twelfth direction: a case that fails two guards proves neither).

## 22post — Batch M5a, the manual reader (2026-09-30)

- Node +4 (M5a-C1 blocks, M5a-C2 the scorer on the manual's own 4.11 FAQ rows,
  M5a-C3 source contexts, M5a-C4 the export's report run end-to-end through
  `scripts/manual-xref-report.mjs --json` plus the export hook); DOM +5 (the
  focused card, the landing + tab chip, the drawer trail, codes in more places,
  and the one-context pin: every rendered link context equals its source
  context, and every block of a rich section is found where it rendered);
  visual +4 (`reference-manual-xref-part-light-wide`,
  `reference-manual-backchip-light-wide`, `reference-manual-backchip-dark-mobile`,
  `reference-drawer-backto-dark-wide`). The mock gained a Part 10 section so a
  cross-part jump is shootable.
- The scorer was CALIBRATED on the real `manual.json` before any pin was
  written: a 14% sample of the focused links was read by eye, and one shared
  word ("insurance", "quantities") picked wrong blocks — hence
  `KB_CTX_MIN_SHARED`.
- 22 bite-checks. Two NO BITEs acted on: a Back pressed from the drawer's HOME
  (where leaving is already a no-op) could not see "a Back never pushes" — a
  Back from a section now asserts it; and a callout's table of one-letter cells
  (dropped by the tokenizer) made the paragraph-only context indistinguishable
  from the whole callout — the fixture now carries real words. Both are g116's
  vacuous-fixture shape: the mutation changes nothing the fixture can observe.
- Reading the shots caught two display problems, fixed before commit: the
  drawer's "Back to" row scrolled away with the landing (now sticky, with an
  opaque background — the later `.kbd-item` rule had cleared it), and a landed
  callout showed no flash under its own tint (now an accent ring). A sticky tab
  chip was tried and reverted: at phone width it sat over the section title.

## 22post — M5a follow-ons (2026-09-30)

- Node +2 (M5a-FU1 the named row, M5a-FU2 the sticky controls DERIVED from
  their scrollers' padding) and M5a-C4 rewritten for the report's by-design
  split and suggestions; DOM +1 (a directory contact previews and lands on its
  row). No new visual scenario: `reference-manual-backchip-*` photograph the
  band.
- Measured before building: the 119 warnings were 54 targets with no
  sub-headings (nothing to anchor), 13 directory contacts named by the link
  (now focused) and ~50 with sub-headings; a sub-section tier was scored by eye
  at roughly six in ten and kept out of the reader.
- 10 bite-checks; one NO BITE acted on: the rows-only rule was tested with a
  list item, whose label is the heading above it rather than its own text, so
  removing the rule changed nothing observable. A heading of the same name over
  one paragraph now carries it.
- The sticky band was found by PROBING the scroller in Playwright: `#kb-main`
  scrolls with 18px of top padding and a sticky box stops at that padding
  edge, so content showed in the gap above it; the band now reaches past it.

## 22post — Batch M5b, manual search (2026-09-30)

- Node +6 (M5b-S1 stems, M5b-S2 glossary phrases, M5b-S3 `searchReference`
  DRIVEN over a fake KB tab, cache and properties, M5b-S4 the cached index —
  pieces, generation, a missing piece, the source-hash key, the chunk cap —
  M5b-I2 the derived writer net, M5b-E1 export + import of the synonyms); the
  old `kbSearchScore_` loader now loads `kbStem_` / `kbTermCount_`, and the M2
  doubles gained `KB_MANUAL_SYNONYMS_MAX` and the bundle's `synonyms`. DOM +1
  (server terms marked; a router hit escaped, with its mark and anchor).
  Visual +2 (`reference-search-light-wide`, `reference-search-drawer-dark-wide`)
  — `searchReference` finally has a mock fixture, and left X1's owed list.
- Before any pin: the real `manual.json` was searched through the real server
  code (six queries, 6–40 ms each; the index is ~350K characters in 12 pieces),
  which is where `-ly` was caught ("supply" → "supp").
- 24 bite-checks. One NO BITE acted on (no fixture had a digit-bearing word
  with an ending, so the digit guard was unobserved — "1990s" now is). One
  EQUIVALENT mutant recorded: dropping the every-piece check before the parse
  — a missing piece makes the joined JSON invalid, the parse throws and the
  catch rebuilds; the check stays so correctness does not rest on that.
- Reading the drawer shot caught the chunk's **Open ¶** wrapping beside a long
  router heading; the button no longer shrinks.


## Cycle 23 — Batch 1, the fixed grid and the clipboard (2026-10-01)

- Node +3: TC-01 (the export's punch rows go through `appendRowsSafe_` after
  the two header rows — DRIVEN on a 1000-row fake that throws past its edge,
  plus wiring), and two ADM-05 pins (the data-table import DRIVEN against a
  fixed-grid fake tab that can fail its writes: a 1,200×30 file into 1000×26,
  a failed write restored verbatim, an unrestorable one naming Version
  history, a first import claiming nothing, an over-long cell refused in the
  preview and the write with the live tab untouched; plus capture → grow →
  clear wiring). DOM +4: SH-01 (a reopened overlay is the last open one — and
  an overlay re-rendered while open is not moved), CNUI-07 (a blocked clipboard
  never toasts "copied", a working one does), and two CNUI-01 pins (newer
  typing in the draft slot survives a failed save; an empty slot, or the failed
  note itself, still parks it).
- The F4 derived net could not have caught either grid defect: neither writes
  at `getLastRow() + 1`. That is why both carry their own drive, not a widened
  net — a scan for "every `getRange(r, c, n, …)` with a variable `n`" matches
  hundreds of safe reads.
- 8 bite-checks, all BITE (TC-01 revert; ADM-05 no-grow, no-restore, cell
  check removed; SH-01 no-restack; CNUI-07 the synchronous toast restored;
  CNUI-01 the overwrite restored, and the same-note case treated as newer).
- `server-split-manifest.json` gained a revision for `kbEnsureGrid_` and
  `KB_DATA_TABLE_MAX_CELL_CHARS` (F2c). The overlay scenarios were re-shot after
  the `ensureOverlay` change: 0 missing, 0px overflow.

## Cycle 23 — Batch 2, the eligibility engine fails toward "cannot tell" (2026-10-01)

- Node +8 (KB-1, KB2-1, KB2-2, KB2-3, KB2-4, KB2-5 + KB2-10 over a fake
  `LocationAcceptance` tab, KB2-7, KB2-10), on one shared context (`c23Elig_`)
  that loads the REAL engine functions plus the real `US_STATE_CODES` /
  `US_STATE_NAMES` / `KB_GEO_US_COUNTRIES`. Three older pins' doubles changed
  with the behaviour: the ELIG matcher pin's "a row with no state matches any
  state" assertion is REVERSED (with its reason — written when city rows only
  displayed), the K4 loader regex pins `stateBad: !stCode`, and the OOP-B / K7
  verifier context loads `oopBodyHasLine_`.
- 17 bite-checks, all BITE. One NO BITE acted on: the matcher's `!r.state`
  guard was invisible, because with a geocoded state present
  `st && r.state !== st` already rejects a blank row — the ELIG pin gained the
  geocode-with-no-state case (g116's fourteenth direction: a fixture the
  code's own path erases cannot tell the guard apart).
- The KB2-3 pin caught a defect in the FIX before commit: looking the country
  up in `US_STATE_CODES` read Canada's ISO "CA" as California.

## Cycle 23 — Batch 3, a disabled Drive is named, never blamed on a folder or a file (2026-10-01)

- Node +8 (DRV-1 the two pure rules; DRV-1 + QA-1 `driveAccessStatus_` driven
  over a granted-but-disabled service, an unexplained service error, a clean
  round and a dead QA folder; DRV-1 + QA-1 the System line and findings; the
  `?drive=disabled` mock hook and scenarios; DRV-4 the folder helper; DRV-5 the
  kept tokens; DRV-2 the embed scan, panel and finding; QA-1 playback driven
  and the sync catch's wiring). Older doubles changed with the behaviour:
  DRV-2(d) now replaces on Drive's own "No item with the given ID" instead of a
  bare 'gone'; the `drvCtx` const loader matches a multi-line `const` (for
  `DRIVE_DISABLED_MSG`) and loads the two new rules; DRV-3's `DriveApp` stub
  gained `getRootFolder`; the DRV-4 and storage-panel sandboxes load
  `cnDriveSurfaces_` / `cnDriveFolderAdvice_`.
- Visual +2: `admin-system-drivedisabled-light-{wide,mobile}` via a
  `?drive=disabled` hook (service disabled, folders unprobed, the embed scan
  unavailable). Both mock `getStorageHealth` fixtures carry `service` and the
  QA folder probe.
- 16 bite-checks, all BITE (the service probe, folders probed while disabled,
  the disabled rule, the line and finding branches, the destructive folder
  advice, the QA folder probe and finding, QA playback and sync, the embed
  scan, panel and finding, DRV-4 twice, DRV-5).

## Cycle 23 — Batch 4a and its follow-ons, a failure is never a clean run (2026-10-01)

- Node +8 for Batch 4a (CORE-01, CORE-02, the HR-3 readers, the HR-3 + MAIL-4
  training digest, the HR-3/MAIL-3 coaching recap, MAIL-4 over the dept
  reminder and the missed-punch alerts, TC-07, QA-3), all DRIVEN over stubbed
  stamps (`c23AutoCtx_` records every `stampAutomationError_` /
  `clearAutomationError_` / `stampDigestLastRun_` call). Node +3 for the
  follow-ons: 4a-FU1 (the window rule and every stale-line reader), 4a-FU3 (the
  labeller, both readers, and a DERIVED net — every key the server stamps is
  tabled or labelled; every `DIGEST_ERROR_KEYS` entry names a real heartbeat
  and a real stamp), 4a-FU2 (two runs → two descending `deleteRows`).
- Six older doubles changed with the behaviour: the INV-151 tripwire (the
  heartbeat now rides the flag-off branch and, when on, follows the sends);
  QA-18 (the fail-safe and the bottom-up order moved into the shared deleter);
  F-20 (the health digest stamps a third failure, its send); C5's and QA-3's
  fake grids gained `deleteRows` with the same "not possible to delete all
  non-frozen rows" refusal per call.
- 27 bite-checks, all BITE (19 for Batch 4a, 8 for the follow-ons, including
  dropping one label from `AUTOMATION_ERROR_LABELS` to prove the derived net
  sees it).

## Cycle 23 — Batch 4b, a failed read never renders as data (2026-10-01)

- Node +7: ADM-04 drives `getStorageHealth` with and without the fallback
  properties, then feeds its REAL output to the readiness checklist and the
  System finding (the F-11 warning had only ever been tested on a shape the
  server never shipped); ADM-09 (the readiness `health` row: problems, none, no
  list); ADM-07 (`cnOopFindings_` per branch, a failed load, a clean table);
  ADM-08 (the scan walk with `configured()` predicates, and the panel); MET-1
  (drives `getMyMetricsRange` over a meta.error, a missing-tab trend and a clean
  read, counting cache puts); MET-2/3/4 (drives `getMetricsAmbient`; the cache
  guards); TC2-2.
- DOM +3: KBUI-1 (tab and drawer — and the error BEACON, captured by replacing
  `errBeaconSend_`, never carries the query: the check is non-vacuous because it
  asserts the beacon fired), METUI-1 (the badge survives `unavailable` and a
  failure; only a clean `{badge:null}` clears it), ADM-11.
- Four older doubles changed with the behaviour (#8 and the Team Metrics cache
  regex now expect `trendFailed`; PR2-2 the three-argument `cnHealthFindings_`;
  F-35's context loads `cdrAgentsOrThrow_`). The mock's Storage Health rows for
  Forms / Dept Requests model the fallback as `configured:false,
  reachable:true`, the readiness fixture carries the same open-punch problem as
  the health fixture (the two shots had disagreed), and EMPTY_FIXTURES gained a
  clean `getOopPricingDiagnostics` so the all-clear shot stays clean.
- 14 bite-checks, all BITE. Hazard met: a vm sandbox's arrays fail
  `deepStrictEqual` against the test realm's — wrap with `Array.from` or a JSON
  round trip (g116's sandbox-value direction).

## Cycle 23 — TC-02, a break adjustment says which break (2026-10-02)

- Node +5: the resolver grid (`breakAdjustTargetRow_` — including that an RPC
  payload `{mode:'last'}` cannot reach the identity-matched `BREAK_INTENT_LAST`),
  the shared writer driven over a fake Timesheet (a refusal writes nothing —
  sheet, append and audit all counted), submit driven over six cases, the
  approval / Apply-now wiring with the range DRIVEN, and `getMyDayBreaks` + the
  queue text.
- DOM +2: the modal asks, nothing is queued until the rep chooses, and the
  choice rides Add to list, Submit and Apply now; a day without the break is an
  add, a reply for a date the rep has left is ignored, a failed read refuses.
- Six older doubles changed: C17-9 (the writer's ctx-absent branch is a
  one-date index read; the index key line), B3 (the trailing `BreakTarget`
  cell), TZR-4 and the range pin (`BREAK_INTENT_LAST`), OPS-2 (approval passes
  `breakTarget`), and X1 (`getMyPunchAdjustRequests` left the shrink-only list
  when it gained a fixture). New visual scenarios `adjust-break-light-wide` /
  `-mobile`; the first shot showed the radio labels in `.field label`'s mono
  heading font, which only reading the shot found.
- 11 bite-checks, all BITE. Hazard met: a `const` declared in a vm context is
  NOT a property of the context object — read it with
  `vm.runInContext('NAME', ctx)`, or a check against `ctx.NAME` compares with
  `undefined` and passes or fails for the wrong reason.

## Cycle 23 — Batch 5, Spanish Inbox and Dept Requests integrity (2026-10-02)

- Node +7: SP-1 (the latest-row fold, the endpoint's "already" test against the
  thread's newest message, the Needs-you source); SP-3 (the span rule with
  legacy unstamped rows, both maps THROWING over a failing sheet, a 1,500-row
  span read in full); SP-3 + SP-4 (the auto-assign core driven — the ungated
  pending read, the refusal on unknown claims — plus the client note and the
  disabled button); DR-2 and DR-1 driven through the whole reply scan by a
  shared helper, `c23DrScan_` (shared thread named / unnamed / unshared);
  RES-1 (the GET page writes nothing, the button's token is shape-checked and
  script-safe, the sender's click is `self`, both folds count it manual); DR-3
  (`medianWhole_` and every former upper-middle site).
- Thirteen older pins moved with the behaviour. Seven Spanish source pins read
  `spanishPendingCore_` now (where the read lives — the gate is still covered
  by the omnibus gate test), and C-N4, R2 #4 and C-8 followed. PUBLIC-GATE names
  `confirmDeptRequestResolve` as token-gated, beside the form routes. **N2
  asserted a median of 120 for the samples 60 and 120 — the pin had encoded
  DR-3's defect**; it now asserts 90. N3-DR, A-7 and D-2/D-3 load the shared
  median and accept `self`.
- 11 bite-checks, all BITE. Hazard met: a vm context with no `Date` makes any
  server stamp throw "Invalid time value" far from the cause — a context that
  drives a writer sets `ctx.Date = Date` (the scan helper does).

## Cycle 23 — Batch 6a, PTO and punch correctness (2026-10-02)

- Node +7, one per finding, each driven: TC-03 (the closed-day reason, both
  single-date submit paths, a calendar that throws); TC-04 (a shared
  `c23ToCtx_` context — a fake TimeOffRequests sheet whose writes land back in
  its rows, and a balance ledger the fake `adjustLeaveBalance_` moves exactly as
  the real one, null when tracking or PTO is off — driven through approve /
  deny across tracking off then on, PTO off, a half day, an unpaid type, a
  legacy blank row and a recorded bucket that differs from the type); TC-05
  (the span grid both sides of 16 h, submit through the TC-02 harness, the
  writer's ctx update); TC-06 (the fix's refusals, a null credit reverting the
  rows, the detector on a `none` duplicate and a coerced-FALSE PTO-off rep);
  TC-08 (the keep index with `calcHours_` before and after); CORE-07; VIS-1.
- Two old doubles moved: the sheet-doctor structural pin asserted
  `g.rows.length - 1` — it encoded TC-08 — and now asserts the shared keep
  index; the TC-02 context loads the span helpers, and its writer's fake sheet
  gained `getLastRow` (the writer now indexes an append).
- The editor suite's `_TEST_DATE_FUTURE` became `let`: weekend-skipped at load
  (pure date math, no sheet read at global scope) and holiday-skipped in
  `setupTestEnvironment` through the server's own rule — the time-off tests
  would otherwise fail on any day whose +30 lands on a closed day.
- 19 bite-checks, all BITE. Hazard met: a quote inside the python mutation
  string ends the shell argument; write it as `chr(39)`.

## Cycle 23 — Batch 6b, schedules, reminders, planner (2026-10-02)

- Node +8, one per finding, each driven: TC2-1 drives `remindersTick_` itself
  in a sandbox (a stale snapshot runs no inferred reminder, resets the throttle
  once per day, still runs `schedTick_`); TC2-6 the Intl probe and the
  validator; TC2-3 `getCoveragePlan` over a single half and a morning +
  afternoon pair; TC2-4 the trim grid and the ticker guard; TC2-7 the not-yet
  grid; TC2-8 the workday walk with a holiday, the planner close, the unknown
  tile and the fixture; COA-2 the client parser in IST and across a CDT→CST
  fall-back; MET2-2 the inbound denominator.
- Two old pins moved: OPS-1's literal `mgrWorkdaysEnding_` call shapes, and the
  T5-rework report context (it now needs `fmtTimeTz_` and `punctNotYet_`).
- The coverage fixture had shipped a `tentative` row with `ptoType: 'Half
  Day'` — a shape the server never sent — and an open holiday; it now carries
  a `half` day, a separate Pending day and a closed holiday (INV-185).
- 15 bite-checks, all BITE after one NO BITE acted on: COA-2's DST case
  (01:30 on the fall-back day) is CDT on both readings, so the one-step offset
  refine never ran; a 03:00 stamp, where the first guess lands in CDT and the
  answer is CST, now pins it. Pick a fixture the code's own shortcut cannot
  satisfy (g116's fourteenth direction).

## Cycle 23 — Batch 7a, forms and call-note integrity (2026-10-02)

- Node +10, one per finding, driven wherever the code is pure: FORM-1 drives
  both form lookups over a fake table that shifts between the column scan and
  the row fetch (once → located again; for ever → refused); FORM-4 refuses
  seven free-text shapes and parses the two written ones; FORM-5 the expiry
  phrase and the notify route grid; CN-1 `schedReadMine_` over a 2,500-row tab
  with the rep's reminder at row 3; CN-2 the delete-window grid; CN-5 the
  timeline event, the endpoint wiring and the rendered banner; HR-1 + CN-7
  resolve the three `_TEXT_IDX` lists to header names. FORM-2 and CN-4 are
  structural (the witness/log lines and the void call's place).
- DOM +1: a real card with two submitted forms renders two STACKED pills
  (`.cn-form-pills`); a pre-fix note one unwrapped pill. The stacking came from
  a shot: side by side, two pills squeezed the compact card's text column to a
  word per line (cn-log-light-compact, 0px overflow — g72's lesson again).
- Editor suite +1: `cn_textColumnsKeepTheirText` — only a real sheet coerces,
  so the '@' round trip (a leading-zero callback, a date-shaped caller and
  issue) is the editor's to prove.
- Moved pins: S2's raw-writer and appender lists (the new '@' writers), PR4-1's
  createCoaching row literal, R2 #3's bounded-read assertion, and the C5 + F3
  retention drives — their `parseDate` fake THREW to force the old `Date.parse`
  fallback, which FORM-4 removed; the fake now parses the written shapes.
- Fixtures: the emailed fixture note carries two `formSubmissions`; the
  timeline mock gained `truncatedSources: []` (INV-185).
- 18 bite-checks, all BITE.

## Cycle 23 — Batch 7b, the Call Notes client (2026-10-02)

- DOM +8, every one driving the real partial: CNUI-02 (the window refusal
  clears the form and keeps the note; a form holding the next call is
  untouched; any other refusal keeps the text), CNUI-06 (the announcement waits
  for the delete; a refused undo restores nothing; text typed meanwhile is
  kept), CNUI-03 ×2 (timeline; rep + manager submission viewers, incl. a stale
  FAILURE), CNUI-04 (the other card's input value AND focus survive; one card
  replaced), CNUI-05 (open state, text, focus and caret survive
  `cnReRenderActiveView_`), CNUI-08, CNUI-09 (both nav forms).
- Node +2: `windowClosed` only on the window refusal; the reminder bust after
  the row lands.
- 17 bite-checks, all BITE after one NO BITE acted on: CNUI-05's "a sent
  follow-up is not put back" case returned a thread that no longer took a
  reply, so the box was never rendered and the assertion held either way. It
  now returns a thread the manager answered again — the only shape where a
  restore could bite (g116's fourteenth direction: a fixture the code's own
  filter erases cannot tell two paths apart).

## Cycle 23 — Batch 8, QA logic (2026-10-02)

- Node +7, each driving the real QA functions in a shared sandbox (`b8Ctx_`
  loads the named functions plus the config enums; `b8Sheet_` is a recordings
  sheet that records its reads): QA2-1 the coverage row before a grant, after
  it and in the next period's own view; QA2-2 + QA-4 `qaSampleRecordings` over
  another period's call, the caller's own and a good one; QA-4 the assignment
  grid; QA2-3 the id index and resolver; QA-2 both review reads for the owner,
  an admin and another reviewer; QA-5 a 2,500-row sheet; QA2-4 + QA2-5 the
  summary weighting and the Stats fold.
- DOM: the QA-LOG-DOM drive gained the QAUI-1 checks (the pressed button is
  the same node and keeps focus). It exposed that a programmatic
  `qaSetRating_` on a choice must mirror the select's value — the in-place
  patch now does.
- Moved pins: QA-10/11/19/21/27 and F-17's exemption regexes (the old
  attribute and key shapes). The fixture's verbatim region gained
  `qaNextPeriod_` / `qaExemptFor_` and the new `qaCoverageRows_` (the F4
  mirror pin).
- 14 bite-checks, all BITE.

## Cycle 23 — Batch 9, editors, closes and imports (2026-10-02)

- Node +5: ADM-06 drives `cnRateMapFromRows_` and checks the handler refuses
  before the RPC; KB2-8 drives `kbImportManual` over the M1 fake book with a
  lost ledger row (a check reports it and writes nothing, the import records
  it with no KB write, the audit counts it, a re-import is a no-op); SH-02 is a
  DERIVED net — the hook set is collected from every `ensureOverlay(…,
  { onClose })` in the partials, and no `onclick="hook()"` or delegated
  `closest(…)) hook()` may call one; UI-ESC checks the four editors register
  `unsaved` and the guard runs first in `closeOverlay`; TRUI-2 the fixed ink
  and the white pad.
- DOM +12, in a new section driving the real partials: the UI-ESC editors (KB
  — inside a field, the backdrop, the ×, Keep editing, no stacked question,
  Discard, a module mark; quiz — a structural edit; coaching — a prefill is
  not work, typed text asks, a reopen starts clean; the doc reader — typed
  answers and a drawn signature), INTUI-1 for intake and coaching, TRUI-2
  (dark mode with a near-white `--ink`; stroke and fill read `#101418`, via a
  stubbed 2D context and a stubbed `getBoundingClientRect`, since jsdom has
  neither), TCUI-1, ADM-10, KBUI-5, KB2-9 (a fake `FileReader` whose `onload`
  the test fires), SH-02 (each close button's own `onclick` text is run with
  `h.read`, since jsdom never compiles inline handlers), SH-03, SH-04 and SH-05
  (a counting wrapper on `document.addEventListener` across three shell
  renders).
- Moved pins: PR4-5 (the coaching `ensureOverlay` line carries `unsaved`),
  TW-B (two canvas fallbacks, not four — empdocs left that category for the
  fixed ink), M1-S3 (man-5 is a repair) and M1-S5 (the audit row carries
  `repaired=0`).
- 31 bite-checks, all BITE. One NO BITE first: SH-04's Tab case asserted focus
  was "still inside the popover", which held with the handler removed — jsdom
  never moves focus on Tab (g116's fifteenth direction). It now asserts the
  key is handled and focus MOVES and wraps.

## Cycle 23 — Batch 10, engine reads, vendor vocabularies and owner gates (2026-10-02)

- Node +11, all driving real functions in a sandbox except CN-3 (structural,
  with `intakeEmailDomain_` driven): KB-2 runs `kbGetFacetGuidance` end to end
  (a surname-shaped rep tag never reaches the vendor prompt; the audit row
  counts facets); the INT-1 / INT2-1 / INT2-2 grids drive Q43, the seat kinds
  and the weight on the server AND the client twin, entry by entry, and through
  the engine and the explain row; INT-2 drives `intakeAmendSource_` over a fake
  sheet and checks the refusal sits before the send; INT2-4 drives
  `intakeSendPPD` with the catalog changed vs the answers changed; ADM-12 drives
  `renameCallNoteTag` over a live and an archive tab, then a run killed mid-walk;
  ADM-13; CORE-03 drives `runNightlySelfTest` as a non-owner manager (nothing
  stamped) and `removeAutomationTriggers` (the audit row); CORE-04/05/06 grids
  plus the doGet line; TRN-2 drives `importQuizFromForm` over a fake FormApp;
  MET-5 / MET2-1 the import-pending grid (a Monday's bar is the Friday) and the
  weighted-rate grid.
- DOM +4: KBUI-2 (the eligibility message is shown, the beacon gets the fixed
  line; a price-only error still beacons its own text), INT2-3 (the boot sweep
  keeps only the signed-in user's draft; another user's is never restored),
  ADM-13 (the confirm precedes the RPC), ADM-12 (the real merge flow fails in
  transit and the sticky "PARTLY applied" warning shows).
- Moved pins: C17-13 now drives the shared Q43 rule (it had encoded the old
  `negTok`); the engine sandbox loads the two Q43 helpers; F-10's fake rep
  Sheet gained `getParent` and the archive tab name; FU-B6e asserts the runs-as
  owner stamp; #8's wording pin reads "vs 30-day team rate"; F-32's average
  check moved to `mTrendWeightedPct_`; the M2/M8 and M7 dashboard pins carry the
  import gate and the kept `dqRes`; the M-2 intake flush test sets the
  signed-in user.
- 33 bite-checks, all BITE. One NO BITE first: MET-5's cache gate was asserted
  only in the M2/M8 pin, not the MET-5 pin the bite named — the MET-5 pin now
  asserts the gated put as well, and bites against both. TRN-2's first draft
  carried a source-shape fallback for when the drive could not run, and took it
  (a stub was named `trainParseFormRef_`; the real helper is
  `trainParseFormId_`) — the fallback is deleted, so the pin can only pass by
  driving (g138).

## Cycle 23 — Batch 11, the deferred items decided 2026-10-05

- Node +7. The quiz retry limit:
  - the lockout grid (out-of-order rows, the wait opening a fresh set, a pass resetting, the reset filter);
  - `submitQuizAttempt` + `resetQuizAttempts` driven together: marks on a fail and no correct option; the third fail locks with a label; a fourth attempt refused and NOT appended; the reset gate and refusals, the row and the audit; a retry after the reset passes;
  - `getTrainingDashboard` driven, listing only the rep in the wait.

  The outside intake recipient: an org / outside / confirmed / wrong-domain / look-alike grid, the resolve → check → send order on both paths, the CTA gate and the client confirm with a sync thenable. The weight bounds: driven through the parser, the explain row, the preview and the warning. The pre-import Dashboard window: driven through `dashboardAlignToData_` + `dashboardPrevRange_`, plus the card note and the endpoint wiring. The KB2-6 "and" grid.
- DOM +2:
  - TRN-1: a locked quiz opens on the wait; the form states the limit; a fail marks the wrong question with attempts left and Retake; the third fail and a refused submit show the wait.
  - INT-3: the confirm names the domain; the resend carries it; Go back sends nothing.
- Moved pins:
  - the engine sandboxes read the weight bounds from the REAL declarations (`intakeWeightBoundsSrc_`);
  - I3's thousands-comma case is now 1,000, the ceiling;
  - FU-B8b, M2/M8 and MET-5 read the new derivations;
  - the dashboard cache key is v7;
  - H-1 guards `trainQuizAttemptList_`;
  - the getQuiz tripwire allows the lockout beside the stripped shape;
  - S10 became "S10 → TRN-1";
  - X1 names `resetQuizAttempts`;
  - the F9 gate omnibus covers it;
  - the editor `test_training_quizFlow` now expects marks on a fail and the attempts left. Its S10 assertion would have failed the next nightly run.
- 29 bite-checks, all BITE. Three were NO BITE first:
  - the prior window's anchor: nothing asserted it, so the MET-5 pin now checks the wiring;
  - the dashboard's waiting list: the pin was source-only, so `getTrainingDashboard` is now driven;
  - a refused submit: no DOM step sent one, so one now does.
- Two tooling hazards (g116's sixteenth and seventeenth):
  - `stripJsComments_` over a whole HTML partial drops functions, so the INT-3 pin reads the raw source;
  - an earlier pin leaves `Date.now` frozen while `new Date()` runs, so the retry-limit fixture takes its clock from `new Date()`, as the code does.

## Cycle 23 — Batch 12, DRV-3: article images in the KbImages tab

- Node +6, all driven against the REAL constants (`b12Ctx_` runs each `const` declaration from the server source as a var):
  - the image item (content key, the same bytes giving the same key, type / base64 / size refusals, exactly-the-limit stored);
  - the store (append-only, reused keys, pieces under the cell limit that rejoin exactly, under the lock, a changed header refused with nothing appended), over a fake sheet;
  - `getKbImages` through the shared reader;
  - the Save-time converter (stored → `kbimg:`, over 1.5 MB → pending and named, a missing image → placeholder, a failed store → pending; the `{ keep: true }` contract);
  - `kbUploadImage`;
  - the client: the chip charset, the batch mirror, the paste-plan grid, and the cache and source rules.
- DOM +2:
  - the hydrator: one batched call for an article, both mentions become images, "not stored" said, a cached success not asked again, a failure not cached;
  - the paste: a small image sent byte for byte; a 3200 px PNG redrawn at 1600×900 and sent as JPEG; a malformed token never inserted. These stub `Image`, `FileReader` and the canvas, since jsdom has no image decoding.
- Moved pins:
  - KBL ("storing");
  - the paste-cap mirror, now `KB_IMG_MAX_BYTES === KB_IMAGE_MAX_BYTES`, with its mirror-index entry;
  - KBI-3 (the named Doc-open and store failures);
  - DRV-2 (the converter no longer reaches the Drive folder);
  - DRV-5 → DRV-3 (driven through the new resolver);
  - M3-I2/I3 (the sandboxes load the shared `kbImageTab*` helpers);
  - the visual mock gains `getKbImages` (X1).
- 24 bite-checks, all BITE; no NO BITE. The Admin Drive-surface sentence is copy with no pin.

## Cycle 23 — Batch 13, SP-2: a Spanish request that comes back (and its courtesy follow-up)

- Node +8 (seven driven), over a fake Gmail (`b13Msg_` / `b13Th_`). `b13Ctx_` is `b10Ctx_` plus the courtesy rule the roles read (`SPANISH_COURTESY_WORDS_`, `drReplyNewText_`, `spanishIsCourtesyOnly_`):
  - the episode grid (`spanishEpisodes_`: reply closes, follow-up reopens with the reply as floor, double-send, second reply, cc neutral, click then follow-up, click at the request, legacy, first close wins, a click after the answer raises the floor) and `spanishClaimLive_`;
  - the role grid (`spanishThreadRoles_`);
  - the pending list (two reopened threads, unclaimed or claimed after the reopen; answered and clicked threads absent; the cached ids carry the floors);
  - the resolved list and the stats card over the same threads;
  - `claimSpanishThread`'s steal guard;
  - the voicemail fold's floor and resolver through the real fold;
  - the courtesy grid (11 courtesy, 14 request cases) with its pending and Expand drives;
  - plus one wiring pin (Needs-you, auto-assign, the claim guard's lock order, the pill, the confirm, the CSS rule, the fixture).
- DOM +1: a reopened card renders the follow-up pill and no claim pill, counts in "Auto-assign N unclaimed", and the resolve confirm carries the new sentence.
- Moved pins: M4, R2 #4, the fold wiring (the resolved list now reads the ONE fold), BIZ-2 and N3-SP (per-episode literals, the v4 key), C-8 (the floors), and the F-34 / M5 / SP-3+4 sandboxes (they load the new helpers).
- The pending drive reads `Date.now()` for its fixture clock, because the core ages by `Date.now()` and an earlier pin may have frozen it (g116's seventeenth direction, met from the other side).
- 27 bite-checks, all BITE in the end. The voicemail floor first bit only a source assertion, so a driven fold pin was added. The courtesy question rule first read NO BITE, because every question case also held a non-courtesy word; an all-courtesy question ("¿Todo bien?") now carries it (g116: a case that fails two guards proves neither).

## Cycle 23 — Batch 14, TC2-9: one archive-aware Timesheet range reader

- Node +3, all driven over the REAL ADP enum and the real reader (`b14Ctx_`, with `b14ReaderSrc_` / `b14Ss_` shared with older sandboxes):
  - the reader and its gate: the back-filled-row regression, dedupe, `keep`, the one-column reach read and its cache, the window union, no tab, a named or thrown failure, `liveValues`;
  - every reader: the accrual's archived hours and its throw, the export's archived rows and its refusal, the statement whole or naming the failure, and the calendars and Punctuality on the reader;
  - Punctuality grading an archived previous window.
- Moved pins: F1 and A7 (the export), the accrual source pin, the pay-statement note, T5's PTO-before-walk order, and the team calendar's behavioural pin (an archived month now READS). The team-calendar and T5 sandboxes return no archive tab for `TimesheetArchive` — a stub that answers every tab name with the live sheet made the reach read throw.
- 21 bite-checks, all BITE.

## Cycle 23 — Batch 15, editor-suite cases for the server rules of Batches 10–14

- Editor suite +11 (the running-totals block carries the count):
  - nine pure cases in the SMOKE shard (intake Dx / seat / weight, the org-domain and outside-recipient confirm, the AI facet audit counts, the pre-import Dashboard alignment, the quiz retry limit, the KbImages content key, the Spanish request episodes and courtesy filter);
  - two in Integration B (the archive-aware Timesheet reader over TEST rows, cleared in `finally`; the KbImages store and reader on the KB FIXTURE, since the tab is append-only).
- Node +1, a new pattern: **a pure editor case is RUN by the Node harness.** The pin loads the real server functions, the real constants and the real `Tests.js` assertions (`_describe_`, `_assertEq`, …) into a vm and calls each smoke case, so an editor case that cannot pass is caught before the operator's first editor run. Store-backed cases are still verified by reading every call they make.
- 12 bite-checks against that runner, all BITE in the end. The neuro case first read NO BITE: "Not sure" is caught by its leading "not" too, so the uncertainty-phrase rule was untested; a case only the phrase rule catches ("Possibly MS, not sure") now carries it (g116's twelfth direction).

## Cycle 24 — Seams & Invariants, the production batch (F1, F2, F3, F4, F6, F8 note, F19)

- Node +5 and DOM +2 (the running-totals block carries the counts). Every new pin DRIVES the code it is named for: the QA revoke through `qaCoverageRows_`, the client button and `qaSetExemption`; the EOD digest over a stubbed roster (a failed send, an unreadable Sheet, an idle hour); the dispatcher over real `TRIGGER_HANDLER_JOB_KEYS`; `findCallNoteRow_` over a sheet that shifts between its two reads; the TC-04 harness for the un-approve that cannot credit; and two DOM drives (the KB dialogs' × and focus, the calendar's archive note).
- One two-sided net (INV-229's shape): `TRIGGER_HANDLER_JOB_KEYS` must equal the TRIGGER_GROUPS handlers, each row's `owns` must match whether that job's body stamps AND clears its key, and every key must be labelled or tabled.
- The SH-02 net widened: it also flags a delegated close click that removes or un-opens a node by hand — an INLINE hook had hidden two dialogs from it.
- Pins rewritten because they encoded the old behaviour: TQ-2 (the dispatcher's stamp message; unmapped jobs keep the pre-F3 key), QA2-1 (the next-period revoke regex), and the QA contexts that now load `qaExemptKeyFor_`. The mock's verbatim QA copies were updated in the same commit (the verbatim pin holds them byte-identical).
- 13 bite-checks in throwaway worktrees, all BITE.

## Cycle 24 — Seams & Invariants, the nets-and-library batch (F5, F7, F8 remainder, F9–F18, F20, F21)

- Node +8 and DOM +1. New and changed nets:
  - the id pin reads the library's `HELD NUMBERS` line and FAILS when it cannot parse it — it used to read STATE.md prose and had silently stopped running (F5, g116's eighteenth direction);
  - INV-375's pin walks the CALL GRAPH from the derived image/manual roots and bans Drive anywhere reached; non-vacuous because the same walk finds Drive from `kbIngestFile` and `kbGetImageData` (F17);
  - `x1ClientRpcNames_` sees comment-broken chains, bracketed names (a ternary's branches, never its condition) and stored runners (F9);
  - the gate-coverage net enumerates the QA family (F10);
  - INV-360's twins are compared as whole normalised bodies, not sampled (F13);
  - the Batch 15 runner derives its cases from the smoke shard (F14);
  - the search-index key is checked against the builder's derived call closure (F18);
  - the live-tab Timesheet windows are pinned below the archive floor (F8 remainder).
- The instance-guard pin that asserted "prod default runs the full suite" as CORRECT was rewritten for F11 (unmarked refuses; the override opens, expires, never applies to marked prod).
- 19 bite-checks, all BITE. One NO BITE along the way was about the MUTATION, not the pin: renaming `getQaQueue` to `getQaQueueX` kept the substring the gate net matches by `indexOf`; the re-bite used a name that removes it (g116's nineteenth direction; the substring matching itself is a follow-on).

## Cycle 24 — the manual update and the manual fixes (2026-10-06 → 10-09)

- Pure tests for the manual build (they read `manual/` and drive what can be driven): MP1-1..6 (role links, tables, footnotes, the department guide manifest), MP2-1..4 (one chapter style file; every colour keeps 4.5:1 on the app's papers in both modes; the reader's icons and tokens ARE that file), MR1 ×2 (the reader's navigation and polish), MC-1 (the Word copy: lists restart, nothing splits, column widths driven over a crowded table), MC-2 (landscape diagram sections, the cover, the linked contents, outline levels), MD-1 (the HTML manual — the shipped search code driven in a vm: the current number before the old one, the "formerly" chip, "part 5" → Chapter 6; plus the phone layout, scroll offsets, screen-only dark mode, Print section, the router's focus trap, linked router answers, and since the F2 batch the diagram-CSS strip from search previews). M2-E1 was re-pinned to the derived build date (`built_date.py`).
- DOM: MR2 (the reader on real sections) and the import's completion run-through. The manual fixtures moved from "Part NN — …" to the real "Chapter NN — …" names and section titles; the reader's "Part NN" acceptance stays pinned in the pure M1-S1 and MP2-4, and M1-S1 keeps the number order, so the DOM tree assertion no longer has to.
- Visual: the Reference scenarios read REAL manual content. The hand-written 0.10 and 10.1 had kept the pre-renumber numbers for a cycle — a fixture copied by hand drifts from its source silently, because every shot still renders. `test/visual/manual-fixtures.mjs <manual.json>` now writes `mock.js`'s generated block and `manual-images.json`, and throws on a section, router row or search row the export no longer has. A router row appears only when its target is in the tree (`kbRouterRows_`), so the router's targets are fixture sections too.
- Bite-checks: MC-1's width drive needed a crowded-table fixture before it bit; MD-1 bit on old-before-current ranking, a removed part → chapter map, one dark rule without `screen`, and the dropped svg/style strip.

## Cycle 24 — the manual reader design, Phases 1–8 (2026-10-09)

- One pure pin and one DOM drive per phase, MRD-1..MRD-8. Three of them are SWEEPS over every themed partial rather than lists: no white text on a filled accent (MRD-3), none on a semantic fill (MRD-4), amber text is `--on-warn` (MRD-5) — g170.
- MRD-8 derives two checks from source rather than listing cases: every marker reference in every diagram of the real partial resolves inside its own scoped copy (g169), and no dark semantic or chapter colour is declared outside `@media screen` in the token file (comments stripped first — a comment naming `--good` tripped the first draft).
- Test doubles updated as the code grew: `m1Md_` loads the diagram scope helpers; the MRD-3 and MP2-4 masthead contexts load the card functions and a `KB_STATE`.
- The DOM harness never runs an inline `onclick` (`runScripts: 'outside-only'`): drives assert the attribute, then call the handler — a `.click()` on such a button is a silent no-op, which is how the first MRD-8 toggle assertion failed.
- `test/visual/print-check.mjs` had called `kbPrintSection_` since Phase 2 renamed it, so it threw before measuring anything; repaired, it now reads `--ink` on `<body>` too (the reading that could never see g168) and measures a card print. The visual fixtures carry Card 5 (`manual-fixtures.mjs`).
- Bite-checks across the phases all BIT except recorded equivalent mutants — Phase 8's `cp.appendix` guard in `kbManualCardFor_` (an appendix letter gives `man-c-NaN`, which matches no card either way).

## Cycle 24 — manual and packet corrections, feedback in the reader bar (2026-10-12)

- MRD-10 DOM drives the bar's feedback: no section carries a feedback row; the three buttons name the section in view; a vote is disabled in flight, a late answer never paints the section now in view, a section scrolled back to shows its vote pressed, and a failure (thrown or `success: false`) gives the buttons back. Six bite-checks, all BIT (the repaint guard, `r.success`, the failure reset, the remembered vote, the bar paint, a row put back in a section).
- Old-behaviour encodings updated with the change: the M2 DOM drive (a bar per section → none; Suggest an edit from the bar), the print-block pin and the one-home pin (`.kb-man-fb` is gone), the MP2-4 context stub, and print-check.mjs (now asserts no `.kb-feedback` prints).
- PK-2 pins the packets' once-per-packet rule for OPEN questions in both builders (`make_review_packets.py` and the Word model `packet_model.py`): check what was shown, excerpt, record, and point back. Three bite-checks, all BIT.
- PK-3 derives the packet ORDER rule from `spec.json`: a question that repeats a section an earlier question quoted sits directly after it, or among that question's other follow-ups, and every packet is numbered in order. Bite-checked twice (a follow-up separated from its source; numbering out of order), both BIT.
- PK-4 pins the packets' PASTE slot (a marked place for something only the operator has, the live Power Roster sheet): both builders draw it in the open question before the answer space, and the Power packet carries it. Two bite-checks, both BIT.
- PK-2 rewritten for the one `excerpts_for` that both builders and both question kinds call: shown before excerpting, a filtered excerpt whose rows a full section already showed becomes a pointer, one pointer per source; PK-3 treats rows of a section ("6.3~…") as a follow-up of the question that showed it in full. Bite-checked: the rows rule dropped, the rows rule applied to unfiltered refs, the Word model bypassing it, and a rows question moved away — all BIT. (`bite.sh --fn` scopes JavaScript functions only; the Python mutations ran unscoped on unique strings.)
- PK-5 derives the packet file-name map from `spec.json` (no name left for a dissolved packet; FAQ names only live packets) and pins `make_packets.sh`'s stale-file removal. Two bite-checks (a leftover C8-Oxygen name; the removal dropped), both BIT.
- PK-5 extended for the After Hours packet: no `p9` and no C9 file name, and its questions ride the Field Ops packet, marked ▲ for Parth Shah, each quoting Chapter 9.
- PK-3 also refuses a row carrying both a statement (`says`) and an open question (`q`) — the builders render only the `q`, which hid an edit for one rebuild. Bite-checked, BIT.
- The question merges: PK-4 now requires the paste slot in BOTH branches of both builders (the Power Roster slot rides the closed directory question; bite-checked the closed slot, BIT); PK-3's and PK-5's non-vacuity floors lowered to the merged packets' real counts (follow-ups and ▲ questions were folded into their sources).
- PK-6 pins the per-recipient packets: each `recipients` entry names a file, who it is for and ONE of only/skip; its marker is the one the packet's head explains and picks some but not all questions; `spec_for` keeps/renumbers; and the Markdown build, the Word model, the render loop and the stale sweep all walk ONE `BUILDS` list. Two bite-checks (the marker filter ignored; the sweep missing the cuts), both BIT. PK-5's sweep check follows `BUILDS`. Follow-up the same day: every packet ends on an unmarked "Anything else" row and `spec_for` keeps it in every cut (an only-cut included) — bite-checked by dropping `or closing(r)`, BIT.
- PK-4 now pins a LINK where the paste slot was (the Power Roster is a Google Sheet, so the packet links it): both builders draw `link` in both branches before the answer, neither still reads `paste`, the Word renderer makes it an `ExternalHyperlink` to its url, and the Power directory question links a Google Sheet. Bite-checked by drawing the link as plain text in the renderer, BIT.
- 2026-10-13: PK-6 now pins ONE packet per recipient — `recipient_builds()` merges a recipient flagged in several chapters into one build carrying every part (non-vacuous: Ozaire is in two), and `combined_spec` numbers each chapter's cut straight through with the group naming its chapter; PK-2 follows the group's chapter (`part`). New PK-7 pins the review PDFs: one per chapter a packet reviews, derived from the packets; a link survives only when its section is in the chapter, by build.py's anchor rule; the cover names the chapter; `make_packets.sh` runs it. Bite-checked: the merge made unconditional (PK-6) and every link kept (PK-7), both BIT.
- 2026-10-13 (follow-up): PK-6 pins ONE closing question in a combined packet — each part's close held back, asked once after every chapter's questions, citing each chapter's resources. Bite-checked by letting a part's close through, BIT.
- 2026-10-13 (handbook rename + HTML PDFs): the Node and DOM pins that named "CSR Procedures Manual" / "Procedures manual" follow the new name. PK-7 is rewritten for the HTML-printed PDFs (print-doc rules, one `:not(.print-sec,.print-doc)` so the card print keeps its specificity, a section rule riding its heading, diagrams fitted, fonts through the proxy WITH certificate checks); new PK-7 DOM drives make_review_pdfs.py's own KEEP_CHAPTER in jsdom — Chapter 10's two halves kept, p1 not a prefix of p10, links out made plain text. Bite-checked two ways (prefix match; localisation skipped), both BIT.
- 2026-10-14: PK-7 pins `DROP_FROM_FULL = ["apd"]` and the front-page wording; PK-7 DOM drives the full cut (`[null, ['apa']]` on the fixture): every part but the dropped one kept, its contents row gone, a link into it plain text without the chapter suffix. Bite-checked (the drop ignored), BIT.

## Cycle 25 E5 — the visual gate in CI (ST4) and the scripted close-out (ST5)

- **Pure harness:** the E5 pins. `ciVerdict` is DRIVEN (each failing kind, the
  200px threshold, a plain console.error not gated, a KNOWN entry excusing only
  its own kind and failing once stale, an unshot subset name failing); the subset
  names are checked against `shoot.mjs`'s SCENARIOS; `cycle-closeout.mjs` is run
  as a CLI over fixture trees built in a temp dir (`--root`), so its file writes
  are observed rather than inferred — Score History append (quoted CSV, unicode
  minus, `|` escaped, hand rows untouched, idempotent), the HISTORY-owed check
  (including `Cycle 240` / `Cycle 24post` not matching 24), metrics ahead of STATE,
  and `--close` (preview writes nothing; STATE verbatim at the top of HISTORY; the
  carried bullets with their sub-lines; struck items not carried; the refusals).
  The real tree is `--check`ed too, so a stale standing fails the harness as well
  as CI.
- **The F69 pin** now looks for the shared `RUNAWAY_PX = gate.RUNAWAY_PX`.
- **The CI job** is the first in this repo to run Chromium. A local run uses
  `/opt/pw-browsers`; CI uses Playwright's own download, a different Chromium
  build and different system fonts — a measurement that differs between the two
  is a KNOWN entry with the reason, never a loosened threshold.
- **CI was red for eight pushes and nothing here noticed (cycle 25 Batch 9 → E4).**
  The handbook step installed only `markdown`; `make_html.py` imports `bs4`. The
  F29 pin asserted "the one Python dependency" — a claim, not a measurement
  (g116). It now walks the step's scripts' imports (following local modules
  through `manual/`), drops the stdlib (`sys.stdlib_module_names`), and requires
  every remaining module to be pip-installed in the step, pinned. Lesson for the
  procedure: a local green is not CI's — read the workflow run after a push.

## Cycle 25 E6 — the Reference search signal (G4)

- **Pure harness:** seven E6 pins. The vocabulary builder, the term extractor,
  the recorder, the report and the hint are DRIVEN over stub sources (the
  recorder over a stub cache and lock, so the dedupe, the busy-lock skip and the
  lock release are observed); the extractor's PHI rule is pinned as a PROPERTY
  over hostile queries — every term out is a vocabulary entry — not only by
  examples. The vocabulary loader is driven to show a failed source is named
  and never cached, and its key hashes every builder it reaches.
- **Nets that moved:** S2's appender list gains `kbRecordSearchSignal_`, and
  its lock rule now accepts a `tryLock` on the SCRIPT lock (a best-effort writer
  that skips when busy still holds the lock for the append); RT-1 pins the
  purge's search-signal clause; ADM-04's Storage Health context carries
  `KB_SEARCH_SIGNAL_DAYS`.
- **DOM:** four drives — the admin block (flag, escaping, a cut window, an
  unread source, a failed load, an empty window), a non-admin manager never
  asking for it, the request hint and its failure line, and the typed search's
  `{ signal: true }` against the Issue suggestions'.
- **Visual:** two scenarios scroll the landing to the content request and the
  signal block, which no shot had reached. The first shot found the request
  row's topic and meta running together on one line — pre-existing, now a
  follow-on.
- **Follow-on (the request row):** fixed in CSS — the topic and its meta are
  block lines inside `.kb-land-req-body`. A DOM drive was written first and
  dropped: `boot.js` loads each partial's `<script>`, never its `<style>`, so
  jsdom's computed style cannot see the rule (the test failed for that reason,
  not the defect's). The pin is structural and says so; the layout was measured
  in Chromium (the meta's top below the topic's bottom, both at 1440 and 390).

## 25post rounds 4–5 — handbook images at full size, button screenshots on hover, the slideshow viewer (2026-10-22 → 10-23)

- **Pure harness:** the full-size pins (the app measures against the column
  cap it declares, `KB_FIG_MAX` equal to `img.kb-manimg-figure`'s max-width;
  the HTML viewer hides by `[hidden]` (g73) and never prints); the peek pin
  DRIVES `kbMd_` — bold round a peek, code inside one, and a hostile key, an
  icon key, upper case and an 81-character key all left as words — and drives
  `kbManualImagesValidate_` to refuse a `peek:` key the file does not carry; the
  HTML viewer's caption, slideshow and focus rules are source-pinned (the HTML
  handbook's script has no harness — it was driven in Chromium instead). The
  source pin requires every locator figure to be named somewhere and no bare
  "Edit Patient", "Process Payment" or "Patient Artifacts" left.
- **DOM:** the handbook-figure and article-image zoom drives (round 4); the
  slideshow viewer (name, count, caption, both steps and both arrow keys
  wrapping, the page slideshow kept in step, a slide still loading named, focus
  back on the slideshow, a lone figure's caption) and the peek popover (a pass
  is not a hover, one popover on the body, the image asked for only when shown
  and drawn at once from the cache, Escape heard by nothing under it, a tap
  elsewhere and a scroll hiding it).
- **Bite-checks:** eight, all BITE — the page not kept in step, focus left on
  the slide, no figure caption, a small slide not openable, Escape reaching the
  shell, the cache not used, the peek key charset loosened, and the server not
  counting a peek as a citation.
- **Visual:** `reference-manual-peek-light-wide` and
  `reference-manual-viewer-dark-wide`; the matrix's manual fixtures are
  refreshed from the round-5 export (0.2 and 0.10 carry peeks, 5.2 a
  slideshow). A peek shown in the same tick as `scrollIntoView` was hidden by
  the scroll that followed — the scenario shows it after the scroll settles,
  which is the rule working, not a defect.
- **Server manifest:** `kbManualImagesValidate_` revised (`split-manifest.mjs
  --why`).

## Handbook app HB1.1a — the rendering layer moved to a shared partial (2026-10-28)

- **The alias:** `harness.js` gained `CLIENT_ALIASES` and `readWebFile` — a
  read of `kb/script_kb.html` is `shared/script_manual_render.html` +
  `kb/script_kb.html`, in include order, so the ~250 pins that name the Reference
  partial kept working when 110 declarations and 301 style rules moved. The 39
  raw `fs.readFileSync(... 'kb/script_kb.html')` reads in `run.js` now go
  through `readWebFile`. The DOM harness keeps its own partial list and loads
  the two files separately, as `index.html` does.
- **The contract pin (HB1.1a):** nothing declared in both files, the shared file
  included first, and the shared layer's references to names Reference declares
  are exactly `KB_STATE` and `kbXrefOpen_` — a list that only shrinks; HB1.1b
  turns both into host hooks.
- **Visual:** all 72 Reference and manual shots taken on the old and the new
  code and compared pixel by pixel. 39 were identical, and 27 differed only
  below the noise threshold (the loading bar and anti-aliasing). Of the six with
  real pixel counts, four were run-to-run noise (a second run of the new code
  matched the old exactly). Two (`reference-manual-polish-pak-light-wide`,
  `reference-manual-diagram-full-dark-wide`) differed consistently, by 346 and
  172 scattered text pixels. A dump of every element's full computed style and
  box in both scenarios on both builds was IDENTICAL (1,307 and 1,596
  elements), so that residue is rasterisation, from the page's two extra
  `<style>`/`<script>` elements, not a style or layout change. Method worth
  keeping: a computed-style dump settles what a pixel diff cannot.
- **Left for HB1.1b:** the two `.kb-article .kb-diagram svg.kbdg` rules, plus the
  mixed selector lists (render and reader selectors in one rule), stay in
  Reference's styles.

## Handbook app HB1.1b — the reader screen behind MANUAL_HOST (2026-10-28)

- **Moved:** 105 declarations (the reader screen, the cross-reference system and
  their pure helpers) and 179 style rules into `shared/script_manual_render.html`.
  The CSS order was checked against the file as it stood BEFORE HB1.1a, every
  pair in both directions (the new rules land after HB1.1a's): all 915 original
  rules accounted for, no new flip that two rules could both match.
- **Tests that changed, and why:** five sandboxes now take the real contract
  through `manualHostInto_`; the tests that seeded `KB_STATE.manualParts` /
  `.trail` / `.manualMeta` seed `MANUAL_STATE` (the field moved, the behaviour
  did not); nine assertions on emitted `onclick` and source text read
  `MANUAL_HOST.printSection(…)` / `.openItem(…)` / `.printAllCards()` /
  `.savePrefs(…)` / `.prefs()` instead of the Reference names; MRD-7 finds the
  reader bar's ≤720px rule in the shared file's own block; `extractFnFrom` stops
  at `</script>`; `scripts/manual-xref-report.mjs` reads the scorer from both
  partials (`READER_PARTIALS`).
- **The contract pin (HB1.1a/b):** the shared file names nothing Reference
  declares and no `KB_STATE`/`KB_DRAWER`; called hooks = declared hooks =
  installed hooks; a misspelt hook throws and an uninstalled host is idle
  (driven); Reference reads `MANUAL_STATE` for `manualMeta` and `manualPart`
  only; the reader's styles moved and the admin import's stayed.
- **Bites:** seven, all BITE — the reader naming a Reference function, reading
  `KB_STATE`, a hook left out of the install, a declared hook nobody calls,
  `install` ignoring a misspelt hook, Reference reading a reader field on
  `KB_STATE`, and (DOM) the `openItem` hook made a no-op, which MRD-5 DOM catches.
- **Visual:** the 72 Reference and manual shots taken on HB1.1a's code (a git
  worktree, so the working tree was never stashed) and on HB1.1b's: 43
  identical, 23 below the noise threshold, one 5-pixel spot, five with text-pixel
  residue. Those five (codes, compact drawer, HCPCS, polish-pak) have identical
  computed styles, boxes and text on every element, old and new (959 to 1,604
  elements each). The visual CI gate passes.

## Handbook app HB1.1c — the shell-needs contract (2026-10-28)

- **HB1.1c pin:** the shared file's SHELL NEEDS header must equal what the code
  uses — the top-level names (and `global.X =` exports) of every other partial
  `index.html` includes, plus the public server functions called as `.name(` —
  with one named exception (`pad`, a local that shares `script_core`'s name; the
  pin re-checks it is still a local).
- **Sweep:** no tool reads `kb/script_kb.html` for moved code any more; the export's
  xref-report docstring names the shared partial.


## Handbook app HB1.2 — the second project, copied and driven (2026-10-28)

- **HB1.2-a** runs `scripts/handbook-sync.mjs --check --json`: the copies are
  current, the environment Handbook.js supplies is exactly four names, the six
  `tt…_` renames are the six served endpoints, CONFIG never ships, the
  generated file declares no public function, the client copies are byte copies
  under one banner line, and CI runs the check after `npm ci` with acorn declared.
- **HB1.2-b** builds a temp tree three ways through `--root`: the real tree
  builds (control); a write added two hops inside a copied reader is refused and
  named; Handbook.js reaching CONFIG is refused; a `tt…_` name with no original
  is refused.
- **HB1.2-c / -d** load `kb_shared.js` + `Handbook.js` into a vm over fake
  Session / Properties / Spreadsheet / Cache services with a read counter:
  published handbook sections only (no draft, no Reference article), a draft
  cross-reference is "Not found.", a Reference one is refused without a read,
  What's new skips a draft's change; the parts read is served from cache the
  second time, an anonymous caller is refused before any read, an unset
  `HANDBOOK_KB_SS_ID` is named and not cached, a missing KB tab is named.
- **HB1.2-e:** the public surface (every function not ending `_` in the
  hand-written files) is an exact list that covers every server call the shared
  reader's SHELL NEEDS header names; the manifest is domain access, run as the
  deployer, two read-only scopes; `filePushOrder` loads the copy first.
- **Bites: 9/9** — admin everywhere, the manual-only guard dropped, an error
  cached, the cache never hit, `setProperty` off the write list, ANYONE access,
  What's new ungated, the walk ignoring Handbook.js's declarations, a stale copy.
- `scripts/lint-server.mjs` now resolves each project's global scope on its own
  (`advancedServiceGlobals(dir)`; the F-50 pin calls it with a directory).
- **HB1.2 follow-up (CI):** the pushed HB1.2 run failed in the dependency-free
  floor — HB1.2-a/b spawn the sync, which imports acorn, before `npm ci`. Those
  two pins now go through `testNeedsDeps`: a visible `SKIPPED` line (and a count
  under the summary) in the floor, and CI re-runs the harness after the install
  with `REQUIRE_DEPS=1`, where a missing package fails. HB1.2-a asserts that step.

## Handbook app HB1.3 — the frame, driven (2026-10-28)

- **DOM (runDom.js, "HB1.3 — the handbook app's page")** boots the WHOLE page —
  `handbook-app/index.html` with its includes expanded — in jsdom over an
  auto-answering fake `google.script.run`, a fake IndexedDB over one Map (so a
  second boot sees what the first kept) and a fake `google.script.history`
  (entries JSON-copied: the page's objects are another realm's). Seven drives:
  home (chapters, news, contents dots, version, the replaced first entry); the
  department and a later visit; a contents row → reader + pushed `s`, Back and
  forward without a push; `?s=` incl. a subsection, an unknown one toasting
  through the page's own stack; the kept copy (no full read on a matching
  stamp, a re-read on a new one); a failed read falling back to it, or naming
  the server's error; Escape through the copied shell, then the contents.
- **Pure (run.js, "HB1.3")** — a: the page's pure helpers (visit step, news,
  tree, link round trip); b: every contract hook installed (read from the
  contract, not listed); c: the server's stamp (cache-only while warm, moves
  with a section) and doGet's `?s=` filter; d: every literal `getElementById`
  in the copied code is created by it or present in the page; e (eslint +
  jsdom): no-undef over the assembled page, the browser's globals DERIVED from
  jsdom's window plus `global.X =` exports and `typeof`-tested names.
- **HB1.2-b** now also drives the page walk's refusals (a `KB_STATE` reach, an
  unserved server call) and shows a Reference helper that does not reach its
  state IS copied. The sync needs `eslint-scope` too (a declared devDependency).
- **Bites: 12/12** — seven pure (visit, news window, a hook left default, a
  fixed stamp, any `?s=`, no toast stack, an undeclared page name) and five DOM
  (kept copy unused, no pushed link, no kept fallback, department not first,
  Escape unwired).

## Handbook app HB1.4 — search and feedback (2026-10-29)

- **Pure (run.js, "HB1.4")** — a: `kbFeedbackEntry_`, the one check both writers
  apply; b: the app's `kbFlagItem` driven (row shape, tab created with Team
  Tools' headers, a refusal writes nothing); c: the app's search driven
  (Reference hits dropped, the mirrored synonyms widen it, the signal in
  `KbSearchSignalHb` with the apostrophe, never `KbSearchSignal`, deduped, only
  typed searches); d: structural — the hand-written server's only write calls
  are `appendRow` and `insertSheet`, onto the two tabs; e: `kbMirrorSearchConfig_`
  driven (created, text cell, unchanged → no write, a failure → false) and its
  three callers and three client warnings; f: the signal report over both tabs.
  `hbServer_`'s fake sheets now record `appendRow` / `insertSheet`, and its
  `formatDate` honours the time pattern.
- **DOM** — the search box (handbook-only results, the signal flag, push then
  replace, a number jump that opens, Back to the results, a failure named);
  a slow answer dropped for a later search and for a section opened since; the
  bar's vote reaching `kbFlagItem` and Suggest opening Reference's dialog. The
  fake server takes `{__delay, value}`; recorded arguments are JSON copies.
- **Existing pins updated for the splits** (test doubles of the old shape):
  auto-tag sanitize-on-read, A7, RT-1's purge, S2's text writers (twelve), the
  import sandbox (`kbMirrorSearchConfig_` stub — a re-import still writes
  nothing, because the mirror writes only on a change), E3, E6 ×2, X1's
  shrink-only list (`kbFlagItem` has a fixture now), the manifest.
- **Visual** — `build.mjs` also writes `page-handbook.html`; nine `handbook-*`
  scenarios (home light/dark/phone, department, `?s=`, search wide/phone,
  phone contents, the suggest dialog), three on the CI gate.

## Handbook app HB2.1 — people (2026-10-29)

- **Pure (run.js, "HB2.1")** — a: the people helpers (an address as the key, a
  name read from it, the admin list defaulting to the deployer, an edited header
  read as nothing, standing, and when a changed choice asks again); b: a first
  visit driven end to end in `hbServer_` (the admin marks a manager — the tab is
  created; a reader chooses; the manager confirms; an unchanged save writes
  nothing; "not my team"; the KB untouched); c: the gates (admin-only,
  their-own-team, no self-manager, a real manager and chapter, a refused caller
  never takes the lock, a busy lock is said); d: an unmarked manager's people
  "choose again", a remove deletes the right row, unset / unreachable / edited
  header as three answers; e: structural — `People.js` never reaches the KB,
  and every public writer checks its caller, then writes only inside
  `hbWithLock_` after a fresh read. `hbServer_` now opens two spreadsheets by
  id, records `setValues` and `deleteRow`, fakes the lock and the deployer, and
  takes the caller per call (`sb.__email`).
- **DOM** — a first visit (prompt, badge, the profile form, Save's arguments, the
  repaint, the reading department set); a manager confirms while an unsaved
  department survives (g141); the admin adds a manager, a refusal keeps the
  typed address, Remove asks first, and an unsaved department survives the
  profile's own repaint; a saved department seeds a browser with no reading
  choice and never overrides one; unset, a failed load and Back. (The last two
  were added when their bite-checks reported NO BITE: the confirm action never
  repaints the profile, so the first drive could not see the dirty guard.)
- **Visual** — `handbook-people-light-wide`, `handbook-people-dark-mobile`,
  `handbook-firstvisit-light-mobile` over a `HB_PEOPLE_VIEW()` fixture of
  invented people.

## Handbook app HB3.1 — the quiz engine and the question bank (2026-10-29)

- **Pure (run.js, "HB3.1")** — a: the engine driven over single, multi-select
  and true/false (a multi answer right only as exactly the set; the stripped
  shape whitelist-built; the review gives explanation and section, never the
  key; the refusals); b: `manual/quizzes.py`'s limits, types and id rule pinned
  equal to the app's, CI runs its self-test and the export runs the check; c:
  the import driven over the fake book (a check writes nothing; the tab created
  with text columns formatted before the write; a re-import writes nothing; an
  older file keeps the stored quizzes; an empty list clears them; four kinds of
  bad quiz and a duplicate refuse the file); d: the dialog's quizzes line. The
  three Team Tools quiz pins and TRN-1 pass unchanged over the delegating
  functions (their sandboxes now load the engine); S2's raw-text writer list
  gains `kbManualQuizzesWrite_`; M2-E1 reads the bundle's `quizzes` field.
- **Python** — `manual/quizzes.py --check`: the good bank and 20 refusals, run in
  CI's handbook step.

## Handbook app HB3.2 — taking a quiz (2026-10-29)

- **Pure (run.js, "HB3.2")** — a: the helpers (a broken quiz row counted, never
  served; Passed read as a word; the standing — three fails lock for 24 hours
  from the last, a pass or a later reset starts over, another quiz's reset does
  not); b: a reader driven end to end in `hbServer_` (the list, the stripped
  questions, a wrong submit's review with no key, three fails lock, a fourth
  refused and NOT recorded, a pass after a reset, the refusals, the KB untouched);
  c: the reset gate (a pending request's manager, another manager and the reader
  refused; the confirmed manager and an admin allowed; the attempts kept) and the
  lock-out list, unset vs unreachable; d: structural — Quiz.js only appends, the
  KB is read for ManualQuizzes only, caller then lock then append, and the engine
  is Team Tools', copied. `hbServer_` now loads Quiz.js.
- **DOM** — the quiz bar on its section only; the list by chapter with the
  reader's standing and a locked quiz disabled; a sitting (unanswered refused;
  answers sent in the original order whatever the shuffle; the review's
  explanation and section link, no option text); the shuffle over a seeded random
  (permutations, true/false fixed, answers map back); locked, and a manager's
  lock-outs with Reset; a failed list load, a dropped late answer, Back to a quiz.
- **Visual** — `handbook-quizzes-light-wide`, `handbook-quiz-take-light-mobile`,
  `handbook-quiz-result-dark-wide`, `handbook-quizbar-light-mobile`. Reading the
  first found a raw section id for an unpublished section and an enabled-looking
  disabled button — both fixed before commit.

## Handbook app HB3.3 — training plans and team quizzes (2026-10-29)

- **Pure (run.js, "HB3.3")** — a: the helpers (JSON rows with a broken one
  counted; the latest read mark wins; an author's team — the admin everyone, a
  manager their confirmed people, anyone else nobody; recipients by name or
  department; every refusal of a plan; a team quiz's section must be published;
  overdue); b: a manager's quiz and department plan driven end to end — their
  own person in that department gets it, another manager's person and their own
  person elsewhere do not; the team quiz listed, keyless and takeable only for
  the recipient; marks and a pass make it done (unmarking undoes); the admin's
  department plan reaches both teams; a newly confirmed member picks plans up at
  read time; Team training's payload; the KB untouched); c: the gates (a reader
  refused before the lock; another manager cannot edit, poach or borrow a quiz;
  the admin can; archiving a plan or a quiz; a mark names a published item;
  unset); d: structural — no KB reach, caller → lock → write. `hbServer_` loads
  Training.js and fakes `Utilities.getUuid`.
- **DOM** — My training (progress, Overdue, labels, Mark as read reaching the
  server and ticking the item in both plans, a reader asks for no team data, a
  quiz item opens the sitting, Back); the quiz editor (the `*` rule refused on
  the page, a server refusal kept in the editor, a true/false question, the
  save and reload, Escape asking first); the plan editor (prefill, add each item
  once, remove, departments and people, the exact payload, the reach toast);
  `hbParseOptions_` and its inverse. (jsdom: an attribute selector over a value
  with `&` and `—` matched nothing — the drive selects by `.value`.)
- **Visual** — `handbook-training-light-wide`, `handbook-training-dark-mobile`
  (on the CI gate), `handbook-quiz-editor-light-wide`,
  `handbook-plan-editor-light-mobile`. Reading the editors found `.hb-pp-l`'s
  row basis (14em) becoming HEIGHT in the editors' column layout — fixed.

## Handbook app HB3.4 — sign-offs, team progress and reminders (2026-10-29)

- **Pure (run.js, "HB3.4")** — a: the helpers (the latest mark with its
  version; the latest retraining change to a section or a chapter's sections;
  the three sign-off states; the reminder picks — once a day; the email
  escaped); b: "I've read this" records the version, a retraining-flagged change
  after it asks again and the plan item is not done until re-signed, an
  unflagged change only notes "changed"; c: the manager view per person and the
  reader refused; d: reminders — refused to anyone but the owner, nothing sent
  while off, one email per overdue reader per day with the link, a failed send
  counted, the installer replacing its trigger. `hbServer_` loads Reminders.js
  and fakes MailApp and ScriptApp; `hb34World_` takes its OWN copy of the
  Script Properties (a shared one leaked a reminder record between tests).
- **DOM** — the bar above a section (sign, Undo, the retraining ask, a refusal
  kept with its toast, no store → no button); My training's "Changed — I've
  read it again" reaching the server and the bar agreeing; Team training's
  progress table (overdue marked, the cells, Details, Copy table as formula-safe
  TSV, `hbCsvCell_`, a failed load said, a reader never asks).
- **Visual** — `handbook-signed-dark-wide`, `handbook-progress-light-wide`,
  `handbook-progress-dark-mobile` (on the CI gate); the retraining ask rides
  `handbook-quizbar-light-mobile`. Reading the wide shot found the table wider
  than its column (nowrap headers, "To re-sign" clipped) — headers now wrap; the
  phone shot shows two columns, so a narrow screen says the table scrolls.

## Handbook app HB2.2 — bookmarks and notes (2026-10-29)

- **Pure (run.js, "HB2.2")** — a: the helpers (a bookmark to the top once, off,
  capped, junk dropped; a note's limits; the merge — later wins, a deletion
  wins and is kept, a tie keeps the first; the reader's Notes rows, a bad one
  counted); b: bookmarks in the account (a published section with the
  handbook's title, one row per reader, an unreadable list said, unset); c:
  notes sync driven — merge both ways, only changes written, bad entries
  refused, another reader's notes untouched, forgetting empties only the
  caller's rows; d: the gates (no account, before the lock, busy, unset vs
  unreachable, the KB untouched); e: the page's merge equals the server's on
  the same cases, and the export round-trips through the import. `hbServer_`
  loads Saved.js and its fake range gains `clearContent`.
- **DOM** — the reader bar's star (account; a refusal; Saved lists, removes,
  opens; Back; unset keeps the list in the browser and asks nothing); a note
  (the editor, saved in the browser with no server call, "Your note", Escape
  asks, Delete leaves a tombstone); sync (the warning first, the box shows what
  IS, the browser's notes up and the account's down, a save sends one note, a
  failed one stays and says so, off removes the account's copies, on at boot
  sends once); export and import (titles, no tombstones, newer wins, the count,
  a stranger file refused). Two older drives now allow the note button on the
  bar (HB3.2's quiz bar, HB3.4's no-store case).
- **Visual** — `handbook-saved-light-wide`, `handbook-saved-dark-mobile` (on the
  CI gate), `handbook-note-light-mobile`. Reading them: "Remove" borrowed the
  star's warning colour, and "Delete note" wrapped in the phone's footer — both
  fixed.

## Handbook app HB2.3 — display settings and read aloud (2026-10-29)

- **Pure (run.js, "HB2.3")** — a: the prefs cleaned to their ranges; the
  defaults put nothing on `<html>`; every attribute the page can produce passes
  `index.html`'s head filter (read from the file) and has a rule in the
  stylesheet — the page decides, the head applies, and neither can drift
  unseen.
- **DOM** — the Display panel (each choice on `<html>` at once and kept; the
  font downloaded only once chosen; Reset clears it all; Done closes); the head
  applies kept attributes before the page script (and refuses a non-`data-hb`
  name, a value with markup, the theme attribute; a broken store opens the page
  anyway); read aloud over a fake `speechSynthesis` (title first, one block
  marked, Pause/Resume, the end clears, Stop cancels and a late `onend` speaks
  nothing, navigation stops it, no speech → no Listen); the voice and speed
  reach the utterance; `hbSpeechChunks_` — sentences, comma splits, a long run
  cut, and "3.1" / "$1.50" never a sentence end (the drive caught the first
  version reading section numbers in pieces).
- **Visual** — `handbook-display-light-mobile` (on the CI gate),
  `handbook-large-dark-mobile`, `handbook-large-light-wide`,
  `handbook-reading-light-wide`. The largest text at 390px overflowed 6px
  through the department picker (a flex item without `min-width: 0`) — fixed;
  it also squeezes the shared reader's chapter index (`.kb-man-ix-t`), the
  pre-existing masthead defect already on the follow-on list, so that scenario
  is not gated. The fake speech is DEFINED on `window` in the shot (Chromium's
  `speechSynthesis` cannot be assigned).

## Handbook app HB2.4 — keyboard and screen reader; axe on every handbook screen (2026-10-30)

- **Visual (`shoot.mjs --axe`)** — axe-core, pinned, over every `handbook-*`
  scenario (WCAG 2.1 A + AA); a CI step in `visual-layout` after the layout
  gate (`!cancelled()`), its report in the failure artifact. Its first run
  found: no document title; the Profile button's name not containing its
  visible text (the badge count — an `aria-hidden` child is still visible text
  to that rule, so the count moved to `::after attr(data-n)`); the bar's
  previous/next names not containing their visible label; the accent at 4.4:1
  under white text and on links; overflowing tables a keyboard could not reach
  — one only after a text-size change, so the page re-measures then. A new
  scenario, `handbook-slideshow-dark-mobile`, steps a slideshow and lays out
  overflowing tables on a phone.
- **Pure (run.js, "HB2.4")** — a: the pin is exact, the mode's tags, its
  handbook filter, its two failing exits, the CI step and artifact, the
  `.gitignore`; b: `--accent-ink` on html and body, dark untouched, every
  palette's accent paired with its darker one, the modal button and reader
  links on it; c: the title, `main` not a live region, the skip link, the
  badge drawn, focus calls on navigation, the re-measure on a display change.
  V-8, the gallery markup and MRD-3's bar-name assertion were updated with the
  change.
- **DOM** — focus to the section heading after a contents click and after a
  link open, to a view's heading, never on Back, and never pulled back by a
  later scroll; the narrow contents' focus in and back (Escape, a tap outside,
  a second press; a stray Escape moves nothing); the slideshow's announcement
  (never on load, place and caption, counter hidden); a table's Tab stop only
  while it overflows (jsdom has no layout, so the wrapper's widths are
  stubbed) and re-measured on a text-size change; the title, skip link,
  landmarks, `main` without `aria-live`, the drawn badge.

## Handbook app HB3.5 — the first official quizzes, drafted (2026-10-30)

- **Python (`quizzes.py --check`)** — a draft is checked clean and not exported;
  `drafts()` names it; a broken draft still fails; no status and an unknown
  status are refused (23 refusals in all).
- **Pure (run.js, "HB3.5")** — a: every quiz in the bank says draft or
  published, the check refuses anything else, only a published quiz reaches the
  export, the export names the drafts; b: the drafted quizzes, resolved the way
  the export resolves a section token, pass Team Tools' own import check
  (`kbManualQuizzesValidate_` and the engine) as they stand — about ten
  questions, 80%, every question in its own chapter.
- **Export** — `export_reference.py` ran clean over the bank: "0 (0 questions,
  every section verified); 2 draft(s) checked, not exported".

## Handbook app HB4.1 — the form library (2026-10-30)

- **Python (`forms.py --check`)** — the good list (sections resolved in
  order, the PDF a data URI byte for byte) and 14 refusals: id, duplicate id,
  title, long summary, no section, a missing section, a section twice, a path
  outside `forms/`, a non-`.pdf` name, a missing file, non-PDF bytes, too large,
  one file for two forms; a refused form is never exported (the first run
  caught one that was — a long summary failed the check but the form still
  went out).
- **Pure (run.js, "HB4.1")** — a: the mirrored limits and key rule, the CI
  step, the export's check over the repo's `forms/`, every listed file a PDF
  under the cap that Team Tools' `FORM_CATALOG` also names; b: the import's
  own check driven (null = an older file; eight refusals; a duplicate key);
  c: the import over a fake book — a check writes nothing, the PDF split under
  the cell limit and rejoined byte for byte, parts 0..n-1, text columns `@`,
  the audit row, the catalog read back, a re-import writes nothing, a title
  change rewrites, an older file keeps them, an empty list clears, a bad form
  refuses the file, an edited header throws; d: the handbook server — links to
  published sections only, no bytes in the list, one form served, "not in the
  library" and "could not be read" apart, a damaged form and an edited header
  said, the anonymous refused; e: one pinned pdf.js on cdnjs, the same build in
  the harness and routed, `isEvalSupported: false`, the worker as a plain
  script, called only from the viewer, never at page load. The driven import
  tests' sandbox list gained the five form functions; S2's raw-writer list,
  the handbook's public-surface list and M2-E1's bundle shape were updated.
- **DOM** — the Forms page (rows, section links, Open/Download, Back, a
  failed read said, an empty library); the bar offers only the forms naming
  that section; the viewer draws every page as a named image, gives pdf.js a
  copy of the bytes with eval off, and fetches once per visit; pdf.js failing
  to load, a missing form and a viewer closed before its answer; Download's
  file name and message, a safe file name, a failed read as a toast — and the
  list it was pressed in survives (the first version wrote the message over
  the reading area).
- **Visual** — `handbook-forms-light-wide`, `handbook-form-view-dark-mobile`
  (the real PT/OT Rx drawn by pdf.js, served from `pdfjs-dist` in place of
  cdnjs) and `handbook-form-bar-light-wide`; all three pass axe.

## Handbook refresh HBR1 — the frame and home (2026-11-02)

- **Pure (run.js, "HBR1")** — a: the shelf's count (drawer opens of handbook
  sections only, the window's first and last days, the previous window's edges,
  tomorrow and an unreadable day dropped, a tie for the top section to the lower
  id, the calendar arithmetic); b: `hbGetShelf` driven over 9,700 KbViews rows —
  every drawer open of a busy month across chunks, the 30 before, no rep in the
  answer, the read stopping at the first chunk past 60 days, the cache, an
  absent tab as zero, a failed read said and never cached, the anonymous
  refused; c: the tab and columns Team Tools writes, and the `drawer:` context
  its drawer stamps; d: home's pure helpers (the read share, the shelf's books in
  both views, Continue reading, Due for you's order, initials, greetings, spine
  names, a change in words). F69's structural pin follows the measure's new
  vertical branch; the public-surface list gained `hbGetShelf`; the sandbox's
  spreadsheet answers a timezone.
- **DOM ("HBR1")** — the shelf's On calls (names, fills, the busiest, a spine's
  name and card, no rep) and My reading (a re-read section unread, focus kept on
  the toggle, a spine opens its chapter); too few lookups and a failed read;
  Due for you's order and the rail's counts and shares (none invented when a
  source failed); Continue reading's pick and Resume; home's search handing over
  to the bar's with the words and the caret while a late answer patches its own
  box (g141); the rail's and tabs' `aria-current`, home's paper, the router's
  openings (one per group, never one the reader cannot open), the phone's
  Search. Four older DOM tests moved to the new frame with their intent kept
  (the picker on Profile; one grid with the reader's tile first; the Profile
  button's initials and its name). jsdom's selector engine did not match an
  attribute value holding an em dash — the test finds those by value.
- **Visual** — `handbook-shelf-me-light-wide` and `handbook-home-dark-mobile`;
  the existing `handbook-*` screens re-shot on the new frame. The squeezed-text
  measure now reads a vertical label (a spine's name) along its height — it had
  flagged "Field Operations" as a 14px column.

## Handbook refresh HBR2 — the section page and search as a page (2026-11-02)

- **Pure (run.js, "HBR2")** — a: `hbRequestTopic` driven — a missing tab made
  with Team Tools' headers, the row's shape (the reader by address, the topic as
  text behind an apostrophe, no note, the Query column blank), appendRow only, a
  fraction kept as text, an empty, an over-long (refused, never cut) and an
  anonymous request refused with nothing written; b: the tab, headers and topic
  limit equal Team Tools', and the page sends the topic, never the search.
  HB1.4-d's structural list of the app's writes names the new append (three
  tabs, four appends); the public-surface list gained `hbRequestTopic`.
- **DOM ("HBR2")** — the side column beside a section (the quiz with where the
  reader stands, the form, the numbered headings with their anchors, each
  referenced section once by title), its column emptied off a section, the
  toolbar's quiz and form pills; the search page (the best match, the chapter
  crumb and colour, filters with counts that narrow and restore, nothing to
  narrow for one chapter, none said with the offer); Suggest a topic (the dialog
  starts empty though the search held a name, an empty topic refused in it, the
  trimmed topic alone sent, a refusal said).
- **Visual** — `handbook-chapter-light-wide` (a chapter at its top: the banner
  and the column) and `handbook-suggest-topic-light-mobile`. Measuring found the
  banner shrunk to 44px — `overflow: hidden` drops a flex item's automatic
  minimum height in the reader's flex column — and the chapter index in two
  squeezed columns on a phone (its `@container` query had no container on this
  page).
- **A red that did not reproduce** — CI on the HBR1 block commit failed once in
  `counts.mjs --check` with "1 failing of 353" while the same job's DOM step had
  passed; two local full runs and the next push were green, and the log could
  not say which test. `counts.mjs` now lists the failing tests' names when a
  harness is red, and the HBR1 typing drive waits on its conditions (the shelf
  drawn, the results showing) rather than on 20 ms and 80 ms margins over a
  60 ms answer and a 300 ms debounce — the likeliest race a loaded runner loses.
  Both of its bites were re-run and bite.

## Handbook refresh HBR3 — quizzes as cards, one question a screen (2026-11-11)

- **Pure (run.js, "HBR3")** — a: the card rule (`hbQuizCard_`: pill, ring, red
  ring under the pass mark, line, action, no action without the Handbook
  spreadsheet), the filter (`hbQuizFilter_`: To do keeps a locked quiz) and the
  progress strip; b: `hbResultRows_` — every question in the order seen with
  what the reader chose, a miss alone carrying its explanation and section,
  never an option not chosen (TRN-1); c: the CSS rules (the hidden inputs inside
  a positioned label — g171) and `lastMs` on the standing.
- **DOM ("HBR3")** — the cards, the filter and More quizzes; the stepper (Next
  refuses without an answer, Back keeps the choice, Submit on the last) and
  Leave (straight back with nothing chosen, asks otherwise, records nothing);
  the result. The two HB3.2 drives were rewritten for one question per screen.
- **Visual** — five scenarios (the cards dark on a phone, the To do filter, a
  sitting on its second question light and dark, the result on a phone); the
  result hook answers one question at a time. A phone wrapped the result rows'
  ✓/✗ onto their own line — found by looking, now a grid.

## Handbook refresh — no gradients (2026-11-11)

- **Pure ("Handbook flat")** — the handbook app's own styles carry no
  `linear-gradient` / `radial-gradient`; the only fills allowed are the score
  ring's conic fill and the shelf spines' hard-stop level, each matched by
  shape. Written after the six fades were flattened; an apostrophe in its first
  name broke the test file's string and the spine pattern was first too strict.

## Handbook refresh HBR4 — Training, Profile & team, Saved, Forms, Display (2026-11-12)

- **Pure (run.js, "HBR4")** — a: `hbTeamTiles_` driven (on track needs no
  overdue plan AND nothing to read again; overdue and re-reads are counts, not
  people; the pass rate is null with no quiz, never 0%); b: `hbFormPageIndex_`
  (the last page whose top is within 8px of the scroll — pinned purely because
  jsdom gives every page offsetTop 0); c: `.hb-vh` is not absolute (g171), a late
  row is a rule and not a tint, the head script applies the theme, the System
  swatch is split without a gradient. HB2.3-a's cleaned prefs gained `theme`.
- **DOM ("HBR4")** — Training (a manager opens on My team, a reader sees no
  switch, the tiles, the table cells in words, plans as cards); Profile & team
  (the card's initials, a join request as a card answered by Confirm, the grid,
  the Display row following a change); Saved and Forms (the chapter on a
  bookmark, the star named for a screen reader, the sticky note, chips per
  section, the viewer's page count); the head theme before the page script.
  The HB2.3, HB2.4, HB3.3 and HB3.4 drives were updated for the new markup (the
  size slider, "Reaches", the table cells).
- **Visual + axe** — three scenarios (training wide, Display dark on a phone,
  the form viewer). Axe failed twice and both were fixed: the red and amber
  chips over a late row's tint in dark mode (now an inset rule), and the form
  viewer's scrolling body (now a focusable, labelled region). Looking found plan
  cards stretched tall by a flex-basis that became a height in a column.
- **Bites** — 12 of 12; five were first refused by `bite.sh` for a double quote
  inside the mutation and re-run with `\x27` escapes.

## Script Property consolidation — the PTO accrual ledger tab and one run ledger (2026-11-02)

- **Pure** — F17's record half now drives the real reader, writer and move over
  a fake ADP sheet (`accrualLedgerTabCtx_`): one row per rep rewritten in place,
  every cell written formatted '@', no per-rep property written, a legacy key
  folded into the row and read beside the tab (the higher figure per month), an
  unreadable row claiming no coverage and never overwritten, a failed tab read
  leaving the legacy copy with no coverage. A new drive of the move: copied,
  read back, deleted only where the tab covers the key; an unparseable key, a
  rep with a broken row and a read-back that lost the write each KEEP the key
  and say why; a second run finds nothing; the keep-12 floor and the two-decimal
  rule of `accrualLedgerCovers_`. A1 drives the one `AUTOMATION_RUNS` ledger
  (two jobs' stamps both kept, each under the A8 lock, a legacy key read beside
  it either way, the fold-read-back-delete move, an unverified move kept, and
  the shrinker's notes-then-oldest order). A structural pin orders the move's
  manager gate, owner check, lock and moves. FU3 drives the Storage Health
  clause that names what is still to move. **S2 gained a caller-chain check:**
  a plain-text appender that runs inside a locked job (`accrualLedgerWriteRows_`)
  may not take the ScriptLock itself (A8), so S2 now requires every chain of
  callers to reach a function that takes it before the call.
- Bite-checks: see the implement block.

## Operator round 2026-11-02, Batch A (2026-11-02)

- **DOM:**
  - A drive of the Scratchpad's pending style: a colour with nothing selected,
    then typing; a split inside a red run; an unused pending span; and the save
    carrying no placeholder.
  - A drive of a punch reminder: the button is offered only when the punch is
    allowed, one click records it from the Call Notes page, a stale reminder
    punches nothing, and a rest break has no button.
  - C-N4 now holds the auto-assign run in flight (`clearResponder`) and checks
    the busy look survives a list render.
  - A-7 checks the summary row comes before the controls and each heading names
    its order.
- **Pure:**
  - A-6 drives the per-list defaults (`drSortFor_`) and the Recently resolved
    order.
  - The sticky-reminder pin reads the new options object and the three
    reminders' punch wiring.
  - MRD-5 requires every `--on-warn` rule to sit on `--warn-fill`.
  - The escalation digest sandbox reads 30.
- **Visual:** the clock, deptreq, spanish, cn-log and cn-scratchpad scenarios
  measure clean.

## Operator round 2026-11-02, Batch S — the Scratchpad (2026-11-02)

- **Pure** — a driven server pin for pages over a fake sheet:
  - the legacy row 1 is `main`, and an older client writes row 1;
  - add, rename, the page limit, delete (never the last);
  - a save to a deleted page is refused with nothing written, and a load of one
    says so.

  The shared sanitizer cases gained checklists, highlights, h3 and links (http(s)
  only; data: and javascript: dropped). B-2c reads the page's row. The
  fixture-shape pin reads the page list's items against `scratchpadPageList_`.
  S2's raw-text writers name `scratchpadPageOp`.
- **DOM** — the client sanitizer twin carries the same cases. Two drives:
  - **Pages:** a switch saves the old page under its id first; a load
    overtaken by another switch is dropped; a deleted page's save moves the text
    to "Recovered text".
  - **Extras:** a checklist box ticks, a finished URL links (one being typed
    does not), Ctrl+click opens and a blocked open is said, Send appends to
    Issue as an input, Time inserts, Find counts and steps and its Escape stays
    in the find bar, and Ctrl/Cmd+Shift+S toggles the panel.
- **Visual** — the cn-scratchpad scenarios measure clean with the page bar and
  the wider toolbar.

## Operator round 2026-11-02, Batch B — email-tool tags (2026-11-02)

- **Pure** — a driven pin:
  - every Close Order reason (and Other) has its own tag, each surviving
    `sanitizeTagsArray_` unchanged;
  - the tool tags by update type, and none for a type without a tool;
  - no double tag, no archived tag, no ninth tag;
  - the reps' rule list without archived tags;
  - wiring: the tag rides the subformData merge before the write, both success
    returns carry the tags, and the card mirrors them.

  The auto-tag delivery pin now reads the filtered line for reps and the full
  one for the admin editor.

## Operator round 2026-11-02, Batch C — the Spanish Inbox (2026-11-02)

- **Pure** — four pins:
  - `resolveSpanishThreads` driven over a fake Gmail and sheet: the gate before
    any read, a selection over the cap refused whole, every read before the
    ONE lock, one fold read and one write, the covered thread idempotent, the
    unresolvable ones named, then the audit row, the id drop and the owner's
    Needs-you;
  - the sender-department index (mailbox over person, the map's order, never
    a domain), the safe wrapper naming a failed read, and both list readers
    carrying `senderDept` / `receivedMs` / `deptUnavailable`;
  - `getMySpanishAssignments` (gated, unconfigured said, an unreadable claims
    tab an error) and Needs-you reading through the same `spanishMyOpen_`;
  - the client's pure helpers: the day and department groups, the toast's
    "news only" rule and words, the bulk result text, the id list.

  The Needs-you drives (F14, E4) and the C-8 / SP-2 source pins moved to the
  shared reader; the SP-1 drive loads the shared coverage rule; the Spanish
  list sandboxes stub the department index; the display-cap pin reads the
  section renderer.
- **DOM** — three drives: multi-select (one call, ids in list order, busy,
  a failed thread stays selected and named, a refused call keeps everything);
  grouping (flat at the threshold, by day then by department, a closed group's
  cards not taken by Select all, a re-render keeping both); the badge and
  toast (silent baseline, news once, self-claims never, every nav form and the
  tab, an unreadable answer keeps the count, zero clears it).
- **Visual** — two scenarios, `spanish-grouped-light-wide` and
  `spanish-grouped-dept-dark-mobile`. The first run measured the phone
  overflowing sideways and a crowded card's requester squeezed to 4px; the
  card head now wraps.

## Operator round 2026-11-02, Batch E — Metrics folded away (2026-11-02)

- **Pure** — two pins: the registry (no Metrics tool; the Dashboard's and Call
  Notes' tabs; Team hidden and lighting Stats; the Spanish gate moved with it)
  with `resolveToolTab_` driven over the stale, bare, unchanged and unknown
  pairs; and a DERIVED check that every server Needs-you route and every client
  `enterTool('tool', 'tab')` literal names the tool that holds its tab.

  F8 (a mobile scenario per tool) dropped Metrics and asks the Stats tab for a
  phone shot; the Dashboard click-through pin names the Dashboard tool; the
  module-map floor follows the registry; the C-8 route pin names the Dashboard.
- **DOM** — one drive: the tab bar without a Team tab, the Team view lighting
  Stats, the switch's pressed state, `metrics` landing on the Dashboard (with
  and without a tab), Dept Requests under Call Notes, no Metrics nav item, and
  the answer-rate badge on both nav forms of the Dashboard and clearing from
  both. Every DOM drive that opened `metrics` now opens the tool that holds
  the tab.
- **Visual** — every scenario that named `metrics` names its tool now; the
  a11y name sweep visits Stats.

## Operator round 2026-11-02, Batch D — Dept Request folds (2026-11-02)

- **Pure** — one driven pin over `drTrxKey_` (the TRX forms, a name alone, two
  bare numbers) and `drFoldList_` (the fold at the first one's place, newest
  first; another department, a resolved request and a number-less request
  alone; the unanswered rule before, between and after a reply; an unknown send
  time), with the wiring (three open lists fold, Recently resolved does not,
  the key read off the fold).
- **DOM** — one drive: the fold's head and order, the toggle and its memory
  across a re-render, another TRX alone, and Mark resolved on a folded card
  patching it in place.
- **Visual** — `deptreq-fold-light-wide` (opened) and
  `deptreq-fold-dark-mobile`. The first shot stretched the fold's neighbours to
  its height; a list with a fold now aligns its cards to the top.

## Operator round 2026-11-02, Batch H — Employee Docs from a PDF (2026-11-04)

- **Pure** — five pins: the body line and the box (the line round-trips, the
  note is optional, a box is rounded and refused on a written document or a
  template, ten bad boxes refused); the PDF item and the read (the SHA-256 over
  the BYTES — real `crypto` behind the `Utilities` stub — type, magic and size
  refused; altered, missing and unreadable apart; the reader's gate); the issue
  and sign order (stored before the row, PdfKey, the byte check after the
  content gate and before any write, verify's unknown); the certificate
  (escaped, PNG-only signature, the endpoint's gate and its named conversion
  failure); the client geometry (percent boxes, drag and tap boxes, the note
  without the line). Moved: X1 (four reads gained fixtures and left the list),
  VIS-COVER (`myDocs` and `docsManage` are covered), SH-02 (the reader's Close
  is now the LAST footer button).
- **DOM** — three drives with a stand-in pdf.js (`hFakePdf_` — two pages,
  `getContext` stubbed): the reader (boxes on their pages, named inputs, box
  answers in the responses, the fingerprint line, a failed PDF said and Sign
  disabled, the signed view read-only with Certificate); the certificate viewer
  (drawn, Download on; a failure said, Download off); issuing (the toggle, a
  non-PDF refused, no file refused, a box drawn, renamed and removed, no
  template, the payload's PDF, name and boxes).
- **Visual** — four scenarios (`empdocs-pdf-sign-light-wide`,
  `-dark-mobile`, `empdocs-cert-light-wide`, `empdocs-issue-pdf-light-wide`)
  over hand-built one-page PDFs, served the local pdf.js; a scenario may now
  carry `{ wait }` for a post hook that draws pages. The first shots found the
  SHA-256 line running off the reader (now a wrapped fingerprint line) and the
  new box's label focus scrolling the page away from the PDF
  (`preventScroll`).

## Operator round 2026-11-02, Batch F — coaching 1-on-1s, cadence and screenshot (2026-11-04)

- **Pure** — five pins: the standing rule driven (a void or future row never
  counts, none on record is due, cadence 0 is off, due on the day, never-first
  ordering); logging's validation and the team (column M, offboarded and the
  manager out); the reminders (one Needs-you item, overdue only past a real
  date, the brief and the standalone digest on the one rule, no note in any
  email — driven with a note that must not appear); the endpoints over a fake
  sheet (the gate before the lock, another manager's rep refused, plain-text
  columns, id-only audit, void in place and idempotent, the cadence row
  rewritten in place); the screenshot (stored before the row, a bad or
  unstorable image logs nothing, the reader's gate, `noCache`, "not stored"
  apart from "could not read").

  Moved: PR4-1 (the trailing ImageKey), PR4-6 (the fixture carries it), PR6-1
  and C-8 (the declared `oneOnOne` kind), S2 (the 1-on-1 appender and the
  cadence stamp), F9 (three gate rows in `test_managerGates_rejectNonManager`),
  X1 (four fixtures), and the CORE-01 / HR-3 / G3 sandboxes gained the 1-on-1
  reader. The `COACH_MEET_*` names carry no digit because S2's `_TEXT_IDX`
  match is `[A-Z_]+`.
- **DOM** — three drives: the board's columns (late, never, off-team, the
  named Log button, a failed read named and no columns drawn); the log dialog
  (today and never ahead, escaped history, the call's arguments, the close
  without the discard ask, Void asks, the cadence validator); the screenshot
  (the fitter, Log waiting, Remove, a non-image refused, the chip fetching
  only when opened, a failed read said).
- **Visual** — `coaching-1on1-light-wide`, `coaching-1on1-dark-mobile`,
  `coaching-shot-light-wide`; the existing coaching scenarios now carry the two
  columns (a phone keeps Employee, Signal and Next 1-on-1). All twelve measure
  clean.

## Operator round 2026-11-02, Batch G — the activity log condenses (2026-11-02)

- **Pure** — three pins: the condense and purge rules driven (the block map's
  round trip, only a finished day of the rep's own, never twice, the summary's
  blocks equal Day Edit's; a raw ping purgeable only when old AND summarised);
  the nightly step over a real-shaped tab (the plain-text columns, only old
  pings of summarised days deleted, a second run idempotent, a failed write
  deleting nothing) with the job's partial outcome; and Day Edit's read
  (summary first, raw for a day not yet condensed, the kept-from date).

  The E2a pins moved: the sandbox carries the summary helpers, and the purge
  pin names the condense step in place of the shared-budget timestamp purge.
  S2 names the new plain-text appender and its locked caller; the RT-1 purge
  contract reads the job's partial list.
- **DOM** — the Day Edit no-activity line says when a day predates what was
  kept, and a plain "none" inside it.

**Cycle 26 Batch 1 (2026-11-13) — F4, a cycle open leaves CI green and
checking; F74, one Chromium resolver.**
- **Pure** — the standing pin (F25 + F26 + F27 + F64) reads PROJECT_HEALTH's
  GENERATED region for the last reflected cycle; it used to look for the cycle
  STATE.md is on anywhere in Current Standing, which only hand prose could
  satisfy. The E5 `--write` drive asserts the region's new shape. New: a drive
  that closes a fixture cycle, opens the next one in STATE.md alone and requires
  `--check` green and `--write` idle — and still red once a reflect row lands;
  a pin that parses the `client-tests` job's steps (every run step after the
  syntax check under `!cancelled()`, the five dependent ones on `steps.deps`,
  no `continue-on-error`, no `always()`); `chromiumPath` driven over fake trees
  (override, either layout, numeric build order, an absent root, nothing
  found); and a derived net over `test/visual/*.mjs` (every launching script
  imports the resolver, keeps no copy, names no `chrome-linux` directory).
  Eleven bite-checks, all biting.
- **Visual** — `a11y-names.mjs` and `print-check.mjs` ran in the web container
  with no override for the first time; the CI subset (`shoot.mjs --ci`) ran
  through the shared resolver.
- **What bit:** `bite.sh` refuses a mutation containing a double quote, so a
  mutation that inserts a JS string is written with single quotes or `chr()`.

**Cycle 26 Batch 2 (2026-11-13) — Intake, the right patient: F1, F19, F20,
F72, F75.**
- **Pure** — a derived net over the intake partial (the ONE reset helper, its
  six callers, the order in the amend flow, one place that empties images, no
  counter on the host element, one lookup of the card host); `intakeSameAnswers_`
  / `intakeHoldsText_` driven; `intakeDraftSplit_` / `intakeDraftScrub_` driven
  (the SSN index DERIVED from `INTAKE_FMT_FIELDS`, not typed twice); the
  autosave driven in a sandbox (no SSN in the stored string, `omitted`, the
  memory-held copy, the carried saved-draft id); the reader's failure text and
  beacon line driven by kind. Three existing pins (Seams F12, the I2 source
  pin, the I3 source pin) now read through the shared reset.
- **DOM** — five drives: the amend flow (asked, Keep the form, Amend, the
  autosave read when the form is off screen); the saved-draft id across a
  reload and the re-open question; a read in flight dropped by Clear and by
  PMD → PAP, with an undisturbed read as the control; the SSN across a tool
  switch, a reload, a parked draft, the legacy scrub and the sweep's one timer;
  the reader's three failures, the beacon, and `intakeOcrFetch_` driven over a
  stood-in `fetch` and `crypto.subtle`.
- **What bit:** the first F19 drive failed against correct-looking code — an
  account form's snapshot carries a patient line derived from answer 1, a saved
  draft stores that line for the PPD only, so "untouched" never held and every
  re-open asked. Found by driving, not by reading; `intakeSameAnswers_` takes
  the form. A DOM bite re-runs the whole DOM harness (about two minutes), so
  the batch's bites were scripted and run in the background, with the doc
  edits held until they finished (a bite mutates the file the harness reads).
- **Bites: 24 mutations, 22 bit.** The two NO BITEs were each one of TWO guards
  (g116's twelfth): a read's sequence is checked inside the read loop and
  again at the final paint, and a parked draft is split on write and scrubbed
  on every read. Each was then bitten with both guards off, and the write
  path separately through its pure pin. Recorded, not "fixed" — the second
  guard is the point.
- **Visual** — the fourteen intake scenarios re-shot and measured clean; the
  longer Drafts note wraps at 390px.

**Cycle 26 Batch 3 (2026-11-13) — Thread replies: F3, F9, F10, F11, F12,
F33.**
- **Pure** — six pins: F3 (a follow-up quoting the app's reply, in four
  quoting styles, through the roles and the open rule; the app's own reply
  with a note built to look like a quote); F10 (the automatic-message grid,
  the two tests it must NOT make, the walk, an unreadable header, an
  all-automatic sender); F11 (both resolve endpoints driven over real roles
  and episodes — answered by a member, thanked, followed up, open — plus a
  voicemail thread judged under both walks, and the read-before /
  judge-inside order); F12 (the header
  reader, the rule, the send over four kinds of outside address, the note,
  the bulk count, the client text, the dialog and toggle wording); F33 (the
  seam driven, and a derived sweep of every thread-reply call in the server);
  F9 (the target grid). MAIL-SWEEP counts thread replies too.
- **Test doubles brought forward, not worked around:** the DR1 reply pin's
  thread was `{ replyAll }` objects and asserted "the FIRST message" — the
  defect. It is now a shared thread of real-shaped messages (sender, body,
  recipients) and asserts the request's own email. Four older Spanish drives
  stub the open-request rule ("its own pin's business"); `sp1Msg_` gained
  recipients and headers; `b13CourtesySrc_` carries the automatic rule.
- **DOM** — one drive: the dialog wording, the withheld-reply warning, the
  "already" toast, and Resolve selected counting withheld replies apart.
- **The manifest** (`server-split-manifest.json`) was regenerated twice — the
  eleven new declarations, then the toggle's description.
- **Visual** — the two Spanish resolve-dialog scenarios re-shot and read: the
  longer hint wraps inside the dialog at 1440 and at 390.
- **What bit:** the first F11 rule judged a voicemail thread under the
  voicemail walk alone, and its fixture could not tell the two walks apart
  (the repeat voicemail came from the same address, which the email walk
  also reads as a request) — the mutation "walks as email" would not have
  bitten. The fixture now uses the phone system's other address, and the
  rule itself changed to take either walk, because the pending list's
  group-address pass walks every thread as email. An interrupted bite
  leaves its mutation on disk: read the diff, then restore the file.
- **Bites: 46 mutations, 46 bit** (42 pure, 4 DOM).

**Cycle 26 Batch 4 (2026-11-13) — Automation health honesty: F2, F17, F18,
F25, F28, F32.**
- **Fixtures are built, not typed (F2).** `gasUtilities_()` is a
  timezone-aware stand-in for `Utilities.formatDate` / `parseDate` (the
  formats the automation-health code uses; anything else throws), and
  `autoRunRec_(stamp)` / `autoRunRecAt_(ms)` build a job's last-run record
  through the real `automationRunRecord_`. Every older pin that typed a
  record with an ISO-shaped `timestampMgr` now builds it — the Gap4 block,
  A1, the ledger merge, the two 25post pins — and the messages they assert
  are in the format production emits ("Aug 18, 12:00 PM"). The visual mock
  gained `runRecAgo()` for the same reason.
- **Pure** — eight pins: F2 (the Nov 1 credit, the manager-timezone month, an
  unreadable stamp, no hand-built record left); F17; the merge grid;
  `saveFeatureFlags` and `saveRetentionConfig` driven over a stored map and a
  stale page; the Admin client's baseline; the transfer reader's
  `aggregatesOnly` shape, key and oversize note over a payload really over
  100 KB; the ADMIN_EMAILS drift check. The PF1 read-ahead pin and the P1
  email-job pin were extended in place for F25 and F28 (their sandboxes
  already drove those jobs).
- **DOM** — one drive: the retention save's two arguments, the sticky
  refusal, the panel reload, an ordinary failure, "nothing changed".
- **What bit:** an existing pin (Q-1) allowlists every scalar `setProperty`
  BY NAME, so the retention save's writes stayed five literal calls rather
  than one loop over a table. And `saveFeatureFlags` had a conflict branch
  that a boolean can never reach (if both admins flipped a toggle, they made
  the same change) — removed rather than left untested.
- **Bites: 49 mutations, 49 bit — one only after its pin was strengthened.**
  "A later run forgets who was sent to earlier" (the pay-week record written
  from the new sends alone) did not bite: the pin checked the make-up run but
  never the run after it, where the earlier recipients would have been sent
  to again. The pin now reads the record after the make-up run and drives one
  more hour. A NO BITE that names a real path is a missing assertion, not an
  equivalent mutant.

**Cycle 26 Batch 5 (2026-11-16) — Payor lookups: F5, F6, F7, F8, F37, F38,
F40.**
- **Test doubles that encoded the old behaviour, updated with the fixes.**
  PT1's search context carried a stand-in matcher taking the JOINED cells —
  it now takes the name and the other cells, as the endpoint calls it. The
  two import contexts (`adm05Ctx_`, `pt1aImportCtx_`) gained the fingerprint
  and its hash, and every test write goes through `dtWrite_` (dry run, then
  the write with that run's fingerprint — the way the page does it). The fake
  KB book (`m1Book_`) reports its last row as the last row WITH CONTENT, as
  Sheets does, and can be asked its grid size; M3-I2's failed-write injection
  moved from `appendRowsSafe_` to the sheet's own `setValues`. S2's named
  list of raw-text writers lost the quiz and form writers and gained
  `sheetReplaceBody_`.
- **Pure** — nine pins: F6 (the grammar grid, the matcher per cell, the
  endpoint with the REAL matcher over a by-state table — `c26SearchCtx_`);
  F5 + F38 on the server (coverage for searched / empty / missing, the row
  cap, the comparison bound set to 1); the F5 client helpers; F7 (refusals,
  conditions, plain accepts, "nothing required", and a sweep — no value is
  green unless all of it is an accept); F8; two for F37 (the server: bound,
  refused, and each post-write step failing; the Admin client driven in a
  sandbox); two for F40 (`sheetReplaceBody_` over `c26Tab_`, a fixed-grid tab
  that logs every call and can fail a write; and `kbImportManual` with the
  image write failing over an existing tab).
- **DOM** — three drives: a no-match under a gap, with full coverage and
  from an older server; matches under a gap with the uncompared-card note and
  the three tones; the price row's cross-reference.
- **Visual** — the payor fixture is a function of its query now ("molina" is
  the no-match under a gap); two scenarios added
  (`reference-notfound-gap-light-wide`, `…-dark-mobile`); the base answer
  carries `coverage`, `tableLabel`, one `alsoUnchecked` card and one
  conditioned accept.
- **What bit:** planning the mutations exposed two pieces of code that could
  not fail — a `state || 'missing'` default that hid a path which forgot to
  set the state, and an outer-catch branch nothing could reach once every
  post-write step had its own catch — both removed before the run. The run
  itself returned four NO BITEs out of 69: two equivalent mutants over
  redundant code (an upper-case test on a word looked up in an all-capitals
  list; a "cannot" alternative beside one that already matched it),
  simplified away; and two missing assertions (that a word only the Company
  cell carries counts toward the score; that "No power chairs" is still a
  refusal), added. And one of the new pin's own cases ("except TX plans in
  Ohio") caught the widened lead-in words joining two states — they now apply
  before the first state only.

**Cycle 26 Batch 6 (2026-11-16) — Employee Docs integrity: F13, F14, F15,
F44, F56, F64.**
- **Test doubles that encoded the old behaviour, updated with the fixes.**
  The pins that read `verifyDocSignature`'s source (C13, F-24, Batch H, ED1)
  read `empDocVerdict_` — the recompute moved there. `hCtx_` (the Batch H
  context) loads the verdict helpers and the new constants. ED1's initials
  fixtures use a value shaped like a real PNG (`data:image/png;base64,` +
  the PNG signature), since a prefix alone is refused now. The recap
  sandboxes load `coachRecapCutoff_`; F41's and ED3's email sandboxes carry
  `rosterManagerEmails_`; S2's named list of raw-text writers gained
  `saveEmpDocTemplate` and `saveQuiz`; H-1's guarded list gained
  `sendCoachingRecapDigest`; ED4 lost its `empDocHasSigBlock_` assertions
  with the function. HB4.1-e (the handbook's pinned pdf.js) was rewritten
  for a fetch-based loader, and the HB4.1 failed-load DOM drive with it.
  **The editor suite too:** `Tests.js`'s two Employee Docs sign tests signed
  with a real but 1x1 PNG, which the new shape rule refuses — found by
  reading the suite for the fixture, not by any Node pin (the editor suite
  does not run here). They sign with `_TEST_SIG_PNG` (a real 48x16 PNG,
  checked against pdf-lib) and now assert that the bare prefix and the 1x1
  are refused.
- **Pure** — eight pins: F13 (the server verdict over really-hashed rows —
  `c26Signed_` — and the client's wording), F14 (the record state, the
  verdict line, the certificate's HTML and endpoint, the copy label), F15
  (who "the managers" are, the cap, the device statement, the preview), two
  for F44 (the sign path: linked images, the answers' total, the drawn PNG,
  the acknowledgement by version, review-only, the signature image; and the
  lock order, the '@' cells and the recap window), F44 + F64 (the converted
  Doc and Add box's geometry), F56 (`testNeedsDeps`: both apps' pinned
  hashes recomputed from the installed `pdfjs-dist`, both sources, no
  `<script src>`), F64 (the Scratchpad's wiring and its state text).
- **DOM** — five drives: the reader's record note, no Submit on a
  review-only document and no copy from an altered record; the certificate
  viewer's verdict and the copy's refusal / label; pdf.js run only from
  checked bytes, a second source, a failed load retried; Add box from the
  keyboard; Ctrl/⌘+Enter in the Scratchpad. Helpers `c26Net_` (a fetch that
  serves, withholds or corrupts each URL and records the order asked),
  `c26Sha_`, and stand-in library and worker scripts.
- **Two harness facts found the hard way.** jsdom has no `fetch`: a bare
  call threw synchronously out of the loader and took the whole DOM run
  down, so the call sits inside a promise in both apps — which is also the
  right behaviour in a browser without it. And the web-app DOM harness does
  NOT run a script appended to the page (the handbook harness does): the F56
  drive patches `appendChild` to evaluate an injected text script, and says
  so; the handbook's drive runs the injected code for real.
- **Visual** — the pdf.js route answers for both CDNs with the installed
  files and a CORS header (the loader fetches now); `getMyDoc` fixtures
  carry `record`; one scenario added (`empdocs-record-altered-light-wide`).
  In Chromium the PDF pages draw through the checksum-checked loader with
  the real files and the real hashes.
- **What bit:** 98 mutations planned across four parallel worktrees (the
  runs share nothing but `node_modules`, so server, client and two DOM
  halves ran at once). One did not apply (a version literal the source
  builds from a variable — re-aimed, and it bit). Of the 97 that ran, 92 bit.
  The five that did not: three missing assertions on the server verdict and
  the signature shape (a signature row with no stored hash is named as
  unchecked; an UNSIGNED document's PDF mismatch is tampering; 300 base64
  characters that are not a PNG are not a drawing) — added, and the same
  mutations then bit; one DOM pin whose TITLE said the copy "labels an
  unverified one" and whose body never drove it (g138) — it drives the
  verdict to the label and the note above the preview now, and both
  mutations bite; and one equivalent mutant — a `Math.min(1, …)` in
  `edBoxAtCentre_` that `edBoxFromDrag_` already performs — removed, with a
  page-smaller-than-the-box case added that a broken centre fails.

**Cycle 26 Batch 7 (2026-11-16) — the handbook server: F49, F50, F48, F52,
F53, F54, F57.**
- **The handbook sandbox (`hbServer_`) grew what the fixes needed.** A tab has
  a GRID a block written past it does not grow (`getMaxRows`,
  `insertRowsAfter`, a `setValues` that throws outside it — g145);
  `Session.getScriptTimeZone`; `deleteProperty`, and a property store that
  can refuse a write by size or by key; a `MailApp` whose failure a pin
  decides per message; a cache that can be unreadable by key and cleared
  ("five minutes later"); `opts.Date`, a clock a pin sets; and `opts.realTz`,
  which makes `Utilities.formatDate` honour its timezone — opt-in, because
  most fixtures build their days from `toISOString`.
- **Test doubles that encoded the old behaviour, updated with the fixes.**
  Every sign-off in the pure harness goes through `hbSign_` (the version the
  chapters answer carried, as the page sends it); `hbSignState_`'s
  three-state pin takes the new shape; the mark fixture carries `retrain`;
  the chapters' stamp is `v2.`-prefixed; the reminder pin's "not recorded as
  sent" reads a property that is absent rather than `{}`. The DOM chapters
  fixture carries `versions`, and the three drives that assert the sign-off
  call expect the fourth argument.
- **Pure** — ten pins: F48 (driven through the handbook's copy, twenty-five
  better-scoring articles); F49's helpers (the retraining stamp, "newer",
  the state grid) and F49 driven through `hbMarkRead` (a publish while a
  page is open, the cached chapters, the refusal, the reload, the recorded
  state, an unreadable changelog); F50 (an archived quiz, a section taken
  out, the author's and the manager's views); two for F52 (feedback and
  topic limits; notes and the confirm endpoint); F53 (real timezones, a
  clock at 1 pm Central); two for F54 (the helpers with 600 readers and a
  9 KB property; every outcome of a run); and F57, which RUNS
  `scripts/handbook-push.mjs` — dry runs, and a real run against a temp app
  folder with a stand-in clasp that records the `.clasp.json` it was handed.
- **DOM** — four drives: the sign-off's version and a refusal that stays on
  screen; an item that can no longer be done, and the archive toast; a note
  the account did not take; the reminder run's sentence.
- **Visual** — the handbook's Training fixtures carry a missing item, a plan
  card with one, and a reminder run's outcome; the three training scenarios
  were shot and read.
- **What bit:** 119 mutations across four parallel worktrees (the worker
  restarted mid-run, which killed the streams — the script was made
  resumable: a mutation whose verdict is already in its stream's output is
  skipped, and each worktree is restored first). 116 bit. The three that did
  not were each a pin missing set-up or an assertion, not missing code: the
  stamp a page checks its kept copy against was never cached before the
  publish, so a fresh read that failed to move it could not be seen;
  "another reader has their own count" built that reader a new sandbox, with
  a new cache — the same cache now, at the moment the first reader is at the
  limit; and nothing said that the SAME feedback from another reader is
  theirs rather than a repeat. All three bite since. Three more mutations
  never applied: `bite.sh --fn` finds a function's body by its first brace,
  and `resolveScriptId({ env, local, committed })` opens one in its
  parameters — re-run unscoped, they bit. Two pins were tightened BEFORE the
  run for the same reason as the misses (the
  changelog cached before a publish; a missing item's own done flag) — found
  by asking, for each planned mutation, what the pin would have to have set
  up to see it.
- **One fix of the fix.** F52's server counted the notes it refused and the
  page ignored the count — a narrower rule that would have failed silently.
  The page says it, once per count; a DOM drive holds that.

## Cycle 26 Batch 8 — the handbook page (2026-11-17)

- **Pure (+7), "Cycle 26 Batch 8 — the handbook client".** F45: a net over the
  page's source — the bar's painter is reached with `HB_BAR.id` and nothing
  else, the id has one writer, Listen reads `hbBarId_()`. F47: the changelog
  read driven through `hbServer_` (readable and flagged → asked again;
  unreadable → an error from the bar's read, My training, Team progress and a
  `failed` reminder run; no meta at all → an empty list), and the Due
  helpers' grid. F55: the sync marker driven (written into a row the notes
  left, refusing every sync but an explicit turn-on, one per reader, another
  reader untouched, written even with no `Notes` tab) and the guard net — the
  view switches are DERIVED as "every function that calls `hbLeaveQuiz_()`",
  and each must open with the guard re-running ITSELF with its own
  parameters. F65: the fold blocks and their order before the 760 block, the
  two viewports, the scenarios, and CI's gate naming two of them. F66:
  `kbMotionReduced_` driven over its two sources (and a `matchMedia` that is
  missing or throws), the handbook copy equal to Team Tools', and every
  button the bar draws carrying `data-hb-bar`.
- **DOM (+11), "Cycle 26 Batch 8 — the handbook client".** F45 (the spy moved
  by calling its own paint — jsdom lays nothing out), F46, F47 ×3 (sign-offs,
  training, bookmarks — each with its control: loaded and empty IS "nothing"),
  F55 ×4 (late chapters over Profile / a quiz / Saved / the quiz list / My
  training / Forms / Home; the sitting guard through every way out; the
  banner and its retry; the sync flag), F66 ×2 (the bar's focus; the live
  theme and reduced motion). `hbBoot_` takes `before(w)` — the window before
  any script runs — for a `matchMedia` the test moves (`b8Media_`: `fire(q)`
  for the change event, and a legacy form with only `addListener`).
- **Three existing tests encoded the old behaviour** and changed with it: the
  kept copy's toast is a banner (HB1.3), a boot sync carries `false` as its
  second argument (HB2.2), and a failed training read leaves "?" on the rail,
  not a blank (HBR1). Three pure pins too: `hbNotesRows_` returns `off`, a
  sync after "forget" is refused until turned on, and the versions are taken
  in `hbTakeChapters_`.
- **Visual (+6).** `handbook-home-light-tablet`, `handbook-home-dark-half`,
  `handbook-search-light-tablet` (800 and 960px — the first widths between
  390 and 1440 the handbook has been shot at), `handbook-failed-light-wide`,
  `handbook-saved-failed-light-mobile`, `handbook-stale-dark-mobile`. The two
  light tablet scenarios joined CI's gate — and passed it on the OLD
  stylesheet: `narrowText`'s floor is 48px and the unfolded hero column was
  exactly 48px. The matrix gained a third layout measure, `tooNarrow`: a
  scenario's `minWidth: { selector: px }` names the boxes that must be usable;
  a narrower one, or one no longer found, is reported and gated (`findingsOf`
  in `ci-gate.cjs`). On the old stylesheet the gate now fails with 48, 255,
  231 and 222px; on the fix it passes. Reading the first shots found two
  slips no measurement reports: a Try again button stretched across the shelf
  and across the Saved card (a button in a column box) — fixed. Axe flagged
  the banner scenario on section 0.11 for a reason that is not the banner:
  the shared reader's CRITICAL callout kicker fails contrast in dark mode,
  with or without this batch. The scenario shoots 0.10 and says why; the
  kicker is reported as a follow-on.
- **Bite-checks: 125 mutations, 123 bit at the first run; the other two bite since.** Plus CI's
  visual gate run against the pre-fix stylesheet (above). The DOM mutations ran the batch's
  own drives only: a worktree-local, never-committed filter on the runner
  (`DOM_ONLY`, refusing a pattern that matches nothing) — each drive boots its
  own page, so the verdict is the full harness's, in seconds instead of
  minutes. The full harnesses ran unfiltered before and after. Misses, each
  a real gap in a drive rather than in the fix: the quiz list's late answer
  was asserted together with the form library's, whose own repaint covered
  for it (asserted one at a time now); "Keep going" after Back was held to
  "the last history entry is the quiz" — which the entry that OPENED the quiz
  already satisfied (the count is asserted now).
- **Before the run**, asking of each planned mutation what the drive would
  have to set up to see it added six assertions: the marker reuses a row; Due
  when BOTH sources failed; the rail's count after a load on the Training
  page; a bookmark toggle clearing the failure; four more views learning
  late chapters; a quiz list still loading when a dropped submit answers (the
  first version's list had already painted, so "superseded" was untested).
- **One fix of the fix.** Opening a quiz moved the focus to it on EVERY open —
  including one reached by Back, where the handbook's own rule is that the
  focus stays where it was. Found by re-reading the HB2.4 section of
  `docs/handbook-app.md` during the regression check; `hbTakeQuiz_` takes
  `quiet` from the history handler, and the F66 drive holds it (bitten).
- **A flake, caught by CI (run 1785 on 527bd09).** One of the new drives
  failed in the DOM run inside `counts.mjs --check` after passing in the DOM
  step of the same job: it asserted "still loading" before a 90 ms `__delay`
  answer, which the boot's own awaits outran on a busier runner. Every
  before-the-answer assertion in the batch's drives had that shape (the late
  chapters, the list still loading under a dropped submit, the banner's
  retry). `hbBoot_` gained `{ __hold: gate, value }` — the test releases the
  answer — and the batch's drives use no clock to order two events. Six
  concurrent runs of the DOM harness on four cores pass; g116's
  twenty-fourth direction.
- **A harness lesson (g116):** jsdom's `blur()` does nothing on a disabled
  button, so "the focus fell to `<body>`" cannot be produced by blurring the
  pressed control — another element takes the focus and gives it up.

## Cycle 26 — the Batch 8 follow-ons (2026-11-17)

- **The DOM harness runs a named subset — `DOM_ONLY=<regex>`**, and
  `scripts/bite.sh --dom --only <regex>` uses it (FO10). It exists for
  bite-checks only. Guards: no match, or not a regex → exit 2 and "nothing was
  run"; the summary reads `… — SUBSET: n of m tests (DOM_ONLY), not a harness
  result`; section headings are not printed (they would name sections nothing
  ran in); `counts.mjs` deletes the variable from the harness's environment;
  bite.sh needs `--dom` with it, refuses a subset in which no test matching
  the needle RAN (restoring the mutated file first), and clears an inherited
  `DOM_ONLY` when `--only` is not given. The harness's half is DRIVEN by a
  pure pin as a subprocess (three short runs); bite.sh's half is structural,
  as its other pins are, and both refusals were run by hand.
- **Pure (+6):** FO1 (the dark rule, after the base rule, in both copies; the
  scenario on 0.11 and a CRITICAL callout in that fixture), FO7 (driven
  through `kbMd_`: an image in a link, alone, with emphasis, inside a
  cross-reference, with hostile quotes), FO2 (the four states), FO8 (the fold
  rule after the base rule, one of them, and the scenario's `minWidth`), FO10
  (above), FO11 (every key of the `TOOLS` registry has a mid-width scenario —
  derived from the registry).
- **DOM (+4):** FO2 (the profile held on a gate while Training and Profile
  open; a later answer rebuilds nothing; a reader; a failed profile and its
  Try again; Team training's Try again), FO3 (a dead link from a section and
  from Saved; before the chapters arrive), FO4 (cancel before the first
  words; `pagehide`), FO5 (the count is the live region; nothing found; a
  failure).
- **FO9:** every `__delay` left in the handbook drives was re-read. One (the
  form viewer: an assertion after a 30 ms answer and before a 120 ms one) had
  the shape that failed CI for Batch 8 and is released by the test now. The
  others wait LONGER than a delay scheduled before the wait began, which
  holds whatever the load.
- **Visual (+20):** `handbook-people-light-half` (with `minWidth`), and
  nineteen Team Tools scenarios at 800 and 960px. The banner scenario is back
  on section 0.11, so axe measures the CRITICAL kicker in dark mode. The
  mid-width shots are clean except `reference-manual-light-tablet`
  (`span.kb-man-cn-k` and `-n` at 5px — the chapter-end card; open).
- **FO6** (added after the operator's answer): one pure pin — `doGet` driven
  for the key (stable, per person, case-blind, not the address, empty for
  nobody), the page's `HB_U` filter, and a derived net that no use of the
  three key names bypasses `hbKey_` — and one DOM drive: adoption by the
  first account, a second account in the same storage, a late write to the
  shared key merged, and no key at all. `hbBoot_`'s `params` carries `u`;
  every older drive has none and runs on the shared keys unchanged.
- **Bite-checks: 46 mutations, 46 bit** — the DOM ones through `--only`,
  about ten seconds each. Plus two measured checks on the pre-fix styles: axe
  fails `handbook-stale-dark-mobile` without the dark kicker rule, and
  `handbook-people-light-half` reports `.hb-pp-right 304px (needs 400px)`
  with the 900px fold.
- **Two things CI caught that this machine did not (runs 1788 / 1789).**
  (1) The FO10 pin spawns the DOM harness, and CI's FIRST pure step runs with
  no dev dependencies installed — the pin failed there and passed in the
  "no skips allowed" step. It is `testNeedsDeps(['jsdom'], …)` now; the pure
  harness was re-run here with `node_modules` moved aside to see it skip.
  (2) CI's axe failed `handbook-stale-dark-mobile` on an HCPCS code chip that
  the same command passed here. Measured: 4.34:1 in dark mode — a real
  failure; this machine's Chromium left it "incomplete". Its own dark rule
  fixed it — and run 1790 failed the "Updated" badge, the same colour pair.
  Third time: the fix moved to the pair (the reader redefines its three
  `-deep` tones for dark mode), and every text element of nine dark handbook
  screens at two widths was measured directly by a one-off probe (colour
  against composited background) before pushing again. A local `--axe` PASS
  is not CI's; three red runs is what trusting it cost.
- **A slip the measurement caught:** FO8's first edit put the Profile
  override in the 1040px block that precedes the base rule; it changed
  nothing. Measuring before and after is why it was seen.

## Cycle 26 — the second pass over the Batch 8 follow-ons (2026-11-17)

- **`test/visual/contrast.cjs` — the matrix measures contrast itself.** The
  maths (`lum`, `ratio`, `need`, `over`, `mix`, `paint`) is plain functions the
  pure harness drives; the page walk (`inPage`) is serialised with those same
  functions, by name, into the one expression `page.evaluate` runs, so the
  browser runs what the pins drive. `contrast-check.mjs` drives the WALK in
  Chromium against eighteen elements whose answers are known (a low pair, the edge pair, large
  and bold text, a see-through layer, a see-through group, a gradient, a
  gradient covered by an opaque colour, disabled, hidden, a `color-mix()`
  colour, a repeated pair) — CI's visual job runs it.
- **The first version was wrong, and the known-pairs page is what said so:** it
  stopped at the first opaque ancestor, so black text in a half-transparent
  group read 21:1. The walk goes to the root now.
- **A baseline needs the same tool on both sides.** The first baseline run had
  the old walk loaded; it was thrown away and re-shot in a worktree at HEAD
  with the new `shoot.mjs` and `contrast.cjs` copied in. Before: 346 low text
  elements in dark mode, 1,595 in light. After: 111 and 1,595 — no pair new or
  lower in either mode (compared per scenario by element, colour and ground).
- **`minWidth` on Team Tools scenarios.** F65's measure was only used through
  `HB_MIN`; a Team Tools scenario passes `{ minWidth: {...} }` as its options.
  `reference-manual-light-tablet` holds `.kb-main` ≥ 480px and `.kb-man-cn` ≥
  200px, and is in the CI subset with `reference-manual-chapend-light-mobile`.
- **Pins:** FP1 ×2 (the fold derived from the shell's rule; every class a
  reader container query restyles mapped to a declared container), FP2 ×2 (the
  dark deep tones' contrast COMPUTED from the token file in oklab for every
  palette — the same model reproduces the old measurements, 3.3 / 4.0 / 4.3;
  no literal white on a deep fill, swept), FP3 ×2, FP4 + its DOM drive. V-1,
  MRD-7 and FO1 were updated: each encoded the state this batch changed.
- **Bite-checks: 64 mutations, 64 bit.** Three kinds: `bite.sh` over the pure
  pins, `bite.sh --dom --only` over the DOM drive, and — by hand in a worktree,
  since `bite.sh` drives the two Node harnesses only — Chromium: eight
  mutations of the sweep against `contrast-check.mjs`, the old token against
  `shoot.mjs --axe` (axe: 1 violation; the sweep: all 3 pairs), and the three
  old stylesheets against `shoot.mjs --ci`.
- **One NO BITE, fixed:** listing the same pair twice passed the self-check;
  it asserts the pair is listed once now, and that mutation bites.

## Cycle 26 Batch 9 — Time Clock (2026-11-18)

- **Ten pure pins, two DOM drives.** F16 (the renderer over every state, and
  the page's one state variable by source), F26 (the F58 net one hop down:
  derived over every private helper that takes the project lock and every
  public function that reaches one; driven with `LockService` throwing), F27
  ×2 (the day view, the condense, both readers), F29 ×2, F30 ×3 (the
  endpoints, counter and views; the page's restore; the condense window and
  the purge), F31 (the endpoint over rosters in one zone and three).
- **Thirteen older pins encoded what changed** and were updated with the
  fix: the shared activity sandboxes (`e2aCtx_`, `gCtx_`) gained the new
  helpers and a `PropertiesService` stub; three fixtures had counts with no
  ping anywhere near them — exactly the shape F27 stops drawing — and gained
  the ping a real window would have sent; the flush pin's "no cache at all"
  became "never the presence key"; the pay-close fixture reads
  `fmtDateTz_`; the health fixtures gained `activityLogFails`.
- **A fixture that only works because of the defect.** The AC1 condense pin
  asserted that a count for 23:50, sent after midnight with no ping since
  17:00, was kept. Under the old code that was a feature; it is also what a
  fabricated send looks like. Fixtures for a rule about plausibility have to
  be plausible (g116's twenty-third direction, from the other side).
- **Three cases were added to the new pins before bite-checking** because
  writing the mutations showed lines no test would fail on: the morning-after
  edge in the raw reader, `roster[].todayIso` (every rep in the first fixture
  shared the manager's day), and the team table's lost-rows note.
- **Bite-checks: 81 mutations, 81 bit** — pure in two streams, DOM through
  `bite.sh --dom --only`.

## Cycle 26 Batch 10 — Stats (2026-11-18)

- **Pure harness: nine pins.** `F24:` ×3 — the stamp over fake tabs (the
  outbound probe reads the data rows at the tab's own width; a corrected cell
  and a new row change the stamp; no tab and a header-only tab still give
  one); the reader driven across executions over one shared cache (one read,
  the kept window served, a `today` answered with no sheet opened, a range
  that reaches back read, a new stamp read again, no stamp five minutes, a
  round without aliases and a failed read keeping no window) plus the three
  call sites; the past-data rule's grid. `F34:` ×2 — the scan's own example
  and a sweep of about 8,000 inputs asserting the figure is never above the
  average it was taken from; the client line, the explanation, the team
  cell's hover, and `intakeNoteTimedSec_`. `F35:` ×4 — the Intake sort plus
  a derived net (every `sortable: true` key has a case), `teamCallDataState_`
  and where `getTeamMetrics` takes its inputs, the rail's no-data row, and
  `mOutboundLag_` with the row, the Team column and the callers.
- **DOM harness: four drives** — Team → Today (the rail, the cells, the
  export), the Intake header, My Stats with the export behind (a day and a
  range) and the same-basis line, and an amended intake send's note.
- **Older pins updated, not loosened:** the M1 reader pin's sandbox gained
  the stamp helpers; the M1 adjusted pin's "intake part still stands" case
  used forms exactly at the average (now no figure) and uses longer ones;
  the M1 client pin's no-row case used a day past the export (now a row);
  three key pins read `_v5`.
- **Fixtures:** `adjOf` mirrors the new rule and ships `attSec`; the Team
  fixtures carry `hasCallData` / `callDataPending`; My Stats' day fixture no
  longer places outbound calls on a day after its own `outboundThrough`; the
  day's talk time now equals answered × average (it was a second out, which
  the new line would have drawn). Two scenarios: Team → Today on a dark
  phone, and My Stats on today.
- **A pin lesson:** the F35 sort pin's first fixture put the unread count
  before the real zero, so "unread sorts as zero" and "unread sorts lowest"
  gave the same order under a stable sort — reordered before the bite-check
  rather than after a NO BITE.
- **Bite-checks: 58 mutations, 58 bit** — pure in two streams, DOM through
  `bite.sh --dom --only`.

## Cycle 26 Batch PD — Partial Days (2026-11-18)

- **Pure harness: thirteen `PD:` pins.** The Credit rule's grid; the header
  check; the row parser; the reader DRIVEN over a six-column fake tab whose
  `getRange` throws on anything past column C (so a pass proves the Reason
  was never asked for), through every state — sheet, no tab, empty, moved
  header, a read that throws — with the cache and the per-execution memo; a
  source net (every range on the tab is `CDR_PARTIAL_COLS` wide, the tab is
  opened in two places); the data stamp over the same fake (a changed credit
  is a new stamp, a changed REASON is not); the DQE reader and the daily
  breakdown with and without marks (the agents maps byte-identical, the
  marks in maps of their own, nothing kept when the marks could not be
  read); the divisor maths with the handoff's own example (21 → 19.75,
  419 ÷ 19.75 = 21.2); the series builders; `getDashboardMetrics` DRIVEN for
  an unmarked rep, a marked one, both months marked, a failed read and the
  one-day period (another rep's marks nowhere in the payload); the card's
  pure helpers with the handoff's two strings to the letter; the trend
  card's note and rings; the Storage Health probe and findings.
- **DOM harness: three drives** — the Dashboard own card (the pace, the
  credited-days line with its title and accessible name, the scaled deltas,
  the Department card untouched, under one credited day), My Stats' trend
  cards, and the Admin finding.
- **Editor suite: one registration**, `partialDays_readsFixtureTab` — a real
  six-column tab in the TEST CDR fixture with a marker in the Reason column
  that must appear nowhere in what was read.
- **Older pins updated, not loosened:** the shared CDR sandbox supplies "no
  marks, read cleanly" unless a test names them; the read-ahead pin gained
  the kept-nothing case; six source checks follow the new cache keys and put
  conditions; the M2 pin now also requires that ONLY the own card's
  projection carries the rep's partial days.
- **Fixtures:** the Dashboard fixture gained the workday basis it had lacked
  since cycle 25 and `partial: null`; `?partial=1` gives a rep two partial
  days on both screens; the Storage Health CDR row carries `partialDays`.
  Four scenarios (the Dashboard and My Stats, light wide and dark mobile).
- **Found by the shot, not the tests:** inside the inline-flex pace line the
  credited-days text wrapped in two fragments; it has a line of its own.
- **A pin lesson:** "the tab's name is written once" counted the literal
  `'Partial Days'` and failed on the read-ahead's own message — the claim
  that mattered was "never opened by a literal name", and that is what the
  pin now asserts.
- **Bite-checks: 99 mutations, 99 bit** — pure in three streams, DOM through
  `bite.sh --dom --only`. One survived its first run: the credited-days
  line's guard against a partial object with no day in it — the server never
  ships one, so no case fed it one. The case was added and the mutation
  re-run. One planned mutation was dropped as equivalent:
  `dashPartialScale_`'s no-mark early return is also 1 by arithmetic.

## Cycle 26 follow-ons after Batches 9, 10 and PD — FQ1–FQ10 (2026-11-18)

- **Pure harness: nine `FQ` pins** — the idle line with a threshold, without
  one and with a non-number; the purge cap note's grid; the Transfers row's
  four states; the day label; the call sites of the DQE totals plus a driven
  range that asks with the cohort and ships only the caller's row; the
  outbound off-roster names, the pairing and a manager payload DRIVEN through
  the rep view; the range's partial days (theirs only, not kept when the
  marks could not be read) and its row; the Storage Health pairing and
  findings; the stamp over tabs narrower and wider than their probes.
- **DOM harness: four drives** — Refresh keeps the painted My Stats through
  a failed read, and the day's label; Team's Transfers row and the outbound
  hint (absent on the rep view); the range's Partial days row; the idle line.
- **Older pins updated:** thirteen source checks and two sandboxes followed
  the new keys, call shapes and fields; one older DOM drive of the idle line
  passes the threshold it now needs.
- **Two test slips of my own, caught by running:** an assertion that no
  "Tran" appears matched the word "Transfers"; a "no literal 30+ min" check
  read my own comment — it reads the code with comments stripped.
- **Fixtures:** `idleAlertMin`, `hasTransferData`, `likelyMismatches` (one
  pair on the populated Team fixture), the range's `partialDays`, the probe's
  `likely`. One scenario: the 7D range for a rep with partial days.
- **Bite-checks: 44 mutations, 44 bit** — pure in three streams, DOM through
  `bite.sh --dom --only`.

## Cycle 26 decisions after the follow-ons — DQ1–DQ3 (2026-11-19)

- **Pure harness: eight pins.** `DQ3` ×4 — the confirm plan's grid; a Day
  Edit save DRIVEN over a fake Timesheet (the cells written are asserted
  whole, so a confirm that touched the time would show); column J's writer,
  the two row readers and the export driven over inferred, confirmed and
  plain rows; the client's slot-mark grid. `DQ2` ×2 — the counter over a fake
  Notes tab, the whitelist's five cases, the send and the chip. `DQ1` ×2 — the
  server helper, a manager payload driven through the rep view, and the
  client's chip, line and copied column.
- **DOM harness: three drives** — Day Edit's button through press, Undo, a
  typed time, range mode, an applied time and a new day (the RPC's arguments
  are read each time); the Team table for a manager, with no marks, with
  unread marks and as a rep; the amended chip.
- **Editor suite: one test** — `managerSaveDay_confirmsInferredAsIs` (NOT RUN
  here; it needs the DEV instance).
- **Older pins updated:** two cache-key pins, the put-gate pin, four sandboxes
  that needed the new helpers or the new mark, and the F34 DOM drive, whose
  amended note now also carries the mark.
- **A slip of my own, caught by running:** the new pins opened with the DOM
  harness's `section()`; the pure harness prints its headings.
- **Fixtures:** `reps[].partialDays` (one marked rep on the populated Team
  fixture) and `partialDaysUnavailable`; `?inferred=1` loads Day Edit with a
  saved inferred Clock In. Two scenarios: the Confirm button, and the pressed
  state on a phone.
- **Bite-checks: 67 mutations, 66 bit** — pure in three streams, DOM through
  `bite.sh --dom --only`. The one that did not bite was an equivalent
  mutant: `deSlotMark_` opened with an empty-slot guard its next two lines
  already imply. The guard was removed rather than pinned.

## Cycle 26 follow-ons after the decisions — FR1–FR4 (2026-11-19)

- **Pure harness: six `FR` pins** — the inferred index's grid and the range
  reader DRIVEN over a fake Timesheet (last row of a type decides; one read);
  the close plan's list (cycle, dates, each rep's own today, the cap, `ready`
  untouched, an older caller with no map); the card's list and the summary;
  the bulk notice's lines and message; the stale-bars text and note; the
  Spanish once-per-round notice.
- **DOM harness: five drives** — both bulk bars through a partial failure
  (the adjustment bar by its function, the time-off bar by its checkboxes,
  the confirm dialog and two answers); the close card's button into Day Edit;
  Team Punches through a failed re-read, a server error and a clean one; the
  Spanish inbox through a failed second round.
- **Older pins updated:** six — two source shapes and four sandboxes that
  needed the new helpers or constant.
- **Two slips of my own, caught by running:** the edit script stopped at a
  pattern that also matched `uiPrompt` (the rest was applied by hand, and the
  click binding to a now-optional Cancel button guarded); the Spanish drive
  answered the DASHBOARD card's request — the oldest pending call of that
  name — until it drained those first.
- **Fixtures:** `counts.inferred` and `inferred` on every close-card period
  (three times across two of them, one past the edit window). One scenario:
  the bulk notice on a phone.
- **Bite-checks: 56 mutations, 55 bit — one only after its drive was strengthened; the other was an equivalent mutant, a redundant guard, removed** — pure in three streams, DOM through
  `bite.sh --dom --only`.

## Cycle 26 decisions, second round — DS1–DS2 (2026-11-19)

- **Pure harness: six pins.** `DS1` ×4 — the action reader and the confirm
  rule's grid; the submit endpoint DRIVEN over a fake queue (filed as Pending
  with the action, eight refusals with nothing queued); the approval DRIVEN
  over a fake Timesheet and queue (one cell written; refused, done and denied
  cases; the punch writer stubbed to throw if a confirm ever reaches it); the
  rep's buttons, lines and the four surfaces that name a request. `DS2` ×2 —
  the two helpers (the handoff's 19.75 example), the endpoint's three fields
  and nothing else reading them; the cell, the sort, the line and the copy.
- **DOM harness: three drives** — the rep's statement through the press, the
  dialog, the filed request, the reload and a refusal; the manager's queue
  row and another rep's statement; the Team table on a range and on one day.
- **Editor suite: one test** — `punchAdjust_confirmRequestMovesOnlyTheMark`
  (NOT RUN here).
- **Older pins updated:** nine — the two Team key pins, the B3 action pin
  (now drives `parAction_`), four sandboxes that load the submit endpoint or
  the statement's adjustments, and the two DQ1 pins and one DQ1 drive whose
  "nothing is computed from the marks" and hint wording changed with DS2.
- **Found by the tools, not by reading:** a new pin's `' Pending '` fixture
  showed the button helper did not trim a status; the phone-width shot's
  `narrowText` measured the day's times at 44px beside the new button.
- **Fixtures:** `daysActive`, `creditedDays`, `answeredPerDay` on the Team
  rows; a pending confirm on the pay statement's 28th. Two scenarios: the
  rep's statement for the previous period, wide and on a phone.
- **Bite-checks: 57 mutations, each biting — two only after their pins were strengthened** — pure in three streams, DOM through
  `bite.sh --dom --only`.

## Cycle 26 follow-ons after the second round of decisions — FS1–FS3 (2026-11-19)

- **Pure harness: five pins.** `FS1` ×2 — the close plan DRIVEN over six
  requests (the one that counts; a decided one, an ordinary adjustment, one
  naming another time, another punch type, another person) and over a capped
  list; the card's entry text, its line in four wordings, its order and the
  strict-true rule. `FS3` ×3 — the decision's grid; both writers DRIVEN over
  a fake cache to the cap and past it (stamps still land, no row, one audit
  row, another person, the next block, a dead cache), with the cap's floor
  derived from the client's constants; the helper's structure.
- **DOM harness: three drives** — the close card with one request waiting;
  the reconcile button through a cancelled dialog, a refusal, a failed call
  and a third press; Recent Activity drawing the limit's audit row.
- **Editor suite: one test** — `activity_rowLimitRefusesPastTheCap`, against
  the real cache with the count pre-set one under the cap (NOT RUN here).
- **Older pins updated:** four — the close-plan sandbox loads the action
  reader and the key helper; the AC1 and F30 sandboxes stub the limit (it has
  its own pins); the FR1 fixture check reads the two new fields.
- **Removed rather than pinned:** a `!!x.time` guard in the plan — the range
  reader never emits an entry without its time.
- **Bite-checks: 47 mutations, each biting — one only after its drive gained a cancelled dialog** — pure in three streams, DOM through
  `bite.sh --dom --only`.

## Cycle 26 decisions, third round — DT1 (2026-11-19)

- **Pure harness: two pins.** The endpoint's own `rep.handledPerDay`
  expression lifted out of the source and DRIVEN (handled over credited days;
  answered when nothing was adjusted; none with no call data, with outbound
  and no inbound day, and under one credited day), with its position, its
  one reader and the rep view; the cell's three hovers, the empty cell's two
  reasons, the column rule (beside Handled (adj.), a range only), the sort,
  and the line under the table.
- **DOM harness: one drive** — the Team table on a range through the header
  position, the hovers, two sort presses, the line, the copied table (its
  column order, a blank for no figure, no Handled columns without outbound),
  and a single day.
- **Older pins updated:** eight — three Team key pins; DS2's "nothing else
  reads the credited days" and its copied-header check; five sandboxes that
  load the hint or the adjusted-columns helper now load the two new helpers.
- **Measured, not read:** the table's width against its frame at three window
  widths (1,327px in a 1,192px frame at 1440 with every optional column).
- **Bite-checks: 28 mutations — 27 bit; the other was an equivalent mutant** (the
  expression's `null` for a rep with no call data could not be reached: such a
  rep has no credited day), so the branch was removed and its three
  mutations re-run on the new form.
- **A slip of the batch before, found here:** the FS docs script left the
  `Visual Audit Stage` heading twice in `.cycle/config.md` (its inserted block
  carried the heading it was inserted before). No check reads for a doubled
  heading; this batch's script tripped on it and it was removed.

## Cycle 26 Batch 11 — Shell and Call Notes client, F58–F63 (2026-11-19)

- **Pure harness: seven pins.** The Scratchpad's next-page rule; its mirror
  (blob, read, verdict) over other accounts, the TTL and both stamp orders;
  the parked-draft list; the tour's wait verdict with its three structural
  hooks; the reminder's signature and validity; the dialog layer read from
  four partials, with a sweep for the unread `danger: true`; the three
  modals' guards, their `saved` closes counted, and the Adjust rule driven.
- **DOM harness: ten drives.** Four for the Scratchpad (a switch mid-save
  with typing on both pages; a refresh that answers after a save; a page
  that will not open, retried; a reload — restored, saved, moved aside on a
  changed page, another account's left alone). One each for the parked
  draft, the tour (a loader held for forty polls, the cap by a moved clock,
  the trap, the usage log), the stale reminder (in this window and in
  another), the unsaved-note dialog with view-as, the delete confirm, and
  the three modals.
- **Older pins updated:** four pure (the accessible-name scan — the three
  static dialogs now name themselves at the call; the Scratchpad's
  failure-shape and failed-save checks; the counts row; the discard guard's
  first line) and two DOM (the reminder drive answers the state read; the
  Day Edit save's close).
- **Harness facts that shaped the drives:** `clearTimeout` is a no-op and
  `flushTimers` runs one generation of timers, so a held loader is forty
  flushes; jsdom reports every rect as 0×0, so "visible" is a stubbed
  `getBoundingClientRect`; a first-run tour takes Escape for itself, so a
  drive that presses Escape marks the tour seen first.
- **Visual:** two scenarios — the Scratchpad's New page prompt (light) and
  Delete page confirm (dark) in the 480×800 pop-out; both read.
- **Bite-checks: 82 mutations (35 pure, 47 DOM), each biting — four only after
  a pin or a drive was strengthened:** a recovered page that is not on screen;
  a clean tour run after one that gave up; the waiting card's 1.5 s threshold;
  and a pure pin whose lazy regex ran past its function to the next match in
  the file (the DOM drive had caught the same mutation).

## Cycle 26 follow-ons after Batch 11 — FT1–FT4 (2026-11-20)

- **Pure harness: three pins.** Held text driven (the key, the next-page
  rule, `dirty`, "full" only once the page list is read) with the prefix
  checked against the ids the server mints; the held row's rules and the
  layer its copy dialog asks for; the tour's two loaders, scoped, with the
  frames that draw the inline one read from their partials.
- **DOM harness: five drives.** Two for held text (a conflict on a full pad,
  through the race, Copy, a refused Move, a page delete; then a reload, a
  quiet retry, Discard, and a deleted page whose add fails with the pad
  closed); Day Edit's picker over a button edit; the tour on an inline
  loader, and a loader outside the view; the Spanish assignee count across
  view-as with the Scratchpad's save reading the editor.
- **Older pins updated:** the next-page pin's sandbox and the dialog-layer
  regex (pure); the F60 drive's loader moved into the view area, the F63 and
  DQ3 drives answer the picker's question, the stale-prefill drive closes
  the modal before it reopens it, and the INV-148 pin reads the close as it
  now stands (and holds that the flush comes before the panel is removed).
- **A NO BITE that removed code.** The drive written to pin the Scratchpad's
  two editor captures (switch, close) could not fail without them: the save
  they precede reads the editor first. Both were deleted — and Batch 11's
  note that they mattered "after a URL was auto-linked on keyup" was wrong,
  since that path fires the input handler itself.
- **Visual:** two scenarios — the held row in the 480×800 pop-out with a
  full pad (light) and wide with room (dark); both read. The row costs the
  pop-out's editor most of its height at the default panel size; the panel
  resizes.
- **Bite-checks: 53 mutations (16 pure, 37 DOM), 53 bit. Three bit only after a pin or a drive was strengthened: a pin whose ordering check passed when the line was missing (index −1), a pin where a missing page limit read as zero, and the drive that holds the held row is not rebuilt (nothing in it redrew the row).**

## Cycle 26 Batch 12 — Server small items, F41–F43 (2026-11-20)

- **Pure harness: six pins.** The TRX key and the fold header; list reads
  against local changes with the kept resolve answer; the lease caps, the two
  key spaces and the real lease taker under the Scratchpad's key; What's new
  across a deleted row; the self-BCC by address; `push-env.sh` driven in a
  throwaway git repository with a stand-in for clasp.
- **DOM harness: four drives.** A failed Spanish resolve (same request, another
  request, a retry, a transport failure, a partly failed bulk, a failed
  Assign); a Spanish read that lands after a resolve and a claim; a fold
  through three in-place resolves; a Dept Requests read that lands after a
  resolve.
- **Older pins updated:** every pin that read `markDeptRequestResolved_`'s
  body reads the wrapper and `drResolveRowLocked_` together (`drWriterSrc_`);
  the F55 click pin's row is built through the real writer (it held full
  addresses where production stores domains); the E4 pin drives a resolve
  that fails; the Scratchpad server pin holds the lease instead of the user
  lock; the 25post lease pin holds the cap instead of 61 s; the one-hop lock
  net and the serialised-writers pin count the two Scratchpad endpoints.
- **A fix that was written and reverted.** The leading-apostrophe rule in
  `sheetSafe_` broke the S2 pin (`'=already literal` must pass unchanged) and
  two handbook pins (a hand-prefixed apostrophe doubled). The pins were
  right; the finding's sketch was not.
- **Harness fact:** the view's own enter runs on a timer, and a badge poller
  may already have a call of the same method pending — a drive that answers
  by hand flushes timers first, then every pending call of that method.
- **Bite-checks: 51 mutations (32 pure, 19 DOM), 51 bit, each on its first run.**

## Cycle 26 follow-ons after Batch 12 — FU1–FU3 (2026-11-20)

- **Pure harness: one pin.** The lease margin and the refusal, driven through
  the real lease taker on a moved clock, with a derived half: every function
  that takes a lease (eight) checks it before its first write to the Sheet.
- **DOM harness: one drive.** An expired copy at start-up and on opening the
  pad, another account's, and one still inside its 24 hours.
- **Older pins updated:** the lease test context gained a user lock (logged
  apart from the project lock), the guard constant and the two new helpers;
  the F42 pin holds the two lock logs — the Scratchpad lease under the user
  lock, the note lease under the project lock — and counts the file's one
  `getUserLock`; the mirror pin's read shape gained `mine`; two sandboxes
  that run a leased function gained a stand-in for the check.
- **Bite-checks: 17 mutations (12 pure, 5 DOM), 17 bit, each on its first run.**

## Cycle 26 Batch 13 — Intake remainder: F21, F22, F23, F67 (2026-11-20)

- **Pure harness: six pins.** Two for the lookbehind (every script block of
  every client partial in both apps is tokenized with acorn — the scan is
  first shown a literal it must flag, and a string and a division it must
  not; the compiled patterns, and a stand-in `RegExp` that throws on a
  lookbehind). Two for the grouping (all pairs of the fixture's sixteen real
  reads; the rules one at a time). One driving the feedback endpoint with
  each kind of caller. One for the Storage Health row, with a derived half:
  no function that opens the Intake store removes a row.
- **The tokenizing pin needs acorn**, a dev dependency, so it is registered
  with `testNeedsDeps`: skipped by name on CI's dependency-free first run and
  required by the run after `npm ci`. It was first written as a plain `test`,
  which was green here and red in CI on the commit that added it — read from
  the pushed commit's run, before anything was reported.
- **DOM harness: two drives.** Two cards as two suggestions through to both
  fields, a suggestion replaced and a form redrawn while "Replace?" is open;
  a browser whose patterns did not compile.
- **Visual matrix: two scenarios** — two cards, light wide and dark mobile.
- **Older pins updated:** the card pins' sandbox loads the pattern sources
  and the new helpers; the F58 driven half gives the feedback endpoint an
  unidentified caller; the feedback-loop pin reads the new gate and audit
  line.
- **Bite-checks: 31 mutations (21 pure, 10 DOM), 31 bit, each on its first run. One planned mutation was left out as equivalent: a failed compile that is not kept returns false on the next call as well.**

## Cycle 26 follow-ons after Batch 13 — FV1–FV3 (2026-11-20)

- **Pure harness: three pins.** The join's fields and when it is offered,
  including a real read from the fixture with one character of its ID
  changed (the grouping splits it; the join puts it back, marked). The
  feedback limit, driven through the endpoint on a moved clock with a
  stand-in cache: the limit, the one audit row, another sender, the next
  hour, guessed ids, a cache that throws. The syntax level: every script
  block of both apps parsed at ES2015 — registered with `testNeedsDeps`
  (acorn), after seven newer constructs are shown to fail at that level and
  ES2015 itself to pass, and with a check that some blocks do not parse as
  ES5.
- **DOM harness: one drive.** Three images of two cards, the second photo
  of one misread: joined, focus, marks, nothing on the form; a Medicare
  card beside a plan card.
- **Visual matrix:** the mobile two-card scenario now shows two plan cards,
  so the join button is on camera; the wide one keeps the Medicare card and
  a plan card, where it is absent.
- **Older pins updated:** the F22 pin stands the limit in (it has its own
  pin).
- **Bite-checks: 20 mutations (12 pure, 8 DOM), 20 bit, each on its first run.**

## Cycle 26 Batch 14 — Docs and tooling: F68–F71, F73 + FW1–FW6 (2026-11-20)

- **Pure harness: ten pins.** Two drive the gate module (`axeFailures`,
  `keepErrors`, a waiver's `match`). Three hold `.cycle/config.md` to the
  tree: the Test Command against the workflow's own commands, the Deploy
  Command against the Subsystems list and `package.json`, the regression
  steps against `RETIRED_TOOLS`. One holds four hand-carried lists (the
  handbook's hand-written files, its scopes, the test twins, the README).
  One drives `counts.mjs` (the key family; `--write`). One is the
  PUBLIC-GATE net over `handbook-app/`. One drives the property stash over a
  stand-in PropertiesService, with a derived net over every literal property
  write in `Tests.js`. One drives the three real Team Training endpoints and
  compares their keys with the mock's.
- **Editor suite: two tests** (the stash against the real PropertiesService
  on a key no code reads; the feedback limit against the real cache).
- **DOM harness:** no new test. The HB4.1 viewer test's "closed before its
  answer" step releases its answer by hand instead of waiting 80 ms for a
  40 ms mocked delay.
- **Visual matrix: one scenario** (`training-team-light-wide`) and three
  fixtures; two more names in CI's subset.
- **Tooling:** `counts.mjs --write` (two steps — see the design decision);
  the key counter sees a prefix family; `ci-gate.cjs` gained `pageErrorsOf`,
  `keepErrors` and `axeFailures`.
- **Older pins updated:** the E5 waiver pin gives its entry a `match`; the
  FP3 pin reads the axe verdict through the gate; the X1 list lost the three
  reads that now have fixtures; the visual-gap marker lost `trainingManage`
  (and PR3-5's floor follows); a vacuous line in the search-signal pin was
  replaced.
- **Found by running the new tool, not by reading:** the first `--write`
  refused itself — a stale row made the harness red, and it would not write
  while the harness was red.
- **Bite-checks: 24 mutations (all pure — this batch added no DOM test), 24 bit, each on its first run. One pin was strengthened before the run: the deploy pin read a subsystem's name anywhere in the section, so a mention in passing on another line would have satisfied it; it reads each line's head now.**

## Cycle 26 follow-ons after Batch 14 — FX1–FX8 (2026-11-20)

- **Pure harness: two pins.** The stash's date and the restore's line,
  driven on a moved clock through a killed run, three hours and an admin's
  own change. The copy dialog's layer (the four z-indexes read from the
  rules; no caller passes the old option) with the pay-period tile's note.
- **DOM harness: three drives.** The copy dialog's class with no option; the
  search count line cut, whole, and from a payload without the field; the
  reminders list with an id holding an apostrophe, a quote and an angle
  bracket.
- **A drive that could not have failed, fixed before the bite-checks:** "a
  waiting button does not send twice" pressed the disabled button with
  `click()`, which jsdom ignores — the guard was never reached. The press is
  dispatched on the button's icon now, where a pointer lands, and removing
  the guard fails it.
- **Older pins updated:** the FT1 layer pin (the class is unconditional),
  PR4-4's retraction line, the F18 side-rail sandbox, the F73 stash sandbox.
- **Bite-checks: 17 mutations (10 pure, 7 DOM), 17 bit, each on its first run. One drive was corrected before the run: it pressed a disabled button with click(), which jsdom ignores, so the guard it named was never reached.**

## 26post Payor 1 — the converter and the lookup against the real workbooks (F39, F36)

- **Method.** The operator's two source workbooks were read from an upload
  (never committed — the repo is public), each tab dumped to a grid, and the
  REAL `insPayorFromSource_` loaded through `harness.js` (`serverSource` +
  `extractRawFunction`) and run over them; the client's real `insToneCls_` /
  `insTermsIn_` were run over every distinct acceptance value. The pins below
  are built from what that showed, on the existing miniatures.
- **Pure harness: five pins.** The Medicaid tail on the UHC miniature (rows
  filed by name, "all other states", the mid-sheet row that must not move, the
  preview lines); a state listed twice, the explicit "Not state specific"
  section, one-or-two sections; untitled columns as one line and the
  not-converted flag; the lookup's letters over the real values; the rep view
  driven over a manager payload, with the adjusted rail drawn from it.
- **Older pins updated:** the rep-view key set (no `outboundMeta`), the M1 and
  F35 structural lines, four sandboxes that load the rep view (they need its
  helper), FQ7's field-by-field assertion (the field is gone), PT2's two
  untitled-column lines (one line now), PT1a's not-converted sentence.
- **A pin that stopped a wrong change.** The first version also read a bare
  "Y" as location-based. The legend pin's line — "the 6 stray Y cells render
  VERBATIM in neutral tone — never a guessed verdict (operator rule)" — failed,
  and the change was taken back.
- **Editor suite:** three assertions added to
  `metrics_getTeamMetrics_nonManagerRejected` (no registration added).
- **A red build this batch caused:** the commit that added the five pins did not
  regenerate the counts block, so CI's `counts.mjs --check` failed on it (every
  harness in that run passed). The next commit regenerated it. New pins and
  `counts.mjs --write` belong in one commit.
- **Bite-checks: 19 mutations (all pure), 19 bit, each on its first run.**

## 26post Payor 2 — the payor lookup's searches against the real tables (FO-26-3, FO-26-4)

- **Measured first, on the real data.** A driver in the session's scratch
  directory loaded the REAL `searchInsurancePayors` and its helpers out of the
  server source (`serverSource()` + `extractRawFunction`) and ran them over
  the five converted real tabs behind sheet stand-ins — about 2,900 plans.
  Some forty queries were read by eye before anything was changed: a state
  with Medicaid, the District of Columbia five ways, insurer and state, plan
  numbers, a plan on no sheet, a misspelling. The workbooks are not in the
  repo (it is public); the pins use small made-up tables.
- **Nine pure pins** (`test/client/run.js`, "26post Payor 2"): `insDcPad_`;
  the three state readers reading the District; the District's rows ranked
  for "dc medicaid" and marked for "washington medicaid"; `insPayorHasAll_`
  and `all`; `sure` and `other`; the search's `full` and `partial` (driven);
  another state's plan last (driven, with the score shown to disagree);
  `insPayorBlankCodes_` and the cards' `blank` (driven); the client's
  `insMatchKind_` and `insBlankList_`.
- **Three DOM drives** (`runDom.js`, "Payor 2 DOM"): the nearest-names notice
  with its catch-all and not-yet forms; the partial mark and the three count
  lines, with an answer from before this batch; the blank-code notes.
- **Older pins followed:** three sandboxes now load `insDcPad_` and
  `insPayorHasAll_`; PT1's search sandbox loads `insPayorBlankCodes_` and its
  stand-in matcher returns `all`; D1's `insStatesIn_` shape gained `sure`;
  F6's name-states helper compares the two lists it is about.
- **The visual fixture** for the payor search carries `full`, a partial card,
  a card with two blank codes and one with every code blank. Shots of the
  results panel were taken in light and dark and read.
- **Bite-checks: 46 mutations (28 pure, 18 DOM). 45 bit on their first run.**
  One did not: returning `all` on a non-match. The pin said "a non-match is
  never all" and tested it with a case where `all` was false anyway. A case
  where it would be true (a state-only search of another state's plan) was
  added and the mutation bit. Two DOM mutations first "changed nothing" —
  the mutation text was wrong (an escape where the file has the character);
  corrected, both bit.
- **Not verified:** nothing ran in a deployed Apps Script project; the editor
  suite was not run. A real CSV export has still not been through
  `kbParseCsv_` (FO-26-5).

## 26post QA-R1 — call recordings without Drive (drop in, store in the mailbox, play)

- **A proof came first, run by the operator.** Before any of this was built, a
  paste-in editor script stored a made-up 1, 3 and 10 MB audio file in the
  mailbox two ways, read each back, compared hashes and removed it. Its log
  chose the store (a message placed through Gmail's web API) and gave the
  timings. The script was handed over as a file and is not in the repo.
- **Fifteen pure pins** (`test/client/run.js`, "QA-R1"): the id and the
  name/size check; the file-name reader (the operator's own sample); audio by
  first bytes, server and page driven with the same cases; base64 by alphabet
  and length, and the message text; the extension index and the agent rule;
  six driven through the real endpoints in a sandbox with a fake QA
  spreadsheet and a fake mailbox (a whole upload and its playback; gates and
  lock order; duplicates, resume and a piece sent twice; refusals; a mailbox
  that refuses and an orphan piece; a blank agent and a lost piece); the
  page's ZIP directory reader over a ZIP built by hand; base64 in slices; the
  list's wording; and the wiring (limits shipped, no `accept`, the manifest).
  Pieces are six bytes in the sandbox, so a 16-byte "recording" is three.
- **Six DOM drives** (`runDom.js`, "QA-R1 DOM"): the drop area by role; two
  files through begin → pieces → finish, in order, with the bytes checked; a
  PDF, an oversize file, an empty one, a duplicate and a refusal that ends the
  run; a ZIP of stored entries (and one compressed entry jsdom cannot open); a
  compressed entry through the real decompressor path; Stop, and the list
  surviving a change of tab.
- **One tooling pin, and a change to the runner.** "QA-R1 (tooling)" drives
  the runner's own `test` function: a test that returns a promise is refused.
- **Older pins followed (six):** the gate-coverage net (three cases added to
  the editor suite's manager-gate test); the unnamed-control ratchet (the file
  input has a name); the queue fixture's keys (`uploaded`, `upload`); the
  plain-text appender list (two more writers); QA-1's sandbox (loads
  `qaIsUploadId_`); KBI-2's manifest line (no service but Gmail is declared).
- **The visual fixture** has the three upload steps and the queue's new keys.
  The queue was shot at three sizes, and the drop area with a list in every
  state at desktop, dark and phone widths: no overflow, no page error.
- **Bite-checks: 85 mutations (52 pure, 33 DOM).** 77 bit on their first run.
  Four were REFUSED by the tool — the mutation text held a double quote —
  and bit once rewritten. **Two did not bite, and were right not to:** the pin
  they named was `async`, and the pure harness does not await, so it had
  passed at its first `await` whatever the code did. The runner now refuses
  such a test; the asynchronous half moved to the DOM harness, where both
  mutations (and a third, sending a compressed entry as it lies) bit; a
  mutation of the runner's new guard bit too.
- **A helper that waited on ticks.** The DOM drive of the decompressor first
  timed out: its settle helper counted 400 `setImmediate` ticks, and Node's
  decompressor answers from the thread pool in its own time. The helper now
  waits on the outcome, up to five seconds.
- **Not verified:** nothing ran in a deployed Apps Script project and the
  editor suite was not run. The request that carries a piece (about 4.2
  million characters) and the response that plays one have not been through
  `google.script.run`; no real recording from the phone system, and no ZIP
  made by the operator's own tool, has been through the page.


## 26post QA-R2 — who took these calls, Take next, the shown name, stored audio removed on a schedule

Part 2 of call recordings without Drive (operator go-ahead 2026-12-01).

- **Sixteen pure pins** (`test/client/run.js`, "QA-R2"). Pure helpers driven
  directly: the file name's phone number and the display name; the candidates
  an extension has; who took calls on a day and the one-candidate suggestion;
  the grouping; the Take-next pick and its "nothing to take" wording; the
  clean-up plan and the two windows; the mailbox-owner rule. Endpoints driven
  in the part 1 sandbox, extended: the call-report read, the queue's
  attribution block, the group agent write, Take next, and the nightly job
  end to end (messages, rows, stamps, outcome, playback afterwards).
- **The sandbox grew.** Its fake sheets take writes, deletes and a row
  budget, each logged with its cell, so a test can say what was written and
  whether the lock was held (`lock` … `unlock` in the log). The mailbox stub
  can refuse a removal, answers 404 for a message already gone, and can run
  as another account. The DQE tab is a list of rows. The lock stub can change
  the sheet at the moment the lock is taken — the stand-in for "another
  reviewer got there first" and "the row moved".
- **Five DOM drives** (`runDom.js`, "QA-R2 DOM"): the chooser (options,
  suggestion, a choice kept across a redraw, one call for the group, focus
  after it, refusals); what the panel says when it could not read; Take next
  (empty hand, a recording the list did not hold, the open one coming back);
  shown names, removed audio and the detail's buttons; the length read at
  upload, with a fake audio element.
- **Older pins followed (fourteen):** the gate-coverage net and the RPC
  fixture net (two endpoints each); the header list; four pins that read the
  queue item out of `getQaQueue` now read `qaQueueItem_`; the plain-text
  writer list (two more); three part 1 pins for the new return shapes; three
  fixture-key pins. TQ-1 failed on purpose-built ground: the new job was last
  in the nightly group and the cross-rep walk must be — the job was moved.
- **A defect a pin found before any file showed it.** The pin for "a file
  name with no number in it" failed on first run: the phone system's own
  13-digit stamp sits where the number would be, and was shown as one.
- **Bite-checks: 169 mutations (129 pure, 40 DOM).** 166 bit on their first
  run. **Three did not, and each was the test's fault:** (1) the sandbox's
  digest kept only a text's length, so two different sets of people made one
  cache key; it is a real digest now. The same pin's "a failed read is not
  kept" looked a key up by a hand-written name that could never be there —
  it reads the cache's own keys now, beside a case where the read IS kept.
  (2) "no roster tab is read" passed over a read the sandbox did not log; it
  logs it, and the pin checks the log line exists when the read happens.
  (3) "the label is asked once a run" had one recording, which cannot tell
  once a run from once a recording; it has two. All three bit after the fix.
  Three more were planned and not run: each was an equivalent change (the
  code does the same thing by another route), so no pin could tell.
- **A defect no test could find.** The clean-up runs as the account that
  installed the triggers; the audio is in the mailbox of the account the web
  app runs as. The harness has one mailbox, so every test passed while the
  job would have marked audio "removed" that it never reached. Found by
  reading the job against how triggers run; fixed, and pinned with a stub
  that runs as another account.
- **Slow.** A pure bite-check runs the whole pure harness — about a minute
  alone, two under five in parallel. 129 took most of an hour. The DOM
  harness has a named subset for this (`bite.sh --dom --only`); the pure one
  does not.
- **Seen in a browser:** the Recordings section with the chooser, and the
  detail of an unattributed recording and of one whose audio is gone, at
  desktop, dark and phone widths — no overflow, no page error.
- **Not verified:** nothing ran in a deployed Apps Script project and the
  editor suite was not run. The DQE read, the mailbox removals, the real
  roster tab and a real browser reading a real recording's length are all
  exercised through stand-ins only.

## 26post R1 — routine mail on workdays; the India team's clock nudges off

- **Pure (`test/client/run.js`, "R1"):** the plan grid for `mailRunPlan_` and
  `mailWeeklyLookbackDays_` (weekend, holiday, the Monday after each, a date
  that is not one); `mailRunToday_` driven for its timezone and calendar
  range; a NET that derives every scheduled job from the installer and
  `TRIGGER_GROUPS`, finds the ones that send, and requires each to ask the
  rule or be named with a reason; each daily job driven on a Saturday with
  every store and sender set to throw; the Monday catch-up (missed days by
  person, the export loop over two due mornings, the window sources); the
  end-of-day job driven with three reps on three local days; the coaching
  recap's two stamps across a skipped Friday; the team rule and its toggle;
  the reminder ticker driven with and without `clockRemindersOff`.
- **`autoContract_`** now installs the real `mailRunPlan_`,
  `mailWeeklyLookbackDays_`, `mailSkippedOutcome_` and `prevWorkdayIso_`, and
  a default `mailRunToday_` that is an ordinary workday — so every existing
  job-driving sandbox runs as it did, and a test that wants a Saturday says
  so.
- **Four older pins described the old shape and were updated, not removed:**
  PR4-4 (the coaching heartbeat is stamped on three exits now), F-20 (the
  export check's clean-run stamp is the LAST one), F44 (the recap window
  reads its own stamp first) and E4's Spanish-escalation sandbox (it carries
  the workday stub).
- **A net lesson, caught while writing it:** "sends mail" detected by helper
  NAME matched `empRosterEmail_`, the roster's inclusion predicate — a reader,
  not a sender. It is excluded by name, with the reason beside it.
- **Not verified:** nothing ran in a deployed project; no real trigger fired
  on a real weekend, and the `Company Holidays` tab was a stand-in.

## 26post R2 — the Spanish Inbox: resolve for a teammate, bulk assign, the assignment email, reply times, the Dashboard share

- **Pure (`test/client/run.js`, "R2"):** the resolve-actor grid; both resolve
  endpoints driven for a teammate (row, reply, audit, refused before any read);
  the assignment email (details escaped, the cap and "N more", text part,
  subject a count); the notify drive (one email per assignee, details only to
  an org address) and both detail builders over fake threads; the bulk-assign
  endpoint driven (gates before reads, cap, scope failures named, one lock /
  read / write, manager takeover, member refusal, one email); the stats'
  per-member counts and `self` outside the cache; the page's pure helpers
  (options, toast text, median, even split, share).
- **DOM ("R2 DOM"):** the labelled expand row; resolve-for (choice, call, toast,
  a failed attempt keeps the pick, a member offered none); bulk assign (asks
  for a member first, one call, busy bar, assigned leave the selection, failed
  stay); the Dashboard card's share line in both forms.
- **Older pins brought to the new shapes, not removed:** C-8 (the notices carry
  thread ids; the builder takes details and a no-details email names no
  request), N3-SP (cache key v6; the chart now reads a duration — for replies
  only), SP1 (the row's EnteredBy, the header self-heal, the call's fourth
  argument), F41 (a kept answer carries `forWho`), the resolve and auto-assign
  sandboxes (the new helpers loaded), and the SP1 DOM drive's call arguments.
- **Not verified:** nothing ran in a deployed project; no real Gmail thread,
  mailbox or roster was read.

## 26post R2b — the assignment note on the request's own thread

- **Pure ("R2b"):** the note's recognition grid; the thread walk driven with
  the deploying account a member, no member list, a thread the deploying
  account opened and a voicemail thread (and the request still open after the
  note), the newest-message and Expand skips; the note's words; the raw
  message (headers, threading, encoding, BCC, no injected header); the sender
  driven over a fake API (target message, Reply-To, voicemail, no Message-ID,
  a refusal, a throw); the fallback split; the email's "how to answer" line;
  the toggle's default; the page's wording.
- **DOM ("R2b DOM"):** the single and bulk toasts when the note went on the
  thread.
- **Shared sandboxes:** `b13CourtesySrc_`, `sp1Consts_` and a hoisted
  `r2bNoticeSrc_()` now carry the notice constants and `spanishIsAppNotice_`
  — every sandbox that loads the thread walk needs them.
- **Not verified:** no note was sent through the real API; whether a member's
  mail program files it in their copy of the conversation is for the
  operator's trial (S217).

## 26post R3 — Team Notes' All view, the collapsed handbook strip, Dept Requests on 30 days

- **Pure ("R3"):** `managerGetTeamCallNotes` driven over a fake roster (an
  offboarded row sharing a Sheet, no Sheet id, an unreadable Sheet, two reps
  with one note id, the cap, a non-manager, a bad date, no date); the landing
  and first tab; the card's rep id and escaped name; the strip's collapsed
  markup and its CSS; `drHiddenByRange_` (each request once, undated rows
  kept, the department chips respected) and the default preset.
- **DOM ("R3 DOM"):** the All landing end to end (a skipped Sheet, a cut day,
  a comment patch and a delete by rep and note id, the empty day, a late answer
  for another day or sub-tab, a failure); the strip's toggle, Escape (taken
  before the Log's clear-the-note rule), a press and focus outside, an
  identical repaint, opening a section; Dept Requests hiding and showing.
- **Older pins:** E3's host now sits in the Issue label; F9's gate list
  (`test_managerGates_rejectNonManager` in `Tests.js`) gains the endpoint; seven
  Dept Requests DOM drives whose fixtures are dated September open the range to
  *All loaded* first (what they drive is not the range).
- **Visual:** `cn-teamnotes-training-light-wide` keeps the old landing on
  camera; `cn-teamnotes-all-dark-mobile`, `cn-log-handbook-open-*` and
  `deptreq-range-hidden-light-mobile` are new; `managerGetTeamCallNotes` has a
  fixture (X1).
- **Not verified:** nothing ran in a deployed project.

## 26post R4 — Intake: the language switch on the rail, the Sent view in English, diagnosis prompts

- **Pure ("R4"):** the starter term list held to the pickers (every item a
  value of its question's own list and every list value an item, no term or
  short form shared by two items, a short form in capitals; the engine still
  reads Q43); `intakeDxSuggest_` driven — MS in
  Q41, a Spanish name, a short form only as written, an accent folded, a
  longer term over a shorter one, a non-diagnosis entry, an item already
  filed, a dismissed one, a repeat across answers, and a list value picked in
  its OWN question staying filed even against a term another category's list
  shares (the pin that bites the exact-value rule); the prompt's escaping and
  truncation; the client's wiring (the anchor taken before the language
  changes, the rail hosts, the reset, Preview's check).
- **DOM ("R4 DOM"):** the switch on the rail of the PPD and PMD, the place
  kept across a flip (rows stubbed at 40px in English and 60px in Spanish),
  the focus, a press of the language already on; the Sent view in English with
  its one line, for a PPD and a PMD; the prompts end to end — Preview's Go
  back and Preview as is, Add filing the value and lighting its chip with the
  focus back on the answer, a notes prompt not redrawn while the rep types,
  Not this, the flip to Spanish, the reset (g173).
- **Visual:** `intake-ppd-dx-light-wide`, `intake-ppd-dx-es-dark-mobile` and
  `intake-sent-es-light-mobile`.
- **Bite-checks:** every pure and DOM mutation bit, after two corrections: the
  exact-value rule did not bite until the clashing-term pin was added, and an
  own-question clause the filed check already covered was an equivalent
  mutant — removed from the code rather than kept.
- **Not verified:** nothing ran in a deployed project.

## 26post R5 — the handbook's reading column centred; the matrix measures off-centre

- **Pure ("26post R5"):** the centring rules in `styles_handbook.html`, their
  450px DERIVED from the shared reader's 900px column, the band rows' floors
  equal to the shared rows' own paddings, no centring in the shared reader or
  Reference's styles; the `offCentre` measure's shape and the CI gate driven
  over it (the old layout's −230px, a box to the right, a box gone, a report
  from before the field).
- **Visual:** `offCentre` (a new measure — `HB_CENTRED([...])`), a `DESKTOP`
  width of 1920×1000, `handbook-section-light-desktop` (in CI's subset) and
  `handbook-chapter-dark-desktop`. Removing the centring rule reports −230px
  on both boxes in both — the measure bites.
- **Found by the new dark desktop scenario (pre-existing):** CI's axe step
  failed it — the chapter banner's meta line and index heading, `--muted-2`
  `#7b8496` on the tinted banner `#171d27`, 4.49:1. The same view at 1440px
  failed alike; no scenario had drawn a dark chapter banner before. Fixed in
  the handbook's styles (`--muted`); a pure pin computes both pairs from the
  tokens and bites with the rule reverted.
- **Not reproduced:** the pop-out drawer's images, in the mock at 480px with
  `?compact=1` (manual image and slideshow drawn as at 1440px).
- **Not verified:** nothing ran in a deployed project.

## 26post R6 — a manager deletes a recording from the QA queue

- **Pure ("26post R6"):** six tests over the QA sandbox (`qa1Ctx_`, which now
  loads `qaDeleteRecording` and `QA_DELETED_REFUSAL`; `qa2Rec_` is 17 wide):
  the delete driven end to end (row stamped and kept, pieces out of the
  mailbox OUTSIDE the lock and out of the sheet under it, review untouched,
  id-only audit row, a second press writes nothing, later writes refused, the
  player's note); the stuck piece retried by the nightly job with both
  windows at 0, a deleted recording never made "skipped"; another account's
  mailbox left whole; a Drive file and a manual audit with no mailbox call;
  the manager gate before any read; Take next in its list and under the lock;
  the source shape of every reader (list vs coverage, the four refusals, the
  sample, the upload's duplicate check); the page's button, confirm, toast
  and ES2015. Two older pins updated for the header (QA-R2's header pin and
  the QA-21 coverage regex, now `all`), and the queue fixture's shape pins
  (QA-23, QA-27) for `deletedMs`.
- **Bite-checked (11):** the list filter, the pick, the lock re-check, the
  plan's deleted branch, the nightly kind, the mailbox check, the forget,
  the manager gate, the group agent-set, the player's note, the toast.
- **Editor suite:** `qaDeleteRecording` joins `test_managerGates_rejectNonManager`.
- **Visual:** the mock answers `qaDeleteRecording`; no new scenario (the
  button is one more in the detail header's row).
- **Not verified:** nothing ran in a deployed project.


## Cycle 28 Batch 1 + FO-28-1 — near spellings, column roles, the OOP Order's address

- **Pure ("Cycle 28 F1/F2/F3", "FO-28-1"):** thirteen tests. F1 drives
  `insPayorRowObj_` over the real Medicare / MA export's shape and ties the
  filled code cells to `insPayorBlankCodes_`'s count (one rule); the page's
  `insDetailIsCode_`. F2: `insTypoDistance_`, `insPayorNearWords_` and
  `insPayorNearQuery_` each driven on their own (`c28NearCtx_`), then
  `searchInsurancePayors` through the real matcher (`C28_MA`), then
  `insNearSaid_`. F3 / F11 / FO-28-1: the two address keys over one grid, the
  server's refusals, `oopOrderVerify_` through the real checker,
  `cnOopPreviewGate_`'s grid and the guard chain's order.
- **DOM:** five drives — the card's two kinds of cell, the near-spelling
  notice and chip, the address edit (the field's OWN `oninput` / `onchange`
  text is run with the field as `this`: this harness does not compile inline
  handler attributes — `c28TypeAddr_`), a check in flight, and the Preview
  gate.
- **Older pins that followed:** payor fixtures carry `role` (built in the
  shape `insPayorRowObj_` emits — g116's twenty-third); the Payor 2 sort pin
  names `nearAll`; `insMatchKind_` gains `nearShown`; the O1 pins carry the
  checked address and expect an unchecked order refused; the A-1 guard-chain
  context loads the gate.
- **Bite-checked (48):** 46 bite. FIVE did not on the first pass, and each was
  a real gap in a new pin, not an equivalent mutant: the distance's "bound + 1"
  contract (only a case whose length gap and prefix are both inside the bound
  reaches the last line); two slips allowed for any word (no case of a
  7-letter word two off); a state's name taken out (the fixture's state word
  was in a row, so the "known word" rule hid it); `nearAll` set always (no
  near row that still lacked a word); the edit's seq bump (the success path's
  own address check covers it — the FAILURE path does not, and is driven now).
  Two are equivalent and recorded: `if (!full)` (a typed word no row carries
  cannot coexist with an every-word match — the guard saves the pass's cost)
  and the near row's `score > 0` guard.
- **Visual:** two scenarios, `reference-near-spelling-*`; the mock answers a
  `humanna` query and its payor details carry `role`. The CI subset passed.
- **Flaky, not touched:** "Batch H: a PDF is checked…" overflowed the stack
  once and passed on the rerun (FO-26-111 / FO-26-43, the scan's F64).
- **Not verified:** nothing ran in a deployed project; the near pass was not
  run on the five real payor tables.


## Cycle 28 Batch 2 — payroll, signatures and submissions

- **Pure ("Cycle 28 F68 / F54 / F64 / F76 / F39 / F38"):** six tests. F68
  drives `runDailyExportCheck` to `failed` and `automatedExportFailure_`'s
  wording. F54: `empDocPdfSeenError_`'s grid and the page's `edPdfSeenFor_`.
  F64: `empDocPdfBase64Of_` against the old regex's accept set, and the large
  case in a CHILD process with the regexp optimiser off (the old code throws
  there). F76: `rangeApplyPlan_` and `managerSaveDayRange` with and without the
  sixth argument. F39: `exportHolidaySplit_`, then `generateExportSheet_`
  DRIVEN (`b14Ctx_`) — the managers' timezone asked for, `holidayLater` in the
  answer. F38: the real `appendRowsTextSafe_`, `timesheetArchiveTextIdx_` and
  the real archive mover.
- **DOM:** three drives — F53 (reload mid-amendment, detach), F54 (the button
  through load, failure and "Try again"; a fourth boot reads the markup with
  `edLoadDocPdf_` stubbed out), F76 (the box, the confirm, the sixth
  argument). The P2 export drive gained the F39 lines.
- **Older doubles that followed:** four `submitPunchAdjustRequests` sandboxes
  capture the row through an `appendRowsTextSafe_` stub; the TC-07 and ST2
  archive sandboxes load `timesheetArchiveTextIdx_`; the B3 and S2 source pins
  expect the text append (S2's list of plain-text appenders gains the submit);
  two intake sandboxes load `intakeDraftAmendOf_`; the TC-02 range drive loads
  `rangeApplyPlan_`; the P2 pins expect the new call shapes.
- **F63 — dates computed:** the FO-26-61 and FO-26-62 Day Edit drives use
  `deRecentWeekday_()` and `deDayAfter_`. Both harnesses were then run with
  every clock moved 60 days on (a preload that shifts Node's `Date` and each
  jsdom window's): all green, and the same run over the previous commit fails
  those two drives. The preload was a scratch file — it is not in the
  repository, so nothing repeats the sweep (FO-28-11).
- **Bite-checked (40):** all bite. Two did not on the first pass, and each was
  a gap in a new pin (g116): the export dropping the "still to come" list (the
  F39 pin never drove the export) and the Sign button built enabled (the
  loader's first act disables it too, so the markup was never read alone).
- **Visual:** two scenarios, `dayedit-range-*`; the CI subset passed. The PDF
  sign screen was also driven in real Chromium with the real pdf.js, outside
  the matrix: shut at once, open when drawn, shut with its message when pdf.js
  is blocked.
- **Editor suite:** the three `managerSaveDayRange` calls pass `true` (their
  fixture ranges may span a weekend); the suite has no test of the default
  (FO-28-10). Not run.
- **Not verified:** nothing ran in a deployed project.


## Cycle 28 FO-28-7 — a failed period export stays failed

- **Pure ("FO-28-7"):** four tests. The list's helpers on their own
  (`exportOwedParse_`, `exportOwedFold_`, `exportOwedCovered_`,
  `exportOwedEarlier_`); then `runDailyExportCheck` and `exportAdpRange` DRIVEN
  over one in-memory Script Property across several mornings — the failure,
  the morning after (the defect: it ended ok), a weekend, a partial manual
  export, a failed one, a refused caller, the covering one, the clean check
  after it, two periods at once, a re-run that sends; an unreadable list
  (`idle`, and a failure of the run's own still said); the dialog's line.
- **`c28OwedLoad_`:** the shared loader — the list's REAL helpers and constants
  (read from the source by `extractConstDecl_`) over a store the caller owns.
  Every sandbox that runs the check or the manual export loads it; the R1 and
  F68 drives do now.
- **DOM:** one drive — Generate Export pressed in the real dialog, the answer
  flushed with, without and with no `clearedFailedExports`.
- **Bite-checked (24):** all bite — 22 pure, 2 DOM.
- **A pin that followed late:** the DOM drive selects on `a.exp-result-link`,
  which makes that class a harness hook, so T6 asked for it to leave the
  bare-class list. The pure harness was last run BEFORE the DOM drive was
  written, so the code commit went out with T6 red; the next commit removes
  the entry. Run both harnesses after the last test is written, not before.
- **Not covered:** which timezone dates the list's "failed on" day (the stub
  formatter ignores it); the editor suite has no test of the list. Nothing ran
  in a deployed project.

## Cycle 28 Batch 3 — Spanish Inbox and Dept Requests act on what the card showed

- **Pure ("Cycle 28 F20 / F21 / F22 / F23 / F24"):** ten tests. F20 and F21
  drive `spanishThreadRoles_` and `spanishVmFold_` over the same threads — the
  app's note on a voicemail thread, a member's out-of-office by header and by
  subject, no member list, an unreadable header. F22: `spanishCardStale_` /
  `spanishNewestByWalk_` as a grid; `resolveSpanishThread` DRIVEN (refused,
  nothing written, no reply; the card's own request; no token); the bulk with
  two cards that showed DIFFERENT times, in both orders; the pending payload's
  `shownMs`. F24: `claimSpanishThread` and `assignSpanishThreads` driven —
  `gone`, no row, no email, the audit count. F23: `drRunWrites_`'s plan, then
  `resolveDeptRequests` driven with its read and write COUNTS, a run whose
  write throws, and a row that moved between the scan and the read (g164).
- **DOM:** six drives — F22 single and bulk (the fifth argument, the card and
  the note kept, the list read again), F24 (the claim and the bulk assign),
  F25 Spanish (a tick in a group that is then closed), F25 Dept Requests bulk
  and single (a closed fold; an `already` row).
- **Older doubles that followed:** the Spanish and Dept Request sandboxes load
  the new helpers; four exact-argument assertions read the first four
  arguments; the DR resolve source pins expect `drResolveCells_` and the
  `already` rule; the DOM fixture's and the visual mock's pending items carry
  `shownMs`, the mock's assign answer `gone`; `server-split-manifest.json`
  regenerated.
- **Bite-checked (43):** 26 pure, 17 DOM. Four did not bite on the first pass,
  and each was a gap in its pin, since closed: (1) the bulk resolve judging
  every request by the FIRST card's time — every card in the drive had shown
  the same time; (2) the Dept Request fold's own state deciding what is on
  screen — jsdom has no animation, so a closing fold was hidden at once and the
  state was never asked; the drive now gives the fold a height and an `animate`
  stub and asserts MID-animation; (3) and (4) an `already` row's two figures —
  its open age as a resolution time, and its count as a hand-marked resolve —
  now read through `drKpiCounts_` for a rep's strip and a manager's team strip.
  One equivalent mutant is recorded, not bitten: `spanishSeenOf_`'s own-key
  test sits behind its number test.
- **Visual:** the Spanish Inbox and Dept Requests scenarios re-shot clean; no
  new scenario — a toast, a count, which rows a press takes (FO-28-16, won't
  do).
- **Not verified:** nothing ran in a deployed project; every Gmail read is a
  double, so F20 + F21's extra reads and F23's lock time are untimed.


## Cycle 28 FO-28-13 — the reminder pins on a workday

- **What was red:** "F54 (cycle 26)", "F47 (cycle 26)" and "FO-26-95" drive
  `hbSendTrainingReminders()` on the real clock; since 26post R8 a weekend run
  sends nothing. Red every Saturday and Sunday (UTC), and `counts.mjs --check`
  and CI's client-tests job with them. The R8, HB3.4-d and FO-26-49 pins
  already named a clock.
- **The fix:** `hbWorkdayMs_()` beside `hb34Clock_` — now on a weekday, the
  same time on Monday after a weekend — handed to every world in the three
  tests; their outer `Date.now()` arithmetic uses the same instant; F47's
  changelog dates are counted from it. One outer read was easy to miss:
  F54's `big.hbDay_(new Date())` compared the real day with the world's.
- **`Date.now` is frozen in this realm** by an earlier pin (g116's
  seventeenth): the helper's first draft read it and took 2026-09-28 for
  today. It reads `new Date()`.
- **Pure ("FO-28-13 (Cycle 28)"):** one test — the helper over fourteen days,
  the run driven idle on a Saturday and a Sunday and ok on the helper's
  instant for each, and a net DERIVED from `run.js` itself: every test that
  calls the run names `hb34Clock_`, non-vacuous by a floor on how many do.
- **Bite-checked (4):** all bite — a pin stripped of its clock, and the helper
  moving nothing, Sunday two days, Saturday one.
- **Swept:** the pure harness on each of the seven days of the week and the
  DOM harness on a Saturday and a Sunday, by the clock-shift preload that is
  not in the repository (FO-28-11). A weekday-only CI run cannot see this
  class; nothing in CI moves the clock.


## Cycle 28 Batch 4 — notifications and job honesty

- **Pure ("Cycle 28 F30 / F32 / F60 / F14 / F34 / F35"):** eleven tests. F30
  is six: a DERIVED net (every `BRIEF_STREAMS` type is a manager email type,
  every brief section belongs to exactly one stream, the callers of
  `briefStandDown_` are exactly the rule's four each under its own type and
  key, the gate's only other reader is `automationDetectorChecks_`, and every
  `getFlag_('…')` literal is a `FEATURE_FLAGS` key — the seams audit's SF-2);
  `getMyNotifyPrefs` driven; `briefStandInSplit_` / `briefStandDown_` /
  `briefForManager_` as grids; `sendManagerDailyBrief` driven with managers
  whose switches differ; each of the four digests driven with one
  manager who turned the brief off; `notifyPrefsHtml_` over the payload. F32:
  `briefSkipDayCarries_` as a grid, seven skip-day runs, the Monday gate, the
  detector's `liveness` read. F60: Friday cut off → Saturday → Sunday →
  Monday's report; a holiday; reminders off; a run in progress; the page's
  sentence. F14, F34: `cnJobsTableHtml_` and the problem list driven. F35:
  `warmCdrMetricsCache` through the real `runAutomationJob_`.
- **`briefKit_`** loads the real brief helpers into every sandbox that drives
  the brief or one of its digests, so an older pin cannot keep a private copy
  of the stand-down. CORE-01, G3, Batch F, R1's Saturday drive, the A2
  fixture (`deliveryLogFails`) and the 26post N payload and panel pins
  followed the new shape; the visual mock's `getMyNotifyPrefs` carries
  `viaBrief` / `briefKey` and both `getAutomationHealth` fixtures
  `deliveryLogFails: null`; `server-split-manifest.json` regenerated.
- **Three pins tightened by the bite plan, before any mutation ran** — each
  could not have failed for a mutation it was written to catch: (1) the F32
  skip-day drive's `stampDigestLastRun_` double recorded the call and wrote
  nothing, so reading the delivery beat AFTER the heartbeat stamp — which,
  through the fallback, always finds something to carry — was not
  observable; the double now writes the map. (2) The F14 pin asked whether a
  failed row said "Failed"; with several failed jobs in the fixture, a row
  carrying ANOTHER job's finding passed — each row is checked for its own
  finding's text. (3) F60 drove the weekend and reminders-off returns and
  never the holiday one.
- **Bite-checked (67):** all bite — F30 ×30, F32 ×10 (CORE-01 among them),
  F60 ×9, F14 ×6, F34 ×5, F35 ×4, and three on the detector's `liveness`
  option. Run in parallel in scratch worktrees.
- **Found by the regression check, not by a pin:** with the detector on the
  delivery beat, a brief switched back on after days off raised "trigger
  missing or last run did not deliver" until the next brief. The detector
  reads the heartbeat; the tripwire that expected an argless call expects
  `{ liveness: true }`.
- **Visual:** the settings-panel and Admin → System scenarios re-shot clean.
  No scenario draws a heartbeat row reading Failed or Ran in part, or the
  delivery-log finding (FO-28-21).
- **Not verified:** nothing ran in a deployed project; the editor suite holds
  no test of these paths; every mailbox, property store and clock is a
  double.

## Cycle 28 Batch 5 — manager screens that mislead

- **Pure ("Cycle 28 F13 / F37 / F40 / F69 + F77 / F78"):** six tests. F13
  drives `managerGetUnresolvedActionCount` over a roster with an offboarded
  row that still has a Sheet id, and asserts the Sheet is never opened. F37 is
  two: `actDayHeld_` as a grid and `tcalFlagsHtml_` driven over a held day, a
  day before `keptFrom`, a `noLog` read and no read at all; and
  `managerGetTeamActivity` shipping `noLog`. F40 drives
  `computeMissedClockOuts_` with and without `{everyone: true}`, drives
  `getTeamPendingTasks`, and holds the email job's and the brief's call sites
  to one argument. F69 + F77 drives `edIssueDraftReset_` over a full state
  object and the three warning helpers. F78 is a source pin over the call
  sites — which four reloads pass `keepAssign`, that the assign's own success
  does not, and that every letterhead action re-reads with a keep.
- **DOM ("Cycle 28 F42 / F69 / F77 / F71 / F78 DOM"):** six drives. F42 ticks
  two of three requests, decides the third, and holds the server's answer
  while the queue reloads. F78 is two — Team Training and the letterhead
  cards.
- **Older pins that followed the change:** PR3-3 (`mgrSwrRenderBlocked_` has
  four conditions, not two), OPS-2 (a decide marks and finds its row by
  request id), the PERF pin over Team Training's failed refresh, and the two
  Day Edit flag drives (FO-26-61, FO-26-62), which load the shared guard.
- **Bite-checks: 53 mutations, all bite** — after one pin was sharpened. The
  NO BITE: removing `!COACH_STATE.emps.error` from the drawer's held-copy test
  changed nothing, because a failed read also has no list, so the other clause
  caught it (g116's twelfth direction — a case that fails two guards proves
  neither). The drive now feeds a copy with an error BESIDE a list, and an
  answer with no list, each on its own. Two assertions were sharpened before
  the run because a planned mutation could not have bitten: a deleted quiz
  leaves the picker on its first option (an empty `value` is also what a
  missing option reads as), and the saved letterhead card is checked against
  the server's trimmed text, not the text typed.
- **Not mutated, and why:** `if (COACH_DRAWER !== d) return;` in
  `coachDrawerLoadEmps_` — the fill's own checks stop the same answer, so the
  line is redundant as the code stands and no pin claims it.
- **Mistakes of mine worth keeping:** a value returned from the vm sandbox
  needs `hJ(...)` before `deepStrictEqual` (cross-realm, again); `run.js` has
  no `section()` — a heading there is a `console.log`.
- **Visual:** Coaching, Issue Docs, the letterhead cards, Team Training and
  Manage Time re-shot clean. No scenario draws the new warnings, the loading
  picker or a ticked-and-dimmed queue (FO-28-26). A 3.7:1 muted span in
  `manage-dark-wide` predates the batch — measured on the commit before it —
  and is not on F90's list (FO-28-27).
- **NOT verified:** nothing ran in a deployed project; the editor suite holds
  no test of these paths; every sheet, roster and RPC is a double.

## Cycle 28 Batch 6 — QA: reach and recordings

- **Pure ("Cycle 28 F46 … F51"):** nine tests on a new wrapper, `qa6Ctx_`,
  over the QA-R1 sandbox (`qa1Ctx_`). F46 drives `qaGetRecording` — a row
  older than the list's read, a deleted row, a string not shaped like an id
  (no read made), no tab, the gate — and a second pin holds every open-by-id
  path to the one opener and drives `qaListScopeText_`. F47 is two: the tail
  count (`qaTailCut_`, `qaTailCutCount_`, `qaCoverageCutText_` — a tab past
  the tail with nothing of the period behind the cut is NOT a caution; a
  failed count is "could not be counted") and the sampler (the sentence on a
  pick and on both refusals; the count taken before the lock, read off the
  lock log). F48 drives unshare and release on a deleted row, the share and
  the assign still refused, and the agent's playback answer after the scope
  checks; a second pin is source-shape for My Reviews, the Log and the
  pending picker. F51 drives `qaDoneStampFor_` as a grid, the status write,
  the forget, and the plan over done, reopened, reopened-young and legacy
  rows and a `{reviewed: 30, unreviewed: 0}` setting. F49 drives
  `qaAssignableEmails_` and the prompt text. F50 drives the route the message
  names: the same file refused on a live row, accepted after the delete.
- **DOM ("Cycle 28 F46 / F47 / F48 / F49 (DOM)"):** seven drives — the
  off-list open with three late answers (the view changed, a newer open, the
  tab entered again), the Log card's hint, the deleted detail, My Reviews'
  deleted card, the list and coverage lines (and their absence on a whole
  list), the sample's warning toast, the Assign prompt.
- **Older pins that followed the change:** the QaRecordings header literal in
  QA-10 and QA-R2, the row builder `qa2Rec_` (18 wide), the R6 pin (share and
  assign refuse a deleted row conditionally), Seams F1, the QA-R1 playback
  message, the QA gate enumeration, the mock's Log entries. `qa-myrev-audio`
  left the T6 grandfathered list — a DOM drive selects on it now, so it is a
  hook and no longer bare.
- **Bite-checks: 38 mutations, all bite** — 34 over the first commit (20
  pure, 14 DOM), then 4 over the refined clean-up plan. No NO BITE.
- **Not mutated, and said so:** the Log's pending-picker skip and
  `getMyQaReviews`' deleted mark (source-shape pins), `getQaQueue`'s wiring of
  `tailCut` and `assignable`, and the sampler's "before the lock" ordering
  beyond the one driven order check.
- **Mistakes of mine worth keeping:** `qa1Ctx_` already declares
  `QA_STATUSES` — a second `var` in the sandbox is a redeclaration error, not
  a shadow. A call the DOM harness auto-answers through `h.run.respond` is
  NOT recorded in `h.run.calls`; record the arguments inside the responder.
  `counts.mjs --write` killed part-way leaves the block half-written — run it
  under `nohup` and check the block before committing.
- **Visual:** the 17 QA scenarios shot; three are new —
  `qa-detail-deleted-light-wide`, `qa-detail-deleted-dark-mobile`,
  `qa-queue-cut-light-wide` — none in CI's gated subset. No overflow, page
  error or missing fixture. One low-contrast pair, older than the batch and
  first measured by the new dark scenario: a toned scorecard chip at 3.74:1
  (FO-28-29).
- **NOT verified:** nothing ran in a deployed project; the editor suite
  gained one gate-list entry and was not run; every sheet, mailbox, roster
  and RPC is a double; the `DoneMs` header's self-heal on a real, older tab
  was not exercised.

## Cycle 28 Batch 7 — Access, PHI edges and intake state

- **Pure:** nine tests. Six are named "Cycle 28 F29 (driven…)" over a shared
  loader, `loadTeamRepView_`, that puts the floor and the two builders in the
  sandbox: the floor as a grid (nobody, one, two, three, and an unknown
  count); the totals as an allow-list (the exact key set, and that the
  builder names no outbound and no Spanish key); each group withheld on its
  own count, coverage needing both halves; the trend (a thin day nulled and
  marked, the count never sent) and the view without queue or department
  rows; the endpoint's four counts and the bumped key; the page's sentences
  with the floor read from the payload. "F61 (Cycle 28)" drives both handbook
  writers through the limit — refused with no lock taken (a lock counter,
  and the source order of the count and the lock), counted only for a
  written row, an unreadable cache let through. "F12
  (Cycle 28)" drives `kbRecordView`: caller and arguments before the lock,
  the cap at the constant, and the count gone at the next clock hour. "F55
  (Cycle 28)" holds the reader's rule beside the server's over a corpus and
  renders the rewritten body.
- **DOM:** four drives. "F29 DOM (Cycle 28)" builds the rep payload through
  the SERVER's own functions (`b7RepView_` extracts them from the server
  source with the pure harness's `extractRawFunction`) and draws it with the
  real page — a two-rep day, a four-rep day,
  and the manager's view of the same numbers. "F70 DOM (Cycle 28)" reads the
  real card fixture (`i3-card-lines.json`), then removes and adds an image.
  "F73 DOM (Cycle 28)" dispatches paste events at the Scratchpad, the
  drawer, a dialog, a field in the shell, the form, and the body. "F55 DOM
  (Cycle 28)" opens a stored document and asserts no `<img>` for the linked
  address is ever put on the page.
- **Older pins that followed the change:** six rep-view pins (the shared
  loader; the exact key set without queue and department rows; fixtures given
  cohort counts), three cache-key pins (v11), the transfer-row condition pin,
  the ED4 reader source pin, and the editor test
  `test_metrics_getTeamMetrics_nonManagerRejected` (the floor's assertions —
  not run). Five invariant rows' cache-key literal moved with the code, as
  the INV-472 pin requires.
- **The visual mock:** the server's rep-view builders are verbatim copies in
  `mock.js` (the F4 mirror pin holds them byte-identical), its fixtures carry
  cohort counts, `?role=rep` serves the rep view and `?teamcohort=2` a
  two-rep window whose last seven trend days are thin too. Three scenarios —
  `metrics-team-rep-light-wide`, `metrics-team-rep-held-light-wide`,
  `metrics-team-rep-held-dark-mobile` — shot and read: no overflow, narrow
  text, low-contrast pair or page error. None is in CI's gated subset; the
  rest of the matrix was not re-shot.
- **Bite-checks: 27 mutations, all bite** (14 DOM, 13 pure). Six needed a
  second run, for two reasons that are the tool's and mine, not the pins':
  three read NO BITE because the needle did not name the pin (the pins are
  "Cycle 28 F29 …"; the needle was "F29 (Cycle 28)" — tests failed, the tool
  looked for a name that was not there), and three were refused for a double
  quote in the mutation. **A NO BITE is first a question about the needle.**
- **Mistakes of mine worth keeping:** jsdom runs no inline `onclick` — a
  `.click()` on the gallery's remove button did nothing, so the drive asserts
  the attribute and calls the named function. jsdom has no
  `isContentEditable`; the paste rule also asks `closest('[contenteditable]')`,
  which is right in a browser too. Rows returned from the `vm` sandbox fail
  `deepStrictEqual` across realms — round-trip them through JSON first. A
  hand-made list of OCR lines produced no card; the real fixture did. F12's
  first draft renewed its count's expiry with every write, and a pin that
  only filled the cap would not have seen it — the pin moves the clock an
  hour.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run; every cache, lock, sheet and RPC is a double; no scenario was
  walked in a browser; a real pre-F44 document with a linked image was not
  to hand.

## Cycle 28 Batch 8 — Failures and controls that were out of sight

- **Pure:** seven tests. "Cycle 28 F93 (driven)" drives the cue's pure rule
  (`mtScrollCueState_`) over a grid of widths and scroll positions and the
  wrapper mark `mtRenderTable_` writes for a pinned table; "Cycle 28 F93: the
  cue is wired once…" holds the boot wiring, the fold and the pin in the
  shared table's CSS (the pin's surface and tint read without a fallback,
  `tr[hidden]` restated) and the three tables that opt in. "Cycle 28 F92 + F85
  + F86" holds `--tool-tabs-h` and the jump bar's `top`, the form viewer's
  flex column with no window-height guess, and the phone rule that lets the
  bar's sentence wrap. "Cycle 28 FO-28-39 (driven)" drives `recordViewEnter`:
  the cap at the constant, a failed append not counted, an unreadable count
  let through, the count gone at the next clock hour. "Cycle 28 FO-28-32
  (driven)" drives `qaAddComment` and `qaSaveScorecard` on a deleted and a
  live row (nothing appended, no audit row, the sentence by name) and
  reads `qaDeleteComment`'s source for no deleted test; its partner holds the page's sentence and
  the frozen test. "Cycle 28 Batch 8: the matrix measures…" holds the
  `covered` measurement's order (before the screenshots), CI's findings, the
  new scenarios in the subset, and that each names the box it holds. No pin
  forbids `scrollIntoView` in a hook — the rule is held by the visual bites
  and INV-566.
- **DOM:** three drives. "Cycle 28 F93 DOM" draws a table wider than its
  card, scrolls it, resizes it, and draws one that fits (no mark). "Cycle 28
  F91 DOM" fails the tree read by `{error}` and by transport and reads the
  main panel, then presses Try again. "Cycle 28 FO-28-32 (DOM)" opens a
  deleted recording's detail with a scorecard and a comment and a live one.
- **The visual matrix:** a `LAPTOP` width (1100×900); a new measurement,
  `covered` (scenario option `uncovered: [selector]` — each box hit-tested 4px
  inside its four corners; something on top, a clipping ancestor, the
  window's edge, or not found, is a finding); six new scenarios
  (`qa-queue-actions-light-laptop` / `-tablet`, `manage-punches-light-laptop`
  / `-half`, `admin-team-light-laptop` / `-half`) and `uncovered` on five
  existing ones. CI's subset gained the three laptop scenarios and passed. A
  wider re-shoot (the metrics, manage, QA, coaching, admin, training,
  employee-doc, Spanish and Dept Request scenarios) found no layout finding —
  its contrast findings were not read. `probe.mjs` (new) measures one screen
  from a JSON description — a before/after tool, not a gate.
- **Older pins that followed the change:** the F48 pin (a deleted
  recording's sentence), PR4-5 (the coaching fold), the Team Members fold pin
  (900px → the container query and 1023px), and the T6 ratchet's
  grandfathered list (`mt-detail` has a rule now; the list shrank by one).
- **Bite-checks:** 17 source mutations — 16 bite (6 DOM, 10 pure); `max > 1`
  in `mtScrollCueState_` is an equivalent mutant (the two comparisons after it
  imply it), recorded, and `x < max - 1` bites in its place. 7 visual
  mutations, each a fix undone, rebuilt and shot: 6 fire `covered` across ten
  scenarios; F86's cannot — the scenario holds Try again, not the cut
  sentence (FO-28-44). The first visual bites found two faults in the new
  check (g116's thirty-fourth and thirty-fifth): measured after the matrix's
  own scroll, and hooks whose `scrollIntoView` scrolled the wrapper too.
- **A mistake of mine worth keeping:** an unescaped apostrophe in a pin title
  left `run.js` unparseable in a local commit; caught before the push.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run (no editor test was added for the two refusals — the pure pins
  drive the real server functions); no scenario was walked by a person;
  Safari and Firefox were not measured.

## Cycle 28 Batch 9 — Keyboard, dark mode, small things

- **Pure:** nine tests. "Cycle 28 F90" holds the five dark-mode pairs the
  matrix measured; "Cycle 28 F94" the root `color-scheme` per mode, the print
  block's light one and the Spanish selects' class; "Cycle 28 F88 (driven)"
  the `data-stick` mark `mtRenderTable_` writes and the Team table's opt-in;
  "Cycle 28 F96(a)+(e)" the Spanish subtitle and the Reference cap read from
  `--tool-tabs-h`; "Cycle 28 F96(b) (driven)" `edCopyRefused_` over an
  altered text, an altered signature record and a clean one; "Cycle 28
  F96(d) (driven)" `drDeptCounts_` over requests in and out of the range;
  "Cycle 28 F72" the open Flow node's rule; and two derived nets — "Cycle 28
  F83" (a class the shared reader emits that `web-app/` styles is styled in
  `handbook-app/` too; it bit on its first run, on `kb-draft-banner`, before
  the re-sync) and "Cycle 28 F89" (an icon-only `<button>` carries a name;
  its known list only shrinks — FO-28-50).
- **DOM:** two drives. "Cycle 28 F96(c)" fails the Log read with nothing
  kept and reads a dash on every chip, then reads again and counts; "Cycle 28
  F72" opens and closes a Flow view team node. MRD-4's drive gained the
  card's dialog role, its label and Enter / Space on a mark; "F14 + F44 DOM"
  draws an altered document with no copy buttons and still drives the refusal
  inside `edOpenCopy_`.
- **Older pins that followed the change:** V-9 (the Reference cap's
  literal) and MRD-8 (the print block's first line).
- **Bite-checks:** 21 source mutations — 20 bite (5 DOM, 15 pure). Renaming
  only the handbook copy's base `.kb-draft-pill` rule did not bite: the net,
  like the T6 ratchet, counts any rule naming the class, and
  `.kb-man-ix .kb-draft-pill` remained — recorded in g116 as the
  thirty-sixth lesson; taking every rule away bites. Ten mutations were first
  refused by `bite.sh` for a double quote and were re-run from mutation files,
  each checked to apply before it ran.
- **The visual matrix:** no new scenario. The dark contrast sweep over 104
  dark scenarios went from six low pairs to none; CI's subset and the axe run
  passed; a re-shoot of the scenarios over the areas touched found no
  overflow, low-contrast pair or page error.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run (no server code changed); no scenario was walked by a person;
  Safari and Firefox were not measured.

## Cycle 28 Batch 10 — Reference tables and imports

- **Pure:** seven tests and one case. "Cycle 28 F4 (driven)" fails a changed
  picture's fetch and reads the kept key with its OLD signature (none when
  nothing was stored), then that the next plan fetches again; "Cycle 28 F5
  (driven)" reads a grid of Accepts cells through `locCityAccepts_` (refusals,
  no-limit phrases, part and unsure words, single letters) and the check's yes
  / cannot tell / no order; "Cycle 28 F6 (driven)" previews, changes the fake
  tab, and reads the refusal with nothing written; "Cycle 28 F7" holds the
  import to `sheetReplaceBody_` with its header and no `clearContents`
  (wiring); "Cycle 28 F8 (driven)" reads names and State cells through
  `insStatesIn_`; "Cycle 28 F9 (driven)" cuts both KbFeedback readers and the
  request list and reads `cutFrom` and the page's note, an empty list
  included; "Cycle 28 F10(a) (driven)" files a late misspelled plan and reads
  it listed. The OOP-B block gained "Cycle 28 F10(b)", a quote keyed by one
  code of a multi-code cell.
- **Older pins that followed the change:** the ADM-05 driven pin (now "ADM-05
  (cycle 23) + Cycle 28 F7" — a 1,200-row import over a 1000-row grid, and a
  failing write that leaves the old rows; the old ADM-05 wiring pin was
  replaced), DT-3, the cycle 26 F37 fingerprint pin (two parts; "put back
  unchanged" is "still in place"), the 26post O2 plan pin, the Payor 2
  certain-state pin ("BCBS of Ohio and IL plans" is certain of OH only), the
  S2 raw-writer list (`kbImportDataTable` left it), and the loader for
  `locCityAccepts_`. The `adm05Sheet_` fake drops trailing blank rows and
  cells, as `getDataRange` does, so a write over a longer table can be read
  back; the import contexts load `sheetReplaceBody_` in place of
  `kbEnsureGrid_`. The split manifest was regenerated (`oopImageFailRow_` in,
  `kbEnsureGrid_` out).
- **Bite-checks:** 13 source mutations, all bite — F4, four for F5, F6, two
  for F7, F8, two for F9 and one each for F10(a) and (b). Every mutation ran
  from a mutation file with `--fn`.
- **DOM:** no change. **The visual matrix:** not re-shot — no mock draws the
  new city line, the tail notes or the import refusal (FO-28-55).
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run; S266 and the scenarios Batch 10 extended (S71, S130, S181, S238,
  S252) were not walked; the preview's added full-table read was not timed
  (FO-28-54); the Accepts vocabulary was not read against the real sheet
  (FO-28-53).

## Cycle 28 Batch 11 — Config saves and server lows

- **Pure:** eleven tests. "Cycle 28 F15 (driven)" ×3 — the keyed-map merge
  grid (added, edited and removed keys; a key moved differently is a
  conflict, the same value is not), `saveDepartmentEmails` from a page left
  open (THE REGRESSION: another admin's department survives, a stale stamp
  merges, no stamp is refused), and a member set that merges beside a
  templates save that is refused by name with its stored value untouched;
  "Cycle 28 F15" ×2 — a derived net holding every Config save to
  `adminCfgSave_('<card>'`, `getAdminConfig` to `cfgStamps`, the mock to a
  stamp per card, and the page to `cnCfgBaseline_` / `cnCfgRebase_`;
  "Cycle 28 F36 (driven)" — the copy's columns and order are the table's;
  "Cycle 28 F27 (driven)" — present by activity, lunch, clocked out, the
  Philippines team and an unread presence map; "Cycle 28 F28" — a derived net
  over every `spanishVmFold_` call's `seen`; "Cycle 28 F33 (driven)" — a late
  Queue Split moves the stamp, another column does not, a tab without the
  header reads no more; "Cycle 28 F56" — the pure cutoff and owed grid, and a
  driven recap that fails one week and sends both the next.
- **Older pins that followed the change:** ten legacy Config save pins run in
  sandboxes with no `adminCfgSave_` — a stand-in, `loadAdminCfgFastPath_`,
  runs the save's write callback, and the client call regexes expect the
  baseline argument; batch-5, A7, A9, M6, the Spanish-members pin, QA-15,
  QA-24, BCV-4, BRK-4 and C-N8 (the saves' new signatures); the R1 recap pin
  and the cycle 26 F44 window regex (the earliest owed cutoff); the FQ10 read
  list (one more header read); the M1, DQ1 and DS2 source pins and the F35,
  DQ1, DT1 and S1+S3 DOM drives (the copy's new order). `Tests.js`'s
  property-size guard test sends a stamp.
- **Bite-checks:** eight source mutations, all bite (pure), each through
  `bite.sh --fn` from a mutation file — the stamp check, the merge's conflict
  line, the Rep column's copy, the presence rule, the `seen` set, the Queue
  Split read, and two in the recap (the owed map never written; the owed rep
  given the team cutoff).
- **Visual:** `admin-config-light-wide`, `metrics-team-light-half` and
  `metrics-team-dark-wide` re-shot — no page errors, no missing elements,
  overflow 0; the mock's `getAdminConfig` gained `cfgStamps`.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run; S267 was not walked; the merged value is not repainted until a
  reload (FO-28-56).

## Cycle 28 Batch 12 — Small client items

- **Pure:** five tests. "Cycle 28 F41" — a driven Day Edit save over a fake
  Timesheet: a moved suggested lunch (or only its Lunch In) clears column J on
  both lunch rows, a save that moves only the Clock In keeps the mark, and the
  pure `managerSugLunchRow_` grid; "Cycle 28 F43" ×2 — `payCloseSummary_` with
  failed periods beside counted ones, and the pay statement's `boundsError`
  (source, with the DOM drive reading the words); "Cycle 28 F44 (driven)" —
  `clkNeedsYouHtml_` for a manager, a CSR preview and no state; "Cycle 28 F95"
  — the ten fixes held in the source. The T3 resume pin now records column J.
- **DOM:** four new drives — "Cycle 28 Batch 12 DOM" (a clock refresh answered
  before and after a punch, then one with none in between; the Adjust list's
  failure, `{error}` and stale-open cases), "Cycle 28 F16 DOM" ×2 (the pinned
  tray and History re-asks, capped at two; the form-gone toast), "Cycle 28 F43
  DOM" (the pay statement's unread dates). Four drives extended: 26post G
  (focus on the card; Keep puts it away behind the bar, gestures held, Start my
  day from the bar — the bar's button is called directly, since inline
  handlers do not run under `runScripts: 'outside-only'`), R14 (the filter box
  marks nothing Unsaved, with a non-vacuity check that a real edit arms the
  guard), Batch F 1-on-1 (a void keeps the dialog and the typed note), UI-ESC
  (the quiz editor mid-save, its focus return, an import for a closed editor,
  the coaching drawer's focus return).
- **Older pins that followed the change:** the New day drive's "Keep keeps the
  card" became "puts it away"; the intake placeholder assertion; the
  pay-statement mock's `boundsError`; `managerSugLunchRow_` in the two
  `managerSaveDay` sandboxes; `adpSetSource_` in the resume sandboxes;
  `empState` in the Needs-you ctx; `ts-recent-row` left `A2_INVERSE_OK`.
- **Bite-checks:** twenty source mutations, all bite — six pure, fourteen DOM
  through `bite.sh --dom --only --fn`. The quiz-editor focus mutation first
  said NO BITE: the drive never moved the focus into the editor, so it never
  left the opener (g116 — the state the defect needs was not set up). The
  drive focuses the title field before saving, and it bites.
- **Visual:** measured with `probe.mjs` before the code commit (the sidebar
  label and id, the Recent rail, the audit address at 800–1440 px, six
  handbook tables at 390 px with large text); CI's visual gate passed on the
  push.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run; S268 was not walked; Safari and Firefox were not measured.

## Cycle 28 Batch 13 — Tests and tooling

- **Pure:** nine tests. "F65:" ×3 — `bite.sh`, `push-env.sh` and
  `handbook-push.mjs` each driven as the real script in a throwaway repository
  with a fake clasp or harness that sends a real signal (`setsid -w` and the
  process group for `bite.sh`, whose harness runs in a command substitution);
  the push scripts' dirty-tree refusals and the `PUSH_ALLOW_DIRTY` override.
  "F66(a)" — the derived stash net over every endpoint's property writes.
  "F66(b)" — every public lock-taker gated first, driven. "F66(c)" — the new
  DOM runner driven in subprocesses: a clean run, a red run, a test that never
  settles, a hung test with a live interval, a slow pass, a fake clock, the
  DOM_ONLY refusal. "F82" — the guard driven in a vm, and the runner set
  derived. "F84:" ×2 — `scrollToBottom` over a fake page (a clamping
  `scrollTop`; a panel, a dialog, a scroller at its end, a dialog at its end,
  nothing) and the mock's inferred weekdays, Config hooks and coaching picture.
- **DOM:** no new test; `runDom.js` runs through `dom/runner.js`, 604 passed.
- **Editor suite:** `test_managerGates_rejectNonManager`, the two tag tests and
  the KB AI settings test stash what their endpoints write; every `test_*`
  refuses prod on its own. Not run (needs the DEV instance).
- **Bite-checks:** thirteen, all bite. The first handbook-signal run said NO
  BITE with one test red — its needle was wrong (g116's thirty-ninth). The
  `bite.sh` trap was checked by hand: the old script left its mutation on a
  signal.
- **Visual:** every mobile, compact and tablet scenario shot; the first run
  flagged eleven repeats of scrollers already at their end, which led to the
  room-left rule, and the eleven re-shot clean. CI's visual gate passed.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run; S1, S2, S205, S209 and S269 were not walked.

## Cycle 28 Batch 14 — Docs and job lows

- **Pure:** seven tests. "F75:" — the gotcha index lines are rule · trigger ·
  pointer (a Detail link each, a bounded Verify) and each decision one link on
  its own line. "F67:" — the four statements. "F17: a run skipped" — the stamp,
  `digestSkipOf_` (a mark under a moved heartbeat is not read) and the jobs-table
  row driven, with a derived net over every `mailSkippedOutcome_` site. "F79(a)"
  — through the shared `eodRun_` runner (lifted out of the Seams F2 test, with
  `readAutomationErrors_` / `parseTimestampMs_` stubs and a moved clock).
  "F79(b)" — `notifyRepOfFormSubmission_` driven for a departed and a present
  sender. "F62(a)" — the reminder run driven with `LockService` replaced by a
  busy lock that records its wait. "F62(b)" — a burst through the windows.
- **Changed pins:** D2d now measures bytes (180,000) and caps each index line
  (600); PR4-4 and the two R1 pins accept the skip stamp's third argument (and
  the Spanish escalation's re-stamp); the Seams F2 end-of-day drive runs
  through `eodRun_`.
- **DOM:** no new test; 604 passed.
- **Editor suite:** unchanged; not run.
- **Bite-checks:** ten, all bite — the skip mark, the client's Skipped branch,
  the weekly skip's reason, the end-of-day guard, the reroute filter, the
  claim's busy branch and its wait, the old count commit, a gotcha line past
  600 characters, and the old India wording.
- **Visual:** `admin-system-*` shot clean; a scratch drive of the Automation
  detail fold read the weekly row as Skipped with its reason. CI's visual gate
  passed.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run; S270 was not walked.

## Cycle 28 Batch 15 — QA, quiz and intake lows

- **Pure:** eight tests in "Cycle 28 Batch 15 — remaining lows". "F52(a)
  (driven)" — two uploads of one file racing past begin; the second finish
  answers `duplicate` and writes nothing. "F52(b)" — `qaNoSuggestWhy_`'s five
  reasons and the outbound-only rep suggested; "F52(b) (driven)" — the call
  report read with an Outbound Calls tab by header and span, its `seen` days,
  and an unreadable tab that leaves `outbound: false`. "F52(b)/(c)" — the
  page's reason text and `qaUploadEndToast_`. "F52(d)/(e)" — the timeline's
  `hidden` and the sort key, driven. "F59 (driven)" — `quizVersion_`, the
  refusal in `submitQuizAttempt` (before the lock, nothing appended) and in
  `hbSubmitQuiz` (before the count check and the per-reader window). "F57:" —
  the preview's image snapshot, `intakeDecodeImages_`'s count, the subject
  sequence. "F58 + FO-28-62:" — the copy line written by the copy's answer, and
  the HR store's wording.
- **Changed pins:** seven test doubles that encoded the old behaviour — the
  TRN-1 drive's extract list (`quizVersionRefusal_`, the refusal constant);
  `hbServer_`'s Utilities mock gained `computeDigest` (HB3.2-b/c, HB3.3-b,
  HB3.4-c, F61); the QA-R2 shown-name pin (bound to the old inline duplicate
  check); the R6 begin pin and the qa1 fixtures (the `qa_active_v2_` key, an
  Outbound tab in the CDR mock); the `qa2dWho_` DOM drive (carries `why`).
- **DOM:** two new drives — "F57 DOM" (a late image after a reset is dropped,
  the next patient's kept) and "F58 DOM" (the dialog reads "Not copied" on a
  refused copy and "Copied" on one that worked).
- **Editor suite:** unchanged; not run.
- **Bite-checks:** twelve, all bite, each scoped with `--fn` — the finish's
  duplicate branch, the `notYet` reason, the outbound flag, the end toast's
  tone, the timeline's `hidden`, the Team Tools refusal, the handbook refusal,
  the send's preview-images check, the late-image guard (DOM), the copy line
  (DOM), the sort key and the page's reason text.
- **Visual:** the visual fixture's unsuggested QA group now carries
  `why: {several: 1}` and `outbound: true`. `qa-queue-*` (light wide, mobile,
  tablet; dark wide), `qa-detail-light-wide` / `-mobile`, `intake-pmd-light-wide`
  and `intake-pap-light-wide` shot clean (no findings, no errors); the panel
  read "Nobody is suggested: more than one of them took calls then.".
  Chromium only.
- **NOT verified:** nothing ran in a deployed project; the editor suite was
  not run; S271 was not walked.

## Cycle 28 Batch 16 — The this-cycle follow-ons

- **Pure:** three new tests in "Cycle 28 Batch 16 — the this-cycle
  follow-ons". "FO-28-21 + FO-28-26" — `VARIANT_FIXTURES` driven in a mock
  window: `jobfail`'s keys against the server's return sites, its partial and
  failed rows, the populated fixture unchanged, `rosterfail`'s `{error}`, and a
  `?hangrpc=` read that never answers and is not counted missing (INV-610).
  "FO-28-26: a request being decided…" — `adjSetDeciding_` sets and removes
  `aria-busy` / `aria-disabled` (INV-611). "FO-28-27: the day table's dash…" —
  no inline dash colour, the `.tcal-dash` class and its dark warn-row rule.
- **Extended pins:** F89 (+ FO-28-50) lost its KNOWN list and asserts no
  icon-only button lacks a name; F90 (+ FO-28-29) covers six pairs, the QA
  "No" chip included; INV-472 (+ FO-27-6) refuses an elided `…_vN` key, with a
  driven case.
- **Visual:** seven new scenarios — `qa-log-dark-mobile`,
  `admin-system-jobfail-light-wide`, `admin-system-jobfail-dark-mobile`,
  `coaching-rosterfail-light-wide`, `coaching-drawer-loading-light-wide`
  (`?hangrpc=getEmployeesList`), `empdocs-issue-rosterfail-light-wide`,
  `manage-adjust-ticked-light-wide` — and two mock modes, `?fixture=<variant>`
  and `?hangrpc=`. All shot clean after the fixes. FO-28-27 was found by
  moving the shot's date ±14 days with a preload that is not in the repository
  (FO-28-11), and re-shot on its two failing dates.
- **DOM:** unchanged (606).
- **Editor suite:** unchanged; not run.
- **Bite-checks:** eight, all bite — the revision-history close name, the dark
  "No" chip rule, the dark dash rule, an inline dash colour, `aria-disabled`
  in `adjSetDeciding_` (`--fn`), the variant's partial status, the hang line,
  and the elided-key check.
- **NOT verified:** nothing ran in a deployed project; S272 was not walked.

## Cycle 28 Batch 17 — The operator's decisions (F18, F31, F-09, FO-28-45)

- **Pure:** four new tests in "Cycle 28 Batch 17 — F18, F31, FO-28-45, F-09",
  with two helpers (`b17Adp_`, a Timesheet double; `b17Eod_`, the EOD job's
  context):
  - "F18" drives the end-of-day job on a Saturday: clocked in, `ADJ-` ClockIn, no clock-in, and an unreadable Timesheet named in the run's problems (INV-613).
  - "F31" drives `holidayCalendarUnreadable_` / `mailHolidayMap_` over the CDR store unset, absent, empty, unreadable and throwing. It also checks the health report and the `holidays` finding, with a derived net: no routine-mail plan is handed `companyHolidayMap_` (INV-612).
  - "F-09" drives the notice's states and both renderers (INV-614).
  - "FO-28-45" drives `mtCardSortHtml_`'s emission rules and names (INV-615).
- **Test doubles updated:** `autoContract_` (`mailHolidayMap_` delegates to the context's map, `eodClockedInDays_` answers `{}`, `eodReminderDue_` is loaded for real), `b14Ctx_` / `e2Ctx_` (`payrollHolidayNotice_`), the R1 pin, three jobs-table pins (`mtCardSortHtml_`), the A2 fixture (`holidayCalendar`), and the DQ3 regex (the fourth argument).
- **DOM:** one new drive — the "Sort by" select and the direction button re-sort through the headers' handler and keep focus. jsdom's `outside-only` mode runs no inline handler, so the drive runs the attribute's own code with the element as `this`.
- **Visual:** one new scenario, `qa-queue-dark-mobile`; both getAutomationHealth fixtures carry `holidayCalendar: null`. Eight QA, Admin and Manage scenarios were shot clean. No scenario draws the F31 finding or the F-09 notice (FO-28-69).
- **Editor suite:** unchanged; not run.
- **Bite-checks:** eleven, all bite — `eodReminderDue_` → true, the failed-read count, `'unavailable'`, `mailRunToday_` back on `companyHolidayMap_`, the holidays finding, the notice, the export dialog, the close card, `getPayPeriodClose`'s field, the sortable filter, and `el.focus()` (DOM).
- **NOT verified:** nothing ran in a deployed project; S273 was not walked.
- **FO-28-67 (same day):** one new pure test, "FO-28-67 (Cycle 28): the
  handbook's holiday copy says when Team Tools could not READ the calendar…".
  It drives `kbHolidayMirror_` through the real `holidayCalendarUnreadable_`
  (unreadable, throwing, absent, empty, no CDR store), `hbHolidaysKnown_` on an
  unreadable and a stale copy, a reminder run on Veterans Day, and Team
  progress's federal line. The FO-26-49 pin's context stubs the new helper.
  Three bite-checks, all bite: the mirror's early return, the handbook's
  `unreadable` branch, and the page line.

## Cycle 28 Batch 18 — The seams audit's open defects, rebuilt (FO-27-4)

- **Pure:** eight new tests:
  - "SF-9" drives `oopImageTokenFetch_` / `oopImageRedirectTarget_`: a redirect off Google loses the token, one on Google keeps it by hand, a loop stops at four hops. A derived net checks every function that holds the token fetches only fixed Google addresses (read from the RAW source — `stripJsComments_` cuts `https://`), the image retry excepted and shape-checked; at least eight holders (INV-538).
  - "SF-1" drives `spanishNotifyAll_` with an off assignee: no note, handed to the summary path (INV-527).
  - "SF-6" drives `cnNoteMissing_` and its three consumers (INV-532).
  - "SF-7" drives `updateCallNote` clearing the day after its write, and a derived net classifies every server function that writes a rep's Notes sheet (INV-533).
  - "SF-10" drives the import toast and the preview line, and a derived net checks every server …Warning(s) property has a page reader (INV-535).
- **THE NET (26post N)** gains `restSenders`, derived from the Gmail send endpoint in the raw source, and `DELEGATED.spanishSendAssignOnThread_ = ['spanishNotifyAll_']`; its floor is now 26.
- **Test doubles updated:** the O2 test loads the new image helpers; the R2b test stubs `notifyEmailWanted_`; V-14 and the visual `getMyMetrics` fixture read `noteMissing` (was the unused `missingCount`).
- **DOM:** two new drives — SF-5 (a rep's All open and Needs attention name the cut list, both counts; nothing when neither; a second `boot()`, since the view cache holds the first payload) and SF-6 (the strip reads 60% and "File 4 missing"; an older payload falls back).
- **Visual:** no new scenario; clock-light-wide, clock-dark-wide and clock-coverage-error-light-wide shot clean.
- **Editor suite:** unchanged; not run.
- **Bite-checks:** fourteen, all bite, each scoped with `--fn`.
- **NOT verified:** nothing ran in a deployed project; S274 was not walked.

## 28post Batch 1 — KPI colours (operator 2026-12-22)

- **Pure:** the "28post Batch 1" pins drive the five-step rule at every boundary, `saveKpiBands` (its refusals, the merge, a conflict, an unreadable store), the tone of one figure on Stats and on the Dashboard, and measure each `--kpi-*` pair's contrast in both modes. FO-28-75 extends them to the Team table's Transfer % column (each tone, "—" with no transfer row, its copy, its sort) and to the OKLab distance between green and light green.
- **`kpiCoreInto_(ctx)`** loads the shared tone functions into a vm context; a test that draws a Stats or Dashboard figure needs it.
- **Rewritten, not relaxed:** the pins on `dashPctTone_` and its 5-point slack; the Team table's two copied-column lists, which name the new column.
- **DOM:** one new drive, the Admin → Config card — fill in, save, refused order, emptied metric.
- **Visual:** no new scenario. The Team table is wider by a column; its scroll cue and pinned Rep column (Cycle 28 F88) are unchanged.
- **Editor suite:** `saveKpiBands` joined the admin-gate list and `KPI_BANDS` the stashed properties; not run.
- **Bite-checks for the follow-on:** three, all bite. The sort pin did not at first: its reps were listed in an order a tie would also give, so the one with no rate goes first now.
- **NOT verified:** nothing ran in a deployed project; S275 was not walked.

## 28post Batches 2 and 3 — Dept Request comments and Urgent (operator 2026-12-22)

- **Pure:** the "28post Batch 2" pins drive the comment through the one writer (kept, refused over the limit, could not be kept, already resolved), the reply in both formats, the email link's page and the Expand read; no audit row or log line holds the words. The "28post Batch 3" pins drive the comment rule by every path, the hold on a department's reply with the re-check under the lock, the mark (written on change only, latest wins, an unread tab refuses), the subject and banner in the preview and the send, the managers' list, and the word rule over a grid of phrases.
- **DOM:** the dialog (cancel, a failure that gives the words back, the required comment), Replies to check behind a redraw, the Urgent flag following the Issue and the composer's box. **The harness does not run inline `on…` attributes**: a `change` event on an element whose handler is an attribute does nothing, so the drive checks the attribute and calls the handler.
- **Answer a recorded call through `flushSuccess` / `flushFailure`.** Calling the record's own `.failure(err)` runs the handler but leaves the call pending, so the next `pending('<rpc>')[0]` is still the old one.
- **Rewritten, not relaxed:** the pins and DOM tests on the one-press resolve, which now go through the dialog, and the test doubles of the resolve writer, which must supply the urgent marks.
- **Visual:** ten new scenarios (`deptreq-resolve-*`, `deptreq-said-*`, `deptreq-urgent-*`, `composer-urgent-*`). The mock's first request is urgent, and its resolve refuses one with no comment. The email and the link's page are built by the server, so they were looked at by rendering the server's own output, not by a scenario.
- **Editor suite:** `test_deptReq_incomingAndMemberResolve` leaves a comment and covers an urgent request; the clean-up removes both tabs' test rows by key; not run.
- **Bite-checks:** ten for Batch 2 and sixteen for Batch 3, all bite, each in its own worktree.
- **NOT verified:** nothing ran in a deployed project; S276 and S277 were not walked.

## 28post Batch 5 — the OOP email tool (operator 2026-12-22)

- **Pure:** the "28post B5" pins drive the short answer over a yes, a near yes, a no, an unreadable note and an excluded item; the Resolution in both formats (the rep's words, a row each, nothing blank, nothing unescaped); the list of missing fields; and that the tutorial link names a section and a heading the repo's handbook has.
- **DOM:** the marks (all at once, each cleared by work on its own field, none left over from the last press), "Go back" on a blank Patient & TRX, the hints, and the tutorial with its Escape and a late search answer.
- **Rewritten, not relaxed:** the pins on the old resolution text, the long delivery-area wording and the effective date (NLBR, CMP-4, A-1, the O1 pins, FO-28-1).
- **Visual:** seven new scenarios (`cn-oop-near-*`, `cn-oop-missing-*`, `cn-oop-outside-marked-*`, `cn-oop-tutorial-*`). They found two layout faults: the tick box drawn above its words (there since 26post O1) and a doubled outline on a marked input. **`counts.mjs` counts the literal entries of `SCENARIOS`**, so entries made in a loop are miscounted: write each one out.
- **Editor suite:** the two `generateOOPResolutionText_` tests expect the new rows; not run.
- **Bite-checks:** twenty-four. Twenty-one bit at once; three showed that nothing checked "close to the limit" from the window to the email. Pins added, and all three bite.
- **NOT verified:** nothing ran in a deployed project; S278 was not walked.

## 28post Batch 4 — Escalate to manager; urgent in more lists (operator 2026-12-22)

- **Pure:** the "28post Batch 4" pins drive the list's fold (latest state wins, an unknown one changes nothing), the route over every column M case, the 24-hour rule with a failed send and a manager's own resolve, each endpoint's refusals, both orders of writing with a failure between them, and that no email, audit row or list row holds a word of the note. The "FO-28-77" pins drive the reminder, the brief and the audit row, and an unread mark stopping each.
- **DOM:** four drives — the flag and its hover text on the form, the box on both logs with Mark resolved, an older list answering after a newer one, and a manager with no log of their own.
- **The mock escalates only with `?esc=1`** (`test/visual/mock.js`), so every other Call Notes scenario is unchanged. It is the first parameter of the scenario's address; `&esc=1` is ignored.
- **Do not add an RPC with a mock fixture to the X1 list:** that list is of the ones WITHOUT, and only shrinks.
- **Extended, not relaxed:** the note-lease net (a seventh note action), the email-choice net, which wants the question asked in the sender itself, and the editor suite's gate list and clean-up.
- **Visual:** eight new scenarios (`cn-esc-*`), measured clean, light and dark, at desktop, phone and pop-out width.
- **Bite-checks:** forty. Thirty-eight bit at once; two showed a missing pin (an email recorded for a manager who turned them off; the older list). Pins added, and both bite.
- **NOT verified:** nothing ran in a deployed project; S279 was not walked, and the editor suite was not run.

## 28post Batch 6 + FO-28-78, -79, -81 — several items on one OOP order; the escalation count (operator 2026-12-22/23)

- **Pure:** the "28post B6" pins drive the order check over two items (a bad quantity, a changed price and an address changed, each naming its item), the cap, an old order read as a list of one, and the page's figures against the server's at several tax rates. The "FO-28-79" pin drives the count for a rep, a manager and a stranger, the list put right after five minutes, and the Needs-you line outside the cache. "FO-28-81" pins the screen names in the emails.
- **DOM:** five drives — two items chosen, changed and removed; the delivery-area questions one at a time with a late answer dropped; a reopened order's total; the count on every nav form; the count from the Log.
- **Rewritten, not relaxed:** the O1, F3, FO-28-1, 28post B5, OOP-B, K7 and C9 pins now use the list shape; the lease pins count one more holder (`cnEscHeal_`).
- **Visual:** six new scenarios (`cn-oop-two-*`, `cn-esc-needs-*`), measured clean. The mock's Needs-you line needs `?esc=1`, like the box.
- **Bite-checks:** forty-eight. Forty-three bit at once; one mutation was mis-written, and four showed a pin too weak (the order's Rx answer, tax inside a line's subtotal, a late answer to the same item, the count asked for away from the Log). Pins strengthened, and all bite.
- **A default can hide a missing assertion:** the Rx answer was never read back in the test because the total alone looked right. Assert the field as well as what it changes.
- **NOT verified:** nothing ran in a deployed project; S280 was not walked, and the editor suite was not run (two of its tests changed).

## 28post Batch 7 — OOP item pictures in the email and its preview (operator 2026-12-22)

- **Pure:** the "28post B7" pins drive the whole send over a fake store: the pictures read before the lock, one copy of a picture two items share, one unreadable and one past the size limit taken out and named, the store down, both copies of a split send, an order with no pictures reading nothing, and a changed picture refused. A second drives the server finding each picture by name and code whatever the page sends. A third feeds the server's own row to the page's preview reader, so the two cannot drift.
- **DOM:** the "26post O2" drive now opens the preview: a picture already read is drawn at once, another when it lands, at the size it was drawn at.
- **Rewritten, not relaxed:** the FO-26-112 one-reader pin counts two writes of the key, still from one helper, and now also counts who reads the index; the F3, O1 and B6 pins load the new functions.
- **Visual:** two new scenarios (`cn-oop-pics-*`), measured clean. The mock's preview draws the order's items; its second item's picture is missing on purpose.
- **The mock's email had no colours of its own,** so in dark mode the page's light text fell on the email's light rows and the matrix called it low contrast. The real email sets both; the mock does now.
- **Fixed on the way:** the "Cycle 28 F56 (driven)" recap pin was red whenever the run took a millisecond longer than the test's own clock (`docs/gotchas.md`, g116).
- **Bite-checks:** twenty-four. One mutation was mis-written, and one showed the split copies were not pinned with a picture missing. Both corrected, and all bite.
- **NOT verified:** nothing ran in a deployed project, so no real inbox has shown the picture; S281 was not walked, and the editor suite was not run.

## 28post Batch 8 — handbook sections on a coaching item (operator 2026-12-22)

- **Pure:** the "28post B8" pins drive the match against a small handbook (a section, a part by number, a part by its heading's own link, a repeat, a sixth, a draft, a section that is not there), the whole save over a fake store (the title stored is the handbook's, the audit row carries a count, praise stores none, a handbook that cannot be read logs nothing, and a save with none reads nothing), and a stored cell that is blank or broken reading as none.
- **DOM:** three "28post B8 DOM" drives — searching, linking, unlinking, a sixth refused and what is sent; a late answer painting nothing, a failed search said as one, and a typed number offering only real parts; and the card's chips opening the section for the manager and the rep.
- **Updated, not relaxed:** the pins on the Coaching row's width and its plain-text columns count the new last column.
- **Visual:** four new scenarios (`coaching-handbook-*`), measured clean and looked at. The coaching fixtures now carry the field.
- **Bite-checks:** ten, all caught. The first two runs proved nothing, because the mutations were written in a form the runner does not take; they were rewritten and run again.
- **NOT verified:** nothing ran in a deployed project; S282 was not walked, and the editor suite was not run.

## 28post Batches 9 and 10 — team badges and their history (operator 2026-12-22, 2026-12-28)

- **Pure:** the "28post B9" pins drive what earns each badge (29 calls, one missed, a count nobody read, a tie, a shared name, a month that has not closed), the tab read by its latest row, the whole hourly job over a fake store (nothing owed takes no lock, given by another run meanwhile, a busy lock, an unreadable report), the review badge given and taken back with its praise, and what one person is sent. The "28post B10" pins drive the managers' counts (a month's last day, a badge taken back, people who left, the gate, an unreadable tab) and past winners.
- **DOM:** six drives — the Dashboard's note, card, names and Past winners; none yet against a failed read; See my badges and Your badges; the Praise tick box; and the managers' table arriving before and after the main read, an answer for dates since changed, a failure in its own place, and a rep who neither asks nor has the slot.
- **Updated, not relaxed:** "two reviews in a month are one badge" now also asks that it says so.
- **Editor suite:** one new test (`test_coaching_praiseBadgeGivenAndTakenBack`) and one new gate case.
- **Visual:** fifteen new scenarios (`badges-*`, `coaching-praise-badge-*`), measured clean and looked at. Looking caught what the measures did not: on a phone the managers' table showed one badge of three, the rest behind a sideways scroll. `coaching-praise-badge-dark-mobile` is still listed as having the same bottom as the page behind it (FO-28-83).
- **Bite-checks:** twenty for Batch 9 (one caught only after its test was tightened) and sixteen for Batch 10, all caught.
- **A pin that paid for itself:** the first run named an undefined colour token and the new endpoint missing from the editor suite's gate test.
- **NOT verified:** nothing ran in a deployed project; S283 was not walked, and the editor suite was not run.

## A pin that failed one run in several — the OOP order's pictures (2026-12-28)

- "28post B7: the send" failed in CI on 2026-12-23 and again on the pull request for Batches 7–10, with "Maximum call stack size exceeded"; the same job's second run of it passed. It was not a flake to re-run: `oopOrderPictures_` read each picture with one pattern over the whole payload, the shape Cycle 28 F64 found in the PDF check, and V8 overflows on that past about 4.5 M characters until it has optimised the pattern. The pin feeds it 12 MB on purpose.
- **Reach in production:** none known — a stored picture is at most 1.5 MB, about 2 M characters. But the function promises never to throw, and this threw outside its guard, so it was the function that changed and not the test.
- **The pin now also runs it in a child process with regexp optimisation off,** where the old code always fails.
- **Checked for others:** the whole pure suite was run with `node --no-regexp-optimization`; no other test fails. Run it that way when a pin dies of stack depth once and passes the next time.
- **FO-28-84, the same day:** the shape was looked for everywhere a whole file meets a pattern. Two could fail inside their own limits — the emailed copy of a document (10 MB) and a stored employee PDF (4 MB) — and both now walk the text. Measured: the pattern overflows at 4,194,579 characters, about 3 MB of file. The "FO-28-84" pin drives both without regexp optimisation; each old pattern, put back alone, fails it. FO-28-85 is the one left with a thin margin.
- **FO-28-80, FO-28-82, FO-28-85, the same day:** the archive pin runs the real nightly job with the real mover, two rows a run, so a kept note that spent the budget would hold up the ones behind it. The recording pin runs without regexp optimisation, like FO-28-84's. The chip is asserted on both its class and `aria-checked`: the harness had read only the second, which was right while nothing looked chosen. Six deliberate breaks, all caught.
- **FO-28-83, the same day:** the coaching drawer on a phone was reported as BOTTOM SAME AS MAIN. The note guessed the measure ignored the overlay's own scroller; it did not. The drawer fits the window exactly, so nothing in it scrolls, and the measure then scrolled the page it hides. A dialog with an opaque box over every edge of the window, and no scroller, is now its own bottom. Old and new were asked on the same page over all 172 small-screen scenarios: this one differs, and its old second shot was byte for byte the first.

## 28post X1 — the screenshot checks on one fixed date (2026-12-28)

- **What was wrong:** the page's clock was frozen to an hour, but on the day the tool ran. The CI gate failed on every Saturday and Sunday — measured on 17 dates — because nobody has punched on Team Punches and there is no pencil to find (FO-28-87). FO-28-65 had recorded the class: a low-contrast row measurable on 2 days of 29.
- **What changed:** `test/visual/shot-clock.cjs` holds the one day; `shoot.mjs`, `probe.mjs` and `tour-check.mjs` read it. The clock is installed before "already warned today" is seeded, which used the real date and only worked while the two were the same day.
- **`manage-dark-wide` is drawn on a Monday,** the one weekday that shows the flagged row FO-28-27 was about.
- **Pins:** two "X1:" tests, broken nine ways, all caught.
- **Run:** the whole matrix on the fixed day, no finding; the CI gate again dated Saturday 2027-01-02, which passed; the tour, contrast and handbook accessibility checks.
- **Not covered:** `print-check.mjs` and the other tools that freeze no clock still draw today; they are run by hand.

## 28post X2 — both harnesses on another day, in CI (2026-12-28)

- **What was missing:** two classes of test were only ever found by a hand-run preload that nobody else had — one that ages past a typed date (Cycle 28 F63) and one red on certain days of the week (FO-28-13). Nothing in the repository repeated the check (FO-28-11).
- **What changed:** `test/client/clock-shift.js` moves this realm's clock, every vm context's and every jsdom window's, and refuses to run if any stayed; `test/client/moved-dates.js` runs both harnesses on a day and names it when one fails. CI's `moved-dates` job runs them 45 days on and on the next Sunday; the screenshot gate runs again as of a Sunday, its shots in a folder of their own.
- **Pins:** five "X2:" tests, broken seventeen ways, all caught. One was not at first: "45 days, not 45 × 24 hours" proved nothing in a container on UTC, which has no clock change, so the test now sets a zone that has one.
- **Proved on the real harnesses:** a test good until 20 days on, planted in each, passed that day and failed 45 days on, by name.
- **Dropped from the plan:** a fixed "today" for the DOM harness. A fixed day hides the tests that age.
- **Not covered:** the editor suite, which runs on Google's own clock; and the time of day, which a moved run keeps.

## 28post X3 — the day a recording's audio goes (2026-12-28)

- **Pins:** five "X3" tests in the Node harness and two in the DOM harness, broken twenty-five ways, all caught. One was not at first: the answer to Mark done was right by accident, because the test's recording was old enough for both windows to agree; it now has one added yesterday.
- **The main one drives the promise:** over every status, three pairs of windows and all 24 hours, the clean-up is run at the first and last moment of its hour on the day the page named (nothing goes) and on the next (it goes).
- **The QA sandbox gained `x3Ctx_`,** whose formatter works in a real timezone; the older one's returns a stand-in for any pattern but the date.
- **Fixtures:** `audioEnds` on every recording fixture (INV-185 asked for it by name). Five new scenarios.
- **Found by looking:** the pill wrapped to its own line drew over the line above.

## 28post X4 — removed audio put back (2026-12-28)

- **The main one drives the whole life of a recording** in the upload sandbox: uploaded, removed by the clean-up itself, found again by the same file, put back, played, left alone by the runs before day 30, taken by the one after, and put back a second time.
- **`x4Gone_`** gets a recording to "audio removed" by running the job, not by typing the cells, so the skip and its reason are the job's own.
- **The X3 grid gained two rows** whose audio came back: the day shown is still the day the clean-up keeps.
- **The page's drives** use the real upload runner with six-byte pieces; the one with a half-typed comment checks that it is the same text box afterwards, not an equal one.
- **Four new scenarios.** `qaUploadBegin`'s fixture is unchanged: the offers are set on the list by the scenario.

## 28post X5 — damaged audio replaced in place (2026-12-28)

- **`x5Sick_`** uploads a recording, marks it reviewed and shared, then hurts it; the default takes one message out of the fake mailbox. A grid of five kinds of damage each plays, is refused by the player, is replaced and plays again.
- **The rule is asserted in the middle.** With two of three new pieces stored, the recording's row, its pieces and what plays are the same as before.
- **The change-over is one entry in the write log** (`write:QaUploadParts:r2c1x6`), so a second write of ids fails the pin.
- **The race** is another window's change-over landing in the sandbox's `onLock`, between the damage read and the lock.
- **A mock variant, `audiobad`**, makes the visual page's player answer as the server does for a missing piece. A variant's entry must be a function.

## FO-28-88 + FO-28-89 — a pill drawn over the lines beside it (2026-12-28)

- **Measured, then pinned.** `probe.mjs` compared each pill's box with the text lines beside it, in the queue, the open review, the Log and My Reviews at 390, 1100 and 1440 px, before and after. No harness lays out text, so the pin holds the CSS rule and says so.
- The matrix has no measure for this: a pill 3 px over a line of text reports nothing.

## FO-28-86 — the purge keeps an escalated note (2026-12-29)

- The pin runs the real purge with the real deleter over two reps' Sheets, one holding nothing but a kept note, and again once both are resolved. FO-28-80's pin lost its "archived in the last week" ending with the rule itself.

## FO-28-90 — the tour's version 3 (2026-12-29)

- **The walk had passed on a light in the wrong place.** `tour-check.mjs` asked whether a stop had a spotlight; the pictures showed Tags lit on the Flags stop. It now compares the light's box with the target's (4 px) and asks that 40 px of the target is on screen — its own rule, not the engine's `tourInView_`, or the two would agree with each other.
- It waits up to 3 s for the two to agree, because the page is still filling in and the light follows it.
- The what's-new runs are walked to the end (they were opened and closed), from version 1 and from version 2 as an admin, a CSR and on a phone. Three walks at a time: nine take about a minute, where one after another they took three. A name that matches no run fails.
- **The engine's functions are driven over a fake page** with a list of positions and a clock: still moving, never still, grown during the scroll, the end of the page, pushed down later.
- **Every bold name in a stop is looked up in the app's source, comments removed.** Bold is how a stop names a button or a tab, so a renamed one fails here.
- The bare-class ratchet reads any `.name … {` as a style rule, a step's selector included: `.ny-card` in the tour made it look styled.

## 28post Batch A — closing Dept Requests nobody answered (2026-12-29)

- `bAWorld_` drives the real closing code over the grid sheet with a `getRangeList`, a lock that changes a row as it is taken, and a clock fixed at one moment. It logs every write by column, so "Status last" and "inside the lock" are read off the log.
- `autoContract_` now loads the past-SLA mail's split (`drOverdueSplit_`, `drOlderLine_`). A fixture's overdue request needs `isNew: true` to be named; without it the mail only counts it.
- An inline `onclick` does not run on `.click()` in the DOM harness: call the handler with its button, as the other Dept Requests drives do.

## 28post Batch B — Reference and Intake, small fixes (2026-12-29)

- `intakeImgGridInto_` loads the email's image grid into a sandbox; use it wherever `intakeDecodeImages_` is driven.
- The DOM harness's `flushTimers` runs timers that were cleared too, so a debounced callback has to check it is still the current one. That is right in a browser as well.
- The preview-images scenario reads the grid's numbers from the server source, so the picture cannot show another size.

## 28post Batch C — the insurance-card reader (2026-12-29)

- `test/cards/` is new and NOT in CI: `draw.js` draws made-up cards and photos of them, `bench.mjs` runs the page's own reader over them in Chromium. Its README says when to run it.
- `i3-card-lines-2.json` is what the real reader returned for sixteen of those photos (`bench.mjs --lines`). `i3Ctx_()` loads the parser's helpers by name, so a new helper has to be added to its lists.
- jsdom has no canvas, so finding and cutting out cards is pinned in Node over drawn pixel arrays (`bcPixels_`), and end to end only in the bench and the three `intake-card-photo-*` screenshots, which draw a real photo and stand in only for the reader.
- The harness's own image stand-ins have no size; the reader falls back to one plain read for them, which keeps the older drives' call counts true.
- Two lessons. The first longer insurer list matched "MEDICAL" on every Medicare card, and only the bench showed it. And a set you tune on stops measuring: ten photos were drawn afterwards and measured before any fix.

## 28post follow-ons Batch 1 — payroll and missed emails (2026-12-30)

- `autoContract_` stubs `digestWindow_` (the previous workday) and `stampDigestTold_` (nothing), so a pin about something else sees the window it always did. `foWin_` loads the real ones over one map and a clock you set, and drives several days in a row.
- A fixture's `generateExportSheet_` error needs `nothingToExport: true` to be "nothing to send"; without it the export failed.
- Anything that drives the closing rule stubs `drSendMarks_` (`{urgent, sentAgain}`), not `drUrgentSet_`.
- V8's `new Date('nonsense:00Z')` is a real date in 2000, so a mock `parseDate` has to refuse what it does not know, as Apps Script's does.

## 28post — badge notes, and the test accounts hidden (2026-12-30)

- **Node:** "28post badge notes" drives which badges a holder is told of (by when each was given, 31 days at most); "test accounts" drives the roster reader from the sheet and from the cache, with the suite's flag absent, off and on. Seven breaks on purpose, each caught. **DOM:** "28post badge notes DOM" drives the note, dismissing it, and an old dismissal still counting.
- **A driven job needs every helper it calls.** Wrapping `checkOpenPunches`'s roster read turned the cycle 25 E2 drive red with "Cannot read properties of undefined": its context extracts the job's helpers by name, and the new one was not on the list. The job catches its own error, so the message said nothing about a missing function. Add a new helper to each such list.
- **The visual fixture** gained `?awards=news|one|none` and `badges-dash-one-light-wide`.

## 28post follow-ons Batch 2 — QA, Dept Requests and Spanish (2026-12-30)

- `fo2Ctx_` is the QA store with the real Log, Stats, audio and exemption readers over `qa6Ctx_`; `scan` and `cardScan` set the two tails. It fetches rows with no run gap: at the real gap an older assignment came back as a wanted row's neighbour, and a break on its own test was not caught.
- A `const` loaded into a sandbox cannot be changed by setting it on the context: `c.QA_ROW_RUN_GAP = 0` did nothing, quietly. Wrap the function that reads it.
- The Spanish resolve tests judge a thread by the real open-request rule (`fo76Names_`), over a walk where every message is a request (`fo76Walks_`). They used to stub that rule open and the removed one shut.
- `qa-stats-older-light-mobile` and `qa-upload-unlabelled-dark-mobile` draw the two new sentences. No fixture carries `truncated` for QA any more.

## 28post follow-ons Batch 3 — screens that did not say what happened (2026-12-30)

- `fo97Tree_` is a small handbook with two chapters and a Reference article whose department is not one of them. The id rule is run over one grid on both sides, page and server.
- `cnCfgSaveToast_`'s merged path is driven through the real Config tab for six cards. Read a toast from an emptied stack: the stack caps and re-orders, so "the last one" was an older save's sticky toast.
- The resolve order is driven by a fake sheet whose Nth write throws, not by reading the call order.
- A break that put the closest title anywhere passed at first: the fixture listed the short title first. A sort needs a fixture in the wrong order.
- `coaching-handbook-chapter-*` and `coaching-chapter-drawer-*` draw a chapter in the picker and in the drawer; they set the section list, since the shared fixture's tree has none of these chapters.
- The 45-days-on run caught what a Wednesday hid: the R17 Team Punches test draws "today", and an activity flag is no longer drawn on a weekend. It now expects the flag on a working day and none on a weekend, by the viewer's own date (a run late on a US Sunday is already Monday in India).

## FO-28-99 — a lost recordings list (2026-12-31)

- Both keep-windows are 0 in the drive, so every message that goes, goes as an abandoned upload: a recording removed for its age would have hidden the defect.
- The first sheet write of a clean-up run is now the `ListedAs` mark (column 12 of the pieces' tab), in a lock of its own; a pin on "the first lock" means that one.

## 28post Batch D — a call recording on a coaching item (2026-12-31)

- `bdCtx_` is `qa1Ctx_` (QA's fake mailbox and sheets) with a Coaching tab and its own ledger beside it, so the shared piece functions run against the same mailbox the QA tests use. `qa1Ctx_` now also hands out `mkSheet`.
- Functions that moved behind a shared half must stay in the nets that found them by their own text: F66(b) derived lock-takers from `waitLock` in the body, and `qaUploadPart` and `removeExpiredQaAudio` dropped out of it when the lock moved into `audioPartPut_` and `audioCleanupRun_`. The net now follows those two.
- A constant followed by a comment ending in ";" is read past its own line by `c23ConstCtx_`. Put the comment above the constant.
- `coaching-rec-*` draws a real one-second tone in the composer, a send in progress, an item from a QA review and the player. It caught the keep-until line under AA on the dark praise card.

## 28post follow-ons Batch 4 — documents and lookups (2026-12-31)

- `ed3Boot_` now gives the page a picture reader and a canvas over node's `canvas` (`ed3Pictures_`): jsdom loads no images, so every drive of a finished copy would wait for ever at the redraw. A picture that cannot be read answers `onerror`, as a browser does.
- The FO-26-79 drive never hands pdf-lib the broken picture itself, since that would hang the run: it watches what reaches `embedPng`. The hang, and that Chromium redraws the same broken file, were seen with `probe.mjs`.
- A function that gains a helper or a constant fails every sandbox that lists functions by name; most of the first run's failures were that, not defects.
- A finding can be half right. "A checkbox with no handles" was the PDF's own checkbox; the label spill beside it was real (a 44px label in boxes 10 to 29px wide).
