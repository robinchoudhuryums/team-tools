/* The handbook app's training reminder emails (HB3.4, operator 2026-10-29:
 * "build them, off").
 *
 * OFF until the operator turns them on, in two steps: set the Script Property
 * HANDBOOK_REMINDERS to `on`, and run `installHandbookReminders` once from the
 * Apps Script editor (it installs ONE daily trigger, 8am in the project's
 * timezone, replacing any earlier one). While the property is anything but
 * `on`, the daily run sends nothing and says so.
 *
 * A run emails each reader who has an OVERDUE plan — on a weekday only (26post
 * R8: Saturday and Sunday send nothing; FO-26-49: nor a company holiday, from
 * the copy Team Tools keeps in KbSearchConfig, refreshed nightly) — one email per person per day at most (HANDBOOK_REMINDERS_LAST records who was sent one today), the
 * plans' titles and due dates, and a link to the handbook. The email carries no
 * quiz answers and nothing typed by the reader. It counts against the deploying
 * account's daily email allowance, which Team Tools shares while the app runs
 * as the same account (HB7.1 moves it).
 *
 * Cycle 26 F54: every run ends by recording what it did in
 * HANDBOOK_REMINDERS_OUTCOME (a trigger's return value reaches nobody), which
 * Team progress shows; the sent list is written as the run goes, in pieces a
 * Script Property can hold; one run at a time; and the link is the app's
 * /exec address (HANDBOOK_URL overrides it).
 *
 * Both functions are reachable by google.script.run (no trailing `_` — g143),
 * so both REFUSE any caller but the owner: under "Execute as me" the effective
 * user is always the deployer, and the active user is the person calling — the
 * same address only for the owner, or for a trigger the owner installed (g26). */

const HB_REMINDERS_PROP = 'HANDBOOK_REMINDERS';
const HB_REMINDERS_LAST_PROP = 'HANDBOOK_REMINDERS_LAST';
const HB_REMINDERS_OUTCOME_PROP = 'HANDBOOK_REMINDERS_OUTCOME';
const HB_REMINDERS_RUNNING_PROP = 'HANDBOOK_REMINDERS_RUNNING';
const HB_URL_PROP = 'HANDBOOK_URL';
const HB_REMINDERS_HANDLER = 'hbSendTrainingReminders';
const HB_REMINDERS_HOUR = 8;
const HB_REMINDERS_PIECE = 8000;       // characters of addresses per property — a value holds about 9 KB (g07)
const HB_REMINDERS_PIECES_MAX = 20;    // so the day's list holds about 160 KB of addresses; past it the run says so
const HB_REMINDERS_SAVE_EVERY = 25;    // the sent list is written after this many emails, and at the end
const HB_REMINDERS_LEASE_MS = 900000;  // a run's claim, fifteen minutes — longer than a run can last
// FO-26-95 (operator 2026-12-09): Apps Script ends an execution at six minutes,
// so a run whose record still says `running` past this was CUT OFF — its claim
// is released early, the next run says so, and the admins are emailed.
const HB_REMINDERS_RUN_MAX_MS = 420000;
// Cycle 28 F62(a): how long the daily run waits for the lock before it calls the
// handbook busy. A reader's sign-off or quiz holds it for a moment; the trigger
// has the time to wait, where a page does not (HB_LOCK_WAIT_MS).
const HB_REMINDERS_CLAIM_WAIT_MS = 60000;
// FO-26-49 (26post): Team Tools refreshes its copy of the company holidays
// nightly; one older than this is not trusted (the nightly job has stopped).
const HB_HOLIDAY_MIRROR_MAX_DAYS = 7;

/** Are reminder emails on? Only the exact word `on`. */
function hbRemindersOn_() {
  return String(PropertiesService.getScriptProperties().getProperty(HB_REMINDERS_PROP) || '').trim().toLowerCase() === 'on';
}
/** The owner, or a trigger the owner installed — never another reader. */
function hbOwnerCall_() {
  let active = '', effective = '';
  try { active = hbEmail_(Session.getActiveUser().getEmail()); } catch (e) { active = ''; }
  try { effective = hbEmail_(Session.getEffectiveUser().getEmail()); } catch (e) { effective = ''; }
  return !!active && active === effective;
}
/** PURE — who to email today: each person with an overdue plan, unless they
 *  were already emailed today. `overdue` maps email → [plans]; `last` maps
 *  email → the day they were last sent one. */
