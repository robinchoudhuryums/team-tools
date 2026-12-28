# Client-side test harness

Unit tests for the web-app's client JS (inside `web-app/*.html` HtmlService
partials). Two harnesses, by what they reach:

1. **Pure-helper harness** (`run.js` + `harness.js`) — dependency-free, a Node
   `vm` sandbox over a no-op Proxy DOM. Pure string/date/format helpers + a
   parse-guard net over every JS-bearing partial.
2. **DOM-lifecycle harness** (`dom/runDom.js` + `dom/boot.js`) — a real
   [jsdom](https://github.com/jsdom/jsdom) window with the **whole shell**
   booted and a **controllable `google.script.run`**. Reaches the
   render/escape + overlay/optimistic-UI/re-render lifecycle the pure harness
   can't — the bug class prior cycles shipped into (Esc closing the wrong
   overlay, document-listener leaks, optimistic-revert clobbers, stale-callback
   clobbers, hostile-input render escaping, KB-drawer-wiped-by-re-render).

## Run

```bash
npm test            # both harnesses (from repo root)
npm run test:client # pure-helper harness only (no deps)
npm run test:dom    # DOM-lifecycle harness only (needs `npm ci` for jsdom)

REQUIRE_DEPS=1 node test/client/run.js              # CI's SECOND pure run, after `npm ci`
DOM_ONLY='<regex>' node test/client/dom/runDom.js   # a named subset — for a bite-check only

npm run test:moved                                  # both, 45 days on and on the next Sunday
node test/client/moved-dates.js 2027-02-28          # both, on any day — to repeat a CI failure
```

**A test that ages** (28post X2). A date typed into a test and compared with the
real "today" passes when it is written and fails later, on a commit that has
nothing to do with it. CI's `moved-dates` job runs both harnesses with every
clock moved, so it is red on the commit that adds one; the last line of its log
names the day and the command that repeats it. Fix the TEST: compute the date
from the clock it is compared with (`new Date(Date.now() + 7 * 864e5)`), or hand
the function under test a fixed `now`. `clock-shift.js` moves the clocks and
refuses to run if it cannot move all of them.

CI runs the pure harness twice: first with nothing installed, then with
`REQUIRE_DEPS=1` after `npm ci`. A pure pin that needs a dev dependency
(`acorn`, `eslint-scope`) is registered with `testNeedsDeps([...], name, fn)`
— a visible SKIPPED in the first run and a failure in the second if the
package is missing. A bare `require` of one turns the first run red (cycle 26
Batch 13). `DOM_ONLY` refuses a pattern that matches no test, its summary
line says SUBSET, and it is never a harness result; `scripts/bite.sh --dom
--only` uses it.

The pure harness needs no `npm install`. The DOM harness needs the `jsdom`
devDependency (`npm ci`). Neither ships — `clasp push` only touches `web-app/`.
Both exit non-zero on failure (CI runs both — see `.github/workflows/client-tests.yml`).

**Where the rest of this lives** (the Doc map in
[`CLAUDE.md`](../../CLAUDE.md) is the index): the **Invariant Library** every
pin cites (`INV-nnn`), the **Regression Scenarios** (`S-nnn`) a manual check
walks, and the Subsystems list this harness is filed under are all in
[`.cycle/config.md`](../../.cycle/config.md) — CLAUDE.md's Cycle Workflow
Config is a stub pointing there since Batch D1. **Test counts are not written
down**: `node ../../scripts/counts.mjs` derives them and CI fails on drift, so
a batch note states the DELTA it added, never the new total.

Two harness traps worth knowing before you add a test, both of which have cost
a silently-dead pin: `run.js` prints its summary LAST, so a block appended
after it still runs but a block appended after an early `process.exit` would
not — append above the summary; and jsdom's `runScripts:'outside-only'` never
compiles an inline `onclick`, so dispatching a click runs NOTHING — call the
handler directly. Both are recorded in full in `.cycle/config.md`.

## How the pure harness works

`harness.js` extracts the `<script>` bodies from a partial, evaluates them in a
Node `vm` sandbox that stubs the browser/GAS globals (`window` (= `globalThis`,
like a real browser), `document`, `localStorage`, `google.script.run`, …), and
exposes the loaded functions so `run.js` can call them and assert.

