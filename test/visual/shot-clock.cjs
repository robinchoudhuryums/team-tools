'use strict';
// X1 (operator 2026-12-28; FO-28-65, FO-28-87) — the ONE date the visual tools
// draw the app on. The page's clock was already frozen to an hour, but on the
// DAY the tool happened to run, so what a scenario drew depended on the calendar:
// the CI gate failed every Saturday and Sunday (Team Punches has no weekend
// punches, so there was no Edit button to check), and a low-contrast row could be
// measured on two days of twenty-nine.
//
// SHOT_DATE is an ordinary midweek working day, later than every date typed into
// mock.js and shoot.mjs (a pin holds that: move it on when a fixture needs a later
// one). UMS_SHOT_DATE=YYYY-MM-DD draws a whole run on another day. A scenario
// whose subject only exists on a working day names its own (`opts.day`), and
// keeps it whatever day the run is moved to. UMS_SHOT_DATE=weekend is the Sunday
// after SHOT_DATE: CI runs its gate on that day too (X2), so a fixed working day
// cannot hide what only a weekend shows. Derived, so it moves on with SHOT_DATE.
const SHOT_DATE = '2026-12-16';

/** Noon UTC on the day to draw; the caller sets the hour. Throws on a day that
 *  is not a real one — a run on some other date than the one asked for would be
 *  a result about nothing. */
function shotDate(day, env) {
  let asked = String(day || (env || process.env).UMS_SHOT_DATE || SHOT_DATE).trim();
  if (asked === 'weekend') {
    const sun = new Date(SHOT_DATE + 'T12:00:00Z');
    sun.setUTCDate(sun.getUTCDate() + 7 - sun.getUTCDay());
    asked = sun.toISOString().slice(0, 10);
  }
  const d = new Date(asked + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asked) || isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== asked) {
    throw new Error('not a date to draw on (YYYY-MM-DD, or "weekend"): "' + asked + '"');
  }
  return d;
}

module.exports = { SHOT_DATE, shotDate };
