'use strict';
// X2 (operator 2026-12-28; ST2, FO-28-11) — a preload that moves the clock a
// harness reads: `node -r ./test/client/clock-shift.js test/client/run.js` with
// UMS_CLOCK_SHIFT_MS set. Use moved-dates.js, which works out the shift from a
// date and reads the result; this file is the mechanism.
//
// A test that types a date and compares it with the real "today" passes on the
// day it is written and fails later, on a commit that has nothing to do with it.
// Only a moved clock finds one. There are THREE clocks, and moving one leaves the
// others on today:
//   - this realm's Date (the harness's own code);
//   - each vm context's (the server and the pure client helpers);
//   - each jsdom window's (the app the DOM harness boots).
// `new Date()`, `Date()` and `Date.now()` move; a date built from a value does not.
//
// It REFUSES to go on unless it can see all three moved. A Node or jsdom release
// that makes its contexts some other way would otherwise turn the moved run into
// a second run on today, and it would pass.
const vm = require('vm');

const OFF = Number(process.env.UMS_CLOCK_SHIFT_MS);
if (!process.env.UMS_CLOCK_SHIFT_MS || !Number.isFinite(OFF)) {
  throw new Error('clock-shift: UMS_CLOCK_SHIFT_MS is not a number of milliseconds: "' + (process.env.UMS_CLOCK_SHIFT_MS || '') + '"');
}
const realNow = Date.now;   // kept: what "moved" is measured against

const SRC = '(' + function (off) {
  const Real = Date, now = Real.now;
  function Moved(...a) {
    if (!new.target) return new Moved().toString();
    return Reflect.construct(Real, a.length ? a : [now.call(Real) + off], new.target);
  }
  Object.setPrototypeOf(Moved, Real);        // parse, UTC
  Moved.prototype = Real.prototype;          // a date made either way is an instance of both
  Object.defineProperty(Moved.prototype, 'constructor', { value: Moved, configurable: true, writable: true });
  Moved.now = function () { return now.call(Real) + off; };
  Object.defineProperty(globalThis, 'Date', { value: Moved, configurable: true, writable: true });
}.toString() + ')(' + OFF + ')';

vm.runInThisContext(SRC);

const createContext = vm.createContext;
vm.createContext = function (o, ...rest) {
  // A sandbox handed its own Date (often this realm's, already moved) keeps it.
  const own = o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, 'Date');
  const fresh = !(o && typeof o === 'object' && vm.isContext(o));
  const ctx = createContext.call(vm, o, ...rest);
  if (!own && fresh) vm.runInContext(SRC, ctx);
  return ctx;
};
// Node's own runInNewContext makes its context without going through the line above.
vm.runInNewContext = function (code, o, opts) { return vm.runInContext(code, vm.createContext(o || {}), opts); };

/** The clocks that did not move, by name. */
function unmoved() {
  const near = (t) => Math.abs(t - (realNow() + OFF)) < 60000;
  const { JSDOM } = require('jsdom');
  const seen = {
    "this realm's": () => Date.now(),
    "a vm context's": () => vm.runInContext('new Date().getTime()', vm.createContext({})),
    "a new context's": () => vm.runInNewContext('Date.now()'),
    "a jsdom window's": () => vm.runInContext('Date.now()', new JSDOM('', { runScripts: 'outside-only' }).getInternalVMContext()),
  };
  return Object.keys(seen).filter((k) => !near(seen[k]()));
}

// Once per run: a process a test starts inherits the shift (NODE_OPTIONS) and
// this mark, and says nothing — some tests read a child's output.
if (!process.env.UMS_CLOCK_SHIFT_SEEN) {
  const left = unmoved();
  if (left.length) {
    throw new Error('clock-shift: REFUSED — ' + left.join(' and ') + ' clock did not move, so this run would test today and pass. See test/client/clock-shift.js.');
  }
  process.env.UMS_CLOCK_SHIFT_SEEN = '1';
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  process.stderr.write('[clock-shift] every clock reads ' + d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + '\n');
}