- `buildSandbox(files, extraGlobals)` — load whole partials (foundational ones:
  `script_icons`, `script_core`, tool views). A load failure throws with the
  file name — itself a useful signal (a load-time side effect the stubs don't
  cover).
- `loadFunction(sandbox, file, name)` — brace-match and eval a single function
  out of a large partial without loading the whole thing. Safe only for
  functions with no `{`/`}` inside string literals.
- `extractRawFunction('Code.js', name)` — pull a server function source for a
  pure unit test (e.g. `metricsTeamAvgSeries_`, `trainQuizAnalytics_`). There is
  no `Code.js` any more: the name is an ALIAS for the whole server (see below).

Out of scope for the pure harness: functions that genuinely drive the DOM, fire
`google.script.run` RPCs, or depend on cross-file `const`/`let` module state —
those are the DOM-lifecycle harness's job.

## DOM-lifecycle harness (`dom/`)

`dom/boot.js`'s `boot(opts?)` seeds a jsdom window with the **real shell
skeleton** (`#app` + `#toast-stack` + the `modals.html` overlays), loads
**every** partial's `<script>` (so the SHIPPED functions wire to that
document), and installs a controllable `google.script.run`. `dom/runDom.js`
holds the suites. `opts.serverQueryParams` seeds `window.SERVER_QUERY_PARAMS`
before load (e.g. a `?tool=` deep-link for the tour gate).

`boot()` returns:

- `run` — controllable RPC: `run.calls`, `run.pending(method?)`,
  `run.flushSuccess(value, method?)`, `run.flushFailure(err, method?)`,
  `run.respond(method, fn)` (auto-answer), `run.drain()`. Each
  `google.script.run` access is an independent chain; nothing auto-resolves
  unless you `respond()` — so optimistic-UI timing is fully controllable.
- `bootShell(stateOverrides?)` — fires the shell `load` handler + satisfies
  `getEmployeeState`, so `renderShell` builds `#view-area` + the initial tool
  renders. Other enter-fired RPCs stay PENDING for the test to flush/drain.
- `dispatchKey(key, {ctrl,meta,shift,type,target})`, `click(selOrEl)`,
  `setField(id, value)` (fires `input`; handles `[contenteditable]`), `$`/`$$`,
  `flushTimers()`.
- `read(expr)` — evaluate an expression in the window's global scope (read
  top-level `let`/`const` bindings like `currentView`, `CN_STATE`). Top-level
  `function`/`var` declarations are window globals (`h.window.fn`).

For a render-function test that targets a specific container, mount it first
(`document.createElement` + append) — e.g. `m-team-content`, `view-area`.

`dom/runner.js` runs the suites (Cycle 28 F66c). Each test has a timeout,
`DOM_TEST_TIMEOUT_MS` (default 60 s), on the real `setTimeout` captured when
the runner loads — a test that fakes the clock cannot disarm it. A test whose
promise can never settle, with nothing left to wait on, used to end the
process with exit 0 and no summary line; the runner now names that test, says
the harness STOPPED, and exits 1. No summary line means no harness result.

Out of scope even here: anything needing real layout/paint —
`getBoundingClientRect` is 0 under jsdom, so position/canvas-resize cases (the
signature-pad 0-width bug, drag/resize geometry, hover-grace timing) stay in the
manual Regression Scenarios.

## Extending

Pure harness: add a helper to `run.js` — already a global after `buildSandbox`,
or pull it with `loadFunction(...)` / `extractRawFunction(...)`.

DOM harness: add a `test(...)` to `dom/runDom.js` — `boot()`, drive the real
functions (`bootShell`, `enterTool`, `dispatchKey`, `click`, `setField`), flush
the RPCs you want resolved, and assert on the DOM + `read('CN_STATE…')`. Every
future client fix should land its regression test here instead of relying on a
manual S-scenario.

Both harnesses live outside `web-app/`, so `clasp push` never sees them.

---

## Reading the Reference client: `kb/script_kb.html` is TWO files

Since handbook app HB1.1a the handbook's rendering layer lives in
`web-app/shared/script_manual_render.html`, included before
`kb/script_kb.html`. `harness.js`'s `CLIENT_ALIASES` makes a read of
`'kb/script_kb.html'` — through `extractScript`, `extractFunction`,
`loadFunction`, `extractRawFunction` or `readWebFile` — the pair, in include
order, the client twin of the `'Code.js'` alias below. Read a file directly
(`fs`) only when the pin is ABOUT the two files apart, as the HB1.1a contract
pin is. A new raw `fs.readFileSync` of `kb/script_kb.html` would silently miss
every function that moved.

