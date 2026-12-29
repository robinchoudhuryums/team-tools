# Team Tools

Internal tooling for the UMS CSR team: two Apps Script projects synced via
[clasp](https://github.com/google/clasp). Every Team Tools module is part of
ONE project (`web-app/`); the second project is the handbook app
(`handbook-app/`).

## Projects

- **web-app/** — Multi-module browser app deployed at one Web App URL.
  Hosts seven tools today, registered side-by-side in the `TOOLS`
  registry in `script_core.html` — the six feature modules below plus
  **Manage**, the consolidated manager/admin home (Manage Time,
  Coverage, Punctuality, and an admin-only Admin tab — config,
  system health, compliance audit, and team-member onboarding:
  add a rep with a validated form that also provisions their Call
  Notes Sheet, check per-rep readiness, offboard):
  - **Dashboard (Time Clock)** — tabs Dashboard · Stats · Time / PTO ·
    Spanish Inbox (the Metrics tool was folded in on 2026-11-02; every old
    link still lands). Cross-timezone time tracking, PTO requests
    (single-day or a date range, which files one request per weekday),
    manager dashboard, ADP-format export, and a manager-only Coverage
    planner (forward staffing across timezones with PTO overlaid and
    understaffed manager-tz hours flagged). Break and end-of-shift
    reminders fire from the shell, so they reach whichever tab or
    pop-out window is open; each shows a toast plus an optional chime
    (on by default, toggled by the sidebar bell) and, where the browser
    permits it, a desktop notification. A per-period pay statement
    (Time / PTO → the pay-period rail block) lets each rep check their own
    punches, hours, PTO, and — when a pay rate is on the roster — an
    estimated gross, clearly labeled an estimate — with a weekday company holiday credited as 8 paid hours (inside the person's start and end dates) and the overtime the punches show, which is Team Tools' reading: ADP calculates the overtime it pays. Agents who accrue
    leave get an accrual rate on the roster — PTO hours earned per hours
    WORKED (3.08 per 80 for the PH team) — and the app credits what each
    month's real punched hours earned, automatically and in arrears — and
    re-checks recent months on every run, so a punch corrected after the
    month closed is still credited rather than lost. Their
    leave tile shows the credited balance, the rate in its own terms, and
    what they have earned so far this month, instead of draining from a
    fixed allotment. **Stats** is My Stats and Team Metrics behind a
    Me / Team switch, from the CDR Report's DQE Historical Data: the
    previous workday's KPIs, a 30-day workday % Answered trend and
    note-to-call coverage (CDR data is never same-day); the team aggregate
    is for everyone — a rep is shown a team figure only when at least three
    reps made it (Cycle 28) — the per-rep table and diagnostics manager-only. Adjusted
    figures sit beside the actual ones (outbound calls from the CDR Report,
    intake calls by their timed form; % Answered is never adjusted), and a
    day the Department Dashboard marks as partly worked counts as its share
    in the day-based figures — no count, total or rate changes. The
    **Spanish Inbox** tracks bilingual-assistance requests with a
    per-member resolution-share chart, a manager auto-assign of unclaimed
    requests (the assignee is emailed, sees a count on the tab and a toast
    in the app, and the claim lands on their Needs-you list), a "Resolve
    selected" for many at once, grouping by received day or sending
    department once a section is long, and 8x8 voicemail notifications
    folded in as task cards — a voicemail shorter than
    `SPANISH_VM_MIN_SECONDS` is a hang-up and is suppressed, with the hidden
    count reported so the filter can never fail silently. App activity is
    kept as one summary row per rep per day (raw pings 14 days), which Day
    Edit draws as the day's activity strip. A punch time inferred from app
    activity is marked as inferred; a rep can ask to have it confirmed as
    is, and a manager approves.
  - **Call Notes** — rolling-note panel for CSR call logging. Each
    rep writes to their own per-rep Google Sheet; Ctrl/⌘+Shift+C saves
    and auto-copies a CRM-friendly serialization. Department emails
    are a separate two-stage flow with preview gate. Three flag
    types (action / training / review) with EOD reminders for
    unresolved action flags and weekly manager digests; an Urgent flag
    marks the department email urgent, and Escalate to manager puts the
    note at the top of the rep's own manager's log until one of them
    resolves it, with a count on Call Notes. A department
    email's send tags its note (a Close Order by reason); an OOP Order takes
    up to ten items, their prices and pictures from the pricing sheet, and
    says whether the address is in each one's delivery area. The
    admin-only Admin tab (under Manage) adds tag taxonomy + a weekly
    tag-trend panel (which issue types are spiking), department/tax
    config, and compliance audit. The **Dept Requests** tab tracks inter-department requests
    with SLA status, a sort and a date range; a department's reply
    resolves a request unless it asks a question, resolving one by hand
    takes a comment that goes on the reply, a request sent as urgent is
    listed first and needs that comment, any request can be reopened, and open requests for one TRX # to one department fold into
    one card that counts the follow-ups with no response. The floating
    Scratchpad keeps up to ten named pages with checklists, highlights,
    links and a find. CDR metrics also enrich the Call Notes Stats tab
    via a best-effort overlay.
  - **Intake** — patient-intake forms ported from the bound
    `form-generator` Apps Script. Five tabs: PPD (a 46-item intake
    driving a clinical HCPCS recommendation engine), PMD and PAP
    account-creation forms with image attachments, a read-only **Sent**
    viewer for the rep's own submissions (with any recipient feedback on
    the recommendation), and a read-only **Catalog** browse of the PMD
    Offerings sheet so looking up a HCPCS code or a weight capacity no
    longer means opening the spreadsheet that also holds the PHI
    submission tabs. Each form can be completed in English or Spanish, but
    the previewed and emailed form is always English, and each
    renders a branded email (two-stage, bodyHash-guarded) and persists a
    PHI backup row to the Intake spreadsheet; the shared AuditLog row
    stays PHI-free. A form can be parked as a named draft in the browser
    for 24 hours (never with the SSN), and the insurance cards attached to
    a PMD or PAP form can be read in the browser — several cards in one
    photo and cards photographed sideways included — with one suggestion
    per card, offered for the rep to confirm. A recipient's feedback on a
    recommendation is accepted from any company sign-in.
  - **Reference** — in-app knowledge base: a per-department tree +
    section-aware full-text search + reader for training/policy docs.
    Markdown articles (rendered with HTML-escape-first) and embedded
    Drive Doc/Sheet/file previews, plus a per-item Doc→article
    converter and paste-a-screenshot upload in the editor — article
    images are stored in the KB spreadsheet's KbImages tab, not Drive
    (the domain disables Apps Script's Drive). A Ctrl/⌘+K slide-over drawer gives reps mid-call
    lookup from any tool, with an optional AI guidance card
    (Anthropic API, whitelisted call facets only — no note text ever
    leaves the app; feature-flagged off by default). Admins author and
    edit articles; managers get a usage-sorted "Review due" queue for
    re-confirming stale ones; reps browse read-only. Three operator-maintained
    lookup tables ride the same store and the same two surfaces
    (landing + drawer): an insurance payor check, an out-of-pocket
    price lookup, and an area-eligibility check that takes an address
    and answers twice per item — once through insurance, once paying
    out of pocket, because a state limit lifts when nobody is billing
    insurance and a delivery radius or a service-city list does not.
    The Policies & Procedures Handbook is imported from `manual/` (the one
    source; read-only in the app, with "Suggest an edit"): each chapter
    reads as one page with cross-references and previews, a section
    number typed into search jumps to it, and the drawer carries the
    manual's call router. Its diagrams draw in place (with a Full size
    view); a screenshot wider than the column opens at full size with its
    caption, a tutorial slideshow opens as the slideshow, and a CRM
    button the text names shows where it is on hover or a tap. Its
    images are stored in the KB spreadsheet by the import
    (the domain disables Apps Script's Drive, so `manual.json` is chosen
    from the computer). Its recent changes show on the landing and in
    What's new, an HCPCS code opens the drawer's lookups, previews work
    from the keyboard, and a section prints on its own. A
    cross-reference previews — and a click lands on — the part of its
    target it is about. The reader follows the manual's own design: a bar
    naming the section in view, a masthead per chapter that ends with
    the chapter's Quick Reference Card (which prints as a card, its
    diagram on the next sheet), footnotes and glossary terms in the same
    popover as cross-references, a reading trail and "back where you
    left off" in the tab (the drawer keeps its Back), a manual home on
    the landing, and a one-row side with a Contents dialog in the
    pop-out and on a phone. Search finds a word's forms ("delivered" →
    "delivery"), the glossary's abbreviations as phrases ("ABN" ↔
    "Advance Beneficiary Notice"), and the call router's answer for a
    caller's own words.
    PHI-free by policy.
  - **Training & Employee Docs** — manager-assigned training built on
    the Reference content layer: assign any KB article/embed to
    employees (or everyone) with an optional due date; reps work a
    My Training checklist with an in-app reader and mark items
    complete; managers see a per-rep completion matrix. Re-assigning
    an item resets its completion (re-certification). Interactive
    quizzes: manager-authored (or imported from a Google Forms quiz),
    graded server-side (answer keys never reach the browser), with
    attempt tracking and a retry limit — three failed attempts, then a
    24-hour wait or a manager's reset — and a pass completes the item.
    Per-employee signable documents (reviews,
    PIPs, policy acknowledgments) live in a dedicated HR spreadsheet:
    content is frozen and hashed at issue, employees sign on a canvas
    pad, signature records are append-only and tamper-evident, and
    manager visibility is per-team (fail-closed via the roster's
    ManagerEmail column). Documents can be built from reusable
    templates (e.g. an annual review), carry employee-completable
    fields (free-text / paragraph / date in addition to the
    signature), and are saved as a draft then explicitly released to
    the employee; the deadline reminds both sides. A document can also
    be issued **as a PDF**: the manager draws highlighted boxes (text,
    date, paragraph) on its pages for the employee to fill in place, the
    signature is bound to the PDF's exact bytes by its SHA-256, and a
    signed document has a certificate PDF. Coaching: granular,
    non-routine manager feedback on a specific patient/TRX interaction
    (severity-graded, rep-acknowledged) with a team-scoped manager
    dashboard and analytics (ack-rate, median time-to-acknowledge,
    overdue, per-rep) — kept in the same HR store, never purged. A
    coaching item may carry a screenshot and up to five handbook
    sections, which open from the card, and praise may give the rep a
    Positive review badge; managers log each 1-on-1 and
    set their own cadence, and a rep due one reaches the manager's
    Needs-you list and the daily brief.
  - **QA** — call-recording review for managers plus the QA reviewers listed in
    Admin → Config
    (currently hidden from other reps by operator decision). Recordings
    reach a dedicated QA spreadsheet (no fallback store — recordings and
    comments may reference agents and patients) two ways: an idempotent
    "Sync from Drive" over one Drive folder, or — since Drive is closed to
    Apps Script on this domain — a manager drops a ZIP or audio files on
    the Recordings tab, the browser sends each in 3 MB pieces, and each
    piece is a message in the deploying account's mailbox (26post QA-R1);
    the agent and call time are read from the phone system's file name,
    and an extension two people have held is chosen from (QA-R2). Take
    next hands a reviewer one recording at a time; a dropped-in
    recording's audio is removed nightly, 30 days after its review is done
    or 90 when none is finished (Script Properties change the windows).
    The review says which day that is, and a manager can put the audio
    back, or replace audio that no longer plays, from the same file: the
    review stays, and the audio is kept at least 30 days more (28post
    X3–X5). A manager can also delete a recording from the queue — its audio goes
    at once, its review stays (26post R6). A review that is reopened keeps
    its done time, so its audio is not removed as never reviewed, and a
    recording older than the list shows still opens from the Log; a deleted
    recording's review is closed to new scores and comments (Cycle 28). Reviewers get chunked in-app playback with a
    waveform and click-to-seek, timestamped comments rendered as
    seek markers, structured scorecards (criteria editable in Admin →
    Config), per-agent stats, and a reviewer-calibration table. The
    Recordings tab opens on COVERAGE for a chosen audit period — who
    still owes a sampled call — with a one-press "Sample the gaps for
    me" that assigns from the shortest-covered agents, and a
    manager-only per-period exemption for reps with a sustained record.
    Scorecard criteria carry a type (scale 1–5, Yes/No, or a dropdown) defined in
    that same Admin editor, and a **Log** tab lists one entry per
    recording audited (managers see every reviewer's log; a manual
    entry with no recording attached is the last-resort fallback).
    Sharing a review with its agent is an explicit per-recording release feeding
    a read-only My Reviews view (scorecards, comments, and scoped
    playback of the shared recording — dormant while the tool is
    hidden). An optional retention purge (default off) ages out review
    records only; the recordings index and Drive files are never
    touched, and the audio clean-up never removes a review.

  Adding a new tool: append a new entry to `TOOLS` (with its tabs)
  in `script_core.html`, drop tab partials in
  `web-app/<tool>/script_*.html`, `include()` them from
  `index.html`, and add server endpoints to the module's server file alongside the
  existing ones. The sidebar shows one button per tool; sub-navigation
  is a horizontal tab bar above the view area. Shared chrome
  vocabulary (`.hero`, `.actions`, `.ledger`, `.telemetry`,
  `.tz-chip`, `.signals`/`.sig`, `.conflict`, `.balance-after`,
  `.ribbon-wrap`, `.cov`, `.m-hero`/`.m-rail`/`.m-row`) lives in
  `styles.html` and consumes the canonical design tokens directly —
  new tools should reach for these before adding tool-local
  variants.
`web-app/` is Team Tools; `handbook-app/` (HB1.2) is the handbook app for every
employee: it reads the handbook Team Tools publishes (fed by `npm run handbook:sync`
from `web-app/`) and keeps its own spreadsheet for people, quizzes, training,
sign-offs and saved items (HB2–HB4) — see [`docs/handbook-app.md`](docs/handbook-app.md). The legacy Workspace Add-on
scaffold and the pre-port bound `form-generator` script were deleted in
cycle 13 — the Add-on path was abandoned because admin policy on the org
domain blocks Marketplace install without ticket-driven allowlisting, and
the form-generator port shipped. Both live in git history.

## Documentation

| File | Holds |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | The maps and indexes: the module map, the Common Gotchas index (rule · when it fires · pointer), the Key Design Decisions index, the Operator State inventory + storage map, the generated running-totals block |
| [`docs/gotchas.md`](docs/gotchas.md) | Every Common Gotcha in full — the incident, the reasoning, the pin |
| [`docs/modules.md`](docs/modules.md) | The per-module narrative behind the module map |
| [`docs/operator-state.md`](docs/operator-state.md) | Every operator item in full — setup, defaults, failure modes, run order |
| [`docs/design-decisions.md`](docs/design-decisions.md) | Every Key Design Decision in full — why the code is shaped as it is |
| [`docs/operator-log.md`](docs/operator-log.md) | The dated deploy-round entries — what each round changed for the operator |
| [`docs/deployment.md`](docs/deployment.md) | Blue-green: running a personal dev instance alongside prod |
| [`.cycle/config.md`](.cycle/config.md) | Cycle Workflow Config: Test Command, Subsystems, the Invariant Library, the Visual Audit Stage, the Regression Scenarios |
| [`docs/test-harness-log.md`](docs/test-harness-log.md) | What each batch added to each harness; the editor-test hazards; the fixture rules |
| [`ROADMAP.md`](ROADMAP.md) | The roadmap in four tiers — each item with its ID, grounding, effort and status; the strategic bet |

`CLAUDE.md` opens with a Doc map that says which of these a given update
belongs in. The derived counts live in exactly one place — the generated block
— so no file above should restate one. Two checks hold that in CI:
`node scripts/counts.mjs --check` compares the block with the tree, and a pin
in the pure harness refuses a restated count in the live docs. A number that
is not one of the block's rows is not covered by either.

## Development

From `web-app/`: `clasp pull` to sync down, `clasp push -f` to
deploy changes. After `clasp push`, cut a new deployment version in
the Apps Script editor (Deploy → Manage deployments → Edit → Version:
New version) so users see the change on next load.

The handbook app is pushed from the repo root with `npm run handbook:push`
(it checks that the copies are current first), then gets a New version in
its own editor. Its page shell, reader and server readers are copies of
Team Tools' (`npm run handbook:sync`), so a change to one of those is two
deploys.

A first-load onboarding tour (hand-rolled coach-marks in
`script_tour.html`) walks new reps through the shell and the core tools;
it auto-starts once and is replayable from Settings (the gear) and the
Call Notes **?** menu.

The Apps Script test suite (`web-app/Tests.js`) runs from the editor
(`runSmokeTests()` / `runAllTests()`; `runAllTestsPartA()` + `PartB()` split a
full run across two executions). Smoke on prod, full on dev nightly —
`runAllTests` on prod is the exception, not the routine, and since cycle 24 it
refuses on any project not marked DEV until `allowFullSuiteHere()` opens a
two-hour window (`docs/deployment.md`); the summary prints
the expected count derived from the registration list. Client-side helpers have two
off-editor harnesses (both outside `web-app/`, so `clasp` never pushes
them): a **dependency-free** pure-helper + parse-guard harness
(`node test/client/run.js`, zero install) and a **DOM-lifecycle** harness
that loads the partials into a real `jsdom` window
(`npm run test:dom` — needs the `jsdom` dev dependency, so run `npm ci`
first). `npm test` runs both. A third, **static-render visual** harness
(`test/visual/`) renders the scenario matrix in headless Chromium; the full
matrix is manual / on-demand, and since cycle 25 E5 a fixed subset runs in CI
(`node shoot.mjs --ci`) and fails on a layout MEASUREMENT — sideways overflow, a
page past its content, squeezed text, a missing fixture, an uncaught error. (For how many scenarios — and for every other
figure these docs used to carry in prose — run `node scripts/counts.mjs`, or
read the **Running totals** block in `CLAUDE.md`. A hand-carried number here
had drifted before; CI now fails on drift.) Small companion harnesses live beside it and
answer questions a screenshot cannot: `print-check.mjs`, `a11y-names.mjs`,
`a13-measure.mjs`, `fold-measure.mjs`, `map-check.mjs` and
`settings-check.mjs` are run by hand; `tour-check.mjs` and
`contrast-check.mjs` run in CI. A GitHub Action
(`.github/workflows/client-tests.yml`) runs a `node --check` of every server file /
`Tests.js` / `DevTools.js` and the dependency-free pure harness FIRST, then
`npm ci`, the server identifier lint, the pure harness AGAIN with
`REQUIRE_DEPS=1` (a pin that needed a package was a visible skip the first
time), the check that the handbook app's copies are current
(`scripts/handbook-sync.mjs --check`), the DOM harness, the browser-free
handbook build, the counts block and the cycle close-out check
(`scripts/cycle-closeout.mjs --check`), on every push and PR; a second job runs
the visual subset above, walks the onboarding tour and checks every handbook
screen with axe and the contrast sweep; and a third runs both harnesses with the
clock moved — 45 days on, and on the next Sunday (`npm run test:moved`). These are the project's only automated checks — a
batch is green when the run on its pushed commit is. (The zero-install steps
deliberately run before `npm ci`: a registry or jsdom-resolution failure must
not stop the only checks that need no dependencies from running at all.)