function hbReminderPicks_(overdue, last, today) {
  return Object.keys(overdue || {}).filter(function (e) { return (overdue[e] || []).length && (last || {})[e] !== today; }).sort();
}
/** PURE — the email's HTML: escaped plan titles and due dates, and the link. */
function hbReminderHtml_(name, plans, url) {
  const rows = plans.map(function (p) {
    return '<li><b>' + esc_(p.title) + '</b>' + (p.due ? ' — due ' + esc_(p.due) : '') + ' (' + p.done + ' of ' + p.total + ' done)</li>';
  }).join('');
  return '<p>Hi ' + esc_(name) + ',</p><p>Your handbook training is overdue:</p><ul>' + rows + '</ul>' +
    (url ? '<p><a href="' + esc_(url) + '">Open the handbook</a> → Training.</p>' : '<p>Open the handbook → Training.</p>') +
    '<p style="color:#666;font-size:12px">An automatic reminder from the UMS Handbook.</p>';
}
/** PURE — the address a reader can open: the HANDBOOK_URL property when it is
 *  an https address, else the service's own with a head (`/dev`) ending made
 *  the deployed one — a /dev link opens only for the project's editors. */
function hbAppUrl_(prop, serviceUrl) {
  const p = String(prop || '').trim();
  if (/^https:\/\/\S+$/.test(p)) return p;
  return String(serviceUrl || '').trim().replace(/\/dev$/, '/exec');
}
/** PURE — the day's sent list as the pieces to store: [] when it will not fit
 *  in `maxPieces`. Addresses hold no comma, so they join with one. */
function hbReminderPieces_(emails, pieceChars, maxPieces) {
  const pieces = [];
  let cur = '';
  (emails || []).forEach(function (e) {
    if (cur && cur.length + 1 + e.length > pieceChars) { pieces.push(cur); cur = ''; }
    cur = cur ? cur + ',' + e : e;
  });
  if (cur) pieces.push(cur);
  return pieces.length > maxPieces ? [] : pieces;
}
/** Who was sent a reminder on `today`: { email: today }. The head property is
 *  {day, pieces}; a list from another day, or one that will not read, is
 *  nobody. An older deploy's {email: day} map is read as it was. */
function hbRemindersLast_(props, today) {
  const out = {};
  let head = null;
  try { head = JSON.parse(props.getProperty(HB_REMINDERS_LAST_PROP) || 'null'); } catch (e) { head = null; }
  if (!head || typeof head !== 'object') return out;
  if (typeof head.day !== 'string') {   // the shape before F54
    Object.keys(head).forEach(function (e) { if (head[e] === today) out[e] = today; });
    return out;
  }
  if (head.day !== today) return out;
  for (let i = 1; i <= (Number(head.pieces) || 0); i++) {
    String(props.getProperty(HB_REMINDERS_LAST_PROP + '_' + i) || '').split(',').forEach(function (e) { if (e) out[e] = today; });
  }
  return out;
}
/** Record who has been sent one today. true when stored; false when the list
 *  is too long to keep or a write failed (the outcome then says a second run
 *  today could email people again). Pieces first, the head last, so a head
 *  never names a piece that is not there. */
function hbRemindersLastSave_(props, today, emails) {
  const pieces = hbReminderPieces_(emails, HB_REMINDERS_PIECE, HB_REMINDERS_PIECES_MAX);
  if (emails.length && !pieces.length) return false;
  try {
    let before = 0;
    try { const h = JSON.parse(props.getProperty(HB_REMINDERS_LAST_PROP) || 'null'); before = h && typeof h.day === 'string' ? Number(h.pieces) || 0 : 0; } catch (e) { before = 0; }
    pieces.forEach(function (p, i) { props.setProperty(HB_REMINDERS_LAST_PROP + '_' + (i + 1), p); });
    props.setProperty(HB_REMINDERS_LAST_PROP, JSON.stringify({ day: today, pieces: pieces.length }));
    for (let i = pieces.length + 1; i <= before; i++) props.deleteProperty(HB_REMINDERS_LAST_PROP + '_' + i);
    return true;
  } catch (e) {
    console.warn('Could not record the reminders sent: ' + e.message);
    return false;
  }
}
/** PURE (Node-pinned) — 26post R8 (operator 2026-12-03, FO-26-31): is
 *  `iso` a day the reminders go out? Monday to Friday, as Team Tools' routine
 *  mail (`mailRunPlan_`). The company holidays are checked apart, from Team
 *  Tools' copy (`hbHolidaysKnown_`, FO-26-49) — this project cannot read the
 *  CDR Report. A date that is not a date sends — a calendar slip must never
 *  silence the mail. */
