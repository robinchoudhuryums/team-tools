# Static-render visual audit harness

Renders the **production partials** (the real `index.html` with every
`include()` inlined) in a real headless Chromium with a fixture-backed
`google.script.run` mock, and screenshots a scenario matrix
(tool × viewport × light/dark). This is the layer neither Node harness can
see: actual pixels — overflow, wrap, collision, dead space, dark-mode holes.

The full matrix is **manual / on-demand** (like the editor suite): its
findings need human eyes. Run it before cutting a deploy that touched
`styles*.html` or any view partial, and after any layout-affecting change.

**A subset runs in CI (cycle 25 E5, ST4).** `node shoot.mjs --ci` shoots the
scenarios `ci-gate.cjs` names (every tool, at the widths its layout defects have
lived) and exits non-zero on what a screenshot cannot show: sideways overflow,
a page taller than its content (`verticalRunawayPx` past 200px), a text column
narrower than a word (`narrowText`), a box its scenario says must be usable
narrower than it needs (`tooNarrow`), a box it says sits centred that does not
(`offCentre`), a box it says must be in reach that is covered, cut off or
missing (`covered`, Cycle 28 Batch 8), an RPC with no fixture, or an uncaught page
error. The workflow's `visual-layout` job installs Playwright's Chromium and keeps
the shots as an artifact when it fails. A finding owned elsewhere goes in
`ci-gate.cjs`'s `KNOWN` list with its reason and a `match` — a piece of the
finding's own detail line (cycle 26 F69: an entry is for ONE finding, not for
every finding of its kind on that screen; one with no `match` excuses nothing).
The list only shrinks: an entry
whose finding stops firing fails the run, so remove it with the fix (it is
EMPTY since cycle 26: its one entry, the chapter masthead's index at 390px,
was a container query with no container). A subset
name the matrix lacks is refused before the browser starts.

**The onboarding tour, walked (T1).** `node tour-check.mjs` presses Next
through the full tour as the fixture admin, then View-as Manager, Spanish CSR
and CSR, and on a phone, and loads the page as someone who saw tour version 1.
It fails when a step's target never appears (the tour would skip it without a
word), a card lands off screen, or a role is shown a step its tabs do not
allow; it photographs every step (`shots/tour-<run>-<nn>-<step>.png`) and
writes `tour-report.json`. CI runs it after the layout gate. The matrix seeds
`umsTour` at version 9999 so no scenario starts the tour.

**axe on every handbook screen (HB2.4).** `node shoot.mjs --axe` runs
axe-core (pinned in `package.json`) over every scenario whose page is the
handbook app, against WCAG 2.1 A and AA, after each scenario's post hook — no
screenshots. It writes `axe-report.json` (each violation's rule, impact, count,
first targets and failure summary) and exits non-zero on any violation, when a
scenario's page BROKE (its hook threw or it logged an uncaught error — the page
was then not on the screen the scenario names, so it is reported "NOT CHECKED",
cycle 26 F69), or when
a filter after `--axe` matched no handbook scenario. CI runs it in the same
job, after the layout gate and even when that failed. A new handbook screen is
checked by giving it a scenario.

