// ════════════════════════════════════════════════════════════════════════════
//  UMS TIME CLOCK  —  Tests.gs
//   Automated test suite. Paste this file into the GAS project alongside
//   Code.gs. Requires Code.gs v11+ (for the getActiveUserEmail_ hook).
//
//   Entry points:
//     runAllTests()   — full suite on a TEST copy of the spreadsheet
//     runSmokeTests() — pure-logic subset, safe to run on production
//     runSingleTest(name)  — debug one test by name
//
//   Helpers (call manually if needed):
//     setupTestEnvironment() — ensures test employee rows exist
//     cleanupTestData()      — removes all TEST_* rows
//
//   Every one of these, and every test_* function, is callable by the SCRIPT
//   OWNER only (_assertSuiteCaller_ — cycle 22 S1): this file ships with the
//   app, so without that guard each is a google.script.run endpoint.
// ════════════════════════════════════════════════════════════════════════════


// ── Test identities (rows added to Employees sheet by setupTestEnvironment) ──
const _TEST_INDIA_ID    = 'TEST_IN_001';
const _TEST_INDIA_EMAIL = 'do-not-send-india@example.invalid';
const _TEST_PH_ID       = 'TEST_PH_001';
const _TEST_PH_EMAIL    = 'do-not-send-ph@example.invalid';
// A drawn signature as the pad exports it: a real 48x16 PNG (a wavy line), long
// enough to pass empDocDrawnPng_ (cycle 26 F44 — a 1x1 PNG no longer signs).
const _TEST_SIG_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAQCAAAAAB1xaNtAAAAb0lEQVR42sWSwQ3AIAwDPYSn8/57pCqp2kDMg1d5oZxNYhTE4cEfBpJeOwB6VZKzDNANvIshNUeCZqCei2ID4MsRSwv50OXdeSj6X5o01VE6o8g4Dy4L8AGuQS3AC5reAyQgjd6CDC1Jdhs6OF6+C2QDuF9YvnK7AAAAAElFTkSuQmCC';
const _TEST_MGR_ID      = 'TEST_US_001';
const _TEST_MGR_EMAIL   = 'do-not-send-mgr@example.invalid';

const _TEST_INITIAL_ANNUAL = 15;
const _TEST_INITIAL_SICK   = 10;

// Roster NAME of the India test employee — must match the name written in
// setupTestEnvironment (CDR rows match agents by name, not id).
const _TEST_INDIA_NAME = 'Test India User';
const _TEST_PH_NAME    = 'Test PH User';

var _TEST_CN_SS_ID = null;  // populated by setupTestEnvironment; the per-rep CN Sheet for _TEST_INDIA

// CDR fixture (Metrics integration tests). _TEST_CDR_SS_ID points at a test
// "DQE Historical Data" spreadsheet provisioned by setupTestEnvironment;
// _TEST_OVERRIDE_CDR_SS_ID redirects getCdrSS_ at it (consumed in Code.js).
// _TEST_CDR_DATE is a fixed past weekday so the fixture rows never collide
// with "today" (note counts) or the real dashboard.
var _TEST_CDR_SS_ID = null;
var _TEST_OVERRIDE_CDR_SS_ID = null;
const _TEST_CDR_DATE = '2026-05-15';  // a Friday, in the past relative to test runs

// Intake fixture spreadsheet (Offerings tab) for the intake endpoint
// integration tests; _TEST_OVERRIDE_INTAKE_SS_ID redirects getIntakeSS_ at it
// (consumed in Code.js). Reused across runs via Script Property TEST_INTAKE_SS_ID.
var _TEST_INTAKE_SS_ID = null;
var _TEST_OVERRIDE_INTAKE_SS_ID = null;
var _TEST_OVERRIDE_HRDOCS_SS_ID = null;   // consumed by Code.js:getHrDocsSS_ (T3)

// The remaining three store overrides. All three are READ by a resolver
// (`getKbSS_`, `getFormsSS_`, `getQaSS_`) behind a `typeof … !== 'undefined'`
// guard, which is why a missing declaration never threw — but `_withTestKb_`
// ASSIGNS the KB one, and an assignment to an undeclared name only works
// because Apps Script runs sloppy mode. Declaring them here makes the KB
// fixture's redirect explicit instead of an implicit global, and puts all
// eight store overrides in one place (the ninth, a mail seam, is below).
// See g118 / `npm run lint:server`.
var _TEST_OVERRIDE_KB_SS_ID = null;      // assigned by _withTestKb_
var _TEST_OVERRIDE_FORMS_SS_ID = null;   // assigned by _withTestForms_
var _TEST_OVERRIDE_QA_SS_ID = null;      // assigned by _withTestQa_

// The NINTH override, and the only one that is a FUNCTION rather than a sheet
// id: when it is assigned, every coaching mail send is handed to it instead of
// MailApp, so the editor suite can assert "critical mails, minor does not" and
// "a throwing send still returns success + mailed:false" without a real send.
// It lived in 00_config.js until cycle 20 (F-53) — a test seam declared in
// production code, which is exactly what the comment above says this block
// exists to stop. Its consumer (`82_coaching.js`) reads it through
// `typeof … === 'function'`, so the declaration moving here does not change
// what production sees: undeclared and null both fail that check.
var _TEST_OVERRIDE_COACH_MAIL = null;    // assigned by the coaching mail tests

// Sentinel dates used by integration tests. Cleanup keys off these.
const _TEST_DATE_RECENT = (() => {
  const d = new Date(); d.setDate(d.getDate() - 3);
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
})();
// TC-03 (cycle 23): a single-date time-off request is refused on a weekend or
// a company holiday, so the time-off fixture date must be a WORKING day. At
// load it is +30 days moved past a weekend (pure date math — no sheet read at
// global scope, which runs on every execution); setupTestEnvironment then
// moves it past a company holiday too (_testWorkdayOnOrAfter_), before any
// test or cleanup reads it.
let _TEST_DATE_FUTURE = (() => {
  const d = new Date(); d.setDate(d.getDate() + 30);
  for (let k = 0; k < 3 && /^(Sat|Sun)$/.test(Utilities.formatDate(d, CONFIG.TIMEZONE, 'EEE')); k++) d.setDate(d.getDate() + 1);
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
})();
/** TC-03 — the first date on or after `iso` that takes time off (not a
 *  weekend, not a company holiday), via the server's own rule. */
function _testWorkdayOnOrAfter_(iso) {
  let d = iso;
  for (let k = 0; k < 14 && timeOffClosedDayReason_(d); k++) d = addDaysIso_(d, 1);
  return d;
}
const _TEST_DATE_OLD = (() => {
  const d = new Date(); d.setDate(d.getDate() - 14);
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
})();
const _TEST_DATE_VERY_OLD = (() => {
  const d = new Date(); d.setDate(d.getDate() - 20);
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
})();


// ════════════════════════════════════════════════════════════════════════════
//  TEST FRAMEWORK
// ════════════════════════════════════════════════════════════════════════════

var _TEST_OVERRIDE_EMAIL = null;   // consumed by Code.gs:getActiveUserEmail_
var _TEST_STATE = null;
var _SMOKE_ONLY = false;
// Batch S (S2): while non-null, _smokeTest / _integrationTest RECORD the
// registration name here instead of running the test — how
// _expectedTestCount_ derives the expected figure from the list itself.
var _TEST_COUNTING = null;

function _resetState() {
  _TEST_STATE = { results: [], pass: 0, fail: 0, skip: 0, start: new Date() };
}

// ── Who may run the suite (cycle 22 S1) ─────────────────────────────────────
// This file is pushed with the app (clasp pushes every .js in web-app/;
// filePushOrder only orders them), so every function here WITHOUT a trailing
// underscore is callable from any page through google.script.run — the
// runners, setup/cleanup and all ~340 test_* functions. Until this guard, any
// signed-in user could run the full suite from a browser console: TEST_ rows
// into the live payroll/PHI stores, ADMIN_EMAILS/MANAGER_EMAILS rewritten, the
// project ScriptLock held for minutes. assertNotProdInstance_ did not help —
// it is a no-op until INSTANCE_IS_PROD is set, and it says nothing about WHO.
//
// The rule is the SCRIPT OWNER only: the editor, and a trigger the owner
// installed, run with the active user EQUAL to the effective user. A web visitor
// on this execute-as-deployer app has active = the visitor, effective = the
// deployer, so the two differ for everyone except the deployer themself (who
// can run the suite from the editor anyway). Session is read DIRECTLY, never
// through getActiveUserEmail_(): the suite sets _TEST_OVERRIDE_EMAIL, and the
// guard must see the real caller, not the identity a test is impersonating
// (g23). An empty email — an anonymous or cross-domain visitor — never passes.
function _suiteCallerAllowed_(activeEmail, effectiveEmail) {
  const a = String(activeEmail == null ? '' : activeEmail).trim().toLowerCase();
  const e = String(effectiveEmail == null ? '' : effectiveEmail).trim().toLowerCase();
  return !!a && !!e && a === e;
}
var _SUITE_CALLER_OK = false;   // per-execution memo: google.script.run starts a fresh one
// F82 (Cycle 28): which RUNNER opened this execution — '' when a test, or a test
// helper, was picked from the editor's function list and run on its own. The
// runners check WHERE they run (assertNotProdInstance_, or smoke's pure subset)
// before they set it; a test run on its own never passed through one, so the
// owner could write TEST_ rows into the production stores — or delete them,
// through cleanupTestData — from the production editor.
var _SUITE_RUNNER_ = '';
function _assertSuiteCaller_(label) {
  if (!_SUITE_CALLER_OK) {
    let active = '', effective = '';
    try { active = Session.getActiveUser().getEmail(); } catch (e) { active = ''; }
    try { effective = Session.getEffectiveUser().getEmail(); } catch (e) { effective = ''; }
    if (!_suiteCallerAllowed_(active, effective)) {
      throw new Error((label || 'The test suite') + ' can only be run by the script owner, from the ' +
        'Apps Script editor or an owner-installed trigger.');
    }
    _SUITE_CALLER_OK = true;
  }
  // F82: WHERE, for a test or helper with no runner above it. A labelled entry
  // point (a runner, setup, allowFullSuiteHere, the dev tools) makes its own check.
  if (!label && !_SUITE_RUNNER_) {
    assertNotProdInstance_('A test run on its own (outside runSmokeTests / runAllTests / runSingleTest)');
  }
}

function _test(name, fn) {
  const start = new Date();
  try {
    fn();
    const ms = new Date() - start;
    _TEST_STATE.results.push({ name, status: 'PASS', ms });
    _TEST_STATE.pass++;
    Logger.log(`✓ ${name} (${ms}ms)`);
  } catch (e) {
    const ms = new Date() - start;
    if (e && e._isSkip) {
      // F(cycle-8 M-14): a mid-body skip (fixture/config unavailable) records
      // SKIP, never PASS — 13 sites used to `_assertTrue(true, '…skipped')`,
      // inflating the pass count and hiding fixture rot (worst case: the S1.1
      // ADP-tz tripwire read GREEN exactly when the ADP sheet was unreachable).
      _TEST_STATE.results.push({ name, status: 'SKIP', ms, error: e.message });
      _TEST_STATE.skip++;
      Logger.log(`⊘ ${name} (skipped — ${e.message})`);
      return;
    }
    _TEST_STATE.results.push({ name, status: 'FAIL', ms, error: e.message, stack: e.stack });
    _TEST_STATE.fail++;
    Logger.log(`✗ ${name} (${ms}ms)\n   ${e.message}`);
  }
}

/** F(cycle-8 M-14): abort the current test as SKIPPED (not passed). Use when a
 *  fixture / optional config the test needs is unavailable — a skip is honest
 *  ("didn't verify"), a green PASS is a lie the summary can't distinguish. */
function _skipTest(reason) {
  const e = new Error(reason || 'precondition unavailable');
  e._isSkip = true;
  throw e;
}

function _smokeTest(name, fn) {
  if (_TEST_COUNTING) { _TEST_COUNTING.push(name); return; }
  _test(name, fn);
}

function _integrationTest(name, fn) {
  if (_TEST_COUNTING) { _TEST_COUNTING.push(name); return; }
  if (_SMOKE_ONLY) {
    _TEST_STATE.results.push({ name, status: 'SKIP', ms: 0 });
    _TEST_STATE.skip++;
    Logger.log(`⊘ ${name} (skipped — integration)`);
    return;
  }
  _test(name, fn);
}

function _asUser(email, fn) {
  _assertSuiteCaller_();
  _TEST_OVERRIDE_EMAIL = email;
  invalidateRosterCache_();  // force re-read so EMP.* lookups see fresh data
  try { return fn(); }
  finally {
    _TEST_OVERRIDE_EMAIL = null;
    invalidateRosterCache_();
  }
}

/** Runs `fn` with getCdrSS_ redirected at the test CDR fixture, with the CDR
 *  in-memory caches reset and the CacheService entries for _TEST_CDR_DATE
 *  cleared so a warm cache (from a prior run or the real dashboard) can't leak
 *  stale data into the assertions. */
function _withTestCdr_(fn) {
  _TEST_OVERRIDE_CDR_SS_ID = _TEST_CDR_SS_ID;
  _resetCdrCaches_();
  _clearCdrCacheForDate_(_TEST_CDR_DATE);
  try { return fn(); }
  finally {
    _TEST_OVERRIDE_CDR_SS_ID = null;
    _resetCdrCaches_();
  }
}

/** Runs `fn` with getIntakeSS_ redirected at the test Intake fixture. Resets
 *  the per-execution Offerings cache on entry AND exit so a warm cache can't
 *  leak fixture rows into real reads (or vice versa). */
function _withTestIntake_(fn) {
  _TEST_OVERRIDE_INTAKE_SS_ID = _TEST_INTAKE_SS_ID;
  _intakeOfferingsCache = null;
  try { return fn(); }
  finally {
    _TEST_OVERRIDE_INTAKE_SS_ID = null;
    _intakeOfferingsCache = null;
  }
}

/** M-9 (cycle 10): runs `fn` with getKbSS_ redirected at a dedicated KB
 *  fixture spreadsheet (Script Property TEST_KB_SS_ID — the TEST_CDR_SS_ID
 *  pattern; created lazily via createPinnedSpreadsheet_ so tz/locale match a
 *  production KB store). Before this wrapper, the KB integration tests wrote
 *  to the LIVE KB spreadsheet: every full run bumped KB_AI_GENERATION,
 *  invalidated the live tree cache, appended PERMANENT rows to the
 *  append-only KbRevisions tab, and a swallowed kbDeleteItem failure orphaned
 *  TEST items with no cleanup backstop. The tree cache (KB_CACHE_KEY) is NOT
 *  keyed by store, so it's invalidated on entry AND exit — a warm live tree
 *  must never serve fixture reads, and the fixture tree must never serve
 *  live readers (the _withTestCdr_ cache discipline). */
function _withTestKb_(fn) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('TEST_KB_SS_ID');
  let ok = false;
  if (id) { try { SpreadsheetApp.openById(id); ok = true; } catch (e) { ok = false; } }
  if (!ok) {
    const ss = createPinnedSpreadsheet_('TEST_KB_Fixture');
    id = ss.getId();
    props.setProperty('TEST_KB_SS_ID', id);
  }
  _TEST_OVERRIDE_KB_SS_ID = id;
  invalidateKbCache_();
  try { return fn(); }
  finally {
    _TEST_OVERRIDE_KB_SS_ID = null;
    invalidateKbCache_();
  }
}

/** Runs `fn` with the CN_FEATURE_FLAGS Script Property overridden (the given
 *  keys merged over whatever is currently stored), restoring the prior
 *  property afterwards. Needed because the FEATURE_FLAGS registry defaults
 *  snapshot CONFIG.* at load time — mutating CONFIG at runtime no longer
 *  affects getFlag_ reads (the pre-flag-migration test idiom). */
function _withFeatureFlags_(overrides, fn) {
  const props = PropertiesService.getScriptProperties();
  const saved = _stashProp_('CN_FEATURE_FLAGS');
  let base = {};
  if (saved) { try { base = JSON.parse(saved) || {}; } catch (e) { base = {}; } }
  props.setProperty('CN_FEATURE_FLAGS', JSON.stringify(Object.assign({}, base, overrides)));
  try { return fn(); }
  finally { _unstashProp_('CN_FEATURE_FLAGS'); }
}

// ── A live Script Property a test overwrites is STASHED first (cycle 26 F73) ──
// A test that rewrites a deployment setting — the feature flags, the admin
// list, the archive window — kept the real value in a LOCAL variable and put
// it back in a `finally`. An execution the platform kills (a full run is
// minutes long) never reaches that `finally`, and the value was then nowhere:
// every admin toggle back at its default, ADMIN_EMAILS holding one test
// address, the archive window at 30 days. g132's by-key backstop cannot help —
// it can strip a test address out of a list, but it cannot know what a
// replaced VALUE used to be.
//
// So the original is written to a second property BEFORE the first change,
// and removed only once it has been put back. setupTestEnvironment and
// cleanupTestData restore whatever a killed run left stashed. A stash that is
// already there IS the original: a re-run must never stash a test's value
// over it.
const TEST_STASH_VALUE_PREFIX = 'TEST_STASH_VALUE_';     // the property held this value
const TEST_STASH_ABSENT_PREFIX = 'TEST_STASH_ABSENT_';   // the property did not exist
const TEST_STASH_AT_PREFIX = 'TEST_STASH_AT_';           // when it was stashed (ms) — FX1
// FX1 (cycle 26): a restore puts back the value from BEFORE the run. If the
// run was killed and a person then changed that setting by hand, the restore
// replaces their change too — it cannot tell their edit from a test's. So the
// stash is dated, and a restore that replaces a DIFFERENT value says how old
// the stash was and writes the value it replaced to the log, where the owner
// can read it back. Past this age it also says so in capitals.
const TEST_STASH_OLD_MS = 2 * 3600000;

/** PURE over a properties object — { found, value } for `key`'s stash; value
 *  is null when the property did not exist before the suite touched it. */
function _stashRead_(props, key) {
  if (props.getProperty(TEST_STASH_ABSENT_PREFIX + key) !== null) return { found: true, value: null };
  const v = props.getProperty(TEST_STASH_VALUE_PREFIX + key);
  return v === null ? { found: false, value: null } : { found: true, value: v };
}
/** Stash `key` (once) and return the value it had before the suite touched it
 *  — the drop-in for `props.getProperty(key)` at the top of a test. */
function _stashProp_(key) {
  const props = PropertiesService.getScriptProperties();
  const kept = _stashRead_(props, key);
  if (kept.found) return kept.value;
  const cur = props.getProperty(key);
  if (cur === null) props.setProperty(TEST_STASH_ABSENT_PREFIX + key, '1');
  else props.setProperty(TEST_STASH_VALUE_PREFIX + key, cur);
  props.setProperty(TEST_STASH_AT_PREFIX + key, String(Date.now()));
  return cur;
}
/** PURE (Node-pinned) — FX1: one line for a property the backstop restored.
 *  `replaced` is what the property held when the backstop ran, `original`
 *  what it was restored to (null = absent). The replaced value is printed
 *  only when it DIFFERED: that is the one case where something is lost. */
function _stashRestoreLine_(key, atMs, nowMs, replaced, original) {
  const at = Number(atMs), age = (isFinite(at) && at > 0 && nowMs >= at) ? nowMs - at : -1;
  const mins = Math.round(age / 60000);
  const when = age < 0 ? 'stashed at an unknown time' : ('stashed ' + (mins < 60 ? mins + ' min' : (Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min')) + ' ago');
  if (replaced === original) return key + ' — ' + when + '; it already held its original value.';
  const old = age < 0 || age > TEST_STASH_OLD_MS;
  const shown = replaced === null ? '(not set)' : JSON.stringify(String(replaced).length > 300 ? String(replaced).slice(0, 300) + '…' : String(replaced));
  return key + ' — ' + when + '; restored to its value from before the run. It REPLACED ' + shown + '.' +
    (old ? ' THIS STASH WAS OLD: if you set ' + key + ' by hand after that run stopped, that value is the one just replaced — set it again.' : '');
}
/** Put `key` back as it was stashed, THEN drop the stash — in that order, so
 *  a kill between the two leaves the stash for the backstop. true when there
 *  was one. NOT re-entrant for one key: an inner stash of a key already
 *  stashed returns the original, and its unstash ends the outer's override. */
function _unstashProp_(key) {
  const props = PropertiesService.getScriptProperties();
  const kept = _stashRead_(props, key);
  if (!kept.found) return false;
  if (kept.value === null) props.deleteProperty(key);
  else props.setProperty(key, kept.value);
  props.deleteProperty(TEST_STASH_VALUE_PREFIX + key);
  props.deleteProperty(TEST_STASH_ABSENT_PREFIX + key);
  props.deleteProperty(TEST_STASH_AT_PREFIX + key);
  return true;
}
/** The backstop: restore every property a killed run left stashed. Returns the
 *  keys it restored. Never throws. */
function _restoreStashedProps_() {
  const restored = [], lines = [];
  try {
    const props = PropertiesService.getScriptProperties();
    const now = Date.now();
    props.getKeys().forEach(function (k) {
      const key = k.indexOf(TEST_STASH_VALUE_PREFIX) === 0 ? k.slice(TEST_STASH_VALUE_PREFIX.length)
        : (k.indexOf(TEST_STASH_ABSENT_PREFIX) === 0 ? k.slice(TEST_STASH_ABSENT_PREFIX.length) : '');
      if (!key || restored.indexOf(key) >= 0) return;
      // FX1: read what is about to be replaced, and when the stash was taken, BEFORE the restore.
      const replaced = props.getProperty(key), at = props.getProperty(TEST_STASH_AT_PREFIX + key), original = _stashRead_(props, key).value;
      if (_unstashProp_(key)) { restored.push(key); lines.push(_stashRestoreLine_(key, at, now, replaced, original)); }
    });
  } catch (e) { Logger.log('_restoreStashedProps_ skipped: ' + e.message); }
  if (restored.length) {
    Logger.log('Restored ' + restored.length + ' Script Propert' + (restored.length === 1 ? 'y' : 'ies') + ' a killed run had left overwritten: ' + restored.join(', '));
    lines.forEach(function (l) { Logger.log('  ' + l); });
  }
  return restored;
}

/** Resets the session-level CDR in-memory caches (name-map + column-validation
 *  flags) so they re-read whichever sheet getCdrSS_ currently points at. */
function _resetCdrCaches_() {
  try {
    _cdrNameMapCache = null;
    _cdrNameMapExpiry = 0;
    _cdrStampMemo = null;   // PF1
    _cdrDateColMemo = {};   // PF1
    _cdrColumnsValidated = false;
    _cdrColumnWarning = null;
    // F6 (cycle 12): the CSR Transfer tab's header check is once-per-session
    // too (cycle-11 L-2 added it with the comment "Once-per-session like
    // _cdrColumnsValidated") but was never added here — so _withTestCdr_ could
    // not reset it, and a fixture's verdict (or the "skipped" null from a
    // fixture with no Transfer tab) leaked into every later read in the same
    // execution, including computeAutomationHealth_'s probe.
    _csrTransferValidated = false;
    _csrTransferWarning = null;
    // H1: the Company Holidays tab memo -- a fixture's (or prod's) list must
    // not leak across the override boundary.
    _cdrHolidaysMemo = null;
    _cdrStandardsMemo = null;   // H2
    _cdrPartialMemo = null;     // Batch PD: a fixture's marks must not leak
    _cdrPartialFailed = false;
  } catch (e) {}
}

/** Removes the CacheService CDR-metrics entries for a date (both the
 *  single-agent India key and the full-roster team key), since
 *  getCdrAgentMetrics_ caches whole results keyed by roster-hash + date. */
function _clearCdrCacheForDate_(date) {
  try {
    const cache = CacheService.getScriptCache();
    // PF1: the keys are built by the production spec — with the current stamp
    // and with none (the five-minute family used when the stamp cannot be read).
    const stamp = cdrDataStamp_();
    const keyFor = function (h) { return [cdrWindowCacheSpec_('dqe', stamp, h, date, date).key, cdrWindowCacheSpec_('dqe', '', h, date, date).key]; };
    let keys = keyFor(cdrRosterHash_([_TEST_INDIA_NAME]));
    const roster = getEmployeeRosterRows_();
    const names = [];
    for (let r = 1; r < roster.length; r++) {
      // F-31 (cycle 20): the roster set must be built through the ONE
      // inclusion predicate (g03/F3), exactly as every production caller of
      // getCdrAgentMetrics_ builds it. This walked every row with a non-empty
      // NAME instead, so one offboarded-but-named row produced a DIFFERENT
      // cdrRosterHash_ and this helper removed a key nothing had written.
      if (!empRosterEmail_(roster[r])) continue;
      const n = String(roster[r][EMP.NAME]).trim();
      if (n) names.push(n);
    }
    keys = keys.concat(keyFor(cdrRosterHash_(names)));
    cache.removeAll(keys);
  } catch (e) {}
}

// ── Assertions ────────────────────────────────────────────────────────────

/**
 * Deep-ish equality via JSON.stringify — with the NaN hole closed (cycle-13
 * follow-on). `JSON.stringify(NaN)` is the string `"null"`, and so is
 * `JSON.stringify(null)`, so `_assertEq(NaN, null)` used to PASS. That made the
 * helper blind to exactly the class cycle-13 A3 was fixing (a NaN sentinel that
 * should have become null), and any future null-vs-NaN test written with it
 * would have been decorative. `_describe_` disambiguates the three values that
 * JSON collapses — NaN, Infinity, -Infinity, and undefined-inside-an-object —
 * before the comparison, so they can never compare equal to null again.
 */
function _describe_(v) {
  // A JSON.stringify REPLACER, deliberately — not a hand-rolled walker. The
  // replacer fires for every value at every depth, so a nested NaN is caught
  // too, while every OTHER value serializes byte-identically to the plain
  // JSON.stringify this helper used before. That matters: ~300 existing editor
  // assertions compare objects through here, and a stricter walker would have
  // changed unrelated semantics (e.g. `{a: undefined}` vs `{}`) in a suite that
  // cannot be run outside the Apps Script editor.
  return JSON.stringify(v, function (k, val) {
    if (typeof val === 'number' && isNaN(val)) return '<<NaN>>';
    if (val === Infinity) return '<<Infinity>>';
    if (val === -Infinity) return '<<-Infinity>>';
    return val;
  });
}
function _assertEq(actual, expected, msg) {
  const a = _describe_(actual);
  const e = _describe_(expected);
  if (a !== e) {
    throw new Error((msg || 'Assertion failed') +
      `\n  expected: ${e}` +
      `\n  actual:   ${a}`);
  }
}

function _assertEqClose(actual, expected, tolerance, msg) {
  tolerance = (tolerance === undefined) ? 0.001 : tolerance;
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error((msg || 'Numbers not close enough') +
      `\n  expected: ${expected} (±${tolerance})` +
      `\n  actual:   ${actual}`);
  }
}

function _assertTrue(cond, msg) {
  if (!cond) throw new Error(msg || 'Expected truthy, got: ' + cond);
}

function _assertFalse(cond, msg) {
  if (cond) throw new Error(msg || 'Expected falsy, got: ' + cond);
}

function _assertNull(v, msg) {
  if (v !== null && v !== undefined) {
    throw new Error((msg || 'Expected null/undefined') + ', got: ' + JSON.stringify(v));
  }
}

function _assertNotNull(v, msg) {
  if (v === null || v === undefined) {
    throw new Error(msg || 'Expected non-null value');
  }
}

function _assertContains(haystack, needle, msg) {
  if (Array.isArray(haystack) ? !haystack.includes(needle) : !String(haystack).includes(needle)) {
    throw new Error((msg || 'Expected to contain') + `: ${needle}\n  in: ${JSON.stringify(haystack)}`);
  }
}

function _assertSuccess(result, msg) {
  if (!result || result.success !== true) {
    throw new Error((msg || 'Expected success=true') + `\n  result: ${JSON.stringify(result)}`);
  }
}

function _assertFailure(result, errSubstring, msg) {
  if (!result || result.success !== false) {
    throw new Error((msg || 'Expected success=false') + `\n  result: ${JSON.stringify(result)}`);
  }
  if (errSubstring && !String(result.error || '').includes(errSubstring)) {
    throw new Error((msg || 'Expected error to contain') +
      `: "${errSubstring}"\n  actual error: "${result.error}"`);
  }
}

function _assertThrows(fn, errSubstring, msg) {
  try { fn(); }
  catch (e) {
    if (errSubstring && !String(e.message || '').includes(errSubstring)) {
      throw new Error((msg || 'Threw wrong error') +
        `\n  expected substring: "${errSubstring}"` +
        `\n  actual: "${e.message}"`);
    }
    return;
  }
  throw new Error(msg || 'Expected function to throw');
}


// ════════════════════════════════════════════════════════════════════════════
//  SETUP / TEARDOWN
// ════════════════════════════════════════════════════════════════════════════

/** Batch S (S3): LOG — never fail on — every deployment setting the suite's
 *  outcome depends on, at the top of the run. The 2026-09-11 post-push run
 *  read 302/312 because ADMIN_EMAILS was narrowed on the deployment and the
 *  suite silently assumed it unset: the first failure was test #97 and the
 *  cause was a Script Property nobody had printed. Everything here is a READ;
 *  a failed read prints itself as unknown. The S4 pin derives the property
 *  set from every `getProperty('…')` literal in this file and requires each
 *  name to appear below, so a new property the suite starts reading is
 *  reported here the day it lands. */
function _suiteEnvCheck_() {
  const lines = [];
  const props = (function () { try { return PropertiesService.getScriptProperties(); } catch (e) { return null; } })();
  const get = function (k) { try { return props ? props.getProperty(k) : null; } catch (e) { return undefined; } };
  const setOrNot = function (k, note) {
    const v = get(k);
    return k + ': ' + (v === undefined ? 'UNREADABLE' : (v === null || String(v).trim() === '') ? 'unset' : 'set') + (note ? ' — ' + note : '');
  };
  // Instance markers (isDevInstance_ needs BOTH; unset INSTANCE_IS_PROD = prod).
  const label = get('INSTANCE_LABEL'), isProd = get('INSTANCE_IS_PROD');
  let inst;
  try { inst = isDevInstance_() ? 'DEV (full suite allowed nightly)' : (isProdInstance_() ? 'PROD (runAllTests REFUSES)' :
    (suiteUnmarkedOverrideLive_() ? 'UNMARKED (treated as prod; the allowFullSuiteHere() override is OPEN)' : 'UNMARKED (treated as prod; runAllTests REFUSES — see allowFullSuiteHere)')); }
  catch (e) { inst = 'unknown'; }
  lines.push('INSTANCE_LABEL: ' + (label ? JSON.stringify(String(label)) : 'unset') + ' · INSTANCE_IS_PROD: ' + (isProd == null || String(isProd).trim() === '' ? 'unset' : JSON.stringify(String(isProd))) + ' → ' + inst);
  // The gates the suite impersonates through.
  const adminRaw = get('ADMIN_EMAILS');
  const adminSplit = _testAdminEmailsSplit_(adminRaw === undefined ? null : adminRaw);
  lines.push('ADMIN_EMAILS: ' + (adminRaw === undefined ? 'UNREADABLE' : (adminRaw === null || !String(adminRaw).trim()) ? 'unset (admin == manager)'
    : adminSplit.real.length + ' real address(es)' + (adminSplit.test.length ? ' + ' + adminSplit.test.length + ' test residue' : '') + ' — narrowed; setup appends the test manager for this run'));
  const mgrRaw = get('MANAGER_EMAILS');
  const mgrList = String(mgrRaw || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
  lines.push('MANAGER_EMAILS: ' + (mgrRaw === undefined ? 'UNREADABLE' : mgrList.length ? mgrList.length + ' address(es)' + (mgrList.indexOf(_TEST_MGR_EMAIL.toLowerCase()) >= 0 ? ' (test manager listed)' : ' (test manager NOT listed — the trigger-gate tests append it per test)') : 'unset — NO manager passes assertManagerCaller_'));
  // Fixture stores (created on first use; a stale id re-provisions).
  ['TEST_CDR_SS_ID', 'TEST_INTAKE_SS_ID', 'TEST_KB_SS_ID', 'TEST_HRDOCS_SS_ID',
   'TEST_FORMS_SS_ID', 'TEST_QA_SS_ID'].forEach(function (k) { lines.push(setOrNot(k, 'fixture; created on first use')); });
  // Properties individual tests save/override/restore — a value left behind by
  // a killed run is visible here rather than as a surprise mid-suite.
  lines.push(setOrNot('CN_FEATURE_FLAGS', 'tests override + restore it'));
  lines.push(setOrNot('CN_EMAIL_TEMPLATES', 'the Q size-guard test saves + restores it'));
  lines.push(setOrNot('TIMESHEET_ARCHIVE_DAYS', 'the archive test sets + restores it'));
  lines.push(setOrNot('WHATSNEW_KB_ID', 'the What\'s-new test sets + restores it'));
  lines.push(setOrNot('PTO_ACCRUAL_RECONCILE', 'auto-managed reconcile stamp; the accrual test saves + restores it'));
  lines.push(setOrNot('OPEN_PUNCH_CHECK', 'auto-managed open-punch scan stamp'));
  // Store resolution the fixtures ride on.
  lines.push(setOrNot('FORMS_SS_ID', 'unset = the ADP sheet (back-compat)'));
  lines.push(setOrNot('KB_SS_ID', 'KB tests run against the TEST_KB fixture'));
  lines.push(setOrNot('HR_DOCS_SS_ID', 'docs/coaching tests run against the TEST_HRDOCS fixture'));
  lines.push(setOrNot('QA_SS_ID', 'the QA gate test needs no store'));
  // The TEST roster rows: present / onboarded / fixture timezone.
  try {
    const rows = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB).getDataRange().getValues();
    const want = {};
    want[_TEST_INDIA_ID] = { email: _TEST_INDIA_EMAIL, tz: 'Asia/Kolkata' };
    want[_TEST_PH_ID]    = { email: _TEST_PH_EMAIL,    tz: 'Asia/Manila' };
    want[_TEST_MGR_ID]   = { email: _TEST_MGR_EMAIL,   tz: 'America/Chicago' };
    Object.keys(want).forEach(function (id) {
      let found = null;
      for (let i = 1; i < rows.length; i++) if (String(rows[i][EMP.ID]).trim() === id) { found = rows[i]; break; }
      if (!found) { lines.push(id + ': absent (setup appends it)'); return; }
      const email = String(found[EMP.EMAIL] || '').trim().toLowerCase();
      const tz = String(found[EMP.TIMEZONE] || '').trim();
      lines.push(id + ': ' + (email === want[id].email.toLowerCase() ? 'onboarded' : email ? 'email DIFFERS (setup restores it)' : 'offboarded (setup re-onboards it)')
        + ', tz ' + (tz === want[id].tz ? 'fixture' : JSON.stringify(tz) + ' (setup restores ' + want[id].tz + ')'));
    });
  } catch (e) { lines.push('TEST roster rows: unreadable — ' + e.message); }
  Logger.log('── Suite environment ──\n  ' + lines.join('\n  '));
}

function setupTestEnvironment() {
  _assertSuiteCaller_('setupTestEnvironment');   // S1 — WHO, before assertNotProdInstance_'s WHERE
  try { _suiteEnvCheck_(); } catch (e) { Logger.log('_suiteEnvCheck_ skipped: ' + e.message); }
  assertNotProdInstance_('setupTestEnvironment');   // blue-green guard (see runAllTests)
  _restoreStashedProps_();   // F73: a killed run's overwritten settings, before anything reads them
  _TEST_DATE_FUTURE = _testWorkdayOnOrAfter_(_TEST_DATE_FUTURE);   // TC-03 — past a company holiday too
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);

  // Ensure column K has a PtoEnabled header so getDataRange() reliably
  // includes column 11 on subsequent reads. Without this, tests that toggle
  // PtoEnabled per row see stale undefined-style reads. Non-destructive:
  // only writes the header if the cell is blank.
  const headerCell = sheet.getRange(1, EMP.PTO_ENABLED + 1);
  if (!String(headerCell.getValue()).trim()) {
    headerCell.setValue('PtoEnabled');
  }

  const rows = sheet.getDataRange().getValues();
  const rowIndexById = {};
  for (let i = 1; i < rows.length; i++) {
    rowIndexById[String(rows[i][EMP.ID]).trim()] = i;
  }
  // Email | EmployeeId | EmployeeName | IndividualSheetId | PayCycle | PayCycleAnchor | IsManager | Timezone | AnnualLeaveBalance | SickLeaveBalance
  const testEmps = [
    [_TEST_INDIA_EMAIL, _TEST_INDIA_ID, 'Test India User',    '', 'Monthly',  '',            'FALSE', 'Asia/Kolkata',    _TEST_INITIAL_ANNUAL, _TEST_INITIAL_SICK],
    [_TEST_PH_EMAIL,    _TEST_PH_ID,    'Test PH User',       '', 'Biweekly', '2026-01-02',  'FALSE', 'Asia/Manila',     _TEST_INITIAL_ANNUAL, _TEST_INITIAL_SICK],
    [_TEST_MGR_EMAIL,   _TEST_MGR_ID,   'Test US Manager',    '', 'Biweekly', '2026-01-02',  'TRUE',  'America/Chicago', _TEST_INITIAL_ANNUAL, _TEST_INITIAL_SICK],
  ];
  let added = 0, restored = 0;
  testEmps.forEach(row => {
    const at = rowIndexById[row[EMP.ID]];
    if (at === undefined) { sheet.appendRow(row); added++; return; }
    // Operator 2026-08-17: the test accounts were OFFBOARDED in the app so
    // they stop rendering beside real agents on team surfaces — which clears
    // ONLY the email while the ID stays reserved (INV-183). The old ID-keyed
    // dedupe here then skipped the append forever, every email-keyed
    // impersonation resolved to null, and 119 integration tests cascaded to
    // "Employee not found." Setup now RE-ONBOARDS its own rows (restore the
    // canonical email when the cell disagrees); cleanupTestData re-offboards
    // at the end of the run, so BETWEEN runs the test accounts stay invisible
    // everywhere the empRosterEmail_ predicate guards.
    if (String(rows[at][EMP.EMAIL]).trim().toLowerCase() !== String(row[EMP.EMAIL]).toLowerCase()) {
      sheet.getRange(at + 1, EMP.EMAIL + 1).setValue(row[EMP.EMAIL]);
      restored++;
    }
    // Operator 2026-09-02: the ALL-CST roster flip ("every agent row →
    // America/Chicago") reached the TEST rows too, and the suite hardcodes
    // the fixture zones (Asia/Kolkata for the India user, Asia/Manila for the
    // PH user) — the IST/PHT fixtures ARE the multi-timezone coverage, kept by
    // design. Five tests failed on the frame mismatch. Setup now restores the
    // fixture TIMEZONE the same way it restores the email: the roster cache is
    // invalidated below, so the very next lookup sees it.
    if (String(rows[at][EMP.TIMEZONE] || '').trim() !== String(row[EMP.TIMEZONE])) {
      sheet.getRange(at + 1, EMP.TIMEZONE + 1).setValue(row[EMP.TIMEZONE]);
      restored++;
    }
  });

  // Provision a test call-notes Sheet for the India test employee. Creates
  // a new spreadsheet on first run; reuses the existing one on subsequent
  // runs by reading the ID already stored in column L.
  const empRows = sheet.getDataRange().getValues();
  for (let i = 1; i < empRows.length; i++) {
    if (String(empRows[i][EMP.ID]).trim() === _TEST_INDIA_ID) {
      // F14: same predicate the app uses, so a whitespace-only cell provisions
      // a fixture instead of being treated as an existing enrollment.
      const existingCnId = cnEnrolledSheetId_(empRows[i]);
      if (existingCnId) {
        _TEST_CN_SS_ID = existingCnId;
      } else {
        const cnSs = SpreadsheetApp.create('TEST_CallNotes_' + _TEST_INDIA_ID);
        _TEST_CN_SS_ID = cnSs.getId();
        sheet.getRange(i + 1, EMP.CALL_NOTES_SHEET_ID + 1).setValue(_TEST_CN_SS_ID);
      }
      break;
    }
  }
  // Pin the test Sheet's timezone AND locale to the ADP sheet's (both create
  // and reuse paths). DateLocal strings are coerced to Dates in the CN sheet's
  // tz but recovered by normalizeDate_ in the ADP tz — a mismatched fixture tz
  // shifts every date-filtered read by a day (count/coverage/getMyCallNotes/
  // digests all silently return nothing). Cycle-9 L-36: the LOCALE pin joins
  // the tz pin — production per-rep sheets go through createPinnedSpreadsheet_
  // (tz+locale, INV-141), while the bare SpreadsheetApp.create above inherits
  // the DEPLOYER's locale; a coercing locale would make the fixture exercise
  // the ISO-T coercion paths differently than a production sheet (the
  // formTokenCellMs_/cnTimestampString_ class), masking or faking failures.
  if (_TEST_CN_SS_ID) {
    try {
      const adpSsHandle = getAdpSS_();
      const adpTz = adpSsHandle.getSpreadsheetTimeZone();
      const adpLocale = adpSsHandle.getSpreadsheetLocale();
      const cnSsHandle = SpreadsheetApp.openById(_TEST_CN_SS_ID);
      if (cnSsHandle.getSpreadsheetTimeZone() !== adpTz) {
        cnSsHandle.setSpreadsheetTimeZone(adpTz);
        Logger.log('  CN fixture tz aligned to ADP tz: ' + adpTz);
      }
      if (adpLocale && cnSsHandle.getSpreadsheetLocale() !== adpLocale) {
        cnSsHandle.setSpreadsheetLocale(adpLocale);
        Logger.log('  CN fixture locale aligned to ADP locale: ' + adpLocale);
      }
    } catch (e) { Logger.log('  CN fixture tz/locale align skipped: ' + e.message); }
  }

  // Provision the CDR fixture (best-effort — a hiccup here shouldn't block the
  // rest of the suite; the CDR tests guard on _TEST_CDR_SS_ID).
  try { _setupTestCdrFixture_(); }
  catch (e) { Logger.log('  CDR fixture setup skipped: ' + e.message); }

  // Provision the Intake fixture (same best-effort posture; the intake
  // endpoint tests guard on _TEST_INTAKE_SS_ID).
  try { _setupTestIntakeFixture_(); }
  catch (e) { Logger.log('  Intake fixture setup skipped: ' + e.message); }

  // Operator 2026-09-04: two overlapping runAllTests executions raced in
  // test_adminEmails_subsetOfManagersEnforced — the second run captured the
  // first run's TEMPORARY test address as "previous value" and its finally
  // "restored" ADMIN_EMAILS to do-not-send-india@example.invalid. The suite
  // assumed ADMIN_EMAILS is UNSET (admin == manager), so every admin-gated
  // endpoint then rejected the TEST manager and ten tests failed on
  // "Admin access required." — and each later run's adminEmails test put the
  // residue straight back. Setup deletes a property that holds ONLY test
  // addresses (residue of an overlapping or killed run).
  //
  // Operator 2026-09-11 (post-push run, 302/312): the SAME ten failures with a
  // REAL address in ADMIN_EMAILS — the operator had narrowed the Admin tier to
  // themselves, exactly as the ADMIN_EMAILS operator entry invites, and the
  // self-heal above correctly refused to touch a real address. The suite
  // cannot pass on a deployment whose admin tier is narrowed unless its own
  // manager is IN the list, so setup now APPENDS _TEST_MGR_EMAIL to a real
  // list for the run's duration and cleanupTestData strips it back out — the
  // re-onboard/re-offboard symmetry the roster rows already have (INV-21).
  // A real address is never removed here; an unset property stays unset
  // (admin == manager, so the test manager is already an admin).
  try {
    const adminProps = PropertiesService.getScriptProperties();
    const adminRaw = adminProps.getProperty('ADMIN_EMAILS');
    const adminSplit = _testAdminEmailsSplit_(adminRaw);
    if (adminRaw !== null && adminRaw !== undefined) {
      if (!adminSplit.real.length) {
        adminProps.deleteProperty('ADMIN_EMAILS');
        Logger.log('setupTestEnvironment: ADMIN_EMAILS held only test addresses (' + adminRaw + ') — deleted (residue of an overlapping run).');
      } else if (adminSplit.real.map(x => x.toLowerCase()).indexOf(_TEST_MGR_EMAIL.toLowerCase()) < 0) {
        adminProps.setProperty('ADMIN_EMAILS', adminSplit.real.concat([_TEST_MGR_EMAIL]).join(','));
        Logger.log('setupTestEnvironment: ADMIN_EMAILS is narrowed (' + adminSplit.real.length + ' real address(es)) — test manager appended for this run; cleanupTestData removes it.');
      }
    }
  } catch (e) { Logger.log('setupTestEnvironment: ADMIN_EMAILS residue check skipped: ' + e.message); }
  invalidateRosterCache_();
  Logger.log(`setupTestEnvironment: ${added} test employee row(s) added, ${restored} re-onboarded (email restored).`);
  if (_TEST_CN_SS_ID) Logger.log('  Call-notes test Sheet ID: ' + _TEST_CN_SS_ID);
  if (_TEST_CDR_SS_ID) Logger.log('  CDR fixture Sheet ID: ' + _TEST_CDR_SS_ID);
}

/** Creates (or reuses, via Script Property TEST_CDR_SS_ID) a fixture
 *  spreadsheet with a deterministic "DQE Historical Data" sheet for the
 *  Metrics integration tests. Rows are rebuilt on every setup so the data is
 *  idempotent (cache hits return identical values). All cells are written as
 *  plain text to avoid Sheets' date/duration coercion. */
function _setupTestCdrFixture_() {
  const props = PropertiesService.getScriptProperties();
  const existing = props.getProperty('TEST_CDR_SS_ID');
  let ss = null;
  if (existing) { try { ss = SpreadsheetApp.openById(existing); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('TEST_CDR_Fixture');
    props.setProperty('TEST_CDR_SS_ID', ss.getId());
  }
  _TEST_CDR_SS_ID = ss.getId();

  let sheet = ss.getSheetByName('DQE Historical Data');
  if (!sheet) sheet = ss.insertSheet('DQE Historical Data');
  sheet.clear();
  if (sheet.getMaxColumns() < 34) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 34 - sheet.getMaxColumns());
  }

  const mkRow = function (agent, uniq, rung, missed, ans, ttt, att) {
    const r = new Array(34).fill('');
    r[CDR.DATE - 1]           = _TEST_CDR_DATE;
    r[CDR.AGENT - 1]          = agent;
    r[CDR.TOTAL_UNIQUE - 1]   = uniq;
    r[CDR.TOTAL_RUNG - 1]     = rung;
    r[CDR.TOTAL_MISSED - 1]   = missed;
    r[CDR.TOTAL_ANSWERED - 1] = ans;
    // F9 / INV-64: store the raw seconds here; the override loop below rewrites
    // these two columns as TIME VALUES so getValues() returns a Date (the
    // phantom-offset path INV-64 guards) while getDisplayValues() returns
    // H:MM:SS.
    r[CDR.TTT - 1]            = ttt;
    r[CDR.ATT - 1]            = att;
    return r;
  };
  const header = new Array(34).fill('');
  header[CDR.DATE - 1] = 'Date'; header[CDR.AGENT - 1] = 'Agent';
  header[CDR.TOTAL_UNIQUE - 1] = 'Unique'; header[CDR.TOTAL_RUNG - 1] = 'Rung';
  header[CDR.TOTAL_MISSED - 1] = 'Missed'; header[CDR.TOTAL_ANSWERED - 1] = 'Answered';
  header[CDR.TTT - 1] = 'TTT'; header[CDR.ATT - 1] = 'ATT';
  const rows = [
    header,
    mkRow(_TEST_INDIA_NAME, 10, 10, 2, 8, 300, 150),
    mkRow(_TEST_PH_NAME,     5,  5, 0, 5, 100,  50),
    mkRow('A_Q_Sales',      99, 99, 0, 99,  0,   0),  // queue sentinel — must be excluded
  ];
  const range = sheet.getRange(1, 1, rows.length, 34);
  range.setNumberFormat('@');   // plain text — keeps date / agent / counts literal
  range.setValues(rows);
  // F9 / INV-64: re-write the duration columns (TTT col I, ATT col J) as real
  // TIME VALUES — a numeric fraction-of-a-day written under a time-of-day
  // number format makes getValues() return a Date (the phantom-offset path
  // INV-64 guards against) while getDisplayValues() returns the H:MM:SS string.
  // A numeric value (not a string) GUARANTEES the coercion across locales/
  // editors. With the prior plain-text fixture, getValues()==getDisplayValues()
  // and a getValues() regression on these columns went uncaught. Skip the header.
  for (let rr = 2; rr <= rows.length; rr++) {
    const tttSec = Number(rows[rr - 1][CDR.TTT - 1]) || 0;
    const attSec = Number(rows[rr - 1][CDR.ATT - 1]) || 0;
    sheet.getRange(rr, CDR.TTT).setNumberFormat('h:mm:ss').setValue(tttSec / 86400);
    sheet.getRange(rr, CDR.ATT).setNumberFormat('h:mm:ss').setValue(attSec / 86400);
  }

  // T4 #6 — CSR Transfer Historical Data fixture (the separate transfers tab).
  // Date is written M/D/YYYY and Transfer % as a "%" string — exactly the real
  // sheet's shapes — to exercise cdrRowDateIso_ + metricsParsePercent_ in the
  // getCsrTransferPerRepDaily_ integration test. Plain text avoids coercion.
  let tsheet = ss.getSheetByName(CSR_TRANSFER_TAB);
  if (!tsheet) tsheet = ss.insertSheet(CSR_TRANSFER_TAB);
  tsheet.clear();
  if (tsheet.getMaxColumns() < CSR_TRANSFER_NUM_COLS) {
    tsheet.insertColumnsAfter(tsheet.getMaxColumns(), CSR_TRANSFER_NUM_COLS - tsheet.getMaxColumns());
  }
  const mdyyyy = _TEST_CDR_DATE.replace(/^(\d{4})-(\d{2})-(\d{2})$/, function (m, y, mo, d) {
    return parseInt(mo, 10) + '/' + parseInt(d, 10) + '/' + y;   // 2026-05-15 -> 5/15/2026
  });
  // PHASE 1 — the fixture now carries a per-queue H:R block. Before this it had
  // NONE, so nothing could catch a queue-aggregation bug. `queues` is
  // {queueName: count} keyed by the header names below; the counts deliberately
  // sum to LESS than `transferred` so the queueTotal/queueUnattributed
  // transparency contract is actually exercised (a real sheet routes some
  // transfers to destinations with no A_Q_ column).
  const _TQ_HEADERS = ['A_Q_Sales', 'A_Q_Billing', 'A_Q_Spanish'];
  const mkTRow = function (name, pctStr, totalCalls, transferred, queues) {
    const r = new Array(CSR_TRANSFER_NUM_COLS).fill('');
    r[CSRT.DATE] = mdyyyy; r[CSRT.NAME] = name; r[CSRT.TRANSFER_PCT] = pctStr;
    r[CSRT.TOTAL_CALLS] = totalCalls; r[CSRT.TRANSFERRED] = transferred;
    if (queues) {
      _TQ_HEADERS.forEach(function (qn, k) {
        if (queues[qn] != null) r[CSRT_QUEUE_COL_FIRST + k] = queues[qn];
      });
    }
    return r;
  };
  const theader = new Array(CSR_TRANSFER_NUM_COLS).fill('');
  theader[CSRT.DATE] = 'Date'; theader[CSRT.NAME] = 'CSR Rep Name';
  theader[CSRT.TRANSFER_PCT] = 'Transfer %'; theader[CSRT.TOTAL_CALLS] = 'Total Calls';
  theader[CSRT.TRANSFERRED] = 'Total Calls Transferred';
  _TQ_HEADERS.forEach(function (qn, k) { theader[CSRT_QUEUE_COL_FIRST + k] = qn; });
  const trows = [
    theader,
    // 6 + 3 = 9 of India's 14 transfers are queue-attributed (5 unattributed).
    mkTRow(_TEST_INDIA_NAME, '29.79%', 47, 14, { 'A_Q_Sales': 6, 'A_Q_Billing': 3 }),
    // 2 of PH's 2 are attributed, and A_Q_Billing is blank rather than 0 —
    // both "empty cell" and "zero" must be skipped, not counted as a queue.
    mkTRow(_TEST_PH_NAME,    '10.00%', 20, 2,  { 'A_Q_Spanish': 2, 'A_Q_Sales': 0 }),
  ];
  const trange = tsheet.getRange(1, 1, trows.length, CSR_TRANSFER_NUM_COLS);
  trange.setNumberFormat('@');
  trange.setValues(trows);

  SpreadsheetApp.flush();
}

/** Creates (or reuses, via Script Property TEST_INTAKE_SS_ID) a fixture
 *  spreadsheet with a deterministic Offerings tab (the A2:F column contract,
 *  INV-112) for the intake endpoint integration tests. Rows are rebuilt on
 *  every setup so the data is idempotent. Submission tabs auto-provision in
 *  the fixture on first use via getIntakeSubmissionSheet_. */
function _setupTestIntakeFixture_() {
  const props = PropertiesService.getScriptProperties();
  const existing = props.getProperty('TEST_INTAKE_SS_ID');
  let ss = null;
  if (existing) { try { ss = SpreadsheetApp.openById(existing); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('TEST_Intake_Fixture');
    props.setProperty('TEST_INTAKE_SS_ID', ss.getId());
  }
  _TEST_INTAKE_SS_ID = ss.getId();
  let sheet = ss.getSheetByName(CONFIG.INTAKE.OFFERINGS_TAB);
  if (!sheet) sheet = ss.insertSheet(CONFIG.INTAKE.OFFERINGS_TAB);
  sheet.clear();
  sheet.getRange(1, 1, 3, 6).setValues([
    ['Features', 'HCPCS', 'WeightCap', 'SeatType', 'PdfLink', 'ImageUrl'],
    ['Standard captain chair', 'K0823', '300', 'c', 'https://example.invalid/k0823.pdf', 'https://example.invalid/k0823.jpg'],
    ['Group 3 solid seat',     'K0861', '300', 's', 'https://example.invalid/k0861.pdf', 'https://example.invalid/k0861.jpg'],
  ]);
  SpreadsheetApp.flush();
}

function cleanupTestData() {
  _assertSuiteCaller_('cleanupTestData');
  // F82 (Cycle 28): run on its own it deletes rows from the live tabs and puts
  // stashed settings back — the full suite's own guard, unless a runner that
  // already checked is calling it.
  if (!_SUITE_RUNNER_) assertNotProdInstance_('cleanupTestData');
  // F73: FIRST — the stash holds the real values; the by-key backstops below
  // then strip test addresses out of what was put back.
  _restoreStashedProps_();
  const ss = getAdpSS_();

  // Timesheet (headers in rows 1-2, data from row 3)
  _cleanupRowsByPrefix(ss.getSheetByName(CONFIG.ADP_TAB), 'TEST_', ADP.EMP_ID, 3);
  // TimeOffRequests (header row 1, data from row 2)
  _cleanupRowsByPrefix(ss.getSheetByName(CONFIG.TIMEOFF_TAB), 'TEST_', TO.EMP_ID, 2);
  // PunchAdjustRequests (#4a — EmpId in column index 1)
  _cleanupRowsByPrefix(ss.getSheetByName(CONFIG.PUNCH_ADJUST_TAB), 'TEST_', PAR.EMP_ID, 2);
  // AuditLog (header row 1, data from row 2). EmployeeId in column index 1.
  _cleanupRowsByPrefix(ss.getSheetByName(CONFIG.AUDIT_TAB), 'TEST_', 1, 2);

  // Cycle-11 M-2 — the public-form tests' witness rows: submitFormByToken
  // writes FormSubmissionReceived with the synthetic actor 'EXTERNAL'
  // (INV-113 — a public endpoint has no employee identity), which the
  // TEST_-prefix sweep above can never match, so every full run used to
  // permanently append a test-token witness row that surfaced in the
  // manager compliance panel. The test recipient domain 'example.invalid'
  // (a reserved TLD — impossible for a real recipient) is the sweep key.
  try {
    _deleteRowsWhereLocked_(ss.getSheetByName(CONFIG.AUDIT_TAB), 2, function (r) {
      return String(r[AUDIT.ACTION]) === 'FormSubmissionReceived'
        && String(r[AUDIT.NOTES]).indexOf('example.invalid') >= 0;
    });
  } catch (e) { Logger.log('cleanupTestData: form-witness sweep skipped: ' + e.message); }
  // M-2 hard-kill backstop for the LIVE forms store: FormTokens /
  // FormSubmissions rows whose per-test finally never ran (Apps Script's
  // 6-min kill skips finally). Matched by the same reserved test domain.
  // getSheetByName (never getOrCreate*) so a bare environment isn't
  // provisioned as a side effect of cleanup.
  try {
    const formsSs = getFormsSS_();
    const orphanTokens = {};
    _deleteRowsWhereLocked_(formsSs.getSheetByName(CONFIG.FORM_TOKENS_TAB), 2, function (r) {
      if (String(r[FT.RECIPIENT_EMAIL]).toLowerCase().indexOf('@example.invalid') < 0) return false;
      orphanTokens[String(r[FT.TOKEN])] = true;
      return true;
    });
    _deleteRowsWhereLocked_(formsSs.getSheetByName(CONFIG.FORM_SUBMISSIONS_TAB), 2, function (r) {
      return !!orphanTokens[String(r[FS.TOKEN])]
        || String(r[FS.RECIPIENT_EMAIL]).toLowerCase().indexOf('@example.invalid') >= 0;
    });
  } catch (e) { Logger.log('cleanupTestData: forms-store backstop skipped: ' + e.message); }
  // Pilot round 2 — ScheduledCalls (same forms store): rows are keyed by
  // EmpId, so the standard TEST_-prefix sweep applies. getSheetByName only
  // (never getOrCreate*) so a bare environment isn't provisioned by cleanup.
  try {
    _cleanupRowsByPrefix(getFormsSS_().getSheetByName(SCHED_CALLS_TAB), 'TEST_', SC.EMP_ID, 2);
  } catch (e) { Logger.log('cleanupTestData: scheduled-calls sweep skipped: ' + e.message); }

  // Reset test employee balances back to defaults
  const empSheet = ss.getSheetByName(CONFIG.EMPLOYEE_TAB);
  const empRows = empSheet.getDataRange().getValues();
  for (let i = 1; i < empRows.length; i++) {
    const id = String(empRows[i][EMP.ID]).trim();
    if (id.startsWith('TEST_')) {
      empSheet.getRange(i + 1, EMP.ANNUAL_LEAVE + 1).setValue(_TEST_INITIAL_ANNUAL);
      empSheet.getRange(i + 1, EMP.SICK_LEAVE + 1).setValue(_TEST_INITIAL_SICK);
    }
  }
  // Clear the test call-notes Sheet's Notes tab (if provisioned). Best-effort
  // by design — this runs at the END of a run, so a throw here would fail a
  // run whose tests all passed. It does REPORT leftovers though: rows
  // surviving this sweep are what the next run's fixture inherits, and a
  // silent skip is how a stale tab reaches an unrelated count assertion.
  if (_TEST_CN_SS_ID) {
    try {
      const cnSs = SpreadsheetApp.openById(_TEST_CN_SS_ID);
      const notesTab = cnSs.getSheetByName(CONFIG.CALL_NOTES.NOTES_TAB);
      if (notesTab && notesTab.getLastRow() > 1) {
        // clearContent, not deleteRows — see _clearTestCallNotes for why
        // (frozen row 1 + a grid shrunk by past deletes = a refused delete).
        notesTab.getRange(2, 1, notesTab.getLastRow() - 1, notesTab.getMaxColumns()).clearContent();
        SpreadsheetApp.flush();
        const left = notesTab.getLastRow() - 1;
        if (left > 0) {
          Logger.log('cleanupTestData: WARNING — ' + left + ' note row(s) survived the sweep in '
            + _TEST_CN_SS_ID + '; the next run starts dirty.');
        }
      }
    } catch (e) { Logger.log('cleanupTestData: CN sheet cleanup FAILED (next run starts dirty): ' + e.message); }
  }

  // Training tabs (KB spreadsheet) — drop TEST_-employee rows left by an
  // aborted test_training_assignCompleteFlow run (its finally normally cleans
  // by itemId; this is the belt-and-suspenders sweep). Best-effort: the KB
  // spreadsheet may not be configured in a bare test environment.
  try {
    const kbSs = getKbSS_();
    _cleanupRowsByPrefix(kbSs.getSheetByName(TRAIN_ASSIGN_TAB), 'TEST_', TA.EMP_ID, 2);
    _cleanupRowsByPrefix(kbSs.getSheetByName(TRAIN_COMPLETE_TAB), 'TEST_', TCMP.EMP_ID, 2);
    _cleanupRowsByPrefix(kbSs.getSheetByName(TRAIN_ATTEMPT_TAB), 'TEST_', TQA.EMP_ID, 2);
    // M-9 (cycle 10) — backstop sweep for KB content orphans. The KB tests
    // now run against the fixture (_withTestKb_), but earlier runs left
    // orphaned TEST_-titled items (a swallowed kbDeleteItem failure had no
    // backstop) and their permanent KbRevisions rows in the LIVE store.
    // TEST_-prefixed titles are the established cleanup key (INV-21 spirit).
    _cleanupRowsByPrefix(kbSs.getSheetByName(CONFIG.KB.TAB), 'TEST_', KB.TITLE, 2);
    _cleanupRowsByPrefix(kbSs.getSheetByName(KB_REVISIONS_TAB), 'TEST_', KBREV.TITLE, 2);
    // Cycle-11 M-3 — the Quizzes tab was the one training tab with NO backstop:
    // an orphaned TEST_-titled quiz rendered in the real manager quiz list and
    // the assignment picker permanently. (The quiz flow now runs against the
    // fixture, so this sweeps pre-fix orphans + any future live-store residue.)
    _cleanupRowsByPrefix(kbSs.getSheetByName(TRAIN_QUIZ_TAB), 'TEST_', TQ.TITLE, 2);
    // Pilot round 3 #6 — KbComments backstop (the flow runs against the
    // fixture; this sweeps any live-store residue by the TEST_ emp id).
    _cleanupRowsByPrefix(kbSs.getSheetByName(KB_COMMENTS_TAB), 'TEST_', KBC.EMP_ID, 2);
  } catch (e) { Logger.log('cleanupTestData: training tabs cleanup skipped: ' + e.message); }
  // M-9 — same sweep inside the KB FIXTURE (if provisioned), so repeated runs
  // don't accumulate residue from aborted tests there either.
  try {
    const kbFixtureId = PropertiesService.getScriptProperties().getProperty('TEST_KB_SS_ID');
    if (kbFixtureId) {
      const fx = SpreadsheetApp.openById(kbFixtureId);
      _cleanupRowsByPrefix(fx.getSheetByName(CONFIG.KB.TAB), 'TEST_', KB.TITLE, 2);
      _cleanupRowsByPrefix(fx.getSheetByName(KB_REVISIONS_TAB), 'TEST_', KBREV.TITLE, 2);
      _cleanupRowsByPrefix(fx.getSheetByName(TRAIN_ASSIGN_TAB), 'TEST_', TA.EMP_ID, 2);
      _cleanupRowsByPrefix(fx.getSheetByName(TRAIN_COMPLETE_TAB), 'TEST_', TCMP.EMP_ID, 2);
      // Cycle-11 M-3: the quiz flow lives in the fixture now — sweep its
      // Quizzes + QuizAttempts residue too (the F-7 gap).
      _cleanupRowsByPrefix(fx.getSheetByName(TRAIN_QUIZ_TAB), 'TEST_', TQ.TITLE, 2);
      _cleanupRowsByPrefix(fx.getSheetByName(TRAIN_ATTEMPT_TAB), 'TEST_', TQA.EMP_ID, 2);
      // Pilot round 3 #6 — the comments flow lives in the fixture too.
      _cleanupRowsByPrefix(fx.getSheetByName(KB_COMMENTS_TAB), 'TEST_', KBC.EMP_ID, 2);
    }
  } catch (e) { Logger.log('cleanupTestData: KB fixture cleanup skipped: ' + e.message); }
  // Employee Docs fixture (T3) — sweep TEST_-employee rows if the fixture exists.
  try {
    const hrId = PropertiesService.getScriptProperties().getProperty('TEST_HRDOCS_SS_ID');
    if (hrId) {
      const hrSs = SpreadsheetApp.openById(hrId);
      _cleanupRowsByPrefix(hrSs.getSheetByName(EMPDOC_TAB), 'TEST_', ED.EMP_ID, 2);
      _cleanupRowsByPrefix(hrSs.getSheetByName(EMPDOC_SIG_TAB), 'TEST_', EDS.EMP_ID, 2);
      // M-9 (cycle 10) — the fixture's Coaching + EmpDocTemplates tabs were
      // outside the sweep (per-test finally only; an aborted run orphaned rows).
      _cleanupRowsByPrefix(hrSs.getSheetByName(COACH_TAB), 'TEST_', CO.EMP_ID, 2);
      _cleanupRowsByPrefix(hrSs.getSheetByName(COACH_MEET_TAB), 'TEST_', CMT.EMP_ID, 2);   // Batch F
      _cleanupRowsByPrefix(hrSs.getSheetByName(EMPDOC_TPL_TAB), 'TEST_', EDT.NAME, 2);
    }
  } catch (e) { Logger.log('cleanupTestData: empdocs cleanup skipped: ' + e.message); }

  // Operator 2026-08-17: real agents use the app now, and an ENROLLED TEST_
  // account renders beside them on every team surface (dashboard team card,
  // teammate status, coverage) — the reason the operator offboarded them by
  // hand. Cleanup therefore leaves the suite's own roster rows OFFBOARDED
  // (email cleared; ID, name, balances, and the column-L fixture-sheet id all
  // KEPT — the app's own offboarding convention, INV-183), and
  // setupTestEnvironment restores the emails at the start of the next run.
  // Between runs the test accounts are invisible everywhere the
  // empRosterEmail_ predicate guards; during a run they exist for ~6 minutes.
  try {
    let offboarded = 0;
    for (let i = 1; i < empRows.length; i++) {
      if (String(empRows[i][EMP.ID]).trim().indexOf('TEST_') !== 0) continue;
      if (String(empRows[i][EMP.EMAIL]).trim()) {
        empSheet.getRange(i + 1, EMP.EMAIL + 1).setValue('');
        offboarded++;
      }
    }
    if (offboarded) Logger.log('cleanupTestData: ' + offboarded + ' test account(s) re-offboarded (emails cleared).');
  } catch (e) { Logger.log('cleanupTestData: test-account offboard skipped: ' + e.message); }

  // The admin-tier twin of the re-offboard (operator 2026-09-11): setup may
  // have APPENDED the test manager to a narrowed ADMIN_EMAILS so the admin
  // endpoints accept it during the run. Strip every test address back out —
  // and ONLY test addresses; the operator's real list is never touched — so a
  // non-routable @example.invalid identity never holds admin between runs. A
  // list that is empty after the strip is deleted (unset ⇒ admin == manager,
  // the state the suite has always assumed).
  try {
    const adminProps = PropertiesService.getScriptProperties();
    const adminRaw = adminProps.getProperty('ADMIN_EMAILS');
    if (adminRaw !== null && adminRaw !== undefined) {
      const adminSplit = _testAdminEmailsSplit_(adminRaw);
      if (adminSplit.test.length) {
        if (adminSplit.real.length) adminProps.setProperty('ADMIN_EMAILS', adminSplit.real.join(','));
        else adminProps.deleteProperty('ADMIN_EMAILS');
        Logger.log('cleanupTestData: ' + adminSplit.test.length + ' test address(es) removed from ADMIN_EMAILS' + (adminSplit.real.length ? ' (real list kept).' : ' (property deleted — nothing real remained).'));
      }
    }
  } catch (e) { Logger.log('cleanupTestData: ADMIN_EMAILS strip skipped: ' + e.message); }

  // F-21 (2026-09-18): the MANAGER_EMAILS twin. Five trigger-gate tests APPEND
  // _TEST_MGR_EMAIL to MANAGER_EMAILS for their run and restore it in
  // `finally` — a run killed by the 6-minute limit between the append and the
  // restore left a non-routable @example.invalid address holding the
  // assertManagerCaller_ gate until someone noticed. Same predicate, same
  // rule: strip every test address, never a real one; an empty list is
  // deleted (unset ⇒ nobody passes the gate, which is at least honest).
  try {
    const mgrProps = PropertiesService.getScriptProperties();
    const mgrRaw = mgrProps.getProperty('MANAGER_EMAILS');
    if (mgrRaw !== null && mgrRaw !== undefined) {
      const mgrSplit = _testAdminEmailsSplit_(mgrRaw);
      if (mgrSplit.test.length) {
        if (mgrSplit.real.length) mgrProps.setProperty('MANAGER_EMAILS', mgrSplit.real.join(','));
        else mgrProps.deleteProperty('MANAGER_EMAILS');
        Logger.log('cleanupTestData: ' + mgrSplit.test.length + ' test address(es) removed from MANAGER_EMAILS' + (mgrSplit.real.length ? ' (real list kept).' : ' (property deleted — nothing real remained).'));
      }
    }
  } catch (e) { Logger.log('cleanupTestData: MANAGER_EMAILS strip skipped: ' + e.message); }

  // F17 (cycle 25): the accrual ledger's side copy for a TEST_ rep — a by-key
  // backstop for a killed run (g132): its PtoAccrualLedger rows, and any legacy
  // per-rep key from before the Script Property consolidation.
  try {
    _deleteRowsWhereLocked_(getAdpSS_().getSheetByName(PTO_ACCRUAL_LEDGER_TAB), 2, function (r) {
      return String(r[0] || '').trim().indexOf('TEST_') === 0;
    });
    const ledProps = PropertiesService.getScriptProperties();
    ledProps.getKeys().forEach(function (k) {
      if (k.indexOf(PTO_ACCRUAL_LEDGER_PREFIX + 'TEST_') === 0) ledProps.deleteProperty(k);
    });
    // Batch G: the presence test's pings for a TEST_ rep are condensed into
    // ActivitySummary each night — kept indefinitely — so the sweep reaches
    // both tiers (EmpId is column B in each).
    _deleteRowsWhereLocked_(getAdpSS_().getSheetByName(ACTIVITY_SUMMARY_TAB), 2, function (r) {
      return String(r[1] || '').trim().indexOf('TEST_') === 0;
    });
    _deleteRowsWhereLocked_(getAdpSS_().getSheetByName(ACTIVITY_LOG_TAB), 2, function (r) {
      return String(r[1] || '').trim().indexOf('TEST_') === 0;
    });
  } catch (e) { Logger.log('cleanupTestData: accrual side-ledger sweep skipped: ' + e.message); }

  // F-22 (2026-09-18): the two LIVE tabs the suite probes and never swept.
  // DeptRequests (its own store or the ADP fallback) and ClientErrors carry
  // TEST_-keyed rows from three self-cleaning tests whose own tidy-up ran in
  // `finally` — a killed run left them on a live tab, and the DeptRequests
  // tests deleted by POSITION (`deleteRows(before + 1, after - before)`), so a
  // real request landing mid-test would have been the row deleted. Both sweep
  // by KEY here, through getSheetByName (never provisioning a tab).
  try {
    _cleanupRowsByPrefix(getDeptRequestsSS_().getSheetByName('DeptRequests'), 'TEST_', DR.REQ_ID, 2);
  } catch (e) { Logger.log('cleanupTestData: DeptRequests sweep skipped: ' + e.message); }
  // 28post Batch 2 — a resolve comment is keyed by the same TEST_ request id.
  try {
    _cleanupRowsByPrefix(getDeptRequestsSS_().getSheetByName(DR_COMMENTS_TAB), 'TEST_', 1, 2);
  } catch (e) { Logger.log('cleanupTestData: DeptResolveComments sweep skipped: ' + e.message); }
  // 28post Batch 3 — an urgent mark, by the same key.
  try {
    _cleanupRowsByPrefix(getDeptRequestsSS_().getSheetByName(DR_URGENT_TAB), 'TEST_', 1, 2);
  } catch (e) { Logger.log('cleanupTestData: DeptRequestUrgent sweep skipped: ' + e.message); }
  // 28post Batch 4 — an escalation's index rows, by the TEST_ rep's id.
  try {
    _cleanupRowsByPrefix(getAdpSS_().getSheetByName(CN_ESC_TAB), 'TEST_', 2, 2);
  } catch (e) { Logger.log('cleanupTestData: NoteEscalations sweep skipped: ' + e.message); }
  // 28post Batch 9 — a badge row, by the TEST_ rep's id.
  try {
    _cleanupRowsByPrefix(getAdpSS_().getSheetByName(AWARD_TAB), 'TEST_', 0, 2);
  } catch (e) { Logger.log('cleanupTestData: TeamBadges sweep skipped: ' + e.message); }
  try {
    _cleanupRowsByPrefix(ss.getSheetByName(CLIENT_ERRORS_TAB), 'TEST_', 1, 2);
  } catch (e) { Logger.log('cleanupTestData: ClientErrors sweep skipped: ' + e.message); }

  invalidateRosterCache_();
  Logger.log('cleanupTestData: TEST_* rows removed, balances reset.');
}

/** ONE predicate for "which ADMIN_EMAILS entries belong to the suite" — the
 *  setup append and the cleanup strip both read it, so the two sides can never
 *  disagree about what counts as a test address (the one-reader rule the
 *  roster columns follow). Blank entries are dropped on both sides. */
function _testAdminEmailsSplit_(raw) {
  const out = { real: [], test: [] };
  String(raw || '').split(',').forEach(function (e) {
    const t = String(e).trim();
    if (!t) return;
    if (/@example\.invalid$/i.test(t)) out.test.push(t); else out.real.push(t);
  });
  return out;
}

function _cleanupRowsByPrefix(sheet, prefix, colIdx, firstDataRow) {
  _assertSuiteCaller_();
  _deleteRowsWhereLocked_(sheet, firstDataRow, function (r) {
    return String(r[colIdx] || '').indexOf(prefix) === 0;
  });
}

/**
 * Per-employee state reset. Wipes every TEST-related row that belongs to
 * `empId` (Timesheet punches, TimeOffRequests, AuditLog), then resets the
 * employee's PTO balances to the test defaults. Used at the top of any
 * integration test that depends on a known baseline — needed because tests
 * within a single runAllTests share spreadsheet state and `cleanupTestData`
 * only runs at the end of the suite.
 */
function _clearTestState(empId) {
  _assertSuiteCaller_();
  const ss = getAdpSS_();
  _clearRowsByEmp(ss.getSheetByName(CONFIG.ADP_TAB),     empId, ADP.EMP_ID, 3);
  _clearRowsByEmp(ss.getSheetByName(CONFIG.TIMEOFF_TAB), empId, TO.EMP_ID,  2);
  _clearRowsByEmp(ss.getSheetByName(CONFIG.PUNCH_ADJUST_TAB), empId, PAR.EMP_ID, 2);
  _clearRowsByEmp(ss.getSheetByName(CONFIG.AUDIT_TAB),   empId, 1,          2);
  // F17 (cycle 25): the accrual ledger's side copy is part of the same baseline —
  // its PtoAccrualLedger row since the Script Property consolidation, and any
  // legacy per-rep key from before it.
  _clearRowsByEmp(ss.getSheetByName(PTO_ACCRUAL_LEDGER_TAB), empId, 0, 2);
  try { PropertiesService.getScriptProperties().deleteProperty(PTO_ACCRUAL_LEDGER_PREFIX + empId); } catch (e) {}

  const empSheet = ss.getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = empSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === empId) {
      empSheet.getRange(i + 1, EMP.ANNUAL_LEAVE + 1).setValue(_TEST_INITIAL_ANNUAL);
      empSheet.getRange(i + 1, EMP.SICK_LEAVE   + 1).setValue(_TEST_INITIAL_SICK);
      break;
    }
  }
  invalidateRosterCache_();
}

function _clearRowsByEmp(sheet, empId, colIdx, firstDataRow) {
  _assertSuiteCaller_();
  _deleteRowsWhereLocked_(sheet, firstDataRow, function (r) {
    return String(r[colIdx] || '').trim() === empId;
  });
}

/** F1 (cycle 22 follow-on) — the ONE way Tests.js deletes rows from a tab the
 *  app ALSO writes. A snapshot-then-delete-by-POSITION sweep is correct only
 *  while nothing else deletes a row between the read and the last delete: a
 *  rep's self-undo or a manager's Day Edit landing mid-sweep shifts every row
 *  below it up by one, and the sweep then removes a REAL row (g132's positional
 *  hazard). Every production writer holds the ScriptLock across its own
 *  read-then-write (g17), so the sweep holds it too. Tests.js takes no other
 *  lock, so there is no re-entrancy — never call this from inside a locked
 *  section. `pred(row)` returns true to delete; `max` (optional) caps the
 *  deletions, bottom-up. Returns how many rows were deleted. */
function _deleteRowsWhereLocked_(sheet, firstDataRow, pred, max) {
  if (!sheet) return 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const rows = sheet.getDataRange().getValues();
    let n = 0;
    for (let i = rows.length - 1; i >= firstDataRow - 1; i--) {
      if (max && n >= max) break;
      if (pred(rows[i])) { sheet.deleteRow(i + 1); n++; }
    }
    SpreadsheetApp.flush();
    return n;
  } finally {
    lock.releaseLock();
  }
}


// ════════════════════════════════════════════════════════════════════════════
//  ENTRY POINTS
// ════════════════════════════════════════════════════════════════════════════

/** Seams F11 (cycle 24) — the explicit, EXPIRING override for running the full
 *  suite on an UNMARKED instance (assertNotProdInstance_ refuses one now). It
 *  writes TEST_ rows into this project's live stores, so it is opened by hand,
 *  from the editor, for SUITE_UNMARKED_OVERRIDE_HOURS; never on a project
 *  marked INSTANCE_IS_PROD=true. The DEV instance needs no override. */
function allowFullSuiteHere() {
  _assertSuiteCaller_('allowFullSuiteHere');
  if (isProdInstance_()) throw new Error('This instance is marked INSTANCE_IS_PROD=true — the full suite never runs here.');
  const until = Date.now() + SUITE_UNMARKED_OVERRIDE_HOURS * 3600000;
  PropertiesService.getScriptProperties().setProperty(SUITE_UNMARKED_OVERRIDE_PROP, String(until));
  Logger.log('allowFullSuiteHere: the full suite may run on this UNMARKED instance until ' + new Date(until).toISOString() +
    ' — it writes TEST_ rows into this project\'s live stores. Delete ' + SUITE_UNMARKED_OVERRIDE_PROP + ' to close it sooner.');
  return { allowedUntil: new Date(until).toISOString() };
}

function runAllTests() {
  // Blue-green guard: refuse on the PROD instance (INSTANCE_IS_PROD='true') and
  // on an UNMARKED one (seams F11) unless allowFullSuiteHere() is open, so
  // TEST_ rows never land in the team's live payroll/PHI by default — run the
  // full suite on the DEV project. runSmokeTests (pure logic) stays unguarded.
  // Batch S (2026-09-11): the registration list is SHARDED into a smoke list
  // and two integration halves (see _runAllTests). This entry point still runs
  // ALL of them in ONE execution — `runNightlySelfTest` calls it on the dev
  // instance, where the quiet-window runtime (~6 min) sits far under the
  // 30-minute Workspace ceiling. runAllTestsPartA / runAllTestsPartB exist for
  // a mid-shift MANUAL run (the last prod run took 17 min against live lock
  // traffic) and for the day the suite outgrows one execution.
  _assertSuiteCaller_('runAllTests');
  assertNotProdInstance_('runAllTests');
  _SUITE_RUNNER_ = 'full';   // F82 — checked above
  _resetState();
  _SMOKE_ONLY = false;
  Logger.log('═══ UMS TIME CLOCK TEST SUITE ═══');
  Logger.log('Mode: FULL (integration tests will write to the spreadsheet)');
  try {
    setupTestEnvironment();
    _runAllTests();
  } finally {
    try { cleanupTestData(); } catch (e) { Logger.log('Cleanup error: ' + e.message); }
    _TEST_OVERRIDE_EMAIL = null;
  }
  _printSummary(_expectedTestCount_(['smoke', 'A', 'B']));
}

/** Batch S (S1): one HALF of the full suite — the smoke list plus integration
 *  half A — with its own setup + cleanup, so it stands alone. Run Part A and
 *  Part B as two editor executions when one execution would run too long
 *  (a mid-shift run contends for the ONE project ScriptLock with live punches);
 *  together they are exactly `runAllTests` (the S4 pin holds the two halves
 *  disjoint and their union equal to the registration list). */
function runAllTestsPartA() {
  _assertSuiteCaller_('runAllTestsPartA');
  _runSuitePart_('A', ['smoke', 'A'], function () { _registerSmokeTests_(); _registerIntegrationA_(); });
}

/** Batch S (S1): the other half — integration half B alone (the smoke list
 *  rides Part A; it is cheap and pure, so it is never the reason to split). */
function runAllTestsPartB() {
  _assertSuiteCaller_('runAllTestsPartB');
  _runSuitePart_('B', ['B'], function () { _registerIntegrationB_(); });
}

function _runSuitePart_(label, parts, registerFn) {
  assertNotProdInstance_('runAllTestsPart' + label);
  _SUITE_RUNNER_ = 'part' + label;   // F82 — checked above
  _resetState();
  _SMOKE_ONLY = false;
  Logger.log('═══ UMS TIME CLOCK TEST SUITE — PART ' + label + ' ═══');
  Logger.log('Mode: FULL, part ' + label + ' of A/B (integration tests will write to the spreadsheet)');
  try {
    setupTestEnvironment();
    registerFn();
  } finally {
    try { cleanupTestData(); } catch (e) { Logger.log('Cleanup error: ' + e.message); }
    _TEST_OVERRIDE_EMAIL = null;
  }
  _printSummary(_expectedTestCount_(parts));
}

function runSmokeTests() {
  _assertSuiteCaller_('runSmokeTests');
  _SUITE_RUNNER_ = 'smoke';   // F82 — smoke is the pure subset: integration registrations SKIP (_integrationTest)
  _resetState();
  _SMOKE_ONLY = true;
  Logger.log('═══ UMS TIME CLOCK SMOKE TESTS ═══');
  Logger.log('Mode: SMOKE (pure logic only — no spreadsheet writes)');
  _runAllTests();
  // Every registration is COUNTED in smoke mode too — the integration ones
  // land as SKIP — so the expected figure is the whole list.
  _printSummary(_expectedTestCount_(['smoke', 'A', 'B']));
}

function runSingleTest(name) {
  _assertSuiteCaller_('runSingleTest');
  // S1: a test NAME, never an arbitrary global. `globalThis[name]` alone would
  // invoke any function in the project — `_`-private ones included, which
  // google.script.run otherwise cannot reach.
  if (!/^test_[A-Za-z0-9_]+$/.test(String(name || ''))) throw new Error('Not a test name: ' + name);
  _resetState();
  _SMOKE_ONLY = false;
  setupTestEnvironment();   // asserts not-production first
  _SUITE_RUNNER_ = 'single';   // F82 — checked by the setup above
  try {
    const fn = globalThis[name] || this[name];
    if (typeof fn !== 'function') throw new Error('Test not found: ' + name);
    _test(name, fn);
  } finally {
    cleanupTestData();
    _TEST_OVERRIDE_EMAIL = null;
  }
  _printSummary();
}

/** Batch S (S2): the number of tests the run SHOULD have recorded, DERIVED
 *  from the registration list itself rather than typed into a doc. Walks the
 *  requested shards with `_TEST_COUNTING` set, so `_smokeTest` /
 *  `_integrationTest` record the name instead of running anything, and reports
 *  duplicate registration NAMES (the class that hid the shadowed
 *  sendCallNotesWeeklyDigests gate for a day: two functions of one name, the
 *  later one winning, both registrations running it, and 315 reading as 315).
 *  @param {string[]} parts — any of 'smoke' | 'A' | 'B'
 *  @return {{total:number, smoke:number, A:number, B:number, duplicates:string[]}} */
function _expectedTestCount_(parts) {
  const register = { smoke: _registerSmokeTests_, A: _registerIntegrationA_, B: _registerIntegrationB_ };
  const out = { total: 0, smoke: 0, A: 0, B: 0, duplicates: [] };
  const seen = {};
  const prevCounting = _TEST_COUNTING;
  try {
    (parts || []).forEach(function (p) {
      if (!register[p]) return;
      _TEST_COUNTING = [];
      register[p]();
      out[p] = _TEST_COUNTING.length;
      out.total += _TEST_COUNTING.length;
      _TEST_COUNTING.forEach(function (name) {
        if (seen[name] && out.duplicates.indexOf(name) < 0) out.duplicates.push(name);
        seen[name] = true;
      });
    });
  } finally {
    _TEST_COUNTING = prevCounting;
  }
  return out;
}

function _printSummary(expected) {
  const totalMs = new Date() - _TEST_STATE.start;
  const total = _TEST_STATE.pass + _TEST_STATE.fail + _TEST_STATE.skip;
  Logger.log('');
  Logger.log('═══ SUMMARY ═══');
  Logger.log(`Passed:  ${_TEST_STATE.pass}`);
  Logger.log(`Failed:  ${_TEST_STATE.fail}`);
  Logger.log(`Skipped: ${_TEST_STATE.skip}`);
  Logger.log(`Total:   ${total} tests in ${totalMs}ms`);
  if (expected) {
    // S2: the expected count comes from the registration list, so no doc has
    // to carry the number — read it here, not from CLAUDE.md.
    const partsNote = ['smoke', 'A', 'B'].filter(function (p) { return expected[p] > 0; })
      .map(function (p) { return expected[p] + ' ' + (p === 'smoke' ? 'smoke' : 'integration-' + p); }).join(' · ');
    Logger.log(`Expected: ${expected.total} registrations (${partsNote})`);
    if (total !== expected.total) {
      Logger.log(`⚠ Recorded ${total} of ${expected.total} registered tests — a killed execution or a registration that threw before its result landed.`);
    }
    if (expected.duplicates.length) {
      Logger.log(`⚠ Duplicate registration name(s): ${expected.duplicates.join(', ')} — a later function of the same name SHADOWS the earlier one, so one test is running twice and another not at all.`);
    }
  }
  if (_TEST_STATE.fail > 0) {
    Logger.log('');
    Logger.log('--- FAILURES ---');
    _TEST_STATE.results
      .filter(r => r.status === 'FAIL')
      .forEach(r => {
        Logger.log(`✗ ${r.name}`);
        Logger.log(`   ${r.error}`);
      });
  }
}

/** The whole registration list, in one execution: the smoke shard, then
 *  integration half A, then half B. Batch S (S1) split the former single
 *  list into three register functions; ORDER within each shard is unchanged
 *  and every test clears its own fixture state (`_clearTestState` /
 *  `_clearTestCallNotes`), which is what lets the halves run alone. A NEW test
 *  goes into exactly ONE of the three (the S4 pin derives the union from the
 *  file and refuses a registration outside them, a duplicate name, or a test
 *  function defined twice). */
function _runAllTests() {
  _assertSuiteCaller_();
  _registerSmokeTests_();
  _registerIntegrationA_();
  _registerIntegrationB_();
}

/** Smoke shard — pure logic, no Sheet writes; runs in every mode. */
function _registerSmokeTests_() {
  // ── Pure logic (smoke-safe) ─────────────────────────────────────────────
  _smokeTest('leaveDeduction_sick',                test_leaveDeduction_sick);
  _smokeTest('leaveDeduction_halfDayMorning',      test_leaveDeduction_halfDayMorning);
  _smokeTest('leaveDeduction_halfDayAfternoon',    test_leaveDeduction_halfDayAfternoon);
  _smokeTest('leaveDeduction_fullDay',             test_leaveDeduction_fullDay);
  _smokeTest('leaveDeduction_personalDay',         test_leaveDeduction_personalDay);
  _smokeTest('leaveDeduction_other',               test_leaveDeduction_other);
  _smokeTest('leaveDeduction_unpaid_noDeduction',  test_leaveDeduction_unpaid_noDeduction);
  _smokeTest('leaveDeduction_caseInsensitive',     test_leaveDeduction_caseInsensitive);
  _smokeTest('leaveDeduction_unknownDefaultsAnnual', test_leaveDeduction_unknownDefaultsAnnual);

  _smokeTest('convertDateTime_PHT_to_CDT',         test_convertDateTime_PHT_to_CDT);
  _smokeTest('convertDateTime_IST_to_CDT',         test_convertDateTime_IST_to_CDT);
  _smokeTest('convertDateTime_sameTz_identity',    test_convertDateTime_sameTz_identity);
  _smokeTest('convertDateTime_roundTrip',          test_convertDateTime_roundTrip);
  _smokeTest('convertDateTime_dateRolls',          test_convertDateTime_dateRolls);
  _smokeTest('convertAuditTs_format',              test_convertAuditTs_format);
  _smokeTest('tzAbbr',                             test_tzAbbr);
  _smokeTest('fmtDateTz',                          test_fmtDateTz);

  _smokeTest('getNextActions_noPunches',           test_getNextActions_noPunches);
  _smokeTest('getNextActions_afterClockIn',        test_getNextActions_afterClockIn);
  _smokeTest('getNextActions_afterLunchOut',       test_getNextActions_afterLunchOut);
  _smokeTest('getNextActions_afterLunchIn',        test_getNextActions_afterLunchIn);
  _smokeTest('getNextActions_afterClockOut',       test_getNextActions_afterClockOut);

  _smokeTest('calcHours_basic',                    test_calcHours_basic);
  _smokeTest('calcHours_withLunch',                test_calcHours_withLunch);
  _smokeTest('calcHours_overnight',                test_calcHours_overnight);
  _smokeTest('calcHours_overnightWithLunch',       test_calcHours_overnightWithLunch);
  _smokeTest('calcHours_multipleBreaks',           test_calcHours_multipleBreaks);
  _smokeTest('calcHours_equalMinuteIsZeroNotADay', test_calcHours_equalMinuteIsZeroNotADay);
  _smokeTest('timeToMins_nullOnUnparseable',       test_timeToMins_nullOnUnparseable);

  _smokeTest('daysBetween_basic',                  test_daysBetween_basic);
  _smokeTest('daysBetween_negative',               test_daysBetween_negative);
  _smokeTest('daysBetween_acrossMonth',            test_daysBetween_acrossMonth);

  _smokeTest('normalizeType_stripsAdj',            test_normalizeType_stripsAdj);
  _smokeTest('biweeklyPeriodMath',                 test_biweeklyPeriodMath);

  _smokeTest('timeDiffSeconds_positive',           test_timeDiffSeconds_positive);
  _smokeTest('timeDiffSeconds_negative',           test_timeDiffSeconds_negative);
  _smokeTest('timeDiffSeconds_HHmmFormat',         test_timeDiffSeconds_HHmmFormat);
  _smokeTest('timeDiffSeconds_invalidInput',       test_timeDiffSeconds_invalidInput);
  _smokeTest('normalizeTime_passthroughString',    test_normalizeTime_passthroughString);
  _smokeTest('normalizeTime_DateObject',           test_normalizeTime_DateObject);
  _smokeTest('normalizeTime_1899DateCoercion',     test_normalizeTime_1899DateCoercion);
  _smokeTest('safeTimezone_validPassthrough',      test_safeTimezone_validPassthrough);
  _smokeTest('safeTimezone_invalidFallback',       test_safeTimezone_invalidFallback);

  _smokeTest('holidays_2026_dates',                test_holidays_2026_dates);
  _smokeTest('holidays_independenceDay_weekendShift', test_holidays_independenceDay_weekendShift);
  _smokeTest('companyHolidays_tabWinsElseFederal',   test_companyHolidays_tabWinsElseFederal);
  _smokeTest('prevWorkdayIso_stepsOverHolidays',     test_prevWorkdayIso_stepsOverHolidays);
  _smokeTest('cdrAnswerPct_isTheDashboardFormula',   test_cdrAnswerPct_isTheDashboardFormula);
  _smokeTest('teamBenchmark_subtractsPublishedExcludes', test_teamBenchmark_subtractsPublishedExcludes);

  // ── Call Notes — pure logic helpers (smoke-safe; no Sheet I/O) ──────────
  // Cycle-12 batch C — the two new pure CN helpers (F14 predicate, F11 bound).
  _smokeTest('cn_enrolledSheetId_trimsAndNullGuards', test_cn_enrolledSheetId_trimsAndNullGuards);
  _smokeTest('cn_appendBounded_capsAndRollsBack',     test_cn_appendBounded_capsAndRollsBack);
  _smokeTest('cn_sanitizeFlagType_valid',          test_cn_sanitizeFlagType_valid);
  _smokeTest('cn_sanitizeFlagType_invalidCoerces', test_cn_sanitizeFlagType_invalidCoerces);
  _smokeTest('cn_sanitizeFlagType_caseInsensitive',test_cn_sanitizeFlagType_caseInsensitive);
  _smokeTest('cn_sanitizeFlagType_nullish',        test_cn_sanitizeFlagType_nullish);
  _smokeTest('cn_sanitizePayload_trims',           test_cn_sanitizePayload_trims);
  _smokeTest('cn_sanitizePayload_nullishToEmpty',  test_cn_sanitizePayload_nullishToEmpty);
  _smokeTest('cn_sanitizePayload_acceptsCamelAlias', test_cn_sanitizePayload_acceptsCamelAlias);
  _smokeTest('cn_validatePayload_rejectsEmpty',    test_cn_validatePayload_rejectsEmpty);
  _smokeTest('cn_validatePayload_acceptsAnyField', test_cn_validatePayload_acceptsAnyField);
  _smokeTest('cn_validatePayload_rejectsBadFlag',  test_cn_validatePayload_rejectsBadFlag);
  _smokeTest('cn_matchesFilter_all',               test_cn_matchesFilter_all);
  _smokeTest('cn_matchesFilter_actionTrainingReview', test_cn_matchesFilter_actionTrainingReview);
  _smokeTest('cn_matchesFilter_unresolved',        test_cn_matchesFilter_unresolved);
  _smokeTest('cn_matchesFilter_unsent',            test_cn_matchesFilter_unsent);
  _smokeTest('cn_updateInfoToSubformKey',          test_cn_updateInfoToSubformKey);
  _smokeTest('cn_formatPhoneNumber_basic',         test_cn_formatPhoneNumber_basic);
  _smokeTest('cn_formatPhoneNumber_extension',     test_cn_formatPhoneNumber_extension);
  _smokeTest('cn_formatPhoneNumber_passthroughShort', test_cn_formatPhoneNumber_passthroughShort);
  _smokeTest('cn_formatPhoneNumber_empty',         test_cn_formatPhoneNumber_empty);
  _smokeTest('cn_formatProviderPhone_basic',       test_cn_formatProviderPhone_basic);
  _smokeTest('cn_formatProviderPhone_countryCode', test_cn_formatProviderPhone_countryCode);
  _smokeTest('cn_buildEmailSubject_basicUpdate',   test_cn_buildEmailSubject_basicUpdate);
  _smokeTest('cn_buildEmailSubject_titlecasesCanon', test_cn_buildEmailSubject_titlecasesCanon);
  _smokeTest('cn_buildEmailSubject_repeatResupplyEnriched', test_cn_buildEmailSubject_repeatResupplyEnriched);
  _smokeTest('cn_buildEmailSubject_repeatResupplyOtherCategory', test_cn_buildEmailSubject_repeatResupplyOtherCategory);
  _smokeTest('cn_generateOOPResolutionText_collected', test_cn_generateOOPResolutionText_collected);
  _smokeTest('cn_generateOOPResolutionText_needCollect', test_cn_generateOOPResolutionText_needCollect);
  _smokeTest('cn_resolveRecipients_simpleDept',    test_cn_resolveRecipients_simpleDept);
  _smokeTest('cn_resolveRecipients_otherUsesIndividual', test_cn_resolveRecipients_otherUsesIndividual);
  _smokeTest('cn_resolveRecipients_unknownDeptErrors', test_cn_resolveRecipients_unknownDeptErrors);
  _smokeTest('cn_validateEmailSelections_requiresDept', test_cn_validateEmailSelections_requiresDept);
  _smokeTest('cn_validateEmailSelections_otherRequiresEmail', test_cn_validateEmailSelections_otherRequiresEmail);
  _smokeTest('cn_validateEmailSelections_requiresUpdateInfo', test_cn_validateEmailSelections_requiresUpdateInfo);
  _smokeTest('cn_callDataFromNote_selfNumberPrepended', test_cn_callDataFromNote_selfNumberPrepended);
  _smokeTest('cn_callDataFromNote_selfNamedNoPrepend',  test_cn_callDataFromNote_selfNamedNoPrepend);
  _smokeTest('cn_callDataFromNote_nonSelfPassthrough',  test_cn_callDataFromNote_nonSelfPassthrough);
  _smokeTest('cn_buildEmailHtml_escapesUserFields', test_cn_buildEmailHtml_escapesUserFields);
  _smokeTest('cn_formSubmissionCard_escapes', test_cn_formSubmissionCard_escapes);
  _smokeTest('config_adpSheetTzMatchesConfig', test_config_adpSheetTzMatchesConfig);
  _smokeTest('automationDetectorLiveness',      test_automationDetectorLiveness);
  _smokeTest('cn_extractAuditNoteId_parses',       test_cn_extractAuditNoteId_parses);
  _smokeTest('cn_extractAuditNoteId_noMatch',      test_cn_extractAuditNoteId_noMatch);
  _smokeTest('tpl_formToken_usesUnescapedScriptlet', test_tpl_formToken_usesUnescapedScriptlet);
  _smokeTest('tpl_noEscapedJsonInjection',         test_tpl_noEscapedJsonInjection);
  _smokeTest('tpl_formPublic_evaluatesWithoutError', test_tpl_formPublic_evaluatesWithoutError);
  _smokeTest('cn_esc_basic',                       test_cn_esc_basic);

  // ── Intake — PPD recommendation engine (smoke-safe; pure) ──────────────
  _smokeTest('intake_engine_standardOnly',         test_intake_engine_standardOnly);
  _smokeTest('intake_engine_mobileHomeRestriction', test_intake_engine_mobileHomeRestriction);
  _smokeTest('intake_engine_neuroUpgradeAndSubs',  test_intake_engine_neuroUpgradeAndSubs);
  _smokeTest('intake_engine_weightCap',            test_intake_engine_weightCap);
  _smokeTest('intake_engine_oxygenExcludesK0837',  test_intake_engine_oxygenExcludesK0837);
  _smokeTest('intake_engine_emptySafe',            test_intake_engine_emptySafe);
  _smokeTest('intake_buildPpdBody_escapesAnswers', test_intake_buildPpdBody_escapesAnswers);
  _smokeTest('intake_buildAcctBody_escapesAnswers', test_intake_buildAcctBody_escapesAnswers);
  _smokeTest('intake_emailDomain_extracted',       test_intake_emailDomain_extracted);
  _smokeTest('intake_resolveRecipient_customValidation', test_intake_resolveRecipient_customValidation);

  // ── Forms hardening — submission integrity hash (smoke-safe; pure) ──────
  _smokeTest('form_submissionHash_deterministicAndTamperEvident', test_form_submissionHash_deterministicAndTamperEvident);

  // ── Call Notes — tag taxonomy admin (F4 / INV-82) ────────────────────────
  _smokeTest('cn_normalizeTagForAdmin_rules',                test_cn_normalizeTagForAdmin_rules);

  // ── Metrics / CDR module (G1 backfill) ─────────────────────────────────
  _smokeTest('metrics_cnNoteCoverage_basic',            test_metrics_cnNoteCoverage_basic);
  _smokeTest('metrics_cnNoteCoverage_zeroNotes',        test_metrics_cnNoteCoverage_zeroNotes);
  _smokeTest('metrics_cnNoteCoverage_noDenominator',    test_metrics_cnNoteCoverage_noDenominator);
  _smokeTest('metrics_cdrParseHms_hms',                 test_metrics_cdrParseHms_hms);
  _smokeTest('metrics_cdrParseHms_mmAndBare',           test_metrics_cdrParseHms_mmAndBare);
  _smokeTest('metrics_cdrParseHms_emptyAndNull',        test_metrics_cdrParseHms_emptyAndNull);
  _smokeTest('metrics_cdrFmtHms_roundTrip',             test_metrics_cdrFmtHms_roundTrip);
  _smokeTest('metrics_cdrRowDateIso_isoString',         test_metrics_cdrRowDateIso_isoString);
  _smokeTest('metrics_cdrRowDateIso_usFormat',          test_metrics_cdrRowDateIso_usFormat);
  _smokeTest('metrics_cdrRowDateIso_serial',            test_metrics_cdrRowDateIso_serial);
  _smokeTest('metrics_isCdrQueueSentinel',              test_metrics_isCdrQueueSentinel);
  _smokeTest('metrics_cdrRosterHash_orderInsensitive',  test_metrics_cdrRosterHash_orderInsensitive);
  _smokeTest('metrics_cdrRosterHash_distinctSetsDiffer', test_metrics_cdrRosterHash_distinctSetsDiffer);
  _smokeTest('metrics_cdrRosterHash_emptyIsAll',        test_metrics_cdrRosterHash_emptyIsAll);
  _smokeTest('metrics_cnCountNotesResult_noSheetReturnsZero', test_metrics_cnCountNotesResult_noSheetReturnsZero);

  // ── Cycle 23 Batch 15: the server rules of Batches 10–14 (pure) ─────────
  _smokeTest('c23_intakeNeuroDxByToken',               test_c23_intakeNeuroDxByToken);
  _smokeTest('c23_intakeSeatKindsNegation',            test_c23_intakeSeatKindsNegation);
  _smokeTest('c23_intakeWeightUnitsAndBounds',         test_c23_intakeWeightUnitsAndBounds);
  _smokeTest('c23_orgEmailAndExternalIntakeConfirm',   test_c23_orgEmailAndExternalIntakeConfirm);
  _smokeTest('c23_kbAiFacetCountsCarryNoValue',        test_c23_kbAiFacetCountsCarryNoValue);
  _smokeTest('c23_dashboardAlignToData',               test_c23_dashboardAlignToData);
  _smokeTest('c23_trainQuizLockout',                   test_c23_trainQuizLockout);
  _smokeTest('c23_kbImageItemContentKey',              test_c23_kbImageItemContentKey);
  _smokeTest('c23_spanishEpisodesAndCourtesy',         test_c23_spanishEpisodesAndCourtesy);
}

/** Integration half A — Time Clock: punches, adjustments, PTO, the adjust
 *  queue, manager Day Edit. Own setup + cleanup when run as Part A. */
function _registerIntegrationA_() {
  // ── Integration (sheet-touching) ────────────────────────────────────────
  _integrationTest('findExistingPunch_match',           test_findExistingPunch_match);
  _integrationTest('findExistingPunch_noMatch',         test_findExistingPunch_noMatch);
  _integrationTest('getTodayPunches_sortsOutOfOrderBackfill', test_getTodayPunches_sortsOutOfOrderBackfill);
  _integrationTest('adjustLeaveBalance_deduct',         test_adjustLeaveBalance_deduct);
  _integrationTest('adjustLeaveBalance_restore',        test_adjustLeaveBalance_restore);
  _integrationTest('adjustLeaveBalance_invalidatesCache', test_adjustLeaveBalance_invalidatesCache);
  _integrationTest('adjustLeaveBalance_disabledNoOp',   test_adjustLeaveBalance_disabledNoOp);
  _integrationTest('adjustLeaveBalance_perEmpDisabledNoOp', test_adjustLeaveBalance_perEmpDisabledNoOp);

  _integrationTest('recordPunch_basic',                 test_recordPunch_basic);
  _integrationTest('recordPunch_adjustDedup',           test_recordPunch_adjustDedup);
  _integrationTest('recordPunch_rejectsBadTimeFormat',  test_recordPunch_rejectsBadTimeFormat);
  _integrationTest('recordPunch_rejectsBadDateFormat',  test_recordPunch_rejectsBadDateFormat);
  _integrationTest('recordPunch_rejectsFutureDate',     test_recordPunch_rejectsFutureDate);
  _integrationTest('recordPunch_rejectsBeyondWindow',   test_recordPunch_rejectsBeyondWindow);
  _integrationTest('recordPunch_rejectsUnknownType',    test_recordPunch_rejectsUnknownType);
  _integrationTest('recordPunch_reasonRequiredOldAdj',  test_recordPunch_reasonRequiredOldAdj);
  _integrationTest('recordPunch_reasonAcceptedOldAdj',  test_recordPunch_reasonAcceptedOldAdj);

  _integrationTest('submitTimeOff_createsRow',          test_submitTimeOff_createsRow);
  _integrationTest('submitTimeOff_rejectsBadDate',      test_submitTimeOff_rejectsBadDate);

  _integrationTest('cancelTimeOff_pendingDeletes',      test_cancelTimeOff_pendingDeletes);
  _integrationTest('cancelTimeOff_approvedRejected',    test_cancelTimeOff_approvedRejected);

  _integrationTest('updateTimeOff_approveDeductsAnnual', test_updateTimeOff_approveDeductsAnnual);
  _integrationTest('updateTimeOff_approveDeductsSick',  test_updateTimeOff_approveDeductsSick);
  _integrationTest('updateTimeOff_revertRestores',      test_updateTimeOff_revertRestores);
  _integrationTest('updateTimeOff_pendingToDenied_noChange', test_updateTimeOff_pendingToDenied_noChange);
  _integrationTest('updateTimeOff_halfDay_deductsHalf', test_updateTimeOff_halfDay_deductsHalf);
  _integrationTest('updateTimeOff_nonManagerRejected',  test_updateTimeOff_nonManagerRejected);
  _integrationTest('updateTimeOff_dupApproveRejected',  test_updateTimeOff_dupApproveRejected);

  _integrationTest('deletePunch_withinWindow',          test_deletePunch_withinWindow);
  _integrationTest('deletePunch_beyondWindowRejected',  test_deletePunch_beyondWindowRejected);
  _integrationTest('deletePunch_notFound',              test_deletePunch_notFound);
  _integrationTest('deletePunch_nonManagerRejected',    test_deletePunch_nonManagerRejected);

  _integrationTest('managerDashboard_returnsExpectedShape', test_managerDashboard_returnsExpectedShape);
  _integrationTest('boundedAuditRead',                  test_boundedAuditRead);

  _integrationTest('emptyTimezone_fallsBackToConfig',   test_emptyTimezone_fallsBackToConfig);
  _integrationTest('emptyLeaveBalance_treatedAsZero',   test_emptyLeaveBalance_treatedAsZero);
  _integrationTest('installAutomationTriggers_nonManagerThrows', test_installAutomationTriggers_nonManagerThrows);

  // ── New endpoints (post-sync coverage backfill) ─────────────────────────
  _integrationTest('recordPunch_minIntervalRejectsRapidLive',  test_recordPunch_minIntervalRejectsRapidLive);
  _integrationTest('recordPunch_liveSequenceGuard',            test_recordPunch_liveSequenceGuard);

  // #4a — punch-adjustment requests (employee batch → manager approval)
  _integrationTest('punchAdjust_submitApproveWritesPunch',     test_punchAdjust_submitApproveWritesPunch);
  _integrationTest('punchAdjust_confirmRequestMovesOnlyTheMark', test_punchAdjust_confirmRequestMovesOnlyTheMark);
  _integrationTest('punchAdjust_batchInvalidRejected',         test_punchAdjust_batchInvalidRejected);
  _integrationTest('punchAdjust_nonManagerRejected',           test_punchAdjust_nonManagerRejected);
  _integrationTest('punchAdjust_duplicatePendingRejected',     test_punchAdjust_duplicatePendingRejected);
  _integrationTest('punchAdjust_approveAgedPastWindowRejected', test_punchAdjust_approveAgedPastWindowRejected);
  _integrationTest('punchAdjust_resumeConvertsClockOut',      test_punchAdjust_resumeConvertsClockOut);
  _integrationTest('recordPunch_immediateAdjustGatedByFlag',   test_recordPunch_immediateAdjustGatedByFlag);
  _integrationTest('managerSaveDayRange_appliesAcrossDays',    test_managerSaveDayRange_appliesAcrossDays);
  _integrationTest('managerSaveDayRange_rejectsFutureTimeToday', test_managerSaveDayRange_rejectsFutureTimeToday);
  _integrationTest('managerSaveDayRange_nonManagerRejected',   test_managerSaveDayRange_nonManagerRejected);
  _integrationTest('reconcileCallNotes_nonManagerRejected',    test_reconcileCallNotes_nonManagerRejected);
  _integrationTest('reconcileCallNotes_backfillsHandEntered',  test_reconcileCallNotes_backfillsHandEntered);
  _integrationTest('provisionCallNotesSheet_nonManagerRejected', test_provisionCallNotesSheet_nonManagerRejected);
  _integrationTest('provisionCallNotesSheet_idempotentNoClobber', test_provisionCallNotesSheet_idempotentNoClobber);
  _integrationTest('recordPunch_minIntervalAllowsAdjustment',  test_recordPunch_minIntervalAllowsAdjustment);

  _integrationTest('selfDeletePunch_withinWindow',             test_selfDeletePunch_withinWindow);
  _integrationTest('selfDeletePunch_beyondWindow',             test_selfDeletePunch_beyondWindow);
  _integrationTest('selfDeletePunch_rejectsAdjustment',        test_selfDeletePunch_rejectsAdjustment);
  _integrationTest('selfDeletePunch_rejectsOtherDay',          test_selfDeletePunch_rejectsOtherDay);
  _integrationTest('selfDeletePunch_unknownType',              test_selfDeletePunch_unknownType);

  _integrationTest('managerSubmitTimeOff_pendingFlow',         test_managerSubmitTimeOff_pendingFlow);
  _integrationTest('managerSubmitTimeOff_autoApproveDeducts',  test_managerSubmitTimeOff_autoApproveDeducts);
  _integrationTest('managerSubmitTimeOff_autoApproveHalfDay',  test_managerSubmitTimeOff_autoApproveHalfDay);
  _integrationTest('managerSubmitTimeOff_nonManagerRejected',  test_managerSubmitTimeOff_nonManagerRejected);
  _integrationTest('managerSubmitTimeOff_badDateRejected',     test_managerSubmitTimeOff_badDateRejected);
  _integrationTest('managerSubmitTimeOff_employeeNotFound',    test_managerSubmitTimeOff_employeeNotFound);
  _integrationTest('managerSubmitTimeOff_writesAudit',         test_managerSubmitTimeOff_writesAudit);

  // H1 / M1 — duplicate-date guard + leave-type validation on time-off submit
  _integrationTest('submitTimeOff_duplicateDateRejected',      test_submitTimeOff_duplicateDateRejected);
  _integrationTest('submitTimeOff_invalidTypeRejected',        test_submitTimeOff_invalidTypeRejected);
  _integrationTest('submitTimeOffRange_weekendSkipAtomicCaps', test_submitTimeOffRange_weekendSkipAtomicCaps);
  _integrationTest('managerSubmitTimeOff_duplicateDateRejected', test_managerSubmitTimeOff_duplicateDateRejected);

  // B1 — PTO balance reconciliation (double-deduct detection)
  _integrationTest('getPtoReconciliation_detectsDoubleDeduct', test_getPtoReconciliation_detectsDoubleDeduct);
  _integrationTest('getPtoReconciliation_nonManagerRejected',  test_getPtoReconciliation_nonManagerRejected);
  _integrationTest('fixPtoReconciliation_creditsAndIdempotent', test_fixPtoReconciliation_creditsAndIdempotent);
  _integrationTest('fixPtoReconciliation_nonManagerRejected',   test_fixPtoReconciliation_nonManagerRejected);
  _integrationTest('sheetDoctor_detectsAndCollapsesDuplicates', test_sheetDoctor_detectsAndCollapsesDuplicates);
  _integrationTest('setCallNoteManagerComment_nonManagerRejected', test_setCallNoteManagerComment_nonManagerRejected);

  _integrationTest('getTeammateStatus_shapeRestricted',        test_getTeammateStatus_shapeRestricted);
  _integrationTest('getTeammateStatus_disabledFlag',           test_getTeammateStatus_disabledFlag);

  _integrationTest('ptoEnabled_falseHidesFromState',           test_ptoEnabled_falseHidesFromState);
  _integrationTest('ptoEnabled_blankDefaultsTrue',             test_ptoEnabled_blankDefaultsTrue);

  // ── managerSaveDay (the most complex single function — backfill, F8) ────
  _integrationTest('managerSaveDay_addOnly',                   test_managerSaveDay_addOnly);
  _integrationTest('managerSaveDay_collapsesDuplicateRows',    test_managerSaveDay_collapsesDuplicateRows);
  _integrationTest('managerSaveDay_updateOnly',                test_managerSaveDay_updateOnly);
  _integrationTest('managerSaveDay_confirmsInferredAsIs',      test_managerSaveDay_confirmsInferredAsIs);
  _integrationTest('managerSaveDay_deleteOnly',                test_managerSaveDay_deleteOnly);
  _integrationTest('managerSaveDay_mixedChanges',              test_managerSaveDay_mixedChanges);
  _integrationTest('managerSaveDay_openBreakRoundTrips',       test_managerSaveDay_openBreakRoundTrips);
  _integrationTest('managerSaveDay_strayBreakRefused',         test_managerSaveDay_strayBreakRefused);
  _integrationTest('managerSaveDay_multipleBreaks',            test_managerSaveDay_multipleBreaks);
  _integrationTest('managerSaveDay_noChangesIsNoOp',           test_managerSaveDay_noChangesIsNoOp);
  _integrationTest('managerSaveDay_nonManagerRejected',        test_managerSaveDay_nonManagerRejected);
  _integrationTest('managerSaveDay_reasonRequiredBeyondWindow',test_managerSaveDay_reasonRequiredBeyondWindow);
  _integrationTest('managerSaveDay_invalidTimeFormatRejected', test_managerSaveDay_invalidTimeFormatRejected);
  _integrationTest('perRepSchedule_overrideAndFallback', test_perRepSchedule_overrideAndFallback);
}

/** Integration half B — Call Notes, forms, metrics/CDR, KB, training +
 *  employee docs, intake, the trigger gates, audit rows. Part B alone. */
function _registerIntegrationB_() {
  // ── Call Notes — integration (sheet-touching) ──────────────────────────
  _integrationTest('cn_submitCallNote_basic',                test_cn_submitCallNote_basic);
  _integrationTest('cn_submitCallNote_withFlag',             test_cn_submitCallNote_withFlag);
  _integrationTest('cn_submitCallNote_unenrolledRepFails',   test_cn_submitCallNote_unenrolledRepFails);
  _integrationTest('cn_setCallNoteFlag_toggleAction',        test_cn_setCallNoteFlag_toggleAction);
  _integrationTest('cn_setCallNoteFlag_transitionClearsResolved', test_cn_setCallNoteFlag_transitionClearsResolved);
  _integrationTest('cn_setCallNoteResolved_actionOnly',      test_cn_setCallNoteResolved_actionOnly);
  _integrationTest('cn_setCallNoteResolved_rejectsNonAction',test_cn_setCallNoteResolved_rejectsNonAction);
  _integrationTest('cn_deleteCallNote_basic',                test_cn_deleteCallNote_basic);
  _integrationTest('cn_textColumnsKeepTheirText',            test_cn_textColumnsKeepTheirText);
  _integrationTest('cn_setCallNotePinned_capAt3',            test_cn_setCallNotePinned_capAt3);
  _integrationTest('cn_updateCallNote_basic',                test_cn_updateCallNote_basic);
  _integrationTest('cn_search_phoneTrxFieldScopes',          test_cn_search_phoneTrxFieldScopes);
  _integrationTest('cn_managerGetCallNotes_nonManagerRejected', test_cn_managerGetCallNotes_nonManagerRejected);
  _integrationTest('cn_getFormSubmission_callerScoped',      test_cn_getFormSubmission_callerScoped);
  _integrationTest('cn_managerGetFormSubmission_gatedAndScoped', test_cn_managerGetFormSubmission_gatedAndScoped);
  _integrationTest('publicForm_tokenLifecycle',               test_publicForm_tokenLifecycle);
  _integrationTest('publicForm_blankExpiryFailsClosed',       test_publicForm_blankExpiryFailsClosed);

  // ── Call Notes — email two-stage send + bodyHash guard (F3 / INV-41/33) ──
  _integrationTest('cn_previewCallNoteEmail_returnsHashAndSubject', test_cn_previewCallNoteEmail_returnsHashAndSubject);
  _integrationTest('cn_previewCallNoteEmail_requiresDepartment',    test_cn_previewCallNoteEmail_requiresDepartment);
  _integrationTest('cn_emailFromCallNote_rejectsMissingHash',       test_cn_emailFromCallNote_rejectsMissingHash);
  _integrationTest('cn_emailFromCallNote_rejectsStaleHash',         test_cn_emailFromCallNote_rejectsStaleHash);
  _integrationTest('cn_submitCallNote_doesNotStampEmailedAt',       test_cn_submitCallNote_doesNotStampEmailedAt);
  _integrationTest('cn_tagAdmin_nonManagerRejected',          test_cn_tagAdmin_nonManagerRejected);
  _integrationTest('cn_renameCallNoteTag_managerRewritesTag', test_cn_renameCallNoteTag_managerRewritesTag);
  _integrationTest('cn_archiveCallNoteTag_roundTrip',         test_cn_archiveCallNoteTag_roundTrip);

  // ── F8: manager-gate coverage across INV-31 / time-clock manager endpoints ─
  _integrationTest('managerGates_rejectNonManager',           test_managerGates_rejectNonManager);
  // ── QA module Phase 1: access gate ──
  _integrationTest('qa_gates_rejectNonMember',                test_qa_gates_rejectNonMember);
  _integrationTest('qa_reviewFlowOnFixture',                  test_qa_reviewFlowOnFixture);
  // ── A5: DeptRequests re-send dedup lookup ───────────────────────────────────
  _integrationTest('deptReq_resendDedupLookup',               test_deptReq_resendDedupLookup);
  _integrationTest('deptReq_incomingAndMemberResolve',        test_deptReq_incomingAndMemberResolve);
  // ── Operator testing note 6: the Expand detail is scoped like resolve ─────
  _integrationTest('deptReq_detailScoped',                    test_deptReq_detailScoped);
  // ── Operator testing note 10: presence stamp + activeNotIn (INV-24 amendment)
  _integrationTest('presence_stampAndFlag',                   test_presence_stampAndFlag);
  _integrationTest('activity_rowLimitRefusesPastTheCap',      test_activity_rowLimitRefusesPastTheCap);
  _integrationTest('intakeFeedback_limitRefusesPastTheCap',   test_intakeFeedback_limitRefusesPastTheCap);
  _integrationTest('suite_stashRestoresAnOverwrittenProperty', test_suite_stashRestoresAnOverwrittenProperty);
  // ── Pilot round 2: scheduled-call reminders flow ──────────────────────────
  _integrationTest('scheduledCalls_flow',                     test_scheduledCalls_flow);
  // ── Pilot round 3: scratchpad + Reference comments ────────────────────────
  _integrationTest('scratchpad_saveReadRoundTrip',            test_scratchpad_saveReadRoundTrip);
  _integrationTest('kb_comments_flow',                        test_kb_comments_flow);

  // ── Metrics / CDR endpoint integration (uses the CDR fixture) ───────────
  _integrationTest('companyHolidays_readsFixtureTab',           test_companyHolidays_readsFixtureTab);
  _integrationTest('dashboardStandard_readsFixtureTab',         test_dashboardStandard_readsFixtureTab);
  _integrationTest('partialDays_readsFixtureTab',               test_partialDays_readsFixtureTab);   // Batch PD (cycle 26)
  _integrationTest('metrics_getMyMetrics_cdrIntegration',       test_metrics_getMyMetrics_cdrIntegration);
  _integrationTest('metrics_getTeamMetrics_queueGrouping', test_metrics_getTeamMetrics_queueGrouping);
  _integrationTest('metrics_getTeamMetrics_queueBreakdown', test_metrics_getTeamMetrics_queueBreakdown);
  _integrationTest('metrics_getTeamMetrics_cdrIntegration',     test_metrics_getTeamMetrics_cdrIntegration);
  _integrationTest('metrics_cdrFixture_durationsUseDisplayValues', test_metrics_cdrFixture_durationsUseDisplayValues);
  _integrationTest('metrics_csrTransferFixture_parsesDateAndPercent', test_metrics_csrTransferFixture_parsesDateAndPercent);
  _integrationTest('metrics_csrTransferQueues_optInAndTransparent', test_metrics_csrTransferQueues_optInAndTransparent);
  _integrationTest('metrics_getTeamMetrics_nonManagerRejected', test_metrics_getTeamMetrics_nonManagerRejected);
  _integrationTest('metrics_getMyMetrics_cdrUnavailableErrors', test_metrics_getMyMetrics_cdrUnavailableErrors);

  // ── Compliance audit panel (INV-92 endpoints, P7) ───────────────────────
  _integrationTest('auditPanel_searchAndHistory',               test_auditPanel_searchAndHistory);

  // ── KB usage feedback loop ──────────────────────────────────────────────
  _integrationTest('insurance_search_requiresEmployee',         test_insurance_search_requiresEmployee);
  _integrationTest('pendingTasks_requiresEmployeeAndShape',      test_pendingTasks_requiresEmployeeAndShape);
  _integrationTest('deployStamp_requiresEmployeeAndHashes',      test_deployStamp_requiresEmployeeAndHashes);
  _integrationTest('kb_recordView_requiresEmployee',            test_kb_recordView_requiresEmployee);
  _integrationTest('kb_feedbackAndRequests_requireEmployee',    test_kb_feedbackAndRequests_requireEmployee);
  _integrationTest('kb_uploadImage_rejectsInvalidPayloads',      test_kb_uploadImage_rejectsInvalidPayloads);
  _integrationTest('kbAi_gatesAndSettingsValidation',            test_kbAi_gatesAndSettingsValidation);
  _integrationTest('kb_draftLifecycleAndRevisions',              test_kb_draftLifecycleAndRevisions);
  _integrationTest('adminEmails_subsetOfManagersEnforced',       test_adminEmails_subsetOfManagersEnforced);
  _integrationTest('adminConfig_propertySizeGuardRefusesOversize', test_adminConfig_propertySizeGuardRefusesOversize);

  // ── Training & Employee Docs — T1 (spec: docs/training-employee-docs-spec.md) ──
  _integrationTest('training_assignCompleteFlow',               test_training_assignCompleteFlow);
  _integrationTest('training_quizFlow',                         test_training_quizFlow);
  _integrationTest('empdocs_issueSignVerifyFlow',               test_empdocs_issueSignVerifyFlow);
  _integrationTest('empdocs_fieldsOnlyCompletionHash',          test_empdocs_fieldsOnlyCompletionHash);
  _integrationTest('empdocs_legacyHashDualVerify',              test_empdocs_legacyHashDualVerify);
  _integrationTest('coaching_createAckVoidFlowAndScoping',      test_coaching_createAckVoidFlowAndScoping);
  _integrationTest('coaching_praiseBadgeGivenAndTakenBack',     test_coaching_praiseBadgeGivenAndTakenBack);
  _integrationTest('coaching_criticalMailOnlyAndMailedFalse',     test_coaching_criticalMailOnlyAndMailedFalse);

  // ── Intake endpoint integration (uses the Intake fixture, P9 + P15) ─────
  _integrationTest('intake_previewPPD_returnsHashAndRecs',      test_intake_previewPPD_returnsHashAndRecs);
  _integrationTest('intake_sendPPD_staleHashRejected',          test_intake_sendPPD_staleHashRejected);
  _integrationTest('smallEndpoints_gatesAndNoLeak',            test_smallEndpoints_gatesAndNoLeak);
  _integrationTest('getMyCallNotesRange_validatesAndCaps',     test_getMyCallNotesRange_validatesAndCaps);
  _integrationTest('intake_previewAcct_bothFormsHashDistinctly', test_intake_previewAcct_bothFormsHashDistinctly);
  _integrationTest('intake_sendAcct_hashGateBothForms',         test_intake_sendAcct_hashGateBothForms);
  _integrationTest('intake_previewAcct_requiresPatientAndAuth', test_intake_previewAcct_requiresPatientAndAuth);
  _integrationTest('intake_send_unauthorizedRejected',          test_intake_send_unauthorizedRejected);
  _integrationTest('intake_sentViewer_callerScopedAndManager',  test_intake_sentViewer_callerScopedAndManager);
  _integrationTest('metrics_cnCountNotesResult_countsToday',  test_metrics_cnCountNotesResult_countsToday);

  // ── OOP pricing + area eligibility, against a REAL spreadsheet ─────────
  // _withTestOop_ existed after OOP-A but nothing called it — the fixture was
  // declared and unread, which is the g04 class exactly. These are the paths
  // the Node harness structurally cannot reach: the getDisplayValues read, the
  // header discovery against a real sheet, and the send-time re-verification a
  // quoted price depends on.
  _integrationTest('oop_search_findsSeededItemAtSheetPrice', test_oop_search_findsSeededItemAtSheetPrice);
  _integrationTest('oop_pricingTab_isNAMEDnotTheFirstSheet', test_oop_pricingTab_isNAMEDnotTheFirstSheet);
  _integrationTest('oop_locationAcceptance_readsBothRowKinds', test_oop_locationAcceptance_readsBothRowKinds);
  _integrationTest('oop_verifyQuotes_currentStaleAndDeleted', test_oop_verifyQuotes_currentStaleAndDeleted);
  _integrationTest('oop_diagnostics_reportsRolesAndEligibilityGrouping', test_oop_diagnostics_reportsRolesAndEligibilityGrouping);
  _integrationTest('oop_eligibility_boundsTheAddressBeforeAnyRead', test_oop_eligibility_boundsTheAddressBeforeAnyRead);

  // ── Automation trigger gates (INV-44) ──────────────────────────────────
  _integrationTest('triggerGate_eodDigest_nonManagerThrows',    test_triggerGate_eodDigest_nonManagerThrows);
  _integrationTest('triggerGate_weeklyDigests_nonManagerThrows',test_triggerGate_weeklyDigests_nonManagerThrows);
  _integrationTest('triggerGate_missedPunch_nonManagerThrows',  test_triggerGate_missedPunch_nonManagerThrows);
  _integrationTest('triggerGate_dailyExport_nonManagerThrows',  test_triggerGate_dailyExport_nonManagerThrows);
  _integrationTest('triggerGate_urgentDigest_nonManagerThrows', test_triggerGate_urgentDigest_nonManagerThrows);
  _integrationTest('triggerGate_purgeOldCallNotes_nonManagerThrows', test_triggerGate_purgeOldCallNotes_nonManagerThrows);
  _integrationTest('triggerGate_archiveOldCallNotes_nonManagerThrows', test_triggerGate_archiveOldCallNotes_nonManagerThrows);
  _integrationTest('triggerGate_purgeArchivedCallNotes_nonManagerThrows', test_triggerGate_purgeArchivedCallNotes_nonManagerThrows);
  _integrationTest('triggerGate_purgeExpiredFormData_nonManagerThrows', test_triggerGate_purgeExpiredFormData_nonManagerThrows);
  _integrationTest('triggerGate_removeAutomationTriggers_nonManagerThrows', test_triggerGate_removeAutomationTriggers_nonManagerThrows);
  _integrationTest('triggerGate_trainingOverdue_nonManagerThrows', test_triggerGate_trainingOverdue_nonManagerThrows);
  _integrationTest('triggerGate_automationHealthDigest_nonManagerThrows', test_triggerGate_automationHealthDigest_nonManagerThrows);
  _integrationTest('triggerGate_deptReqReminder_nonManagerThrows', test_triggerGate_deptReqReminder_nonManagerThrows);
  _integrationTest('triggerGate_managerDailyBrief_nonManagerThrows', test_triggerGate_managerDailyBrief_nonManagerThrows);
  _integrationTest('triggerGate_timesheetArchive_nonManagerThrows', test_triggerGate_timesheetArchive_nonManagerThrows);
  _integrationTest('triggerGate_selfTest_nonManagerThrows',         test_triggerGate_selfTest_nonManagerThrows);
  _integrationTest('triggerGate_ptoAccrual_nonManagerThrows',       test_triggerGate_ptoAccrual_nonManagerThrows);
  _integrationTest('triggerGate_previewPtoAccruals_nonManagerThrows', test_triggerGate_previewPtoAccruals_nonManagerThrows);
  _integrationTest('triggerGate_previewPtoAccrualsLastMonth_nonManagerThrows', test_triggerGate_previewPtoAccrualsLastMonth_nonManagerThrows);
  _integrationTest('triggerGate_checkOpenPunches_nonManagerThrows', test_triggerGate_checkOpenPunches_nonManagerThrows);
  _integrationTest('triggerGate_runDailyChecks_nonManagerThrows', test_triggerGate_runDailyChecks_nonManagerThrows);
  _integrationTest('triggerGate_qaReviewPurge_nonManagerThrows',    test_triggerGate_qaReviewPurge_nonManagerThrows);
  _integrationTest('triggerGate_qaAudioCleanup_nonManagerThrows',   test_triggerGate_qaAudioCleanup_nonManagerThrows);
  _integrationTest('triggerGate_coachingAudioCleanup_nonManagerThrows', test_triggerGate_coachingAudioCleanup_nonManagerThrows);
  _integrationTest('triggerGate_coachingRecap_nonManagerThrows',    test_triggerGate_coachingRecap_nonManagerThrows);
  _integrationTest('triggerGate_diagnosticsPurge_nonManagerThrows', test_triggerGate_diagnosticsPurge_nonManagerThrows);
  _integrationTest('triggerGate_spanishAutoAssign_nonManagerThrows', test_triggerGate_spanishAutoAssign_nonManagerThrows);
  _integrationTest('triggerGate_hourlyJobs_nonManagerThrows', test_triggerGate_hourlyJobs_nonManagerThrows);
  _integrationTest('triggerGate_runWeeklyDigests_nonManagerThrows', test_triggerGate_runWeeklyDigests_nonManagerThrows);
  _integrationTest('triggerGate_nightlyPurges_nonManagerThrows', test_triggerGate_nightlyPurges_nonManagerThrows);
  _integrationTest('creditPtoAccrual_seedCreditIdempotent',         test_creditPtoAccrual_seedCreditIdempotent);
  _integrationTest('previewPtoAccrual_predictsTheCredit',           test_previewPtoAccrual_predictsTheCredit);
  _integrationTest('accrualReconcile_topsUpLateData',               test_accrualReconcile_topsUpLateData);
  _integrationTest('timesheetArchive_windowFloorAndDefault', test_timesheetArchive_windowFloorAndDefault);
  _integrationTest('archiveSheetRowsOlderThan_behavioral',   test_archiveSheetRowsOlderThan_behavioral);
  _integrationTest('cn_managerAggregateUrgent_findsUrgentNotOthers', test_cn_managerAggregateUrgent_findsUrgentNotOthers);

  // ── Client error beacon (#1, INV-150) + What's new panel (#4, INV-152) ─
  _integrationTest('recordClientError_authBoundsAndAppend', test_recordClientError_authBoundsAndAppend);
  _integrationTest('whatsNew_propertyGateAndDraftHidden', test_whatsNew_propertyGateAndDraftHidden);

  // ── Audit row assertions ───────────────────────────────────────────────
  _integrationTest('auditRow_recordPunchAdjustment',            test_auditRow_recordPunchAdjustment);
  _integrationTest('auditRow_deletePunch_hasActorEmail',        test_auditRow_deletePunch_hasActorEmail);
  // Cycle 10 — M-11: the five previously zero-coverage endpoints
  _integrationTest('getMyMetricsRange_validationAndShape', test_getMyMetricsRange_validationAndShape);
  _integrationTest('appendCallNoteFeedback_contract',      test_appendCallNoteFeedback_contract);
  _integrationTest('getMyNoteHourBuckets_contract',        test_getMyNoteHourBuckets_contract);
  _integrationTest('getPatientTimeline_contract',          test_getPatientTimeline_contract);
  _integrationTest('deptRequest_resolveLinkIdempotent',    test_deptRequest_resolveLinkIdempotent);
  // Cycle 23 Batch 15 — the store-backed rules of Batches 12 and 14
  _integrationTest('c23_timesheetRangeReader',             test_c23_timesheetRangeReader);
  _integrationTest('c23_kbImagesStoreAndRead',             test_c23_kbImagesStoreAndRead);
}


// ════════════════════════════════════════════════════════════════════════════
//  PURE LOGIC TESTS
// ════════════════════════════════════════════════════════════════════════════

// ── PTO mapping ──

function test_leaveDeduction_sick() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Sick Leave'), { bucket: 'sick', days: 1.0 });
}
function test_leaveDeduction_halfDayMorning() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Half Day - Morning'), { bucket: 'annual', days: 0.5 });
}
function test_leaveDeduction_halfDayAfternoon() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Half Day - Afternoon'), { bucket: 'annual', days: 0.5 });
}
function test_leaveDeduction_fullDay() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Full Day'), { bucket: 'annual', days: 1.0 });
}
function test_leaveDeduction_personalDay() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Personal Day'), { bucket: 'annual', days: 1.0 });
}
function test_leaveDeduction_other() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Other'), { bucket: 'annual', days: 1.0 });
}
function test_leaveDeduction_unpaid_noDeduction() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Unpaid Leave'), { bucket: null, days: 0 });
}
function test_leaveDeduction_caseInsensitive() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('SICK LEAVE'),         { bucket: 'sick',   days: 1.0 });
  _assertEq(getLeaveDeduction_('half day - morning'), { bucket: 'annual', days: 0.5 });
  _assertEq(getLeaveDeduction_('  Sick Leave  '),     { bucket: 'sick',   days: 1.0 });
}
function test_leaveDeduction_unknownDefaultsAnnual() {
  _assertSuiteCaller_();
  _assertEq(getLeaveDeduction_('Custom Holiday'), { bucket: 'annual', days: 1.0 });
  _assertEq(getLeaveDeduction_(''),               { bucket: 'annual', days: 1.0 });
}

// ── Timezone conversion ──

function test_convertDateTime_PHT_to_CDT() {
  _assertSuiteCaller_();
  // May 17 2026 is in CDT (US daylight). Manila 09:00 → UTC 01:00 → Chicago 20:00 prev day.
  const conv = convertDateTime_('2026-05-17', '09:00:00', 'Asia/Manila', 'America/Chicago');
  _assertEq(conv.date, '2026-05-16', 'PHT 09:00 May 17 → CDT May 16');
  _assertEq(conv.time, '20:00:00',    'PHT 09:00 May 17 → 20:00 CDT');
}

function test_convertDateTime_IST_to_CDT() {
  _assertSuiteCaller_();
  // IST is UTC+5:30. Kolkata 14:30 → UTC 09:00 → Chicago 04:00 CDT.
  const conv = convertDateTime_('2026-05-17', '14:30:00', 'Asia/Kolkata', 'America/Chicago');
  _assertEq(conv.date, '2026-05-17');
  _assertEq(conv.time, '04:00:00');
}

function test_convertDateTime_sameTz_identity() {
  _assertSuiteCaller_();
  const conv = convertDateTime_('2026-05-17', '10:00:00', 'Asia/Kolkata', 'Asia/Kolkata');
  _assertEq(conv.date, '2026-05-17');
  _assertEq(conv.time, '10:00:00');
}

function test_convertDateTime_roundTrip() {
  _assertSuiteCaller_();
  const orig = '15:30:00';
  const c1 = convertDateTime_('2026-05-17', orig, 'Asia/Manila', 'America/Chicago');
  const c2 = convertDateTime_(c1.date, c1.time, 'America/Chicago', 'Asia/Manila');
  _assertEq(c2.date, '2026-05-17', 'Round-trip preserves date');
  _assertEq(c2.time, orig,         'Round-trip preserves time');
}

function test_convertDateTime_dateRolls() {
  _assertSuiteCaller_();
  // Late-night PHT → previous-day CDT
  const conv = convertDateTime_('2026-05-17', '02:00:00', 'Asia/Manila', 'America/Chicago');
  _assertEq(conv.date, '2026-05-16', 'PHT 02:00 → CDT previous day');
}

function test_convertAuditTs_format() {
  _assertSuiteCaller_();
  const result = convertAuditTs_('2026-05-17 14:30:00', 'Asia/Kolkata', 'America/Chicago');
  // 14:30 IST May 17 = 04:00 CDT May 17 → "May 17, 4:00 AM"
  _assertEq(result, 'May 17, 4:00 AM');
}

function test_tzAbbr() {
  _assertSuiteCaller_();
  _assertEq(tzAbbr_('Asia/Kolkata'),    'IST');
  _assertEq(tzAbbr_('Asia/Manila'),     'PHT');
  _assertEq(tzAbbr_('America/Chicago'), 'CST');
  _assertEq(tzAbbr_('America/New_York'),'EST');
  _assertEq(tzAbbr_('Unknown/Zone'),    'Unknown/Zone');  // passthrough
}

function test_fmtDateTz() {
  _assertSuiteCaller_();
  const d = new Date(Date.UTC(2026, 4, 17, 1, 0, 0));  // May 17 2026 01:00 UTC
  _assertEq(fmtDateTz_(d, 'Asia/Manila'),     '2026-05-17');  // 09:00 PHT
  _assertEq(fmtDateTz_(d, 'America/Chicago'), '2026-05-16');  // 20:00 CDT prev day
}

// ── State machine ──

function test_getNextActions_noPunches() {
  _assertSuiteCaller_();
  _assertEq(getNextActions_([]), ['ClockIn', 'Adjust']);
}
function test_getNextActions_afterClockIn() {
  _assertSuiteCaller_();
  _assertEq(getNextActions_([{type:'ClockIn'}]), ['LunchOut','ClockOut','Adjust']);
}
function test_getNextActions_afterLunchOut() {
  _assertSuiteCaller_();
  _assertEq(getNextActions_([{type:'ClockIn'},{type:'LunchOut'}]),
    ['LunchIn','ClockOut','Adjust']);
}
function test_getNextActions_afterLunchIn() {
  _assertSuiteCaller_();
  _assertEq(getNextActions_([{type:'ClockIn'},{type:'LunchOut'},{type:'LunchIn'}]),
    ['LunchOut','ClockOut','Adjust']);  // same as after ClockIn
}
function test_getNextActions_afterClockOut() {
  _assertSuiteCaller_();
  _assertEq(getNextActions_([{type:'ClockIn'},{type:'ClockOut'}]), ['Adjust']);
}

// ── Hours calculation ──

function test_calcHours_basic() {
  _assertSuiteCaller_();
  _assertEqClose(calcHours_('09:00:00','17:00:00',null,null), 8.0);
}
function test_calcHours_withLunch() {
  _assertSuiteCaller_();
  _assertEqClose(calcHours_('09:00:00','17:00:00','12:00:00','13:00:00'), 7.0);
}
function test_calcHours_overnight() {
  _assertSuiteCaller_();
  // 22:00 → 06:00 next day = 8 hours
  _assertEqClose(calcHours_('22:00:00','06:00:00',null,null), 8.0);
}
/** 2026-09-17 broad-scan F-03: timeToMins_ drops seconds, so a clock-in at
 *  09:00:10 and a clock-out at 09:00:45 compared EQUAL and the `<=` wrap paid
 *  a 24-hour day. An equal minute pair is zero hours; the strict overnight
 *  wrap (22:00 → 06:00) is unchanged. */
function test_calcHours_equalMinuteIsZeroNotADay() {
  _assertSuiteCaller_();
  _assertEqClose(calcHours_('09:00:10','09:00:45',null,null), 0.0);
  _assertEqClose(calcHours_('09:00','09:00',null,null), 0.0);
  _assertEqClose(calcHours_('22:00:00','06:00:00',null,null), 8.0);
  _assertEq(managerClockOrderError_({ ClockIn: '09:00', ClockOut: '09:00' }) !== null, true,
    'the manager writers refuse an equal pair');
  _assertEq(managerClockOrderError_({ ClockIn: '22:00', ClockOut: '06:00' }), null,
    'a reversed pair stays the overnight wrap');
  _assertEq(managerClockOrderError_({ ClockIn: '09:00', ClockOut: '' }), null,
    'a single slot is not this rule\'s call');
}
function test_calcHours_overnightWithLunch() {
  _assertSuiteCaller_();
  // 22:00 → 06:00 with 02:00-03:00 lunch = 7 hours
  _assertEqClose(calcHours_('22:00:00','06:00:00','02:00:00','03:00:00'), 7.0);
}
/** Multi-break (operator 2026-09-01). getNextActions_ has always re-offered
 *  Lunch Out after Lunch In, but only the LAST pair used to be deducted, so
 *  every earlier break was silently PAID. The split-shift day below is the
 *  operator's own case: 08:00–21:00 with a 30-minute lunch and a 2-hour
 *  evening gap is 10.5 hours, not the 11.0 the old arithmetic produced. */
function test_calcHours_multipleBreaks() {
  _assertSuiteCaller_();
  _assertEqClose(calcHours_('08:00:00', '21:00:00',
    ['12:00:00', '17:00:00'], ['12:30:00', '19:00:00']), 10.5);
  // Two ordinary lunches deduct BOTH, not just the second.
  _assertEqClose(calcHours_('09:00:00', '17:00:00',
    ['12:00:00', '15:00:00'], ['12:30:00', '15:30:00']), 7.0);
  // An UNPAIRED leave is dropped; the matched pair still counts (INV-176 —
  // one bad break never voids an otherwise-good clock pair).
  _assertEqClose(calcHours_('09:00:00', '17:00:00',
    ['12:00:00', '15:00:00'], ['12:30:00']), 7.5);
  // Overnight ordering: a 01:00 break belongs AFTER a 23:00 one on a 22:00
  // shift, which is why breakPairs_ normalizes onto the shift's timeline.
  _assertEqClose(calcHours_('22:00:00', '06:00:00',
    ['23:00:00', '01:00:00'], ['23:20:00', '01:30:00']), 7 + 1 / 6);
}
/** A3 (cycle 13) — timeToMins_ returns NULL, never NaN, on an unparseable
 *  Timesheet TIME cell. NaN's comparisons are all false, so the old sentinel
 *  made getPunctualityReport score such a day ON TIME and made
 *  `totalHours += calcHours_(...)` NaN out an entire timesheet total. */
function test_timeToMins_nullOnUnparseable() {
  _assertSuiteCaller_();
  _assertEq(timeToMins_('09:30:00'), 570, 'valid HH:mm:ss still parses');
  _assertEq(timeToMins_('9:05'), 545, 'bare H:mm still parses');
  // MUST use a strict === null check, NOT _assertEq: it compares via
  // JSON.stringify, and JSON.stringify(NaN) is the string "null" — so
  // _assertEq(NaN, null) PASSES and the test would be blind to the exact
  // regression it exists to catch.
  // Both rejection paths are covered: no colon, and a colon with non-numeric
  // parts (a list of only the former passes with the isNaN guard deleted).
  ['', '9am', 'abc', 'ab:cd', ':', 'x:30', '09:mm', null, undefined].forEach(function (bad) {
    _assertTrue(timeToMins_(bad) === null, 'unparseable "' + bad + '" must be null, got ' + timeToMins_(bad));
  });
  // calcHours_ propagates the null instead of returning NaN…
  _assertTrue(calcHours_('bogus', '17:00:00', null, null) === null, 'corrupt clock pair → null');
  _assertTrue(calcHours_('09:00:00', 'bogus', null, null) === null, 'corrupt clock-out → null');
  // …but a corrupt LUNCH pair only drops the deduction; the day is still valid.
  _assertEqClose(calcHours_('09:00:00', '17:00:00', 'bogus', '13:00:00'), 8.0);
}

// ── Date math ──

function test_daysBetween_basic() {
  _assertSuiteCaller_();
  _assertEq(daysBetween_('2026-05-10','2026-05-17'), 7);
  _assertEq(daysBetween_('2026-05-17','2026-05-17'), 0);
  _assertEq(daysBetween_('2026-05-17','2026-05-18'), 1);
}
function test_daysBetween_negative() {
  _assertSuiteCaller_();
  _assertEq(daysBetween_('2026-05-17','2026-05-10'), -7);
}
function test_daysBetween_acrossMonth() {
  _assertSuiteCaller_();
  _assertEq(daysBetween_('2026-04-25','2026-05-05'), 10);
}

function test_normalizeType_stripsAdj() {
  _assertSuiteCaller_();
  _assertEq(normalizeType_('ClockIn'),       'ClockIn');
  _assertEq(normalizeType_('ADJ-ClockIn'),   'ClockIn');
  _assertEq(normalizeType_('ADJ-LunchOut'),  'LunchOut');
  _assertEq(normalizeType_(''),              '');
}

// (test_isLastBusinessDayOfMonth was removed in cycle 8 M-1 along with the
// helper: the export gate now fires the morning AFTER the period completes —
// 1st of the month / biweeklyRange.end === yesterday — so the final day's
// afternoon punches exist when the Timesheet is read.)

function test_biweeklyPeriodMath() {
  _assertSuiteCaller_();
  // Replicate the math in getCurrentBiweeklyRange_ to test it deterministically.
  function compute(anchor, todayStr) {
    const anchorMs = new Date(anchor + 'T00:00:00Z').getTime();
    const todayMs  = new Date(todayStr + 'T00:00:00Z').getTime();
    const daysDiff = Math.round((todayMs - anchorMs) / 86400000);
    const idx = Math.floor((daysDiff + 13) / 14);
    const endMs = anchorMs + idx * 14 * 86400000;
    const startMs = endMs - 13 * 86400000;
    return { start: isoFromUtc_(new Date(startMs)), end: isoFromUtc_(new Date(endMs)) };
  }
  _assertEq(compute('2026-01-02','2026-01-02'), { start:'2025-12-20', end:'2026-01-02' });
  _assertEq(compute('2026-01-02','2026-01-15'), { start:'2026-01-03', end:'2026-01-16' });
  _assertEq(compute('2026-01-02','2026-01-16'), { start:'2026-01-03', end:'2026-01-16' });
  _assertEq(compute('2026-01-02','2026-01-17'), { start:'2026-01-17', end:'2026-01-30' });
}

function test_holidays_2026_dates() {
  _assertSuiteCaller_();
  const hols = getUsHolidays_(2026);
  const byName = {};
  hols.forEach(h => { byName[h.name] = h.date; });
  _assertEq(byName["New Year's Day"],            '2026-01-01');  // Thu
  _assertEq(byName['Martin Luther King Jr. Day'],'2026-01-19');  // 3rd Mon
  _assertEq(byName["Presidents' Day"],           '2026-02-16');  // 3rd Mon
  _assertEq(byName['Memorial Day'],              '2026-05-25');  // last Mon
  _assertEq(byName['Juneteenth'],                '2026-06-19');  // Fri
  _assertEq(byName['Labor Day'],                 '2026-09-07');  // 1st Mon
  _assertEq(byName['Columbus Day'],              '2026-10-12');  // 2nd Mon
  _assertEq(byName['Veterans Day'],              '2026-11-11');  // Wed
  _assertEq(byName['Thanksgiving Day'],          '2026-11-26');  // 4th Thu
  _assertEq(byName['Christmas Day'],             '2026-12-25');  // Fri
}

/** H1 (2026-09-17): the ONE company calendar. Drives getCompanyHolidays_
 *  through the per-execution memo (no workbook read, so smoke-safe): the CDR
 *  tab REPLACES the federal list when it holds a range; every other source
 *  shape falls back to getUsHolidays_. */
function test_companyHolidays_tabWinsElseFederal() {
  _assertSuiteCaller_();
  const saved = _cdrHolidaysMemo;
  try {
    _cdrHolidaysMemo = { ranges: [], source: 'no-tab' };
    _assertEq(getCompanyHolidays_(2026).map(h => h.date), getUsHolidays_(2026).map(h => h.date), 'no tab -> the federal list');
    _cdrHolidaysMemo = { ranges: [], source: 'unavailable', error: 'x' };
    _assertEq(getCompanyHolidays_(2026).length, getUsHolidays_(2026).length, 'unreadable workbook -> the federal list (fail-open)');
    _cdrHolidaysMemo = { ranges: [{ from: '2026-11-26', to: '2026-11-27', name: 'Thanksgiving' }, { from: '2026-12-25', to: '2026-12-25', name: 'Christmas' }], source: 'sheet' };
    _assertEq(getCompanyHolidays_(2026).map(h => h.date), ['2026-11-26', '2026-11-27', '2026-12-25'], 'the tab WINS -- Columbus / Veterans Day are not unioned in');
    _assertEq(getCompanyHolidays_(2027).length, 0, 'an unlisted year has no holidays (the dashboard rule; the tab is maintained yearly)');
  } finally { _cdrHolidaysMemo = saved; }
}

/** H1: the previous-workday walk steps over company holidays -- the
 *  morning-after-a-holiday "Yesterday" bug. */
function test_prevWorkdayIso_stepsOverHolidays() {
  _assertSuiteCaller_();
  _assertEq(prevWorkdayIso_('2026-09-08', { '2026-09-07': true }), '2026-09-04', 'Tue after Labor Day -> Fri');
  _assertEq(prevWorkdayIso_('2026-09-08', {}), '2026-09-07', 'empty map -> weekends only');
  _assertEq(metricsWorkdayIsos_('2026-08-31', '2026-09-06', { '2026-09-01': true }).join('|'), '2026-08-31|2026-09-02|2026-09-03|2026-09-04', 'a holiday drops out of the trend axis');
}

/** H2 (2026-09-17): Answer % is the Department Dashboard's formula. */
function test_cdrAnswerPct_isTheDashboardFormula() {
  _assertSuiteCaller_();
  _assertEq(cdrAnswerPct_(8, 2), 80, '8/(8+2)');
  _assertEq(cdrAnswerPct_(8, 1), 89, 'rung is NOT the denominator: 10 rung / 8 ans / 1 missed reads 89, not 80');
  _assertEq(cdrAnswerPct_(11, 1), 92, 'whole percent, like the dashboard cell (91.67 -> 92, never 91.7)');
  _assertEq(cdrAnswerPct_(0, 0), null, 'nothing to divide -> null, never 0 (F-32: 0 reads as every call missed)');
  const saved = _cdrStandardsMemo;
  try {
    _cdrStandardsMemo = { dept: 'CSR', target: null, band: null, teamAvgExcludes: [], source: 'no-tab' };
    const sh = cdrStandardShip_(getCdrDashboardStandard_());
    _assertEq(sh.alertThreshold, null, 'no published standard -> null target (no line, no tone, no badge)');
    _assertEq(sh.standardSource, 'no-tab');
  } finally { _cdrStandardsMemo = saved; }
}

/** H2: the published Team Avg Excludes leave the BENCHMARK, never the totals. */
function test_teamBenchmark_subtractsPublishedExcludes() {
  _assertSuiteCaller_();
  const agents = {
    A: { totalRung: 100, totalAnswered: 90, totalMissed: 10, attSeconds: 200 },
    B: { totalRung: 100, totalAnswered: 80, totalMissed: 20, attSeconds: 100 },
    Mgr: { totalRung: 10, totalAnswered: 10, totalMissed: 0, attSeconds: 50 },
  };
  _assertEq(dashboardTeamAggregate_(agents, 2, ['Mgr']).team.pctAnswered, 85, 'benchmark without the manager');
  _assertEq(dashboardTeamAggregate_(agents, 2).team.pctAnswered, 86, 'with the manager it drifts (180/210 = 85.7 -> 86, a WHOLE percent like the dashboard cell)');
  const ser = metricsTeamAvgSeries_({ '2026-05-15': { a: { v: 80 }, b: { v: 90 }, c: { v: 100 }, Mgr: { v: 100 } } }, ['2026-05-15'], 'v', 3, ['Mgr']);
  _assertEq(ser[0].avg, 90, 'the anonymized series excludes too');
}

/** H2 (integration): the standard against a REAL `Dashboard Standards` tab in
 *  the TEST CDR fixture -- header-name read, own dept row, excludes parsed --
 *  and the endpoints ship it. The tab is deleted after. */
function test_dashboardStandard_readsFixtureTab() {
  _assertSuiteCaller_();
  _withTestCdr_(function () {
    const ss = SpreadsheetApp.openById(_TEST_CDR_SS_ID);
    let tab = ss.getSheetByName(CONFIG.CDR_STANDARDS_TAB);
    if (tab) ss.deleteSheet(tab);
    tab = ss.insertSheet(CONFIG.CDR_STANDARDS_TAB);
    try {
      tab.getRange(1, 1, 3, 6).setValues([
        ['Department', 'Answer Target', 'Amber Band', 'Team Avg Excludes', 'Published At', 'Published By'],
        [cdrDashboardDept_(), 92, 2, _TEST_PH_NAME, '2026-09-17T00:00:00', 'test'],
        ['*', 80, 10, '', '2026-09-17T00:00:00', 'test'],
      ]);
      SpreadsheetApp.flush();
      _cdrStandardsMemo = null;
      const std = getCdrDashboardStandard_();
      _assertEq(std.source, 'sheet');
      _assertEq(std.target, 92); _assertEq(std.band, 2);
      _assertEq(std.teamAvgExcludes, [_TEST_PH_NAME], 'the excludes list parses');
      const my = _asUser(_TEST_INDIA_EMAIL, function () { return getMyMetrics(_TEST_CDR_DATE); });
      _assertEq(my.alertThreshold, 92, 'getMyMetrics ships the published target');
      _assertEq(my.alertBand, 2, '...and its band');
      _assertEq(my.standardSource, 'sheet');
    } finally {
      _cdrStandardsMemo = null;
      try { ss.deleteSheet(tab); } catch (e) {}
    }
  });
}

/** H1 (integration): the reader against a REAL `Company Holidays` tab in the
 *  TEST CDR fixture -- header-name read, a coerced Date cell keyed in the
 *  spreadsheet tz, and the consumers downstream. The tab is deleted after. */
function test_companyHolidays_readsFixtureTab() {
  _assertSuiteCaller_();
  _withTestCdr_(function () {
    const ss = SpreadsheetApp.openById(_TEST_CDR_SS_ID);
    let tab = ss.getSheetByName(CONFIG.CDR_HOLIDAYS_TAB);
    if (tab) ss.deleteSheet(tab);
    tab = ss.insertSheet(CONFIG.CDR_HOLIDAYS_TAB);
    try {
      tab.getRange(1, 1, 1, 4).setValues([['Dates', 'Label', 'Active', 'Notes']]);
      tab.getRange(2, 1, 3, 1).setNumberFormat('@');
      tab.getRange(2, 1, 3, 4).setValues([
        ['2026-11-26..2026-11-27', 'Thanksgiving', '', ''],
        ['2026-01-01', 'parked', 'FALSE', ''],
        ['2026-12-25', 'Christmas', 'TRUE', ''],
      ]);
      // A cell WITHOUT the text pin, as an operator typing a date would leave it:
      // Sheets coerces it to a Date; the reader must key it in the sheet's tz.
      tab.getRange(5, 1).setValue('2026-07-03');
      tab.getRange(5, 2).setValue('Observed 4th');
      SpreadsheetApp.flush();
      _cdrHolidaysMemo = null;
      const out = getCdrCompanyHolidayRanges_();
      _assertEq(out.source, 'sheet');
      _assertEq(out.ranges.map(r => r.from + '..' + r.to).sort(), ['2026-07-03..2026-07-03', '2026-11-26..2026-11-27', '2026-12-25..2026-12-25'], 'parked row skipped; range, plain and coerced cells all parse');
      _assertEq(getCompanyHolidays_(2026).map(h => h.date), ['2026-07-03', '2026-11-26', '2026-11-27', '2026-12-25']);
      _assertEq(prevWorkdayIso_('2026-11-30'), '2026-11-25', 'the Monday after Thanksgiving week looks back to Wednesday');
    } finally {
      _cdrHolidaysMemo = null;
      try { ss.deleteSheet(tab); } catch (e) {}
    }
  });
}

/** Batch PD (integration, cycle 26): the reader against a REAL `Partial Days`
 *  tab in the TEST CDR fixture — six columns as the Department Dashboard
 *  writes them, read three wide: a text date, a coerced Date cell keyed in the
 *  spreadsheet tz, a Credit-1 dismissal, a duplicate — and the marked day
 *  beside the DQE reader's result. The Reason column is filled with a marker
 *  that must appear nowhere in what the app read. The tab is deleted after. */
function test_partialDays_readsFixtureTab() {
  _assertSuiteCaller_();
  _withTestCdr_(function () {
    const ss = SpreadsheetApp.openById(_TEST_CDR_SS_ID);
    let tab = ss.getSheetByName(CONFIG.CDR_PARTIAL_DAYS_TAB);
    if (tab) ss.deleteSheet(tab);
    tab = ss.insertSheet(CONFIG.CDR_PARTIAL_DAYS_TAB);
    try {
      const MARK = 'REASON-MUST-NOT-BE-READ';
      tab.getRange(1, 1, 1, 6).setValues([['Date', 'Agent', 'Credit', 'Reason', 'Added By', 'Added At']]);
      tab.getRange(2, 1, 4, 1).setNumberFormat('@');
      tab.getRange(2, 1, 4, 6).setValues([
        [_TEST_CDR_DATE, _TEST_INDIA_NAME, 0.5, MARK, 'test', '2026-11-16T00:00:00'],
        [_TEST_CDR_DATE, _TEST_INDIA_NAME, 0.25, MARK, 'test', '2026-11-16T00:00:00'],
        ['2026-01-05', _TEST_INDIA_NAME, 1, MARK, 'test', '2026-11-16T00:00:00'],
        ['2026-01-06', '', 0.5, MARK, 'test', '2026-11-16T00:00:00'],
      ]);
      // A date typed without the text pin: Sheets coerces it to a Date.
      tab.getRange(6, 1).setValue('2026-01-07');
      tab.getRange(6, 2).setValue(_TEST_INDIA_NAME);
      tab.getRange(6, 3).setValue(0.75);
      tab.getRange(6, 4).setValue(MARK);
      SpreadsheetApp.flush();
      _cdrPartialMemo = null; _cdrPartialFailed = false;
      const pd = getCdrPartialDays_();
      _assertEq(pd.source, 'sheet');
      _assertEq(pd.kept, 2, 'the first of the duplicate pair and the coerced-date row; the dismissal and the blank agent are no marks');
      const mine = pd.marks[_TEST_INDIA_NAME] || {};
      _assertEq(mine[_TEST_CDR_DATE], 0.5, 'the first row wins');
      _assertEq(mine['2026-01-07'], 0.75, 'a coerced Date cell is keyed in the spreadsheet timezone');
      _assertTrue(JSON.stringify(pd).indexOf(MARK) < 0, 'the Reason column is nowhere in what was read');
      const res = getCdrAgentMetrics_(_TEST_CDR_DATE, _TEST_CDR_DATE, [_TEST_INDIA_NAME]);
      _assertEq((res.partial || {})[_TEST_INDIA_NAME], [[_TEST_CDR_DATE, 0.5]], 'the marked day rides beside the agents map');
      _assertTrue(!('partial' in res.agents[_TEST_INDIA_NAME]), 'and not on the agent');
      _assertTrue(JSON.stringify(res).indexOf(MARK) < 0, 'nor any reason');
    } finally {
      _cdrPartialMemo = null; _cdrPartialFailed = false;
      try { ss.deleteSheet(tab); } catch (e) {}
    }
  });
}

function test_holidays_independenceDay_weekendShift() {
  _assertSuiteCaller_();
  // Jul 4 2026 is Saturday → observed Friday Jul 3
  const hols = getUsHolidays_(2026);
  const ind = hols.find(h => h.name === 'Independence Day');
  _assertEq(ind.date, '2026-07-03', 'Jul 4 Sat → observed Jul 3 Fri');
}


// ════════════════════════════════════════════════════════════════════════════
//  INTEGRATION TESTS
// ════════════════════════════════════════════════════════════════════════════

// ── Helpers used by integration tests ──

function _appendTestPunch(empId, empName, date, time, dir, type) {
  _assertSuiteCaller_();
  getAdpSS_().getSheetByName(CONFIG.ADP_TAB)
    .appendRow([empId, empName, date, time, dir, 'None', 'Missing punch', 'SUBMIT', type]);
}

function _findTimeOffRow(empId, date) {
  _assertSuiteCaller_();
  const rows = getOrCreateTimeOffSheet_().getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][TO.EMP_ID]).trim() === empId
        && normalizeDate_(rows[i][TO.DATE]) === date) {
      return {
        rowIndex: i + 1,
        empName: String(rows[i][TO.EMP_NAME]).trim(),
        type:    String(rows[i][TO.TYPE]),
        notes:   String(rows[i][TO.NOTES]),
        status:  String(rows[i][TO.STATUS]),
        submittedAt: normalizeAuditTs_(rows[i][TO.SUBMITTED_AT]),
      };
    }
  }
  return null;
}

function _countTimesheetRows(empId, date, type) {
  _assertSuiteCaller_();
  const rows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
  let count = 0;
  for (let i = 2; i < rows.length; i++) {
    if (String(rows[i][ADP.EMP_ID]).trim() !== empId) continue;
    if (normalizeDate_(rows[i][ADP.DATE]) !== date) continue;
    if (type && normalizeType_(String(rows[i][ADP.COMMENTS])) !== type) continue;
    count++;
  }
  return count;
}

function _getBalance(empId, bucket) {
  _assertSuiteCaller_();
  const rows = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB).getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === empId) {
      const col = bucket === 'sick' ? EMP.SICK_LEAVE : EMP.ANNUAL_LEAVE;
      return parseFloat(rows[i][col]) || 0;
    }
  }
  return null;
}

// ── findExistingPunch_ ──

function test_findExistingPunch_match() {
  _assertSuiteCaller_();
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', _TEST_DATE_RECENT, '09:00:00', 'IN', 'ClockIn');
  const result = findExistingPunch_(_TEST_INDIA_ID, _TEST_DATE_RECENT, 'ClockIn');
  _assertNotNull(result);
  _assertTrue(result.rowIndex > 0);
}

function test_findExistingPunch_noMatch() {
  _assertSuiteCaller_();
  _assertNull(findExistingPunch_(_TEST_INDIA_ID, '2099-12-31', 'ClockIn'));
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', _TEST_DATE_RECENT, '09:00:00', 'IN', 'ClockIn');
  _assertNull(findExistingPunch_(_TEST_INDIA_ID, _TEST_DATE_RECENT, 'ClockOut'));
  _assertNull(findExistingPunch_('DOES_NOT_EXIST',  _TEST_DATE_RECENT, 'ClockIn'));
}

// ── getTodayPunches_ — same-day back-fill ordering ──

function test_getTodayPunches_sortsOutOfOrderBackfill() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  const today = fmtDateTz_(new Date(), 'Asia/Kolkata');
  // Simulate live punches followed by a same-day back-fill: the lunch
  // adjustments are APPENDED after the ClockOut, so sheet order ≠ time order.
  // Without the chronological sort, the "last punch" would read as LunchIn and
  // live status / getNextActions_ would claim the rep is still working.
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', today, '09:00:00', 'IN',  'ClockIn');
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', today, '17:00:00', 'OUT', 'ClockOut');
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', today, '12:30:00', 'OUT', 'ADJ-LunchOut');
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', today, '13:00:00', 'IN',  'ADJ-LunchIn');
  const { punches } = getTodayPunches_(_TEST_INDIA_ID, 'Asia/Kolkata');
  _assertEq(punches.length, 4, 'All four punches found for today');
  _assertEq(punches.map(p => p.time).join(','),
    '09:00:00,12:30:00,13:00:00,17:00:00', 'Punches sorted chronologically');
  _assertEq(punches[punches.length - 1].type, 'ClockOut',
    'Last punch is ClockOut — back-filled lunch must not flip live status');
}

// ── adjustLeaveBalance_ ──

function test_adjustLeaveBalance_deduct() {
  _assertSuiteCaller_();
  const before = _getBalance(_TEST_INDIA_ID, 'sick');
  const after = adjustLeaveBalance_(_TEST_INDIA_ID, 'sick', -1);
  _assertEqClose(after, before - 1);
  _assertEqClose(_getBalance(_TEST_INDIA_ID, 'sick'), before - 1);
}

function test_adjustLeaveBalance_restore() {
  _assertSuiteCaller_();
  const before = _getBalance(_TEST_INDIA_ID, 'annual');
  adjustLeaveBalance_(_TEST_INDIA_ID, 'annual', -0.5);
  const restored = adjustLeaveBalance_(_TEST_INDIA_ID, 'annual', 0.5);
  _assertEqClose(restored, before);
}

function test_adjustLeaveBalance_invalidatesCache() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  // Read once to populate cache
  _asUser(_TEST_INDIA_EMAIL, () => {
    const info = getEmployeeInfo_();
    _assertEqClose(info.sickLeave, _TEST_INITIAL_SICK);
  });
  // Mutate
  adjustLeaveBalance_(_TEST_INDIA_ID, 'sick', -2);
  // Read again — should reflect new balance
  _asUser(_TEST_INDIA_EMAIL, () => {
    const info = getEmployeeInfo_();
    _assertEqClose(info.sickLeave, _TEST_INITIAL_SICK - 2);
  });
}

function test_adjustLeaveBalance_disabledNoOp() {
  _assertSuiteCaller_();
  // enablePtoTracking is read via getFlag_ since the feature-flag migration —
  // mutating CONFIG.ENABLE_PTO_TRACKING at runtime no longer disables it
  // (the registry default snapshots CONFIG at load). Override via the
  // Script-Property flag store instead.
  _withFeatureFlags_({ enablePtoTracking: false }, () => {
    const before = _getBalance(_TEST_INDIA_ID, 'sick');
    const result = adjustLeaveBalance_(_TEST_INDIA_ID, 'sick', -1);
    _assertNull(result);
    _assertEqClose(_getBalance(_TEST_INDIA_ID, 'sick'), before, 'No change when PTO disabled');
  });
}

// M-1 — a contractor marked PtoEnabled=FALSE (column K) must NOT have their
// balance mutated even when PTO tracking is globally ON. Before the fix,
// adjustLeaveBalance_ gated only on the global flag, so approving a request
// (or a manager filing on their behalf) silently drove the balance negative —
// contradicting S15 / the per-employee opt-out (INV-27). The prior
// ptoEnabled tests only checked that the UI flag is hidden, never the
// deduction, which is how this lived undetected (audit finding N-1).
function test_adjustLeaveBalance_perEmpDisabledNoOp() {
  _assertSuiteCaller_();
  const original = _setEmpPtoEnabled(_TEST_INDIA_ID, 'FALSE');
  try {
    const before = _getBalance(_TEST_INDIA_ID, 'annual');
    const result = adjustLeaveBalance_(_TEST_INDIA_ID, 'annual', -1);
    _assertNull(result, 'Per-employee PTO disable returns null (no balance change)');
    _assertEqClose(_getBalance(_TEST_INDIA_ID, 'annual'), before,
      'Contractor (PtoEnabled=FALSE) balance is never deducted');
  } finally {
    _setEmpPtoEnabled(_TEST_INDIA_ID, original);
  }
}

// ── recordPunch ──

function test_recordPunch_basic() {
  _assertSuiteCaller_();
  // M-1 (cycle 10): start from a clean day — the sort test above leaves
  // today-dated rows ending in ClockOut, which the live sequence guard now
  // correctly rejects a fresh ClockIn against.
  _clearTestState(_TEST_INDIA_ID);
  _asUser(_TEST_INDIA_EMAIL, () => {
    const r = recordPunch('ClockIn', null);
    _assertSuccess(r);
    _assertEq(r.isAdjustment, false);
    _assertTrue(!!r.displayTime);
  });
}

function test_recordPunch_liveSequenceGuard() {
  _assertSuiteCaller_();
  // M-1 (cycle 10): the live path enforces the same getNextActions_ state
  // machine the client renders its buttons from — a stale window (second
  // browser / pinned pop-out) or direct RPC can no longer append a duplicate
  // ClockIn/ClockOut or an out-of-sequence lunch punch. Day state is built
  // via direct row appends (times far in the past) so the min-interval
  // debounce never interferes; adjustments still bypass the guard.
  _clearTestState(_TEST_INDIA_ID);
  const today = fmtDateTz_(new Date(), 'Asia/Kolkata');
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(recordPunch('LunchOut', null), 'Cannot record',
      'LunchOut with no ClockIn today is rejected by the sequence guard');
  });
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', today, '00:01:00', 'IN',  'ClockIn');
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', today, '00:02:00', 'OUT', 'ClockOut');
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(recordPunch('ClockIn', null), 'Cannot record',
      'Duplicate ClockIn after ClockOut is rejected (the stale-window class)');
    _assertFailure(recordPunch('LunchOut', null), 'Cannot record',
      'Lunch punch after ClockOut is rejected');
  });
  _clearTestState(_TEST_INDIA_ID);
}

function test_recordPunch_adjustDedup() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  // Pre-existing ClockIn for the test user
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', _TEST_DATE_RECENT, '09:00:00', 'IN', 'ClockIn');
  _assertEq(_countTimesheetRows(_TEST_INDIA_ID, _TEST_DATE_RECENT, 'ClockIn'), 1);
  // Adjust it (employee immediate-adjust is flag-gated since #4a — enable for
  // the duration so the legacy update-in-place path is exercised)
  _withFeatureFlags_({ employeeImmediateAdjust: true }, () => {
    _asUser(_TEST_INDIA_EMAIL, () => {
      const r = recordPunch('ClockIn', { date: _TEST_DATE_RECENT, time: '08:55', reason: 'corrected' });
      _assertSuccess(r);
    });
  });
  // Should still be exactly ONE row (updated in place, not appended)
  _assertEq(_countTimesheetRows(_TEST_INDIA_ID, _TEST_DATE_RECENT, 'ClockIn'), 1,
    'Adjust should update in place, not duplicate');
}

function test_recordPunch_rejectsBadTimeFormat() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(
      recordPunch('ClockIn', { date: _TEST_DATE_RECENT, time: '9:00', reason: '' }),
      'Invalid time format'
    );
    _assertFailure(
      recordPunch('ClockIn', { date: _TEST_DATE_RECENT, time: '25:00', reason: '' }),
      'Invalid time format'
    );
    _assertFailure(
      recordPunch('ClockIn', { date: _TEST_DATE_RECENT, time: 'abc', reason: '' }),
      'Invalid time format'
    );
  });
}

function test_recordPunch_rejectsBadDateFormat() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(
      recordPunch('ClockIn', { date: '05/17/2026', time: '09:00', reason: '' }),
      'Invalid date format'
    );
    _assertFailure(
      recordPunch('ClockIn', { date: '2026-5-17', time: '09:00', reason: '' }),
      'Invalid date format'
    );
  });
}

function test_recordPunch_rejectsFutureDate() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(
      recordPunch('ClockIn', { date: _TEST_DATE_FUTURE, time: '09:00', reason: 'future' }),
      'future'
    );
  });
}

function test_recordPunch_rejectsBeyondWindow() {
  _assertSuiteCaller_();
  // Date 60 days back, beyond the 30-day window. Flag enabled so the window
  // check (not the #4a immediate-adjust gate) is what rejects.
  const d = new Date(); d.setDate(d.getDate() - 60);
  const oldDate = Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
  _withFeatureFlags_({ employeeImmediateAdjust: true }, () => {
    _asUser(_TEST_INDIA_EMAIL, () => {
      _assertFailure(
        recordPunch('ClockIn', { date: oldDate, time: '09:00', reason: 'long ago' }),
        'within the last'
      );
    });
  });
}

function test_recordPunch_rejectsUnknownType() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(recordPunch('Nope', null), 'Unknown punch type');
  });
}

function test_recordPunch_reasonRequiredOldAdj() {
  _assertSuiteCaller_();
  _withFeatureFlags_({ employeeImmediateAdjust: true }, () => {
    _asUser(_TEST_INDIA_EMAIL, () => {
      // 14 days back, no reason → rejected
      _assertFailure(
        recordPunch('ClockIn', { date: _TEST_DATE_OLD, time: '09:00', reason: '' }),
        'reason is required'
      );
    });
  });
}

// #4a — submit a request (no punch written), manager approves → ADJ punch
// appears, and a re-approve is rejected (transition guard).
function test_punchAdjust_submitApproveWritesPunch() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  let sub;
  _asUser(_TEST_PH_EMAIL, () => {
    sub = submitPunchAdjustRequests([{ date: _TEST_DATE_RECENT, time: '17:30', punchType: 'ClockOut', reason: 'forgot' }]);
  });
  _assertSuccess(sub);
  _assertEq(sub.count, 1, 'one request submitted');
  _assertNull(findExistingPunch_(_TEST_PH_ID, _TEST_DATE_RECENT, 'ClockOut'), 'no punch before approval');

  let pend;
  _asUser(_TEST_MGR_EMAIL, () => { pend = managerGetPendingAdjustments(); });
  const req = (pend.requests || []).filter(function (r) { return r.empId === _TEST_PH_ID && r.punchType === 'ClockOut'; })[0];
  _assertNotNull(req, 'request appears in the manager queue');

  let appr;
  _asUser(_TEST_MGR_EMAIL, () => { appr = updatePunchAdjustStatus(req.reqId, 'Approved'); });
  _assertSuccess(appr);
  _assertNotNull(findExistingPunch_(_TEST_PH_ID, _TEST_DATE_RECENT, 'ClockOut'), 'ADJ punch written on approval');

  let appr2;
  _asUser(_TEST_MGR_EMAIL, () => { appr2 = updatePunchAdjustStatus(req.reqId, 'Approved'); });
  _assertEq(appr2.success, false, 're-approve rejected (no longer pending)');
}

// Cycle 26 DS1 — a rep asks that a time set from app activity be confirmed.
// Filing changes nothing; a manager's approval moves column J from Inferred
// to Confirmed and leaves the time alone. A request that does not match the
// day is refused at submit.
function test_punchAdjust_confirmRequestMovesOnlyTheMark() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  const clockIn = () => {
    const rows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
    for (let i = rows.length - 1; i >= 2; i--) {
      if (String(rows[i][ADP.EMP_ID]).trim() !== _TEST_PH_ID) continue;
      if (normalizeDate_(rows[i][ADP.DATE]) !== _TEST_DATE_RECENT) continue;
      if (normalizeType_(String(rows[i][ADP.COMMENTS])) !== 'ClockIn') continue;
      return { mark: String(rows[i][ADP.INFERRED] || '').trim(), time: normalizeTime_(rows[i][ADP.TIME]).substring(0, 5) };
    }
    return null;
  };
  try {
    _asUser(_TEST_MGR_EMAIL, () => {
      _assertSuccess(managerSaveDay(_TEST_PH_ID, _TEST_DATE_RECENT,
        { ClockIn: '07:56', ClockOut: '17:00', breaks: [], inferred: { ClockIn: true, ClockOut: false } }, 'DS1 fixture'));
    });
    _assertEq(clockIn().mark, ADP_INFERRED_MARK, 'the fixture Clock In is marked inferred');
    let sub;
    _asUser(_TEST_PH_EMAIL, () => {
      _assertFailure(submitPunchAdjustRequests([{ date: _TEST_DATE_RECENT, time: '08:30', punchType: 'ClockIn', action: 'confirm' }]), 'is now 07:56');
      _assertFailure(submitPunchAdjustRequests([{ date: _TEST_DATE_RECENT, time: '17:00', punchType: 'ClockOut', action: 'confirm' }]), 'not marked');
      sub = submitPunchAdjustRequests([{ date: _TEST_DATE_RECENT, time: '07:56', punchType: 'ClockIn', action: 'confirm' }]);
    });
    _assertSuccess(sub);
    _assertEq(clockIn().mark, ADP_INFERRED_MARK, 'filed, not applied — the time is still inferred');
    let pend;
    _asUser(_TEST_MGR_EMAIL, () => { pend = managerGetPendingAdjustments(); });
    const req = (pend.requests || []).filter(function (r) { return r.empId === _TEST_PH_ID && r.action === 'confirm'; })[0];
    _assertNotNull(req, 'the confirm request is in the manager queue, named as one');
    const before = _countAuditRows(_TEST_PH_ID, 'PunchConfirm');
    let appr;
    _asUser(_TEST_MGR_EMAIL, () => { appr = updatePunchAdjustStatus(req.reqId, 'Approved'); });
    _assertSuccess(appr);
    const after = clockIn();
    _assertEq(after.mark, ADP_CONFIRMED_MARK, 'approved: column J reads Confirmed');
    _assertEq(after.time, '07:56', 'and the time did not move');
    _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchConfirm'), before + 1, 'one PunchConfirm audit row');
    _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_RECENT, null), 2, 'no punch was written');
  } finally {
    _clearTestState(_TEST_PH_ID);
  }
}

function test_punchAdjust_batchInvalidRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  _asUser(_TEST_PH_EMAIL, () => {
    const r = submitPunchAdjustRequests([
      { date: _TEST_DATE_RECENT, time: '09:00', punchType: 'ClockIn', reason: '' },
      { date: _TEST_DATE_RECENT, time: '25:99', punchType: 'ClockOut', reason: '' },
    ]);
    _assertEq(r.success, false, 'batch rejected when any entry is invalid');
  });
  let mine;
  _asUser(_TEST_PH_EMAIL, () => { mine = getMyPunchAdjustRequests(); });
  _assertEq((mine.requests || []).length, 0, 'no rows written when the batch is rejected');
}

function test_punchAdjust_nonManagerRejected() {
  _assertSuiteCaller_();
  _asUser(_TEST_PH_EMAIL, () => {
    const r = updatePunchAdjustStatus('nonexistent', 'Approved');
    _assertEq(r.success, false, 'non-manager cannot approve');
    _assertContains(r.error, 'Manager access required');
    const q = managerGetPendingAdjustments();
    _assertNotNull(q.error, 'non-manager cannot read the queue');
  });
}

// P11 — duplicate guards (INV-94 family) on the adjustment queue.
function test_punchAdjust_duplicatePendingRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _asUser(_TEST_INDIA_EMAIL, () => {
    // (a) duplicate (date, punchType) within ONE batch
    _assertFailure(submitPunchAdjustRequests([
      { date: _TEST_DATE_RECENT, time: '09:00', punchType: 'ClockIn', reason: '' },
      { date: _TEST_DATE_RECENT, time: '09:05', punchType: 'ClockIn', reason: '' },
    ]), 'Duplicate adjustment in this batch');
    // (b) duplicate of an EXISTING Pending request
    _assertSuccess(submitPunchAdjustRequests([
      { date: _TEST_DATE_RECENT, time: '09:00', punchType: 'ClockIn', reason: '' },
    ]), 'first request lands');
    _assertFailure(submitPunchAdjustRequests([
      { date: _TEST_DATE_RECENT, time: '09:10', punchType: 'ClockIn', reason: '' },
    ]), 'already have a pending');
    // (c) a DIFFERENT punch type on the same date is still allowed
    _assertSuccess(submitPunchAdjustRequests([
      { date: _TEST_DATE_RECENT, time: '17:00', punchType: 'ClockOut', reason: '' },
    ]), 'different punch type is not a duplicate');
  });
  _clearTestState(_TEST_INDIA_ID);
}

// P11 — approval-time re-validation of the adjust window (a request that aged
// past the window in the queue must not write a punch the submit-time check
// would have rejected).
/** B3 (2026-09-01): a resume request reopens a day the rep has already clocked
 *  out of — by CONVERTING the clock-out into a break rather than deleting it,
 *  so the hours they were away are unpaid. Deleting it would silently pay the
 *  gap, which is the whole reason this is not a delete.
 *
 *  Walks the contract against the real sheet: refuse without a clock-out,
 *  refuse a backwards resume time, then approve and assert the conversion. */
function test_punchAdjust_resumeConvertsClockOut() {
  _assertSuiteCaller_();
  const date = _TEST_DATE_OLD;
  const clearRequests = () => _clearRowsByEmp(
    getAdpSS_().getSheetByName(CONFIG.PUNCH_ADJUST_TAB), _TEST_PH_ID, PAR.EMP_ID, 2);
  _clearPunchesForDay(_TEST_PH_ID, date);
  clearRequests();
  const emp = lookupEmployeeById_(_TEST_PH_ID);

  // No clock-out yet → refused by name, and nothing is queued.
  _asUser(emp.email, () => {
    const r = submitPunchAdjustRequests([
      { date: date, time: '19:00', punchType: 'ClockOut', action: 'resume', reason: 'back at work' }]);
    _assertFailure(r, 'no Clock Out');
  });

  // Give the day a shift, then a backwards resume time is refused too.
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(managerSaveDay(_TEST_PH_ID, date,
      { ClockIn: '08:00', ClockOut: '17:00', breaks: [] }, 'fixture'));
  });
  _asUser(emp.email, () => {
    const r = submitPunchAdjustRequests([
      { date: date, time: '16:00', punchType: 'ClockOut', action: 'resume', reason: 'too early' }]);
    _assertFailure(r, 'must be after the Clock Out');
  });

  // The real request queues, and the manager sees it AS a resume.
  let reqId = '';
  _asUser(emp.email, () => {
    _assertSuccess(submitPunchAdjustRequests([
      { date: date, time: '19:00', punchType: 'ClockOut', action: 'resume', reason: 'called back in' }]));
  });
  _asUser(_TEST_MGR_EMAIL, () => {
    const q = managerGetPendingAdjustments();
    const mine = (q.requests || []).filter(r => r.empId === _TEST_PH_ID && r.date === date);
    _assertEq(mine.length, 1, 'one pending resume');
    _assertEq(mine[0].action, 'resume', 'the queue row knows it is a resume');
    _assertEq(mine[0].endTime, '', 'no finish filed yet');
    reqId = mine[0].reqId;
    // T3 (cycle 22): this day has ENDED, and no finish was filed — approving
    // would convert the clock-out and leave the day with none (INCOMPLETE, 0 h;
    // the rep cannot clock out of a past day live). Refused before any write.
    _assertFailure(updatePunchAdjustStatus(reqId, 'Approved'), 'no finish time was filed');
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, date, 'ClockOut'), 1, 'the refused approval wrote nothing');

  // The rep files their finish the ordinary way — Adjust → Clock Out. It
  // ATTACHES to the pending resume (it used to be refused as a duplicate), and
  // a finish before the resume time is refused by name.
  _asUser(emp.email, () => {
    _assertFailure(submitPunchAdjustRequests([
      { date: date, time: '18:30', punchType: 'ClockOut', action: 'set', reason: 'finished' }]), 'must be after the time you resumed');
    const r = submitPunchAdjustRequests([{ date: date, time: '21:00', punchType: 'ClockOut', action: 'set', reason: 'finished' }]);
    _assertSuccess(r);
    _assertEq(r.attachedToResume, 1, 'the finish rode the resume request, not a second one');
  });
  _asUser(_TEST_MGR_EMAIL, () => {
    const mine = (managerGetPendingAdjustments().requests || []).filter(r => r.empId === _TEST_PH_ID && r.date === date);
    _assertEq(mine.length, 1, 'still ONE pending request');
    _assertEq(mine[0].endTime, '21:00', 'carrying the filed finish');
    _assertSuccess(updatePunchAdjustStatus(reqId, 'Approved'));
  });

  // THE ASSERTION THIS EXISTS FOR: the clock-out is GONE as a clock-out and
  // present as a break at the SAME time, with the resume time closing it — and
  // (T3) the filed finish is the day's ONE clock-out.
  _assertEq(_countTimesheetRows(_TEST_PH_ID, date, 'ClockOut'), 1,
    'the 17:00 clock-out was converted; the one left is the 21:00 finish');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, date, 'LunchOut'), 1,
    'it became a break leave');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, date, 'LunchIn'), 1,
    'and the resume time closed it');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, date, 'ClockIn'), 1,
    'the original clock-in is untouched');

  // The hours reflect the unpaid gap: 08:00–17:00 worked, away 17:00–19:00,
  // back 19:00–21:00 — 11 hours, and a COMPLETE day. Before T3 a past-day
  // approval left it open, INCOMPLETE and paying 0 h.
  const ts = _asUser(_TEST_MGR_EMAIL, () => getEmployeeTimesheetForManager(_TEST_PH_ID, date, date));
  const day = (ts.days || []).find(d => d.date === date);
  _assertTrue(!!day, 'the day is readable');
  _assertTrue(day.isIncomplete !== true, 'the resumed day is closed by the filed finish');
  _assertEqClose(Number(day.hoursWorked), 11, 0.01, '9 h + 2 h — the 2 h away is unpaid');

  clearRequests();
  _clearPunchesForDay(_TEST_PH_ID, date);
}

function test_punchAdjust_approveAgedPastWindowRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  const sheet = getOrCreatePunchAdjustSheet_();
  const d = new Date();
  d.setDate(d.getDate() - (CONFIG.ADJUST_WINDOW_DAYS + 10));
  const oldDate = Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const reqId = Utilities.getUuid();
  // Fabricate the aged Pending row directly — submitPunchAdjustRequests would
  // (correctly) refuse to create it.
  sheet.appendRow([reqId, _TEST_INDIA_ID, 'Test India User', oldDate, 'ClockIn', '09:00', 'aged in queue', 'Pending', '2026-01-01 00:00:00']);
  try {
    const r = _asUser(_TEST_MGR_EMAIL, () => updatePunchAdjustStatus(reqId, 'Approved'));
    _assertFailure(r, 'older than the', 'aged request cannot be approved');
    _assertEq(_countTimesheetRows(_TEST_INDIA_ID, oldDate, 'ClockIn'), 0, 'no punch was written');
    const r2 = _asUser(_TEST_MGR_EMAIL, () => updatePunchAdjustStatus(reqId, 'Denied'));
    _assertSuccess(r2, 'deny path still works for an aged request');
  } finally {
    _clearTestState(_TEST_INDIA_ID);
  }
}

// Toggle — employee immediate adjust is server-gated by employeeImmediateAdjust.
function test_recordPunch_immediateAdjustGatedByFlag() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  const props = PropertiesService.getScriptProperties();
  const saved = _stashProp_('CN_FEATURE_FLAGS');
  try {
    props.deleteProperty('CN_FEATURE_FLAGS');   // flag off (default)
    let r1;
    _asUser(_TEST_PH_EMAIL, () => { r1 = recordPunch('ClockIn', { date: _TEST_DATE_RECENT, time: '09:00', reason: '' }); });
    _assertEq(r1.success, false, 'immediate adjust blocked when flag off');
    _assertContains(r1.error, 'turned off');
    props.setProperty('CN_FEATURE_FLAGS', JSON.stringify({ employeeImmediateAdjust: true }));
    let r2;
    _asUser(_TEST_PH_EMAIL, () => { r2 = recordPunch('ClockOut', { date: _TEST_DATE_RECENT, time: '17:00', reason: '' }); });
    _assertSuccess(r2);
  } finally {
    _unstashProp_('CN_FEATURE_FLAGS');
  }
}

// #4b — manager multi-day adjust applies the slot times additively across the
// whole range (one punch per day here).
function test_managerSaveDayRange_appliesAcrossDays() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  const isoCt = function (offsetDays) {
    return Utilities.formatDate(new Date(Date.now() + offsetDays * 86400000), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  };
  // The window deliberately ENDS YESTERDAY. It used to end today, which made
  // this test TIME-OF-DAY DEPENDENT and silently flaky since cycle 9: the L-4
  // guard rejects a same-day slot time that is still in the FUTURE in the
  // TARGET employee's tz, and the target here is PH (Asia/Manila) while the
  // range is computed in CONFIG.TIMEZONE (Asia/Kolkata) — so a run before
  // 09:00 Manila failed on a correct guard. Nothing about INV-108 (additive
  // application across days) needs today to be in the window; the guard itself
  // is pinned deterministically by the sibling test below.
  const from = isoCt(-3), to = isoCt(-1);
  let res;
  _asUser(_TEST_MGR_EMAIL, () => {
    // Cycle 28 F76: `true` = also write on weekends and company holidays. This
    // test is about the additive apply across days (INV-108), and its three
    // days are whatever the calendar gives the day the suite runs.
    res = managerSaveDayRange(_TEST_PH_ID, from, to, { ClockIn: '09:00', LunchOut: '', LunchIn: '', ClockOut: '' }, 'range test', true);
  });
  _assertSuccess(res);
  _assertEq(res.daysTouched, 3, 'three days in the inclusive range');
  _assertEq(res.punchesWritten, 3, 'one punch written per day');
  _assertNotNull(findExistingPunch_(_TEST_PH_ID, from, 'ClockIn'), 'ClockIn written on the from-date');
  _assertNotNull(findExistingPunch_(_TEST_PH_ID, to, 'ClockIn'), 'ClockIn written on the to-date');
}

/** INV-05 / cycle-9 L-4 — a range ending TODAY must reject a slot time that is
 *  still in the future in the TARGET employee's tz. This guard had NO test: the
 *  only thing exercising it was the accidental, time-of-day-dependent failure
 *  of the sibling test above, which is not coverage. Deterministic by deriving
 *  the future time FROM the target's own clock; honestly SKIPs near midnight
 *  there (cycle-8 M-14: a skip is recorded as SKIP, never as a pass). */
function test_managerSaveDayRange_rejectsFutureTimeToday() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  const emp = lookupEmployeeById_(_TEST_PH_ID);
  if (!emp) { _skipTest('PH test employee not provisioned'); }
  const tz = empTz_(emp);
  const nowHour = parseInt(Utilities.formatDate(new Date(), tz, 'H'), 10);
  if (nowHour > 21) { _skipTest('within 2h of midnight in ' + tz + ' — no headroom for a same-day future time'); }
  const todayThere = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const futureHH = String(nowHour + 2).padStart(2, '0') + ':00';
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDayRange(_TEST_PH_ID, todayThere, todayThere,
      { ClockIn: futureHH, LunchOut: '', LunchIn: '', ClockOut: '' }, 'future guard test', true);   // F76: today may be a Saturday
    _assertEq(r.success, false, 'a future same-day slot time is rejected');
    _assertContains(r.error, 'future time today');
  });
  // The SAME range with a past time must still be accepted — otherwise the
  // guard would be rejecting on the date rather than the time.
  const pastHH = String(Math.max(0, nowHour - 1)).padStart(2, '0') + ':00';
  _asUser(_TEST_MGR_EMAIL, () => {
    const ok = managerSaveDayRange(_TEST_PH_ID, todayThere, todayThere,
      { ClockIn: pastHH, LunchOut: '', LunchIn: '', ClockOut: '' }, 'past time control', true);
    _assertSuccess(ok);
  });
}

function test_managerSaveDayRange_nonManagerRejected() {
  _assertSuiteCaller_();
  _asUser(_TEST_PH_EMAIL, () => {
    const r = managerSaveDayRange(_TEST_PH_ID, '2099-01-01', '2099-01-02', { ClockIn: '09:00' }, '');
    _assertEq(r.success, false, 'non-manager rejected');
    _assertContains(r.error, 'Manager access required');
  });
}

// #8 — reconcile pass: manager-gated; backfills a hand-entered row (content
// but no noteId) with a UUID + dates, idempotent, content untouched.
function test_reconcileCallNotes_nonManagerRejected() {
  _assertSuiteCaller_();
  // F1/F2 — reconcile is a trigger handler, so its gate is the MANAGER_EMAILS
  // assertManagerCaller_ (throws), matching the other trigger-gate tests, NOT
  // the emp.isAdmin return-{error} gate it briefly carried under #102/INV-136.
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { reconcileCallNotes(); });
  }, 'manager access required', 'Non-manager should not be able to reconcile');
}

function test_reconcileCallNotes_backfillsHandEntered() {
  _assertSuiteCaller_();
  const emp = lookupEmployeeById_(_TEST_INDIA_ID);
  if (!emp || !emp.callNotesSheetId) { _skipTest('India call-notes Sheet not provisioned'); }
  const sheet = getCallNotesSheet_(emp);
  const row = new Array(CN_HEADERS.length).fill('');
  row[CN.CALLER] = 'Hand Entered Caller';
  row[CN.ISSUE]  = 'typed directly into the sheet';
  sheet.appendRow(row);
  const appended = sheet.getLastRow();
  // reconcileCallNotes is a TRIGGER handler gated on MANAGER_EMAILS
  // (assertManagerCaller_, INV-44/INV-109) — NOT the roster isManager column. In
  // production the nightly trigger runs as the installer, who IS in MANAGER_EMAILS;
  // mirror that by adding the (roster-only) test manager to the property for the
  // run, restored after. (The roster gate that the test manager satisfies is no
  // longer the reconcile gate — cycle-6 F1/F2 fix.)
  const props = PropertiesService.getScriptProperties();
  const prevMgr = _stashProp_('MANAGER_EMAILS');
  props.setProperty('MANAGER_EMAILS', (prevMgr ? prevMgr + ',' : '') + _TEST_MGR_EMAIL);
  try {
    let res;
    _asUser(_TEST_MGR_EMAIL, function () { res = reconcileCallNotes(); });
    _assertSuccess(res);
    _assertTrue(res.rowsBackfilled >= 1, 'at least one hand-entered row backfilled');
    const after = sheet.getRange(appended, 1, 1, CN_HEADERS.length).getValues()[0];
    _assertTrue(String(after[CN.NOTE_ID]).trim().length > 0, 'noteId assigned');
    _assertEq(String(after[CN.CALLER]).trim(), 'Hand Entered Caller', 'content untouched');
    // Idempotent: re-run keeps the same noteId (row now has one → skipped).
    let res2;
    _asUser(_TEST_MGR_EMAIL, function () { res2 = reconcileCallNotes(); });
    const after2 = sheet.getRange(appended, 1, 1, CN_HEADERS.length).getValues()[0];
    _assertEq(String(after2[CN.NOTE_ID]).trim(), String(after[CN.NOTE_ID]).trim(), 'noteId stable on re-run (idempotent)');
  } finally {
    _unstashProp_('MANAGER_EMAILS');
    sheet.deleteRow(appended);   // tidy within the run (cleanupTestData also wipes the test Notes tab)
  }
}

// Auto-provision (INV-110): non-manager is rejected before any Drive write.
function test_provisionCallNotesSheet_nonManagerRejected() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, function () {
    const r = provisionCallNotesSheet(_TEST_INDIA_ID);
    _assertNotNull(r.error, 'non-manager rejected');
    _assertContains(r.error, 'Admin access required');
  });
}

// Auto-provision is idempotent: a rep who already has a Sheet is returned
// unchanged and NO new Spreadsheet is created (never clobbers existing history).
// The India test employee is enrolled by setupTestEnvironment, so this exercises
// the no-clobber branch without littering Drive with a fresh Sheet.
function test_provisionCallNotesSheet_idempotentNoClobber() {
  _assertSuiteCaller_();
  const emp = lookupEmployeeById_(_TEST_INDIA_ID);
  if (!emp || !emp.callNotesSheetId) { _skipTest('India call-notes Sheet not provisioned'); }
  const before = emp.callNotesSheetId;
  let res;
  _asUser(_TEST_MGR_EMAIL, function () { res = provisionCallNotesSheet(_TEST_INDIA_ID); });
  _assertSuccess(res);
  _assertTrue(res.alreadyEnrolled === true, 'already-enrolled rep returns alreadyEnrolled');
  _assertEq(res.sheetId, before, 'existing sheetId is NOT clobbered');
  invalidateRosterCache_();
  const after = lookupEmployeeById_(_TEST_INDIA_ID);
  _assertEq(after.callNotesSheetId, before, 'column L unchanged after a no-clobber provision');
}

function test_recordPunch_reasonAcceptedOldAdj() {
  _assertSuiteCaller_();
  _withFeatureFlags_({ employeeImmediateAdjust: true }, () => {
    _asUser(_TEST_INDIA_EMAIL, () => {
      // 14 days back, WITH reason → accepted
      const r = recordPunch('ClockIn', {
        date: _TEST_DATE_OLD, time: '09:00', reason: 'forgot to punch in'
      });
      _assertSuccess(r);
    });
  });
}

// ── submitTimeOffRequest ──

function test_submitTimeOff_createsRow() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);   // hermetic: dup-date guard now rejects a 2nd same-date submit (H1)
  _asUser(_TEST_INDIA_EMAIL, () => {
    const r = submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', 'doctor visit');
    _assertSuccess(r);
  });
  const row = _findTimeOffRow(_TEST_INDIA_ID, _TEST_DATE_FUTURE);
  _assertNotNull(row, 'Time-off row should exist');
  _assertEq(row.type, 'Full Day');
  _assertEq(row.status, 'Pending');
}

function test_submitTimeOff_rejectsBadDate() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(submitTimeOffRequest('05/17/2026', 'Full Day', ''), 'Invalid date');
    // Cycle-11 L-11 — sanity horizon: a typo'd far-future year / deep-past
    // date is rejected instead of creating an invisible balance-deducting row.
    _assertFailure(submitTimeOffRequest('2062-07-24', 'Full Day', ''), 'more than a year ahead');
    _assertFailure(submitTimeOffRequest('2020-01-01', 'Full Day', ''), 'in the past');
  });
}

// H1 — a second request for a date that already has a Pending (or Approved)
// row is rejected, so dual approval can't double-deduct the balance.
function test_submitTimeOff_duplicateDateRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', 'first'));
    _assertFailure(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', 'dupe'),
      'already have a pending or approved');
  });
  // Exactly one row should exist for that emp+date.
  const ss = getAdpSS_();
  const rows = ss.getSheetByName(CONFIG.TIMEOFF_TAB).getDataRange().getValues();
  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][TO.EMP_ID]).trim() === _TEST_INDIA_ID
        && normalizeDate_(rows[i][TO.DATE]) === _TEST_DATE_FUTURE) count++;
  }
  _assertEq(count, 1, 'Duplicate same-date request must not create a 2nd row');
}

// M1 — an unrecognized leave type is rejected rather than silently defaulting
// to annual/1.0 in getLeaveDeduction_.
function test_submitTimeOff_invalidTypeRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Half Day', ''), 'Invalid leave type');
    _assertFailure(submitTimeOffRequest(_TEST_DATE_FUTURE, '', ''), 'Invalid leave type');
  });
}

// ── submitTimeOffRange (operator 2026-08-18, multi-day requests) ──
// Weekend skip + ATOMIC INV-94 dup rejection + span/order/type guards. One
// Pending row per WEEKDAY in the range; a conflict on ANY day writes NOTHING.
function test_submitTimeOffRange_weekendSkipAtomicCaps() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  // A future Monday ≥14 days out — stable whatever day the suite runs. ONE
  // TIMEZONE FRAME throughout (the cycle-14 lesson, properly this time): the
  // first-ever run of this test (2026-08-21, afternoon CT) failed because the
  // Monday anchor came from base.getDay() in the SCRIPT tz (Chicago) while the
  // labels were formatted in CONFIG.TIMEZONE (Kolkata, ~+10.5h) — any run
  // after ~13:30 Chicago shifted every label +1 day, so the "sat..sun" range
  // was really Sun..Mon and the server CORRECTLY wrote the Monday. Day-of-week
  // and labels both come from formatDate in CONFIG.TIMEZONE now; day steps are
  // exact 24h ms (Kolkata has no DST).
  const base = new Date(Date.now() + 14 * 86400000);
  while (Utilities.formatDate(base, CONFIG.TIMEZONE, 'EEE') !== 'Mon') base.setTime(base.getTime() + 86400000);
  const iso = (n) => Utilities.formatDate(new Date(base.getTime() + n * 86400000), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const mon = iso(0), fri = iso(4), sat = iso(5), sun = iso(6), nextMon = iso(7);
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(submitTimeOffRange('05/17/2026', fri, 'Full Day', ''), 'Invalid date');
    _assertFailure(submitTimeOffRange(fri, mon, 'Full Day', ''), 'on or before');
    _assertFailure(submitTimeOffRange(mon, iso(40), 'Full Day', ''), 'Range too long');
    _assertFailure(submitTimeOffRange(mon, fri, 'Half Day', ''), 'Invalid leave type');
    _assertFailure(submitTimeOffRange(sat, sun, 'Full Day', ''), 'only weekend');
    // Happy path: Mon..next-Mon = 8 calendar days → 6 weekday rows, 2 skipped.
    const r = submitTimeOffRange(mon, nextMon, 'Full Day', 'trip');
    _assertSuccess(r);
    _assertEq(r.count, 6, '6 weekday rows written');
    _assertEq(r.skippedWeekendDays, 2, '2 weekend days skipped');
    // Atomic dup: an overlapping range (fri..Tue) conflicts on fri + nextMon —
    // the WHOLE batch rejects and the non-conflicting Tue is NOT written.
    _assertFailure(submitTimeOffRange(fri, iso(8), 'Full Day', ''),
      'already have a pending or approved');
  });
  const rows = getAdpSS_().getSheetByName(CONFIG.TIMEOFF_TAB).getDataRange().getValues();
  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][TO.EMP_ID]).trim() !== _TEST_INDIA_ID) continue;
    const d = normalizeDate_(rows[i][TO.DATE]);
    if (d >= mon && d <= iso(8)) count++;
  }
  _assertEq(count, 6, 'exactly the 6 weekday rows — the atomic reject added nothing');
  _clearTestState(_TEST_INDIA_ID);
}

// ── cancelTimeOffRequest ──

function test_cancelTimeOff_pendingDeletes() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);   // hermetic: dup-date guard now rejects a 2nd same-date submit (H1)
  // Submit
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', 'vacation'));
  });
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  _assertNotNull(row);
  // Cancel (as same employee)
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(cancelTimeOffRequest(_TEST_DATE_FUTURE, row.submittedAt));
  });
  // Row should be gone
  _assertNull(_findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE), 'Row should be deleted');
}

function test_cancelTimeOff_approvedRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);   // hermetic: dup-date guard now rejects a 2nd same-date submit (H1)
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', ''));
  });
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Approved'));
  });
  _asUser(_TEST_PH_EMAIL, () => {
    _assertFailure(cancelTimeOffRequest(_TEST_DATE_FUTURE, row.submittedAt), 'Only pending');
  });
}

// ── updateTimeOffStatus (PTO math heart) ──

function test_updateTimeOff_approveDeductsAnnual() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', ''));
  });
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  const before = _getBalance(_TEST_PH_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Approved');
    _assertSuccess(r);
    _assertEqClose(r.newBalance, before - 1);
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 1, 'Annual deducted by 1');
}

// Cycle-11 M-1 — the INV-94 dup-guard on the STATUS-CHANGE path: flipping an
// old Denied row to Approved while another Approved row exists for the same
// date must be rejected (it was the last creator of the double-deduct
// signature getPtoReconciliation detects after the fact).
function test_updateTimeOff_dupApproveRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  // Row A: submit + deny.
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', 'first'));
  });
  const rowA = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, rowA.submittedAt, 'Denied'));
  });
  // Row B: re-submit (Denied doesn't block, INV-94) + approve. The sleep
  // guarantees B's SubmittedAt differs from A's (it is the row-match key).
  Utilities.sleep(1100);
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', 'second'));
  });
  let rowBSubmittedAt = null;
  const toRows = getAdpSS_().getSheetByName(CONFIG.TIMEOFF_TAB).getDataRange().getValues();
  for (let i = 1; i < toRows.length; i++) {
    if (String(toRows[i][TO.EMP_ID]).trim() === _TEST_PH_ID
        && normalizeDate_(toRows[i][TO.DATE]) === _TEST_DATE_FUTURE
        && normalizeAuditTs_(toRows[i][TO.SUBMITTED_AT]) !== rowA.submittedAt) {
      rowBSubmittedAt = normalizeAuditTs_(toRows[i][TO.SUBMITTED_AT]);
    }
  }
  _assertNotNull(rowBSubmittedAt, 'second request row located');
  const before = _getBalance(_TEST_PH_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, rowBSubmittedAt, 'Approved'));
    // The M-1 guard: approving the old Denied row alongside the Approved one
    // must be rejected, and the balance must not move again.
    _assertFailure(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, rowA.submittedAt, 'Approved'),
      'already has another');
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 1,
    'exactly one deduction — the duplicate approve must not double-deduct');
}

function test_updateTimeOff_approveDeductsSick() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  // Sick Leave is no longer creatable via the submit whitelist (INV-95), but the
  // sick BUCKET machinery is intentionally kept for legacy rows (INV-17). Write a
  // Pending sick row DIRECTLY (bypassing the whitelist) to prove the
  // Pending->Approved transition still deducts from the sick bucket.
  const submittedAt = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
  getOrCreateTimeOffSheet_().appendRow(
    [_TEST_PH_ID, _TEST_PH_NAME, _TEST_DATE_FUTURE, 'Sick Leave', 'legacy', 'Pending', submittedAt]);
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  const before = _getBalance(_TEST_PH_ID, 'sick');
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Approved'));
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'sick'), before - 1, 'Sick deducted by 1');
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), _TEST_INITIAL_ANNUAL, 'Annual untouched');
}

function test_updateTimeOff_revertRestores() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', ''));
  });
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Approved'));
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), _TEST_INITIAL_ANNUAL - 1);
  // Revert
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Denied'));
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), _TEST_INITIAL_ANNUAL, 'Balance restored');
}

function test_updateTimeOff_pendingToDenied_noChange() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', ''));
  });
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  const before = _getBalance(_TEST_PH_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Denied'));
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before,
    'Pending→Denied should not change balance');
}

function test_updateTimeOff_halfDay_deductsHalf() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Half Day - Morning', ''));
  });
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  const before = _getBalance(_TEST_PH_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Approved'));
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 0.5);
}

function test_updateTimeOff_nonManagerRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  _asUser(_TEST_PH_EMAIL, () => {
    _assertSuccess(submitTimeOffRequest(_TEST_DATE_FUTURE, 'Full Day', ''));
  });
  const row = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  // Try to approve as a non-manager
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(
      updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, row.submittedAt, 'Approved'),
      'Manager access required'
    );
  });
  // Status should still be Pending
  const stillPending = _findTimeOffRow(_TEST_PH_ID, _TEST_DATE_FUTURE);
  _assertEq(stillPending.status, 'Pending');
}

// ── deletePunch ──

function test_deletePunch_withinWindow() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', _TEST_DATE_RECENT, '09:00:00', 'IN', 'ClockIn');
  _assertEq(_countTimesheetRows(_TEST_INDIA_ID, _TEST_DATE_RECENT, 'ClockIn'), 1);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(deletePunch(_TEST_INDIA_ID, _TEST_DATE_RECENT, '09:00:00', 'ClockIn'));
  });
  _assertEq(_countTimesheetRows(_TEST_INDIA_ID, _TEST_DATE_RECENT, 'ClockIn'), 0);
}

function test_deletePunch_beyondWindowRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  const d = new Date(); d.setDate(d.getDate() - 20);
  const oldDate = Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', oldDate, '09:00:00', 'IN', 'ClockIn');
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(
      deletePunch(_TEST_INDIA_ID, oldDate, '09:00:00', 'ClockIn'),
      'older than'
    );
  });
  // Row should still exist
  _assertEq(_countTimesheetRows(_TEST_INDIA_ID, oldDate, 'ClockIn'), 1);
}

function test_deletePunch_notFound() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(
      deletePunch(_TEST_INDIA_ID, _TEST_DATE_RECENT, '09:00:00', 'ClockIn'),
      'not found'
    );
  });
}

function test_deletePunch_nonManagerRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _appendTestPunch(_TEST_INDIA_ID, 'Test India User', _TEST_DATE_RECENT, '09:00:00', 'IN', 'ClockIn');
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(
      deletePunch(_TEST_INDIA_ID, _TEST_DATE_RECENT, '09:00:00', 'ClockIn'),
      'Manager access required'
    );
  });
  _assertEq(_countTimesheetRows(_TEST_INDIA_ID, _TEST_DATE_RECENT, 'ClockIn'), 1, 'Row preserved');
}

// ── getManagerDashboard shape ──

function test_managerDashboard_returnsExpectedShape() {
  _assertSuiteCaller_();
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = getManagerDashboard();
    _assertTrue(!r.error, 'No error: ' + r.error);
    _assertNotNull(r.liveStatus,     'liveStatus present');
    _assertNotNull(r.pending,        'pending present');
    _assertNotNull(r.missedPunches,  'missedPunches present');
    _assertNotNull(r.recentPunches,  'recentPunches present');
    _assertNotNull(r.recentAudits,   'recentAudits present');
    _assertNotNull(r.mgrTzAbbr,      'mgrTzAbbr present');
    _assertEq(typeof r.mgrDeleteWindowDays, 'number', 'mgrDeleteWindowDays is number');
    _assertEq(typeof r.ptoEnabled, 'boolean', 'ptoEnabled is boolean');
    _assertTrue(Array.isArray(r.liveStatus));
    _assertTrue(Array.isArray(r.recentPunches));
  });
}

// ── Bounded audit read (Bug 3 regression) ──

function test_boundedAuditRead() {
  _assertSuiteCaller_();
  // Generate 25 test audit entries
  const testEmp = { id: _TEST_INDIA_ID, name: 'Test India User', email: _TEST_INDIA_EMAIL };
  for (let i = 0; i < 25; i++) {
    writeAuditLog_(testEmp, 'BoundedReadTest', _TEST_DATE_RECENT, '12:00:00', false, 0, 'audit-' + i);
  }
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = getManagerDashboard();
    _assertEq(r.recentAudits.length, 20,
      `Bounded read should return exactly 20 entries, got ${r.recentAudits.length}`);
  });
}

// ── Timezone fallback ──

function test_emptyTimezone_fallsBackToConfig() {
  _assertSuiteCaller_();
  // Temporarily blank out the timezone column for TEST_IN_001
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  let targetRow = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === _TEST_INDIA_ID) { targetRow = i + 1; break; }
  }
  _assertTrue(targetRow > 0);
  const original = sheet.getRange(targetRow, EMP.TIMEZONE + 1).getValue();
  sheet.getRange(targetRow, EMP.TIMEZONE + 1).setValue('');
  invalidateRosterCache_();
  try {
    _asUser(_TEST_INDIA_EMAIL, () => {
      const info = getEmployeeInfo_();
      _assertEq(info.timezone, CONFIG.TIMEZONE, 'Blank tz falls back to CONFIG.TIMEZONE');
    });
  } finally {
    sheet.getRange(targetRow, EMP.TIMEZONE + 1).setValue(original);
    invalidateRosterCache_();
  }
}

function test_emptyLeaveBalance_treatedAsZero() {
  _assertSuiteCaller_();
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  let targetRow = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === _TEST_INDIA_ID) { targetRow = i + 1; break; }
  }
  const origA = sheet.getRange(targetRow, EMP.ANNUAL_LEAVE + 1).getValue();
  const origS = sheet.getRange(targetRow, EMP.SICK_LEAVE + 1).getValue();
  sheet.getRange(targetRow, EMP.ANNUAL_LEAVE + 1).setValue('');
  sheet.getRange(targetRow, EMP.SICK_LEAVE + 1).setValue('');
  invalidateRosterCache_();
  try {
    _asUser(_TEST_INDIA_EMAIL, () => {
      const info = getEmployeeInfo_();
      _assertEq(info.annualLeave, 0);
      _assertEq(info.sickLeave, 0);
    });
  } finally {
    sheet.getRange(targetRow, EMP.ANNUAL_LEAVE + 1).setValue(origA);
    sheet.getRange(targetRow, EMP.SICK_LEAVE + 1).setValue(origS);
    invalidateRosterCache_();
  }
}

// ── installAutomationTriggers auth gate (Bug 6) ──

function test_installAutomationTriggers_nonManagerThrows() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertThrows(() => installAutomationTriggers(), 'managers');
  });
}


// ════════════════════════════════════════════════════════════════════════════
//  NEW-ENDPOINT TESTS (post-sync coverage backfill)
// ════════════════════════════════════════════════════════════════════════════

// ── Pure-logic helpers: timeDiffSeconds_ + normalizeTime_ (smoke) ──

function test_timeDiffSeconds_positive() {
  _assertSuiteCaller_();
  _assertEq(timeDiffSeconds_('09:00:00', '09:00:30'), 30);
  _assertEq(timeDiffSeconds_('09:00:00', '09:01:00'), 60);
  _assertEq(timeDiffSeconds_('09:00:00', '10:00:00'), 3600);
}

function test_timeDiffSeconds_negative() {
  _assertSuiteCaller_();
  // Earlier > later signals "skip the window check" (treated as different day).
  _assertTrue(timeDiffSeconds_('09:00:30', '09:00:00') < 0,
    'later before earlier yields negative');
}

function test_timeDiffSeconds_HHmmFormat() {
  _assertSuiteCaller_();
  // Accepts strings without seconds.
  _assertEq(timeDiffSeconds_('09:00', '09:01'), 60);
  _assertEq(timeDiffSeconds_('09:00:00', '09:01'), 60);
}

function test_timeDiffSeconds_invalidInput() {
  _assertSuiteCaller_();
  // Returns -1 (caller treats as "skip the window check") for non-time inputs.
  _assertEq(timeDiffSeconds_('abc', '09:00:00'), -1);
  _assertEq(timeDiffSeconds_('', ''), -1);
}

function test_normalizeTime_passthroughString() {
  _assertSuiteCaller_();
  _assertEq(normalizeTime_('09:00:00'), '09:00:00');
  _assertEq(normalizeTime_('14:30:00'), '14:30:00');
  _assertEq(normalizeTime_('  09:00:00  '), '09:00:00', 'Whitespace trimmed');
  _assertEq(normalizeTime_(''), '', 'Empty string passes through');
}

function test_normalizeTime_DateObject() {
  _assertSuiteCaller_();
  // Construct a Date and verify it formats to HH:mm:ss. Exact value depends on
  // the spreadsheet's timezone, so we assert format and idempotence only.
  const d = new Date(2026, 4, 17, 9, 30, 0);
  const result = normalizeTime_(d);
  _assertTrue(/^\d{2}:\d{2}:\d{2}$/.test(result),
    `Should match HH:mm:ss, got "${result}"`);
  _assertEq(normalizeTime_(d), result, 'Idempotent across calls');
}


// ── Helpers shared by new integration tests ──

function _empTzToday(empTz) {
  _assertSuiteCaller_();
  return Utilities.formatDate(new Date(), empTz, 'yyyy-MM-dd');
}
function _empTzNow(empTz) {
  _assertSuiteCaller_();
  return Utilities.formatDate(new Date(), empTz, 'HH:mm:ss');
}

function _findLatestAuditNote(empId, action) {
  _assertSuiteCaller_();
  // Walks audit log bottom-up; returns the notes column for the most-recent
  // matching (empId, action) row, or null if none. Audit columns are:
  // 0=timestamp, 1=empId, 2=empName, 3=empEmail, 4=action,
  // 5=punchDate, 6=punchTime, 7=isAdj, 8=daysBack, 9=notes, 10=callerEmail
  const rows = getOrCreateAuditSheet_().getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][1]).trim() === empId
        && String(rows[i][4]).trim() === action) {
      return String(rows[i][9] || '');
    }
  }
  return null;
}

function _setEmpPtoEnabled(empId, value) {
  _assertSuiteCaller_();
  // Sets column K (EMP.PTO_ENABLED) and returns the original value so callers
  // can restore in finally. Invalidates the roster cache on each write.
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === empId) {
      const cell = sheet.getRange(i + 1, EMP.PTO_ENABLED + 1);
      const original = cell.getValue();
      cell.setValue(value);
      invalidateRosterCache_();
      return original;
    }
  }
  throw new Error('Employee not found in Employees sheet: ' + empId);
}


function _setEmpSchedule(empId, value) {
  _assertSuiteCaller_();
  // Sets column O (EMP.SCHEDULE — Turn D per-rep shift override) and returns
  // the original so callers restore in finally. Mirrors _setEmpPtoEnabled.
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === empId) {
      const cell = sheet.getRange(i + 1, EMP.SCHEDULE + 1);
      const original = cell.getValue();
      cell.setValue(value);
      invalidateRosterCache_();
      return original;
    }
  }
  throw new Error('Employee not found in Employees sheet: ' + empId);
}

// Turn D — per-rep shift override (roster column O): a valid override drives
// the schedule shipped to the client (ribbon/countdown) and used by coverage/
// punctuality; a garbage cell falls back to the per-tz CONFIG.SHIFT_SCHEDULE
// (fail-safe); breaks always come from the per-tz schedule.
function test_perRepSchedule_overrideAndFallback() {
  _assertSuiteCaller_();
  const original = _setEmpSchedule(_TEST_INDIA_ID, '9:15-17:45');
  try {
    let emp = lookupEmployeeById_(_TEST_INDIA_ID);
    _assertEq(emp.scheduleRaw, '9:15-17:45', 'roster carries the raw override cell');
    const tz = safeTimezone_(emp.timezone);
    let sched = empShiftSchedule_(emp, tz);
    _assertEq(sched.startMin, 555, 'override start 9:15');
    _assertEq(sched.lengthMin, 510, 'override length 8.5h');
    _assertTrue(sched.override === true, 'override flagged');
    const base = getShiftSchedule_(tz);
    _assertEq(JSON.stringify(sched.breaks), JSON.stringify(base.breaks), 'breaks still come from the per-tz schedule');
    // The client-shipped schedule reflects it too.
    const state = _asUser(_TEST_INDIA_EMAIL, function () { return getEmployeeState(); });
    _assertEq(state.schedule.startMin, 555, 'getEmployeeState ships the override');

    // Garbage cell -> per-tz fallback, never a broken schedule.
    _setEmpSchedule(_TEST_INDIA_ID, '17:00-9:00');   // overnight = invalid
    emp = lookupEmployeeById_(_TEST_INDIA_ID);
    sched = empShiftSchedule_(emp, tz);
    _assertEq(sched.startMin, base.startMin, 'invalid override falls back to the per-tz start');
    _assertEq(sched.lengthMin, base.lengthMin, 'invalid override falls back to the per-tz length');
    _assertTrue(!sched.override, 'fallback not flagged as override');
  } finally {
    _setEmpSchedule(_TEST_INDIA_ID, original);
  }
}

// ── recordPunch min-interval debounce (INV-22) ──

function test_recordPunch_minIntervalRejectsRapidLive() {
  _assertSuiteCaller_();
  // Two back-to-back live punches: the second should be rejected. Uses _TEST_PH
  // because prior tests don't punch them live, so we know the only "previous
  // punch today" is the one this test just wrote.
  _asUser(_TEST_PH_EMAIL, () => {
    const r1 = recordPunch('ClockIn', null);
    _assertSuccess(r1, 'First live punch should succeed');
    _assertFailure(recordPunch('LunchOut', null), 'just',
      'Second live punch within 30s should be rejected with a "just Xs ago" message');
  });
}

function test_recordPunch_minIntervalAllowsAdjustment() {
  _assertSuiteCaller_();
  // Adjustments bypass the debounce check (isAdj branch is excluded). Even with
  // a fresh live punch in the recent history, an adjustment for a past date
  // should succeed. (Flag-gated since #4a — enabled for the duration.)
  _withFeatureFlags_({ employeeImmediateAdjust: true }, () => {
    _asUser(_TEST_PH_EMAIL, () => {
      const r = recordPunch('ClockOut', {
        date: _TEST_DATE_RECENT, time: '17:00', reason: '',
      });
      _assertSuccess(r, 'Adjustment should bypass min-interval');
      _assertEq(r.isAdjustment, true);
    });
  });
}


// ── selfDeletePunch (INV-23) ──

function test_selfDeletePunch_withinWindow() {
  _assertSuiteCaller_();
  // Pre-position a punch at "now" for the manager test user, then self-undo it.
  // Operator 2026-09-04: this test used to rely on "no prior test targets
  // _TEST_MGR" for its clean state — a killed twin run left one stray ClockIn
  // for the manager dated today and the count read 2. Clear like every other
  // stateful test does.
  _clearTestState(_TEST_MGR_ID);
  const empTz = 'America/Chicago';
  const today = _empTzToday(empTz);
  const time  = _empTzNow(empTz);
  _appendTestPunch(_TEST_MGR_ID, 'Test US Manager', today, time, 'IN', 'ClockIn');
  _assertEq(_countTimesheetRows(_TEST_MGR_ID, today, 'ClockIn'), 1, 'Punch was inserted');

  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(selfDeletePunch(today, time, 'ClockIn'));
  });

  _assertEq(_countTimesheetRows(_TEST_MGR_ID, today, 'ClockIn'), 0, 'Row removed');
  _assertNotNull(_findLatestAuditNote(_TEST_MGR_ID, 'PunchSelfUndo'),
    'PunchSelfUndo audit row should exist');
}

function test_selfDeletePunch_beyondWindow() {
  _assertSuiteCaller_();
  // The time-window check fires before any row scan — no need to pre-position.
  const empTz = 'America/Chicago';
  const today = _empTzToday(empTz);
  const past = new Date(Date.now() - 6 * 60 * 1000);  // 6 min ago, beyond 5-min window
  const oldTime = Utilities.formatDate(past, empTz, 'HH:mm:ss');

  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(selfDeletePunch(today, oldTime, 'ClockIn'), 'within',
      'Should reject with "Self-undo only works within X minutes" message');
  });
}

function test_selfDeletePunch_rejectsAdjustment() {
  _assertSuiteCaller_();
  // Insert an adjustment punch (ADJ-ClockIn in COMMENTS). Self-undo must reject
  // even though date+time+type match — leaving adjustments to go through Adjust
  // preserves the audit trail.
  _clearTestState(_TEST_MGR_ID);   // 2026-09-04: same residue class as withinWindow (read 3, not 1)
  const empTz = 'America/Chicago';
  const today = _empTzToday(empTz);
  const time  = _empTzNow(empTz);
  _appendTestPunch(_TEST_MGR_ID, 'Test US Manager', today, time, 'IN', 'ADJ-ClockIn');

  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(selfDeletePunch(today, time, 'ClockIn'), 'adjustment');
  });

  // Row should still exist
  _assertEq(_countTimesheetRows(_TEST_MGR_ID, today, 'ClockIn'), 1,
    'Adjustment row not removed by self-undo attempt');
}

function test_selfDeletePunch_rejectsOtherDay() {
  _assertSuiteCaller_();
  // Date check fires before any row scan — no need to pre-position a row.
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(
      selfDeletePunch(_TEST_DATE_RECENT, '09:00:00', 'ClockIn'),
      'today'
    );
  });
}

function test_selfDeletePunch_unknownType() {
  _assertSuiteCaller_();
  // Punch-type validation fires before date/time/scan logic.
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(selfDeletePunch('2026-05-19', '09:00:00', 'Nope'),
      'Invalid punch type');
  });
}


// ── managerSubmitTimeOff (INV-25) ──

function test_managerSubmitTimeOff_pendingFlow() {
  _assertSuiteCaller_();
  // Submit without auto-approve. Verify return + balance untouched.
  _clearTestState(_TEST_INDIA_ID);   // hermetic: dup-date guard now rejects a 2nd same-date submit (H1)
  const before = _getBalance(_TEST_INDIA_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSubmitTimeOff(
      _TEST_INDIA_ID, _TEST_DATE_FUTURE, 'Full Day', 'mgr-filed', false
    );
    _assertSuccess(r);
    _assertEq(r.status, 'Pending');
    _assertNull(r.newBalance, 'No balance change when not auto-approving');
  });
  _assertEqClose(_getBalance(_TEST_INDIA_ID, 'annual'), before,
    'Balance unchanged on pending');
}

function test_managerSubmitTimeOff_autoApproveDeducts() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);   // hermetic: dup-date guard now rejects a 2nd same-date submit (H1)
  const before = _getBalance(_TEST_PH_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSubmitTimeOff(
      _TEST_PH_ID, _TEST_DATE_FUTURE, 'Full Day', '', true
    );
    _assertSuccess(r);
    _assertEq(r.status, 'Approved');
    _assertEqClose(r.newBalance, before - 1);
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 1,
    'Annual deducted by 1 on auto-approve');
}

function test_managerSubmitTimeOff_autoApproveHalfDay() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);   // hermetic: dup-date guard now rejects a 2nd same-date submit (H1)
  const before = _getBalance(_TEST_PH_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSubmitTimeOff(
      _TEST_PH_ID, _TEST_DATE_FUTURE, 'Half Day - Morning', '', true
    );
    _assertSuccess(r);
    _assertEqClose(r.newBalance, before - 0.5);
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 0.5);
}

function test_managerSubmitTimeOff_nonManagerRejected() {
  _assertSuiteCaller_();
  // Even though _TEST_INDIA is the target, calling as them must be rejected.
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(
      managerSubmitTimeOff(_TEST_PH_ID, _TEST_DATE_FUTURE, 'Full Day', '', false),
      'Manager access required'
    );
  });
}

function test_managerSubmitTimeOff_badDateRejected() {
  _assertSuiteCaller_();
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(
      managerSubmitTimeOff(_TEST_PH_ID, '05/17/2026', 'Full Day', '', false),
      'Invalid date format'
    );
  });
}

function test_managerSubmitTimeOff_employeeNotFound() {
  _assertSuiteCaller_();
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(
      managerSubmitTimeOff('TEST_NOPE_999', _TEST_DATE_FUTURE, 'Full Day', '', false),
      'Employee not found'
    );
  });
}

// H1 — the manager-filed path is guarded too: it can't stack a second
// active request on a date the employee already has Pending/Approved.
function test_managerSubmitTimeOff_duplicateDateRejected() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(managerSubmitTimeOff(_TEST_PH_ID, _TEST_DATE_FUTURE, 'Full Day', '', false));
    _assertFailure(
      managerSubmitTimeOff(_TEST_PH_ID, _TEST_DATE_FUTURE, 'Full Day', '', true),
      'already has a pending or approved'
    );
  });
}

// B1 — getPtoReconciliation flags a rep with two Approved rows on one date
// (the H1 double-deduct signature) and quantifies the over-charge. The submit
// endpoints now block duplicates (INV-94), so the rows are appended directly.
function test_getPtoReconciliation_detectsDoubleDeduct() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  const sheet = getOrCreateTimeOffSheet_();
  const sa = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
  sheet.appendRow([_TEST_PH_ID, 'Test PH User', _TEST_DATE_FUTURE, 'Full Day', '', 'Approved', sa]);
  sheet.appendRow([_TEST_PH_ID, 'Test PH User', _TEST_DATE_FUTURE, 'Full Day', '', 'Approved', sa + ' b']);
  let res;
  _asUser(_TEST_MGR_EMAIL, () => { res = getPtoReconciliation(); });
  _assertNotNull(res && res.reps, 'reconciliation returns reps');
  const row = (res.reps || []).filter(function (r) { return r.empId === _TEST_PH_ID; })[0];
  _assertNotNull(row, 'PH flagged for drift');
  _assertEqClose(row.overAnnual, 1.0, 0.001, 'over-charged exactly 1 annual day');
  _assertEq(row.dates.length, 1, 'one duplicate date');
}

function test_getPtoReconciliation_nonManagerRejected() {
  _assertSuiteCaller_();
  _asUser(_TEST_PH_EMAIL, () => {
    const r = getPtoReconciliation();
    _assertNotNull(r.error, 'non-manager gets an error');
    _assertContains(r.error, 'Manager access required');
  });
}

// B1 corrector — credits the over-charge, neutralizes the duplicate row, and a
// re-run is a no-op (idempotent). Reproduce the H1 damage realistically: two
// Pending rows (appended directly since submit blocks dups now), both Approved
// via updateTimeOffStatus → double-deduct, then reconcile.
function test_fixPtoReconciliation_creditsAndIdempotent() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_PH_ID);
  const sheet = getOrCreateTimeOffSheet_();
  // CYCLE 11 M-1 / INV-94 — the dup-date guard runs on the →Approved transition
  // and excludes ONLY the row being approved. So TWO Pending rows on one date
  // make even the FIRST approval fail: approving row 1 sees row 2 sitting
  // Pending on the same date and refuses. (The earlier fix here assumed only
  // the SECOND call was blocked; it was not, and the test still failed.)
  //
  // The fixture must therefore never hold two ACTIVE rows on the date at the
  // moment it calls the endpoint. It builds the H1 damage the way it actually
  // exists in production instead: ONE legitimate approval through the front
  // door, then a LEGACY duplicate written straight to the sheet (pre-INV-94
  // rows are exactly that) with its deduction applied by hand.
  // fixPtoReconciliation does not care how the rows got there — it re-scans
  // in-lock and keys on the (rep, date) Approved-row count.
  //
  // M-1's own rejection is covered by test_updateTimeOff_dupApproveRejected;
  // duplicating it here would only re-introduce the two-active-rows state this
  // test has to avoid.
  sheet.appendRow([_TEST_PH_ID, 'Test PH User', _TEST_DATE_FUTURE, 'Full Day', '', 'Pending', '2099-01-01 09:00:00']);
  SpreadsheetApp.flush();
  // Sheets coerces the appended SubmittedAt string to a Date; updateTimeOffStatus
  // matches normalizeAuditTs_(cell) (M1), so read the key BACK the same way the
  // production flow does (the dashboard sends the normalized string to the
  // client, which echoes it on approve).
  const pendingRow = sheet.getLastRow();
  const sa1 = normalizeAuditTs_(sheet.getRange(pendingRow, TO.SUBMITTED_AT + 1).getValue());
  const before = _getBalance(_TEST_PH_ID, 'annual');
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(updateTimeOffStatus(_TEST_PH_ID, _TEST_DATE_FUTURE, sa1, 'Approved'));
  });
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 1.0, 0.001, 'the legitimate approval deducted 1');
  // Forge the legacy duplicate: an already-Approved row plus the deduction it
  // would have taken before the guard existed. adjustLeaveBalance_ invalidates
  // the roster cache itself.
  sheet.appendRow([_TEST_PH_ID, 'Test PH User', _TEST_DATE_FUTURE, 'Full Day', '', 'Approved', '2099-01-01 09:00:01']);
  SpreadsheetApp.flush();
  adjustLeaveBalance_(_TEST_PH_ID, 'annual', -1.0);
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 2.0, 0.001, 'double-deducted by 2');

  let res;
  _asUser(_TEST_MGR_EMAIL, () => { res = fixPtoReconciliation(_TEST_PH_ID); });
  _assertSuccess(res);
  _assertEq(res.fixed, true, 'reported a fix');
  _assertEqClose(res.creditedAnnual, 1.0, 0.001, 'credited 1 annual day');
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 1.0, 0.001, 'balance corrected to a single deduction');

  // Idempotent: reconciliation now clean, and a second fix credits nothing.
  let recon;
  _asUser(_TEST_MGR_EMAIL, () => { recon = getPtoReconciliation(); });
  const stillFlagged = (recon.reps || []).filter(function (r) { return r.empId === _TEST_PH_ID; })[0];
  _assertNull(stillFlagged, 'no longer flagged after the fix');
  let res2;
  _asUser(_TEST_MGR_EMAIL, () => { res2 = fixPtoReconciliation(_TEST_PH_ID); });
  _assertSuccess(res2);
  _assertEq(res2.fixed, false, 'second fix is a no-op (idempotent)');
  _assertEqClose(_getBalance(_TEST_PH_ID, 'annual'), before - 1.0, 0.001, 'balance unchanged by the no-op');
}

function test_fixPtoReconciliation_nonManagerRejected() {
  _assertSuiteCaller_();
  _asUser(_TEST_PH_EMAIL, () => {
    const r = fixPtoReconciliation(_TEST_PH_ID);
    _assertEq(r.success, false, 'non-manager rejected');
    _assertContains(r.error, 'Manager access required');
  });
}

// ── Batch L — Timesheet sheet doctor ────────────────────────────────────────
// Detector finds a same-(emp, date, type) duplicate + an inverted in/out
// pair; the fix (SCOPED to the test employee so it can never collapse a real
// rep's rows mid-test) keeps the LAST appended row — the same row
// findExistingPunch_/managerSaveDay use (INV-155) — and is idempotent.
// Rows use a PAST date (in the 92-day window) so today's live-state tests
// (sequence guard, dashboards) are untouched.
function test_sheetDoctor_detectsAndCollapsesDuplicates() {
  _assertSuiteCaller_();
  const d = new Date(); d.setDate(d.getDate() - 10);
  const date = fmtDateTz_(d, CONFIG.MANAGER_TIMEZONE);
  const emp = { id: _TEST_INDIA_ID, name: 'Test India User' };
  // Two ClockIn rows (a duplicate group) + an inverted clock pair (out
  // before in) + an inverted LUNCH pair (return before leave).
  appendToAdpSheet_(emp, date, '09:00:00', 'IN',  'ClockIn');
  appendToAdpSheet_(emp, date, '09:05:00', 'IN',  'ClockIn');
  appendToAdpSheet_(emp, date, '05:00:00', 'OUT', 'ClockOut');   // reads as overnight (C3 wrap)
  appendToAdpSheet_(emp, date, '13:00:00', 'OUT', 'LunchOut');
  appendToAdpSheet_(emp, date, '12:00:00', 'IN',  'LunchIn');    // return an hour BEFORE the leave

  const rep = _asUser(_TEST_MGR_EMAIL, () => getTimesheetDoctor());
  _assertTrue(!rep.error, 'doctor scan runs');
  const dup = (rep.duplicates || []).filter(g =>
    g.empId === _TEST_INDIA_ID && g.date === date && g.type === 'ClockIn')[0];
  _assertNotNull(dup, 'duplicate ClockIn group detected');
  _assertEq(dup.count, 2, 'both rows counted');
  const inv = (rep.inverted || []).filter(v => v.empId === _TEST_INDIA_ID && v.date === date && v.kind === 'clock')[0];
  _assertNotNull(inv, 'inverted in/out pair detected (out 05:00 <= in 09:00)');
  const invL = (rep.inverted || []).filter(v => v.empId === _TEST_INDIA_ID && v.date === date && v.kind === 'lunch')[0];
  _assertNotNull(invL, 'inverted lunch pair detected (return 12:00 <= leave 13:00)');
  // Cycle-12 F2 — the honesty contract: real totals + a truncation flag + the
  // per-run collapse bound the client labels its button from. This scan is far
  // under the caps, so truncated must be FALSE (a hard-coded true would fail).
  _assertTrue(rep.totalDuplicates >= 1, 'totalDuplicates counts every group, not just the shown page');
  _assertTrue(rep.totalDuplicateRows >= 1, 'totalDuplicateRows counts the rows a collapse would delete');
  _assertEq(rep.truncated, false, 'a small scan is not truncated');
  _assertEq(rep.fixMaxRows, TS_DOCTOR_FIX_MAX_ROWS, 'the per-run collapse bound is declared to the client');

  const fix = _asUser(_TEST_MGR_EMAIL, () => fixTimesheetDuplicates(_TEST_INDIA_ID));
  _assertTrue(fix.success && fix.collapsed >= 1, 'duplicates collapsed');
  _assertEq(fix.remaining, 0, 'a small backlog drains in one run (remaining reported, not implied)');
  // The KEPT row is the LAST appended (09:05) — the findExistingPunch_ row.
  const kept = findExistingPunch_(_TEST_INDIA_ID, date, 'ClockIn');
  _assertNotNull(kept, 'one ClockIn row remains');
  const keptTime = normalizeTime_(kept.sheet.getRange(kept.rowIndex, ADP.TIME + 1).getValue());
  _assertEq(keptTime, '09:05:00', 'the LAST appended row was kept (INV-155 last-match convention)');
  const rep2 = _asUser(_TEST_MGR_EMAIL, () => getTimesheetDoctor());
  const dup2 = (rep2.duplicates || []).filter(g =>
    g.empId === _TEST_INDIA_ID && g.date === date && g.type === 'ClockIn')[0];
  _assertTrue(!dup2, 'idempotent — the group is gone on re-scan');
  // Inverted pairs are REPORT-ONLY — still listed after the fix.
  const inv2 = (rep2.inverted || []).filter(v => v.empId === _TEST_INDIA_ID && v.date === date && v.kind === 'clock')[0];
  _assertNotNull(inv2, 'inverted pair untouched by the duplicate fix (report-only, C3)');
  // Non-manager gate.
  const gated = _asUser(_TEST_PH_EMAIL, () => fixTimesheetDuplicates(_TEST_INDIA_ID));
  _assertEq(gated.success, false, 'non-manager fix rejected');
  // TEST_ rows swept by cleanupTestData at suite end.
}

function test_managerSubmitTimeOff_writesAudit() {
  _assertSuiteCaller_();
  // Auto-approve marks "filed by manager, auto-approved" in the notes column.
  _clearTestState(_TEST_INDIA_ID);   // hermetic: dup-date guard now rejects a 2nd same-date submit (H1)
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(managerSubmitTimeOff(
      _TEST_INDIA_ID, _TEST_DATE_FUTURE, 'Personal Day', 'family event', true
    ));
  });
  const notes = _findLatestAuditNote(_TEST_INDIA_ID, 'TimeOffRequest');
  _assertNotNull(notes, 'TimeOffRequest audit row should exist for target');
  _assertContains(notes, 'filed by manager');
  _assertContains(notes, 'auto-approved');
}


// ── getTeammateStatus (INV-24) ──

function test_getTeammateStatus_shapeRestricted() {
  _assertSuiteCaller_();
  // Critical privacy check: response must NOT carry email, ID, last-punch time,
  // or timezone for non-managers. Only { name, status, isSelf, activeNotIn }
  // per row — the fourth is the note-10 presence BOOLEAN (INV-24 amendment,
  // 2026-09-10); the presence stamp's TIME never rides the row.
  _asUser(_TEST_INDIA_EMAIL, () => {
    const r = getTeammateStatus();
    if (r.error) throw new Error('Unexpected error: ' + r.error);
    _assertEq(r.enabled, true);
    _assertTrue(Array.isArray(r.teammates), 'teammates is an array');
    _assertTrue(r.teammates.length > 0, 'teammates non-empty');

    const ALLOWED_KEYS = ['name', 'status', 'isSelf', 'activeNotIn'];
    const ALLOWED_STATUS = ['clocked_in', 'on_lunch', 'not_in', 'clocked_out'];
    r.teammates.forEach(t => {
      Object.keys(t).forEach(k => {
        _assertTrue(ALLOWED_KEYS.indexOf(k) >= 0,
          `Unexpected key "${k}" in teammate row — leak risk`);
      });
      _assertTrue(ALLOWED_STATUS.indexOf(t.status) >= 0,
        `Invalid status "${t.status}"`);
      _assertEq(typeof t.name, 'string');
      _assertEq(typeof t.isSelf, 'boolean');
      _assertEq(typeof t.activeNotIn, 'boolean');
    });

    const selfCount = r.teammates.filter(t => t.isSelf).length;
    _assertEq(selfCount, 1, 'Exactly one teammate has isSelf=true');
  });
}

function test_getTeammateStatus_disabledFlag() {
  _assertSuiteCaller_();
  // showTeammateStatus is read via getFlag_ since the feature-flag migration —
  // a runtime CONFIG.SHOW_TEAMMATE_STATUS mutation no longer disables it.
  _withFeatureFlags_({ showTeammateStatus: false }, () => {
    _asUser(_TEST_INDIA_EMAIL, () => {
      const r = getTeammateStatus();
      _assertEq(r.enabled, false);
      _assertEq(r.teammates.length, 0);
    });
  });
}


// ── Per-employee PTO toggle (INV-27) ──

function test_ptoEnabled_falseHidesFromState() {
  _assertSuiteCaller_();
  const original = _setEmpPtoEnabled(_TEST_PH_ID, 'FALSE');
  try {
    _asUser(_TEST_PH_EMAIL, () => {
      const info = getEmployeeInfo_();
      _assertEq(info.ptoEnabled, false,
        'PTO disabled column-K value should propagate to employee info');
      const state = getEmployeeState();
      _assertEq(state.ptoEnabled, false,
        'getEmployeeState should reflect per-row PTO disable');
    });
  } finally {
    _setEmpPtoEnabled(_TEST_PH_ID, original);
  }
}

function test_ptoEnabled_blankDefaultsTrue() {
  _assertSuiteCaller_();
  // setupTestEnvironment writes only 10 columns, so column K starts blank
  // for test employees. Verify back-compat: blank → enabled.
  const original = _setEmpPtoEnabled(_TEST_PH_ID, '');
  try {
    _asUser(_TEST_PH_EMAIL, () => {
      const info = getEmployeeInfo_();
      _assertEq(info.ptoEnabled, true, 'Blank PtoEnabled defaults to true');
    });
  } finally {
    _setEmpPtoEnabled(_TEST_PH_ID, original);
  }
}


// ════════════════════════════════════════════════════════════════════════════
//  managerSaveDay TESTS (F8 backfill — three-pass diff at the heart of edit-day)
// ════════════════════════════════════════════════════════════════════════════

// Helper: wipe every Timesheet row matching (empId, date). Tests use this for
// a clean slate before each managerSaveDay test, since the function's behavior
// depends on the snapshot of "current state for this employee/date".
function _clearPunchesForDay(empId, date) {
  _assertSuiteCaller_();
  _deleteRowsWhereLocked_(getAdpSS_().getSheetByName(CONFIG.ADP_TAB), 3, function (r) {
    return String(r[ADP.EMP_ID]).trim() === empId && normalizeDate_(r[ADP.DATE]) === date;
  });
}

// Helper: count audit rows matching (empId, action) — used by managerSaveDay
// tests to verify that the F4 vocabulary (PunchEdit / PunchAdd / PunchDelete)
// was emitted the expected number of times.
function _countAuditRows(empId, action) {
  _assertSuiteCaller_();
  const rows = getOrCreateAuditSheet_().getDataRange().getValues();
  let n = 0;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]).trim() === empId
        && String(rows[i][4]).trim() === action) n++;
  }
  return n;
}

function test_managerSaveDay_collapsesDuplicateRows() {
  _assertSuiteCaller_();
  // M-1 (cycle 10): duplicate same-(emp, date, type) rows reconcile to the
  // single displayed state — a kept slot collapses extras to the LAST row
  // (the one the modal showed), a blank slot deletes EVERY row of the type
  // (the old single-slot snapshot deleted one duplicate and left the other).
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '09:00:00', 'IN',  'ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '09:05:00', 'IN',  'ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '12:00:00', 'OUT', 'ADJ-LunchOut');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '12:10:00', 'OUT', 'ADJ-LunchOut');
  const slots = { ClockIn:'09:05', LunchOut:'', LunchIn:'', ClockOut:'' };
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, slots, 'dedupe test');
    _assertSuccess(r);
    _assertEq(r.changes, 3, 'One ClockIn dup collapsed + two LunchOut rows deleted');
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'ClockIn'), 1,
    'Kept slot collapses duplicate ClockIn rows to one');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 0,
    'Blank slot deletes EVERY LunchOut row, not just the last');
  const fep = findExistingPunch_(_TEST_PH_ID, _TEST_DATE_OLD, 'ClockIn');
  _assertNotNull(fep, 'Surviving ClockIn row locatable');
  _assertEq(normalizeTime_(fep.sheet.getRange(fep.rowIndex, ADP.TIME + 1).getValue()).substring(0, 5),
    '09:05', 'Survivor is the LAST (displayed) row, untouched by a no-op slot');
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
}

/** A4 (2026-09-01): the Day Edit modal can express N break pairs, and the
 *  submitted list IS the day. Before this the modal carried four fixed slots,
 *  so opening a two-break day and saving it COLLAPSED it to one pair —
 *  silently deleting recorded unpaid time and starting to pay for it.
 *
 *  Walks the whole contract against the real sheet: write two pairs, re-save
 *  unchanged (nothing written), drop one (only that pair's rows go), and
 *  submit an empty list (every break row goes, clock punches untouched). */
function test_managerSaveDay_multipleBreaks() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  const base = { ClockIn: '08:00', ClockOut: '21:00' };
  const two = {
    ClockIn: base.ClockIn, ClockOut: base.ClockOut,
    breaks: [{ out: '12:00', in: '12:30' }, { out: '17:00', in: '19:00' }],
  };
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, two, 'two breaks'));
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 2,
    'both break leaves persisted');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchIn'), 2,
    'both break returns persisted');

  // Re-saving the SAME day writes nothing — the regression this exists for is
  // the opposite: the old modal silently dropped the second pair on re-save.
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, two, 'no-op re-save');
    _assertSuccess(r);
    _assertEq(r.changes, 0, 'an unchanged two-break day writes nothing');
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 2,
    'and both pairs are still there');

  // Removing one pair removes exactly that pair.
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
      { ClockIn: base.ClockIn, ClockOut: base.ClockOut, breaks: [{ out: '12:00', in: '12:30' }] },
      'drop the second break');
    _assertSuccess(r);
    _assertEq(r.changes, 2, 'exactly the two rows of the removed pair');
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 1);
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchIn'), 1);

  // An EMPTY list deletes every break; the clock punches are untouched.
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
      { ClockIn: base.ClockIn, ClockOut: base.ClockOut, breaks: [] }, 'no breaks'));
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 0);
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchIn'), 0);
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'ClockIn'), 1,
    'the clock punches survive a break-only edit');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'ClockOut'), 1);

  // A malformed pair is REFUSED, not written half-way (INV-187 direction).
  // NOTE a TRAILING leave with no return is NOT malformed — it is a rep on
  // lunch right now, accepted since 2026-09-02 (test_managerSaveDay_mixedChanges
  // encodes it). The refused shapes are a RETURN with no leave, and a half
  // followed by further rows.
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
      { ClockIn: base.ClockIn, ClockOut: base.ClockOut, breaks: [{ out: '', in: '12:30' }] }, 'return with no leave');
    _assertFailure(r, 'BOTH a leave and a return');
    const r2 = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
      { ClockIn: base.ClockIn, ClockOut: base.ClockOut,
        breaks: [{ out: '12:00', in: '' }, { out: '17:00', in: '19:00' }] }, 'half in the middle');
    _assertFailure(r2, 'BOTH a leave and a return');
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 0,
    'a refused save writes nothing');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchIn'), 0,
    'neither half of a refused pair lands');
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
}

function test_managerSaveDay_addOnly() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  const slots = { ClockIn:'09:00', LunchOut:'12:00', LunchIn:'13:00', ClockOut:'17:00' };
  const before = _countAuditRows(_TEST_PH_ID, 'PunchAdd');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, slots, 'backfill from paper log');
    _assertSuccess(r);
    _assertEq(r.changes, 4, 'Four adds expected');
  });
  // All four rows present in Timesheet
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'ClockIn'),  1);
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 1);
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchIn'),  1);
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'ClockOut'), 1);
  // Four PunchAdd audit rows emitted (F4 vocabulary)
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchAdd'), before + 4,
    'Four PunchAdd audit rows expected');
}

function test_managerSaveDay_updateOnly() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  // Pre-position a full day's punches as adjustments (ADJ-* in COMMENTS)
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '09:00:00', 'IN',  'ADJ-ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '12:00:00', 'OUT', 'ADJ-LunchOut');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '13:00:00', 'IN',  'ADJ-LunchIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '17:00:00', 'OUT', 'ADJ-ClockOut');

  const slots = { ClockIn:'09:15', LunchOut:'12:00', LunchIn:'13:00', ClockOut:'17:00' };
  const before = _countAuditRows(_TEST_PH_ID, 'PunchEdit');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, slots, 'corrected start');
    _assertSuccess(r);
    _assertEq(r.changes, 1, 'Only ClockIn changed');
  });
  // Row count unchanged (4 rows), and exactly one PunchEdit audit row added
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, null), 4);
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchEdit'), before + 1,
    'Exactly one PunchEdit audit row expected');
}

/** Cycle 26 DQ3 — "Confirm as is": a Clock In saved as inferred keeps its time,
 *  its column-J mark moves to Confirmed, and one PunchConfirm audit row is
 *  written. A save without the press leaves the mark alone. */
function test_managerSaveDay_confirmsInferredAsIs() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  const clockIn = () => {
    const rows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
    for (let i = rows.length - 1; i >= 2; i--) {
      if (String(rows[i][ADP.EMP_ID]).trim() !== _TEST_PH_ID) continue;
      if (normalizeDate_(rows[i][ADP.DATE]) !== _TEST_DATE_OLD) continue;
      if (normalizeType_(String(rows[i][ADP.COMMENTS])) !== 'ClockIn') continue;
      return { mark: String(rows[i][ADP.INFERRED] || '').trim(), time: normalizeTime_(rows[i][ADP.TIME]).substring(0, 5) };
    }
    return null;
  };
  try {
    const day = { ClockIn: '07:56', ClockOut: '17:00', breaks: [] };
    _asUser(_TEST_MGR_EMAIL, () => {
      _assertSuccess(managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
        Object.assign({}, day, { inferred: { ClockIn: true, ClockOut: false } }), 'DQ3 fixture'));
    });
    _assertEq(clockIn().mark, ADP_INFERRED_MARK, 'the fixture row is marked inferred');
    const before = _countAuditRows(_TEST_PH_ID, 'PunchConfirm');
    const edits = _countAuditRows(_TEST_PH_ID, 'PunchEdit');
    // A re-save that still sends the slot as inferred changes nothing.
    _asUser(_TEST_MGR_EMAIL, () => {
      const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
        Object.assign({}, day, { inferred: { ClockIn: true, ClockOut: false } }), 'DQ3 no press');
      _assertSuccess(r);
      _assertEq(r.changes, 0, 'no press, no change');
    });
    _assertEq(clockIn().mark, ADP_INFERRED_MARK, 'still inferred');
    // The press.
    _asUser(_TEST_MGR_EMAIL, () => {
      const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
        Object.assign({}, day, { inferred: { ClockIn: false, ClockOut: false }, confirmed: { ClockIn: true, ClockOut: false } }), 'DQ3 confirmed with the rep');
      _assertSuccess(r);
      _assertEq(r.changes, 1, 'the confirm is the one change');
    });
    const after = clockIn();
    _assertEq(after.mark, ADP_CONFIRMED_MARK, 'column J reads Confirmed');
    _assertEq(after.time, '07:56', 'the time did not move');
    _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchConfirm'), before + 1, 'exactly one PunchConfirm audit row');
    _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchEdit'), edits, 'and no PunchEdit — nothing was edited');
    _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, null), 2, 'two rows, as before');
  } finally {
    _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  }
}

function test_managerSaveDay_deleteOnly() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '09:00:00', 'IN',  'ADJ-ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '12:00:00', 'OUT', 'ADJ-LunchOut');

  // Clear LunchOut by passing empty string for that slot
  const slots = { ClockIn:'09:00', LunchOut:'', LunchIn:'', ClockOut:'' };
  const beforeDel = _countAuditRows(_TEST_PH_ID, 'PunchDelete');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, slots, 'removing erroneous lunch out');
    _assertSuccess(r);
    _assertEq(r.changes, 1, 'One delete expected (LunchOut)');
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 0, 'LunchOut row gone');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'ClockIn'),  1, 'ClockIn untouched');
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchDelete'), beforeDel + 1,
    'One PunchDelete audit row expected');
}

function test_managerSaveDay_mixedChanges() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  // Start with all four punches
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '09:00:00', 'IN',  'ADJ-ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '12:00:00', 'OUT', 'ADJ-LunchOut');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '13:00:00', 'IN',  'ADJ-LunchIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '17:00:00', 'OUT', 'ADJ-ClockOut');

  // Edit two times, clear LunchIn, leave LunchOut alone
  const slots = { ClockIn:'08:55', LunchOut:'12:00', LunchIn:'', ClockOut:'17:30' };
  const beforeEdit = _countAuditRows(_TEST_PH_ID, 'PunchEdit');
  const beforeDel = _countAuditRows(_TEST_PH_ID, 'PunchDelete');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, slots, 'comprehensive cleanup');
    _assertSuccess(r);
    _assertEq(r.changes, 3, '2 edits + 1 delete = 3 changes');
  });
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchEdit'),  beforeEdit + 2, 'Two edits');
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchDelete'),beforeDel + 1,  'One delete');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchIn'), 0, 'LunchIn cleared');
}

// T1 (cycle 22): a rep ON LUNCH right now. The day ships its pairs in
// `breaks` and the leave with no return in `openBreak`; Day Edit renders the
// latter as a trailing half row. Before, the prefill saw no break, the save
// sent an empty list, and managerPlanDay_ DELETED the LunchOut — the rep was
// flipped back to "clocked in" and the lunch was paid. This drives the real
// read endpoint and the real save, as the modal does.
function test_managerSaveDay_openBreakRoundTrips() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '08:00:00', 'IN',  'ADJ-ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '10:30:00', 'OUT', 'ADJ-LunchOut');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '10:45:00', 'IN',  'ADJ-LunchIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '12:30:00', 'OUT', 'ADJ-LunchOut');
  let day = null;
  _asUser(_TEST_MGR_EMAIL, () => {
    const ts = getEmployeeTimesheetForManager(_TEST_PH_ID, _TEST_DATE_OLD, _TEST_DATE_OLD);
    day = ((ts && ts.days) || []).filter((d) => d.date === _TEST_DATE_OLD)[0] || null;
  });
  _assertNotNull(day, 'the day is read back');
  _assertEq(String(day.openBreak || '').substring(0, 5), '12:30', 'the open leave is shipped as openBreak');
  _assertEq((day.breaks || []).length, 1, 'the finished morning break is the one pair');
  // Exactly what deSetBreaksFromDay_ builds: the pairs, then the open leave.
  const breaks = (day.breaks || []).map((b) => ({ out: String(b.out).substring(0, 5), in: String(b.in).substring(0, 5) }))
    .concat([{ out: String(day.openBreak).substring(0, 5), in: '' }]);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertSuccess(managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, { ClockIn: '08:05', ClockOut: '', breaks: breaks }, 'fix a mistyped clock-in'));
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 2, 'BOTH leaves survive — the open one was deleted before T1');
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchIn'), 1, 'the return is untouched');
}

// F5 (cycle 22 follow-on): a stray break stamp — here a second leave inside a
// finished break, which the punch flow cannot make — ships as strayBreaks, and
// the list Day Edit builds from the day (pairs, the flagged stray, the open
// leave) is REFUSED by the server rather than silently deleting the stray.
function test_managerSaveDay_strayBreakRefused() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '08:00:00', 'IN',  'ADJ-ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '10:00:00', 'OUT', 'ADJ-LunchOut');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '10:05:00', 'OUT', 'ADJ-LunchOut');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '10:30:00', 'IN',  'ADJ-LunchIn');
  let day = null;
  _asUser(_TEST_MGR_EMAIL, () => {
    const ts = getEmployeeTimesheetForManager(_TEST_PH_ID, _TEST_DATE_OLD, _TEST_DATE_OLD);
    day = ((ts && ts.days) || []).filter((d) => d.date === _TEST_DATE_OLD)[0] || null;
  });
  _assertNotNull(day, 'the day is read back');
  const strays = (day.strayBreaks && day.strayBreaks.outs) || [];
  _assertEq(strays.length, 1, 'one stray leave is shipped');
  _assertEq(String(strays[0]).substring(0, 5), '10:05', 'and it is the 10:05 inside the 10:00–10:30 break');
  _assertNull(day.openBreak, 'a stray is not an open break');
  // Exactly what deSetBreaksFromDay_ builds: the pairs, then the stray half row.
  const breaks = (day.breaks || []).map((b) => ({ out: String(b.out).substring(0, 5), in: String(b.in).substring(0, 5) }))
    .concat(strays.map((t) => ({ out: String(t).substring(0, 5), in: '', stray: true })));
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, { ClockIn: '08:05', ClockOut: '', breaks: breaks }, 'fix a mistyped clock-in'));
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, 'LunchOut'), 2, 'BOTH leaves are still in the sheet — nothing deleted unseen');
}

function test_managerSaveDay_noChangesIsNoOp() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  // Cycle-9 M-1 regression pin: the ClockIn is a LIVE punch with REAL seconds
  // (recordPunch writes fmtTimeTz_ 'HH:mm:ss') — the Day Edit client prefills
  // HH:mm, so the no-op guard must compare on HH:mm. The old full-string
  // compare read '09:00:27' vs '09:00:00' as a change: seconds truncated,
  // COMMENTS overwritten to ADJ-ClockIn, spurious PunchEdit audit row.
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '09:00:27', 'IN',  'ClockIn');
  _appendTestPunch(_TEST_PH_ID, 'Test PH User', _TEST_DATE_OLD, '17:00:00', 'OUT', 'ADJ-ClockOut');

  // Submit the same times — no diff. Note: reason still required at the input
  // gate (date > 7d back), even though no changes will actually be made.
  const slots = { ClockIn:'09:00', LunchOut:'', LunchIn:'', ClockOut:'17:00' };
  const beforeEdit = _countAuditRows(_TEST_PH_ID, 'PunchEdit');
  const beforeAdd  = _countAuditRows(_TEST_PH_ID, 'PunchAdd');
  const beforeDel  = _countAuditRows(_TEST_PH_ID, 'PunchDelete');
  _asUser(_TEST_MGR_EMAIL, () => {
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD, slots, 'verification re-save');
    _assertSuccess(r);
    _assertEq(r.changes, 0, 'No changes — same times submitted');
  });
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchEdit'),  beforeEdit, 'No edits');
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchAdd'),   beforeAdd,  'No adds');
  _assertEq(_countAuditRows(_TEST_PH_ID, 'PunchDelete'),beforeDel,  'No deletes');
}

function test_managerSaveDay_nonManagerRejected() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  _asUser(_TEST_INDIA_EMAIL, () => {
    _assertFailure(
      managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
        { ClockIn:'09:00', LunchOut:'', LunchIn:'', ClockOut:'17:00' }, ''),
      'Manager access required'
    );
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, null), 0,
    'No rows written on auth failure');
}

function test_managerSaveDay_reasonRequiredBeyondWindow() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_VERY_OLD);
  _asUser(_TEST_MGR_EMAIL, () => {
    // 20 days back, no reason → rejected
    _assertFailure(
      managerSaveDay(_TEST_PH_ID, _TEST_DATE_VERY_OLD,
        { ClockIn:'09:00', LunchOut:'', LunchIn:'', ClockOut:'17:00' }, ''),
      'reason is required'
    );
    // Same call with a reason succeeds
    const r = managerSaveDay(_TEST_PH_ID, _TEST_DATE_VERY_OLD,
      { ClockIn:'09:00', LunchOut:'', LunchIn:'', ClockOut:'17:00' },
      'forgot to punch — recovered from paper log');
    _assertSuccess(r);
    _assertEq(r.changes, 2);
  });
}

function test_managerSaveDay_invalidTimeFormatRejected() {
  _assertSuiteCaller_();
  _clearPunchesForDay(_TEST_PH_ID, _TEST_DATE_OLD);
  _asUser(_TEST_MGR_EMAIL, () => {
    _assertFailure(
      managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
        { ClockIn:'25:00', LunchOut:'', LunchIn:'', ClockOut:'' }, 'whatever'),
      'Invalid time'
    );
    _assertFailure(
      managerSaveDay(_TEST_PH_ID, _TEST_DATE_OLD,
        { ClockIn:'9:00', LunchOut:'', LunchIn:'', ClockOut:'' }, 'whatever'),
      'Invalid time'
    );
  });
  _assertEq(_countTimesheetRows(_TEST_PH_ID, _TEST_DATE_OLD, null), 0,
    'No rows written on validation failure');
}


// ════════════════════════════════════════════════════════════════════════════
//  CALL NOTES — PURE LOGIC TESTS
//  ────────────────────────────────────────────────────────────────────────
//  Smoke-safe: no Sheet reads, no LockService, no MailApp. Covers the
//  helper functions called inside submitCallNote / updateCallNote /
//  emailFromCallNote / previewCallNoteEmail / setCallNoteFlag /
//  setCallNoteResolved / sanitizeCallNotePayload_ / etc. Integration
//  coverage for the endpoints themselves (which write to per-rep
//  Sheets) is a follow-on — would need setupTestEnvironment to
//  provision a TEST call-notes Sheet and write its ID into the
//  test employee row.
// ════════════════════════════════════════════════════════════════════════════

// ── cycle-12 batch C: cnEnrolledSheetId_ (F14) + cnAppendBounded_ (F11) ──

/** F14 — the ONE enrollment predicate. A whitespace-only column L must read as
 *  NOT enrolled: 11 of the 21 hand-written copies tested raw truthiness, so
 *  such a cell made every cross-rep walk call openById(' '), throw into its
 *  per-rep catch, and silently DROP the rep from the aggregate — while the
 *  rep's own panel (a trimmed reader) correctly showed the enrollment splash. */
function test_cn_enrolledSheetId_trimsAndNullGuards() {
  _assertSuiteCaller_();
  const row = [];
  row[EMP.CALL_NOTES_SHEET_ID] = '   ';
  _assertEq(cnEnrolledSheetId_(row), '', 'whitespace-only column L is NOT enrolled');
  row[EMP.CALL_NOTES_SHEET_ID] = '  1AbC-xyz_9  ';
  _assertEq(cnEnrolledSheetId_(row), '1AbC-xyz_9', 'a padded id is trimmed, not rejected');
  row[EMP.CALL_NOTES_SHEET_ID] = '';
  _assertEq(cnEnrolledSheetId_(row), '', 'empty cell');
  row[EMP.CALL_NOTES_SHEET_ID] = null;
  _assertEq(cnEnrolledSheetId_(row), '', 'null cell (no throw)');
  row[EMP.CALL_NOTES_SHEET_ID] = undefined;
  _assertEq(cnEnrolledSheetId_(row), '', 'absent cell (no throw)');
}

/** F11 — bounded append into SubformData's append-only arrays. Both the
 *  entry-count cap and the serialized-size check must REFUSE and leave the
 *  object untouched, so an oversized attempt cannot half-mutate the record or
 *  write a cell that bricks every later write on the note. */
function test_cn_appendBounded_capsAndRollsBack() {
  _assertSuiteCaller_();
  // Accept path — no error, entry landed.
  let sd = { feedback: [] };
  _assertEq(cnAppendBounded_(sd, sd.feedback, { m: 'hi' }, CN_FEEDBACK_MAX_ENTRIES, 'feedback'), '',
    'a normal append returns no error');
  _assertEq(sd.feedback.length, 1, 'the entry landed');

  // Count cap — refuses, array unchanged.
  sd = { feedback: [] };
  for (let i = 0; i < CN_FEEDBACK_MAX_ENTRIES; i++) sd.feedback.push({ m: i });
  const countErr = cnAppendBounded_(sd, sd.feedback, { m: 'x' }, CN_FEEDBACK_MAX_ENTRIES, 'feedback');
  _assertTrue(!!countErr, 'the count cap refuses');
  _assertEq(sd.feedback.length, CN_FEEDBACK_MAX_ENTRIES, 'the array is unchanged on refusal');

  // Size cap — refuses AND rolls the pushed entry back off.
  sd = { feedback: [] };
  const sizeErr = cnAppendBounded_(sd, sd.feedback,
    { m: new Array(CN_SUBFORM_MAX_CHARS + 5000).join('z') }, CN_FEEDBACK_MAX_ENTRIES, 'feedback');
  _assertTrue(!!sizeErr, 'the size cap refuses');
  _assertEq(sd.feedback.length, 0, 'the rejected entry is popped back off (no half-mutation)');
  _assertTrue(JSON.stringify(sd).length < CN_SUBFORM_MAX_CHARS,
    'the object left behind is writable to the cell');
}

// ── sanitizeFlagType_ ──

function test_cn_sanitizeFlagType_valid() {
  _assertSuiteCaller_();
  _assertEq(sanitizeFlagType_('action'),   'action');
  _assertEq(sanitizeFlagType_('training'), 'training');
  _assertEq(sanitizeFlagType_('review'),   'review');
}
function test_cn_sanitizeFlagType_invalidCoerces() {
  _assertSuiteCaller_();
  _assertEq(sanitizeFlagType_('no-such-flag'), '', 'unknown coerces to empty');
  _assertEq(sanitizeFlagType_('escalation'), '', 'an escalation is never the FlagType column (28post Batch 4)');
  _assertEq(sanitizeFlagType_('foo'),        '');
  _assertEq(sanitizeFlagType_('action!'),    '', 'punctuation breaks match');
}
function test_cn_sanitizeFlagType_caseInsensitive() {
  _assertSuiteCaller_();
  _assertEq(sanitizeFlagType_('ACTION'),    'action');
  _assertEq(sanitizeFlagType_(' Training '),'training');
  _assertEq(sanitizeFlagType_('ReVieW'),    'review');
}
function test_cn_sanitizeFlagType_nullish() {
  _assertSuiteCaller_();
  _assertEq(sanitizeFlagType_(''),         '');
  _assertEq(sanitizeFlagType_(null),       '');
  _assertEq(sanitizeFlagType_(undefined),  '');
}

// ── sanitizeCallNotePayload_ ──

function test_cn_sanitizePayload_trims() {
  _assertSuiteCaller_();
  const out = sanitizeCallNotePayload_({
    callback: '  (555) 123-4567  ',
    caller:   '  Jane Smith  ',
    issue:    '  outage  ',
    flagType: '  ACTION  ',
  });
  _assertEq(out.callback, '(555) 123-4567');
  _assertEq(out.caller,   'Jane Smith');
  _assertEq(out.issue,    'outage');
  _assertEq(out.flagType, 'action', 'flagType lowercased + trimmed');
}
function test_cn_sanitizePayload_nullishToEmpty() {
  _assertSuiteCaller_();
  const out = sanitizeCallNotePayload_({});
  _assertEq(out.callback,       '');
  _assertEq(out.caller,         '');
  _assertEq(out.relationship,   '');
  _assertEq(out.patientAndTrx,  '');
  _assertEq(out.issue,          '');
  _assertEq(out.transferredTo,  '');
  _assertEq(out.resolution,     '');
  _assertEq(out.flagType,       '');
  _assertEq(out.subform,        '');
  _assertNull(out.subformData);
}
function test_cn_sanitizePayload_acceptsCamelAlias() {
  _assertSuiteCaller_();
  // The client-side helper sends `patientAndTRX` (uppercase TRX) too; the
  // server should accept either spelling so a client refactor doesn't
  // silently drop the field.
  const out = sanitizeCallNotePayload_({ patientAndTRX: 'John 99999' });
  _assertEq(out.patientAndTrx, 'John 99999');
}

// ── validateCallNotePayload_ ──

function test_cn_validatePayload_rejectsEmpty() {
  _assertSuiteCaller_();
  const result = validateCallNotePayload_(sanitizeCallNotePayload_({}));
  _assertNotNull(result.error);
  _assertContains(result.error, 'empty', 'Error message mentions empty');
}
function test_cn_validatePayload_acceptsAnyField() {
  _assertSuiteCaller_();
  ['callback','caller','patientAndTrx','issue','resolution'].forEach(field => {
    const payload = {}; payload[field] = 'something';
    const result = validateCallNotePayload_(sanitizeCallNotePayload_(payload));
    _assertTrue(result.ok, `Single field "${field}" should pass validation`);
  });
}
function test_cn_validatePayload_rejectsBadFlag() {
  _assertSuiteCaller_();
  // Bypass sanitize so we can inject a deliberately bad flag into a
  // payload that otherwise looks valid.
  const cleaned = sanitizeCallNotePayload_({ caller: 'Jane' });
  cleaned.flagType = 'no-such-flag';
  const result = validateCallNotePayload_(cleaned);
  _assertNotNull(result.error);
  _assertContains(result.error, 'Invalid flag type');
}

// ── callNoteMatchesFilter_ ──

function test_cn_matchesFilter_all() {
  _assertSuiteCaller_();
  _assertTrue(callNoteMatchesFilter_({ flagType: 'action', resolved: false }, 'all'));
  _assertTrue(callNoteMatchesFilter_({ flagType: '',       resolved: true  }, 'all'));
  _assertTrue(callNoteMatchesFilter_({ flagType: 'review', resolved: false }, 'all'));
}
function test_cn_matchesFilter_actionTrainingReview() {
  _assertSuiteCaller_();
  _assertTrue (callNoteMatchesFilter_({ flagType: 'action'   }, 'action'));
  _assertFalse(callNoteMatchesFilter_({ flagType: 'training' }, 'action'));
  _assertTrue (callNoteMatchesFilter_({ flagType: 'training' }, 'training'));
  _assertFalse(callNoteMatchesFilter_({ flagType: 'action'   }, 'training'));
  _assertTrue (callNoteMatchesFilter_({ flagType: 'review'   }, 'review'));
  _assertFalse(callNoteMatchesFilter_({ flagType: 'action'   }, 'review'));
}
function test_cn_matchesFilter_unresolved() {
  _assertSuiteCaller_();
  _assertTrue (callNoteMatchesFilter_({ flagType: 'action',   resolved: false }, 'unresolved'));
  _assertFalse(callNoteMatchesFilter_({ flagType: 'action',   resolved: true  }, 'unresolved'),
    'resolved action notes do not match unresolved filter');
  _assertFalse(callNoteMatchesFilter_({ flagType: 'training', resolved: false }, 'unresolved'),
    'training notes do not match unresolved filter');
  _assertFalse(callNoteMatchesFilter_({ flagType: '',         resolved: false }, 'unresolved'));
}
function test_cn_matchesFilter_unsent() {
  _assertSuiteCaller_();
  _assertTrue (callNoteMatchesFilter_({ emailedAt: '' },                          'unsent'));
  _assertFalse(callNoteMatchesFilter_({ emailedAt: '2026-05-17T09:30:00' },       'unsent'));
}

// ── updateInfoToSubformKey_ ──

function test_cn_updateInfoToSubformKey() {
  _assertSuiteCaller_();
  _assertEq(updateInfoToSubformKey_('Close Order'),       'close');
  _assertEq(updateInfoToSubformKey_('CLOSE ORDER'),       'close');
  _assertEq(updateInfoToSubformKey_('Verified Shipping'), 'shipping');
  _assertEq(updateInfoToSubformKey_('Repeat Resupply'),   'resupply');
  _assertEq(updateInfoToSubformKey_('OOP Order'),         'oop');
  _assertEq(updateInfoToSubformKey_('Other Update'),      '', 'unknown update returns empty');
  _assertEq(updateInfoToSubformKey_(''),                  '');
  _assertEq(updateInfoToSubformKey_(null),                '');
}

// ── formatPhoneNumber_ / formatProviderPhone_ ──

function test_cn_formatPhoneNumber_basic() {
  _assertSuiteCaller_();
  _assertEq(formatPhoneNumber_('5551234567'),  '(555) 123-4567');
  _assertEq(formatPhoneNumber_('555-123-4567'),'(555) 123-4567');
  _assertEq(formatPhoneNumber_('(555) 123 4567'), '(555) 123-4567');
}
function test_cn_formatPhoneNumber_extension() {
  _assertSuiteCaller_();
  _assertEq(formatPhoneNumber_('5551234567 x123'), '(555) 123-4567 x123');
  _assertEq(formatPhoneNumber_('5551234567x12345'),'(555) 123-4567 x12345');
}
function test_cn_formatPhoneNumber_passthroughShort() {
  _assertSuiteCaller_();
  // Sub-10-digit strings are left alone (no good formatting heuristic).
  _assertEq(formatPhoneNumber_('555-1234'), '555-1234');
}
function test_cn_formatPhoneNumber_empty() {
  _assertSuiteCaller_();
  _assertEq(formatPhoneNumber_(''),        '');
  _assertEq(formatPhoneNumber_(null),      '');
  _assertEq(formatPhoneNumber_(undefined), '');
}
function test_cn_formatProviderPhone_basic() {
  _assertSuiteCaller_();
  _assertEq(formatProviderPhone_('5551234567'),   '555-123-4567');
  _assertEq(formatProviderPhone_('555-123-4567'), '555-123-4567');
  _assertEq(formatProviderPhone_('5551234567 x12'), '555-123-4567 x12');
}
function test_cn_formatProviderPhone_countryCode() {
  _assertSuiteCaller_();
  // 11-digit numbers starting with 1 get a leading "1 " prefix
  _assertEq(formatProviderPhone_('15551234567'),  '1 555-123-4567');
  _assertEq(formatProviderPhone_('1-555-123-4567'),'1 555-123-4567');
}

// ── buildEmailSubject_ ──

function test_cn_buildEmailSubject_basicUpdate() {
  _assertSuiteCaller_();
  _assertEq(
    buildEmailSubject_({ updateInfo: 'Status Check' }, 'Jane Smith TRX123'),
    'Status Check: Jane Smith TRX123'
  );
}
function test_cn_buildEmailSubject_titlecasesCanon() {
  _assertSuiteCaller_();
  _assertEq(
    buildEmailSubject_({ updateInfo: 'close order' },       'Patient X'),
    'Close Order: Patient X'
  );
  _assertEq(
    buildEmailSubject_({ updateInfo: 'verified shipping' }, 'Patient X'),
    'Verified Shipping: Patient X'
  );
  _assertEq(
    buildEmailSubject_({ updateInfo: 'oop order' },         'Patient X'),
    'OOP Order: Patient X'
  );
}
function test_cn_buildEmailSubject_repeatResupplyEnriched() {
  _assertSuiteCaller_();
  const selections = {
    updateInfo: 'Repeat Resupply',
    resupplyDetails: { itemCategory: 'CPAP', resupplyMonth: 'July', dob: '01/15/1970' },
  };
  _assertEq(
    buildEmailSubject_(selections, 'Patient Y'),
    'CPAP July Resupply: Patient Y, DOB: 01/15/1970'
  );
}
function test_cn_buildEmailSubject_repeatResupplyOtherCategory() {
  _assertSuiteCaller_();
  // When itemCategory is 'Other', the category prefix is dropped.
  const selections = {
    updateInfo: 'Repeat Resupply',
    resupplyDetails: { itemCategory: 'Other', resupplyMonth: '', dob: '' },
  };
  _assertEq(
    buildEmailSubject_(selections, 'Patient Z'),
    'Resupply: Patient Z'
  );
}

// ── generateOOPResolutionText_ ──

function test_cn_generateOOPResolutionText_collected() {
  _assertSuiteCaller_();
  const sel = {
    oopDetails:      { baseCost: '100.00', taxAmt: '6.25', shippingCost: '14.99', totalCost: '121.24' },
    shippingDetails: { patResp: 'Collected', verifiedAddr: true, verifiedAddrText: '1 Main St',
                       patientLoc: 'Home', docsTo: 'Email', deliveryEmail: 'x@y.com', specialNote: '' },
  };
  const text = generateOOPResolutionText_(sel);
  _assertContains(text, 'Collected Total: $121.24');
  _assertContains(text, 'Base cost: $100.00');
  _assertContains(text, 'Verified address: Yes (1 Main St)');
  _assertContains(text, 'Patient location: Home');
  _assertContains(text, 'Docs to: Email (x@y.com)');
}
function test_cn_generateOOPResolutionText_needCollect() {
  _assertSuiteCaller_();
  const sel = {
    oopDetails:      { baseCost: '50.00', taxAmt: '$2.50', shippingCost: '0.00', totalCost: '52.50' },
    shippingDetails: { patResp: 'Need to Collect', verifiedAddr: false, verifiedAddrText: '',
                       patientLoc: 'Facility', docsTo: 'Patient', deliveryEmail: '', specialNote: 'Call before delivery' },
  };
  const text = generateOOPResolutionText_(sel);
  _assertContains(text, 'Need to Collect Total: $52.50');
  _assertContains(text, 'Verified address: No');
  _assertContains(text, 'Note: Call before delivery');
}

// ── resolveEmailRecipients_ ──

function test_cn_resolveRecipients_simpleDept() {
  _assertSuiteCaller_();
  // 'Sales' resolves via CONFIG.CALL_NOTES.DEPARTMENT_EMAILS. We just
  // assert it produces a `to:` string containing an @-address — the
  // exact email is config-driven so testing the value would couple
  // the test to ops state. Type-of check is too broad on its own;
  // the contained-@ check tightens it.
  const res = resolveEmailRecipients_({ departments: ['Sales'] });
  _assertNull(res.error);
  _assertContains(res.to, '@');
}
function test_cn_resolveRecipients_otherUsesIndividual() {
  _assertSuiteCaller_();
  const res = resolveEmailRecipients_({ departments: ['Other'], individualEmail: 'manual@example.com' });
  _assertEq(res.to, 'manual@example.com');
}
function test_cn_resolveRecipients_unknownDeptErrors() {
  _assertSuiteCaller_();
  const res = resolveEmailRecipients_({ departments: ['NotARealDept'] });
  _assertNotNull(res.error);
  _assertContains(res.error, 'Unknown department');
}

// ── validateEmailSelections_ ──

function test_cn_validateEmailSelections_requiresDept() {
  _assertSuiteCaller_();
  const r = validateEmailSelections_({ departments: [], individualEmail: '', updateInfo: 'Status Check' });
  _assertNotNull(r.error);
  _assertContains(r.error, 'recipient');
}
function test_cn_validateEmailSelections_otherRequiresEmail() {
  _assertSuiteCaller_();
  let r = validateEmailSelections_({ departments: ['Other'], individualEmail: '', updateInfo: 'Status Check' });
  _assertNotNull(r.error);
  r = validateEmailSelections_({ departments: ['Other'], individualEmail: 'not-an-email', updateInfo: 'X' });
  _assertNotNull(r.error);
  _assertContains(r.error, 'Invalid email');
  r = validateEmailSelections_({ departments: ['Other'], individualEmail: 'ok@example.com', updateInfo: 'X' });
  _assertTrue(r.ok);
}
function test_cn_validateEmailSelections_requiresUpdateInfo() {
  _assertSuiteCaller_();
  const r = validateEmailSelections_({ departments: ['Sales'], individualEmail: '', updateInfo: '' });
  _assertNotNull(r.error);
  _assertContains(r.error, 'Update');
}

// ── callDataFromNote_ — smart "self relationship + only-TRX" prepend ──

function test_cn_callDataFromNote_selfNumberPrepended() {
  _assertSuiteCaller_();
  const out = callDataFromNote_({
    callback: '5551234567', caller: 'Jane Doe', relationship: 'self',
    patientAndTrx: '99999', issue: 'X', transferredTo: '', resolution: '',
  });
  _assertEq(out.patientAndTrx, 'Jane Doe 99999');
}
function test_cn_callDataFromNote_selfNamedNoPrepend() {
  _assertSuiteCaller_();
  // patientAndTrx already includes a non-numeric word — no prepend
  const out = callDataFromNote_({
    callback: '5551234567', caller: 'Jane Doe', relationship: 'self',
    patientAndTrx: 'Jane Doe 99999', issue: '', transferredTo: '', resolution: '',
  });
  _assertEq(out.patientAndTrx, 'Jane Doe 99999');
}
function test_cn_callDataFromNote_nonSelfPassthrough() {
  _assertSuiteCaller_();
  // Different relationship — no prepend regardless of whether TRX is number-only
  const out = callDataFromNote_({
    callback: '5551234567', caller: 'Mom', relationship: 'parent',
    patientAndTrx: '99999', issue: '', transferredTo: '', resolution: '',
  });
  _assertEq(out.patientAndTrx, '99999');
}

// ── buildCallNoteEmailHtml_ — XSS escape invariant (F8) ──
// The email-preview modal injects this HTML raw via innerHTML; it is safe
// ONLY because every user-supplied note field is escaped here. This test
// pins that invariant — if a future field is added without esc_, it fails.

function test_cn_buildEmailHtml_escapesUserFields() {
  _assertSuiteCaller_();
  const callData = {
    callBackNumber: '(555) 123-4567',
    callerName:     '<script>alert(1)</script>',
    relationship:   'self',
    patientAndTrx:  '<img src=x onerror=alert(2)>',
    issue:          'a & b < c',
    transferredTo:  'N/A',
    resolution:     'plain resolution',
  };
  const html = buildCallNoteEmailHtml_(callData, { updateInfo: 'Status Check', departments: ['CSR'] });
  _assertFalse(html.indexOf('<script>alert(1)</script>') >= 0, 'raw caller script tag must NOT appear');
  _assertFalse(html.indexOf('<img src=x onerror=alert(2)>') >= 0, 'raw patient img payload must NOT appear');
  _assertContains(html, '&lt;script&gt;alert(1)&lt;/script&gt;', 'caller rendered escaped');
  _assertContains(html, 'a &amp; b &lt; c', 'issue ampersand/angle-bracket escaped');
}

function test_cn_formSubmissionCard_escapes() {
  _assertSuiteCaller_();
  // C4 — the in-app submission viewer injects buildFormSubmissionCardHtml_ via
  // innerHTML (INV-89 class). Pin that recipient-supplied values are esc_'d.
  const data = {
    'patient_name': '<script>alert(1)</script>',
    'free_notes':   'a & b < c',
  };
  const html = buildFormSubmissionCardHtml_(data, '');
  _assertFalse(html.indexOf('<script>alert(1)</script>') >= 0, 'raw script tag must NOT appear in the card');
  _assertContains(html, '&lt;script&gt;', 'value rendered escaped');
  _assertContains(html, 'a &amp; b &lt; c', 'ampersand/angle-bracket escaped');
}

// Turn C — detector liveness: every writer↔parser round-trip the Automation
// Health panel/digest reports on must be ok. A failure here means a monitoring
// loop is silently dead even though its trigger runs (the H-1/M-11 class —
// coaching overdue + unmatched-agent detection both shipped dead and nothing
// surfaced it). Read-only (cnTimestampString_ opens the ADP sheet for its tz,
// same class as the tz tripwire below).
function test_automationDetectorLiveness() {
  _assertSuiteCaller_();
  const checks = automationDetectorChecks_();
  _assertTrue(checks.length >= 5, 'all five pure detector checks ran (' + checks.length + ')');
  checks.forEach(function (c) {
    _assertTrue(c.ok, 'detector "' + c.key + '" alive — ' + (c.detail || c.label));
  });
}

function test_config_adpSheetTzMatchesConfig() {
  _assertSuiteCaller_();
  // S1.1 — the AuditLog / TO.SUBMITTED_AT coercion round-trip relies on the ADP
  // spreadsheet's tz matching CONFIG.TIMEZONE: writes use CONFIG.TIMEZONE
  // (fmtDate_/fmtTime_) while normalizeAuditTs_/normalizeDate_ recover coerced
  // Date cells in the SHEET's tz. The wall-clock string round-trips only when
  // the two are equal; a drift silently shifts every date-filtered audit/PTO
  // read by the offset. Pin the assumption so an operator tz change surfaces.
  let ssTz;
  try { ssTz = getAdpSS_().getSpreadsheetTimeZone(); }
  catch (e) {
    // F(cycle-8 M-14): an unreachable ADP spreadsheet is a BROKEN deployment,
    // not a skippable precondition — this tripwire used to read GREEN in
    // exactly the operator state it exists to surface.
    throw new Error('ADP spreadsheet unreachable — the tz tripwire cannot verify S1.1 (' + e.message + ')');
  }
  // Alias-aware: Google stores the legacy "Asia/Calcutta" for GMT+5:30, which is
  // functionally identical to CONFIG's "Asia/Kolkata" (tzEquivalent_), so an
  // alias passes; only a genuinely different zone (e.g. America/Los_Angeles) fails.
  _assertTrue(tzEquivalent_(ssTz, CONFIG.TIMEZONE),
    'ADP sheet tz (' + ssTz + ') must equal CONFIG.TIMEZONE (' + CONFIG.TIMEZONE +
    ') — or a known alias — or coerced-date audit/PTO reads drift — see S1.1');
}

// ── Template scriptlet hygiene (regression guard) ──
// form_public.html once injected the form token via the HTML-escaping `<?= ?>`
// print scriptlet, which turns JSON.stringify's double-quotes into &quot; and
// mangles the token ("Form not found" bug). Pin the fix: the token line must
// use the unescaped `<?!= ?>` form, and no HTML template may inject a JSON
// value via the escaping `<?= ?>` scriptlet. createHtmlOutputFromFile(...)
// .getContent() returns the raw template source (scriptlets unprocessed) —
// the same call `include()` uses — so this is pure-logic, safe on prod.

function test_tpl_formToken_usesUnescapedScriptlet() {
  _assertSuiteCaller_();
  const src = HtmlService.createHtmlOutputFromFile('form_public').getContent();
  _assertContains(src, 'var FORM_TOKEN =', 'form_public.html still declares FORM_TOKEN');
  // The token line must use the unescaped print scriptlet, not the escaping one.
  _assertTrue(/var FORM_TOKEN =\s*<\?!=/.test(src),
    'FORM_TOKEN must be injected via the unescaped <?!= scriptlet (escaping <?= mangles the JSON quotes)');
  _assertFalse(/var FORM_TOKEN =\s*<\?=[^!]/.test(src),
    'FORM_TOKEN must NOT use the HTML-escaping <?= scriptlet');
}

function test_tpl_noEscapedJsonInjection() {
  _assertSuiteCaller_();
  // Across every HTML template, a `<?= ... JSON ... ?>` (escaping) print is the
  // token-mangling foot-gun. JSON values must go through `<?!=` instead.
  const files = ['form_public', 'index'];
  for (let i = 0; i < files.length; i++) {
    const src = HtmlService.createHtmlOutputFromFile(files[i]).getContent();
    // Match an escaping scriptlet (`<?=` but not `<?!=`) that prints a
    // JSON.stringify(...) — the exact dangerous shape.
    const bad = /<\?=(?!!)[^?]*JSON\.stringify/.test(src);
    _assertFalse(bad, files[i] + '.html must not inject JSON via the escaping <?= scriptlet (use <?!=)');
  }
}

function test_tpl_formPublic_evaluatesWithoutError() {
  _assertSuiteCaller_();
  // The two tests above only string-match the RAW template file — they cannot
  // catch a scriptlet delimiter (or a closing script tag) accidentally written
  // inside a JS comment, which fails only at .evaluate() time. That was the
  // exact production bug: a comment containing the force-print delimiter opened
  // a spurious scriptlet beginning with ')', throwing "Unexpected token ')'" in
  // serveExternalForm_. Evaluate the template the way serveExternalForm_ does
  // and assert it both compiles AND injects the token. Pure template eval (just
  // the JSON.stringify scriptlet) — no Sheet access, safe on prod.
  const tpl = HtmlService.createTemplateFromFile('form_public');
  tpl.formToken = 'test-token-123';
  let html;
  try {
    html = tpl.evaluate().getContent();
  } catch (e) {
    throw new Error('form_public template failed to evaluate (stray scriptlet/' +
      'closing-script-tag inside a comment?): ' + e.message);
  }
  _assertContains(html, 'var FORM_TOKEN = "test-token-123"',
    'evaluated page must inject the token via the force-print scriptlet');
}

// ── esc_ — HTML entity escape ──

function test_cn_esc_basic() {
  _assertSuiteCaller_();
  _assertEq(esc_('A & B'),             'A &amp; B');
  _assertEq(esc_('<script>'),          '&lt;script&gt;');
  _assertEq(esc_(`"quoted" 'single'`), '&quot;quoted&quot; &#39;single&#39;');
  _assertEq(esc_(null),                '');
  _assertEq(esc_(undefined),           '');
}

// cnExtractAuditNoteId_ — the noteId parser both compliance-audit endpoints
// (getCallNotesAuditLog / getCallNoteAuditHistory) depend on. A regression
// here silently empties the per-note history drill-down (#3).
function test_cn_extractAuditNoteId_parses() {
  _assertSuiteCaller_();
  _assertEq(cnExtractAuditNoteId_('noteId=3f2504e0-4f89-41d3-9a0c-0305e82c3301; urgent=on'),
            '3f2504e0-4f89-41d3-9a0c-0305e82c3301');
  _assertEq(cnExtractAuditNoteId_('noteId=abc12345; depts=Shipping'), 'abc12345');
}
function test_cn_extractAuditNoteId_noMatch() {
  _assertSuiteCaller_();
  _assertEq(cnExtractAuditNoteId_('Updated department emails (3 depts)'), '');
  _assertEq(cnExtractAuditNoteId_(''),        '');
  _assertEq(cnExtractAuditNoteId_(null),      '');
  _assertEq(cnExtractAuditNoteId_(undefined), '');
}


// ════════════════════════════════════════════════════════════════════════════
//  CALL NOTES — INTEGRATION TESTS
//  ────────────────────────────────────────────────────────────────────────
//  These tests write to the test call-notes Sheet provisioned by
//  setupTestEnvironment (the India test employee's per-rep Sheet).
//  Cleanup happens in cleanupTestData (deletes all Notes-tab rows).
// ════════════════════════════════════════════════════════════════════════════

/** Empties the TEST rep's Notes tab. LOUD BY CONSTRUCTION (2026-08-24): this
 *  helper used to swallow every failure, so a clear that silently no-op'd
 *  surfaced ~20 tests later as `metrics_cnCountNotesResult_countsToday`
 *  expected 2, actual 21 — a count that was CORRECT about a tab the fixture
 *  had failed to empty. A fixture helper that degrades silently produces a
 *  failure far from its cause; that is the INV-187 rule applied to test
 *  infrastructure. It now names the sheet it could not clear, flushes so the
 *  delete is visible to the next openById handle, and VERIFIES the tab is
 *  empty rather than assuming deleteRows took. */
const _TEST_CN_MIN_GRID_ROWS = 50;   // spare rows the CN fixture tab is topped up to after each clear
function _clearTestCallNotes() {
  _assertSuiteCaller_();
  if (!_TEST_CN_SS_ID) {
    throw new Error('_clearTestCallNotes: _TEST_CN_SS_ID is not set — run setupTestEnvironment first.');
  }
  const cnSs = SpreadsheetApp.openById(_TEST_CN_SS_ID);   // a throw here names the unreachable id
  const notesTab = cnSs.getSheetByName(CONFIG.CALL_NOTES.NOTES_TAB);
  if (!notesTab) return;                                  // never provisioned = nothing to clear
  const last = notesTab.getLastRow();
  if (last > 1) {
    // CLEAR CONTENT — never deleteRows. `getCallNotesSheet_` freezes row 1,
    // and deleteRows permanently SHRINKS the grid, so after enough runs
    // maxRows == lastRow and `deleteRows(2, last - 1)` becomes "delete every
    // non-frozen row", which Sheets REFUSES ("Sorry, it is not possible to
    // delete all non-frozen rows"). That throw — swallowed by the old bare
    // catch — is exactly why notes accumulated into the 2-vs-21 count
    // failure. clearContent empties the tab without touching the grid, so it
    // stays correct however small the grid has already become.
    notesTab.getRange(2, 1, last - 1, notesTab.getMaxColumns()).clearContent();
  }
  // Operator 2026-09-04: clearContent keeps the grid, but deleteCallNote /
  // managerDeleteCallNote SHRINK it by one row per run, so the fixture tab's
  // grid eventually reaches two rows (row 1 frozen). A submit then lands on
  // the only non-frozen row and deleting it is refused by Sheets ("not
  // possible to delete all non-frozen rows") — cn_deleteCallNote_basic
  // passed or failed depending on whether a NEIGHBOURING test had regrown
  // the grid with its appends. Top the grid back up so the test never
  // depends on its neighbours.
  const maxRows = notesTab.getMaxRows();
  if (maxRows < _TEST_CN_MIN_GRID_ROWS) {
    notesTab.insertRowsAfter(maxRows, _TEST_CN_MIN_GRID_ROWS - maxRows);
  }
  SpreadsheetApp.flush();
  // Verify SEMANTICALLY — count rows that still carry a DateLocal, i.e. rows
  // cnCountNotesResult_ would count. A bare getLastRow() check would be at the
  // mercy of how Sheets reports a cleared-but-formatted grid, and a
  // false-positive throw here fails every CN test at once.
  const lastAfter = notesTab.getLastRow();
  let left = 0;
  if (lastAfter > 1) {
    const dates = notesTab.getRange(2, CN.DATE_LOCAL + 1, lastAfter - 1, 1).getValues();
    for (let i = 0; i < dates.length; i++) if (String(dates[i][0]).trim()) left++;
  }
  if (left > 0) {
    throw new Error('_clearTestCallNotes: ' + left + ' note row(s) survived the clear in the Notes tab of '
      + _TEST_CN_SS_ID + ' — the fixture is not clean, so any count assertion after this is meaningless.');
  }
}

function _cnTestPayload(overrides) {
  return Object.assign({
    callback: '5551234567', caller: 'Test Caller', relationship: 'self',
    patientAndTrx: 'Patient 99999', issue: 'Test issue',
    transferredTo: '', resolution: 'Test resolution', flagType: '',
  }, overrides || {});
}

// ── submitCallNote ──

// §7a / INV-45 — the distinct `phone` (callback-only) and `trx`
// (patientAndTrx-only) search scopes. Two notes, each matching ONE scope on a
// unique token, must not cross-surface in the other scope.
function test_cn_search_phoneTrxFieldScopes() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  _asUser(_TEST_INDIA_EMAIL, function () {
    submitCallNote(_cnTestPayload({ callback: '5550009999', caller: 'Alpha Caller', patientAndTrx: 'Patient AAA' }));
    submitCallNote(_cnTestPayload({ callback: '5551112222', caller: 'Beta Caller',  patientAndTrx: 'TRX-ZZZ-77' }));
  });
  const byPhone = _asUser(_TEST_INDIA_EMAIL, function () { return searchMyCallNotes('5550009999', 'phone', null, false); });
  _assertEq((byPhone.results || []).length, 1, 'phone scope matches the one note by callback');
  _assertEq(byPhone.results[0].caller, 'Alpha Caller', 'phone scope returned the right note');
  const byTrx = _asUser(_TEST_INDIA_EMAIL, function () { return searchMyCallNotes('TRX-ZZZ-77', 'trx', null, false); });
  _assertEq((byTrx.results || []).length, 1, 'trx scope matches the one note by patientAndTrx');
  _assertEq(byTrx.results[0].caller, 'Beta Caller', 'trx scope returned the right note');
  // phone scope must NOT match a patientAndTrx token (scope isolation)
  const cross = _asUser(_TEST_INDIA_EMAIL, function () { return searchMyCallNotes('TRX-ZZZ-77', 'phone', null, false); });
  _assertEq((cross.results || []).length, 0, 'phone scope does not match a patientAndTrx token');
}

function test_cn_submitCallNote_basic() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  const r = _asUser(_TEST_INDIA_EMAIL, function () {
    return submitCallNote(_cnTestPayload());
  });
  _assertSuccess(r, 'submitCallNote should succeed');
  _assertNotNull(r.note, 'Should return the created note');
  _assertNotNull(r.note.noteId, 'Note should have a noteId');
  _assertEq(r.note.caller, 'Test Caller', 'Caller round-trips');
  _assertEq(r.note.resolved, false, 'New note is unresolved');
  _assertEq(r.note.flagType, '', 'No flag by default');
}

function test_cn_submitCallNote_withFlag() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  const r = _asUser(_TEST_INDIA_EMAIL, function () {
    return submitCallNote(_cnTestPayload({ flagType: 'training' }));
  });
  _assertSuccess(r);
  _assertEq(r.note.flagType, 'training', 'Flag type round-trips');
}

function test_cn_submitCallNote_unenrolledRepFails() {
  _assertSuiteCaller_();
  const r = _asUser(_TEST_PH_EMAIL, function () {
    return submitCallNote(_cnTestPayload());
  });
  _assertFailure(r, 'not configured', 'Unenrolled rep should fail');
}

// ── setCallNoteFlag ──

function test_cn_setCallNoteFlag_toggleAction() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
  });
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return setCallNoteFlag(noteId, 'action');
  });
  _assertSuccess(r, 'Flag to action');
  _assertEq(r.note.flagType, 'action');

  r = _asUser(_TEST_INDIA_EMAIL, function () {
    return setCallNoteFlag(noteId, '');
  });
  _assertSuccess(r, 'Clear flag');
  _assertEq(r.note.flagType, '');
}

function test_cn_setCallNoteFlag_transitionClearsResolved() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
    setCallNoteFlag(noteId, 'action');
    setCallNoteResolved(noteId, true);
  });
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return setCallNoteFlag(noteId, 'training');
  });
  _assertSuccess(r);
  _assertEq(r.note.flagType, 'training', 'Transitioned to training');
  _assertEq(r.note.resolved, false, 'Resolved cleared on flag transition (INV-40)');
}

// ── setCallNoteResolved ──

function test_cn_setCallNoteResolved_actionOnly() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload({ flagType: 'action' })).note.noteId;
  });
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return setCallNoteResolved(noteId, true);
  });
  _assertSuccess(r, 'Resolve action flag');
  _assertEq(r.note.resolved, true, 'Note is resolved');

  r = _asUser(_TEST_INDIA_EMAIL, function () {
    return setCallNoteResolved(noteId, false);
  });
  _assertSuccess(r, 'Un-resolve');
  _assertEq(r.note.resolved, false);
}

function test_cn_setCallNoteResolved_rejectsNonAction() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload({ flagType: 'training' })).note.noteId;
  });
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return setCallNoteResolved(noteId, true);
  });
  _assertFailure(r, 'action-flagged', 'Resolve rejects non-action (INV-34)');
}

// ── deleteCallNote ──

function test_cn_deleteCallNote_basic() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
  });
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return deleteCallNote(noteId);
  });
  _assertSuccess(r, 'Delete should succeed');

  r = _asUser(_TEST_INDIA_EMAIL, function () {
    return deleteCallNote(noteId);
  });
  _assertFailure(r, 'not found', 'Double-delete should fail');
}

// CN-7 (cycle 23) — the note's free-text columns are '@' cells: a callback
// with a leading zero, a date-shaped caller and a number-shaped TRX read back
// exactly as typed, on create and on edit. Only a real sheet coerces, so this
// round trip is the pin the Node harness cannot be.
function test_cn_textColumnsKeepTheirText() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload({ callback: '0123456789', caller: '12/5', patientAndTrx: '0042' })).note.noteId;
  });
  var found = _asUser(_TEST_INDIA_EMAIL, function () { return searchMyCallNotes('0042', 'trx', null, true); });
  _assertEq((found.results || []).length, 1, 'the number-shaped TRX is found as text (exact match)');
  _assertEq(found.results[0].callback, '0123456789', 'the leading zero survives');
  _assertEq(found.results[0].caller, '12/5', 'a date-shaped caller stays text');
  _assertSuccess(_asUser(_TEST_INDIA_EMAIL, function () {
    return updateCallNote(noteId, _cnTestPayload({ callback: '0123456789', caller: '12/5', patientAndTrx: '0042', issue: '3/4' }));
  }), 'edit');
  found = _asUser(_TEST_INDIA_EMAIL, function () { return searchMyCallNotes('0042', 'trx', null, true); });
  _assertEq(found.results[0].issue, '3/4', 'an edited date-shaped issue stays text');
  _clearTestCallNotes();
}

// ── setCallNotePinned (cap enforcement) ──

function test_cn_setCallNotePinned_capAt3() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var ids = [];
  _asUser(_TEST_INDIA_EMAIL, function () {
    for (var j = 0; j < 4; j++) {
      ids.push(submitCallNote(_cnTestPayload({ caller: 'Caller ' + j })).note.noteId);
    }
  });
  _asUser(_TEST_INDIA_EMAIL, function () {
    _assertSuccess(setCallNotePinned(ids[0], true), 'Pin 1');
    _assertSuccess(setCallNotePinned(ids[1], true), 'Pin 2');
    _assertSuccess(setCallNotePinned(ids[2], true), 'Pin 3');
  });
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return setCallNotePinned(ids[3], true);
  });
  _assertFailure(r, 'max', '4th pin should be rejected (INV-50)');

  r = _asUser(_TEST_INDIA_EMAIL, function () {
    _assertSuccess(setCallNotePinned(ids[0], false), 'Unpin 1');
    return setCallNotePinned(ids[3], true);
  });
  _assertSuccess(r, 'After unpin, 4th pin should succeed');
}

// ── updateCallNote ──

function test_cn_updateCallNote_basic() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
  });
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return updateCallNote(noteId, _cnTestPayload({ issue: 'Updated issue' }));
  });
  _assertSuccess(r, 'Update should succeed');
  _assertEq(r.note.issue, 'Updated issue', 'Issue round-trips after edit');
  _assertEq(r.note.caller, 'Test Caller', 'Unchanged field preserved');
}

// ── manager gate on managerGetCallNotes ──

function test_cn_managerGetCallNotes_nonManagerRejected() {
  _assertSuiteCaller_();
  var r = _asUser(_TEST_INDIA_EMAIL, function () {
    return managerGetCallNotes(_TEST_INDIA_ID, fmtDate_(new Date()));
  });
  _assertNotNull(r.error, 'Non-manager should be rejected');
  _assertContains(r.error, 'Manager access');
}


// ════════════════════════════════════════════════════════════════════════════
//  NORMALTIME 1899 COERCION + SAFE TIMEZONE (smoke-safe)
// ════════════════════════════════════════════════════════════════════════════

function test_normalizeTime_1899DateCoercion() {
  _assertSuiteCaller_();
  // Sheets coerces "09:30:00" into a Date with base date 1899-12-30T09:30:00.
  // normalizeTime_ must detect the Date and re-format to HH:mm:ss.
  const d = new Date(1899, 11, 30, 9, 30, 0);
  const result = normalizeTime_(d);
  _assertTrue(/^\d{2}:\d{2}:\d{2}$/.test(result),
    'Should return HH:mm:ss for 1899 coerced Date, got "' + result + '"');
  _assertTrue(result.indexOf('1899') < 0, 'Must not contain year string');
}

function test_safeTimezone_validPassthrough() {
  _assertSuiteCaller_();
  _assertEq(safeTimezone_('Asia/Kolkata'), 'Asia/Kolkata');
  _assertEq(safeTimezone_('America/Chicago'), 'America/Chicago');
}

function test_safeTimezone_invalidFallback() {
  _assertSuiteCaller_();
  _assertEq(safeTimezone_('NotATimezone'), CONFIG.TIMEZONE, 'Invalid tz falls back to CONFIG');
  _assertEq(safeTimezone_(''), CONFIG.TIMEZONE, 'Empty string falls back');
  _assertEq(safeTimezone_(null), CONFIG.TIMEZONE, 'Null falls back');
}


// ════════════════════════════════════════════════════════════════════════════
//  AUTOMATION TRIGGER GATES (INV-44)
// ════════════════════════════════════════════════════════════════════════════

function test_triggerGate_eodDigest_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendCallNotesEodDigest(); });
  }, 'manager access required', 'Non-manager should be rejected');
}

// Item 7 — the note-retention purge is destructive + reachable via
// google.script.run, so it must reject non-managers like the other purges.
function test_triggerGate_purgeOldCallNotes_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { purgeOldCallNotes(); });
  }, 'manager access required', 'Non-manager should not be able to purge notes');
}

// Cold-archive tier — a top-level trigger handler reachable via google.script.run
// that moves (deletes-from-live) per-rep Notes rows, so it carries the same
// assertManagerCaller_ gate as the purge (INV-44 family).
function test_triggerGate_archiveOldCallNotes_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { archiveOldCallNotes(); });
  }, 'manager access required', 'Non-manager should not be able to archive notes');
}

// 3rd-tier cold-store purge — the ONLY mechanism that irreversibly deletes
// archived (NotesArchive) rows; same INV-44 gate as the other destructive
// trigger handlers.
function test_triggerGate_purgeArchivedCallNotes_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { purgeArchivedCallNotes(); });
  }, 'manager access required', 'Non-manager should not be able to purge the cold archive');
}

// M10 — the FormSubmissions/FormTokens PHI purge is the most destructive
// trigger handler of all; its gate was the only one of the seven untested.
function test_triggerGate_purgeExpiredFormData_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { purgeExpiredFormData(); });
  }, 'manager access required', 'Non-manager should not be able to fire the PHI purge');
}

// M10 — without this gate a non-manager rep could silently disable every
// automation trigger (INV-61). The gate throws BEFORE any trigger is touched,
// so this is safe to run against production.
function test_triggerGate_removeAutomationTriggers_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { removeAutomationTriggers(); });
  }, 'manager access required', 'Non-manager must not be able to disable automation');
}

// Item 9 — manager comments on any note are manager-gated.
function test_setCallNoteManagerComment_nonManagerRejected() {
  _assertSuiteCaller_();
  _asUser(_TEST_INDIA_EMAIL, function () {
    const r = setCallNoteManagerComment(_TEST_PH_ID, 'nonexistent-note', 'nice work');
    _assertEq(r.success, false, 'non-manager rejected');
    _assertContains(r.error, 'Manager access required');
  });
}

function test_triggerGate_weeklyDigests_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendCallNotesWeeklyDigests(); });
  }, 'manager access required');
}

function test_triggerGate_missedPunch_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendDailyMissedPunchAlerts(); });
  }, 'manager access required');
}

function test_triggerGate_urgentDigest_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendCallNotesUrgentDigest(); });
  }, 'manager access required');
}

function test_triggerGate_trainingOverdue_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendTrainingOverdueDigest(); });
  }, 'manager access required');
}

// Automation-failure push — a top-level trigger handler reachable via
// google.script.run, so it carries the MANAGER_EMAILS assertManagerCaller_ gate
// (INV-44 family), NOT emp.isAdmin (it runs as the installer in a trigger).
function test_triggerGate_automationHealthDigest_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendAutomationHealthDigest(); });
  }, 'manager access required');
}

// DeptRequests v2 — the SLA reminder digest is a trigger handler, so it carries
// the MANAGER_EMAILS assertManagerCaller_ gate (INV-44 family).
function test_triggerGate_deptReqReminder_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendDeptRequestReminderDigest(); });
  }, 'manager access required');
}

// The consolidated daily brief (#2, INV-151) is a trigger handler, so it
// carries the MANAGER_EMAILS assertManagerCaller_ gate (INV-44 family).
function test_triggerGate_managerDailyBrief_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendManagerDailyBrief(); });
  }, 'manager access required');
}

// The Timesheet cold-archive (#7, INV-153) is a trigger handler mutating the
// payroll tab, so it carries the MANAGER_EMAILS assertManagerCaller_ gate
// (INV-44 family). Disabled by default, so the manager-context trigger run is
// a no-op — this test only exercises the gate.
function test_triggerGate_timesheetArchive_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { archiveOldTimesheetRows(); });
  }, 'manager access required');
}

function test_triggerGate_selfTest_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { runNightlySelfTest(); });
  }, 'manager access required');
}

// ── creditMonthlyPtoAccruals (operator 2026-08-18, automated accrual) ──
function test_triggerGate_ptoAccrual_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { creditMonthlyPtoAccruals(); });
  }, 'manager access required');
}

// The READ-ONLY accrual preview is top-level too, so it is reachable via
// google.script.run — read-only does not mean ungated: the report names every
// accruing rep, their rate and their worked hours.
function test_triggerGate_previewPtoAccruals_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { previewPtoAccruals(); });
  }, 'manager access required');
}

// The one-click editor entry point for the inspect form is top-level too, so
// it is reachable via google.script.run and carries its own gate rather than
// inheriting previewPtoAccruals' — the refusal must name what was invoked.
function test_triggerGate_previewPtoAccrualsLastMonth_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { previewPtoAccrualsLastMonth(); });
  }, 'manager access required');
}

// The open-punch scan (operator 2026-09-15) rides the runDailyChecks
// dispatcher, so BOTH are top-level and reachable via google.script.run and
// both carry their own gate — the dispatcher's does not stand in for the job's.
function test_triggerGate_checkOpenPunches_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { checkOpenPunches(); });
  }, 'manager access required');
}
function test_triggerGate_runDailyChecks_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { runDailyChecks(); });
  }, 'manager access required');
}

// The QA review-record retention purge (Phase-3 follow-on, 2026-08-28) is a
// trigger handler → INV-44 gate. Destructive when enabled, so the gate is
// load-bearing; with the default window 0 a gated caller still can't reach it.
function test_triggerGate_qaReviewPurge_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { purgeOldQaReviews(); });
  }, 'manager access required');
}

// 26post QA-R2 — the stored-audio clean-up removes mailbox messages for good,
// and is a trigger handler: the same gate, refused before anything is read.
function test_triggerGate_qaAudioCleanup_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { removeExpiredQaAudio(); });
  }, 'manager access required');
}

function test_triggerGate_coachingAudioCleanup_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { removeExpiredCoachingAudio(); });
  }, 'manager access required');
}

// Design handoff PR 4 (K8) — the weekly agent recap is a trigger handler
// reachable via google.script.run, so it carries the MANAGER_EMAILS gate.
function test_triggerGate_coachingRecap_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { sendCoachingRecapDigest(); });
  }, 'manager access required');
}

// Operator testing note 4 follow-on (2026-09-11) — the scheduled Spanish
// auto-assign is a trigger handler reachable via google.script.run and it
// WRITES claim rows for the whole queue, so it carries the MANAGER_EMAILS
// gate (INV-44). The gate fires before the flag check and before any Gmail
// read, so this rejection is observable with the flag off and no members.
function test_triggerGate_spanishAutoAssign_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { autoAssignSpanishThreadsScheduled(); });
  }, 'manager access required');
}

// Cycle-18 F11 follow-on (2026-09-11) — the diagnostics retention purge
// (ViewUsage + ClientErrors) is a trigger handler reachable via
// google.script.run, so it carries the MANAGER_EMAILS gate (INV-44). A
// non-manager must throw BEFORE any window read or sheet touch.
function test_triggerGate_diagnosticsPurge_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { purgeOldDiagnostics(); });
  }, 'manager access required');
}

// Operator 2026-09-11 — the three same-slot DISPATCHERS (runHourlyJobs /
// runWeeklyDigests / runNightlyPurges) own the triggers their eight jobs used
// to (Apps Script caps installable triggers at 20 per user per script; the
// installer had reached 21 and threw on the last create). Each dispatcher is a
// top-level trigger handler reachable via google.script.run, so it carries
// the MANAGER_EMAILS gate (INV-44) BEFORE it runs a single job — a
// non-manager must throw here, never reach the jobs' own gates.
function test_triggerGate_hourlyJobs_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { runHourlyJobs(); });
  }, 'manager access required');
}
// Batch S: this was `test_triggerGate_weeklyDigests_nonManagerThrows` — the
// SAME name as the sendCallNotesWeeklyDigests gate test above it, so as the
// later declaration it silently SHADOWED that one: both registrations ran
// this body and the digest's own gate went unverified while the count read
// 315. The S4 pin now fails CI on a test function defined twice.
function test_triggerGate_runWeeklyDigests_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { runWeeklyDigests(); });
  }, 'manager access required');
}
function test_triggerGate_nightlyPurges_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { runNightlyPurges(); });
  }, 'manager access required');
}

// A blank stamp after a credit (recovered from the credit history, 25post), one in-arrears credit whose
// AMOUNT comes from real punched hours (the operator's rule: PTO hours per
// hours WORKED — 3.08 per 80 by default), idempotent re-run, and the
// pto-disabled skip that FREEZES the stamp (so a re-enabled rep gets the
// capped catch-up instead of silently losing months).
// The fixture writes two 8-hour days into the credited month and DELETES them
// in finally: leaving them would make every later run credit a different
// amount, so the assertion would rot rather than fail honestly.
// Balance restored ABSOLUTELY in finally (never a relative un-credit — a
// partial failure before the credit would otherwise corrupt the fixture).
function test_creditPtoAccrual_seedCreditIdempotent() {
  _assertSuiteCaller_();
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  let rowIdx = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === _TEST_INDIA_ID) { rowIdx = i + 1; break; }
  }
  if (rowIdx < 0) { _skipTest('India test employee not on roster'); }
  const qCell = sheet.getRange(rowIdx, EMP.PTO_ACCRUAL + 1);
  const rCell = sheet.getRange(rowIdx, EMP.ACCRUED_THROUGH + 1);
  const ptoCell = sheet.getRange(rowIdx, EMP.PTO_ENABLED + 1);
  const balCell = sheet.getRange(rowIdx, EMP.ANNUAL_LEAVE + 1);
  const prevQ = qCell.getValue(), prevR = rCell.getValue(), prevPto = ptoCell.getValue();
  const balBefore = parseFloat(balCell.getValue()) || 0;
  const props = PropertiesService.getScriptProperties();
  const prevMgr = _stashProp_('MANAGER_EMAILS');
  props.setProperty('MANAGER_EMAILS', (prevMgr ? prevMgr + ',' : '') + _TEST_MGR_EMAIL);
  try {
    const nowYm = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM');
    const lastYm = accrualMonthsToCredit_('', nowYm).newStamp;
    const lp = lastYm.split('-');
    const backYm = lp[1] === '01' ? (parseInt(lp[0], 10) - 1) + '-12'
      : lp[0] + '-' + String(parseInt(lp[1], 10) - 1).padStart(2, '0');
    let res;
    // Two full 8-hour days INSIDE the month that will be credited. Written
    // directly (not via recordPunch) because the dates are weeks in the past.
    //
    // CLEAR THE WHOLE CREDITED MONTH FIRST. The credit reads every Timesheet
    // row this employee has in that month, and _TEST_DATE_OLD / _VERY_OLD are
    // today minus 14 / 20 days — so on any run in the first three weeks of a
    // month, other tests' fixture punches for the SAME employee land inside
    // the month being credited and the "16 worked hours" this test asserts is
    // no longer the whole story (a 2026-09-01 run credited 35h). The same
    // calendar-dependence class as the documented editor-test hazard (a): the
    // test was date-dependent, not wrong, and passed for the fortnight after
    // it was written.
    const monthRows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    if (monthRows) {
      _deleteRowsWhereLocked_(monthRows, 3, function (r) {
        return String(r[ADP.EMP_ID] || '').trim() === _TEST_INDIA_ID
          && String(normalizeDate_(r[ADP.DATE]) || '').indexOf(lastYm) === 0;
      });
    }
    const d1 = lastYm + '-05', d2 = lastYm + '-06';
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d1, '09:00:00', 'IN',  'ClockIn');
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d1, '17:00:00', 'OUT', 'ClockOut');
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d2, '09:00:00', 'IN',  'ClockIn');
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d2, '17:00:00', 'OUT', 'ClockOut');
    // The rate is the operator's real one; the expected credit is the arithmetic
    // it implies for 16 worked hours — NOT a number read back from the helper
    // under test (that would assert only that the code agrees with itself).
    const RATE = 3.08;                                  // PTO hours per basis hours
    const basis = CONFIG.PTO_ACCRUAL_BASIS_HOURS, perDay = CONFIG.PTO_HOURS_PER_DAY;
    const expectDays = Math.round(((16 * RATE / basis) / perDay) * 100) / 100;
    _assertTrue(expectDays > 0, 'the fixture earns a non-zero, non-trivial credit');
    // 1. RATE on. (The blank-stamp SEED used to be step 1; since 25post a blank
    //    stamp first asks the credit history, and this employee's history is
    //    every earlier run of this test — so whether it seeded or recovered
    //    depended on the month of the last run. The no-history seed is driven
    //    in the Node harness; the recovery is step 3b below, after a credit
    //    this run wrote itself.)
    qCell.setValue(RATE); invalidateRosterCache_();
    // 2. CREDIT — stamp one month further back: exactly one in-arrears month,
    //    and the credit equals the hours actually worked in it.
    rCell.setValue(backYm); invalidateRosterCache_();
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + expectDays, 0.001,
      'credited the hours-driven amount for the worked month');
    _assertEq(accrualStampYm_(rCell.getValue()), lastYm, 'stamp advanced with the credit');
    // 3. IDEMPOTENT — a re-run owes nothing.
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + expectDays, 0.001,
      'idempotent re-run credits nothing');
    // 3b. BLANK after a credit (25post) — the cell is cleared by hand: the run
    //     plans from the newest credit on record (the one step 2 just wrote),
    //     rewrites the cell, and credits nothing twice and skips nothing.
    rCell.setValue(''); invalidateRosterCache_();
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    _assertEq(accrualStampYm_(rCell.getValue()), lastYm, 'a blank stamp is rewritten from the newest credit on record');
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + expectDays, 0.001,
      'a blank stamp after a credit credits nothing twice');
    // 4. PTO-DISABLED — no credit AND the stamp stays frozen.
    ptoCell.setValue('FALSE'); rCell.setValue(backYm); invalidateRosterCache_();
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + expectDays, 0.001,
      'disabled rep not credited');
    _assertEq(accrualStampYm_(rCell.getValue()), backYm, 'disabled rep stamp frozen');
  } finally {
    _clearRowsByEmp(getAdpSS_().getSheetByName(CONFIG.ADP_TAB), _TEST_INDIA_ID, ADP.EMP_ID, 3);
    _unstashProp_('MANAGER_EMAILS');
    qCell.setValue(prevQ === null || prevQ === undefined ? '' : prevQ);
    rCell.setValue(prevR === null || prevR === undefined ? '' : prevR);
    ptoCell.setValue(prevPto === null || prevPto === undefined ? '' : prevPto);
    balCell.setValue(balBefore);   // ABSOLUTE restore — safe on any partial failure
    invalidateRosterCache_();
  }
}

// The PREVIEW must predict the CREDIT exactly — that is the entire claim behind
// showing it to an operator before the 6pm job runs, and a preview that merely
// re-implements the resolver would satisfy itself while telling them nothing.
// Same fixture discipline as the credit test above (the credited month cleared
// first, so other fixtures' punches for this employee cannot join in), with one
// deliberate difference: the second day is left OPEN. A run that counts one
// complete day and declines to count one incomplete one is the case the audit
// row used to leave silent, so the preview is asserted on BOTH halves.
function test_previewPtoAccrual_predictsTheCredit() {
  _assertSuiteCaller_();
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  let rowIdx = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === _TEST_INDIA_ID) { rowIdx = i + 1; break; }
  }
  if (rowIdx < 0) { _skipTest('India test employee not on roster'); }
  const qCell = sheet.getRange(rowIdx, EMP.PTO_ACCRUAL + 1);
  const rCell = sheet.getRange(rowIdx, EMP.ACCRUED_THROUGH + 1);
  const ptoCell = sheet.getRange(rowIdx, EMP.PTO_ENABLED + 1);
  const balCell = sheet.getRange(rowIdx, EMP.ANNUAL_LEAVE + 1);
  const prevQ = qCell.getValue(), prevR = rCell.getValue(), prevPto = ptoCell.getValue();
  const balBefore = parseFloat(balCell.getValue()) || 0;
  const props = PropertiesService.getScriptProperties();
  const prevMgr = _stashProp_('MANAGER_EMAILS');
  props.setProperty('MANAGER_EMAILS', (prevMgr ? prevMgr + ',' : '') + _TEST_MGR_EMAIL);
  try {
    const nowYm = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM');
    const lastYm = accrualMonthsToCredit_('', nowYm).newStamp;
    const lp = lastYm.split('-');
    const backYm = lp[1] === '01' ? (parseInt(lp[0], 10) - 1) + '-12'
      : lp[0] + '-' + String(parseInt(lp[1], 10) - 1).padStart(2, '0');
    const ts = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    if (ts) {
      _deleteRowsWhereLocked_(ts, 3, function (r) {
        return String(r[ADP.EMP_ID] || '').trim() === _TEST_INDIA_ID
          && String(normalizeDate_(r[ADP.DATE]) || '').indexOf(lastYm) === 0;
      });
    }
    const d1 = lastYm + '-05', d2 = lastYm + '-06';
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d1, '09:00:00', 'IN',  'ClockIn');
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d1, '17:00:00', 'OUT', 'ClockOut');
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d2, '09:00:00', 'IN',  'ClockIn');   // never closed
    const RATE = 3.08;
    const basis = CONFIG.PTO_ACCRUAL_BASIS_HOURS, perDay = CONFIG.PTO_HOURS_PER_DAY;
    const expectDays = Math.round(((8 * RATE / basis) / perDay) * 100) / 100;
    _assertTrue(expectDays > 0, 'the fixture earns a non-zero credit');
    qCell.setValue(RATE); rCell.setValue(backYm); invalidateRosterCache_();

    let prev;
    _asUser(_TEST_MGR_EMAIL, function () { prev = previewPtoAccruals(); });
    _assertSuccess(prev);
    let me = null;
    prev.reps.forEach(function (r) { if (r.id === _TEST_INDIA_ID) me = r; });
    _assertTrue(!!me, 'the accruing test rep appears in the preview');
    _assertEq(me.months.join(','), lastYm, 'exactly the one in-arrears month is owed');
    _assertTrue(me.onTimesheet, 'the rep is found on the Timesheet under their own employee id');
    _assertEqClose(me.hours, 8, 0.001, 'the preview counted the one COMPLETE day');
    _assertEq(me.incompleteDays, 1, 'and reported the open day rather than swallowing it');
    _assertEqClose(me.wouldCreditDays, expectDays, 0.001, 'the preview predicts the hours-driven credit');
    _assertEq(me.zeroReason, '', 'a rep with worked hours carries no zero reason');
    // READ-ONLY. If either of these moved, every other assertion here is moot.
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore, 0.001, 'the preview credited nothing');
    _assertEq(accrualStampYm_(rCell.getValue()), backYm, 'the preview advanced no stamp');

    // …and the real job lands EXACTLY what was previewed.
    let res;
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + me.wouldCreditDays, 0.001,
      'the credit landed exactly the previewed amount');
    _assertEq(accrualStampYm_(rCell.getValue()), lastYm, 'stamp advanced with the credit');
    const note = _findLatestAuditNote(_TEST_INDIA_ID, 'PtoAccrualCredit');
    _assertTrue(note.indexOf('1 incomplete day(s) NOT counted') >= 0,
      'the credited audit row NAMES the day it did not count, got: ' + note);

    // ── INSPECT mode. The stamp now reads lastYm, so the ORDINARY preview says
    // "nothing owed" for this rep — which is exactly the blind spot inspect
    // exists to remove. Same month, stamp ignored, hours still readable.
    let insp;
    _asUser(_TEST_MGR_EMAIL, function () { insp = previewPtoAccruals(lastYm); });
    _assertSuccess(insp);
    _assertEq(insp.inspectYm, lastYm, 'the report knows which month it inspected');
    let mi = null;
    insp.reps.forEach(function (r) { if (r.id === _TEST_INDIA_ID) mi = r; });
    _assertTrue(!!mi, 'a rep whose stamp has CLOSED the month still appears under inspect');
    _assertEqClose(mi.hours, 8, 0.001, 'and the month\'s hours are still readable');
    _assertTrue(mi.settled, 'marked SETTLED — column R already covers this month');
    _assertTrue(insp.text.indexOf('Column R is IGNORED') >= 0, 'the report states it ignored the stamp');
    // Still read-only, on the path that ignores the stamp.
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + me.wouldCreditDays, 0.001,
      'the inspection credited nothing');
    _assertEq(accrualStampYm_(rCell.getValue()), lastYm, 'the inspection advanced no stamp');
    // Both guards refuse rather than report something the operator would act on.
    let bad;
    _asUser(_TEST_MGR_EMAIL, function () { bad = previewPtoAccruals('2026-13'); });
    _assertTrue(bad && bad.success === false, 'a malformed month is refused');
    _asUser(_TEST_MGR_EMAIL, function () { bad = previewPtoAccruals(nowYm); });
    _assertTrue(bad && bad.success === false, 'the CURRENT (incomplete) month is refused');

    // ── The NO-ROWS case, which is the one the operator actually hit: an
    // accruing rep with a rate, an owed month, and no Timesheet rows under
    // their employee id at all. It must NOT pass through silently — it earns a
    // legitimate zero, and the zero has to be recorded WITH its reason (a null
    // `earned` here would skip the audit row entirely and record the rep
    // nowhere, which is the regression this half exists to catch).
    const balAfterCredit = parseFloat(balCell.getValue()) || 0;
    _clearRowsByEmp(getAdpSS_().getSheetByName(CONFIG.ADP_TAB), _TEST_INDIA_ID, ADP.EMP_ID, 3);
    rCell.setValue(backYm); invalidateRosterCache_();
    let bare;
    _asUser(_TEST_MGR_EMAIL, function () { bare = previewPtoAccruals(); });
    _assertSuccess(bare);
    let none = null;
    bare.reps.forEach(function (r) { if (r.id === _TEST_INDIA_ID) none = r; });
    _assertTrue(!!none, 'a rep with no punches still appears in the preview');
    _assertTrue(!none.onTimesheet, 'and is reported as absent from the Timesheet');
    _assertEqClose(none.wouldCreditDays, 0, 0.001, 'no hours, no credit');
    _assertTrue(none.zeroReason.indexOf('no Timesheet rows at all under employee id ' + _TEST_INDIA_ID) >= 0,
      'the zero NAMES the employee id it found nothing under, got: ' + none.zeroReason);
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balAfterCredit, 0.001, 'a zero month credits nothing');
    _assertEq(accrualStampYm_(rCell.getValue()), lastYm, 'and the stamp still advances past it');
    const zeroNote = _findLatestAuditNote(_TEST_INDIA_ID, 'PtoAccrualCredit');
    _assertTrue(zeroNote.indexOf('no Timesheet rows at all under employee id ' + _TEST_INDIA_ID) >= 0,
      'the ZERO audit row is written and carries the reason, got: ' + zeroNote);
  } finally {
    _clearRowsByEmp(getAdpSS_().getSheetByName(CONFIG.ADP_TAB), _TEST_INDIA_ID, ADP.EMP_ID, 3);
    _unstashProp_('MANAGER_EMAILS');
    qCell.setValue(prevQ === null || prevQ === undefined ? '' : prevQ);
    rCell.setValue(prevR === null || prevR === undefined ? '' : prevR);
    ptoCell.setValue(prevPto === null || prevPto === undefined ? '' : prevPto);
    balCell.setValue(balBefore);   // ABSOLUTE restore — safe on any partial failure
    invalidateRosterCache_();
  }
}

// THE 2026-08 SEQUENCE, replayed (operator 2026-09-15). This is the failure
// that actually happened, in order: a rep with an OPEN day at credit time is
// credited zero and the stamp closes the month; the missing punch is approved
// days later; the next credit run must TOP UP the difference on its own. If
// this test ever goes red, late payroll data is being lost behind the stamp
// again — which is silent in production, by construction.
function test_accrualReconcile_topsUpLateData() {
  _assertSuiteCaller_();
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  let rowIdx = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === _TEST_INDIA_ID) { rowIdx = i + 1; break; }
  }
  if (rowIdx < 0) { _skipTest('India test employee not on roster'); }
  // THE LEDGER IS THIS TEST'S PRECONDITION, so it must start from a known one.
  // `readAccrualLedger_` keeps the HIGHEST hours per (emp, month) — deliberately,
  // because that high-water mark is what makes the credit idempotent on hours
  // already paid for. `test_previewPtoAccrual_predictsTheCredit` runs earlier in
  // this same execution, credits THIS rep for THIS month from an 8-hour day, and
  // clears only the Timesheet afterwards: the AuditLog is append-only and
  // `cleanupTestData` sweeps it at the END of the suite. So step 3's "the late
  // punch revealed 8 hours where 0 was credited" compared 8 against the sibling's
  // leaked 8, resolved to `ok`, and reported `toppedUp: 0`. The production rule is
  // right; the baseline was not ours. `_clearTestState` exists for exactly this —
  // read its comment — and it also resets the balance, so `balBefore` below is the
  // suite default rather than whatever the previous test left.
  _clearTestState(_TEST_INDIA_ID);
  const qCell = sheet.getRange(rowIdx, EMP.PTO_ACCRUAL + 1);
  const rCell = sheet.getRange(rowIdx, EMP.ACCRUED_THROUGH + 1);
  const balCell = sheet.getRange(rowIdx, EMP.ANNUAL_LEAVE + 1);
  const prevQ = qCell.getValue(), prevR = rCell.getValue();
  const balBefore = parseFloat(balCell.getValue()) || 0;
  const props = PropertiesService.getScriptProperties();
  const prevMgr = _stashProp_('MANAGER_EMAILS');
  const prevRec = _stashProp_('PTO_ACCRUAL_RECONCILE');
  props.setProperty('MANAGER_EMAILS', (prevMgr ? prevMgr + ',' : '') + _TEST_MGR_EMAIL);
  try {
    const nowYm = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM');
    const lastYm = accrualMonthsToCredit_('', nowYm).newStamp;
    const lp = lastYm.split('-');
    const backYm = lp[1] === '01' ? (parseInt(lp[0], 10) - 1) + '-12'
      : lp[0] + '-' + String(parseInt(lp[1], 10) - 1).padStart(2, '0');
    const ts = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    if (ts) {
      _deleteRowsWhereLocked_(ts, 3, function (r) {
        return String(r[ADP.EMP_ID] || '').trim() === _TEST_INDIA_ID
          && String(normalizeDate_(r[ADP.DATE]) || '').indexOf(lastYm) === 0;
      });
    }
    const RATE = 3.08;
    const basis = CONFIG.PTO_ACCRUAL_BASIS_HOURS, perDay = CONFIG.PTO_HOURS_PER_DAY;
    const d1 = lastYm + '-09';
    // ── 1. The day is OPEN at credit time: clocked in, never out.
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d1, '09:00:00', 'IN', 'ClockIn');
    qCell.setValue(RATE); rCell.setValue(backYm); invalidateRosterCache_();
    let res;
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore, 0.001,
      'an open day earns NOTHING — the credit does not invent a clock-out');
    _assertEq(accrualStampYm_(rCell.getValue()), lastYm, 'and the stamp closes the month anyway');
    const zeroNote = _findLatestAuditNote(_TEST_INDIA_ID, 'PtoAccrualCredit');
    _assertTrue(zeroNote.indexOf('1 incomplete day(s) NOT counted') >= 0,
      'the zero row names the open day, got: ' + zeroNote);

    // ── 2. The missing punch is approved AFTERWARDS (the ADJ- row the
    //      approval flow writes). The month is already settled.
    _appendTestPunch(_TEST_INDIA_ID, 'Test India User', d1, '17:00:00', 'OUT', 'ADJ-ClockOut');
    invalidateRosterCache_();

    // ── 3. The NEXT run must top up on its own. Before this existed the run
    //      returned "nothing owed" and those 8 hours were lost for good.
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    const expectDays = Math.round(((8 * RATE / basis) / perDay) * 100) / 100;
    _assertEq(res.toppedUp, 1, 'exactly one rep was topped up');
    _assertEqClose(res.topUpDays, expectDays, 0.001, 'by the hours the late punch revealed');
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + expectDays, 0.001,
      'and the BALANCE moved by that amount');
    const topNote = _findLatestAuditNote(_TEST_INDIA_ID, 'PtoAccrualCredit');
    _assertTrue(topNote.indexOf('TOP-UP') >= 0, 'the top-up row names itself, got: ' + topNote);
    _assertTrue(topNote.indexOf('hoursWorked=8') >= 0,
      'and records the NEW total, so the next run reconciles against it: ' + topNote);

    // ── 4. IDEMPOTENT. The pass runs every day; it must credit once.
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    _assertEq(res.toppedUp, 0, 'a settled top-up does not repeat');
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + expectDays, 0.001,
      'and the balance is unchanged by the re-run');

    // ── 5. A SHORTFALL is reported, never clawed back. Delete the clock-out
    //      and the month now reads fewer hours than were credited.
    const ts2 = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    _deleteRowsWhereLocked_(ts2, 3, function (r) {
      return String(r[ADP.EMP_ID] || '').trim() === _TEST_INDIA_ID
        && String(normalizeDate_(r[ADP.DATE]) || '') === d1
        && normalizeType_(String(r[ADP.COMMENTS])) === 'ClockOut';
    }, 1);
    invalidateRosterCache_();
    _asUser(_TEST_MGR_EMAIL, function () { res = creditMonthlyPtoAccruals(); });
    _assertSuccess(res);
    _assertEqClose(parseFloat(balCell.getValue()) || 0, balBefore + expectDays, 0.001,
      'a SHORTFALL never reduces a balance');
    _assertTrue(res.shortfalls >= 1, 'it is reported instead, got ' + res.shortfalls);
  } finally {
    _clearRowsByEmp(getAdpSS_().getSheetByName(CONFIG.ADP_TAB), _TEST_INDIA_ID, ADP.EMP_ID, 3);
    _unstashProp_('MANAGER_EMAILS');
    _unstashProp_('PTO_ACCRUAL_RECONCILE');
    qCell.setValue(prevQ === null || prevQ === undefined ? '' : prevQ);
    rCell.setValue(prevR === null || prevR === undefined ? '' : prevR);
    balCell.setValue(balBefore);   // ABSOLUTE restore — safe on any partial failure
    invalidateRosterCache_();
  }
}

// INV-153 — the archive window resolver: disabled by default; sub-floor values
// clamp UP to TIMESHEET_ARCHIVE_MIN_DAYS (an operator typo like 30 must never
// strip active-payroll-window rows out of the live tab); garbage disables.
// Writes only the Script Property (restored in finally) — no sheet touch.
function test_timesheetArchive_windowFloorAndDefault() {
  _assertSuiteCaller_();
  const props = PropertiesService.getScriptProperties();
  const prev = _stashProp_('TIMESHEET_ARCHIVE_DAYS');
  try {
    props.deleteProperty('TIMESHEET_ARCHIVE_DAYS');
    _assertEq(getTimesheetArchiveDays_(), 0, 'unset property + CONFIG 0 → disabled');
    props.setProperty('TIMESHEET_ARCHIVE_DAYS', '30');
    _assertEq(getTimesheetArchiveDays_(), TIMESHEET_ARCHIVE_MIN_DAYS, 'sub-floor value clamps UP to the floor');
    props.setProperty('TIMESHEET_ARCHIVE_DAYS', '400');
    _assertEq(getTimesheetArchiveDays_(), 400, 'at/above the floor passes through');
    props.setProperty('TIMESHEET_ARCHIVE_DAYS', 'garbage');
    _assertEq(getTimesheetArchiveDays_(), 0, 'unparseable → disabled (fail-safe)');
    props.setProperty('TIMESHEET_ARCHIVE_DAYS', '-5');
    _assertEq(getTimesheetArchiveDays_(), 0, 'negative → disabled');
  } finally {
    _unstashProp_('TIMESHEET_ARCHIVE_DAYS');
  }
}

// F(cycle-8 M-13): BEHAVIORAL coverage for the shared mover behind all three
// archive tiers (CN archive, CN cold purge feeder, Timesheet archive) — it
// mutates the payroll tab nightly and was pinned only by source tripwires.
// Uses two throwaway TEST_ tabs in the ADP spreadsheet, removed in finally.
function test_archiveSheetRowsOlderThan_behavioral() {
  _assertSuiteCaller_();
  const ss = getAdpSS_();
  const SRC = 'TEST_ArchSrc', DST = 'TEST_ArchDst';
  let src = null, dst = null;
  try {
    try { const s0 = ss.getSheetByName(SRC); if (s0) ss.deleteSheet(s0); } catch (e) {}
    try { const d0 = ss.getSheetByName(DST); if (d0) ss.deleteSheet(d0); } catch (e) {}
    src = ss.insertSheet(SRC); dst = ss.insertSheet(DST);
    // Two-row header (the ADP Timesheet shape) — row 2 deliberately carries a
    // date-LIKE string so headerRows:2 (not just the null-guard) is what saves it.
    src.getRange(1, 1, 2, 3).setValues([
      ['Company Code', 'Date', 'Note'],
      ['2000-01-01', '2000-01-01', 'header row 2 — must never move'],
    ]);
    // Data rows in APPEND order (not date order — the INV-153 rationale): a
    // late BACK-FILL old row lands AFTER newer rows. Cutoff = 2026-01-01.
    src.getRange(3, 1, 4, 3).setValues([
      ['r1', '2025-06-10', 'old — moves'],
      ['r2', '2026-05-01', 'new — stays'],
      ['r3', '2025-12-31', 'old back-fill AFTER a newer row — moves'],
      ['r4', '2026-01-01', 'exactly at cutoff — stays (strict <)'],
    ]);
    // A short row (2 cells) — must pad to the requested width on the move.
    src.getRange(7, 1, 1, 2).setValues([['r5', '2025-01-15']]);
    SpreadsheetApp.flush();
    // Cutoff derived through the SAME parser the mover uses (CONFIG.TIMEZONE) —
    // Sheets coerces the fixture date strings to Date cells in the sheet's tz
    // (== CONFIG.TIMEZONE per S1.1), so a UTC-anchored cutoff would put the
    // at-cutoff row on the wrong side of the strict <.
    const cutoffMs = parseRetentionDateMs_('2026-01-01T00:00:00');
    const moved = archiveSheetRowsOlderThan_(src, dst, 1, cutoffMs, { headerRows: 2, width: 3 });
    _assertEq(moved, 3, 'moves exactly the 3 pre-cutoff data rows (incl. the append-order back-fill)');
    const dstVals = dst.getDataRange().getValues();
    _assertEq(dstVals.length, 3, 'archive holds exactly the moved rows');
    _assertEq(String(dstVals[0][0]), 'r1', 'sheet order preserved: r1 first');
    _assertEq(String(dstVals[1][0]), 'r3', 'the late back-fill moved too');
    _assertEq(String(dstVals[2][0]), 'r5', 'short row moved');
    _assertEq(String(dstVals[2][2]), '', 'short row padded to width 3');
    const srcVals = src.getDataRange().getValues();
    _assertEq(srcVals.length, 4, 'source keeps 2 header rows + r2 + r4');
    _assertEq(String(srcVals[1][2]), 'header row 2 — must never move', 'headerRows:2 protected the second header row');
    _assertEq(String(srcVals[2][0]), 'r2', 'post-cutoff row stayed');
    _assertEq(String(srcVals[3][0]), 'r4', 'at-cutoff row stayed (strict <)');
    // Idempotence: a second run finds nothing left to move.
    _assertEq(archiveSheetRowsOlderThan_(src, dst, 1, cutoffMs, { headerRows: 2, width: 3 }), 0, 're-run is a no-op');
    // Duplicate-never-lose ordering: append → flush → delete (source-level pin;
    // a mid-run death after the flush can only leave a duplicate in the archive).
    const fnSrc = String(archiveSheetRowsOlderThan_);
    _assertTrue(fnSrc.indexOf('setValues') < fnSrc.indexOf('SpreadsheetApp.flush') &&
                fnSrc.indexOf('SpreadsheetApp.flush') < fnSrc.indexOf('deleteRow'),
      'append-then-flush-then-delete ordering (a mid-run failure duplicates, never loses)');

    // ── Cycle-12 F3: opts.maxRows bounds the run and progress is MONOTONIC ──
    // Without a bound, a large first enable can't finish inside the 6-minute
    // ceiling, and because the append is already flushed every killed run
    // RE-APPENDS what it failed to delete — duplicating payroll into the
    // archive run after run. Capped runs must each move exactly maxRows and
    // permanently remove them from the source, so the backlog drains.
    src.getRange(src.getLastRow() + 1, 1, 3, 3).setValues([
      ['b1', '2025-03-01', 'backlog 1'],
      ['b2', '2025-03-02', 'backlog 2'],
      ['b3', '2025-03-03', 'backlog 3'],
    ]);
    SpreadsheetApp.flush();
    const dstBefore = dst.getLastRow();
    const first = archiveSheetRowsOlderThan_(src, dst, 1, cutoffMs,
      { headerRows: 2, width: 3, maxRows: 2 });
    _assertEq(first, 2, 'maxRows:2 moves exactly 2 rows, not the whole backlog');
    _assertEq(dst.getLastRow(), dstBefore + 2, 'archive grew by exactly 2 rows');
    const second = archiveSheetRowsOlderThan_(src, dst, 1, cutoffMs,
      { headerRows: 2, width: 3, maxRows: 2 });
    _assertEq(second, 1, 'the next run drains the remaining row (monotonic progress)');
    _assertEq(dst.getLastRow(), dstBefore + 3, 'no row moved twice — total is 3, not 5');
    _assertEq(archiveSheetRowsOlderThan_(src, dst, 1, cutoffMs,
      { headerRows: 2, width: 3, maxRows: 2 }), 0, 'drained backlog → no-op');
  } finally {
    try { if (src) ss.deleteSheet(src); } catch (e) {}
    try { if (dst) ss.deleteSheet(dst); } catch (e) {}
  }
}

// ── Client error beacon (#1, INV-150) ──────────────────────────────────────
// Rep-callable + locked + server-bounded append. Verifies: an unregistered
// caller is rejected; an oversized payload is truncated to the server caps;
// the row lands in the ClientErrors tab. Cleans up its own rows (they carry
// the TEST_ empId but ClientErrors isn't in cleanupTestData's sweep).
function test_recordClientError_authBoundsAndAppend() {
  _assertSuiteCaller_();
  // Reset the per-rep hourly rate cap so repeated suite runs can't starve it.
  try { CacheService.getScriptCache().remove('client_err_rate:' + _TEST_INDIA_ID); } catch (e) {}
  const nobody = _asUser('do-not-send-nobody@example.invalid', function () {
    return recordClientError({ message: 'x', stack: 'y', view: 'clock', source: 'onerror' });
  });
  _assertTrue(nobody && nobody.success === false, 'unregistered caller rejected');
  const empty = _asUser(_TEST_INDIA_EMAIL, function () {
    return recordClientError({ message: '   ', stack: 'y' });
  });
  _assertTrue(empty && empty.success === false, 'empty message rejected (nothing to record)');

  const bigMsg = new Array(1002).join('m');    // 1001 chars
  const bigStack = new Array(5002).join('s');  // 5001 chars
  const ok = _asUser(_TEST_INDIA_EMAIL, function () {
    return recordClientError({ message: bigMsg, stack: bigStack, view: 'callNotes', source: 'unhandledrejection' });
  });
  _assertTrue(ok && ok.success === true, 'valid beacon accepted');
  const sheet = getOrCreateClientErrorsSheet_();
  const lastRow = sheet.getLastRow();
  try {
    const row = sheet.getRange(lastRow, 1, 1, 6).getValues()[0];
    _assertEq(String(row[1]), _TEST_INDIA_ID, 'row carries the caller empId');
    _assertEq(String(row[2]), 'callNotes', 'row carries the active view');
    _assertEq(String(row[3]), 'unhandledrejection', 'source whitelisted');
    _assertEq(String(row[4]).length, CLIENT_ERR_MSG_MAX, 'message truncated to the server cap');
    _assertEq(String(row[5]).length, CLIENT_ERR_STACK_MAX, 'stack truncated to the server cap');
  } finally {
    // Delete every TEST_ row this (or a prior aborted) run appended — by KEY,
    // through the one sweep helper (F-22; cleanupTestData backstops it).
    _cleanupRowsByPrefix(sheet, 'TEST_', 1, 2);
  }
}

// ── What's new panel (#4, INV-152) ─────────────────────────────────────────
// WHATSNEW_KB_ID gates the feature (unset = dormant); a DRAFT article stays
// invisible to everyone (broadcast surface — INV-140/147); publishing it
// makes the body + edit stamp flow to reps.
function test_whatsNew_propertyGateAndDraftHidden() {
  _assertSuiteCaller_();
  // M-9 (cycle 10): runs against the KB FIXTURE, not the live store.
  return _withTestKb_(function () { _test_whatsNew_propertyGateAndDraftHidden_(); });
}
function _test_whatsNew_propertyGateAndDraftHidden_() {
  const props = PropertiesService.getScriptProperties();
  const prev = _stashProp_('WHATSNEW_KB_ID');
  let kbId = null;
  try {
    props.deleteProperty('WHATSNEW_KB_ID');
    const unset = _asUser(_TEST_INDIA_EMAIL, function () { return getWhatsNew(); });
    _assertTrue(unset && unset.none === true, 'unset property → dormant {none:true}');

    const saved = _asUser(_TEST_MGR_EMAIL, function () {
      return kbSaveItem({ title: 'TEST_WHATSNEW', type: 'article',
        body: 'changelog TESTWHATSNEWTOKEN', department: 'TEST', status: 'draft' });
    });
    _assertTrue(saved && saved.success, 'draft changelog article created');
    kbId = saved.id;
    props.setProperty('WHATSNEW_KB_ID', kbId);

    const draft = _asUser(_TEST_INDIA_EMAIL, function () { return getWhatsNew(); });
    _assertTrue(draft && draft.none === true, 'draft article stays invisible (broadcast rule)');

    const pub = _asUser(_TEST_MGR_EMAIL, function () { return kbPublishItem(kbId); });
    _assertTrue(pub && pub.success, 'published');
    const live = _asUser(_TEST_INDIA_EMAIL, function () { return getWhatsNew(); });
    _assertTrue(live && !live.none, 'published article flows to reps');
    _assertContains(String(live.bodyMd || ''), 'TESTWHATSNEWTOKEN', 'body delivered');
    _assertTrue(!!String(live.stamp || ''), 'edit stamp present (drives the client seen-flag)');
  } finally {
    _unstashProp_('WHATSNEW_KB_ID');
    if (kbId) {
      _asUser(_TEST_MGR_EMAIL, function () { try { kbDeleteItem(kbId); } catch (e) {} });
    }
  }
}

// Aggregation behind the urgent digest — finds urgent-flagged notes (urgent
// lives in subformData.flags[], NOT the FlagType column). Read-only, no email.
function test_cn_managerAggregateUrgent_findsUrgentNotOthers() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var urgentNote, plainNote;
  _asUser(_TEST_INDIA_EMAIL, function () {
    urgentNote = submitCallNote(_cnTestPayload({ flags: ['urgent'], caller: 'Urgent Caller' })).note;
    plainNote  = submitCallNote(_cnTestPayload({ caller: 'Plain Caller' })).note;
  });
  // urgent flag rides in subformData.flags, FlagType column stays '' (INV-75/77)
  _assertTrue(urgentNote.subformData && urgentNote.subformData.flags.indexOf('urgent') >= 0,
    'submitted note carries urgent in subformData.flags');
  _assertEq(urgentNote.flagType, '', 'urgent never enters the FlagType column (INV-37)');

  var res = managerAggregateUrgent_({ start: urgentNote.dateLocal, end: urgentNote.dateLocal });
  var ids = (res.results || []).map(function (n) { return n.noteId; });
  _assertTrue(ids.indexOf(urgentNote.noteId) >= 0, 'urgent note is aggregated');
  _assertFalse(ids.indexOf(plainNote.noteId) >= 0, 'a non-urgent note is NOT aggregated');
  // results carry repId/repName for the digest's per-rep rendering
  var hit = (res.results || []).filter(function (n) { return n.noteId === urgentNote.noteId; })[0];
  _assertEq(hit.repId, _TEST_INDIA_ID, 'aggregated note carries repId');
}

function test_triggerGate_dailyExport_nonManagerThrows() {
  _assertSuiteCaller_();
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { runDailyExportCheck(); });
  }, 'manager access required');
}


// ════════════════════════════════════════════════════════════════════════════
//  AUDIT ROW ASSERTIONS (INV-08)
// ════════════════════════════════════════════════════════════════════════════

function _findAuditRow(empId, actionType) {
  _assertSuiteCaller_();
  const sheet = getAdpSS_().getSheetByName(CONFIG.AUDIT_TAB);
  if (!sheet) return null;
  const rows = sheet.getDataRange().getValues();
  for (var i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][1] || '').trim() === empId &&
        String(rows[i][4] || '').trim() === actionType) {
      return rows[i];
    }
  }
  return null;
}

function test_auditRow_recordPunchAdjustment() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _withFeatureFlags_({ employeeImmediateAdjust: true }, function () {
    _asUser(_TEST_INDIA_EMAIL, function () {
      recordPunch('ClockIn', { date: _TEST_DATE_RECENT, time: '08:00', reason: 'test audit' });
    });
  });
  var row = _findAuditRow(_TEST_INDIA_ID, 'ClockIn');
  _assertNotNull(row, 'Audit row should exist for recordPunch');
}

function test_auditRow_deletePunch_hasActorEmail() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  _withFeatureFlags_({ employeeImmediateAdjust: true }, function () {
    _asUser(_TEST_INDIA_EMAIL, function () {
      recordPunch('ClockIn', { date: _TEST_DATE_RECENT, time: '09:00', reason: 'setup' });
    });
  });
  _asUser(_TEST_MGR_EMAIL, function () {
    deletePunch(_TEST_INDIA_ID, _TEST_DATE_RECENT, '09:00:00', 'ClockIn');
  });
  var row = _findAuditRow(_TEST_INDIA_ID, 'PunchDelete');
  _assertNotNull(row, 'Audit row should exist for PunchDelete');
  var notes = String(row[9] || '');
  _assertContains(notes, 'removed by manager', 'Audit notes should mention manager delete');
  // F10: the test name promises an actor-email check — assert the UserEmail
  // column (index 3) records the MANAGER who deleted, not the target employee
  // (INV-08: manager actions record the actor's email).
  _assertEq(String(row[3] || '').toLowerCase(), _TEST_MGR_EMAIL.toLowerCase(),
    'UserEmail (actor) column records the manager who deleted the punch');
}


// ════════════════════════════════════════════════════════════════════════════
//  METRICS / CDR MODULE (G1 — backfill; the only major subsystem with no tests)
//  ────────────────────────────────────────────────────────────────────────
//  Pure-logic coverage for the CDR data-layer helpers + the shared note-
//  coverage helper (S1). One integration test guards the F1 regression class:
//  cnCountNotesResult_ must read CN.DATE_LOCAL through normalizeDate_ so a
//  Sheets-coerced Date doesn't silently zero the count. CDR endpoints
//  (getMyMetrics / getTeamMetrics) aren't integration-tested here because they
//  require the external CDR Report spreadsheet (CDR_SS_ID), which isn't part
//  of the test fixture — the data-layer parsers below are the testable seam.
// ════════════════════════════════════════════════════════════════════════════

// ── cnNoteCoverage_ (S1 shared helper) ──

function test_metrics_cnNoteCoverage_basic() {
  _assertSuiteCaller_();
  _assertEq(cnNoteCoverage_(5, 10), 50, '5/10 → 50%');
  _assertEq(cnNoteCoverage_(3, 4),  75, '3/4 → 75%');
  _assertEq(cnNoteCoverage_(7, 7),  100, '7/7 → 100%');
  _assertEq(cnNoteCoverage_(1, 3),  33, '1/3 rounds to 33%');
}
function test_metrics_cnNoteCoverage_zeroNotes() {
  _assertSuiteCaller_();
  _assertEq(cnNoteCoverage_(0, 10), 0, '0 notes over answered calls → 0%, not null');
}
function test_metrics_cnNoteCoverage_noDenominator() {
  _assertSuiteCaller_();
  _assertNull(cnNoteCoverage_(5, 0),    'No answered calls → null');
  _assertNull(cnNoteCoverage_(5, null), 'Null denominator → null');
  _assertNull(cnNoteCoverage_(0, 0),    'Zero over zero → null');
}

// ── cdrParseHms_ / cdrFmtHms_ (duration parsing — INV-64) ──

function test_metrics_cdrParseHms_hms() {
  _assertSuiteCaller_();
  _assertEq(cdrParseHms_('1:30:00'), 5400, 'H:MM:SS → seconds');
  _assertEq(cdrParseHms_('0:01:05'), 65,   'small H:MM:SS');
}
function test_metrics_cdrParseHms_mmAndBare() {
  _assertSuiteCaller_();
  _assertEq(cdrParseHms_('2:00'), 120, 'MM:SS → seconds');
  _assertEq(cdrParseHms_('45'),   45,  'bare number passes through');
}
function test_metrics_cdrParseHms_emptyAndNull() {
  _assertSuiteCaller_();
  _assertEq(cdrParseHms_(''),    0, 'empty → 0');
  _assertEq(cdrParseHms_(null),  0, 'null → 0');
}
function test_metrics_cdrFmtHms_roundTrip() {
  _assertSuiteCaller_();
  _assertEq(cdrFmtHms_(5400), '1:30:00', 'seconds → H:MM:SS');
  _assertEq(cdrFmtHms_(65),   '0:01:05', 'pads minutes + seconds');
  _assertEq(cdrFmtHms_(0),    '0:00:00', 'zero → 0:00:00');
}

// ── cdrRowDateIso_ (date normalization for CDR rows) ──

function test_metrics_cdrRowDateIso_isoString() {
  _assertSuiteCaller_();
  _assertEq(cdrRowDateIso_('2026-05-28', CONFIG.TIMEZONE), '2026-05-28', 'ISO passthrough');
  _assertEq(cdrRowDateIso_('2026-05-28T10:00:00', CONFIG.TIMEZONE), '2026-05-28', 'ISO datetime → date');
}
function test_metrics_cdrRowDateIso_usFormat() {
  _assertSuiteCaller_();
  _assertEq(cdrRowDateIso_('5/28/26', CONFIG.TIMEZONE),   '2026-05-28', 'M/D/YY → ISO');
  _assertEq(cdrRowDateIso_('12/3/2026', CONFIG.TIMEZONE), '2026-12-03', 'M/D/YYYY → ISO, zero-padded');
}
// H3: a Sheets serial (a date cell under a NUMBER format) is a date, not a
// dropped row -- and it is formatted in UTC, so the sheet tz cannot shift it.
function test_metrics_cdrRowDateIso_serial() {
  _assertSuiteCaller_();
  _assertEq(cdrRowDateIso_(46000, 'America/Mexico_City'), '2025-12-09', 'serial 46000 -> 2025-12-09 whatever tz the sheet is on');
  _assertEq(cdrRowDateIso_(45726, 'America/Mexico_City'), '2025-03-10', 'serial 45726 -> 2025-03-10');
  _assertEq(cdrRowDateIso_(12, CONFIG.TIMEZONE), '', 'a small integer is not a date');
}

// ── isCdrQueueSentinel_ (queue rows excluded from agent stats) ──

function test_metrics_isCdrQueueSentinel() {
  _assertSuiteCaller_();
  _assertTrue(isCdrQueueSentinel_('A_Q_Sales'),  'A_Q_ prefix is a queue sentinel');
  _assertTrue(isCdrQueueSentinel_('Backup CSR'), 'Backup CSR is a sentinel');
  _assertFalse(isCdrQueueSentinel_('Jane Doe'),  'A real agent name is not a sentinel');
}

// ── cdrRosterHash_ (cache-key roster fingerprint — INV-85) ──

function test_metrics_cdrRosterHash_orderInsensitive() {
  _assertSuiteCaller_();
  var a = cdrRosterHash_(['Alice', 'Bob', 'Carol']);
  var b = cdrRosterHash_(['Carol', 'Alice', 'Bob']);
  _assertEq(a, b, 'Hash is order-insensitive (sorts before hashing)');
}
function test_metrics_cdrRosterHash_distinctSetsDiffer() {
  _assertSuiteCaller_();
  var a = cdrRosterHash_(['Alice', 'Bob']);
  var c = cdrRosterHash_(['Alice', 'Carol']);
  _assertTrue(a !== c, 'Different roster sets produce different hashes');
}
function test_metrics_cdrRosterHash_emptyIsAll() {
  _assertSuiteCaller_();
  _assertEq(cdrRosterHash_([]),   'all', 'empty roster → "all"');
  _assertEq(cdrRosterHash_(null), 'all', 'null roster → "all"');
}

// ── cnCountNotesResult_ (S1 shared count helper) — pure guards ──
// A4 (cycle 13): these used to drive the removed `countCallNotesInRange_`
// wrapper and ASSERT it returned 0 on an unreadable Sheet — pinning the exact
// silently-degrading behaviour cycle-12 F5 existed to remove, and keeping the
// unsafe variant alive under the obvious name for the next author to find.
// They now drive the outcome-carrying helper directly, which is the only
// count helper left.

function test_metrics_cnCountNotesResult_noSheetReturnsZero() {
  _assertSuiteCaller_();
  // Cycle-12 F5 — an UNENROLLED rep is not a failed read (INV-35), but an
  // unreadable Sheet id must report unavailable so no coverage surface renders
  // a confident 0% / "File N missing".
  _assertEq(cnCountNotesResult_(null, '2026-01-01', '2026-12-31').count, 0, 'Null emp → count 0');
  _assertEq(cnCountNotesResult_(null, '2026-01-01', '2026-12-31').unenrolled, true, 'Null emp → unenrolled');
  const un = cnCountNotesResult_({ id: 'X', name: 'Y', callNotesSheetId: null }, '2026-01-01', '2026-12-31');
  _assertEq(un.count, 0, 'unenrolled → count 0');
  _assertEq(un.unavailable, false, 'unenrolled is NOT an unavailable read');
  _assertEq(un.unenrolled, true, 'unenrolled flagged separately');
  const bad = cnCountNotesResult_({ id: 'X', name: 'Y', callNotesSheetId: 'NOT_A_REAL_SHEET_ID_F5' },
    '2026-01-01', '2026-12-31');
  _assertEq(bad.count, 0, 'unreadable Sheet → count 0');
  _assertEq(bad.unavailable, true, 'unreadable Sheet → unavailable:true (NOT indistinguishable from zero notes)');
}

// ── cnCountNotesResult_ (integration) — guards the F1 regression class ──

function test_metrics_cnCountNotesResult_countsToday() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  const ctx = _asUser(_TEST_INDIA_EMAIL, function () {
    const emp = getEmployeeInfo_();
    const t = Utilities.formatDate(new Date(), empTz_(emp), 'yyyy-MM-dd');
    submitCallNote(_cnTestPayload());
    submitCallNote(_cnTestPayload({ caller: 'Second Caller' }));
    return { emp: emp, today: t };
  });
  // The fixture clears _TEST_CN_SS_ID; the app writes and counts through the
  // id on the rep's ROSTER row. If those ever diverge (a duplicate TEST row, a
  // hand-edited column L, a stale roster cache), every clear misses and the
  // counts below accumulate run over run — which is precisely how this test
  // failed 2-vs-21 on 2026-08-24. Assert the identity so a divergence reports
  // ITSELF instead of surfacing as an arithmetic mystery.
  _assertEq(ctx.emp.callNotesSheetId, _TEST_CN_SS_ID,
    'the app and the fixture must resolve the SAME call-notes Sheet');
  // The note date is stored as a 'yyyy-MM-dd' string that Sheets coerces to a
  // Date on read. If the helper ever drops normalizeDate_, this count goes to 0.
  const todayRes = cnCountNotesResult_(ctx.emp, ctx.today, ctx.today);
  _assertEq(todayRes.count, 2,
    'Counts both of today\'s notes (regression guard for the CN.DATE_LOCAL coercion bug)');
  _assertEq(todayRes.unavailable, false, 'a successful read is not flagged unavailable');
  _assertEq(cnCountNotesResult_(ctx.emp, '2000-01-01', '2000-01-02').count, 0,
    'Out-of-range window counts 0');
  _clearTestCallNotes();
}


// ════════════════════════════════════════════════════════════════════════════
//  FILLABLE FORMS — IN-APP SUBMISSION VIEWER (G3)
// ════════════════════════════════════════════════════════════════════════════

// getFormSubmission is caller-scoped (INV-90): only the rep who created the
// token may read the submission. This guards against a rep reading another
// rep's form data via google.script.run.
// Runs against the FORMS FIXTURE (_withTestForms_) since 2026-09-16 — the rep-facing submission read
// writes rows to the forms (PHI) store, which falls back to the ADP/payroll
// spreadsheet when FORMS_SS_ID is unset.
function test_cn_getFormSubmission_callerScoped() { _assertSuiteCaller_(); return _withTestForms_(_test_cn_getFormSubmission_callerScoped_body_); }

function _test_cn_getFormSubmission_callerScoped_body_() {
  // India (enrolled) creates a fillable-form token.
  const token = _asUser(_TEST_INDIA_EMAIL, function () {
    const r = createFormToken({
      formType: 'eaa',
      recipientEmail: 'do-not-send-recipient@example.invalid',
      recipientName: 'Test Recipient',
      prefillData: {},
    });
    _assertTrue(r.success, 'createFormToken should succeed for an enrolled rep');
    return r.token;
  });
  _assertNotNull(token, 'A token should have been created');

  try {
    // Creator can read it — pending (no submission yet), NOT an auth error.
    const asCreator = _asUser(_TEST_INDIA_EMAIL, function () { return getFormSubmission(token); });
    _assertNull(asCreator.error, 'Creator should not get an auth error');
    _assertEq(asCreator.submitted, false, 'No submission yet → submitted=false');

    // A different registered rep is rejected by the ownership check.
    const asOther = _asUser(_TEST_PH_EMAIL, function () { return getFormSubmission(token); });
    _assertNotNull(asOther.error, 'Non-creator should be rejected');
    _assertContains(asOther.error, 'forms you sent', 'Rejection mentions ownership');
  } finally {
    // Remove the test token row (FormTokens isn't covered by the TEST_-prefix
    // cleanup; the FormTokenCreated audit row is, via the India empId).
    try {
      const ts = getOrCreateFormTokensSheet_();
      const loc = findFormTokenRow_(ts, token);
      if (loc) ts.deleteRow(loc.rowIndex);
    } catch (e) {}
  }
}

// M10 — first integration coverage of the two PUBLIC token endpoints
// (getFormByToken / submitFormByToken take no employee identity, so they are
// deliberately called WITHOUT _asUser): consent enforcement (A9/INV-113),
// recipient-payload size caps (INV-96), server-authoritative hash + consent
// stamping, and the one-time-use token transition.
// Runs against the FORMS FIXTURE (_withTestForms_) since 2026-09-16 — the full token → submit → read lifecycle
// writes rows to the forms (PHI) store, which falls back to the ADP/payroll
// spreadsheet when FORMS_SS_ID is unset.
function test_publicForm_tokenLifecycle() { _assertSuiteCaller_(); return _withTestForms_(_test_publicForm_tokenLifecycle_body_); }

function _test_publicForm_tokenLifecycle_body_() {
  const token = _asUser(_TEST_INDIA_EMAIL, function () {
    const r = createFormToken({
      formType: 'eaa',
      recipientEmail: 'do-not-send-recipient@example.invalid',
      recipientName: 'Test Recipient',
      prefillData: { patientName: 'TEST Patient' },
    });
    _assertTrue(r.success, 'createFormToken should succeed for an enrolled rep');
    return r.token;
  });
  _assertNotNull(token, 'A token should have been created');
  try {
    // Public read resolves the pending token to the form definition + prefill.
    const def = getFormByToken(token);
    _assertNull(def.error, 'pending token should resolve');
    _assertEq(def.formType, 'eaa', 'form type round-trips');
    _assertEq((def.prefillData || {}).patientName, 'TEST Patient', 'prefill rides the token');

    // Consent is server-enforced: an absent _meta envelope is rejected and the
    // token stays pending (the closed back-compat hole, A9).
    const noConsent = submitFormByToken(token, { q1: 'answer', signature: 'data:image/png;base64,AAaa' });
    _assertEq(noConsent.success, false, 'submit without _meta must be rejected');
    _assertContains(noConsent.error, 'privacy notice', 'rejection names the consent gate');
    _assertNull(getFormByToken(token).error, 'token still pending after consent rejection');

    // Size cap: an oversized signature gets a specific, actionable error and
    // the token stays pending for retry (INV-96). The payload must carry the
    // data:image/ prefix — the C17 batch-5 shape guard (a signature must BE a
    // signature) correctly runs FIRST, so a bare 'xxx…' blob never reaches the
    // size cap; this fixture predated the guard and surfaced as the one
    // failure of the operator's 2026-08-17 full run.
    const bigSig = 'data:image/png;base64,' + new Array(45002).join('x');   // > FORM_CELL_CHAR_LIMIT
    const tooBig = submitFormByToken(token, {
      q1: 'answer', signature: bigSig,
      _meta: { consentAgreed: true, openedAt: '2026-01-01T00:00:00' },
    });
    _assertEq(tooBig.success, false, 'oversized signature rejected');
    _assertContains(tooBig.error, 'too large', 'size-cap error is specific');
    _assertNull(getFormByToken(token).error, 'token still pending after size rejection');

    // Valid consented submit: hash + server-authoritative consent version +
    // certificate stamped; token flips to submitted (one-time use).
    const ok = submitFormByToken(token, {
      q1: 'answer one', q2: true,
      signature: 'data:image/png;base64,AAaa',
      _meta: { consentAgreed: true, openedAt: '2026-01-01T00:00:00' },
    });
    _assertTrue(ok.success, 'valid consented submit succeeds');
    const sLoc = findFormSubmissionRow_(getOrCreateFormSubmissionsSheet_(), token);
    _assertNotNull(sLoc, 'submission row written');
    _assertTrue(/^[0-9a-f]{64}$/.test(String(sLoc.row[FS.SUBMISSION_HASH])), 'SubmissionHash is 64-hex');
    _assertEq(String(sLoc.row[FS.CONSENT_VERSION]), String(CONFIG.FORM_CONSENT_VERSION),
      'server-authoritative consent version stamped (never the client-sent one)');
    const cert = JSON.parse(String(sLoc.row[FS.CERTIFICATE]));
    _assertEq(cert.token, token, 'certificate carries the token');
    const ver = _asUser(_TEST_MGR_EMAIL, function () { return verifyFormSubmissionIntegrity_(token); });
    _assertEq(ver.match, true, 'integrity hash verifies (INV-113)');
    _assertContains(String(getFormByToken(token).error || ''), 'already been submitted', 'read after submit refused');
    _assertEq(submitFormByToken(token, { _meta: { consentAgreed: true } }).success, false, 'double-submit refused');
  } finally {
    // FormTokens / FormSubmissions aren't covered by the TEST_-prefix cleanup —
    // remove both rows directly (same pattern as the caller-scoped form test).
    try {
      const ts = getOrCreateFormTokensSheet_();
      const tLoc = findFormTokenRow_(ts, token);
      if (tLoc) ts.deleteRow(tLoc.rowIndex);
      const ss = getOrCreateFormSubmissionsSheet_();
      const sLoc2 = findFormSubmissionRow_(ss, token);
      if (sLoc2) ss.deleteRow(sLoc2.rowIndex);
      // Cycle-11 M-2: the successful submit above wrote a FormSubmissionReceived
      // witness row with actor 'EXTERNAL' (not TEST_-sweepable) — remove it by
      // token here; cleanupTestData's example.invalid sweep is the backstop.
      _deleteFormWitnessAuditRow_(token);
    } catch (e) {}
  }
}

// Cycle-11 M-2 — remove the FormSubmissionReceived witness audit row a
// public-form test submit created (identified by its token). The row's actor
// is the synthetic 'EXTERNAL' (INV-113), so the TEST_-prefix sweep never
// matches it; without this, every full run left one behind in the live
// AuditLog, where the compliance panel's bounded tail surfaces it.
function _deleteFormWitnessAuditRow_(token) {
  if (!token) return;
  try {
    _deleteRowsWhereLocked_(getAdpSS_().getSheetByName(CONFIG.AUDIT_TAB), 2, function (r) {
      return String(r[AUDIT.ACTION]) === 'FormSubmissionReceived'
        && String(r[AUDIT.NOTES]).indexOf('tokenRef=' + formTokenRef_(token)) >= 0;   // FORM-2: the row names a REFERENCE
    });
  } catch (e) { Logger.log('_deleteFormWitnessAuditRow_ skipped: ' + e.message); }
}

// F3 (cycle-8): a form token whose ExpiresAt cell is BLANK must fail CLOSED —
// the expiry gates key off formTokenCellMs_(...).present, which is false for an
// empty cell. Before the fix that read as "not expired" (fail-open), leaving a
// blank-expiry token perpetually valid for anonymous PHI submission. A blank
// cell only arises from corruption / a lossy FORMS_SS_ID migration (createFormToken
// always writes ExpiresAt atomically), so rejecting it is strictly safe.
// Runs against the FORMS FIXTURE (_withTestForms_) since 2026-09-16 — the blank-expiry fail-closed path
// writes rows to the forms (PHI) store, which falls back to the ADP/payroll
// spreadsheet when FORMS_SS_ID is unset.
function test_publicForm_blankExpiryFailsClosed() { _assertSuiteCaller_(); return _withTestForms_(_test_publicForm_blankExpiryFailsClosed_body_); }

function _test_publicForm_blankExpiryFailsClosed_body_() {
  const token = _asUser(_TEST_INDIA_EMAIL, function () {
    return createFormToken({
      formType: 'eaa',
      recipientEmail: 'do-not-send-recipient@example.invalid',
      recipientName: 'Test Recipient',
      prefillData: {},
    }).token;
  });
  _assertNotNull(token, 'A token should have been created');
  try {
    // Blank out ExpiresAt directly (simulates a corrupted / migration-truncated cell).
    const ts = getOrCreateFormTokensSheet_();
    const tLoc = findFormTokenRow_(ts, token);
    _assertNotNull(tLoc, 'token row located');
    ts.getRange(tLoc.rowIndex, FT.EXPIRES_AT + 1).setValue('');
    SpreadsheetApp.flush();

    // Public read fails closed.
    const def = getFormByToken(token);
    _assertContains(String(def.error || ''), 'expired', 'blank-expiry token is rejected on read (fail-closed)');
    // Public submit fails closed too (even with valid consent).
    const sub = submitFormByToken(token, {
      q1: 'answer', signature: 'data:image/png;base64,AAaa',
      _meta: { consentAgreed: true, openedAt: '2026-01-01T00:00:00' },
    });
    _assertEq(sub.success, false, 'blank-expiry token cannot be submitted against');
    _assertContains(String(sub.error || ''), 'expired', 'submit rejection names the expiry gate');
    // No submission row was written.
    _assertNull(findFormSubmissionRow_(getOrCreateFormSubmissionsSheet_(), token),
      'no PHI submission persisted against a blank-expiry token');
  } finally {
    try {
      const ts2 = getOrCreateFormTokensSheet_();
      const tLoc2 = findFormTokenRow_(ts2, token);
      if (tLoc2) ts2.deleteRow(tLoc2.rowIndex);
    } catch (e) {}
  }
}

// managerGetFormSubmission is manager-gated and scoped to the rep being viewed:
// the token must have been created by that rep.
// Runs against the FORMS FIXTURE (_withTestForms_) since 2026-09-16 — the manager-scoped submission read
// writes rows to the forms (PHI) store, which falls back to the ADP/payroll
// spreadsheet when FORMS_SS_ID is unset.
function test_cn_managerGetFormSubmission_gatedAndScoped() { _assertSuiteCaller_(); return _withTestForms_(_test_cn_managerGetFormSubmission_gatedAndScoped_body_); }

function _test_cn_managerGetFormSubmission_gatedAndScoped_body_() {
  const token = _asUser(_TEST_INDIA_EMAIL, function () {
    return createFormToken({
      formType: 'eaa',
      recipientEmail: 'do-not-send-recipient@example.invalid',
      recipientName: 'Test Recipient',
      prefillData: {},
    }).token;
  });
  _assertNotNull(token, 'A token should have been created');

  try {
    // Non-manager is rejected.
    const asRep = _asUser(_TEST_PH_EMAIL, function () {
      return managerGetFormSubmission(_TEST_INDIA_ID, token);
    });
    _assertNotNull(asRep.error, 'Non-manager should be rejected');
    _assertContains(asRep.error, 'Manager access required', 'Manager gate message');

    // Manager viewing the creating rep: allowed (pending, no submission yet).
    const asMgrRightRep = _asUser(_TEST_MGR_EMAIL, function () {
      return managerGetFormSubmission(_TEST_INDIA_ID, token);
    });
    _assertNull(asMgrRightRep.error, 'Manager + correct rep should not error');
    _assertEq(asMgrRightRep.submitted, false, 'No submission yet → submitted=false');

    // Manager viewing the WRONG rep: scoped out (token not created by PH rep).
    const asMgrWrongRep = _asUser(_TEST_MGR_EMAIL, function () {
      return managerGetFormSubmission(_TEST_PH_ID, token);
    });
    _assertNotNull(asMgrWrongRep.error, 'Token not created by the selected rep should be rejected');
    _assertContains(asMgrWrongRep.error, 'selected rep', 'Rejection mentions rep scoping');
  } finally {
    try {
      const ts = getOrCreateFormTokensSheet_();
      const loc = findFormTokenRow_(ts, token);
      if (loc) ts.deleteRow(loc.rowIndex);
    } catch (e) {}
  }
}

// ── F3: Call Notes email two-stage send + bodyHash guard (INV-41/33) ────────
// NOTE: these tests deliberately exercise only the preview + the send-side
// guard paths. They never drive emailFromCallNote through to a successful
// MailApp.sendEmail — a real send would CC CONFIG.CALL_NOTES.CC_EMAIL (a live
// inbox) and consume mail quota. The hash-mismatch / missing-hash branches
// return BEFORE any send, so they're safe to run on prod. The successful-send
// path stays a manual scenario (S19).

const _CN_EMAIL_SELECTIONS = {
  departments: ['Other'],
  individualEmail: 'do-not-send@example.invalid',
  updateInfo: 'Verified Shipping',
};

function test_cn_previewCallNoteEmail_returnsHashAndSubject() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  let noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
  });
  const p = _asUser(_TEST_INDIA_EMAIL, function () {
    return previewCallNoteEmail(noteId, _CN_EMAIL_SELECTIONS);
  });
  _assertNull(p.error, 'preview should not error');
  _assertNotNull(p.bodyHash, 'preview returns a bodyHash');
  _assertEq(String(p.bodyHash).length, 64, 'bodyHash is a 64-char hex SHA-256');
  _assertContains(p.subject, 'Verified Shipping', 'subject reflects the updateInfo');
  _assertContains(p.htmlBody, 'Call Details', 'rendered body has the Call Details table');
}

function test_cn_previewCallNoteEmail_requiresDepartment() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  let noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
  });
  const p = _asUser(_TEST_INDIA_EMAIL, function () {
    return previewCallNoteEmail(noteId, { departments: [], updateInfo: 'Verified Shipping' });
  });
  _assertNotNull(p.error, 'no department selected should error');
  _assertContains(p.error, 'department', 'error mentions the missing department');
}

function test_cn_emailFromCallNote_rejectsMissingHash() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  let noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
  });
  // Empty expectedBodyHash → server refuses BEFORE sending (no MailApp call).
  const r = _asUser(_TEST_INDIA_EMAIL, function () {
    return emailFromCallNote(noteId, _CN_EMAIL_SELECTIONS, '');
  });
  _assertFailure(r, 'preview', 'send without a preview hash must be rejected before sending');
}

function test_cn_emailFromCallNote_rejectsStaleHash() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  let noteId;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload()).note.noteId;
  });
  // A wrong hash → server re-renders, detects the mismatch, refuses BEFORE send.
  const r = _asUser(_TEST_INDIA_EMAIL, function () {
    return emailFromCallNote(noteId, _CN_EMAIL_SELECTIONS, 'deadbeef_not_a_real_hash');
  });
  _assertFailure(r, 'changed', 'stale/mismatched hash must be rejected (INV-41)');
}

function test_cn_submitCallNote_doesNotStampEmailedAt() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  const r = _asUser(_TEST_INDIA_EMAIL, function () {
    return submitCallNote(_cnTestPayload());
  });
  _assertSuccess(r, 'submit should succeed');
  _assertEq(r.note.emailedAt, '', 'submit logs only — never sends/stamps an email (INV-33)');
}

// ── F4: Tag-taxonomy admin endpoints (rename / merge / archive, INV-82) ─────

function test_cn_normalizeTagForAdmin_rules() {
  _assertSuiteCaller_();
  _assertEq(normalizeTagForAdmin_('Foo Bar'),       'foo-bar',   'spaces→hyphen + lowercase');
  _assertEq(normalizeTagForAdmin_('  Good-Tag  '),  'good-tag',  'trim + lowercase');
  _assertEq(normalizeTagForAdmin_('--lead-trail--'),'lead-trail','strip leading/trailing hyphens');
  _assertEq(normalizeTagForAdmin_('a'),             '',          'too short → empty');
  _assertEq(normalizeTagForAdmin_(new Array(27).join('x')), '',  'too long (>24) → empty');
  _assertEq(normalizeTagForAdmin_(''),              '',          'empty → empty');
}

function test_cn_tagAdmin_nonManagerRejected() {
  _assertSuiteCaller_();
  const rn = _asUser(_TEST_INDIA_EMAIL, function () { return renameCallNoteTag('src-tag', 'dst-tag'); });
  _assertFailure(rn, 'Admin access', 'renameCallNoteTag is admin-gated');
  const mg = _asUser(_TEST_INDIA_EMAIL, function () { return mergeCallNoteTags('src-tag', 'dst-tag'); });
  _assertFailure(mg, 'Admin access', 'mergeCallNoteTags is admin-gated');
  // F66(a) (Cycle 28): a gate that failed open would archive a tag in the live list.
  _stashProp_('CN_ARCHIVED_TAGS');
  try {
    const ar = _asUser(_TEST_INDIA_EMAIL, function () { return archiveCallNoteTag('src-tag', true); });
    _assertFailure(ar, 'Admin access', 'archiveCallNoteTag is admin-gated');
  } finally { _unstashProp_('CN_ARCHIVED_TAGS'); }
}

function test_cn_renameCallNoteTag_managerRewritesTag() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  // Globally-unique test tags so the cross-rep scan can't collide with any
  // real production note (rename only mutates notes that contain the source).
  const srcTag = 'testtag-rn-src-zzz';
  const dstTag = 'testtag-rn-dst-zzz';
  let created;
  _asUser(_TEST_INDIA_EMAIL, function () {
    created = submitCallNote(_cnTestPayload({ tags: [srcTag] })).note;
  });
  _assertTrue(created.subformData && created.subformData.tags.indexOf(srcTag) >= 0,
    'submitted note carries the source tag');

  const r = _asUser(_TEST_MGR_EMAIL, function () {
    return renameCallNoteTag(srcTag, dstTag);
  });
  _assertSuccess(r, 'manager rename should succeed');
  _assertTrue(r.notesUpdated >= 1, 'at least the test note should be rewritten');

  // Re-read the note and confirm the tag actually changed on the rep's Sheet.
  const after = _asUser(_TEST_INDIA_EMAIL, function () {
    const notes = getMyCallNotes({ date: created.dateLocal }).notes;
    return notes.filter(function (n) { return n.noteId === created.noteId; })[0];
  });
  _assertNotNull(after, 'note should still exist after rename');
  _assertTrue(after.subformData.tags.indexOf(dstTag) >= 0, 'new tag present after rename');
  _assertTrue(after.subformData.tags.indexOf(srcTag) < 0, 'old tag removed after rename');
}

function test_cn_archiveCallNoteTag_roundTrip() {
  _assertSuiteCaller_();
  const tag = 'testtag-archive-zzz';
  // try/finally (T4): a mid-test assertion failure used to leave the test tag
  // archived in the production CN_ARCHIVED_TAGS property (cosmetic — it showed
  // in the Admin archivedOnlyTags list — but production state nonetheless).
  // F66(a) (Cycle 28): and a KILLED run skipped the finally — the list is stashed
  // first, so setup/cleanup put it back (F73), and restored whole in the finally.
  _stashProp_('CN_ARCHIVED_TAGS');
  try {
    const r1 = _asUser(_TEST_MGR_EMAIL, function () { return archiveCallNoteTag(tag, true); });
    _assertSuccess(r1, 'archive should succeed');
    _assertTrue(!!getArchivedTagsSet_()[tag], 'tag flagged archived in Script Property');
    // Archive must NOT touch any note rows — only the property.
    const r2 = _asUser(_TEST_MGR_EMAIL, function () { return archiveCallNoteTag(tag, false); });
    _assertSuccess(r2, 'unarchive should succeed');
    _assertFalse(!!getArchivedTagsSet_()[tag], 'tag no longer archived after unarchive (cleanup)');
  } finally {
    _unstashProp_('CN_ARCHIVED_TAGS');
  }
}

// ── F8: manager-gate coverage for the INV-31 / time-clock manager endpoints ──
// Every manager-gated endpoint must reject a non-manager caller BEFORE any side
// effect (INV-02). Each gate is the first statement, so calling these as a
// non-manager does no Sheet work / sends no mail / creates no export — safe to
// run on prod. Parameterized so a newly-added manager endpoint is cheap to pin.
function test_managerGates_rejectNonManager() {
  _assertSuiteCaller_();
  // F66(a) (Cycle 28, FO-26-64): the cases below are REAL write endpoints, several
  // called with payloads that would wipe an operator setting — an empty QA
  // reviewer list, no SLA targets, no synonyms. The test only works while every
  // gate holds, and a gate that fails open is exactly what it exists to catch:
  // the failure it reports would arrive with the setting already gone, and a
  // killed run would leave it so. Every operator setting a case could write is
  // stashed first (the stash survives a killed run, and setup/cleanup put it
  // back — F73), and put back in `finally`. The list is DERIVED in the Node
  // net (run.js, F66a) from what each called endpoint writes.
  const GATE_TEST_LIVE_PROPS = [
    'KB_SEARCH_SYNONYMS', 'CN_NOTE_ARCHIVE_DAYS', 'CN_NOTE_RETENTION_DAYS', 'CN_ARCHIVE_RETENTION_DAYS',
    'VIEW_USAGE_RETENTION_DAYS', 'CLIENT_ERR_RETENTION_DAYS', 'DR_SLA_TARGETS', 'DR_AUTO_CLOSE_DAYS', 'SPANISH_INBOX_MEMBERS', 'QA_MEMBERS',
    'SHIFT_BREAK_SCHEDULES', 'QA_SCORECARD_CRITERIA', 'CN_DEPARTMENT_EMAILS', 'CN_STATE_TAX_RATES', 'CN_UPDATE_SUGGESTIONS',
    'CN_EMAIL_TEMPLATES', 'CN_EXTERNAL_LINKS', 'CN_AUTO_TAG_RULES', 'CN_FEATURE_FLAGS', 'INS_PAYOR_NOTE',
    'KB_AI_DAILY_CAP', 'KB_AI_MODEL', 'EMPDOC_LETTERHEADS', 'DASH_TEAM_LAYOUTS', 'KPI_BANDS',
  ];
  GATE_TEST_LIVE_PROPS.forEach(function (k) { _stashProp_(k); });
  const D = _TEST_CDR_DATE; // a valid yyyy-MM-dd for the date-validating endpoints
  const cases = [
    ['managerSearchCallNotes',         function () { return managerSearchCallNotes('x', 'all', null, null); }],
    ['managerGetTeamCallNotes',        function () { return managerGetTeamCallNotes(D); }],   // 26post R3
    ['getTeamPendingTasks',            function () { return getTeamPendingTasks('fast'); }],   // 26post R19
    ['managerGetTrainingQueue',        function () { return managerGetTrainingQueue(null); }],
    ['managerGetReviewCandidates',     function () { return managerGetReviewCandidates(null); }],
    ['managerGetShiftStats',           function () { return managerGetShiftStats(D); }],
    ['managerGetUnresolvedActionCount',function () { return managerGetUnresolvedActionCount(); }],
    ['getEnrolledCallNotesReps',       function () { return getEnrolledCallNotesReps(); }],
    ['exportCallNotesRange',           function () { return exportCallNotesRange(D, D); }],
    ['setCallNoteTrainingReply',       function () { return setCallNoteTrainingReply(_TEST_INDIA_ID, 'no-such-note', 'r'); }],
    ['managerDeleteCallNote',          function () { return managerDeleteCallNote(_TEST_INDIA_ID, 'no-such-note'); }],
    ['getCallNotesTagTaxonomy',        function () { return getCallNotesTagTaxonomy(); }],
    ['getCallNotesTagTrends',          function () { return getCallNotesTagTrends(); }],
    ['getAutomationHealthBadge',       function () { return getAutomationHealthBadge(); }],
    ['getTimesheetDoctor',             function () { return getTimesheetDoctor(); }],
    ['fixTimesheetDuplicates',         function () { return fixTimesheetDuplicates(); }],
    ['kbGetReviewDue',                 function () { return kbGetReviewDue(); }],
    ['kbMarkReviewed',                 function () { return kbMarkReviewed('no-such-id'); }],
    ['kbGetContentRequests',           function () { return kbGetContentRequests(); }],
    ['kbResolveContentRequest',        function () { return kbResolveContentRequest('no-such-req', 'resolved'); }],
    ['kbGetRevisions',                 function () { return kbGetRevisions('no-such-id'); }],
    ['kbRevertItem',                   function () { return kbRevertItem('no-such-id', 'no-rev'); }],
    ['kbPublishItem',                  function () { return kbPublishItem('no-such-id'); }],
    ['kbImportManual',                 function () { return kbImportManual('no-such-file', { dryRun: true }); }],
    ['kbPublishManual',                function () { return kbPublishManual({ dryRun: true }); }],
    ['exportHandbookFeedback',         function () { return exportHandbookFeedback(); }],   // cycle 25 E3
    ['getDeptReplyReviewStats',        function () { return getDeptReplyReviewStats(); }],   // cycle 25 E4
    ['kbGetSearchSignal',              function () { return kbGetSearchSignal(); }],   // cycle 25 E6
    ['kbGetSearchConfig',              function () { return kbGetSearchConfig(); }],
    ['kbSaveSearchConfig',             function () { return kbSaveSearchConfig([]); }],
    ['kbSuggestPayorSynonyms',         function () { return kbSuggestPayorSynonyms(); }],   // 25post round 12 D2
    ['getCoveragePlan',                function () { return getCoveragePlan(D, D); }],
    ['getAdminConfig',                 function () { return getAdminConfig(); }],
    ['getRetentionConfig',             function () { return getRetentionConfig(); }],
    ['saveRetentionConfig',            function () { return saveRetentionConfig({ archiveDays: 30 }); }],
    ['getDeptRequestSla',              function () { return getDeptRequestSla(); }],
    ['saveDeptRequestSla',             function () { return saveDeptRequestSla({}); }],
    ['saveDeptAutoClose',              function () { return saveDeptAutoClose(0); }],   // 28post Batch A
    ['previewOldDeptRequests',         function () { return previewOldDeptRequests(365); }],
    ['closeOldDeptRequests',           function () { return closeOldDeptRequests(365); }],
    ['saveKpiBands',                   function () { return saveKpiBands({}); }],   // 28post Batch 1
    ['saveSpanishInboxMembers',        function () { return saveSpanishInboxMembers([]); }],
    ['saveQaMembers',                  function () { return saveQaMembers([]); }],   // operator testing note 8
    // Break-schedule editor (operator 2026-08-27) — gate precedes any
    // property write; an empty payload could never write regardless.
    ['saveBreakSchedules',             function () { return saveBreakSchedules({ reminderMin: 10, schedules: {} }); }],
    // Break coverage planner (operator 2026-09-03) — a READ (bare {error}); the gate precedes any roster/CDR read.
    ['getBreakCoverage',               function () { return getBreakCoverage({ withVolume: false }); }],
    ['updatePunchAdjustStatusBulk', function () { return updatePunchAdjustStatusBulk(['nonexistent'], 'Denied'); }],
    ['saveQaScorecardCriteria',        function () { return saveQaScorecardCriteria([{ key: 'greeting', label: 'Greeting' }]); }],
    ['saveDepartmentEmails',           function () { return saveDepartmentEmails({ Sales: 'x@y.com' }); }],
    ['saveStateTaxRates',              function () { return saveStateTaxRates({ Texas: 0.05 }); }],
    ['saveUpdateSuggestions',          function () { return saveUpdateSuggestions({ Sales: ['x'] }); }],
    // getTeamMetrics left the gate list 2026-08-18 — reps now get the
    // whitelist-built team aggregate; the shape boundary is pinned in
    // test_metrics_getTeamMetrics_nonManagerRejected (kept name, new claim).
    ['exportAdpRange',                 function () { return exportAdpRange(D, D); }],
    ['getManagerDashboard',            function () { return getManagerDashboard(); }],
    ['getEmployeesList',               function () { return getEmployeesList(); }],
    ['getEmployeeTimesheetForManager', function () { return getEmployeeTimesheetForManager(_TEST_INDIA_ID, D, D); }],
    ['managerGetDayActivity',          function () { return managerGetDayActivity(_TEST_INDIA_ID, D); }],   // 25post round 12 E2
    ['managerGetTeamActivity',         function () { return managerGetTeamActivity(D); }],                   // AC1
    // Pay statement (2026-08-17): rep-callable for SELF; the repEmpId branch —
    // viewing ANOTHER rep's hours + rate — is the manager-gated surface. The
    // omnibus runs as the INDIA employee, so the target must be a DIFFERENT id
    // (self-view legitimately succeeds).
    ['getMyPayStatement(other)',       function () { return getMyPayStatement(0, _TEST_PH_ID); }],
    ['getAutomationHealth',            function () { return getAutomationHealth(); }],
    ['getStorageHealth',               function () { return getStorageHealth(); }],
    ['adminScanStoredFormulas',        function () { return adminScanStoredFormulas(); }],
    ['getDeployReadiness',             function () { return getDeployReadiness(); }],
    ['getAdminSheetView',              function () { return getAdminSheetView('auditLog'); }],
    ['getDigestDeliveries',            function () { return getDigestDeliveries({}); }],   // G3 (cycle 25 E1)
    ['getPayPeriodClose',              function () { return getPayPeriodClose(); }],   // G1 (cycle 25 E2)
    ['kbConvertDriveSheet',            function () { return kbConvertDriveSheet({ driveUrl: 'https://docs.google.com/spreadsheets/d/x/edit' }); }],
    ['kbConvertDriveDoc',              function () { return kbConvertDriveDoc({ driveUrl: 'https://docs.google.com/document/d/x/edit' }); }],
    ['kbGetUsageStats',                function () { return kbGetUsageStats(); }],
    ['getCallNotesAuditLog',           function () { return getCallNotesAuditLog({}); }],
    ['getCallNoteAuditHistory',        function () { return getCallNoteAuditHistory('no-such-note'); }],
    // M10 — previously untested gates:
    ['saveEmailTemplates',             function () { return saveEmailTemplates([]); }],
    ['saveExternalLinks',              function () { return saveExternalLinks([]); }],
    ['saveAutoTagRules',               function () { return saveAutoTagRules([]); }],
    ['getFeatureFlags',                function () { return getFeatureFlags(); }],
    ['saveFeatureFlags',               function () { return saveFeatureFlags({}); }],
    ['getCallNotesEnrollment',         function () { return getCallNotesEnrollment(); }],
    // Team-member onboarding (2026-08-07) — roster management, admin tier.
    // The add/offboard cases use inert inputs: the gate fires BEFORE any
    // validation or sheet write, so nothing is ever appended/cleared here.
    ['addEmployee',                    function () { return addEmployee({}); }],
    ['offboardEmployee',               function () { return offboardEmployee('no-such-id'); }],
    ['getOnboardingPanel',             function () { return getOnboardingPanel(); }],
    ['getOnboardingCdrReadiness',      function () { return getOnboardingCdrReadiness(); }],
    ['getViewUsageStats',              function () { return getViewUsageStats(); }],
    ['getKbDataTables',                function () { return getKbDataTables(); }],
    ['kbIngestFile',                   function () { return kbIngestFile({ name: 'x.txt', base64: '' }); }],
    // dryRun defaults TRUE, so even a gate-test call can never write.
    ['kbImportDataTable',              function () { return kbImportDataTable('InsurancePayors', '', {}); }],
    ['getOopPricingDiagnostics',       function () { return getOopPricingDiagnostics(); }],
    ['syncOopItemImages',              function () { return syncOopItemImages(); }],   // 26post O2: refused before any read
    ['adminSetEmployeeDates',          function () { return adminSetEmployeeDates('TEST_E1', '2026-01-01', ''); }],   // FO-26-109: refused before the lock
    ['managerGetThinNotes',            function () { return managerGetThinNotes('TEST_E1', '2026-01-01', '2026-01-01'); }],   // FO-26-107
    ['kbSaveItem',                     function () { return kbSaveItem({ title: 'gate-test', type: 'article', body: 'x' }); }],
    ['kbDeleteItem',                   function () { return kbDeleteItem('no-such-id'); }],
    ['kbUploadImage',                  function () { return kbUploadImage('data:image/png;base64,AAAA'); }],
    ['kbRemoveUnusedImages',           function () { return kbRemoveUnusedImages(['kbimg-000000000000000000000000'], '0'); }],   // FO-26-98
    ['saveKbAiSettings',               function () { return saveKbAiSettings({ dailyCap: 3, model: 'claude-haiku-4-5' }); }],
    // Training & Employee Docs — T1 manager gates (spec §5).
    ['getTrainingDashboard',           function () { return getTrainingDashboard(); }],
    ['saveTrainingAssignment',         function () { return saveTrainingAssignment({ itemId: 'no-such-item', empIds: ['x'] }); }],
    ['revokeTrainingAssignment',       function () { return revokeTrainingAssignment('no-such-assign'); }],
    ['resetQuizAttempts',              function () { return resetQuizAttempts('no-such-emp', 'no-such-quiz'); }],   // TRN-1 (cycle 23)
    // T2 quiz gates.
    ['getQuizzes',                     function () { return getQuizzes(); }],
    ['saveQuiz',                       function () { return saveQuiz({ title: 'gate', passPct: 80, questions: [{ q: 'q', options: ['a', 'b'], correct: 0 }] }); }],
    ['deleteQuiz',                     function () { return deleteQuiz('no-such-quiz'); }],
    // T4 quiz analytics gate + main's Google-Forms quiz import gate.
    ['getQuizAnalytics',               function () { return getQuizAnalytics(); }],
    ['importQuizFromForm',             function () { return importQuizFromForm('https://docs.google.com/forms/d/x/edit'); }],
    // T3 Employee Docs gates (the gate fires BEFORE any HR_DOCS_SS_ID access,
    // so these run safely even where the property is unset).
    ['issueDoc',                       function () { return issueDoc({ empId: _TEST_INDIA_ID, docType: 'policy', title: 'gate', bodyMd: 'x' }); }],
    ['getDocsDashboard',               function () { return getDocsDashboard(); }],
    ['voidDoc',                        function () { return voidDoc('no-such-doc', ''); }],
    ['verifyDocSignature',             function () { return verifyDocSignature('no-such-doc'); }],
    // T3 v2 — release + templates (gate precedes any HR_DOCS_SS_ID access).
    ['releaseDoc',                     function () { return releaseDoc('no-such-doc'); }],
    ['getEmpDocTemplates',             function () { return getEmpDocTemplates(); }],
    ['saveEmpDocTemplate',             function () { return saveEmpDocTemplate({ name: 'gate', bodyMd: 'x' }); }],
    ['deleteEmpDocTemplate',           function () { return deleteEmpDocTemplate('no-such-tpl'); }],
    // ED4 — the letterheads (the read is manager-gated, the three writes admin-gated).
    ['getEmpDocLetterheads',           function () { return getEmpDocLetterheads(); }],
    ['getDeptRequestAudit',            function () { return getDeptRequestAudit({}); }],
    ['managerResolveEscalation',       function () { return managerResolveEscalation('no-such-emp', 'no-such-note'); }],
    ['setDeptRequestCrmCheck',         function () { return setDeptRequestCrmCheck('no-such-req', true); }],
    ['saveEmpDocLetterhead',           function () { return saveEmpDocLetterhead({ name: 'gate' }); }],
    ['deleteEmpDocLetterhead',         function () { return deleteEmpDocLetterhead('no-such-lh'); }],
    ['setEmpDocLetterheadLogo',        function () { return setEmpDocLetterheadLogo('no-such-lh', ''); }],
    // Underscore-suffixed (not google.script.run-reachable) but editor-runnable;
    // pin the gate anyway.
    ['verifyFormSubmissionIntegrity_', function () { return verifyFormSubmissionIntegrity_('no-such-token'); }],
    // (Spanish Inbox endpoints are gated by canSeeSpanishInbox_ now — manager OR
    // SPANISH_INBOX_MEMBERS rep — not pure manager-only; asserted separately below.)
    // Punctuality report (manager Time Clock tab) — gate precedes any sheet read.
    ['getPunctualityReport',           function () { return getPunctualityReport(D, D); }],
    // Team punches calendar (Manage Time card, operator 2026-08-31) — gate
    // precedes the roster/Timesheet/TimeOffRequests reads.
    ['getTeamCalendar',                function () { return getTeamCalendar(D.substring(0, 7)); }],
    // Intake volume (Team Metrics block, operator 2026-08-25) — gate precedes
    // any submission-tab read.
    ['getIntakeVolumeStats',           function () { return getIntakeVolumeStats(); }],
    ['getTeamBadgeSummary',            function () { return getTeamBadgeSummary(D, D); }],   // 28post Batch 10
    // Coaching (Training module) — the gate fires BEFORE any HR_DOCS_SS_ID
    // access, so these run safely even where the property is unset.
    ['createCoaching',                 function () { return createCoaching({ empId: _TEST_INDIA_ID, severity: 'minor', whatHappened: 'gate' }); }],
    ['getCoachingDashboard',           function () { return getCoachingDashboard(); }],
    ['voidCoaching',                   function () { return voidCoaching('no-such-coach', ''); }],
    // Design handoff PR 4 (K10/K11) — both are manager-gated + team-scoped.
    ['setCoachingFollowUp',            function () { return setCoachingFollowUp('no-such-coach', ''); }],
    ['nudgeCoaching',                  function () { return nudgeCoaching('no-such-coach'); }],
    // Batch F — the 1-on-1 log and cadence are manager-gated (team-scoped beyond the gate).
    ['logOneOnOne',                    function () { return logOneOnOne(_TEST_INDIA_ID, '2026-01-05', 'gate'); }],
    ['voidOneOnOne',                   function () { return voidOneOnOne('no-such-1on1'); }],
    // 28post Batch D — a call recording for a coaching item: refused before any read or write.
    ['coachAudioBegin',                function () { return coachAudioBegin({ size: 10 }); }],
    ['coachAudioPart',                 function () { return coachAudioPart({ size: 10, fileId: 'cau-00000000000000000000000000000000' }, 0, 'AAAA'); }],
    ['setOneOnOneCadence',             function () { return setOneOnOneCadence(14); }],
    // Design handoff PR 5 (Q4) — exemptions are a MANAGER decision (a QA
    // member reviews; a manager decides who may skip a period).
    ['qaSetExemption',                 function () { return qaSetExemption('A Name', '2026-09', true); }],
    // 26post QA-R1 — adding recordings to the pool is a MANAGER's act (a QA
    // member reviews what is there). Each refuses before any read or write.
    ['qaUploadBegin',                  function () { return qaUploadBegin({ name: 'x.mp3', size: 10 }); }],
    ['qaUploadPart',                   function () { return qaUploadPart({ name: 'x.mp3', size: 10, fileId: 'upl-00000000000000000000000000000000' }, 0, 'AAAA'); }],
    ['qaUploadFinish',                 function () { return qaUploadFinish({ name: 'x.mp3', size: 10, fileId: 'upl-00000000000000000000000000000000' }); }],
    ['qaDeleteRecording',              function () { return qaDeleteRecording('no-such-recording'); }],   // 26post R6 — removing one is a manager's act too
    ['autoAssignSpanishThreads',       function () { return autoAssignSpanishThreads(30); }],   // operator testing note 4 — MANAGER tier, not canSeeSpanishInbox_
    ['saveTeamDashboardLayout',        function () { return saveTeamDashboardLayout(null); }],   // 22post E — a team default is a manager's to set
  ];
  // The Manage-module Admin tab's config/system endpoints are ADMIN-gated (a
  // non-admin caller — incl. this non-manager — gets 'Admin access required.').
  // Same identity source when ADMIN_EMAILS is unset (the test env): admin ==
  // manager, so the call still rejects, just with the admin message.
  const ADMIN_GATED = {
    getCallNotesTagTaxonomy: 1, getCallNotesTagTrends: 1, getAdminConfig: 1,
    getRetentionConfig: 1, saveRetentionConfig: 1, saveDepartmentEmails: 1,
    getDeptRequestSla: 1, saveDeptRequestSla: 1, saveDeptAutoClose: 1, saveKpiBands: 1, saveSpanishInboxMembers: 1,
    saveBreakSchedules: 1, getBreakCoverage: 1,
    saveQaScorecardCriteria: 1, saveQaMembers: 1,
    saveStateTaxRates: 1, saveUpdateSuggestions: 1, getAutomationHealth: 1,
    getStorageHealth: 1, getDeployReadiness: 1, getAdminSheetView: 1, getDigestDeliveries: 1,
    getOopPricingDiagnostics: 1, syncOopItemImages: 1, adminScanStoredFormulas: 1, adminSetEmployeeDates: 1,
    getCallNotesAuditLog: 1, getCallNoteAuditHistory: 1, saveEmailTemplates: 1,
    saveExternalLinks: 1, saveAutoTagRules: 1, getFeatureFlags: 1, saveFeatureFlags: 1,
    getCallNotesEnrollment: 1, saveKbAiSettings: 1,
    saveEmpDocLetterhead: 1, deleteEmpDocLetterhead: 1, setEmpDocLetterheadLogo: 1,   // ED4
    // Team-member onboarding (2026-08-07) — roster management, admin tier.
    addEmployee: 1, offboardEmployee: 1, getOnboardingPanel: 1,
    getOnboardingCdrReadiness: 1,
    getViewUsageStats: 1,
    // KB content authoring (Reference tool) — admin-gated uploads/edits.
    kbSaveItem: 1, kbDeleteItem: 1, kbUploadImage: 1, kbConvertDriveDoc: 1, kbRemoveUnusedImages: 1,   // FO-26-98
    kbConvertDriveSheet: 1,
    // #4 — revision history + draft→publish (authoring-adjacent).
    kbGetRevisions: 1, kbRevertItem: 1, kbPublishItem: 1,
    // Batch M1 — the procedures manual import + bulk publish (authoring tier).
    kbImportManual: 1, kbPublishManual: 1,
    // Cycle 25 E3 — the handbook feedback export, beside the import it answers.
    exportHandbookFeedback: 1,
    // Cycle 25 E4 — the reply check's review report (Admin → System).
    getDeptReplyReviewStats: 1,
    // Cycle 25 E6 — the Reference search signal (admin-only by the operator's decision).
    kbGetSearchSignal: 1,
    // #8 — search-synonym config (authoring-adjacent).
    kbGetSearchConfig: 1, kbSaveSearchConfig: 1, kbSuggestPayorSynonyms: 1,   // D2 — the payor alias offer
    // Reference data tables + editor file ingest (operator 2026-08-25) — both
    // write/read KB store content, so they sit in the authoring tier.
    getKbDataTables: 1, kbImportDataTable: 1, kbIngestFile: 1,
  };
  try {
    cases.forEach(function (c) {
      const r = _asUser(_TEST_INDIA_EMAIL, c[1]);
      _assertNotNull(r && r.error, c[0] + ' must return an error for a non-manager caller');
      const expect = ADMIN_GATED[c[0]] ? 'Admin access' : 'Manager access';
      _assertContains(r.error, expect, c[0] + (ADMIN_GATED[c[0]] ? ' must be admin-gated' : ' must be manager-gated (INV-02)'));
    });
  } finally {
    GATE_TEST_LIVE_PROPS.forEach(function (k) { _unstashProp_(k); });
  }
  // getMetricsAmbient gates by silently returning no badge (not an {error}) —
  // assert it never leaks a badge / data to a non-manager.
  const amb = _asUser(_TEST_INDIA_EMAIL, function () { return getMetricsAmbient(); });
  _assertTrue(!amb || amb.badge == null, 'getMetricsAmbient must not leak a badge to a non-manager');
  // getDeptRequests is rep-callable (returns the caller's OWN requests) and only
  // ADDS the cross-rep manager aggregate for managers — assert a non-manager
  // never receives the manager-only fields (deptStats / allOpen).
  const dr = _asUser(_TEST_INDIA_EMAIL, function () { return getDeptRequests(); });
  _assertTrue(dr && dr.deptStats == null && dr.allOpen == null,
    'getDeptRequests must not leak deptStats/allOpen to a non-manager');
  // Spanish Inbox endpoints are gated by canSeeSpanishInbox_ (manager OR a
  // SPANISH_INBOX_MEMBERS rep). The test employee is NOT a member, so all five
  // must reject with the Spanish-access error (BEFORE any GmailApp access —
  // resolveSpanishThread additionally must not touch the store or AuditLog).
  [['getSpanishInboxStats', function () { return getSpanishInboxStats(30); }],
   ['getSpanishInboxPending', function () { return getSpanishInboxPending(30); }],
   ['getSpanishInboxResolved', function () { return getSpanishInboxResolved(30); }],
   ['getSpanishInboxThreadBody', function () { return getSpanishInboxThreadBody('x'); }],
   ['resolveSpanishThread', function () { return resolveSpanishThread('x'); }],
   // Pilot round 2 — claim/assign are Spanish-gated like the rest (and must
   // reject BEFORE any Gmail/store/AuditLog access, same as resolve).
   ['claimSpanishThread', function () { return claimSpanishThread('x', null); }],
   ['releaseSpanishThread', function () { return releaseSpanishThread('x'); }]]
    .forEach(function (c) {
      const r = _asUser(_TEST_INDIA_EMAIL, c[1]);
      _assertNotNull(r && r.error, c[0] + ' must error for a non-member rep');
      _assertContains(r.error, 'Spanish Inbox access', c[0] + ' must be Spanish-gated (INV-31 amendment)');
    });
}

// QA module Phase 1 (operator 2026-08-27) — access gate. QA is managers +
// QA_MEMBERS reps ONLY; agents are deliberately OUTSIDE in v1 (operator
// decision: they do not see their reviews yet). The test rep is neither, so
// every endpoint must reject with the QA-access error BEFORE any store/Drive
// access — QA_SS_ID need not even be configured for this test to pass, which
// is itself the property under test (the gate runs first).
// The FIRST QA integration test (2026-09-16). Every other QA test in this
// suite asserts a REFUSAL, so the store was never reached and
// `_TEST_OVERRIDE_QA_SS_ID` — read by getQaSS_ — was assigned by nothing. Two
// things were wrong with that at once: the override branch could not fire, and
// the QA module had no coverage past its gates. This drives the review flow
// end to end on the fixture, which exercises the redirect as a side effect of
// testing something real.
//
// It asserts the ISOLATION FIRST, before writing anything. A fixture wrapper
// that silently failed to redirect would otherwise append manual recordings,
// comments and scorecards to the LIVE QA store — where QaComments may name a
// patient — and the rest of the test would pass exactly the same way. The
// claim "these writes go to the fixture" is the one with consequences, so it
// is the one that is checked rather than assumed.
//
// Store-only by construction: a MANUAL recording (QA_MANUAL_ID_PREFIX) needs
// no Drive file, so this exercises the real endpoints without QA_RECORDINGS_
// FOLDER_ID being configured — and, because the fixture replaces the store
// outright, without QA_SS_ID being set either.
function test_qa_reviewFlowOnFixture() {
  _assertSuiteCaller_();
  _withTestQa_(function () {
    const fixtureId = PropertiesService.getScriptProperties().getProperty('TEST_QA_SS_ID');
    _assertTrue(!!fixtureId, 'the QA fixture provisioned a spreadsheet');
    _assertEq(getQaSS_().getId(), fixtureId,
      'getQaSS_ must resolve to the FIXTURE inside the wrapper — if this fails, every write below lands in the live QA store');

    const made = _asUser(_TEST_MGR_EMAIL, function () {
      return qaCreateManualRecording('TEST_QA Agent', 'TEST_QA manual audit');
    });
    _assertTrue(made && made.success, 'a manager can log a manual audit: ' + JSON.stringify(made));
    const fid = made.fileId;
    _assertTrue(String(fid).indexOf(QA_MANUAL_ID_PREFIX) === 0, 'a manual recording carries the manual id prefix');

    // Comment: add → list → soft-delete → gone from the list.
    const added = _asUser(_TEST_MGR_EMAIL, function () { return qaAddComment(fid, 12.5, 'TEST_QA comment'); });
    _assertTrue(added && added.success, 'qaAddComment succeeds against an existing recording: ' + JSON.stringify(added));
    _assertEq(added.atSec, 12.5, 'the timestamp round-trips at 0.1s resolution');

    const listed = _asUser(_TEST_MGR_EMAIL, function () { return qaListComments(fid); });
    _assertTrue(!listed.error, 'qaListComments returns rows, not an error: ' + String(listed.error));
    const mine = (listed.comments || []).filter(function (c) { return c.commentId === added.commentId; });
    _assertEq(mine.length, 1, 'the comment just added is listed exactly once');
    _assertEq(mine[0].text, 'TEST_QA comment', 'and its text round-trips');

    // The target-must-exist rule: a junk fileId cannot seed rows.
    const orphan = _asUser(_TEST_MGR_EMAIL, function () { return qaAddComment('no-such-recording', 1, 'nope'); });
    _assertFailure(orphan, 'Recording not found', 'a comment on an unknown recording is refused, never appended');

    // Scorecard. The criteria are OPERATOR-EDITABLE (Script Property
    // QA_SCORECARD_CRITERIA), so drive the FIRST live criterion and answer it
    // per its own type — hard-coding 'greeting' would fail on a deployment
    // that renamed it, which is a test defect, not a product one.
    const criteria = getQaScorecardCriteria_();
    _assertTrue(criteria.length > 0, 'the deployment has at least one scorecard criterion');
    const c0 = criteria[0];
    const type = qaCritType_(c0);
    const answer = type === 'scale' ? 5 : type === 'check' ? 'yes' : (c0.options || [])[0];
    const ratings = {};
    ratings[c0.key] = answer;
    const saved = _asUser(_TEST_MGR_EMAIL, function () { return qaSaveScorecard(fid, ratings, 'TEST_QA notes'); });
    _assertTrue(saved && saved.success, 'qaSaveScorecard accepts a rating on the live criteria: ' + JSON.stringify(saved));

    const cards = _asUser(_TEST_MGR_EMAIL, function () { return qaListScorecards(fid); });
    _assertTrue(!cards.error, 'qaListScorecards returns cards: ' + String(cards.error));
    _assertEq((cards.scorecards || []).length, 1, 'exactly one latest card for this (recording, reviewer)');
    _assertEq(String(cards.scorecards[0].notes), 'TEST_QA notes', 'and the notes round-trip');

    // Soft delete: the row stays, the listing does not.
    const del = _asUser(_TEST_MGR_EMAIL, function () { return qaDeleteComment(added.commentId); });
    _assertTrue(del && del.success, 'qaDeleteComment soft-deletes: ' + JSON.stringify(del));
    const after = _asUser(_TEST_MGR_EMAIL, function () { return qaListComments(fid); });
    const still = (after.comments || []).filter(function (c) { return c.commentId === added.commentId; });
    _assertEq(still.length, 0, 'a soft-deleted comment leaves the active listing');
  });
  // The wrapper restores the override, so a later test cannot accidentally
  // keep writing to the fixture (or, worse, read the fixture as the live store).
  _assertNull(_TEST_OVERRIDE_QA_SS_ID, 'the QA fixture clears its override on the way out');
}

function test_qa_gates_rejectNonMember() {
  _assertSuiteCaller_();
  [['getQaQueue', function () { return getQaQueue(); }],
   ['qaSyncRecordings', function () { return qaSyncRecordings(); }],
   ['qaSetRecordingStatus', function () { return qaSetRecordingStatus('x', 'done'); }],
   ['qaAssignRecording', function () { return qaAssignRecording('x', null); }],
   ['qaGetAudioChunk', function () { return qaGetAudioChunk('x', 0); }],
   ['qaListComments', function () { return qaListComments('x'); }],
   ['qaAddComment', function () { return qaAddComment('x', 1, 'note'); }],
   ['qaDeleteComment', function () { return qaDeleteComment('x'); }],
   // Phase 2 — agent attribution, scorecards, per-agent stats.
   ['qaSetRecordingAgent', function () { return qaSetRecordingAgent('x', 'A Name'); }],
   ['qaSaveScorecard', function () { return qaSaveScorecard('x', { greeting: 5 }, ''); }],
   ['qaListScorecards', function () { return qaListScorecards('x'); }],
   ['getQaStats', function () { return getQaStats(); }],
   // Phase 3 — share-to-agent + sampling stay in the canSeeQa_ tier.
   ['qaSetRecordingShared', function () { return qaSetRecordingShared('x', true); }],
   ['qaSampleRecordings', function () { return qaSampleRecordings(3); }],
   // 26post QA-R2 — one agent on many recordings, and Take next.
   ['qaSetRecordingsAgent', function () { return qaSetRecordingsAgent(['x'], 'A Name'); }],
   ['qaTakeNext', function () { return qaTakeNext(); }],
   // Cycle 28 F46 — one recording by id, for a caller whose list does not hold it.
   ['qaGetRecording', function () { return qaGetRecording('AbCdEfGhIjKl'); }],
   // PR 5 — the duration write-back rides the same tier.
   ['qaSetRecordingDuration', function () { return qaSetRecordingDuration('x', 60); }],
   // QA Log (2026-09-04) — the ledger read + the recording-less fallback.
   ['getQaLog', function () { return getQaLog({}); }],
   ['qaCreateManualRecording', function () { return qaCreateManualRecording('A Name', 'label'); }]]
    .forEach(function (c) {
      const r = _asUser(_TEST_INDIA_EMAIL, c[1]);
      _assertNotNull(r && r.error, c[0] + ' must error for a non-QA rep');
      _assertContains(r.error, 'QA access', c[0] + ' must be QA-gated (managers + QA_MEMBERS)');
    });
  // Phase 3 — getMyQaReviews is deliberately EMPLOYEE-gated (the agent-facing
  // read; NOT canSeeQa_), a READ returning a bare {error} for a non-employee
  // (the GATE-SHAPE rule — never _assertFailure on a read).
  const mine = _asUser('not-a-registered-user@example.invalid', function () { return getMyQaReviews(); });
  _assertContains(String(mine && mine.error), 'Not authorized',
    'getMyQaReviews rejects a non-employee (bare read error)');
  _assertTrue(!mine.recordings, 'and no rows come back with the rejection');
  // The scoped audio sibling (follow-on 2026-08-28) carries the SAME
  // employee gate + read shape; the share/name scope is Node-pinned (QA-16).
  const chunk = _asUser('not-a-registered-user@example.invalid', function () { return getMyQaReviewAudioChunk('AbCdEfGhIjKl', 0); });
  _assertContains(String(chunk && chunk.error), 'Not authorized',
    'getMyQaReviewAudioChunk rejects a non-employee (bare read error)');
  _assertTrue(!chunk.b64, 'and no bytes come back with the rejection');
}

// A5 — drFindOpenRequest_ is the re-send dedup lookup: a re-send of the same note
// to the same dept reuses the OPEN row's token instead of opening a second
// request. Self-cleaning: appends two probe rows to the DeptRequests tab and
// deletes them in `finally` BY KEY (F-22 — a positional delete would have
// removed a real request that landed mid-test; cleanupTestData backstops the
// sweep). The probe ids and noteId are TEST_-prefixed for identifiability.
function test_deptReq_resendDedupLookup() {
  _assertSuiteCaller_();
  const sh = getOrCreateDeptRequestsSheet_();
  const nid = 'TEST_DR_NOTE_A5';
  try {
    // An OPEN (nid, 'Sales') row and a RESOLVED (nid, 'Shipping') row.
    sh.appendRow(['TEST_DR_OPEN', _TEST_INDIA_ID, 'T', 't@x.com', 'Sales', 'x.com',
      drNowTs_(), 'open', '', '', 'lbl', nid]);
    sh.appendRow(['TEST_DR_RES', _TEST_INDIA_ID, 'T', 't@x.com', 'Shipping', 'x.com',
      drNowTs_(), 'resolved', drNowTs_(), 'r@x.com', 'lbl', nid]);
    SpreadsheetApp.flush();
    _assertEq(drFindOpenRequest_(nid, 'Sales'), 'TEST_DR_OPEN',
      'reuses the OPEN (note, dept) row');
    _assertEq(drFindOpenRequest_(nid, 'Marketing'), null,
      'a different dept opens a NEW request (no reuse)');
    _assertEq(drFindOpenRequest_(nid, 'Shipping'), null,
      'a RESOLVED row is never reused');
    _assertEq(drFindOpenRequest_('', 'Sales'), null,
      'no noteId → null (legacy rows never dedupe)');
  } finally {
    _cleanupRowsByPrefix(sh, 'TEST_DR_', DR.REQ_ID, 2);   // F-22: by key, never by position
  }
}

// DeptRequests v2 — the Incoming inbox + a receiving-dept MEMBER can resolve an
// open request in-app (not just the sender/manager). Temporarily makes the India
// test emp a member of a real department (roster column N), then restores it.
function test_deptReq_incomingAndMemberResolve() {
  _assertSuiteCaller_();
  const deptKeys = Object.keys(getDepartmentEmails_() || {});
  if (!deptKeys.length) { _skipTest('no departments configured'); }
  const dept = deptKeys[0];
  const ss = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const roster = ss.getDataRange().getValues();
  let empRow = -1;
  for (let i = 1; i < roster.length; i++) {
    if (String(roster[i][EMP.ID]).trim() === _TEST_INDIA_ID) { empRow = i + 1; break; }
  }
  if (empRow < 0) { _skipTest('India test emp not on roster'); }
  const prevDept = ss.getRange(empRow, EMP.DEPARTMENTS + 1).getValue();
  const sh = getOrCreateDeptRequestsSheet_();
  try {
    ss.getRange(empRow, EMP.DEPARTMENTS + 1).setValue(dept);
    invalidateRosterCache_();
    sh.appendRow(['TEST_DR_INC', 'TEST_OTHER_SENDER', 'Other', 'o@x.com', dept, 'x.com',
      drNowTs_(), 'open', '', '', 'incoming-test', 'TEST_DR_NOTE_INC']);
    SpreadsheetApp.flush();
    // getDeptRequests is result-cached per caller (2026-08-18 load-time round);
    // the two PRODUCTION writers bump the generation, but this fixture appends
    // to the sheet directly, so it must do the same or the read is served from
    // an entry warmed earlier in the run (the omnibus gate test calls
    // getDeptRequests as this very employee). The cache is correct — a fixture
    // that bypasses the writer owes the writer's invalidation.
    drBumpCacheGen_();
    let res; _asUser(_TEST_INDIA_EMAIL, function () { res = getDeptRequests(); });
    _assertTrue(res && Array.isArray(res.incoming), 'incoming array present');
    _assertTrue(res.incoming.some(function (it) { return it.requestId === 'TEST_DR_INC'; }),
      'the open request to my dept appears in Incoming');
    // 28post Batch 3 — marked urgent: listed as such, and refused without a comment.
    drUrgentMark_('TEST_DR_INC', true, 'o@x.com');
    drBumpCacheGen_();
    _asUser(_TEST_INDIA_EMAIL, function () { res = getDeptRequests(); });
    _assertTrue(res.incoming.some(function (it) { return it.requestId === 'TEST_DR_INC' && it.urgent === true; }), 'the urgent mark rides the list');
    let nr; _asUser(_TEST_INDIA_EMAIL, function () { nr = resolveDeptRequest('TEST_DR_INC', '  '); });
    _assertTrue(nr.success === false && nr.needsComment === true, 'an urgent request is not resolved without a comment');
    _assertEq(drStatus_(drFindRowByReqId_(sh, 'TEST_DR_INC').row), 'open', 'and stays open');
    let rr; _asUser(_TEST_INDIA_EMAIL, function () { rr = resolveDeptRequest('TEST_DR_INC', '=1+1 shipped\nTuesday'); });
    _assertEq(rr.success, true, 'a receiving-dept member can resolve an incoming request');
    // 28post Batch 2 — the comment is kept as typed (never a formula) and read back for this request.
    const said = drCommentsFor_('TEST_DR_INC');
    _assertTrue(said.length === 1 && said[0].text === '=1+1 shipped\nTuesday' && !!said[0].by && !!said[0].at, 'the resolve comment is kept as typed, with who and when');
    // 22post D — and can mark it unresolved again (the same drCanAct_ rule):
    // the row turns open, its resolution clears, ReopenedAt is stamped.
    let ro; _asUser(_TEST_INDIA_EMAIL, function () { ro = reopenDeptRequest('TEST_DR_INC'); });
    _assertEq(ro.success, true, 'a receiving-dept member can reopen it');
    const hit = drFindRowByReqId_(sh, 'TEST_DR_INC');
    _assertEq(drStatus_(hit.row), 'open', 'the row is open again');
    _assertEq(String(hit.row[DR.RESOLVED_VIA] || ''), '', 'its resolution cleared');
    _assertTrue(!!String(hit.row[DR.REOPENED_AT] || ''), 'ReopenedAt stamped (the reply scan ignores earlier replies)');
  } finally {
    ss.getRange(empRow, EMP.DEPARTMENTS + 1).setValue(prevDept);
    invalidateRosterCache_();
    _cleanupRowsByPrefix(sh, 'TEST_DR_', DR.REQ_ID, 2);   // F-22: by key, never by position
    _cleanupRowsByPrefix(getDeptRequestsSS_().getSheetByName(DR_COMMENTS_TAB), 'TEST_DR_', 1, 2);
    _cleanupRowsByPrefix(getDeptRequestsSS_().getSheetByName(DR_URGENT_TAB), 'TEST_DR_', 1, 2);
    drBumpCacheGen_();   // and again on the way out — no later read may see the deleted row
  }
}

// Operator testing note 6 (2026-09-10) — getDeptRequestDetail is scoped by the
// SAME rule as resolve (drCanAct_: sender / manager / receiving-dept member),
// a scope refusal reads as not-found, and a request whose sender is not a
// roster employee returns the base (label + patient & TRX) with note:null and
// a NAMED reason rather than an empty note (INV-187). Same fixture shape as
// the incoming test above, plus the two trailing columns.
function test_deptReq_detailScoped() {
  _assertSuiteCaller_();
  const deptKeys = Object.keys(getDepartmentEmails_() || {});
  if (!deptKeys.length) { _skipTest('no departments configured'); }
  const dept = deptKeys[0];
  const ss = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const roster = ss.getDataRange().getValues();
  let empRow = -1;
  for (let i = 1; i < roster.length; i++) {
    if (String(roster[i][EMP.ID]).trim() === _TEST_INDIA_ID) { empRow = i + 1; break; }
  }
  if (empRow < 0) { _skipTest('India test emp not on roster'); }
  const prevDept = ss.getRange(empRow, EMP.DEPARTMENTS + 1).getValue();
  const sh = getOrCreateDeptRequestsSheet_();
  try {
    ss.getRange(empRow, EMP.DEPARTMENTS + 1).setValue(dept);
    invalidateRosterCache_();
    sh.appendRow(['TEST_DR_DET', 'TEST_OTHER_SENDER', 'Other', 'o@x.com', dept, 'x.com',
      drNowTs_(), 'open', '', '', 'detail-test', 'TEST_DR_NOTE_DET', '', 'Test Patient · TRX 1']);
    SpreadsheetApp.flush();
    let res; _asUser(_TEST_INDIA_EMAIL, function () { res = getDeptRequestDetail('TEST_DR_DET'); });
    _assertTrue(!!(res && !res.error), 'a receiving-dept member may read the detail');
    _assertEq(res.patientTrx, 'Test Patient · TRX 1', 'the stored patient & TRX rides back');
    _assertTrue(res.note === null, 'no note when the sender is not a roster employee');
    _assertTrue(!!res.reason, 'the missing note is explained by name (INV-187)');
    let other; _asUser(_TEST_PH_EMAIL, function () { other = getDeptRequestDetail('TEST_DR_DET'); });
    _assertTrue(!!(other && other.error), 'an unrelated rep is refused');
    _assertContains(other.error, 'Request not found', 'a scope refusal reads as not-found (existence never leaks)');
    let mgr; _asUser(_TEST_MGR_EMAIL, function () { mgr = getDeptRequestDetail('TEST_DR_DET'); });
    _assertTrue(!!(mgr && !mgr.error), 'a manager may read any request');
    let bad; _asUser(_TEST_MGR_EMAIL, function () { bad = getDeptRequestDetail('TEST_DR_NOPE'); });
    _assertContains((bad && bad.error) || '', 'Request not found', 'an unknown id reads exactly like a scope refusal');
  } finally {
    ss.getRange(empRow, EMP.DEPARTMENTS + 1).setValue(prevDept);
    invalidateRosterCache_();
    _cleanupRowsByPrefix(sh, 'TEST_DR_', DR.REQ_ID, 2);   // F-22: by key, never by position
    drBumpCacheGen_();
  }
}

// Operator testing note 10 (2026-09-10): the presence stamp + the activeNotIn
// boolean. recordPresence is rep-gated and writes ONLY a CacheService stamp;
// getTeammateStatus folds it into ONE boolean per row and never a timestamp
// (INV-24 amendment); self is never flagged; a working state (clocked in / on
// lunch) is never flagged even when present.
function test_presence_stampAndFlag() {
  _assertSuiteCaller_();
  const nobody = _asUser('do-not-send-nobody@example.invalid', function () { return recordPresence(); });
  _assertEq(nobody.success, false, 'an unregistered caller writes no stamp');
  const cache = CacheService.getScriptCache();
  const key = PRESENCE_CACHE_PREFIX + _TEST_INDIA_ID;
  try {
    const r = _asUser(_TEST_INDIA_EMAIL, function () { return recordPresence(); });
    _assertEq(r.success, true, 'an employee stamp is accepted');
    // 22post C-3: the stamp's value is the gesture time (ms), so the manager's
    // view can say when the rep was last seen; the peer view still ships none.
    const stamped = Number(cache.get(key));
    _assertTrue(isFinite(stamped) && Math.abs(Date.now() - stamped) < 10 * 60 * 1000, 'the stamp lands under the prefixed key, valued at the gesture time');
    _assertTrue(presenceTimes_([_TEST_INDIA_ID])[_TEST_INDIA_ID] === stamped, 'the manager view reads that time back');
    _assertTrue(!!teammateActiveNotIn_(false, true, 'not_in'), 'present + not_in → flagged');
    _assertTrue(!!teammateActiveNotIn_(false, true, 'clocked_out'), 'present + clocked_out → flagged');
    _assertEq(teammateActiveNotIn_(false, true, 'clocked_in'), false, 'a working state is never flagged');
    _assertEq(teammateActiveNotIn_(true, true, 'not_in'), false, 'self is never flagged');
    _assertEq(teammateActiveNotIn_(false, false, 'not_in'), false, 'absent → not flagged');
    const view = _asUser(_TEST_PH_EMAIL, function () { return getTeammateStatus(); });
    if (view.error) throw new Error('Unexpected error: ' + view.error);
    if (!view.enabled) { _skipTest('showTeammateStatus is off — the flag rides that view'); return; }
    const india = view.teammates.filter(function (t) { return t.name === _TEST_INDIA_NAME; })[0];
    _assertTrue(!!india, 'the stamped rep is on the view');
    const expected = india.status === 'not_in' || india.status === 'clocked_out';
    _assertEq(india.activeNotIn, expected, 'flag = stamped AND not working (whatever today\'s fixture punches say) — a non-Philippines rep with no punch reads IN instead (22post C-3)');
    const self = view.teammates.filter(function (t) { return t.isSelf; })[0];
    _assertEq(self.activeNotIn, false, 'the viewer is never flagged on their own card');
    Object.keys(india).forEach(function (k) {
      _assertTrue(['name', 'status', 'isSelf', 'activeNotIn'].indexOf(k) >= 0,
        'no presence timestamp rides the row (INV-24): ' + k);
    });
  } finally {
    cache.remove(key);
  }
}

// FS3 (cycle 26): the per-person limit on ActivityLog rows, against the REAL
// cache. The count for this block is set one under the cap, so the test writes
// no ActivityLog row at all — it asks the limit, which is what both writers do.
function test_activity_rowLimitRefusesPastTheCap() {
  _assertSuiteCaller_();
  const emp = { id: _TEST_INDIA_ID, name: _TEST_INDIA_NAME, email: _TEST_INDIA_EMAIL };
  const cache = CacheService.getScriptCache();
  const now = Date.now();
  const key = ACTIVITY_ROWS_PREFIX + emp.id + ':' + Math.floor(now / (ACTIVITY_BLOCK_MIN * 60000));
  const before = _countAuditRows(emp.id, 'ActivityRowsLimited');
  try {
    cache.put(key, String(ACTIVITY_ROWS_MAX_PER_BLOCK - 1), ACTIVITY_ROWS_TTL_SEC);
    _assertEq(activityRowAllowed_(emp, now), true, 'the last row under the cap is allowed');
    _assertEq(Number(cache.get(key)), ACTIVITY_ROWS_MAX_PER_BLOCK, 'and counted');
    _assertEq(activityRowAllowed_(emp, now), false, 'the next one is refused');
    _assertEq(activityRowAllowed_(emp, now), false, 'and the one after');
    _assertEq(Number(cache.get(key)), ACTIVITY_ROWS_MAX_PER_BLOCK + 1, 'the count stops one past the cap');
    _assertEq(_countAuditRows(emp.id, 'ActivityRowsLimited'), before + 1, 'exactly one audit row for the block');
    _assertEq(activityRowAllowed_(emp, now + ACTIVITY_BLOCK_MIN * 60000), true, 'the next block starts again');
  } finally {
    cache.remove(key);
    cache.remove(ACTIVITY_ROWS_PREFIX + emp.id + ':' + (Math.floor(now / (ACTIVITY_BLOCK_MIN * 60000)) + 1));
  }
}

// FW4 (cycle 26): the per-sender limit on intake feedback calls (FV2), against
// the REAL cache — the Node pin drives it over a stand-in. The count for this
// hour is set one under the cap, so no feedback row is written: the test asks
// the limit, which is what the endpoint does. The sender carries the TEST_ id,
// so the one audit row is swept with the rest.
function test_intakeFeedback_limitRefusesPastTheCap() {
  _assertSuiteCaller_();
  const who = { id: _TEST_INDIA_ID, name: _TEST_INDIA_NAME, email: _TEST_INDIA_EMAIL, onRoster: true };
  const cache = CacheService.getScriptCache();
  const now = Date.now();
  const hour = Math.floor(now / 3600000);
  const key = INTAKE_FEEDBACK_RATE_PREFIX + who.email + ':' + hour;
  const before = _countAuditRows(who.id, 'IntakeFeedbackLimited');
  try {
    cache.put(key, String(INTAKE_FEEDBACK_MAX_PER_HOUR - 1), INTAKE_FEEDBACK_RATE_TTL_SEC);
    _assertEq(intakeFeedbackAllowed_(who, now), true, 'the last call under the cap is allowed');
    _assertEq(Number(cache.get(key)), INTAKE_FEEDBACK_MAX_PER_HOUR, 'and counted');
    _assertEq(intakeFeedbackAllowed_(who, now), false, 'the next one is refused');
    _assertEq(intakeFeedbackAllowed_(who, now), false, 'and the one after');
    _assertEq(Number(cache.get(key)), INTAKE_FEEDBACK_MAX_PER_HOUR + 1, 'the count stops one past the cap');
    _assertEq(_countAuditRows(who.id, 'IntakeFeedbackLimited'), before + 1, 'exactly one audit row for the hour');
    _assertEq(intakeFeedbackAllowed_(who, now + 3600000), true, 'the next hour starts again');
  } finally {
    cache.remove(key);
    cache.remove(INTAKE_FEEDBACK_RATE_PREFIX + who.email + ':' + (hour + 1));
  }
}

// F73 (cycle 26): the stash, against the REAL PropertiesService, on a key no
// code reads. It plays the killed run: a value overwritten with no `finally`,
// then the backstop.
function test_suite_stashRestoresAnOverwrittenProperty() {
  _assertSuiteCaller_();
  const props = PropertiesService.getScriptProperties();
  const KEY = 'TEST_STASH_PROBE', GONE = 'TEST_STASH_PROBE_ABSENT';
  try {
    props.setProperty(KEY, 'the real value');
    props.deleteProperty(GONE);
    _assertEq(_stashProp_(KEY), 'the real value', 'the stash returns what the property held');
    _assertTrue(Number(props.getProperty(TEST_STASH_AT_PREFIX + KEY)) > 0, 'and is dated (FX1)');
    _assertEq(_stashProp_(GONE), null, 'and null for a property that did not exist');
    props.setProperty(KEY, 'a test value');
    props.setProperty(GONE, 'a test value');
    // …the execution is killed here: no finally runs. A re-run stashes again:
    _assertEq(_stashProp_(KEY), 'the real value', 'a second stash keeps the ORIGINAL, not the test value');
    const restored = _restoreStashedProps_();
    _assertTrue(restored.indexOf(KEY) >= 0 && restored.indexOf(GONE) >= 0, 'the backstop names what it restored: ' + restored.join(', '));
    _assertEq(props.getProperty(KEY), 'the real value', 'the overwritten value is back');
    _assertEq(props.getProperty(GONE), null, 'a property that did not exist is gone again');
    _assertEq(_stashRead_(props, KEY).found, false, 'and no stash is left behind');
    _assertEq(props.getProperty(TEST_STASH_AT_PREFIX + KEY), null, 'nor its date');
    _assertEq(_unstashProp_(KEY), false, 'nothing to restore twice');
  } finally {
    [KEY, GONE, TEST_STASH_VALUE_PREFIX + KEY, TEST_STASH_ABSENT_PREFIX + KEY, TEST_STASH_VALUE_PREFIX + GONE, TEST_STASH_ABSENT_PREFIX + GONE,
      TEST_STASH_AT_PREFIX + KEY, TEST_STASH_AT_PREFIX + GONE]
      .forEach(function (k) { props.deleteProperty(k); });
  }
}

// ── Pilot round 2 — scheduled-call reminders (create → list → status) ───────
// Runs against the LIVE forms store (the public-form tests' posture): rows are
// keyed by the TEST_ EmpId, per-test finally deletes them, and cleanupTestData
// carries the ScheduledCalls TEST_-prefix backstop for a killed run (INV-21).
// Date derivation obeys the mixed-frame rule (Editor-test hazard (a)): the
// wall time is formatted in the TARGET rep's OWN tz — the same frame
// createScheduledCall parses in — and "tomorrow 10:30" is future at every
// possible run time, so the test is never time-of-day dependent.
// Runs against the FORMS FIXTURE (_withTestForms_) since 2026-09-16 — the ScheduledCalls reminder flow
// writes rows to the forms (PHI) store, which falls back to the ADP/payroll
// spreadsheet when FORMS_SS_ID is unset.
function test_scheduledCalls_flow() { _assertSuiteCaller_(); return _withTestForms_(_test_scheduledCalls_flow_body_); }

function _test_scheduledCalls_flow_body_() {
  let createdId = null;
  try {
    // Create as the India rep, tomorrow 10:30 in THEIR tz.
    let create;
    _asUser(_TEST_INDIA_EMAIL, function () {
      const emp = getEmployeeInfo_();
      if (!emp) _skipTest('India test emp not resolvable');
      const dateStr = Utilities.formatDate(new Date(Date.now() + 86400000), empTz_(emp), 'yyyy-MM-dd');
      create = createScheduledCall({ date: dateStr, time: '10:30', label: 'TEST_SCHED call-back — patient X', leadMin: 5 });
    });
    _assertEq(create.success, true, 'create succeeds');
    _assertTrue(create.call && create.call.id, 'create returns the call with an id');
    _assertTrue(Number(create.call.whenMs) > Date.now(), 'whenMs parsed into the future');
    _assertEq(create.call.leadMin, 5, 'leadMin canonicalized');
    createdId = create.call.id;

    // INV-32: the audit row carries the id ONLY — the label (which may name a
    // patient) must never reach the shared AuditLog.
    const auditSheet = getAdpSS_().getSheetByName(CONFIG.AUDIT_TAB);
    const aData = auditSheet.getDataRange().getValues();
    let auditNotes = null;
    for (let i = aData.length - 1; i >= Math.max(1, aData.length - 25); i--) {
      if (String(aData[i][AUDIT.ACTION]) === 'ScheduledCallCreate'
          && String(aData[i][AUDIT.NOTES]).indexOf(createdId) >= 0) { auditNotes = String(aData[i][AUDIT.NOTES]); break; }
    }
    _assertTrue(auditNotes !== null, 'ScheduledCallCreate audit row written with the id');
    _assertTrue(auditNotes.indexOf('TEST_SCHED') < 0, 'audit row is PHI-free — the label never reaches the AuditLog');

    // List: the owner sees it, soonest-first shape fields present.
    let mine;
    _asUser(_TEST_INDIA_EMAIL, function () { mine = getMyScheduledCalls(); });
    _assertTrue(mine && Array.isArray(mine.calls), 'list returns calls[]');
    const hit = mine.calls.filter(function (c) { return c.id === createdId; })[0];
    _assertTrue(!!hit, 'owner sees the created reminder');
    _assertEq(hit.status, 'active', 'listed as active');

    // Cross-rep isolation: another rep neither sees it nor can touch it —
    // a foreign id reads as not-found (existence never leaks).
    let phList, phStatus;
    _asUser(_TEST_PH_EMAIL, function () {
      phList = getMyScheduledCalls();
      phStatus = setScheduledCallStatus(createdId, 'done');
    });
    _assertTrue(phList.calls.every(function (c) { return c.id !== createdId; }),
      'another rep does not see it');
    _assertContains(phStatus.error, 'not found', 'another rep cannot change its status');

    // Status whitelist + the done transition.
    let bad, done, after;
    _asUser(_TEST_INDIA_EMAIL, function () {
      bad = setScheduledCallStatus(createdId, 'snoozed');
      done = setScheduledCallStatus(createdId, 'done');
      after = getMyScheduledCalls();
    });
    _assertContains(bad.error, 'done or cancelled', 'off-whitelist status rejected');
    _assertEq(done.success, true, 'owner marks it done');
    _assertTrue(after.calls.every(function (c) { return c.id !== createdId; }),
      'a done reminder leaves the active list');

    // Validation rejects: shape, past, horizon — nothing written for any.
    let vBad;
    _asUser(_TEST_INDIA_EMAIL, function () {
      const emp = getEmployeeInfo_();
      const tz = empTz_(emp);
      const yest = Utilities.formatDate(new Date(Date.now() - 86400000), tz, 'yyyy-MM-dd');
      const far = Utilities.formatDate(new Date(Date.now() + 90 * 86400000), tz, 'yyyy-MM-dd');
      vBad = [
        createScheduledCall({ date: 'not-a-date', time: '10:30', label: 'x', leadMin: 5 }),
        createScheduledCall({ date: yest, time: '10:30', label: 'x', leadMin: 5 }),
        createScheduledCall({ date: far, time: '10:30', label: 'x', leadMin: 5 }),
      ];
    });
    _assertContains(vBad[0].error, 'Invalid date', 'bad date shape rejected');
    _assertContains(vBad[1].error, 'past', 'past time rejected');
    _assertContains(vBad[2].error, 'days ahead', 'beyond-horizon rejected');
  } finally {
    // Per-test cleanup: drop the TEST_-EmpId rows this run appended (the
    // cleanupTestData sweep is the killed-run backstop). getSheetByName only.
    try {
      _cleanupRowsByPrefix(getFormsSS_().getSheetByName(SCHED_CALLS_TAB), 'TEST_', SC.EMP_ID, 2);
    } catch (e) { Logger.log('sched cleanup skipped: ' + e.message); }
  }
}

// ── Pilot round 3 #5 — scratchpad save/read round-trip ──────────────────────
// Runs against the INDIA test emp's provisioned test CN sheet (column L). The
// per-rep isolation is BY CONSTRUCTION (the resolver is the caller's own
// callNotesSheetId), so the cross-rep case here is the UNENROLLED PH rep —
// whose save must surface the enrollment error, never write anywhere.
function test_scratchpad_saveReadRoundTrip() {
  _assertSuiteCaller_();
  const marker = 'TEST_SCRATCH 5/12 0123 — starts with a coercible-looking token';
  try {
    let save, read;
    _asUser(_TEST_INDIA_EMAIL, function () {
      save = saveMyScratchpad(marker);
      read = getMyScratchpad();
    });
    _assertEq(save.success, true, 'save succeeds');
    _assertTrue(isFinite(save.updatedAtMs) && save.updatedAtMs > 0, 'save returns the ms stamp');
    _assertEq(read.content, marker, 'read returns the EXACT text — the @ format defeats cell coercion');
    _assertEq(read.updatedAtMs, save.updatedAtMs, 'stamp round-trips as a number');
    _assertEq(read.format, 'text', 'a plain-text save is marked text');
    // Over-cap REFUSES (never truncates) and the stored content is untouched.
    let big, after;
    _asUser(_TEST_INDIA_EMAIL, function () {
      big = saveMyScratchpad(new Array(SCRATCHPAD_MAX_CHARS + 2).join('a') + 'aa');
      after = getMyScratchpad();
    });
    _assertContains(big.error, 'limit', 'over-cap save refused with an actionable error');
    _assertEq(after.content, marker, 'a refused save leaves the stored content untouched');
    // 22post B-2c: a formatted save is sanitized by the SERVER and marked html.
    let hsave, hread;
    _asUser(_TEST_INDIA_EMAIL, function () {
      hsave = saveMyScratchpad('<b>TEST_SCRATCH</b><img src=x onerror=alert(1)><script>x()</script>', 'html');
      hread = getMyScratchpad();
    });
    _assertEq(hsave.success, true, 'the html save succeeds');
    _assertEq(hread.format, 'html', 'and is marked html');
    _assertEq(hread.content, '<b>TEST_SCRATCH</b>', 'the server kept the allowlisted markup and dropped the rest');
    // Unenrolled rep: the enrollment error, nothing written.
    let ph;
    _asUser(_TEST_PH_EMAIL, function () { ph = saveMyScratchpad('x'); });
    _assertContains(ph.error, 'not configured', 'an unenrolled rep gets the enrollment error');
  } finally {
    // Drop the Scratchpad tab from the TEST CN sheet so runs don't accumulate.
    try {
      if (_TEST_CN_SS_ID) {
        const ss = SpreadsheetApp.openById(_TEST_CN_SS_ID);
        const sh = ss.getSheetByName(SCRATCHPAD_TAB);
        if (sh) ss.deleteSheet(sh);
      }
    } catch (e) { Logger.log('scratchpad cleanup skipped: ' + e.message); }
  }
}

// ── Pilot round 3 #6 — Reference comments Phase A ───────────────────────────
// Runs against the KB FIXTURE (_withTestKb_ — comment rows + the target item
// land there, never the live store). Covers: add → list (mine flag) → the
// author-or-manager delete rule → soft-delete → draft-target invisibility →
// over-cap refusal → PHI-free audit (the comment TEXT never reaches the
// shared AuditLog — the round-2 id-only discipline).
function test_kb_comments_flow() {
  _assertSuiteCaller_();
  return _withTestKb_(function () { _test_kb_comments_flow_(); });
}
function _test_kb_comments_flow_() {
  let kbId = null, draftId = null;
  try {
    const saved = _asUser(_TEST_MGR_EMAIL, function () {
      return kbSaveItem({ title: 'TEST_CMT_ITEM', type: 'article', body: 'comment target', department: 'TEST' });
    });
    _assertTrue(saved && saved.success, 'target item created');
    kbId = saved.id;

    // Add as the India rep; the audit row must carry ids only — never the text.
    const secret = 'TEST_CMT_SECRET_TEXT do not audit';
    let add;
    _asUser(_TEST_INDIA_EMAIL, function () { add = kbAddComment(kbId, secret); });
    _assertEq(add.success, true, 'rep adds a comment');
    const aData = getAdpSS_().getSheetByName(CONFIG.AUDIT_TAB).getDataRange().getValues();
    let auditNotes = null;
    for (let i = aData.length - 1; i >= Math.max(1, aData.length - 25); i--) {
      if (String(aData[i][AUDIT.ACTION]) === 'KbCommentAdd'
          && String(aData[i][AUDIT.NOTES]).indexOf(add.commentId) >= 0) { auditNotes = String(aData[i][AUDIT.NOTES]); break; }
    }
    _assertTrue(auditNotes !== null, 'KbCommentAdd audit row written');
    _assertTrue(auditNotes.indexOf('TEST_CMT_SECRET') < 0, 'audit row never carries the comment text');

    // List: visible to another rep, mine-flag only for the author.
    let mineList, phList2;
    _asUser(_TEST_INDIA_EMAIL, function () { mineList = kbGetComments(kbId); });
    _asUser(_TEST_PH_EMAIL, function () { phList2 = kbGetComments(kbId); });
    _assertEq(mineList.comments.length, 1, 'author sees the comment');
    _assertEq(mineList.comments[0].mine, true, 'mine flag for the author');
    _assertEq(phList2.comments[0].mine, false, 'not mine for another rep');
    _assertEq(phList2.canModerate, false, 'a rep cannot moderate');

    // Round-3 FO — edit-in-place: another rep is refused (author-ONLY — no
    // manager escape, narrower than delete by design); the author edits and
    // the text changes in place.
    let phEdit, ownEdit, editedList;
    _asUser(_TEST_PH_EMAIL, function () { phEdit = kbEditComment(add.commentId, 'hijack attempt'); });
    _assertContains(phEdit.error, 'your own', 'another rep cannot edit it');
    _asUser(_TEST_INDIA_EMAIL, function () { ownEdit = kbEditComment(add.commentId, 'TEST_CMT_EDITED text'); editedList = kbGetComments(kbId); });
    _assertEq(ownEdit.success, true, 'the author edits their own comment');
    _assertEq(editedList.comments[0].text, 'TEST_CMT_EDITED text', 'the text changed in place');

    // Delete rule: another rep is refused; the author (or a manager) succeeds.
    let phDel, ownDel, afterList;
    _asUser(_TEST_PH_EMAIL, function () { phDel = kbDeleteComment(add.commentId); });
    _assertContains(phDel.error, 'your own', 'another rep cannot remove it');
    _asUser(_TEST_INDIA_EMAIL, function () { ownDel = kbDeleteComment(add.commentId); afterList = kbGetComments(kbId); });
    _assertEq(ownDel.success, true, 'the author removes their own comment');
    _assertEq(afterList.comments.length, 0, 'soft-deleted comment leaves the list');
    let editGone;
    _asUser(_TEST_INDIA_EMAIL, function () { editGone = kbEditComment(add.commentId, 'resurrect'); });
    _assertContains(editGone.error, 'not found', 'a deleted comment cannot be edited back to life');

    // Over-cap refused; draft target invisible to a rep (no probe channel).
    let big;
    _asUser(_TEST_INDIA_EMAIL, function () { big = kbAddComment(kbId, new Array(KB_COMMENT_MAX_CHARS + 2).join('a') + 'aa'); });
    _assertContains(big.error, 'capped', 'over-cap comment refused');
    const draft = _asUser(_TEST_MGR_EMAIL, function () {
      return kbSaveItem({ title: 'TEST_CMT_DRAFT', type: 'article', body: 'x', department: 'TEST', status: 'draft' });
    });
    draftId = draft.id;
    let onDraft;
    _asUser(_TEST_INDIA_EMAIL, function () { onDraft = kbAddComment(draftId, 'probe'); });
    _assertContains(onDraft.error, 'Not found', 'a draft target reads as not-found for a rep (INV-140/147)');
  } finally {
    _asUser(_TEST_MGR_EMAIL, function () {
      try { if (kbId) kbDeleteItem(kbId); } catch (e) {}
      try { if (draftId) kbDeleteItem(draftId); } catch (e) {}
    });
  }
}

// Phase 3 — kbUploadImage validation: malformed / non-image payloads are
// rejected BEFORE any Drive write (no folder is provisioned, no file created),
// so this is safe to run against production as the test manager.
function test_kb_uploadImage_rejectsInvalidPayloads() {
  _assertSuiteCaller_();
  _asUser(_TEST_MGR_EMAIL, function () {
    const r1 = kbUploadImage('not a data url');
    _assertEq(r1.success, false, 'non-data-URL rejected');
    _assertContains(r1.error, 'PNG/JPEG', 'names the accepted types');
    const r2 = kbUploadImage('data:text/html;base64,PHNjcmlwdD4=');
    _assertEq(r2.success, false, 'non-image content type rejected');
    const r3 = kbUploadImage('data:image/svg+xml;base64,AAAA');
    _assertEq(r3.success, false, 'SVG rejected (script-capable format, not on the whitelist)');
    const big = 'data:image/png;base64,' + new Array(4 * 1024 * 1024 + 2).join('A');
    const r4 = kbUploadImage(big);
    _assertEq(r4.success, false, 'over-cap payload rejected');
    _assertContains(r4.error, 'too large');
  });
}

// ── Turn A (INV-147 / INV-140): KB draft lifecycle + revisions ─────────────
// A draft is invisible to reps across tree/item/search; publishedOnly hides
// drafts even from admins (the org-wide-cached AI retrieval path, M-12);
// drafts are unassignable as training and unlinkable from quizzes; an edit
// snapshots a revision and a revert restores content (and is itself
// snapshotted, so reverts are reversible).
function test_kb_draftLifecycleAndRevisions() {
  _assertSuiteCaller_();
  // M-9 (cycle 10): runs against the KB FIXTURE, not the live store — the
  // create→edit→revert→delete flow appends PERMANENT KbRevisions rows.
  return _withTestKb_(function () { _test_kb_draftLifecycleAndRevisions_(); });
}
function _test_kb_draftLifecycleAndRevisions_() {
  let kbId = null;
  try {
    // 1) Create as DRAFT (admin == manager while ADMIN_EMAILS is unset).
    const saved = _asUser(_TEST_MGR_EMAIL, function () {
      return kbSaveItem({ title: 'TEST_DRAFT_ITEM', type: 'article',
        body: 'draft body TESTDRAFTTOKEN v1', department: 'TEST', status: 'draft' });
    });
    _assertTrue(saved && saved.success, 'draft created');
    _assertEq(saved.status, 'draft', 'save reports draft status');
    kbId = saved.id;

    // 2) Rep-invisible across every read path (INV-140).
    const tree = _asUser(_TEST_INDIA_EMAIL, function () { return getReferenceTree(); });
    _assertFalse(JSON.stringify(tree).indexOf(kbId) >= 0, 'draft absent from the rep tree');
    const item = _asUser(_TEST_INDIA_EMAIL, function () { return getReferenceItem(kbId); });
    _assertTrue(!!(item && item.error), 'draft 404s for a rep (existence does not leak)');
    const repSearch = _asUser(_TEST_INDIA_EMAIL, function () { return searchReference('TESTDRAFTTOKEN'); });
    _assertFalse((repSearch.results || []).some(function (r) { return r.id === kbId; }),
      'draft absent from rep search');

    // 3) publishedOnly narrows even an ADMIN caller (the AI retrieval path).
    const adminPub = _asUser(_TEST_MGR_EMAIL, function () {
      return searchReference('TESTDRAFTTOKEN', { publishedOnly: true });
    });
    _assertFalse((adminPub.results || []).some(function (r) { return r.id === kbId; }),
      'publishedOnly hides drafts even for admins');
    const adminAll = _asUser(_TEST_MGR_EMAIL, function () { return searchReference('TESTDRAFTTOKEN'); });
    _assertTrue((adminAll.results || []).some(function (r) { return r.id === kbId; }),
      'plain admin search still sees the draft');

    // 4) Draft is unassignable as training + unlinkable from a quiz.
    const asg = _asUser(_TEST_MGR_EMAIL, function () {
      return saveTrainingAssignment({ itemId: kbId, empIds: [_TEST_INDIA_ID] });
    });
    _assertFailure(asg, 'draft', 'draft KB item rejected by saveTrainingAssignment');
    const qz = _asUser(_TEST_MGR_EMAIL, function () {
      return saveQuiz({ title: 'TEST_DRAFT_QUIZ', passPct: 80, kbItemId: kbId,
        questions: [{ q: 'q', options: ['a', 'b'], correct: 0 }] });
    });
    _assertFailure(qz, 'draft', 'draft KB item rejected as a quiz link');

    // 5) A plain re-save (no explicit status) PRESERVES draft — an edit must
    // not silently publish (the M-13 class).
    const edit1 = _asUser(_TEST_MGR_EMAIL, function () {
      return kbSaveItem({ id: kbId, title: 'TEST_DRAFT_ITEM', type: 'article',
        body: 'draft body TESTDRAFTTOKEN v2', department: 'TEST' });
    });
    _assertTrue(edit1 && edit1.success, 'edited');
    _assertEq(edit1.status, 'draft', 'plain re-save preserves draft status');

    // 6) Publish -> rep-visible.
    const pub = _asUser(_TEST_MGR_EMAIL, function () { return kbPublishItem(kbId); });
    _assertTrue(pub && pub.success, 'published');
    const item2 = _asUser(_TEST_INDIA_EMAIL, function () { return getReferenceItem(kbId); });
    _assertTrue(item2 && !item2.error, 'published item readable by a rep');
    _assertTrue(String(item2.bodyMd || '').indexOf('v2') >= 0, 'rep reads the edited body');

    // 7) Revisions: the edit snapshotted v1; revert restores v1 content and is
    // itself reversible (the revert snapshots v2 first).
    const revs = _asUser(_TEST_MGR_EMAIL, function () { return kbGetRevisions(kbId); });
    _assertTrue(revs && (revs.items || []).length >= 1, 'edit snapshotted at least one revision');
    const v1rev = (revs.items || []).filter(function (r) { return r.preview.indexOf('v1') >= 0; })[0];
    _assertNotNull(v1rev, 'v1 snapshot findable');
    const rvt = _asUser(_TEST_MGR_EMAIL, function () { return kbRevertItem(kbId, v1rev.revId); });
    _assertTrue(rvt && rvt.success, 'reverted to v1');
    const after = _asUser(_TEST_MGR_EMAIL, function () { return getReferenceItem(kbId); });
    _assertTrue(String(after.bodyMd || '').indexOf('v1') >= 0, 'revert restored v1 content');
    const revs2 = _asUser(_TEST_MGR_EMAIL, function () { return kbGetRevisions(kbId); });
    const hasV2Snap = (revs2.items || []).some(function (r) { return r.preview.indexOf('v2') >= 0; });
    _assertTrue(hasV2Snap, 'revert snapshotted the replaced v2 content (reverts are reversible)');
    _assertEq(String(after.status || 'published'), 'published', 'revert never changes status');
  } finally {
    if (kbId) {
      _asUser(_TEST_MGR_EMAIL, function () { try { kbDeleteItem(kbId); } catch (e) {} });
    }
  }
}

// ── Turn A (INV-144 / M-10): admins are a SUBSET of managers — ENFORCED ────
// A non-manager listed in ADMIN_EMAILS must NOT gain admin access, and a
// manager NOT in a set ADMIN_EMAILS loses it (the property NARROWS).
function test_adminEmails_subsetOfManagersEnforced() {
  _assertSuiteCaller_();
  const props = PropertiesService.getScriptProperties();
  const prev = _stashProp_('ADMIN_EMAILS');
  try {
    // List ONLY the non-manager India rep.
    props.setProperty('ADMIN_EMAILS', _TEST_INDIA_EMAIL);
    invalidateRosterCache_();
    _assertFalse(empIsAdmin_(_TEST_INDIA_EMAIL, false),
      'non-manager in ADMIN_EMAILS is NOT an admin (subset enforced)');
    _assertFalse(empIsAdmin_(_TEST_MGR_EMAIL, true),
      'manager NOT in a set ADMIN_EMAILS loses admin (property narrows)');
    // getAdminConfig rejects with the {error} shape (no success:false field) —
    // assert the omnibus gate test's way, not _assertFailure (which demands
    // success === false and failed on the CORRECTLY-rejecting response).
    const asRep = _asUser(_TEST_INDIA_EMAIL, function () { return getAdminConfig(); });
    _assertNotNull(asRep && asRep.error, 'admin endpoint returns an error for the listed non-manager');
    _assertContains(asRep.error, 'Admin access', 'admin endpoint rejects the listed non-manager');
    // Manager listed -> admin again.
    props.setProperty('ADMIN_EMAILS', _TEST_MGR_EMAIL);
    _assertTrue(empIsAdmin_(_TEST_MGR_EMAIL, true), 'listed manager is an admin');
  } finally {
    _unstashProp_('ADMIN_EMAILS');
    invalidateRosterCache_();
  }
}


/** Batch Q — the Script Property SIZE guard, end to end through a real save.
 *  CN_EMAIL_TEMPLATE_LIMIT (50) x CN_EMAIL_TEMPLATE_BODY_MAX (4000) advertises
 *  ~200 KB, while Apps Script holds ~9 KB per VALUE — so a payload that passes
 *  every field validator can still be refused by the platform, previously AFTER
 *  the audit row. propSetBounded_ refuses FIRST, by name, writing nothing; the
 *  endpoint's catch turns the throw into {success:false,error} the editor shows.
 *  Verified against the live store, then restored. */
function test_adminConfig_propertySizeGuardRefusesOversize() {
  _assertSuiteCaller_();
  const props = PropertiesService.getScriptProperties();
  const prev = _stashProp_('CN_EMAIL_TEMPLATES');
  try {
    // Five maximum-length bodies: every field is legal, the blob is not.
    const fat = [];
    for (let i = 0; i < 5; i++) {
      fat.push({ name: 'T' + i, recipientType: 'any', body: _repeatStr_('x', CN_EMAIL_TEMPLATE_BODY_MAX) });
    }
    // F15 (Cycle 28): a save sends the stamp of what its page loaded.
    const base = function () { return { stamp: _asUser(_TEST_MGR_EMAIL, function () { return getAdminConfig(); }).cfgStamps.emailTemplates }; };
    const refused = _asUser(_TEST_MGR_EMAIL, function () { return saveEmailTemplates(fat, base()); });
    _assertFalse(refused && refused.success === true, 'an over-cap blob is REFUSED, not written');
    _assertContains(String(refused && refused.error), 'CN_EMAIL_TEMPLATES', 'the refusal names the key');
    _assertContains(String(refused && refused.error), 'Nothing was saved', 'and says nothing was written');
    _assertEq(props.getProperty('CN_EMAIL_TEMPLATES'), prev, 'the stored value is untouched by the refusal');
    // A small payload still saves, and the budget rides getAdminConfig.
    const ok = _asUser(_TEST_MGR_EMAIL, function () {
      return saveEmailTemplates([{ name: 'TEST_Q_TEMPLATE', recipientType: 'any', body: 'Hello {name}' }], base());
    });
    _assertTrue(ok && ok.success, 'a payload under the cap saves: ' + JSON.stringify(ok).slice(0, 160));
    const cfg = _asUser(_TEST_MGR_EMAIL, function () { return getAdminConfig(); });
    _assertTrue(cfg && cfg.propValueMax > 0, 'getAdminConfig ships the per-value cap');
    const b = cfg && cfg.propBudget && cfg.propBudget.CN_EMAIL_TEMPLATES;
    _assertNotNull(b, 'and a budget for the key just written');
    _assertTrue(b.bytes > 0 && b.bytes <= b.max, 'the budget reports real bytes under the cap: ' + JSON.stringify(b));
  } finally {
    _unstashProp_('CN_EMAIL_TEMPLATES');
  }
}

function _repeatStr_(ch, n) {
  let out = '';
  for (let i = 0; i < n; i++) out += ch;
  return out;
}


// kbRecordView is rep-callable (append-only KbViews row) but must reject an
// unregistered caller BEFORE touching the KB spreadsheet.
// Insurance payor lookup (operator 2026-08-25): rep-callable, so the gate case
// is unregistered-caller-rejected (the kbRecordView idiom). The search logic
// itself is Node-pinned (insPayorScore_/insPayorRowObj_/insToneCls_).
/** Design handoff PR 6 — getMyPendingTasks (the Dashboard "Needs you"
 *  aggregate). A READ gate returns a bare {error} (the GATE-SHAPE rule — never
 *  success:false); a registered caller gets the envelope: items[] / total /
 *  unavailable[] (an ARRAY of source KINDS, never a boolean) / todayIso. Every
 *  item names a registered route, and the sort puts overdue first. */
function test_pendingTasks_requiresEmployeeAndShape() {
  _assertSuiteCaller_();
  const rejected = _asUser('not-a-registered-user@example.invalid', function () {
    return getMyPendingTasks();
  });
  _assertContains(String(rejected && rejected.error), 'Not authorized', 'unregistered caller rejected before any source is read');
  _assertTrue(!rejected.items, 'and no items come back with the rejection');
  const r = _asUser(_TEST_INDIA_EMAIL, function () { return getMyPendingTasks(); });
  _assertTrue(!r.error, 'registered caller gets the envelope: ' + JSON.stringify(r).slice(0, 200));
  _assertTrue(Array.isArray(r.items), 'items is an array');
  _assertTrue(Array.isArray(r.unavailable), 'unavailable is an ARRAY of source kinds (never a boolean)');
  _assertTrue(typeof r.total === 'number' && r.total >= r.items.length, 'total carries the pre-slice count (INV-169)');
  _assertTrue(/^\d{4}-\d{2}-\d{2}$/.test(String(r.todayIso)), 'todayIso rides the payload');
  let lastOverdue = true;
  r.items.forEach(function (it) {
    _assertTrue(it.route && it.route.tool && it.route.tab, 'every item names a route: ' + JSON.stringify(it).slice(0, 120));
    _assertTrue(!(it.overdue && !lastOverdue), 'overdue items sort first');
    lastOverdue = !!it.overdue;
  });
}

function test_insurance_search_requiresEmployee() {
  _assertSuiteCaller_();
  const r = _asUser('not-a-registered-user@example.invalid', function () {
    return searchInsurancePayors('aetna');
  });
  // `searchInsurancePayors` is a READ, so it returns a bare {error} like every
  // sibling read gate (getReferenceTree, searchReference, getTeamMetrics…) —
  // `success:false` is the WRITER shape (kbRecordView, kbFlagItem). The first
  // write of this test reached for _assertFailure, which requires
  // success===false, so it failed against a CORRECT rejection: the harness was
  // asserting the wrong contract, not the endpoint returning the wrong thing.
  _assertContains(String(r && r.error), 'Not authorized',
    'unregistered caller rejected before any sheet read');
  _assertTrue(!r.matches, 'and no rows come back with the rejection');
}

function test_deployStamp_requiresEmployeeAndHashes() {
  _assertSuiteCaller_();
  const r = _asUser('not-a-registered-user@example.invalid', function () {
    return getDeployStamp();
  });
  // A READ gate: bare {error}, never success:false (the GATE-SHAPE contract).
  _assertContains(String(r && r.error), 'Not authorized',
    'unregistered caller rejected before the hash is computed');
  _assertTrue(!r.stamp, 'and no stamp comes back with the rejection');
  const ok = _asUser(_TEST_INDIA_EMAIL, function () { return getDeployStamp(); });
  _assertTrue(!!(ok && /^[0-9a-f]{32}$/.test(String(ok.stamp || ''))),
    'a registered rep gets the 32-hex client-build fingerprint');
  // Stable within an execution/TTL — the client compares strings, so two
  // reads moments apart must agree or every open tab would false-prompt.
  const again = _asUser(_TEST_INDIA_EMAIL, function () { return getDeployStamp(); });
  _assertEq(ok.stamp, again.stamp, 'the stamp is stable across back-to-back reads');
}

function test_kb_recordView_requiresEmployee() {
  _assertSuiteCaller_();
  const r = _asUser('not-a-registered-user@example.invalid', function () {
    return kbRecordView('some-item', 'drawer:callNotes');
  });
  _assertFailure(r, 'Not authorized', 'unregistered caller rejected before any KbViews write');
}

// Self-improving-KB loop (#1 content requests, #2 rep freshness): the rep-facing
// writers require an enrolled employee (before any sheet touch), and kbFlagItem
// validates the feedback kind before appending. The manager-gates are covered in
// test_managerGates_rejectNonManager; the full backfill flow is exercised manually
// (no KB fixture in the automated suite).
function test_kb_feedbackAndRequests_requireEmployee() {
  _assertSuiteCaller_();
  const r1 = _asUser('not-a-registered-user@example.invalid', function () {
    return kbFlagItem('some-item', 'stale', 'note');
  });
  _assertFailure(r1, 'Not authorized', 'kbFlagItem rejects unregistered caller before any write');
  const r2 = _asUser('not-a-registered-user@example.invalid', function () {
    return kbRequestArticle('a topic', '', '');
  });
  _assertFailure(r2, 'Not authorized', 'kbRequestArticle rejects unregistered caller before any write');
  // Unknown feedback kind rejected (as an enrolled rep) before any append.
  const r3 = _asUser(_TEST_INDIA_EMAIL, function () { return kbFlagItem('some-item', 'banana', ''); });
  _assertEq(r3.success, false, 'unknown feedback kind rejected before any KbFeedback write');
  // Empty topic rejected before any KbContentRequests write.
  const r4 = _asUser(_TEST_INDIA_EMAIL, function () { return kbRequestArticle('   ', '', ''); });
  _assertEq(r4.success, false, 'empty topic rejected before any write');
  // #7 — kbGetRelated is rep-callable but requires a registered employee.
  const r5 = _asUser('not-a-registered-user@example.invalid', function () { return kbGetRelated('some-item'); });
  _assertContains((r5 && r5.error) || '', 'Not authorized', 'kbGetRelated requires an employee');
}

// KB AI Phase A — kbGetFacetGuidance auth + flag gate + saveKbAiSettings
// validation. No vendor key is configured in tests, and the flag is forced
// OFF for the gate case, so no UrlFetchApp call can ever fire from here.
function test_kbAi_gatesAndSettingsValidation() {
  _assertSuiteCaller_();
  // Unregistered caller → hard auth error (before any flag/vocab work).
  const rAuth = _asUser('not-a-registered-user@example.invalid', function () {
    return kbGetFacetGuidance({ flagType: 'action' });
  });
  _assertNotNull(rAuth && rAuth.error, 'unregistered caller rejected');
  _assertContains(rAuth.error, 'Not authorized', 'auth precedes the flag gate');

  // Flag off (the shipped default) → { none, reason: disabled } — and never
  // an exception, matching the drawer's best-effort posture.
  _withFeatureFlags_({ kbAiGuidance: false }, function () {
    const r = _asUser(_TEST_INDIA_EMAIL, function () {
      return kbGetFacetGuidance({ flagType: 'action', tags: ['anything'] });
    });
    _assertEq(r.none, true, 'flag-off returns none, not an error');
    _assertEq(r.reason, 'disabled');
  });

  // Flag on but no meaningful facets → none/no-facets (dept alone is too
  // thin); novel facet values are dropped by the whitelist, so a payload of
  // pure free text degrades to the same no-facets none — nothing proceeds
  // toward retrieval or the vendor.
  _withFeatureFlags_({ kbAiGuidance: true }, function () {
    const r = _asUser(_TEST_INDIA_EMAIL, function () {
      return kbGetFacetGuidance({ department: 'NotARealDept', updateType: 'PATIENT JOHN DOE TRX-9', flagType: 'banana', tags: ['brand-new-tag'] });
    });
    _assertEq(r.none, true, 'whitelist drops every novel value → no-facets none');
    _assertEq(r.reason, 'no-facets');
  });

  // saveKbAiSettings validation (as manager): cap range + model whitelist.
  // F66(a) (Cycle 28): each payload must be REFUSED — a validation that let one
  // through would write the operator's cap or model, so both are stashed.
  _stashProp_('KB_AI_DAILY_CAP'); _stashProp_('KB_AI_MODEL');
  try {
    _asUser(_TEST_MGR_EMAIL, function () {
      const bad1 = saveKbAiSettings({ dailyCap: 'lots', model: 'claude-haiku-4-5' });
      _assertEq(bad1.success, false, 'non-numeric cap rejected');
      const bad2 = saveKbAiSettings({ dailyCap: 500, model: 'claude-haiku-4-5' });
      _assertEq(bad2.success, false, 'cap above 100 rejected');
      const bad3 = saveKbAiSettings({ dailyCap: 3, model: 'gpt-totally-unknown' });
      _assertEq(bad3.success, false, 'unknown model rejected');
      _assertContains(bad3.error, 'Unknown model');
    });
  } finally { _unstashProp_('KB_AI_DAILY_CAP'); _unstashProp_('KB_AI_MODEL'); }
  // NOTE: the success path writes Script Properties KB_AI_DAILY_CAP /
  // KB_AI_MODEL — exercised manually (S66) to avoid mutating operator
  // settings from a test run.
}

// ── Training & Employee Docs — T1 lifecycle (spec: docs/training-employee-docs-spec.md) ──
// Assign → rep sees pending → complete → done; RE-ASSIGN resets to pending
// (the §3a re-certification rule); revoke removes it from the checklist.
// Fixture: a throwaway KB article (created/deleted via the manager-gated KB
// endpoints); training rows referencing it are deleted in the finally.
function _cleanupTrainingRowsForItem_(itemId) {
  [TRAIN_ASSIGN_TAB, TRAIN_COMPLETE_TAB, TRAIN_ATTEMPT_TAB].forEach(function (tabName) {
    try {
      const sheet = getKbSS_().getSheetByName(tabName);
      if (!sheet) return;
      const last = sheet.getLastRow();
      if (last < 2) return;
      const idCol = tabName === TRAIN_ASSIGN_TAB ? TA.ITEM_ID
        : tabName === TRAIN_ATTEMPT_TAB ? TQA.QUIZ_ID : TCMP.ITEM_ID;
      const data = sheet.getRange(2, 1, last - 1, idCol + 1).getValues();
      for (let i = data.length - 1; i >= 0; i--) {
        if (String(data[i][idCol]).trim() === itemId) sheet.deleteRow(i + 2);
      }
    } catch (e) { Logger.log('training cleanup (' + tabName + ') failed: ' + e.message); }
  });
}

function test_training_assignCompleteFlow() {
  _assertSuiteCaller_();
  // M-9 (cycle 10): the fixture KB article + the TrainingAssignments/
  // TrainingCompletions rows land in the KB FIXTURE, not the live store.
  return _withTestKb_(function () { _test_training_assignCompleteFlow_(); });
}
function _test_training_assignCompleteFlow_() {
  let kbId = null;
  try {
    // Fixture KB article (manager-gated create — also exercises the content link).
    const saved = _asUser(_TEST_MGR_EMAIL, function () {
      return kbSaveItem({ title: 'TEST_TRAINING_ITEM', type: 'article', body: 'training fixture body', department: 'TEST' });
    });
    _assertTrue(saved && saved.success, 'fixture KB article created');
    kbId = saved.id;

    // Assign to the India test rep with a future due date.
    const due = fmtDate_(new Date(Date.now() + 7 * 86400000));
    const asg = _asUser(_TEST_MGR_EMAIL, function () {
      return saveTrainingAssignment({ itemId: kbId, empIds: [_TEST_INDIA_ID], dueDate: due });
    });
    _assertTrue(asg && asg.success, 'assignment saved');
    _assertEq(asg.assigned, 1, 'one employee assigned');

    // Unknown item / empty targets are rejected.
    const badItem = _asUser(_TEST_MGR_EMAIL, function () {
      return saveTrainingAssignment({ itemId: 'no-such-item', empIds: [_TEST_INDIA_ID] });
    });
    _assertFailure(badItem, 'no longer exists', 'unknown KB item rejected');
    const badEmps = _asUser(_TEST_MGR_EMAIL, function () {
      return saveTrainingAssignment({ itemId: kbId, empIds: ['NOT_A_ROSTER_ID'] });
    });
    _assertFailure(badEmps, 'at least one employee', 'invalid roster ids rejected');

    // Rep checklist: pending, with the due date.
    let mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyTraining(); });
    let item = (mine.items || []).filter(function (i) { return i.itemId === kbId; })[0];
    _assertNotNull(item, 'rep sees the assigned item');
    _assertEq(item.status, 'pending', 'starts pending');
    _assertEq(item.dueDate, due, 'due date round-trips');

    // A rep can't complete an item that isn't assigned to them.
    const notMine = _asUser(_TEST_PH_EMAIL, function () { return markTrainingComplete(kbId); });
    _assertFailure(notMine, 'not assigned', 'completion requires a live assignment (caller-scoped)');

    // Complete it (1.1s later — completedAt must be strictly after assignedAt
    // at the tabs' second resolution).
    Utilities.sleep(1100);
    const done = _asUser(_TEST_INDIA_EMAIL, function () { return markTrainingComplete(kbId); });
    _assertTrue(done && done.success, 'marked complete');
    const again = _asUser(_TEST_INDIA_EMAIL, function () { return markTrainingComplete(kbId); });
    _assertTrue(again && again.success && again.alreadyComplete, 'second complete is idempotent');

    mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyTraining(); });
    item = (mine.items || []).filter(function (i) { return i.itemId === kbId; })[0];
    _assertEq(item && item.status, 'done', 'checklist shows done');

    // Manager dashboard reflects it.
    const dash = _asUser(_TEST_MGR_EMAIL, function () { return getTrainingDashboard(); });
    const dItem = (dash.items || []).filter(function (i) { return i.itemId === kbId; })[0];
    _assertNotNull(dItem, 'dashboard lists the item');
    _assertTrue(dItem.done >= 1, 'dashboard counts the completion');

    // RE-ASSIGN resets: a newer assignedAt requires a fresh completion (§3a).
    Utilities.sleep(1100);
    const re = _asUser(_TEST_MGR_EMAIL, function () {
      return saveTrainingAssignment({ itemId: kbId, empIds: [_TEST_INDIA_ID], dueDate: '' });
    });
    _assertTrue(re && re.success, 're-assigned');
    mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyTraining(); });
    item = (mine.items || []).filter(function (i) { return i.itemId === kbId; })[0];
    _assertEq(item && item.status, 'pending', 're-assignment resets completion');

    // Revoke every active row for the item → gone from the checklist.
    const dash2 = _asUser(_TEST_MGR_EMAIL, function () { return getTrainingDashboard(); });
    (dash2.assignments || []).filter(function (a) { return a.itemId === kbId; }).forEach(function (a) {
      const rv = _asUser(_TEST_MGR_EMAIL, function () { return revokeTrainingAssignment(a.assignId); });
      _assertTrue(rv && rv.success, 'revoked ' + a.assignId);
    });
    mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyTraining(); });
    item = (mine.items || []).filter(function (i) { return i.itemId === kbId; })[0];
    _assertTrue(!item, 'revoked item leaves the checklist');
  } finally {
    if (kbId) {
      _cleanupTrainingRowsForItem_(kbId);
      _asUser(_TEST_MGR_EMAIL, function () { return kbDeleteItem(kbId); });
    }
  }
}

// T2 — quiz lifecycle: author → assign → stripped fetch → fail → pass →
// completion + attempt counts; the answer key never reaches a rep response.
// Cycle-11 M-3 — runs against the KB FIXTURE now (_withTestKb_): the quiz
// author/take/grade flow previously wrote TEST_TRAINING_QUIZ to the LIVE
// Quizzes tab, where a timeout-killed run (finally skipped) orphaned it into
// the real manager quiz list. cleanupTestData also gained a Quizzes sweep.
function test_training_quizFlow() { _assertSuiteCaller_(); _withTestKb_(_trainingQuizFlowBody_); }
function _trainingQuizFlowBody_() {
  let quizId = null;
  try {
    // Author (manager). passPct 100 → both questions must be right to pass.
    const def = { title: 'TEST_TRAINING_QUIZ', passPct: 100, questions: [
      { q: 'Pick B', options: ['A', 'B'], correct: 1 },
      { q: 'Pick X', options: ['X', 'Y', 'Z'], correct: 0 },
    ] };
    const saved = _asUser(_TEST_MGR_EMAIL, function () { return saveQuiz(def); });
    _assertTrue(saved && saved.success, 'quiz saved');
    quizId = saved.quizId;

    // Invalid defs rejected by the pure validator.
    const bad = _asUser(_TEST_MGR_EMAIL, function () {
      return saveQuiz({ title: 'x', passPct: 80, questions: [{ q: 'q', options: ['only-one'], correct: 0 }] });
    });
    _assertFailure(bad, 'options', 'one-option question rejected');

    // Assign the quiz to the India rep.
    const asg = _asUser(_TEST_MGR_EMAIL, function () {
      return saveTrainingAssignment({ itemType: 'quiz', itemId: quizId, empIds: [_TEST_INDIA_ID], dueDate: '' });
    });
    _assertTrue(asg && asg.success, 'quiz assigned');

    // Unassigned rep can't fetch or submit.
    const phGet = _asUser(_TEST_PH_EMAIL, function () { return getQuiz(quizId); });
    _assertNotNull(phGet && phGet.error, 'unassigned rep cannot fetch the quiz');
    const phSub = _asUser(_TEST_PH_EMAIL, function () { return submitQuizAttempt(quizId, [1, 0]); });
    _assertFailure(phSub, 'not assigned', 'unassigned rep cannot submit an attempt');

    // Assigned rep fetch: stripped — the serialized response NEVER carries
    // the answer key (INV: keys never leave the server).
    const got = _asUser(_TEST_INDIA_EMAIL, function () { return getQuiz(quizId); });
    _assertTrue(!got.error, 'assigned rep can fetch the quiz');
    _assertEq(got.questions.length, 2, 'questions present');
    _assertTrue(JSON.stringify(got).indexOf('correct') < 0, 'no correct key anywhere in the rep payload');

    // markTrainingComplete must NOT work on a quiz item.
    const mc = _asUser(_TEST_INDIA_EMAIL, function () { return markTrainingComplete(quizId); });
    _assertFailure(mc, 'quiz', 'quiz items complete only via a passing attempt');

    // Fail (one wrong), strictly after assignedAt at second resolution.
    Utilities.sleep(1100);
    const fail = _asUser(_TEST_INDIA_EMAIL, function () { return submitQuizAttempt(quizId, [1, 2]); });
    _assertTrue(fail && fail.success, 'failing attempt accepted');
    _assertEq(fail.passed, false, '50% < 100% does not pass');
    _assertEq(fail.scorePct, 50, 'score graded server-side');
    _assertEq(fail.attempt, 1, 'attempt counter = 1');
    _assertTrue(JSON.stringify(fail).indexOf('correct') < 0, 'graded response carries no answer key');
    // TRN-1 (cycle 23 Batch 11): a fail shows WHICH questions were wrong — never the option — and the retry limit.
    _assertEq(JSON.stringify(fail.perQuestion), JSON.stringify([true, false]), 'TRN-1: a FAILED attempt marks the wrong question (S10 withheld it; the retry limit now closes the elimination key)');
    _assertEq(fail.attemptsLeft, TRAIN_QUIZ_MAX_ATTEMPTS - 1, 'TRN-1: the attempts left before a wait');
    _assertEq(fail.locked, false, 'TRN-1: one fail does not lock');

    let mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyTraining(); });
    let item = (mine.items || []).filter(function (i) { return i.itemId === quizId; })[0];
    _assertNotNull(item, 'quiz item on the checklist');
    _assertEq(item.status, 'pending', 'still pending after a fail');
    _assertEq(item.quiz.attempts, 1, 'checklist shows the attempt count');

    // Pass.
    const pass = _asUser(_TEST_INDIA_EMAIL, function () { return submitQuizAttempt(quizId, [1, 0]); });
    _assertTrue(pass && pass.success && pass.passed, 'passing attempt');
    _assertEq(pass.attempt, 2, 'attempt counter = 2');
    _assertTrue(Array.isArray(pass.perQuestion) && pass.perQuestion.length === 2, 'a PASSING attempt shows which questions were right');
    mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyTraining(); });
    item = (mine.items || []).filter(function (i) { return i.itemId === quizId; })[0];
    _assertEq(item && item.status, 'done', 'pass completes the item');

    // A second pass appends an attempt but NOT a second completion row.
    const pass2 = _asUser(_TEST_INDIA_EMAIL, function () { return submitQuizAttempt(quizId, [1, 0]); });
    _assertTrue(pass2 && pass2.success && pass2.passed, 'retake after pass allowed');
    const compSheet = getKbSS_().getSheetByName(TRAIN_COMPLETE_TAB);
    let compCount = 0;
    if (compSheet && compSheet.getLastRow() >= 2) {
      compSheet.getRange(2, 1, compSheet.getLastRow() - 1, TRAIN_COMPLETE_HEADERS.length).getValues()
        .forEach(function (r) { if (String(r[TCMP.ITEM_ID]).trim() === quizId) compCount++; });
    }
    _assertEq(compCount, 1, 'exactly one completion row per assignment round');

    // Dashboard: quiz item present with done + attempts surfaced.
    const dash = _asUser(_TEST_MGR_EMAIL, function () { return getTrainingDashboard(); });
    const dItem = (dash.items || []).filter(function (i) { return i.itemId === quizId; })[0];
    _assertNotNull(dItem, 'dashboard lists the quiz');
    _assertTrue(dItem.done >= 1, 'dashboard counts the pass');
    const dRep = (dash.reps || []).filter(function (r) { return r.id === _TEST_INDIA_ID; })[0];
    _assertNotNull(dRep, 'rep row present');
    _assertEq(dRep.attempts['quiz:' + quizId], 3, 'dashboard shows the attempt count');
  } finally {
    if (quizId) {
      _cleanupTrainingRowsForItem_(quizId);
      _asUser(_TEST_MGR_EMAIL, function () { return deleteQuiz(quizId); });
    }
  }
}

// T3 — Employee Docs fixture + lifecycle.
function _withTestHrDocs_(fn) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('TEST_HRDOCS_SS_ID');
  let ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    // M-9/T-9 (cycle 10): route through the factory so the fixture's tz AND
    // locale match a production HR store (CONFIG.TIMEZONE) — a bare create
    // inherits the script tz + deployer locale, so the fixture's coercion
    // behavior (IssuedAt/SignedAt/CreatedAt cells) could mask or fake
    // failures a real store would show (the cycle-9 L-36 CN-fixture lesson).
    ss = createPinnedSpreadsheet_('TEST_HRDOCS_Fixture');
    props.setProperty('TEST_HRDOCS_SS_ID', ss.getId());
  }
  _TEST_OVERRIDE_HRDOCS_SS_ID = ss.getId();
  try { return fn(); }
  finally { _TEST_OVERRIDE_HRDOCS_SS_ID = null; }
}

/** The FORMS (PHI) fixture — the `_withTestHrDocs_` shape, for the store that
 *  holds FormTokens / FormSubmissions / ScheduledCalls.
 *
 *  WHY IT EXISTS (2026-09-16). `_TEST_OVERRIDE_FORMS_SS_ID` was READ by
 *  `getFormsSS_` and assigned by nothing, so the branch could not fire and
 *  every forms integration test wrote token + submission rows to the LIVE
 *  store — which, when `FORMS_SS_ID` is unset, IS the ADP/payroll spreadsheet
 *  (the back-compat fallback). `cleanupTestData` grew a hard-kill backstop
 *  sweeping rows by the reserved `@example.invalid` domain precisely because
 *  those rows had no other way home: a run killed by the 6-minute ceiling
 *  skips `finally`, and FormTokens/FormSubmissions carry no TEST_-prefixed
 *  column for the standard sweep to key on. Redirecting the store removes the
 *  class rather than cleaning up after it; the backstop stays as belt and
 *  braces for the rows earlier runs already left behind.
 *
 *  Tabs provision on first touch (getOrCreateFormTokensSheet_ et al), so a
 *  fresh fixture needs no seeding. Routed through `createPinnedSpreadsheet_`
 *  so tz AND locale match a production store — a bare create inherits the
 *  script tz + deployer locale, and CreatedAt/ExpiresAt are exactly the
 *  ISO-T cells g13 coerces differently under a drifted locale. */
function _withTestForms_(fn) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('TEST_FORMS_SS_ID');
  let ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = createPinnedSpreadsheet_('TEST_FORMS_Fixture');
    props.setProperty('TEST_FORMS_SS_ID', ss.getId());
  }
  _TEST_OVERRIDE_FORMS_SS_ID = ss.getId();
  try { return fn(); }
  finally { _TEST_OVERRIDE_FORMS_SS_ID = null; }
}

/** The QA fixture — same shape, for QaRecordings / QaComments / QaScorecards /
 *  QaExemptions.
 *
 *  `_TEST_OVERRIDE_QA_SS_ID` was likewise read by `getQaSS_` and assigned by
 *  nothing. That branch was harmless ONLY because every QA test in this suite
 *  was a gate test asserting a refusal, so the store was never reached — which
 *  is its own gap: the QA module had no integration coverage at all, and the
 *  next person to write some would have written it against the live store
 *  while `getQaSS_` read as though isolation existed.
 *  `qa_reviewFlowOnFixture` drives this, so the fixture is exercised rather
 *  than merely declared. QA holds no CacheService state (unlike the KB tree
 *  cache), so there is nothing to invalidate on entry or exit. */
/** Seeds the OopPricing + LocationAcceptance tabs in the KB TEST twin and runs
 *  `fn` against them.
 *
 *  It rides `_withTestKb_` rather than owning a store: since 2026-09-16 both
 *  tabs LIVE in the KB spreadsheet (the InsurancePayors pattern), so a separate
 *  `_TEST_OVERRIDE_OOP_SS_ID` would have been a second override branch pointing
 *  at a store that no longer exists — g119's shape exactly, one week after
 *  g119 was written.
 *
 *  It SEEDS both tabs, unlike the store fixtures it replaced: the readers
 *  discover their columns BY HEADER, so an empty tab exercises the
 *  not-set-up path rather than the reader. The header rows here are the SHAPE
 *  the readers claim to handle — if the operator's real tabs ever stop matching
 *  them, that is a finding for getOopPricingDiagnostics, not a reason to loosen
 *  this. */
function _withTestOop_(fn) {
  return _withTestKb_(function () {
    const ss = getKbSS_();
    const seed = function (tab, values) {
      let sh = ss.getSheetByName(tab);
      if (!sh) sh = ss.insertSheet(tab);
      sh.clear();
      sh.getRange(1, 1, values.length, values[0].length).setValues(values);
      return sh;
    };
    // MIRRORS THE OPERATOR'S REAL HEADER ROW (supplied 2026-09-16): the code in
    // column A, the item in column C, and FOUR price-role columns. The fixture
    // used to be `Item` in column A, which is exactly the shape that let the
    // column-A name assumption survive — a fixture that agrees with the
    // assumption cannot test it.
    seed(OOP_PRICING_TAB, [
      ['HCPCS', 'Category', 'Item', 'Image', 'OOP Price – pick-up', 'Shipping',
       'W/ Shipping Cost', 'W/ Tech Delivery Cost',
       'Area Eligibility', 'Comments', 'EffectiveDate'],
      ['TEST_K0800', 'POV/Scooter', 'TEST_OOP Widget', '', '$129.00', '$20.00',
       '$149.00', '$179.00', 'AZ NV', 'sample row', '2026-09-01'],
      ['TEST_K0801', 'POV/Scooter', 'TEST_OOP Gadget', '', '$45.50', '',
       '', '', 'US', '', '2026-09-01'],
    ]);
    seed(LOCATION_ACCEPTANCE_TAB, [
      ['Type', 'Name', 'Address', 'State', 'Accepts', 'Notes'],
      ['warehouse', 'TEST_OOP Dallas', '1234 Test St, Dallas, TX 75201', 'TX', '', ''],
      ['city', 'TEST_OOP Cityville', '', 'TX', 'POV, scooter', 'seeded'],
      // A warehouse row with no address: its NAME would be vocabulary the
      // radius grammar could match and then never measure, so the reader drops
      // it and reports it instead.
      ['warehouse', 'TEST_OOP Addressless', '', '', '', ''],
    ]);
    return fn();
  });
}
// ── OOP pricing + area eligibility (operator 2026-09-16) ───────────────────
// Every one of these runs against the REAL Sheets runtime through
// _withTestOop_, because that is the half the Node harness cannot see: it pins
// the pure parsers exactly, and stubs the sheet. A header the reader fails to
// recognise, a currency cell handed back as a float, a display value that is
// not the string the pure pin assumed — all of those live here.

function test_oop_search_findsSeededItemAtSheetPrice() {
  _assertSuiteCaller_();
  _withTestOop_(function () {
    const res = searchOopPricing('TEST_OOP Widget');
    _assertTrue(!res.error, 'lookup errored: ' + res.error);
    _assertTrue(res.matches.length >= 1, 'the seeded widget was not found');
    const m = res.matches[0];
    _assertEq(m.name, 'TEST_OOP Widget', 'item name');
    // THE getDisplayValues CONTRACT. A currency cell read as a raw value comes
    // back 129 (or 129.0), and the rep quotes a different number from the one
    // the operator is looking at. This assertion is the whole reason the reader
    // uses getDisplayValues, and only a real sheet can make it.
    _assertEq(m.price, '$129.00', 'the price must read EXACTLY as the sheet displays it');
    _assertEq(m.code, 'TEST_K0800', 'the HCPCS column resolved by header');
    _assertEq(m.eligibility, 'AZ NV', 'the Area Eligibility column resolved by header');
    _assertEq(m.effective, '2026-09-01', 'the EffectiveDate column resolved by header');
    // FOUR price columns, labelled and in sheet order — the operator's shape.
    // THREE price columns, labelled and in sheet order (the operator dropped a
    // fourth, `Pick-Up Cost`, on 2026-09-17: it was always equal to OOP Price,
    // and two columns that MUST stay equal is an invariant the spreadsheet
    // cannot enforce — a divergence would offer the rep two different correct
    // prices for one item, either of which becomes a commitment).
    _assertEq(m.prices.length, 3, 'every price-role column is kept');
    _assertEq(m.prices[1].label, 'W/ Shipping Cost', 'labelled by header');
    _assertEq(m.prices[1].value, '$149.00', 'and read as the sheet displays it');
    // An unrecognised column rides along VERBATIM rather than being dropped.
    const notes = m.details.filter(function (d) { return d.label === 'Comments'; });
    _assertEq(notes.length, 1, 'the unrecognised Comments column rode along');
    _assertEq(notes[0].value, 'sample row', 'verbatim');

    // THE DEFECT THIS FIXTURE NOW CATCHES: searching by ITEM NAME must work,
    // against a sheet whose column A is a billing code.
    const byName = searchOopPricing('Drive'.length ? 'TEST_OOP Widget' : '');
    _assertTrue(byName.matches.length >= 1, 'an item-name search finds the row');
    _assertEq(byName.matches[0].name, 'TEST_OOP Widget', 'by NAME, not by column A');
    // …and searching by the CODE must work too, because a rep may have either.
    const byCode = searchOopPricing('TEST_K0800');
    _assertTrue(byCode.matches.length >= 1, 'a code search finds the same row');
    _assertEq(byCode.matches[0].name, 'TEST_OOP Widget');

    const none = searchOopPricing('nothing_like_this_exists');
    _assertTrue(none.notFound === true, 'a no-match says notFound rather than returning a near miss');
    _assertEq(none.matches.length, 0, 'and no rows');
  });
}

function test_oop_pricingTab_isNAMEDnotTheFirstSheet() {
  _assertSuiteCaller_();
  // The move into the KB store (2026-09-16) is exactly where "the first sheet"
  // would have failed SILENTLY: the KB tab is sheet 0, and because columns are
  // discovered by header the old reader would have matched no `price` and
  // rendered every row blank rather than throwing. Assert the reader finds the
  // pricing tab wherever it sits, and says what to create when it does not.
  _withTestOop_(function () {
    const ss = getKbSS_();
    const sheets = ss.getSheets();
    const firstName = sheets[0].getName();
    const res = searchOopPricing('TEST_OOP Widget');
    _assertTrue(!res.error, 'the named tab resolved: ' + res.error);
    _assertEq(res.matches[0].price, '$129.00', 'from the pricing tab, whatever sheet 0 is (' + firstName + ')');

    // And with the tab renamed away, the error NAMES the tab to create rather
    // than falling through to some other sheet.
    const sh = ss.getSheetByName(OOP_PRICING_TAB);
    sh.setName('TEST_OOP_moved_aside');
    try {
      const gone = searchOopPricing('TEST_OOP Widget');
      _assertTrue(!!gone.error, 'a missing pricing tab is an ERROR, not an empty result');
      _assertContains(gone.error, OOP_PRICING_TAB, 'and it names the tab to create');
    } finally { sh.setName(OOP_PRICING_TAB); }
  });
}

function test_oop_locationAcceptance_readsBothRowKinds() {
  _assertSuiteCaller_();
  _withTestOop_(function () {
    const loc = getLocationAcceptance_();
    _assertEq(loc.error, '', 'the seeded tab read cleanly: ' + loc.error);

    // WAREHOUSE rows become the radius vocabulary, keyed by the NAME the
    // operator writes in the pricing sheet.
    _assertEq(loc.warehouses['TEST_OOP Dallas'], '1234 Test St, Dallas, TX 75201',
      'the warehouse address is what gets geocoded');
    // A warehouse row with NO address is dropped and REPORTED, never registered:
    // its name would be vocabulary the grammar matches and then cannot measure,
    // turning an honest UNKNOWN into an unmeasurable radius.
    _assertTrue(loc.warehouses['TEST_OOP Addressless'] === undefined,
      'an addressless warehouse is not in the registry');
    _assertTrue(loc.noAddress.indexOf('TEST_OOP Addressless') >= 0,
      'and it is reported by name');

    // CITY rows carry what can be delivered there.
    const city = loc.cities.filter(function (c) { return c.name === 'TEST_OOP Cityville'; })[0];
    _assertNotNull(city, 'the city row parsed');
    _assertEq(city.state, 'TX', 'state upper-cased');
    _assertEq(city.accepts, 'POV, scooter', 'the accepted items ride along verbatim');

    // The city match is INFORMATION — pinned here as a shape, exercised for
    // real by the Node pin. A state mismatch must not match (there is a
    // Springfield in most of them).
    _assertEq(locCityMatches_(loc.cities, 'TEST_OOP Cityville', 'TX').length, 1, 'matches in state');
    _assertEq(locCityMatches_(loc.cities, 'TEST_OOP Cityville', 'CA').length, 0, 'not out of state');
    _assertEq(locCityMatches_(loc.cities, '', 'TX').length, 0, 'an undetermined city matches NOTHING');
  });
}

function test_oop_verifyQuotes_currentStaleAndDeleted() {
  _assertSuiteCaller_();
  _withTestOop_(function () {
    const line = oopQuoteLine_('TEST_OOP Widget', '$129.00', '');
    _assertTrue(!!line, 'the canonical line was built');

    // CURRENT — the line the picker would have inserted still matches the sheet.
    const ok = oopVerifyQuotes_([{ name: 'TEST_OOP Widget', price: '$129.00', effective: '2026-09-01' }],
      'Hello\n' + line + '\nthanks');
    _assertTrue(!ok.error, 'a current quote must verify: ' + ok.error);
    _assertEq(ok.quoted.length, 1, 'one verified quote');
    _assertEq(ok.quoted[0].price, '$129.00', 'audited at the sheet price');

    // STALE — the price moved between the lookup and the send. This is the
    // failure the whole live-read design exists to catch.
    const stale = oopVerifyQuotes_([{ name: 'TEST_OOP Widget', price: '$99.00', effective: '2026-09-01' }],
      oopQuoteLine_('TEST_OOP Widget', '$99.00', ''));
    _assertTrue(!!stale.error, 'a superseded price must refuse the send');
    _assertContains(stale.error, '$129.00', 'and name the CURRENT price');

    // GONE — the item is not in the sheet at all.
    const gone = oopVerifyQuotes_([{ name: 'nothing_like_this_exists', price: '$1', effective: '' }], 'x');
    _assertTrue(!!gone.error, 'a vanished item must refuse');

    // DELETED — the rep inserted a line and thought better of it. Not an error;
    // nothing was quoted, so nothing is audited.
    const del = oopVerifyQuotes_([{ name: 'TEST_OOP Widget', price: '$129.00', effective: '2026-09-01' }],
      'I decided not to quote anything');
    _assertTrue(!del.error, 'a deleted line must not block the send: ' + del.error);
    _assertEq(del.quoted.length, 0, 'and nothing is audited');
  });
}

function test_oop_diagnostics_reportsRolesAndEligibilityGrouping() {
  _assertSuiteCaller_();
  _withTestOop_(function () {
    const d = getOopPricingDiagnostics();
    _assertTrue(!d.error, 'diagnostics errored: ' + d.error);
    _assertEq(d.tab, OOP_PRICING_TAB, 'it names the tab it read');
    _assertEq(d.missing.length, 0, 'the seeded header has all three roles; missing: ' + d.missing.join(','));
    const roleOf = {};
    d.cols.forEach(function (c) { roleOf[c.header] = c.role; });
    // The operator renamed this 2026-09-17 so the label self-documents in the
    // quote line; the EN DASH is part of the header and must survive the stem
    // match, the payload round trip and the by-label lookup.
    _assertEq(roleOf['OOP Price – pick-up'], 'price', 'the renamed base-price column resolved');
    _assertEq(roleOf['HCPCS'], 'code', 'HCPCS resolved');
    _assertEq(roleOf['Item'], 'name (the searched column)', 'and the NAME column is NAMED');
    _assertEq(roleOf['Area Eligibility'], 'eligibility', 'Area Eligibility resolved');
    _assertEq(roleOf['EffectiveDate'], 'effective', 'EffectiveDate resolved');

    // The eligibility GROUPING is what makes the grammar visible to the
    // operator. The fixture seeds one states row (AZ NV) and one open row (US).
    _assertEq(d.eligibility.states, 1, 'one states row');
    _assertEq(d.eligibility.open, 1, 'one open row');
    _assertEq(d.eligibility.unknownCount, 0, 'nothing unreadable in the fixture');

    // BOTH tabs are reported in one breath — an operator who spelled a
    // warehouse differently in the two tabs sees it here, not from a rep.
    _assertEq(d.locationTab, LOCATION_ACCEPTANCE_TAB, 'the delivery-reach tab is named too');
    _assertEq(d.locationError, '', 'and read cleanly');
    _assertTrue(d.warehouses.length >= 1, 'the warehouse registry is reported');
    _assertTrue(!!d.warehouses[0].name && !!d.warehouses[0].address, 'with names AND addresses');
    _assertTrue(d.cities >= 1, 'and the city rows are counted');
    _assertTrue(d.locNoAddress.indexOf('TEST_OOP Addressless') >= 0,
      'an addressless warehouse row is a FINDING here, not a silent drop');
  });
}

function test_oop_eligibility_boundsTheAddressBeforeAnyRead() {
  _assertSuiteCaller_();
  // The bound has to come FIRST: a geocode is a paid-for round trip and a sheet
  // read is not free either, and neither is worth spending on a two-character
  // address. Asserted without the fixture deliberately — if the bound were
  // checked after the store read, this would surface as a not-set-up error
  // rather than the validation message.
  const short = checkOopEligibility('ab', '');
  _assertTrue(!!short.error, 'a two-character address must be refused');
  _assertContains(short.error, 'ZIP', 'with the validation message, not a store error: ' + short.error);
  const long = checkOopEligibility(new Array(KB_MAP_QUERY_MAX + 20).join('x'), '');
  _assertTrue(!!long.error && long.error.indexOf('ZIP') >= 0, 'and an oversized one likewise');
}

function _withTestQa_(fn) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('TEST_QA_SS_ID');
  let ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = createPinnedSpreadsheet_('TEST_QA_Fixture');
    props.setProperty('TEST_QA_SS_ID', ss.getId());
  }
  _TEST_OVERRIDE_QA_SS_ID = ss.getId();
  try { return fn(); }
  finally { _TEST_OVERRIDE_QA_SS_ID = null; }
}

function _cleanupEmpDocRows_(docId) {
  [[EMPDOC_TAB, ED.DOC_ID], [EMPDOC_SIG_TAB, EDS.DOC_ID]].forEach(function (pair) {
    try {
      const sheet = getHrDocsSS_().getSheetByName(pair[0]);
      if (!sheet || sheet.getLastRow() < 2) return;
      const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, pair[1] + 1).getValues();
      for (let i = data.length - 1; i >= 0; i--) {
        if (String(data[i][pair[1]]).trim() === docId) sheet.deleteRow(i + 2);
      }
    } catch (e) { Logger.log('empdocs cleanup (' + pair[0] + ') failed: ' + e.message); }
  });
}

// Issue → scoped reads → sign (owner-only, integrity-gated) → verify →
// tamper-detect → void. The §9.3 fail-closed team-scoping rule is asserted
// directly against empDocCanManagerSee_ (the test roster has no second
// manager to impersonate).
function test_empdocs_issueSignVerifyFlow() {
  _assertSuiteCaller_();
  _withTestHrDocs_(function () {
    let docId = null;
    try {
      // Invalid type rejected before any write.
      const badType = _asUser(_TEST_MGR_EMAIL, function () {
        return issueDoc({ empId: _TEST_INDIA_ID, docType: 'memo', title: 'T', bodyMd: 'b' });
      });
      _assertFailure(badType, 'Invalid document type', 'docType whitelist enforced');

      const due = fmtDate_(new Date(Date.now() + 7 * 86400000));
      const issued = _asUser(_TEST_MGR_EMAIL, function () {
        return issueDoc({ empId: _TEST_INDIA_ID, docType: 'policy', title: 'TEST_EMPDOC Policy', bodyMd: '# Policy\n\nRead this.', dueAt: due, requiresSignature: true });
      });
      _assertTrue(issued && issued.success, 'doc issued');
      docId = issued.docId;

      // Owner metadata list — no body in the payload.
      const mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyDocs(); });
      const meta = (mine.docs || []).filter(function (d) { return d.docId === docId; })[0];
      _assertNotNull(meta, 'owner sees the doc');
      _assertTrue(JSON.stringify(mine).indexOf('bodyMd') < 0, 'list payload is metadata-only');

      // Cross-rep read rejected; cross-rep sign rejected.
      const phRead = _asUser(_TEST_PH_EMAIL, function () { return getMyDoc(docId); });
      _assertNotNull(phRead && phRead.error, 'another rep cannot read the doc');
      const phSign = _asUser(_TEST_PH_EMAIL, function () { return acknowledgeDoc(docId, 'data:image/png;base64,AAAA'); });
      _assertNotNull(phSign && phSign.error, 'another rep cannot sign the doc');

      // §9.3 fail-closed: a manager who is neither issuer nor the roster
      // ManagerEmail sees NOTHING (column M is blank for the test rep).
      const stranger = { isManager: true, email: 'some-other-manager@example.invalid' };
      const doc = findEmpDocRow_(docId).doc;
      _assertEq(empDocCanManagerSee_(stranger, doc), false, 'non-issuer/non-listed manager is denied (fail-closed)');
      _assertEq(empDocCanManagerSee_({ isManager: true, email: doc.issuedBy }, doc), true, 'issuer is allowed');

      // Owner full read carries the body + ack text.
      const full = _asUser(_TEST_INDIA_EMAIL, function () { return getMyDoc(docId); });
      _assertTrue(!full.error && full.bodyMd.indexOf('Policy') >= 0, 'owner reads the frozen body');
      _assertNotNull(full.ackText, 'ack text present while unsigned');

      // Bad signature payload rejected; a drawn PNG accepted. Cycle 26 F44: the
      // signature must be a whole drawn PNG (empDocDrawnPng_) — the prefix
      // alone, and a PNG too small to hold a drawing (the 1x1 this test used
      // to sign with), are refused like any other non-signature.
      const badSig = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeDoc(docId, 'not-a-data-url'); });
      _assertFailure(badSig, 'signature', 'non-PNG payload rejected');
      const prefixOnly = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeDoc(docId, 'data:image/png;base64,'); });
      _assertFailure(prefixOnly, 'signature', 'the PNG prefix alone is not a signature');
      const onePixel = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeDoc(docId, 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='); });
      _assertFailure(onePixel, 'signature', 'a 1x1 PNG is not a drawn signature');
      const png = _TEST_SIG_PNG;
      const signed = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeDoc(docId, png); });
      _assertTrue(signed && signed.success, 'owner signs');
      const again = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeDoc(docId, png); });
      // EmpDocs v2 (INV-135) generalized the double-submit guard message to
      // "Already completed." (a doc can now complete via fields without a
      // signature; the guard fires for status 'signed' OR 'completed').
      _assertFailure(again, 'Already completed', 'double-sign rejected');

      // Verify: both hashes match.
      let v = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertTrue(v.signed === true && v.match === true && v.contentMatch === true, 'integrity verified after sign');

      // Tamper with the frozen content → contentMatch flips false.
      const found = findEmpDocRow_(docId);
      getHrDocsSS_().getSheetByName(EMPDOC_TAB).getRange(found.rowIdx, ED.TITLE + 1).setValue('TAMPERED');
      v = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertEq(v.contentMatch, false, 'content tamper detected');

      // Void: kept on record, never deleted; signature row remains.
      const voided = _asUser(_TEST_MGR_EMAIL, function () { return voidDoc(docId, 'test void'); });
      _assertTrue(voided && voided.success, 'voided');
      const mine2 = _asUser(_TEST_INDIA_EMAIL, function () { return getMyDocs(); });
      const meta2 = (mine2.docs || []).filter(function (d) { return d.docId === docId; })[0];
      _assertEq(meta2 && meta2.status, 'void', 'owner sees void status');
      const v2 = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertTrue(v2.signed === true, 'signature record survives the void');

      // Dashboard (issuer-scoped) lists it.
      const dash = _asUser(_TEST_MGR_EMAIL, function () { return getDocsDashboard(); });
      _assertNotNull((dash.docs || []).filter(function (d) { return d.docId === docId; })[0], 'dashboard lists the doc for the issuer');
    } finally {
      if (docId) _cleanupEmpDocRows_(docId);
    }
  });
}

/** Cycle-9 M-8 — a fields-only (no-signature) doc's completion now writes the
 *  same tamper-evidence artifact class as a signature: an empty-signature
 *  DocSignatures row whose hash attests the responses. Verify must confirm a
 *  clean completion and detect an out-of-band ResponsesJson rewrite. */
function test_empdocs_fieldsOnlyCompletionHash() {
  _assertSuiteCaller_();
  _withTestHrDocs_(function () {
    let docId = null;
    try {
      const issued = _asUser(_TEST_MGR_EMAIL, function () {
        return issueDoc({
          empId: _TEST_INDIA_ID, docType: 'other', title: 'TEST_EMPDOC Self-review',
          bodyMd: 'Fill in your comments.', requiresSignature: false,
          fields: [{ label: 'Comments', type: 'text', required: true }],
        });
      });
      _assertTrue(issued && issued.success, 'fields-only doc issued');
      docId = issued.docId;
      const fieldId = findEmpDocRow_(docId).doc.fields[0].id;

      const responses = {}; responses[fieldId] = 'All targets met';
      const done = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeDoc(docId, '', responses); });
      _assertTrue(done && done.success, 'owner completes the fields-only doc');

      // A completion row exists (empty signature) and verify reports a clean,
      // hash-matched COMPLETION — not a signature.
      let v = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertEq(v.completed, true,  'verify reports a completion row');
      _assertEq(v.signed,    false, 'a completion is not reported as signed');
      _assertEq(v.match,     true,  'completion hash matches');
      _assertEq(v.tampered,  false, 'clean completion is not tampered');

      // Out-of-band rewrite of the stored responses → hash mismatch → tampered.
      const found = findEmpDocRow_(docId);
      getHrDocsSS_().getSheetByName(EMPDOC_TAB).getRange(found.rowIdx, ED.RESPONSES + 1)
        .setValue(JSON.stringify({ [fieldId]: 'REWRITTEN AFTER COMPLETION' }));
      v = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertEq(v.match, false,   'responses rewrite breaks the completion hash');
      _assertEq(v.tampered, true, 'tamper flag fires on a responses rewrite');
    } finally {
      if (docId) _cleanupEmpDocRows_(docId);
    }
  });
}

/** Batch L (C13) — dual-verify hash back-compat. A doc whose stored
 *  ContentHash is the LEGACY space-delimited form (pre-NUL-delimiter change)
 *  must still verify as intact AND still be signable; genuine tamper must
 *  still be detected. */
function test_empdocs_legacyHashDualVerify() {
  _assertSuiteCaller_();
  _withTestHrDocs_(function () {
    let docId = null;
    try {
      const issued = _asUser(_TEST_MGR_EMAIL, function () {
        return issueDoc({ empId: _TEST_INDIA_ID, docType: 'policy',
          title: 'TEST_EMPDOC Legacy Hash', bodyMd: 'legacy-era body', requiresSignature: true });
      });
      _assertTrue(issued && issued.success, 'doc issued');
      docId = issued.docId;
      // Rewrite the stored ContentHash to the legacy space-delimited form —
      // simulating a doc issued before C13.
      const found = findEmpDocRow_(docId);
      const legacy = empDocContentHash_(found.doc.bodyMd, found.doc.title,
        found.doc.docType, found.doc.empId, found.doc.fieldsRaw, EMPDOC_HASH_DELIM_LEGACY);
      getHrDocsSS_().getSheetByName(EMPDOC_TAB).getRange(found.rowIdx, ED.CONTENT_HASH + 1).setValue(legacy);
      let v = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertEq(v.contentMatch, true, 'legacy space-form content hash still verifies (dual-verify)');
      _assertEq(v.tampered, false, 'legacy hash is never reported as tamper');
      // The owner can still SIGN the legacy-hashed doc (acknowledgeDoc gate).
      const png = _TEST_SIG_PNG;
      const signed = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeDoc(docId, png); });
      _assertTrue(signed && signed.success, 'legacy-hashed doc still signs (dual-verify gate)');
      v = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertTrue(v.signed === true && v.match === true && v.contentMatch === true,
        'post-sign verify green (v2 signature hash over the stored legacy content hash)');
      // Genuine tamper is still detected under dual-verify.
      getHrDocsSS_().getSheetByName(EMPDOC_TAB).getRange(found.rowIdx, ED.TITLE + 1).setValue('TAMPERED');
      v = _asUser(_TEST_MGR_EMAIL, function () { return verifyDocSignature(docId); });
      _assertEq(v.tampered, true, 'tamper still detected — dual-verify is not accept-anything');
    } finally {
      if (docId) _cleanupEmpDocRows_(docId);
    }
  });
}

/** Cycle-9 M-11 — the Coaching create→ack→void integration flow + the
 *  INV-134 fail-closed team scoping (the empDocCanManagerSee_ twin had a full
 *  flow test; coachCanManagerSee_ had ZERO coverage at any layer). */
function test_coaching_createAckVoidFlowAndScoping() {
  _assertSuiteCaller_();
  _withTestHrDocs_(function () {
    let coachId = null;
    try {
      const created = _asUser(_TEST_MGR_EMAIL, function () {
        return createCoaching({
          empId: _TEST_INDIA_ID, severity: 'minor', patientTRX: 'TEST_TRX_1',
          whatHappened: 'TEST_COACH what happened', whatShould: 'TEST_COACH what should',
        });
      });
      _assertTrue(created && created.success, 'coaching item created');
      coachId = created.coachId;
      // PR 4 / K8 (operator decision 1): a MINOR item mails nobody at create
      // — `mailed` is absent (no send was owed).
      _assertTrue(created.mailed === undefined, 'a non-critical create sends no immediate mail');

      // Owner sees it; another rep does not; another rep cannot ack it.
      const mine = _asUser(_TEST_INDIA_EMAIL, function () { return getMyCoaching(); });
      _assertNotNull((mine.items || []).filter(function (c) { return c.coachId === coachId; })[0],
        'owner sees the item in My Coaching');
      const phList = _asUser(_TEST_PH_EMAIL, function () { return getMyCoaching(); });
      _assertEq((phList.items || []).filter(function (c) { return c.coachId === coachId; }).length, 0,
        'another rep never sees it');
      const phAck = _asUser(_TEST_PH_EMAIL, function () { return acknowledgeCoaching(coachId); });
      _assertFailure(phAck, 'not found', 'another rep cannot acknowledge it');

      // INV-134 scoping on the LIVE item (unit — mirrors the empdocs test):
      // creator allowed; a manager who is neither creator nor the roster
      // column-M ManagerEmail is denied (column M is blank for the test rep).
      const item = findCoachingRow_(coachId).item;
      _assertEq(coachCanManagerSee_({ isManager: true, email: item.createdBy }, item), true,
        'creator manager is allowed');
      _assertEq(coachCanManagerSee_({ isManager: true, email: 'some-other-manager@example.invalid' }, item), false,
        'non-creator/non-listed manager is denied (fail-closed)');
      _assertEq(coachCanManagerSee_({ isManager: false, email: item.createdBy }, item), false,
        'a non-manager is denied even as creator');

      // PR 4 / K10 + K11 — follow-up + nudge, manager-gated + team-scoped
      // (the creator passes; the PH rep is refused as not-found).
      const fu = _asUser(_TEST_MGR_EMAIL, function () { return setCoachingFollowUp(coachId, '2030-01-15'); });
      _assertTrue(fu && fu.success && fu.followUpAt === '2030-01-15', 'creator sets the revisit date');
      const fuBad = _asUser(_TEST_MGR_EMAIL, function () { return setCoachingFollowUp(coachId, 'next tuesday'); });
      _assertFailure(fuBad, 'yyyy-MM-dd', 'a non-ISO date is refused by name');
      const fuRep = _asUser(_TEST_PH_EMAIL, function () { return setCoachingFollowUp(coachId, ''); });
      _assertFailure(fuRep, 'Manager access', 'a rep cannot set a follow-up');
      const nudged = _asUser(_TEST_MGR_EMAIL, function () { return nudgeCoaching(coachId); });
      _assertTrue(nudged && nudged.success, 'creator nudges an open item');
      const nudged2 = _asUser(_TEST_MGR_EMAIL, function () { return nudgeCoaching(coachId); });
      _assertFailure(nudged2, 'Already nudged today', 'a second nudge the same day is refused');
      const dash = _asUser(_TEST_MGR_EMAIL, function () { return getCoachingDashboard(); });
      const dashItem = (dash.items || []).filter(function (c) { return c.coachId === coachId; })[0];
      _assertNotNull(dashItem, 'creator sees the item on the dashboard');
      _assertEq(dashItem.followUpAt, '2030-01-15', 'the revisit date rides the dashboard item');
      _assertTrue(dashItem.nudgedToday === true, 'the nudge stamp reads as today');
      _assertTrue(typeof dash.businessDayMinutes === 'number' && dash.businessDayMinutes > 0, 'K9: the business-day length ships with the payload');

      // Owner acks WITH a reply (K2); a second ack is a friendly idempotent
      // no-op that never overwrites the reply.
      const ack = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeCoaching(coachId, 'TEST_COACH reply'); });
      _assertTrue(ack && ack.success, 'owner acknowledges');
      const ack2 = _asUser(_TEST_INDIA_EMAIL, function () { return acknowledgeCoaching(coachId, 'a different reply'); });
      _assertTrue(ack2 && ack2.success && ack2.alreadyAcknowledged === true, 'second ack is idempotent');
      const rowAck = findCoachingRow_(coachId);
      _assertEq(rowAck.item.repResponse, 'TEST_COACH reply', 'the FIRST reply persists in RepResponse; the second ack never overwrote it');
      const mineAck = _asUser(_TEST_INDIA_EMAIL, function () { return getMyCoaching(); });
      const mineItem = (mineAck.items || []).filter(function (c) { return c.coachId === coachId; })[0];
      _assertEq(mineItem && mineItem.repResponse, 'TEST_COACH reply', 'the reply renders back to the owner');

      // Creator voids; the item leaves the owner's list (void hidden).
      const voided = _asUser(_TEST_MGR_EMAIL, function () { return voidCoaching(coachId, 'TEST void reason'); });
      _assertTrue(voided && voided.success, 'creator voids');
      const mine2 = _asUser(_TEST_INDIA_EMAIL, function () { return getMyCoaching(); });
      _assertEq((mine2.items || []).filter(function (c) { return c.coachId === coachId; }).length, 0,
        'voided item hidden from the owner list');
      // M-6 (cycle 8): the void reason lives ONLY in the HR store's VoidReason
      // column — confirm it landed there (and, per INV-134, is not in the
      // content-free audit row, which carries coachId only).
      const rowAfter = findCoachingRow_(coachId);
      _assertNotNull(rowAfter, 'voided row still on record (never deleted)');
      const storedReason = String(getHrDocsSS_().getSheetByName(COACH_TAB)
        .getRange(rowAfter.rowIdx, CO.VOID_REASON + 1).getValue() || '');
      _assertEq(storedReason, 'TEST void reason', 'void reason persisted in the HR store column');
      // K6: the voided item appears in the dashboard's voided[] WITH its reason
      // (team-scoped like everything else), and never in items[].
      const dash2 = _asUser(_TEST_MGR_EMAIL, function () { return getCoachingDashboard(); });
      const voidedItem = (dash2.voided || []).filter(function (c) { return c.coachId === coachId; })[0];
      _assertNotNull(voidedItem, 'voided item listed under voided[]');
      _assertEq(voidedItem.voidReason, 'TEST void reason', 'the reason rides the voided entry');
      _assertEq((dash2.items || []).filter(function (c) { return c.coachId === coachId; }).length, 0, 'a voided item leaves items[]');
    } finally {
      if (coachId) _cleanupCoachingRows_(coachId);
    }
  });
}

// 28post Batch 9 — a Praise item can give the Positive review badge; the team
// sees it by name, a coaching item cannot give one, and voiding takes it back.
function test_coaching_praiseBadgeGivenAndTakenBack() {
  _assertSuiteCaller_();
  _withTestHrDocs_(function () {
    const ids = [];
    try {
      const make = function (sev) {
        const r = _asUser(_TEST_MGR_EMAIL, function () {
          return createCoaching({ empId: _TEST_INDIA_ID, severity: sev, whatHappened: 'TEST_COACH badge', badge: true });
        });
        _assertTrue(r && r.success, sev + ' logged');
        ids.push(r.coachId);
        return r;
      };
      const held = function () {
        const v = _asUser(_TEST_INDIA_EMAIL, function () { return getTeamBadges(); });
        _assertTrue(v && !v.error, 'the badges read');
        return v.mine.review.total;
      };
      const before = held();
      _assertTrue(make('minor').badge === undefined, 'a coaching item gives no badge');
      _assertEq(held(), before, 'and none is held');
      _assertTrue(make('praise').badge === true, 'praise gives it');
      _assertEq(held(), before + 1, 'and it is held');
      const voided = _asUser(_TEST_MGR_EMAIL, function () { return voidCoaching(ids[1], ''); });
      _assertTrue(voided && voided.success && voided.badgeTaken === true, 'voiding the praise takes it back');
      _assertEq(held(), before, 'and it is gone');
    } finally {
      ids.forEach(function (id) { _cleanupCoachingRows_(id); });
      _cleanupRowsByPrefix(getAdpSS_().getSheetByName(AWARD_TAB), 'TEST_', 0, 2);
    }
  });
}

// Design handoff PR 4 (K8, operator decision 1) — ONLY a critical item mails
// the rep immediately; a throwing send still returns success + mailed:false;
// voiding a critical item sends a retraction; the mail carries NO narrative,
// TRX or note id. Uses the _TEST_OVERRIDE_COACH_MAIL seam (no real send).
function test_coaching_criticalMailOnlyAndMailedFalse() {
  _assertSuiteCaller_();
  _withTestHrDocs_(function () {
    const sent = [];
    let throwNext = false;
    const ids = [];
    _TEST_OVERRIDE_COACH_MAIL = function (msg) { if (throwNext) { throwNext = false; throw new Error('TEST mail down'); } sent.push(msg); };
    try {
      const minor = _asUser(_TEST_MGR_EMAIL, function () {
        return createCoaching({ empId: _TEST_INDIA_ID, severity: 'minor', patientTRX: 'TEST_TRX_SECRET', whatHappened: 'TEST_NARR_SECRET', noteId: 'TEST_NOTE_SECRET' });
      });
      _assertTrue(minor && minor.success, 'minor created'); ids.push(minor.coachId);
      _assertEq(sent.length, 0, 'a minor item sends NO immediate mail');
      _assertTrue(minor.mailed === undefined, 'mailed is absent when no mail was owed');

      const crit = _asUser(_TEST_MGR_EMAIL, function () {
        return createCoaching({ empId: _TEST_INDIA_ID, severity: 'critical', patientTRX: 'TEST_TRX_SECRET', whatHappened: 'TEST_NARR_SECRET', whatShould: 'TEST_POINT_SECRET', noteId: 'TEST_NOTE_SECRET', followUpAt: '2030-02-02' });
      });
      _assertTrue(crit && crit.success, 'critical created'); ids.push(crit.coachId);
      _assertEq(crit.mailed, true, 'a critical item mails immediately (mailed:true)');
      _assertEq(sent.length, 1, 'exactly one send');
      _assertTrue(sent[0].subject.indexOf('Action needed: coaching logged for you') === 0, 'the doc\'s subject');
      const blob = String(sent[0].subject) + String(sent[0].body) + String(sent[0].htmlBody);
      ['TEST_TRX_SECRET', 'TEST_NARR_SECRET', 'TEST_POINT_SECRET', 'TEST_NOTE_SECRET'].forEach(function (needle) {
        _assertTrue(blob.indexOf(needle) < 0, 'the mail never carries ' + needle);
      });
      _assertTrue(blob.indexOf('2030-02-02') >= 0, 'the 1-on-1 row appears when FollowUpAt is set');

      throwNext = true;
      const crit2 = _asUser(_TEST_MGR_EMAIL, function () {
        return createCoaching({ empId: _TEST_INDIA_ID, severity: 'critical', whatHappened: 'TEST second critical' });
      });
      _assertTrue(crit2 && crit2.success, 'a throwing send still returns success'); ids.push(crit2.coachId);
      _assertEq(crit2.mailed, false, 'mailed:false when the send threw');

      const voided = _asUser(_TEST_MGR_EMAIL, function () { return voidCoaching(crit.coachId, 'TEST retract'); });
      _assertTrue(voided && voided.success, 'critical voided');
      _assertEq(sent.length, 2, 'voiding a critical item sends a retraction');
      _assertTrue(/Withdrawn/.test(sent[1].subject), 'the retraction names itself');
      _assertTrue(String(sent[1].htmlBody).indexOf('TEST retract') < 0, 'the void reason never reaches the mail');
    } finally {
      _TEST_OVERRIDE_COACH_MAIL = null;
      ids.forEach(function (id) { _cleanupCoachingRows_(id); });
    }
  });
}

/** Deletes TEST coaching rows by coachId (the _cleanupEmpDocRows_ pattern). */
function _cleanupCoachingRows_(coachId) {
  try {
    const sheet = getHrDocsSS_().getSheetByName(COACH_TAB);
    if (!sheet || sheet.getLastRow() < 2) return;
    const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, CO.COACH_ID + 1).getValues();
    for (let i = data.length - 1; i >= 0; i--) {
      if (String(data[i][CO.COACH_ID]).trim() === coachId) sheet.deleteRow(i + 2);
    }
  } catch (e) { Logger.log('coaching cleanup failed: ' + e.message); }
}

// ════════════════════════════════════════════════════════════════════════════
//  COMPLIANCE AUDIT PANEL — getCallNotesAuditLog / getCallNoteAuditHistory
//  (P7 — server-side integration for the S57 panel: filters, PHI-free rows,
//  lifecycle ordering. The non-manager gate lives in managerGates above.)
// ════════════════════════════════════════════════════════════════════════════

function test_auditPanel_searchAndHistory() {
  _assertSuiteCaller_();
  _clearTestCallNotes();
  var noteId = null;
  _asUser(_TEST_INDIA_EMAIL, function () {
    noteId = submitCallNote(_cnTestPayload({
      caller: 'Audit Panel Test',
      issue: 'compliance panel integration test',
    })).note.noteId;
  });
  _assertNotNull(noteId, 'test note created');
  try {
    // A second lifecycle event so history has ≥2 rows.
    _asUser(_TEST_INDIA_EMAIL, function () { return setCallNoteFlag(noteId, 'action'); });

    // ── Search: rep + action filters, default-start 30-day range ──────────
    // Explicit endDate two days out: audit rows are stamped in CONFIG.TIMEZONE
    // (IST) wall time, which can read as "tomorrow" relative to the manager's
    // tz during the US afternoon — an implicit today-end would flake then.
    const endFuzz = fmtDate_(new Date(Date.now() + 2 * 86400000));
    const res = _asUser(_TEST_MGR_EMAIL, function () {
      return getCallNotesAuditLog({ repId: _TEST_INDIA_ID, action: 'CallNoteCreate', endDate: endFuzz });
    });
    _assertNull(res.error, 'audit search should not error for a manager');
    _assertNotNull(res.range && res.range.start, 'default date range is reported back');
    var hit = null;
    res.rows.forEach(function (r) {
      _assertEq(r.action, 'CallNoteCreate', 'action filter applied to every returned row');
      _assertEq(r.repId, _TEST_INDIA_ID, 'rep filter applied to every returned row');
      if (r.noteId === noteId) hit = r;
    });
    _assertNotNull(hit, 'the created note surfaces in the audit search');
    // PHI-free contract (INV-92 / INV-32): the audit row carries the noteId,
    // never the note content.
    _assertFalse(String(hit.notes).indexOf('compliance panel integration test') >= 0,
      'audit row must be PHI-free — note content never enters the AuditLog');
    _assertFalse(String(hit.notes).indexOf('Audit Panel Test') >= 0,
      'audit row must not carry the caller name');
    // F(cycle-8): the compliance panel's "View note" deep-link hands
    // hit.dateLocal to managerGetCallNotes, whose ^\d{4}-\d{2}-\d{2}$ guard
    // rejects a raw Sheets-coerced PunchDate ("Wed Jul 15 2026 …"). Assert the
    // yyyy-MM-dd shape so a coercion regression at cnReadCallNoteAuditRows_
    // fails HERE instead of silently killing the drill-through (this row's
    // PunchDate is the rep-local dateLocal written at CallNoteCreate).
    _assertTrue(/^\d{4}-\d{2}-\d{2}$/.test(String(hit.dateLocal)),
      'audit row dateLocal is a yyyy-MM-dd string (drill-through deep-link contract)');

    // ── History: full lifecycle, oldest-first, independent of date filter ──
    const hist = _asUser(_TEST_MGR_EMAIL, function () {
      return getCallNoteAuditHistory(noteId);
    });
    _assertNull(hist.error, 'audit history should not error for a manager');
    _assertTrue(hist.rows.length >= 2, 'create + flag lifecycle rows present');
    _assertEq(hist.rows[0].action, 'CallNoteCreate', 'history is oldest-first (lifecycle order)');
    _assertEq(hist.truncated, false, 'create row captured → history is not truncated (L11)');
  } finally {
    if (noteId) _asUser(_TEST_INDIA_EMAIL, function () { try { return deleteCallNote(noteId); } catch (e) {} });
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  METRICS / CDR ENDPOINT INTEGRATION (uses the _setupTestCdrFixture_ sheet)
// ════════════════════════════════════════════════════════════════════════════

function test_metrics_getMyMetrics_cdrIntegration() {
  _assertSuiteCaller_();
  if (!_TEST_CDR_SS_ID) { _skipTest('CDR fixture unavailable'); }
  const r = _withTestCdr_(function () {
    return _asUser(_TEST_INDIA_EMAIL, function () { return getMyMetrics(_TEST_CDR_DATE); });
  });
  _assertNull(r.error, "getMyMetrics should not error with the CDR fixture present");
  _assertNotNull(r.cdr, "India agent has a CDR row for the fixture date");
  _assertEq(r.cdr.totalRung, 10, "totalRung from fixture");
  _assertEq(r.cdr.totalAnswered, 8, "totalAnswered from fixture");
  _assertEq(r.cdr.totalMissed, 2, "totalMissed from fixture");
  _assertEq(r.cdr.pctAnswered, 80, "pctAnswered = 8/10 = 80%");
  _assertEq(r.cdr.tttSeconds, 300, "tttSeconds parsed via getDisplayValues from the time-value fixture cell (INV-64)");
  // ATT = 0:02:30 (150s) — seconds matter, so a getValues() regression (which
  // would read a coerced Date and mis-parse it to 120s) flips this assertion.
  _assertEq(r.cdr.attSeconds, 150, "attSeconds parsed via getDisplayValues — guards the INV-64 getDisplayValues discipline");
  // No notes were filed on the sentinel date, but answered>0, so coverage is 0 (not null).
  _assertEq(r.noteCoverage, 0, "0 notes / 8 answered → 0% coverage");
}

function test_metrics_cdrFixture_durationsUseDisplayValues() {
  _assertSuiteCaller_();
  // F9: prove the fixture stores TTT/ATT as coerced TIME VALUES so the INV-64
  // getDisplayValues() discipline is load-bearing. If the cells were plain text
  // (as before), getValues()==getDisplayValues() and a getValues() regression
  // would silently pass the integration tests.
  if (!_TEST_CDR_SS_ID) { _skipTest('CDR fixture unavailable'); }
  const sheet = SpreadsheetApp.openById(_TEST_CDR_SS_ID).getSheetByName('DQE Historical Data');
  // Row 2 = India fixture row; ATT = "0:02:30" (150s) — seconds matter so the
  // raw-Date misparse (120s) is unambiguously wrong.
  const rawAtt  = sheet.getRange(2, CDR.ATT, 1, 1).getValues()[0][0];
  const dispAtt = sheet.getRange(2, CDR.ATT, 1, 1).getDisplayValues()[0][0];
  _assertTrue(rawAtt instanceof Date,
    "ATT fixture cell must coerce to a time value (Date via getValues) — else INV-64 is untested");
  _assertEq(cdrParseHms_(dispAtt), 150,
    "getDisplayValues() parses ATT to the correct seconds (the INV-64 path)");
  _assertTrue(cdrParseHms_(rawAtt) !== 150,
    "cdrParseHms_ on the raw getValues() Date does NOT yield 150 — proving getValues is the wrong path");
}

function test_metrics_csrTransferFixture_parsesDateAndPercent() {
  _assertSuiteCaller_();
  // T4 #6: the Transfer reader parses the M/D/YYYY Date + "%"-string columns
  // (the real sheet shapes) and honors the roster filter.
  if (!_TEST_CDR_SS_ID) { _skipTest('CDR fixture unavailable'); }
  _withTestCdr_(function () {
    const res = getCsrTransferPerRepDaily_(_TEST_CDR_DATE, _TEST_CDR_DATE, [_TEST_INDIA_NAME, _TEST_PH_NAME]);
    const day = res.perRepDaily[_TEST_CDR_DATE];
    _assertTrue(!!day, "transfer row's M/D/YYYY date parsed back to the ISO key");
    _assertEq(day[_TEST_INDIA_NAME].transferred, 14, "transferred count read");
    _assertEq(day[_TEST_INDIA_NAME].totalCalls, 47, "total calls read");
    _assertEq(day[_TEST_INDIA_NAME].transferPct, 29.79, "Transfer % string parsed to a number");
    const filtered = getCsrTransferPerRepDaily_(_TEST_CDR_DATE, _TEST_CDR_DATE, ['Nobody Here']);
    _assertTrue(!filtered.perRepDaily[_TEST_CDR_DATE], "roster filter drops non-matching reps");
  });
}

/** PHASE 1 (sub-queue, transfer-only) — per-queue transfer attribution is
 *  OPT-IN and additive. Phase 0 proved DQE cannot be split by queue; the
 *  Transfer tab can, because it is keyed by rep. */
function test_metrics_csrTransferQueues_optInAndTransparent() {
  _assertSuiteCaller_();
  if (!_TEST_CDR_SS_ID) { _skipTest('CDR fixture unavailable'); }
  _withTestCdr_(function () {
    const names = [_TEST_INDIA_NAME, _TEST_PH_NAME];
    // DEFAULT OFF: the three production callers pass 3 args and must see the
    // exact shape they saw before Phase 1.
    const off = getCsrTransferPerRepDaily_(_TEST_CDR_DATE, _TEST_CDR_DATE, names);
    _assertTrue(off.agents[_TEST_INDIA_NAME].queues === undefined, 'no queues field when not opted in');
    _assertTrue(off.meta.queueColumns === undefined, 'no queueColumns in meta when not opted in');
    _assertTrue(off.perRepDaily[_TEST_CDR_DATE][_TEST_INDIA_NAME].queues === undefined,
      'no per-day queues when not opted in');

    const on = getCsrTransferPerRepDaily_(_TEST_CDR_DATE, _TEST_CDR_DATE, names, { withQueues: true });
    const ind = on.agents[_TEST_INDIA_NAME];
    _assertEq(ind.queues['A_Q_Sales'], 6, 'per-queue count read by HEADER NAME');
    _assertEq(ind.queues['A_Q_Billing'], 3, 'second queue column read');
    _assertEq(ind.transferred, 14, 'the total is unchanged by the opt-in');
    // TRANSPARENCY: queues are a COMPONENT of transferred, never a partition.
    _assertEq(ind.queueTotal, 9, 'attributed subtotal is the sum of the queues');
    _assertEq(ind.queueUnattributed, 5, '14 transferred - 9 attributed = 5 unattributed');

    const ph = on.agents[_TEST_PH_NAME];
    _assertEq(ph.queues['A_Q_Spanish'], 2, "the other rep's queue is separate");
    _assertTrue(ph.queues['A_Q_Sales'] === undefined, 'a ZERO cell is not recorded as a queue');
    _assertTrue(ph.queues['A_Q_Billing'] === undefined, 'a BLANK cell is not recorded as a queue');
    _assertEq(ph.queueUnattributed, 0, 'fully attributed rep has no remainder');

    // The per-day shape carries the same breakdown (the UI needs both).
    _assertEq(on.perRepDaily[_TEST_CDR_DATE][_TEST_INDIA_NAME].queues['A_Q_Sales'], 6,
      'per-day queues mirror the aggregate');
    // Columns are DISCOVERED from the header row, so a reorder is self-correcting.
    _assertTrue(on.meta.queueColumns.indexOf('A_Q_Spanish') >= 0, 'discovered queue headers ride in meta');
  });
}

/** PHASE 2 — the Team Metrics table carries the per-queue transfer split, and
 *  the by-queue rows aggregate it. Fixture: India 14 transferred (Sales 6 +
 *  Billing 3 = 9 attributed, 5 not), PH 2 transferred (Spanish 2, fully
 *  attributed). */
function test_metrics_getTeamMetrics_queueBreakdown() {
  _assertSuiteCaller_();
  if (!_TEST_CDR_SS_ID) { _skipTest('CDR fixture unavailable'); }
  const r = _withTestCdr_(function () {
    return _asUser(_TEST_MGR_EMAIL, function () { return getTeamMetrics(_TEST_CDR_DATE); });
  });
  _assertNull(r.error, 'getTeamMetrics should not error with the CDR fixture present');
  _assertTrue(r.transferMeta && r.transferMeta.available === true, 'the transfer read succeeded');

  let india = null;
  for (let i = 0; i < r.reps.length; i++) { if (r.reps[i].repName === _TEST_INDIA_NAME) india = r.reps[i]; }
  _assertNotNull(india, 'India rep present');
  _assertEq(india.transferred, 14, 'rep total transfers');
  _assertEq(india.queues['A_Q_Sales'], 6, 'per-queue split on the rep row');
  // INV-180 — the split is a COMPONENT of the total, and the remainder rides
  // along so a UI cannot imply the breakdown is complete.
  _assertEq(india.queueTotal, 9, 'attributed subtotal');
  _assertEq(india.queueUnattributed, 5, 'unattributed remainder');

  // The by-queue rows describe the SAME population as the rep rows.
  _assertEq(r.teamTotals.transferred, 16, 'team transfers = 14 + 2');
  _assertEq(r.teamTotals.queueTotal, 11, 'team attributed = 9 + 2');
  let sales = null;
  for (let i = 0; i < r.queueRows.length; i++) { if (r.queueRows[i].queue === 'A_Q_Sales') sales = r.queueRows[i]; }
  _assertNotNull(sales, 'queueRows carries the by-queue view');
  _assertEq(sales.transferred, 6, 'queue row total');
  _assertEq(sales.reps, 1, 'only one fixture rep contributed to that queue');
  // Sorted largest-first so the UI needs no client-side sort.
  _assertTrue(r.queueRows[0].transferred >= r.queueRows[r.queueRows.length - 1].transferred,
    'queue rows are sorted by volume desc');
}

/** PHASE 4 — the by-department fold. The fixture's queues (A_Q_Sales,
 *  A_Q_Billing, A_Q_Spanish) are not all in the shipped CONFIG map, so this
 *  also exercises the Ungrouped bucket. */
function test_metrics_getTeamMetrics_queueGrouping() {
  _assertSuiteCaller_();
  if (!_TEST_CDR_SS_ID) { _skipTest('CDR fixture unavailable'); }
  const r = _withTestCdr_(function () {
    return _asUser(_TEST_MGR_EMAIL, function () { return getTeamMetrics(_TEST_CDR_DATE); });
  });
  _assertNull(r.error, 'no error');
  _assertTrue(Array.isArray(r.groupRows), 'groupRows returned');
  // Every queue in queueRows must appear in exactly one group — the fold is a
  // partition, so nothing may be dropped OR duplicated.
  let seen = 0, qTotal = 0, gTotal = 0;
  r.queueRows.forEach(function (q) { qTotal += q.transferred; });
  r.groupRows.forEach(function (g) { seen += g.queues.length; gTotal += g.transferred; });
  _assertEq(seen, r.queueRows.length, 'every queue lands in exactly one group');
  _assertEq(gTotal, qTotal, 'group totals sum to the queue totals — no double count, nothing lost');
  // F11 (cycle 16) — this was:
  //     if (… last group === 'Ungrouped') { _assertTrue(true, 'Ungrouped sorted last'); }
  // The condition WAS the assertion, so the INV-181 regression it exists to
  // catch (Ungrouped sorting anywhere but last) simply skipped the block and
  // the test still passed. That is the cycle-8 M-14 class — 13 instances of
  // `_assertTrue(true, …)` were removed then for inflating the pass count.
  // Assert on the INDEX instead: if Ungrouped is present it must be last, and
  // if it is absent there is nothing to check.
  const ungIdx = r.groupRows.map(function (g) { return g.group; }).indexOf('Ungrouped');
  if (ungIdx >= 0) {
    _assertEq(ungIdx, r.groupRows.length - 1,
      'Ungrouped sorts LAST regardless of volume — it is a gap to close, not a department (INV-181)');
  }
  // A_Q_Sales is in the shipped CONFIG map, so it must NOT be Ungrouped.
  // F11: the old `if (salesGroup)` guard meant A_Q_Sales VANISHING from the
  // fold — a real regression — silently skipped the assertion. The fixture
  // GUARANTEES it (`mkTRow(_TEST_INDIA_NAME, …, { 'A_Q_Sales': 6, … })` in
  // _setupTestCdrFixture_), so its absence is itself the failure. If this ever
  // fails with `got: null`, check the fixture before the fold — that shape
  // means A_Q_Sales produced no queue row at all, not that it grouped wrong.
  let salesGroup = null;
  r.groupRows.forEach(function (g) {
    g.queues.forEach(function (q) { if (q.queue === 'A_Q_Sales') salesGroup = g.group; });
  });
  _assertEq(salesGroup, 'Sales', 'A_Q_Sales maps to the Sales department (and is still in the fold at all)');
}

function test_metrics_getTeamMetrics_cdrIntegration() {
  _assertSuiteCaller_();
  if (!_TEST_CDR_SS_ID) { _skipTest('CDR fixture unavailable'); }
  const r = _withTestCdr_(function () {
    return _asUser(_TEST_MGR_EMAIL, function () { return getTeamMetrics(_TEST_CDR_DATE); });
  });
  _assertNull(r.error, "getTeamMetrics should not error with the CDR fixture present");
  // Only the two test agents have CDR rows in the fixture (queue sentinel excluded).
  _assertEq(r.teamTotals.rung, 15, "team rung = 10 + 5");
  _assertEq(r.teamTotals.answered, 13, "team answered = 8 + 5");
  _assertEq(r.teamTotals.hasCallData, true, "F35 (cycle 26): the window holds call data, and says so");
  let india = null;
  for (let i = 0; i < r.reps.length; i++) { if (r.reps[i].repName === _TEST_INDIA_NAME) india = r.reps[i]; }
  _assertNotNull(india, "India rep present in team metrics");
  _assertEq(india.totalRung, 10, "India totalRung");
  _assertEq(india.pctAnswered, 80, "India pctAnswered");
  // The A_Q_ queue sentinel must never surface as an unmatched agent.
  _assertFalse((r.unmatchedAgents || []).indexOf("A_Q_Sales") >= 0, "queue sentinel excluded from unmatchedAgents");
}

function test_metrics_getTeamMetrics_nonManagerRejected() {
  _assertSuiteCaller_();
  // Operator 2026-08-18: a non-manager is no longer REJECTED — they get the
  // whitelist-built TEAM AGGREGATE (teamMetricsRepView_). The boundary this
  // test guards moved from the gate to the SHAPE: the rep payload must carry
  // the aggregate and NEVER the per-rep rows or the roster↔CDR name
  // diagnostics (INV-124's individual-numbers posture).
  const r = _withTestCdr_(function () {
    return _asUser(_TEST_INDIA_EMAIL, function () { return getTeamMetrics(_TEST_CDR_DATE); });
  });
  _assertTrue(!r.error, "an enrolled rep gets the aggregate, not an error (got: " + (r.error || '') + ")");
  _assertTrue(r.repView === true, "the rep payload is marked repView");
  _assertNotNull(r.teamTotals, "team totals ride the rep payload");
  // 26post F36 (operator 2026-11-24): nothing about the team's outbound calls reaches a rep.
  _assertTrue(!('outboundMeta' in r), "the outbound tab's state never reaches a rep");
  _assertTrue(Object.keys(r.teamTotals).every(function (k) { return !/^outbound/i.test(k); }), "no outbound total rides the team totals to a rep");
  _assertTrue(!r.teamTotals.adjusted || r.teamTotals.adjusted.outbound === null, "the adjusted figures a rep is sent carry no outbound part");
  _assertTrue(!('reps' in r), "per-rep rows never reach a rep");
  _assertTrue(!('unmatchedAgents' in r) && !('rosterWithNoCdr' in r) && !('likelyMismatches' in r),
    "name diagnostics never reach a rep");
  // A manager on the SAME (cached) round still gets the full payload — the
  // cache stores the manager shape and the strip is applied on the way out.
  const m = _withTestCdr_(function () {
    return _asUser(_TEST_MGR_EMAIL, function () { return getTeamMetrics(_TEST_CDR_DATE); });
  });
  _assertTrue(!m.error && Array.isArray(m.reps), "manager keeps the per-rep rows");
  // Cycle 28 F29: the minimum-cohort floor. Whichever side of it the fixture
  // day falls on, the rep payload must agree with the manager's own counts —
  // a call group withheld exactly when fewer than the floor took calls, and
  // then carrying no call figure at all.
  const tt = r.teamTotals;
  _assertTrue(tt.withheld && typeof tt.withheld.calls === 'boolean' && typeof tt.withheld.transfers === 'boolean' && typeof tt.withheld.notes === 'boolean',
    "the rep payload says which groups it withheld");
  _assertEq(tt.cohortMin, TEAM_REP_COHORT_MIN, "and the floor it used");
  _assertTrue(typeof m.teamTotals.callReps === 'number', "the manager payload counts the reps behind the call totals");
  _assertEq(tt.withheld.calls, !teamCohortOk_(m.teamTotals.callReps), "calls are withheld exactly when the cohort is under the floor");
  _assertEq(tt.withheld.transfers, !teamCohortOk_(m.teamTotals.transferReps), "transfers likewise");
  _assertEq(tt.withheld.notes, !teamCohortOk_(m.teamTotals.noteReps), "notes likewise");
  _assertTrue(tt.withheld.calls === !('rung' in tt) && tt.withheld.calls === !('pctAnswered' in tt), "a withheld call group carries no call figure");
  _assertTrue(!('callReps' in tt) && !('transferReps' in tt) && !('noteReps' in tt) && !('spanish' in tt), "the counts themselves, and the Spanish part, never reach a rep");
  _assertTrue(!('queueRows' in r) && !('groupRows' in r), "no queue or department rows reach a rep");
}

function test_metrics_getMyMetrics_cdrUnavailableErrors() {
  _assertSuiteCaller_();
  // Point the reader at a bogus spreadsheet id → getCdrSS_ openById throws →
  // getMyMetrics returns an {error} the client renders as "No call data".
  const prev = _TEST_OVERRIDE_CDR_SS_ID;
  _TEST_OVERRIDE_CDR_SS_ID = "this-is-not-a-real-spreadsheet-id";
  _resetCdrCaches_();
  try {
    const r = _asUser(_TEST_INDIA_EMAIL, function () { return getMyMetrics(_TEST_CDR_DATE); });
    _assertNotNull(r.error, "unreachable CDR sheet should surface an error, not crash");
  } finally {
    _TEST_OVERRIDE_CDR_SS_ID = prev;
    _resetCdrCaches_();
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  INTAKE — PPD recommendation engine (pure; mirrors the Node harness branches)
// ════════════════════════════════════════════════════════════════════════════
// fixture Offerings rows: [features, hcpcs, weightCap, seatType, pdfLink, imageUrl]
var _INTAKE_TEST_CAT = [
  ['Std Captain', 'K0823', '350', 'C', 'pdf-823', 'img-823'],
  ['SPO solid',   'K0856', '350', 'S', 'pdf-856', 'img-856'],
  ['G3 solid',    'K0861', '350', 'S', 'pdf-861', 'img-861'],
  ['MPO solid',   'K0843', '450', 'S', 'pdf-843', 'img-843'],
  ['G3 wide',     'K0862', '600', 'S', 'pdf-862', 'img-862'],
];

function test_intake_engine_standardOnly() {
  _assertSuiteCaller_();
  var r = intakeFilterRecommendations_({ '38': '250 lbs' }, _INTAKE_TEST_CAT);
  _assertEq(r.standard.map(function (p) { return p.hcpcs; }).join(','), 'K0823');
  _assertEq(r.complex.length, 0, 'group-3/SPO/MPO require eligibility');
}
// Q39a dwelling restriction (operator rule 2026-07-09): Mobile Home + weight
// under 285 → K0821 only, and the HOME constraint wins over the clinical gates
// (a neuro patient still gets only K0821). ≥285 / House / no answer → standard
// logic. Mirrors the Node engine-contract tests.
function test_intake_engine_mobileHomeRestriction() {
  _assertSuiteCaller_();
  var cat = [['Std Captain 300', 'K0821', '300', 'C', 'pdf-821', 'img-821']].concat(_INTAKE_TEST_CAT);
  var r = intakeFilterRecommendations_({ '38': '250', '39a': 'Mobile Home' }, cat);
  _assertEq(r.standard.map(function (p) { return p.hcpcs; }).join(','), 'K0821', 'K0821 is the sole recommendation');
  _assertEq(r.complex.length, 0, 'no complex offerings under the home constraint');
  var rNeuro = intakeFilterRecommendations_({ '38': '250', '39a': 'Mobile Home', '43': 'multiple sclerosis' }, cat);
  _assertEq(rNeuro.standard.map(function (p) { return p.hcpcs; }).join(','), 'K0821', 'home constraint wins over the neuro upgrade');
  var heavy = intakeFilterRecommendations_({ '38': '290', '39a': 'Mobile Home' }, cat);
  _assertEq(heavy.standard.length, 2, '290 lbs (>=285) runs the standard logic');
  var house = intakeFilterRecommendations_({ '38': '250', '39a': 'House' }, cat);
  _assertEq(house.standard.length, 2, 'House runs the standard logic');
  var legacy = intakeFilterRecommendations_({ '38': '250' }, cat);
  _assertEq(legacy.standard.length, 2, 'no 39a answer (legacy submission) → unrestricted');
}
function test_intake_engine_neuroUpgradeAndSubs() {
  _assertSuiteCaller_();
  var r = intakeFilterRecommendations_({ '38': '250', '43': 'multiple sclerosis' }, _INTAKE_TEST_CAT);
  _assertEq(r.standard.length, 0, 'captain chair fails solid-seat requirement under neuro');
  _assertEq(r.complex.map(function (p) { return p.hcpcs; }).join(','), 'K0862,K0861', 'K0856→K0861, K0843→K0862, sorted desc');
}
function test_intake_engine_weightCap() {
  _assertSuiteCaller_();
  var r = intakeFilterRecommendations_({ '38': '500 lbs', '43': 'ALS' }, _INTAKE_TEST_CAT);
  var all = r.complex.concat(r.standard).map(function (p) { return p.hcpcs; });
  _assertTrue(all.indexOf('K0862') >= 0, '600-cap chair survives at 500 lbs');
  _assertTrue(all.indexOf('K0861') < 0, '350-cap chair excluded at 500 lbs');
}
function test_intake_engine_oxygenExcludesK0837() {
  _assertSuiteCaller_();
  var cat = [['SPO', 'K0837', '350', 'S', 'p', 'i']];
  var onOxy = intakeFilterRecommendations_({ '38': '250', '32': 'yes', '44': 'yes' }, cat);
  _assertEq(onOxy.complex.concat(onOxy.standard).length, 0, 'K0837 dropped when on oxygen');
}
function test_intake_engine_emptySafe() {
  _assertSuiteCaller_();
  var e = intakeFilterRecommendations_({}, []);
  _assertEq(e.standard.length + e.complex.length, 0);
}
function test_intake_buildPpdBody_escapesAnswers() {
  _assertSuiteCaller_();
  var rows = [{ qNum: '41', label: 'Diagnoses', value: '<img src=x onerror=alert(1)>' }];
  var html = intakeBuildPpdBodyHtml_('Jane <b>Doe</b>', rows, { standard: [], complex: [] }, null);
  _assertFalse(html.indexOf('<img src=x onerror') >= 0, 'raw answer markup must be escaped');
  _assertTrue(html.indexOf('&lt;img src=x') >= 0, 'answer is HTML-escaped');
}
function test_intake_buildAcctBody_escapesAnswers() {
  _assertSuiteCaller_();
  // The PPD builder has had this pin since INV-89; the PMD/PAP builder — which
  // renders the SAME class of patient field into the same innerHTML preview
  // modal and the same sent email — had none. Both layouts are exercised
  // because each carries its own HEADER_ROWS / CONDITIONAL_FORMATTING_ROWS
  // branch, and a conditional-format hit takes a DIFFERENT code path to the
  // answer cell than a plain row does.
  var hostile = '<img src=x onerror=alert(1)>';
  [INTAKE_PMD_LAYOUT, INTAKE_PAP_LAYOUT].forEach(function (layout) {
    // qIndex 0 is a HEADER row in both layouts (HEADER_ROWS is 1-based) and
    // qIndex 1 is a value row, so one call covers both branches — the header
    // path renders the label through intakeSectionRowHtml_ instead of the
    // normal answer cell, and it must escape too.
    var html = intakeBuildAcctBodyHtml_([
      { qIndex: 0, label: hostile, value: '' },
      { qIndex: 1, label: hostile, value: hostile },
    ], layout);
    _assertFalse(html.indexOf('<img src=x onerror') >= 0,
      'raw answer markup must be escaped (both layouts)');
    _assertTrue(html.indexOf('&lt;img src=x') >= 0, 'answer is HTML-escaped');
    // The LABEL is attacker-adjacent too (it rides the client question bank,
    // but the server must not depend on that).
    _assertFalse(/<img[^>]*onerror/.test(html), 'no unescaped markup anywhere in the body');
  });
}

function test_intake_emailDomain_extracted() {
  _assertSuiteCaller_();
  _assertEq(intakeEmailDomain_('agent@umsupply.com'), 'umsupply.com');
  _assertEq(intakeEmailDomain_('garbage'), '(none)');
}

function test_intake_resolveRecipient_customValidation() {
  _assertSuiteCaller_();
  // Pure branches — no roster read on the custom / missing paths.
  _assertThrows(function () { intakeResolveRecipient_('PMD', { kind: 'custom', email: 'not-an-email' }); },
    'Invalid recipient email', 'custom recipient must be a valid email');
  _assertThrows(function () { intakeResolveRecipient_('PMD', {}); },
    'No recipient selected', 'missing spec kind is rejected');
}

// ════════════════════════════════════════════════════════════════════════════
//  INTAKE — endpoint integration (uses the _setupTestIntakeFixture_ Offerings
//  sheet via _withTestIntake_; P9 + the P15 sent-submissions viewer)
// ════════════════════════════════════════════════════════════════════════════

function test_intake_previewPPD_returnsHashAndRecs() {
  _assertSuiteCaller_();
  if (!_TEST_INTAKE_SS_ID) { _skipTest('Intake fixture unavailable'); }
  const r = _withTestIntake_(function () {
    return _asUser(_TEST_INDIA_EMAIL, function () {
      return intakePreviewPPD({
        patientInfo: 'TEST Patient 12345',
        answers: { '38': '200 lbs' },
        rows: [{ qNum: '38', label: 'Weight', value: '200 lbs' }],
      });
    });
  });
  _assertSuccess(r, 'intakePreviewPPD should succeed for an enrolled rep');
  _assertTrue(/^[0-9a-f]{64}$/.test(String(r.bodyHash || '')), 'bodyHash is a 64-hex SHA-256 (INV-111)');
  _assertNotNull(r.recommendations, 'recommendations ride the preview');
  const std = (r.recommendations.standard || []).map(function (p) { return p.hcpcs; });
  _assertContains(std, 'K0823', 'fixture captain chair recommended at 200 lbs, no eligibility');
  _assertContains(r.subject, 'TEST Patient 12345', 'subject carries the patient label');
}

function test_intake_sendPPD_staleHashRejected() {
  _assertSuiteCaller_();
  if (!_TEST_INTAKE_SS_ID) { _skipTest('Intake fixture unavailable'); }
  // The hash check fires BEFORE recipient resolution / MailApp, so a stale
  // hash sends nothing and stores nothing (INV-111 / INV-41 pattern).
  const r = _withTestIntake_(function () {
    return _asUser(_TEST_INDIA_EMAIL, function () {
      return intakeSendPPD(
        { patientInfo: 'TEST Patient 12345', answers: { '38': '200 lbs' }, rows: [] },
        { kind: 'custom', email: 'do-not-send@example.invalid' },
        '0'.repeat(64)
      );
    });
  });
  _assertFailure(r, 'changed since you previewed', 'stale bodyHash must reject the send');
}

function test_smallEndpoints_gatesAndNoLeak() {
  _assertSuiteCaller_();
  // Five public endpoints had ZERO coverage of any kind (measured
  // 2026-08-31). Four are cheap reads whose value is entirely in what they
  // REFUSE and what they DON'T return; the fifth throws before it touches
  // Gmail. None of them writes, so this is safe on the live project.

  // (a) getIntakeAgents — the intake recipient picker. The load-bearing
  //     property is a NEGATIVE one: agent EMAIL addresses must never reach
  //     the client (recipients are resolved server-side by
  //     intakeResolveRecipient_). A future 'helpful' email field here would
  //     hand every rep the whole roster's addresses.
  const agents = _asUser(_TEST_INDIA_EMAIL, function () { return getIntakeAgents(); });
  _assertNull(agents.error, 'an enrolled rep may list agents');
  _assertTrue(Array.isArray(agents.agents) && agents.agents.length > 0, 'agents returned');
  agents.agents.forEach(function (a) {
    _assertEq(Object.keys(a).sort().join(','), 'id,name',
      'an agent entry is {id, name} ONLY — no email may leak to the client');
  });
  const agentsAnon = _asUser('not-a-registered-user@example.invalid', getIntakeAgents);
  _assertContains(String(agentsAnon.error || ''), 'Not authorized',
    'getIntakeAgents is employee-gated (bare {error} — a READ shape)');

  // (b) getFormCatalog — same posture: metadata only, never the fileName or
  //     the raw GitHub URL the server fetches PDFs from.
  const cat = _asUser(_TEST_INDIA_EMAIL, function () { return getFormCatalog(); });
  _assertNull(cat.error, 'an enrolled rep may read the form catalog');
  (cat.forms || []).forEach(function (f) {
    _assertEq(Object.keys(f).sort().join(','), 'category,id,interactive,name',
      'catalog entries expose metadata only — no fileName / fetch URL');
  });
  _assertContains(String(_asUser('nobody@example.invalid', getFormCatalog).error || ''),
    'Employee not found', 'getFormCatalog is employee-gated');

  // (c) getMySentForms — caller-scoped over FormTokens.
  const sent = _asUser(_TEST_INDIA_EMAIL, function () { return getMySentForms(); });
  _assertNull(sent.error, 'an enrolled rep may list their own sent forms');
  _assertTrue(Array.isArray(sent.forms), 'forms is a list');
  _assertContains(String(_asUser('nobody@example.invalid', getMySentForms).error || ''),
    'Employee not found', 'getMySentForms is employee-gated');

  // (d) authorizeGmailScope — a trigger-style helper that reaches Gmail. The
  //     gate THROWS (the INV-44 idiom) and fires BEFORE GmailApp, so a
  //     non-manager caller never touches the mailbox.
  _assertThrows(function () {
    _asUser(_TEST_INDIA_EMAIL, function () { return authorizeGmailScope(); });
  }, 'manager', 'authorizeGmailScope throws for a non-manager before any Gmail read');
}

function test_getMyCallNotesRange_validatesAndCaps() {
  _assertSuiteCaller_();
  // Every rejection below precedes the Sheet open, so an unenrolled or
  // enrolled caller alike gets the same validation answers with no read.
  const call = function (a, b) {
    return _asUser(_TEST_INDIA_EMAIL, function () { return getMyCallNotesRange(a, b); });
  };
  _assertContains(String(call('2026-8-1', '2026-08-02').error || ''), 'Invalid start date',
    'a non-padded date is rejected, not coerced');
  _assertContains(String(call('2026-08-01', 'yesterday').error || ''), 'Invalid end date',
    'a free-text end date is rejected');
  _assertContains(String(call('2026-08-10', '2026-08-01').error || ''), 'on or before',
    'a reversed range is rejected');
  // The 90-day cap is the point of the endpoint: an unbounded span would scan
  // a rep's whole history on a rep-callable path.
  _assertContains(String(call('2026-01-01', '2026-12-31').error || ''), 'exceed 90 days',
    'a 365-day span is refused');
  // Assert the boundary by what it must NOT say: an 89-day span is inside the
  // cap. Checking for NO error at all would couple this to the test rep's
  // call-notes enrollment, which is a different property.
  _assertFalse(/exceed 90 days/.test(String(call('2026-06-01', '2026-08-29').error || '')),
    'an 89-day span is INSIDE the cap (the boundary is not off by one)');
  _assertContains(String(_asUser('nobody@example.invalid', function () {
    return getMyCallNotesRange('2026-08-01', '2026-08-02');
  }).error || ''), 'Employee not found', 'getMyCallNotesRange is employee-gated');
}

function test_intake_previewAcct_bothFormsHashDistinctly() {
  _assertSuiteCaller_();
  // PMD/PAP preview needs NO Offerings fixture — the account forms run no
  // recommendation engine, so this exercises the real endpoints directly.
  const mk = function (fn) {
    return _asUser(_TEST_INDIA_EMAIL, function () {
      return fn({
        patientInfo: 'TEST Patient 12345',
        dob: '1950-01-02',
        rows: [{ qIndex: 1, label: 'Address', value: '123 Test St' }],
      });
    });
  };
  const pmd = mk(intakePreviewPMD);
  const pap = mk(intakePreviewPAP);
  _assertSuccess(pmd, 'intakePreviewPMD should succeed for an enrolled rep');
  _assertSuccess(pap, 'intakePreviewPAP should succeed for an enrolled rep');
  [pmd, pap].forEach(function (r) {
    _assertTrue(/^[0-9a-f]{64}$/.test(String(r.bodyHash || '')), 'bodyHash is a 64-hex SHA-256 (INV-111)');
    _assertContains(r.subject, 'TEST Patient 12345', 'subject carries the patient label');
    _assertContains(r.subject, '1950-01-02', 'subject carries the DOB when supplied');
  });
  _assertContains(pmd.subject, 'PMD Account Creation', 'PMD subject names its form');
  _assertContains(pap.subject, 'PAP Account Creation', 'PAP subject names its form');
  // THE PROPERTY THAT MATTERS: a preview of one form must not authorize a send
  // of the other. The hash covers (body, subject) and the subject differs by
  // form, so the two can never collide — assert it rather than assume it.
  _assertFalse(pmd.bodyHash === pap.bodyHash,
    'a PAP preview hash must never authorize a PMD send (and vice versa)');
}

function test_intake_sendAcct_hashGateBothForms() {
  _assertSuiteCaller_();
  // Every rejection below fires BEFORE recipient resolution and before MailApp,
  // so nothing is sent and nothing is stored — the same posture as the PPD
  // sibling, which is why these are safe to run against the live project.
  const payload = {
    patientInfo: 'TEST Patient 12345',
    dob: '1950-01-02',
    rows: [{ qIndex: 1, label: 'Address', value: '123 Test St' }],
  };
  const to = { kind: 'custom', email: 'do-not-send@example.invalid' };
  const send = function (fn, hash) {
    return _asUser(_TEST_INDIA_EMAIL, function () { return fn(payload, to, [], hash); });
  };
  [[intakeSendPMD, intakePreviewPMD, 'PMD'], [intakeSendPAP, intakePreviewPAP, 'PAP']]
    .forEach(function (trio) {
      const sendFn = trio[0], previewFn = trio[1], label = trio[2];
      // (a) NO hash at all — the L2 preview-gate parity: a direct RPC that
      //     skips Preview entirely must not send.
      _assertFailure(send(sendFn, ''), 'Missing preview hash',
        label + ': a send with no preview hash is refused');
      // (b) A hash that does not match the freshly re-rendered body.
      _assertFailure(send(sendFn, '0'.repeat(64)), 'changed since you previewed',
        label + ': a stale bodyHash must reject the send');
      // (c) A VALID hash for the SIBLING form — the cross-form case (b) cannot
      //     see, because a wrong-form hash is a real 64-hex hash of a real
      //     preview, not obvious garbage.
      const other = _asUser(_TEST_INDIA_EMAIL, function () {
        return (previewFn === intakePreviewPMD ? intakePreviewPAP : intakePreviewPMD)(payload);
      });
      _assertTrue(/^[0-9a-f]{64}$/.test(String(other.bodyHash || '')), 'sibling preview produced a hash');
      _assertFailure(send(sendFn, other.bodyHash), 'changed since you previewed',
        label + ': the OTHER form\'s valid preview hash must not authorize this send');
    });
}

function test_intake_previewAcct_requiresPatientAndAuth() {
  _assertSuiteCaller_();
  // Preview is a READ endpoint, so its rejection is a BARE {error} — asserting
  // it with _assertFailure (which requires success===false) would fail against
  // a CORRECT refusal. This is the GATE-SHAPE trap the derived tripwire exists
  // for; keep these as .error assertions.
  [intakePreviewPMD, intakePreviewPAP].forEach(function (fn) {
    const anon = _asUser('not-a-registered-user@example.invalid', function () {
      return fn({ patientInfo: 'X' });
    });
    _assertContains(String(anon.error || ''), 'Not authorized',
      'unregistered caller is rejected before any work');
    const blank = _asUser(_TEST_INDIA_EMAIL, function () { return fn({ patientInfo: '   ' }); });
    _assertContains(String(blank.error || ''), 'Patient Name',
      'a whitespace-only patient label is refused, not previewed');
  });
  // The SEND twin is a write, so it carries the {success:false} shape. These
  // two are written as DIRECT calls rather than a forEach: the derived
  // GATE-SHAPE tripwire resolves an asserted variable back to the endpoint
  // that produced it, and it cannot follow a loop variable — a folded loop
  // here would pass while being invisible to the net that checks it.
  const anonPmd = _asUser('not-a-registered-user@example.invalid', function () {
    return intakeSendPMD({ patientInfo: 'X' }, { kind: 'custom', email: 'x@example.invalid' }, [], '');
  });
  _assertFailure(anonPmd, 'Not authorized', 'unregistered caller cannot send a PMD account form');
  const anonPap = _asUser('not-a-registered-user@example.invalid', function () {
    return intakeSendPAP({ patientInfo: 'X' }, { kind: 'custom', email: 'x@example.invalid' }, [], '');
  });
  _assertFailure(anonPap, 'Not authorized', 'unregistered caller cannot send a PAP account form');
}

function test_intake_send_unauthorizedRejected() {
  _assertSuiteCaller_();
  // Auth check precedes the Offerings read, so no fixture is needed.
  const r = _asUser('not-a-registered-user@example.invalid', function () {
    return intakeSendPPD({ patientInfo: 'X' }, { kind: 'custom', email: 'x@example.invalid' }, '');
  });
  _assertFailure(r, 'Not authorized', 'unregistered caller is rejected before any work');
}

function test_intake_sentViewer_callerScopedAndManager() {
  _assertSuiteCaller_();
  if (!_TEST_INTAKE_SS_ID) { _skipTest('Intake fixture unavailable'); }
  _withTestIntake_(function () {
    // PPD submission row layout: [id, ts, repId, repName, patientInfo,
    // language, answersJSON, recommendations, selections, recipient]
    const sheet = getIntakeSubmissionSheet_('PPD');
    sheet.appendRow(['TESTSUB-1', '2026-01-01 10:00:00', _TEST_INDIA_ID, 'Test India User',
      'TEST Patient X', 'EN', '{"38":"200"}', '{}', '{}', 'recipient@example.invalid']);
    SpreadsheetApp.flush();
    try {
      const mine = _asUser(_TEST_INDIA_EMAIL, function () { return intakeListMySubmissions(); });
      _assertNull(mine.error, 'owner list should not error');
      _assertTrue(mine.submissions.some(function (s) { return s.submissionId === 'TESTSUB-1'; }),
        'owner sees their own submission in the list');

      const others = _asUser(_TEST_PH_EMAIL, function () { return intakeListMySubmissions(); });
      _assertNull(others.error, 'other rep list should not error');
      _assertFalse((others.submissions || []).some(function (s) { return s.submissionId === 'TESTSUB-1'; }),
        'another rep must NOT see the owner\'s submission (caller-scoped)');

      const det = _asUser(_TEST_INDIA_EMAIL, function () { return intakeGetSubmission('PPD', 'TESTSUB-1'); });
      _assertNull(det.error, 'owner detail should not error');
      _assertEq(det.answers['38'], '200', 'answers JSON round-trips in the detail');
      _assertEq(det.patientInfo, 'TEST Patient X', 'patientInfo round-trips');

      const denied = _asUser(_TEST_PH_EMAIL, function () { return intakeGetSubmission('PPD', 'TESTSUB-1'); });
      _assertNotNull(denied.error, 'another rep\'s detail request is rejected');
      _assertContains(denied.error, 'your own intake submissions', 'scoping error message');

      const mgr = _asUser(_TEST_MGR_EMAIL, function () { return intakeGetSubmission('PPD', 'TESTSUB-1'); });
      _assertNull(mgr.error, 'manager detail should not error');
      _assertEq(mgr.patientInfo, 'TEST Patient X', 'manager sees any rep\'s submission');
    } finally {
      const last = sheet.getLastRow();
      if (last >= 2) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]).trim() === 'TESTSUB-1') sheet.deleteRow(i + 2);
        }
      }
    }
  });
}

// ════════════════════════════════════════════════════════════════════════════
//  FORMS HARDENING — submission integrity hash (uses real Utilities digest, so
//  it lives here rather than the Node harness)
// ════════════════════════════════════════════════════════════════════════════
function test_form_submissionHash_deterministicAndTamperEvident() {
  _assertSuiteCaller_();
  var dataJson = JSON.stringify({ firstName: 'Jane', householdSize: '3' });
  var sig = 'data:image/png;base64,AAAA';
  var h1 = computeFormSubmissionHash_(dataJson, sig, 'tok-1', 'forms-consent-2026-06');
  var h2 = computeFormSubmissionHash_(dataJson, sig, 'tok-1', 'forms-consent-2026-06');
  _assertEq(h1, h2, 'same input → identical hash (deterministic)');
  _assertEq(h1.length, 64, 'SHA-256 hex is 64 chars');
  // Any altered component changes the hash → tamper-evident.
  _assertTrue(h1 !== computeFormSubmissionHash_(JSON.stringify({ firstName: 'John' }), sig, 'tok-1', 'forms-consent-2026-06'), 'altered responses → different hash');
  _assertTrue(h1 !== computeFormSubmissionHash_(dataJson, 'data:image/png;base64,BBBB', 'tok-1', 'forms-consent-2026-06'), 'altered signature → different hash');
  _assertTrue(h1 !== computeFormSubmissionHash_(dataJson, sig, 'tok-2', 'forms-consent-2026-06'), 'different token → different hash');
  _assertTrue(h1 !== computeFormSubmissionHash_(dataJson, sig, 'tok-1', 'forms-consent-2027-01'), 'different consent version → different hash');
}

// ═══════════════════════════════════════════════════════════════════════════
// Cycle 10 — M-11: coverage for the five zero-pin endpoints
// ═══════════════════════════════════════════════════════════════════════════

function test_getMyMetricsRange_validationAndShape() {
  _assertSuiteCaller_();
  // M-11 (cycle 10) — INV-129 had zero coverage: date validation, the 92-day
  // cap, and the own-only contract (NO anonymized team series — that is
  // INV-124's single-day surface). The cache is bypassed under the CDR test
  // override, so a fixture run can never serve a stale cached result.
  _asUser(_TEST_INDIA_EMAIL, function () {
    _assertTrue(!!getMyMetricsRange('2026/01/01', '2026-01-02').error, 'bad start date rejected');
    _assertTrue(!!getMyMetricsRange('2026-01-01', 'x').error, 'bad end date rejected');
    _assertTrue(!!getMyMetricsRange('2026-02-01', '2026-01-01').error, 'from>to rejected');
    _assertTrue(/92/.test(getMyMetricsRange('2026-01-01', '2026-06-01').error || ''),
      'span capped at 92 days');
  });
  const r = _withTestCdr_(function () {
    return _asUser(_TEST_INDIA_EMAIL, function () {
      return getMyMetricsRange(_TEST_CDR_DATE, _TEST_CDR_DATE);
    });
  });
  _assertTrue(!(r && r.error), 'fixture-backed range read succeeds: ' + (r && r.error));
  _assertTrue(Array.isArray(r.trend), 'own-only per-day trend present');
  _assertTrue(!r.series, 'NO anonymized team series on the range surface (INV-129)');
  _assertTrue(!r.cached, 'endpoint cache bypassed under the CDR test override');
}

function test_appendCallNoteFeedback_contract() {
  _assertSuiteCaller_();
  // M-11 (cycle 10) — INV-76 had zero coverage anywhere: kind validation, the
  // training-or-thread gate, ack/clarification shapes, the CallNoteFeedback
  // audit row.
  _clearTestCallNotes();
  let trainingId = null, plainId = null;
  _asUser(_TEST_INDIA_EMAIL, function () {
    const t = submitCallNote(_cnTestPayload({ flagType: 'training' }));
    _assertSuccess(t, 'training note filed');
    trainingId = t.note.noteId;
    const p = submitCallNote(_cnTestPayload({ callback: '5553334444' }));
    _assertSuccess(p, 'plain note filed');
    plainId = p.note.noteId;
  });
  const before = _countAuditRows(_TEST_INDIA_ID, 'CallNoteFeedback');
  _asUser(_TEST_INDIA_EMAIL, function () {
    _assertFailure(appendCallNoteFeedback(plainId, 'hello?', 'clarification'),
      'No manager feedback', 'no thread on an unflagged note → rejected');
    _assertFailure(appendCallNoteFeedback(trainingId, '', 'clarification'),
      'type a question', 'clarification requires a message');
    _assertSuccess(appendCallNoteFeedback(trainingId, '', 'ack'),
      'ack on a training note succeeds');
    _assertSuccess(appendCallNoteFeedback(trainingId, 'what did you mean?', 'clarification'),
      'clarification with a message succeeds');
  });
  _assertEq(_countAuditRows(_TEST_INDIA_ID, 'CallNoteFeedback'), before + 2,
    'each successful append writes a CallNoteFeedback audit row');
  const notes = _asUser(_TEST_INDIA_EMAIL, function () { return getMyCallNotes(); });
  const tn = (notes.notes || []).filter(function (n) { return n.noteId === trainingId; })[0];
  _assertNotNull(tn, 'training note readable');
  const fb = (tn.subformData && tn.subformData.feedback) || [];
  _assertEq(fb.length, 2, 'two feedback entries appended');
  _assertEq(fb[0].kind, 'ack', 'first entry is the ack');
  _assertEq(fb[1].kind, 'clarification', 'second entry is the clarification');
  _clearTestCallNotes();
}

function test_getMyNoteHourBuckets_contract() {
  _assertSuiteCaller_();
  // M-11 (cycle 10) — INV-130 had only its INV-142 boundary membership pinned;
  // this pins the behavior: 24 rep-local-hour buckets, the just-filed note
  // counted at the rep's local hour, malformed dates rejected, and the
  // not-enrolled path returning cleanly (never a throw).
  _clearTestCallNotes();
  _asUser(_TEST_INDIA_EMAIL, function () {
    _assertSuccess(submitCallNote(_cnTestPayload()), 'note filed');
    _assertTrue(!!getMyNoteHourBuckets('17/07/2026').error, 'malformed date rejected');
    const res = getMyNoteHourBuckets(null);   // defaults to rep-local today
    _assertTrue(!res.error, 'no error: ' + res.error);
    _assertEq(res.buckets.length, 24, '24 hour buckets');
    const hour = parseInt(Utilities.formatDate(new Date(), 'Asia/Kolkata', 'HH'), 10);
    _assertTrue(res.buckets[hour] >= 1, 'the just-filed note is bucketed at the REP-LOCAL hour');
  });
  // A rep with no enrolled sheet gets clean all-zero buckets; if the PH test
  // employee is CN-enrolled in this environment, the shape contract still holds.
  _asUser(_TEST_PH_EMAIL, function () {
    const r = getMyNoteHourBuckets(null);
    _assertTrue(!r.error, 'unenrolled/other-rep path returns cleanly: ' + r.error);
    _assertEq(r.buckets.length, 24, '24 buckets regardless of enrollment');
  });
  _clearTestCallNotes();
}

function test_getPatientTimeline_contract() {
  _assertSuiteCaller_();
  // M-11 (cycle 10) — the endpoint had zero coverage (only the pure merge
  // helper buildPatientTimeline_ is Node-pinned): caller-scoping via the
  // rep's own note stream, empty-TRX rejection, and the L-8 partial contract
  // staying quiet on a healthy read.
  _clearTestCallNotes();
  _asUser(_TEST_INDIA_EMAIL, function () {
    _assertSuccess(submitCallNote(_cnTestPayload({ patientAndTrx: 'Timeline Pt TRX-TL-42' })),
      'note filed');
    _assertTrue(!!getPatientTimeline('').error, 'empty TRX rejected');
    const tl = getPatientTimeline('TRX-TL-42');
    _assertTrue(!tl.error, 'timeline returns: ' + tl.error);
    _assertTrue((tl.events || []).length >= 1, 'own note surfaces by TRX substring');
    _assertTrue(tl.partial !== true, 'no failed sources flagged on a healthy read');
  });
  _clearTestCallNotes();
}

function test_deptRequest_resolveLinkIdempotent() {
  _assertSuiteCaller_();
  // M-11 (cycle 10) — the ?resolve= email-link path (markDeptRequestResolved_)
  // had zero coverage: first-resolve marks the row, a second click is a
  // friendly idempotent "already" (with a coercion-safe resolvedAt), an
  // unknown token is not-found, and the DeptRequestResolved audit row lands.
  const sh = getOrCreateDeptRequestsSheet_();
  const token = 'TESTDR-' + Utilities.getUuid();
  const token2 = 'TESTDR-' + Utilities.getUuid();   // RES-1
  sh.appendRow([token, _TEST_INDIA_ID, 'Test India User', _TEST_INDIA_EMAIL,
    'Billing', 'example.com', drNowTs_(), 'open', '', '', 'test label', '', '']);
  try {
    const before = _countAuditRows(_TEST_INDIA_ID, 'DeptRequestResolved');
    const r1 = markDeptRequestResolved_(token, _TEST_MGR_EMAIL, 'email');
    _assertTrue(r1.found === true && r1.already === false, 'first resolve marks the row');
    // Note #3 (2026-09-10): the resolve path RECORDS how it was resolved —
    // only an email-link resolve is a timed reply; the in-app button passes 'app'.
    const rowsAfter = sh.getDataRange().getValues();
    let viaCell = null;
    for (let i = rowsAfter.length - 1; i >= 1; i--) {
      if (String(rowsAfter[i][DR.REQ_ID]) === token) { viaCell = drResolvedVia_(rowsAfter[i]); break; }
    }
    _assertEq(viaCell, 'email', 'ResolvedVia records the email-link path');
    const r2 = markDeptRequestResolved_(token, _TEST_MGR_EMAIL, 'email');
    _assertTrue(r2.found === true && r2.already === true, 'second resolve is idempotent (already)');
    _assertTrue(!!String(r2.resolvedAt || ''), 'already-branch returns the resolve time');
    _assertEq(markDeptRequestResolved_('TESTDR-nope', _TEST_MGR_EMAIL, 'email').found, false,
      'unknown token → not found');
    _assertEq(_countAuditRows(_TEST_INDIA_ID, 'DeptRequestResolved'), before + 1,
      'exactly one DeptRequestResolved audit row (the already-branch writes none)');
    // RES-1 (cycle 23): the SENDER clicking their own copy's link is 'self' —
    // untimed, never a department response time.
    sh.appendRow([token2, _TEST_INDIA_ID, 'Test India User', _TEST_INDIA_EMAIL,
      'Billing', 'example.com', drNowTs_(), 'open', '', '', 'test label', '', '']);
    const r3 = markDeptRequestResolved_(token2, _TEST_INDIA_EMAIL, 'email');
    _assertTrue(r3.found === true && r3.self === true, 'the sender\'s own click is reported as self');
    const rows3 = sh.getDataRange().getValues();
    let via3 = null;
    for (let i = rows3.length - 1; i >= 1; i--) {
      if (String(rows3[i][DR.REQ_ID]) === token2) { via3 = drResolvedVia_(rows3[i]); break; }
    }
    _assertEq(via3, 'self', 'ResolvedVia records it as self');
  } finally {
    _deleteRowsWhereLocked_(sh, 2, function (r) { return String(r[DR.REQ_ID]) === token || String(r[DR.REQ_ID]) === token2; }, 2);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  CYCLE 23 BATCH 15 — editor-suite cases for the server rules of Batches
//  10–14. The pure ones run in the smoke shard (no sheet writes); the two that
//  need a store run in Integration B, against the TEST_ rows and the KB
//  fixture. Each mirrors a Node pin, so a rule that drifts between the harness
//  and the deployed code shows up in the editor run too.
// ════════════════════════════════════════════════════════════════════════════

/** INT-1 (Batch 10): a Q43 entry is a diagnosis only when it is not a
 *  negation or an uncertainty — read by token, never by character (g156). */
function test_c23_intakeNeuroDxByToken() {
  _assertSuiteCaller_();
  _assertFalse(intakeNeuroEntryIsDx_('Not sure'), '"Not sure" is not a neuro diagnosis (INT-1)');
  _assertFalse(intakeNeuroEntryIsDx_('Possibly MS, not sure'), 'an uncertainty PHRASE anywhere is not a diagnosis (no leading negation to catch it)');
  _assertFalse(intakeNeuroEntryIsDx_('None'), 'a negation is not a diagnosis');
  _assertFalse(intakeNeuroEntryIsDx_('unknown'), 'uncertainty is not a diagnosis');
  _assertFalse(intakeNeuroEntryIsDx_('?'), 'a bare "?" is not a diagnosis');
  _assertTrue(intakeNeuroEntryIsDx_('Multiple sclerosis'), 'a named condition is');
  _assertTrue(intakeNeuroEntryIsDx_('Normal pressure hydrocephalus'), '"normal …" is a real condition');
  _assertEq(intakeNeuroDxEntries_('ALS, not sure, MS'), ['ALS', 'MS'], 'the comma-joined multi-select keeps only the diagnoses');
}

/** INT2-1 (Batch 10): a negation cancels the seat word after it. */
function test_c23_intakeSeatKindsNegation() {
  _assertSuiteCaller_();
  _assertFalse(intakeSeatKinds_('Not solid').solid, '"Not solid" is not a solid seat');
  const sling = intakeSeatKinds_('Sling (no solid)');
  _assertFalse(sling.solid, '"Sling (no solid)" is not a solid seat');
  _assertEq(sling.unknown, ['sling'], 'the negation is understood, so only "sling" is unknown');
  _assertTrue(intakeSeatKinds_('Solid Seat').solid, 'a solid seat still is');
  const cap = intakeSeatKinds_("Captain's Seat");
  _assertTrue(cap.captain && !cap.solid, "\"Captain's\" is a captain seat, never a solid one (I2)");
}

/** INT2-2 (Batch 10) + the plausibility bounds (Batch 11): the weight is read
 *  by UNIT, and a reading outside INTAKE_WEIGHT_MIN_LBS–MAX_LBS is unreadable. */
function test_c23_intakeWeightUnitsAndBounds() {
  _assertSuiteCaller_();
  _assertEq(intakeParseWeight_('120 kg').lbs, 264.6, '"120 kg" converts — it read as 120 lbs before INT2-2');
  _assertEq(intakeParseWeight_('5\'6", 250').lbs, 250, 'a height is not a weight');
  _assertEq(intakeParseWeight_('250-260').lbs, 250, 'a range reads its first number');
  _assertEq(intakeParseWeight_('250 lbs (was 265)').lbs, 250, 'the number with a unit wins');
  const low = intakeParseWeight_('15');
  _assertTrue(low.unreadable && low.implausible === 15 && low.lbs === 0, 'under ' + INTAKE_WEIGHT_MIN_LBS + ' lbs is unreadable, and names the reading');
  const high = intakeParseWeight_('1,200 lbs');
  _assertTrue(high.unreadable && high.implausible === 1200, 'over ' + INTAKE_WEIGHT_MAX_LBS + ' lbs is unreadable');
  _assertEq(intakeParseWeight_(String(INTAKE_WEIGHT_MIN_LBS)).lbs, INTAKE_WEIGHT_MIN_LBS, 'the bound itself is readable');
  _assertTrue(intakeParseWeight_('about two-fifty').unreadable, 'no number is unreadable, never a guess');
}

/** CORE-05 (Batch 10) + INT-3 (Batch 11): the org's own domains, exactly; an
 *  outside intake recipient is sent to only once that domain is confirmed. */
function test_c23_orgEmailAndExternalIntakeConfirm() {
  _assertSuiteCaller_();
  const org = String((CONFIG.ORG_EMAIL_DOMAINS || [])[0] || '');
  _assertTrue(!!org, 'CONFIG.ORG_EMAIL_DOMAINS is set');
  _assertTrue(isOrgEmail_('Someone@' + org.toUpperCase()), 'case-insensitive');
  _assertFalse(isOrgEmail_('x@not' + org), 'a look-alike prefix is not the org');
  _assertFalse(isOrgEmail_('x@' + org + '.evil.test'), 'a look-alike suffix is not the org');
  _assertNull(intakeExternalRecipientCheck_('rep@' + org, {}), 'an org recipient needs no confirmation');
  const out = intakeExternalRecipientCheck_('clinic@gmail.com', {});
  _assertEq(out && out.needsExternalConfirm, 'gmail.com', 'an outside recipient is refused and the domain named');
  _assertContains(out.error, 'Nothing was sent');
  _assertNull(intakeExternalRecipientCheck_('clinic@gmail.com', { confirmedExternal: 'GMAIL.com' }), 'the confirmed domain passes');
  _assertNotNull(intakeExternalRecipientCheck_('clinic@gmail.com', { confirmedExternal: 'yahoo.com' }), 'confirming a different domain does not');
}

/** KB-2 (Batch 10): the AI guidance audit row carries facet COUNTS, never a
 *  value — a tag can be a patient's surname (g167). */
function test_c23_kbAiFacetCountsCarryNoValue() {
  _assertSuiteCaller_();
  const line = kbAiFacetCounts_({ department: 'Billing', tags: ['smith-patient', 'oxygen'] });
  _assertEq(line, 'dept:1,update:0,flag:0,tags:2');
  _assertFalse(/smith|billing|oxygen/i.test(line), 'no facet value reaches the audit row');
}

/** MET-5 follow-up (Batch 11): before the daily import, both period-to-date
 *  windows end on the newest DATA day (g148). */
function test_c23_dashboardAlignToData() {
  _assertSuiteCaller_();
  const range = { from: '2026-10-01', dataThrough: '2026-10-04' };
  _assertEq(dashboardAlignToData_(range, '2026-10-02', '2026-10-03', '2026-10-05'),
    { importPending: true, dataThrough: '2026-10-02', prevAnchor: '2026-10-03' }, 'pending: the window ends on its newest data day, the prior window the day after');
  _assertEq(dashboardAlignToData_(range, '2026-10-03', '2026-10-03', '2026-10-05'),
    { importPending: false, dataThrough: '2026-10-04', prevAnchor: '2026-10-05' }, 'imported: the M8 lag alignment stands');
  _assertEq(dashboardAlignToData_(range, '2026-09-30', '2026-10-03', '2026-10-05'),
    { importPending: true, dataThrough: null, prevAnchor: null }, 'no data day in the window: no comparison');
}

/** TRN-1 (Batch 11): three failed attempts, then a 24-hour wait; a pass
 *  starts the count over. */
function test_c23_trainQuizLockout() {
  _assertSuiteCaller_();
  const H = 3600000, max = TRAIN_QUIZ_MAX_ATTEMPTS, wait = TRAIN_QUIZ_LOCK_HOURS * H;
  _assertEq(max, 3, 'the operator\'s limit (2026-10-05)');
  _assertEq(TRAIN_QUIZ_LOCK_HOURS, 24);
  const fails = [{ ms: 1 * H, passed: false }, { ms: 2 * H, passed: false }, { ms: 3 * H, passed: false }];
  const locked = trainQuizLockout_(fails, 4 * H, max, wait);
  _assertTrue(locked.locked, 'three fails lock');
  _assertEq(locked.retryAtMs, 3 * H + wait, 'the wait runs from the last attempt');
  _assertEq(trainQuizLockout_(fails, 3 * H + wait, max, wait), { locked: false, retryAtMs: null, attemptsLeft: max }, 'after the wait a fresh set opens');
  _assertEq(trainQuizLockout_(fails.slice(0, 2), 4 * H, max, wait).attemptsLeft, 1, 'two fails leave one');
  _assertEq(trainQuizLockout_(fails.slice(0, 2).concat([{ ms: 3 * H, passed: true }]), 4 * H, max, wait).attemptsLeft, max, 'a pass starts the count over');
}

/** DRV-3 (Batch 12): an article image is keyed by its CONTENT, and only a
 *  PNG/JPEG/GIF/WebP under KB_IMAGE_MAX_BYTES is stored. */
function test_c23_kbImageItemContentKey() {
  _assertSuiteCaller_();
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const a = kbImageItem_('image/png', png, 'paste', kbSha256Hex_);
  const b = kbImageItem_('IMAGE/PNG', png, 'doc', kbSha256Hex_);
  _assertTrue(KB_IMAGE_KEY_RE.test(a.key), 'a kbimg- key of the image charset');
  _assertEq(a.key, b.key, 'the same bytes are the same image');
  _assertContains(kbImageItem_('image/svg+xml', png, 'paste', kbSha256Hex_).error, 'not a PNG', 'SVG is refused');
  const big = kbImageItem_('image/png', new Array(Math.ceil(KB_IMAGE_MAX_BYTES * 4 / 3) + 9).join('A'), 'paste', kbSha256Hex_);
  _assertTrue(big.tooLarge === true, 'over ' + KB_IMAGE_MAX_BYTES + ' bytes is refused as too large');
}

/** SP-2 + its follow-up (Batch 13): a Spanish thread is a sequence of
 *  requests; a reopened one comes back unclaimed; a thank-you does not reopen. */
function test_c23_spanishEpisodesAndCourtesy() {
  _assertSuiteCaller_();
  const q = function (ms) { return { role: 'request', ms: ms }; };
  const r = function (ms) { return { role: 'resolver', ms: ms, from: 'm@x' }; };
  let x = spanishEpisodes_([q(100), r(130), q(200)], null);
  _assertEq(x.episodes.length, 2, 'a follow-up after the answer is a request of its own');
  _assertEq([x.episodes[1].resolveMs, x.floorMs], [null, 130], 'open, with the reply as its claim floor');
  x = spanishEpisodes_([q(100), q(200)], { by: 'boss@x', ms: 150 });
  _assertEq(x.episodes.map(function (e) { return e.wasManual; }), [true, false], 'a manual resolve closes only what was open at its stamp');
  _assertEq(x.floorMs, 150);
  x = spanishEpisodes_([q(100), r(300)], { by: 'boss@x', ms: 200 });
  _assertEq([x.episodes.length, x.episodes[0].wasManual], [1, true], 'the first close wins');
  _assertNull(spanishClaimLive_({ by: 'a@x', atMs: 120 }, 130), 'a claim from before the reopen is not on the reopened request');
  _assertNotNull(spanishClaimLive_({ by: 'a@x', atMs: 140 }, 130), 'one after it stands');
  _assertTrue(spanishIsCourtesyOnly_('¡Muchas gracias! 🙏'), 'a thank-you is a courtesy');
  _assertTrue(spanishIsCourtesyOnly_('Thanks!\n\nOn Mon, Ana <m@x> wrote:\n> ¿algo más?'), 'quoted history is not new text');
  _assertFalse(spanishIsCourtesyOnly_('¿Todo bien?'), 'a question is a request, even in courtesy words');
  _assertFalse(spanishIsCourtesyOnly_('Gracias, TRX 123456'), 'a number is a request');
  _assertFalse(spanishIsCourtesyOnly_(''), 'an empty new text is a look, never a courtesy');
}

/** TC2-9 (Batch 14): every timesheet range read goes through ONE reader —
 *  against the real Timesheet, the TEST rep's rows come back filtered, once,
 *  and the builder reads through it with no archive failure. */
function test_c23_timesheetRangeReader() {
  _assertSuiteCaller_();
  _clearTestState(_TEST_INDIA_ID);
  try {
    _appendTestPunch(_TEST_INDIA_ID, _TEST_INDIA_NAME, _TEST_DATE_OLD, '09:00:00', 'IN', 'ClockIn');
    _appendTestPunch(_TEST_INDIA_ID, _TEST_INDIA_NAME, _TEST_DATE_OLD, '17:00:00', 'OUT', 'ClockOut');
    const read = timesheetRowsInRange_(_TEST_DATE_OLD, _TEST_DATE_OLD, { keep: function (r) { return String(r[ADP.EMP_ID]).trim() === _TEST_INDIA_ID; } });
    _assertEq(read.rows.length, 2, 'the TEST rep\'s two rows, filtered by `keep`, each once');
    _assertEq(read.archiveError, '', 'no archive failure');
    _assertEq(typeof timesheetArchiveReach_(getAdpSS_()), 'string', 'the archive reach is a date or empty');
    const emp = lookupEmployeeById_(_TEST_INDIA_ID);
    const ts = buildTimesheetForEmployee_(emp, _TEST_DATE_OLD, _TEST_DATE_OLD);
    _assertEq(ts.totalHours, 8, 'the builder reads the day through the reader');
    _assertEq(ts.archiveError, '', 'and ships no archive failure');
    const liveValues = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
    const again = timesheetRowsInRange_(_TEST_DATE_OLD, _TEST_DATE_OLD, { strict: true, liveValues: liveValues,
      keep: function (r) { return String(r[ADP.EMP_ID]).trim() === _TEST_INDIA_ID; } });
    _assertEq(again.rows.length, 2, 'a caller\'s own live values read the same rows (the export\'s path)');
  } finally {
    _clearTestState(_TEST_INDIA_ID);
  }
}

/** DRV-3 (Batch 12): an image stored in the KbImages tab is served back by
 *  key; the same bytes twice are one image. Against the KB FIXTURE — the tab
 *  is append-only, so the live KB must never carry test rows. */
function test_c23_kbImagesStoreAndRead() {
  _assertSuiteCaller_();
  return _withTestKb_(function () {
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const it = kbImageItem_('image/png', png, 'paste', kbSha256Hex_);
    const first = kbImagesStoreLocked_([it]);
    _assertEq(first.stored + first.reused, 1, 'stored (or already there from an earlier run)');
    _assertEq(kbImagesStoreLocked_([it]), { stored: 0, reused: 1 }, 'the same bytes twice are one image — append-only, never rewritten');
    const got = _asUser(_TEST_INDIA_EMAIL, function () { return getKbImages([it.key, 'kbimg-' + new Array(25).join('0')]); });
    _assertTrue(got && got.success, 'an employee reads article images');
    _assertEq(got.images[it.key], 'data:image/png;base64,' + png, 'served back whole, as a data URL');
    _assertEq(got.missing, ['kbimg-' + new Array(25).join('0')], 'an unknown key is missing, not failed');
  });
}
