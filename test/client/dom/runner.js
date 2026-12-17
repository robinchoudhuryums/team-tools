'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// The DOM harness's runner: sections, tests, one at a time, a summary line.
//
// F66(c) (Cycle 28). It lived inline in runDom.js and had one silent way to end:
// a test whose promise never settles, with nothing else for node to wait on.
// The event loop empties, node exits — with status 0 and no summary — so CI's
// DOM step went green having run part of the suite, and only counts.mjs, which
// asks for the summary line, would have noticed. Two guards now:
//
//   - a per-test TIMEOUT (DOM_TEST_TIMEOUT_MS, default 60 s) for a test that
//     hangs while something else keeps node alive — a live interval, a socket:
//     it fails by name and the run goes on;
//   - a beforeExit GUARD for the case above, where nothing keeps node alive (the
//     timeout's own timer is unref'd, so it does not hold the loop open and the
//     guard sees the stop at once): it names the test that never settled, prints
//     NO summary line, and exits 1.
//
// It is a module so the pure harness can drive it (run.js, F66c) without
// booting jsdom: runDom.js is minutes, the runner is milliseconds.
// ─────────────────────────────────────────────────────────────────────────────

// Captured at load: a test may replace the global timers (fake clocks), and the
// runner's own timeout must be the real one.
const REAL_SET_TIMEOUT = setTimeout, REAL_CLEAR_TIMEOUT = clearTimeout;

function createRunner(opts) {
  opts = opts || {};
  const log = opts.log || ((s) => console.log(s));
  const env = opts.env || process.env;
  const proc = opts.process || process;
  const timeoutMs = Number(opts.timeoutMs || env.DOM_TEST_TIMEOUT_MS) || 60000;
  const tests = [];
  const state = { pass: 0, fail: 0, current: null, finished: false };

  function section(name) { tests.push({ section: name }); }
  function test(name, fn) { tests.push({ name, fn }); }

  function withTimeout_(fn) {
    let id;
    const limit = new Promise((_, reject) => {
      id = REAL_SET_TIMEOUT(() => reject(new Error('timed out after ' + timeoutMs + ' ms — the test never settled (DOM_TEST_TIMEOUT_MS)')), timeoutMs);
      if (id && typeof id.unref === 'function') id.unref();
    });
    // fn is called NOW, as `await t.fn()` called it — never a tick later.
    let run;
    try { run = Promise.resolve(fn()); } catch (e) { run = Promise.reject(e); }
    return Promise.race([run, limit]).finally(() => REAL_CLEAR_TIMEOUT(id));
  }

  // The guard. `beforeExit` fires only when the loop has emptied — during a
  // test, that means the test can never settle.
  proc.on('beforeExit', () => {
    if (state.finished) return;
    log('\n  ✗ ' + (state.current || '(before the first test)') +
      '\n      the DOM harness STOPPED: this test\'s promise never settled and nothing was left to wait on.' +
      '\n      No summary — this is not a harness result. ' + state.pass + ' passed and ' + state.fail + ' failed before it.');
    proc.exitCode = 1;
    proc.exit(1);
  });

  async function runAll() {
    // Cycle 26 (Batch 8 follow-on 10): DOM_ONLY=<regex> runs only the tests whose
    // NAME matches. It exists for bite-checks (`scripts/bite.sh --dom --only`):
    // a mutation is checked against the drive that should catch it, and a full
    // run per mutation is minutes. It is NEVER a harness result — the summary
    // line says SUBSET, `counts.mjs` clears the variable for its own run, and a
    // pattern that is not a regex, or matches no test, is refused: an empty
    // subset would otherwise be "0 failed".
    let only = null;
    if (env.DOM_ONLY) {
      try { only = new RegExp(env.DOM_ONLY); }
      catch (e) { log('DOM_ONLY is not a regular expression (' + e.message + ') — nothing was run'); state.finished = true; proc.exit(2); return state; }
      if (!tests.some((t) => t.name && only.test(t.name))) { log('DOM_ONLY matched no test — nothing was run'); state.finished = true; proc.exit(2); return state; }
    }
    const total = tests.filter((t) => t.name).length;
    for (const t of tests) {
      if (t.section) { if (!only) log('\n' + t.section); continue; }
      if (only && !only.test(t.name)) continue;
      state.current = t.name;
      try { await withTimeout_(t.fn); state.pass++; log('  ✓ ' + t.name); }
      catch (e) { state.fail++; log('  ✗ ' + t.name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n      ') : e)); }
    }
    state.current = null;
    state.finished = true;
    log('\n' + state.pass + ' passed, ' + state.fail + ' failed' + (only ? ' — SUBSET: ' + (state.pass + state.fail) + ' of ' + total + ' tests (DOM_ONLY), not a harness result' : ''));
    if (state.fail > 0) proc.exit(1);
    return state;
  }

  return { section, test, runAll, state, tests };
}

module.exports = { createRunner };