**The contrast sweep (cycle 26).** axe's colour-contrast rule leaves a pair it
cannot resolve "incomplete" — not a violation — and which pairs those are
differs by Chromium build: a PASS here was not CI's, three red runs in a row.
`contrast.cjs` measures instead of asking: every element with text of its own,
its colour against every ancestor's background and opacity composited the way
the browser paints them (read through a canvas, so `color-mix()` and `oklab()`
values are read, not parsed), at WCAG 2.1's 4.5:1, or 3:1 for 24px / 18.66px
bold. `shoot.mjs` puts the result in every scenario's report (`contrast: { low,
lowCount, checked, unchecked }`) and prints LOW CONTRAST by PAIR, with how many
scenarios show it. `--axe` FAILS on it for the handbook's scenarios, so that
command fails here where CI's axe would. Team Tools is reported, not gated.
What it does not judge: text over a background image or gradient (counted
`unchecked`, never passed), SVG text, placeholder text, disabled controls; a
positioned element is judged against its DOM ancestors.
`node contrast-check.mjs` runs the sweep over a page of pairs whose ratios are
known and fails on a wrong answer — CI runs it. Change the sweep, run it.

**pdf.js (HB4.1).** The handbook's form viewer loads pdf.js from cdnjs; the
harness has no network, so every context routes that URL to the same pinned
build in `node_modules/pdfjs-dist` (a dev dependency here). The form PDFs are
the repo's own (`forms/`), inlined by `build.mjs` as `window.__FORM_PDFS__`.

**Where the rest of this lives** (the Doc map in
[`CLAUDE.md`](../../CLAUDE.md) is the index): the **Visual Audit Stage** —
which every `/broad-scan` must run, what to compare, and the standing
uncovered-surface list — is in
[`.cycle/config.md`](../../.cycle/config.md); the fixture rules it enforces
are INV-185 in the same file. **How many scenarios there are** is not written
down anywhere on purpose: run `node ../../scripts/counts.mjs`, or read the
generated running-totals block in `CLAUDE.md`. This README carried a
hand-typed "44" long after the matrix passed 100.

## Run

```bash
cd test/visual
npm ci                 # playwright package only (browser download is skipped
                       #   when PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 is set and a
                       #   system Chromium is provided — see below)
node build.mjs         # composes web-app/ partials -> page.html (generated)
node shoot.mjs         # every scenario -> shots/*.png + report.json
node shoot.mjs cn-log compact   # substring filter: only matching scenarios
node a13-measure.mjs   # spot-measure: is a tag swap really pixel-identical?
node map-check.mjs     # spot-measure: the ```map block + article-image fallback
node settings-check.mjs # spot-measure: the Settings flyout + View-as preview
node tour-check.mjs     # the onboarding tour per role + the what's-new run (CI)
node manual-fixtures.mjs <manual.json>  # refresh the procedures-manual fixtures
```

The Reference reader's manual scenarios read REAL sections, router rows,
changelog entries and images copied verbatim from a built `manual.json`
(`mock.js`'s generated `MANUAL-FIXTURES` block and `manual-images.json`). After a
manual change, build the manual (`manual/make_all.sh`) and run
`node manual-fixtures.mjs <MANUAL_OUT>/reference/manual.json` so the shots show
the manual as it is. The one hand-written section, 0.11, is a feature fixture
under the real 0.11's headings (see the comment in `manualSection`).

`a13-measure.mjs` exists because a screenshot cannot answer "did this element
change size" for a surface the matrix does not reach (Team Training is behind
the `develop` tool's manager tab; the matrix lands on My Training). It renders
the old and new markup side by side and diffs computed style + bounding box.
**Measure inside the REAL parent** — its first version put the elements in a
plain `<div>` and reported `display: inline -> block` for two of three cases,
which was pure fixture artifact: both live in `display: flex` heads, where any
child is blockified regardless. Same rule as the RPC fixtures below.

`map-check.mjs` (operator 2026-08-13) drives the ` ```map ` warehouse block
through the REAL `kbMd_` on the built page — structure, a mocked
`kbMapDistances` lookup (sorted results, per-row chips, percent-encoded
Directions hrefs), the lazy embed toggle's live `aria-expanded`, 400px
no-overflow — and the article-image fallback (a broken Drive thumbnail swaps
to a mocked data URL; two imgs of one file fan into one fetch; an external
image is left alone). Screenshots land in `shots/map-*.png`.

`settings-check.mjs` (operator 2026-08-13) drives the Settings flyout +
View-as preview on the built page: one settings row in the sidebar, both
gears' live `aria-expanded`, the panel opening on-screen with all four
control groups, Esc closing it, the CSR preview (banner up, Manage tool +
Spanish tab gone, exit restoring), and the 390px header-gear open with zero
page overflow. Screenshots land in `shots/settings-*.png`.

