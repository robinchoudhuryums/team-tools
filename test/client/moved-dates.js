'use strict';
// X2 (operator 2026-12-28; ST2, FO-28-11) — both harnesses, on another day.
//
//   node test/client/moved-dates.js                 45 days on, then the next Sunday
//   node test/client/moved-dates.js sunday          one of them
//   node test/client/moved-dates.js +45
//   node test/client/moved-dates.js 2027-02-28      any day — to repeat a failure
//
// 45 days on is past the 30-day windows and into another month: a test that ages.
// The next Sunday is what a run on a working day never sees. CI runs one job per
// day (.github/workflows/client-tests.yml, `moved-dates`), so a red job names its
// day, and so does the last line here. The clock is moved by clock-shift.js.
// Needs the dev dependencies (`npm ci`).
const path = require('path');
const { spawn } = require('child_process');

const HERE = __dirname;
const SUITES = [
  { name: 'pure harness', file: path.join(HERE, 'run.js') },
  { name: 'DOM harness', file: path.join(HERE, 'dom', 'runDom.js') },
];
const DEFAULT_DAYS = ['+45', 'sunday'];
const two = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());

/** The moment asked for: that day, at the time of day it is now. By the local
 *  calendar, never by adding 24 hours — across a clock change that is an hour
 *  out, and near midnight another day. */
function movedTo(asked, now) {
  const at = (y, m, d) => new Date(y, m, d, now.getHours(), now.getMinutes(), now.getSeconds());
  const days = (n) => at(now.getFullYear(), now.getMonth(), now.getDate() + n);
  if (asked === 'sunday') return days(7 - now.getDay());   // on a Sunday, the one after
  if (/^[+-]\d{1,4}$/.test(asked)) return days(Number(asked));
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(asked);
  const d = m && at(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (!d || iso(d) !== asked) throw new Error('not a day to run on (+45, sunday, or YYYY-MM-DD): "' + asked + '"');
  return d;
}

/** What one harness's run says. Passing takes all three: it exited clean, it
 *  printed a summary with no failure, and it ran on the day asked for. */
function verdict(day, r) {
  if (r.stderr.indexOf('[clock-shift] every clock reads ' + day + '\n') < 0) return { ok: false, why: 'it did not run on that day — not a result' };
  const sum = /^(\d+) passed, (\d+) failed\s*$/m.exec(r.stdout);
  if (!sum) return { ok: false, why: 'it stopped before its summary (exit ' + r.code + ')' };
  if (r.code !== 0 || sum[2] !== '0' || sum[1] === '0') return { ok: false, why: sum[0].trim() };
  return { ok: true, why: sum[0].trim() };
}

/** The failures alone — each name and up to 25 lines of its message, blank ones
 *  included (an assert's difference follows one). With none, the run died: the
 *  end of what it printed, and of what it complained of. */
function failureText(r) {
  const lines = r.stdout.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^ {2}✗ /.test(lines[i])) continue;
    const from = i;
    while (i + 1 < lines.length && i - from < 25 && !/^ {2}[✓✗] |^\d+ passed, /.test(lines[i + 1])) i++;
    out.push(lines.slice(from, i + 1).join('\n').trimEnd());
  }
  return (out.length ? out : lines.slice(-20).concat(r.stderr.split('\n').slice(-20))).join('\n').trim();
}

function runOne(suite, shift) {
  const env = Object.assign({}, process.env, {
    UMS_CLOCK_SHIFT_MS: String(shift),
    REQUIRE_DEPS: '1',
    NODE_OPTIONS: ((process.env.NODE_OPTIONS || '') + ' --require ' + JSON.stringify(path.join(HERE, 'clock-shift.js'))).trim(),
  });
  delete env.UMS_CLOCK_SHIFT_SEEN;
  return new Promise((resolve) => {
    const c = spawn(process.execPath, [suite.file], { env });
    const r = { code: null, stdout: '', stderr: '' };
    c.stdout.setEncoding('utf8').on('data', (s) => { r.stdout += s; });
    c.stderr.setEncoding('utf8').on('data', (s) => { r.stderr += s; });
    c.on('error', (e) => { r.stderr += String(e); resolve(r); });
    c.on('close', (code) => { r.code = code; resolve(r); });
  });
}

/** Every suite on every day, a day at a time. Returns true when all passed. */
async function main(asked, opts) {
  const suites = (opts && opts.suites) || SUITES, log = (opts && opts.log) || console.log;
  const now = new Date();
  const days = (asked.length ? asked : DEFAULT_DAYS).map((a) => movedTo(a, now));   // a day that is not one is refused before anything runs
  let ok = true;
  for (const to of days) {
    const day = iso(to), label = to.toLocaleDateString('en-US', { weekday: 'long' }) + ' ' + day;
    const runs = await Promise.all(suites.map((s) => runOne(s, to - now)));
    runs.forEach((r, i) => {
      const v = verdict(day, r);
      if (!v.ok) { ok = false; log(failureText(r) + '\n'); }
      log((v.ok ? 'PASS' : 'FAIL') + '  ' + suites[i].name + ' on ' + label + ': ' + v.why +
        (v.ok ? '' : '\n      repeat it: node test/client/moved-dates.js ' + day));
    });
  }
  return ok;
}

module.exports = { movedTo, verdict, failureText, main };
if (require.main === module) {
  main(process.argv.slice(2)).then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(String((e && e.message) || e)); process.exit(1); });
}