function hbReminderWorkday_(iso) {
  const s = String(iso || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return true;
  const d = new Date(s + 'T12:00:00Z');
  if (isNaN(d.getTime())) return true;
  const dow = d.getUTCDay();
  return dow !== 0 && dow !== 6;
}
/** PURE (Node-pinned) — FO-26-49 (26post, operator 2026-12-08): the company
 *  holidays Team Tools copies into KbSearchConfig (`kbHolidayMirror_`), read
 *  for `todayIso`. {known, dates: {iso: true}, source, why}: not known when the
 *  copy is missing, malformed, from the future or older than
 *  HB_HOLIDAY_MIRROR_MAX_DAYS — then the run sends on a weekday as before and
 *  SAYS the holidays were not known (never read as "no holiday", INV-187).
 *  FO-28-67: a copy whose source is 'unreadable' (Team Tools could not read
 *  the Company Holidays tab) is not known either — Team Tools' own routine mail
 *  goes out on weekdays then (F31), and so do these, with the reason. */
function hbHolidaysKnown_(h, todayIso) {
  const out = { known: false, dates: {}, source: '', why: '' };
  if (!h || !Array.isArray(h.dates) || !/^\d{4}-\d{2}-\d{2}$/.test(String(h.checked || ''))) {
    out.why = 'Team Tools has not copied them here yet';
    return out;
  }
  const age = Math.round((Date.parse(String(todayIso) + 'T12:00:00Z') - Date.parse(h.checked + 'T12:00:00Z')) / 86400000);
  if (!(age >= 0) || age > HB_HOLIDAY_MIRROR_MAX_DAYS) {
    out.why = 'Team Tools\' copy was last refreshed ' + h.checked;
    return out;
  }
  if (h.source === 'unreadable') {
    out.why = 'Team Tools could not read the company holiday calendar' + (h.why ? ': ' + String(h.why).slice(0, 160) : '');
    return out;
  }
  h.dates.forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(String(d))) out.dates[d] = true; });
  out.known = true;
  out.source = h.source === 'company' ? 'company' : 'federal';
  return out;
}
/** The last run's outcome, for Team progress: {} when none is on record. */
function hbRemindersOutcome_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(HB_REMINDERS_OUTCOME_PROP) || '{}') || {}; } catch (e) { return {}; }
}
/** Record a run's outcome and hand it back. Best-effort: a property that
 *  cannot be written must not hide what the run did from the editor's log. */
function hbRemindersStamp_(props, out) {
  const rec = Object.assign({ at: Date.now() }, out);
  try { props.setProperty(HB_REMINDERS_OUTCOME_PROP, JSON.stringify(rec).slice(0, 8000)); } catch (e) { console.warn('Could not record the reminder run: ' + e.message); }
  return out;
}

/** PURE (Node-pinned) — F60 (Cycle 28): what a run that SENDS NOTHING (off, a
 *  weekend, a holiday) may write over the last record. Those early returns
 *  stamped their own outcome first, so Friday's cut-off run — a record still
 *  `running` — was replaced on Saturday by `idle`, and Monday's run found
 *  nothing to report. Returns {write, pending}:
 *   · the record is `running` and NOT yet past any execution's length → another
 *     run is in progress: write nothing (it records its own outcome);
 *   · the record is a cut-off run, or already carries one that has not been
 *     reported (`cutOffPending`) → write, and carry its start time forward;
 *   · anything else → write, nothing to carry. */
function hbQuietRunKeeps_(prev, nowMs) {
  const p = prev || {};
  if (hbRunCutOff_(p, nowMs)) return { write: true, pending: Number(p.at) };
  if (p.status === 'running') return { write: false, pending: 0 };
  return { write: true, pending: Number(p.cutOffPending) > 0 ? Number(p.cutOffPending) : 0 };
}
/** F60 — record a quiet run (see hbQuietRunKeeps_) and hand its outcome back. */
function hbRemindersQuietStamp_(props, out) {
  const keep = hbQuietRunKeeps_(hbRemindersOutcome_(), Date.now());
  if (!keep.write) return out;
  if (keep.pending) out.cutOffPending = keep.pending;
  return hbRemindersStamp_(props, out);
}
/** PURE (Node-pinned) — FO-26-95: was the run this record describes cut off?
 *  A record still `running` longer than any execution can last. */
function hbRunCutOff_(o, nowMs) {
  return !!o && o.status === 'running' && Number(o.at) > 0 && nowMs - Number(o.at) > HB_REMINDERS_RUN_MAX_MS;
}
/** PURE (Node-pinned) — FO-26-95: should the handbook admins hear about this
 *  run? A failed or partial run, or one that found the run before it cut off. */