Chromium resolution order — ONE resolver, `chromium-path.cjs`, used by every
script in this folder (cycle 26 F74; each script had its own copy, none of them
found the web container's `chrome-linux64/` layout, and the two companion
checks ignored the override): `CHROMIUM_PATH` env var → the newest
`chromium-*` build under `PLAYWRIGHT_BROWSERS_PATH` or `/opt/pw-browsers` (the
Claude Code remote-env pre-install; `chrome-linux64/` or `chrome-linux/`) →
Playwright's own managed download.

## What to look at

- `report.json` — per-scenario console/page errors, missing RPC fixtures
  (`window.__MISSING__`), and the landed view key. **A missing fixture means
  the scenario rendered a loader/error state, not the real view** — add the
  endpoint to `mock.js` before trusting that screenshot.
- **Three layout measurements** ride every scenario in `report.json`, and the
  run prints a section for each one that fires — because a squeezed layout, an
  overflowing one and a runaway one all look fine in a screenshot:
  - `overflowPx` — the page scrolls SIDEWAYS (the document's scroll width past
    its client width).
  - `verticalRunawayPx` (cycle 25 F69) — the document scrolls PAST its content:
    its scroll height beyond the bottom of everything visibly laid out (a
    visually hidden box is excluded, since an escaped one is the usual cause —
    F67, g171). Over 200px prints under VERTICAL RUNAWAY.
  - `narrowText` (cycle 25 F69) — an element holding a real run of its own text
    laid out narrower than a word (under 48px); F68's 22px text column at 390px
    is the shape (g72). Printed under SQUEEZED TEXT.
  - `tooNarrow` (cycle 26 F65) — a scenario may say what USABLE is: its options
    carry `minWidth: { selector: px }` (the handbook's `HB_MIN({...})`), and a
    named box narrower than that — or not found, which is a selector that
    stopped matching, not a pass — is listed. `narrowText` cannot stand in:
    its floor is a word, and a 208px column beside a 360px one is past it and
    still wrong. Printed under TOO NARROW.
  - `offCentre` (26post R5) — a scenario may name boxes that must sit centred
    in their parent's content box (`centred: [selector]`, the handbook's
    `HB_CENTRED([...])`); one more than 2px off — or not found — is listed
    with its offset. The handbook's reading column was 230px left of centre
    at 1920px and passed every width check. Printed under OFF CENTRE.
  - `covered` (Cycle 28 Batch 8) — a scenario may name boxes a person must be
    able to reach (`uncovered: [selector]`). Each is hit-tested 4px inside its
    four corners: something else on top, a clipping ancestor or the window's
    edge cutting it off, or not found, is listed with what was on top. It is
    measured right after the post-hook wait, BEFORE the screenshots — the
    matrix scrolls a clipped view to its bottom for the `-bottom` frame, and a
    check after that measures the matrix's own scroll. A hook brings its
    target into view with `window.scrollTo`; `scrollIntoView` also scrolls the
    table's own wrapper and an `overflow: hidden` box, which is the fix's job.
    Wide tables held their rows' buttons in cut columns with no page overflow
    and no squeezed text. Printed under COVERED.
- **Widths.** Most scenarios are a phone (390), the pop-out (360 / 480) or a
  desk (1440). Since cycle 26 there are also `TABLET` (800) and `HALF` (960)
  — a window beside another app, half a 1920px screen: the handbook's home,
  search and Profile, and one landing view per Team Tools tool. Nothing had
  looked there before; the handbook's hero column was 48px at 800. Since
  26post R5, `DESKTOP` (1920×1000): the handbook's reading column, measured
  centred (`offCentre`). Since Cycle 28 Batch 8, `LAPTOP` (1100×900): a
  table is cut between 1024px and about 1400px too, and nothing had been shot
  between `HALF` and the desk.
- **`probe.mjs`** (Cycle 28 Batch 8) — measures ONE screen: `node probe.mjs
  '<json>'` with the page, size, mode, tool, tab, a hook and an expression to
  evaluate (the header comment lists the keys). For a before-and-after of a
  layout fix; it gates nothing. Run `node build.mjs` first.