Since HB1.1b the reader calls its host through `MANUAL_HOST` and keeps its own
state on `MANUAL_STATE`. A sandbox that loads reader functions calls
`manualHostInto_(ctx)` (run.js), which evaluates the REAL contract from the
shared file and the REAL Team Tools install from `kb/script_kb.html`. The install
is late-bound, so the sandbox's stubs (`kbOpenItem_`, `kbPanelPrefs_`, …) are
what the reader reaches. Seed the reader's fields on `MANUAL_STATE`, the host's
(`tree`, `isAdmin`, `currentId`, `landing`) on `KB_STATE`. `extractFnFrom` stops
at a `</script>` as well as at the next function, because the last function of
the shared file is followed by its tag, not by Reference's first function.

## Reading the server: `serverSource()`, never a filename

`harness.js` exports `serverFiles()` and `serverSource()` (Batch F1).

```js
const { serverSource, extractRawFunction } = require('./harness');
const code = serverSource();                       // the whole server, one string
const fn = extractRawFunction('Code.js', 'foo_');  // resolves through serverSource()
```

- The file LIST comes from `web-app/.clasp.json`'s `filePushOrder` — the same
  declaration `clasp push` obeys — so the harness and the deployment cannot
  disagree about what the server is or in what order it loads. An empty list
  THROWS rather than falling back to a hard-coded file: a fallback would make the
  derivation vacuous exactly when it stopped being true.
- `extractRawFunction` and `extractConstObject` take a file name for
  readability, but any name in `filePushOrder` resolves through
  `serverSource()`. `'Code.js'` is an ALIAS: the file itself was split into fourteen in Batch F2 and
  no longer exists, but the name always meant "the server", so the ~500 pins that
  use it keep working — including after a function moves between server files.
- **Do not read the server with `readFileSync`.** A pin does that once and the
  next split is a 73-edit change; the F1a pin fails CI on it, in this file and
  in `scripts/counts.mjs` (INV-202).
- `Tests.js` and `DevTools.js` are NOT server source. They share the Apps Script
  global scope but are not what the pins mean by "the server", and a pin asserts
  they stay out of `filePushOrder`.
- **…but they ARE pushed, so a GATE net must not read `serverSource()` (cycle 22
  X2).** `filePushOrder` sets load ORDER, not membership: clasp pushes every
  `.js` in `web-app/`, and `google.script.run` reaches every top-level function
  in all of them whose name does not end in `_` (g143). The PUBLIC-GATE pin
  therefore reads the DIRECTORY, and refuses to trust itself if a `.claspignore`
  appears. Any net that asks "what can a browser call?" reads the directory too.

## Static nets: `npm run lint:server`

`scripts/lint-server.mjs` runs ESLint over the ONE global scope with two rules
CI enforces alongside the harnesses:

- **`no-undef`** — a structural pin cannot see a ReferenceError (g118); the
  globals list is DERIVED from the manifest's enabled services (g137).
- **SHEET-SAFE (cycle 22 S2)** — a `no-restricted-syntax` rule: every
  `appendRow` argument is `sheetSafeRow_(…)`, every `setValue` argument
  `sheetSafe_(…)` / `sheetText_(…)`, every `setValues` argument
  `sheetSafeRows_(…)` / `sheetTextRows_(…)`, and the formula / rich-text write
  APIs are banned outright (g144). `Tests.js` is exempt (fixtures write raw by
  design). A hit names the file and line; the fix is the wrapper, never an
  exemption.

---

## Where the rest lives

- **`docs/test-harness-log.md`** — the narrative this README does not carry:
  what each batch added to each harness, the editor-test hazards (a
  calendar-dependent fixture, a test function declared twice), and the incident
  behind each rule. Moved out of `.cycle/config.md` by Batch D2; a count inside
  it is a fact of its date.
- **`.cycle/config.md`** — the Test Command itself plus a short summary of the
  three harnesses, for the workflow commands that read it.
- **`CLAUDE.md`** — the generated running-totals block is the ONLY live statement
  of how many tests each harness carries. Do not restate one here.