function hbRemindersNeedAlert_(out) {
  return !!out && (out.status === 'failed' || out.status === 'partial' || !!out.previousCutOff);
}
/** PURE (Node-pinned) — the admins' email: the status, the counts and the
 *  reason, never a reader's address (the counts are enough to act on). */
function hbRemindersAlertText_(out, url) {
  const n = function (v) { return Number(v) || 0; };
  const lines = ['The handbook\'s daily training-reminder run ' + (out.status === 'failed' ? 'failed' : (out.status === 'partial' ? 'finished with problems' : 'ran')) + '.'];
  if (out.status !== 'failed' || out.sent != null) lines.push(n(out.sent) + ' sent, ' + n(out.failed) + ' could not be sent, ' + n(out.overdue) + ' people overdue.');
  if (out.error) lines.push('Reason: ' + String(out.error).slice(0, 300));
  if (out.notRecorded) lines.push('Who was emailed today could not be recorded, so a second run today may email them again.');
  if (out.previousCutOff) lines.push('The run before it, started ' + new Date(Number(out.previousCutOff)).toISOString().replace('T', ' ').slice(0, 16) + ' UTC, was cut off before it finished — anyone it had not reached was emailed by this run.');
  lines.push('Team progress in the handbook shows the last run' + (url ? ': ' + url : '.'));
  return lines.join('\n\n');
}
/** FO-26-95 — email the handbook admins about a run that needs a look, and
 *  say on the record whether that worked. Never throws. */
function hbRemindersAlert_(out, url) {
  if (!hbRemindersNeedAlert_(out)) return out;
  try {
    const to = hbAdmins_();
    if (!to.length) { out.alert = 'none'; return out; }
    MailApp.sendEmail({ to: to.join(','), subject: 'Handbook reminders: ' + (out.status === 'failed' ? 'the run failed' : (out.status === 'partial' ? 'the run had problems' : 'a run was cut off')), body: hbRemindersAlertText_(out, url) });
    out.alert = 'sent';
  } catch (err) { out.alert = 'failed: ' + String(err && err.message || err).slice(0, 200); }
  return out;
}

/** The daily run (the trigger's handler). Owner-only; sends nothing while
 *  reminders are off. Every path past the owner check records its outcome
 *  (F54): status ok | partial | failed | off, with the counts and the reason
 *  — and `running` from its start, which is what a run cut off leaves behind. */