- `shots/*.png` — the renders. Wide scenarios are fullPage; compact/mobile are
  viewport-clipped frames + a `-bottom` frame, because fullPage stitching
  PAINTS off-viewport fixed elements (the closed KB drawer, the mobile nav)
  into the image — those read as bugs but are capture artifacts. Since Cycle 28 F84 the `-bottom` frame scrolls the box
  that actually scrolls and has room left below (`ci-gate.cjs`'s
  `scrollToBottom`): an open dialog's own scroller first, else the largest
  scroller on screen, the page counted at window size. A scroller already at
  its end gets no second frame, and a stale `-bottom.png` is removed. The
  report's `bottom` says what moved and by how much; a frame byte-identical to
  the main one is printed under BOTTOM SAME AS MAIN and is a CI finding,
  `bottomSame`. A dialog that hides the whole window and has nothing
  to scroll is its own bottom, so it gets no second frame (FO-28-83).
- **Error-state scenarios** (cycle-17 batch ⑦): a scenario whose query is
  `?failrpc=name1,name2` makes the mock invoke the FAILURE handler for those
  RPCs instead of resolving, so the `errorStateHtml_` paths (A12/INV-175 —
  warn card + glyph, never an empty state) render on camera. A forced-fail RPC
  is NOT counted in `__MISSING__`. The Admin panel scenarios ride the
  `getAutomationHealth`-family fixtures whose top-level keys are pinned
  against the server's return site (run.js batch-7 pin — the INV-185 rule).
  Every scenario also reports the pre-existing Google-Fonts
  `ERR_CONNECTION_RESET` console line (no network in the sandbox) — ignore it.
- **Variant fixtures and held reads** (Cycle 28 Batch 16): `?fixture=<name>`
  selects a named variant in `mock.js`'s `VARIANT_FIXTURES` (`jobfail`,
  `rosterfail`) as well as `empty`. A variant is a FUNCTION of a deep copy of
  the populated fixture, so it changes only the shape it is about and its keys
  stay the server's; the populated fixture is never edited for a failure.
  `?hangrpc=a,b` leaves the named RPCs unanswered (the loading state on camera)
  and does not count them in `__MISSING__`.
- **The day** (28post X1): every shot is drawn on `shot-clock.cjs`'s `SHOT_DATE`,
  not on today. `UMS_SHOT_DATE=2027-01-02 node shoot.mjs …` moves a run; a
  scenario whose subject needs a certain weekday names it (`{ day: '…' }`) and
  keeps it. When a fixture needs a later date than `SHOT_DATE`, move that on —
  a pin says so. CI shoots its subset twice: on that day, and with
  `UMS_SHOT_DATE=weekend`, the Sunday after it (28post X2). A moved run writes
  its shots and `report.json` to `shots/<date>/`. A weekday can still hide a state from the default day (the
  flagged Team Punches row is on Mondays: `manage-dark-wide`), so a finding that
  will not reproduce is worth trying on another day before it is called fixed.

## Anatomy

- `build.mjs` — inlines `include()`s, swaps the two `doGet` template
  scriptlets (query params come from the page URL, so scenarios can pass
  `?compact=1`), injects `mock.js` into `<head>`.
- `mock.js` — a chainable Proxy standing in for `google.script.run`:
  `withSuccessHandler(...).endpoint(args)` resolves async from the `FIXTURES`
  map. Unknown endpoints record into `window.__MISSING__` and never resolve
  (matching a hung RPC). Fixtures are deterministic — no `Date.now()` beyond
  the frozen page clock (the day from `shot-clock.cjs`, the hour from `shoot.mjs`).
- `shoot.mjs` — the scenario matrix. Add a scenario = one array entry.
- `page.html`, `shots/`, `report.json` — generated, gitignored.

## Maintenance rules

- **New RPC endpoint rendered on view enter** → add a fixture to `mock.js`
  (the `report.json` `missing` list tells you exactly which).
- **New tool/tab worth auditing** → add a `SCENARIOS` entry.
- Keep fixtures PHI-free and obviously fake (TEST names, example.invalid
  emails) — screenshots may end up in PRs/issues.
- The mock intentionally implements only enough of `google.script.run` for
  render paths (success/failure handlers). It is NOT the DOM harness — for
  behavior/lifecycle assertions use `test/client/dom/`.