function hbSendTrainingReminders() {
  if (!hbOwnerCall_()) return { error: 'Only the handbook\'s owner can run this.' };
  const props = PropertiesService.getScriptProperties();
  // F60 (Cycle 28): the three returns below send nothing, and must not write
  // over a run that was cut off — hbRemindersQuietStamp_ carries it forward
  // (`cutOffPending`) until a run that sends can tell the admins.
  if (!hbRemindersOn_()) return hbRemindersQuietStamp_(props, { status: 'off', skipped: 'Reminders are off — set ' + HB_REMINDERS_PROP + ' to on.' });
  // 26post R8 (FO-26-31): not on a weekend. Nothing is owed for the day: the
  // next workday's run emails everyone still overdue.
  if (!hbReminderWorkday_(hbDay_(new Date()))) return hbRemindersQuietStamp_(props, { status: 'idle', skipped: 'Not sent on a weekend — reminders go out Monday to Friday.' });
  // FO-26-49: nor on a company holiday, from Team Tools' copy of the calendar.
  let hol;
  try { hol = hbHolidaysKnown_(hbSearchConfig_().holidays, hbDay_(new Date())); }
  catch (e) { hol = { known: false, dates: {}, why: 'the copy could not be read: ' + String(e && e.message || e) }; }
  if (hol.dates[hbDay_(new Date())]) return hbRemindersQuietStamp_(props, { status: 'idle', holiday: true, skipped: 'Not sent on a company holiday.' });
  const holNote = hol.known ? (hol.source === 'federal' ? { holidaysFederal: true } : {}) : { holidaysUnknown: hol.why };
  // One run at a time: a claim taken under the lock, held past it. Two runs at
  // once (the trigger and a press in the editor) each read the sent list
  // before the other wrote it, and emailed everyone twice.
  let claimed = false, claim, previousCutOff = 0;
  try {
    claim = hbWithLock_(function () {
      const until = Number(props.getProperty(HB_REMINDERS_RUNNING_PROP)) || 0;
      // FO-26-95: a claim whose run was cut off is released early — its record
      // still says `running` past any execution's length.
      const prev = hbRemindersOutcome_();
      const cut = hbRunCutOff_(prev, Date.now());
      if (until > Date.now() && !cut) return { success: false, running: true };
      if (cut) previousCutOff = Number(prev.at);
      else if (Number(prev.cutOffPending) > 0) previousCutOff = Number(prev.cutOffPending);   // F60: carried over the days nothing was sent
      props.setProperty(HB_REMINDERS_RUNNING_PROP, String(Date.now() + HB_REMINDERS_LEASE_MS));
      return { success: true };
    }, HB_REMINDERS_CLAIM_WAIT_MS);   // Cycle 28 F62(a): a trigger can wait out a reader's sign-off
  } catch (err) { claim = { success: false, error: 'The run could not be started: ' + String(err && err.message || err) }; }
  let url = '';
  try { url = hbAppUrl_(props.getProperty(HB_URL_PROP), ScriptApp.getService().getUrl() || ''); } catch (e) { url = ''; }
  // FO-26-95: every ending that needs a look emails the admins, then is recorded.
  const finish = function (out) {
    if (previousCutOff) out.previousCutOff = previousCutOff;
    return hbRemindersStamp_(props, hbRemindersAlert_(out, url));
  };
  if (!claim.success) {
    // The other run records its own outcome; this one must not write over it.
    if (claim.running) return { skipped: 'Another reminder run is in progress.' };
    // Cycle 28 F62(a): a BUSY lock is not proof of anything — the claim could
    // not even look. Stamped `failed`, it emailed the admins and wrote over a
    // record still `running` from a run in progress. While that record stands
    // (not yet cut off), this run steps aside like a run that saw the claim.
    if (claim.busy) {
      const cur = hbRemindersOutcome_();
      if (cur && cur.status === 'running' && !hbRunCutOff_(cur, Date.now())) return { skipped: 'The handbook was busy, and another reminder run is recorded as in progress.' };
    }
    return finish({ status: 'failed', error: claim.error });
  }
  claimed = true;
  // A run the platform cuts off records nothing more, so it says it started.
  hbRemindersStamp_(props, { status: 'running' });
  try {
    const st = hbStore_();
    if (st.error) return finish({ status: 'failed', error: st.error });
    const people = hbPeopleRead_(st.ss, false), admins = hbAdmins_(), plans = hbPlanRows_(st.ss).rows;
    const ctx = hbProgressCtx_(st.ss);
    const overdue = {};
    people.forEach(function (p) {
      const late = hbPlansFor_(plans, people, admins, p.email).map(function (pl) { return hbPlanProgress_(ctx, pl, p.email); })
        .filter(function (pl) { return pl.overdue; });
      if (late.length) overdue[p.email] = late;
    });
    const last = hbRemindersLast_(props, ctx.today);
    const picks = hbReminderPicks_(overdue, last, ctx.today);
    let sent = 0, firstError = '', saved = true;
    const failed = [];
    const save = function () { saved = hbRemindersLastSave_(props, ctx.today, Object.keys(last).sort()) && saved; };
    picks.forEach(function (email) {
      try {
        MailApp.sendEmail({ to: email, subject: 'Handbook training overdue', htmlBody: hbReminderHtml_(hbNameOf_(email), overdue[email], url) });
        last[email] = ctx.today; sent++;
        if (sent % HB_REMINDERS_SAVE_EVERY === 0) save();   // a run that is cut off has still recorded these
      } catch (err) {
        failed.push(email);
        if (!firstError) firstError = String(err && err.message || err);
        console.warn('Reminder to one reader failed: ' + err.message);
      }
    });
    if (sent) save();
    const out = Object.assign({ status: failed.length || !saved ? (sent || !failed.length ? 'partial' : 'failed') : 'ok',
      sent: sent, failed: failed.length, overdue: Object.keys(overdue).length }, holNote);   // FO-26-49
    if (firstError) out.error = firstError;
    if (!saved) out.notRecorded = true;   // who was sent one today could not be kept: a second run today may email them again
    return finish(out);
  } catch (err) {
    return finish({ status: 'failed', error: String(err && err.message || err) });
  } finally {
    if (claimed) { try { props.deleteProperty(HB_REMINDERS_RUNNING_PROP); } catch (e) {} }
  }
}

/** Install the daily trigger (run once from the editor, as the owner). Any
 *  earlier trigger for the handler is replaced, so running it twice is safe. */
function installHandbookReminders() {
  if (!hbOwnerCall_()) return { error: 'Only the handbook\'s owner can run this.' };
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === HB_REMINDERS_HANDLER) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger(HB_REMINDERS_HANDLER).timeBased().everyDays(1).atHour(HB_REMINDERS_HOUR).create();
  return { installed: true, on: hbRemindersOn_() };
}
