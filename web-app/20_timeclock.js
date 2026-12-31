// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 20_timeclock.js
//  Time Clock: punches, the timesheet, time off and PTO, accrual, shifts and
//  breaks, coverage, punctuality, the ADP export and the manager day editor.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/** Parse the optional column-Q accrual rate — PTO HOURS earned per
 *  CONFIG.PTO_ACCRUAL_BASIS_HOURS hours worked (3.08 per 80 for the PH team).
 *  Fail-safe: a typo'd cell degrades to null = no accrual (the
 *  parseShiftOverride_ posture). The 40 ceiling is a sanity bound — half the
 *  basis would already be an extraordinary policy. */
function empPtoAccrual_(cell) {
  // Parse the FIRST numeric token, not a digit-strip. The old strip form was
  // safe only while the natural annotation carried no digits ("1.25 d/mo");
  // under the hours rule the obvious way to write this cell is "3.08 h/80h",
  // which digit-stripping turns into 3.0880 → parseFloat 3.088 — a silently
  // WRONG rate feeding real balance credits. Caught by the pin, fixed here.
  const m = /(\d+(?:\.\d+)?)/.exec(String(cell == null ? '' : cell));
  const n = m ? parseFloat(m[1]) : NaN;
  return (isFinite(n) && n > 0 && n <= 40) ? n : null;
}
/** PURE (Node-pinned): the days of PTO earned by `hoursWorked` at
 *  `ratePerBasis` hours per `basisHours` worked, converted to the DAYS the
 *  balance column stores. Returns {ptoHours, days} at 2dp, or null when any
 *  input is unusable — a caller must never turn "cannot compute" into 0
 *  (INV-187 / the INV-176 lesson). Zero hours worked is a legitimate 0. */
function accrualDaysForHours_(hoursWorked, ratePerBasis, basisHours, hoursPerDay) {
  // null / undefined / '' must NOT reach Number() — it coerces them to 0, which
  // is indistinguishable from a real "worked nothing" month and would be
  // credited (and audited) as an earned zero rather than an unreadable one
  // (INV-176 / INV-187). A genuine 0 stays valid below.
  if (hoursWorked === null || hoursWorked === undefined || hoursWorked === '') return null;
  const h = Number(hoursWorked), r = Number(ratePerBasis);
  const b = Number(basisHours), d = Number(hoursPerDay);
  if (!isFinite(h) || h < 0) return null;
  if (!isFinite(r) || r <= 0) return null;
  if (!isFinite(b) || b <= 0) return null;
  if (!isFinite(d) || d <= 0) return null;
  const ptoHours = h * (r / b);
  return { ptoHours: +ptoHours.toFixed(2), days: +(ptoHours / d).toFixed(2) };
}
/** Coercion-safe read of the column-R 'yyyy-MM' stamp: Sheets may coerce it
 *  to a Date (the normalizeDate_ class), and a coerced-then-cached copy reads
 *  back as 'yyyy-MM-dd' — both recover to the leading yyyy-MM. Garbage → ''. */
function accrualStampYm_(cell) {
  if (cell instanceof Date) return normalizeDate_(cell).slice(0, 7);
  const m = /^(\d{4}-\d{2})/.exec(String(cell == null ? '' : cell).trim());
  return m ? m[1] : '';
}
/** PURE (25post) — the plan for a rep whose column-R stamp reads blank. With a
 *  credit on record (`historyYm`, the newest month a PtoAccrualCredit row paid
 *  for) the plan runs from it, exactly as an intact stamp would; without one it
 *  is the enable-time seed. A stamp that reads is never second-guessed. */
function accrualStampRecovery_(stampYm, historyYm, nowYm) {
  if (stampYm) return { recoveredFrom: '', plan: null };
  const h = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(historyYm || '')) ? String(historyYm) : '';
  if (!h) return { recoveredFrom: '', plan: null };
  const plan = accrualMonthsToCredit_(h, nowYm);
  return plan ? { recoveredFrom: h, plan: plan } : { recoveredFrom: '', plan: null };
}
/** PURE (25post) — one chunk of the credit-history walk. `rows` are AuditLog
 *  rows in sheet order (the walk feeds chunks newest-first and reads each one
 *  bottom-up); `state` = {ids: {id: true}, best: {id: ym}} is updated in place.
 *  The newest month a rep's rows name wins, NOT the newest row's month — a
 *  top-up for an older month is often the newest row. A rep is settled once the
 *  walk is older than the 1st of best+2 (less two days of timezone margin):
 *  month best+1 can only have been credited on or after its own month ended, so
 *  nothing older can name a later month. Returns true once every rep with a hit
 *  is settled AND no rep is still unfound — or false to read the next chunk. */
function accrualHistoryScan_(rows, state) {
  const settledBefore = function (ym) {
    const m = /^(\d{4})-(\d{2})$/.exec(ym);
    let y = +m[1], mo = +m[2] + 2;
    while (mo > 12) { mo -= 12; y += 1; }
    return addDaysIso_(y + '-' + String(mo).padStart(2, '0') + '-01', -2);
  };
  const ids = Object.keys(state.ids);
  const allSettled = function (tsDay) {
    return ids.every(function (id) { return state.best[id] && tsDay && tsDay < settledBefore(state.best[id]); });
  };
  for (let i = rows.length - 1; i >= 0; i--) {
    const tsDay = String(normalizeAuditTs_(rows[i][AUDIT.TS]) || '').slice(0, 10);
    if (allSettled(tsDay)) return true;
    if (String(rows[i][AUDIT.ACTION]).trim() !== 'PtoAccrualCredit') continue;
    const id = String(rows[i][AUDIT.EMP_ID]).trim();
    if (!state.ids[id]) continue;
    const led = parseAccrualLedger_(rows[i][AUDIT.NOTES]);
    if (!led) continue;
    led.months.forEach(function (ym) { if (!state.best[id] || ym > state.best[id]) state.best[id] = ym; });
  }
  return false;
}
/** 25post — the newest month each rep has been credited for, for a rep whose
 *  column R reads blank: the per-rep side ledger (newest 12 months) and the
 *  WHOLE AuditLog, read newest-first in ledger-sized chunks and stopped as soon
 *  as every rep is settled. Only a blank stamp calls it, so the full walk is the
 *  rare path. Throws on a failed read — the caller must not seed on "unknown". */
function accrualCreditHistory_(ids) {
  const state = { ids: {}, best: {} };
  (ids || []).forEach(function (id) { if (id) state.ids[String(id)] = true; });
  const side = readAccrualSideLedger_();
  Object.keys(state.ids).forEach(function (id) {
    Object.keys((side.byEmp && side.byEmp[id]) || {}).forEach(function (ym) {
      if (/^\d{4}-\d{2}$/.test(ym) && (!state.best[id] || ym > state.best[id])) state.best[id] = ym;
    });
  });
  const sheet = getOrCreateAuditSheet_();
  const width = AUDIT.NOTES + 1;
  let end = sheet.getLastRow();
  while (end >= 2) {
    const start = Math.max(2, end - ACCRUAL_LEDGER_MAX_ROWS + 1);
    if (accrualHistoryScan_(sheet.getRange(start, 1, end - start + 1, width).getValues(), state)) break;
    end = start - 1;
  }
  return state.best;
}
/** 25post — the audit note for a stamp the run had to resolve: seeded (no
 *  credit on record) or recovered (planned from the newest credit). */
function accrualStampNote_(p) {
  return p.recoveredFrom
    ? 'AccruedThrough was blank or unreadable; the newest credit on record is ' + p.recoveredFrom +
      ', so the run planned from it (' + (p.months.length ? 'owed: ' + p.months.join(',') : 'nothing owed') +
      ') and rewrote the cell to ' + p.plan.newStamp
    : 'AccruedThrough was blank or unreadable and no credit is on record, so it was SEEDED to ' + p.plan.newStamp +
      ': the balance is taken as current through ' + p.plan.newStamp + ' and that month is NOT credited. ' +
      'If it is owed, set AccruedThrough one month earlier before the next run';
}
function accrualMonthsToCredit_(stampYm, nowYm) {
  const idx = (ym) => {
    const m = /^(\d{4})-(\d{2})$/.exec(String(ym == null ? '' : ym));
    if (!m) return null;
    const mo = +m[2];
    return (mo >= 1 && mo <= 12) ? (+m[1] * 12 + (mo - 1)) : null;
  };
  const now = idx(nowYm);
  if (now === null) return null;
  const prev = now - 1;
  const ymOf = (i) => Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0');
  const st = idx(stampYm);
  if (st === null) return { months: 0, newStamp: ymOf(prev), capped: 0, seeded: true };
  // A stamp AHEAD of last month is a DELIBERATE operator skip -- "treat these
  // months as already settled" -- and it is the ONE lever the operator has over
  // this feature (CLAUDE.md tells them to use it). Returning ymOf(prev) here
  // REWOUND it: the caller writes newStamp whenever it differs from the stored
  // stamp, so the same-day run rewrote the cell backwards and the next month's
  // run then saw an owed month and credited exactly what the operator had just
  // said to skip. Hand the stamp back unchanged so the write is a no-op.
  if (st > prev) return { months: 0, newStamp: ymOf(st), capped: 0, seeded: false };
  const owed = prev - st;
  return { months: Math.min(owed, PTO_ACCRUAL_CATCHUP_MAX_MONTHS),
           newStamp: ymOf(prev),
           capped: Math.max(0, owed - PTO_ACCRUAL_CATCHUP_MAX_MONTHS),
           seeded: false };
}
/** The NON-NUMERIC per-day outcomes the range index stores in perDayByEmp. A
 *  number is hours worked; these two say WHY a day contributed none, and they
 *  are distinct because they have different operator remedies: an INCOMPLETE
 *  day needs the missing clock-out (or an unparseable time fixed), an ORPHAN
 *  day is a clock-out with no clock-in at all. Both used to be indistinguishable
 *  — the orphan case left no trace whatsoever — which is how a rep with real
 *  punches produced an accrual row reading "no worked hours in the period"
 *  (operator 2026-09-14). */
const TIMESHEET_DAY_INCOMPLETE = 'incomplete';
const TIMESHEET_DAY_ORPHAN = 'orphan';

/** TC2-9 (cycle 23 Batch 14) — how far back the cold archive can hold
 *  rows: the later of the newest date actually in `TimesheetArchive` and the
 *  date the CURRENT window would archive up to. A range that starts after it
 *  never needs the archive. The old gate was "the range starts before the live
 *  tab's oldest row", which one late back-filled row for an old date defeats:
 *  the live tab then LOOKS like it reaches back, the archive is skipped, and
 *  every other row of that period reads as missing. The tab's own newest date
 *  is read from ONE column and cached (`TS_ARCHIVE_REACH_CACHE_KEY`, 6 h —
 *  a data value, never a code-derived one, g157); `archiveOldTimesheetRows`
 *  clears it after a move. The window's date is unioned in so a move whose
 *  clear failed is still covered, and so a lowered window is too. '' = there
 *  is nothing to read. Throws if the archive column cannot be read — the
 *  caller decides what a failed archive read means. */
function timesheetArchiveReach_(ss) {
  const days = getTimesheetArchiveDays_();
  const windowReach = days > 0 ? fmtDate_(new Date(Date.now() - days * 86400000)) : '';
  let tabReach = null;
  let cache = null;
  try { cache = CacheService.getScriptCache(); const hit = cache.get(TS_ARCHIVE_REACH_CACHE_KEY); if (hit !== null) tabReach = (hit === '-' ? '' : hit); } catch (e) { cache = null; }
  if (tabReach === null) {
    tabReach = '';
    const sh = (ss || getAdpSS_()).getSheetByName(TIMESHEET_ARCHIVE_TAB);   // read-only, never create (INV-133)
    if (sh && sh.getLastRow() > 2) {
      const col = sh.getRange(3, ADP.DATE + 1, sh.getLastRow() - 2, 1).getValues();
      for (let i = 0; i < col.length; i++) { const d = normalizeDate_(col[i][0]); if (d && d > tabReach) tabReach = d; }
    }
    try { if (cache) cache.put(TS_ARCHIVE_REACH_CACHE_KEY, tabReach || '-', 21600); } catch (e) {}
  }
  return tabReach > windowReach ? tabReach : windowReach;
}
/** TC2-9 (cycle 23 Batch 14) — THE Timesheet range reader: every row dated in
 *  [startIso, endIso] from the live tab, plus TimesheetArchive whenever the
 *  range reaches what the archive can hold (`timesheetArchiveReach_`). The
 *  payroll export and the accrual index read through the archive since
 *  cycle 12 F1, each with its own copy of the walk; the pay statement, both
 *  calendars and Punctuality read the live tab only, so once archiving was on
 *  an old period showed short hours, empty days and "no punch" grades with,
 *  at best, a note. One reader now serves all of them.
 *
 *  A row present in BOTH tabs (a mid-run archive move appends before it
 *  deletes — INV-132 "can duplicate, never lose") is returned ONCE: an archive
 *  row identical to a live row (id, date, time, COMMENTS) is skipped. Live
 *  rows come first, in append order (g14), then archive rows.
 *
 *  `opts.keep(row)` filters as it walks (one rep's rows, say), so a caller
 *  never holds the whole archive. `opts.strict`: a failed archive read THROWS
 *  (the export and the accrual — a short read under-pays or under-credits);
 *  otherwise it is returned as `archiveError` beside the live rows, for a
 *  display that says so (INV-187). Never provisions a tab.
 *  Returns { rows, liveRows (the live tab's row count, headers included),
 *  archivedRows, archiveRead, archiveError }. */
function timesheetRowsInRange_(startIso, endIso, opts) {
  opts = opts || {};
  const keep = typeof opts.keep === 'function' ? opts.keep : null;
  const ss = getAdpSS_();
  // `opts.liveValues`: the live tab's values a caller already read (the export
  // needs its header rows) — never a second full read of the payroll tab.
  const live = Array.isArray(opts.liveValues) ? opts.liveValues : ss.getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
  const keyOf = (r) => String(r[ADP.EMP_ID]).trim() + '|' + normalizeDate_(r[ADP.DATE]) + '|' +
    normalizeTime_(r[ADP.TIME]) + '|' + String(r[ADP.COMMENTS]);
  const out = [], liveKeys = new Set();
  for (let i = 2; i < live.length; i++) {
    const d = normalizeDate_(live[i][ADP.DATE]);
    if (!d || d < startIso || d > endIso) continue;
    if (keep && !keep(live[i])) continue;
    liveKeys.add(keyOf(live[i]));
    out.push(live[i]);
  }
  const res = { rows: out, liveRows: live.length, archivedRows: 0, archiveRead: false, archiveError: '' };
  try {
    const reach = timesheetArchiveReach_(ss);
    if (!reach || startIso > reach) return res;
    const arch = ss.getSheetByName(TIMESHEET_ARCHIVE_TAB);
    if (!arch || arch.getLastRow() <= 2) return res;
    const a = arch.getDataRange().getValues();
    res.archiveRead = true;
    for (let k = 2; k < a.length; k++) {
      const d = normalizeDate_(a[k][ADP.DATE]);
      if (!d || d < startIso || d > endIso) continue;
      if (keep && !keep(a[k])) continue;
      if (liveKeys.has(keyOf(a[k]))) continue;   // the INV-132 duplicate
      out.push(a[k]);
      res.archivedRows++;
    }
  } catch (e) {
    if (opts.strict) throw e;
    res.archiveError = String((e && e.message) || e);
    res.archiveRead = false;
  }
  return res;
}

/** ONE Timesheet read for a whole date range → {empId: {hours, incompleteDays}}.
 *  Built for the accrual credit, which runs inside the global ScriptLock and
 *  needs every accruing rep's worked hours: calling buildTimesheetForEmployee_
 *  per rep would be N full-sheet reads inside that lock — the C17-9 / INV-153
 *  lock-amplification class. Groups punches by (empId, date) and computes each
 *  day with calcHours_, so lunch handling and the INV-176 null contract are the
 *  SAME arithmetic payroll and the pay statement use.
 *
 *  ARCHIVE READ-THROUGH (the INV-153/F1 precedent): a catch-up range can reach
 *  months the cold-archive has already moved out of the live tab. Through
 *  `timesheetRowsInRange_` (TC2-9) it reads TimesheetArchive when the range
 *  reaches it, skipping rows that exist in both (INV-132 can duplicate, never
 *  lose). A FAILED archive
 *  read THROWS rather than returning short hours — crediting from a partial
 *  read would under-credit real earned PTO, and the export refuses the same
 *  way rather than emitting a short payroll file.
 *
 *  A day whose times are unparseable is counted as INCOMPLETE, never as 0
 *  hours (INV-176) — the caller reports it rather than silently under-crediting. */
function workedHoursByEmpForRange_(startIso, endIso) {
  const perDay = {};            // empId -> dateIso -> {ClockIn, ClockOut, LunchOut, LunchIn}
  // FR1 (cycle 26): the mark of each day's SHOWN clock row (the last of its
  // type, as Day Edit and the calendars read it) — empId -> dateIso -> type ->
  // 'HH:mm' while that row is still Inferred, '' once it is not.
  const infLast = {};
  // TC2-9 (cycle 23 Batch 14): THE range reader — the archive gate keys on how
  // far the archive reaches, not the live tab's oldest row; strict, so a
  // failed archive read throws rather than under-crediting.
  const read = timesheetRowsInRange_(startIso, endIso, { strict: true });
  read.rows.forEach((r) => {
    const id = String(r[ADP.EMP_ID]).trim();
    const date = normalizeDate_(r[ADP.DATE]);
    if (!id || !date) return;
    if (!perDay[id]) perDay[id] = {};
    if (!perDay[id][date]) perDay[id][date] = {};
    const type = normalizeType_(String(r[ADP.COMMENTS]));
    const time = normalizeTime_(r[ADP.TIME]);
    punchDayAdd_(perDay[id][date], type, time);
    const infDay = (infLast[id] || (infLast[id] = {}))[date] || (infLast[id][date] = {});
    infDay[type] = adpRowInferred_(r) ? String(time).substring(0, 5) : '';   // timesheetInferredByEmp_ reads the two clock types only
  });
  const archivedRows = read.archivedRows;
  const byEmp = {}, perDayByEmp = {};
  Object.keys(perDay).forEach((id) => {
    let hours = 0, incomplete = 0, orphan = 0, daysWorked = 0;
    perDayByEmp[id] = {};
    Object.keys(perDay[id]).forEach((date) => {
      const pm = perDay[id][date];
      if (!pm.ClockIn || !pm.ClockOut) {
        // An open day (clocked in, never out) is INCOMPLETE, not zero hours.
        // A clock-OUT with no clock-in is neither: it is an ORPHAN punch, and
        // it used to `return` here counted as nothing at all, so the rep's
        // month looked identical to a month they never worked.
        if (pm.ClockIn) { incomplete++; perDayByEmp[id][date] = TIMESHEET_DAY_INCOMPLETE; }
        else { orphan++; perDayByEmp[id][date] = TIMESHEET_DAY_ORPHAN; }
        return;
      }
      const h = calcHours_(pm.ClockIn, pm.ClockOut, pm.LunchOut || null, pm.LunchIn || null);
      if (h === null) { incomplete++; perDayByEmp[id][date] = TIMESHEET_DAY_INCOMPLETE; return; }   // INV-176 — never a silent 0
      hours += h; daysWorked++;
      perDayByEmp[id][date] = h;
    });
    byEmp[id] = { hours: +hours.toFixed(2), daysWorked: daysWorked,
                  incompleteDays: incomplete, orphanDays: orphan };
  });
  // perDayByEmp carries the same per-day outcome the totals were built from
  // (a sentinel = a day that contributed no hours, and which of the two it is),
  // so a multi-month catch-up can slice one month out WITHOUT a second
  // Timesheet read — see workedHoursForEmpMonth_.
  return { byEmp: byEmp, perDayByEmp: perDayByEmp, archivedRows: archivedRows,
    inferredByEmp: timesheetInferredByEmp_(infLast),   // FR1
    punchDaysByEmp: perDay };   // FO-26-61: each day's punch map ({ClockIn, ClockOut, LunchOut, LunchIn}), for the flags
}
/** PURE (Node-pinned) — FR1: the clock times still marked Inferred, out of the
 *  last-row marks ({empId: {dateIso: {type: 'HH:mm' | ''}}}): {empId: [{date,
 *  type, time}]}, oldest first, Clock In before Clock Out. A confirmed or
 *  edited time is '' and is not listed. */
function timesheetInferredByEmp_(infLast) {
  const out = {};
  Object.keys(infLast || {}).forEach(function (id) {
    const list = [];
    Object.keys(infLast[id] || {}).sort().forEach(function (date) {
      ['ClockIn', 'ClockOut'].forEach(function (type) {
        const t = infLast[id][date][type];
        if (t) list.push({ date: date, type: type, time: t });
      });
    });
    if (list.length) out[id] = list;
  });
  return out;
}
/** THE accrual resolver: what a run WOULD do, with NOTHING written.
 *
 *  Both `creditMonthlyPtoAccruals` (which applies it) and `previewPtoAccruals`
 *  (which only reports it) go through this ONE function. That is the g59 rule
 *  applied to payroll: a DRAFT preview that re-implements the real resolver
 *  reassures the operator about arithmetic nobody runs, and the two drift on
 *  the first policy change. The split is deliberate and total — every DECISION
 *  (who accrues, which months are owed, how many hours were readable, what
 *  those hours earn) lives here; every WRITE lives in the credit.
 *
 *  `rows` is the Employees sheet as the caller already read it — the credit
 *  holds them under the lock, and re-reading here would be a second full read.
 *
 *  THROWS if the Timesheet (or the archive behind it) cannot be read: neither
 *  crediting nor previewing may report from a partial read, because a short
 *  read UNDER-states real earned PTO in the direction nobody checks.
 *
 *  Each returned entry carries the plan AND the evidence behind it:
 *    {rowIndex, rate, stamp, plan, months, emp,
 *     totalHours, incompleteDays, orphanDays, onTimesheet, earned} */
function planPtoAccrualRun_(rows, nowYm, inspectYm, reconcileMonths, creditHistory) {
  const basis = CONFIG.PTO_ACCRUAL_BASIS_HOURS, perDay = CONFIG.PTO_HOURS_PER_DAY;

  // Pass 1 — who owes what, and the widest month range any of them needs.
  const plans = [];
  let earliestYm = null;
  for (let i = 1; i < rows.length; i++) {
    if (!empRosterEmail_(rows[i])) continue;                 // INV-183 — the ONE inclusion predicate
    const rate = empPtoAccrual_(rows[i][EMP.PTO_ACCRUAL]);
    if (rate === null) continue;
    // Per-row PTO gate (INV-27). A FALSE rep is skipped WITHOUT advancing
    // the stamp, so re-enabling credits the (capped) missed months rather
    // than silently swallowing them.
    const ptoVal = rows[i][EMP.PTO_ENABLED];
    const ptoRaw = (ptoVal === null || ptoVal === undefined || ptoVal === '')
      ? '' : String(ptoVal).trim().toLowerCase();
    if (ptoRaw === 'false' || ptoRaw === 'no' || ptoRaw === 'n' || ptoRaw === '0') continue;
    const stamp = accrualStampYm_(rows[i][EMP.ACCRUED_THROUGH]);
    const plan = accrualMonthsToCredit_(stamp, nowYm);
    if (!plan) continue;
    plans.push({ rowIndex: i, rate: rate, stamp: stamp, plan: plan, months: [], recoveredFrom: '',
      emp: { id: String(rows[i][EMP.ID]).trim(), name: String(rows[i][EMP.NAME]).trim(), email: empRosterEmail_(rows[i]) },
      totalHours: 0, incompleteDays: 0, orphanDays: 0, onTimesheet: false, earned: null });
  }
  // 25post (operator 2026-10-16): a blank or unreadable column R SEEDS — the
  // month before is taken as already paid and is never credited. That is the
  // enable-time rule, and it was also what happened to a rep who HAD been
  // accruing when the cell was cleared or mistyped ("2026-9"): last month was
  // lost, and no row said so. A blank stamp now asks the credit history first —
  // the newest month a PtoAccrualCredit row paid for — and plans from THAT, so
  // the owed months are credited exactly as an intact stamp would have; only a
  // rep with no credit on record seeds. `creditHistory(ids)` → {id: 'yyyy-MM'};
  // a history that cannot be read THROWS (never "no history": that would seed).
  const blankIds = plans.filter((p) => !p.stamp).map((p) => p.emp.id).filter(Boolean);
  const history = (blankIds.length && typeof creditHistory === 'function') ? (creditHistory(blankIds) || {}) : {};
  plans.forEach((p) => {
    const rec = accrualStampRecovery_(p.stamp, history[p.emp.id], nowYm);
    if (rec.recoveredFrom) { p.recoveredFrom = rec.recoveredFrom; p.plan = rec.plan; }
  });
  plans.forEach((p) => {
    const stamp = p.recoveredFrom || p.stamp, plan = p.plan;
    // INSPECT mode (operator 2026-09-15): report what ONE named month yields,
    // ignoring the column-R stamp. The stamp closes a month permanently, so
    // once a month is settled the ordinary plan reports "nothing owed" — true,
    // and useless to an operator asking why that month came out at zero. The
    // rest of the walk (inclusion, rate, the per-row PTO gate) is UNCHANGED, so
    // an inspection sees exactly the population a credit would. `plan` is still
    // computed above and carried, so the report can say whether the real job
    // would act on this month or considers it settled.
    const months = inspectYm ? [inspectYm] : accrualMonthList_(stamp, plan);
    if (months.length > 0 && (earliestYm === null || months[0] < earliestYm)) earliestYm = months[0];
    p.months = months;
  });
  if (plans.length === 0) {
    return { entries: [], basis: basis, perDay: perDay, range: null, archivedRows: 0 };
  }

  // Pass 2 — ONE Timesheet read covering every owed month AND the reconcile
  // window (see the index's own comment for why this is not a per-rep call).
  // The window is folded into the SAME range on purpose: the reader already
  // pulls the whole tab and filters by date, so widening it costs nothing,
  // while a second `workedHoursByEmpForRange_` call would be a second full
  // read inside the credit's ScriptLock — the C17-9 / INV-153 amplification
  // rule this function exists to obey.
  let hoursIdx = null, range = null;
  const recMonths = reconcileMonths || [];
  let startYm = earliestYm;
  let endYm = earliestYm
    ? plans.reduce((acc, p) => (p.months.length && p.months[p.months.length - 1] > acc) ? p.months[p.months.length - 1] : acc, earliestYm)
    : null;
  recMonths.forEach((ym) => {
    if (startYm === null || ym < startYm) startYm = ym;
    if (endYm === null || ym > endYm) endYm = ym;
  });
  if (startYm && endYm) {
    const startIso = startYm + '-01';
    const endIso = monthEndIso_(endYm);
    range = { start: startIso, end: endIso };
    hoursIdx = workedHoursByEmpForRange_(startIso, endIso);   // throws — the caller decides what that means
  }

  // Pass 3 — the readable hours behind each plan, and what they earn. The
  // per-rep `onTimesheet` flag is the one the audit row could never tell you:
  // a rep with NO rows at all under their employee id is not the same thing as
  // a rep who took the month off, and both used to render as a bare zero.
  plans.forEach((p) => {
    if (p.months.length === 0 || !hoursIdx) return;
    const rec = hoursIdx.byEmp[p.emp.id];
    p.onTimesheet = !!rec;
    // `earned` is assigned BELOW the months walk, OUTSIDE this guard, on
    // purpose: a rep with no Timesheet rows at all still earned a legitimate
    // ZERO, and the credit writes its audit row on `earned` being non-null. An
    // early return here would leave earned === null and that rep would pass
    // through the whole run recorded NOWHERE — the exact silence this batch
    // exists to remove.
    p.byMonth = [];
    p.months.forEach((ym) => {
      if (!rec) return;
      // ALWAYS slice the month out of the index, never read the range-wide
      // total. That shortcut was correct only while the range WAS the single
      // owed month; the reconcile window widened it, and a fast path that is
      // right until an unrelated parameter changes is a defect waiting on a
      // schedule. Slicing is an in-memory walk of that rep's days.
      const m = workedHoursForEmpMonth_(hoursIdx, p.emp.id, ym + '-01', monthEndIso_(ym));
      p.totalHours += m.hours; p.incompleteDays += m.incompleteDays; p.orphanDays += m.orphanDays;
      // F-19 (2026-09-18): the per-MONTH slice is kept, because the credit
      // writes ONE ledger row per month (accrualMonthRows_) — a multi-month
      // catch-up used to write one row keyed `2026-06,2026-07`, and the
      // reconcile pass skipped that key every day for months once one member
      // left the window.
      p.byMonth.push({ ym: ym, hours: +m.hours.toFixed(2), incompleteDays: m.incompleteDays, orphanDays: m.orphanDays });
    });
    p.totalHours = +p.totalHours.toFixed(2);
    // The rep's earned total is the SUM of the per-month credits (each month
    // rounded as the ledger row will record it), so the preview and the job
    // promise exactly what the rows add up to — never a total rounded once.
    p.earned = accrualEarnedByMonth_(p.byMonth, p.rate, basis, perDay);
  });
  return { entries: plans, basis: basis, perDay: perDay, range: range,
           inspectYm: inspectYm || '', hoursIdx: hoursIdx,
           reconcileMonths: recMonths.slice(),
           archivedRows: hoursIdx ? hoursIdx.archivedRows : 0 };
}

/** PURE (Node-pinned): WHY an owed month earned nothing. The audit row used to
 *  say only "no worked hours in the period", which cannot tell a genuine month
 *  off from a rep whose punches are filed under a different employee id — the
 *  operator hit exactly that on the 2026-09-01 run and had to reconstruct the
 *  answer from the Timesheet by hand. Three distinct answers, three remedies. */
function accrualZeroReason_(entry) {
  if (!entry.onTimesheet) {
    return 'no Timesheet rows at all under employee id ' + entry.emp.id + ' in the period';
  }
  if (entry.incompleteDays || entry.orphanDays) {
    return 'punches exist but no day formed a complete clock-in/clock-out pair';
  }
  return 'no worked hours in the period';
}

/** PURE (Node-pinned): why an INSPECT month cannot be used, or '' when it can.
 *  Pure because the alternative is a pin that asserts the error MESSAGE exists
 *  in the source — which stays green when the `if` around it is deleted. That
 *  is not hypothetical: the first version of this guard was written inline, and
 *  the bite-check that removed its condition did not turn the harness red.
 *
 *  Both cases REFUSE rather than report something smaller than the truth. A
 *  malformed month would silently inspect nothing; a month still in progress
 *  would report real hours that are simply incomplete, under a rule that is
 *  explicitly in arrears — and an operator acts on either. */
function accrualInspectMonthError_(inspectYm, nowYm) {
  if (!inspectYm) return '';
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(inspectYm)) {
    return 'month must be yyyy-MM (got "' + inspectYm + '")';
  }
  if (inspectYm >= nowYm) {
    return inspectYm + ' is not a COMPLETED month (it is ' + nowYm + ') — a partial month ' +
      'understates the hours, and the accrual rule is in arrears.';
  }
  return '';
}

/** PURE (Node-pinned): the "… NOT counted" tail BOTH accrual audit rows carry.
 *  One builder so the credited row and the zero row can never disagree about
 *  what was left out. */
function accrualUncountedNote_(entry) {
  return (entry.incompleteDays ? '; ' + entry.incompleteDays + ' incomplete day(s) NOT counted' : '') +
         (entry.orphanDays ? '; ' + entry.orphanDays + ' day(s) with a clock-out and no clock-in NOT counted' : '');
}

/** PURE (Node-pinned): the last day of a 'yyyy-MM' month, as 'yyyy-MM-dd'.
 *  ONE definition — the accrual code computed this inline in three places, and
 *  three copies of a month-end calculation is three chances to disagree about
 *  February. */
function monthEndIso_(ym) {
  const p = String(ym).split('-');
  return ym + '-' + String(new Date(+p[0], +p[1], 0).getDate()).padStart(2, '0');
}

/** PURE (Node-pinned): the K COMPLETED months before nowYm, newest first.
 *  The reconcile window. Never includes nowYm — a month still in progress has
 *  nothing to reconcile against, because its hours are not final. */
function accrualReconcileMonths_(nowYm, k) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(nowYm == null ? '' : nowYm));
  if (!m) return [];
  let y = +m[1], mo = +m[2];
  if (mo < 1 || mo > 12) return [];
  const out = [];
  for (let i = 0; i < k; i++) {
    mo -= 1; if (mo === 0) { mo = 12; y -= 1; }
    out.push(y + '-' + String(mo).padStart(2, '0'));
  }
  return out;
}

/** PURE (Node-pinned) — the LEDGER FIELDS, written by every accrual audit row
 *  and read back by `parseAccrualLedger_`. These two are a MIRROR PAIR and the
 *  pin round-trips them: the note format stopped being cosmetic the moment the
 *  audit row became the record of WHAT HAS BEEN PAID FOR. `hoursWorked` is the
 *  hours the credit was computed from; `months` is the month-set it covered. */
function accrualCreditNote_(p, basis, earned, newBal) {
  return 'hoursWorked=' + p.totalHours + '; rate=' + p.rate + '/' + basis + 'h; ptoHours=' + earned.ptoHours +
    '; days=' + earned.days + '; months=' + p.months.join(',') + '; through=' + p.plan.newStamp +
    '; balance=' + newBal +
    accrualUncountedNote_(p) +
    (p.plan.capped ? '; CAPPED — ' + p.plan.capped + ' older month(s) NOT credited (stamp advanced past them; hand-adjust if owed)' : '');
}
function accrualZeroNote_(p, basis) {
  return 'hoursWorked=' + p.totalHours + '; rate=' + p.rate + '/' + basis + 'h; days=0; months=' + p.months.join(',') +
    '; through=' + p.plan.newStamp + '; ' + accrualZeroReason_(p) +
    accrualUncountedNote_(p);
}
/** The TOP-UP row. Same action and the same ledger fields as a first credit —
 *  deliberately, so the ledger read needs no special case and a later
 *  reconcile sees the new total rather than the original one. */
function accrualTopUpNote_(r, basis, earnedNow, deltaDays, newBal) {
  return 'hoursWorked=' + r.hoursNow + '; rate=' + r.rate + '/' + basis + 'h; ptoHours=' + earnedNow.ptoHours +
    '; days=' + earnedNow.days + '; months=' + r.monthsKey +
    '; TOP-UP +' + deltaDays + ' day(s) — the Timesheet now reads ' + r.hoursNow + ' h where ' +
    r.ledgerHours + ' h had been credited (late punches, or an adjustment approved after the month closed)' +
    '; balance=' + newBal +
    accrualUncountedNote_(r);
}
/** PURE (Node-pinned): what each owed month earns, and the rep's total as the
 *  SUM of those (F-19, 2026-09-18). Each month is rounded exactly as its ledger
 *  row records it, so a two-month catch-up credits `days(June) + days(July)`,
 *  never `days(June + July)` — the two differ by rounding, and the ledger must
 *  add up to the balance moved. `byMonth[i].earned` is filled in place. With no
 *  month slices (a rep with no Timesheet rows) the total is the legitimate
 *  zero the old single call produced — or null on an unusable rate. */
function accrualEarnedByMonth_(byMonth, rate, basis, perDay) {
  let ptoHours = 0, days = 0, any = false;
  (byMonth || []).forEach((m) => {
    const e = accrualDaysForHours_(m.hours, rate, basis, perDay);
    m.earned = e;
    if (!e) return;
    any = true; ptoHours += e.ptoHours; days += e.days;
  });
  return any ? { ptoHours: +ptoHours.toFixed(2), days: +days.toFixed(2) }
             : accrualDaysForHours_(0, rate, basis, perDay);
}
/** PURE (Node-pinned): the per-MONTH ledger rows a credit writes for one plan
 *  (F-19, 2026-09-18). Each is shaped like a one-month plan entry, so the
 *  unchanged note builders (`accrualCreditNote_` / `accrualZeroNote_`) write a
 *  row whose `months=` is a SINGLE month — the key `readAccrualLedger_` and the
 *  reconcile pass want. A rep with no month slices (no Timesheet rows at all)
 *  still gets one zero row per owed month, each naming that reason. */
function accrualMonthRows_(p) {
  const slices = (p.byMonth && p.byMonth.length) ? p.byMonth
    : (p.months || []).map((ym) => ({ ym: ym, hours: 0, incompleteDays: 0, orphanDays: 0, earned: p.earned }));
  return slices.map((m) => ({
    emp: p.emp, rate: p.rate, plan: p.plan, onTimesheet: p.onTimesheet,
    months: [m.ym], totalHours: m.hours,
    incompleteDays: m.incompleteDays || 0, orphanDays: m.orphanDays || 0,
    earned: m.earned,
  }));
}
/** PURE (Node-pinned): the ledger fields back out of a note, or null when the
 *  row is not a readable ledger entry. Null is the FAIL-CLOSED answer — an
 *  unreadable row means "we do not know what was credited", which must never
 *  become "nothing was credited" (that would top up the whole month again). */
function parseAccrualLedger_(note) {
  const t = String(note == null ? '' : note);
  const h = /(?:^|;\s*)hoursWorked=(\d+(?:\.\d+)?)/.exec(t);
  const m = /(?:^|;\s*)months=(\d{4}-\d{2}(?:,\d{4}-\d{2})*)/.exec(t);
  if (!h || !m) return null;
  const hours = parseFloat(h[1]);
  if (!isFinite(hours) || hours < 0) return null;
  return { hours: hours, months: m[1].split(',') };
}

/** How many AuditLog rows the ledger read will look at, newest first. The
 *  AuditLog is kept forever, so an unbounded `getDataRange()` here would grow
 *  without limit inside the credit's ScriptLock. Reading the tail is bounded;
 *  the cost of the bound is that a very busy log could push a window row out of
 *  reach, which the read REPORTS (`truncated`) rather than silently treating as
 *  "never credited". */
const ACCRUAL_LEDGER_MAX_ROWS = 5000;

/** THE LEDGER — what each rep has already been credited FOR, per month-set,
 *  read back from the `PtoAccrualCredit` audit rows themselves.
 *
 *  WHY THE AUDIT LOG rather than a new tab: the row already records the hours
 *  and the months, the log is append-only and never purged, and a second store
 *  would be a second thing that can disagree with it. The cost is that the note
 *  format is now a CONTRACT — hence the mirror pair above and its round-trip
 *  pin — and that the accrual row is load-bearing, so it is written through
 *  `writeWitnessAuditLog_` (retry, then the WITNESS_AUDIT_FAILS stamp).
 *
 *  Rows are append-ordered by time, so this walks from the bottom and stops
 *  once it is past `sinceIso`. Within a (rep, month-set) it keeps the MAXIMUM
 *  hours seen, not the last: a re-run that somehow credited less must not lower
 *  the ledger and re-open a top-up that has already been paid. */
function readAccrualLedger_(sinceIso) {
  const sheet = getOrCreateAuditSheet_();
  const lastRow = sheet.getLastRow();
  const out = { byEmp: {}, rowsRead: 0, truncated: false };
  if (lastRow < 2) return out;
  const width = AUDIT.NOTES + 1;
  const take = Math.min(lastRow - 1, ACCRUAL_LEDGER_MAX_ROWS);
  const startRow = lastRow - take + 1;
  const rows = sheet.getRange(startRow, 1, take, width).getValues();
  out.rowsRead = take;
  let reachedBack = false;
  for (let i = rows.length - 1; i >= 0; i--) {
    const ts = normalizeAuditTs_(rows[i][AUDIT.TS]);
    if (ts && ts.length >= 10 && ts.slice(0, 10) < sinceIso) { reachedBack = true; break; }
    if (String(rows[i][AUDIT.ACTION]).trim() !== 'PtoAccrualCredit') continue;
    const led = parseAccrualLedger_(rows[i][AUDIT.NOTES]);
    if (!led) continue;
    const id = String(rows[i][AUDIT.EMP_ID]).trim();
    if (!id) continue;
    const key = led.months.join(',');
    if (!out.byEmp[id]) out.byEmp[id] = {};
    if (!out.byEmp[id][key] || led.hours > out.byEmp[id][key].hours) {
      out.byEmp[id][key] = { hours: led.hours, months: led.months };
    }
  }
  // Only a scan that actually reached PAST the window proves it saw all of it.
  out.truncated = !reachedBack && startRow > 2;
  // F17 (cycle 25): merge the per-rep side ledger, which does not scroll out.
  const side = readAccrualSideLedger_();
  return mergeAccrualLedger_(out, side.byEmp, side.since, accrualLedgerWindowFromIso_(sinceIso));
}
/** PURE (F17) — the reconcile window's oldest month from the ledger read's
 *  `sinceIso`, which the callers set ten days before that month's first. */
function accrualLedgerWindowFromIso_(sinceIso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(sinceIso || ''));
  if (!m) return '';
  let y = +m[1], mo = +m[2];
  if (+m[3] > 1) { mo += 1; if (mo === 13) { mo = 1; y += 1; } }
  return y + '-' + String(mo).padStart(2, '0');
}
/** PURE (Node-pinned; F17, cycle 25) — the AuditLog tail ledger and the side
 *  ledger as ONE ledger. Per (rep, month) the HIGHER hours wins, the tail's
 *  rule — so neither copy can lower what has been paid for. `truncated` stays
 *  true only while the side ledger does not cover the window: once its first
 *  month is at or before the window's oldest, every month the reconcile reads
 *  was recorded there, and a tail that stopped short of the window hides
 *  nothing. sideByEmp: {empId: {ym: hours}}; sinceYm: the side ledger's first
 *  month ('' = none); oldestYm: the window's oldest month. */
function mergeAccrualLedger_(tail, sideByEmp, sinceYm, oldestYm) {
  const out = { byEmp: {}, rowsRead: (tail && tail.rowsRead) || 0, truncated: !!(tail && tail.truncated), sideCovers: false };
  const tb = (tail && tail.byEmp) || {};
  Object.keys(tb).forEach(function (id) {
    out.byEmp[id] = {};
    Object.keys(tb[id]).forEach(function (k) { out.byEmp[id][k] = { hours: tb[id][k].hours, months: tb[id][k].months.slice() }; });
  });
  Object.keys(sideByEmp || {}).forEach(function (id) {
    const m = sideByEmp[id] || {};
    Object.keys(m).forEach(function (ym) {
      const h = Number(m[ym]);
      if (!/^\d{4}-\d{2}$/.test(ym) || !isFinite(h) || h < 0) return;
      if (!out.byEmp[id]) out.byEmp[id] = {};
      if (!out.byEmp[id][ym] || h > out.byEmp[id][ym].hours) out.byEmp[id][ym] = { hours: h, months: [ym] };
    });
  });
  out.sideCovers = !!(sinceYm && oldestYm && sinceYm <= oldestYm);
  if (out.sideCovers) out.truncated = false;
  return out;
}
/** PURE (Node-pinned; F17) — a rep's side-ledger map with `hours` recorded for
 *  `ym`: the HIGHER of the old and new figure, then only the newest `keep`
 *  months. Returns a new map. */
function accrualLedgerPut_(map, ym, hours, keep) {
  const out = Object.assign({}, map || {});
  const h = Number(hours);
  if (!/^\d{4}-\d{2}$/.test(String(ym)) || !isFinite(h) || h < 0) return out;
  if (!(Number(out[ym]) >= h)) out[ym] = +h.toFixed(2);
  const keys = Object.keys(out).sort();
  keys.slice(0, Math.max(0, keys.length - (keep || 0))).forEach(function (k) { delete out[k]; });
  return out;
}
/** PURE (Node-pinned; Script Property consolidation) — map `b` folded into
 *  map `a` by accrualLedgerPut_'s rule: per month the HIGHER figure, then only
 *  the newest `keep` months. Returns a new map. */
function accrualLedgerMergeMaps_(a, b, keep) {
  let out = Object.assign({}, a || {});
  Object.keys(b || {}).forEach(function (ym) { out = accrualLedgerPut_(out, ym, b[ym], keep); });
  return out;
}
/** PURE (Node-pinned) — the PtoAccrualLedger tab's data rows as
 *  {byEmp: {empId: {ym: hours}}, at: {empId: first row index}, bad: {empId: true}}.
 *  Two rows for one rep merge (the higher figure per month). A row whose map
 *  cannot be read is BAD, never read as empty — a hole in the copy, so the
 *  reader claims no coverage and the writer refuses to overwrite it. */
function accrualLedgerRowsToMap_(rows, keep) {
  const out = { byEmp: {}, at: {}, bad: {}, unreadable: 0 };
  (rows || []).forEach(function (r, i) {
    const id = String((r && r[0] != null) ? r[0] : '').trim();
    if (!id) return;
    if (!(id in out.at)) out.at[id] = i;
    let m = null;
    try { m = JSON.parse(String(r[1] == null ? '' : r[1])); } catch (_) { m = null; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) { out.bad[id] = true; out.unreadable++; return; }
    out.byEmp[id] = accrualLedgerMergeMaps_(out.byEmp[id], m, keep);
  });
  return out;
}
/** PURE (Node-pinned) — the side ledger from the tab (`tab`, from
 *  accrualLedgerRowsToMap_, or null when it could not be read) and every
 *  Script Property (`props`), whose PTO_ACCRUAL_LEDGER_<empId> keys are the
 *  legacy copy: per (rep, month) the higher figure. `since` — the coverage
 *  claim — holds only while the tab was read and every row of it parsed: an
 *  unreadable tab or row is a hole, and a hole is no coverage (F17's rule for
 *  a failed record). `legacy` counts the legacy keys still there. */
function accrualSideLedgerCombine_(tab, props, keep) {
  const out = { byEmp: {}, since: '', legacy: 0 };
  const p = props || {};
  Object.keys(p).forEach(function (k) {
    if (k === PTO_ACCRUAL_LEDGER_SINCE || k.indexOf(PTO_ACCRUAL_LEDGER_PREFIX) !== 0) return;
    out.legacy++;
    let m = null;
    try { m = JSON.parse(p[k]); } catch (_) { m = null; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    const id = k.slice(PTO_ACCRUAL_LEDGER_PREFIX.length);
    out.byEmp[id] = accrualLedgerMergeMaps_(out.byEmp[id], m, keep);
  });
  if (tab) {
    Object.keys(tab.byEmp || {}).forEach(function (id) {
      out.byEmp[id] = accrualLedgerMergeMaps_(out.byEmp[id], tab.byEmp[id], keep);
    });
  }
  out.since = (tab && !tab.unreadable) ? String(p[PTO_ACCRUAL_LEDGER_SINCE] || '') : '';
  return out;
}
/** PURE (Node-pinned) — does map `have` hold everything in `want`? Every
 *  month at least as high, except a month older than the oldest `have` keeps
 *  once it is full: the keep rule ages that out of any copy. A value
 *  accrualLedgerPut_ would never store needs nothing. The migration deletes a
 *  legacy key only when the tab, read back, covers it. */
function accrualLedgerCovers_(have, want, keep) {
  const h = have || {};
  const kept = Object.keys(h).sort();
  const floor = kept.length >= keep ? kept[0] : '';
  return Object.keys(want || {}).every(function (ym) {
    const w = Number(want[ym]);
    if (!/^\d{4}-\d{2}$/.test(ym) || !isFinite(w) || w < 0) return true;
    if (floor && ym < floor) return true;
    return Number(h[ym]) >= +w.toFixed(2);
  });
}
/** The PtoAccrualLedger tab (ADP sheet); made with its header when `create`
 *  and missing. Null when it does not exist and `create` is false. */
function accrualLedgerSheet_(create) {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(PTO_ACCRUAL_LEDGER_TAB);
  if (!sheet && create) {
    sheet = ss.insertSheet(PTO_ACCRUAL_LEDGER_TAB);
    sheet.appendRow(sheetSafeRow_(PTO_ACCRUAL_LEDGER_HEADERS.map(function (h, i) {
      return i === 2 ? `Updated (${tzAbbr_(CONFIG.TIMEZONE)})` : h;
    })));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/** The tab's data rows (raw values); [] for a missing or empty tab. Throws on
 *  a failed read. */
function accrualLedgerReadRows_(sheet) {
  if (!sheet) return [];
  const last = sheet.getLastRow();
  return last > 1 ? sheet.getRange(2, 1, last - 1, PTO_ACCRUAL_LEDGER_HEADERS.length).getValues() : [];
}
/** Write rep rows into the tab: `updates` = [{row: 0-based data index, cells}]
 *  rewritten in place, `appends` = [cells] added at the end. Every cell is
 *  plain text, the '@' re-asserted on the cells written (g144). The CALLER
 *  holds the ScriptLock (the appendRowsTextSafe_ contract) — it cannot take it
 *  here: the accrual job already holds it, and re-taking then releasing it
 *  would release the job's own lock early (A8). S2 checks every caller chain
 *  reaches a lock holder. */
function accrualLedgerWriteRows_(sheet, updates, appends) {
  const width = PTO_ACCRUAL_LEDGER_HEADERS.length;
  (updates || []).forEach(function (u) {
    const range = sheet.getRange(u.row + 2, 1, 1, width);
    range.setNumberFormat('@');
    range.setValues(sheetTextRows_([u.cells], null));
  });
  if (appends && appends.length) appendRowsTextSafe_(sheet, appends, PTO_ACCRUAL_LEDGER_TEXT_IDX);
}
/** One rep's row: the id, the map as JSON, the write time. */
function accrualLedgerCells_(id, map) {
  const now = new Date();
  return [String(id), JSON.stringify(map || {}), fmtDate_(now) + ' ' + fmtTime_(now)];
}
/** F17 — record what a PtoAccrualCredit row paid for, in the side ledger.
 *  Called right after the audit row, under the accrual job's ScriptLock; never
 *  throws. The first record stamps `…_SINCE`. A FAILED record forgets
 *  `…_SINCE`, so the reconcile goes back to saying its tail read was cut short
 *  rather than trusting a copy with a hole in it (the tail still holds the row
 *  this run wrote). Since the Script Property consolidation the record is the
 *  rep's PtoAccrualLedger row; a legacy key still holding the rep is folded
 *  into the row so the row is whole (the migration deletes the key). A row
 *  that cannot be read is never overwritten — that is a failed record. */
function recordAccrualLedger_(empId, months, hours) {
  const id = String(empId || '').trim();
  if (!id || !months || months.length !== 1) return;   // a legacy multi-month key is never written
  const props = PropertiesService.getScriptProperties();
  try {
    if (!props.getProperty(PTO_ACCRUAL_LEDGER_SINCE)) {
      propSetBounded_(PTO_ACCRUAL_LEDGER_SINCE,
        Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM'));
    }
    const sheet = accrualLedgerSheet_(true);
    const tab = accrualLedgerRowsToMap_(accrualLedgerReadRows_(sheet), PTO_ACCRUAL_LEDGER_KEEP_MONTHS);
    if (tab.bad[id]) throw new Error('a ' + PTO_ACCRUAL_LEDGER_TAB + ' row for ' + id + ' cannot be read — it was left as it is');
    let cur = tab.byEmp[id] || {};
    let legacy = null;
    try { legacy = JSON.parse(props.getProperty(PTO_ACCRUAL_LEDGER_PREFIX + id) || 'null'); } catch (_) { legacy = null; }
    if (legacy && typeof legacy === 'object' && !Array.isArray(legacy)) {
      cur = accrualLedgerMergeMaps_(cur, legacy, PTO_ACCRUAL_LEDGER_KEEP_MONTHS);
    }
    const cells = accrualLedgerCells_(id, accrualLedgerPut_(cur, months[0], hours, PTO_ACCRUAL_LEDGER_KEEP_MONTHS));
    if (id in tab.at) accrualLedgerWriteRows_(sheet, [{ row: tab.at[id], cells: cells }], []);
    else accrualLedgerWriteRows_(sheet, [], [cells]);
  } catch (e) {
    Logger.log('recordAccrualLedger_ failed for ' + id + ': ' + e.message);
    try { props.deleteProperty(PTO_ACCRUAL_LEDGER_SINCE); } catch (_) {}
  }
}
/** F17 — every rep's side ledger and the month it began: the PtoAccrualLedger
 *  tab with any legacy per-rep keys merged in (accrualSideLedgerCombine_). A
 *  failed read of the properties is an EMPTY side ledger with no coverage, and
 *  a failed read of the tab is the legacy keys alone with no coverage: the
 *  tail decides, as before. */
function readAccrualSideLedger_() {
  let all;
  try { all = PropertiesService.getScriptProperties().getProperties() || {}; } catch (e) { return { byEmp: {}, since: '', legacy: 0 }; }
  let tab = null;
  try { tab = accrualLedgerRowsToMap_(accrualLedgerReadRows_(accrualLedgerSheet_(false)), PTO_ACCRUAL_LEDGER_KEEP_MONTHS); } catch (e) { tab = null; }
  return accrualSideLedgerCombine_(tab, all, PTO_ACCRUAL_LEDGER_KEEP_MONTHS);
}
/** Script Property consolidation — copy every legacy PTO_ACCRUAL_LEDGER_<empId>
 *  key into the tab, READ THE TAB BACK, and delete each key the tab now covers
 *  (accrualLedgerCovers_). A key that cannot be parsed, whose rep has a row
 *  that cannot be read, or that the read-back does not cover, is KEPT and
 *  named — it stays readable beside the tab, so keeping it loses nothing.
 *  The caller holds the ScriptLock. Throws only before anything is written. */
function moveAccrualLedgerToTab_() {
  const keep = PTO_ACCRUAL_LEDGER_KEEP_MONTHS;
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties() || {};
  const legacy = {}, out = { found: 0, moved: 0, kept: [] };
  Object.keys(all).forEach(function (k) {
    if (k === PTO_ACCRUAL_LEDGER_SINCE || k.indexOf(PTO_ACCRUAL_LEDGER_PREFIX) !== 0) return;
    out.found++;
    let m = null;
    try { m = JSON.parse(all[k]); } catch (_) { m = null; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) { out.kept.push(k + ' — its value is not a ledger map'); return; }
    legacy[k.slice(PTO_ACCRUAL_LEDGER_PREFIX.length)] = m;
  });
  const ids = Object.keys(legacy).sort();
  if (!ids.length) return out;
  const sheet = accrualLedgerSheet_(true);
  const tab = accrualLedgerRowsToMap_(accrualLedgerReadRows_(sheet), keep);
  const updates = [], appends = [];
  ids.forEach(function (id) {
    if (tab.bad[id]) { out.kept.push(PTO_ACCRUAL_LEDGER_PREFIX + id + ' — the rep\'s ' + PTO_ACCRUAL_LEDGER_TAB + ' row cannot be read'); return; }
    const cells = accrualLedgerCells_(id, accrualLedgerMergeMaps_(tab.byEmp[id], legacy[id], keep));
    if (id in tab.at) updates.push({ row: tab.at[id], cells: cells });
    else appends.push(cells);
  });
  accrualLedgerWriteRows_(sheet, updates, appends);
  const back = accrualLedgerRowsToMap_(accrualLedgerReadRows_(sheet), keep);
  ids.forEach(function (id) {
    if (tab.bad[id]) return;
    if (back.bad[id] || !accrualLedgerCovers_(back.byEmp[id], legacy[id], keep)) {
      out.kept.push(PTO_ACCRUAL_LEDGER_PREFIX + id + ' — the tab read back does not hold every month');
      return;
    }
    props.deleteProperty(PTO_ACCRUAL_LEDGER_PREFIX + id);
    out.moved++;
  });
  return out;
}

/** PURE (Node-pinned): what the RECONCILE pass WOULD do. Reads nothing — the
 *  caller supplies the ledger and the hours index — so a pin can drive every
 *  branch without a spreadsheet.
 *
 *  THE RULE: the credit is idempotent on the HOURS ALREADY PAID FOR, not on
 *  "this month was processed". Late data (an adjustment approved after the
 *  month closed, a manager day edit, a direct Sheet edit) therefore heals
 *  itself on the next run instead of being lost behind the column-R stamp.
 *
 *  Three outcomes, and the two that are not a top-up matter more:
 *   • `topup`     — the Timesheet now reads MORE than was credited. Credit the
 *                   difference in DAYS (not hours), so the running total always
 *                   equals days(total hours) and re-running credits nothing.
 *   • `shortfall` — it now reads LESS. REPORTED, never clawed back: a script
 *                   must not quietly take PTO off someone's balance, and the
 *                   cause (a deleted punch) needs a human either way.
 *   • `skipped`   — a month-set reaching outside the window, or hours that will
 *                   not compute. FAIL CLOSED: no top-up, and it is reported. */
function planAccrualReconcile_(entries, ledger, hoursIdx, windowMonths, basis, perDay) {
  const out = [];
  (entries || []).forEach((p) => {
    const byKey = (ledger && ledger.byEmp && ledger.byEmp[p.emp.id]) || null;
    if (!byKey) return;
    Object.keys(byKey).forEach((key) => {
      const months = byKey[key].months;
      const base = { emp: p.emp, rate: p.rate, monthsKey: key, months: months,
                     ledgerHours: byKey[key].hours, hoursNow: null,
                     incompleteDays: 0, orphanDays: 0, deltaDays: 0 };
      const outside = months.filter((ym) => windowMonths.indexOf(ym) < 0);
      if (outside.length) {
        // F-19: since 2026-09-18 the credit writes one row per month, so only
        // a LEGACY catch-up row can carry a multi-month key — say so, because
        // this line repeats daily until the row leaves the ledger read.
        out.push(Object.assign(base, { action: 'skipped',
          why: 'covers ' + outside.join(',') + ', outside the ' + windowMonths.length + '-month reconcile window' +
            (months.length > 1 ? ' (a multi-month row written before per-month ledger rows, 2026-09-18 — it leaves the ledger read once the window moves past its write date)' : '') }));
        return;
      }
      let hoursNow = 0, incompleteDays = 0, orphanDays = 0;
      months.forEach((ym) => {
        const sl = workedHoursForEmpMonth_(hoursIdx, p.emp.id, ym + '-01', monthEndIso_(ym));
        hoursNow += sl.hours; incompleteDays += sl.incompleteDays; orphanDays += sl.orphanDays;
      });
      hoursNow = +hoursNow.toFixed(2);
      base.hoursNow = hoursNow; base.incompleteDays = incompleteDays; base.orphanDays = orphanDays;
      const earnedNow = accrualDaysForHours_(hoursNow, p.rate, basis, perDay);
      const earnedLedger = accrualDaysForHours_(base.ledgerHours, p.rate, basis, perDay);
      if (!earnedNow || !earnedLedger) {
        out.push(Object.assign(base, { action: 'skipped', why: 'hours did not compute (rate or basis unusable)' }));
        return;
      }
      base.earnedNow = earnedNow;
      const deltaDays = +(earnedNow.days - earnedLedger.days).toFixed(2);
      base.deltaDays = deltaDays;
      if (deltaDays > 0) { out.push(Object.assign(base, { action: 'topup' })); return; }
      // A hair under is float noise on two rounded figures, not a real drop.
      if (hoursNow + 0.005 < base.ledgerHours) {
        out.push(Object.assign(base, { action: 'shortfall',
          why: 'the Timesheet now reads ' + hoursNow + ' h where ' + base.ledgerHours + ' h was credited' }));
        return;
      }
      out.push(Object.assign(base, { action: 'ok' }));
    });
  });
  return out;
}

/** PURE (Node-pinned): which days in the window have no usable clock-in /
 *  clock-out pair, per rep, from the SAME range index the accrual reads.
 *
 *  WHY THIS EXISTS (operator 2026-09-15). The reconcile pass recovers PTO when
 *  a day is fixed after its month closed; it does nothing about the day sitting
 *  open for a week in the first place, which is what actually went wrong on
 *  2026-09-01. An open day is a payroll problem before it is a PTO problem —
 *  the ADP export, the pay statement and the punctuality report all read the
 *  same rows — so this walks the WHOLE roster, not just reps who accrue, and
 *  does not consult the PTO feature flag.
 *
 *  Two bounds, both chosen rather than inherited:
 *   • The window ENDS `graceDays` before today. A rep clocked in right now has
 *     an open day BY DEFINITION, and a rep twelve hours ahead of the manager
 *     anchor can look open for most of a manager's day. Reporting either would
 *     train the reader to ignore the report.
 *   • The window STARTS at the adjust window, because past it the remedy does
 *     not exist: `managerSaveDayRange` and the adjustment queue both refuse a
 *     date older than `CONFIG.ADJUST_WINDOW_DAYS`. A finding nobody can act on
 *     is noise — so the report states its own boundary instead of pretending
 *     the older days are fine, and flags the ones about to cross it.
 *
 *  `idx.perDayByEmp[id][date]` is a number for a counted day and one of the two
 *  TIMESHEET_DAY_* sentinels otherwise; the sentinel says WHICH remedy applies,
 *  so it is carried through rather than flattened to "broken". */
function planOpenPunchCheck_(roster, idx, startIso, endIso, expiringBeforeIso) {
  const out = [];
  (roster || []).forEach((emp) => {
    const days = (idx && idx.perDayByEmp && idx.perDayByEmp[emp.id]) || null;
    if (!days) return;
    const open = [];
    Object.keys(days).forEach((date) => {
      if (date < startIso || date > endIso) return;
      const v = days[date];
      if (v === TIMESHEET_DAY_INCOMPLETE) open.push({ date: date, kind: 'no clock-out' });
      else if (v === TIMESHEET_DAY_ORPHAN) open.push({ date: date, kind: 'clock-out with no clock-in' });
    });
    if (!open.length) return;
    open.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const expiring = open.filter((d) => d.date < expiringBeforeIso).map((d) => d.date);
    out.push({ id: emp.id, name: emp.name, offboarded: !!emp.offboarded, days: open, count: open.length, expiring: expiring });
  });
  out.sort((a, b) => b.count - a.count);
  return out;
}

/** How many days at the END of the window are left alone — the in-flight
 *  buffer. One covers a rep mid-shift and the manager-anchor timezone skew; the
 *  second covers the rep who forgets at 6pm and fixes it next morning, which is
 *  self-healing and must not page anyone. */
const OPEN_PUNCH_GRACE_DAYS = 2;
/** A day this close to falling out of the adjust window is called out
 *  separately: after that the in-app remedy is gone and the only fix is a
 *  hand-edit of the Timesheet. */
const OPEN_PUNCH_EXPIRING_DAYS = 7;

/** DAILY CHECK (8am manager-tz, inside the runDailyChecks dispatcher) — reports
 *  every rep with a day the Timesheet cannot turn into hours, while the remedy
 *  still exists. Read-only: it takes NO ScriptLock (nothing is written but a
 *  diagnostic stamp) and writes no audit row, so it cannot queue behind or
 *  ahead of a live punch.
 *
 *  It runs at 8am and `sendAutomationHealthDigest` runs at 9am, deliberately:
 *  the stamp is an hour old when the digest reads it, so a finding reaches a
 *  manager by email the same morning WITHOUT this job sending mail of its own.
 *
 *  Top-level → reachable via google.script.run, so it carries the INV-44 gate. */
function checkOpenPunches() {
  assertManagerCaller_('checkOpenPunches');
  // ST2 (cycle 25 E1): the run's outcome is recorded under OpenPunchCheck.
  return runAutomationJob_('OpenPunchCheck', function () {
    try {
      const tz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
      const todayIso = fmtDateTz_(new Date(), tz);
      const startIso = addDaysIso_(todayIso, -CONFIG.ADJUST_WINDOW_DAYS);
      const endIso = addDaysIso_(todayIso, -OPEN_PUNCH_GRACE_DAYS);
      if (endIso < startIso) return { success: true, reps: 0, days: 0, window: null, outcome: automationOutcome_('ok') };
      const expiringBeforeIso = addDaysIso_(startIso, OPEN_PUNCH_EXPIRING_DAYS);

      const rows = rosterWithoutTestRows_(getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB).getDataRange().getValues());
      const roster = [];
      // F19 (cycle 25 E2): a PAYROLL walk, so an offboarded rep is included —
      // the export ships their punches by id, and a last-period open day used to
      // raise nothing. payrollSubjectId_ is the payroll predicate; INV-183's
      // empRosterEmail_ still decides who is a CURRENT employee (the label).
      for (let i = 1; i < rows.length; i++) {
        const id = payrollSubjectId_(rows[i]);
        if (!id) continue;
        roster.push({ id: id, name: String(rows[i][EMP.NAME]).trim(), offboarded: !empRosterEmail_(rows[i]) });
      }
      const idx = workedHoursByEmpForRange_(startIso, endIso);   // throws → caught below, nothing stamped
      const found = planOpenPunchCheck_(roster, idx, startIso, endIso, expiringBeforeIso);
      const rec = {
        at: Date.now(),
        window: { start: startIso, end: endIso, adjustWindowDays: CONFIG.ADJUST_WINDOW_DAYS },
        reps: found.length,
        days: found.reduce((n, r) => n + r.count, 0),
        expiring: found.reduce((n, r) => n + r.expiring.length, 0),
        detail: found.map((r) => ({ id: r.id, name: r.name, offboarded: r.offboarded, count: r.count,
          first: r.days[0].date, last: r.days[r.days.length - 1].date,
          kinds: r.days.map((d) => d.kind).filter((k, i, a) => a.indexOf(k) === i),
          expiring: r.expiring.length })),
      };
      stampOpenPunchCheck_(rec);
      Logger.log('checkOpenPunches: ' + rec.days + ' open day(s) across ' + rec.reps +
        ' rep(s) in ' + startIso + '…' + endIso + (rec.expiring ? ' — ' + rec.expiring + ' about to leave the adjust window' : ''));
      // Open days found are the scan's FINDINGS (its own stamp) — the run is ok.
      return { success: true, reps: rec.reps, days: rec.days, expiring: rec.expiring, window: rec.window,
               outcome: automationOutcome_('ok') };
    } catch (err) {
      // A FAILED check must not read as "no open punches" — that is the reassuring
      // absence this whole batch exists to remove. Stamp the failure so the health
      // panel says the check could not run, rather than showing a clean board.
      // This stamp is rewritten in full on every run, so it self-clears. Since
      // ST2 (cycle 25 E1) the run is ALSO a failed outcome under OpenPunchCheck —
      // cleared by the next clean run like every job's — and the health report
      // marks that entry `ownFinding`, so the failure is said once, by this
      // stamp's more specific line.
      stampOpenPunchCheck_({ at: Date.now(), error: err.message });
      return { success: false, error: err.message, outcome: automationOutcome_('failed', 'the open-punch scan could not run: ' + err.message) };
    }
  });
}

/** Auto-managed diagnostic — the last open-punch scan. Bounded per INV-201:
 *  the per-rep detail degrades one entry at a time, newest-largest first, so a
 *  trimmed list still carries the counts that make the finding actionable. */
function stampOpenPunchCheck_(rec) {
  try {
    propSetBounded_('OPEN_PUNCH_CHECK', JSON.stringify(rec), {
      mode: 'degrade',
      shrink: function (str) {
        let o = {};
        try { o = JSON.parse(str) || {}; } catch (_) { return null; }
        if (Array.isArray(o.detail) && o.detail.length) {
          o.detail = o.detail.slice(0, o.detail.length - 1);
          o.detailTrimmed = true;
          return JSON.stringify(o);
        }
        return null;
      },
    });
  } catch (e) { Logger.log('stampOpenPunchCheck_ failed: ' + e.message); }
}
function readOpenPunchCheck_() {
  try {
    return JSON.parse(PropertiesService.getScriptProperties().getProperty('OPEN_PUNCH_CHECK') || 'null');
  } catch (_) { return null; }
}

/** Auto-managed diagnostic (the AUTOMATION_LAST_ERRORS pattern): the last
 *  reconcile pass's outcome, so Admin → Automation Health and the failure
 *  digest can surface a shortfall, a skipped month or a truncated ledger read
 *  WITHOUT re-running the reconciliation — which costs two full sheet reads and
 *  has no business running from a dashboard. Delete the property to clear a
 *  stale flag. Bounded per INV-201: the per-rep detail degrades one entry at a
 *  time, because a trimmed list is still a usable signal and an absent property
 *  is not. */
function stampAccrualReconcile_(rec) {
  try {
    propSetBounded_('PTO_ACCRUAL_RECONCILE', JSON.stringify(rec), {
      mode: 'degrade',
      shrink: function (str) {
        let o = {};
        try { o = JSON.parse(str) || {}; } catch (_) { return null; }
        const lists = ['skipped', 'incomplete', 'shortfalls'];
        for (let i = 0; i < lists.length; i++) {
          const k = lists[i];
          if (Array.isArray(o[k]) && o[k].length) {
            o[k] = o[k].slice(0, o[k].length - 1);
            o[k + 'Trimmed'] = true;
            return JSON.stringify(o);
          }
        }
        return null;
      },
    });
  } catch (e) { Logger.log('stampAccrualReconcile_ failed: ' + e.message); }
}
function readAccrualReconcile_() {
  try {
    return JSON.parse(PropertiesService.getScriptProperties().getProperty('PTO_ACCRUAL_RECONCILE') || 'null');
  } catch (_) { return null; }
}

/** TRIGGER HANDLER (daily, manager-tz — the automation anchor): credits each
 *  accruing rep's earned PTO into the col-I balance, IN ARREARS and driven by
 *  HOURS ACTUALLY WORKED (operator 2026-08-19: 3.08 PTO hours per 80 worked).
 *  Top-level → reachable via google.script.run, so it carries the INV-44
 *  MANAGER_EMAILS gate; locked (INV-01 — it mutates the payroll-adjacent
 *  Employees sheet). IDEMPOTENT via the col-R stamp: a re-run (or the daily
 *  cadence between month boundaries) owes nothing.
 *
 *  WHAT to credit is `planPtoAccrualRun_`'s decision, shared verbatim with the
 *  read-only `previewPtoAccruals`; this function is the WRITES and their order.
 *
 *  ORDER IS DELIBERATE — the credit (via adjustLeaveBalance_, THE balance
 *  mutator, so the INV-27 per-row gate and cache invalidation ride along) and
 *  its audit row land BEFORE the stamp advances: a mid-run failure re-credits
 *  next run, failing toward a VISIBLE over-credit (two audit rows for one
 *  month — investigable) rather than a silent lost month.
 *
 *  A month with ZERO worked hours credits ZERO and still advances the stamp —
 *  under an hours-driven rule that is the correct answer, not a failure. What
 *  is NOT tolerated is crediting from hours we could not read: a failed
 *  Timesheet/archive read aborts the whole run with no credits and no stamp
 *  movement, so tomorrow's run retries intact. */
/** F-46 (2026-09-18): the reconcile stamp and the job's error flag are
 *  REWRITTEN on every path the job takes, the early returns included (the
 *  flag, since ST2 / cycle 25 E1, by the `ok` outcome those paths return). Until
 *  now only the full path reached `stampAccrualReconcile_` / the clear, so a
 *  shortfall stamped one month kept alarming Automation Health after PTO
 *  tracking was switched off or the last accruing rep left the roster — and a
 *  stamped failure never cleared on a run that had nothing to do. */
function accrualNothingToDo_(window, reason) {
  stampAccrualReconcile_({ at: Date.now(), window: (window || []).slice(), toppedUp: 0, days: 0,
                           shortfalls: [], skipped: [], incomplete: [], truncated: false, reason: reason });
}
function creditMonthlyPtoAccruals() {
  assertManagerCaller_('creditMonthlyPtoAccruals');
  // ST2 (cycle 25 E1): every path below RETURNS its outcome — recorded under
  // PtoAccrualCredit by runAutomationJob_, never stamped or cleared by hand.
  return runAutomationJob_('PtoAccrualCredit', function () {
    if (!getFlag_('enablePtoTracking')) {
      accrualNothingToDo_([], 'PTO tracking disabled');   // F-46
      return { success: true, skipped: 'PTO tracking disabled', outcome: automationOutcome_('ok') };
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const tz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
      const nowYm = Utilities.formatDate(new Date(), tz, 'yyyy-MM');
      const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
      const rows = sheet.getDataRange().getValues();
      const recMonths = accrualReconcileMonths_(nowYm, PTO_ACCRUAL_RECONCILE_MONTHS);
      const run = planPtoAccrualRun_(rows, nowYm, '', recMonths, accrualCreditHistory_);   // throws → caught below, nothing written
      // BOTH come from the resolver. `perDay` was left undeclared when the
      // resolver was extracted (the credit used to compute both itself), and the
      // reconcile call below threw ReferenceError on every run — see g118.
      const basis = run.basis, perDay = run.perDay;
      if (run.entries.length === 0) {
        accrualNothingToDo_(recMonths, 'no accruing reps');   // F-46
        return { success: true, credited: 0, seeded: 0, outcome: automationOutcome_('ok') };
      }

      let credited = 0, seeded = 0, zeroHourReps = 0;
      run.entries.forEach((p) => {
        const earned = p.earned;
        if (p.months.length > 0 && earned) {
          // F-19 (2026-09-18): ONE ledger row PER MONTH. A catch-up (a first
          // credit, a re-enabled rep) used to write one row keyed by the whole
          // month-set, and the reconcile pass — which values months INSIDE its
          // window — reported that key as unreconcilable every day for months
          // once one member aged out. Per-month rows are per-month keys.
          const months = accrualMonthRows_(p);
          let repCredited = false;
          for (let mi = 0; mi < months.length; mi++) {
            const m = months[mi];
            if (m.earned && m.earned.days > 0) {
              const newBal = adjustLeaveBalance_(p.emp.id, 'annual', m.earned.days);
              if (newBal === null) return;      // gated away mid-run — leave the stamp for a clean retry
              // WITNESS-class since the reconcile ledger reads these rows back: a
              // dropped row would read as "never credited" and the next run would
              // top up the whole month again. Retry, then stamp WITNESS_AUDIT_FAILS.
              writeWitnessAuditLog_(p.emp, 'PtoAccrualCredit', '', '', false, 0,
                accrualCreditNote_(m, basis, m.earned, newBal));
              recordAccrualLedger_(p.emp.id, m.months, m.totalHours);   // F17
              repCredited = true;
            } else {
              // Zero hours worked = zero accrual. Correct under an hours-driven
              // rule, but recorded — WITH the reason — so a month of unexpected
              // silence is something the operator can act on rather than re-derive.
              writeWitnessAuditLog_(p.emp, 'PtoAccrualCredit', '', '', false, 0,
                accrualZeroNote_(m, basis));
              recordAccrualLedger_(p.emp.id, m.months, m.totalHours);   // F17
            }
          }
          if (repCredited) credited++; else zeroHourReps++;
        }
        if (p.stamp !== p.plan.newStamp) {
          sheet.getRange(p.rowIndex + 1, EMP.ACCRUED_THROUGH + 1).setValue(sheetSafe_(p.plan.newStamp));
          if (p.plan.seeded) seeded++;
          // 25post: a stamp the run had to resolve says so — a seed used to
          // write nothing at all, so a lost month left no trace.
          if (!p.stamp) writeAuditLog_(p.emp, 'PtoAccrualStamp', '', '', false, 0, accrualStampNote_(p));
        }
      });
      if (seeded > 0) invalidateRosterCache_();   // credits already invalidate via adjustLeaveBalance_

      // ── RECONCILE (operator 2026-09-15). The month-stamp made the credit
      // idempotent on "this month was processed", but the Timesheet is NOT final
      // on the 1st: a missing-punch adjustment approved on the 3rd, a manager day
      // edit, a direct Sheet edit all land later, and every one of them was lost
      // behind the stamp. It fired live — all three PH reps were credited ZERO
      // for 2026-08 on open days that were closed by approvals days afterwards.
      // The fix is to make the credit idempotent on the HOURS ALREADY PAID FOR,
      // which is what the ledger records, so late data heals itself here instead.
      const rec = { at: Date.now(), window: recMonths.slice(), toppedUp: 0, days: 0,
                    shortfalls: [], skipped: [], incomplete: [], truncated: false };
      if (recMonths.length && run.hoursIdx) {
        // Widen the ledger read a little past the window: the audit stamp is
        // written in CONFIG.TIMEZONE while the months are manager-tz, and a row
        // on a boundary day must not fall outside the scan (INV-51's class).
        const ledger = readAccrualLedger_(addDaysIso_(recMonths[recMonths.length - 1] + '-01', -10));
        rec.truncated = !!ledger.truncated;
        planAccrualReconcile_(run.entries, ledger, run.hoursIdx, recMonths, basis, perDay).forEach((r) => {
          if (r.incompleteDays || r.orphanDays) {
            rec.incomplete.push({ id: r.emp.id, months: r.monthsKey, days: (r.incompleteDays || 0) + (r.orphanDays || 0) });
          }
          if (r.action === 'topup') {
            const newBal = adjustLeaveBalance_(r.emp.id, 'annual', r.deltaDays);
            if (newBal === null) return;   // gated away mid-run — next run retries
            writeWitnessAuditLog_(r.emp, 'PtoAccrualCredit', '', '', false, 0,
              accrualTopUpNote_(r, basis, r.earnedNow, r.deltaDays, newBal));
            recordAccrualLedger_(r.emp.id, r.months, r.hoursNow);   // F17
            rec.toppedUp++; rec.days = +(rec.days + r.deltaDays).toFixed(2);
          } else if (r.action === 'shortfall') {
            // NEVER clawed back. A script does not quietly take PTO off a
            // balance, and the cause needs a person either way.
            rec.shortfalls.push({ id: r.emp.id, months: r.monthsKey, was: r.ledgerHours, now: r.hoursNow });
          } else if (r.action === 'skipped') {
            rec.skipped.push({ id: r.emp.id, months: r.monthsKey, why: r.why });
          }
        });
      }
      stampAccrualReconcile_(rec);

      // Shortfalls, skipped months and open days are the reconcile stamp's own
      // findings (read by automationProblems_) — the RUN itself finished.
      return { success: true, credited: credited, seeded: seeded, zeroHourReps: zeroHourReps,
               toppedUp: rec.toppedUp, topUpDays: rec.days, shortfalls: rec.shortfalls.length,
               outcome: automationOutcome_('ok') };
    } catch (err) {
      // F4: this job writes LEAVE BALANCES, and a caught error reports failure to
      // nobody — Apps Script's trigger-failure email fires on a THROW, not on a
      // returned error object, and nothing else reads this return value. A
      // FAILED outcome, so Admin → Automation Health and the daily failure
      // digest can see it.
      return { success: false, error: err.message, outcome: automationOutcome_('failed', err.message) };
    }
    finally { lock.releaseLock(); }
  });
}

/** READ-ONLY dry run of the monthly accrual (operator 2026-09-14). Answers the
 *  two questions the audit row cannot: what will tonight's 6pm job credit, and
 *  why does THIS rep read zero? Nothing is written — no balance, no audit row,
 *  no stamp — and the single reason to trust the answer is that it shares
 *  `planPtoAccrualRun_` with the real job (g59: a DRAFT preview goes through
 *  the ONE resolver, or it is a second implementation wearing the first one's
 *  name).
 *
 *  Top-level → reachable via google.script.run, so it carries the INV-44
 *  MANAGER_EMAILS gate. Deliberately NOT locked: it only reads, and a 15s
 *  ScriptLock on a diagnostic would contend with live punches for no benefit.
 *  The trade is that a preview taken WHILE the credit runs can read half-
 *  applied state — so the preview is advisory and the job stays the record.
 *
 *  Deliberately does NOT short-circuit on the `enablePtoTracking` flag the way
 *  the credit does: "nothing will happen, and here is the switch that is off"
 *  is the more useful answer than an empty report. The flag is reported.
 *
 *  INSPECT MODE — `previewPtoAccruals('2026-08')`: report what ONE completed
 *  month is worth on the Timesheet AS IT READS NOW, ignoring the column-R
 *  stamp. The ordinary preview only reports OWED months, so once the stamp has
 *  closed a month it answers "nothing owed" — true, and useless to an operator
 *  asking why that month came out at zero (the 2026-09-15 round: all three PH
 *  reps were stamped through 2026-08, so the month in question was invisible).
 *  Ignoring the stamp is the whole point, so the report SAYS it is ignoring it
 *  and marks every rep whose stamp already settles that month — the numbers
 *  must not imply a credit that will never come. A month that is not yet
 *  complete is REFUSED rather than reported short.
 *
 *  Run it from the Apps Script editor (the summary lands in the execution log
 *  via `text`) or call it from a manager surface for the structured form. */
function previewPtoAccruals(monthYm) {
  assertManagerCaller_('previewPtoAccruals');
  const tz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const nowYm = Utilities.formatDate(new Date(), tz, 'yyyy-MM');
  // INSPECT mode: a named COMPLETED month, stamp ignored. Both guards refuse
  // rather than degrade — a preview that silently inspected the wrong month, or
  // a partial one, is worse than no preview, because the operator acts on it.
  const inspectYm = (monthYm === null || monthYm === undefined) ? '' : String(monthYm).trim();
  const monthErr = accrualInspectMonthError_(inspectYm, nowYm);
  if (monthErr) return { success: false, error: 'previewPtoAccruals: ' + monthErr + ' [' + tz + ']' };
  try {
    const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
    const rows = sheet.getDataRange().getValues();
    // Reconciliation is reported only in the ORDINARY preview. In inspect mode
    // the per-rep SETTLED marker already answers the same question for the one
    // month being looked at, and two overlapping verdicts on one report is how
    // an operator ends up believing the wrong one.
    const recMonths = inspectYm ? [] : accrualReconcileMonths_(nowYm, PTO_ACCRUAL_RECONCILE_MONTHS);
    const run = planPtoAccrualRun_(rows, nowYm, inspectYm, recMonths, accrualCreditHistory_);
    const out = {
      success: true,
      enabled: !!getFlag_('enablePtoTracking'),
      nowYm: nowYm,
      tz: tz,
      inspectYm: run.inspectYm,
      basis: run.basis,
      hoursPerDay: run.perDay,
      range: run.range,
      reconcileWindow: run.reconcileMonths,
      archivedRows: run.archivedRows,
      reps: run.entries.map((p) => ({
        id: p.emp.id,
        name: p.emp.name,
        rate: p.rate,
        stamp: p.stamp,
        months: p.months.slice(),
        seeds: !!p.plan.seeded,
        recoveredFrom: p.recoveredFrom || '',
        capped: p.plan.capped || 0,
        newStamp: p.plan.newStamp,
        // null (not 0) when no month is owed: there is nothing to read hours
        // for, which is not the same claim as "read them and they were zero".
        hours: p.months.length ? p.totalHours : null,
        incompleteDays: p.incompleteDays,
        orphanDays: p.orphanDays,
        onTimesheet: p.onTimesheet,
        wouldCreditDays: (p.months.length && p.earned) ? p.earned.days : 0,
        wouldCreditPtoHours: (p.months.length && p.earned) ? p.earned.ptoHours : 0,
        zeroReason: (p.months.length && p.earned && p.earned.days <= 0) ? accrualZeroReason_(p) : '',
        // INSPECT only: does column R already consider this month settled? If
        // it does, the real job will NEVER credit what this report shows
        // without a deliberate stamp rewind — the report must say so rather
        // than let the numbers imply a credit is coming.
        settled: !!(inspectYm && (p.recoveredFrom || p.stamp) && (p.recoveredFrom || p.stamp) >= inspectYm),
      })),
    };
    // What the next credit run WOULD reconcile — read-only, through the same
    // planner the job uses, so the preview cannot promise a top-up the job
    // would not make.
    out.reconcile = [];
    out.ledgerTruncated = false;
    if (recMonths.length && run.hoursIdx) {
      const ledger = readAccrualLedger_(addDaysIso_(recMonths[recMonths.length - 1] + '-01', -10));
      out.ledgerTruncated = !!ledger.truncated;
      out.reconcile = planAccrualReconcile_(run.entries, ledger, run.hoursIdx, recMonths, run.basis, run.perDay)
        .map((r) => ({ id: r.emp.id, name: r.emp.name, months: r.monthsKey, action: r.action,
                       ledgerHours: r.ledgerHours, hoursNow: r.hoursNow, deltaDays: r.deltaDays,
                       incompleteDays: r.incompleteDays, orphanDays: r.orphanDays, why: r.why || '' }));
    }
    out.text = formatPtoAccrualPreview_(out);
    Logger.log(out.text);
    return out;
  } catch (err) {
    // No stampAutomationError_ here: this is a DIAGNOSTIC, and a failed preview
    // must not light up the health dot for a job that has not itself failed.
    return { success: false, error: err.message };
  }
}

/** EDITOR ENTRY POINT — inspect the PREVIOUS completed month, one click.
 *
 *  The Apps Script editor's ▶ Run calls the selected function with NO
 *  arguments: there is no field for one in the picker. So `previewPtoAccruals`
 *  is runnable from the editor only in its no-argument form, and the INSPECT
 *  form — the half that can see a month the column-R stamp has closed — was
 *  unreachable from the one place an operator actually runs it. Shipping a
 *  function whose useful form cannot be invoked is not shipping it.
 *
 *  The previous completed month is the question that RECURS ("last month came
 *  out wrong — why?"), so it gets the entry point. An older or arbitrary month
 *  still needs an argument: call `previewPtoAccruals('2026-05')` from a scratch
 *  function, or from a manager surface.
 *
 *  The month is DERIVED, never composed here: `accrualMonthsToCredit_('', ym)`
 *  is the seed path, whose whole job is "the last month that is complete",
 *  including the year boundary. A second piece of month arithmetic would be a
 *  second definition of the accrual period (INV-179).
 *
 *  Top-level → reachable via google.script.run, so it carries the INV-44 gate
 *  in its own body rather than inheriting one: a reader must see the gate here,
 *  and the refusal should name the function the caller actually invoked. */
function previewPtoAccrualsLastMonth() {
  assertManagerCaller_('previewPtoAccrualsLastMonth');
  const tz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const nowYm = Utilities.formatDate(new Date(), tz, 'yyyy-MM');
  return previewPtoAccruals(accrualMonthsToCredit_('', nowYm).newStamp);
}

/** PURE (Node-pinned): the preview as a text block for the execution log.
 *  Pure so a pin can assert the wording — and the honesty of it — without a
 *  spreadsheet: a rep who will be credited nothing must SAY why, never render
 *  as a bare 0 (the whole reason this function exists). */
function formatPtoAccrualPreview_(o) {
  const L = [];
  L.push(o.inspectYm
    ? ('── PTO accrual INSPECTION of ' + o.inspectYm + ' — NOTHING WAS WRITTEN ──')
    : '── PTO accrual preview — NOTHING WAS WRITTEN ──');
  L.push('Now ' + o.nowYm + ' (' + o.tz + ') · rule: ' + o.basis + ' worked hours earns the rep\'s column-Q rate' +
    ' in PTO hours · ' + o.hoursPerDay + ' PTO hours = 1 day');
  if (o.inspectYm) {
    L.push('Column R is IGNORED below — this is what ' + o.inspectYm + ' is worth on the Timesheet as it reads NOW,' +
      ' which is not necessarily what was credited at the time.');
  }
  if (!o.enabled) L.push('!! enablePtoTracking is OFF — the real job will credit NOTHING until it is on.');
  L.push(o.range ? ('Timesheet read: ' + o.range.start + ' … ' + o.range.end +
    (o.archivedRows ? ' (incl. ' + o.archivedRows + ' archived row(s))' : ''))
    : 'Timesheet read: none needed — no rep owes a completed month.');
  if (!o.reps.length) {
    L.push('No accruing reps: no roster row carries a usable column-Q rate (or every one is PTO-disabled).');
    return L.join('\n');
  }
  let totalDays = 0;
  o.reps.forEach((r) => {
    totalDays += r.wouldCreditDays;
    const who = r.name + ' [' + r.id + ']';
    if (!o.inspectYm && r.seeds) {
      L.push('  · ' + who + ' — SEEDS to ' + r.newStamp + ' (blank column R, no credit on record): credits nothing, by design. ' +
        'If ' + r.newStamp + ' is owed, set column R one month earlier first.');
      return;
    }
    if (!o.inspectYm && r.recoveredFrom) {
      L.push('  · ' + who + ' — column R is blank or unreadable; the newest credit on record is ' + r.recoveredFrom +
        ', so the run plans from it and rewrites the cell to ' + r.newStamp + '.');
    }
    if (!r.months.length) {
      L.push('  · ' + who + ' — nothing owed (column R already ' + (r.stamp || '(blank)') + ').');
      return;
    }
    const tail = (r.incompleteDays ? ' · ' + r.incompleteDays + ' incomplete day(s) NOT counted' : '') +
                 (r.orphanDays ? ' · ' + r.orphanDays + ' clock-out-only day(s) NOT counted' : '') +
                 (!o.inspectYm && r.capped ? ' · CAPPED: ' + r.capped + ' older month(s) will be SKIPPED' : '');
    L.push('  · ' + who + ' — ' + r.months.join(',') + ': ' + r.hours + ' h at ' + r.rate + '/' + o.basis +
      'h → ' + r.wouldCreditPtoHours + ' PTO hours = ' + r.wouldCreditDays + ' day(s)' + tail);
    if (r.zeroReason) L.push('      WHY ZERO: ' + r.zeroReason);
    if (r.settled) {
      L.push('      SETTLED: column R already reads ' + r.stamp + ', so the job will NOT credit this' +
        (r.wouldCreditDays > 0 ? ' — set column R to the month BEFORE ' + o.inspectYm + ' to re-credit it.' : '.'));
    }
  });
  const rec = o.reconcile || [];
  if (rec.length) {
    const open = rec.filter((r) => r.action !== 'ok');
    L.push('── Reconcile: ' + ((o.reconcileWindow || []).join(', ') || 'recent months') +
      ' vs what was already credited ──');
    if (!open.length) {
      L.push('  Nothing outstanding — every credited month still reads the hours it was paid for.');
    }
    open.forEach((r) => {
      const who = r.name + ' [' + r.id + ']';
      if (r.action === 'topup') {
        L.push('  · ' + who + ' — ' + r.months + ': credited for ' + r.ledgerHours + ' h, now reads ' +
          r.hoursNow + ' h → the next credit run TOPS UP ' + r.deltaDays + ' day(s)' +
          (r.incompleteDays || r.orphanDays ? ' (' + ((r.incompleteDays || 0) + (r.orphanDays || 0)) +
            ' day(s) still without a usable pair)' : ''));
      } else if (r.action === 'shortfall') {
        L.push('  · ' + who + ' — ' + r.months + ': ' + r.why +
          '. NOT clawed back — a deleted punch needs a person.');
      } else {
        L.push('  · ' + who + ' — ' + r.months + ': NOT reconciled (' + r.why + ').');
      }
    });
    if (o.ledgerTruncated) {
      L.push('  !! the ledger read hit its row cap — an older month may not have been checked.');
    }
  }
  L.push(o.inspectYm
    ? ('Total ' + o.inspectYm + ' is WORTH: ' + (Math.round(totalDays * 100) / 100) + ' day(s) across ' +
       o.reps.filter((r) => r.wouldCreditDays > 0).length + ' rep(s). Nothing was credited by this run.')
    : ('Total that WOULD be credited: ' + (Math.round(totalDays * 100) / 100) + ' day(s) across ' +
       o.reps.filter((r) => r.wouldCreditDays > 0).length + ' rep(s). Re-run creditMonthlyPtoAccruals to apply.'));
  return L.join('\n');
}
/** The month list a plan owes: stamp+1 .. newStamp, capped to plan.months
 *  (the newest ones — the cap drops the OLDEST, which the audit row names). */
function accrualMonthList_(stampYm, plan) {
  if (!plan || plan.months <= 0) return [];
  const out = [];
  const parts = plan.newStamp.split('-');
  let y = +parts[0], m = +parts[1];
  for (let k = 0; k < plan.months; k++) {
    out.unshift(y + '-' + String(m).padStart(2, '0'));
    m -= 1; if (m === 0) { m = 12; y -= 1; }
  }
  return out;
}
/** One month's slice out of a range-wide index. The index stores per-rep
 *  totals for the whole range, so a MULTI-month catch-up re-walks that rep's
 *  days; single-month runs (the daily norm) never call this. */
function workedHoursForEmpMonth_(idx, empId, startIso, endIso) {
  const days = (idx && idx.perDayByEmp && idx.perDayByEmp[empId]) || null;
  if (!days) return { hours: 0, incompleteDays: 0, orphanDays: 0 };
  let hours = 0, incomplete = 0, orphan = 0;
  Object.keys(days).forEach((date) => {
    if (date < startIso || date > endIso) return;
    const v = days[date];
    if (v === TIMESHEET_DAY_INCOMPLETE) incomplete++;
    else if (v === TIMESHEET_DAY_ORPHAN) orphan++;
    else hours += v;
  });
  return { hours: +hours.toFixed(2), incompleteDays: incomplete, orphanDays: orphan };
}
/**
 * The ONE roster-INCLUSION predicate: a row counts as a CURRENT employee iff
 * it carries a non-blank email. Returns the trimmed email, or '' — so a caller
 * writes `if (!empRosterEmail_(row)) continue;` and also has the value.
 *
 * WHY A PREDICATE (cycle-15 F3 — the INV-167 shape, on a second column):
 * offboarding here means clearing the email while KEEPING the name (so history
 * still reads), and a name-only row is not a person to count. FOURTEEN walks
 * each decided that for themselves, and they did not agree:
 *   • NINE tested raw truthiness  — `if (!rows[i][EMP.EMAIL]) continue;`
 *   • THREE tested trimmed        — `if (!String(...||'').trim()) continue;`
 *   • TWO tested nothing at all   — getTeamMetrics (acts on it) and
 *     getPunctualityReport (harmless — it self-filters on `!dates.length`).
 * So a WHITESPACE-ONLY email cell made the first two groups DISAGREE, exactly
 * as column L did before `cnEnrolledSheetId_` (INV-167), and getTeamMetrics
 * admitted an offboarded rep outright: its gate is
 * `if (cdr || noteCount > 0 || …)`, and an offboarded name still matching DQE
 * history satisfies it — so a departed employee got a full row in the
 * manager's team table AND their volume flowed into teamTotals.
 * Trimming here makes every walk agree on one answer; it can only NARROW the
 * four raw-truthiness call sites (a whitespace-only cell is now excluded),
 * which is the correct direction and matches INV-167's resolution.
 *
 * NOT an authorization check — `getEmployeeInfo_` still identifies the caller.
 * This governs only whether a roster ROW is counted in a team-wide walk.
 */
function empRosterEmail_(row) {
  return String((row && row[EMP.EMAIL]) || '').trim();
}
// ── 22post E — Dashboard widget layouts: the manager's optional team default ──
// A rep's own layout lives in their browser (umsDashLayout). A manager MAY save
// a team default here, which the rep's Dashboard uses until they save their
// own; with neither, the base layout (today's arrangement) applies. The client
// resolves the three (clkDashResolveLayout_), so a missing or unreadable
// default can never leave the Dashboard empty.

/** PURE (Node-pinned) — a layout from anywhere (the client's object items, or
 *  the stored compact "id:shown:width" strings) → {items: [{id, show, width}]}
 *  over DASH_WIDGET_IDS only, deduped, width 'half'|'full'; null when nothing
 *  usable is left or nothing would be shown. */
function dashLayoutSanitize_(raw) {
  const src = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : (raw && Array.isArray(raw.i) ? raw.i : null));
  if (!src) return null;
  const seen = {}, items = [];
  src.slice(0, 40).forEach(function (it) {
    let id, show, width;
    if (typeof it === 'string') {
      const p = it.split(':');
      id = p[0]; show = p[1] !== '0'; width = p[2] === 'f' ? 'full' : 'half';
    } else if (it && typeof it === 'object') {
      id = it.id; show = it.show !== false; width = it.width === 'full' ? 'full' : 'half';
    } else return;
    id = String(id || '');
    if (DASH_WIDGET_IDS.indexOf(id) < 0 || seen[id]) return;
    seen[id] = 1;
    items.push({ id: id, show: !!show, width: width });
  });
  if (!items.length || !items.some(function (x) { return x.show; })) return null;
  return { items: items };
}
/** PURE — the stored compact form of a sanitized layout. */
function dashLayoutCompact_(layout) {
  return (layout.items || []).map(function (x) { return x.id + ':' + (x.show ? 1 : 0) + ':' + (x.width === 'full' ? 'f' : 'h'); });
}
function dashTeamLayoutsRead_() {
  let map = {};
  try { map = JSON.parse(PropertiesService.getScriptProperties().getProperty(DASH_TEAM_LAYOUTS_PROP) || '{}') || {}; } catch (_) { map = {}; }
  return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
}
/** The layouts that bear on this employee: `team` = their manager's saved
 *  default (roster ManagerEmail), `own` = the default they saved as a manager.
 *  Best-effort: an unreadable property reads as none (the base layout). */
function dashTeamLayoutFor_(emp) {
  const out = { team: null, own: null, teamBy: '' };
  try {
    const map = dashTeamLayoutsRead_();
    const mgr = String((emp && emp.managerEmail) || '').trim().toLowerCase();
    const me = String((emp && emp.email) || '').trim().toLowerCase();
    if (mgr && map[mgr]) { out.team = dashLayoutSanitize_(map[mgr]); out.teamBy = String(map[mgr].by || ''); }
    if (emp && emp.isManager && me && map[me]) out.own = dashLayoutSanitize_(map[me]);
  } catch (_) {}
  return out;
}
/** Manager-gated: save (or, with `null`, clear) the caller's team default.
 *  Sanitized first; a layout that shows nothing is refused, never stored. */
function saveTeamDashboardLayout(layout) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
    const me = String(emp.email || '').trim().toLowerCase();
    if (!me) return { success: false, error: 'Your roster row has no email.' };
    const clean = layout === null ? null : dashLayoutSanitize_(layout);
    if (layout !== null && !clean) return { success: false, error: 'Show at least one widget — a team default cannot leave the Dashboard empty.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const map = dashTeamLayoutsRead_();
      if (clean) {
        map[me] = { i: dashLayoutCompact_(clean), by: String(emp.name || ''), at: Date.now() };
        const keys = Object.keys(map);
        if (keys.length > DASH_TEAM_LAYOUTS_MAX) return { success: false, error: 'Too many team defaults are stored (' + DASH_TEAM_LAYOUTS_MAX + ') — clear an unused one first.' };
      } else {
        delete map[me];
      }
      propSetBounded_(DASH_TEAM_LAYOUTS_PROP, JSON.stringify(map), { hint: 'clear an unused team default' });
    } finally { lock.releaseLock(); }
    try { writeAuditLog_(emp, 'DashboardTeamLayout', '', '', false, 0, clean ? 'saved: ' + dashLayoutCompact_(clean).join(',') : 'cleared'); } catch (e) {}
    return { success: true, layout: clean };
  } catch (err) { return { success: false, error: err.message }; }
}
function getEmployeeState() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Your account is not registered. Contact your manager.' };
    const empTz = empTz_(emp);
    const { today, punches } = getTodayPunches_(emp.id, empTz);
    const offKind = empTimeOffToday_(emp.id, today);
    return {
      name: emp.name, id: emp.id, today, punches,
      nextActions: getNextActions_(punches),
      adjustWindowDays: CONFIG.ADJUST_WINDOW_DAYS,
      adjustReasonThresholdDays: CONFIG.OLD_ADJUST_ALERT_DAYS,
      selfUndoWindowSeconds: CONFIG.SELF_UNDO_WINDOW_SECONDS,
      payCycle: emp.payCycle, payAnchor: emp.payAnchor,
      isManager: emp.isManager,
      // Admin tier (Manage module's Admin tab) — a subset of managers. Gates the
      // adminOnly tab client-side AND the config/system endpoints server-side
      // (they check emp.isAdmin; admin == manager until ADMIN_EMAILS is set).
      isAdmin: emp.isAdmin,
      // Spanish Inbox access — managers OR a SPANISH_INBOX_MEMBERS rep (INV-31
      // amendment); gates the dashboard Spanish card + the metricsSpanish tab.
      canSeeSpanish: canSeeSpanishInbox_(emp),
      // QA module access — managers OR a QA_MEMBERS rep (the same pattern);
      // gates the qaQueue tab. Agents stay outside in v1 (operator decision:
      // they do not see their reviews yet).
      canSeeQa: canSeeQa_(emp),
      // 28post Batch 1 — the KPI colour cut-offs, once for every page that shows
      // Transfer % or coverage. Here, not in the metrics payloads: those are
      // cached for hours, and a saved change must not wait for them.
      kpiBands: getKpiBands_(),
      // 22post E — the Dashboard layout defaults that bear on this employee:
      // their manager's team default, and (for a manager) the one they saved.
      // The client resolves own → team → base, so null is always safe.
      dashLayouts: dashTeamLayoutFor_(emp),
      // DeptRequests v2 — the rep's department memberships (canonical names);
      // gates the Dept Requests "Incoming" inbox section client-side.
      departments: empDepartments_(emp),
      timezone: empTz,
      timezoneAbbr: tzAbbr_(empTz),
      // ALL-CST policy (operator 2026-08-28): every agent, regardless of
      // location, operates on the CST work schedule — so the roster Timezone
      // column is the SCHEDULE FRAME and should equal this anchor for every
      // agent. The client's tzMismatchCheck_ warns when a profile drifts from
      // it (a blank cell falling back to CONFIG.TIMEZONE is the dangerous
      // case); the old browser-vs-profile comparison is retired, since an
      // offshore agent's browser disagreeing with a CST profile is
      // normal-by-policy, not a fault. Additive — an older client ignores it.
      workAnchorTz: CONFIG.MANAGER_TIMEZONE,
      schedule: empShiftSchedule_(emp, empTz),   // Turn D: column-O override wins
      // F2 (cycle 18) — the shell reminder ticker needs to know this is a day
      // OFF, not just what the shift shape is. Approved PTO only; a pending
      // request is not yet a day off.
      // T5 (cycle 22): a HALF day is not a day off. It used to set offToday
      // and silence every inferred reminder for the hours the rep works. A
      // half day has no fixed start or end (the T5 rework, operator
      // 2026-09-25) — only a minimum of hours, shipped here so the ticker
      // carries no literal of it (the g131 rule).
      offToday: offKind === 'full',
      halfDayOff: (offKind === 'morning' || offKind === 'afternoon') ? offKind : null,
      halfDayMinHours: CONFIG.PTO_HOURS_PER_DAY / 2,
      // 26post R1: the India team punches in ADP — the ticker's clock-in and
      // clock-out reminders are off for them (the rule is the server's).
      clockRemindersOff: clockNudgesOffForCycle_(emp.payCycle),
      // Operator 2026-08-31: today's PENDING adjustment requests, so the Clock
      // view can say a fix is in flight instead of showing a bare punch button
      // to a rep who has already asked for one. Additive + client-guarded —
      // an older client ignores it.
      pendingAdjustments: empPendingAdjustments_(emp.id, today),
      ptoEnabled: !!(getFlag_('enablePtoTracking') && emp.ptoEnabled),
      annualLeave: emp.annualLeave,
      sickLeave: emp.sickLeave,
      annualLeaveMax: CONFIG.ANNUAL_LEAVE_MAX || 15,
      sickLeaveMax:   CONFIG.SICK_LEAVE_MAX   || 10,
      // Cycle-13 follow-on: `annualPlannedUpcoming` was REMOVED here, along with
      // its `getUpcomingAnnualPlanned_` helper. Its only reader was
      // `renderPtoMini_`, deleted in cycle 8 when the Dashboard redesign moved
      // Annual PTO to the Time/PTO tab — and that tile computes its own
      // pending-planned total client-side from `data.allRequests` (INV-72). The
      // field had been shipped on every getEmployeeState call, and a whole
      // TimeOffRequests read performed for it, with nobody reading either. Batch
      // 2's A8 hardened that helper's error path; this supersedes it — the
      // honest end state was that the whole path was dead. (INV-74 / the L11
      // "misleading dead code" class.)
      flags: getClientFeatureFlags_(),
      // Blue-green: a short label ('DEV') shown as a banner so an isolated dev
      // instance can't be mistaken for the team's live one. '' on prod → no banner.
      instanceLabel: instanceLabel_(),
    };
  } catch (err) { return { error: err.message }; }
}
function recordPunch(punchType, custom) {
  // Operator 2026-08-17 ("noticeable delay before the confirmation toast and
  // the buttons change"): the client used to make TWO sequential round trips —
  // the punch write, then a full getEmployeeState refetch — before anything on
  // screen moved. The fresh state now RIDES the punch response, computed here
  // in the wrapper AFTER the core's finally has released the global ScriptLock
  // (state assembly is reads-only — mostly the cached roster + one bounded
  // today-punches read — and holding the write lock through it would tax every
  // concurrent punch, the INV-153 starvation reasoning). Additive field: an
  // old client ignores it and refetches as before; a state-assembly failure
  // degrades the same way (the client falls back to its own refetch).
  const result = recordPunchCore_(punchType, custom);
  if (result && result.success) {
    try { result.state = getEmployeeState(); } catch (e) { /* client refetches */ }
  }
  return result;
}
function recordPunchCore_(punchType, custom) {
  // F26 (cycle 26): the caller is read BEFORE the lock (g17 / F58). This is a
  // private helper under the public recordPunch, so the F58 net — which looked
  // only at public functions that take the lock themselves — never saw it: a
  // signed-in domain user who is not on the roster waited up to 15 s on the
  // one project lock, then held it through a roster read, in front of every
  // rep's punch, to be told "Employee not found".
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Employee not found.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let alertPayload = null;
  try {

    const empTz    = empTz_(emp);
    const now      = new Date();
    const todayStr = fmtDateTz_(now, empTz);
    const nowTime  = fmtTimeTz_(now, empTz);
    const isAdj    = !!custom;

    if (isAdj) {
      if (!custom.date || !/^\d{4}-\d{2}-\d{2}$/.test(custom.date))
        return { success: false, error: 'Invalid date format (expected yyyy-MM-dd).' };
      if (!custom.time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(custom.time))
        return { success: false, error: 'Invalid time format (expected HH:mm, 24-hour).' };
    }
    if (!PUNCH_LABELS_.includes(punchType))
      return { success: false, error: 'Unknown punch type: ' + punchType };

    const date = isAdj ? custom.date : todayStr;
    const time = isAdj ? (custom.time + ':00') : nowTime;
    const dir  = ['ClockIn','LunchIn'].includes(punchType) ? 'IN' : 'OUT';

    if (date > todayStr) return { success: false, error: 'Cannot record punches for future dates.' };
    if (date === todayStr && time > nowTime)
      return { success: false, error: 'Cannot record punches in the future.' };

    // Min-interval safeguard: prevent accidental rapid-fire punches.
    // Only applies to live (non-adjustment) punches AND only considers prior
    // live punches as the "last punch" — an adjustment a moment ago should not
    // block the next live punch, since adjustments aren't fat-finger risk.
    if (!isAdj) {
      const { punches: todayPunches } = getTodayPunches_(emp.id, empTz);
      const livePunches = todayPunches.filter(p => !p.isAdjustment);
      if (livePunches.length > 0) {
        const last = livePunches[livePunches.length - 1];
        const secondsSince = timeDiffSeconds_(last.time, nowTime);
        if (secondsSince >= 0 && secondsSince < CONFIG.MIN_PUNCH_INTERVAL_SECONDS) {
          const wait = CONFIG.MIN_PUNCH_INTERVAL_SECONDS - secondsSince;
          return { success: false, error:
            `Your last punch was just ${secondsSince}s ago. Please wait ${wait}s before punching again ` +
            `(if you made a mistake, use Adjust instead).` };
        }
      }
      // M-1 (cycle 10): enforce the SAME next-action state machine the client
      // renders its buttons from (getNextActions_ over today's sorted punches).
      // A fresh client can only offer valid actions, so this never rejects a
      // legitimate click; a STALE window (second browser / pinned pop-out that
      // missed a punch made elsewhere, or a direct RPC) could otherwise append
      // a duplicate ClockIn/ClockOut or an out-of-sequence lunch punch — rows
      // every downstream consumer (Day Edit's one-slot-per-type model, hours,
      // live status, the ADP export) mis-models. Multi-lunch stays legal:
      // getNextActions_ offers LunchOut again after LunchIn. Adjustments
      // bypass (back-fills are validated by their own window/format guards).
      const validNext = getNextActions_(todayPunches);
      if (validNext.indexOf(punchType) < 0) {
        const lastAny = todayPunches.length ? todayPunches[todayPunches.length - 1] : null;
        return { success: false, error:
          `Cannot record ${punchType} — ` +
          (lastAny ? `your last punch today is ${lastAny.type} at ${toDisplayTime_(lastAny.time)}.`
                   : `you haven't clocked in yet.`) +
          ` Refresh the page for current actions, or use Adjust to fix a mistake.` };
      }
    }

    let daysBack = 0;
    let reason   = '';
    if (isAdj) {
      // Employee immediate-fix is gated by the employeeImmediateAdjust flag
      // (#4a/#4b toggle). When off, non-managers must route adjustments through
      // the approval queue (submitPunchAdjustRequests). Managers self-adjusting
      // via this path are always allowed (they're trusted; they also have Day
      // Edit). Server-enforced so hiding the "Apply now" button can't be bypassed.
      if (!emp.isManager && !getFlag_('employeeImmediateAdjust')) {
        return { success: false, error:
          'Immediate punch adjustments are turned off — submit an adjustment request for manager approval instead.' };
      }
      daysBack = daysBetween_(date, todayStr);
      if (daysBack > CONFIG.ADJUST_WINDOW_DAYS) {
        return { success: false,
          error: `Adjustments are only allowed within the last ${CONFIG.ADJUST_WINDOW_DAYS} days. ` +
                 `Please contact your manager for older corrections.` };
      }
      reason = String(custom.reason || '').trim();
      if (daysBack > CONFIG.OLD_ADJUST_ALERT_DAYS && !reason) {
        return { success: false, error:
          `A reason is required for adjustments more than ${CONFIG.OLD_ADJUST_ALERT_DAYS} days back.` };
      }
    }

    const commentLabel = isAdj ? `ADJ-${punchType}` : punchType;

    if (isAdj) {
      // TC-02 (cycle 23): a break adjustment says which break it means —
      // custom.breakIntent {mode:'add'} or {mode:'correct', target:'HH:mm'} —
      // and is refused rather than guessed when the day already has one.
      const ds = {}; ds[date] = true;
      const c = buildAdjustPunchIndex_(emp.id, ds);
      // TC-05 (cycle 23): an AM/PM slip on a clock punch is refused, not paid.
      if (punchType === 'ClockIn' || punchType === 'ClockOut') {
        const spanErr = punchType === 'ClockIn'
          ? adjustShiftSpanError_(custom.time, adjustIndexLastTime_(c, date, 'ClockOut'))
          : adjustShiftSpanError_(adjustIndexLastTime_(c, date, 'ClockIn'), custom.time);
        if (spanErr) return { success: false, error: spanErr };
      }
      const target = breakAdjustTargetRow_(c.all[date + '|' + punchType] || [], punchType, custom.breakIntent, date);
      if (target.code === 'stale') return { success: false, error: 'There is no ' + target.label + ' at ' +
        breakIntentNorm_(custom.breakIntent).target + ' on ' + date + ' to correct — reopen Adjust to see that day\'s breaks.' };
      if (target.error) return { success: false, error: date + ' already has a ' + target.label + ' at ' + target.times +
        ' — reopen Adjust and choose "add a missing break" or the break this corrects. Nothing was changed.' };
      if (target.rowIndex) {
        c.sheet.getRange(target.rowIndex, ADP.TIME + 1).setValue(sheetSafe_(time));
        c.sheet.getRange(target.rowIndex, ADP.COMMENTS + 1).setValue(sheetSafe_(commentLabel));
        adpSetInferred_(c.sheet, target.rowIndex, false);   // E2: a person's time is no longer an inferred one
        adpSetAdjReason_(c.sheet, target.rowIndex, reason);   // 26post P1 — the rep's own reason, on the row
      } else {
        appendToAdpSheet_(emp, date, time, dir, commentLabel);
        if (reason) adpSetAdjReason_(c.sheet, c.sheet.getLastRow(), reason);   // inside the lock: the last row is this one
      }
      reason = (reason + breakIntentNote_(punchType, custom.breakIntent)).trim();
    } else {
      appendToAdpSheet_(emp, date, time, dir, commentLabel);
    }

    if (emp.sheetId) writeToEmployeeSheet_(emp, date, time, dir, punchType);
    writeAuditLog_(emp, punchType, date, time, isAdj, daysBack, reason);
    if (isAdj && daysBack > CONFIG.OLD_ADJUST_ALERT_DAYS) {
      alertPayload = { emp, punchType, date, time, daysBack, reason };
    }
    return { success: true, displayTime: toDisplayTime_(time), punchType, isAdjustment: isAdj };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    if (alertPayload) {
      try {
        notifyManagerOldAdjustment_(
          alertPayload.emp, alertPayload.punchType,
          alertPayload.date, alertPayload.time, alertPayload.daysBack, alertPayload.reason
        );
      } catch (e) { console.warn('Post-release alert send failed: ' + e.message); }
    }
  }
}
function getTimesheetData(startDate, endDate) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Employee not found.' };
    return buildTimesheetForEmployee_(emp, startDate, endDate);
  } catch (err) { return { error: err.message }; }
}
function getCalendarData(year, month) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Employee not found.' };
    return buildCalendarForEmployee_(emp, year, month);
  } catch (err) { return { error: err.message }; }
}

// ── Pay statement (operator 2026-08-17) ────────────────────────────────────
// Detailed per-period payroll data so an agent can check their own hours for
// discrepancies without asking payroll. Own-data-only by construction (the
// caller's identity resolves the target); a manager/admin may view any rep via
// the optional repEmpId (the getEmployeeTimesheetForManager posture). Hourly
// pay rates live in roster column P (EMP.PAY_RATE) and are read ONLY here —
// never spread onto emp objects, so no other endpoint can leak a rate.
/** The ONE reader of roster column P: positive finite hourly rate, or null.
 *  Tolerates "$18.50" / "18.50/hr" (strips everything but digits + dot);
 *  a 15-col legacy row (no column P yet) reads as undefined → null. */
function empPayRate_(row) {
  const raw = String(row && row[EMP.PAY_RATE] != null ? row[EMP.PAY_RATE] : '').replace(/[^0-9.]/g, '');
  const v = parseFloat(raw);
  return (isFinite(v) && v > 0) ? v : null;
}
/** Rate lookup by employee id — the single consumer path for column P. */
function empPayRateById_(empId) {
  const rows = getEmployeeRosterRows_();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() === String(empId).trim()) return empPayRate_(rows[i]);
  }
  return null;
}
/** PURE — the pay period `offset` periods before the current one (0 = current,
 *  clamped 0..6). Biweekly shifts the CURRENT range (the org-anchor boundary
 *  getCurrentBiweeklyRange_ resolves — INV-18: the same boundary the ADP
 *  export uses) back 14 days per period; monthly is calendar-month arithmetic
 *  off todayStr (UTC-noon anchors — DST-safe, year wrap handled). */
function payPeriodRange_(cycle, currentBiweekly, todayStr, offset) {
  let off = parseInt(offset, 10);
  if (isNaN(off) || off < 0) off = 0;
  if (off > 6) off = 6;
  if (String(cycle || '').toLowerCase() === 'biweekly') {
    if (!currentBiweekly || !currentBiweekly.start || !currentBiweekly.end) return null;
    const shift = function (iso) {
      const d = new Date(iso + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() - off * 14);
      return d.toISOString().substring(0, 10);
    };
    return { start: shift(currentBiweekly.start), end: shift(currentBiweekly.end), offset: off };
  }
  const y = parseInt(String(todayStr).substring(0, 4), 10);
  const m = parseInt(String(todayStr).substring(5, 7), 10);
  if (!y || !m) return null;
  const first = new Date(Date.UTC(y, m - 1 - off, 1, 12));
  const last  = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0, 12));
  return { start: first.toISOString().substring(0, 10), end: last.toISOString().substring(0, 10), offset: off };
}
function getMyPayStatement(offset, repEmpId) {
  try {
    const caller = getEmployeeInfo_();
    if (!caller) return { error: 'Employee not found.' };
    let target = caller, viewingOther = null;
    const reqId = String(repEmpId || '').trim();
    if (reqId && reqId !== caller.id) {
      // Only the rep themself, a manager, or an admin sees a statement — the
      // operator's own-data rule. (isAdmin ⊆ isManager, so one check covers both.)
      if (!caller.isManager) return { error: 'Manager access required.' };
      target = lookupEmployeeById_(reqId);
      if (!target) return { error: 'Employee not found.' };
      viewingOther = { id: target.id, name: target.name };
    }
    const empTz = empTz_(target);
    const todayStr = fmtDateTz_(new Date(), empTz);
    const cycle = target.payCycle || 'Monthly';
    const currentBiweekly = String(cycle).toLowerCase() === 'biweekly'
      ? getCurrentBiweeklyRange_(todayStr) : null;
    if (String(cycle).toLowerCase() === 'biweekly' && !currentBiweekly)
      return { error: 'No biweekly pay anchor is configured — ask your manager.' };
    const range = payPeriodRange_(cycle, currentBiweekly, todayStr, offset);
    if (!range) return { error: 'Could not resolve the pay period.' };

    // 26post P2: the over-40 rule reads WHOLE Sunday–Saturday weeks, so the
    // timesheet is read from the first week's Sunday to the last week's
    // Saturday, and the period's own days and totals are cut out of it.
    const wide = buildTimesheetForEmployee_(target, payWeekStart_(range.start), payWeekEnd_(range.end));
    if (wide.error) return { error: wide.error };
    const ts = payPeriodSlice_(wide, range.start, range.end);

    // Approved PTO in the period (deduction days via getLeaveDeduction_ — the
    // INV-72 authoritative map; status compared NORMALIZED, INV-183).
    const pto = [];
    const toRows = getOrCreateTimeOffSheet_().getDataRange().getValues();
    for (let i = 1; i < toRows.length; i++) {
      if (String(toRows[i][TO.EMP_ID]).trim() !== target.id) continue;
      if (String(toRows[i][TO.STATUS] || '').trim().toLowerCase() !== 'approved') continue;
      const d = normalizeDate_(toRows[i][TO.DATE]);
      if (d < range.start || d > range.end) continue;
      const type = String(toRows[i][TO.TYPE] || '');
      pto.push({ date: d, type: type, days: getLeaveDeduction_(type).days });
    }
    pto.sort(function (a, b) { return a.date < b.date ? -1 : 1; });

    // 25post B4 (operator 2026-10-16): every punch-adjustment request filed for
    // a day of the period, with the rep's reason and where it stands, so the
    // statement explains an ADJ day instead of only tagging it. A read that
    // fails says so (adjError) — never an empty list that reads as "no
    // requests" (g53).
    let adjustments = {}, adjError = '';
    try {
      adjustments = payStmtAdjustments_(getOrCreatePunchAdjustSheet_().getDataRange().getValues(),
        target.id, ts.startDate, ts.endDate);
    } catch (e) { adjError = 'Adjustment requests could not be read: ' + e.message; }

    // 26post P1 (operator 2026-12-09): the company holidays in the period — the
    // ONE calendar (getCompanyHolidays_, H1), so a holiday with no punches is
    // labelled, never shown as a missing day to "request an edit" for.
    // 26post P2: read over the whole weeks — a holiday in the period's first
    // week, before the period starts, still makes that week's hours overtime.
    let holidaysWide = {}, holidayError = '';
    try {
      const years = {};
      years[wide.startDate.substring(0, 4)] = 1; years[wide.endDate.substring(0, 4)] = 1;
      holidaysWide = payStmtHolidays_(Object.keys(years).map(function (y) { return getCompanyHolidays_(Number(y)); }), wide.startDate, wide.endDate);
    } catch (e) { holidaysWide = {}; holidayError = 'The company holidays could not be read: ' + e.message; }   // Cycle 27 A5 — SAID, never "no holidays" (g128)
    const holidays = payStmtHolidays_([Object.keys(holidaysWide).map(function (d) { return { date: d, name: holidaysWide[d] }; })], ts.startDate, ts.endDate);

    // 26post P2 (operator 2026-12-09): overtime — a holiday's worked hours, a
    // day a manager marked, and what passes 40 worked hours in the week — and
    // the 8-hour credit for a weekday holiday (no punches; days not yet come
    // are not counted). A mark that could not be read is SAID (g128).
    let marks = {}, otError = '';
    try { marks = overtimeMarksRead_(target.id, wide.startDate, wide.endDate); }
    catch (e) { otError = 'Overtime marks could not be read: ' + e.message; }
    const split = payOvertimeSplit_(wide.days.map(function (d) { return { date: d.date, hours: d.hoursWorked }; }), holidaysWide, marks);
    let ownBounds = null;   // FO-26-109: credited only inside their start and end dates
    // F43 (Cycle 28): a roster that could not be read is not "no start or end
    // date" — the credits below are drawn without them, and the statement SAYS
    // so (g128), rather than crediting every holiday unsaid.
    let boundsError = '';
    try { ownBounds = empDateBoundsFrom_(getEmployeeRosterRows_())[target.id] || null; }
    catch (e) { ownBounds = null; boundsError = 'Start and end dates could not be read: ' + e.message; }
    const credits = payHolidayCredits_(holidays, ts.startDate, ts.endDate <= todayStr ? ts.endDate : todayStr, HOLIDAY_CREDIT_HOURS)
      .filter(function (c) { return payHolidayCovers_(ownBounds, !String(target.email || '').trim(), c.date); });   // Cycle 27 A1: the one rule
    const creditByDate = {};
    credits.forEach(function (c) { creditByDate[c.date] = c.hours; });
    let overtimeHours = 0;
    ts.days = ts.days.map(function (d) {
      const sp = split[d.date];
      const ot = sp ? sp.overtime : 0;
      overtimeHours += ot;
      return Object.assign({}, d, { overtime: ot, otWhy: sp ? sp.why : [], otMarked: !!marks[d.date], holidayCredit: creditByDate[d.date] || 0 });
    });
    overtimeHours = Math.round(overtimeHours * 100) / 100;
    const holidayHours = credits.reduce(function (s, c) { return s + c.hours; }, 0);

    const rate = empPayRateById_(target.id);
    // TC2-9 (cycle 23 Batch 14): the builder reads THROUGH the archive now, so
    // the note means what it says — the archive was needed and could not be
    // read, and the statement may be short (INV-187). It used to be a guess
    // from the window ("old enough to be archived"), shown whether or not
    // anything was missing.
    const archiveNote = !!ts.archiveError;
    return {
      period: { start: ts.startDate, end: ts.endDate, cycle: cycle, offset: range.offset },
      days: ts.days, totalHours: ts.totalHours, daysWorked: ts.daysWorked,
      incompleteCount: ts.incompleteCount, timezone: ts.timezone,
      pto: pto,
      rate: rate,
      // P2: worked hours and credited holiday hours at the rate; overtime at 1× (the operator's choice — no premium).
      estGross: rate != null ? Math.round((ts.totalHours + holidayHours) * rate * 100) / 100 : null,
      holidayHours: holidayHours, overtimeHours: overtimeHours, otError: otError, holidayError: holidayError, boundsError: boundsError,
      archiveNote: archiveNote,
      adjustments: adjustments,
      adjError: adjError,
      holidays: holidays,   // 26post P1
      maxOffset: 6,
      viewingOther: viewingOther,
    };
  } catch (err) { return { error: err.message }; }
}
/** PURE (25post B4) — the PunchAdjustRequests rows for one rep inside
 *  [start, end], grouped by date: punch type, requested time, the rep's
 *  reason, the status and the action (a resume carries its finish time).
 *  Oldest first within a day, so a re-filed request reads after the one it
 *  replaced. */
function payStmtAdjustments_(rows, empId, start, end) {
  const out = {};
  for (let i = 1; i < (rows || []).length; i++) {
    const r = rows[i];
    if (String(r[PAR.EMP_ID]).trim() !== empId) continue;
    const date = normalizeDate_(r[PAR.DATE]);
    if (!date || date < start || date > end) continue;
    const action = parAction_(r[PAR.ACTION]);
    const resume = action === 'resume';
    (out[date] = out[date] || []).push({
      punchType: String(r[PAR.PUNCH_TYPE] || '').trim(),
      time: normalizeTime_(r[PAR.REQ_TIME]).trim().substring(0, 5),
      endTime: resume ? normalizeTime_(r[PAR.END_TIME]).trim().substring(0, 5) : '',
      action: action,
      reason: storedText_(r[PAR.REASON]).slice(0, 500),
      status: String(r[PAR.STATUS] || '').trim(),
      submittedAt: normalizeAuditTs_(r[PAR.SUBMITTED_AT]),
    });
  }
  Object.keys(out).forEach(function (d) {
    out[d].sort(function (a, b) { return String(a.submittedAt).localeCompare(String(b.submittedAt)); });
  });
  return out;
}
function submitTimeOffRequest(date, type, notes) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Employee not found.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    // C17 batch-5 — `notes` was the module's only unbounded client free text
    // (every sibling caps: INV-96 forms, INV-143 subformData, COACH_TEXT_MAX):
    // >50k threw mid-lock; ~45k wrote fine and was echoed whole into the
    // dashboard, calendar, decision email, and — on cancel — the shared
    // AuditLog row that every bounded tail scan reads. 1000 chars is generous
    // for a request note.
    notes = String(notes || '').slice(0, 1000);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      return { success: false, error: 'Invalid date format.' };
    // Cycle-11 L-11 — sanity horizon. The time-off date was the module's only
    // unbounded date write: a typo'd year (e.g. 2062) created an approvable,
    // balance-deducting row that never surfaced in any month view a manager
    // browses. Bounds are generous (a year ahead for planned leave, 90 days
    // back for retroactive filing) and measured in the REP's own tz.
    {
      const todayRep = fmtDateTz_(new Date(), empTz_(emp));
      const ahead = daysBetween_(todayRep, date);
      if (ahead > TIMEOFF_MAX_DAYS_AHEAD)
        return { success: false, error: 'That date is more than a year ahead — double-check the year.' };
      if (ahead < -TIMEOFF_MAX_DAYS_BACK)
        return { success: false, error: 'That date is more than ' + TIMEOFF_MAX_DAYS_BACK + ' days in the past.' };
    }
    if (!isValidTimeOffType_(type))
      return { success: false, error: 'Invalid leave type.' };
    // TC-03 (cycle 23): the range path skipped weekends and company holidays,
    // but a single date was filed and, once approved, deducted for a day the
    // office is closed. The same closed-day rule now applies here.
    const closed = timeOffClosedDayReason_(date);
    if (closed) return { success: false, error: date + ' is ' + closed + ' — no time off is needed for it.' };
    const toSheet = getOrCreateTimeOffSheet_();
    if (hasActiveTimeOffOnDate_(toSheet, emp.id, date))
      return { success: false, error: 'You already have a pending or approved time-off request for that date.' };
    const submittedAt = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    toSheet.appendRow(sheetSafeRow_([emp.id, emp.name, date, type, notes || '', 'Pending', submittedAt]));
    writeAuditLog_(emp, 'TimeOffRequest', date, '', false, 0, type + (notes ? ' — ' + notes : ''));
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
function submitTimeOffRange(startDate, endDate, type, notes) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Employee not found.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    notes = String(notes || '').slice(0, 1000);   // the C17-⑤ bound, matching the single-day path
    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
        !endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate))
      return { success: false, error: 'Invalid date format.' };
    if (startDate > endDate)
      return { success: false, error: 'Start date must be on or before the end date.' };
    if (daysBetween_(startDate, endDate) > TIMEOFF_RANGE_MAX_DAYS)
      return { success: false, error: 'Range too long (max ' + TIMEOFF_RANGE_MAX_DAYS + ' days) — split it into smaller requests.' };
    {
      const todayRep = fmtDateTz_(new Date(), empTz_(emp));
      if (daysBetween_(todayRep, endDate) > TIMEOFF_MAX_DAYS_AHEAD)
        return { success: false, error: 'That range ends more than a year ahead — double-check the year.' };
      if (daysBetween_(todayRep, startDate) < -TIMEOFF_MAX_DAYS_BACK)
        return { success: false, error: 'That range starts more than ' + TIMEOFF_MAX_DAYS_BACK + ' days in the past.' };
    }
    if (!isValidTimeOffType_(type))
      return { success: false, error: 'Invalid leave type.' };
    const span = daysBetween_(startDate, endDate);
    // T7 (cycle 22): a company holiday is skipped like a weekend. It used to
    // file a request for the closed day, and approving the range deducted PTO
    // for it. The calendar is getCompanyHolidays_ (the ONE accessor, g123).
    const hol = companyHolidayMap_(startDate, endDate);
    const days = [];
    let skippedHolidays = 0;
    for (let i = 0; i <= span; i++) {
      const d = addDaysIso_(startDate, i);
      const dow = new Date(d + 'T00:00:00Z').getUTCDay();
      if (dow === 0 || dow === 6) continue;
      if (hol[d]) { skippedHolidays++; continue; }
      days.push(d);
    }
    if (days.length === 0)
      return { success: false, error: 'That range contains only weekend days and company holidays.' };
    const toSheet = getOrCreateTimeOffSheet_();
    // F62 (cycle 25): ONE read of the tab for the whole range, ONE block write.
    const active = timeOffActiveDates_(toSheet.getDataRange().getValues(), emp.id);
    const conflicts = days.filter(d => active[d]);
    if (conflicts.length > 0)
      return { success: false, error: 'You already have a pending or approved request on: ' + conflicts.join(', ') + '. Cancel it or adjust the range.' };
    const submittedAt = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    appendRowsSafe_(toSheet, days.map(d => [emp.id, emp.name, d, type, notes || '', 'Pending', submittedAt]));
    days.forEach(d => {
      writeAuditLog_(emp, 'TimeOffRequest', d, '', false, 0,
        type + ' (range ' + startDate + '..' + endDate + ')' + (notes ? ' — ' + notes : ''));
    });
    return { success: true, count: days.length, skippedWeekendDays: (span + 1) - days.length - skippedHolidays,
             skippedHolidayDays: skippedHolidays };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Employee cancels their own pending time-off request. */
function cancelTimeOffRequest(date, submittedAt) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Employee not found.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = getOrCreateTimeOffSheet_();
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][TO.EMP_ID]).trim() === emp.id
          && normalizeDate_(rows[i][TO.DATE]) === date
          && normalizeAuditTs_(rows[i][TO.SUBMITTED_AT]) === submittedAt) {
        const status = String(rows[i][TO.STATUS]).toLowerCase().trim();
        if (status !== 'pending') {
          return { success: false, error: 'Only pending requests can be cancelled.' };
        }
        const type = String(rows[i][TO.TYPE]);
        const reqNotes = String(rows[i][TO.NOTES] || '');
        sheet.deleteRow(i + 1);
        // Audit row carries enough context to reconstruct the cancelled request
        // from the log alone — the row itself is gone after deleteRow.
        // Neutralize the field separators (· and ") inside the user notes so
        // the · -joined row stays unambiguously parseable (L12).
        const safeNotes = reqNotes.replace(/[·"\r\n]+/g, ' ').trim();
        const auditParts = [type, 'self-cancelled', 'status=' + status];
        if (safeNotes)  auditParts.push('notes="' + safeNotes + '"');
        if (submittedAt) auditParts.push('submittedAt=' + submittedAt);
        writeAuditLog_(emp, 'TimeOffCancel', date, '', false, 0, auditParts.join(' · '));
        return { success: true };
      }
    }
    return { success: false, error: 'Request not found.' };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}


// ════════════════════════════════════════════════════════════════════════════
//  MANAGER API
// ════════════════════════════════════════════════════════════════════════════
function getManagerDashboard() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };

    const mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    const mgrTzAbbr = tzAbbr_(mgrTz);
    const now = new Date();
    const todayStr = fmtDateTz_(now, mgrTz);

    const empRows = getEmployeeRosterRows_();
    const employees = [];
    const empById = {};
    for (let i = 1; i < empRows.length; i++) {
      if (!empRosterEmail_(empRows[i])) continue;   // F3: one predicate
      let tzRaw = empRows[i][EMP.TIMEZONE];
      if (tzRaw === null || tzRaw === undefined) tzRaw = '';
      const tz = String(tzRaw).trim() || CONFIG.TIMEZONE;
      const e = {
        id: String(empRows[i][EMP.ID]).trim(),
        name: String(empRows[i][EMP.NAME]).trim(),
        timezone: tz,
        tzAbbr: tzAbbr_(tz),
        todayStr: fmtDateTz_(now, tz),
        annualLeave: parseFloat(empRows[i][EMP.ANNUAL_LEAVE]) || 0,
        sickLeave:   parseFloat(empRows[i][EMP.SICK_LEAVE])   || 0,
      };
      // F(cycle-8): per-row PTO gate for the pending-card balance projection —
      // coercion-safe parse (Sheets turns 'FALSE' into a native boolean; the
      // standard idiom from adjustLeaveBalance_ / getEmployeeInfo_, INV-27).
      const ptoVal = empRows[i][EMP.PTO_ENABLED];
      const ptoRaw = (ptoVal === null || ptoVal === undefined || ptoVal === '')
        ? '' : String(ptoVal).trim().toLowerCase();
      e.ptoEnabled = !(ptoRaw === 'false' || ptoRaw === 'no' || ptoRaw === 'n' || ptoRaw === '0');
      const lb = new Date(now); lb.setDate(lb.getDate() - CONFIG.MISSED_PUNCH_LOOKBACK_DAYS);
      e.lookbackStr = fmtDateTz_(lb, tz);
      e.isPh = empIsPhTeam_(empRows[i]);   // 22post C-3
      e.scheduleRaw = String(empRows[i][EMP.SCHEDULE] || '').trim();   // 25post B8 — the breaks the idle rule skips
      employees.push(e);
      empById[e.id] = e;
    }

    const adpRows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();

    // Per-employee today's punches
    const todayPunchesByEmp = {};
    for (let i = 2; i < adpRows.length; i++) {
      const id = String(adpRows[i][ADP.EMP_ID]).trim();
      const e = empById[id];
      if (!e) continue;
      const rowDate = normalizeDate_(adpRows[i][ADP.DATE]);
      if (rowDate !== e.todayStr) continue;
      if (!todayPunchesByEmp[id]) todayPunchesByEmp[id] = [];
      todayPunchesByEmp[id].push({
        time: normalizeTime_(adpRows[i][ADP.TIME]),
        type: normalizeType_(String(adpRows[i][ADP.COMMENTS])),
      });
    }
    // Rows arrive in APPEND order; a same-day back-fill (approved adjustment,
    // Day Edit) lands last and would mis-derive "last punch" → wrong live
    // status. Sort each rep's punches chronologically ("HH:mm:ss" strings).
    Object.keys(todayPunchesByEmp).forEach(id => {
      todayPunchesByEmp[id].sort((a, b) => a.time.localeCompare(b.time));
    });

    // Live status with manager-tz conversion
    // PTO1 (operator 2026-09-16) — read the feature flag ONCE. The map below
    // runs per rep, and the balance line needs the flag on every pass.
    const ptoTracking = getFlag_('enablePtoTracking');
    // 22post C-3 — app activity (the presence beacon: a real gesture within
    // PRESENCE_TTL_SEC), with its time for the "last seen" line.
    const seen = presenceTimes_(employees.map(e => e.id));
    const seenLast = presenceLastTimes_(employees.map(e => e.id));   // 25post B8
    const liveStatus = employees.map(e => {
      const punches = todayPunchesByEmp[e.id] || [];
      const last = punches.length ? punches[punches.length - 1] : null;
      let status = 'not_in';
      if (last) {
        if (last.type === 'ClockIn' || last.type === 'LunchIn') status = 'clocked_in';
        else if (last.type === 'LunchOut') status = 'on_lunch';
        else if (last.type === 'ClockOut') status = 'clocked_out';
      }
      let lastPunchTimeMgr = null;
      if (last) {
        const conv = convertDateTime_(e.todayStr, last.time, e.timezone, mgrTz);
        lastPunchTimeMgr = conv.time;
      }
      const present = Object.prototype.hasOwnProperty.call(seen, e.id);
      const disp = presenceDisplay_(status, present, e.isPh, false);
      // 25post B8; F29: no idle verdict at all when the stamps could not be read.
      const idleMin = seenLast ? liveIdleMin_(e, status, last, now, seenLast[e.id]) : null;
      return {
        idleMin: idleMin,
        id: e.id, name: e.name, status: disp.status,
        punchStatus: status,   // the punch-derived status, whatever the display says
        activityIn: disp.activityIn, activeNotIn: disp.activeNotIn,
        lastSeenMgr: (present && seen[e.id]) ? Utilities.formatDate(new Date(seen[e.id]), mgrTz, 'h:mm a') : null,
        lastPunchType: last ? last.type : null,
        lastPunchTime: last ? last.time : null,
        lastPunchTimeMgr, empTzAbbr: e.tzAbbr, mgrTzAbbr,
        // M-2 (cycle 10): the rep's IANA tz, so the Day Edit modal can bound
        // its date picker on the TARGET's "today" (the server validates
        // daysBack in the target's tz — a manager-tz max blocked offshore
        // reps' in-progress local day every CT afternoon). Manager-only
        // surface, so no INV-24 low-privilege leak concern.
        timezone: e.timezone,
        // PTO1 (operator 2026-09-16) — the leave balance, which a manager
        // previously could only see on a rep who happened to have a PENDING
        // request (the `12 → 11 d` chip). The numbers were already built on
        // `employees` above; this projection simply did not carry them.
        //
        // `ptoEnabled` is the CONJUNCTION (the flag AND the per-row column),
        // the same one the pending-card projection makes below. A contractor
        // must render NO balance line rather than a zero — `adjustLeaveBalance_`
        // no-ops for them, so a 0 would read as "used it all" when the truth is
        // "this does not apply" (INV-187 / g114). The client asserts the
        // ABSENCE, not a value.
        //
        // This rides the MANAGER dashboard only. It must never reach
        // `getTeammateStatus`, which is the low-privilege peer view (g33) —
        // the same boundary the `timezone` note above records.
        ptoEnabled: !!(ptoTracking && e.ptoEnabled),
        annualLeave: e.annualLeave,
        sickLeave: e.sickLeave,
      };
    });
    const statusRank = { clocked_in: 0, on_lunch: 1, not_in: 2, clocked_out: 3 };
    liveStatus.sort((a, b) =>
      statusRank[a.status] - statusRank[b.status] || a.name.localeCompare(b.name));

    // ── Per-employee 7-day sparkline (V4·E3) ─────────────────────────
    // Builds a 7-element recentHours[] (oldest→newest, excludes today
    // since reps still mid-shift would always register as 0 hours)
    // for each liveStatus entry. Reuses already-loaded adpRows; one
    // extra in-memory pass — no Sheet reads, INV-13 honored.
    // TC2-8 (cycle 23): the ONE calendar (g123), over a window the walks
    // below cannot outrun; a calendar that cannot be read leaves weekends only.
    const mgrHolidays = companyHolidayMap_(addDaysIso_(fmtDateTz_(now, mgrTz), -60), fmtDateTz_(now, mgrTz));
    const sparkIsos = mgrWorkdaysEnding_(now, mgrTz, 7, 1, mgrHolidays);    // 7 WORKDAYS, excluding today (operator 2026-09-03)
    const sparkStart = sparkIsos[0];
    const sparkEnd = sparkIsos[sparkIsos.length - 1];
    const sparkPunchMap = {}; // {empId}|{date} → { ClockIn, LunchOut, LunchIn, ClockOut }
    for (let i = 2; i < adpRows.length; i++) {
      const id = String(adpRows[i][ADP.EMP_ID]).trim();
      if (!empById[id]) continue;
      const rowDate = normalizeDate_(adpRows[i][ADP.DATE]);
      if (rowDate < sparkStart || rowDate > sparkEnd) continue;
      const key = `${id}|${rowDate}`;
      if (!sparkPunchMap[key]) sparkPunchMap[key] = {};
      const ptype = normalizeType_(String(adpRows[i][ADP.COMMENTS]));
      punchDayAdd_(sparkPunchMap[key], ptype, normalizeTime_(adpRows[i][ADP.TIME]));
    }
    const sparkHoursMap = {};
    Object.keys(sparkPunchMap).forEach(key => {
      const p = sparkPunchMap[key];
      if (p.ClockIn && p.ClockOut) {
        // A3: a null (unparseable) result is left OUT of the map, so the
        // sparkline reads that day as 0/no-data rather than plotting NaN.
        const h = calcHours_(p.ClockIn, p.ClockOut, p.LunchOut || null, p.LunchIn || null);
        if (h !== null) sparkHoursMap[key] = h;
      }
    });
    // F-48 (cycle 20): THREE states, not two. `|| 0` collapsed two different
    // days onto the same bar — a rep who did not work (a real zero, the V-10
    // dim bar) and a rep whose day could not be measured (still clocked in at
    // the moment of the read, or an unparseable stamp calcHours_ refused).
    // The second is an UNKNOWN, and an unknown is not an elapsed zero (g54):
    // painting it as one told a manager "0 hours worked" about a day the
    // server had no hours for. A day with NO punch rows keeps reading 0; a
    // day WITH punches and no computable total ships null, and the sparkline
    // renders it as a gap, not a bar.
    liveStatus.forEach(ls => {
      ls.recentHours = sparkIsos.map(ds => {
        const k = `${ls.id}|${ds}`;
        if (Object.prototype.hasOwnProperty.call(sparkHoursMap, k)) return { date: ds, hours: sparkHoursMap[k] };
        return { date: ds, hours: sparkPunchMap[k] ? null : 0 };
      });
    });

    // Pending time-off (with leave balance context).
    // Also build a date→[approved/pending requests] index up-front so each
    // pending entry can carry conflict context (other reps off the same day,
    // US holiday name) without a per-pending nested scan.
    const toRows = getOrCreateTimeOffSheet_().getDataRange().getValues();
    const requestsByDate = {};
    for (let i = 1; i < toRows.length; i++) {
      const st = String(toRows[i][TO.STATUS]).toLowerCase().trim();
      if (st !== 'pending' && st !== 'approved') continue;
      const d = normalizeDate_(toRows[i][TO.DATE]);
      if (!requestsByDate[d]) requestsByDate[d] = [];
      requestsByDate[d].push({
        empId: String(toRows[i][TO.EMP_ID]).trim(),
        empName: String(toRows[i][TO.EMP_NAME]).trim(),
        type: String(toRows[i][TO.TYPE]),
        status: st,
      });
    }

    const pending = [];
    for (let i = 1; i < toRows.length; i++) {
      if (String(toRows[i][TO.STATUS]).toLowerCase().trim() !== 'pending') continue;
      const reqEmpId = String(toRows[i][TO.EMP_ID]).trim();
      const reqType = String(toRows[i][TO.TYPE]);
      const dedu = getLeaveDeduction_(reqType);
      const reqEmp = empById[reqEmpId];
      let currentBal = null, projBal = null;
      // F(cycle-8): ALSO gate on the per-row ptoEnabled (INV-27's conjunction) —
      // a contractor's pending card used to show a "12 → 11 d" projection (and
      // the Approve confirm could warn "balance goes negative") even though
      // adjustLeaveBalance_ correctly no-ops for them on approval.
      if (getFlag_('enablePtoTracking') && reqEmp && reqEmp.ptoEnabled && dedu.bucket) {
        currentBal = dedu.bucket === 'sick' ? reqEmp.sickLeave : reqEmp.annualLeave;
        projBal = +(currentBal - dedu.days).toFixed(2);
      }
      pending.push({
        empId: reqEmpId,
        empName: String(toRows[i][TO.EMP_NAME]).trim(),
        date: normalizeDate_(toRows[i][TO.DATE]),
        type: reqType,
        notes: String(toRows[i][TO.NOTES]),
        // SubmittedAt cells are Sheets-coerced Dates (written
        // "yyyy-MM-dd HH:mm:ss") — normalizeAuditTs_ recovers the as-written
        // digits. This value doubles as the row-match key for
        // updateTimeOffStatus / cancelTimeOffRequest, whose matchers
        // normalize identically (M1).
        submittedAt: normalizeAuditTs_(toRows[i][TO.SUBMITTED_AT]),
        leaveBucket: dedu.bucket,
        leaveDays: dedu.days,
        currentBalance: currentBal,
        projectedBalance: projBal,
      });
    }
    pending.sort((a, b) => a.date.localeCompare(b.date));

    // Per-pending conflict context: other reps off the same day + US holiday.
    // Used by the dashboard to surface "1 other PH rep off this day · US
    // Independence Day" inline on each pending card, preventing approval
    // mistakes (double-booking team, approving over holidays).
    const pendingYears = {};
    pending.forEach(p => { pendingYears[p.date.substring(0, 4)] = true; });
    const holidayMap = {};
    Object.keys(pendingYears).forEach(y => {
      getCompanyHolidays_(parseInt(y, 10)).forEach(h => { holidayMap[h.date] = h.name; });
    });
    pending.forEach(p => {
      const sameDate = requestsByDate[p.date] || [];
      // Exclude every request from this same employee (their own pending
      // request is in the list, plus any prior approved/pending for that
      // date which aren't really a "conflict" from the manager's POV).
      p.conflictsOff = sameDate
        .filter(r => r.empId !== p.empId)
        .map(r => ({ name: r.empName, status: r.status, type: r.type }));
      p.holidayName = holidayMap[p.date] || null;
    });

    // Missed clock-outs (per-emp tz)
    const punchKeyMap = {};
    for (let i = 2; i < adpRows.length; i++) {
      const id = String(adpRows[i][ADP.EMP_ID]).trim();
      const e = empById[id];
      if (!e) continue;
      const rowDate = normalizeDate_(adpRows[i][ADP.DATE]);
      if (rowDate < e.lookbackStr || rowDate >= e.todayStr) continue;
      const key = `${id}|${rowDate}`;
      if (!punchKeyMap[key]) punchKeyMap[key] = new Set();
      punchKeyMap[key].add(normalizeType_(String(adpRows[i][ADP.COMMENTS])));
    }
    const missedPunches = [];
    for (const key in punchKeyMap) {
      const types = punchKeyMap[key];
      if (types.has('ClockIn') && !types.has('ClockOut')) {
        const [id, date] = key.split('|');
        const e = empById[id];
        missedPunches.push({ empId: id, empName: e ? e.name : id, date });
      }
    }
    missedPunches.sort((a, b) =>
      b.date.localeCompare(a.date) || a.empName.localeCompare(b.empName));

    // Recent punches (for manager delete)
    const recentWindow = (() => {
      const d = new Date(); d.setDate(d.getDate() - 10);  // wider than 7 for tz slop
      return fmtDateTz_(d, mgrTz);
    })();
    const recentPunches = [];
    for (let i = 2; i < adpRows.length; i++) {
      const rowDate = normalizeDate_(adpRows[i][ADP.DATE]);
      if (rowDate < recentWindow) continue;
      const id = String(adpRows[i][ADP.EMP_ID]).trim();
      const e = empById[id];
      if (!e) continue;
      const rawComment = String(adpRows[i][ADP.COMMENTS]);
      // Delete window is measured against the EMPLOYEE's local "today"
      // (e.todayStr, same tz deletePunch uses), not the manager's — otherwise
      // an IST/PHT rep near the window edge gets a Delete button the server
      // then rejects (or vice-versa) (L13). Cycle-11 L-14: backward-only
      // (no Math.abs), matching deletePunch's C7 semantics — a future-dated
      // garbage row stays deletable from the UI too.
      const dBack = daysBetween_(rowDate, e.todayStr);
      recentPunches.push({
        empId: id, empName: e.name,
        date: rowDate,
        time: normalizeTime_(adpRows[i][ADP.TIME]),
        type: normalizeType_(rawComment),
        isAdjustment: rawComment.indexOf('ADJ-') === 0,
        empTzAbbr: e.tzAbbr,
        canDelete: dBack <= CONFIG.MGR_DELETE_WINDOW_DAYS,
      });
    }
    recentPunches.sort((a, b) =>
      b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    if (recentPunches.length > 30) recentPunches.length = 30;

    // Recent audits — bounded read, tz-converted timestamps
    const auditSheet = getOrCreateAuditSheet_();
    const lastRow = auditSheet.getLastRow();
    const recentAudits = [];
    if (lastRow > 1) {
      const startRow = Math.max(2, lastRow - 19);
      const numRows = lastRow - startRow + 1;
      const auditData = auditSheet.getRange(startRow, 1, numRows, 10).getValues();
      for (let i = auditData.length - 1; i >= 0; i--) {
        // Batch 3: the typed reader recovers ALL coerced cols once (TS, PunchDate,
        // PunchTime, IsAdjustment — the M-3/M-4/F1 class). This block used to read
        // each raw by index; now it maps the canonical object to the display shape.
        const a = auditRowObj_(auditData[i]);
        recentAudits.push({
          timestamp:    a.ts,
          timestampMgr: convertAuditTs_(a.ts, CONFIG.TIMEZONE, mgrTz),
          empName:      a.empName,
          action:       a.action,
          punchDate:    a.punchDate,
          punchTime:    a.punchTime,
          isAdjustment: a.isAdjustment,
          daysBack:     a.daysBack,
          notes:        a.notes,
        });
      }
    }

    // Analytics: daily punch counts (today + the 7 prior days = 8 bars) +
    // time-off status summary. C11 (cycle 10): filtered to roster employees —
    // this was the ONE adpRows pass without the empById filter, so off-roster
    // / TEST_-remnant ids inflated the trend bars while every other dashboard
    // aggregate excluded them.
    // Operator 2026-09-03: WORKDAYS, not calendar days — the chart carried two
    // guaranteed-zero weekend bars every week (see mgrWorkdaysEnding_).
    const analyticsIsos = mgrWorkdaysEnding_(now, mgrTz, 8, 0, mgrHolidays);   // 8 bars: today + 7 prior workdays
    const punchCountsByDate = {};
    const analyticsStart = analyticsIsos[0];
    for (let i = 2; i < adpRows.length; i++) {
      if (!empById[String(adpRows[i][ADP.EMP_ID]).trim()]) continue;   // C11
      const d = normalizeDate_(adpRows[i][ADP.DATE]);
      if (d >= analyticsStart && d <= todayStr) {
        punchCountsByDate[d] = (punchCountsByDate[d] || 0) + 1;
      }
    }
    const punchTrend = analyticsIsos.map(ds => ({ date: ds, count: punchCountsByDate[ds] || 0 }));
    const toSummary = { approved: 0, pending: 0, denied: 0 };
    const monthStr = todayStr.substring(0, 7);
    for (let i = 1; i < toRows.length; i++) {
      const d = normalizeDate_(toRows[i][TO.DATE]);
      if (d.substring(0, 7) !== monthStr) continue;
      const st = String(toRows[i][TO.STATUS]).toLowerCase().trim();
      if (toSummary[st] !== undefined) toSummary[st]++;
    }

    // ── 14-day trends for the V4·E2 manager telemetry strip ─────────
    // pendingTrend = new pending submissions per day (includes today).
    // missedTrend  = missed-clock-out instances per day (excludes today,
    //                since reps still mid-shift would always count as "missed").
    // Both reuse already-loaded sheet data (toRows, adpRows) — in-memory
    // iteration only, no extra Sheet reads.
    const trendDays = 14;
    const pendingTrendStart = (() => {
      const d = new Date(now); d.setDate(d.getDate() - (trendDays - 1));
      return fmtDateTz_(d, mgrTz);
    })();
    // missedTrend walks WORKDAYS (a weekend can never carry a missed clock-out
    // on this roster); pendingTrend stays on CALENDAR days — a PTO request can
    // be SUBMITTED on a Saturday, and that bar is data, not a structural zero.
    const missedIsos = mgrWorkdaysEnding_(now, mgrTz, trendDays, 1, mgrHolidays);
    const missedTrendStart = missedIsos[0];
    const missedTrendEnd = missedIsos[missedIsos.length - 1];

    const pendingByDate = {};
    for (let i = 1; i < toRows.length; i++) {
      if (String(toRows[i][TO.STATUS]).toLowerCase().trim() !== 'pending') continue;
      // SUBMITTED_AT cells are Sheets-coerced Dates; the raw String() read
      // produced "Thu Jun 11 2026 ...", which failed the parseDate below and
      // fell into a substring that never matched the window — the pending
      // sparkline rendered all zeros since it shipped (M1). normalizeAuditTs_
      // recovers the as-written digits.
      const submitted = normalizeAuditTs_(toRows[i][TO.SUBMITTED_AT]);
      // SUBMITTED_AT is written in CONFIG.TIMEZONE ("yyyy-MM-dd HH:mm:ss").
      // The trend day-keys below are in mgrTz, so convert the submission
      // instant to the manager-tz calendar day before bucketing — otherwise
      // submissions near local midnight land in the adjacent day's bar.
      let subDate = '';
      if (submitted) {
        try {
          const subInstant = Utilities.parseDate(submitted, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
          subDate = fmtDateTz_(subInstant, mgrTz);
        } catch (e) { subDate = submitted.substring(0, 10); }
      }
      if (subDate && subDate >= pendingTrendStart && subDate <= todayStr) {
        pendingByDate[subDate] = (pendingByDate[subDate] || 0) + 1;
      }
    }

    const trendPunchKey = {};
    for (let i = 2; i < adpRows.length; i++) {
      const id = String(adpRows[i][ADP.EMP_ID]).trim();
      const e = empById[id];
      if (!e) continue;
      const rowDate = normalizeDate_(adpRows[i][ADP.DATE]);
      if (rowDate < missedTrendStart || rowDate > missedTrendEnd) continue;
      const key = `${id}|${rowDate}`;
      if (!trendPunchKey[key]) trendPunchKey[key] = new Set();
      trendPunchKey[key].add(normalizeType_(String(adpRows[i][ADP.COMMENTS])));
    }
    const missedByDate = {};
    for (const key in trendPunchKey) {
      const types = trendPunchKey[key];
      if (types.has('ClockIn') && !types.has('ClockOut')) {
        const d = key.split('|')[1];
        missedByDate[d] = (missedByDate[d] || 0) + 1;
      }
    }

    const pendingTrend = [];
    for (let off = trendDays - 1; off >= 0; off--) {
      const dd = new Date(now); dd.setDate(dd.getDate() - off);
      const ds = fmtDateTz_(dd, mgrTz);
      pendingTrend.push({ date: ds, count: pendingByDate[ds] || 0 });
    }
    const missedTrend = missedIsos.map(ds => ({ date: ds, count: missedByDate[ds] || 0 }));

    return {
      today: todayStr,
      liveStatus, pending, missedPunches, recentPunches, recentAudits,
      missedLookbackDays:  CONFIG.MISSED_PUNCH_LOOKBACK_DAYS,
      mgrDeleteWindowDays: CONFIG.MGR_DELETE_WINDOW_DAYS,
      adjustWindowDays:    CONFIG.ADJUST_WINDOW_DAYS,
      ptoEnabled:          !!getFlag_('enablePtoTracking'),
      mgrTzAbbr,
      // F29 (cycle 26): no idle chip is "nobody is idle" only when the check
      // RAN — a failed stamp read says so on the card (g53).
      idleCheckFailed:     seenLast === null,
      // FQ1 (cycle 26): the threshold the idle chip is decided at — the card's
      // summary names it from here, never from a literal of its own (g131).
      idleAlertMin:        IDLE_ALERT_MIN,
      punchTrend, toSummary,
      pendingTrend, missedTrend,
    };
  } catch (err) { return { error: err.message }; }
}
/** Team punches calendar (operator 2026-08-31) — the one manager cut the app
 *  lacked: every rep's punch times for an ARBITRARY date in one place (Live
 *  Status is this view pinned to today; Day Edit is one rep at a time). One
 *  month per call so the client's calendar + day-table render from a single
 *  read, matching buildCalendarForEmployee_'s one-shot month model.
 *  READ-ONLY, manager-gated (read shape: bare {error} — the GATE-SHAPE rule).
 *  Per-day per-rep derivation MIRRORS buildTimesheetForEmployee_ exactly
 *  (last punch per type wins — the findExistingPunch_/Day-Edit convention;
 *  calcHours_ null → INCOMPLETE, never 0; a ClockIn with no ClockOut is
 *  in-progress on the rep's own today, incomplete on a past day) so this
 *  table can never disagree with the pay statement over the same rows.
 *  Reads THROUGH the cold archive (TC2-9, cycle 23 Batch 14); archiveNote
 *  says the archive was needed and could not be read (INV-187). */
/* Operator 2026-09-03: the manager trends counted CALENDAR days, so the Punch
 * Activity chart and every live-status sparkline carried two guaranteed-zero
 * bars a week (no rep works Sat/Sun — operator-confirmed 2026-08-21; the
 * weekend is INFERRED, the same limit remindIsDayOff_ carries). Walks back
 * from (today − endOffset) in the manager tz collecting `n` weekdays, oldest
 * → newest. Bounded so a bad `n` can never spin. */
function mgrWorkdaysEnding_(now, tz, n, endOffset, holidays) {
  const out = [];
  const limit = endOffset + n * 2 + 7;
  for (let off = endOffset; out.length < n && off < limit; off++) {
    const d = new Date(now); d.setDate(d.getDate() - off);
    const iso = fmtDateTz_(d, tz);
    const dow = new Date(iso + 'T12:00:00Z').getUTCDay();
    if (dow === 0 || dow === 6) continue;
    // TC2-8 (cycle 23): a company holiday is not a workday either — a bar for
    // it reads as a day the whole team missed (`holidays`: {iso: truthy}).
    if (holidays && holidays[iso]) continue;
    out.unshift(iso);
  }
  return out;
}
/** PURE (Node-pinned) — FO-26-108: marks each rep row of a Team Punches
 *  `days` map with its overtime ({overtime, otWhy}) by payOvertimeSplit_ over
 *  the rows' known hours. `days` must cover whole weeks. */
function teamCalendarOvertime_(days, holidays, marksRows) {
  const byRep = {};
  Object.keys(days || {}).forEach(function (d) {
    (days[d].reps || []).forEach(function (r) { if (typeof r.hours === 'number') (byRep[r.id] = byRep[r.id] || []).push({ date: d, hours: r.hours }); });
  });
  Object.keys(byRep).forEach(function (id) {
    const split = payOvertimeSplit_(byRep[id], holidays, overtimeMarksFrom_(marksRows || [], id, '0000-01-01', '9999-12-31'));
    Object.keys(split).forEach(function (d) {
      if (!(split[d].overtime > 0) || !days[d]) return;
      (days[d].reps || []).forEach(function (r) { if (r.id === id) { r.overtime = split[d].overtime; r.otWhy = split[d].why; } });
    });
  });
  return days;
}
/** PURE (Node-pinned) — FO-26-109: for each weekday holiday of the month, the
 *  listed reps whose roster dates do not cover it (hired after it, or left
 *  before it) — {date: [name]}; a holiday every rep is credited is absent. */
function teamCalendarHolidayExceptions_(holidays, bounds, reps) {
  const out = {};
  Object.keys(holidays || {}).forEach(function (d) {
    if (!payIsWeekday_(d)) return;
    const names = Object.keys(reps || {}).filter(function (id) { return !payHolidayCovers_(bounds && bounds[id], false, d); })   // listed reps are on the roster
      .map(function (id) { return reps[id].name; }).sort();
    if (names.length) out[d] = names;
  });
  return out;
}
/** PURE (Node-pinned) — Cycle 27 A4: each weekday holiday's credit state for
 *  Team Punches, {date: 'credited' | 'later'} — 'credited' up to `todayIso`
 *  (the pay statement's and close card's rule, payHolidayCredits_), 'later' for
 *  one still to come. A weekend holiday credits nothing and is absent, so the
 *  page never decides a weekday or a credit itself. */
function teamCalendarHolidayCredits_(holidays, todayIso) {
  const out = {};
  payHolidayCredits_(holidays, '0000-01-01', '9999-12-31', 1).forEach(function (c) { out[c.date] = c.date <= todayIso ? 'credited' : 'later'; });
  return out;
}
function getTeamCalendar(monthIso) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(monthIso || ''))) return { error: 'Invalid month (expected yyyy-MM).' };
    monthIso = String(monthIso);

    // Roster inclusion via the ONE predicate (INV-183/F3) — an offboarded
    // name-only row is not a person to list.
    const rosterRows = getEmployeeRosterRows_();
    const reps = {};                    // id -> { name, todayStr (rep-tz) }
    const todayByTz = {};               // memo — one Intl format per distinct tz
    for (let i = 1; i < rosterRows.length; i++) {
      if (!empRosterEmail_(rosterRows[i])) continue;
      const id = String(rosterRows[i][EMP.ID] || '').trim();
      if (!id) continue;
      const tz = safeTimezone_(String(rosterRows[i][EMP.TIMEZONE] || '').trim());
      if (todayByTz[tz] === undefined) todayByTz[tz] = fmtDateTz_(new Date(), tz);
      reps[id] = { name: String(rosterRows[i][EMP.NAME] || '').trim(), todayStr: todayByTz[tz] };
      // 26post R17: the Philippines team's app punches carry flags, read
      // against the rep's own schedule (the ONE resolver — g59).
      if (empIsPhTeam_(rosterRows[i])) {
        reps[id].sched = empShiftSchedule_({ id: id, scheduleRaw: String(rosterRows[i][EMP.SCHEDULE] || '').trim() }, tz);
      }
    }

    // ONE Timesheet read; rows are APPEND order, so per-(rep,date) the last
    // row per type wins (deliberately NOT time-sorted first — the Day Edit /
    // managerSaveDay last-row-wins snapshot is what a pencil click will edit).
    // TC2-9 (cycle 23 Batch 14): through THE range reader — an archived month
    // lists its punches (live rows first, so last-row-wins still reads the
    // live snapshot a pencil edits; an archived day is past the edit window).
    const monthEnd = monthIso + '-' + String(new Date(Date.UTC(+monthIso.substring(0, 4), +monthIso.substring(5, 7), 0)).getUTCDate()).padStart(2, '0');
    // FO-26-108: read the month's WHOLE weeks — overtime past 40 hours is per
    // Sunday–Saturday week — and list only the month's days below.
    const wide = payWholeWeeks_(monthIso + '-01', monthEnd);
    const read = timesheetRowsInRange_(wide.start, wide.end, { keep: (r) => !!reps[String(r[ADP.EMP_ID] || '').trim()] });
    const byDay = {};                   // dateIso -> id -> [{time, type, isAdjustment}]
    read.rows.forEach((r) => {
      const dateIso = normalizeDate_(r[ADP.DATE]);
      const id = String(r[ADP.EMP_ID] || '').trim();
      const rawType = String(r[ADP.COMMENTS] || '');
      const type = normalizeType_(rawType);
      if (PUNCH_LABELS_.indexOf(type) === -1) return;   // garbage row ≠ a punch (the getNextActions_ lesson)
      if (!byDay[dateIso]) byDay[dateIso] = {};
      if (!byDay[dateIso][id]) byDay[dateIso][id] = [];
      byDay[dateIso][id].push({ time: normalizeTime_(r[ADP.TIME]), type,
        isAdjustment: rawType.indexOf('ADJ-') === 0, inferred: adpRowInferred_(r),
        sugLunch: String(r[ADP.INFERRED] || '').trim() === ADP_SUGGESTED_LUNCH_MARK });   // 26post R18
    });

    const days = {};                    // dateIso -> { reps: [...], off: [...] }
    Object.keys(byDay).forEach(dateIso => {
      const repRows = [];
      Object.keys(byDay[dateIso]).forEach(id => {
        const punches = byDay[dateIso][id];
        const pm = {}, adjMap = {}, infMap = {};
        punches.forEach(p => { punchDayAdd_(pm, p.type, p.time); adjMap[p.type] = adjMap[p.type] || p.isAdjustment;
          if (p.type === 'ClockIn' || p.type === 'ClockOut') infMap[p.type] = !!p.inferred; });   // E2: the shown (last) row's mark
        let hours = null, incomplete = false, inProgress = false;
        if (pm.ClockIn) {
          if (pm.ClockOut) {
            hours = calcHours_(pm.ClockIn, pm.ClockOut, pm.LunchOut || null, pm.LunchIn || null);
            if (hours === null) incomplete = true;      // A3/INV-176: null, never 0
          } else if (dateIso === reps[id].todayStr) inProgress = true;
          else if (dateIso < reps[id].todayStr) incomplete = true;
        } else incomplete = true;                        // lunch rows with no ClockIn
        repRows.push({
          id, name: reps[id].name,
          clockIn: pm.ClockIn || null,    adjClockIn: !!adjMap.ClockIn,
          infClockIn: !!(pm.ClockIn && infMap.ClockIn),     // E2
          lunchOut: punchFirst_(pm.LunchOut),  adjLunchOut: !!adjMap.LunchOut,
          lunchIn: punchFirst_(pm.LunchIn),    adjLunchIn: !!adjMap.LunchIn,
          // Every break pair, in the order calcHours_ deducts them. Additive:
          // the two scalars above still carry the first stamp for older clients.
          breaks: breakPairs_(pm.LunchOut, pm.LunchIn, timeToMins_(pm.ClockIn))
            .map(b => ({ out: b.out, in: b.in })),
          clockOut: pm.ClockOut || null,  adjClockOut: !!adjMap.ClockOut,
          infClockOut: !!(pm.ClockOut && infMap.ClockOut),  // E2
          hours, incomplete, inProgress,
          sugLunch: punches.some((p) => p.sugLunch),   // 26post R18: a lunch a manager added from the suggestion
          punchCount: punches.length,     // > filled slots ⇒ collapsed extras (multi-lunch / pre-guard duplicates)
        });
      });
      repRows.sort((a, b) => a.name.localeCompare(b.name));
      days[dateIso] = { reps: repRows, off: [] };
    });

    // PTO overlay — normalize the status cell ONCE at the read (the INV-183
    // DR.STATUS/TO.STATUS family): trimmed + lowercased, approved/pending only.
    // F-49 (2026-09-18): through the provisioner — a fresh deployment with no
    // TimeOffRequests tab yet threw on `null.getDataRange` here, and the team
    // calendar failed to load until someone submitted the first request.
    const toRows = getOrCreateTimeOffSheet_().getDataRange().getValues();
    for (let i = 1; i < toRows.length; i++) {
      const dateIso = normalizeDate_(toRows[i][TO.DATE]);
      if (!dateIso || dateIso.substring(0, 7) !== monthIso) continue;
      const id = String(toRows[i][TO.EMP_ID] || '').trim();
      if (!reps[id]) continue;
      const st = String(toRows[i][TO.STATUS] || '').trim().toLowerCase();
      if (st !== 'approved' && st !== 'pending') continue;
      if (!days[dateIso]) days[dateIso] = { reps: [], off: [] };
      // PTO2 (operator 2026-09-16): `empId` so the client can join this chip to
      // the balance on `liveStatus` BY ID. The table above already merges
      // absent reps by NAME, which works until two people share one — an id is
      // here because it costs nothing and does not inherit that fragility.
      days[dateIso].off.push({ empId: id, name: reps[id].name,
        type: String(toRows[i][TO.TYPE] || '').trim(), status: st });
    }
    Object.keys(days).forEach(d => days[d].off.sort((a, b) => a.name.localeCompare(b.name)));

    const holidays = {};
    const calYear = parseInt(monthIso.substring(0, 4), 10);
    // December also consults year+1: a Jan 1 falling on a Saturday observes
    // on the PRIOR Dec 31 (fixedHoliday_'s shift), which lives in this month.
    let holidayList = getCompanyHolidays_(calYear);
    if (monthIso.substring(5) === '12') holidayList = holidayList.concat(getCompanyHolidays_(calYear + 1));
    holidayList.forEach(h => {
      if (h.date.substring(0, 7) === monthIso) holidays[h.date] = h.name;
    });

    // 26post R17: flags, once the time off and the holidays are known — a day
    // with time off (a half day has no fixed start — g154), a weekend or a
    // company holiday has no schedule to read a punch against.
    Object.keys(days).forEach((dateIso) => {
      const dow = new Date(dateIso + 'T12:00:00Z').getUTCDay();
      if (dow === 0 || dow === 6 || holidays[dateIso]) return;
      const offIds = {};
      days[dateIso].off.forEach((o) => { if (o.status === 'approved') offIds[o.empId] = true; });
      days[dateIso].reps.forEach((r) => {
        const rep = reps[r.id];
        if (!rep || !rep.sched) return;
        r.ph = true;
        const sl = schedLunchBreak_(rep.sched);   // 26post R18: where Day Edit places a suggested lunch
        if (sl) r.schedLunchMin = Number(sl.startMin);
        if (offIds[r.id]) return;
        const flags = punchFlags_(r, rep.sched, PUNCH_FLAG_RULES);   // FO-26-61: punchFlagsForDays_ skips the same days for the close card and Day Edit
        if (flags.length) r.flags = flags;
      });
    });

    // FO-26-108 (operator 2026-12-10): each rep's overtime on a day, by the pay
    // statement's rules, over the whole weeks read; then the days outside the
    // month go. A failed read of the marks or the calendar is SAID (`otError`).
    let otError = '';
    try {
      const years = {};
      years[wide.start.substring(0, 4)] = 1; years[wide.end.substring(0, 4)] = 1;
      const holWide = payStmtHolidays_(Object.keys(years).map(function (y) { return getCompanyHolidays_(Number(y)); }), wide.start, wide.end);
      const otSheet = getAdpSS_().getSheetByName(OVERTIME_DAYS_TAB);
      const marksRows = otSheet ? otSheet.getDataRange().getValues() : [];
      teamCalendarOvertime_(days, holWide, marksRows);
    } catch (e) { otError = e.message; }
    Object.keys(days).forEach(function (d) { if (d.substring(0, 7) !== monthIso) delete days[d]; });
    return {
      month: monthIso, days, holidays,
      otError: otError,                                // FO-26-108
      holidayCreditHours: HOLIDAY_CREDIT_HOURS,       // FO-26-108: a weekday holiday credits this to each rep
      holidayNotCredited: teamCalendarHolidayExceptions_(holidays, empDateBoundsFrom_(rosterRows), reps),   // FO-26-109
      holidayCredit: teamCalendarHolidayCredits_(holidays, fmtDateTz_(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE)),   // Cycle 27 A4
      flagRules: PUNCH_FLAG_RULES,   // 26post R17: the thresholds the flags were read against
      rosterCount: Object.keys(reps).length,
      adjustWindowDays: CONFIG.ADJUST_WINDOW_DAYS,
      // TC2-9: the archive is read now — the note means it was needed and
      // could not be read, so the month may be short (INV-187).
      archiveNote: !!read.archiveError,
    };
  } catch (err) { return { error: err.message }; }
}
/** TC-03 (cycle 23) — why a single date takes no time off: 'a weekend' (no
 *  rep works Sat/Sun, operator-confirmed 2026-08-21), 'a company holiday
 *  (<name>)' from the ONE calendar (getCompanyHolidays_, g123), or '' for a
 *  working day. A calendar that cannot be read degrades to weekends only, as
 *  companyHolidayMap_ does for the range path. */
function timeOffClosedDayReason_(date) {
  const dow = new Date(String(date) + 'T00:00:00Z').getUTCDay();
  if (dow === 0 || dow === 6) return 'a weekend';
  let name = null;
  try {
    getCompanyHolidays_(parseInt(String(date).substring(0, 4), 10)).forEach(function (h) {
      if (h && h.date === date && name === null) name = String(h.name || '').trim();
    });
  } catch (e) { /* weekends-only is the honest degrade */ }
  if (name === null) return '';
  return name ? 'a company holiday (' + name + ')' : 'a company holiday';
}
/** TC-04 (cycle 23) — PURE. The Deducted cell for what an approval took:
 *  'annual:1' / 'sick:0.5' when a balance moved, else 'none'. */
function toDeductionCell_(bucket, days, moved) {
  return (moved && bucket && days > 0) ? bucket + ':' + days : 'none';
}
/** TC-04 — PURE. Read a Deducted cell: {known: true, bucket, days} ('none' is
 *  bucket '' and 0 days), or {known: false} for a blank or unreadable cell —
 *  a row approved before the column existed, which keeps the by-type rule. */
function toDeductionRead_(cell) {
  const v = String(cell == null ? '' : cell).trim().toLowerCase();
  if (v === 'none') return { known: true, bucket: '', days: 0 };
  const m = /^(annual|sick):(\d+(?:\.\d+)?)$/.exec(v);
  return m ? { known: true, bucket: m[1], days: parseFloat(m[2]) } : { known: false };
}
function updateTimeOffStatus(empId, date, submittedAt, newStatus) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  // Cycle 27 A3 (FO-26-92): the submit paths refuse a weekend or a company
  // holiday (TC-03), but a request filed before its day BECAME a holiday was
  // approved anyway — the PTO day deducted AND the day credited as paid holiday
  // hours (P2). The rule is asked again for an approval, before the lock (it
  // reads the calendar and changes nothing, g17); deny and un-approve stay open.
  const closedNow = newStatus === 'Approved' ? timeOffClosedDayReason_(String(date || '')) : '';
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    if (!['Approved','Denied','Pending'].includes(newStatus)) {
      return { success: false, error: 'Invalid status.' };
    }
    const sheet = getOrCreateTimeOffSheet_();
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][TO.EMP_ID]).trim() === empId
          && normalizeDate_(rows[i][TO.DATE]) === date
          && normalizeAuditTs_(rows[i][TO.SUBMITTED_AT]) === submittedAt) {
        // Cycle-17 C17-2 — normalize the stored status ONCE (the F8 /
        // INV-183 pattern). Every sibling TO.STATUS reader lowercases, but
        // this — the ONE function that mutates balances — compared the raw
        // trimmed cell, so a hand-edited 'approved'/'APPROVED' row read as
        // approved everywhere else yet NOT-approved here (re-deduct on
        // approve, skipped restore on deny), and a lowercased 'reconciled'
        // defeated the S1.3 terminal guard. oldStatusRaw survives ONLY for
        // the compensating revert + the audit note, so the cell is written
        // back / recorded exactly as found.
        const oldStatusRaw = String(rows[i][TO.STATUS]).trim();
        const oldStatus = oldStatusRaw.toLowerCase();
        const type    = String(rows[i][TO.TYPE]);
        const notes   = String(rows[i][TO.NOTES]);
        const empName = String(rows[i][TO.EMP_NAME]);

        // S1.3 — 'Reconciled' rows are neutralized duplicates (fixPtoReconciliation
        // already credited their over-charge back). Re-approving one would
        // RE-DEDUCT via the transition below (oldStatus !== 'Approved' &&
        // newStatus === 'Approved'), undoing the credit. Treat Reconciled as
        // terminal — refuse any status change on it.
        if (oldStatus === 'reconciled') {
          return { success: false, error: 'This request was reconciled (a duplicate already credited back) and can no longer change status.' };
        }

        // Cycle-11 M-1 — the INV-94 duplicate-date guard applied to the
        // STATUS-CHANGE path: flipping an old Denied/Pending row to Approved
        // while ANOTHER Pending/Approved row exists for the same date was the
        // last creator of the double-deduct signature (two Approved rows, one
        // date) that getPtoReconciliation exists to detect after the fact.
        // The submit paths already carry this guard; this row's own index is
        // excluded so approving a lone Pending row is unaffected.
        if (oldStatus !== 'approved' && newStatus === 'Approved'
            && timeOffActiveDates_(rows, empId, i)[date]) {   // cycle 25 FU1 — the rows this call already read, not a second full read in the lock
          return { success: false, error:
            'This employee already has another Pending or Approved request for ' + date +
            ' — approving this one would double-book (and double-deduct) the date. ' +
            'Deny or cancel the other request first.' };
        }

        if (oldStatus !== 'approved' && newStatus === 'Approved' && closedNow) {
          return { success: false, error: date + ' is ' + closedNow + ' — no time off is taken that day, and a company holiday is already credited as paid hours. ' +
            'Deny this request instead.' };
        }

        sheet.getRange(i + 1, TO.STATUS + 1).setValue(sheetSafe_(newStatus));

        // Apply leave-balance change if state transition crosses the Approved boundary.
        // F(cycle-8): if the balance write THROWS, revert the just-written Status
        // cell before rethrowing — otherwise the row is already 'Approved', so a
        // manager RETRY sees oldStatus==='Approved', the Pending→Approved
        // transition never re-fires, and the deduction is silently skipped
        // forever. (Reordering balance-first was rejected: a status-write
        // failure after a successful deduction would make the retry
        // DOUBLE-deduct — the INV-03/94 class. The compensating revert keeps
        // retry self-healing in both directions; all inside the ScriptLock.)
        //
        // TC-04 (cycle 23): an approval RECORDS what it took (TO.DEDUCTED), and
        // un-approving restores exactly that. The old rule restored by TYPE
        // whenever the row had been Approved, so a request approved while
        // tracking was off, or while the rep's PtoEnabled was FALSE (nothing
        // deducted), credited a day back once either was turned on. A row
        // approved before the column existed (blank cell) keeps the by-type
        // rule — nothing says what it took.
        //
        // Seams F19 (cycle 24): the cell is what this row CURRENTLY holds
        // against the balance. An un-approve whose credit cannot land
        // (tracking off, or the rep's PtoEnabled FALSE — adjustLeaveBalance_
        // returns null) used to clear it anyway, erasing the record of a day
        // still taken; it now stays (a blank legacy cell records the by-type
        // charge), the response names it, and a later re-approval of the row
        // never takes the same day twice.
        let newBalance = null;
        let stamp = null;   // the Deducted cell to write once the balance has moved
        let notRestored = null;
        const dedu = getLeaveDeduction_(type);
        const tracking = getFlag_('enablePtoTracking');
        try {
          if (oldStatus !== 'approved' && newStatus === 'Approved') {
            const held = toDeductionRead_(rows[i][TO.DEDUCTED]);
            if (!(held.known && held.bucket && held.days > 0)) {   // F19: a charge still held is not taken again
              let moved = false;
              if (tracking && dedu.bucket) {
                newBalance = adjustLeaveBalance_(empId, dedu.bucket, -dedu.days);
                moved = newBalance !== null;
              }
              stamp = toDeductionCell_(dedu.bucket, dedu.days, moved);
            }
          } else if (oldStatus === 'approved' && newStatus !== 'Approved') {
            const taken = toDeductionRead_(rows[i][TO.DEDUCTED]);
            const bucket = taken.known ? taken.bucket : dedu.bucket;
            const days = taken.known ? taken.days : dedu.days;
            if (tracking && bucket && days > 0) newBalance = adjustLeaveBalance_(empId, bucket, days);
            if (bucket && days > 0 && newBalance === null) {
              notRestored = { bucket: bucket, days: days, reason: tracking ? 'ptoOff' : 'trackingOff' };
              stamp = taken.known ? null : toDeductionCell_(bucket, days, true);
            } else {
              stamp = '';
            }
          }
        } catch (balErr) {
          try { sheet.getRange(i + 1, TO.STATUS + 1).setValue(sheetSafe_(oldStatusRaw)); } catch (revertErr) {
            Logger.log('updateTimeOffStatus: status revert after balance failure ALSO failed (' +
              revertErr.message + ') — row ' + (i + 1) + ' may need a manual status fix.');
          }
          throw balErr;
        }
        if (stamp !== null) {
          // Best-effort: a failed stamp leaves the cell blank, which is the
          // by-type rule — right for a deduction that DID happen.
          try { sheet.getRange(i + 1, TO.DEDUCTED + 1).setValue(sheetSafe_(stamp)); }
          catch (stampErr) { Logger.log('updateTimeOffStatus: Deducted stamp failed (' + stampErr.message + ') on row ' + (i + 1) + '.'); }
        }

        // Look up target now (we'll need it for both audit and notification)
        const targetEmp = lookupEmployeeById_(empId);
        const targetForAudit = targetEmp || { id: empId, name: empName, email: '' };

        writeAuditLog_(targetForAudit, 'TimeOffStatusChange', date, '', false, 0,
          `${oldStatusRaw}→${newStatus} (${type})` +
          (notRestored ? `; notRestored=${notRestored.bucket}:${notRestored.days} (${notRestored.reason})` : ''), callerEmp.email);

        // Email the employee (best-effort — cycle-9 M-7: fires post-lock in
        // the finally so the send never holds the global ScriptLock).
        if (oldStatus !== newStatus.toLowerCase() && targetEmp && targetEmp.email) {
          notifyAfter = function () { notifyEmployeeOfDecision_(targetEmp, date, type, notes, newStatus); };
        }

        return notRestored ? { success: true, newBalance, notRestored } : { success: true, newBalance };
      }
    }
    return { success: false, error: 'Request not found (may have been modified).' };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Manager files a time-off request on behalf of an employee.
 *  Optionally auto-approves it in the same call (skipping the Pending stage). */
function managerSubmitTimeOff(empId, date, type, notes, autoApprove) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager)
    return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {

    if (!empId) return { success: false, error: 'No employee selected.' };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      return { success: false, error: 'Invalid date format (expected yyyy-MM-dd).' };
    if (!isValidTimeOffType_(type)) return { success: false, error: 'Invalid leave type.' };
    notes = String(notes || '').slice(0, 1000);   // C17 batch-5 — same cap as submitTimeOffRequest

    const targetEmp = lookupEmployeeById_(empId);
    if (!targetEmp) return { success: false, error: 'Employee not found.' };

    // Cycle-11 L-11 — same sanity horizon as submitTimeOffRequest, in the
    // TARGET employee's tz (the sibling-surface discipline).
    {
      const todayTarget = fmtDateTz_(new Date(), empTz_(targetEmp));
      const ahead = daysBetween_(todayTarget, date);
      if (ahead > TIMEOFF_MAX_DAYS_AHEAD)
        return { success: false, error: 'That date is more than a year ahead — double-check the year.' };
      if (ahead < -TIMEOFF_MAX_DAYS_BACK)
        return { success: false, error: 'That date is more than ' + TIMEOFF_MAX_DAYS_BACK + ' days in the past.' };
    }

    // TC-03 (cycle 23): the same closed-day rule as the rep's single-date path.
    const closed = timeOffClosedDayReason_(date);
    if (closed) return { success: false, error: date + ' is ' + closed + ' — no time off is needed for it.' };

    const toSheet = getOrCreateTimeOffSheet_();
    if (hasActiveTimeOffOnDate_(toSheet, targetEmp.id, date))
      return { success: false, error: 'That employee already has a pending or approved request for that date.' };

    const status = autoApprove ? 'Approved' : 'Pending';
    const submittedAt = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    toSheet
      .appendRow(sheetSafeRow_([targetEmp.id, targetEmp.name, date, type, notes || '', status, submittedAt]));
    const newRowIndex = toSheet.getLastRow();

    // Apply leave deduction immediately if auto-approving
    let newBalance = null;
    let moved = false;
    if (autoApprove && getFlag_('enablePtoTracking')) {
      const dedu = getLeaveDeduction_(type);
      if (dedu.bucket) {
        try {
          newBalance = adjustLeaveBalance_(empId, dedu.bucket, -dedu.days);
          moved = newBalance !== null;
        } catch (balErr) {
          // Cycle-9 M-2 (the updateTimeOffStatus compensating-revert pattern):
          // the Approved row is already appended — without removing it, a
          // retry is blocked by hasActiveTimeOffOnDate_ and the natural
          // Deny → re-Approve recovery CREDITS a deduction that never
          // happened (balance permanently one day high). Delete the
          // just-appended row so a retry starts clean — safe under the
          // ScriptLock (no concurrent appender can interleave).
          try { toSheet.deleteRow(toSheet.getLastRow()); } catch (revertErr) {
            Logger.log('managerSubmitTimeOff: row revert after balance failure ALSO failed (' +
              revertErr.message + ') — the TimeOffRequests last row may need manual removal.');
          }
          throw balErr;
        }
      }
    }
    // TC-04 (cycle 23): an auto-approved row records what it took, so a later
    // Deny restores exactly that (nothing, when no balance moved).
    if (autoApprove) {
      const ded = getLeaveDeduction_(type);
      try { toSheet.getRange(newRowIndex, TO.DEDUCTED + 1).setValue(sheetSafe_(toDeductionCell_(ded.bucket, ded.days, moved))); }
      catch (stampErr) { Logger.log('managerSubmitTimeOff: Deducted stamp failed (' + stampErr.message + ') — a later Deny uses the by-type rule.'); }
    }

    writeAuditLog_(targetEmp, 'TimeOffRequest', date, '', false, 0,
      `${type}${notes ? ' — ' + notes : ''} (filed by manager${autoApprove ? ', auto-approved' : ''})`,
      callerEmp.email);

    // Only notify employee when auto-approving (Pending is just a queued item,
    // no need to email yet). Cycle-9 M-7: fires post-lock in the finally.
    if (autoApprove && targetEmp.email) {
      notifyAfter = function () { notifyEmployeeOfDecision_(targetEmp, date, type, notes || '', status); };
    }

    return { success: true, newBalance, status };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Manager-gated, read-only. Detects PTO balance drift from the H1 bug class:
 *  reps with MORE than one Approved time-off row on the same date were
 *  double-deducted. For each (rep, date) the legitimate charge is the single
 *  largest deduction; any additional approved rows are over-charge. Returns
 *  per-rep over-charge per bucket + the duplicate dates + current stored
 *  balances (for context). Pure read — correction is left to the manager via
 *  Adjust / timesheet so this can never itself mutate a balance. */
function getPtoReconciliation() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };

    const empRows = getEmployeeRosterRows_();
    const empById = {};
    for (let i = 1; i < empRows.length; i++) {
      const id = String(empRows[i][EMP.ID]).trim();
      if (!id) continue;
      empById[id] = {
        name:   String(empRows[i][EMP.NAME]).trim(),
        annual: parseFloat(empRows[i][EMP.ANNUAL_LEAVE]) || 0,
        sick:   parseFloat(empRows[i][EMP.SICK_LEAVE]) || 0,
        ptoOff: empPtoDisabledCell_(empRows[i][EMP.PTO_ENABLED]),
      };
    }

    // Approved rows → byEmp[id][date] = [{bucket, days}, ...]
    const toRows = getOrCreateTimeOffSheet_().getDataRange().getValues();
    const byEmp = {};
    for (let i = 1; i < toRows.length; i++) {
      if (String(toRows[i][TO.STATUS]).toLowerCase().trim() !== 'approved') continue;
      const id = String(toRows[i][TO.EMP_ID]).trim();
      if (!id) continue;
      // TC-06 (cycle 23): a rep with PTO off has no tracked balance, so a
      // duplicate costs them nothing — and the fix can credit nothing back.
      if (empById[id] && empById[id].ptoOff) continue;
      const dedu = toRowCharge_(toRows[i]);   // TC-04: what the approval actually took
      if (!dedu.bucket || !(dedu.days > 0)) continue;   // unpaid / non-deducting / nothing taken
      const date = normalizeDate_(toRows[i][TO.DATE]);
      if (!byEmp[id]) byEmp[id] = {};
      if (!byEmp[id][date]) byEmp[id][date] = [];
      byEmp[id][date].push({ bucket: dedu.bucket, days: dedu.days, type: String(toRows[i][TO.TYPE]) });
    }

    const reps = [];
    Object.keys(byEmp).forEach(function (id) {
      const dates = byEmp[id];
      let actAnnual = 0, actSick = 0, expAnnual = 0, expSick = 0;
      const dupDates = [];
      Object.keys(dates).forEach(function (d) {
        const list = dates[d].slice().sort(function (a, b) { return b.days - a.days; });
        list.forEach(function (x) {
          if (x.bucket === 'annual') actAnnual += x.days;
          else if (x.bucket === 'sick') actSick += x.days;
        });
        // F(L-4): a legitimate Morning+Afternoon pair expects the SUM (a full
        // day), not the single largest deduction — it is not drift.
        if (ptoLegitHalfDayPair_(list)) {
          list.forEach(function (x) {
            if (x.bucket === 'annual') expAnnual += x.days;
            else if (x.bucket === 'sick') expSick += x.days;
          });
          return;
        }
        const c = list[0];   // canonical = single largest deduction for the day
        if (c.bucket === 'annual') expAnnual += c.days;
        else if (c.bucket === 'sick') expSick += c.days;
        if (list.length >= 2) dupDates.push({ date: d, approvedCount: list.length });
      });
      const overAnnual = Math.round((actAnnual - expAnnual) * 100) / 100;
      const overSick   = Math.round((actSick - expSick) * 100) / 100;
      if (overAnnual > 0 || overSick > 0) {
        const meta = empById[id] || { name: id, annual: 0, sick: 0 };
        reps.push({
          empId: id, name: meta.name,
          overAnnual: overAnnual, overSick: overSick,
          storedAnnual: meta.annual, storedSick: meta.sick,
          dates: dupDates.sort(function (a, b) { return a.date < b.date ? -1 : 1; }),
        });
      }
    });

    reps.sort(function (a, b) {
      return (b.overAnnual + b.overSick) - (a.overAnnual + a.overSick);
    });
    return { reps: reps, repsScanned: Object.keys(empById).length };
  } catch (err) { return { error: err.message }; }
}
/** F(L-4): a Morning+Afternoon half-day pair on one date is a legitimate
 *  0.5 + 0.5 full day (creatable before the INV-94 dup-guard landed), NOT the
 *  H1 double-deduct signature. Flagging it made the one-click "Credit &
 *  reconcile" wrongly credit 0.5d and neutralize a legitimate row (making a
 *  later revert impossible). Exactly-two rows, one morning + one afternoon. */
/** TC-04/TC-06 (cycle 23) — what an Approved TimeOffRequests row charged:
 *  the recorded Deducted cell when there is one ('none' charges nothing),
 *  else the by-type deduction (a row approved before the column existed). */
function toRowCharge_(row) {
  const taken = toDeductionRead_(row[TO.DEDUCTED]);
  if (taken.known) return { bucket: taken.bucket, days: taken.days };
  return getLeaveDeduction_(String(row[TO.TYPE]));
}
/** TC-06 — PURE. A roster PtoEnabled cell that turns PTO OFF (blank = on;
 *  Sheets coerces 'FALSE' to a boolean — the getEmployeeInfo_ parse). */
function empPtoDisabledCell_(v) {
  const raw = (v === null || v === undefined || v === '') ? '' : String(v).trim().toLowerCase();
  return raw === 'false' || raw === 'no' || raw === 'n' || raw === '0';
}
function ptoLegitHalfDayPair_(list) {
  if (!list || list.length !== 2) return false;
  const t0 = String(list[0].type || '').toLowerCase();
  const t1 = String(list[1].type || '').toLowerCase();
  return ((t0.indexOf('morning') >= 0 && t1.indexOf('afternoon') >= 0) ||
          (t0.indexOf('afternoon') >= 0 && t1.indexOf('morning') >= 0));
}
/** Manager-gated, locked corrector for the H1 double-deduct (the mutating
 *  companion to the read-only getPtoReconciliation). For the target rep: per
 *  date with >1 Approved row, keep the single largest deduction (the canonical
 *  leave) and NEUTRALIZE the extras — set their status to 'Reconciled' so they
 *  no longer count as Approved — then CREDIT the over-charge back to the
 *  balances. Recomputes the over-charge server-side (never trusts a client
 *  amount). Idempotent by construction: after the run the extras aren't
 *  'Approved', so a re-run finds no duplicates and credits nothing. Writes a
 *  `PtoReconciliationFix` audit row. */
function fixPtoReconciliation(empId) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const target = lookupEmployeeById_(empId);
    if (!target) return { success: false, error: 'Employee not found.' };
    // TC-06 (cycle 23): a credit that cannot land must not be reported, and
    // its rows must not be neutralized. With tracking off adjustLeaveBalance_
    // writes nothing, yet the run marked the rows Reconciled (so they could
    // never be re-detected) and audited a credit that never happened.
    if (!getFlag_('enablePtoTracking')) {
      return { success: false, error: 'PTO tracking is off, so no balance can be credited — nothing was changed.' };
    }
    if (target.ptoEnabled === false) {
      return { success: false, error: target.name + ' has PTO turned off, so there is no balance to credit — nothing was changed.' };
    }

    const sheet = getOrCreateTimeOffSheet_();
    const rows = sheet.getDataRange().getValues();
    const byDate = {};   // date → [{rowIndex (1-based), days, bucket}]
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][TO.EMP_ID]).trim() !== empId) continue;
      if (String(rows[i][TO.STATUS]).toLowerCase().trim() !== 'approved') continue;
      const dedu = toRowCharge_(rows[i]);   // TC-04: what the approval actually took
      if (!dedu.bucket || !(dedu.days > 0)) continue;
      const date = normalizeDate_(rows[i][TO.DATE]);
      if (!byDate[date]) byDate[date] = [];
      byDate[date].push({ rowIndex: i + 1, days: dedu.days, bucket: dedu.bucket, type: String(rows[i][TO.TYPE]) });
    }

    let creditAnnual = 0, creditSick = 0;
    const reconRows = { annual: [], sick: [] };   // 1-based row indices per bucket
    Object.keys(byDate).forEach(function (d) {
      const list = byDate[d];
      if (list.length < 2) return;
      if (ptoLegitHalfDayPair_(list)) return;   // F(L-4): legitimate pair — never neutralize
      list.sort(function (a, b) { return b.days - a.days; });   // canonical = list[0]
      for (let k = 1; k < list.length; k++) {
        if (list[k].bucket === 'annual') { creditAnnual += list[k].days; reconRows.annual.push(list[k].rowIndex); }
        else if (list[k].bucket === 'sick') { creditSick += list[k].days; reconRows.sick.push(list[k].rowIndex); }
      }
    });
    creditAnnual = Math.round(creditAnnual * 100) / 100;
    creditSick   = Math.round(creditSick * 100) / 100;

    if (reconRows.annual.length + reconRows.sick.length === 0) {
      return { success: true, fixed: false, message: 'No duplicate approved rows to reconcile.' };
    }

    // Cycle-9 M-2 — neutralize + credit PER BUCKET, each as its own
    // compensated unit (the updateTimeOffStatus revert pattern). The old
    // shape neutralized ALL rows first, then credited: a thrown credit left
    // the rows 'Reconciled' (no longer detectable) with the over-charge
    // never returned — permanently invisible to both the detector and a
    // re-run. Now a failed bucket reverts ITS rows to 'Approved' and
    // rethrows, so a re-run re-detects and re-credits cleanly; an earlier
    // bucket that already committed stays committed (its audit row is
    // written best-effort before the rethrow) and can never double-credit
    // because its rows are no longer 'Approved'. All inside the ScriptLock.
    //
    // TC-06 (cycle 23): adjustLeaveBalance_ RETURNS NULL (no throw) when it
    // writes nothing — tracking off, or a PtoEnabled=FALSE rep. Both are now
    // refused up front, and a null credit inside the loop is treated as a
    // failure, so rows are only ever marked Reconciled beside a real credit.
    // (The detector skips PTO-off reps, so their card never offers the fix.)
    let newAnnual = null, newSick = null;
    let doneAnnual = 0, doneSick = 0, rowsDone = 0;
    [{ bucket: 'annual', rows: reconRows.annual, credit: creditAnnual },
     { bucket: 'sick',   rows: reconRows.sick,   credit: creditSick }].forEach(function (u) {
      if (u.rows.length === 0) return;
      u.rows.forEach(function (ri) { sheet.getRange(ri, TO.STATUS + 1).setValue(sheetSafe_('Reconciled')); });
      try {
        const nb = (u.credit > 0) ? adjustLeaveBalance_(empId, u.bucket, u.credit) : null;
        // TC-06: a credit that wrote nothing (the rep's row is gone, or a flag
        // changed under us) is a failure — the revert below puts the rows back.
        if (u.credit > 0 && nb === null) throw new Error('the ' + u.bucket + ' balance could not be credited');
        if (u.bucket === 'annual') { newAnnual = nb; doneAnnual = u.credit; }
        else { newSick = nb; doneSick = u.credit; }
        rowsDone += u.rows.length;
      } catch (balErr) {
        u.rows.forEach(function (ri) {
          try { sheet.getRange(ri, TO.STATUS + 1).setValue(sheetSafe_('Approved')); } catch (revertErr) {
            Logger.log('fixPtoReconciliation: row revert after credit failure ALSO failed (' +
              revertErr.message + ') — row ' + ri + ' may need a manual status fix.');
          }
        });
        if (rowsDone > 0) {
          writeAuditLog_(target, 'PtoReconciliationFix', '', '', false, 0,
            `creditedAnnual=${doneAnnual}; creditedSick=${doneSick}; rowsReconciled=${rowsDone}; partial=${u.bucket}-bucket-failed`,
            callerEmp.email);
        }
        throw balErr;
      }
    });

    writeAuditLog_(target, 'PtoReconciliationFix', '', '', false, 0,
      `creditedAnnual=${doneAnnual}; creditedSick=${doneSick}; rowsReconciled=${rowsDone}`,
      callerEmp.email);

    return {
      success: true, fixed: true,
      creditedAnnual: doneAnnual, creditedSick: doneSick,
      rowsReconciled: rowsDone,
      newAnnual: newAnnual, newSick: newSick,
    };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Is a duplicate group legitimate multi-break data rather than damage?
 *  ONE predicate, consulted by BOTH the detector and the collapse, so the card
 *  can never offer to delete something the repair would keep (or the reverse).
 *
 *  Breaks became legal on 2026-09-01 — calcHours_ deducts every pair — so a day
 *  carrying N LunchOut and N LunchIn stamps is a rep who took N breaks, and
 *  collapsing it would DELETE recorded unpaid time and silently start paying
 *  for it. Extras remain damage when the counts DISAGREE (a stray leave with no
 *  return is exactly what the doctor exists to surface), and a repeated
 *  ClockIn/ClockOut is ALWAYS damage: multi-shift is not supported, and
 *  managerSaveDay still collapses those too. */
function tsDoctorLegitBreaks_(days, empId, date, type) {
  if (type !== 'LunchOut' && type !== 'LunchIn') return false;
  const d = days[empId + '|' + date];
  if (!d) return false;
  // Cycle-19 follow-on: ANY day carrying two-plus stamps of BOTH break types
  // is off-limits to the collapse, whether or not the counts agree. The old
  // equal-count test let a day like leaves [12:00, 17:00] / returns [11:00,
  // 19:00] read as legal while the pairing silently produced ONE 7-hour
  // "break" — and once the counts disagreed on such a day (a double-punched
  // leave on a two-break day) the collapse would have kept the LAST leave and
  // deleted a real one. Those days are REPORTED instead (getTimesheetDoctor's
  // `unpaired` list — Day Edit is the fix); a day with at most one stamp of
  // the other type keeps the classic double-punch semantics (last row wins).
  if (d.lo.length > 1 && d.li.length > 1) return true;
  // T6 (cycle 22): a rep who took a morning break and is ON LUNCH
  // right now has leaves [10:30, 12:30] and returns [10:45]: one leave more
  // than returns, and the extra one is the OPEN break — the latest leave, after
  // every return (breakOpenLeave_, the ONE rule Day Edit also uses). That is
  // not a double-punch, and the collapse's "keep the last row" would delete
  // the 10:30 morning leave, so the returned 10:45 pairs with nothing and the
  // morning break becomes paid time. A double-punched leave is still damage:
  // with a return AFTER both leaves ([12:00, 12:01] / [12:30]) the latest leave
  // is not open, and with no return at all ([12:00, 12:01] / []) the counts
  // differ by two, so the rule never applies.
  if (d.lo.length === d.li.length + 1) {
    const anchor = (d.in && d.in.length) ? timeToMins_(d.in[0]) : null;
    return !!breakOpenLeave_(d.lo, d.li, anchor);
  }
  return false;
}
/** TC-08 (cycle 23) — PURE. Which row of a duplicate group the collapse
 *  keeps: the stamp the hours ALREADY count, so collapsing never changes what
 *  is paid. It used to keep the last row APPENDED — rows are in append order,
 *  not time order (g14) — so a later stray return could survive while the
 *  return the break was actually paired with was deleted, lengthening the
 *  unpaid break. Clock In / Clock Out keep the last appended row, which is the
 *  one the hours read (punchDayAdd_ overwrites in sheet order). A break type
 *  keeps the stamp breakPairs_ pairs (with calcHours_'s own anchor), or the
 *  open leave; a group none of whose stamps is used keeps the last row, since
 *  deleting unused stamps changes nothing. Returns an index into g.rows. */
function tsDoctorKeepIndex_(g, days) {
  const last = g.rows.length - 1;
  if (g.type !== 'LunchOut' && g.type !== 'LunchIn') return last;
  const d = days && days[g.empId + '|' + g.date];
  if (!d) return last;
  const anchor = d.in.length ? timeToMins_(d.in[d.in.length - 1]) : null;
  const used = {};
  breakPairs_(d.lo, d.li, anchor).forEach(function (p) { used[g.type === 'LunchOut' ? p.out : p.in] = true; });
  if (g.type === 'LunchOut') {
    const open = breakOpenLeave_(d.lo, d.li, anchor);
    if (open) used[open] = true;
  }
  for (let j = last; j >= 0; j--) { if (used[g.times[j]]) return j; }
  return last;
}
/** Shared scan. Returns { byKey: { 'empId|date|type': {rows:[rowIdx…], times:[…]} },
 *  days: { 'empId|date': { in:[times], out:[times], name } } } over the window. */
function tsDoctorScan_() {
  const adpRows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
  const mgrTz = CONFIG.MANAGER_TIMEZONE;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - TS_DOCTOR_WINDOW_DAYS);
  const cutoffStr = fmtDateTz_(cutoff, mgrTz);
  const byKey = {}, days = {};
  for (let i = 2; i < adpRows.length; i++) {   // two-row header
    const id = String(adpRows[i][ADP.EMP_ID]).trim();
    if (!id) continue;
    const date = normalizeDate_(adpRows[i][ADP.DATE]);
    if (!date || date < cutoffStr) continue;
    const type = normalizeType_(String(adpRows[i][ADP.COMMENTS]));
    if (!PUNCH_LABELS_.includes(type)) continue;
    const time = normalizeTime_(adpRows[i][ADP.TIME]);
    const key = id + '|' + date + '|' + type;
    if (!byKey[key]) byKey[key] = { rows: [], times: [], empId: id, date: date, type: type, name: String(adpRows[i][ADP.EMP_NAME] || '') };
    byKey[key].rows.push(i + 1);   // 1-indexed sheet row
    byKey[key].times.push(time);
    const dkey = id + '|' + date;
    if (!days[dkey]) days[dkey] = { in: [], out: [], lo: [], li: [], name: String(adpRows[i][ADP.EMP_NAME] || ''), empId: id, date: date };
    if (type === 'ClockIn') days[dkey].in.push(time);
    if (type === 'ClockOut') days[dkey].out.push(time);
    if (type === 'LunchOut') days[dkey].lo.push(time);
    if (type === 'LunchIn') days[dkey].li.push(time);
  }
  return { byKey: byKey, days: days };
}
/** Manager-gated, READ-ONLY detector. */
function getTimesheetDoctor() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const scan = tsDoctorScan_();
    const duplicates = [], inverted = [], unpaired = [];
    // F2 (cycle 12): count EVERY finding, not just the ones that fit the
    // payload cap — the old silent truncation made a 512-group backlog read as
    // exactly 200, and the card ("Scan of the last 92 days" + a count) looked
    // complete. Every sibling bounded reader returns a truncation signal
    // (getCallNotesAuditLog, getAdminSheetView, getStorageHealth's kbEmbeds).
    let totalDuplicates = 0, totalInverted = 0, totalDuplicateRows = 0, totalUnpaired = 0;
    Object.keys(scan.byKey).forEach(function (k) {
      const g = scan.byKey[k];
      if (tsDoctorLegitBreaks_(scan.days, g.empId, g.date, g.type)) return;   // legal multi-break, not damage
      if (g.rows.length > 1) {
        totalDuplicates++;
        totalDuplicateRows += g.rows.length - 1;   // rows a collapse would delete
        if (duplicates.length < TS_DOCTOR_MAX_GROUPS) {
          duplicates.push({ empId: g.empId, name: g.name, date: g.date, type: g.type,
            count: g.rows.length, times: g.times.slice(),
            keep: g.times[tsDoctorKeepIndex_(g, scan.days)] });   // TC-08 — the row the collapse keeps
        }
      }
    });
    Object.keys(scan.days).forEach(function (k) {
      const d = scan.days[k];
      // HH:mm:ss lexicographic = chronological (the INV-155 convention) for
      // the PICK; the COMPARE is at minute granularity, because that is the
      // frame calcHours_ pays in — an equal-minute pair (09:00:10 → 09:00:45)
      // is a zero-hour day the manager should see here, not a valid shift.
      if (d.in.length && d.out.length) {
        const firstIn = d.in.slice().sort()[0];
        const lastOut = d.out.slice().sort()[d.out.length - 1];
        const inM = timeToMins_(firstIn), outM = timeToMins_(lastOut);
        if (inM !== null && outM !== null && outM <= inM) {
          totalInverted++;
          if (inverted.length < TS_DOCTOR_MAX_GROUPS) {
            inverted.push({ kind: 'clock', empId: d.empId, name: d.name, date: d.date, clockIn: firstIn, clockOut: lastOut });
          }
        }
      }
      // Lunch-pair inversion (operator ask): the lunch RETURN landing at or
      // before the lunch LEAVE — the same mis-keyed AM/PM class. Last-return
      // vs first-leave, so a legitimate multi-lunch day never false-flags.
      let lunchInverted = false;
      if (d.lo.length && d.li.length) {
        const firstLo = d.lo.slice().sort()[0];
        const lastLi = d.li.slice().sort()[d.li.length - 1];
        if (lastLi <= firstLo) {
          lunchInverted = true;
          totalInverted++;
          if (inverted.length < TS_DOCTOR_MAX_GROUPS) {
            inverted.push({ kind: 'lunch', empId: d.empId, name: d.name, date: d.date, lunchOut: firstLo, lunchIn: lastLi });
          }
        }
      }
      // Cycle-19 follow-on — UNPAIRABLE break stamps on a multi-break day. The
      // greedy pairing (breakPairs_, INV-176) DROPS a leave with no later
      // return or a return that precedes every open leave; on a day carrying
      // two-plus stamps of BOTH types that drop is invisible everywhere else:
      // the inverted test above passes it (leaves [12:00, 17:00] / returns
      // [11:00, 19:00] reads as one 7-hour break), and the collapse never
      // sees it because tsDoctorLegitBreaks_ protects such days. Report-only
      // — the stamps it names are the ones Day Edit should fix; the doctor
      // must never guess which half is real. Skipped when the day is already
      // listed as inverted (one finding per day).
      if (!lunchInverted && d.lo.length > 1 && d.li.length > 1) {
        const anchor = d.in.length ? timeToMins_(d.in.slice().sort()[0]) : null;
        const pairs = breakPairs_(d.lo, d.li, anchor);
        const used = {};
        pairs.forEach(function (b) { used['o' + b.out] = (used['o' + b.out] || 0) + 1; used['i' + b.in] = (used['i' + b.in] || 0) + 1; });
        const dropped = [];
        d.lo.forEach(function (t) { if (used['o' + t] > 0) used['o' + t]--; else dropped.push('leave ' + t); });
        d.li.forEach(function (t) { if (used['i' + t] > 0) used['i' + t]--; else dropped.push('return ' + t); });
        if (dropped.length) {
          totalUnpaired++;
          if (unpaired.length < TS_DOCTOR_MAX_GROUPS) {
            unpaired.push({ kind: 'unpaired', empId: d.empId, name: d.name, date: d.date,
              lunchOut: d.lo.slice().sort(), lunchIn: d.li.slice().sort(),
              pairs: pairs.map(function (b) { return b.out + '\u2192' + b.in; }), dropped: dropped });
          }
        }
      }
    });
    duplicates.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    inverted.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    unpaired.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return { duplicates: duplicates, inverted: inverted, unpaired: unpaired, windowDays: TS_DOCTOR_WINDOW_DAYS,
      // F2: honest totals + the per-run collapse bound, so the client can say
      // "showing 200 of 512" and "collapses up to 200 rows per run".
      totalDuplicates: totalDuplicates, totalInverted: totalInverted, totalUnpaired: totalUnpaired,
      totalDuplicateRows: totalDuplicateRows,
      truncated: (totalDuplicates > duplicates.length) || (totalInverted > inverted.length) || (totalUnpaired > unpaired.length),
      fixMaxRows: TS_DOCTOR_FIX_MAX_ROWS };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated, locked, IDEMPOTENT collapse of every duplicate group found
 *  by a fresh server-side re-scan (never trusts client row indices). Keeps
 *  ONE row per (emp, date, type) — the stamp the hours already count
 *  (tsDoctorKeepIndex_, TC-08): the last-appended Clock In / Clock Out
 *  (agreeing with findExistingPunch_ and managerSaveDay, INV-155), and for a
 *  break type the stamp the pairing uses — and deletes the others bottom-up
 *  with a PunchDelete audit row each.
 *  The kept row is untouched, so the personal-sheet mirror stays correct.
 *  Inverted pairs are deliberately NOT auto-fixed (Day Edit is the path). */
function fixTimesheetDuplicates(empIdFilter) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const filter = String(empIdFilter || '').trim();   // optional: one employee only
    const scan = tsDoctorScan_();
    const sheet = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    const toDelete = [];   // {rowIdx, empId, name, date, type, time}
    Object.keys(scan.byKey).forEach(function (k) {
      const g = scan.byKey[k];
      if (g.rows.length < 2) return;
      if (tsDoctorLegitBreaks_(scan.days, g.empId, g.date, g.type)) return;   // never delete a matched break pair
      if (filter && g.empId !== filter) return;
      // TC-08 (cycle 23): keep the stamp the hours already count
      // (tsDoctorKeepIndex_, the same answer the detector shows); delete the rest.
      const keep = tsDoctorKeepIndex_(g, scan.days);
      for (let j = 0; j < g.rows.length; j++) {
        if (j === keep) continue;
        toDelete.push({ rowIdx: g.rows[j], empId: g.empId, name: g.name,
          date: g.date, type: g.type, time: g.times[j] });
      }
    });
    if (!toDelete.length) return { success: true, collapsed: 0, remaining: 0 };
    // Bottom-up so earlier deletions don't shift later row indices.
    toDelete.sort(function (a, b) { return b.rowIdx - a.rowIdx; });
    // F2 (cycle 12): BOUND the run. Previously this collapsed every group the
    // 92-day scan found — regardless of what the button offered (the report is
    // capped at TS_DOCTOR_MAX_GROUPS, so "Collapse 200 group(s)" could delete
    // 500+ rows) — with no ceiling on how long the global ScriptLock was held.
    // The kept row is excluded from toDelete, so a run that stops part-way
    // through a group never removes it, and deleting stamps the pairing does
    // not use leaves the pairing — and so the next run's keep — unchanged
    // (TC-08); the op stays idempotent, so the operator re-clicks until
    // `remaining` is 0.
    const remaining = Math.max(0, toDelete.length - TS_DOCTOR_FIX_MAX_ROWS);
    const batch = toDelete.slice(0, TS_DOCTOR_FIX_MAX_ROWS);
    batch.forEach(function (d) {
      sheet.deleteRow(d.rowIdx);
      writeAuditLog_({ id: d.empId, name: d.name }, 'PunchDelete', d.date, d.time, false, 0,
        'duplicate collapsed (sheet doctor); type=' + d.type, callerEmp.email);
    });
    return { success: true, collapsed: batch.length, remaining: remaining };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager deletes a single punch within the delete window. */
/** READ-ONLY operator report: which historical days change when calcHours_
 *  started deducting EVERY break pair instead of only the last (2026-09-01).
 *
 *  Run it from the Apps Script editor BEFORE deploying that change. It writes
 *  nothing — no sheet, no audit row, no cache — and reads the live Timesheet
 *  plus TimesheetArchive so a day that has already aged out of the live tab is
 *  still counted (the INV-153/F1 read-through rule).
 *
 *  "Old" hours are reproduced by passing only the LAST stamp of each break type
 *  through the SAME calcHours_ — which is exactly what the old last-wins map
 *  handed it — rather than re-implementing the removed arithmetic, so this
 *  report cannot drift from the behaviour it is describing.
 *
 *  Every listed day gets SHORTER: the earlier breaks were being paid. */
/** READ-ONLY shared reader for the two break-impact reports: every rep-day's
 *  punches from the live Timesheet PLUS TimesheetArchive (INV-153/F1 — an
 *  aged-out day still counts), accumulated through punchDayAdd_ so the
 *  reports see exactly the shape the hours builders see. A row present in
 *  BOTH tabs (a mid-run archive duplicate) is counted ONCE — the INV-132
 *  duplicate-not-lose rule the accrual index already applies; without it a
 *  duplicated LunchOut/LunchIn fabricates a phantom pair and puts a day on a
 *  report that never changes. Writes nothing; never provisions a tab.
 *  Returns { perDay: { 'empId|date': {empId, date, name, pm, source} },
 *            liveRows, archRows }. */
function tsPunchDaysWithArchive_() {
  const ss = getAdpSS_();
  const perDay = {};      // 'empId|date' -> { name, pm }
  const liveKeys = new Set();
  const readTab = (tabName, label) => {
    const sh = ss.getSheetByName(tabName);
    if (!sh) return 0;
    const rows = sh.getDataRange().getValues();
    let seen = 0;
    for (let i = 2; i < rows.length; i++) {
      const id = String(rows[i][ADP.EMP_ID] || '').trim();
      if (!id) continue;
      const date = normalizeDate_(rows[i][ADP.DATE]);
      if (!date) continue;
      const type = normalizeType_(String(rows[i][ADP.COMMENTS]));
      if (PUNCH_LABELS_.indexOf(type) < 0) continue;      // garbage is not a punch (C17 batch-6)
      const time = normalizeTime_(rows[i][ADP.TIME]);
      const rowKey = id + '|' + date + '|' + time + '|' + String(rows[i][ADP.COMMENTS]);
      if (label === 'live') liveKeys.add(rowKey);
      else if (liveKeys.has(rowKey)) continue;
      const key = id + '|' + date;
      if (!perDay[key]) perDay[key] = { empId: id, date: date,
        name: String(rows[i][ADP.EMP_NAME] || '').trim(), pm: {}, source: label };
      punchDayAdd_(perDay[key].pm, type, time);
      seen++;
    }
    return seen;
  };
  const liveRows = readTab(CONFIG.ADP_TAB, 'live');
  const archRows = readTab(TIMESHEET_ARCHIVE_TAB, 'archive');
  return { perDay: perDay, liveRows: liveRows, archRows: archRows };
}
/** The break pairing EXACTLY as it stood before cycle-19 F1 (commit 760c029
 *  replaced it) — kept ONLY so reportBreakPairingChanges can reproduce the old
 *  figure. Both lists walked on ONE index: outs[i] pairs with ins[i] when the
 *  return follows the leave, else the slot is dropped. That is the shape a
 *  single stray early LunchIn defeated — it shifted every later `in` one
 *  slot and un-paired the whole day, PAYING every real break. Never call it
 *  from anything but the report. */
function breakPairsPositional_(lunchOut, lunchIn, clockInMins) {
  const anchor = (typeof clockInMins === 'number') ? clockInMins : null;
  const list = (v) => (Array.isArray(v) ? v : (v === null || v === undefined || v === '' ? [] : [v]))
    .map((t) => ({ raw: t, mins: breakSortKey_(t, anchor) }))
    .filter((x) => x.mins !== null)
    .sort((a, b) => a.mins - b.mins);
  const outs = list(lunchOut), ins = list(lunchIn);
  const pairs = [];
  for (let i = 0; i < Math.min(outs.length, ins.length); i++) {
    if (ins[i].mins <= outs[i].mins) continue;             // malformed: in at/before out
    pairs.push({ out: outs[i].raw, in: ins[i].raw, minutes: ins[i].mins - outs[i].mins });
  }
  return pairs;
}
/** READ-ONLY operator report (cycle-19 F1 follow-on): which historical days
 *  change when breakPairs_ moved from the POSITIONAL pairing to the GREEDY
 *  one — each `out` takes the earliest `in` that can close it, and an `in`
 *  that cannot close the current `out` is skipped ALONE.
 *
 *  The twin of reportMultiBreakDays: same shared reader (live + archive,
 *  duplicates counted once), writes nothing, manager-gated because it walks
 *  the whole Timesheet. The old figure comes from the SAME calcHours_ plus the
 *  difference in deducted break minutes between the two pairings — the clock
 *  arithmetic is never re-implemented, only the removed pairing is (verbatim,
 *  in breakPairsPositional_). A day is listed only when the two pairings
 *  deduct different minutes; on every such day the greedy figure is LOWER —
 *  the old pairing had left a real break paid. */
function reportBreakPairingChanges() {
  assertManagerCaller_('reportBreakPairingChanges');
  const read = tsPunchDaysWithArchive_();
  const perDay = read.perDay;
  const sumMin = (pairs) => pairs.reduce((acc, b) => acc + b.minutes, 0);
  const affected = [];
  let totalDelta = 0;
  Object.keys(perDay).forEach((key) => {
    const d = perDay[key], pm = d.pm;
    if (!pm.ClockIn || !pm.ClockOut) return;              // incomplete days contribute no hours either way
    const inMins = timeToMins_(pm.ClockIn);
    const greedy = breakPairs_(pm.LunchOut, pm.LunchIn, inMins);
    const positional = breakPairsPositional_(pm.LunchOut, pm.LunchIn, inMins);
    const diffMin = sumMin(greedy) - sumMin(positional);
    if (diffMin === 0) return;
    const newH = calcHours_(pm.ClockIn, pm.ClockOut, pm.LunchOut, pm.LunchIn);
    if (newH === null) return;
    const oldH = newH + diffMin / 60;                      // the positional pairing deducted diffMin fewer minutes
    const delta = +(newH - oldH).toFixed(2);
    if (delta === 0) return;
    totalDelta += delta;
    affected.push({ empId: d.empId, name: d.name, date: d.date, source: d.source,
      oldHours: +oldH.toFixed(2), newHours: +newH.toFixed(2), deltaHours: delta,
      greedy: greedy.map((b) => b.out + '\u2192' + b.in).join(', ') || '(none)',
      positional: positional.map((b) => b.out + '\u2192' + b.in).join(', ') || '(none)' });
  });
  affected.sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name) : a.date.localeCompare(b.date)));

  Logger.log('=== Break-pairing impact report (positional → greedy, cycle-19 F1) ===');
  Logger.log('Scanned ' + read.liveRows + ' live + ' + read.archRows + ' archived punch rows across '
    + Object.keys(perDay).length + ' rep-days.');
  if (!affected.length) {
    Logger.log('NO historical day changes — both pairings deduct the same minutes on every completed day.');
  } else {
    Logger.log(affected.length + ' day(s) change; total ' + totalDelta.toFixed(2) + ' hours (always a reduction —'
      + ' the positional pairing had left a real break paid).');
    affected.forEach((a) => Logger.log('  ' + a.date + '  ' + a.name + ' (' + a.empId + ')  ['
      + a.source + ']  was: ' + a.positional + '  now: ' + a.greedy + '  ' + a.oldHours + 'h -> ' + a.newHours + 'h  ('
      + a.deltaHours.toFixed(2) + ')'));
  }
  return { liveRows: read.liveRows, archiveRows: read.archRows, repDays: Object.keys(perDay).length,
    affected: affected, totalDeltaHours: +totalDelta.toFixed(2) };
}
function reportMultiBreakDays() {
  assertManagerCaller_('reportMultiBreakDays');
  const read = tsPunchDaysWithArchive_();   // live + archive, duplicates counted once (INV-132/153)
  const perDay = read.perDay;
  const liveRows = read.liveRows, archRows = read.archRows;

  const lastOf = (v) => (Array.isArray(v) ? (v.length ? v.slice().sort()[v.length - 1] : null) : (v || null));
  const affected = [];
  let totalDelta = 0;
  Object.keys(perDay).forEach((key) => {
    const d = perDay[key], pm = d.pm;
    if (!pm.ClockIn || !pm.ClockOut) return;              // incomplete days contribute no hours either way
    const pairs = breakPairs_(pm.LunchOut, pm.LunchIn, timeToMins_(pm.ClockIn));
    if (pairs.length < 2) return;                          // only multi-pair days can move
    const newH = calcHours_(pm.ClockIn, pm.ClockOut, pm.LunchOut, pm.LunchIn);
    const oldH = calcHours_(pm.ClockIn, pm.ClockOut, lastOf(pm.LunchOut), lastOf(pm.LunchIn));
    if (newH === null || oldH === null) return;
    const delta = +(newH - oldH).toFixed(2);
    if (delta === 0) return;
    totalDelta += delta;
    affected.push({ empId: d.empId, name: d.name, date: d.date, source: d.source,
      breaks: pairs.length, oldHours: +oldH.toFixed(2), newHours: +newH.toFixed(2), deltaHours: delta,
      pairs: pairs.map((b) => b.out + '\u2192' + b.in).join(', ') });
  });
  affected.sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name) : a.date.localeCompare(b.date)));

  Logger.log('=== Multi-break impact report ===');
  Logger.log('Scanned ' + liveRows + ' live + ' + archRows + ' archived punch rows across '
    + Object.keys(perDay).length + ' rep-days.');
  if (!affected.length) {
    Logger.log('NO historical day changes — every completed day has at most one break pair.');
  } else {
    Logger.log(affected.length + ' day(s) change; total ' + totalDelta.toFixed(2) + ' hours (always a reduction —'
      + ' the earlier breaks were being paid).');
    affected.forEach((a) => Logger.log('  ' + a.date + '  ' + a.name + ' (' + a.empId + ')  ['
      + a.source + ']  breaks: ' + a.pairs + '  ' + a.oldHours + 'h -> ' + a.newHours + 'h  ('
      + a.deltaHours.toFixed(2) + ')'));
  }
  return { liveRows: liveRows, archiveRows: archRows, repDays: Object.keys(perDay).length,
    affected: affected, totalDeltaHours: +totalDelta.toFixed(2) };
}
/* Pure planner for one row: returns null (unparseable / no change), a
 * {skip} marker, or {newDate, newTime}. `toMs` parses a (date, time) pair in
 * the OLD tz to epoch ms; `fmtDate`/`fmtTime` format ms in the NEW tz —
 * injected so the rule is Node-testable off-platform. */
function tzRepairPlanRow_(dateStr, timeStr, flipMs, toMs, fmtDate, fmtTime) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return null;
  if (!/^\d{2}:\d{2}:\d{2}$/.test(timeStr || '')) return null;
  const ms = toMs(dateStr, timeStr);
  if (!isFinite(ms)) return null;
  if (ms >= flipMs) return { skip: 'after-flip' };
  const newDate = fmtDate(ms), newTime = fmtTime(ms);
  if (newDate === dateStr && newTime === timeStr) return { skip: 'unchanged' };
  return { newDate: newDate, newTime: newTime };
}
/* Resolve roster ids / exact names to emp objects for the editor-run repair
 * tools. A name must match EXACTLY ONE row (a name-only offboarded row still
 * counts as a match — its punches are the point). Ambiguity refuses rather
 * than guessing a payroll row. Shared by repairTimesheetTimezone and
 * repairSplitDayPunches so the two tools cannot resolve a name differently. */
function tzRepairResolveTargets_(wanted) {
  if (!wanted.length) throw new Error('employees is required — roster ids or exact names');
  const roster = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB).getDataRange().getValues();
  const targets = {};
  wanted.forEach((w) => {
    const wl = w.toLowerCase();
    const hits = [];
    for (let i = 1; i < roster.length; i++) {
      const id = String(roster[i][EMP.ID] || '').trim();
      const nm = String(roster[i][EMP.NAME] || '').trim();
      if (!id) continue;
      if (id === w || nm.toLowerCase() === wl) hits.push({ id: id, name: nm });
    }
    if (hits.length !== 1) throw new Error('"' + w + '" matched ' + hits.length + ' roster rows — pass the employee ID instead');
    const emp = lookupEmployeeById_(hits[0].id) || { id: hits[0].id, name: hits[0].name, email: '' };
    targets[hits[0].id] = emp;
  });
  return targets;
}
function repairTimesheetTimezone(opts) {
  assertManagerCaller_('repairTimesheetTimezone');
  opts = opts || {};
  const dryRun = opts.dryRun !== false;                       // a bare call NEVER writes
  const fromTz = String(opts.fromTz || '').trim();
  const toTz   = String(opts.toTz || '').trim();
  if (!fromTz || safeTimezone_(fromTz) !== fromTz) throw new Error('fromTz must be a valid IANA zone, got "' + fromTz + '"');
  if (!toTz || safeTimezone_(toTz) !== toTz)       throw new Error('toTz must be a valid IANA zone, got "' + toTz + '"');
  if (fromTz === toTz) throw new Error('fromTz and toTz are the same zone — nothing to repair');
  const flippedAt = String(opts.flippedAt || '').trim();
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(flippedAt)) {
    throw new Error('flippedAt is required as "yyyy-MM-dd HH:mm" in the NEW zone (' + toTz + ') — the moment the roster cell was changed');
  }
  const flipMs = Utilities.parseDate(flippedAt + ':00', toTz, 'yyyy-MM-dd HH:mm:ss').getTime();
  const fromDate = String(opts.fromDate || '').trim();
  if (fromDate && !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) throw new Error('fromDate must be yyyy-MM-dd');
  const skipDates = (Array.isArray(opts.skipDates) ? opts.skipDates : []).map(String);
  const wanted = (Array.isArray(opts.employees) ? opts.employees : []).map(x => String(x || '').trim()).filter(Boolean);
  const targets = tzRepairResolveTargets_(wanted);            // id → emp object (shared with repairSplitDayPunches)
  const ids = Object.keys(targets);

  const toMs    = (d, t) => Utilities.parseDate(d + ' ' + t, fromTz, 'yyyy-MM-dd HH:mm:ss').getTime();
  const fmtDate = (ms) => Utilities.formatDate(new Date(ms), toTz, 'yyyy-MM-dd');
  const fmtTime = (ms) => Utilities.formatDate(new Date(ms), toTz, 'HH:mm:ss');

  const ss = getAdpSS_();
  const tabs = [CONFIG.ADP_TAB, TIMESHEET_ARCHIVE_TAB].filter(n => !!ss.getSheetByName(n));
  const changes = [];                                          // {tab, row, empId, type, dir, oldDate, oldTime, newDate, newTime}
  const occupied = {};                                         // 'id|date|type' → count of rows NOT moving
  const skipped = { afterFlip: 0, beforeFrom: 0, skipDate: 0, unparseable: 0, unchanged: 0 };
  tabs.forEach((tabName) => {
    const rows = ss.getSheetByName(tabName).getDataRange().getValues();
    for (let i = 2; i < rows.length; i++) {                    // two header rows
      const id = String(rows[i][ADP.EMP_ID] || '').trim();
      if (!targets[id]) continue;
      const date = normalizeDate_(rows[i][ADP.DATE]);
      const time = normalizeTime_(rows[i][ADP.TIME]);
      const type = normalizeType_(String(rows[i][ADP.COMMENTS]));
      const key  = id + '|' + date + '|' + type;
      const plan = tzRepairPlanRow_(date, time, flipMs, toMs, fmtDate, fmtTime);
      let reason = '';
      if (!plan) reason = 'unparseable';
      else if (plan.skip === 'after-flip') reason = 'afterFlip';
      else if (plan.skip === 'unchanged') reason = 'unchanged';
      else if (fromDate && date < fromDate) reason = 'beforeFrom';
      else if (skipDates.indexOf(date) >= 0) reason = 'skipDate';
      if (reason) { skipped[reason]++; occupied[key] = (occupied[key] || 0) + 1; continue; }
      changes.push({ tab: tabName, row: i + 1, empId: id, type: type, dir: String(rows[i][ADP.DIR] || ''),
        oldDate: date, oldTime: time, newDate: plan.newDate, newTime: plan.newTime });
    }
  });
  if (changes.length > TZ_REPAIR_MAX_ROWS) {
    throw new Error('Refusing: ' + changes.length + ' rows exceed TZ_REPAIR_MAX_ROWS (' + TZ_REPAIR_MAX_ROWS + ') — narrow fromDate or the employee list');
  }

  // Collision report: a moved row landing on a (date, type) that another row
  // already holds — either an unmoved row (a hand edit made after the flip)
  // or another moved row (a double punch across the old midnight). Reported,
  // never resolved: which of the two is the real punch is the manager's call.
  const landing = {};
  changes.forEach((c) => { const k = c.empId + '|' + c.newDate + '|' + c.type; landing[k] = (landing[k] || 0) + 1; });
  const warnings = [];
  changes.forEach((c) => {
    const k = c.empId + '|' + c.newDate + '|' + c.type;
    if ((occupied[k] || 0) > 0 || landing[k] > 1) {
      warnings.push(targets[c.empId].name + ' ' + c.type + ' → ' + c.newDate + ' ' + c.newTime +
        ' (from ' + c.oldDate + ' ' + c.oldTime + ') would DUPLICATE an existing ' + c.type + ' on that date — fix by hand after the run');
    }
  });

  const byEmp = {};
  changes.forEach((c) => {
    const e = byEmp[c.empId] || (byEmp[c.empId] = { name: targets[c.empId].name, rows: 0, dates: {} });
    e.rows++; e.dates[c.newDate] = true;
  });
  Logger.log('%s: %s row(s) to move for %s employee(s); skipped %s',
    dryRun ? 'DRY RUN' : 'APPLY', changes.length, ids.length, JSON.stringify(skipped));
  changes.forEach((c) => Logger.log('  %s | %s | %s %s | %s %s → %s %s', c.tab, targets[c.empId].name, c.type,
    c.dir, c.oldDate, c.oldTime, c.newDate, c.newTime));
  warnings.forEach((w) => Logger.log('  WARNING: ' + w));
  if (dryRun) {
    return { dryRun: true, planned: changes.length, skipped: skipped, warnings: warnings,
      byEmp: Object.keys(byEmp).map(id => ({ id: id, name: byEmp[id].name, rows: byEmp[id].rows, days: Object.keys(byEmp[id].dates).length })) };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let moved = 0;
  try {
    // T2: the plan was read before the lock — refuse if any row has moved.
    const drift = [];
    tabs.forEach((tabName) => {
      const mine = changes.filter((c) => c.tab === tabName)
        .map((c) => ({ row: c.row, empId: c.empId, date: c.oldDate, type: c.type, time: c.oldTime }));
      if (mine.length) Array.prototype.push.apply(drift, repairRowsMoved_(ss.getSheetByName(tabName).getDataRange().getValues(), mine));
    });
    if (drift.length) {
      throw new Error('Refusing: ' + drift.length + ' planned row(s) changed between the plan and the lock — nothing was written; re-run to plan afresh. ' + drift.slice(0, 5).join('; '));
    }
    changes.forEach((c) => {
      const sh = ss.getSheetByName(c.tab);
      sh.getRange(c.row, ADP.DATE + 1).setValue(sheetSafe_(c.newDate));
      sh.getRange(c.row, ADP.TIME + 1).setValue(sheetSafe_(c.newTime));
      moved++;
      const emp = targets[c.empId];
      if (emp && emp.sheetId && c.tab === CONFIG.ADP_TAB && PUNCH_LABELS_.indexOf(c.type) >= 0) {
        clearFromEmployeeSheet_(emp, c.oldDate, c.type);           // best-effort mirror (INV-59)
        writeToEmployeeSheet_(emp, c.newDate, c.newTime, c.dir, c.type);
      }
    });
    SpreadsheetApp.flush();
    ids.forEach((id) => {
      const e = byEmp[id]; if (!e) return;
      writeAuditLog_(targets[id], 'TimesheetTzRepair', '', '', false, 0,
        'fromTz=' + fromTz + '; toTz=' + toTz + '; flippedAt=' + flippedAt + '; rowsMoved=' + e.rows +
        '; days=' + Object.keys(e.dates).length + '; warnings=' + warnings.length);
    });
  } finally {
    lock.releaseLock();
  }
  return { dryRun: false, moved: moved, skipped: skipped, warnings: warnings,
    byEmp: Object.keys(byEmp).map(id => ({ id: id, name: byEmp[id].name, rows: byEmp[id].rows, days: Object.keys(byEmp[id].dates).length })) };
}
/* Pure planner. `punches` = [{row, empId, date, time, type}] already
 * normalized (row = 1-based sheet row). Returns deletes (bottom-up), the
 * kept row per collapsed group, and the duplicate groups it will NOT touch. */
function splitDayRepairPlan_(punches, from, to) {
  const groups = {};
  (punches || []).forEach((p) => {
    if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.date || ''))) return;
    if (p.date < from || p.date > to) return;
    const k = p.empId + '|' + p.date + '|' + p.type;
    (groups[k] || (groups[k] = [])).push(p);
  });
  const deletes = [], kept = [], otherDuplicates = [];
  Object.keys(groups).sort().forEach((k) => {
    const g = groups[k];
    if (g.length < 2) return;
    const first = g[0];
    if (first.type !== 'ClockIn') {
      otherDuplicates.push({ empId: first.empId, date: first.date, type: first.type, count: g.length, reason: 'not a ClockIn — left alone' });
      return;
    }
    const parsed = g.map((p) => ({ p: p, min: timeToMins_(p.time) }));
    if (parsed.some((x) => x.min === null)) {
      otherDuplicates.push({ empId: first.empId, date: first.date, type: first.type, count: g.length, reason: 'unparseable time — left alone' });
      return;
    }
    parsed.sort((a, b) => (a.min - b.min) || (a.p.row - b.p.row));
    const keep = parsed[0].p;
    kept.push({ row: keep.row, empId: keep.empId, date: keep.date, time: keep.time });
    parsed.slice(1).forEach((x) => deletes.push({ row: x.p.row, empId: x.p.empId, date: x.p.date, time: x.p.time, keptTime: keep.time }));
  });
  deletes.sort((a, b) => b.row - a.row);                       // bottom-up: a delete never shifts a later planned row
  return { deletes: deletes, kept: kept, otherDuplicates: otherDuplicates };
}
/** T2 (cycle 22) — the two editor-run Timesheet repair tools PLAN from a read
 *  taken before the ScriptLock and then write BY ROW INDEX. Any locked writer
 *  that deletes a row above a planned one in between (a rep's self-undo, a
 *  manager's Day Edit delete, the cold archive — every one takes the lock, so
 *  the window is the tool's own waitLock of up to 15 s) shifts the rows, and
 *  the apply then rewrites or DELETES a different employee's punch. Rather
 *  than re-plan, the apply re-reads INSIDE the lock and refuses unless every
 *  planned row still holds exactly the punch the plan read (optimistic
 *  concurrency: nothing is written on a mismatch; a re-run plans afresh).
 *  Pure over the values array; `expected` = [{row (1-based), empId, date,
 *  type, time?}]. Returns the mismatches, [] when the plan still holds. */
function repairRowsMoved_(rows, expected) {
  const out = [];
  (expected || []).forEach(function (x) {
    const r = rows[x.row - 1];
    const now = r ? (String(r[ADP.EMP_ID] || '').trim() + '|' + normalizeDate_(r[ADP.DATE]) + '|' +
      normalizeType_(String(r[ADP.COMMENTS])) + (x.time !== undefined ? '|' + normalizeTime_(r[ADP.TIME]) : '')) : '(no row)';
    const want = x.empId + '|' + x.date + '|' + x.type + (x.time !== undefined ? '|' + x.time : '');
    if (now !== want) out.push('row ' + x.row + ': planned ' + want + ', now ' + now);
  });
  return out;
}
function repairSplitDayPunches(opts) {
  assertManagerCaller_('repairSplitDayPunches');
  opts = opts || {};
  const dryRun = opts.dryRun !== false;                       // a bare call NEVER writes
  const from = String(opts.from || '').trim(), to = String(opts.to || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new Error('from/to are required as yyyy-MM-dd');
  if (from > to) throw new Error('from must be on or before to');
  if (daysBetween_(from, to) > SPLIT_REPAIR_MAX_SPAN_DAYS) throw new Error('Refusing: the window exceeds ' + SPLIT_REPAIR_MAX_SPAN_DAYS + ' days');
  const wanted = (Array.isArray(opts.employees) ? opts.employees : []).map(x => String(x || '').trim()).filter(Boolean);
  const targets = tzRepairResolveTargets_(wanted);
  const ids = Object.keys(targets);
  const actorEmail = getActiveUserEmail_();
  const reason = String(opts.reason || 'split-day repair — agent-confirmed punch entered by manager').trim();

  const ss = getAdpSS_();
  const sheet = ss.getSheetByName(CONFIG.ADP_TAB);
  const rows = sheet.getDataRange().getValues();               // ONE read; every index below comes from it
  const punches = [];
  const lastRowByKey = {};                                     // id|date|type → last matching sheet row (the adjust writer's INV-155 rule)
  for (let i = 2; i < rows.length; i++) {                      // two header rows
    const id = String(rows[i][ADP.EMP_ID] || '').trim();
    if (!targets[id]) continue;
    const date = normalizeDate_(rows[i][ADP.DATE]);
    const type = normalizeType_(String(rows[i][ADP.COMMENTS]));
    punches.push({ row: i + 1, empId: id, date: date, time: normalizeTime_(rows[i][ADP.TIME]), type: type });
    lastRowByKey[id + '|' + date + '|' + type] = i + 1;
  }
  const plan = splitDayRepairPlan_(punches, from, to);
  const dupKeys = {};
  plan.deletes.forEach((d) => { dupKeys[d.empId + '|' + d.date + '|ClockIn'] = true; });

  // Validate every add BEFORE anything is written (atomic like the tz repair).
  const adds = (Array.isArray(opts.adds) ? opts.adds : []).map((a, n) => {
    a = a || {};
    const who = String(a.employee || '').trim();
    const t = tzRepairResolveTargets_(who ? [who] : []);
    const empId = Object.keys(t)[0];
    if (!targets[empId]) throw new Error('adds[' + n + ']: "' + who + '" is not in this run\'s employees list');
    const date = String(a.date || '').trim(), type = String(a.type || '').trim(), time = String(a.time || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < from || date > to) throw new Error('adds[' + n + ']: date must be yyyy-MM-dd inside [' + from + ', ' + to + ']');
    if (PUNCH_LABELS_.indexOf(type) < 0) throw new Error('adds[' + n + ']: type must be one of ' + PUNCH_LABELS_.join('/'));
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('adds[' + n + ']: time must be HH:mm (24h)');
    if (dupKeys[empId + '|' + date + '|' + type]) throw new Error('adds[' + n + ']: ' + targets[empId].name + ' ' + date + ' ' + type + ' is a duplicate group in this run — collapse it first');
    return { empId: empId, date: date, type: type, time: time, existingRow: lastRowByKey[empId + '|' + date + '|' + type] || 0 };
  });
  if (plan.deletes.length + adds.length > TZ_REPAIR_MAX_ROWS) {
    throw new Error('Refusing: ' + (plan.deletes.length + adds.length) + ' operations exceed TZ_REPAIR_MAX_ROWS (' + TZ_REPAIR_MAX_ROWS + ')');
  }

  Logger.log('%s: %s duplicate ClockIn row(s) to remove across %s date(s); %s add(s); %s duplicate group(s) left alone',
    dryRun ? 'DRY RUN' : 'APPLY', plan.deletes.length, plan.kept.length, adds.length, plan.otherDuplicates.length);
  plan.deletes.forEach((d) => Logger.log('  REMOVE %s | %s ClockIn %s (keeping %s)', targets[d.empId].name, d.date, d.time, d.keptTime));
  adds.forEach((a) => Logger.log('  ADD    %s | %s %s %s%s', targets[a.empId].name, a.date, a.type, a.time, a.existingRow ? ' (updates the existing row)' : ''));
  plan.otherDuplicates.forEach((o) => Logger.log('  LEFT   %s | %s %s ×%s — %s', targets[o.empId].name, o.date, o.type, o.count, o.reason));
  const summary = {
    dryRun: dryRun, deletes: plan.deletes.length, adds: adds.length,
    otherDuplicates: plan.otherDuplicates.map((o) => ({ name: targets[o.empId].name, date: o.date, type: o.type, count: o.count, reason: o.reason })),
    kept: plan.kept.map((k) => ({ name: targets[k.empId].name, date: k.date, time: k.time })),
  };
  if (dryRun) return summary;

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    // T2: the plan (row indices for the deletes AND for each add's existing
    // row) was read before the lock — refuse if any of them has moved.
    const expected = plan.deletes.map((d) => ({ row: d.row, empId: d.empId, date: d.date, type: 'ClockIn', time: d.time }))
      .concat(adds.filter((a) => a.existingRow).map((a) => ({ row: a.existingRow, empId: a.empId, date: a.date, type: a.type })));
    const drift = repairRowsMoved_(sheet.getDataRange().getValues(), expected);
    if (drift.length) {
      throw new Error('Refusing: ' + drift.length + ' planned row(s) changed between the plan and the lock — nothing was written; re-run to plan afresh. ' + drift.slice(0, 5).join('; '));
    }
    // Adds first: an update touches its own row and an append lands BELOW
    // every planned delete, so the delete indices read above stay valid.
    adds.forEach((a) => {
      const ctx = { sheet: sheet, idx: {} };
      if (a.existingRow) ctx.idx[a.date + '|' + a.type] = a.existingRow;
      // TC-02: the plan above already says "updates the existing row" — the
      // repair keeps that rule explicitly (it is not a rep's break request).
      const w = writeAdjustPunchForEmployee_(targets[a.empId], a.date, a.type, a.time, actorEmail, reason, ctx, BREAK_INTENT_LAST);
      if (w && w.error) throw new Error('Refusing mid-run: ' + w.error);
    });
    plan.deletes.forEach((d) => {                              // already bottom-up
      sheet.deleteRow(d.row);
      writeAuditLog_(targets[d.empId], 'PunchDelete', d.date, d.time, false, 0,
        'duplicate ClockIn removed (split-day repair) — kept ' + d.keptTime, actorEmail);
    });
    SpreadsheetApp.flush();
    plan.kept.forEach((k) => {                                 // the mirror last saw the noon row (INV-59, best-effort)
      const emp = targets[k.empId];
      if (emp && emp.sheetId) writeToEmployeeSheet_(emp, k.date, k.time, 'IN', 'ClockIn');
    });
  } finally {
    lock.releaseLock();
  }
  return summary;
}
function deletePunch(empId, date, time, punchType) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {

    if (!PUNCH_LABELS_.includes(punchType))
      return { success: false, error: 'Invalid punch type.' };

    const targetEmp = lookupEmployeeById_(empId);
    const targetTz = targetEmp ? empTz_(targetEmp) : CONFIG.TIMEZONE;
    const today = fmtDateTz_(new Date(), targetTz);
    // C7 (cycle 10): backward distance, not Math.abs — the symmetric window
    // let a FUTURE-dated punch row (pre-guard garbage / direct sheet edit) up
    // to 7 days ahead pass the "older than" check, contradicting INV-07's
    // backward-only semantics. Future rows within the window stay deletable
    // (daysBack negative but not > the window) — that's how a manager cleans
    // up future garbage; only genuinely-old punches are blocked.
    const daysBack = daysBetween_(date, today);
    if (daysBack > CONFIG.MGR_DELETE_WINDOW_DAYS) {
      return { success: false, error:
        `Cannot delete punches older than ${CONFIG.MGR_DELETE_WINDOW_DAYS} days.` };
    }

    const sheet = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    const rows = sheet.getDataRange().getValues();
    for (let i = 2; i < rows.length; i++) {
      if (String(rows[i][ADP.EMP_ID]).trim() !== empId) continue;
      if (normalizeDate_(rows[i][ADP.DATE]) !== date) continue;
      if (normalizeTime_(rows[i][ADP.TIME]).trim() !== time) continue;
      if (normalizeType_(String(rows[i][ADP.COMMENTS])) !== punchType) continue;

      // Cycle-11 L-14: dup-awareness parity with managerSaveDay's M-1 collapse —
      // if a legacy duplicate row of this same (emp, date, type) SURVIVES the
      // delete (pre-INV-155 leftovers), the personal-sheet mirror still shows a
      // live punch, so don't blank it.
      //
      // F12 (cycle 12): derived from the ALREADY-LOADED `rows` (every index
      // except the one being deleted) instead of a SECOND
      // getDataRange().getValues() after the delete. Exactly equivalent under
      // the lock — every mutating writer takes the same global ScriptLock
      // (INV-01), so no row can appear between the two reads — but it drops a
      // whole-Timesheet read from inside the lock, on the tab that grows
      // unboundedly until INV-153 archival is enabled. Computed BEFORE the
      // deleteRow so the index arithmetic needs no adjustment.
      let survivorExists = false;
      for (let k = 2; k < rows.length; k++) {
        if (k === i) continue;   // the row we are about to delete
        if (String(rows[k][ADP.EMP_ID]).trim() === empId
            && normalizeDate_(rows[k][ADP.DATE]) === date
            && normalizeType_(String(rows[k][ADP.COMMENTS])) === punchType) {
          survivorExists = true; break;
        }
      }
      sheet.deleteRow(i + 1);
      if (targetEmp && targetEmp.sheetId && !survivorExists) {
        try { clearFromEmployeeSheet_(targetEmp, date, punchType); }
        catch (e) { console.warn('clearFromEmployeeSheet_ failed: ' + e.message); }
      }
      const targetForAudit = targetEmp || { id: empId, name: empId, email: '' };
      writeAuditLog_(targetForAudit, 'PunchDelete', date, time, false, 0,
        `${punchType} removed by manager` + (survivorExists ? ' (duplicate remains; mirror kept)' : ''), callerEmp.email);
      return { success: true };
    }
    return { success: false, error: 'Punch not found (may have already been removed).' };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** PURE over Timesheet rows (Node-pinned; F61, cycle 25) — the rep's punch
 *  that comes AFTER the one at `date` `time`, or null: a later time on the same
 *  date, or any punch on a later date up to `todayStr` (an undo across
 *  midnight). Rows start at index 2, as the Timesheet's data does. A punch at
 *  the SAME second is not later — nothing tells the two apart. */
function selfUndoLaterPunch_(rows, empId, date, time, todayStr) {
  const t = String(time).length === 5 ? time + ':00' : String(time);
  for (let i = 2; i < (rows || []).length; i++) {
    if (String(rows[i][ADP.EMP_ID]).trim() !== empId) continue;
    const d = normalizeDate_(rows[i][ADP.DATE]);
    if (!d || d < date || d > todayStr) continue;
    const rt = normalizeTime_(rows[i][ADP.TIME]).trim();
    const rts = rt.length === 5 ? rt + ':00' : rt;
    if (d > date || rts > t) return { date: d, time: rts, type: normalizeType_(String(rows[i][ADP.COMMENTS])) };
  }
  return null;
}
/** Employee self-undo of a recent live punch (today, within SELF_UNDO_WINDOW_SECONDS).
 *  Adjustments are NOT eligible — use Adjust to fix those. Since cycle 25 F61
 *  only the day's last punch is (`selfUndoLaterPunch_`). */
function selfDeletePunch(date, time, punchType) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Employee not found.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (!PUNCH_LABELS_.includes(punchType))
      return { success: false, error: 'Invalid punch type.' };

    // F(cycle-8): honor the documented midnight wrap. The client deliberately
    // renders the undo button across a rep-local midnight ("punch at 23:58,
    // undo at 00:02" — the timeDiffSecondsClient design decision), but the
    // server rejected that exact case twice over (date !== today, then the
    // negative same-day diff) — the 5-minute window silently didn't exist
    // across midnight. Compute the REAL elapsed time from the punch's
    // rep-local datetime; the date restriction relaxes to today-or-yesterday,
    // which the 5-minute elapsed window then bounds correctly either way.
    const empTz = empTz_(emp);
    const nowMs = Date.now();
    const todayStr = fmtDateTz_(new Date(), empTz);
    const yestStr = fmtDateTz_(new Date(nowMs - 86400000), empTz);
    if (date !== todayStr && date !== yestStr) {
      return { success: false, error: 'You can only undo today\'s punches. For older corrections, use Adjust.' };
    }
    let punchMs = null;
    try {
      const hms = /^\d{2}:\d{2}$/.test(String(time)) ? time + ':00' : String(time);   // matcher below uses HH:mm:ss
      punchMs = Utilities.parseDate(date + ' ' + hms, safeTimezone_(empTz), 'yyyy-MM-dd HH:mm:ss').getTime();
    } catch (e) { punchMs = null; }
    const secondsSince = punchMs === null ? -1 : Math.round((nowMs - punchMs) / 1000);
    if (secondsSince < 0 || secondsSince > CONFIG.SELF_UNDO_WINDOW_SECONDS) {
      const mins = Math.round(CONFIG.SELF_UNDO_WINDOW_SECONDS / 60);
      return { success: false, error:
        `Self-undo only works within ${mins} minutes of the punch. Use Adjust to fix older entries.` };
    }

    const sheet = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    const rows = sheet.getDataRange().getValues();
    for (let i = 2; i < rows.length; i++) {
      if (String(rows[i][ADP.EMP_ID]).trim() !== emp.id) continue;
      if (normalizeDate_(rows[i][ADP.DATE]) !== date) continue;
      if (normalizeTime_(rows[i][ADP.TIME]).trim() !== time) continue;
      const rawComment = String(rows[i][ADP.COMMENTS]);
      if (normalizeType_(rawComment) !== punchType) continue;
      // Block self-undo of adjustments — those are deliberate edits, must use Adjust again
      if (rawComment.indexOf('ADJ-') === 0) {
        return { success: false, error:
          'Cannot self-undo an adjustment. Use Adjust again to fix it.' };
      }
      // F61 (cycle 25): only the day's LAST punch can be undone. Undoing a
      // Clock In under a Lunch Out made two minutes later left a day with a
      // break and no clock-in — an orphan no hours can be read from.
      const later = selfUndoLaterPunch_(rows, emp.id, date, time, todayStr);
      if (later) {
        return { success: false, error: 'Undo your later punch first (' + later.type + ' at ' +
          later.time.slice(0, 5) + ') — only the most recent punch can be undone. Use Adjust to fix an earlier one.' };
      }
      sheet.deleteRow(i + 1);
      if (emp.sheetId) {
        try { clearFromEmployeeSheet_(emp, date, punchType); }
        catch (e) { console.warn('clearFromEmployeeSheet_ failed: ' + e.message); }
      }
      writeAuditLog_(emp, 'PunchSelfUndo', date, time, false, 0, `${punchType} self-undone`);
      return { success: true };
    }
    return { success: false, error: 'Punch not found (may have already been removed).' };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Rep-callable, fire-and-forget: stamp the caller as active. No lock (a
 *  CacheService put is atomic), no sheet write, no audit row — it is a
 *  volatile signal, not a record. Never throws. */
function recordPresence(counts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false };
    // 22post C-3: the stamp's VALUE is the gesture time (ms), so the manager's
    // live view can say "last seen 10:42"; presenceMap_ still reads any
    // non-blank value (an older '1' stamp included) as present.
    CacheService.getScriptCache().put(PRESENCE_CACHE_PREFIX + emp.id, String(Date.now()), PRESENCE_TTL_SEC);
    // 25post B8: the gesture time again, kept six hours, for the idle alert.
    CacheService.getScriptCache().put(PRESENCE_LAST_PREFIX + emp.id, String(Date.now()), PRESENCE_LAST_TTL_SEC);
    // round 12 E2 — the durable record (best-effort); AC1 — with the clicks
    // and keystrokes the window counted since its last send (counts only).
    // F30 (cycle 26): whether the row was WRITTEN rides back. The stamp above
    // is the presence either way, but the counts in a row that was not written
    // are gone unless the window puts them back — it only did so when the
    // call itself failed, never when the append did.
    // FS3 (cycle 26): past the per-person row limit the stamps above stand but
    // no row is written — `logged` false, so the window keeps its counts.
    if (!activityRowAllowed_(emp, Date.now())) return { success: true, logged: false, limited: true };
    const logged = activityLogAppend_(emp.id, Date.now(), activityCountsClean_(counts, Date.now()), '');
    return { success: true, logged: logged };
  } catch (e) {
    return { success: false };
  }
}
// ── 25post round 12 E2 (operator 2026-10-28): the app-activity record ──────
function getOrCreateActivityLogSheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(ACTIVITY_LOG_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(ACTIVITY_LOG_TAB);
    sheet.appendRow(sheetSafeRow_(ACTIVITY_LOG_HEADERS.map(function (h, i) {
      return i === 0 ? `Timestamp (${tzAbbr_(CONFIG.TIMEZONE)})` : h;
    })));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/** Best-effort and NEVER throws — the presence stamp must not depend on its
 *  record. No lock: appendRow is atomic, and every rep's gesture would
 *  otherwise queue on the one project lock (the DigestDeliveries posture). */
function activityLogAppend_(empId, ms, counts, kind) {
  try {
    if (!empId || !(ms > 0)) return false;
    const d = new Date(ms);
    getOrCreateActivityLogSheet_().appendRow(sheetSafeRow_([fmtDate_(d) + ' ' + fmtTime_(d), String(empId), ms,
      activityCountsEncode_(counts), kind === ACTIVITY_COUNTS_KIND ? ACTIVITY_COUNTS_KIND : '']));
    return true;
  } catch (e) {
    console.warn('activityLogAppend_ failed: ' + e.message);
    noteActivityLogWriteFailure_(e);   // F30: counted, so a day with no activity can say why
    return false;
  }
}
/** F30 (cycle 26) — counts an ActivityLog row that could not be written
 *  (ACTIVITY_LOG_FAIL_PROP). Best-effort and lock-free like the append it
 *  follows: a lost increment under a race undercounts a counter that only has
 *  to be non-zero to be shown (the DigestDeliveries posture). Never throws. */
function noteActivityLogWriteFailure_(err) {
  try {
    const props = PropertiesService.getScriptProperties();
    let rec = null;
    try { rec = JSON.parse(props.getProperty(ACTIVITY_LOG_FAIL_PROP)); } catch (_) {}
    if (!rec || typeof rec !== 'object') rec = { count: 0, firstMs: Date.now() };
    rec.count = (Number(rec.count) || 0) + 1;
    rec.lastMs = Date.now();
    rec.lastError = String((err && err.message) || err || '').slice(0, 200);
    propSetBounded_(ACTIVITY_LOG_FAIL_PROP, JSON.stringify(rec), { mode: 'degrade', shrink: propShrinkStripFields_(['lastError']) });
  } catch (e) { /* best-effort — the console line above is the floor */ }
}
/** PURE (Node-pinned) — the write-failure record as a reader shows it, or
 *  null: only when the failures' span [firstMs, lastMs] touches [fromMs, toMs]
 *  (a day being viewed, or the last 48 hours for Automation Health). */
function activityLogFailsView_(raw, fromMs, toMs) {
  let rec = null;
  try { rec = JSON.parse(raw); } catch (_) { return null; }
  if (!rec || typeof rec !== 'object') return null;
  const count = Number(rec.count) || 0, lastMs = Number(rec.lastMs) || 0;
  const firstMs = Number(rec.firstMs) || lastMs;
  if (!(count > 0) || !(lastMs > 0)) return null;
  if (lastMs < fromMs || firstMs > toMs) return null;
  return { count: count, firstMs: firstMs, lastMs: lastMs, lastError: String(rec.lastError || '') };
}
/** The record for a day's readers: `{count, firstDate, lastDate}` in `tz`, or
 *  null. Best-effort — an unreadable property is no note, never an error. */
function activityLogFailsFor_(fromMs, toMs, tz) {
  try {
    const v = activityLogFailsView_(PropertiesService.getScriptProperties().getProperty(ACTIVITY_LOG_FAIL_PROP), fromMs, toMs);
    if (!v) return null;
    return { count: v.count, firstDate: Utilities.formatDate(new Date(v.firstMs), tz, 'yyyy-MM-dd'),
      lastDate: Utilities.formatDate(new Date(v.lastMs), tz, 'yyyy-MM-dd') };
  } catch (e) { return null; }
}
/** Rep-callable, fire-and-forget (AC1, operator 2026-11-11): the clicks and
 *  keystrokes a window counted since its last send, sent once its rep has
 *  PAUSED — so the last minutes before a break or the end of the day are not
 *  lost. Counts only. It stamps NO presence: it fires minutes after the last
 *  gesture, so a presence stamp from it would read a rep who has stopped as
 *  active, and its row (Kind 'counts') is never read as a ping — never a
 *  first or last time, never a suggested punch. Never throws. */
function recordActivityCounts(counts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false };
    const now = Date.now();
    // F29 (cycle 26): the flush also says WHEN the last gesture was, and that
    // moves the six-hour idle stamp — only that one, never the 30-minute
    // presence stamp (this arrives minutes after the rep stopped). The stamp
    // was written by recordPresence alone, at most once per 10 minutes, so a
    // rep active 10:00–10:09 read "idle 30 min" at 10:30 after 21.
    presenceLastStampAtLeast_(emp.id, activityLastGestureMs_(counts, now));
    const clean = activityCountsClean_(counts, now);
    if (!clean.length) return { success: true, empty: true };
    // F30: `logged` false is "not written — send these again"; the page's
    // success handler used to ignore a false `success`.
    if (!activityRowAllowed_(emp, now)) return { success: false, logged: false, limited: true };   // FS3
    const logged = activityLogAppend_(emp.id, now, clean, ACTIVITY_COUNTS_KIND);
    return { success: logged, logged: logged };
  } catch (e) {
    return { success: false };
  }
}
/** PURE (Node-pinned, FS3) — what the row limit decides from the count the
 *  cache held for this person's block: `allow` while fewer than `max` rows
 *  have been taken; `next` is the count to store (it stops one past the
 *  limit); `note` is true exactly ONCE a block, on the first refusal. */
function activityRowDecision_(have, max) {
  const h = Number(have);
  const n = isFinite(h) && h > 0 ? Math.floor(h) : 0;
  return { allow: n < max, next: Math.min(n + 1, max + 1), note: n === max };
}
/** FS3 (cycle 26) — may this person add another ActivityLog row in this
 *  10-minute block? Both writers ask: neither had a limit, so a page (or a
 *  script) that kept calling added a row per call to a tab every reader walks.
 *  Cache only and lock-free — a guard, not an accounting: two calls at once can
 *  read the same count. A cache that cannot be read ALLOWS the row: the limit
 *  must never be the reason a working rep's day reads empty. The first refusal
 *  of a block writes ONE AuditLog row naming the person (ActivityRowsLimited),
 *  so their day's reader can see rows were not kept. Never throws. */
function activityRowAllowed_(emp, nowMs) {
  try {
    const cache = CacheService.getScriptCache();
    const key = ACTIVITY_ROWS_PREFIX + emp.id + ':' + Math.floor(nowMs / (ACTIVITY_BLOCK_MIN * 60000));
    const d = activityRowDecision_(cache.get(key), ACTIVITY_ROWS_MAX_PER_BLOCK);
    cache.put(key, String(d.next), ACTIVITY_ROWS_TTL_SEC);
    if (d.note) {
      const at = new Date(nowMs);
      writeAuditLog_(emp, 'ActivityRowsLimited', fmtDate_(at), fmtTime_(at), false, 0,
        'More than ' + ACTIVITY_ROWS_MAX_PER_BLOCK + ' app-activity rows in ten minutes — the rows past the limit were not kept');
    }
    return d.allow;
  } catch (e) { return true; }
}
/** PURE (Node-pinned, F29) — the server time of a window's last gesture, from
 *  the client's `{at, last}` (both on ITS clock, so only their difference is
 *  used — a clock that is off cancels out); 0 when it is not said, is in the
 *  client's future, or is older than ACTIVITY_COUNTS_MAX_AGE_MS. */
function activityLastGestureMs_(raw, nowMs) {
  if (!raw || typeof raw !== 'object' || !(nowMs > 0)) return 0;
  const at = Number(raw.at), last = Number(raw.last);
  if (!isFinite(at) || !isFinite(last) || !(at > 0) || !(last > 0)) return 0;
  const ago = at - last;
  if (!(ago >= 0) || ago > ACTIVITY_COUNTS_MAX_AGE_MS) return 0;
  return Math.floor(nowMs - ago);
}
/** F29 — move the six-hour idle stamp FORWARD to `ms` (never back: another
 *  window's ping may be later). Cache only; best-effort; never throws. */
function presenceLastStampAtLeast_(empId, ms) {
  try {
    if (!empId || !(ms > 0)) return;
    const cache = CacheService.getScriptCache();
    const have = Number(cache.get(PRESENCE_LAST_PREFIX + empId));
    if (isFinite(have) && have >= ms) return;
    cache.put(PRESENCE_LAST_PREFIX + empId, String(ms), PRESENCE_LAST_TTL_SEC);
  } catch (e) { /* best-effort */ }
}
/** PURE (Node-pinned) — a window's counts as the server keeps them, or [].
 *  `raw` is the client's `{at, b: [[block, clicks, keys]]}` — `block` the
 *  10-minute block number since the epoch on the CLIENT's clock, `at` that
 *  clock's time at sending, so a clock that is minutes or hours off is
 *  corrected by whole blocks. Anything else, a block outside the last
 *  ACTIVITY_COUNTS_MAX_AGE_MS (or ahead of now), a non-integer, or a count
 *  that is no person's is dropped or capped; one block's entries are summed;
 *  at most ACTIVITY_COUNTS_MAX_ENTRIES blocks, the newest kept. Returns
 *  [[block, clicks, keys]] ascending, every entry non-zero. */
function activityCountsClean_(raw, nowMs) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.b) || !(nowMs > 0)) return [];
  const bms = ACTIVITY_BLOCK_MIN * 60000;
  const at = Number(raw.at);
  const skew = isFinite(at) && at > 0 ? Math.round((nowMs - at) / bms) : 0;
  const lo = Math.floor((nowMs - ACTIVITY_COUNTS_MAX_AGE_MS) / bms), hi = Math.floor(nowMs / bms);
  const num = function (n) { n = Number(n); return isFinite(n) && n > 0 ? Math.floor(n) : 0; };   // the cap is applied once, below, to the block's sum
  const by = {};
  raw.b.slice(0, ACTIVITY_COUNTS_MAX_ENTRIES * 2).forEach(function (e) {
    if (!Array.isArray(e)) return;
    const b0 = Number(e[0]);
    if (!isFinite(b0) || Math.floor(b0) !== b0) return;
    const b = b0 + skew;
    if (b < lo || b > hi) return;
    const c = num(e[1]), k = num(e[2]);
    if (!c && !k) return;
    const cur = by[b] || [b, 0, 0];
    cur[1] = Math.min(ACTIVITY_COUNTS_MAX_PER_BLOCK, cur[1] + c);
    cur[2] = Math.min(ACTIVITY_COUNTS_MAX_PER_BLOCK, cur[2] + k);
    by[b] = cur;
  });
  return Object.keys(by).map(function (b) { return by[b]; })
    .sort(function (x, y) { return x[0] - y[0]; }).slice(-ACTIVITY_COUNTS_MAX_ENTRIES);
}
/** PURE (Node-pinned) — counts as one plain-text cell: "48c12k40 49c0k7"
 *  (block, clicks, keys). Letters between the numbers, so Sheets can never
 *  read the cell as a number, a date or a time (g144 / g10). */
function activityCountsEncode_(entries) {
  return (entries || []).filter(function (e) { return Array.isArray(e) && (e[1] > 0 || e[2] > 0); })
    .map(function (e) { return Math.floor(e[0]) + 'c' + Math.floor(e[1] || 0) + 'k' + Math.floor(e[2] || 0); }).join(' ');
}
/** PURE (Node-pinned) — the inverse: [[block, clicks, keys]]; a token that is
 *  not "NcNkN" is skipped, never guessed. */
function activityCountsDecode_(str) {
  const out = [];
  String(str || '').split(/\s+/).forEach(function (t) {
    const m = /^(\d+)c(\d+)k(\d+)$/.exec(t);
    if (m) out.push([Number(m[1]), Number(m[2]), Number(m[3])]);
  });
  return out;
}
/** PURE (Node-pinned) — first index in an ASCENDING number list at or past
 *  `x` (the list's length when none is). */
function activityLowerBound_(list, x) {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid] < x) lo = mid + 1; else hi = mid; }
  return lo;
}
/** PURE (Node-pinned) — a day of pings as the Day Edit chart reads it.
 *  `mins` are minutes of the day in the REP's timezone (any order, 0..1439).
 *  Returns { pings, first, last, blocks } — `blocks` one count per
 *  ACTIVITY_BLOCK_MIN-minute block; first/last 'HH:mm' or '' with no pings.
 *  F27 (cycle 26): a block's counts are kept only BESIDE A PING — a ping in
 *  that block or the one either side — and a block's total is capped here,
 *  over every row. The server takes counts for any block of the last six
 *  hours (a laptop asleep sends late) and capped only each SEND, so a rep back
 *  from two hours away could send counts for the whole gap, as often as they
 *  liked, and the manager saw steady activity across it. A ping cannot be
 *  back-dated (its time is the server's), and a window that counts a gesture
 *  has pinged within the ten minutes before it — so real counts always have
 *  one beside them. `edgeMins` are pings just outside the day (a negative
 *  minute, or 1440+), which vouch for its first and last block. `kept` is the
 *  counts that passed, by block; `ignored` how many blocks' worth did not. */
function activityDayView_(mins, blockMin, counts, edgeMins) {
  const size = blockMin > 0 ? blockMin : ACTIVITY_BLOCK_MIN;
  const n = Math.ceil(1440 / size);
  const blocks = new Array(n).fill(0);
  const ok = (mins || []).filter(function (m) { return typeof m === 'number' && m >= 0 && m < 1440; })
    .map(function (m) { return Math.floor(m); }).sort(function (a, b) { return a - b; });
  ok.forEach(function (m) { blocks[Math.floor(m / size)]++; });
  const hhmm = function (m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  // AC1: `counts` are [[minute of the rep's day, clicks, keys]] — each block's
  // level is its clicks + keystrokes. A day with none (before AC1, or a
  // window whose counts never arrived) has hasCounts false and is drawn
  // on/off from the pings, as it always was — never as a level of zero.
  const level = new Array(n).fill(0);
  const near = {};
  ok.forEach(function (m) { near[Math.floor(m / size)] = true; });
  (edgeMins || []).forEach(function (m) { if (typeof m === 'number' && isFinite(m)) near[Math.floor(m / size)] = true; });
  const cBy = new Array(n).fill(0), kBy = new Array(n).fill(0), unbacked = {};
  (counts || []).forEach(function (e) {
    const m = Array.isArray(e) ? Number(e[0]) : NaN;
    if (!(m >= 0 && m < 1440)) return;
    const c = Math.max(0, Math.floor(Number(e[1]) || 0)), k = Math.max(0, Math.floor(Number(e[2]) || 0));
    if (!c && !k) return;
    const b = Math.floor(m / size);
    if (!near[b - 1] && !near[b] && !near[b + 1]) { unbacked[b] = true; return; }
    cBy[b] += c; kBy[b] += k;
  });
  let clicks = 0, keys = 0, hasCounts = false;
  const kept = [];
  for (let b = 0; b < n; b++) {
    const c = Math.min(ACTIVITY_COUNTS_MAX_PER_BLOCK, cBy[b]), k = Math.min(ACTIVITY_COUNTS_MAX_PER_BLOCK, kBy[b]);
    if (!c && !k) continue;
    hasCounts = true;
    level[b] = c + k; clicks += c; keys += k;
    kept.push([b * size, c, k]);
  }
  const active = blocks.filter(function (b, i) { return b > 0 || level[i] > 0; }).length;
  return { pings: ok.length, first: ok.length ? hhmm(ok[0]) : '', last: ok.length ? hhmm(ok[ok.length - 1]) : '', blocks: blocks,
    hasCounts: hasCounts, level: level, clicks: clicks, keys: keys, activeMin: active * size,
    kept: kept, ignored: Object.keys(unbacked).length };
}
// ── Batch G (operator 2026-11-02 — "condense, archive condensed, then
// delete"): the ActivityLog's raw pings are condensed, each night, into ONE
// ActivitySummary row per rep per FINISHED day (the rep's own day, as Day Edit
// draws it), kept indefinitely; a raw ping is purged only once its day has a
// summary row and it is older than ACTIVITY_LOG_DAYS.

/** PURE (Node-pinned) — a day's block counts as one compact string: one
 *  base-36 digit per block, capped at 35 ('z'). */
function activityBlocksEncode_(blocks) {
  return (blocks || []).map(function (n) {
    return Math.max(0, Math.min(35, Math.floor(Number(n) || 0))).toString(36);
  }).join('');
}
/** PURE (Node-pinned) — the inverse: `n` counts, 0 for a missing or bad digit. */
function activityBlocksDecode_(str, n) {
  const out = new Array(n).fill(0);
  const s = String(str || '');
  for (let i = 0; i < n && i < s.length; i++) {
    const v = parseInt(s.charAt(i), 36);
    out[i] = isFinite(v) ? v : 0;
  }
  return out;
}
/** PURE (Node-pinned) — the summary rows a set of raw pings owes.
 *  rows: [[empId, ms]] (any order); tzOf(empId) → tz; localOf(ms, tz) →
 *  {date: 'YYYY-MM-DD', min}; todayOf(tz) → 'YYYY-MM-DD'; existing:
 *  {'date|empId': true} already summarised. Only a FINISHED day (before the
 *  rep's today) is condensed — a day still being worked would be cut short —
 *  and a day already summarised is never summarised twice. F30 (cycle 26):
 *  the caller's `todayOf` is the day ACTIVITY_COUNTS_MAX_AGE_MS ago, so a day
 *  is condensed only once no count for it can still arrive (the server takes
 *  a block up to that old; counts landing after the 2 am condense were decoded
 *  and then skipped for ever, the reader preferring the summary). F27: the
 *  summary keeps only the counts beside a ping, capped (activityDayView_) —
 *  a ping in a neighbouring day's first or last block vouches across midnight.
 *  Returns
 *  {summaries: [{date, empId, tz, pings, first, last, activeMin, blocks}],
 *  finished: {'date|empId': true}} — every finished day seen. */
function activityCondense_(rows, tzOf, localOf, todayOf, existing, blockMin) {
  const size = blockMin > 0 ? blockMin : ACTIVITY_BLOCK_MIN;
  const bms = ACTIVITY_BLOCK_MIN * 60000;
  const days = {}, today = {}, edges = {};
  const shift = function (date, n) {
    const p = String(date).split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10);
  };
  const localIn = function (id, ms) {
    const tz = tzOf(id);
    if (today[tz] == null) today[tz] = todayOf(tz);
    const l = localOf(ms, tz);
    return l && l.date ? { tz: tz, date: l.date, min: l.min, finished: l.date < today[tz] } : null;
  };
  const dayOf = function (id, ms) {
    const l = localIn(id, ms);
    if (!l || !l.finished) return null;
    const k = l.date + '|' + id;
    return { d: (days[k] = days[k] || { date: l.date, empId: id, tz: l.tz, mins: [], counts: [] }), min: l.min };
  };
  const edge = function (date, id, min) { const k = date + '|' + id; (edges[k] = edges[k] || []).push(min); };
  (rows || []).forEach(function (r) {
    const id = String((r && r[0]) || '').trim();
    const ms = Number(r && r[1]);
    if (!id || !(ms > 0)) return;
    // AC1: a row's counts belong to the day of each BLOCK they name — a send
    // just after midnight can carry the evening's last block — and a
    // counts-only row ('counts') is never a ping.
    activityCountsDecode_(r[2]).forEach(function (e) {
      const at = dayOf(id, e[0] * bms);
      if (at) at.d.counts.push([at.min, e[1], e[2]]);
    });
    if (String(r[3] || '') === ACTIVITY_COUNTS_KIND) return;
    // A ping in a day's last block vouches for the next day's first, and the
    // other way round — whether or not its own day is finished yet.
    const pl = localIn(id, ms);
    if (pl) {
      if (pl.min >= 1440 - size) edge(shift(pl.date, 1), id, pl.min - 1440);
      if (pl.min < size) edge(shift(pl.date, -1), id, pl.min + 1440);
    }
    const at = dayOf(id, ms);
    if (at) at.d.mins.push(at.min);
  });
  const summaries = [], finished = {};
  Object.keys(days).sort().forEach(function (k) {
    finished[k] = true;
    if ((existing || {})[k]) return;
    const d = days[k];
    const v = activityDayView_(d.mins, size, d.counts, edges[k]);
    summaries.push({ date: d.date, empId: d.empId, tz: d.tz, pings: v.pings, first: v.first, last: v.last,
      activeMin: v.activeMin, blocks: activityBlocksEncode_(v.blocks), counts: activityDayCountsEncode_(v.kept, size) });
  });
  return { summaries: summaries, finished: finished };
}
/** PURE (Node-pinned) — a day's counts by BLOCK OF THE DAY ("48c12k40"),
 *  the ActivitySummary Counts cell; minutes in one block are summed. */
function activityDayCountsEncode_(counts, blockMin) {
  const size = blockMin > 0 ? blockMin : ACTIVITY_BLOCK_MIN;
  const by = {};
  (counts || []).forEach(function (e) {
    const m = Number(e && e[0]);
    if (!(m >= 0 && m < 1440)) return;
    const b = Math.floor(m / size);
    const cur = by[b] || [b, 0, 0];
    cur[1] += Math.max(0, Math.floor(Number(e[1]) || 0)); cur[2] += Math.max(0, Math.floor(Number(e[2]) || 0));
    by[b] = cur;
  });
  return activityCountsEncode_(Object.keys(by).map(function (b) { return by[b]; }).sort(function (x, y) { return x[0] - y[0]; }));
}
/** PURE (Node-pinned) — the inverse, as activityDayView_'s `counts`: each
 *  block's start minute. */
function activityDayCountsDecode_(str, blockMin) {
  const size = blockMin > 0 ? blockMin : ACTIVITY_BLOCK_MIN;
  return activityCountsDecode_(str).filter(function (e) { return e[0] * size < 1440; })
    .map(function (e) { return [e[0] * size, e[1], e[2]]; });
}
/** PURE (Node-pinned) — which raw rows (0-based data indexes) the purge may
 *  delete: older than `cutoffMs` AND their day summarised. A ping whose day
 *  has no summary row is NEVER deleted, so nothing goes before it is kept.
 *  F30 (cycle 26): a COUNTS-ONLY row is not a ping, so the condense files it
 *  under the day of each BLOCK it names, never its own — a flush just after
 *  midnight, on a day the rep never pinged, had no summary key for its own
 *  date and was never purged. It goes once every day its blocks name is
 *  summarised. */
function activityPurgeIndexes_(rows, cutoffMs, summarised, tzOf, localOf, budget) {
  const out = [];
  const bms = ACTIVITY_BLOCK_MIN * 60000;
  for (let i = 0; i < (rows || []).length && out.length < budget; i++) {
    const id = String((rows[i] && rows[i][0]) || '').trim();
    const ms = Number(rows[i] && rows[i][1]);
    if (!id || !(ms > 0) || !(ms < cutoffMs)) continue;
    const tz = tzOf(id);
    const blocks = String(rows[i][3] || '') === ACTIVITY_COUNTS_KIND ? activityCountsDecode_(rows[i][2]) : [];
    if (blocks.length) {
      const all = blocks.every(function (e) { const bl = localOf(e[0] * bms, tz); return !!(bl && summarised[bl.date + '|' + id]); });
      if (all) out.push(i);
      continue;
    }
    const l = localOf(ms, tz);
    if (l && summarised[l.date + '|' + id]) out.push(i);
  }
  return out;
}
function getOrCreateActivitySummarySheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(ACTIVITY_SUMMARY_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(ACTIVITY_SUMMARY_TAB);
    sheet.appendRow(sheetSafeRow_(ACTIVITY_SUMMARY_HEADERS));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/** AC1: a tab written before a column was added gains its header — blank
 *  cells only, never a rename; best-effort (a header is cosmetic). */
function activityHealHeader_(sheet, headers) {
  try {
    if (!sheet || typeof sheet.getRange !== 'function') return;
    const have = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    const missing = headers.some(function (h, i) { return i > 0 && !String(have[i] || '').trim(); });
    if (!missing) return;
    sheet.getRange(1, 1, 1, headers.length).setValues(sheetSafeRows_([headers.map(function (h, i) {
      return String(have[i] || '').trim() || h;
    })]));
  } catch (e) { console.warn('activityHealHeader_ failed: ' + e.message); }
}
/** The summary keys on file: {'date|empId': row number}. Plain-text cells, so
 *  a date reads back as the string it was written as (g144). */
function activitySummaryKeys_(sheet) {
  const out = {};
  const last = sheet ? sheet.getLastRow() : 0;
  if (last < 2) return out;
  sheet.getRange(2, 1, last - 1, 2).getValues().forEach(function (r, i) {
    const d = String(r[0] || '').trim(), id = String(r[1] || '').trim();
    if (d && id) out[d + '|' + id] = i + 2;
  });
  return out;
}
/** The nightly step, run by purgeOldDiagnostics under its lock: condense
 *  every finished day not yet summarised, THEN purge raw pings past the
 *  window whose day is summarised — on ActivityLog's own budget, so it never
 *  starves the other tabs (or they it). A failed condense purges nothing. */
function activityLogCondenseAndPurge_(ss, nowMs) {
  const out = { condensed: 0, removed: 0, hitCap: false };
  const raw = ss.getSheetByName(ACTIVITY_LOG_TAB);
  const last = raw ? raw.getLastRow() : 0;
  if (last < 2) return out;
  activityHealHeader_(raw, ACTIVITY_LOG_HEADERS);   // AC1: a tab made before it gains Counts / Kind
  const rows = raw.getRange(2, 2, last - 1, 4).getValues();   // id, ms, counts, kind
  const roster = getEmployeeRosterRows_();
  const tzById = {};
  for (let i = 1; i < roster.length; i++) {
    const id = String(roster[i][EMP.ID] || '').trim();
    if (id) tzById[id] = String(roster[i][EMP.TIMEZONE] || '').trim() || CONFIG.TIMEZONE;
  }
  const tzOf = function (id) { return tzById[id] || CONFIG.TIMEZONE; };
  const localOf = function (ms, tz) {
    const s = Utilities.formatDate(new Date(ms), tz, 'yyyy-MM-dd HH:mm');
    return { date: s.slice(0, 10), min: parseInt(s.slice(11, 13), 10) * 60 + parseInt(s.slice(14, 16), 10) };
  };
  // F30: "today" for the condense is the day it was ACTIVITY_COUNTS_MAX_AGE_MS
  // ago — a day is finished once nothing more can arrive for it.
  const todayOf = function (tz) { return Utilities.formatDate(new Date(nowMs - ACTIVITY_COUNTS_MAX_AGE_MS), tz, 'yyyy-MM-dd'); };
  const sumSheet = getOrCreateActivitySummarySheet_();
  activityHealHeader_(sumSheet, ACTIVITY_SUMMARY_HEADERS);
  const existing = activitySummaryKeys_(sumSheet);
  const c = activityCondense_(rows, tzOf, localOf, todayOf, existing, ACTIVITY_BLOCK_MIN);
  if (c.summaries.length) {
    const stamp = fmtDate_(new Date(nowMs)) + ' ' + fmtTime_(new Date(nowMs));
    const newRows = c.summaries.map(function (s) {
      return [s.date, s.empId, s.tz, s.pings, s.first, s.last, s.activeMin, s.blocks, stamp, s.counts || ''];
    });
    appendRowsTextSafe_(sumSheet, newRows, ACTIVITY_SUMMARY_TEXT_IDX);
    out.condensed = c.summaries.length;
  }
  const summarised = Object.assign({}, existing, c.finished);
  const idx = activityPurgeIndexes_(rows, nowMs - ACTIVITY_LOG_DAYS * 86400000, summarised, tzOf, localOf, ACTIVITY_LOG_PURGE_MAX_PER_RUN);
  if (idx.length) {
    const rowsNo = idx.map(function (i) { return i + 2; });
    if (rowsNo.length >= raw.getMaxRows() - 1) raw.insertRowAfter(raw.getMaxRows());   // never "every non-frozen row" (diagPurgeTab_'s guard)
    contiguousRowRunsDesc_(rowsNo).forEach(function (r) { raw.deleteRows(r.start, r.count); });
  }
  out.removed = idx.length;
  out.hitCap = idx.length >= ACTIVITY_LOG_PURGE_MAX_PER_RUN;
  return out;
}
/** One DAY of app activity for each of `targets` ([{id, tz}]) — each on the
 *  day of THEIR timezone — read once for all of them: the day's SUMMARY rows
 *  (one span read; a finished day is complete by construction, Batch G), and
 *  for the rest ONE slice of the raw log, found by a binary search on the
 *  time column. The slice runs ACTIVITY_COUNTS_MAX_AGE_MS past the last day's
 *  end, because a block's counts are sent after it (AC1); pings are read only
 *  inside each rep's day. Returns {views: {id: view}, keptFrom}. */
function activityDaysFor_(ss, targets, date, keptTz) {
  const views = {}, base = { keptFrom: '' };
  const days = (targets || []).map(function (t) {
    return { id: t.id, tz: t.tz,
      startMs: Utilities.parseDate(date + ' 00:00:00', t.tz, 'yyyy-MM-dd HH:mm:ss').getTime(),
      endMs: Utilities.parseDate(isoFromUtc_(new Date(Date.parse(date + 'T12:00:00Z') + 86400000)) + ' 00:00:00', t.tz, 'yyyy-MM-dd HH:mm:ss').getTime() };
  });
  const sum = ss.getSheetByName(ACTIVITY_SUMMARY_TAB);
  const sumKeys = activitySummaryKeys_(sum);
  Object.keys(sumKeys).forEach(function (k) { const d = k.slice(0, 10); if (!base.keptFrom || d < base.keptFrom) base.keptFrom = d; });
  const fromSum = days.filter(function (d) { return sumKeys[String(date) + '|' + d.id]; });
  if (fromSum.length) {
    const nums = fromSum.map(function (d) { return sumKeys[String(date) + '|' + d.id]; });
    const r0 = Math.min.apply(null, nums), r1 = Math.max.apply(null, nums);
    const span = sum.getRange(r0, 1, r1 - r0 + 1, ACTIVITY_SUMMARY_HEADERS.length).getValues();
    fromSum.forEach(function (d, i) {
      const r = span[nums[i] - r0];
      // F27: the row's own block map says where the pings were, so a summary
      // condensed before the rule existed is held to it too; its first and
      // last block are taken on trust (the neighbouring day is not read here).
      const blk = activityBlocksDecode_(r[7], Math.ceil(1440 / ACTIVITY_BLOCK_MIN));
      const at = [];
      blk.forEach(function (c, b) { if (c > 0) at.push(b * ACTIVITY_BLOCK_MIN); });
      const v = activityDayView_(at, ACTIVITY_BLOCK_MIN, activityDayCountsDecode_(r[9], ACTIVITY_BLOCK_MIN), [-1, 1440]);
      views[d.id] = Object.assign(v, { pings: Number(r[3]) || 0, first: String(r[4] || ''), last: String(r[5] || ''),
        blocks: blk, fromSummary: true });
      if (Number(r[6]) > v.activeMin) views[d.id].activeMin = Number(r[6]);
    });
  }
  const rest = days.filter(function (d) { return !views[d.id]; });
  if (!rest.length) return { views: views, keptFrom: base.keptFrom };
  const sheet = ss.getSheetByName(ACTIVITY_LOG_TAB);
  const last = sheet ? sheet.getLastRow() : 0;
  const empty = function (noLog) { rest.forEach(function (d) { views[d.id] = Object.assign(activityDayView_([], ACTIVITY_BLOCK_MIN), noLog ? { noLog: true } : {}); }); };
  if (last < 2) { empty(!base.keptFrom); return { views: views, keptFrom: base.keptFrom }; }
  const msCol = sheet.getRange(2, 3, last - 1, 1).getValues().map(function (r) { return Number(r[0]) || 0; });
  if (msCol[0] > 0) {
    const rawFrom = Utilities.formatDate(new Date(msCol[0]), keptTz || rest[0].tz, 'yyyy-MM-dd');
    if (!base.keptFrom || rawFrom < base.keptFrom) base.keptFrom = rawFrom;
  }
  const minStart = Math.min.apply(null, rest.map(function (d) { return d.startMs; }));
  const maxEnd = Math.max.apply(null, rest.map(function (d) { return d.endMs; }));
  const bms = ACTIVITY_BLOCK_MIN * 60000;
  // F27: one block before the first day too — a ping there vouches for the day's first block.
  const lo = activityLowerBound_(msCol, minStart - bms), hi = activityLowerBound_(msCol, maxEnd + ACTIVITY_COUNTS_MAX_AGE_MS);
  const want = {};
  rest.forEach(function (d) { want[d.id] = { d: d, mins: [], counts: [], edges: [] }; });
  const minOf = function (ms, tz) {
    const t = Utilities.formatDate(new Date(ms), tz, 'HH:mm').split(':');
    return parseInt(t[0], 10) * 60 + parseInt(t[1], 10);
  };
  if (hi > lo) {
    const cells = sheet.getRange(2 + lo, 2, hi - lo, 4).getValues();   // id, ms, counts, kind
    for (let i = 0; i < cells.length; i++) {
      const w = want[String(cells[i][0]).trim()];
      if (!w) continue;
      const ms = msCol[lo + i];
      activityCountsDecode_(cells[i][2]).forEach(function (e) {
        const bm = e[0] * bms;
        if (bm >= w.d.startMs && bm < w.d.endMs) w.counts.push([minOf(bm, w.d.tz), e[1], e[2]]);
      });
      if (String(cells[i][3] || '') === ACTIVITY_COUNTS_KIND) continue;
      if (ms >= w.d.startMs && ms < w.d.endMs) w.mins.push(minOf(ms, w.d.tz));
      else if (ms >= w.d.startMs - bms && ms < w.d.startMs) w.edges.push(-1);
      else if (ms >= w.d.endMs && ms < w.d.endMs + bms) w.edges.push(1440);
    }
  }
  rest.forEach(function (d) { views[d.id] = activityDayView_(want[d.id].mins, ACTIVITY_BLOCK_MIN, want[d.id].counts, want[d.id].edges); });
  return { views: views, keptFrom: base.keptFrom };
}
/** Manager-gated, read-only — one rep's app activity on one day of THEIR
 *  timezone, for Day Edit. `{date, timezone, pings, first, last, blocks,
 *  level, hasCounts, clicks, keys, activeMin, blockMin, gapMin}` or `{error}`;
 *  a day with no tab yet is zero pings, said as such (`noLog`). */
function managerGetDayActivity(empId, date) {
  try {
    const caller = getEmployeeInfo_();
    if (!caller || !caller.isManager) return { error: 'Manager access required.' };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { error: 'Invalid date format.' };
    const target = lookupEmployeeById_(String(empId || '').trim());
    if (!target) return { error: 'Employee not found.' };
    const tz = empTz_(target);
    const base = { date: String(date), timezone: tz, blockMin: ACTIVITY_BLOCK_MIN, gapMin: ACTIVITY_PING_GAP_MIN, retentionDays: ACTIVITY_LOG_DAYS };
    const r = activityDaysFor_(getAdpSS_(), [{ id: target.id, tz: tz }], String(date), tz);
    // F30: rows that could not be written on (or around) this day are said.
    const dayStart = Utilities.parseDate(String(date) + ' 00:00:00', tz, 'yyyy-MM-dd HH:mm:ss').getTime();
    return Object.assign(base, r.views[target.id], { keptFrom: r.keptFrom, logFails: activityLogFailsFor_(dayStart, dayStart + 86400000, tz) });
  } catch (err) { return { error: 'Could not read app activity: ' + err.message }; }
}
/** PURE (Node-pinned) — a day view as the team table draws it: 24 hourly
 *  levels (clicks + keystrokes, or — on a day with no counts — the active
 *  10-minute blocks in each hour), with the totals. */
function activityHourly_(v) {
  const size = (v && v.blockMin) || ACTIVITY_BLOCK_MIN, per = Math.max(1, Math.round(60 / size));
  const src = v && v.hasCounts ? (v.level || []) : (v && v.blocks || []).map(function (b, i) { return b > 0 || ((v.level || [])[i] > 0) ? 1 : 0; });
  const hours = new Array(24).fill(0);
  src.forEach(function (n, i) { const h = Math.floor(i / per); if (h < 24) hours[h] += Number(n) || 0; });
  return { hours: hours, hasCounts: !!(v && v.hasCounts), clicks: (v && v.clicks) || 0, keys: (v && v.keys) || 0,
    activeMin: (v && v.activeMin) || 0, pings: (v && v.pings) || 0, first: (v && v.first) || '', last: (v && v.last) || '' };
}
/** Manager-gated, read-only (AC1, operator 2026-11-11) — every rostered rep's
 *  app activity on one day, each on the day of their own timezone, hourly,
 *  for the Team Punches day table. `{date, blockMin, keptFrom, reps: {id:
 *  {hours[24], hasCounts, clicks, keys, activeMin, pings, first, last}}}` or
 *  `{error}`. Use of THIS app only — a call or another tool reads as idle. */
function managerGetTeamActivity(date) {
  try {
    const caller = getEmployeeInfo_();
    if (!caller || !caller.isManager) return { error: 'Manager access required.' };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { error: 'Invalid date format.' };
    const roster = getEmployeeRosterRows_();
    const targets = [];
    for (let i = 1; i < roster.length; i++) {
      if (!empRosterEmail_(roster[i])) continue;   // INV-183: the one inclusion predicate
      const id = String(roster[i][EMP.ID] || '').trim();
      if (id) targets.push({ id: id, tz: safeTimezone_(String(roster[i][EMP.TIMEZONE] || '').trim()) });
    }
    const out = { date: String(date), blockMin: ACTIVITY_BLOCK_MIN, keptFrom: '', reps: {} };
    if (!targets.length) return out;
    const r = activityDaysFor_(getAdpSS_(), targets, String(date), empTz_(caller));
    out.keptFrom = r.keptFrom;
    const dayStart = Utilities.parseDate(String(date) + ' 00:00:00', empTz_(caller), 'yyyy-MM-dd HH:mm:ss').getTime();
    out.logFails = activityLogFailsFor_(dayStart, dayStart + 86400000, empTz_(caller));   // F30
    targets.forEach(function (t) { out.reps[t.id] = activityHourly_(r.views[t.id]); });
    // F37 (Cycle 28): a deployment with no activity log yet has no kept-from
    // day to compare with, and activityHourly_ drops the day view's `noLog` —
    // so the page read "nobody was active" where nothing had been recorded.
    if (targets.some(function (t) { return !!(r.views[t.id] && r.views[t.id].noLog); })) out.noLog = true;
    return out;
  } catch (err) { return { error: 'Could not read app activity: ' + err.message }; }
}
/** Best-effort: { empId: true } for every id with a live presence stamp. ONE
 *  getAll over the roster's keys; any failure returns {} — no flags, never a
 *  thrown error into the teammate view (a missing chip is the safe failure). */
function presenceMap_(empIds) {
  const out = {};
  try {
    const keys = (empIds || []).map(id => PRESENCE_CACHE_PREFIX + id);
    if (!keys.length) return out;
    const hits = CacheService.getScriptCache().getAll(keys) || {};
    Object.keys(hits).forEach(k => {
      if (hits[k]) out[k.slice(PRESENCE_CACHE_PREFIX.length)] = true;
    });
  } catch (e) { /* best-effort — no flags */ }
  return out;
}
/** 22post C-3 — { empId: lastSeenMs } for every id with a stamp; 0 when the
 *  stamp carries no time (a pre-C-3 '1'). Manager view only — the peer view
 *  never ships a presence time (INV-24). Best-effort, like presenceMap_. */
function presenceTimes_(empIds) {
  const out = {};
  try {
    const keys = (empIds || []).map(id => PRESENCE_CACHE_PREFIX + id);
    if (!keys.length) return out;
    const hits = CacheService.getScriptCache().getAll(keys) || {};
    Object.keys(hits).forEach(k => {
      if (!hits[k]) return;
      const n = Number(hits[k]);
      out[k.slice(PRESENCE_CACHE_PREFIX.length)] = (isFinite(n) && n > 1e12) ? n : 0;
    });
  } catch (e) { /* best-effort — no stamps */ }
  return out;
}
/** 25post B8 — { empId: lastActivityMs } from the six-hour stamp, or NULL when
 *  the read failed. F29 (cycle 26): a failed read used to be `{}` — "no
 *  stamps" — and the idle rule then measured EVERY clocked-in rep from their
 *  last punch: at 3 pm the dashboard said the whole team had been idle since
 *  lunch. "Could not read" is not "nobody was active" (g128); null skips the
 *  rule, and the view says the check could not run. A rep with no stamp in a
 *  read that WORKED is still measured from the last punch, as documented. */
function presenceLastTimes_(empIds) {
  const out = {};
  try {
    const keys = (empIds || []).map(id => PRESENCE_LAST_PREFIX + id);
    if (!keys.length) return out;
    const hits = CacheService.getScriptCache().getAll(keys);
    if (!hits || typeof hits !== 'object') return null;
    Object.keys(hits).forEach(k => {
      const n = Number(hits[k]);
      if (isFinite(n) && n > 1e12) out[k.slice(PRESENCE_LAST_PREFIX.length)] = n;
    });
  } catch (e) { return null; }
  return out;
}
/** PURE (25post B8, operator 2026-10-16) — how long a clocked-in rep has gone
 *  with no app activity and no punch, in minutes, with their scheduled breaks
 *  taken out: the minutes of [lastActivity, now] that fall inside a break do
 *  not count, and a rep inside a scheduled break right now is not idle (0).
 *  Every time is minutes of the day in the REP's timezone. */
function repIdleMinutes_(nowMin, lastActivityMin, breaks) {
  if (!(nowMin >= 0) || !(lastActivityMin >= 0) || lastActivityMin >= nowMin) return 0;
  let idle = nowMin - lastActivityMin;
  for (let i = 0; i < (breaks || []).length; i++) {
    const b = breaks[i];
    const bs = Number(b.startMin), be = Number(b.startMin) + Number(b.lenMin);
    if (!(be > bs)) continue;
    if (nowMin >= bs && nowMin < be) return 0;
    const overlap = Math.min(be, nowMin) - Math.max(bs, lastActivityMin);
    if (overlap > 0) idle -= overlap;
  }
  return Math.max(0, idle);
}
/** 25post B8 — the idle minutes for one live-status rep, or null: only a rep
 *  CLOCKED IN by punch is measured (activity-in and lunch never), from the
 *  later of the last punch and the last gesture TODAY, in the rep's timezone,
 *  scheduled breaks excluded, at IDLE_ALERT_MIN. Best-effort: a rep it cannot
 *  measure is never flagged. */
function liveIdleMin_(e, status, last, now, lastSeenMs) {
  if (status !== 'clocked_in' || !last) return null;
  try {
    const hmToMin = function (hm) { const p = String(hm || '').split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
    const nowMin = hmToMin(Utilities.formatDate(now, e.timezone, 'HH:mm'));
    let actMin = hmToMin(last.time);
    if (lastSeenMs && Utilities.formatDate(new Date(lastSeenMs), e.timezone, 'yyyy-MM-dd') === e.todayStr)
      actMin = Math.max(actMin, hmToMin(Utilities.formatDate(new Date(lastSeenMs), e.timezone, 'HH:mm')));
    const sched = empShiftSchedule_({ id: e.id, scheduleRaw: e.scheduleRaw }, e.timezone);
    const m = repIdleMinutes_(nowMin, actMin, sched && sched.breaks);
    return m >= IDLE_ALERT_MIN ? m : null;
  } catch (err) { return null; }
}
/** 22post C-3 — the Philippines team, by the one roster field that still
 *  separates the teams: PAY_CYCLE biweekly (India is monthly; every roster tz
 *  is America/Chicago since the 2026-08-28 all-CST policy, so tz cannot). */
function empIsPhTeam_(row) {
  return String((row && row[EMP.PAY_CYCLE]) || '').trim().toLowerCase() === 'biweekly';
}
/** 26post R1 (operator 2026-12-01) — the India team, by the same roster field:
 *  everyone who is NOT on the Philippines team's biweekly cycle. The operator
 *  chose this key over the Company column knowing it also takes in anyone else
 *  on a monthly cycle. */
function empIsIndiaTeam_(row) {
  return !empIsPhTeam_(row);
}
/** 26post R1 — are this person's CLOCK nudges off? The India team punches in
 *  ADP, not here, so the in-app clock-in / clock-out reminders and the
 *  missed-punch emails are noise to them until the `indiaClockReminders`
 *  toggle is turned on. The pay-week reminder is not a clock nudge and is
 *  untouched (it tells them to check ADP). */
function empClockNudgesOff_(row) {
  return empIsIndiaTeam_(row) && !getFlag_('indiaClockReminders');
}
/** The same rule for a caller that holds the pay cycle, not the roster row
 *  (getEmployeeState ships it to the page, which carries no copy of the rule). */
function clockNudgesOffForCycle_(payCycle) {
  const row = [];
  row[EMP.PAY_CYCLE] = payCycle;
  return empClockNudgesOff_(row);
}
/** PURE (Node-pinned) — 22post C-3 (operator 2026-09-27): what a live view
 *  shows for a rep given their punch status and app activity.
 *  - Non-Philippines, active in the app, NOT clocked in → shown IN
 *    (activityIn: true — the manager view labels it; the punch record is
 *    untouched, activity never writes or implies a punch).
 *  - Philippines, active, not clocked in → stays "not in" with the amber
 *    "active · not clocked in" flag (activeNotIn).
 *  - Clocked out and still active → the flag, for everyone (unchanged).
 *  - Self is never re-labelled or flagged: a rep must never read "In" about a
 *    day they have not clocked into. */
function presenceDisplay_(status, present, isPh, isSelf) {
  if (!isSelf && present && status === 'not_in' && !isPh) {
    return { status: 'clocked_in', activityIn: true, activeNotIn: false };
  }
  return { status: status, activityIn: false, activeNotIn: teammateActiveNotIn_(isSelf, present, status) };
}
/** PURE (Node-pinned): the one rule behind the chip. Self is never flagged (a
 *  rep already knows they are using the app); a present rep is flagged only
 *  when the punch state says they are NOT working — not clocked in yet, or
 *  already clocked out. On lunch / clocked in are working states. */
function teammateActiveNotIn_(isSelf, present, status) {
  if (isSelf || !present) return false;
  return status === 'not_in' || status === 'clocked_out';
}
/** Lightweight teammate-status view for the Clock page.
 *  Returns name + status + the activeNotIn boolean only — no email, no
 *  internal IDs, no last-punch detail, no presence timestamp (INV-24). */
function getTeammateStatus() {
  try {
    // C8 (cycle 10): authenticate BEFORE evaluating the feature flag — the
    // old order let an unregistered/anonymous caller distinguish the flag's
    // on/off state by which response shape came back (a trivial config-state
    // disclosure, and the only pre-auth server-derived state in the API).
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Employee not found.' };
    if (!getFlag_('showTeammateStatus')) return { enabled: false, teammates: [] };

    const rows = getEmployeeRosterRows_();
    const employees = [];
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;   // F3: one predicate
      const id = String(rows[i][EMP.ID]).trim();
      let tzRaw = rows[i][EMP.TIMEZONE];
      if (tzRaw === null || tzRaw === undefined) tzRaw = '';
      const tz = String(tzRaw).trim() || CONFIG.TIMEZONE;
      employees.push({ id, name: String(rows[i][EMP.NAME]).trim(), tz, isPh: empIsPhTeam_(rows[i]) });
    }

    // Gather today's last punch per employee in their own tz
    const adpRows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
    const todayByEmp = {};
    employees.forEach(e => { todayByEmp[e.id] = { today: fmtDateTz_(new Date(), e.tz), last: null }; });
    for (let i = 2; i < adpRows.length; i++) {
      const id = String(adpRows[i][ADP.EMP_ID]).trim();
      const slot = todayByEmp[id];
      if (!slot) continue;
      if (normalizeDate_(adpRows[i][ADP.DATE]) !== slot.today) continue;
      const time = normalizeTime_(adpRows[i][ADP.TIME]);
      const type = normalizeType_(String(adpRows[i][ADP.COMMENTS]));
      if (!slot.last || time > slot.last.time) slot.last = { time, type };
    }

    // Presence stamps (note 10) — one getAll, best-effort, ids only.
    const present = presenceMap_(employees.map(e => e.id));

    const teammates = employees.map(e => {
      const slot = todayByEmp[e.id];
      const last = slot ? slot.last : null;
      let status = 'not_in';
      if (last) {
        if (last.type === 'ClockIn' || last.type === 'LunchIn') status = 'clocked_in';
        else if (last.type === 'LunchOut') status = 'on_lunch';
        else if (last.type === 'ClockOut') status = 'clocked_out';
      }
      const isSelf = e.id === emp.id;
      // 22post C-3: app activity counts as IN for a non-Philippines teammate
      // (status carries it — the view keeps its four keys, INV-24).
      const disp = presenceDisplay_(status, !!present[e.id], e.isPh, isSelf);
      return {
        name: e.name,
        status: disp.status,
        isSelf,
        // INV-24: the boolean ONLY — the stamp's time never rides the row.
        activeNotIn: disp.activeNotIn,
      };
    });
    // Sort: active first, then on lunch, then idle, then done — and within a
    // status, a flagged (active-but-not-in) rep ahead of the unflagged, so the
    // chip sits where the eye lands.
    const rank = { clocked_in: 0, on_lunch: 1, not_in: 2, clocked_out: 3 };
    teammates.sort((a, b) => rank[a.status] - rank[b.status]
      || (b.activeNotIn ? 1 : 0) - (a.activeNotIn ? 1 : 0)
      || a.name.localeCompare(b.name));
    return { enabled: true, teammates };
  } catch (err) { return { error: err.message }; }
}
/** Returns the list of registered employees (for the manager edit picker). */
function getEmployeesList() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const rows = getEmployeeRosterRows_();
    const employees = [];
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;   // F3: one predicate
      let tzRaw = rows[i][EMP.TIMEZONE];
      if (tzRaw === null || tzRaw === undefined) tzRaw = '';
      const tz = String(tzRaw).trim() || CONFIG.TIMEZONE;
      employees.push({
        id: String(rows[i][EMP.ID]).trim(),
        name: String(rows[i][EMP.NAME]).trim(),
        timezone: tz,
        tzAbbr: tzAbbr_(tz),
      });
    }
    employees.sort((a, b) => a.name.localeCompare(b.name));
    return { employees };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated wrapper around buildTimesheetForEmployee_ for any employee. */
function getEmployeeTimesheetForManager(targetEmpId, startDate, endDate) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const target = lookupEmployeeById_(targetEmpId);
    if (!target) return { error: 'Employee not found.' };
    const ts = buildTimesheetForEmployee_(target, startDate, endDate);
    // 26post P2: Day Edit's Overtime box reads the day's mark. Unreadable is
    // said (overtimeError), and the box then sends nothing, so a save cannot
    // clear a mark it never saw.
    if (!ts.error) {
      try { ts.overtimeMarks = overtimeMarksRead_(target.id, ts.startDate, ts.endDate); }
      catch (e) { ts.overtimeError = 'Overtime marks could not be read: ' + e.message; }
    }
    // FO-26-61 (26post): Day Edit's flag line and R18's lunch suggestion read
    // these, wherever the day was opened from (Team Punches, the close card,
    // Live Status) — the flags by R17's one rule. Best-effort and SAID.
    if (!ts.error && target.payCycle === 'Biweekly') {
      try {
        const sched = empShiftSchedule_({ id: target.id, scheduleRaw: target.scheduleRaw || '' }, empTz_(target));
        const sl = schedLunchBreak_(sched);
        const days = ts.days.map((d) => ({ date: d.date, clockIn: d.clockIn, clockOut: d.clockOut, breaks: d.breaks, hours: d.hoursWorked, inProgress: d.inProgress }));
        const toRows = getOrCreateTimeOffSheet_().getDataRange().getValues();
        const skip = punchFlagSkipDates_(target.id, toRows, ts.startDate, ts.endDate);
        ts.punchFlags = { ph: true, flagRules: PUNCH_FLAG_RULES, schedLunchMin: sl ? Number(sl.startMin) : null,
          byDate: punchFlagsForDays_(days, sched, PUNCH_FLAG_RULES, skip),
          skip: skip };   // FO-26-62: why a day is skipped — Day Edit reads the activity flags from its own activity read
      } catch (e) { ts.punchFlags = { ph: true, error: e.message }; }
    }
    return ts;
  } catch (err) { return { error: err.message }; }
}
/** Parse and validate the Day Edit break list (A4, operator 2026-09-01).
 *
 *  Accepts the NEW `slots.breaks` array `[{out, in}]` and falls back to the
 *  legacy `{LunchOut, LunchIn}` scalars when it is absent, so an older client —
 *  and managerSaveDayRange, which deliberately stays single-pair — keeps
 *  working unchanged.
 *
 *  A pair must be COMPLETE (both stamps) and well-ordered, pairs must not
 *  OVERLAP, and each must fall inside the clock span when one is given. None of
 *  that could happen with four fixed slots; with N rows a manager can now type
 *  a break that starts before it ends, two that overlap, or one outside the
 *  shift — and calcHours_ would faithfully deduct the nonsense, quietly
 *  shortening a paid day. Refusing is the INV-187 direction: a stated error
 *  beats a plausible number.
 *
 *  Returns { breaks } or { error }. */
function managerParseBreakSlots_(slots) {
  const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
  let raw = (slots && Array.isArray(slots.breaks)) ? slots.breaks : null;
  if (!raw) {
    // Legacy single-pair shape, folded into the same list.
    const lo = String((slots && slots.LunchOut) || '').trim();
    const li = String((slots && slots.LunchIn) || '').trim();
    raw = (lo || li) ? [{ out: lo, in: li }] : [];
  }
  if (raw.length > MANAGER_DAY_MAX_BREAKS)
    return { error: `Too many breaks (${raw.length}); at most ${MANAGER_DAY_MAX_BREAKS} per day.` };

  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const o = String((raw[i] && raw[i].out) || '').trim();
    const n = String((raw[i] && raw[i].in) || '').trim();
    const label = 'Break ' + (i + 1);
    if (!o && !n) continue;                                  // a wholly blank row is "no break"
    // A TRAILING leave with no return is an IN-PROGRESS break, not damage: the
    // punch clock creates that state every day at lunch, and a rep who is out
    // right now has exactly this shape. Refusing it made Day Edit unsavable for
    // that rep — a manager could not fix a mistyped clock-in for anyone on
    // lunch (caught by test_managerSaveDay_mixedChanges, which had encoded the
    // pre-A4 behaviour correctly). It writes as a lone LunchOut, which is what
    // the sheet holds while the rep is away; breakPairs_ drops it from the
    // hours (nothing to pair with) and the sheet doctor flags it if it never
    // gets a return. Only the LAST row may be half, and only on the leave side
    // — a return with no leave is not producible by the punch flow, and a half
    // in the middle means the rows below it are mis-entered.
    const isLast = (i === raw.length - 1);
    const trailingOpen = isLast && o && !n;
    if (!trailingOpen && (!o || !n))
      return { error: `${label} needs BOTH a leave and a return time (got ${o || '(blank)'} / ${n || '(blank)'}).` };
    if (!HHMM.test(o) || (n && !HHMM.test(n)))
      return { error: `Invalid time for ${label} (expected HH:mm, 24-hour).` };
    if (n && n <= o)
      return { error: `${label} returns at or before it leaves (${o} → ${n}).` };
    out.push({ out: o, in: n });
  }
  // Overlap check on the SUBMITTED order-independent set: sort a copy by leave
  // time and require each to start at or after the previous one ended.
  const sorted = out.slice().sort((a, b) => a.out.localeCompare(b.out));
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].out < sorted[i - 1].in)
      return { error: `Breaks overlap (${sorted[i - 1].out}–${sorted[i - 1].in} and ${sorted[i].out}–${sorted[i].in}).` };
  }
  // Inside the shift, when the shift is given. Skipped for an overnight span
  // (ClockOut <= ClockIn) — the clock pair wraps midnight there and a plain
  // string compare would reject every legitimate break on such a day.
  const ci = String((slots && slots.ClockIn) || '').trim();
  const co = String((slots && slots.ClockOut) || '').trim();
  if (ci && co && co > ci) {
    for (let i = 0; i < out.length; i++) {
      if (out[i].out < ci || out[i].in > co)
        return { error: `Break ${i + 1} (${out[i].out}–${out[i].in}) falls outside the shift ${ci}–${co}.` };
    }
  }
  return { breaks: out };
}
/** Plan one day's punch reconcile — the DECISION half of managerSaveDay,
 *  extracted so it can be driven directly (A4). Every pairing bug this feature
 *  has had lived in the decision rather than in the sheet writes, and the
 *  writes need a whole spreadsheet to exercise.
 *
 *  `rowsByType` is the day's existing rows grouped by punch type, each
 *  `{rowIndex, time}` in append order. `cleanSlots` carries the validated
 *  HH:mm clock stamps; `cleanBreaks` is the validated `[{out, in}]` list, which
 *  IS the day's break list (zero submitted removes every break row).
 *
 *  Returns `{updates, deletions, additions}` — pure, no sheet access.
 */
/** PURE (Node-pinned) — cycle 26 DQ3: the clock rows a Day Edit save
 *  CONFIRMS as they stand. A confirm is explicit (`confirmed[type] === true`,
 *  sent by the Confirm as is button), and it is refused quietly — nothing is
 *  written — unless all of this holds: the slot is not also sent as inferred;
 *  the day's shown row (the last of its type) carries the Inferred mark; and
 *  the slot still holds that row's HH:mm. A slot whose time changed is an
 *  edit, which clears the mark by its own path. Returns [{rowIndex, type,
 *  time}] — `time` is the stored one, seconds and all. */
function managerConfirmPlan_(rowsByType, cleanSlots, confirmed, inferredIn) {
  const out = [];
  ['ClockIn', 'ClockOut'].forEach(function (type) {
    if (!confirmed || confirmed[type] !== true) return;
    if (inferredIn && inferredIn[type]) return;
    const list = (rowsByType && rowsByType[type]) || [];
    const cur = list[list.length - 1];
    if (!cur || cur.inferred !== true) return;
    const slot = (cleanSlots && cleanSlots[type]) || '';
    if (!slot || String(cur.time || '').substring(0, 5) !== slot) return;
    out.push({ rowIndex: cur.rowIndex, type: type, time: cur.time });
  });
  return out;
}
function managerPlanDay_(rowsByType, cleanSlots, cleanBreaks) {
  const updates = [], deletions = [], additions = [];

  // ── CLOCK punches: one slot each, semantics unchanged from S7 ──
  ['ClockIn', 'ClockOut'].forEach(type => {
    const newTime = cleanSlots[type];
    const list = rowsByType[type] || [];
    if (!newTime) {
      list.forEach(r => deletions.push({ rowIndex: r.rowIndex, type, oldTime: r.time, dup: false }));
      return;
    }
    if (!list.length) { additions.push({ type, time: newTime }); return; }
    // Duplicates collapse to the row the modal displayed (the last).
    list.slice(0, -1).forEach(r =>
      deletions.push({ rowIndex: r.rowIndex, type, oldTime: r.time, dup: true }));
    const cur = list[list.length - 1];
    // No-op compare on HH:mm, NOT HH:mm:ss (cycle-9 M-1): live punches store
    // real seconds while the modal can only express HH:mm, so an equal HH:mm
    // IS unchanged — a full-string compare rewrote every untouched punch.
    if (cur.time.substring(0, 5) !== newTime)
      updates.push({ rowIndex: cur.rowIndex, type, oldTime: cur.time, time: newTime });
  });

  // ── BREAKS: the submitted list IS the day (A4) ──
  // Existing break rows are paired positionally using the SAME shift-timeline
  // ordering breakPairs_ applies (breakSortKey_), so a manager's edit lands on
  // the row it was displayed against. Extra rows beyond the submitted list are
  // deleted; missing ones are added; a pair whose HH:mm is unchanged is a
  // genuine no-op and writes nothing.
  const anchorMins = timeToMins_((cleanSlots.ClockIn || '') + ':00');
  const orderRows = (type) => (rowsByType[type] || []).slice()
    .map(r => ({ ...r, key: breakSortKey_(r.time, anchorMins) }))
    .filter(r => r.key !== null)
    .sort((a, b) => a.key - b.key);
  const curOuts = orderRows('LunchOut'), curIns = orderRows('LunchIn');
  // Each HALF is matched independently at its own index, so the two sides need
  // not be balanced. That is what lets an OPEN break (a leave with no return —
  // the rep is out right now) round-trip: the submitted blank REMOVES the
  // return row instead of writing an empty time into it, and an existing lone
  // leave is left alone rather than deleted and re-added, which would have
  // written a spurious PunchDelete+PunchAdd pair for an untouched punch. A
  // stray half the submitted list does not cover is removed the same way.
  const n = Math.max(curOuts.length, curIns.length, cleanBreaks.length);
  for (let i = 0; i < n; i++) {
    const want = cleanBreaks[i] || null;
    const haveOut = curOuts[i] || null;
    const haveIn  = curIns[i]  || null;
    [['LunchOut', want ? want.out : '', haveOut],
     ['LunchIn',  want ? want.in  : '', haveIn]].forEach(([type, time, have]) => {
      if (!time) {
        if (have) deletions.push({ rowIndex: have.rowIndex, type, oldTime: have.time, dup: false });
        return;
      }
      if (!have) { additions.push({ type, time }); return; }
      if (have.time.substring(0, 5) !== time)
        updates.push({ rowIndex: have.rowIndex, type, oldTime: have.time, time });
    });
  }
  return { updates, deletions, additions };
}
/**
 * Manager commits a "desired state" for one employee's day. `slots` carries
 * the two clock stamps (ClockIn / ClockOut, HH:mm or empty) plus `breaks`:
 * an array of `{out, in}` pairs that IS the day's break list — zero submitted
 * removes every break row, N submitted leaves exactly N pairs. The legacy
 * `{LunchOut, LunchIn}` scalars are still accepted (an older client, and
 * managerSaveDayRange, which stays deliberately single-pair). The server diffs
 * against current state and applies add/edit/delete, one audit row per change.
 */
/** PURE (Node-pinned): the ONE clock-order rule the manager writers apply
 *  after format validation. An equal Clock In / Clock Out is refused — it is
 *  not a shift, and calcHours_ used to pay it as 24 hours — while a reversed
 *  pair is still accepted as the C3 overnight wrap. Returns an error string
 *  or null. Both slots blank, or only one present, is not this rule's call. */
/** TC-05 (cycle 23) — PURE. Whether a REP's adjustment leaves the day with a
 *  plausible shift. Clock In / Clock Out as HH:mm (seconds ignored); '' when
 *  either is missing (nothing to compare yet). calcHours_ wraps Clock Out <
 *  Clock In as an overnight shift ON PURPOSE (g127 — overnight-local reps
 *  exist), so the wrap is allowed; what is refused is an equal pair and a
 *  shift longer than ADJUST_MAX_SHIFT_HOURS, which is what an AM/PM slip makes
 *  (in 08:00, out 05:00 = 21 h). Returns the message, or null. */
function adjustShiftSpanError_(clockIn, clockOut) {
  const ci = String(clockIn || '').trim().substring(0, 5), co = String(clockOut || '').trim().substring(0, 5);
  if (!ci || !co) return null;
  const a = timeToMins_(ci), b = timeToMins_(co);
  if (a === null || b === null) return null;
  if (a === b) return 'Clock In and Clock Out would both be ' + toDisplayTime_(ci) + ' — that is not a shift. Check the times.';
  let span = b - a;
  if (span < 0) span += 1440;
  if (span > ADJUST_MAX_SHIFT_HOURS * 60) {
    return 'Clock In ' + toDisplayTime_(ci) + ' and Clock Out ' + toDisplayTime_(co) + ' would make a ' +
      (Math.round(span / 6) / 10) + '-hour shift — check AM and PM. Nothing was changed.';
  }
  return null;
}
/** TC-05 — the last stamp of a punch type in an adjust index ('' if none). */
function adjustIndexLastTime_(ix, date, type) {
  const l = (ix && ix.all && ix.all[date + '|' + type]) || [];
  return l.length ? l[l.length - 1].time : '';
}
function managerClockOrderError_(cleanSlots) {
  const ci = String((cleanSlots && cleanSlots.ClockIn) || '').trim();
  const co = String((cleanSlots && cleanSlots.ClockOut) || '').trim();
  if (!ci || !co) return null;
  const a = timeToMins_(ci), b = timeToMins_(co);
  if (a === null || b === null) return null;   // format errors are reported before this
  if (a === b) return 'Clock Out must differ from Clock In (' + ci + ') — an equal pair is not a shift.';
  return null;
}
/** F41 (Cycle 28) — PURE (Node-pinned): is the snapshot row a Day Edit
 *  update is about to rewrite one of the day's suggested-lunch rows? */
function managerSugLunchRow_(rowsByType, type, rowIndex) {
  if (type !== 'LunchOut' && type !== 'LunchIn') return false;
  return ((rowsByType && rowsByType[type]) || []).some(r => r.rowIndex === rowIndex && r.sugLunch);
}
/** 26post R18 — PURE (Node-pinned). The suggested lunch a Day Edit save
 *  carries, when the day still qualifies: `{out, in}` ('HH:mm'), or null.
 *  `rowsByType` is the day BEFORE the save; `cleanSlots`/`cleanBreaks` what
 *  the save writes. */
function managerSuggestedLunchOk_(sug, rowsByType, cleanSlots, cleanBreaks, rules) {
  if (!sug || typeof sug !== 'object') return null;
  const hm = (t) => /^\d{2}:\d{2}$/.test(String(t || '')) ? String(t) : '';
  const out = hm(sug.out), back = hm(sug.in);
  if (!out || !back) return null;
  const had = ((rowsByType && rowsByType.LunchOut) || []).length + ((rowsByType && rowsByType.LunchIn) || []).length;
  if (had) return null;
  const inM = timeToMins_(cleanSlots && cleanSlots.ClockIn), outM = timeToMins_(cleanSlots && cleanSlots.ClockOut);
  if (inM == null || outM == null || outM <= inM) return null;
  if (outM - inM < Math.round(Number(rules && rules.noLunchHours) * 60)) return null;
  const len = timeToMins_(back) - timeToMins_(out);
  if (len !== Number(rules && rules.suggestLunchMin)) return null;
  if (timeToMins_(out) <= inM || timeToMins_(back) >= outM) return null;
  const kept = (cleanBreaks || []).some((b) => b && b.out === out && b.in === back);
  return kept ? { out: out, in: back } : null;
}

function managerSaveDay(targetEmpId, date, slots, reason) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (!targetEmpId) return { success: false, error: 'No employee specified.' };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      return { success: false, error: 'Invalid date format.' };

    const targetEmp = lookupEmployeeById_(targetEmpId);
    if (!targetEmp) return { success: false, error: 'Employee not found.' };

    const empTz = empTz_(targetEmp);
    const todayStr = fmtDateTz_(new Date(), empTz);
    const daysBack = daysBetween_(date, todayStr);
    if (daysBack < 0) return { success: false, error: 'Cannot edit future dates.' };
    if (daysBack > CONFIG.ADJUST_WINDOW_DAYS) {
      return { success: false, error:
        `Cannot edit dates more than ${CONFIG.ADJUST_WINDOW_DAYS} days back.` };
    }

    // Validate slot time formats. A4 (operator 2026-09-01): the CLOCK punches
    // are still one slot each, but breaks arrive as a LIST — the modal can now
    // express N pairs, because calcHours_ deducts all of them (INV-176) and
    // collapsing the extras here was the last path that destroyed legal data.
    const cleanSlots = {};
    ['ClockIn', 'ClockOut'].forEach((type) => {
      const raw = String((slots && slots[type]) || '').trim();
      if (raw && !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw))
        cleanSlots[type] = { bad: raw };
      else cleanSlots[type] = raw;
    });
    for (const t of ['ClockIn', 'ClockOut']) {
      if (cleanSlots[t] && cleanSlots[t].bad !== undefined)
        return { success: false, error: `Invalid time for ${t}: "${cleanSlots[t].bad}" (expected HH:mm, 24-hour)` };
    }
    const orderErr = managerClockOrderError_(cleanSlots);
    if (orderErr) return { success: false, error: orderErr };
    const parsedBreaks = managerParseBreakSlots_(slots);
    if (parsedBreaks.error) return { success: false, error: parsedBreaks.error };
    const cleanBreaks = parsedBreaks.breaks;   // [{out, in}] in submitted order

    // Cycle-9 L-4 — same-day future times: recordPunch and the employee
    // adjust queue both reject them (INV-05 / cycle-7 L-2) but the manager
    // writers didn't, so a Day Edit could write a mid-afternoon 23:00
    // ClockOut that immediately feeds live-status ("clocked_out" while the
    // rep is working) and today's-hours. HH:mm-vs-HH:mm:ss lexicographic
    // compare is correct ('17:01' > '17:00:33'; '17:00' < '17:00:33').
    // Edge: a PRE-EXISTING future punch (written before this guard) now
    // blocks even a no-op re-save of its slot — deliberate; blank or fix it.
    if (daysBack === 0) {
      const nowTime = fmtTimeTz_(new Date(), empTz);
      const futureChecks = [['ClockIn', cleanSlots.ClockIn], ['ClockOut', cleanSlots.ClockOut]];
      cleanBreaks.forEach((b, i) => {
        futureChecks.push(['Break ' + (i + 1) + ' out', b.out], ['Break ' + (i + 1) + ' return', b.in]);
      });
      for (let k = 0; k < futureChecks.length; k++) {
        const t = futureChecks[k][1];
        if (t && t > nowTime)
          return { success: false, error: `Cannot set a future time today (${futureChecks[k][0]} ${t}).` };
      }
    }

    // Reason requirement
    const trimmedReason = String(reason || '').trim();
    if (daysBack > CONFIG.OLD_ADJUST_ALERT_DAYS && !trimmedReason) {
      return { success: false, error:
        `A reason is required for edits more than ${CONFIG.OLD_ADJUST_ALERT_DAYS} days back.` };
    }
    const noteSuffix = trimmedReason ? ` — ${trimmedReason}` : '';
    // Round 12 E2: which clock slots the manager APPLIED from the app-activity
    // suggestion (and left as suggested). Only a slot that is set can be
    // inferred; a slot written without the flag is the manager's own entry.
    const inferredIn = {};
    ['ClockIn', 'ClockOut'].forEach((t) => {
      inferredIn[t] = !!(slots && slots.inferred && slots.inferred[t] === true && cleanSlots[t]);
    });
    const infNote = (t) => inferredIn[t] ? ' (inferred from app activity)' : '';

    // Snapshot current state for this employee/date. M-1 (cycle 10): collect
    // ALL rows per type, not just the last — duplicate same-type rows (stale-
    // window double punches written before the recordPunch sequence guard,
    // multi-lunch days, direct sheet edits) made the old single-slot snapshot
    // silently disagree with the write paths: a "delete" removed one duplicate
    // and left the other, and updates (first-match findExistingPunch_) landed
    // on a different row than the one displayed (last-match snapshot). The Day
    // Edit contract is a full-day reconcile to the 4 displayed slots (S7), so
    // the save now collapses duplicates: a blank slot deletes EVERY row of
    // that type, and a kept slot deletes all but the last row (the one the
    // modal displayed) before the update pass runs.
    const sheet = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
    const allRows = sheet.getDataRange().getValues();
    const rowsByType = {};   // type → [{rowIndex, time}, …] in sheet order
    for (let i = 2; i < allRows.length; i++) {
      if (String(allRows[i][ADP.EMP_ID]).trim() !== targetEmp.id) continue;
      if (normalizeDate_(allRows[i][ADP.DATE]) !== date) continue;
      const type = normalizeType_(String(allRows[i][ADP.COMMENTS]));
      if (PUNCH_LABELS_.indexOf(type) < 0) continue;
      if (!rowsByType[type]) rowsByType[type] = [];
      rowsByType[type].push({
        rowIndex: i + 1,
        time: normalizeTime_(allRows[i][ADP.TIME]).trim(),
        inferred: adpRowInferred_(allRows[i]),   // DQ3: only a marked row can be confirmed
        sugLunch: String(allRows[i][ADP.INFERRED] || '').trim() === ADP_SUGGESTED_LUNCH_MARK,   // F41
      });
    }
    const changes = [];
    // 26post R18: the "no lunch punched" suggestion a manager confirmed. Its two
    // rows are marked only while the day still is what it was offered for — no
    // break rows before this save, a clock-in and clock-out at least
    // noLunchHours apart, and exactly that pair, suggestLunchMin long, among the
    // breaks saved. Anything else saves as the manager's own entry, unmarked.
    const sugLunch = managerSuggestedLunchOk_(slots && slots.suggestedLunch, rowsByType, cleanSlots, cleanBreaks, PUNCH_FLAG_RULES);

    // A4: PLAN first, then apply UPDATES (by row index) → DELETES (descending)
    // → ADDS. The old order deleted first and re-located each update through
    // findExistingPunch_, which only works while a type has ONE surviving row —
    // no longer true now that a day can carry N break pairs. Planning first
    // also means a delete can never shift a row an update still needs.
    const plan = managerPlanDay_(rowsByType, cleanSlots, cleanBreaks);
    const updates = plan.updates, deletions = plan.deletions, additions = plan.additions;

    // Apply: updates by row index first (nothing has shifted yet).
    updates.forEach(u => {
      const timeFull = u.time + ':00';
      sheet.getRange(u.rowIndex, ADP.TIME + 1).setValue(sheetSafe_(timeFull));
      sheet.getRange(u.rowIndex, ADP.COMMENTS + 1).setValue(sheetSafe_(`ADJ-${u.type}`));
      if (u.type === 'ClockIn' || u.type === 'ClockOut') adpSetInferred_(sheet, u.rowIndex, inferredIn[u.type]);   // E2
      // F41 (Cycle 28): a suggested lunch whose time the manager CHANGES is the
      // manager's own entry — the pair no longer is the lunch it was offered as,
      // so column J's "Suggested lunch (none punched)" comes off BOTH its rows.
      // Row indexes are still the snapshot's here (no delete has run).
      if (managerSugLunchRow_(rowsByType, u.type, u.rowIndex)) {
        ['LunchOut', 'LunchIn'].forEach(t => (rowsByType[t] || []).forEach(r => {
          if (r.sugLunch) { adpSetSource_(sheet, r.rowIndex, ''); r.sugLunch = false; }
        }));
      }
      adpSetAdjReason_(sheet, u.rowIndex, trimmedReason);   // 26post P1 — the manager's reason (or none) for THIS edit
      if (targetEmp.sheetId) {
        try {
          const dir = ['ClockIn', 'LunchIn'].indexOf(u.type) >= 0 ? 'IN' : 'OUT';
          writeToEmployeeSheet_(targetEmp, date, timeFull, dir, u.type);
        } catch (e) {}
      }
      writeAuditLog_(targetEmp, 'PunchEdit', date, timeFull, true, daysBack,
        `${u.type}: ${u.oldTime} → ${timeFull} (manager edit)${infNote(u.type)}${noteSuffix}`, callerEmp.email);
      changes.push({ type: u.type, action: 'update' });
    });
    // DQ3 (cycle 26): "Confirm as is" — the time stands, the row's mark moves
    // from Inferred to Confirmed, and the audit row says who. Row indexes are
    // still the snapshot's here (no delete has run).
    managerConfirmPlan_(rowsByType, cleanSlots, slots && slots.confirmed, inferredIn).forEach(c => {
      adpSetSource_(sheet, c.rowIndex, ADP_CONFIRMED_MARK);
      writeAuditLog_(targetEmp, 'PunchConfirm', date, c.time, true, daysBack,
        `${c.type}: ${c.time} confirmed as is by manager (was inferred from app activity)${noteSuffix}`, callerEmp.email);
      changes.push({ type: c.type, action: 'confirm' });
    });

    // Then deletions, descending, so earlier removals don't shift later indices.
    deletions.sort((a, b) => b.rowIndex - a.rowIndex);
    deletions.forEach(d => {
      sheet.deleteRow(d.rowIndex);
      if (!d.dup) { try { clearFromEmployeeSheet_(targetEmp, date, d.type); } catch (e) {} }
      writeAuditLog_(targetEmp, 'PunchDelete', date, d.oldTime, false, 0,
        `${d.type} ${d.dup ? 'duplicate collapsed' : 'removed'} by manager${noteSuffix}`, callerEmp.email);
      changes.push({ type: d.type, action: d.dup ? 'collapse-dup' : 'delete' });
    });

    // Then additions (appends — unaffected by either).
    additions.forEach(a => {
      const timeFull = a.time + ':00';
      const dir = ['ClockIn', 'LunchIn'].indexOf(a.type) >= 0 ? 'IN' : 'OUT';
      appendToAdpSheet_(targetEmp, date, timeFull, dir, `ADJ-${a.type}`);
      if (inferredIn[a.type]) adpSetInferred_(sheet, sheet.getLastRow(), true);   // E2 — inside the lock, so the last row is this one
      const sugRow = sugLunch && ((a.type === 'LunchOut' && a.time === sugLunch.out) || (a.type === 'LunchIn' && a.time === sugLunch.in));
      if (sugRow) adpSetSource_(sheet, sheet.getLastRow(), ADP_SUGGESTED_LUNCH_MARK);   // 26post R18
      if (trimmedReason) adpSetAdjReason_(sheet, sheet.getLastRow(), trimmedReason);   // 26post P1
      if (targetEmp.sheetId) {
        try { writeToEmployeeSheet_(targetEmp, date, timeFull, dir, a.type); } catch (e) {}
      }
      writeAuditLog_(targetEmp, 'PunchAdd', date, timeFull, true, daysBack,
        `${a.type} at ${timeFull} (manager add)${infNote(a.type)}${sugRow ? ' (suggested lunch — none punched; confirmed by manager)' : ''}${noteSuffix}`, callerEmp.email);
      changes.push({ type: a.type, action: 'add' });
    });

    // 26post P2: the Overtime box. Sent only when the modal read the day's
    // mark (a boolean); written only when it changes, with an audit row.
    // The punches are written by now: a mark that fails is SAID beside them,
    // never a failed save that hides saved punches.
    let overtimeError = '';
    if (slots && typeof slots.overtime === 'boolean') {
      try {
        const was = !!overtimeMarksRead_(targetEmp.id, date, date)[date];
        if (was !== slots.overtime) {
          overtimeMarkWrite_(targetEmp.id, date, slots.overtime, callerEmp.email);
          writeAuditLog_(targetEmp, 'OvertimeMark', date, '', true, daysBack,
            (slots.overtime ? 'marked overtime' : 'overtime mark removed') + ' by manager' + noteSuffix, callerEmp.email);
          changes.push({ type: 'day', action: slots.overtime ? 'mark overtime' : 'unmark overtime' });
        }
      } catch (e) { overtimeError = 'The punches were saved, but the overtime mark could not be: ' + e.message; }
    }

    return {
      success: true,
      changes: changes.length,
      summary: changes.map(c => `${c.action} ${c.type}`).join(', '),
      overtimeError: overtimeError,   // 26post P2
    };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
function exportAdpRange(startDate, endDate) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    // C2 (cycle 10): validate like every sibling range endpoint — with both
    // args undefined the date filter's relational compares were always false,
    // so a bare google.script.run.exportAdpRange() silently exported the
    // ENTIRE timesheet history and wrote an "undefined..undefined" audit row.
    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate))
      return { error: 'Invalid start date (expected yyyy-MM-dd).' };
    if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate))
      return { error: 'Invalid end date (expected yyyy-MM-dd).' };
    if (startDate > endDate) return { error: 'Start date must be on or before end date.' };
    const result = generateExportSheet_(startDate, endDate, null);
    if (result.error) return result;
    // F1 (cycle 12): record how many rows came from the cold archive, so the
    // audit trail distinguishes "this export reached into archived payroll"
    // from a normal current-period run.
    // FO-28-7: a manual export that covers a period whose AUTOMATED export
    // failed is that period exported — it leaves the failed-export list, the
    // audit row says so, and the dialog tells the manager.
    const clearedFailed = exportOwedClear_(startDate, endDate);
    writeAuditLog_(emp, 'AdpExport', startDate + '..' + endDate, '', false, 0,
      `${result.rowCount} rows → ${result.fileId}` +
      (result.archivedRowCount ? `; archivedRows=${result.archivedRowCount}` : '') +
      (clearedFailed.length ? `; covers failed automated export: ${clearedFailed.join(', ')}` : ''));
    return { success: true, url: result.url, fileName: result.fileName, rowCount: result.rowCount,
      clearedFailedExports: clearedFailed,   // FO-28-7
      archivedRowCount: result.archivedRowCount || 0,
      inferredCount: result.inferredCount || 0, inferred: result.inferred || [],   // E2
      holidayCredits: result.holidayCredits || [], holidayError: result.holidayError || '',   // 26post P2
      holidayLater: result.holidayLater || [],   // F39
      holidayNotice: result.holidayNotice || '',   // F-09 (Cycle 28)
      inferredConfirmedCount: result.inferredConfirmedCount || 0 };   // DQ3
  } catch (err) { return { error: err.message }; }
}


// ════════════════════════════════════════════════════════════════════════════
//  CALL NOTES MODULE  —  server endpoints
//  ────────────────────────────────────────────────────────────────────────
//  Rolling-note interface for CSR call logging. Each rep's notes live in
//  their own per-rep Sheet (EMP.CALL_NOTES_SHEET_ID, column L), `Notes`
//  tab. The web app's panel logs notes on submit, then offers a separate
//  email-composer action (with preview gate) for the ~10% of notes that
//  also need to fire a department email. Flags come in three flavors:
//  `action` (needs follow-up; pairs with the Resolved column), `training`
//  (rep wants clarification — aggregated for the manager), `review`
//  (5-star review candidate — aggregated for future review-request flow).
// ════════════════════════════════════════════════════════════════════════════
/** PURE (Node-pinned) — validate a new-employee payload and build the 15-cell
 *  roster row in EMP-enum order. `ctx` carries everything sheet-derived:
 *  {existingEmails[], existingIds[], existingNames[] (all lowercased+trimmed),
 *   managerEmails[] (lowercased), deptKeys[], hasBiweeklyAnchor}.
 *  Returns {ok:false, error} on the FIRST failure (the Admin form shows one
 *  actionable message at a time) or {ok:true, row:[15]}.
 *  Validation notes, each load-bearing:
 *  - NAME uniqueness is required, not cosmetic: getTeamMetrics keys repMap by
 *    name and CDR matching is name-based — two "Ana Cruz" rows would merge
 *    into one metrics row.
 *  - IDs must never start with TEST_ (the cleanupTestData sweep key).
 *  - The timezone SHAPE check mirrors safeTimezone_'s gate (IANA
 *    Area/Location or a UTC/GMT token) — the V8 runtime silently resolves
 *    unknown ids to GMT, so shape is the only reliable reject.
 *  - A biweekly PAY_ANCHOR is rejected when one already exists on the roster:
 *    getCurrentBiweeklyRange_ reads the FIRST anchored biweekly row, so a
 *    second anchor is at best ignored and at worst becomes the boundary when
 *    the first row is later blanked (the documented INV-18 hazard).
 *  - SCHEDULE must be the full H:mm-H:mm form: parseShiftOverride_ accepts
 *    bare hours, but Sheets date-coerces a bare `9-17` typed into the cell —
 *    and setValue of the same string risks the same coercion. */
/** TC2-6 (cycle 23) — does the runtime know this IANA zone id? `true` /
 *  `false` from an Intl probe (an unknown id throws a RangeError there,
 *  where Utilities.formatDate silently uses GMT); `null` when the runtime
 *  cannot judge — a zone it must know (America/Chicago) fails the probe too —
 *  so a missing Intl never blocks onboarding. */
function tzIdKnown_(tz) {
  const probe = function (id) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: id }).format(new Date(0)); return true; }
    catch (e) { return false; }
  };
  const t = String(tz || '').trim();
  // A UTC/GMT offset token (GMT+5) is a form the shape gate allows and
  // Utilities.formatDate reads, but Intl does not — not Intl's to judge.
  if (/^(UTC|GMT([+-]\d{1,2}(:\d{2})?)?)$/i.test(t)) return null;
  if (!probe('America/Chicago')) return null;
  return probe(t);
}
function empValidateNewEmployee_(p, ctx) {
  p = p || {}; ctx = ctx || {};
  var bad = function (msg) { return { ok: false, error: msg }; };
  var email = String(p.email || '').trim();
  var emailLc = email.toLowerCase();
  if (!email) return bad('Email is required — it is the login identity.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('That email does not look valid: ' + email);
  // Conflict messages NAME the row that owns the value (ctx.owners maps a
  // lowercased key → "Name (row N)"). Operator report 2026-08-08: a bare
  // "already in use" left an admin hunting a roster they had already
  // checked — the conflict is usually a row the panel does not show
  // prominently (an offboarded row, or one appended below a gap).
  var owner = function (kind, key) {
    var m = (ctx.owners && ctx.owners[kind]) || {};
    return m[key] ? ' — used by ' + m[key] : '';
  };
  if ((ctx.existingEmails || []).indexOf(emailLc) >= 0) {
    return bad('An employee with that email already exists' + owner('email', emailLc) + '.');
  }
  var id = String(p.id || '').trim();
  if (!id) return bad('Employee ID is required.');
  if (id.length > 40) return bad('Employee ID is too long (max 40 characters).');
  if (/^test_/i.test(id)) return bad('IDs must not start with TEST_ — that prefix is the test-data cleanup key.');

  if ((ctx.existingIds || []).indexOf(id.toLowerCase()) >= 0) {
    return bad('Employee ID "' + id + '" is already in use' + owner('id', id.toLowerCase()) +
      '. IDs stay reserved after offboarding, so the row may not be in the active list above.');
  }
  var name = String(p.name || '').trim();
  if (!name) return bad('Name is required.');
  if (name.length > 80) return bad('Name is too long (max 80 characters).');
  if ((ctx.existingNames || []).indexOf(name.toLowerCase()) >= 0) {
    return bad('An employee named "' + name + '" already exists' + owner('name', name.toLowerCase()) +
      ' — metrics and CDR matching are name-keyed, so names must be unique.');
  }

  var tz = String(p.timezone || '').trim();
  if (!tz) return bad('Timezone is required (e.g. America/Chicago, Asia/Manila).');
  var tzShapeOk = /^[A-Za-z]+(\/[A-Za-z0-9_+\-]+)+$/.test(tz) ||
                  /^(UTC|GMT([+-]\d{1,2}(:\d{2})?)?)$/i.test(tz);
  if (!tzShapeOk) return bad('"' + tz + '" is not a valid timezone id (use the Area/Location form, e.g. America/Chicago).');
  // TC2-6 (cycle 23): the shape check passes a misspelling ("America/Chicgo"),
  // which the runtime then silently reads as GMT — splitting every punch day
  // at the wrong midnight. The caller injects a probe of the runtime's own
  // zone list; false is a definite "unknown", null means it cannot judge.
  if (typeof ctx.tzKnown === 'function' && ctx.tzKnown(tz) === false) {
    return bad('"' + tz + '" is not a timezone this system recognises — check the spelling (e.g. America/Chicago, Asia/Manila). ' +
      'An unknown id is silently read as GMT, which would split every punch day at the wrong midnight.');
  }
  var cycle = String(p.payCycle || '').trim().toLowerCase();
  if (cycle && cycle !== 'biweekly' && cycle !== 'monthly') return bad('Pay cycle must be biweekly or monthly (or blank).');
  var anchor = String(p.payAnchor || '').trim();
  if (anchor) {
    if (cycle !== 'biweekly') return bad('A pay anchor only applies to the biweekly cycle.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor)) return bad('Pay anchor must be yyyy-MM-dd.');
    if (ctx.hasBiweeklyAnchor) {
      return bad('A biweekly anchor already exists on the roster and governs the shared period boundary — leave the anchor blank.');
    }
  }
  var annual = Number(p.annual);
  var sick = Number(p.sick);
  if (!isFinite(annual) || annual < 0 || annual > 365) return bad('Annual leave balance must be 0–365.');
  if (!isFinite(sick) || sick < 0 || sick > 365) return bad('Sick leave balance must be 0–365.');
  var mgrEmail = String(p.managerEmail || '').trim().toLowerCase();
  if (mgrEmail && (ctx.managerEmails || []).indexOf(mgrEmail) < 0) {
    return bad('"' + mgrEmail + '" is not in MANAGER_EMAILS — column M must name a real manager or doc/coaching visibility fails closed (INV-122).');
  }
  var deptsOut = '';
  var deptsRaw = String(p.departments || '').trim();
  if (deptsRaw) {
    var keys = ctx.deptKeys || [];
    var keyByLc = {};
    for (var k = 0; k < keys.length; k++) keyByLc[String(keys[k]).toLowerCase()] = keys[k];
    var seen = {}, canon = [];
    var parts = deptsRaw.split(/[;,]/);
    for (var d = 0; d < parts.length; d++) {
      var dn = parts[d].trim();
      if (!dn) continue;
      var hit = keyByLc[dn.toLowerCase()];
      if (!hit) return bad('Unknown department "' + dn + '" — departments must match the configured list (unknown names are silently dropped at read time).');
      if (!seen[hit]) { seen[hit] = true; canon.push(hit); }
    }
    deptsOut = canon.join('; ');
  }
  var sched = String(p.schedule || '').trim();
  if (sched) {
    if (!/^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(sched)) {
      return bad('Schedule must be the full H:mm-H:mm form (e.g. 9:00-17:30) — a bare 9-17 gets date-coerced by Sheets.');
    }
    if (parseShiftOverride_(sched) === null) {
      return bad('"' + sched + '" is not a usable schedule (start must be before end, within 0:00–23:59).');
    }
  }
  // The 15-cell row in EMP-enum order (A–O). Blank SHEET_ID (the optional
  // legacy personal mirror) and blank CALL_NOTES_SHEET_ID (provisioning fills
  // it). PtoEnabled is written EXPLICITLY ('TRUE'/'FALSE') — blank means
  // enabled by back-compat, and an explicit cell can't be misread later.
  var row = [];
  row[EMP.EMAIL] = email;
  row[EMP.ID] = id;
  row[EMP.NAME] = name;
  row[EMP.SHEET_ID] = '';
  row[EMP.PAY_CYCLE] = cycle;
  row[EMP.PAY_ANCHOR] = anchor;
  row[EMP.IS_MANAGER] = p.isManager ? 'TRUE' : '';
  row[EMP.TIMEZONE] = tz;
  row[EMP.ANNUAL_LEAVE] = annual;
  row[EMP.SICK_LEAVE] = sick;
  row[EMP.PTO_ENABLED] = p.ptoEnabled ? 'TRUE' : 'FALSE';
  row[EMP.CALL_NOTES_SHEET_ID] = '';
  row[EMP.MANAGER_EMAIL] = mgrEmail;
  row[EMP.DEPARTMENTS] = deptsOut;
  row[EMP.SCHEDULE] = sched;
  // FO-26-109: the first day — the form's date, else today (ctx.today).
  var startIso = String(p.startDate || '').trim();
  if (startIso && !/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return bad('Start date must be a date (yyyy-MM-dd).');
  row[EMP.START_DATE] = startIso || String(ctx.today || '');
  row[EMP.END_DATE] = '';
  for (var ci = 0; ci < row.length; ci++) { if (row[ci] === undefined) row[ci] = ''; }   // no holes before T and U
  // Cycle 25 FU2: a biweekly rep with no anchor anywhere (theirs or the
  // roster's) has no pay period — their Time / PTO rail shows the calendar
  // month and the biweekly export finds no anchor. The add stands; it says so.
  var anchorWarning = (cycle === 'biweekly' && !anchor && !ctx.hasBiweeklyAnchor)
    ? 'they are biweekly, but no row on the roster has a pay anchor yet, so there is no biweekly pay period — ' +
      'their Time / PTO page shows the calendar month and the biweekly export has no period. ' +
      'Set the PayAnchor cell (column F) on ONE biweekly row: the first day of a pay period.'
    : '';
  return anchorWarning ? { ok: true, row: row, anchorWarning: anchorWarning } : { ok: true, row: row };
}
/** Admin-gated, locked — append a VALIDATED roster row, then (optionally)
 *  auto-provision the rep's Call Notes Sheet. Validation runs INSIDE the lock
 *  against a fresh sheet read so uniqueness can't race a concurrent add. The
 *  provisioning step reuses provisionCallNotesSheet AFTER the lock is
 *  released (it takes the same lock itself); a provisioning failure leaves
 *  the employee created and reports the warning rather than failing the add. */
function addEmployee(payload) {
  try {
    var callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    if (!payload || typeof payload !== 'object') return { error: 'No employee data supplied.' };
    var check;
    // Operator report 2026-08-08: EVERY step after the append used to sit
    // under the one outer catch, so a throw in a FOLLOW-UP step (most
    // reachably provisionCallNotesSheet, whose waitLock sits OUTSIDE its own
    // try and throws on timeout) returned a bare {error} while the roster row
    // already existed. The admin saw "failed", retried, and hit "Employee ID
    // already in use" for an ID nothing visibly owned. Once the row is
    // appended the call MUST report success-with-warning, never failure —
    // the INV-187 rule applied to a WRITE: the response has to describe what
    // actually happened to the store.
    var appended = false;
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
      var rows = sheet.getDataRange().getValues();
      var existingEmails = [], existingIds = [], existingNames = [];
      var owners = { email: {}, id: {}, name: {} };
      var hasBiweeklyAnchor = false;
      for (var i = 1; i < rows.length; i++) {
        // The conflict label names the row the way an admin can find it in
        // the sheet: display name + 1-based sheet row. Operator report
        // 2026-08-08 (second round): the blocking row was a HAND-STUBBED one
        // (ID + name, no email) — invisible in every in-app list because
        // empRosterEmail_ excludes it, so "already in use" pointed at
        // nothing the admin could see. Say so in the label, with the two
        // clean resolutions.
        var label = (String(rows[i][EMP.NAME] || '').trim() || '(no name)') + ' (row ' + (i + 1) + ')';
        if (!empRosterEmail_(rows[i])) {
          label += ' — that row has NO login email, so it is not in the list above; ' +
            'clear its Employee ID, or fill in its email to reactivate it';
        }
        var em = empRosterEmail_(rows[i]);   // F3: the one inclusion predicate
        if (em) { existingEmails.push(em.toLowerCase()); owners.email[em.toLowerCase()] = label; }
        var exId = String(rows[i][EMP.ID] || '').trim();
        if (exId) { existingIds.push(exId.toLowerCase()); owners.id[exId.toLowerCase()] = label; }
        var exNm = String(rows[i][EMP.NAME] || '').trim();
        if (exNm) { existingNames.push(exNm.toLowerCase()); owners.name[exNm.toLowerCase()] = label; }
        if (String(rows[i][EMP.PAY_CYCLE] || '').trim().toLowerCase() === 'biweekly' &&
            String(rows[i][EMP.PAY_ANCHOR] || '').trim()) hasBiweeklyAnchor = true;
      }
      check = empValidateNewEmployee_(payload, {
        today: fmtDateTz_(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE),   // FO-26-109: the default start date
        existingEmails: existingEmails, existingIds: existingIds, existingNames: existingNames,
        owners: owners,
        managerEmails: getManagerEmails_().map(function (e) { return String(e).toLowerCase(); }),
        deptKeys: Object.keys(getDepartmentEmails_()),
        hasBiweeklyAnchor: hasBiweeklyAnchor,
        tzKnown: tzIdKnown_,   // TC2-6
      });
      if (!check.ok) return { error: check.error };
      sheet.appendRow(sheetSafeRow_(check.row));
      appended = true;
      // Post-append bookkeeping is best-effort INDIVIDUALLY: neither of these
      // may turn a completed add into a reported failure.
      try { invalidateRosterCache_(); } catch (eCache) {   // INV-10 — the new rep can log in immediately
        console.warn('addEmployee: roster cache invalidation failed: ' + eCache.message);
      }
      writeAuditLog_(callerEmp, 'EmployeeAdd', String(payload.id).trim(), '', false, 0,
        'id=' + String(payload.id).trim() + '; name=' + String(payload.name).trim() +
        '; tz=' + String(payload.timezone).trim(), callerEmp.email);
    } finally {
      lock.releaseLock();
    }
    var result = { success: true, id: String(payload.id).trim(), name: String(payload.name).trim() };
    if (check.anchorWarning) result.anchorWarning = check.anchorWarning;   // cycle 25 FU2
    if (payload.provisionNotes) {
      // Sequential lock re-acquire (never nested) — see the docstring. The
      // try/catch is load-bearing: provisionCallNotesSheet's own waitLock is
      // outside its try, so a lock timeout THROWS rather than returning
      // {error}, and that throw must not unwind a completed add.
      var prov = null;
      try { prov = provisionCallNotesSheet(result.id); }
      catch (eProv) { prov = { error: eProv.message }; }
      if (prov && prov.success) result.provision = { sheetId: prov.sheetId, url: prov.url || '' };
      else result.provisionWarning = (prov && prov.error) || 'Call Notes provisioning failed — use the Enrollment panel to retry.';
    }
    return result;
  } catch (err) {
    // The row is already on the roster — reporting a bare failure here is what
    // created the phantom "ID already in use" on retry. Report the truth.
    if (appended) {
      return { success: true, id: String(payload.id).trim(), name: String(payload.name).trim(),
        provisionWarning: 'the employee WAS created, but a follow-up step failed: ' + err.message +
          ' — do not re-add them; check the Team Members list.' };
    }
    return { error: err.message };
  }
}
/** Admin-gated, locked — offboard by the ROSTER CONVENTION (INV-183): clear
 *  the EMAIL cell, keep the name and every other cell, so history still reads
 *  while every inclusion walk stops counting the row. Never deletes the row,
 *  never touches the per-rep Sheets. Self-offboarding is rejected (it would
 *  lock the caller out of the app mid-session). */
/** PURE (Node-pinned) — a comma-separated gate list without `email`
 *  (case-insensitive). `wouldEmpty` = the address is the list's only entry, in
 *  which case `next` is null and the caller must NOT write (see
 *  OFFBOARD_GATE_LISTS for why an empty list is worse than a stale one). */
function gateListWithout_(raw, email) {
  const target = String(email || '').toLowerCase().trim();
  const all = String(raw || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x; });
  const rest = all.filter(function (x) { return x.toLowerCase() !== target; });
  const listed = !!target && rest.length < all.length;
  return { listed: listed, wouldEmpty: listed && rest.length === 0, next: (listed && rest.length) ? rest.join(',') : null };
}
/** S7 (cycle 22) — removes an offboarded address from both gate lists and
 *  records it in OFFBOARDED_EMAILS. Runs inside offboardEmployee's lock.
 *  Returns { removed: [prop], kept: [{prop, why}] }; never throws — the roster
 *  change already landed, so a property failure is reported, not fatal. */
function offboardFromGateLists_(email) {
  const out = { removed: [], kept: [] };
  const e = String(email || '').toLowerCase().trim();
  if (!e) return out;
  let props;
  try { props = PropertiesService.getScriptProperties(); }
  catch (err) { OFFBOARD_GATE_LISTS.forEach(function (p) { out.kept.push({ prop: p, why: 'Script Properties unreadable: ' + err.message }); }); return out; }
  OFFBOARD_GATE_LISTS.forEach(function (prop) {
    try {
      const r = gateListWithout_(props.getProperty(prop), e);
      if (!r.listed) return;
      if (r.wouldEmpty) {
        out.kept.push({ prop: prop, why: 'they are its only entry — removing it would ' +
          (prop === 'ADMIN_EMAILS' ? 'make every manager an admin' : 'stop every automation trigger') +
          '; add a replacement, then remove them by hand' });
        return;
      }
      propSetBounded_(prop, r.next);
      out.removed.push(prop);
    } catch (err) { out.kept.push({ prop: prop, why: err.message }); }
  });
  try {
    let list = [];
    try { list = JSON.parse(props.getProperty(OFFBOARDED_EMAILS_PROP) || '[]'); } catch (_) { list = []; }
    if (!Array.isArray(list)) list = [];
    list = list.filter(function (x) { return String(x).toLowerCase() !== e; });
    list.push(e);
    propSetBounded_(OFFBOARDED_EMAILS_PROP, JSON.stringify(list.slice(-OFFBOARDED_EMAILS_MAX)), { mode: 'degrade',
      shrink: function (str) { try { const a = JSON.parse(str); a.shift(); return a.length ? JSON.stringify(a) : null; } catch (_) { return null; } } });
  } catch (_) { /* best-effort — the lists above are the prevention; this feeds the detector */ }
  return out;
}
function offboardEmployee(repEmpId, lastDay) {
  try {
    var callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    repEmpId = String(repEmpId || '').trim();
    if (!repEmpId) return { error: 'No employee specified.' };
    // FO-27-5 (operator 2026-12-11): the admin is asked for the LAST DAY WORKED
    // — it bounds the person's holiday credits (payHolidayCovers_). Blank falls
    // back to today in the managers' frame, as before. Checked before the lock.
    var mgrToday = fmtDateTz_(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE);
    var last = String(lastDay || '').trim();
    if (last && !/^\d{4}-\d{2}-\d{2}$/.test(last)) return { error: 'The last day worked must be a date (yyyy-MM-dd), or blank for today.' };
    if (last && last > mgrToday) return { error: 'The last day worked (' + last + ') is after today — offboard on or after their last day.' };
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
      var rows = sheet.getDataRange().getValues();
      var targetRow = -1, repName = '', repEmail = '';
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][EMP.ID] || '').trim() !== repEmpId) continue;
        targetRow = i;
        repName = String(rows[i][EMP.NAME] || '').trim();
        repEmail = empRosterEmail_(rows[i]);
        break;
      }
      if (targetRow < 0) return { error: 'Employee not found: ' + repEmpId };
      if (!repEmail) return { error: (repName || repEmpId) + ' is already offboarded (no email on the row).' };
      if (repEmail.toLowerCase() === String(callerEmp.email).toLowerCase()) {
        return { error: 'You cannot offboard yourself — another admin has to do that.' };
      }
      const startIso = empDateIso_(rows[targetRow][EMP.START_DATE]);
      if (last && startIso && last < startIso) {
        return { error: 'The last day worked (' + last + ') is before ' + (repName || repEmpId) + '\'s start date (' + startIso + ').' };
      }
      sheet.getRange(targetRow + 1, EMP.EMAIL + 1).setValue(sheetSafe_(''));
      // FO-26-109 / FO-27-5: the last day worked — the admin's answer; with none,
      // a date an admin already set stands, else today in the managers' frame.
      const endCell = sheet.getRange(targetRow + 1, EMP.END_DATE + 1);
      const endWritten = last || empDateIso_(endCell.getValue()) || mgrToday;
      if (endWritten !== empDateIso_(endCell.getValue())) endCell.setValue(sheetSafe_(endWritten));
      invalidateRosterCache_();
      // S7 (cycle 22): clearing the roster email revoked every IN-APP gate, but
      // MANAGER_EMAILS / ADMIN_EMAILS are Script Properties — an offboarded
      // manager kept the daily brief (PHI) and every assertManagerCaller_ gate.
      const lists = offboardFromGateLists_(repEmail);
      // CORE-07 (cycle 23): the row's SUBJECT is the person offboarded, and
      // PunchDate stays blank — the admin rides the actor column only. It
      // used to name the admin as the subject and put the id in PunchDate.
      writeAuditLog_({ id: repEmpId, name: repName }, 'EmployeeOffboard', '', '', false, 0,
        'id=' + repEmpId + '; name=' + repName +
        (lists.removed.length ? '; removedFrom=' + lists.removed.join('+') : '') +
        (lists.kept.length ? '; keptIn=' + lists.kept.map(function (k) { return k.prop; }).join('+') : '') + '; lastDay=' + endWritten, callerEmp.email);
      return { success: true, id: repEmpId, name: repName, removedFrom: lists.removed, keptIn: lists.kept, lastDay: endWritten };
    } finally {
      lock.releaseLock();
    }
  } catch (err) { return { error: err.message }; }
}
/** Per-rep stats for a given date — used by the manager Team Notes "Stats"
 *  tab to surface end-of-shift summaries. Walks every enrolled rep's Sheet
 *  once, filters to the requested date, and aggregates:
 *
 *    - totalNotes         total notes filed that day
 *    - flagCounts         { action, training, review } breakdown
 *    - resolvedCount      action-flagged notes that the rep marked resolved
 *    - emailsSent         notes with a non-empty EmailedAt for that date
 *    - medianCompletionS  median of subformData.completionSeconds across
 *                         today's notes that captured one. Median (not mean)
 *                         is resistant to outliers (e.g., a rep walked away
 *                         mid-note for 20 min then submitted).
 *    - shiftSpan          { first, last } HH:mm of first/last note times
 *
 *  Manager-gated. Read-only across all enrolled reps. */
function managerGetShiftStats(date) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      return { error: 'Invalid date (expected yyyy-MM-dd).' };

    const roster = getEmployeeRosterRows_();
    const reps = [];
    for (let r = 1; r < roster.length; r++) {
      const sheetId = cnEnrolledSheetId_(roster[r]);   // F14: trimmed predicate
      if (!sheetId) continue;
      const repId = String(roster[r][EMP.ID]).trim();
      const repName = String(roster[r][EMP.NAME]).trim();
      const stats = {
        repId: repId, repName: repName,
        totalNotes: 0,
        noteFiller: 0,      // FO-26-107: notes that look like filler — not counted toward coverage
        flagCounts: { action: 0, training: 0, review: 0 },
        resolvedCount: 0,
        emailsSent: 0,
        medianCompletionSeconds: null,
        shiftSpan: null,
        // F1 (cycle 16): the read OUTCOME rides with the numbers — see the catch.
        notesUnavailable: false,
      };
      const completionTimes = [];
      const noteTimes = [];
      try {
        const sheet = getCallNotesSheet_({ id: repId, name: repName, callNotesSheetId: sheetId });
        const lastRow = sheet.getLastRow();
        if (lastRow >= 2) {
          // S2: notes are appended in DateLocal order, so a single date maps to
          // a contiguous row slice. Scan only the date column (1 col) to find
          // the slice bounds, then read just that block of full rows — instead
          // of pulling every rep's entire history. Same pattern as
          // exportCallNotesRange. The per-note date re-check below stays as a
          // defensive guard against any out-of-order row.
          const dateCol = sheet.getRange(2, CN.DATE_LOCAL + 1, lastRow - 1, 1).getValues();
          let firstMatch = -1, lastMatch = -1;
          for (let d = 0; d < dateCol.length; d++) {
            if (cnDateLocalString_(dateCol[d][0]) === date) {
              if (firstMatch < 0) firstMatch = d;
              lastMatch = d;
            }
          }
          if (firstMatch >= 0) {
            const block = sheet.getRange(firstMatch + 2, 1, lastMatch - firstMatch + 1, CN_HEADERS.length).getValues();
            const seenToday = {};   // FO-26-107: the copy rule, for this day
            for (let i = 0; i < block.length; i++) {
              const note = callNoteRowToObject_({ row: block[i], rowIndex: firstMatch + i + 2 });
              if (note.dateLocal !== date) continue;
              stats.totalNotes++;
              if (cnNoteFillerReason_(note.caller, note.patientAndTrx, note.issue, note.resolution, seenToday)) stats.noteFiller++;
              if (note.flagType && stats.flagCounts[note.flagType] !== undefined) {
                stats.flagCounts[note.flagType]++;
              }
              if (note.flagType === 'action' && note.resolved) stats.resolvedCount++;
              if (note.emailedAt) stats.emailsSent++;
              if (note.subformData && typeof note.subformData.completionSeconds === 'number') {
                completionTimes.push(note.subformData.completionSeconds);
              }
              // Timestamp tail (HH:mm) for the shift-span calc
              const m = String(note.timestamp || '').match(/T(\d{2}:\d{2})/);
              if (m) noteTimes.push(m[1]);
            }
          }
        }
      } catch (e) {
        // F1 (cycle 16) — this catch used to swallow the failure and fall
        // through, so the rep was pushed below with totalNotes:0, every
        // flagCount 0 and emailsSent:0, and line ~4159 then computed
        // noteCoverage from that zero against their REAL CDR answered count.
        // The manager's end-of-shift Stats table therefore rendered a rep
        // whose Sheet could not be opened identically to a rep who logged
        // nothing all shift — a CRIT-toned 0% coverage badge drawn from a
        // failed read. Exactly the cycle-12 F5 class (INV-129: "a failed
        // note-count read must be SURFACED, never rendered as 0"), in the one
        // surface F5 missed because this function counts inline (it needs
        // flags/emails/median too, not just the count) rather than through
        // cnCountNotesResult_. Carry the outcome instead.
        console.warn('managerGetShiftStats skipped rep ' + repId + ': ' + e.message);
        stats.notesUnavailable = true;
      }
      if (completionTimes.length > 0) {
        completionTimes.sort(function (a, b) { return a - b; });
        const mid = Math.floor(completionTimes.length / 2);
        stats.medianCompletionSeconds = (completionTimes.length % 2 === 1)
          ? completionTimes[mid]
          : Math.round((completionTimes[mid - 1] + completionTimes[mid]) / 2);
      }
      if (noteTimes.length > 0) {
        noteTimes.sort();
        stats.shiftSpan = { first: noteTimes[0], last: noteTimes[noteTimes.length - 1] };
      }
      reps.push(stats);
    }

    // ── CDR enrichment (best-effort) ──────────────────────────────────
    // Overlay call-volume metrics from DQE Historical Data onto each rep.
    // Failure here must not break the core shift-stats response — but it must
    // SAY so. TC2-2 (cycle 23): a CDR read that failed beside an empty agents
    // map (meta.error, the M7 class) rendered every call column as "—", the
    // same as a rep with no calls, and the client cached that round for the
    // session. `cdrAgentsOrThrow_` refuses it; the response carries
    // `cdrUnavailable` and the client neither caches nor reads it as "no calls".
    let cdrUnavailable = '';
    try {
      const repNames = reps.map(function (r) { return r.repName; });
      const cdrAgents = cdrAgentsOrThrow_(getCdrAgentMetrics_(date, date, repNames));
      for (let ri = 0; ri < reps.length; ri++) {
        const cdr = cdrAgents[reps[ri].repName] || null;
        reps[ri].cdr = cdr ? {
          totalRung:     cdr.totalRung,
          totalAnswered: cdr.totalAnswered,
          totalMissed:   cdr.totalMissed,
          pctAnswered:   cdr.pctAnswered,
          tttFormatted:  cdr.tttFormatted,
          attFormatted:  cdr.attFormatted,
        } : null;
        // F1 (cycle 16): coverage is a ratio over a note count we may not have.
        // With an unreadable Sheet the numerator is unknown, not zero, so the
        // ratio is null and the client renders an em dash (INV-129).
        reps[ri].noteCoverage = reps[ri].notesUnavailable
          ? null : cnNoteCoverage_(reps[ri].totalNotes, cdr ? cdr.totalAnswered : 0, reps[ri].noteFiller);
      }
    } catch (cdrErr) {
      console.warn('managerGetShiftStats CDR enrichment failed: ' + cdrErr.message);
      cdrUnavailable = String(cdrErr.message || cdrErr);
      for (let rj = 0; rj < reps.length; rj++) { reps[rj].cdr = null; reps[rj].noteCoverage = null; }
    }

    reps.sort(function (a, b) { return a.repName.localeCompare(b.repName); });
    const out = { date: date, reps: reps };
    if (cdrUnavailable) out.cdrUnavailable = cdrUnavailable;
    return out;
  } catch (err) { return { error: err.message }; }
}
/** Is any roster row carrying a column-Q accrual rate? Decides whether the
 *  accrual credit is EXPECTED to write rows at all (see the table above). */
function rosterHasAccruingRep_() {
  try {
    const rows = getEmployeeRosterRows_();
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;
      if (empPtoAccrual_(rows[i][EMP.PTO_ACCRUAL]) !== null) return true;
    }
  } catch (e) { /* unreadable roster — treated as "not expected", never nags */ }
  return false;
}
/** Archive window in days: Script Property TIMESHEET_ARCHIVE_DAYS first, else
 *  CONFIG.TIMESHEET_ARCHIVE_DAYS. 0/neg/unparseable → 0 (disabled). A value in
 *  (0, TIMESHEET_ARCHIVE_MIN_DAYS) clamps UP to the floor (logged). */
function getTimesheetArchiveDays_() {
  const prop = PropertiesService.getScriptProperties().getProperty('TIMESHEET_ARCHIVE_DAYS');
  const raw = (prop != null && prop !== '') ? prop : (CONFIG.TIMESHEET_ARCHIVE_DAYS || 0);
  const v = parseInt(raw, 10);
  if (isNaN(v) || v <= 0) return 0;
  if (v < TIMESHEET_ARCHIVE_MIN_DAYS) {
    Logger.log('TIMESHEET_ARCHIVE_DAYS=' + v + ' is below the ' + TIMESHEET_ARCHIVE_MIN_DAYS +
      '-day safety floor — clamped up (active payroll windows must stay live).');
    return TIMESHEET_ARCHIVE_MIN_DAYS;
  }
  return v;
}
/** The TimesheetArchive tab in the ADP spreadsheet, created on first use by
 *  COPYING the live Timesheet's two-row header (the ADP-format shape the
 *  export also copies) so archived rows read identically for payroll audit. */
function getOrCreateTimesheetArchiveTab_(ss, liveSheet) {
  let sheet = ss.getSheetByName(TIMESHEET_ARCHIVE_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(TIMESHEET_ARCHIVE_TAB);
    const width = Math.max(liveSheet.getLastColumn(), 9);
    sheet.getRange(1, 1, 2, width).setValues(sheetSafeRows_(liveSheet.getRange(1, 1, 2, width).getValues()));
    sheet.getRange(1, 1, 1, width).setFontWeight('bold');
    sheet.setFrozenRows(2);
  }
  return sheet;
}
/** PURE (Node-pinned) — Cycle 28 F38: the Timesheet's '@' columns that exist
 *  in a tab `width` columns wide (a tab with no column K names none — the
 *  mover formats exactly the columns it is given). */
function timesheetArchiveTextIdx_(width) {
  return ADP_TEXT_IDX.filter(function (i) { return i < width; });
}
/** Timesheet cold-archive (#7, INV-153). MOVES Timesheet rows older than the
 *  window into TimesheetArchive (same spreadsheet — same payroll/PHI boundary,
 *  no new operator store); NOTHING is ever deleted from the archive (payroll
 *  is keep-forever — there is deliberately NO purge tier here, unlike the CN
 *  3-tier model). DISABLED by default (TIMESHEET_ARCHIVE_DAYS / CONFIG = 0),
 *  so installing the trigger is harmless. Top-level (time-trigger target) →
 *  reachable via google.script.run, so gated like the other trigger handlers
 *  (assertManagerCaller_, INV-44); locked (INV-01 — it mutates the payroll
 *  tab, and holding the lock makes concurrent punch writes wait out the move).
 *  Dates read from ADP.DATE (Sheets-coerced; parseRetentionDateMs_ handles
 *  Date cells + 'yyyy-MM-dd' strings; the Timesheet's APPEND order — NOT date
 *  order, back-fills land late — is fine because the helper scans every row).
 *  Archived rows leave the live tab but not the app: every Timesheet range
 *  reader reads the archive back through `timesheetRowsInRange_` (cycle 23
 *  TC2-9), and the archive tab is kept for payroll audit; the ≥120-day floor
 *  keeps every ACTIVE window (adjust/export/dashboard) on the live tab.
 *  Writes a PHI-free TimesheetArchive audit row with counts. */
function archiveOldTimesheetRows() {
  assertManagerCaller_('archiveOldTimesheetRows');
  return runAutomationJob_('TimesheetArchive', function () {
    const days = getTimesheetArchiveDays_();
    if (!days) {
      Logger.log('archiveOldTimesheetRows: archival disabled (TIMESHEET_ARCHIVE_DAYS=0) — nothing archived.');
      return { outcome: automationOutcome_('ok') };   // ST2: a disabled job is a clean run
    }
    const cutoffMs = Date.now() - days * 86400000;
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let moved = 0, noTab = false;
    try {
      const ss = getAdpSS_();
      const live = ss.getSheetByName(CONFIG.ADP_TAB);
      if (!live) noTab = true;
      else {
        const archive = getOrCreateTimesheetArchiveTab_(ss, live);
        const liveWidth = Math.max(live.getLastColumn(), 9);
        moved = archiveSheetRowsOlderThan_(live, archive, ADP.DATE, cutoffMs,
          { headerRows: 2, width: liveWidth,
            // F38 (Cycle 28): column K (the adjustment's reason) is an '@' cell
            // in the Timesheet and stays one in the archive — moved with no
            // textIdx, "12/5" arrived as a Date. Only the columns the live tab has.
            textIdx: timesheetArchiveTextIdx_(liveWidth),
            // F3 (cycle 12): bounded per run — see the constant.
            maxRows: TIMESHEET_ARCHIVE_MAX_ROWS_PER_RUN });
      }
    } finally {
      lock.releaseLock();
    }
    // ST2 (cycle 25 E1): an enabled archive with no Timesheet tab archived
    // nothing it exists to — a FAILED run, not the quiet log line it was.
    if (noTab) return { outcome: automationOutcome_('failed', 'no ' + CONFIG.ADP_TAB + ' tab in the ADP spreadsheet — nothing could be archived') };
    // TC2-9: the readers' archive gate caches the archive's newest date — a
    // move changes it. Best-effort: the gate also unions the window's own date.
    if (moved > 0) { try { CacheService.getScriptCache().remove(TS_ARCHIVE_REACH_CACHE_KEY); } catch (e) {} }
    // Written on every ENABLED run (the CN archive convention) — a zero-moved
    // row is the Automation Health "last seen" heartbeat proving the job ran.
    // F3: flag a run that hit the per-run bound, so a draining backlog is
    // visible in the audit trail instead of looking like a normal small run.
    const hitCap = (moved >= TIMESHEET_ARCHIVE_MAX_ROWS_PER_RUN);
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'TimesheetArchive', '', '', false, 0,
      `archiveDays=${days}; rowsArchived=${moved}` +
      (hitCap ? `; hitPerRunCap=${TIMESHEET_ARCHIVE_MAX_ROWS_PER_RUN} (more remain — continues tomorrow)` : ''));
    Logger.log(`archiveOldTimesheetRows: moved ${moved} row(s) older than ${days} day(s) to ${TIMESHEET_ARCHIVE_TAB}.` +
      (hitCap ? ' Hit the per-run cap — more rows remain for the next run.' : ''));
    return { moved: moved, outcome: automationOutcome_('ok') };   // ST2: a throw is recorded as failed (TC-07's F4 rule)
  });
}
/** Missed-clock-out detection ("yesterday" in each rep's OWN tz at call time),
 *  factored from sendDailyMissedPunchAlerts so the consolidated daily brief
 *  (#2, INV-151) shares ONE computation with the standalone alert run.
 *  Read-only. Returns [{ id, name, email, timezone, yesterdayStr }]. */
function computeMissedClockOuts_(daysBack, opts) {
  // F40 (Cycle 28): `opts.everyone` — the SCREEN's population, not the email's.
  // The India team is left out of the missed clock-out EMAILS while
  // `indiaClockReminders` is off (they punch in ADP), but Manage Time's own
  // list shows anyone who clocked in here and never out. Needs-you's Team half
  // asked this reader as the email job does, so such a rep was on Manage Time
  // and absent from the count that sends a manager there — which read as
  // clear. A count that routes to a screen counts what that screen lists.
  const everyone = !!(opts && opts.everyone);
  // 26post R1: `daysBack` is how many days this run answers for — one on an
  // ordinary morning, three on a Monday (Friday, Saturday and Sunday), since
  // the alert is not sent on a weekend or a company holiday and a clock-out
  // missed on Friday must still be said. Default 1: yesterday, as before.
  const span = Math.max(1, Math.min(14, Math.floor(Number(daysBack) || 1)));
  const empRows = getEmployeeRosterRows_();
  const now = new Date();
  const employees = {};
  for (let i = 1; i < empRows.length; i++) {
    if (!empRosterEmail_(empRows[i])) continue;   // F3: one predicate
    if (!everyone && empClockNudgesOff_(empRows[i])) continue; // 26post R1: the India team punches in ADP
    let tzRaw = empRows[i][EMP.TIMEZONE];
    if (tzRaw === null || tzRaw === undefined) tzRaw = '';
    const tz = safeTimezone_(String(tzRaw).trim());
    const days = [];
    for (let k = span; k >= 1; k--) {   // oldest first
      const d = new Date(now); d.setDate(d.getDate() - k);
      days.push(fmtDateTz_(d, tz));
    }
    const id = String(empRows[i][EMP.ID]).trim();
    employees[id] = {
      id, name: String(empRows[i][EMP.NAME]).trim(),
      email: String(empRows[i][EMP.EMAIL]).trim(),
      timezone: tz, days: days,
    };
  }

  const adpRows = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
  const punches = {};   // id → { day: Set of punch types }
  for (let i = 2; i < adpRows.length; i++) {
    const id = String(adpRows[i][ADP.EMP_ID]).trim();
    const e = employees[id];
    if (!e) continue;
    const day = normalizeDate_(adpRows[i][ADP.DATE]);
    if (e.days.indexOf(day) < 0) continue;
    const byDay = punches[id] || (punches[id] = {});
    (byDay[day] || (byDay[day] = new Set())).add(normalizeType_(String(adpRows[i][ADP.COMMENTS])));
  }
  return missedClockOutRows_(employees, punches);
}
/** PURE (Node-pinned) — one row per person who clocked in and did not clock
 *  out on any of their `days`; `yesterdayStr` names the day, or the days in
 *  order, joined ", ". `punches` is { id: { day: Set-like of punch types } }. */
function missedClockOutRows_(employees, punches) {
  const missed = [];
  Object.keys(punches || {}).forEach(function (id) {
    const e = employees[id];
    if (!e) return;
    const days = (e.days || []).filter(function (day) {
      const types = punches[id][day];
      return !!types && types.has('ClockIn') && !types.has('ClockOut');
    });
    if (!days.length) return;
    missed.push({ id: e.id, name: e.name, email: e.email, timezone: e.timezone, yesterdayStr: days.join(', ') });
  });
  return missed;
}
function sendDailyMissedPunchAlerts() {
  // Trigger handlers are top-level (required for time-based triggers) and
  // therefore reachable via google.script.run. Gate on caller-is-manager so a
  // logged-in rep can't fire this from the client. In a trigger context,
  // Session.getActiveUser() returns the installer (always a manager via
  // installAutomationTriggers' own check), so the gate is a no-op for triggers.
  assertManagerCaller_('sendDailyMissedPunchAlerts');
  return runAutomationJob_('MissedPunchAlerts', function () {
    // 26post R1: not on a weekend or a company holiday — and the next workday's
    // run answers for every day since (computeMissedClockOuts_'s daysBack).
    const day = mailRunToday_();
    if (!day.send) { stampDigestLastRun_('missedPunch', null, day.why); return mailSkippedOutcome_('sendDailyMissedPunchAlerts', day); }
    const missed = computeMissedClockOuts_(day.daysBack);
    // F-20 (2026-09-18): this job writes no audit row, so a dead trigger was
    // invisible — the heartbeat (stale > 26h) is the liveness signal, stamped
    // once the read succeeded and BEFORE the no-work early return.
    stampDigestLastRun_('missedPunch');
    if (missed.length === 0) {
      logDigestDelivery_('missedPunch', getManagerEmails_(), 'empty', 0, 'no missed clock-outs');   // G3
      Logger.log('No missed clock-outs.');
      return { outcome: automationOutcome_('ok') };
    }
    // MAIL-4 (cycle 23): a reminder or a summary that could not be sent used
    // to reach only the log, after the error had already been CLEARED — so the
    // run read clean. The outcome is settled after the sends (ST2: partial
    // while any send went out, failed when none did).
    let empFailed = 0, mgrFailed = false, mgrTried = false, lastSendError = '';
    const settle = function () {
      const p = [];
      if (empFailed) p.push(empFailed + ' of ' + missed.length + ' employee reminder(s) failed to send');
      if (mgrFailed) p.push('the manager summary failed to send');
      if (!p.length) return { missed: missed.length, outcome: automationOutcome_('ok') };
      const allFailed = empFailed === missed.length && (!mgrTried || mgrFailed);
      return { missed: missed.length, outcome: automationOutcome_(allFailed ? 'failed' : 'partial', p.join(' · ') + ' (' + lastSendError + ')') };
    };

    missed.forEach(emp => {
      if (notifyOff_(emp.email, 'missedPunchRep', 'missedPunchRep', 1)) return;   // 26post N
      try {
        appSendMail_({
          to: emp.email,
          subject: `⏰ Missing Clock-Out for ${emp.yesterdayStr}`,
          body:
            `Hi ${emp.name},\n\n` +
            `Our records show you clocked in on ${emp.yesterdayStr} (${tzAbbr_(emp.timezone)}) ` +
            `but didn't clock out. Please open the UMS Time Clock app and use the "Adjust" ` +
            `feature to record your clock-out time.\n\n` +
            `If you have any questions, please contact your manager.\n\n` +
            `— UMS Time Clock (automated)\n`,
          htmlBody: buildBrandedEmailHtml_('Missing clock-out',
            '<p style="margin:0 0 10px;">Hi ' + esc_(emp.name) + ',</p>' +
            '<p style="margin:0 0 12px;">Our records show you clocked in on <b>' + esc_(emp.yesterdayStr) + '</b> (' + esc_(tzAbbr_(emp.timezone)) + ') but didn\'t clock out. Use <b>Adjust</b> to record your clock-out time so your timesheet is right.</p>' +
            '<p style="margin:14px 0 0;color:' + CN_EMAIL_PALETTE.muted + ';">If you have any questions, please contact your manager.</p>',
            { accent: CN_EMAIL_PALETTE.warn, subLabel: 'Time Clock', statusLabel: 'Action needed',
              ctaUrl: safeWebAppUrl_('clock'), ctaLabel: 'Fix it in Time Clock' }),
        });
        logDigestDelivery_('missedPunchRep', emp.email, 'sent', 1, emp.yesterdayStr);   // E1 follow-ups
      } catch (e) {
        empFailed++; lastSendError = String((e && e.message) || e); Logger.log('Failed to email employee ' + emp.email + ': ' + lastSendError);
        logDigestDelivery_('missedPunchRep', emp.email, 'failed', 1, lastSendError);   // E1 follow-ups
      }
    });

    // #2 (INV-151): while the consolidated daily brief is on, the manager
    // summary rides the 8am brief instead — the EMPLOYEE reminders above are
    // never suppressed (the rep still needs the nudge to fix their punch).
    // F(cycle-8 M-11): suppression requires a LIVE brief heartbeat, not just the flag.
    // F30 (Cycle 28): …and only for a manager the brief REACHES. One who
    // turned the brief's email off is sent this summary as before the brief
    // (briefStandDown_ records the rest: 'suppressed', or 'off').
    const stand = briefStandDown_(managerBriefSuppressionActive_({ checkTrigger: true }), getManagerEmails_(), 'missedPunch', 'missedPunch', missed.length);   // G3
    if (stand.covered.length) Logger.log('Missed-punch manager summary: consolidated into the daily brief for ' + stand.covered.length + ' manager(s).');
    const recipients = notifyKeep_(stand.apart, 'missedPunch', 'missedPunch', missed.length);   // 26post N
    if (recipients.length > 0) {
      mgrTried = true;
      const list = missed.map(e =>
        `• ${e.name} (${e.id}) — ${e.email} — missed ${e.yesterdayStr} ${tzAbbr_(e.timezone)}`).join('\n');
      try {
        const listHtml = '<ul style="margin:0 0 12px;padding-left:18px;">' + missed.map(function (e) {
          return '<li style="margin:4px 0;">' + esc_(e.name) + ' (' + esc_(e.id) + ') — ' + esc_(e.email) +
                 ' — missed ' + esc_(e.yesterdayStr) + ' ' + esc_(tzAbbr_(e.timezone)) + '</li>';
        }).join('') + '</ul>';
        appSendMail_({
          to: recipients.join(','),
          subject: `⏰ Missed Clock-Outs — ${missed.length} employee(s)`,
          body:
            `The following employees clocked in but did not clock out:\n\n${list}\n\n` +
            `Each has been emailed a reminder to fix it via the Adjust feature.\n\n` +
            `Audit log:\nhttps://docs.google.com/spreadsheets/d/${getAdpSS_().getId()}/edit`,
          htmlBody: buildBrandedEmailHtml_(missed.length + ' missed clock-out(s)',
            '<p style="margin:0 0 10px;">The following employees clocked in but did not clock out:</p>' +
            listHtml +
            '<p style="margin:0 0 12px;color:' + CN_EMAIL_PALETTE.muted + ';">Each has been emailed a reminder to fix it via the Adjust feature.</p>' +
            '<p style="margin:0;"><a href="https://docs.google.com/spreadsheets/d/' + getAdpSS_().getId() + '/edit" style="color:' + CN_EMAIL_PALETTE.info + ';font-weight:600;">Open the audit log →</a></p>',
            { accent: CN_EMAIL_PALETTE.warn, subLabel: 'Time Clock',
              ctaUrl: safeWebAppUrl_('manage'), ctaLabel: 'Open the manager dashboard' }),
        });
        logDigestDelivery_('missedPunch', recipients, 'sent', missed.length, '');   // G3
      } catch (e) {
        mgrFailed = true; lastSendError = String((e && e.message) || e);
        Logger.log('Manager missed-punch digest email failed: ' + lastSendError);
        logDigestDelivery_('missedPunch', recipients, 'failed', missed.length, lastSendError);   // G3
      }
    }
    return settle();
  });
}
function runDailyExportCheck() {
  assertManagerCaller_('runDailyExportCheck');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('DailyExportCheck', function () {
    // F(cycle-8 M-1): export the morning AFTER the period completes, never on
    // its final day. The trigger fires at 12pm IST — mid-shift for both
    // offshore teams — so a period-end-day export silently omitted every punch
    // recorded later that day (the PH team's final-day ClockOut, an IST rep's
    // whole afternoon), and there was no catch-up run. Gating on YESTERDAY
    // being the period end guarantees the range is fully in the past when the
    // Timesheet is read. (The old gate fired on the last BUSINESS day of the
    // month / on biweeklyRange.end === today.)
    // 26post R1 (operator 2026-12-01): an export due on a weekend or a company
    // holiday WAITS for the next workday — it is never dropped. On a workday
    // the check answers for every morning since mail last went out (three on a
    // Monday), oldest first; each morning is looked at exactly once.
    const day = mailRunToday_();
    if (!day.send) { stampDigestLastRun_('exportCheck', null, day.why); return mailSkippedOutcome_('runDailyExportCheck', day); }
    const now = new Date();
    // Cycle 28 F68: sendAutomatedExport_ never throws — its own catch writes
    // the audit row and tries the "FAILED" email — so it SAYS how it ended and
    // the check ends through the run contract. Before this a failed export
    // returned nothing, the run was recorded `ok`, and when the mail itself
    // was what failed nobody was told. Every morning is still looked at.
    // FO-28-7 (operator 2026-12-11): a failed period export STAYS failed. The
    // export is attempted only on the morning after its period ends, so the
    // next morning's check had nothing to do, ended `ok`, and cleared the
    // stamp — a missing payroll export was on the health dot for a day. Each
    // failure is now recorded by period (EXPORT_OWED_PROP) and the check keeps
    // ending `failed`, naming it, until that period is exported.
    const failures = [];
    const results = [];
    const ran = function (cycle, range, res) {
      const failed = !!(res && res.failed);
      const message = failed ? String(res.message || 'an export failed') : '';
      // FO-28-12 (28post): owed means "nobody has this export". When only the
      // attachment failed, the managers were sent the finished Sheet and told
      // not to run it again — keeping it owed asked them, every day, to export
      // it by hand. This run still ends failed.
      results.push({ key: exportOwedKey_(cycle, range), failed: failed && !res.sheetSent, message: message });
      if (failed) failures.push(message);
    };
    for (let k = day.daysBack - 1; k >= 0; k--) {
      const today = new Date(now.getTime() - k * 86400000);
      const yesterday = new Date(today.getTime() - 86400000);   // no DST in CONFIG.TIMEZONE (Asia/Kolkata)
      const yestStr = fmtDate_(yesterday);
      if (fmtDate_(today).slice(8) === '01') {   // 1st of the month → prior month is complete
        const monthRange = getMonthRange_(yesterday);
        ran('Monthly', monthRange, sendAutomatedExport_('Monthly', monthRange, '📊 Monthly ADP Upload — India Team'));
      }
      const biweeklyRange = getCurrentBiweeklyRange_(yestStr);
      if (biweeklyRange && biweeklyRange.end === yestStr) {
        ran('Biweekly', biweeklyRange, sendAutomatedExport_('Biweekly', biweeklyRange, '📊 Biweekly Payroll Export — Philippines Team'));
      }
    }
    // F-20 (2026-09-18): the AdpExportAuto audit row lands only at a period
    // end, so the daily CHECK itself had no liveness signal — a dead trigger
    // meant a silently missing payroll export. The heartbeat is the signal:
    // it says the check RAN, which is true of a run whose export failed too.
    stampDigestLastRun_('exportCheck');
    // FO-28-7: this run's failures first (they are the news), then every
    // period an EARLIER run failed to export and nobody has exported since.
    const owed = exportOwedRecord_(results, fmtDateTz_(now, CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE));
    const earlier = exportOwedEarlier_(owed.map, results);
    const all = failures.concat(earlier);
    if (all.length) {
      return { failedExports: failures.length, owedExports: Object.keys(owed.map).length,
               outcome: automationOutcome_('failed', all.join(' · ')) };
    }
    // The list of failed periods could not be read, so this run cannot say
    // that nothing is owed: `idle` leaves a stamped failure as it stands
    // rather than clearing it on a guess (g128).
    if (owed.error) return { owedError: owed.error, outcome: automationOutcome_('idle') };
    return { outcome: automationOutcome_('ok') };   // ST2: an unexpected throw is recorded as failed by the contract
  });
}
/** PURE (Node-pinned) — FO-28-7: one period's key in the failed-export list. */
function exportOwedKey_(payCycle, range) {
  return String(payCycle || '') + '|' + String((range && range.start) || '') + '..' + String((range && range.end) || '');
}
/** PURE (Node-pinned) — the stored list as a map; anything else is empty. An
 *  entry with no well-formed key is dropped. */
function exportOwedParse_(str) {
  let m = null;
  try { m = JSON.parse(str || 'null'); } catch (_) { m = null; }
  const out = {};
  if (!m || typeof m !== 'object' || Array.isArray(m)) return out;
  Object.keys(m).forEach(function (k) {
    if (!/^[^|]*\|\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/.test(k)) return;
    const e = m[k] || {};
    out[k] = { at: String(e.at || ''), message: String(e.message || '') };
  });
  return out;
}
/** PURE (Node-pinned) — this run's results folded into the list: a failed
 *  export is added (the day it FIRST failed is kept), and an export of the
 *  same period that did not fail takes it out. At most EXPORT_OWED_MAX are
 *  kept — the newest by the day they failed. Returns a new map. */
function exportOwedFold_(owed, results, dayIso) {
  const out = {};
  Object.keys(owed || {}).forEach(function (k) { out[k] = owed[k]; });
  (results || []).forEach(function (r) {
    if (!r || !r.key) return;
    if (r.failed) out[r.key] = { at: (out[r.key] && out[r.key].at) || String(dayIso || ''), message: String(r.message || '').slice(0, 200) };
    else delete out[r.key];
  });
  const keys = Object.keys(out).sort(function (a, b) { return out[a].at < out[b].at ? 1 : out[a].at > out[b].at ? -1 : (a < b ? -1 : 1); });
  const kept = {};
  keys.slice(0, EXPORT_OWED_MAX).forEach(function (k) { kept[k] = out[k]; });
  return kept;
}
/** PURE (Node-pinned) — the failed periods a MANUAL export of start..end
 *  covers: the whole period lies inside the exported range (a manual export
 *  carries every pay cycle). Returns their keys. */
function exportOwedCovered_(owed, startDate, endDate) {
  return Object.keys(owed || {}).filter(function (k) {
    const r = k.slice(k.indexOf('|') + 1).split('..');
    return r.length === 2 && r[0] >= String(startDate || '') && r[1] <= String(endDate || '') && String(startDate || '') !== '';
  }).sort();
}
/** PURE (Node-pinned) — one failed period in a few words: "Biweekly
 *  2026-11-23 to 2026-12-06". */
function exportOwedLabel_(key) {
  const i = String(key).indexOf('|');
  const r = String(key).slice(i + 1).split('..');
  return String(key).slice(0, i) + ' ' + r[0] + ' to ' + (r[1] || '');
}
/** PURE (Node-pinned) — the periods an EARLIER run failed to export, in
 *  words, oldest first; one this run just failed is not said twice. */
function exportOwedEarlier_(owed, results) {
  const now = {};
  (results || []).forEach(function (r) { if (r && r.failed) now[r.key] = true; });
  return Object.keys(owed || {}).filter(function (k) { return !now[k]; })
    .sort(function (a, b) { return owed[a].at < owed[b].at ? -1 : owed[a].at > owed[b].at ? 1 : (a < b ? -1 : 1); })
    .map(function (k) {
      return exportOwedLabel_(k) + ' export failed' + (owed[k].at ? ' on ' + owed[k].at : '') +
        ' and has not been exported since — export that period by hand (Manage Time → ADP export) to clear this';
    });
}
/** Reads the failed-export list, folds this run in, and writes it back when
 *  it changed. Never throws: `{map, error}` — with `error` set the map is
 *  only what THIS run knows, and the caller must not read it as the whole. */
function exportOwedRecord_(results, dayIso) {
  let before = null, error = '';
  try {
    before = withAutomationErrorLock_(function () {
      const props = PropertiesService.getScriptProperties();
      const raw = props.getProperty(EXPORT_OWED_PROP);
      const was = exportOwedParse_(raw);
      const next = exportOwedFold_(was, results, dayIso);
      const str = JSON.stringify(next);
      if (!Object.keys(next).length) { if (raw != null) props.deleteProperty(EXPORT_OWED_PROP); }
      else if (str !== JSON.stringify(was) || raw == null) propSetBounded_(EXPORT_OWED_PROP, str);
      return next;
    });
  } catch (e) {
    error = String((e && e.message) || e) || 'unknown error';
    Logger.log('exportOwedRecord_: the failed-export list could not be read or written: ' + error);
  }
  return { map: before || exportOwedFold_({}, results, dayIso), error: error };
}
/** A manual export of start..end succeeded: take the failed periods it covers
 *  out of the list. Best-effort and never throws — the export itself is done.
 *  Returns the periods cleared, in words ([] when none, or when the list
 *  could not be read — the next daily check then still names them). */
function exportOwedClear_(startDate, endDate) {
  try {
    return withAutomationErrorLock_(function () {
      const props = PropertiesService.getScriptProperties();
      const raw = props.getProperty(EXPORT_OWED_PROP);
      if (raw == null) return [];
      const was = exportOwedParse_(raw);
      const gone = exportOwedCovered_(was, startDate, endDate);
      if (!gone.length) return [];
      gone.forEach(function (k) { delete was[k]; });
      if (Object.keys(was).length) propSetBounded_(EXPORT_OWED_PROP, JSON.stringify(was));
      else props.deleteProperty(EXPORT_OWED_PROP);
      return gone.map(exportOwedLabel_);
    });
  } catch (e) {
    Logger.log('exportOwedClear_: ' + ((e && e.message) || e));
    return [];
  }
}
function getMonthRange_(date) {
  const y = date.getFullYear(), m = date.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  return {
    start: `${y}-${String(m+1).padStart(2,'0')}-01`,
    end:   `${y}-${String(m+1).padStart(2,'0')}-${String(lastDay).padStart(2,'0')}`,
  };
}
function getCurrentBiweeklyRange_(todayStr) {
  const anchor = orgBiweeklyAnchor_(getEmployeeRosterRows_());   // F18 — the one org-anchor rule
  if (!anchor) return null;
  return biweeklyRangeFor_(anchor, todayStr);
}
/** PURE (E2, cycle 25 — extracted from getCurrentBiweeklyRange_ so the export
 *  and the pay-period close checklist share ONE period rule): the 14-day
 *  period containing `dayIso`, given the org anchor (a period END date). */
function biweeklyRangeFor_(anchor, dayIso) {
  const anchorMs = new Date(anchor + 'T00:00:00Z').getTime();
  const dayMs  = new Date(dayIso + 'T00:00:00Z').getTime();
  const daysDiff = Math.round((dayMs - anchorMs) / 86400000);
  const idx = Math.floor((daysDiff + 13) / 14);
  const endMs = anchorMs + idx * 14 * 86400000;
  const startMs = endMs - 13 * 86400000;
  return { start: isoFromUtc_(new Date(startMs)), end: isoFromUtc_(new Date(endMs)) };
}

// ── E2 (cycle 25): the pay-period close checklist (G1) + F19 ─────────────────
/** The PAYROLL predicate (F19, operator 2026-10-15). INV-183's empRosterEmail_
 *  decides who is a current employee; a payroll walk must ALSO see an
 *  offboarded rep (email cleared, row kept), because the ADP export selects
 *  punches by employee id and ships their last period. Returns the trimmed id
 *  or ''. Used ONLY by the close-out walks (the open-punch check, the close
 *  checklist) — every other roster walk stays on empRosterEmail_. */
function payrollSubjectId_(row) {
  return String((row && row[EMP.ID]) || '').trim();
}
/** PURE (Node-pinned): the periods the close checklist covers — for each pay
 *  cycle that has reps, the period that just ENDED and the current one, oldest
 *  first. Monthly is the calendar month; Biweekly the org-anchor 14-day period
 *  (biweeklyRangeFor_), or {error} when biweekly reps exist with no anchor. */
function payPeriodsForClose_(todayIso, cycles, biweeklyAnchor) {
  const out = [];
  if (cycles.Monthly) {
    const ym = todayIso.slice(0, 7);
    const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
    const lastDay = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
    const pad = (n) => (n < 10 ? '0' : '') + n;
    out.push({ cycle: 'Monthly', which: 'previous', start: py + '-' + pad(pm) + '-01', end: py + '-' + pad(pm) + '-' + pad(lastDay(py, pm)) });
    out.push({ cycle: 'Monthly', which: 'current', start: ym + '-01', end: ym + '-' + pad(lastDay(y, m)) });
  }
  if (cycles.Biweekly) {
    if (!biweeklyAnchor) {
      out.push({ cycle: 'Biweekly', which: 'current', error: 'No biweekly PayAnchor is set on the roster, so the biweekly pay period cannot be placed — set column ' +
        'PayAnchor on one biweekly row (the export needs it too).' });
    } else {
      const cur = biweeklyRangeFor_(biweeklyAnchor, todayIso);
      const prev = biweeklyRangeFor_(biweeklyAnchor, addDaysIso_(cur.start, -1));
      out.push({ cycle: 'Biweekly', which: 'previous', start: prev.start, end: prev.end });
      out.push({ cycle: 'Biweekly', which: 'current', start: cur.start, end: cur.end });
    }
  }
  return out;
}
/** PURE (Node-pinned) — P1 (operator 2026-11-05): the pay-week timesheet
 *  reminder for one rep's pay cycle on `todayIso`. cycle 'Biweekly' (the
 *  org-anchor 14-day period, biweeklyRangeFor_ — the export's own period) or
 *  'Monthly' (the calendar month); anchor: a biweekly period END; holidays:
 *  {iso: true}. The day: biweekly, the Monday of the period's final week;
 *  monthly, the last Monday with at least PAY_WEEK_MONTHLY_MIN_DAYS days left
 *  counting that Monday and the last day; then past a weekend or a company
 *  holiday to the next workday, never past the period's end. → null (a
 *  biweekly rep with no anchor — no period can be placed) or {cycle, start,
 *  end, remindOn, active (remindOn ≤ today ≤ end), periodKey}. */
function payWeekReminder_(cycle, todayIso, anchor, holidays) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(todayIso || ''))) return null;
  const dow = function (iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); };
  const mondayOnOrBefore = function (iso) { return addDaysIso_(iso, -((dow(iso) + 6) % 7)); };
  let start, end, base;
  if (String(cycle) === 'Biweekly') {
    if (!anchor) return null;
    const r = biweeklyRangeFor_(anchor, todayIso);
    start = r.start; end = r.end;
    base = mondayOnOrBefore(end);
  } else {
    const y = +todayIso.slice(0, 4), m = +todayIso.slice(5, 7);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    start = todayIso.slice(0, 7) + '-01';
    end = todayIso.slice(0, 7) + '-' + (last < 10 ? '0' : '') + last;
    base = mondayOnOrBefore(addDaysIso_(end, -(PAY_WEEK_MONTHLY_MIN_DAYS - 1)));
  }
  let remindOn = base;
  for (let n = 0; n < 14 && remindOn < end; n++) {
    const d = dow(remindOn);
    if (d !== 0 && d !== 6 && !(holidays && holidays[remindOn])) break;
    remindOn = addDaysIso_(remindOn, 1);
  }
  // The loop stops AT the end (base is never after it), so the day can never
  // pass the period — a bite-check showed a separate clamp here was dead code.
  return { cycle: String(cycle) === 'Biweekly' ? 'Biweekly' : 'Monthly', start: start, end: end, remindOn: remindOn,
    active: todayIso >= remindOn && todayIso <= end, periodKey: (String(cycle) === 'Biweekly' ? 'Biweekly' : 'Monthly') + ':' + start };
}
/** P1 — one rep's pay-week reminder for their own today: their cycle and
 *  anchor (getEmployeeInfo_'s empPayCycle_, the org anchor for biweekly) and
 *  the company calendar around today. A company calendar that cannot be read
 *  is the FEDERAL list (companyHolidayMap_), so the day can move past a
 *  federal holiday the company works — a day late, never a day nobody is told
 *  (FO-28-68). No holidays at all only if that fails too. */
function payWeekForEmp_(emp, todayIso) {
  let hol = {};
  try { hol = companyHolidayMap_(addDaysIso_(todayIso, -40), addDaysIso_(todayIso, 40)) || {}; } catch (e) { hol = {}; }
  return payWeekReminder_(emp && emp.payCycle, todayIso, emp && emp.payAnchor, hol);
}
/** PURE (Node-pinned) — P1: the human dates for the reminder ("Mon Nov 23",
 *  and a period as "Nov 1 – Nov 30"). */
function payWeekDateText_(iso, withDay) {
  const d = new Date(String(iso) + 'T12:00:00Z');
  if (isNaN(d.getTime())) return String(iso || '');
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  return (withDay ? day + ' ' : '') + mon + ' ' + d.getUTCDate();
}
/** PURE (Node-pinned) — P1: the Needs-you item for an active reminder, or
 *  null. Review opens Time / PTO; the client hides it for the period on Done. */
function payWeekTask_(pw) {
  if (!pw || !pw.active) return null;
  return { kind: 'payWeek', title: 'Check your timesheet',
    detail: 'Pay period ' + payWeekDateText_(pw.start) + ' \u2013 ' + payWeekDateText_(pw.end) + ' \u00b7 request any edits by ' + payWeekDateText_(pw.end, true),
    dueIso: pw.end, overdue: false, action: 'Review', periodKey: pw.periodKey,
    route: { tool: 'timeClock', tab: 'timeoff' } };
}
/** Trigger handler (hourly, via runHourlyJobs) — P1: on the reminder day, at
 *  PAY_WEEK_REMINDER_HOUR CENTRAL (CONFIG.MANAGER_TIMEZONE) — one time for
 *  everyone, inside working hours (operator 2026-11-06: "9am CST for all users
 *  to keep it uniform, and so they are able to make changes during work
 *  hours") — email every employee whose reminder day it is, by the Central
 *  date. Manager-gated like every handler (INV-44). Heartbeat first, so a dead
 *  trigger stays visible while the toggle is off; every send is a delivery
 *  row; the run ends through the outcome contract (ST2). */
function sendPayWeekReminders() {
  assertManagerCaller_('sendPayWeekReminders');
  return runAutomationJob_('PayWeekReminders', function () {
    stampDigestLastRun_('payWeek');
    // F28 (cycle 26): `ok`, not `idle`, while the toggle is off. `idle` leaves
    // a stamped failure as it is — so a send that failed the day before the
    // toggle was turned off stayed on the health dot with nothing left to
    // clear it. A job that is switched off has nothing wrong with it.
    if (!getFlag_('payWeekReminderEmail')) return { outcome: automationOutcome_('ok') };
    const tz = CONFIG.MANAGER_TIMEZONE;
    const now = new Date();
    // F28: AT OR AFTER the hour, with a record of who was sent to today. It
    // was an exact hour match with no record: one missed 9 am run (a lock
    // wait, a trigger hiccup, a failed send) and that pay period's reminder
    // was gone, silently — every later run that day was the wrong hour.
    if (parseInt(Utilities.formatDate(now, tz, 'H'), 10) < PAY_WEEK_REMINDER_HOUR) return { outcome: automationOutcome_('idle') };
    const today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
    const already = payWeekSentToday_(readPayWeekSent_(), today);
    const rows = getEmployeeRosterRows_();
    const orgAnchor = orgBiweeklyAnchor_(rows);
    let attempted = 0, sent = 0, failed = 0, lastError = '';
    const failedNames = [], sentNow = [];
    try {
      for (let r = 1; r < rows.length; r++) {
        const email = empRosterEmail_(rows[r]);
        if (!email) continue;
        const pc = empPayCycle_(rows[r], orgAnchor);
        const pw = payWeekForEmp_({ payCycle: pc.payCycle, payAnchor: pc.payAnchor }, today);
        if (!pw || pw.remindOn !== today) continue;
        if (already[String(email).toLowerCase()]) continue;   // sent by an earlier run today
        // 26post N: turned off — logged once and recorded as handled today, so
        // the hourly make-up runs do not log it again.
        if (notifyOff_(email, 'payWeek', 'payWeek', 1)) { sentNow.push(String(email).toLowerCase()); continue; }
        attempted++;
        const name = String(rows[r][EMP.NAME] || '').trim();
        try {
          appSendMail_(payWeekEmail_(email, name, pw));
          sent++; sentNow.push(String(email).toLowerCase());
          logDigestDelivery_('payWeek', email, 'sent', 1, pw.periodKey);
        } catch (e) {
          failed++; lastError = String((e && e.message) || e); failedNames.push(name || email);
          logDigestDelivery_('payWeek', email, 'failed', 1, lastError);
        }
      }
    } finally {
      // Written even when the walk throws part-way: whoever was sent to is
      // not sent to again by the next hour's run.
      if (sentNow.length) writePayWeekSent_(today, Object.keys(already).concat(sentNow));
    }
    if (failed) {
      // A failed send is tried again by the next hourly run today — it is not in the record.
      return { sent: sent, outcome: automationOutcome_(sent ? 'partial' : 'failed',
        failed + ' pay-week reminder email(s) failed to send (' + lastError + ') — they are tried again each hour today', failedNames) };
    }
    return { sent: sent, outcome: automationOutcome_(attempted ? 'ok' : 'idle') };
  });
}
/** PURE (Node-pinned; cycle 26 F28) — who has already been sent TODAY's
 *  pay-week reminder, from the stored record ({day, to: [emails]}) — a set
 *  keyed by lowercased address; empty for another day's record or none. */
function payWeekSentToday_(rec, todayIso) {
  const out = {};
  if (!rec || typeof rec !== 'object' || rec.day !== todayIso || !Array.isArray(rec.to)) return out;
  rec.to.forEach(function (e) { const k = String(e || '').trim().toLowerCase(); if (k) out[k] = true; });
  return out;
}
function readPayWeekSent_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(PAY_WEEK_SENT_PROP) || 'null'); }
  catch (e) { return null; }
}
/** Best-effort, never throws: a record that cannot be written costs a
 *  duplicate reminder at worst, never a lost one. One day only — the next
 *  remind day's write replaces it. */
function writePayWeekSent_(todayIso, emails) {
  try {
    const seen = {}, to = [];
    (emails || []).forEach(function (e) { const k = String(e || '').trim().toLowerCase(); if (k && !seen[k]) { seen[k] = 1; to.push(k); } });
    propSetBounded_(PAY_WEEK_SENT_PROP, JSON.stringify({ day: todayIso, to: to }), { mode: 'degrade', shrink: propShrinkStripFields_(['to']) });
  } catch (e) { try { console.warn('writePayWeekSent_ failed: ' + e.message); } catch (_) {} }
}
/** P1 — the reminder email (the shared branded chrome, a link to Time / PTO).
 *  It names the period and the last day only — no hours, no punches. */
function payWeekEmail_(email, name, pw) {
  const first = String(name || '').split(' ')[0] || 'there';
  const period = payWeekDateText_(pw.start) + ' \u2013 ' + payWeekDateText_(pw.end);
  const by = payWeekDateText_(pw.end, true);
  return {
    to: email,
    subject: 'Check your timesheet \u2014 pay period ends ' + by,
    body: 'Hi ' + first + ',\n\nThe pay period ' + period + ' ends ' + by + '. Please check your days in Time / PTO and request any edits before then.\n\n\u2014 UMS Team Tools (automated)\n',
    htmlBody: buildBrandedEmailHtml_('Check your timesheet',
      '<p style="margin:0 0 10px;">Hi ' + esc_(first) + ',</p>' +
      '<p style="margin:0 0 12px;">The pay period <b>' + esc_(period) + '</b> ends <b>' + esc_(by) + '</b>. Please check your days in Time / PTO and request any edits before then, so payroll is right the first time.</p>' +
      '<p style="margin:14px 0 0;color:' + CN_EMAIL_PALETTE.muted + ';">Everything looks right? Then there is nothing to do.</p>',
      { accent: CN_EMAIL_PALETTE.accent, subLabel: 'Time Clock', statusLabel: 'Pay week',
        ctaUrl: safeWebAppUrl_('timeoff'), ctaLabel: 'Open Time / PTO' }),
  };
}
/** PURE (Node-pinned): what stands between each period and a clean export.
 *  roster: [{id, name, payCycle, offboarded, timezone}] — every payroll subject.
 *  perDayByEmp: workedHoursByEmpForRange_'s per-day map. toRows / parRows: the
 *  TimeOffRequests / PunchAdjustRequests tabs (header row first). An open day
 *  is counted through `checkedThrough` = min(end, today − graceDays): a day
 *  still in progress is not a defect. `editable` = inside the Day Edit window
 *  (older days are hand-edit only). A pending request for an id no roster row
 *  carries goes to `orphans` — its pay cycle is unknown, so it cannot be put in
 *  a period, and dropping it would read as one less thing to close. */
function planPayPeriodClose_(roster, perDayByEmp, toRows, parRows, periods, todayIso, adjustWindowDays, graceDays, inferredByEmp, flagsByEmp) {
  const byId = {};
  (roster || []).forEach((r) => { byId[r.id] = r; });
  const checkedThroughMax = addDaysIso_(todayIso, -graceDays);
  const editableFrom = addDaysIso_(todayIso, -adjustWindowDays);
  const pending = [];   // {id, name, date, kind, label}
  const asked = {};     // FS1: 'id|date|type' → the HH:mm a pending confirm request names
  (toRows || []).slice(1).forEach((r) => {
    if (String(r[TO.STATUS]).toLowerCase().trim() !== 'pending') return;
    pending.push({ id: String(r[TO.EMP_ID]).trim(), name: String(r[TO.EMP_NAME]).trim(), date: normalizeDate_(r[TO.DATE]),
      kind: 'timeOff', label: String(r[TO.TYPE] || '').trim() });
  });
  (parRows || []).slice(1).forEach((r) => {
    if (String(r[PAR.STATUS]).toLowerCase().trim() !== 'pending') return;
    pending.push({ id: String(r[PAR.EMP_ID]).trim(), name: String(r[PAR.EMP_NAME]).trim(), date: normalizeDate_(r[PAR.DATE]),
      kind: 'adjust', label: String(r[PAR.PUNCH_TYPE] || '').trim() });
    // FS1 (cycle 26): a rep's pending CONFIRM request, by the time it names.
    if (parAction_(r[PAR.ACTION]) === 'confirm') {
      asked[payCloseAskKey_(String(r[PAR.EMP_ID]).trim(), normalizeDate_(r[PAR.DATE]), String(r[PAR.PUNCH_TYPE] || '').trim())] =
        normalizeTime_(r[PAR.REQ_TIME]).trim().substring(0, 5);
    }
  });
  const orphans = pending.filter((p) => p.date && !byId[p.id]);
  const out = (periods || []).map((per) => {
    if (per.error) return { cycle: per.cycle, which: per.which, error: per.error };
    const through = per.end < checkedThroughMax ? per.end : checkedThroughMax;
    const reps = {};
    const repOf = (emp) => (reps[emp.id] = reps[emp.id] || { id: emp.id, name: emp.name, offboarded: !!emp.offboarded,
      timezone: emp.timezone || '', openDays: [], pendingTimeOff: [], pendingAdjust: [] });
    (roster || []).forEach((emp) => {
      if (emp.payCycle !== per.cycle) return;
      const days = (perDayByEmp && perDayByEmp[emp.id]) || {};
      Object.keys(days).sort().forEach((d) => {
        if (d < per.start || d > through) return;
        const v = days[d];
        if (v !== TIMESHEET_DAY_INCOMPLETE && v !== TIMESHEET_DAY_ORPHAN) return;
        // F31: by the rep's own today when the caller gives one (Day Edit's frame).
        repOf(emp).openDays.push({ date: d, kind: v === TIMESHEET_DAY_INCOMPLETE ? 'no clock-out' : 'clock-out with no clock-in',
          editable: d >= (emp.todayIso ? addDaysIso_(emp.todayIso, -adjustWindowDays) : editableFrom) });
      });
    });
    pending.forEach((p) => {
      const emp = byId[p.id];
      if (!emp || emp.payCycle !== per.cycle || !p.date || p.date < per.start || p.date > per.end) return;
      repOf(emp)[p.kind === 'timeOff' ? 'pendingTimeOff' : 'pendingAdjust'].push({ date: p.date, label: p.label });
    });
    // FR1 (cycle 26): clock times set from app activity that nobody has
    // confirmed. They do not stand between the period and its export (the file
    // is the same either way), so they are NOT part of `ready` — they are a
    // list to check, and until now the export's own email was the first place
    // it was gathered. Whole period (start..end): a time is a time, in progress or not.
    const inferred = [];
    (roster || []).forEach((emp) => {
      if (emp.payCycle !== per.cycle) return;
      ((inferredByEmp && inferredByEmp[emp.id]) || []).forEach((x) => {
        if (!x || !x.date || x.date < per.start || x.date > per.end) return;
        // FS1: `requested` — the rep has asked for THIS time to be confirmed
        // and the request is still waiting. A request that names another time
        // (the time was changed since) is not one for this time: approving it
        // is refused, and the list must not say the rep vouched for what shows.
        inferred.push({ id: emp.id, name: emp.name, timezone: emp.timezone || '', date: x.date, type: x.type, time: x.time,
          editable: x.date >= (emp.todayIso ? addDaysIso_(emp.todayIso, -adjustWindowDays) : editableFrom),
          requested: asked[payCloseAskKey_(emp.id, x.date, x.type)] === x.time });
      });
    });
    inferred.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)));
    // FO-26-61 (26post): the days R17's rule flags (the Philippines team,
    // against the schedule), the whole period, like FR1's times — a list to
    // look at, NOT part of `ready`. `noLunch` is a day still without a lunch: a
    // lunch added from R18's suggestion makes it a day with one, and it leaves
    // the count. `flagsByEmp` null = not read (said on the card, never 0).
    const flagged = [];
    if (flagsByEmp) {
      (roster || []).forEach((emp) => {
        if (emp.payCycle !== per.cycle) return;
        const f = flagsByEmp[emp.id] || {};
        Object.keys(f).forEach((d) => {
          if (d < per.start || d > per.end) return;
          flagged.push({ id: emp.id, name: emp.name, timezone: emp.timezone || '', date: d,
            texts: f[d].map((x) => x.text), noLunch: f[d].some((x) => x.kind === 'noLunch'),
            editable: d >= (emp.todayIso ? addDaysIso_(emp.todayIso, -adjustWindowDays) : editableFrom) });
        });
      });
      flagged.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)));
    }
    const list = Object.keys(reps).map((k) => reps[k]);
    list.forEach((r) => {
      r.pendingTimeOff.sort((a, b) => (a.date < b.date ? -1 : 1));
      r.pendingAdjust.sort((a, b) => (a.date < b.date ? -1 : 1));
    });
    list.sort((a, b) => (b.openDays.length + b.pendingTimeOff.length + b.pendingAdjust.length) -
      (a.openDays.length + a.pendingTimeOff.length + a.pendingAdjust.length) || (a.name < b.name ? -1 : 1));
    const sum = (k) => list.reduce((n, r) => n + r[k].length, 0);
    const counts = { openDays: sum('openDays'), pendingTimeOff: sum('pendingTimeOff'), pendingAdjust: sum('pendingAdjust'),
      inferred: inferred.length, inferredRequested: inferred.filter((x) => x.requested).length,
      flagged: flagsByEmp ? flagged.length : null, noLunch: flagsByEmp ? flagged.filter((x) => x.noLunch).length : null };   // FO-26-61
    return { cycle: per.cycle, which: per.which, start: per.start, end: per.end, checkedThrough: through,
      reps: list, counts: counts, ready: !counts.openDays && !counts.pendingTimeOff && !counts.pendingAdjust,
      inferred: inferred.slice(0, PAY_CLOSE_INFERRED_LIST_MAX),
      flagged: flagsByEmp ? flagged.slice(0, PAY_CLOSE_FLAGGED_LIST_MAX) : [] };
  });
  return { periods: out, orphans: orphans.map((p) => ({ id: p.id, name: p.name, date: p.date, kind: p.kind, label: p.label })) };
}
/** PURE (Node-pinned) — FO-26-62: the past weekdays inside the dated periods
 *  (before `todayIso`) whose activity is not condensed — the days the close
 *  card's activity flags could not read. */
function payCloseUncondensed_(periods, condensed, todayIso) {
  const seen = {};
  (periods || []).forEach((p) => {
    for (let d = p.start; d <= p.end && d < todayIso; d = addDaysIso_(d, 1)) {
      const dow = new Date(d + 'T12:00:00Z').getUTCDay();
      if (dow !== 0 && dow !== 6 && !(condensed && condensed[d])) seen[d] = true;
    }
  });
  return Object.keys(seen).length;
}
/** PURE (FS1) — the key a pending confirm request and an inferred time meet on. */
function payCloseAskKey_(id, date, type) {
  return String(id) + '|' + String(date) + '|' + String(type);
}
/** G1 (cycle 25 E2) — MANAGER-gated, read-only, no lock: the pay-period close
 *  checklist behind Manage Time → Periodic. Every payroll subject (offboarded
 *  reps included — F19) with an open or incomplete day, or a pending time-off
 *  or punch-adjustment request, inside the period that just ended and the
 *  current one, per pay cycle. ONE Timesheet range read (the accrual's reader —
 *  a failed archive read THROWS, so a short read is never "ready to close"). */
function getPayPeriodClose() {
  try {
    const caller = getEmployeeInfo_();
    if (!caller || !caller.isManager) return { error: 'Manager access required.' };
    const rows = getEmployeeRosterRows_();
    const anchor = orgBiweeklyAnchor_(rows);
    const roster = [], cycles = {}, zones = {};
    const now = new Date();
    for (let i = 1; i < rows.length; i++) {
      const id = payrollSubjectId_(rows[i]);
      if (!id) continue;
      const pc = empPayCycle_(rows[i], anchor).payCycle;
      cycles[pc] = true;
      const tz = safeTimezone_(String(rows[i][EMP.TIMEZONE] || '').trim());
      // F31: Day Edit accepts a day by the REP's own today (managerSaveDay), so
      // "editable" is judged in that frame too.
      roster.push({ id: id, name: String(rows[i][EMP.NAME] || '').trim(), payCycle: pc,
        offboarded: !empRosterEmail_(rows[i]), timezone: tz, todayIso: fmtDateTz_(now, tz) });
      zones[tz] = true;
    }
    // F31 (cycle 26): "today" is the MANAGER's, the frame checkOpenPunches
    // uses with the same grace constant — it was CONFIG.TIMEZONE (India), a
    // day ahead from about 12:30 pm Central: the card called a period "(just
    // ended)" on its last afternoon, disagreed with the 8 am scan on what was
    // open, and said a day still inside the edit window was past it.
    const todayIso = fmtDateTz_(now, CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE);
    const periods = payPeriodsForClose_(todayIso, cycles, anchor);
    const dated = periods.filter((p) => !p.error);
    let perDayByEmp = {}, inferredByEmp = {}, punchDaysByEmp = {}, from = '', to = '', perDayWide = {}, wide = null;
    if (dated.length) {
      from = dated.reduce((m, p) => (p.start < m ? p.start : m), dated[0].start);
      to = dated.reduce((m, p) => (p.end > m ? p.end : m), dated[0].end);
      // FO-26-108: ONE read over the periods' whole weeks — overtime past 40 is
      // counted per Sunday–Saturday week — and the plan and the flags kept to
      // the periods' own span, as before.
      wide = payWholeWeeks_(from, to);
      const idx = workedHoursByEmpForRange_(wide.start, wide.end);
      perDayWide = idx.perDayByEmp;
      perDayByEmp = payDaysIn_(idx.perDayByEmp, from, to);
      inferredByEmp = idx.inferredByEmp || {};   // FR1 — the same one read (the plan keeps to each period)
      punchDaysByEmp = payDaysIn_(idx.punchDaysByEmp || {}, from, to);  // FO-26-61 — and again
    }
    const toRows = getOrCreateTimeOffSheet_().getDataRange().getValues();
    const parRows = getOrCreatePunchAdjustSheet_().getDataRange().getValues();
    // FO-26-61 (26post): the Philippines team's unusual punches (R17's rule,
    // against each rep's schedule), over the read above. Best-effort and SAID:
    // a failure is `flagsError` and the card says it could not check — never
    // "no flags" (INV-187). They do not hold up the export, like FR1's times.
    let flagsByEmp = null, flagsError = '', actRange = null, actError = '', phChecked = 0;
    if (dated.length) {
      // FO-26-62: the condensed app activity over the same span, ONE read of
      // ActivitySummary. A failed read leaves the schedule flags standing and
      // is said (`actError`) — never read as "no activity".
      try {
        const sumSheet = getAdpSS_().getSheetByName(ACTIVITY_SUMMARY_TAB);
        const sl = sumSheet ? sumSheet.getLastRow() : 0;
        actRange = activitySummaryRange_(sl >= 2 ? sumSheet.getRange(2, 1, sl - 1, 6).getValues() : [], from, to);
      } catch (e) { actRange = null; actError = e.message; }
      try {
        flagsByEmp = {};
        for (let i = 1; i < rows.length; i++) {
          if (!empIsPhTeam_(rows[i])) continue;
          const id = payrollSubjectId_(rows[i]);
          if (!id || !punchDaysByEmp[id]) continue;
          phChecked++;
          const tz = safeTimezone_(String(rows[i][EMP.TIMEZONE] || '').trim());
          const sched = empShiftSchedule_({ id: id, scheduleRaw: String(rows[i][EMP.SCHEDULE] || '').trim() }, tz);
          const repToday = fmtDateTz_(now, tz);
          const days = Object.keys(punchDaysByEmp[id]).sort().map((d) => punchFlagDayFromPm_(d, punchDaysByEmp[id][d], repToday)).filter(Boolean);
          const f = punchFlagsForDays_(days, sched, PUNCH_FLAG_RULES, punchFlagSkipDates_(id, toRows, from, to), actRange ? activityActByDate_(actRange, id) : null);
          if (Object.keys(f).length) flagsByEmp[id] = f;
        }
      } catch (e) { flagsByEmp = null; flagsError = e.message; }
    }
    const plan = planPayPeriodClose_(roster, perDayByEmp, toRows, parRows, periods, todayIso, CONFIG.ADJUST_WINDOW_DAYS, OPEN_PUNCH_GRACE_DAYS, inferredByEmp, flagsByEmp);
    // FO-26-108: each period's overtime and holiday hours, by the pay
    // statement's rules. Best-effort and SAID: a failed read is `payError`.
    let payError = '';
    if (wide) {
      try {
        const years = {};
        years[wide.start.substring(0, 4)] = 1; years[wide.end.substring(0, 4)] = 1;
        const holidays = payStmtHolidays_(Object.keys(years).map(function (y) { return getCompanyHolidays_(Number(y)); }), wide.start, wide.end);
        const otSheet = getAdpSS_().getSheetByName(OVERTIME_DAYS_TAB);
        const pays = payCloseOvertime_(roster, perDayWide, holidays, otSheet ? otSheet.getDataRange().getValues() : [], periods, todayIso, HOLIDAY_CREDIT_HOURS, empDateBoundsFrom_(rows));
        const undated = payCloseHolidayUndated_(roster, perDayWide, holidays, periods, todayIso, empDateBoundsFrom_(rows));   // Cycle 27 A1
        plan.periods.forEach(function (p, i) { if (!p.error) { p.pay = pays[i] || []; p.payUndated = undated[i] || []; } });
      } catch (e) { payError = e.message; }
    }
    // The dates listed are Timesheet dates — each in that rep's ROSTER timezone,
    // never CONFIG.TIMEZONE (the card said "Dates in IST" over Chicago dates).
    // One zone on the roster is named; more than one is said, not guessed.
    const zoneList = Object.keys(zones);
    return { periods: plan.periods, orphans: plan.orphans, todayIso: todayIso,
      flagsError: flagsError,   // FO-26-61 — '' when the flags were read
      payError: payError,       // FO-26-108 — '' when overtime and holidays were read
      holidayNotice: wide ? payrollHolidayNotice_() : '',   // F-09 (Cycle 28) — the federal list stood in for the company calendar
      holidayCreditHours: HOLIDAY_CREDIT_HOURS,
      // FO-26-62: the activity half — '' when ActivitySummary was read; and the
      // span's days that have no condensed activity yet (their activity is not read).
      actError: phChecked ? actError : '', actUncondensed: (phChecked && actRange) ? payCloseUncondensed_(dated, actRange.condensed, todayIso) : 0,
      adjustWindowDays: CONFIG.ADJUST_WINDOW_DAYS, graceDays: OPEN_PUNCH_GRACE_DAYS,
      tzAbbr: zoneList.length === 1 ? tzAbbr_(zoneList[0]) : '', tzMixed: zoneList.length > 1 };
  } catch (err) {
    return { error: err.message };
  }
}
/** Builds and emails one period's export. NEVER throws, and since Cycle 28 F68
 *  it RETURNS how it ended — `{failed: false}`, or `{failed: true, message}`
 *  for an export that was due and reached nobody — so runDailyExportCheck can
 *  end through the run contract. An export with nothing to send (`result.error`)
 *  is told to the managers by an email that is NOT best-effort: when that email
 *  fails, the catch below answers for it. */
function sendAutomatedExport_(payCycleFilter, range, subjectPrefix) {
  const recipients = getManagerEmails_();
  const rangeLabel = `${range.start}..${range.end}`;
  if (recipients.length === 0) {
    Logger.log('No manager emails configured — skipping ' + payCycleFilter + ' export.');
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'AdpExportAuto', rangeLabel, '', false, 0,
      `${payCycleFilter} skipped — no managers configured`);
    return { failed: true, message: automatedExportFailure_(payCycleFilter, range, 'no manager emails are configured (MANAGER_EMAILS), so it was sent to nobody', false, '') };
  }
  let createdSheet = null;   // C12 (cycle 10) — see the catch branch
  try {
    const result = generateExportSheet_(range.start, range.end, payCycleFilter);
    if (!result.error) createdSheet = result;
    // FO-28-6 (28post): an export that could not be BUILT (the cold archive
    // unreadable, no header rows) is a failed payroll export — it used to be
    // mailed as "Nothing to send" and end the check `ok`.
    if (result.error && !result.nothingToExport) throw new Error(result.error);
    if (result.error) {
      appSendMail_({
        to: recipients.join(','),
        subject: `${subjectPrefix}: ${result.error}`,
        body: `No export generated for ${range.start} to ${range.end}.\nReason: ${result.error}`,
        htmlBody: buildBrandedEmailHtml_('No export generated',
          '<p style="margin:0 0 12px;">No export was generated for <b>' + esc_(range.start) + '</b> to <b>' + esc_(range.end) + '</b>.</p>' +
          brandedKvRows_([['Reason', result.error]]),
          { accent: CN_EMAIL_PALETTE.warn, subLabel: 'Payroll', statusLabel: 'Nothing to send' }),
      });
      writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'AdpExportAuto', rangeLabel, '', false, 0,
        `${payCycleFilter} skipped — ${result.error}`);
      return { failed: false };
    }
    const xlsxUrl = `https://docs.google.com/spreadsheets/d/${result.fileId}/export?format=xlsx`;
    const blob = UrlFetchApp.fetch(xlsxUrl, {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    }).getBlob().setName(result.fileName + '.xlsx');

    appSendMail_({
      to: recipients.join(','),
      subject: `${subjectPrefix}: ${range.start} to ${range.end}`,
      body:
        `Attached: ADP-format export covering ${range.start} to ${range.end}.\n\n` +
        `Employees:  ${result.employeeCount} (${payCycleFilter})\n` +
        `Rows:       ${result.rowCount}\n` +
        (result.inferredCount ? `Inferred:   ${result.inferredCount} punch(es) set from app activity — ` +
          exportInferredLines_(result.inferred, result.inferredCount).join('; ') + '\n' : '') +
        (result.inferredConfirmedCount ? `Confirmed:  ${exportConfirmedLine_(result.inferredConfirmedCount)}\n` : '') +
        // 26post P2: holiday hours are entered in ADP by hand — listed here, never in the file.
        (result.holidayCredits && result.holidayCredits.length ? `Holidays:   enter in ADP by hand — ` + exportHolidayLines_(result.holidayCredits).join('; ') + '\n' : '') +
        (result.holidayError ? `Holidays:   ${result.holidayError}\n` : '') +
        (result.holidayNotice ? `Calendar:   ${result.holidayNotice}\n` : '') + '\n' +   // F-09 (Cycle 28)
        `Also accessible as a Google Sheet:\n${result.url}\n\n` +
        `— UMS Time Clock (automated)`,
      htmlBody: buildBrandedEmailHtml_('ADP export ready',
        '<p style="margin:0 0 12px;">Attached: ADP-format export covering <b>' + esc_(range.start) + '</b> to <b>' + esc_(range.end) + '</b> (.xlsx).</p>' +
        brandedKvRows_([
          ['Employees', result.employeeCount + ' (' + payCycleFilter + ')'],
          ['Rows', String(result.rowCount)],
        ].concat(result.inferredCount ? [['Inferred from app activity',
          exportInferredLines_(result.inferred, result.inferredCount).join('; ')]] : [])
          .concat(result.inferredConfirmedCount ? [['Confirmed by a manager', exportConfirmedLine_(result.inferredConfirmedCount)]] : [])
          .concat(result.holidayCredits && result.holidayCredits.length ? [['Holiday hours — enter in ADP by hand', exportHolidayLines_(result.holidayCredits).join('; ')]] : [])
          .concat(result.holidayError ? [['Holiday hours', result.holidayError]] : [])
          .concat(result.holidayNotice ? [['Holiday calendar', result.holidayNotice]] : [])) +   // F-09 (Cycle 28)
        '',
        { accent: CN_EMAIL_PALETTE.brand, subLabel: 'Payroll', statusLabel: 'Ready',
          ctaUrl: result.url, ctaLabel: 'Open as a Google Sheet' }),
      attachments: [blob],
    });
    Logger.log(`Automated ${payCycleFilter} export sent: ${result.rowCount} rows.`);
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'AdpExportAuto', rangeLabel, '', false, 0,
      `${payCycleFilter} sent: ${result.rowCount} rows → ${result.fileId}`);
    return { failed: false };
  } catch (err) {
    const why = String((err && err.message) || err);
    Logger.log(`sendAutomatedExport_(${payCycleFilter}) failed: ` + why);
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'AdpExportAuto', rangeLabel, '', false, 0,
      `${payCycleFilter} EXCEPTION: ${why}` + (createdSheet ? ` → Sheet created: ${createdSheet.fileId}` : ''));
    let mailError = '';
    try {
      appSendMail_({
        to: recipients.join(','),
        subject: `❌ ${subjectPrefix} FAILED`,
        // C12 (cycle 10): the export SHEET is usually already created when
        // this catch fires (the .xlsx Drive fetch is the realistic thrower) —
        // the old email said "run it manually" without mentioning the valid
        // sheet, so the manager re-ran and created a duplicate.
        body: `Automated export failed: ${why}\n\nRange: ${range.start} to ${range.end}\n\n` +
              (createdSheet
                ? `NOTE: the export Google Sheet WAS created successfully — only the .xlsx attachment step failed.\n` +
                  `Open it here (no need to re-run):\n${createdSheet.url}\n`
                : `Please run the export manually from the Manage tab in the UMS Time Clock app.`),
        htmlBody: buildBrandedEmailHtml_('Automated export failed',
          '<p style="margin:0 0 12px;">The automated export did not complete.</p>' +
          brandedKvRows_([
            ['Error', why],
            ['Range', range.start + ' to ' + range.end],
          ]) +
          (createdSheet
            ? '<p style="margin:14px 0 0;">The export Google Sheet <b>was created successfully</b> — only the .xlsx attachment step failed. ' +
              '<a href="' + esc_(createdSheet.url) + '" style="color:' + CN_EMAIL_PALETTE.brand + ';font-weight:600;">Open it →</a> (no need to re-run).</p>'
            : '<p style="margin:14px 0 0;color:' + CN_EMAIL_PALETTE.muted + ';">Please run the export manually from the Manage tab in the UMS Time Clock app.</p>'),
          { accent: CN_EMAIL_PALETTE.danger, subLabel: 'Payroll', statusLabel: 'Failed' }),
      });
    } catch (e) { mailError = String((e && e.message) || e) || 'unknown error'; }
    // FO-28-12: the Sheet exists and the managers have its link — the run is
    // still failed, but the period is not owed (runDailyExportCheck).
    return { failed: true, sheetSent: !!createdSheet && !mailError,
             message: automatedExportFailure_(payCycleFilter, range, why, !!createdSheet, mailError) };
  }
}
/** PURE (Node-pinned) — Cycle 28 F68: one failed export in words, for the run
 *  outcome (the health dot and the failure digest). It names the period, the
 *  cause, whether the export SHEET exists all the same (C12: do not re-run and
 *  duplicate it), and — the case nobody was told about before — that the
 *  failure email did not go out either. */
function automatedExportFailure_(payCycleFilter, range, why, sheetCreated, mailError) {
  return String(payCycleFilter) + ' export ' + range.start + ' to ' + range.end + ' failed: ' + String(why || 'unknown error').slice(0, 120) +
    (sheetCreated ? ' — the export Sheet WAS created (see the AuditLog row); only the attachment or the email failed' : '') +
    (mailError ? ' — and the failure email could not be sent either (' + String(mailError).slice(0, 80) + '), so this is the only notice'
               : '');
}
/** All overdue unsigned employee docs (status='issued' + requiresSignature +
 *  past dueAt). Returns [{ doc, empName }] with the FULL doc object so the
 *  caller can apply per-manager team scoping (empDocCanManagerSee_). Returns
 *  [] (never throws) when HR_DOCS_SS_ID is unset — the training portion of the
 *  digest must still send. */
function empDocsOverdueAll_(todayIso) {
  try {
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return [];
    const ssTz = getHrDocsSS_().getSpreadsheetTimeZone();
    const rows = sheet.getRange(2, 1, last - 1, EMPDOC_HEADERS.length).getValues();
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const d = empDocRowToObj_(rows[i], ssTz);
      if (!d.docId) continue;
      if (!(empDocNeedsAction_(d) && d.dueAt && todayIso > d.dueAt)) continue;
      const target = lookupEmployeeById_(d.empId);
      out.push({ doc: d, empName: target ? target.name : 'former employee', empEmail: target ? target.email : '' });
    }
    out.sort(function (x, y) {
      if (x.doc.dueAt !== y.doc.dueAt) return x.doc.dueAt < y.doc.dueAt ? -1 : 1;
      return x.empName.localeCompare(y.empName);
    });
    return out;
  } catch (e) {
    // HR-3 (cycle 23): an unreachable store is not "nothing overdue".
    Logger.log('empDocsOverdueAll_: HR docs store unavailable: ' + e.message);
    return hrSweepFailed_('unsigned documents', e);
  }
}
/** Branded reminder to ONE employee about their own overdue documents (v2 —
 *  the deadline reminds both sides). INV-105 — every field esc_'d, plain-text
 *  fallback. */
function sendEmployeeOverdueDocsEmail_(toEmail, empName, docs, todayIso) {
  const P = CN_EMAIL_PALETTE;
  const rows = docs.map(function (d) {
    const action = d.requiresSignature ? 'sign' : 'complete';
    return '<tr>' +
      '<td style="padding:6px 10px;color:' + P.ink + ';font-size:13px;"><strong>' + esc_(d.title) + '</strong> · ' + esc_(action) + '</td>' +
      '<td style="padding:6px 10px;font-family:\'IBM Plex Mono\',monospace;font-size:11px;color:' + P.warnDeep + ';white-space:nowrap;text-align:right;">due ' + esc_(d.dueAt) + '</td>' +
      '</tr>';
  }).join('');
  const html = '<p style="margin:0 0 4px;">Hi ' + esc_(empName) + ', these documents are past their due date and still need your attention.</p>' +
    '<table style="width:100%;border-collapse:collapse;">' + rows + '</table>' +
    '<p style="margin:14px 0 0;">Open the web app → <strong>Training &amp; Employee Docs → My Docs</strong> to complete them.</p>';
  const text = 'Hi ' + empName + ', these documents are overdue (as of ' + todayIso + '):\n' +
    docs.map(function (d) { return '  ' + d.title + ' (due ' + d.dueAt + ')'; }).join('\n') +
    '\n\nOpen the web app → Training & Employee Docs → My Docs to complete them.';
  const htmlBody = buildBrandedEmailHtml_('Documents need your attention', html,
    { accent: P.warnDeep, subLabel: 'Employee Docs', ctaUrl: safeWebAppUrl_('myDocs'), ctaLabel: 'Open My Docs' });
  appSendMail_({ to: toEmail, subject: '⏰ Your documents are overdue', body: text, htmlBody: htmlBody });
}

// ════════════════════════════════════════════════════════════════════════════
//  CONSOLIDATED MANAGER DAILY BRIEF (#2, INV-151)
//  ────────────────────────────────────────────────────────────────────────
//  One branded morning email (manager-tz 8am) replacing up to four separate
//  daily manager emails — the missed-punch summary, the urgent digest, the
//  training/docs/coaching overdue nudge, and the dept-request SLA reminder —
//  behind the `managerDailyBrief` feature flag (default OFF = every stream
//  behaves exactly as before). While ON, those four suppress their MANAGER
//  sends (each notes the suppression in its own handler); employee-facing
//  reminders, the WEEKLY training/review digests, and the automation-failure
//  watchdog (the independent silent-when-healthy watchdog — deliberately NOT
//  consolidated, so a dead brief trigger still gets reported) all send
//  unchanged. Data comes from the SAME factored computations the standalone
//  digests use (computeMissedClockOuts_, managerAggregateUrgent_,
//  trainOverdueForRoster_, empDocsOverdueAll_, coachUnackedAll_,
//  deptRequestsOverdueOpen_) — no parallel source to drift.
// ════════════════════════════════════════════════════════════════════════════
function generateExportSheet_(startDate, endDate, cycleFilter) {
  const sourceSheet = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
  const rows = sourceSheet.getDataRange().getValues();
  // A7 (cycle 13): this used to be `if (rows.length < 3) return {error}` — an
  // early return that fired BEFORE the F1 cold-archive read-through below, so
  // once INV-153 archival had drained the live tab a retroactive payroll export
  // refused with a misleading "no data" instead of reading the archive that
  // holds it. Only the HEADER is genuinely required from the live tab (the
  // export copies its two header rows verbatim); zero DATA rows is a legitimate
  // state that the archive can still satisfy.
  if (rows.length < 2) {
    return { error: 'The Timesheet tab has no header rows — the export cannot be built. ' +
                    'Check the ' + CONFIG.ADP_TAB + ' tab in the ADP spreadsheet.' };
  }

  let allowedIds = null;
  let employeeCount = 0;
  if (cycleFilter) {
    const empRows = getEmployeeRosterRows_();
    allowedIds = new Set();
    for (let i = 1; i < empRows.length; i++) {
      const cycle = String(empRows[i][EMP.PAY_CYCLE] || '').trim();
      const normCycle = cycle.toLowerCase() === 'biweekly' ? 'Biweekly' : 'Monthly';
      if (normCycle === cycleFilter) {
        allowedIds.add(String(empRows[i][EMP.ID]).trim());
      }
    }
    employeeCount = allowedIds.size;
    // FO-28-6: `nothingToExport` marks the two answers that are not a failure.
    if (employeeCount === 0) return { error: `No ${cycleFilter} employees configured.`, nothingToExport: true };
  }

  const matched = [];
  const seenIds = new Set();
  // TC2-9 (cycle 23 Batch 14): THE range reader (cycle-12 F1's read-through,
  // shared). TIMESHEET_ARCHIVE_DAYS (INV-153) MOVES old payroll rows to the
  // TimesheetArchive tab; before F1 a retroactive export (a payroll dispute, a
  // corrected period) silently produced a PARTIAL .xlsx with {success:true}.
  // The reader consults the archive whenever the window reaches what the
  // archive can hold — keyed on the archive's own reach, since one late
  // back-filled live row for an old date used to make the live tab look
  // complete — skips an archive row identical to a live one (INV-132: a
  // mid-run move can duplicate, and exporting it twice would overstate
  // payroll), and never provisions a tab (INV-133). The common case (current
  // period, inside the ≥120-day floor) never touches the archive.
  let read;
  try {
    read = timesheetRowsInRange_(startDate, endDate, { strict: true, liveValues: rows,
      keep: (r) => !allowedIds || allowedIds.has(String(r[ADP.EMP_ID]).trim()) });
  } catch (archErr) {
    // REFUSE rather than return a short file. Producing a partial payroll
    // export behind {success:true} is the exact F1 failure mode, so a broken
    // archive read must be loud even though it costs the manager a retry.
    console.warn('generateExportSheet_: archive read failed: ' + archErr.message);
    return { error: 'The Timesheet cold archive could not be read (' + archErr.message +
      '), and this date range reaches into it — the export would be incomplete. ' +
      'Re-try, or narrow the range to recent dates.' };
  }
  const liveCount = read.rows.length - read.archivedRows;   // live rows first, then archive rows
  const inferred = [];   // E2 — named BESIDE the file (the link, the email); the upload itself is untouched
  let inferredConfirmed = 0;   // DQ3 — an inferred time a manager confirmed as is: counted, not listed
  read.rows.forEach((r, n) => {
    const rowId = String(r[ADP.EMP_ID]).trim();
    if (!rowId && n >= liveCount) return;   // an archive row with no id was skipped before the move too
    seenIds.add(rowId);
    const cleaned = r.slice(0, 9);
    cleaned[ADP.COMMENTS] = '';
    matched.push(cleaned);
    if (adpRowInferred_(r)) inferred.push({ id: rowId, name: String(r[ADP.EMP_NAME] || ''), date: normalizeDate_(r[ADP.DATE]),
      time: normalizeTime_(r[ADP.TIME]).substring(0, 5), type: normalizeType_(String(r[ADP.COMMENTS])) });
    else if (adpRowConfirmed_(r)) inferredConfirmed++;
  });
  const archivedRowCount = read.archivedRows;

  if (matched.length === 0) {
    return { error: `No punches found between ${startDate} and ${endDate}` +
                    (cycleFilter ? ` for ${cycleFilter} employees.` : '.'), nothingToExport: true };
  }
  if (!cycleFilter) employeeCount = seenIds.size;
  // 26post P2 (operator 2026-12-09): the holiday credits in the range — typed
  // into ADP by hand, so they are LISTED beside the file, never in it. Every
  // rep on the roster today (and in the pay cycle, when filtered); a weekday
  // holiday credits HOLIDAY_CREDIT_HOURS. A calendar that could not be read is said.
  let holidayCredits = [], holidayLater = [], holidayError = '';
  try {
    // F39: "today" is the managers' day — the close card's (getPayPeriodClose).
    const hc = exportHolidayCredits_(getEmployeeRosterRows_(), allowedIds, startDate, endDate, fmtDateTz_(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE));
    holidayCredits = hc.credits; holidayLater = hc.later;
  } catch (e) { holidayError = 'Holiday credits could not be listed: ' + e.message; }

  matched.sort((a, b) => {
    const da = normalizeDate_(a[ADP.DATE]), db = normalizeDate_(b[ADP.DATE]);
    if (da !== db) return da.localeCompare(db);
    const ia = String(a[ADP.EMP_ID]), ib = String(b[ADP.EMP_ID]);
    if (ia !== ib) return ia.localeCompare(ib);
    return normalizeTime_(a[ADP.TIME]).localeCompare(normalizeTime_(b[ADP.TIME]));
  });

  const stamp = fmtDate_(new Date()).replace(/-/g,'') + '_' + fmtTime_(new Date()).replace(/:/g,'');
  const prefix = cycleFilter ? `${cycleFilter} ` : 'ADP ';
  const name = `${prefix}Upload ${startDate} to ${endDate} (${stamp})`;
  // F(H-2): createPinnedSpreadsheet_ pins the new spreadsheet's tz (+locale)
  // to the ADP sheet's. The rows below are raw getValues() output whose
  // DATE/TIME cells are Sheets-coerced Date objects (wall time in the ADP
  // sheet's tz); a bare SpreadsheetApp.create() inherits the SCRIPT tz
  // (America/Chicago), so a differing ADP-sheet tz shifted every exported
  // date/time on display — the payroll .xlsx could carry the previous
  // calendar day.
  const newSs = createPinnedSpreadsheet_(name);
  const sh = newSs.getActiveSheet();
  sh.setName('Timesheet');
  sh.getRange(1, 1, 2, 9).setValues(sheetSafeRows_([rows[0].slice(0, 9), rows[1].slice(0, 9)]));
  // TC-01 (cycle 23): a new spreadsheet is a FIXED 1000-row grid, and a bare
  // getRange(3, 1, matched.length, 9) threw once a period passed ~998 punch
  // rows — the automated run fell back to "export manually", which threw the
  // same way, and payroll stopped. appendRowsSafe_ grows the grid first (g145);
  // the two header rows above make its next free row exactly row 3.
  appendRowsSafe_(sh, matched);
  sh.getRange(1, 1, 1, 9).setFontWeight('bold');
  sh.setFrozenRows(2);
  SpreadsheetApp.flush();

  // The new Sheet is owned by the deployer (the web app runs as
  // USER_DEPLOYING); share it with the calling manager so the returned URL
  // opens without a Drive access request (L3). Best-effort — a sharing
  // failure never fails the export, and the deployer can always open it.
  try {
    const viewer = getActiveUserEmail_();
    const owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
    if (viewer && viewer !== owner) newSs.addEditor(viewer);
  } catch (shareErr) { console.warn('Export share failed: ' + shareErr.message); }

  return { fileId: newSs.getId(), url: newSs.getUrl(), fileName: name,
    rowCount: matched.length, employeeCount,
    // E2 (operator 2026-10-28): the punches a manager set from app activity.
    // NOT a tab in the file — the file is the ADP upload, kept exactly its
    // shape — but named beside it: the export link and the automated email.
    inferredCount: inferred.length, inferred: inferred.slice(0, EXPORT_INFERRED_LIST_MAX),
    inferredConfirmedCount: inferredConfirmed,   // DQ3
    holidayCredits: holidayCredits, holidayError: holidayError,   // 26post P2
    holidayLater: holidayLater,   // F39: weekday holidays in the range that have not happened yet
    // F-09 (Cycle 28, the operator 2026-12-17): the credits above are the
    // federal list's while the Company Holidays tab is absent, empty or
    // unreadable — said beside them, in the link and in the automated email.
    holidayNotice: payrollHolidayNotice_(),
    // F1: how many of rowCount came from the cold archive (0 in the normal
    // current-period case). Additive — existing callers ignore it.
    archivedRowCount: archivedRowCount };
}


// ════════════════════════════════════════════════════════════════════════════
//  TIMESHEET / CALENDAR BUILDERS
// ════════════════════════════════════════════════════════════════════════════
/** PURE (Node-pinned) — 26post P1: a day's adjusted punches that carry a
 *  reason, [{type, reason}] in row order, one per (type, reason). */
function adjReasonsOfDay_(punches) {
  const out = [], seen = {};
  (punches || []).forEach(function (p) {
    if (!p || !p.isAdjustment || !p.adjReason) return;
    const k = p.type + '|' + p.adjReason;
    if (seen[k]) return;
    seen[k] = 1;
    out.push({ type: p.type, reason: p.adjReason });
  });
  return out;
}
/** PURE (Node-pinned) — 26post P1: the company holidays inside [start, end],
 *  {date: name}, from the per-year lists getCompanyHolidays_ returns. */
function payStmtHolidays_(lists, start, end) {
  const out = {};
  (lists || []).forEach(function (list) {
    (list || []).forEach(function (h) {
      const d = h && String(h.date || '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d >= start && d <= end) out[d] = String(h.name || 'Company holiday');
    });
  });
  return out;
}
// ── 26post P2 (operator 2026-12-09): paid holidays and overtime ──────────────
// The rules are the operator's (00_config.js names them beside the constants).
/** PURE (Node-pinned) — the first day (Sunday) of `iso`'s pay week. */
function payWeekStart_(iso) {
  const t = new Date(String(iso) + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() - PAY_WORKWEEK_START_DOW + 7) % 7));
  return isoFromUtc_(t);
}
/** PURE (Node-pinned) — the last day (Saturday) of `iso`'s pay week. */
function payWeekEnd_(iso) {
  const t = new Date(payWeekStart_(iso) + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() + 6);
  return isoFromUtc_(t);
}
/** PURE (Node-pinned) — Monday to Friday: every rep's workdays (the operator: the whole team works M–F). */
function payIsWeekday_(iso) {
  const d = new Date(String(iso) + 'T12:00:00Z').getUTCDay();
  return d >= 1 && d <= 5;
}
/** PURE (Node-pinned) — each worked day's hours split into regular and
 *  overtime. `days` [{date, hours}] must cover WHOLE pay weeks (a week cut
 *  short undercounts the 40); `holidays` {date: name}; `marks` {date: true}.
 *  In date order within a week: a holiday's worked hours are all overtime; a
 *  marked weekday's hours past the day limit, a marked weekend day's all;
 *  what is left counts toward the weekly limit, and what passes it is
 *  overtime on the day it passes. Credited holiday hours are not in `days`, so
 *  they never count toward the 40. {date: {regular, overtime, why: []}}. */
function payOvertimeSplit_(days, holidays, marks, rules) {
  const r = rules || { dayHours: PAY_OVERTIME_DAY_HOURS, weekHours: PAY_OVERTIME_WEEKLY_HOURS };
  const round = function (n) { return Math.round(n * 100) / 100; };
  const byWeek = {};
  (days || []).forEach(function (d) {
    if (!d || typeof d.hours !== 'number' || !(d.hours > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.date || ''))) return;
    const wk = payWeekStart_(d.date);
    (byWeek[wk] = byWeek[wk] || []).push(d);
  });
  const out = {};
  Object.keys(byWeek).forEach(function (wk) {
    let cum = 0;
    byWeek[wk].sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (d) {
      const why = [];
      let ot = 0;
      if (holidays && holidays[d.date]) { ot = d.hours; why.push('holiday'); }
      else if (marks && marks[d.date]) {
        ot = payIsWeekday_(d.date) ? Math.max(0, d.hours - r.dayHours) : d.hours;
        if (ot > 0) why.push('marked');
      }
      let reg = d.hours - ot;
      if (cum + reg > r.weekHours) {
        const over = Math.min(reg, cum + reg - r.weekHours);
        if (over > 0) { reg -= over; ot += over; why.push('week'); }
      }
      cum += reg;
      out[d.date] = { regular: round(reg), overtime: round(ot), why: why };
    });
  });
  return out;
}
/** PURE (Node-pinned) — FO-26-108: each period's overtime and holiday hours
 *  per rep, by the pay statement's rules (payOvertimeSplit_ over whole weeks,
 *  payHolidayCredits_ up to today). `perDayByEmp` {id: {date: hours | marker}}
 *  must cover the periods' WHOLE weeks; `holidays` {date: name} likewise.
 *  `bounds` {id: {start, end}} (FO-26-109) limits who is credited a holiday,
 *  by payHolidayCovers_ (Cycle 27 A1 — an offboarded rep needs an EndDate).
 *  [{id, name, overtime, holiday}] per period index, reps with neither left out. */
function payCloseOvertime_(roster, perDayByEmp, holidays, marksRows, periods, todayIso, creditHours, bounds) {
  const r2 = function (n) { return Math.round(n * 100) / 100; };
  return (periods || []).map(function (per) {
    if (!per || per.error) return [];
    const upTo = per.end <= todayIso ? per.end : todayIso;
    const credits = payHolidayCredits_(holidays, per.start, upTo, creditHours);
    const out = [];
    (roster || []).forEach(function (emp) {
      if (emp.payCycle !== per.cycle) return;
      const days = [];
      const pd = (perDayByEmp && perDayByEmp[emp.id]) || {};
      Object.keys(pd).forEach(function (d) { if (typeof pd[d] === 'number') days.push({ date: d, hours: pd[d] }); });
      const split = payOvertimeSplit_(days, holidays, overtimeMarksFrom_(marksRows || [], emp.id, '0000-01-01', '9999-12-31'));
      let ot = 0;
      Object.keys(split).forEach(function (d) { if (d >= per.start && d <= per.end) ot += split[d].overtime; });
      const b = bounds && bounds[emp.id];
      const hol = credits.filter(function (c) { return payHolidayCovers_(b, emp.offboarded, c.date); }).reduce(function (s, c) { return s + c.hours; }, 0);   // Cycle 27 A1
      if (ot > 0 || hol > 0) out.push({ id: emp.id, name: emp.name, overtime: r2(ot), holiday: r2(hol) });
    });
    return out.sort(function (a, b) { return a.name.localeCompare(b.name); });
  });
}
/** PURE (Node-pinned) — FO-26-109: whether a person's roster dates cover a
 *  day. A blank start is "since before records began", a blank end "still
 *  here"; no bounds at all covers every day. */
function empDatesCover_(b, date) {
  if (!b) return true;
  if (b.start && date < b.start) return false;
  if (b.end && date > b.end) return false;
  return true;
}
/** PURE (Node-pinned) — Cycle 27 A1 (INV-530): whether a company holiday on
 *  `date` is credited to a person — the ONE rule the export's holiday list, the
 *  pay-period close card, the pay statement and Team Punches share. Inside their
 *  roster dates; and someone no longer on the roster only up to an EndDate —
 *  without one, when they left is not known, so they are never credited by
 *  default (the close card names them instead, `payCloseHolidayUndated_`). */
function payHolidayCovers_(bounds, offboarded, date) {
  if (offboarded && !(bounds && bounds.end)) return false;
  return empDatesCover_(bounds, date);
}
/** PURE (Node-pinned) — Cycle 27 A1: per close-card period, the people off the
 *  roster with NO EndDate who worked in the period while it credits a weekday
 *  holiday (up to today) — payHolidayCovers_ credits them nothing, and the card
 *  says so by name, with where to set the date. [[name]] per period index. */
function payCloseHolidayUndated_(roster, perDayByEmp, holidays, periods, todayIso, bounds) {
  return (periods || []).map(function (per) {
    if (!per || per.error) return [];
    const upTo = per.end <= todayIso ? per.end : todayIso;
    if (!payHolidayCredits_(holidays, per.start, upTo, 1).length) return [];
    const out = [];
    (roster || []).forEach(function (emp) {
      if (emp.payCycle !== per.cycle || !emp.offboarded) return;
      const b = bounds && bounds[emp.id];
      if (b && b.end) return;
      const pd = (perDayByEmp && perDayByEmp[emp.id]) || {};
      if (Object.keys(pd).some(function (d) { return d >= per.start && d <= per.end && typeof pd[d] === 'number'; })) out.push(emp.name);
    });
    return out.sort(function (a, b) { return a.localeCompare(b); });
  });
}
/** PURE (Node-pinned) — FO-26-108: a {id: {date: x}} map cut to [from, to]. */
function payDaysIn_(byEmp, from, to) {
  const out = {};
  Object.keys(byEmp || {}).forEach(function (id) {
    const m = {};
    Object.keys(byEmp[id] || {}).forEach(function (d) { if (d >= from && d <= to) m[d] = byEmp[id][d]; });
    out[id] = m;
  });
  return out;
}
/** PURE (Node-pinned) — FO-26-108: the Sunday that starts the week of `fromIso`
 *  and the Saturday that ends the week of `toIso` — the span overtime is
 *  counted over (payOvertimeSplit_ needs whole weeks). */
function payWholeWeeks_(fromIso, toIso) {
  const start = payWeekStart_(fromIso);
  const e = new Date(payWeekStart_(toIso) + 'T00:00:00Z');
  e.setUTCDate(e.getUTCDate() + 6);
  return { start: start, end: e.toISOString().slice(0, 10) };
}
/** PURE (Node-pinned) — the holiday credits in [start, end]: a company holiday
 *  on a weekday credits `hours`; a weekend holiday credits nothing. */
function payHolidayCredits_(holidays, start, end, hours) {
  return Object.keys(holidays || {}).filter(function (d) { return d >= start && d <= end && payIsWeekday_(d); }).sort()
    .map(function (d) { return { date: d, name: holidays[d], hours: hours }; });
}
/** PURE (Node-pinned) — a timesheet read over whole weeks, cut to the period:
 *  the period's days, and totals counted over them the way the builder counts. */
function payPeriodSlice_(ts, start, end) {
  const days = (ts.days || []).filter(function (d) { return d.date >= start && d.date <= end; });
  let totalHours = 0, daysWorked = 0, incompleteCount = 0;
  days.forEach(function (d) {
    if (typeof d.hoursWorked === 'number') { totalHours += d.hoursWorked; daysWorked++; }
    if (d.isIncomplete) incompleteCount++;
  });
  return Object.assign({}, ts, { startDate: start, endDate: end, days: days, totalHours: totalHours, daysWorked: daysWorked, incompleteCount: incompleteCount });
}
/** PURE (Node-pinned) — the marked days for one rep in [start, end] from the
 *  OvertimeDays rows: the LATEST row per date wins ("yes" marks, anything else
 *  clears). {date: true}. */
function overtimeMarksFrom_(rows, empId, start, end) {
  const latest = {};
  for (let i = 1; i < (rows || []).length; i++) {
    const r = rows[i];
    if (String(r[0] || '').trim() !== empId) continue;
    const d = normalizeDate_(r[1]);
    if (!d || d < start || d > end) continue;
    latest[d] = String(r[2] || '').trim().toLowerCase() === 'yes';
  }
  const out = {};
  Object.keys(latest).forEach(function (d) { if (latest[d]) out[d] = true; });
  return out;
}
/** A rep's marked days. No tab yet is "none marked"; a failed read THROWS —
 *  callers say so (never an unmarked week that reads as checked, g128). */
function overtimeMarksRead_(empId, start, end) {
  const sh = getAdpSS_().getSheetByName(OVERTIME_DAYS_TAB);
  if (!sh) return {};
  return overtimeMarksFrom_(sh.getDataRange().getValues(), empId, start, end);
}
/** Record a manager's overtime mark (or its removal) on a day: one row, plain
 *  text. The caller holds the ScriptLock (managerSaveDay). */
function overtimeMarkWrite_(empId, date, on, byEmail) {
  const ss = getAdpSS_();
  let sh = ss.getSheetByName(OVERTIME_DAYS_TAB);
  if (!sh) {
    sh = ss.insertSheet(OVERTIME_DAYS_TAB);
    appendRowsTextSafe_(sh, [OVERTIME_DAYS_HEADERS], OVERTIME_DAYS_TEXT_IDX);
    sh.setFrozenRows(1);
  }
  appendRowsTextSafe_(sh, [[empId, date, on ? 'yes' : 'no', String(byEmail || ''), fmtDate_(new Date()) + ' ' + fmtTime_(new Date())]], OVERTIME_DAYS_TEXT_IDX);
}
function buildTimesheetForEmployee_(emp, startDate, endDate) {
  // Cycle-9 L-1: shape-validate + span-cap the range — this was the only
  // range read with neither (every sibling caps: CN history 90d, metrics
  // range 92d, coverage 14d). The per-day while-loop below builds one object
  // per day, so a garbage/hostile range ('2000-01-01'…'9999-12-31') spun
  // ~2.9M iterations into the 6-min execution budget. 370 days covers every
  // legitimate caller (the client requests pay-period / month windows).
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(startDate)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(endDate)))
    return { error: 'Invalid date range (expected yyyy-MM-dd).' };
  if (startDate > endDate) return { error: 'Start date must be on or before end date.' };
  if (daysBetween_(startDate, endDate) > 370) return { error: 'Range too large (max ~1 year).' };
  const empTz = empTz_(emp);
  const todayStr = fmtDateTz_(new Date(), empTz);
  // TC2-9 (cycle 23 Batch 14): through THE range reader, so a period the cold
  // archive has moved reads whole (the pay statement, the timesheet view and
  // the manager's view of a rep). A failed archive read keeps the live rows and
  // is SAID (`archiveError`) — never a short period presented as complete.
  const read = timesheetRowsInRange_(startDate, endDate, { keep: (r) => String(r[ADP.EMP_ID]).trim() === emp.id });
  const byDate = {};
  read.rows.forEach((r) => {
    const rowDate = normalizeDate_(r[ADP.DATE]);
    const rawType = String(r[ADP.COMMENTS]);
    const type    = normalizeType_(rawType);
    if (!byDate[rowDate]) byDate[rowDate] = [];
    byDate[rowDate].push({ time: normalizeTime_(r[ADP.TIME]), type,
      isAdjustment: rawType.indexOf('ADJ-') === 0, inferred: adpRowInferred_(r),
      adjReason: adpRowAdjReason_(r) });   // 26post P1
  });

  let totalHours = 0, daysWorked = 0, incompleteCount = 0;
  const days = [];
  const cur = new Date(startDate + 'T12:00:00Z');
  const end = new Date(endDate + 'T12:00:00Z');
  while (cur <= end) {
    const dateStr = isoFromUtc_(cur);
    const local   = new Date(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate());
    const dow     = local.getDay();
    const punches = byDate[dateStr] || [];
    const pm = {}, adjMap = {}, infMap = {};
    // E2: a clock slot shows its LAST row (punchDayAdd_), so that row's mark is the slot's.
    punches.forEach(p => { punchDayAdd_(pm, p.type, p.time); adjMap[p.type] = adjMap[p.type] || p.isAdjustment;
      if (p.type === 'ClockIn' || p.type === 'ClockOut') infMap[p.type] = !!p.inferred; });

    let hoursWorked = null, isIncomplete = false, inProgress = false;
    if (pm.ClockIn) {
      if (pm.ClockOut) {
        hoursWorked = calcHours_(pm.ClockIn, pm.ClockOut, pm.LunchOut || null, pm.LunchIn || null);
        // A3: a null (unparseable time cell) reads as an INCOMPLETE day rather
        // than adding NaN to the period total — `totalHours += NaN` used to
        // turn the whole timesheet's total into NaN off one bad cell.
        if (hoursWorked === null) { isIncomplete = true; incompleteCount++; }
        else { totalHours += hoursWorked; daysWorked++; }
      } else if (dateStr === todayStr) inProgress = true;
        else if (dateStr < todayStr) { isIncomplete = true; incompleteCount++; }
    }

    days.push({
      date: dateStr,
      dayLabel: `${DAY_ABBR[dow]}, ${MONTH_NAMES[local.getMonth()].slice(0,3)} ${local.getDate()}`,
      isWeekend: dow === 0 || dow === 6,
      isToday: dateStr === todayStr, isFuture: dateStr > todayStr,
      hasData: punches.length > 0,
      clockIn: pm.ClockIn || null,    adjClockIn: !!adjMap.ClockIn,
      infClockIn: !!(pm.ClockIn && infMap.ClockIn),     // E2 — inferred from app activity
      lunchOut: punchFirst_(pm.LunchOut),  adjLunchOut: !!adjMap.LunchOut,
      lunchIn: punchFirst_(pm.LunchIn),    adjLunchIn: !!adjMap.LunchIn,
      // Every break pair, in the order calcHours_ deducts them. Additive:
      // the two scalars above still carry the first stamp for older clients.
      breaks: breakPairs_(pm.LunchOut, pm.LunchIn, timeToMins_(pm.ClockIn))
        .map(b => ({ out: b.out, in: b.in })),
      // T1 (cycle 22): the leave with no return yet — Day Edit renders it as
      // a half row so a save round-trips it instead of deleting it.
      openBreak: breakOpenLeave_(pm.LunchOut, pm.LunchIn, timeToMins_(pm.ClockIn)),
      // Follow-on to T1: every OTHER unpaired stamp (damage). Day Edit shows
      // each as a half row the save refuses, so none is deleted unseen.
      strayBreaks: breakStrays_(pm.LunchOut, pm.LunchIn, timeToMins_(pm.ClockIn)),
      clockOut: pm.ClockOut || null,  adjClockOut: !!adjMap.ClockOut,
      infClockOut: !!(pm.ClockOut && infMap.ClockOut),  // E2
      hoursWorked, isIncomplete, inProgress,
      adjReasons: adjReasonsOfDay_(punches),   // 26post P1 — why the day's adjusted punches changed
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return { startDate, endDate, days, totalHours, daysWorked, incompleteCount,
    payCycle: emp.payCycle, payAnchor: emp.payAnchor, timezone: empTz,
    archivedRows: read.archivedRows, archiveError: read.archiveError };   // TC2-9 — additive
}
function buildCalendarForEmployee_(emp, year, month) {
  const empTz = empTz_(emp);
  const todayStr = fmtDateTz_(new Date(), empTz);
  const monthStr  = String(month).padStart(2,'0');
  const lastDay   = new Date(year, month, 0).getDate();
  const startDate = `${year}-${monthStr}-01`;
  const endDate   = `${year}-${monthStr}-${String(lastDay).padStart(2,'0')}`;
  // TC2-9 (cycle 23 Batch 14): through THE range reader — an archived month
  // shows its worked days and hours; a failed archive read is SAID.
  const read = timesheetRowsInRange_(startDate, endDate, { keep: (r) => String(r[ADP.EMP_ID]).trim() === emp.id });
  const workedDates = new Set();
  // Group punches per date so we can compute hours per day
  const punchesByDate = {};
  read.rows.forEach((r) => {
    const rowDate = normalizeDate_(r[ADP.DATE]);
    const type = normalizeType_(String(r[ADP.COMMENTS]));
    const time = normalizeTime_(r[ADP.TIME]);
    if (!punchesByDate[rowDate]) punchesByDate[rowDate] = {};
    punchDayAdd_(punchesByDate[rowDate], type, time);
    if (type === 'ClockIn') workedDates.add(rowDate);
  });
  // Compute hours per worked date (when both ClockIn and ClockOut are present)
  const hoursByDate = {};
  Object.keys(punchesByDate).forEach(dateStr => {
    const p = punchesByDate[dateStr];
    if (p.ClockIn && p.ClockOut) {
      // A3: leave an unparseable day OUT of the map (calendar shows no hours
      // badge) rather than writing NaN into it.
      const h = calcHours_(p.ClockIn, p.ClockOut, p.LunchOut || null, p.LunchIn || null);
      if (h !== null) hoursByDate[dateStr] = h;
    } else if (p.ClockIn && dateStr === todayStr) {
      hoursByDate[dateStr] = 'inProgress';
    }
  });
  const toRows = getOrCreateTimeOffSheet_().getDataRange().getValues();
  const showTeammateType = getFlag_('showTeammateType');  // hoisted — avoid a Script-Property read per teammate
  const timeOffRequests = [], teammates = [];
  for (let i = 1; i < toRows.length; i++) {
    const rowId   = String(toRows[i][TO.EMP_ID]).trim();
    const rowDate = normalizeDate_(toRows[i][TO.DATE]);
    // F5 (cycle 18) — TRIM as well as lowercase. Every sibling TO.STATUS reader
    // trims (INV-183); this one did not, so a padded cell fell through the
    // teammate filter below AND rode to the client raw, where the calendar's
    // `st === 'approved'` cell-class test missed it and painted a rep's own
    // APPROVED day as pending. The trimmed value is what ships, so the client
    // comparison and the server filter can no longer disagree.
    const status  = String(toRows[i][TO.STATUS]).trim();
    if (rowDate < startDate || rowDate > endDate) continue;
    const statusL = status.toLowerCase();
    if (rowId === emp.id) {
      timeOffRequests.push({ date: rowDate, type: String(toRows[i][TO.TYPE]),
        notes: String(toRows[i][TO.NOTES]), status,
        // Doubles as the cancelTimeOffRequest match key — normalized like the
        // matcher (M1).
        submittedAt: normalizeAuditTs_(toRows[i][TO.SUBMITTED_AT]) });
    } else {
      if (statusL !== 'pending' && statusL !== 'approved') continue;
      teammates.push({ date: rowDate, name: String(toRows[i][TO.EMP_NAME]),
        type: showTeammateType ? String(toRows[i][TO.TYPE]) : 'Off', status });
    }
  }
  const cutoff = (() => {
    let y = year, m = month - 3; while (m < 1) { m += 12; y--; }
    return `${y}-${String(m).padStart(2,'0')}-01`;
  })();
  const allRequests = [];
  for (let i = 1; i < toRows.length; i++) {
    const rowId = String(toRows[i][TO.EMP_ID]).trim();
    const rowDate = normalizeDate_(toRows[i][TO.DATE]);
    if (rowId !== emp.id || rowDate < cutoff) continue;
    allRequests.push({
      date: rowDate, type: String(toRows[i][TO.TYPE]),
      notes: String(toRows[i][TO.NOTES]),
      status: String(toRows[i][TO.STATUS]),
      submittedAt: normalizeAuditTs_(toRows[i][TO.SUBMITTED_AT]),
    });
  }
  allRequests.sort((a, b) => b.date.localeCompare(a.date));
  const holidays = getCompanyHolidays_(year).filter(h => h.date >= startDate && h.date <= endDate);
  // MTD accrual preview — see the field comment on ptoAccrualMtd below.
  let ptoAccrualMtd = null;
  if (emp.ptoAccrualPerBasis && todayStr >= startDate && todayStr <= endDate) {
    let mtdHours = 0;
    Object.keys(hoursByDate).forEach((d) => {
      const v = hoursByDate[d];
      if (typeof v === 'number' && d <= todayStr) mtdHours += v;
    });
    const earned = accrualDaysForHours_(mtdHours, emp.ptoAccrualPerBasis,
      CONFIG.PTO_ACCRUAL_BASIS_HOURS, CONFIG.PTO_HOURS_PER_DAY);
    if (earned) ptoAccrualMtd = { hours: +mtdHours.toFixed(2), days: earned.days };
  }
  return {
    year, month, monthName: `${MONTH_NAMES[month-1]} ${year}`,
    lastDay, firstDayOfWeek: new Date(year, month - 1, 1).getDay(),
    workedDates: [...workedDates], workedHoursByDate: hoursByDate,
    archiveError: read.archiveError,   // TC2-9 — additive; '' when the archive read (or was not needed)
    timeOffRequests, teammates, holidays, allRequests,
    today: todayStr, timezone: empTz,
    ptoEnabled: !!(getFlag_('enablePtoTracking') && emp.ptoEnabled),
    annualLeave: emp.annualLeave,
    sickLeave:   emp.sickLeave,
    annualLeaveMax: CONFIG.ANNUAL_LEAVE_MAX || 15,
    sickLeaveMax:   CONFIG.SICK_LEAVE_MAX   || 10,
    // Accrual (operator 2026-08-19): the column-Q rate in its REAL terms —
    // PTO hours per basis hours worked — plus the conversion the credit uses.
    // null rate = lump-grant rep, the fixed-allotment tile.
    ptoAccrualPer80: emp.ptoAccrualPerBasis || null,
    ptoAccrualBasisHours: CONFIG.PTO_ACCRUAL_BASIS_HOURS,
    ptoHoursPerDay: CONFIG.PTO_HOURS_PER_DAY,
    // Month-to-date EARNING preview, from the punches this calendar already
    // read — no extra sheet access. Only when the VIEWED month is the current
    // one (the balance is current, so an MTD line for a past month browsed
    // through would be a different month's number beside today's balance).
    // Not a credit: the trigger credits in arrears on the 1st.
    ptoAccrualMtd: ptoAccrualMtd,
    // P1: the pay-week reminder for the rep's own today (the calendar's banner
    // in the same window as the Needs-you item); null outside it.
    payWeek: (function () { try { const pw = payWeekForEmp_(emp, todayStr); return pw && pw.active ? pw : null; } catch (e) { return null; } })(),
  };
}


// ════════════════════════════════════════════════════════════════════════════
//  US HOLIDAYS
// ════════════════════════════════════════════════════════════════════════════
/** Case-insensitive, trimmed validity check for a time-off Type — mirrors
 *  getLeaveDeduction_'s matching semantics so the two never disagree. */
function isValidTimeOffType_(type) {
  const t = String(type || '').toLowerCase().trim();
  if (!t) return false;
  return TIME_OFF_TYPES.some(function (k) { return k.toLowerCase() === t; });
}
/** True when the employee already has a Pending or Approved time-off
 *  request for `date` (yyyy-MM-dd). Used to block duplicate same-date
 *  requests: INV-03's transition guard is per-row, so two sibling rows for
 *  one day would each deduct on approval and double-charge the balance (H1).
 *  Denied/cancelled rows never deducted, so they don't block a re-request. */
/**
 * Is this rep on APPROVED time off on `dateIso`, and for which part of the
 * day? (cycle-18 F2; the part since cycle 22 T5.) Returns 'full' / 'morning' /
 * 'afternoon' / null.
 *
 * BOUNDED on purpose: `getEmployeeState` is the app's hottest endpoint (boot,
 * every punch via the recordPunch wrapper, the reminder ticker's <=1/10min
 * refresh), so this reads the three columns it needs — EmpId / Date / Status —
 * not the full row (the INV-46 discipline). Status is compared NORMALIZED
 * (INV-183); the date is coercion-recovered (INV-29).
 *
 * Best-effort by construction: any read failure returns FALSE, i.e. "not known
 * to be off". That is the safe direction here — the ONLY consumer is the
 * reminder ticker, and a false NEGATIVE costs a reminder on a day off (the
 * pre-fix behaviour), while a false POSITIVE would silence a real reminder for
 * a rep who IS working.
 */
function empTimeOffToday_(empId, dateIso) {
  try {
    const sheet = getOrCreateTimeOffSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return null;
    const width = Math.max(TO.DATE, TO.STATUS, TO.EMP_ID, TO.TYPE) + 1;
    const rows = sheet.getRange(2, 1, lastRow - 1, width).getValues();
    const id = String(empId).trim();
    const kinds = [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][TO.EMP_ID]).trim() !== id) continue;
      if (normalizeDate_(rows[i][TO.DATE]) !== dateIso) continue;
      if (String(rows[i][TO.STATUS] || '').trim().toLowerCase() === 'approved') kinds.push(timeOffDayKind_(rows[i][TO.TYPE]));
    }
    return timeOffKindsCombine_(kinds);
  } catch (e) {
    Logger.log('empTimeOffToday_ failed: ' + e.message);
    return null;
  }
}
/** PURE (T5, cycle 22) — which part of the day an approved time-off TYPE
 *  covers: 'morning' / 'afternoon' for the two half-day types, otherwise
 *  'full'. A half day used to count as a whole day off everywhere it was read. */
function timeOffDayKind_(type) {
  const t = String(type || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (/^half day ?- ?morning$/.test(t)) return 'morning';
  if (/^half day ?- ?afternoon$/.test(t)) return 'afternoon';
  return 'full';
}
/** PURE — one day's approved kinds, combined: any 'full', or both halves,
 *  is a full day; a single half stays that half; none is null. */
function timeOffKindsCombine_(kinds) {
  const k = kinds || [];
  if (!k.length) return null;
  if (k.indexOf('full') >= 0 || (k.indexOf('morning') >= 0 && k.indexOf('afternoon') >= 0)) return 'full';
  return k[0];
}
/** Today's PENDING punch-adjustment requests for one rep (operator
 *  2026-08-31). Until this shipped a submitted request was visible ONLY inside
 *  the Adjust modal — close it and the Clock view showed no trace, so a rep who
 *  had already asked for a fix saw a bare "Clock In" button and the natural
 *  next move was to punch again "to be safe". (That second punch is not lost —
 *  writeAdjustPunchForEmployee_ updates the existing row on approval — but
 *  nobody was told that is what would happen.)
 *
 *  Scoped to TODAY because the chip lives beside today's punch buttons; the
 *  Adjust modal still lists every pending request. READ-ONLY and bounded (the
 *  empTimeOffToday_ precedent — a projected range, never getDataRange), and it
 *  NEVER provisions the tab: a deployment with no adjustment requests yet must
 *  not have getEmployeeState create a sheet. Best-effort — a failed read
 *  yields [], which is exactly the pre-fix behaviour, never worse. */
function empPendingAdjustments_(empId, dateIso) {
  try {
    const sheet = getAdpSS_().getSheetByName(CONFIG.PUNCH_ADJUST_TAB);
    if (!sheet) return [];
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];
    const width = Math.max(PAR.EMP_ID, PAR.DATE, PAR.PUNCH_TYPE, PAR.REQ_TIME, PAR.STATUS, PAR.ACTION) + 1;
    const rows = sheet.getRange(2, 1, lastRow - 1, width).getValues();
    const id = String(empId).trim();
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][PAR.EMP_ID]).trim() !== id) continue;
      if (normalizeDate_(rows[i][PAR.DATE]) !== dateIso) continue;
      // Status is normalized at the ONE read (the TO/DR.STATUS family) — a
      // hand-edited " Pending " cell must not read as a decided request.
      if (String(rows[i][PAR.STATUS] || '').trim().toLowerCase() !== 'pending') continue;
      out.push({
        punchType: String(rows[i][PAR.PUNCH_TYPE] || '').trim(),
        time: normalizeTime_(rows[i][PAR.REQ_TIME]).trim().substring(0, 5),
        // B3: additive. A pending RESUME must not read as "Clock Out 19:30" —
        // that is the punch it converts, not the one it adds. An older client
        // ignores the field and renders as before.
        action: parAction_(rows[i][PAR.ACTION]),
        endTime: parEndTime_(rows[i]),   // T3
        breakIntent: breakIntentNorm_(rows[i][PAR.BREAK_TARGET]),   // TC-02 — what a break request means
      });
    }
    return out;
  } catch (e) {
    Logger.log('empPendingAdjustments_ failed: ' + e.message);
    return [];
  }
}
function hasActiveTimeOffOnDate_(sheet, empId, date, excludeRowIndex) {
  return !!timeOffActiveDates_(sheet.getDataRange().getValues(), empId, excludeRowIndex)[date];
}
/** PURE (Node-pinned; F62, cycle 25) — every date the rep holds a Pending or
 *  Approved time-off row on, from ONE read of the tab: {date: true}. The
 *  range submit asked `hasActiveTimeOffOnDate_` once per day, a full-tab read
 *  each, inside the lock. `excludeRowIndex` (getDataRange indexing — cycle-11
 *  M-1) leaves out the row being re-checked. */
function timeOffActiveDates_(rows, empId, excludeRowIndex) {
  const out = {};
  const id = String(empId).trim();
  for (let i = 1; i < (rows || []).length; i++) {
    if (excludeRowIndex !== undefined && i === excludeRowIndex) continue;
    if (String(rows[i][TO.EMP_ID]).trim() !== id) continue;
    const st = String(rows[i][TO.STATUS]).toLowerCase().trim();
    if (st === 'pending' || st === 'approved') out[normalizeDate_(rows[i][TO.DATE])] = true;
  }
  return out;
}
function getLeaveDeduction_(type) {
  const t = String(type).toLowerCase().trim();
  if (t === 'sick leave') return { bucket: 'sick', days: 1.0 };
  if (t === 'half day - morning' || t === 'half day - afternoon')
    return { bucket: 'annual', days: 0.5 };
  if (t === 'unpaid leave') return { bucket: null, days: 0 };
  // Full Day, Personal Day, Other → annual full day
  return { bucket: 'annual', days: 1.0 };
}
/**
 * Adds delta to the employee's leave bucket. Pass negative delta to deduct.
 * Returns the new balance, or null if PTO disabled / employee not found / bucket null.
 */
function adjustLeaveBalance_(empId, bucket, delta) {
  if (!getFlag_('enablePtoTracking')) return null;
  if (!bucket || !delta) return null;
  const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() !== empId) continue;
    // Per-employee PTO opt-out (column K). Contractors marked FALSE don't
    // accrue or spend paid leave — skip the balance math entirely so an
    // approval (or a manager filing on their behalf) can't drive their
    // balance negative. The global enablePtoTracking flag is the master
    // switch (checked above); this is the per-row gate that S15 / INV-27
    // promise. Sheets coerces 'TRUE'/'FALSE' to native booleans on read, so
    // parse defensively (mirrors getEmployeeInfo_ / lookupEmployeeById_).
    const ptoVal = rows[i][EMP.PTO_ENABLED];
    const ptoRaw = (ptoVal === null || ptoVal === undefined || ptoVal === '')
      ? '' : String(ptoVal).trim().toLowerCase();
    if (ptoRaw === 'false' || ptoRaw === 'no' || ptoRaw === 'n' || ptoRaw === '0') return null;
    const col = bucket === 'sick' ? EMP.SICK_LEAVE : EMP.ANNUAL_LEAVE;
    const current = parseFloat(rows[i][col]) || 0;
    const next = +(current + delta).toFixed(2);
    sheet.getRange(i + 1, col + 1).setValue(sheetSafe_(next));
    invalidateRosterCache_();
    return next;
  }
  return null;
}


// ════════════════════════════════════════════════════════════════════════════
//  PRIVATE HELPERS
// ════════════════════════════════════════════════════════════════════════════
/** The editor suite's own accounts (ids starting TEST_, g24) are for a test run
 *  and nobody else: everywhere but inside one, their rows read as BLANK rows, so
 *  no screen, count or email can name one, whatever a run that was cut off left
 *  switched on. Blank, not removed: callers use a row's position as its sheet
 *  row. A test run is an execution the suite's owner check has passed. */
function rosterWithoutTestRows_(rows) {
  if (typeof _SUITE_CALLER_OK !== 'undefined' && _SUITE_CALLER_OK) return rows;
  return (rows || []).map(function (r) {
    return String((r && r[EMP.ID]) || '').trim().indexOf('TEST_') === 0 ? r.map(function () { return ''; }) : r;
  });
}
function getEmployeeRosterRows_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(ROSTER_CACHE_KEY);
  if (cached) {
    try { return rosterWithoutTestRows_(JSON.parse(cached)); } catch (e) {}
  }
  const rows = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB).getDataRange().getValues();
  const safeRows = rows.map(row => row.map(cell => {
    if (cell instanceof Date) return fmtDate_(cell);
    if (cell === null || cell === undefined) return '';
    return cell;
  }));
  try {
    cache.put(ROSTER_CACHE_KEY, JSON.stringify(safeRows), ROSTER_CACHE_TTL);
  } catch (e) {
    console.warn('Roster cache put failed (continuing uncached): ' + e.message);
  }
  return rosterWithoutTestRows_(safeRows);   // the cache keeps every row: a test run reads it too
}
/** Admin tier — a distinct, above-manager role for config/system surfaces (the
 *  Manage module's Admin tab). When Script Property ADMIN_EMAILS is SET (comma-
 *  separated), admins are EXACTLY that email list. When UNSET/empty, EVERY
 *  manager is an admin — so a fresh deploy and the test suite behave exactly as
 *  before (admin == manager, keyed off the SAME roster `isManager` source the
 *  endpoints already use — NOT the MANAGER_EMAILS property, avoiding the F5
 *  roster-vs-property mismatch). Admins are always a SUBSET of managers.
 *  Designating admins is operator state (no roster column). */
function empIsAdmin_(email, isManager) {
  // F(M-10): admins are a SUBSET of managers (INV-136) — ENFORCED, not just
  // documented. Previously ADMIN_EMAILS membership alone granted admin, so a
  // non-manager email in the property became an undocumented privilege tier
  // (all 30 admin endpoints accepted them while manager surfaces rejected
  // them). Non-managers can never be admins regardless of the property.
  if (!isManager) return false;
  const prop = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS');
  const arr = prop ? prop.split(',').map(s => s.trim()).filter(s => s.length > 0) : null;
  if (arr && arr.length) {
    const e = String(email || '').toLowerCase().trim();
    return arr.map(x => String(x).toLowerCase()).indexOf(e) >= 0;
  }
  return true;   // ADMIN_EMAILS unset → every manager is an admin
}
function empTz_(emp) { return (emp && emp.timezone) ? emp.timezone : CONFIG.TIMEZONE; }
/** Resolves the Clock-view shift schedule for a rep's timezone from
 *  CONFIG.SHIFT_SCHEDULE (per-tz override, else default). Returns
 *  { startMin, lengthMin } in minutes-from-midnight for the client ribbon +
 *  countdown. Falls back to 08:00 + 9h if config is missing/malformed. */
function getShiftSchedule_(timezone) {
  const cfg = CONFIG.SHIFT_SCHEDULE || {};
  const def = cfg.DEFAULT || { start: '08:00', end: '17:00' };
  const sched = (cfg.BY_TIMEZONE && cfg.BY_TIMEZONE[timezone]) || def;
  const toMin = function (hm) {
    const p = String(hm || '').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  };
  const startMin = toMin(sched.start);
  let endMin = toMin(sched.end);
  if (!(endMin > startMin)) endMin = startMin + 540; // guard → 9h
  // Breaks (item 1): the Admin-edited SHIFT_BREAK_SCHEDULES property wins when
  // it has an applicable entry — the tz's own key, else its DEFAULT key. An
  // EXPLICITLY EMPTY array is honored ("no breaks for this key"), which is why
  // the applicability check is `!== undefined`, never truthiness. Only when the
  // property has NO applicable entry does the CONFIG chain apply: the shift
  // entry's own breaks, else inherit DEFAULT's. Resolved to minutes-from-
  // midnight + length so the client can compute the next break.
  const prop = getBreakSchedules_();
  let rawBreaks;
  if (prop) {
    if (prop.schedules[timezone] !== undefined) rawBreaks = prop.schedules[timezone];
    else if (prop.schedules.DEFAULT !== undefined) rawBreaks = prop.schedules.DEFAULT;
  }
  if (rawBreaks === undefined) {
    rawBreaks = Array.isArray(sched.breaks) ? sched.breaks
              : (Array.isArray(def.breaks) ? def.breaks : []);
  }
  return {
    startMin: startMin, lengthMin: endMin - startMin,
    breaks: breakListResolve_(rawBreaks),
    breakReminderMin: (prop && prop.reminderMin) || parseInt(cfg.BREAK_REMINDER_MINUTES, 10) || 10,
  };
}
/** Pure — a stored break list [{label, start 'H:mm', len}] → the resolved
 *  shape every consumer reads ({label, startMin, lenMin}); zero-length rows
 *  drop. ONE conversion for the tz layer and the per-employee layer, so the
 *  two cannot drift (INV-72 family). */
function breakListResolve_(raw) {
  const toMin = function (hm) {
    const p = String(hm || '').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  };
  return (Array.isArray(raw) ? raw : []).map(function (b) {
    return { label: String(b.label || 'Break'), startMin: toMin(b.start), lenMin: parseInt(b.len, 10) || 0 };
  }).filter(function (b) { return b.lenMin > 0; });
}
/** Pure — the lenient per-break whitelist-rebuild shared by every key of the
 *  SHIFT_BREAK_SCHEDULES blob (timezone keys AND employee ids): a bad break is
 *  dropped, survivors kept, label trim + cap 40 + default, at most 10. */
function breakListSanitize_(arr) {
  const clean = [];
  for (let j = 0; j < arr.length && clean.length < 10; j++) {
    const b = arr[j] || {};
    const start = String(b.start || '').trim();
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(start)) continue;
    const len = parseInt(b.len, 10);
    if (!(len >= 1 && len <= 240)) continue;
    const label = String(b.label || '').trim().substring(0, 40) || 'Break';
    clean.push({ label: label, start: start, len: len });
  }
  return clean;
}
/** Pure (Node-pinned) — lenient sanitize of the SHIFT_BREAK_SCHEDULES Script
 *  Property blob (the L-12 sanitize-on-read rule: a hand-edited property
 *  degrades, never throws). Shape: { schedules: { DEFAULT|<IANA tz>: [
 *  { label, start 'H:mm', len 1-240 } ] }, reminderMin 1-120 }. Whitelist-
 *  rebuilt: a bad key / non-array value is dropped, a bad BREAK inside a valid
 *  key is dropped (the key keeps its surviving breaks — an all-junk key reads
 *  as explicitly EMPTY, the quieter failure: a missed reminder over a
 *  wrong-time one), labels trim + cap 40 + default. Caps: 20 keys, 10 breaks
 *  per key. reminderMin out of range = absent (CONFIG fallback). Returns null
 *  for a non-object blob. Anything saveBreakSchedules ACCEPTS round-trips
 *  through this unchanged (pinned), so a rejected save and a sanitized read
 *  can never disagree. */
function breakSchedSanitize_(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const src = (obj.schedules && typeof obj.schedules === 'object' && !Array.isArray(obj.schedules)) ? obj.schedules : {};
  const schedules = {};
  let keyCount = 0;
  const keys = Object.keys(src);
  for (let i = 0; i < keys.length; i++) {
    const key = String(keys[i]).trim();
    if (key !== 'DEFAULT' && !/^[A-Za-z]+(\/[A-Za-z0-9_\-+]+)+$/.test(key)) continue;
    if (keyCount >= 20) break;
    const arr = src[keys[i]];
    if (!Array.isArray(arr)) continue;
    schedules[key] = breakListSanitize_(arr);   // EMPTY is meaningful — "no breaks for this key"
    keyCount++;
  }
  const out = { schedules: schedules };
  // Per-employee layer (operator 2026-09-02): { employees: { <empId>: [...] } }.
  // Same per-break rule, keyed by ROSTER ID (never a name — names are edited,
  // ids are reserved for life, INV-183). Emitted ONLY when non-empty so a
  // pre-existing blob round-trips byte-identically. An explicitly EMPTY list
  // is "no breaks for this agent" — honoured downstream via !== undefined.
  const esrc = (obj.employees && typeof obj.employees === 'object' && !Array.isArray(obj.employees)) ? obj.employees : {};
  const employees = {};
  let eCount = 0;
  const ekeys = Object.keys(esrc);
  for (let i = 0; i < ekeys.length; i++) {
    const id = String(ekeys[i]).trim();
    if (!BREAK_EMP_KEY_RE.test(id)) continue;
    if (eCount >= BREAK_EMP_MAX_KEYS) break;
    const arr = esrc[ekeys[i]];
    if (!Array.isArray(arr)) continue;
    employees[id] = breakListSanitize_(arr);
    eCount++;
  }
  if (eCount > 0) out.employees = employees;
  const rm = parseInt(obj.reminderMin, 10);
  if (rm >= 1 && rm <= 120) out.reminderMin = rm;
  return out;
}
function getBreakSchedules_() {
  if (_breakSchedulesCache !== undefined) return _breakSchedulesCache;
  let out = null;
  try {
    const raw = PropertiesService.getScriptProperties().getProperty('SHIFT_BREAK_SCHEDULES');
    if (raw && raw.trim()) out = breakSchedSanitize_(JSON.parse(raw));
  } catch (e) { out = null; }
  _breakSchedulesCache = out;
  return out;
}
/** Run `fn` with a DRAFT property in place of the stored one, then restore.
 *  The break coverage planner previews UNSAVED editor state, and every
 *  consumer of the property — the tz layer in getShiftSchedule_ and the
 *  per-agent layer in empShiftSchedule_ — reads it through the per-execution
 *  memo above, so swapping the memo is how the ONE resolver (INV-149) sees the
 *  draft without a second code path that could drift. Read-only callers only;
 *  the finally restores the pre-swap state (undefined = re-read on demand). */
function withBreakSchedulesProp_(prop, fn) {
  const prev = _breakSchedulesCache;
  _breakSchedulesCache = prop;
  try { return fn(); } finally { _breakSchedulesCache = prev; }
}
/** Pure (Node-pinned) — parse a per-rep shift override cell (roster column O,
 *  Turn D): 'H:mm-H:mm' (or 'H-H', spaces tolerated), times in the REP's own
 *  timezone. Returns { startMin, lengthMin } or null on blank/garbage/
 *  overnight (end must be strictly after start; minutes 0-59; within 00:00-
 *  24:00) — null falls back to the per-tz CONFIG.SHIFT_SCHEDULE, so a typo'd
 *  cell can never break the ribbon/coverage/punctuality (fail-safe, the
 *  sanitizeFlagType_ posture). Overnight shifts are deliberately unsupported
 *  (no consumer models a shift crossing midnight). */
function parseShiftOverride_(raw) {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*-\s*(\d{1,2})(?::(\d{2}))?\s*$/.exec(String(raw == null ? '' : raw));
  if (!m) return null;
  const sH = parseInt(m[1], 10), sM = m[2] ? parseInt(m[2], 10) : 0;
  const eH = parseInt(m[3], 10), eM = m[4] ? parseInt(m[4], 10) : 0;
  if (sM > 59 || eM > 59) return null;
  const startMin = sH * 60 + sM, endMin = eH * 60 + eM;
  if (startMin < 0 || endMin > 24 * 60) return null;
  if (endMin <= startMin) return null;   // overnight/zero-length → fallback
  return { startMin: startMin, lengthMin: endMin - startMin };
}
/** Turn D — the per-rep schedule resolver every schedule consumer routes
 *  through: a valid roster column-O override wins (start/length only; breaks +
 *  reminder still come from the per-tz schedule), else the per-tz
 *  CONFIG.SHIFT_SCHEDULE. `empLike` needs only { scheduleRaw }; `tz` is the
 *  caller's already-resolved rep timezone. */
function empShiftSchedule_(empLike, tz) {
  const base = getShiftSchedule_(tz);
  const ov = parseShiftOverride_(empLike && empLike.scheduleRaw);
  // Per-employee breaks (operator 2026-09-02): the property's `employees`
  // map, keyed by roster id, wins over the tz layer for that agent — the
  // real dimension once every row shares one zone under the ALL-CST policy
  // (staggered breaks so the whole team is never away at once). Times are
  // wall times in the AGENT's roster tz, the same frame as column O and the
  // tz layer. `!== undefined` so an explicitly EMPTY list is honoured.
  let breaks = base.breaks, perEmployee = false;
  const id = String((empLike && empLike.id) || '').trim();
  if (id) {
    const prop = getBreakSchedules_();
    if (prop && prop.employees && prop.employees[id] !== undefined) {
      breaks = breakListResolve_(prop.employees[id]);
      perEmployee = true;
    }
  }
  if (!ov && !perEmployee) return base;
  // TC2-4 (cycle 23): the tz layer's breaks were laid out for the DEFAULT
  // shift. A column-O override kept them whole, so a 1 pm–9 pm rep was
  // reminded of, and graded against, a 12:00 lunch before their shift began.
  // With an override and no per-employee list, only the defaults that fall
  // wholly inside the overridden shift are kept (shiftBreaksInside_); an
  // operator who wants that rep's breaks set says so per employee.
  if (ov && !perEmployee) breaks = shiftBreaksInside_(breaks, ov.startMin, ov.lengthMin);
  return { startMin: ov ? ov.startMin : base.startMin, lengthMin: ov ? ov.lengthMin : base.lengthMin,
           breaks: breaks, breakReminderMin: base.breakReminderMin,
           override: !!ov, perEmployee: perEmployee };
}
/** TC2-4 (cycle 23) — PURE. The breaks that lie wholly inside a shift that
 *  starts at `startMin` and runs `lengthMin` (minutes of the rep's day). */
function shiftBreaksInside_(breaks, startMin, lengthMin) {
  const s = Number(startMin) || 0, e = s + (Number(lengthMin) || 0);
  return (breaks || []).filter(function (b) {
    const bs = Number(b && b.startMin), bl = Number(b && b.lenMin) || 0;
    return isFinite(bs) && bs >= s && bs + bl <= e;
  });
}
/** PURE (Node-pinned): split one shift interval [absStart, absEnd) at its
 *  breaks — `breaks` are {offsetMin, lenMin} RELATIVE to the shift start (an
 *  offset is tz-free: the same instant arithmetic in any zone). Returns the
 *  on-desk sub-intervals; a break outside the shift is ignored, one straddling
 *  an edge is clipped, overlapping breaks union. Before this (operator
 *  2026-09-03) the Coverage planner counted a rep on lunch as PRESENT — a
 *  break was never subtracted anywhere the bands were drawn. */
function coverageSplitAtBreaks_(absStart, absEnd, breaks) {
  if (!(absEnd > absStart)) return [];
  const cuts = (breaks || []).map(function (b) {
    const s = absStart + (Number(b && b.offsetMin) || 0);
    const e = s + (Number(b && b.lenMin) || 0);
    return { s: Math.max(absStart, s), e: Math.min(absEnd, e) };
  }).filter(function (c) { return c.e > c.s; }).sort(function (a, b) { return a.s - b.s; });
  const out = [];
  let cursor = absStart;
  cuts.forEach(function (c) {
    if (c.s > cursor) out.push({ absStart: cursor, absEnd: c.s });
    if (c.e > cursor) cursor = c.e;
  });
  if (absEnd > cursor) out.push({ absStart: cursor, absEnd: absEnd });
  return out;
}
/** PURE (Node-pinned): the break coverage strip. `agents` = [{id, name,
 *  startMin, lengthMin, breaks:[{label, startMin, lenMin}]}] with every minute
 *  ALREADY in the work-anchor frame (minutes from that day's midnight); `opts`
 *  = {slotMin, startHour, endHour}. One slot per `slotMin` across the business
 *  window; an agent is ON SHIFT in a slot when the shift overlaps it and AWAY
 *  when any break overlaps it (a partial overlap counts as away — the desk
 *  sees them gone for part of the slot, and over-reporting absence is the safe
 *  direction for a staffing planner). onDesk = onShift − away. Names travel
 *  because the strip's whole point is "WHO is away at 12:15". */
function breakCoverageSlots_(agents, opts) {
  const slotMin = Math.max(5, Number(opts && opts.slotMin) || 15);
  const startMin = (Number(opts && opts.startHour) || 0) * 60;
  const endMin = (Number(opts && opts.endHour) || 24) * 60;
  const slots = [];
  for (let t = startMin; t < endMin; t += slotMin) {
    const tEnd = t + slotMin;
    let onShift = 0;
    const away = [];
    (agents || []).forEach(function (a) {
      const s0 = Number(a.startMin), e0 = s0 + Number(a.lengthMin);
      if (!(e0 > s0) || !(s0 < tEnd && e0 > t)) return;
      onShift++;
      let gone = null;
      (a.breaks || []).forEach(function (b) {
        const bs = Number(b.startMin), be = bs + Number(b.lenMin);
        if (be > bs && bs < tEnd && be > t && gone === null) gone = String(b.label || 'Break');
      });
      if (gone !== null) away.push({ id: String(a.id || ''), name: String(a.name || ''), label: gone });
    });
    slots.push({ startMin: t, onShift: onShift, onDesk: onShift - away.length, away: away });
  }
  return slots;
}
/** PURE: buckets shift intervals (minutes from the manager-tz midnight of the
 *  range's first day) into a per-day × 24-hour concurrency grid, counting
 *  DISTINCT reps per slot. Returns days[numDays] each = [24]{hour, confirmed,
 *  tentative}; a rep with a confirmed interval in a slot isn't double-counted
 *  as tentative there. Intervals outside [0, numDays*24h) are clipped. */
function coverageBucketHours_(intervals, numDays) {
  const days = [];
  for (let d = 0; d < numDays; d++) {
    const hours = [];
    for (let h = 0; h < 24; h++) hours.push({ confirmed: {}, tentative: {} });
    days.push(hours);
  }
  (intervals || []).forEach(function (iv) {
    const rep = String(iv && iv.rep == null ? '' : iv.rep);
    const s = iv && iv.absStart, e = iv && iv.absEnd;
    if (!(e > s)) return;
    const firstSlot = Math.floor(s / 60);
    const lastSlot = Math.ceil(e / 60) - 1;
    for (let slot = firstSlot; slot <= lastSlot; slot++) {
      if (slot < 0) continue;
      const d = Math.floor(slot / 24);
      if (d >= numDays) break;
      const h = slot % 24;
      (iv.tentative ? days[d][h].tentative : days[d][h].confirmed)[rep] = true;
    }
  });
  return days.map(function (hours) {
    return hours.map(function (hh, h) {
      const confirmed = Object.keys(hh.confirmed).length;
      let tentative = 0;
      Object.keys(hh.tentative).forEach(function (r) { if (!hh.confirmed[r]) tentative++; });
      return { hour: h, confirmed: confirmed, tentative: tentative };
    });
  });
}
function getCoveragePlan(fromDate, toDate) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fromDate)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(toDate)))
      return { error: 'Invalid date (expected yyyy-MM-dd).' };
    if (toDate < fromDate) { const t = fromDate; fromDate = toDate; toDate = t; }
    const numDays = daysBetween_(fromDate, toDate) + 1;
    if (numDays < 1 || numDays > 14) return { error: 'Range must be 1–14 days.' };

    const mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    const minStaff = (CONFIG.COVERAGE_MIN_STAFF != null) ? CONFIG.COVERAGE_MIN_STAFF : 2;
    const goodStaff = (CONFIG.COVERAGE_STAFF_GOOD != null) ? CONFIG.COVERAGE_STAFF_GOOD : minStaff;
    const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Roster → reps (name + tz + resolved per-tz shift).
    const roster = getEmployeeRosterRows_();
    const reps = [];
    for (let i = 1; i < roster.length; i++) {
      const name = String(roster[i][EMP.NAME] || '').trim();
      if (!name) continue;
      // Cycle-9 L-2: skip rows with no email — every sibling roster walk
      // (getManagerDashboard, getTeammateStatus, getEmployeesList,
      // computeMissedClockOuts_) does. Coverage assumes presence from the
      // SCHEDULE alone, so an offboarded/placeholder row (name kept, email
      // cleared) silently counted as a full working shift every day,
      // inflating the confirmed band against COVERAGE_MIN_STAFF/GOOD.
      if (!empRosterEmail_(roster[i])) continue;   // F3: one predicate
      const tz = safeTimezone_(String(roster[i][EMP.TIMEZONE] || '').trim() || CONFIG.TIMEZONE);
      // Turn D: per-rep column-O override (INV-127's per-tz-only limitation removed).
      const schedRaw = String(roster[i][EMP.SCHEDULE] || '').trim();
      reps.push({ id: String(roster[i][EMP.ID]).trim(), name: name, tz: tz,
        sched: empShiftSchedule_({ id: String(roster[i][EMP.ID]).trim(), scheduleRaw: schedRaw }, tz) });
    }

    // PTO overlay map {empId: {dateIso: 'Approved'|'Pending'}} over a padded
    // window (a shift's local date can straddle into an adjacent manager day).
    const padStart = addDaysIso_(fromDate, -1);
    const padEnd = addDaysIso_(toDate, 1);
    const ptoMap = {};
    // F4 (cycle 16): the read OUTCOME, not just the data. See the catch.
    let ptoUnavailable = false;
    try {
      const trows = getOrCreateTimeOffSheet_().getDataRange().getValues();
      // TC2-3 (cycle 23): an approved HALF day is not a day off — the rep
      // works part of the shift, at a time they choose (T5 rework), so they
      // count as a TENTATIVE presence across it, never as absent. Approved
      // kinds are combined per day by the one rule (a morning + an afternoon
      // half, or any full day, is a full day off).
      const approvedKinds = {};
      for (let i = 1; i < trows.length; i++) {
        const eid = String(trows[i][TO.EMP_ID]).trim();
        const dt = normalizeDate_(trows[i][TO.DATE]);
        const st = String(trows[i][TO.STATUS] || '').trim().toLowerCase();
        if (!eid || !dt || dt < padStart || dt > padEnd) continue;
        if (st !== 'approved' && st !== 'pending') continue;
        if (!ptoMap[eid]) ptoMap[eid] = {};
        if (st === 'approved') {
          ((approvedKinds[eid] || (approvedKinds[eid] = {}))[dt] || (approvedKinds[eid][dt] = [])).push(timeOffDayKind_(trows[i][TO.TYPE]));
        } else if (!ptoMap[eid][dt]) {
          ptoMap[eid][dt] = 'Pending';
        }
      }
      Object.keys(approvedKinds).forEach(function (eid) {
        Object.keys(approvedKinds[eid]).forEach(function (dt) {
          ptoMap[eid][dt] = timeOffKindsCombine_(approvedKinds[eid][dt]) === 'full' ? 'Approved' : 'Half';
        });
      });
    } catch (e) {
      // F4 (cycle 16) — best-effort is right (a coverage grid with no PTO
      // overlay still beats no grid at all), but SILENT was not. With ptoMap
      // empty every rep counts as working, so the hourly strip renders green /
      // adequate on a day half the team is off: this planner exists to flag
      // understaffing, and its failure mode was the single most reassuring
      // answer it can give. Same class as INV-129 — degrade, but say so.
      ptoUnavailable = true;
      console.warn('getCoveragePlan: PTO overlay unavailable — ' + e.message);
    }

    // Holidays for the years spanned.
    const holMap = {};
    const yrs = {}; yrs[fromDate.substring(0, 4)] = true; yrs[toDate.substring(0, 4)] = true;
    Object.keys(yrs).forEach(function (y) {
      try { getCompanyHolidays_(parseInt(y, 10)).forEach(function (h) { if (h && h.date) holMap[h.date] = h.name; }); }
      catch (e) { /* ignore */ }
    });

    const hhmm = function (mins) {
      const m = ((mins % 1440) + 1440) % 1440;
      return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2) + ':00';
    };

    const weekdaysOnly = CONFIG.COVERAGE_WEEKDAYS_ONLY !== false;
    const days = [];
    for (let d = 0; d < numDays; d++) {
      const dateIso = addDaysIso_(fromDate, d);
      const dow = new Date(dateIso + 'T12:00:00Z').getUTCDay();
      // Weekends are closed (we're only open weekdays) — shown but never flagged.
      // TC2-8 (cycle 23): a company holiday is closed like a weekend — it was
      // drawn and flagged as an understaffed working day.
      const closed = (weekdaysOnly && (dow === 0 || dow === 6)) || !!holMap[dateIso];
      days.push({ date: dateIso, weekday: DOW[dow], holidayName: holMap[dateIso] || null, closed: closed, reps: [] });
    }

    // For each rep × each padded local date, convert the shift to the manager
    // tz, push an absolute interval for the hourly strip, and (when the local
    // date is one of the displayed days) add the rep row.
    const intervals = [];
    reps.forEach(function (r) {
      const startHH = hhmm(r.sched.startMin);
      const endHH = hhmm(r.sched.startMin + r.sched.lengthMin);
      for (let dd = -1; dd <= numDays; dd++) {
        const localDate = addDaysIso_(fromDate, dd);
        const pto = (ptoMap[r.id] && ptoMap[r.id][localDate]) || '';
        const off = (pto === 'Approved');
        const half = (pto === 'Half');   // TC2-3 — works part of the shift, when is theirs to choose
        const tentative = (pto === 'Pending') || half;
        const conv = convertDateTime_(localDate, startHH, r.tz, mgrTz);
        const dayDelta = daysBetween_(fromDate, conv.date);
        const convMins = timeToMins_(conv.time);
        // A3: timeToMins_ now returns null (not NaN) on an unparseable time.
        // `dayDelta * 1440 + null` would COERCE to 0 and place the rep's shift
        // at midnight — worse than the old NaN, which merely dropped them from
        // the buckets. conv.time comes from convertDateTime_ so this is
        // defensive, but the coercion makes an explicit guard mandatory.
        const absStart = (convMins === null) ? null : dayDelta * 1440 + convMins;
        // Operator 2026-09-03: subtract the rep's breaks (tz + per-agent layers
        // via the one resolver) so an hour where the whole desk is at lunch no
        // longer reads as staffed. Offsets are shift-relative, so no second
        // tz conversion; at hourly granularity a 15-min break inside an hour
        // still leaves the rep "present" that hour — the strip on the Admin
        // card is the 15-min view.
        if (!off && absStart !== null) {
          const cuts = (r.sched.breaks || []).map(function (b) { return { offsetMin: b.startMin - r.sched.startMin, lenMin: b.lenMin }; });
          coverageSplitAtBreaks_(absStart, absStart + r.sched.lengthMin, cuts).forEach(function (iv) {
            intervals.push({ rep: r.id, absStart: iv.absStart, absEnd: iv.absEnd, tentative: tentative });
          });
        }
        if (dd >= 0 && dd < numDays) {
          const endConv = convertDateTime_(localDate, endHH, r.tz, mgrTz);
          days[dd].reps.push({
            name: r.name, tz: r.tz,
            status: off ? 'off' : (half ? 'half' : (tentative ? 'tentative' : 'working')),
            ptoType: half ? 'Half day' : (pto || null),
            startMgr: conv.displayTime,
            endMgr: endConv.displayTime,
            // F(cycle-8): an IST rep's local Jul-10 shift converts to mgr-tz
            // Jul-9 21:30 → Jul-10 06:30 — the Jul-10 card showed a bare
            // "9:30 PM – 6:30 AM" that read as Jul-10 EVENING coverage. The
            // hourly strip was always right (absolute minutes); this flag lets
            // the client label the row "(from prev. day)".
            startsPrevDay: daysBetween_(localDate, conv.date) < 0,
          });
        }
      }
    });

    const bucketed = coverageBucketHours_(intervals, numDays);
    for (let d = 0; d < numDays; d++) days[d].hours = bucketed[d];

    const bizStart = (CONFIG.COVERAGE_BUSINESS_START_HOUR != null) ? CONFIG.COVERAGE_BUSINESS_START_HOUR : 8;
    const bizEnd = (CONFIG.COVERAGE_BUSINESS_END_HOUR != null) ? CONFIG.COVERAGE_BUSINESS_END_HOUR : 17;
    return { from: fromDate, to: toDate, managerTz: mgrTz, minStaff: minStaff, goodStaff: goodStaff, days: days,
             businessStartHour: bizStart, businessEndHour: bizEnd, weekdaysOnly: weekdaysOnly,
             // F4: additive — a client on an older deploy ignores it and renders
             // exactly as before; the current client renders a warn banner.
             ptoUnavailable: ptoUnavailable };
  } catch (err) { return { error: err.message }; }
}
/** Punctuality report (manager-gated, read-only): per-rep start-time adherence
 *  over a date range — first ClockIn vs the rep's scheduled shift start (per-tz,
 *  CONFIG.SHIFT_SCHEDULE), with a grace window. Also a secondary lunch-adherence
 *  stat (first LunchOut vs scheduled lunch). PHI-free (names + minute deltas).
 *  Only days the rep actually clocked in are counted (PTO/off days excluded). */
/** Design handoff PR 3 (M2) — the per-day STATE of one attendance-record
 *  cell. Pure so the client's day strip and the manager's read of it are
 *  pinned to one rule. A day with a clock-in is graded (on time within the
 *  grace window, else late) EVEN on a holiday or a PTO day — the punch is the
 *  fact. With no clock-in: a holiday reads `holiday`, approved PTO reads
 *  `off`, a weekday reads `nopunch` (an absent weekday drawn as a GAP would
 *  read as an untracked absence — the doc's own rule, INV-187), and a weekend
 *  is not a day in the record at all (`null` — the roster works no Sat/Sun). */
/** PURE (T5 rework, cycle 22 follow-ups) — the verdict on a HALF day. A half
 *  day has NO fixed start or end (operator 2026-09-25): the rep may work any
 *  stretch of the shift, as long as they work at least half the typical day.
 *  So it is never graded on start lateness or lunch — only on HOURS WORKED,
 *  from the day's own punches (`pm` = the punchDayAdd_ shape) through the one
 *  hours rule, calcHours_. `half` = met, `halfshort` = under (a day with no
 *  clock-in at all is 0 hours worked, so it is short), `halfopen` = the hours
 *  cannot be known (no clock-out, or an unparseable stamp) — an UNKNOWN
 *  duration is never an elapsed one (INV-176's rule), so it is not graded. */
function punctIsHalfDay_(ptoType) {
  return !!ptoType && timeOffDayKind_(ptoType) !== 'full';
}
function punctHalfDayVerdict_(pm, minHours) {
  if (!pm || !pm.ClockIn) return { state: 'halfshort', workedHours: 0 };
  if (!pm.ClockOut) return { state: 'halfopen', workedHours: null };
  const h = calcHours_(pm.ClockIn, pm.ClockOut, pm.LunchOut || null, pm.LunchIn || null);
  if (h === null) return { state: 'halfopen', workedHours: null };
  const worked = Math.round(h * 100) / 100;
  return { state: worked >= minHours ? 'half' : 'halfshort', workedHours: worked };
}
/** PURE (T4, cycle 22) — of a day's LunchOut minutes, the one nearest the
 *  scheduled lunch (ties to the earlier); null with no schedule or no punch. */
function punctLunchNearest_(lunches, lunchMin) {
  if (lunchMin == null || !lunches || !lunches.length) return null;
  let best = null;
  lunches.forEach(function (m) {
    if (best === null || Math.abs(m - lunchMin) < Math.abs(best - lunchMin) ||
        (Math.abs(m - lunchMin) === Math.abs(best - lunchMin) && m < best)) best = m;
  });
  return best;
}
/** TC2-7 (cycle 23) — PURE. Is a day with no clock-in still ahead? A date
 *  after the rep's today, or today before `dueMin` (the shift start plus the
 *  grace window; minutes of the rep's day). An unknown `nowMin` is not "not
 *  yet" — the old answer stands. */
function punctNotYet_(dIso, todayIso, nowMin, dueMin) {
  if (dIso > todayIso) return true;
  return dIso === todayIso && nowMin != null && nowMin < dueMin;
}
function punctDayState_(hasIn, lateMin, grace, holidayName, ptoType, isWeekend) {
  if (hasIn) return (lateMin > grace) ? 'late' : 'ontime';
  if (holidayName) return 'holiday';
  if (ptoType) return 'off';
  return isWeekend ? null : 'nopunch';
}
/** Design handoff PR 3 (M2) — four consecutive 7-day buckets ending at
 *  `toIso` (oldest first), clipped to `fromIso`. Only graded days (ontime /
 *  late) count; a bucket with none reads `onTimePct: null`, never 0, and a
 *  bucket wholly before the range still appears (with 0 days) so the client's
 *  four bars keep their positions. Pure — `addDays(iso, n)` is injected. */
function punctWeeklyBuckets_(dayDetail, fromIso, toIso, addDays) {
  const out = [];
  for (let w = 3; w >= 0; w--) {
    const bTo = addDays(toIso, -(w * 7));
    let bFrom = addDays(bTo, -6);
    if (bFrom < fromIso) bFrom = fromIso;
    let days = 0, onTime = 0;
    (dayDetail || []).forEach(function (d) {
      if (d.date < bFrom || d.date > bTo) return;
      if (d.state === 'ontime') { days++; onTime++; }
      else if (d.state === 'late') { days++; }
    });
    out.push({ from: bFrom, to: bTo, days: days, onTime: onTime,
      onTimePct: days ? Math.round((onTime / days) * 100) : null });
  }
  return out;
}
function getPunctualityReport(fromDate, toDate) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fromDate)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(toDate)))
      return { error: 'Invalid date (expected yyyy-MM-dd).' };
    if (toDate < fromDate) { const t = fromDate; fromDate = toDate; toDate = t; }
    // PR 3 (M2): the payload is now per-rep PER-DAY, so the range is bounded
    // server-side — the QTR preset is 90 days × roster size, and an unbounded
    // hand-typed range would also double the Timesheet scan for the
    // previous-range comparison below.
    const numDays = daysBetween_(fromDate, toDate) + 1;
    if (numDays > CONFIG.PUNCT_MAX_RANGE_DAYS) return { error: 'Range must be at most ' + CONFIG.PUNCT_MAX_RANGE_DAYS + ' days.' };
    const grace = (CONFIG.PUNCTUALITY_GRACE_MIN != null) ? CONFIG.PUNCTUALITY_GRACE_MIN : 5;
    // The previous EQUIVALENT range (same length, immediately before) — the
    // summary strip's delta and each rep's prevOnTimePct read from it.
    const prevTo = addDaysIso_(fromDate, -1);
    const prevFrom = addDaysIso_(prevTo, -(numDays - 1));

    const roster = getEmployeeRosterRows_();
    const repMap = {};
    for (let i = 1; i < roster.length; i++) {
      const id = String(roster[i][EMP.ID]).trim(); if (!id) continue;
      const name = String(roster[i][EMP.NAME] || '').trim(); if (!name) continue;
      // F3: joins the other eight walks on ONE predicate. Behaviour here is
      // unchanged in practice — an offboarded row has no punches in range, so
      // the `if (!dates.length) return` below already dropped it — but relying
      // on that is relying on a coincidence downstream, not on a rule.
      if (!empRosterEmail_(roster[i])) continue;
      const tz = safeTimezone_(String(roster[i][EMP.TIMEZONE] || '').trim() || CONFIG.TIMEZONE);
      // Turn D: per-rep column-O override (late-start grading uses the rep's REAL shift).
      const sched = empShiftSchedule_({ id: id, scheduleRaw: String(roster[i][EMP.SCHEDULE] || '').trim() }, tz);
      let lunchMin = null;
      (sched.breaks || []).forEach(function (b) { if (/lunch/i.test(b.label)) lunchMin = b.startMin; });
      if (lunchMin === null) {
        let longest = -1;
        (sched.breaks || []).forEach(function (b) { if (b.lenMin > longest) { longest = b.lenMin; lunchMin = b.startMin; } });
      }
      repMap[id] = { id: id, name: name, tz: tz, startMin: sched.startMin, lengthMin: sched.lengthMin, lunchMin: lunchMin, days: {}, prevDays: {} };
    }

    // Approved PTO in range (the `off` state) — read FIRST (T5 rework), and over
    // the PREVIOUS range too, so the timesheet walk below knows which dates are
    // half days and the previous-range comparison excludes them as well.
    // BEST-EFFORT, and the outcome is REPORTED (the cycle-16 F4 rule): with the overlay missing an absent
    // day would read `nopunch`, which is the less reassuring direction, but
    // the client still needs to say the record is incomplete.
    const ptoMap = {};
    let ptoUnavailable = false;
    try {
      const trows = getOrCreateTimeOffSheet_().getDataRange().getValues();
      for (let i = 1; i < trows.length; i++) {
        const eid = String(trows[i][TO.EMP_ID]).trim();
        const dt = normalizeDate_(trows[i][TO.DATE]);
        if (!eid || !dt || dt < prevFrom || dt > toDate) continue;
        if (String(trows[i][TO.STATUS] || '').trim().toLowerCase() !== 'approved') continue;
        if (!ptoMap[eid]) ptoMap[eid] = {};
        ptoMap[eid][dt] = String(trows[i][TO.TYPE] || 'Time off').trim() || 'Time off';
      }
    } catch (e) {
      ptoUnavailable = true;
      console.warn('getPunctualityReport: PTO overlay unavailable — ' + e.message);
    }
    // TC2-9 (cycle 23 Batch 14): BOTH windows through THE range reader — a
    // previous window the archive holds no longer grades every day "no punch".
    const read = timesheetRowsInRange_(prevFrom, toDate, { keep: (row) => !!repMap[String(row[ADP.EMP_ID]).trim()] });
    const rows = read.rows;
    for (let i = 0; i < rows.length; i++) {
      const id = String(rows[i][ADP.EMP_ID]).trim();
      const r = repMap[id]; if (!r) continue;
      const d = normalizeDate_(rows[i][ADP.DATE]);
      if (!d || d < prevFrom || d > toDate) continue;
      const bucket = (d < fromDate) ? r.prevDays : r.days;
      const type = normalizeType_(String(rows[i][ADP.COMMENTS]));
      // T5 rework: a half day keeps ALL FOUR punch types as raw stamps — it
      // is graded on hours worked, through calcHours_, never on its start.
      if (punctIsHalfDay_(ptoMap[id] && ptoMap[id][d]) &&
          (type === 'ClockIn' || type === 'ClockOut' || type === 'LunchOut' || type === 'LunchIn')) {
        if (!bucket[d]) bucket[d] = {};
        punchDayAdd_(bucket[d].pm = bucket[d].pm || {}, type, normalizeTime_(rows[i][ADP.TIME]));
      }
      if (type !== 'ClockIn' && type !== 'LunchOut') continue;
      const mins = timeToMins_(normalizeTime_(rows[i][ADP.TIME]));
      // A3 (cycle 13): SKIP an unparseable time outright. It used to be NaN,
      // and because every NaN comparison is false it (a) never lost the
      // earliest-punch race, so one bad row pinned the day at NaN even when a
      // valid ClockIn existed on it, and (b) fell through the `lateMin > grace`
      // test into the else, scoring the day ON TIME.
      if (mins === null) continue;
      if (!bucket[d]) bucket[d] = {};
      if (type === 'ClockIn') { if (bucket[d].in == null || mins < bucket[d].in) bucket[d].in = mins; }
      else (bucket[d].lunches = bucket[d].lunches || []).push(mins);   // T4: every LunchOut; graded below
    }

    // Holidays from the SAME source the Coverage grid reads.
    const holMap = {};
    const yrs = {}; yrs[fromDate.substring(0, 4)] = true; yrs[toDate.substring(0, 4)] = true;
    Object.keys(yrs).forEach(function (y) {
      try { getCompanyHolidays_(parseInt(y, 10)).forEach(function (h) { if (h && h.date) holMap[h.date] = h.name; }); }
      catch (e) { /* ignore */ }
    });

    const reps = [];
    Object.keys(repMap).forEach(function (id) {
      const r = repMap[id];
      const dayPto = function (d) { return (ptoMap[id] && ptoMap[id][d]) || null; };
      // T5 rework (cycle 22 follow-ups): a HALF day is not a graded day. It
      // has no fixed start, so it is neither start- nor lunch-graded; it is
      // judged on hours worked (punctHalfDayVerdict_) and reported apart.
      const isHalf = function (d) { return punctIsHalfDay_(dayPto(d)); };
      const dates = Object.keys(r.days).filter(function (d) { return r.days[d].in != null && !isHalf(d); });
      const halfDates = Object.keys(ptoMap[id] || {}).filter(function (d) {
        if (d < fromDate || d > toDate || !isHalf(d)) return false;
        const dow = new Date(d + 'T12:00:00Z').getUTCDay();
        return dow !== 0 && dow !== 6 && !(holMap[d] && !(r.days[d] && r.days[d].in != null));
      });
      if (!dates.length && !halfDates.length) return;
      let onTime = 0, late = 0, totLate = 0, worst = 0, worstDate = null, lunchDays = 0, lunchOnTime = 0;
      dates.forEach(function (d) {
        const lateMin = r.days[d].in - r.startMin;
        if (lateMin > grace) { late++; totLate += lateMin; if (lateMin > worst) { worst = lateMin; worstDate = d; } }
        else onTime++;
        // T4 (cycle 22): the LUNCH is the LunchOut nearest the scheduled lunch
        // — it used to be the day's EARLIEST, so a morning break scored every
        // day on time.
        const lunch = punctLunchNearest_(r.days[d].lunches, r.lunchMin);
        if (lunch != null) {
          lunchDays++;
          if (lunch <= r.lunchMin + grace) lunchOnTime++;   // early/within-grace lunch is fine
        }
      });
      const minHalfHours = CONFIG.PTO_HOURS_PER_DAY / 2;
      const halfVerdict = {};
      let halfShort = 0;
      // A half day that is TODAY (or later, in the rep's own frame) is not over:
      // the hours may still be worked, so "short" would be a false flag on the
      // outlier list. It reads as hours-not-known until the day has passed.
      const repToday = fmtDateTz_(new Date(), r.tz);
      halfDates.forEach(function (d) {
        let v = punctHalfDayVerdict_(r.days[d] && r.days[d].pm, minHalfHours);
        if (v.state === 'halfshort' && d >= repToday) v = { state: 'halfopen', workedHours: v.workedHours };
        halfVerdict[d] = v;
        if (v.state === 'halfshort') halfShort++;
      });
      // The previous equivalent range — same grading, no day detail. The PTO
      // overlay now covers it too, so its half days are excluded the same way.
      let prevOn = 0, prevN = 0;
      Object.keys(r.prevDays).forEach(function (d) {
        if (r.prevDays[d].in == null || isHalf(d)) return;
        prevN++;
        if ((r.prevDays[d].in - r.startMin) <= grace) prevOn++;
      });
      // M2 — the attendance record, one entry per day in range (the client's
      // day strip, late-day chips, timeline and weekly bars all draw from it).
      const dayDetail = [];
      const repNowMin = timeToMins_(fmtTimeTz_(new Date(), r.tz));   // TC2-7 (repToday is the half-day guard's, above)
      for (let k = 0; k < numDays; k++) {
        const dIso = addDaysIso_(fromDate, k);
        const dow = new Date(dIso + 'T12:00:00Z').getUTCDay();
        const hasIn = !!(r.days[dIso] && r.days[dIso].in != null);
        const ptoType = dayPto(dIso);
        if (halfVerdict[dIso]) {
          dayDetail.push({ date: dIso, schedStartMin: null, actualMin: null, lateMin: null,
            state: halfVerdict[dIso].state, workedHours: halfVerdict[dIso].workedHours, minHours: minHalfHours,
            ptoType: ptoType, holidayName: holMap[dIso] || null });
          continue;
        }
        const lateMin = hasIn ? (r.days[dIso].in - r.startMin) : null;
        let state = punctDayState_(hasIn, lateMin, grace, holMap[dIso] || null, ptoType, dow === 0 || dow === 6);
        if (!state) continue;
        // TC2-7 (cycle 23): no clock-in is not yet a missed one — today before
        // the shift has started (plus grace), or a date still ahead, reads
        // `notyet`, never `nopunch`.
        if (state === 'nopunch' && punctNotYet_(dIso, repToday, repNowMin, r.startMin + grace)) state = 'notyet';
        dayDetail.push({ date: dIso, schedStartMin: r.startMin, actualMin: hasIn ? r.days[dIso].in : null,
          lateMin: (hasIn && lateMin > grace) ? lateMin : (hasIn ? 0 : null), state: state,
          ptoType: ptoType, holidayName: holMap[dIso] || null });
      }
      reps.push({
        id: r.id, name: r.name, tz: r.tz, startMin: r.startMin,
        days: dates.length, onTime: onTime, late: late,
        // null when every clock-in day in range was a half day (none graded)
        onTimePct: dates.length ? Math.round((onTime / dates.length) * 100) : null,
        halfDays: halfDates.length, halfShort: halfShort,
        avgLate: late ? Math.round(totLate / late) : 0,
        worst: worst,
        lunchOnTimePct: lunchDays ? Math.round((lunchOnTime / lunchDays) * 100) : null,
        // PR 3 (M2) — ADDITIVE. `days` stays the day COUNT the client + fixture
        // consume; the per-day array is `dayDetail` (never rename `days`).
        worstDate: worstDate,
        prevDays: prevN, prevOnTime: prevOn,
        prevOnTimePct: prevN ? Math.round((prevOn / prevN) * 100) : null,
        weekly: punctWeeklyBuckets_(dayDetail, fromDate, toDate, addDaysIso_),
        dayDetail: dayDetail,
      });
    });
    reps.sort(function (a, b) { return a.onTimePct - b.onTimePct || b.late - a.late; });   // least punctual first
    return { from: fromDate, to: toDate, grace: grace, reps: reps,
             prevFrom: prevFrom, prevTo: prevTo, ptoUnavailable: ptoUnavailable,
             archiveUnavailable: !!read.archiveError };   // TC2-9 — the archive was needed and could not be read
  } catch (err) { return { error: err.message }; }
}
/** The caller's resolved department memberships (canonical names), validated
 *  against the LIVE department map. Empty for reps not on a dept desk. */
function empDepartments_(emp) {
  if (!emp || !emp.departmentsRaw) return [];
  return drParseDepartments_(emp.departmentsRaw, Object.keys(getDepartmentEmails_() || {}));
}
/** Every roster rep's shift + breaks in the WORK-ANCHOR frame (minutes from
 *  that day's midnight), resolved through empShiftSchedule_ under `prop` (a
 *  sanitized draft, or null for the stored property). Conversion goes through
 *  convertDateTime_ on `dateIso` (a DST-correct instant, the getCoveragePlan
 *  pattern); a rep whose conversion fails is NAMED in `skipped`, never dropped
 *  silently (INV-187). */
function breakCoverageAgents_(prop, dateIso) {
  const anchor = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const rows = getEmployeeRosterRows_();
  const agents = [], skipped = [];
  const hhmm = function (m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') + ':00'; };
  withBreakSchedulesProp_(prop, function () {
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;   // F3: one predicate
      const id = String(rows[i][EMP.ID] || '').trim();
      const name = String(rows[i][EMP.NAME] || '').trim();
      if (!id || !name) continue;
      const tz = safeTimezone_(String(rows[i][EMP.TIMEZONE] || '').trim() || CONFIG.TIMEZONE);
      const sched = empShiftSchedule_({ id: id, scheduleRaw: rows[i][EMP.SCHEDULE] }, tz);
      const conv = convertDateTime_(dateIso, hhmm(sched.startMin), tz, anchor);
      const startMin = timeToMins_(conv.time);
      if (startMin === null) { skipped.push(name); continue; }
      const dayDelta = daysBetween_(dateIso, conv.date);
      const absStart = dayDelta * 1440 + startMin;
      agents.push({
        id: id, name: name, tz: tz, startMin: absStart, lengthMin: sched.lengthMin,
        perEmployee: !!sched.perEmployee,
        breaks: (sched.breaks || []).map(function (b) {
          return { label: b.label, startMin: absStart + (b.startMin - sched.startMin), lenMin: b.lenMin };
        }),
      });
    }
  });
  return { agents: agents, skipped: skipped, anchor: anchor };
}
/** Break coverage planner — ADMIN-gated (INV-136: it lives on the Admin card
 *  and previews an unsaved admin draft), READ-ONLY, bare `{error}` read shape.
 *  `payload.draft` (optional) = the editor's unsaved {schedules, employees,
 *  reminderMin} run through breakSchedSanitize_ — the SAME lenient read the
 *  stored property gets, so what the strip previews is exactly what a save
 *  would store; absent = the stored property. `payload.withVolume` adds the
 *  demand layer (the client fetches it ONCE per card open; a draft keystroke
 *  refresh leaves it off). Nothing here writes. */
function getBreakCoverage(payload) {
  const emp = getEmployeeInfo_();
  if (!emp) return { error: 'Not authorized.' };
  if (!emp.isAdmin) return { error: 'Admin access required.' };
  try {
    const p = payload || {};
    const draft = (p.draft && typeof p.draft === 'object' && !Array.isArray(p.draft)) ? breakSchedSanitize_(p.draft) : null;
    const anchor = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    const dateIso = Utilities.formatDate(new Date(), anchor, 'yyyy-MM-dd');
    const slotMin = Math.max(5, Number(CONFIG.BREAK_COVERAGE_SLOT_MIN) || 15);
    const startHour = (CONFIG.COVERAGE_BUSINESS_START_HOUR != null) ? CONFIG.COVERAGE_BUSINESS_START_HOUR : 8;
    const endHour = (CONFIG.COVERAGE_BUSINESS_END_HOUR != null) ? CONFIG.COVERAGE_BUSINESS_END_HOUR : 17;
    const minStaff = (CONFIG.COVERAGE_MIN_STAFF != null) ? CONFIG.COVERAGE_MIN_STAFF : 2;
    const goodStaff = (CONFIG.COVERAGE_STAFF_GOOD != null) ? CONFIG.COVERAGE_STAFF_GOOD : minStaff;
    const built = breakCoverageAgents_(draft, dateIso);
    const slots = breakCoverageSlots_(built.agents, { slotMin: slotMin, startHour: startHour, endHour: endHour });
    const volume = p.withVolume ? getCdrInboundVolume_({ slotMin: slotMin, startHour: startHour, endHour: endHour }) : null;
    return {
      workAnchorTz: anchor, date: dateIso, slotMin: slotMin, startHour: startHour, endHour: endHour,
      minStaff: minStaff, goodStaff: goodStaff, draft: !!draft,
      agents: built.agents.length, perEmployee: built.agents.filter(function (a) { return a.perEmployee; }).length,
      skipped: built.skipped, slots: slots, volume: volume,
    };
  } catch (err) { return { error: err.message }; }
}
function breakSchedulesAdminView_() {
  const cfg = CONFIG.SHIFT_SCHEDULE || {};
  const prop = getBreakSchedules_();
  const keySet = { DEFAULT: true };
  Object.keys(cfg.BY_TIMEZONE || {}).forEach(function (k) { keySet[k] = true; });
  if (prop) Object.keys(prop.schedules).forEach(function (k) { keySet[k] = true; });
  const rosterTz = [];
  const rosterMap = {};   // id → { id, name, timezone, scheduleRaw } (INV-183-included rows only)
  try {
    const rows = getEmployeeRosterRows_();
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;   // INV-183: one inclusion predicate
      const tz = String(rows[i][EMP.TIMEZONE] || '').trim();
      if (tz && rosterTz.indexOf(tz) < 0) rosterTz.push(tz);
      const id = String(rows[i][EMP.ID] || '').trim();
      if (id) rosterMap[id] = { id: id, name: String(rows[i][EMP.NAME] || '').trim(),
        timezone: tz || CONFIG.TIMEZONE, scheduleRaw: String(rows[i][EMP.SCHEDULE] || '').trim() };
    }
  } catch (e) { /* best-effort */ }
  const hm = function (m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); };
  const workAnchorTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  // Per-employee sections (operator 2026-09-02): every agent with a custom
  // entry, resolved through the SAME resolver the Clock chip and reminders
  // use, so the editor shows what ships. An entry whose id is no longer on
  // the roster (offboarded, or a typo'd hand edit) is listed as such so it
  // can be removed — never silently hidden. `tzMismatch` flags a roster tz
  // that differs from the CST work anchor (the profile-vs-anchor class):
  // the times shown are in THAT zone, which is the trap this week taught.
  const employees = Object.keys((prop && prop.employees) || {}).map(function (id) {
    const r = rosterMap[id];
    const tz = r ? safeTimezone_(r.timezone) : workAnchorTz;
    const eff = empShiftSchedule_({ id: id, scheduleRaw: r ? r.scheduleRaw : '' }, tz);
    return { id: id, name: r ? r.name : '', onRoster: !!r, timezone: tz,
      tzMismatch: !r ? false : !tzEquivalent_(tz, workAnchorTz),
      breaks: eff.breaks.map(function (b) { return { label: b.label, start: hm(b.startMin), len: b.lenMin }; }) };
  }).sort(function (a, b) { return (a.name || a.id).localeCompare(b.name || b.id); });
  const roster = Object.keys(rosterMap).map(function (id) {
    return { id: id, name: rosterMap[id].name, timezone: rosterMap[id].timezone,
      tzMismatch: !tzEquivalent_(safeTimezone_(rosterMap[id].timezone), workAnchorTz) };
  }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  const schedules = Object.keys(keySet).sort(function (a, b) {
    return a === 'DEFAULT' ? -1 : (b === 'DEFAULT' ? 1 : a.localeCompare(b));
  }).map(function (key) {
    // 'DEFAULT' is not a timezone — resolve it via a tz no BY_TIMEZONE/property
    // key can match (sanitized property keys are trimmed; a leading space can
    // never survive), which lands on the DEFAULT entries at every layer.
    // Routed through the INV-149 resolver — a null empLike has no column-O
    // override, so this IS the tz-level schedule.
    const eff = empShiftSchedule_(null, key === 'DEFAULT' ? ' none' : key);
    return {
      key: key,
      custom: !!(prop && prop.schedules[key] !== undefined),
      breaks: eff.breaks.map(function (b) { return { label: b.label, start: hm(b.startMin), len: b.lenMin }; }),
    };
  });
  return {
    schedules: schedules,
    employees: employees,
    roster: roster,
    workAnchorTz: workAnchorTz,
    reminderMin: (prop && prop.reminderMin) || parseInt(cfg.BREAK_REMINDER_MINUTES, 10) || 10,
    configReminderMin: parseInt(cfg.BREAK_REMINDER_MINUTES, 10) || 10,
    rosterTimezones: rosterTz.sort(),
  };
}
/** Strict per-break validation for saveBreakSchedules — names the first
 *  problem (the editor should say what is wrong, not silently drop).
 *  Everything it accepts round-trips through breakListSanitize_ unchanged. */
function breakListValidate_(arr, label) {
  if (!Array.isArray(arr)) return { error: 'Breaks for "' + label + '" must be a list.' };
  if (arr.length > 10) return { error: 'Too many breaks for "' + label + '" (max 10).' };
  const clean = [];
  for (let j = 0; j < arr.length; j++) {
    const b = arr[j] || {};
    const start = String(b.start || '').trim();
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(start)) {
      return { error: 'Break start time for "' + label + '" must be H:mm (got "' + start + '").' };
    }
    const len = parseInt(b.len, 10);
    if (!(len >= 1 && len <= 240)) {
      return { error: 'Break length for "' + label + '" must be 1–240 minutes.' };
    }
    clean.push({ label: String(b.label || '').trim().substring(0, 40) || 'Break', start: start, len: len });
  }
  return { breaks: clean };
}
/** Admin-gated (INV-136 / INV-57 family): persist the break-schedule overrides
 *  to Script Property SHIFT_BREAK_SCHEDULES (operator 2026-08-27 — "where does
 *  the break schedule information go?": previously ONLY editable in
 *  CONFIG.SHIFT_SCHEDULE, i.e. a redeploy). Payload:
 *  { reminderMin, schedules: { DEFAULT|<IANA tz>: [{label,start,len}] },
 *    employees?: { <rosterId>: [{label,start,len}] } } (per-agent layer, 2026-09-02).
 *  STRICT validation with named errors (an editor should say what is wrong,
 *  not silently drop — the saveSpanishInboxMembers posture); everything
 *  accepted here round-trips through breakSchedSanitize_ unchanged (pinned),
 *  so the read side can never disagree with a save. An EMPTY breaks array is
 *  valid ("no breaks for this key" — e.g. turning reminders off for one tz);
 *  a key ABSENT from the map inherits (tz → DEFAULT → CONFIG). Saving zero
 *  keys at the CONFIG reminder DELETES the property (the umsTheme posture: an
 *  untouched deployment and a deliberately-reset one look identical). Writes
 *  an AdminConfigChange audit row; resets the per-execution memo. */
function saveBreakSchedules(payload, baseline) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { success: false, error: 'Expected a break-schedule payload.' };
    }
    const src = payload.schedules;
    if (!src || typeof src !== 'object' || Array.isArray(src)) {
      return { success: false, error: 'Expected a schedules map.' };
    }
    const keys = Object.keys(src);
    if (keys.length > 20) return { success: false, error: 'Too many timezone schedules (max 20).' };
    const schedules = {};
    for (let i = 0; i < keys.length; i++) {
      const key = String(keys[i]).trim();
      if (key !== 'DEFAULT' && !/^[A-Za-z]+(\/[A-Za-z0-9_\-+]+)+$/.test(key)) {
        return { success: false, error: 'Not a valid timezone key: "' + key + '" — use DEFAULT or an IANA id like America/Chicago.' };
      }
      const v = breakListValidate_(src[keys[i]], key);
      if (v.error) return { success: false, error: v.error };
      schedules[key] = v.breaks;   // EMPTY is valid — "no breaks for this key"
    }
    // Per-employee layer (operator 2026-09-02): { employees: { <id>: [...] } },
    // optional (absent = none). Keys are ROSTER IDS and must exist on the
    // roster — a typo'd id would be a silent no-op forever, so it is refused
    // by name; an OFFBOARDED id (name kept, email cleared) still resolves,
    // because the editor lists it as off-roster precisely so it can be
    // removed. An explicitly EMPTY list = "no breaks for this agent".
    const esrc = payload.employees;
    const employees = {};
    if (esrc !== undefined && esrc !== null) {
      if (typeof esrc !== 'object' || Array.isArray(esrc)) return { success: false, error: 'Expected an employees map.' };
      const ekeys = Object.keys(esrc);
      if (ekeys.length > BREAK_EMP_MAX_KEYS) return { success: false, error: 'Too many per-agent schedules (max ' + BREAK_EMP_MAX_KEYS + ').' };
      let known = null;
      if (ekeys.length) {
        known = {};
        const rows = getEmployeeRosterRows_();
        for (let i = 1; i < rows.length; i++) {
          const rid = String(rows[i][EMP.ID] || '').trim();
          if (rid) known[rid] = String(rows[i][EMP.NAME] || '').trim();
        }
      }
      for (let i = 0; i < ekeys.length; i++) {
        const id = String(ekeys[i]).trim();
        if (!BREAK_EMP_KEY_RE.test(id)) return { success: false, error: 'Not a valid employee id: "' + id + '".' };
        if (!(id in known)) return { success: false, error: 'Employee id "' + id + '" is not on the roster.' };
        const v = breakListValidate_(esrc[ekeys[i]], known[id] || id);
        if (v.error) return { success: false, error: v.error };
        employees[id] = v.breaks;
      }
    }
    const rm = parseInt(payload.reminderMin, 10);
    if (!(rm >= 1 && rm <= 120)) return { success: false, error: 'Reminder lead must be 1–120 minutes.' };
    const props = PropertiesService.getScriptProperties();
    const configReminder = parseInt((CONFIG.SHIFT_SCHEDULE || {}).BREAK_REMINDER_MINUTES, 10) || 10;
    const empCount = Object.keys(employees).length;
    // F15 (Cycle 28): written only when the stored schedules are the ones this page loaded.
    const w = adminCfgSave_('breakSchedules', null, baseline, { write: function () {
      if (Object.keys(schedules).length === 0 && empCount === 0 && rm === configReminder) {
        props.deleteProperty('SHIFT_BREAK_SCHEDULES');
      } else {
        const blob = { schedules: schedules };
        if (empCount > 0) blob.employees = employees;   // absent when empty — a pre-existing blob stays byte-identical
        blob.reminderMin = rm;                          // key order mirrors breakSchedSanitize_ so read ≡ write byte-for-byte
        propSetBounded_('SHIFT_BREAK_SCHEDULES', JSON.stringify(blob), { hint: 'remove a customized section or per-agent schedule' });
      }
    } });
    if (w.refusal) return w.refusal;
    _breakSchedulesCache = undefined;   // re-read within this execution
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0,
      'Updated break schedules (' + Object.keys(schedules).length + ' schedule(s), ' + empCount + ' per-agent, reminder ' + rm + 'm)', emp.email);
    return { success: true, stamp: w.stamp, breakSchedules: breakSchedulesAdminView_() };
  } catch (err) { return { success: false, error: err.message }; }
}
// M-1 (cycle 10): returns the LAST matching row, not the first. When duplicate
// same-(emp, date, type) rows exist (pre-guard stale-window double punches,
// direct sheet edits), the last row is the one a manager was shown — so an
// update MUST target it or they edit a row different from the one displayed.
// Single-row days (the normal case) are unaffected. A4 note: managerSaveDay no
// longer routes through here (it plans against row INDICES, because a day can
// now carry N break pairs and this returns one row per TYPE); the remaining
// caller is the adjust-queue writer, which is single-punch by construction.
function findExistingPunch_(empId, date, punchType) {
  const sheet = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
  const rows = sheet.getDataRange().getValues();
  let found = null;
  for (let i = 2; i < rows.length; i++) {
    if (String(rows[i][ADP.EMP_ID]).trim() !== empId) continue;
    if (normalizeDate_(rows[i][ADP.DATE]) !== date) continue;
    if (normalizeType_(String(rows[i][ADP.COMMENTS])) !== punchType) continue;
    // `time` is additive (B3, 2026-09-01) — the resume path needs the existing
    // ClockOut's stamp to validate the resume time against it and to state the
    // unpaid gap. Every prior caller reads only sheet/rowIndex.
    found = { sheet, rowIndex: i + 1, time: normalizeTime_(rows[i][ADP.TIME]) };
  }
  return found;
}
/** Roster column E (PayCycle) and F (PayAnchor) as the app uses them — the ONE
 *  reader both employee lookups share. 'Biweekly' only for a cell that reads
 *  `biweekly` (any case, trimmed — the same test the presence rule and the
 *  exports use); everything else is 'Monthly'. Until 2026-09-29 only
 *  getEmployeeInfo_ read these, and lookupEmployeeById_ returned no payCycle
 *  at all — so a manager opening a Philippines rep's Pay Statement got the
 *  'Monthly' default and a month-long period (operator report).
 *  F18 (cycle 25): the anchor is the ORG's — onboarding allows one biweekly
 *  anchor on the whole roster, so every biweekly rep but its holder has a blank
 *  cell, and the Time / PTO rail fell back to the calendar month under an
 *  80-hour target. A biweekly rep with no cell of their own gets `orgAnchor`
 *  (`orgBiweeklyAnchor_`, the rule the biweekly export already reads). */
function empPayCycle_(row, orgAnchor) {
  const cycleRaw = String((row && row[EMP.PAY_CYCLE]) || '').trim();
  const anchorRaw = row ? row[EMP.PAY_ANCHOR] : null;
  const biweekly = cycleRaw.toLowerCase() === 'biweekly';
  const own = anchorRaw ? normalizeDate_(anchorRaw) : null;
  return { payCycle: biweekly ? 'Biweekly' : 'Monthly',
    payAnchor: own || (biweekly && orgAnchor ? orgAnchor : null) };
}
/** F18 (cycle 25) — THE org biweekly anchor: the first biweekly roster row
 *  with a PayAnchor cell (header row skipped), normalized; null when none.
 *  `getCurrentBiweeklyRange_` (the automated export) and every employee lookup
 *  read it, so a rep's pay period and the export's are one period. */
function orgBiweeklyAnchor_(rows) {
  for (let i = 1; i < (rows || []).length; i++) {
    const cycle = String(rows[i][EMP.PAY_CYCLE] || '').trim().toLowerCase();
    if (cycle === 'biweekly' && rows[i][EMP.PAY_ANCHOR]) return normalizeDate_(rows[i][EMP.PAY_ANCHOR]);
  }
  return null;
}
function getEmployeeInfo_() {
  const email = getActiveUserEmail_();
  if (!email) return null;
  const rows = getEmployeeRosterRows_();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.EMAIL]).toLowerCase().trim() === email) {
      const pc = empPayCycle_(rows[i], orgBiweeklyAnchor_(rows));   // F18
      const cycle = pc.payCycle, anchor = pc.payAnchor;
      const mgrRaw = String(rows[i][EMP.IS_MANAGER] || '').trim().toLowerCase();
      const isManager = (mgrRaw === 'true' || mgrRaw === 'yes' || mgrRaw === 'y' || mgrRaw === '1');
      let tzRaw = rows[i][EMP.TIMEZONE];
      if (tzRaw === null || tzRaw === undefined) tzRaw = '';
      const timezone = String(tzRaw).trim() || CONFIG.TIMEZONE;
      // PtoEnabled defaults to TRUE — blank/missing column means PTO enabled (back-compat)
      // Mark FALSE for contractors (e.g. PH team) who don't get paid leave.
      // Sheets coerces the strings 'TRUE'/'FALSE' to native booleans on write, so a
      // naive `value || ''` would short-circuit boolean `false` to '' and read as enabled.
      const ptoVal = rows[i][EMP.PTO_ENABLED];
      const ptoRaw = (ptoVal === null || ptoVal === undefined || ptoVal === '')
        ? '' : String(ptoVal).trim().toLowerCase();
      const ptoEnabled = !(ptoRaw === 'false' || ptoRaw === 'no' || ptoRaw === 'n' || ptoRaw === '0');
      return {
        email,
        id: String(rows[i][EMP.ID]).trim(),
        name: String(rows[i][EMP.NAME]).trim(),
        sheetId: rows[i][EMP.SHEET_ID] ? String(rows[i][EMP.SHEET_ID]).trim() : null,
        callNotesSheetId: cnEnrolledSheetId_(rows[i]) || null,
        payCycle: cycle, payAnchor: anchor, isManager, isAdmin: empIsAdmin_(email, isManager), timezone, ptoEnabled,
        annualLeave: parseFloat(rows[i][EMP.ANNUAL_LEAVE]) || 0,
        sickLeave:   parseFloat(rows[i][EMP.SICK_LEAVE])   || 0,
        managerEmail: String(rows[i][EMP.MANAGER_EMAIL] || '').toLowerCase().trim(),
        departmentsRaw: String(rows[i][EMP.DEPARTMENTS] || '').trim(),   // parsed lazily via empDepartments_
        scheduleRaw: String(rows[i][EMP.SCHEDULE] || '').trim(),          // per-rep shift override (Turn D)
        ptoAccrualPerBasis: empPtoAccrual_(rows[i][EMP.PTO_ACCRUAL]),   // column Q — PTO hours per basis hours worked (INV-194)
      };
    }
  }
  return null;
}
function lookupEmployeeById_(empId) {
  const rows = getEmployeeRosterRows_();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][EMP.ID]).trim() !== empId) continue;
    let tzRaw = rows[i][EMP.TIMEZONE];
    if (tzRaw === null || tzRaw === undefined) tzRaw = '';
    // Sheets coerces 'TRUE'/'FALSE' strings to native booleans — see getEmployeeInfo_ for full note
    const ptoVal = rows[i][EMP.PTO_ENABLED];
    const ptoRaw = (ptoVal === null || ptoVal === undefined || ptoVal === '')
      ? '' : String(ptoVal).trim().toLowerCase();
    const ptoEnabled = !(ptoRaw === 'false' || ptoRaw === 'no' || ptoRaw === 'n' || ptoRaw === '0');
    const pc = empPayCycle_(rows[i], orgBiweeklyAnchor_(rows));   // F18
    return {
      id: empId,
      name: String(rows[i][EMP.NAME]).trim(),
      payCycle: pc.payCycle, payAnchor: pc.payAnchor,
      email: String(rows[i][EMP.EMAIL]).trim(),
      timezone: String(tzRaw).trim() || CONFIG.TIMEZONE,
      sheetId: rows[i][EMP.SHEET_ID] ? String(rows[i][EMP.SHEET_ID]).trim() : null,
      callNotesSheetId: cnEnrolledSheetId_(rows[i]) || null,
      annualLeave: parseFloat(rows[i][EMP.ANNUAL_LEAVE]) || 0,
      sickLeave:   parseFloat(rows[i][EMP.SICK_LEAVE])   || 0,
      ptoEnabled,
      managerEmail: String(rows[i][EMP.MANAGER_EMAIL] || '').toLowerCase().trim(),
      departmentsRaw: String(rows[i][EMP.DEPARTMENTS] || '').trim(),
      scheduleRaw: String(rows[i][EMP.SCHEDULE] || '').trim(),
      ptoAccrualPerBasis: empPtoAccrual_(rows[i][EMP.PTO_ACCRUAL]),
      company: String(rows[i][EMP.COMPANY] == null ? '' : rows[i][EMP.COMPANY]).trim(),   // ED4: column S
    };
  }
  return null;
}
function getTodayPunches_(empId, empTz) {
  const today = fmtDateTz_(new Date(), empTz || CONFIG.TIMEZONE);
  const rows  = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
  const punches = [];
  for (let i = 2; i < rows.length; i++) {
    if (String(rows[i][ADP.EMP_ID]).trim() !== empId) continue;
    if (normalizeDate_(rows[i][ADP.DATE]) !== today) continue;
    const raw = String(rows[i][ADP.COMMENTS]);
    punches.push({
      time: normalizeTime_(rows[i][ADP.TIME]), direction: String(rows[i][ADP.DIR]),
      type: normalizeType_(raw), isAdjustment: raw.indexOf('ADJ-') === 0,
    });
  }
  // Sheet rows are in APPEND order, not time order — a same-day back-fill
  // (approved adjustment request, manager Day Edit, immediate adjust) lands
  // last and would otherwise scramble every order-sensitive consumer
  // (getNextActions_, the client's status sentence / day ribbon / hours).
  // Normalized times are "HH:mm:ss", so a lexicographic sort is chronological.
  punches.sort((a, b) => a.time.localeCompare(b.time));
  return { today, punches };
}
function getNextActions_(punches) {
  // C17 batch-6: derive the state from the last RECOGNIZED punch type. A
  // hand-edited/garbage COMMENTS value is not a state — treating it as one
  // fell through to ['Adjust'] and, via the INV-155 live sequence guard,
  // locked the rep out of live punching for the rest of the day.
  let last = null;
  for (let i = punches.length - 1; i >= 0; i--) {
    if (PUNCH_LABELS_.indexOf(punches[i].type) >= 0) { last = punches[i].type; break; }
  }
  if (!last) return ['ClockIn','Adjust'];
  if (last === 'ClockOut') return ['Adjust'];
  if (last === 'ClockIn' || last === 'LunchIn') return ['LunchOut','ClockOut','Adjust'];
  if (last === 'LunchOut') return ['LunchIn','ClockOut','Adjust'];
  return ['Adjust'];
}
function appendToAdpSheet_(emp, date, time, dir, commentValue) {
  getAdpSS_().getSheetByName(CONFIG.ADP_TAB)
    .appendRow(sheetSafeRow_([emp.id, emp.name, date, time, dir, 'None', 'Missing punch', 'SUBMIT', commentValue]));
}
/** 26post P2 — the export's holiday credits: [{id, name, date, holiday, hours}]
 *  for every rep on the roster today (inside `allowedIds` when the export is
 *  one pay cycle's), one per weekday holiday in [start, end], by date then name.
 *  Cycle 28 F39: only holidays that have HAPPENED — up to `todayIso`, the pay
 *  statement's and the close card's rule. The export passed its own end date,
 *  so 1–31 Dec exported on the 11th listed 8 h for the 25th for every rep,
 *  whoever leaves first. → {credits, later}: `later` names the weekday
 *  holidays in the range that are still to come, so the list is never read as
 *  "no other holiday in this range". */
function exportHolidayCredits_(empRows, allowedIds, start, end, todayIso) {
  const years = {};
  years[start.substring(0, 4)] = 1; years[end.substring(0, 4)] = 1;
  const hol = payStmtHolidays_(Object.keys(years).map(function (y) { return getCompanyHolidays_(Number(y)); }), start, end);
  const split = exportHolidaySplit_(payHolidayCredits_(hol, start, end, HOLIDAY_CREDIT_HOURS), todayIso);
  return { credits: exportHolidayCreditRows_(empRows, allowedIds, split.credited), later: split.later };
}
/** PURE (Node-pinned) — F39: a range's holiday credits split at today: the
 *  ones whose day has come (today included), and the ones still to come as
 *  [{date, name}]. No `todayIso` (not given) credits nothing later. */
function exportHolidaySplit_(credits, todayIso) {
  const today = /^\d{4}-\d{2}-\d{2}$/.test(String(todayIso || '')) ? String(todayIso) : '';
  const credited = [], later = [];
  (credits || []).forEach(function (c) {
    if (today && c.date <= today) credited.push(c); else later.push({ date: c.date, name: c.name });
  });
  return { credited: credited, later: later };
}
/** PURE (Node-pinned) — the credit list for the reps the export covers. */
function exportHolidayCreditRows_(empRows, allowedIds, credits) {
  // FO-26-109: a holiday is credited only inside a person's start and end
  // dates; an offboarded rep WITH an end date is credited the holidays before
  // it (one with none is left out, as before — when they left is not known).
  const bounds = empDateBoundsFrom_(empRows);
  const reps = [];
  for (let i = 1; i < (empRows || []).length; i++) {
    const id = payrollSubjectId_(empRows[i]);
    if (!id || (allowedIds && !allowedIds.has(id))) continue;
    const off = !empRosterEmail_(empRows[i]);
    if (off && !(bounds[id] && bounds[id].end)) continue;   // payHolidayCovers_ credits them nothing
    reps.push({ id: id, name: String(empRows[i][EMP.NAME] || '').trim(), offboarded: off });
  }
  reps.sort(function (a, b) { return a.name.localeCompare(b.name); });
  const out = [];
  (credits || []).forEach(function (c) {
    reps.forEach(function (r) { if (payHolidayCovers_(bounds[r.id], r.offboarded, c.date)) out.push({ id: r.id, name: r.name, date: c.date, holiday: c.name, hours: c.hours }); });
  });
  return out;
}
/** PURE (Node-pinned) — FO-26-109: a roster date cell as yyyy-MM-dd, or ''.
 *  The cached roster has already formatted a Date cell (getEmployeeRosterRows_);
 *  a typed string is taken only in that shape. */
function empDateIso_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : fmtDate_(v);
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v == null ? '' : v).trim());
  return m ? m[1] : '';
}
/** PURE (Node-pinned) — FO-26-109: {id: {start, end}} for every row with a
 *  payroll id (an offboarded rep included) and a start or end date. */
function empDateBoundsFrom_(rows) {
  const out = {};
  for (let i = 1; i < (rows || []).length; i++) {
    const id = payrollSubjectId_(rows[i]);
    if (!id) continue;
    const start = empDateIso_(rows[i][EMP.START_DATE]), end = empDateIso_(rows[i][EMP.END_DATE]);
    if (start || end) out[id] = { start: start, end: end };
  }
  return out;
}
/** PURE (Node-pinned) — Cycle 27 A6 (INV-537): the people ON the roster (an
 *  email) whose EndDate is already past — offboarding writes one, so a row
 *  with both was re-onboarded by hand and keeps a date that stops its holiday
 *  credits (payHolidayCovers_) silently. Names, sorted. */
function rosterPastEndDates_(rows, todayIso) {
  const out = [];
  for (let i = 1; i < (rows || []).length; i++) {
    if (!empRosterEmail_(rows[i])) continue;
    const end = empDateIso_(rows[i][EMP.END_DATE]);
    if (end && end < todayIso) out.push(String(rows[i][EMP.NAME] || '').trim() || String(rows[i][EMP.ID] || '').trim());
  }
  return out.sort(function (a, b) { return a.localeCompare(b); });
}
/** FO-26-109 — ADMIN-gated: set (or clear, with '') a person's start and end
 *  dates — on the roster or offboarded. Refused before the lock; a start after
 *  the end is refused by name. */
function adminSetEmployeeDates(empId, startDate, endDate) {
  try {
    const caller = getEmployeeInfo_();
    if (!caller || !caller.isAdmin) return { error: 'Admin access required.' };
    const id = String(empId || '').trim();
    const start = String(startDate || '').trim(), end = String(endDate || '').trim();
    const shape = /^\d{4}-\d{2}-\d{2}$/;
    if (!id) return { error: 'No employee given.' };
    if ((start && !shape.test(start)) || (end && !shape.test(end))) return { error: 'Dates are yyyy-MM-dd, or blank.' };
    if (start && end && start > end) return { error: 'The start date is after the end date.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let name = '';
    try {
      const sheet = getAdpSS_().getSheetByName(CONFIG.EMPLOYEE_TAB);
      const ids = sheet.getRange(2, EMP.ID + 1, Math.max(sheet.getLastRow() - 1, 1), 1).getValues();
      let at = -1;
      for (let i = 0; i < ids.length; i++) { if (String(ids[i][0] || '').trim() === id) { at = i; break; } }
      if (at < 0) return { error: 'Employee not found: ' + id };
      name = String(sheet.getRange(at + 2, EMP.NAME + 1).getValue() || '').trim();
      sheet.getRange(at + 2, EMP.START_DATE + 1, 1, 2).setValues(sheetSafeRows_([[start, end]]));
      invalidateRosterCache_();
    } finally { lock.releaseLock(); }
    try { writeAuditLog_(caller, 'EmployeeDates', '', '', false, 0, id + ': start ' + (start || 'blank') + ', end ' + (end || 'blank')); } catch (_) {}
    return { success: true, id: id, name: name, startDate: start, endDate: end };
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — P2: the export's holiday lines, one per holiday:
 *  "2026-11-26 Thanksgiving — 8 h each: Avery Blake, Sam Ortiz". */
function exportHolidayLines_(list) {
  const byDate = {};
  (list || []).forEach(function (c) {
    const k = c.date + '|' + c.holiday + '|' + c.hours;
    (byDate[k] = byDate[k] || []).push(c.name || c.id);
  });
  return Object.keys(byDate).sort().map(function (k) {
    const p = k.split('|');
    return p[0] + ' ' + p[1] + ' — ' + p[2] + ' h each: ' + byDate[k].join(', ');
  });
}
/** PURE (Node-pinned) — round 12 E2: the inferred punches an export names,
 *  one line each ("Avery Blake · 2026-10-27 · Clock In 07:56"), and how many
 *  more when the list was capped. */
function exportInferredLines_(list, total) {
  const label = { ClockIn: 'Clock In', ClockOut: 'Clock Out', LunchOut: 'Break out', LunchIn: 'Break return' };
  const lines = (list || []).map(function (p) {
    return [p.name || p.id, p.date, (label[p.type] || p.type) + ' ' + p.time].join(' · ');
  });
  const more = (total || 0) - lines.length;
  if (more > 0) lines.push('and ' + more + ' more');
  return lines;
}
/** 25post round 12 E2 — mark (or unmark) a Timesheet row as inferred from app
 *  activity, in column J (ADP.INFERRED), past the nine columns the ADP upload
 *  carries. Unmarking a tab that has no column J is a no-op; marking grows the
 *  grid and names the column the first time. Callers hold the script lock. */
function adpSetInferred_(sheet, rowIndex, on) {
  adpSetSource_(sheet, rowIndex, on ? ADP_INFERRED_MARK : '');
}
/** Cycle 26 DQ3 — write column J's mark: ADP_INFERRED_MARK, ADP_CONFIRMED_MARK
 *  or '' (a person's own time). The one writer of that column. */
function adpSetSource_(sheet, rowIndex, mark) {
  const col = ADP.INFERRED + 1;
  if (sheet.getMaxColumns() < col) {
    if (!mark) return;
    sheet.insertColumnsAfter(sheet.getMaxColumns(), col - sheet.getMaxColumns());
  }
  if (mark && !String(sheet.getRange(1, col).getValue() || '').trim()) sheet.getRange(1, col).setValue(sheetSafe_('Source'));
  sheet.getRange(rowIndex, col).setValue(sheetSafe_(mark || ''));
}
/** 26post P1 (operator 2026-12-09) — write column K (ADP.ADJ_REASON), the
 *  reason an adjusted punch gives, so the pay statement can say why a day
 *  changed. Free text a person typed, so a plain-text cell ('@', g144 — a
 *  reason of "3/4" must stay "3/4"). '' clears a reason an earlier edit left
 *  (a later edit with no reason does not keep the old one's word). A tab with
 *  no column K grows one only to hold a reason. Callers hold the script lock. */
function adpSetAdjReason_(sheet, rowIndex, reason) {
  const col = ADP.ADJ_REASON + 1;
  const text = String(reason || '').replace(/\s+/g, ' ').trim().slice(0, ADP_ADJ_REASON_MAX);
  if (sheet.getMaxColumns() < col) {
    if (!text) return;
    sheet.insertColumnsAfter(sheet.getMaxColumns(), col - sheet.getMaxColumns());
  }
  if (text && !String(sheet.getRange(1, col).getValue() || '').trim()) sheet.getRange(1, col).setValue(sheetSafe_(ADP_ADJ_REASON_HEADER));
  const cell = sheet.getRange(rowIndex, col);
  cell.setNumberFormat('@');
  cell.setValue(sheetText_(text));
}
/** PURE (Node-pinned) — P1: an adjusted Timesheet row's reason, '' for none or a row that is not an adjustment. */
function adpRowAdjReason_(row) {
  if (!row || String(row[ADP.COMMENTS] || '').indexOf('ADJ-') !== 0) return '';
  return storedText_(row[ADP.ADJ_REASON]).trim().slice(0, ADP_ADJ_REASON_MAX);
}
/** FO-28-9 (28post) — free text read back from an ADP-sheet cell. A reason
 *  typed as "12/5" or "8:05" before its column was plain text (Cycle 28 F38)
 *  was stored as a Date, and read back as "Sat Dec 05 2026 00:00:00 GMT…" on
 *  the pay statement and in the decision email. Such a cell reads as the date
 *  or the time it holds; what was typed is not recoverable. */
function storedText_(v) {
  if (v == null) return '';
  if (!(v instanceof Date)) return String(v);
  if (isNaN(v.getTime())) return '';
  const tz = adpSheetTz_();
  if (Number(Utilities.formatDate(v, tz, 'yyyy')) < 1901) return Utilities.formatDate(v, tz, 'H:mm');   // a time alone is stored on 1899-12-30
  return Utilities.formatDate(v, tz, Utilities.formatDate(v, tz, 'HH:mm') === '00:00' ? 'M/d/yyyy' : 'M/d/yyyy H:mm');
}
/** PURE (Node-pinned) — is this Timesheet row marked inferred? A CONFIRMED
 *  row is not: its time has been checked by a manager (DQ3). */
function adpRowInferred_(row) {
  return String((row && row[ADP.INFERRED]) || '').trim() === ADP_INFERRED_MARK;
}
/** PURE (Node-pinned) — DQ3: was this row's inferred time confirmed as is? */
function adpRowConfirmed_(row) {
  return String((row && row[ADP.INFERRED]) || '').trim() === ADP_CONFIRMED_MARK;
}
/** PURE (Node-pinned) — DQ3: the export's line for confirmed punches, '' for
 *  none: "2 punches set from app activity, confirmed by a manager". */
function exportConfirmedLine_(n) {
  n = Number(n) || 0;
  return n > 0 ? n + ' punch' + (n === 1 ? '' : 'es') + ' set from app activity, confirmed by a manager' : '';
}
function openPersonalSs_(sheetId) {
  if (!_personalSsCache[sheetId]) _personalSsCache[sheetId] = SpreadsheetApp.openById(sheetId);
  return _personalSsCache[sheetId];
}
function writeToEmployeeSheet_(emp, date, time, dir, punchType) {
  const ROW_LABEL_MAP = { ClockIn:'Clock In', LunchOut:'Lunch Out', LunchIn:'Lunch Return', ClockOut:'Clock Out' };
  try {
    const ss        = openPersonalSs_(emp.sheetId);
    const empTz     = empTz_(emp);
    const dateObj   = Utilities.parseDate(date + 'T12:00:00', empTz, "yyyy-MM-dd'T'HH:mm:ss");
    const monthName = Utilities.formatDate(dateObj, empTz, 'MMMM yyyy');
    const sheet     = ss.getSheetByName(monthName);
    if (!sheet) return;
    const dayNum = parseInt(Utilities.formatDate(dateObj, empTz, 'd'), 10);
    const data   = sheet.getDataRange().getValues();
    const rowIdx = data.findIndex(r => String(r[0]).trim() === ROW_LABEL_MAP[punchType]);
    const colIdx = data[0].findIndex(h => Number(h) === dayNum);
    if (rowIdx !== -1 && colIdx !== -1) sheet.getRange(rowIdx + 1, colIdx + 1).setValue(sheetSafe_(time));
  } catch (e) {
    console.warn('writeToEmployeeSheet_ skipped: ' + e.message);
    try { writeAuditLog_(emp, 'PersonalSheetSyncFail', date, time, false, 0,
      `writeToEmployeeSheet_ failed for ${punchType}: ${e.message}`); } catch (_) {}
  }
}
function clearFromEmployeeSheet_(emp, date, punchType) {
  if (!emp || !emp.sheetId) return;
  const ROW_LABEL_MAP = { ClockIn:'Clock In', LunchOut:'Lunch Out', LunchIn:'Lunch Return', ClockOut:'Clock Out' };
  try {
    const ss        = openPersonalSs_(emp.sheetId);
    const empTz     = empTz_(emp);
    const dateObj   = Utilities.parseDate(date + 'T12:00:00', empTz, "yyyy-MM-dd'T'HH:mm:ss");
    const monthName = Utilities.formatDate(dateObj, empTz, 'MMMM yyyy');
    const sheet     = ss.getSheetByName(monthName);
    if (!sheet) return;
    const dayNum = parseInt(Utilities.formatDate(dateObj, empTz, 'd'), 10);
    const data   = sheet.getDataRange().getValues();
    const rowIdx = data.findIndex(r => String(r[0]).trim() === ROW_LABEL_MAP[punchType]);
    const colIdx = data[0].findIndex(h => Number(h) === dayNum);
    if (rowIdx !== -1 && colIdx !== -1) sheet.getRange(rowIdx + 1, colIdx + 1).setValue(sheetSafe_(''));
  } catch (e) {
    console.warn('clearFromEmployeeSheet_ skipped: ' + e.message);
    try { writeAuditLog_(emp, 'PersonalSheetSyncFail', date, '', false, 0,
      `clearFromEmployeeSheet_ failed for ${punchType}: ${e.message}`); } catch (_) {}
  }
}
function getOrCreateTimeOffSheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(CONFIG.TIMEOFF_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.TIMEOFF_TAB);
    sheet.appendRow(sheetSafeRow_(TO_HEADERS));
    sheet.setFrozenRows(1);
    return sheet;
  }
  // TC-04 (cycle 23): self-heal the trailing Deducted header once (the
  // getOrCreatePunchAdjustSheet_ pattern) — an existing tab predates it.
  try {
    if (sheet.getLastColumn() < TO_HEADERS.length) {
      sheet.getRange(1, 1, 1, TO_HEADERS.length).setValues(sheetSafeRows_([TO_HEADERS]));
    }
  } catch (e) { /* best-effort — a read still works, DEDUCTED just reads '' (the legacy rule) */ }
  return sheet;
}
function getOrCreatePunchAdjustSheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(CONFIG.PUNCH_ADJUST_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.PUNCH_ADJUST_TAB);
    sheet.appendRow(sheetSafeRow_(PAR_HEADERS));
    sheet.setFrozenRows(1);
    return sheet;
  }
  // Self-heal a short header once (the getOrCreateEmpDocSheet_ / KB pattern):
  // an existing tab predates the trailing Action column.
  try {
    if (sheet.getLastColumn() < PAR_HEADERS.length) {
      sheet.getRange(1, 1, 1, PAR_HEADERS.length).setValues(sheetSafeRows_([PAR_HEADERS]));
    }
  } catch (e) { /* best-effort — a read still works, ACTION just reads '' */ }
  return sheet;
}
/** Employee batch submit of punch-adjustment requests (#4a). No punch is
 *  written — each lands as a Pending row for manager approval. Atomic: the
 *  whole batch is rejected if any entry is invalid (same guards as
 *  recordPunch's adjustment path: date/time shape, known punch type, future
 *  reject, adjust window, reason beyond OLD_ADJUST_ALERT_DAYS). Caller-scoped,
 *  locked. */
/** PURE (Node-pinned) — a request's ACTION cell, read in ONE place: 'resume'
 *  (B3), 'confirm' (cycle 26 DS1 — the rep asks that a clock time set from app
 *  activity be confirmed as it stands) or the ordinary 'set'. A blank legacy
 *  cell, and anything else, is 'set'. */
function parAction_(v) {
  const a = String(v == null ? '' : v).trim().toLowerCase();
  return a === 'resume' ? 'resume' : a === 'confirm' ? 'confirm' : 'set';
}
/** PURE (Node-pinned) — DS1: what a CONFIRM request finds on its day. `matches`
 *  is the day's rows of that clock type in sheet order ({rowIndex, time 'HH:mm',
 *  inferred, confirmed}); the SHOWN row is the last. → {code}: 'ok' (still
 *  inferred at the requested time — with rowIndex), 'done' (already confirmed
 *  at that time), 'none' (no such punch), 'changed' (another time now stands),
 *  'plain' (that time, but never marked — nothing to confirm). */
function confirmRequestTarget_(matches, reqTime) {
  const list = matches || [];
  const cur = list[list.length - 1];
  if (!cur) return { code: 'none' };
  if (String(cur.time || '') !== String(reqTime || '')) return { code: 'changed', time: cur.time };
  if (cur.inferred === true) return { code: 'ok', rowIndex: cur.rowIndex, time: cur.time };
  if (cur.confirmed === true) return { code: 'done', time: cur.time };
  return { code: 'plain', time: cur.time };
}
/** PURE (Node-pinned) — DS1: why a confirm request cannot go ahead ('' for
 *  'ok' and 'done'). The request is refused, never bent to fit (g163). */
function confirmRequestError_(t, punchType, date, reqTime) {
  const label = punchType === 'ClockOut' ? 'Clock Out' : 'Clock In';
  if (!t || t.code === 'none') return 'There is no ' + label + ' on ' + date + ' to confirm.';
  if (t.code === 'changed') return 'The ' + label + ' on ' + date + ' is now ' + t.time + ', not the ' + reqTime + ' this request confirms.';
  if (t.code === 'plain') return 'The ' + label + ' on ' + date + ' is not marked as set from app activity, so there is nothing to confirm.';
  return '';
}
/** PURE (Node-pinned) — DS1: one request as the manager email names it. */
function adjEntryText_(c) {
  if (c && c.action === 'confirm') return 'Confirm ' + c.punchType + ' ' + c.time + ' (set from app activity)';
  return c.punchType + ' ' + c.time;
}
function submitPunchAdjustRequests(requests) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Employee not found.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    if (!Array.isArray(requests) || requests.length === 0) return { success: false, error: 'No adjustments to submit.' };
    if (requests.length > 20) return { success: false, error: 'Too many adjustments in one submission (max 20).' };
    const empTz = empTz_(emp);
    const todayStr = fmtDateTz_(new Date(), empTz);
    const clean = [];
    for (let i = 0; i < requests.length; i++) {
      const r = requests[i] || {};
      const label = 'Adjustment #' + (i + 1);
      const date = String(r.date || '').trim();
      const time = String(r.time || '').trim();
      const punchType = String(r.punchType || '').trim();
      const reason = String(r.reason || '').trim();
      // B3: 'resume' reopens a day the rep has already clocked out of. It is
      // NOT a punch write — on approval the trailing ClockOut is CONVERTED to a
      // break and the requested time becomes the break's end, so the hours the
      // rep was away are unpaid. Any other value reads as the ordinary 'set'.
      const action = parAction_(r.action);   // 'resume', 'confirm' (cycle 26 DS1) or the ordinary 'set'
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { success: false, error: label + ': invalid date.' };
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { success: false, error: label + ': invalid time (expected HH:mm).' };
      if (PUNCH_LABELS_.indexOf(punchType) < 0) return { success: false, error: label + ': invalid punch type.' };
      if (action === 'resume' && punchType !== 'ClockOut') {
        return { success: false, error: label + ': a resume request converts the Clock Out — it cannot target ' + punchType + '.' };
      }
      // DS1 (cycle 26, operator 2026-11-19): a rep may ASK that a clock time a
      // manager set from app activity be confirmed as it stands. It is a
      // request like any other — nothing changes until a manager approves it.
      if (action === 'confirm' && punchType !== 'ClockIn' && punchType !== 'ClockOut') {
        return { success: false, error: label + ': only a Clock In or Clock Out can be confirmed.' };
      }
      if (date > todayStr) return { success: false, error: label + ': cannot request a future date.' };
      // F(L-2): same-day future-TIME reject — INV-106 claims parity with
      // recordPunch's adjustment guards, but a request for TODAY at a
      // not-yet-reached time (e.g. a 23:59 ClockOut filed at 2pm) slipped
      // through, and approval wrote it with no time re-check.
      if (date === todayStr && (time + ':00') > fmtTimeTz_(new Date(), empTz)) {
        return { success: false, error: label + ': cannot request a time that has not happened yet.' };
      }
      const daysBack = daysBetween_(date, todayStr);
      if (daysBack > CONFIG.ADJUST_WINDOW_DAYS) return { success: false, error: label + ': older than the ' + CONFIG.ADJUST_WINDOW_DAYS + '-day adjust window.' };
      // A confirm changes no time, so it owes no reason for an older date.
      if (daysBack > CONFIG.OLD_ADJUST_ALERT_DAYS && !reason && action !== 'confirm') return { success: false, error: label + ': a reason is required for dates more than ' + CONFIG.OLD_ADJUST_ALERT_DAYS + ' days back.' };
      clean.push({ date: date, time: time, punchType: punchType, reason: reason, action: action,
        breakIntent: (action === 'set' && BREAK_PUNCH_TYPES.indexOf(punchType) >= 0) ? breakIntentNorm_(r.breakIntent) : null });
    }
    // TC-02 (cycle 23): a break request is checked against the day NOW, with
    // ONE Timesheet read for the batch: no stated intent on a day without that
    // punch is plainly an add; on a day with one it is refused (the form asks);
    // a correction must name a punch the day actually has. Re-checked at
    // approval — the day can be edited while the request waits.
    // TC-05 (cycle 23): the same ONE read also serves the clock-span check.
    const breakDates = {}, clockDates = {}, confirmDates = {};
    clean.forEach(function (c) {
      if (c.breakIntent) breakDates[c.date] = true;
      if (c.action === 'set' && (c.punchType === 'ClockIn' || c.punchType === 'ClockOut')) clockDates[c.date] = true;
      if (c.action === 'confirm') confirmDates[c.date] = true;
    });
    const ixDates = Object.assign({}, breakDates, clockDates, confirmDates);
    const bix = Object.keys(ixDates).length ? buildAdjustPunchIndex_(emp.id, ixDates) : null;
    // DS1: a confirm names a time that must be standing, and still marked
    // inferred, NOW — and it is re-checked at approval, because the day can be
    // edited (or confirmed by a manager) while the request waits.
    for (let i = 0; i < clean.length; i++) {
      const c = clean[i];
      if (c.action !== 'confirm') continue;
      const t = confirmRequestTarget_(bix.all[c.date + '|' + c.punchType], c.time);
      if (t.code === 'done') return { success: false, error: 'Adjustment #' + (i + 1) + ': that time has already been confirmed.' };
      const cErr = confirmRequestError_(t, c.punchType, c.date, c.time);
      if (cErr) return { success: false, error: 'Adjustment #' + (i + 1) + ': ' + cErr };
    }
    if (Object.keys(breakDates).length) {
      for (let i = 0; i < clean.length; i++) {
        const c = clean[i];
        if (!c.breakIntent) continue;
        const matches = bix.all[c.date + '|' + c.punchType] || [];
        if (!c.breakIntent.mode && !matches.length) c.breakIntent = { mode: 'add', target: '' };
        const t = breakAdjustTargetRow_(matches, c.punchType, c.breakIntent, c.date);
        if (t.code === 'stale') return { success: false, error: 'Adjustment #' + (i + 1) + ': there is no ' + t.label + ' at ' +
          c.breakIntent.target + ' on ' + c.date + ' to correct.' };
        if (t.code === 'ambiguous') return { success: false, error: 'Adjustment #' + (i + 1) + ': ' + c.date + ' already has a ' + t.label +
          ' at ' + t.times + ' — choose "add a missing break" or the break it corrects.' };
      }
    }
    // TC-05: the day as it would stand — this batch's Clock In / Clock Out
    // over the day's own — must be a plausible shift.
    const clockDateList = Object.keys(clockDates);
    for (let k = 0; k < clockDateList.length; k++) {
      const d = clockDateList[k];
      let ci = adjustIndexLastTime_(bix, d, 'ClockIn'), co = adjustIndexLastTime_(bix, d, 'ClockOut');
      clean.forEach(function (c) {
        if (c.date !== d || c.action !== 'set') return;
        if (c.punchType === 'ClockIn') ci = c.time;
        if (c.punchType === 'ClockOut') co = c.time;
      });
      const spanErr = adjustShiftSpanError_(ci, co);
      if (spanErr) return { success: false, error: d + ': ' + spanErr };
    }
    // Duplicate guards (same family as INV-94's time-off dup-guard): reject a
    // batch carrying two entries for the same (date, punchType), and reject an
    // entry that duplicates an EXISTING Pending request — a double-submit
    // would otherwise queue twin rows that each write a punch on approval
    // (benign-ish since approve updates-in-place, but it clutters the queue
    // and invites a double-approve race).
    // TC-02: a break request's key carries its intent, so "add a break" and
    // "correct the 12:30 one" on the same day are two requests, not a duplicate.
    // F63 (cycle 25): an ADD also carries its time — a rep who forgot two
    // breaks files two adds, and `date|type|add` refused the second as a
    // duplicate of the first. Two adds at the same time are still one.
    const parKey = function (date, type, cell, hm) {
      return date + '|' + type + (BREAK_PUNCH_TYPES.indexOf(type) >= 0 ? '|' + cell + (cell === 'add' ? '@' + hm : '') : '');
    };
    const batchSeen = {};
    for (let i = 0; i < clean.length; i++) {
      const key = parKey(clean[i].date, clean[i].punchType, breakIntentCell_(clean[i].breakIntent), clean[i].time);
      if (batchSeen[key]) return { success: false, error: 'Duplicate adjustment in this batch: ' + clean[i].punchType + ' on ' + clean[i].date + '.' };
      batchSeen[key] = true;
    }
    // B3: a resume request is only meaningful against a REAL trailing
    // ClockOut, and the resume time must come after it — otherwise approval
    // would convert a punch that is not there, or fabricate a break that ends
    // before it began. Checked at submit AND re-checked at approval (the day
    // can be edited while the request waits).
    for (let i = 0; i < clean.length; i++) {
      if (clean[i].action !== 'resume') continue;
      const co = findExistingPunch_(emp.id, clean[i].date, 'ClockOut');
      if (!co) {
        return { success: false, error: 'Adjustment #' + (i + 1) +
          ': there is no Clock Out on ' + clean[i].date + ' to resume from.' };
      }
      const coHm = String(co.time || '').substring(0, 5);
      if (!(clean[i].time > coHm)) {
        return { success: false, error: 'Adjustment #' + (i + 1) +
          ': the resume time must be after the Clock Out (' + coHm + ').' };
      }
      clean[i].clockOutTime = coHm;
    }
    const sheet = getOrCreatePunchAdjustSheet_();
    const existing = sheet.getDataRange().getValues();
    // T3 (cycle 22): a Clock Out for a day whose RESUME is still pending is the
    // rep's FINISH time for that resumed day — the one thing they cannot punch
    // live once the day has ended, and the dup guard below used to refuse it,
    // so an approval that landed the next day left the day with no Clock Out
    // at all (INCOMPLETE, 0 h). It is attached to the resume request instead of
    // queued beside it: two requests could be approved in either order, and a
    // Clock Out approved first would move the stamp the resume converts.
    const attach = {};   // clean index -> sheet row (1-based) of the pending resume
    for (let i = 1; i < existing.length; i++) {
      if (String(existing[i][PAR.EMP_ID]).trim() !== emp.id) continue;
      if (String(existing[i][PAR.STATUS]).trim().toLowerCase() !== 'pending') continue;
      const key = parKey(normalizeDate_(existing[i][PAR.DATE]), String(existing[i][PAR.PUNCH_TYPE]).trim(),
        breakIntentCell_(existing[i][PAR.BREAK_TARGET]), normalizeTime_(existing[i][PAR.REQ_TIME]).trim().substring(0, 5));
      if (batchSeen[key]) {
        const isResume = String(existing[i][PAR.ACTION] || '').trim().toLowerCase() === 'resume';
        const ci = clean.findIndex(function (c) { return parKey(c.date, c.punchType, breakIntentCell_(c.breakIntent), c.time) === key; });
        if (isResume && ci >= 0 && clean[ci].action === 'set' && clean[ci].punchType === 'ClockOut') {
          const backAt = normalizeTime_(existing[i][PAR.REQ_TIME]).trim().substring(0, 5);
          if (!(clean[ci].time > backAt)) {
            return { success: false, error: 'Your finish time must be after the time you resumed (' + backAt + ').' };
          }
          attach[ci] = i + 1;
          continue;
        }
        return { success: false, error: 'You already have a pending ' +
          String(existing[i][PAR.PUNCH_TYPE]).trim() + ' adjustment for ' +
          normalizeDate_(existing[i][PAR.DATE]) + ' awaiting approval.' };
      }
    }
    const submittedAt = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    let attached = 0;
    clean.forEach(function (c, ci) {
      if (attach[ci]) {
        sheet.getRange(attach[ci], PAR.END_TIME + 1).setValue(sheetSafe_(c.time));
        attached++;
        return;
      }
      // F38 (Cycle 28): the reason lands in an '@' cell (PAR_TEXT_IDX), written
      // raw; every other cell stays sheet-safe. The caller holds the ScriptLock.
      appendRowsTextSafe_(sheet, [[Utilities.getUuid(), emp.id, emp.name, c.date, c.punchType, c.time, c.reason, 'Pending', submittedAt, c.action, '',
        breakIntentCell_(c.breakIntent)]], PAR_TEXT_IDX);
    });
    writeAuditLog_(emp, 'PunchAdjustRequest', clean[0].date, '', false, 0,
      'requested ' + clean.length + ' punch adjustment(s) pending approval');
    // B2: tell the managers. Deferred past releaseLock (M-7) — a MailApp send
    // inside the ONE project lock stalls every rep's punch.
    notifyAfter = function () { notifyManagersOfAdjustRequests_(emp, clean); };
    return { success: true, count: clean.length, attachedToResume: attached };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** The caller's own adjustment requests, newest-first (employee status list).
 *  Caller-scoped, read-only. */
function getMyPunchAdjustRequests() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Employee not found.' };
    const rows = getOrCreatePunchAdjustSheet_().getDataRange().getValues();
    const out = [];
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][PAR.EMP_ID]).trim() !== emp.id) continue;
      out.push({
        reqId: String(rows[i][PAR.REQ_ID]).trim(),
        date: normalizeDate_(rows[i][PAR.DATE]),
        punchType: String(rows[i][PAR.PUNCH_TYPE]).trim(),
        time: normalizeTime_(rows[i][PAR.REQ_TIME]).trim().substring(0, 5),
        reason: storedText_(rows[i][PAR.REASON]),
        action: parAction_(rows[i][PAR.ACTION]),
        breakIntent: breakIntentNorm_(rows[i][PAR.BREAK_TARGET]),   // TC-02
        status: String(rows[i][PAR.STATUS]).trim(),
        submittedAt: normalizeAuditTs_(rows[i][PAR.SUBMITTED_AT]),
      });
    }
    out.sort(function (a, b) { return String(b.submittedAt).localeCompare(String(a.submittedAt)); });
    return { requests: out };
  } catch (err) { return { error: err.message }; }
}
/** TC-02 (cycle 23) — the caller's OWN break punches on one date, for the
 *  Adjust modal's "add a missing break / correct the one at HH:MM" choice.
 *  Caller-scoped (getEmployeeInfo_), read-only, one date, inside the adjust
 *  window (the only dates the modal can pick). Times are HH:mm, sorted. */
function getMyDayBreaks(date) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Employee not found.' };
    const d = String(date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { error: 'Invalid date (expected yyyy-MM-dd).' };
    const back = daysBetween_(d, fmtDateTz_(new Date(), empTz_(emp)));
    if (back < 0 || back > CONFIG.ADJUST_WINDOW_DAYS) return { error: 'That date is outside the adjust window.' };
    const ds = {}; ds[d] = true;
    const c = buildAdjustPunchIndex_(emp.id, ds);
    const out = { date: d };
    BREAK_PUNCH_TYPES.forEach(function (t) {
      out[t] = (c.all[d + '|' + t] || []).map(function (m) { return m.time; }).filter(Boolean).sort();
    });
    return out;
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated, read-only — all Pending adjustment requests across reps, for
 *  the manager dashboard approval queue. */
function managerGetPendingAdjustments() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const rows = getOrCreatePunchAdjustSheet_().getDataRange().getValues();
    const out = [];
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][PAR.STATUS]).trim().toLowerCase() !== 'pending') continue;
      out.push({
        reqId: String(rows[i][PAR.REQ_ID]).trim(),
        empId: String(rows[i][PAR.EMP_ID]).trim(),
        empName: String(rows[i][PAR.EMP_NAME]).trim(),
        date: normalizeDate_(rows[i][PAR.DATE]),
        punchType: String(rows[i][PAR.PUNCH_TYPE]).trim(),
        time: normalizeTime_(rows[i][PAR.REQ_TIME]).trim().substring(0, 5),
        reason: storedText_(rows[i][PAR.REASON]),
        // B3: the manager must see WHICH kind of request this is — a resume
        // converts an existing clock-out and leaves an unpaid gap, which is a
        // materially different decision from adding a missed punch.
        action: parAction_(rows[i][PAR.ACTION]),
        // T3: a resume's filed finish ('' when none) — the manager sees whether
        // approving closes the day or leaves it for the rep to clock out.
        endTime: parEndTime_(rows[i]),
        breakIntent: breakIntentNorm_(rows[i][PAR.BREAK_TARGET]),   // TC-02 — what a break request means
        submittedAt: normalizeAuditTs_(rows[i][PAR.SUBMITTED_AT]),
      });
    }
    out.sort(function (a, b) { return (a.date + a.empName).localeCompare(b.date + b.empName); });
    return { requests: out };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated, locked. Approve → writes the ADJ-{punchType} punch for the
 *  target emp and marks Approved. Deny → marks Denied (no punch). Transition-
 *  guarded: only acts on a Pending row (so a double-click can't re-approve).
 *  The single-id public wrapper below keeps its {success, error} shape. */
function updatePunchAdjustStatus(reqId, newStatus) {
  const r = punchAdjustDecideAll_([reqId], newStatus);
  if (r.results && r.results.length === 1) {
    return r.results[0].success ? { success: true } : { success: false, error: r.results[0].error };
  }
  return { success: false, error: r.error || 'Action failed.' };
}
/** Operator 2026-09-03: multi-select approve/deny. ONE lock, ONE queue read,
 *  ONE Timesheet index per target employee (the C17-9 ctx) instead of a full
 *  Timesheet read per request, and every decision email deferred past the
 *  lock. Per-id outcomes ride back so the client can remove exactly the rows
 *  that landed and restore the ones that did not. */
function updatePunchAdjustStatusBulk(reqIds, newStatus) {
  return punchAdjustDecideAll_(reqIds, newStatus);
}
function punchAdjustDecideAll_(reqIds, newStatus) {
  // F26 (cycle 26): the caller BEFORE the lock (g17 / F58) — both public
  // wrappers above reach the lock only through here, so any signed-in rep
  // calling either one queued on the project lock and then held it, to be
  // refused. Nothing that changes nothing runs under the lock.
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  if (newStatus !== 'Approved' && newStatus !== 'Denied') return { success: false, error: 'Invalid status.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  const later = [];                                            // post-lock notifications (M-7)
  let notifyAfter = null;
  const results = [];
  try {
    const ids = [];
    (Array.isArray(reqIds) ? reqIds : [reqIds]).forEach((x) => {
      const id = String(x || '').trim();
      if (id && ids.indexOf(id) < 0) ids.push(id);
    });
    if (!ids.length) return { success: false, error: 'Missing request id.' };
    if (ids.length > PUNCH_ADJUST_BULK_MAX) return { success: false, error: 'At most ' + PUNCH_ADJUST_BULK_MAX + ' requests per batch.' };
    const sheet = getOrCreatePunchAdjustSheet_();
    const rows = sheet.getDataRange().getValues();
    const rowById = {};
    for (let i = 1; i < rows.length; i++) rowById[String(rows[i][PAR.REQ_ID]).trim()] = i;
    // One Timesheet index per target employee, over the dates this batch
    // touches — the adjust writer then never re-reads the sheet per request.
    const datesByEmp = {};
    ids.forEach((id) => {
      const i = rowById[id];
      if (i === undefined) return;
      const e = String(rows[i][PAR.EMP_ID]).trim();
      (datesByEmp[e] || (datesByEmp[e] = {}))[normalizeDate_(rows[i][PAR.DATE])] = true;
    });
    const ctxByEmp = {};
    const ctxFor = (empId) => ctxByEmp[empId] || (ctxByEmp[empId] = buildAdjustPunchIndex_(empId, datesByEmp[empId] || {}));
    const fail = (id, error) => { results.push({ reqId: id, success: false, error: error }); };
    ids.forEach((id) => {
      const i = rowById[id];
      if (i === undefined) { fail(id, 'Request not found.'); return; }
      const status = String(rows[i][PAR.STATUS]).trim();
      if (status.toLowerCase() !== 'pending') { fail(id, 'This request is no longer pending.'); return; }
      const empId = String(rows[i][PAR.EMP_ID]).trim();
      const empName = String(rows[i][PAR.EMP_NAME]).trim();
      const date = normalizeDate_(rows[i][PAR.DATE]);
      const punchType = String(rows[i][PAR.PUNCH_TYPE]).trim();
      const reqTime = normalizeTime_(rows[i][PAR.REQ_TIME]).trim().substring(0, 5);
      const reason = storedText_(rows[i][PAR.REASON]);
      // B3: '' on a legacy row means the ordinary punch write.
      const action = parAction_(rows[i][PAR.ACTION]);
      if (newStatus === 'Approved') {
        const targetEmp = lookupEmployeeById_(empId);
        if (!targetEmp) { fail(id, 'Employee not found.'); return; }
        // Re-validate the adjust window at APPROVAL time — the submit-time
        // check (INV-106) doesn't cover a request that sat in the queue past
        // the window. Writing it would bypass the same bound recordPunch /
        // managerSaveDay enforce; the manager should deny instead.
        const ageDays = daysBetween_(date, fmtDateTz_(new Date(), empTz_(targetEmp)));
        if (ageDays > CONFIG.ADJUST_WINDOW_DAYS) {
          fail(id, 'This request is now older than the ' + CONFIG.ADJUST_WINDOW_DAYS +
            '-day adjust window — deny it (the rep can re-submit if still needed).');
          return;
        }
        const endTime = parEndTime_(rows[i]);   // T3 — '' when none was filed
        if (action === 'resume') {
          const res = resumeShiftForEmployee_(targetEmp, date, reqTime, callerEmp.email, reason, endTime, ctxFor(empId));
          if (res && res.error) { fail(id, res.error); return; }
          // F6 → F62 (cycle 25): the resume writes THROUGH the ctx and keeps it
          // current (the Clock Out row retyped, the Lunch In appended, the
          // finish written by the same writer), so this employee's index is
          // kept — the batch used to drop it and re-read the whole Timesheet
          // for the next request, inside the one project lock.
        } else if (action === 'confirm') {
          // DS1: the rep's confirm request. The time is NOT written — the
          // row's mark moves from Inferred to Confirmed, as the manager's own
          // Confirm as is does. Refused, with the reason, when the time no
          // longer stands or was never inferred; a time a manager has already
          // confirmed is simply done.
          const cres = confirmInferredForEmployee_(targetEmp, date, punchType, reqTime, callerEmp.email, reason, ctxFor(empId), ageDays);
          if (cres && cres.error) { fail(id, cres.error); return; }
        } else {
          // TC-02 (cycle 23): a break request carries what it means ('add' or
          // 'correct@HH:mm'); the writer refuses a target that is gone (the day
          // was edited while the request waited) or a legacy row with no stated
          // intent on a day that already has the punch. Nothing is written and
          // the row stays Pending, so the manager denies with the reason shown.
          const breakTarget = rows[i][PAR.BREAK_TARGET];
          // TC-05 (cycle 23): re-checked against the day as it stands now —
          // it can be edited while the request waits. The writer keeps the
          // ctx current, so a Clock In approved earlier in this batch counts.
          if (punchType === 'ClockIn' || punchType === 'ClockOut') {
            const cx = ctxFor(empId);
            const spanErr = punchType === 'ClockIn'
              ? adjustShiftSpanError_(reqTime, adjustIndexLastTime_(cx, date, 'ClockOut'))
              : adjustShiftSpanError_(adjustIndexLastTime_(cx, date, 'ClockIn'), reqTime);
            if (spanErr) { fail(id, spanErr + ' Deny it and ask for the right time.'); return; }
          }
          const w = writeAdjustPunchForEmployee_(targetEmp, date, punchType, reqTime, callerEmp.email, reason, ctxFor(empId), breakTarget);
          if (w && w.error) { fail(id, w.error); return; }
          // F62 (cycle 25): an appended break or a correction is recorded in
          // the index by the writer itself (adjustIndexAppend_ / the time
          // update), so the index is kept — no re-read for the next request.
        }
        // M-7: the decision email is DEFERRED to the post-lock finally — a
        // MailApp send inside the ONE project lock stalls every rep's punch.
        const note = breakIntentNote_(punchType, rows[i][PAR.BREAK_TARGET]);
        notifyAfter = function () { notifyEmployeeOfAdjustDecision_(targetEmp, date, punchType, reqTime, reason, 'Approved', action, endTime, note); };
        later.push(notifyAfter);
      } else {
        const targetForAudit = lookupEmployeeById_(empId) || { id: empId, name: empName, email: '' };
        writeAuditLog_(targetForAudit, 'PunchAdjustStatusChange', date, '', false, 0,
          `${action === 'confirm' ? 'confirm ' : ''}${punchType} ${reqTime} request denied`, callerEmp.email);
        const dnote = breakIntentNote_(punchType, rows[i][PAR.BREAK_TARGET]);
        notifyAfter = function () { notifyEmployeeOfAdjustDecision_(targetForAudit, date, punchType, reqTime, reason, 'Denied', action, '', dnote); };
        later.push(notifyAfter);
      }
      sheet.getRange(i + 1, PAR.STATUS + 1).setValue(sheetSafe_(newStatus));
      results.push({ reqId: id, success: true });
    });
    const failed = results.filter((r) => !r.success).length;
    return { success: failed === 0, results: results, done: results.length - failed, failed: failed,
      error: failed ? (failed + ' of ' + results.length + ' could not be ' + newStatus.toLowerCase()) : undefined };
  } catch (err) { return { success: false, error: err.message, results: results }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    later.forEach((fn) => { try { fn(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } });
  }
}
/** DS1 (cycle 26) — applies an APPROVED confirm request: the day's shown row of
 *  that clock type, still inferred at the requested time, is marked Confirmed
 *  and one PunchConfirm audit row names the approver. Inside the caller's
 *  lock; `ctx` is buildAdjustPunchIndex_'s, kept current. → {success} |
 *  {success, already} (a manager confirmed it first — nothing to write) |
 *  {error} (the request no longer matches the day; nothing is written). */
function confirmInferredForEmployee_(emp, date, punchType, reqTime, approverEmail, reason, ctx, daysBack) {
  if (punchType !== 'ClockIn' && punchType !== 'ClockOut') return { error: 'Only a Clock In or Clock Out can be confirmed — deny this request.' };
  const list = (ctx && ctx.all && ctx.all[date + '|' + punchType]) || [];
  const t = confirmRequestTarget_(list, reqTime);
  if (t.code === 'done') return { success: true, already: true };
  const err = confirmRequestError_(t, punchType, date, reqTime);
  if (err) return { error: err + ' Deny this request.' };
  adpSetSource_(ctx.sheet, t.rowIndex, ADP_CONFIRMED_MARK);
  const cur = list[list.length - 1];
  cur.inferred = false; cur.confirmed = true;
  const note = String(reason || '').trim();
  writeAuditLog_(emp, 'PunchConfirm', date, reqTime, true, daysBack || 0,
    `${punchType}: ${reqTime} confirmed as is at the rep's request, approved by manager (was inferred from app activity)${note ? ' — ' + note : ''}`, approverEmail);
  return { success: true };
}
/** Tells the MANAGERS a rep has filed punch-adjustment request(s) (B2,
 *  2026-09-01). Until this shipped, `submitPunchAdjustRequests` wrote its
 *  Pending rows, audited, and told NOBODY — the queue lives inside the manager
 *  dashboard, so a request was seen only if a manager happened to look. The
 *  rep waits, believing it is with their manager; the manager has no idea it
 *  exists. Every other request type in the app notifies somebody.
 *
 *  Best-effort (INV-14) and PHI-free — a punch time is not clinical data.
 *  Deferred past the ScriptLock by the caller (M-7). */
function notifyManagersOfAdjustRequests_(emp, entries) {
  try {
    const to = notifyKeep_(getManagerEmails_(), 'adjustRequests');   // 26post N
    if (!to || !to.length || !entries || !entries.length) return;
    const n = entries.length;
    const subj = `${emp.name} requested ${n} punch adjustment${n === 1 ? '' : 's'}`;
    const lines = entries.map(function (c) {
      return `  ${c.date}  ${adjEntryText_(c)}` + breakIntentNote_(c.punchType, c.breakIntent) + (c.reason ? `  — ${c.reason}` : '');
    }).join('\n');
    const body = `${emp.name} submitted ${n} punch adjustment request${n === 1 ? '' : 's'} ` +
      `for your approval:\n\n${lines}\n\n` +
      `Approve or deny from Manage \u2192 Manage Time. Nothing changes on their ` +
      `timesheet until you do.\n\n\u2014 UMS Time Clock (automated)\n`;
    const rows = entries.map(function (c) {
      return [c.date, adjEntryText_(c) + breakIntentNote_(c.punchType, c.breakIntent) + (c.reason ? ' \u2014 ' + c.reason : '')];
    });
    const html = buildBrandedEmailHtml_('Punch adjustment' + (n === 1 ? '' : 's') + ' awaiting approval',
      '<p style="margin:0 0 12px;"><b>' + esc_(emp.name) + '</b> submitted ' + n +
      ' punch adjustment request' + (n === 1 ? '' : 's') + ' for your approval:</p>' +
      brandedKvRows_(rows) +
      '<p style="margin:14px 0 0;">Nothing changes on their timesheet until you approve it.</p>',
      { accent: CN_EMAIL_PALETTE.warn, subLabel: 'Time Clock', statusLabel: 'Pending',
        ctaUrl: safeWebAppUrl_('manage'), ctaLabel: 'Open Manage Time' });
    appSendMail_({ to: to.join(','), subject: subj, body: body, htmlBody: html });
  } catch (e) { console.warn('Adjust request notification failed: ' + e.message); }
}
/** Tells the REP their punch-adjustment request was approved or denied
 *  (operator 2026-08-31). Until this shipped, `updatePunchAdjustStatus` wrote
 *  the punch and returned — the rep learned the outcome only by noticing their
 *  Clock buttons change (which, before the periodic reconcile, they often did
 *  not) or by reopening the Adjust modal to find the row gone. A DENIAL was
 *  worse: indistinguishable from an approval that had not propagated yet.
 *  Time-off decisions have always emailed (notifyEmployeeOfDecision_); punch
 *  adjustments were the one request type with no notification at all.
 *  Best-effort (INV-14) — a failed send never affects the approval, which is
 *  already committed — and PHI-free (a punch time is not clinical data). */
function notifyEmployeeOfAdjustDecision_(emp, date, punchType, reqTime, reason, newStatus, action, endTime, intentNote) {
  if (!emp || !emp.email) return;
  if (!notifyEmailWanted_(emp.email, 'adjustDecision')) return;   // 26post N
  try {
    const approved = newStatus === 'Approved';
    const verb = approved ? 'approved' : 'denied';
    const resume = String(action || '') === 'resume';
    const confirm = String(action || '') === 'confirm';   // DS1
    const label = resume ? 'Resume shift'
      : (confirm ? 'Confirm ' : '') + (PUNCH_LABELS_.indexOf(punchType) >= 0 ? punchType : String(punchType || '')) + String(intentNote || '');   // TC-02
    const subj = resume
      ? `Your request to resume your ${date} shift was ${verb}`
      : confirm ? `Your request to confirm your ${date} ${punchType} was ${verb}`
      : `Your punch adjustment for ${date} was ${verb}`;
    const hasReason = !!String(reason || '').trim();
    let body = `Hi ${emp.name},\n\n` +
               `Your punch adjustment request has been ${verb}:\n\n` +
               `Date:    ${date}\n` +
               `Punch:   ${label}\n` +
               `Time:    ${reqTime}\n`;
    if (hasReason) body += `Reason:  ${reason}\n`;
    body += `Status:  ${newStatus}\n\n`;
    // T3: "clock out as usual" is only true while the day is still today and
    // no finish was filed — the live path cannot clock out of an ended day.
    const approvedLine = resume
      ? (endTime
          ? `Your shift was reopened. Your earlier clock-out is now a break, so the time ` +
            `you were away is unpaid, and your ${endTime} finish is recorded as your clock-out.`
          : `Your shift is open again. Your earlier clock-out is now a break, so the time ` +
            `you were away is unpaid — clock out as usual when you finish.`)
      : confirm ? `The time stands as it is, and it is no longer marked as inferred from app activity.`
      : `The punch has been added to your timesheet.`;
    const deniedLine = confirm
      ? `The time is still marked as inferred from app activity. If it is wrong, request an adjustment; otherwise contact your manager.`
      : `No change was made to your timesheet. Contact your manager if you still need this fixed.`;
    body += (approved ? approvedLine : deniedLine) + `\n\n`;
    body += `— UMS Time Clock (automated)\n`;
    const kv = [['Date', date], ['Punch', label], [resume ? 'Back at' : 'Time', reqTime]];
    if (hasReason) kv.push(['Reason', reason]);
    kv.push(['Status', newStatus]);
    const html = buildBrandedEmailHtml_('Punch adjustment ' + verb,
      '<p style="margin:0 0 10px;">Hi ' + esc_(emp.name) + ',</p>' +
      '<p style="margin:0 0 12px;">Your punch adjustment request has been <b>' + esc_(verb) + '</b>:</p>' +
      brandedKvRows_(kv) +
      '<p style="margin:14px 0 0;">' + esc_(approved ? approvedLine : deniedLine) + '</p>',
      { accent: approved ? CN_EMAIL_PALETTE.accent : CN_EMAIL_PALETTE.danger,
        subLabel: 'Time Clock',
        statusLabel: approved ? 'Approved' : 'Denied',
        ctaUrl: safeWebAppUrl_('clock'), ctaLabel: 'Open Time Clock' });
    appSendMail_({ to: emp.email, subject: subj, body: body, htmlBody: html });
  } catch (e) { console.warn('Adjust decision email failed: ' + e.message); }
}
/** Reopens a day the rep has already clocked out of (B3, 2026-09-01).
 *
 *  THE MODEL, and why it is not a delete. The obvious implementation — remove
 *  the ClockOut so the day is open again — silently PAYS the rep for the hours
 *  between clocking out and coming back. That is fine for the one case where
 *  the clock-out was a mistake and the rep resumed a minute later, and wrong
 *  for the case the operator actually described (finished, went home, was
 *  asked to come back for a few hours). One of those is a payroll error, and
 *  nothing on screen would show it.
 *
 *  So the ClockOut is CONVERTED to a break instead: its row keeps its time and
 *  becomes an `ADJ-LunchOut`, and an `ADJ-LunchIn` is written at the requested
 *  resume time. The away gap is a break, which is unpaid — the truth in both
 *  cases, exact to the minute in both, and needing no new arithmetic, because
 *  `calcHours_` deducts EVERY break pair since the 2026-09-01 multi-break round
 *  (INV-176). The day is then in the on-shift state and the rep clocks out
 *  again normally.
 *
 *  A genuine SECOND SHIFT (a distinct clock-in/clock-out pair on one date) is
 *  still not supported — `getNextActions_` collapses it and both repair paths
 *  treat a repeated clock punch as damage. This is deliberately the resume of
 *  ONE shift, not a multi-shift model.
 *
 *  Returns {} on success or {error} — the caller surfaces it to the manager
 *  rather than marking the request approved.
 */
/** T3 — a PunchAdjustRequests row's filed finish (HH:mm), or ''. The column is
 *  a trailing add: a row read from a tab whose header has not self-healed yet
 *  is SHORT, and normalizeTime_(undefined) is the string "undefined" — which
 *  would read as a finish time. Absent and blank are both "none". */
function parEndTime_(row) {
  const v = row ? row[PAR.END_TIME] : null;
  if (v === undefined || v === null || v === '') return '';
  const hm = normalizeTime_(v).trim().substring(0, 5);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hm) ? hm : '';
}
function resumeShiftForEmployee_(targetEmp, date, resumeTime, actorEmail, reason, endTime, ctx) {
  // Re-validate at APPROVAL time: the day can be edited while the request
  // waits, and converting a ClockOut that is no longer there would leave the
  // rep with a LunchIn and no matching leave (an unpaired half, which
  // breakPairs_ correctly drops — silently costing them the whole reopening).
  // F62 (cycle 25): through the caller's adjust index (one Timesheet read for
  // a whole bulk batch), kept current below, so the batch need not re-read the
  // sheet after a resume. Without one, a one-date index is the single read.
  const c = ctx || (function () { const ds = {}; ds[date] = true; return buildAdjustPunchIndex_(targetEmp.id, ds); })();
  const coList = (c.all || {})[date + '|ClockOut'] || [];
  const coLast = coList.length ? coList[coList.length - 1] : null;
  const co = coLast ? { sheet: c.sheet, rowIndex: coLast.rowIndex, time: coLast.time } : null;
  if (!co) {
    return { error: 'There is no Clock Out on ' + date + ' any more — deny this request ' +
      '(the day was edited since it was filed).' };
  }
  const coHm = String(co.time || '').substring(0, 5);
  if (!(resumeTime > coHm)) {
    return { error: 'The resume time (' + resumeTime + ') is not after the Clock Out (' + coHm + ').' };
  }
  // T3 (cycle 22): a resume approved after its day has ENDED must carry the
  // finish. Converting the Clock Out without one leaves the day with a break and
  // no Clock Out — INCOMPLETE, 0 hours, in the timesheet, the pay statement and
  // the accrual — and the rep cannot clock out of a past day live. Refuse with
  // the way out instead; the whole check runs BEFORE any write.
  const end = String(endTime || '').trim().substring(0, 5);
  const dayOver = date < fmtDateTz_(new Date(), empTz_(targetEmp));
  if (end && !(end > resumeTime)) {
    return { error: 'The finish time (' + end + ') is not after the resume time (' + resumeTime + ').' };
  }
  if (dayOver && !end) {
    return { error: 'The day this resume reopens (' + date + ') has ended and no finish time was filed, ' +
      'so approving it would leave the day with no Clock Out. Ask the rep to add their finish with ' +
      'Adjust → Clock Out (it attaches to this request), then approve.' };
  }
  const outFull = coHm + ':00';
  const inFull = resumeTime + ':00';
  // Convert in place — the row keeps its TIME and changes only what it means.
  co.sheet.getRange(co.rowIndex, ADP.COMMENTS + 1).setValue(sheetSafe_('ADJ-LunchOut'));
  // Cycle 27 A2 (INV-507): the retyped row's column K is REWRITTEN — whatever
  // explained the Clock Out (an earlier fix's words) no longer explains it — and
  // the Lunch In carries the request's reason, both through the one writer.
  adpSetAdjReason_(co.sheet, co.rowIndex, reason);
  // F41 (Cycle 28): and column J — a mark that described the Clock Out
  // (Inferred, Confirmed) says nothing true of a break; an Inferred one kept
  // the row on the export's inferred list, a break named as an inferred time.
  adpSetSource_(co.sheet, co.rowIndex, '');
  appendToAdpSheet_(targetEmp, date, inFull, 'IN', 'ADJ-LunchIn');
  if (reason) adpSetAdjReason_(c.sheet, c.sheet.getLastRow(), reason);   // inside the caller's lock: the last row is this one
  // F62: the index says what the sheet now says — the Clock Out row is a Lunch
  // Out, and a Lunch In sits at the new last row.
  adjustIndexRetype_(c, date, co.rowIndex, 'ClockOut', 'LunchOut');
  adjustIndexAppend_(c, date, 'LunchIn', c.sheet.getLastRow(), resumeTime);
  if (targetEmp.sheetId) {
    // Best-effort mirror (INV-59): drop the stale Clock Out, write the pair.
    try { clearFromEmployeeSheet_(targetEmp, date, 'ClockOut'); } catch (e) {}
    try { writeToEmployeeSheet_(targetEmp, date, outFull, 'OUT', 'LunchOut'); } catch (e) {}
    try { writeToEmployeeSheet_(targetEmp, date, inFull, 'IN', 'LunchIn'); } catch (e) {}
  }
  const daysBack = Math.abs(daysBetween_(date, fmtDateTz_(new Date(), empTz_(targetEmp))));
  const note = 'shift resumed — Clock Out ' + coHm + ' converted to a break, back at ' +
    resumeTime + ' (unpaid gap)' + (reason ? ' — ' + reason : '');
  writeAuditLog_(targetEmp, 'LunchOut', date, outFull, true, daysBack, note, actorEmail);
  writeAuditLog_(targetEmp, 'LunchIn', date, inFull, true, daysBack, note, actorEmail);
  // The filed finish becomes the day's Clock Out. The old one was just
  // converted, so this APPENDS (writeAdjustPunchForEmployee_ finds no ClockOut).
  if (end) {
    writeAdjustPunchForEmployee_(targetEmp, date, 'ClockOut', end, actorEmail,
      'finish of a resumed shift' + (reason ? ' — ' + reason : ''), c);
  }
  return {};
}
/** PURE (Node-pinned; F62, cycle 25) — keep an adjust index current after a
 *  row on `date` is RETYPED in place: it leaves `fromType`'s list and joins
 *  `toType`'s in sheet order; each key's `idx` stays its last row. */
function adjustIndexRetype_(ix, date, rowIndex, fromType, toType) {
  if (!ix || !ix.all) return;
  const fk = date + '|' + fromType, tk = date + '|' + toType;
  let moved = null;
  ix.all[fk] = (ix.all[fk] || []).filter(function (m) { if (m.rowIndex === rowIndex) { moved = m; return false; } return true; });
  if (!moved) return;
  if (ix.all[fk].length) ix.idx[fk] = ix.all[fk][ix.all[fk].length - 1].rowIndex; else { delete ix.all[fk]; delete ix.idx[fk]; }
  const tl = (ix.all[tk] || (ix.all[tk] = []));
  tl.push(moved);
  tl.sort(function (a, b) { return a.rowIndex - b.rowIndex; });
  ix.idx[tk] = tl[tl.length - 1].rowIndex;
}
/** PURE (F62) — an appended row of `type` on `date` at `rowIndex` (HH:mm `time`). */
function adjustIndexAppend_(ix, date, type, rowIndex, time) {
  if (!ix || !ix.all) return;
  const k = date + '|' + type;
  (ix.all[k] || (ix.all[k] = [])).push({ rowIndex: rowIndex, time: String(time).substring(0, 5) });
  ix.idx[k] = rowIndex;
}
/** Writes a single ADJ-{punchType} punch for a TARGET employee (the approve
 *  path). Find-existing-of-that-type-for-date → update, else append; mirrors
 *  recordPunch's adjustment write + the personal-sheet mirror (INV-09/26/59).
 *  Touches ONLY that punch type — unlike managerSaveDay's full-day reconcile.
 *  Writes the `ADJ-` audit row with the approving manager as actor. */
function writeAdjustPunchForEmployee_(targetEmp, date, punchType, time, actorEmail, reason, ctx, intent) {
  const timeFull = time + ':00';
  const dir = ['ClockIn', 'LunchIn'].indexOf(punchType) >= 0 ? 'IN' : 'OUT';
  const commentLabel = 'ADJ-' + punchType;
  // C17-9 (batch 6): the range caller passes a prebuilt ctx — ONE Timesheet
  // read for the whole range. Without it a 31-day × 4-slot range ran up to
  // 124 findExistingPunch_ FULL-sheet reads inside the ONE project ScriptLock
  // (every rep's punch waits out the 15s waitLock meanwhile — the INV-153
  // starvation reasoning). A single-punch caller reads the one date.
  // TC-02 (cycle 23): WHICH row is breakAdjustTargetRow_'s decision — a break
  // type is written where its intent says, or refused ({error}, nothing
  // written); every caller checks the return.
  const c = ctx || (function () { const ds = {}; ds[date] = true; return buildAdjustPunchIndex_(targetEmp.id, ds); })();
  const target = breakAdjustTargetRow_((c.all || {})[date + '|' + punchType] ||
    (c.idx[date + '|' + punchType] ? [{ rowIndex: c.idx[date + '|' + punchType], time: '' }] : []), punchType, intent, date);
  if (target.error) return { error: target.error };
  const key = date + '|' + punchType;
  if (target.rowIndex) {
    c.sheet.getRange(target.rowIndex, ADP.TIME + 1).setValue(sheetSafe_(timeFull));
    c.sheet.getRange(target.rowIndex, ADP.COMMENTS + 1).setValue(sheetSafe_(commentLabel));
    adpSetInferred_(c.sheet, target.rowIndex, false);   // E2: an approved time replaces an inferred one
    adpSetAdjReason_(c.sheet, target.rowIndex, reason);   // 26post P1 — the request's reason, on the row
    // TC-05 (cycle 23): keep a caller's ctx current, so a later check in the
    // same run (a Clock Out approved after its Clock In) reads this time.
    ((c.all || {})[key] || []).forEach(function (m) { if (m.rowIndex === target.rowIndex) { m.time = time; m.inferred = false; m.confirmed = false; } });   // DS1: the mark was cleared just above
  } else {
    appendToAdpSheet_(targetEmp, date, timeFull, dir, commentLabel);
    if (reason) adpSetAdjReason_(c.sheet, c.sheet.getLastRow(), reason);   // 26post P1 — before the index records the row
    if (c.all) adjustIndexAppend_(c, date, punchType, c.sheet.getLastRow(), time);
  }
  if (targetEmp.sheetId) {
    try { writeToEmployeeSheet_(targetEmp, date, timeFull, dir, punchType); } catch (e) {}
  }
  const daysBack = Math.abs(daysBetween_(date, fmtDateTz_(new Date(), empTz_(targetEmp))));
  writeAuditLog_(targetEmp, punchType, date, timeFull, true, daysBack,
    'approved adjustment request' + breakIntentNote_(punchType, intent) + (reason ? ' — ' + reason : ''), actorEmail);
  return { appended: !target.rowIndex };
}
/** TC-02 — PURE. The audit/email phrase for a break adjustment's intent
 *  (' (adds a break)' / ' (corrects the 12:30 punch)'; '' otherwise). */
function breakIntentNote_(punchType, intent) {
  if (BREAK_PUNCH_TYPES.indexOf(punchType) < 0) return '';
  const it = breakIntentNorm_(intent);
  return it.mode === 'add' ? ' (adds a break)' : (it.mode === 'correct' ? ' (corrects the ' + it.target + ' punch)' : '');
}
/** C17-9 — one Timesheet read for a whole managerSaveDayRange run. Builds
 *  {date|type: rowIndex} for the target emp over the range's dates. The LAST
 *  matching row wins — agreeing with findExistingPunch_ and managerSaveDay's
 *  snapshot (INV-155).
 *
 *  THE PRECONDITION, which a caller owes and must re-derive (F6, 2026-09-09):
 *  every write during the index's lifetime goes THROUGH the index and leaves
 *  it describing the sheet. Since cycle 25 F62 every writer that takes the
 *  index keeps it current: `writeAdjustPunchForEmployee_` records an append
 *  (`adjustIndexAppend_`) or a moved time, and `resumeShiftForEmployee_`
 *  records the Clock Out it RETYPES to a Lunch Out (`adjustIndexRetype_`) and
 *  the Lunch In it appends — so `punchAdjustDecideAll_` keeps one index per
 *  employee for the whole batch instead of discarding it after a resume or a
 *  break write and re-reading the Timesheet inside the lock. A write path that
 *  touches the Timesheet WITHOUT going through the index must still make its
 *  caller discard it. */
function buildAdjustPunchIndex_(empId, dateSet) {
  const sheet = getAdpSS_().getSheetByName(CONFIG.ADP_TAB);
  const rows = sheet.getDataRange().getValues();
  const idx = {};
  // TC-02 (cycle 23): EVERY row of each (date, type), in sheet order, with its
  // HH:mm — a break adjustment names WHICH break it corrects, so "the last
  // one" (idx) is not enough for a break type.
  const all = {};
  for (let i = 2; i < rows.length; i++) {
    if (String(rows[i][ADP.EMP_ID]).trim() !== empId) continue;
    const d = normalizeDate_(rows[i][ADP.DATE]);
    if (!dateSet[d]) continue;
    const key = d + '|' + normalizeType_(String(rows[i][ADP.COMMENTS]));
    idx[key] = i + 1;
    (all[key] || (all[key] = [])).push({ rowIndex: i + 1, time: String(normalizeTime_(rows[i][ADP.TIME]) || '').substring(0, 5),
      inferred: adpRowInferred_(rows[i]), confirmed: adpRowConfirmed_(rows[i]) });   // DS1: a confirm request reads the shown row's mark
  }
  return { sheet: sheet, idx: idx, all: all };
}
/** TC-02 (cycle 23) — PURE. A break adjustment's intent, from the client's
 *  `{mode, target}` or the stored BreakTarget cell ('add' | 'correct@HH:mm').
 *  Anything else is '' — no stated intent. */
function breakIntentNorm_(raw) {
  if (raw && typeof raw === 'object') {
    const mode = String(raw.mode || '').trim().toLowerCase();
    const target = String(raw.target || '').trim();
    if (mode === 'add') return { mode: 'add', target: '' };
    if (mode === 'correct' && /^([01]\d|2[0-3]):[0-5]\d$/.test(target)) return { mode: 'correct', target: target };
    return { mode: '', target: '' };
  }
  const str = String(raw == null ? '' : raw).trim().toLowerCase();
  if (str === 'add') return { mode: 'add', target: '' };
  const m = /^correct@(([01]\d|2[0-3]):[0-5]\d)$/.exec(str);
  return m ? { mode: 'correct', target: m[1] } : { mode: '', target: '' };
}
/** TC-02 — PURE. The BreakTarget cell for an intent ('' for none). */
function breakIntentCell_(intent) {
  const it = breakIntentNorm_(intent);
  return it.mode === 'add' ? 'add' : (it.mode === 'correct' ? 'correct@' + it.target : '');
}
/** TC-02 — PURE. Which Timesheet row an adjustment writes. `matches` are the
 *  rows of that (date, type) in sheet order ({rowIndex, time HH:mm}).
 *  Returns {rowIndex} (update), {append: true}, or {error}.
 *  - ClockIn / ClockOut: one per day — the last match is updated, else append
 *    (unchanged).
 *  - A BREAK type never guesses: 'add' appends; 'correct' rewrites the punch
 *    stamped at its target, and REFUSES when that punch is no longer there
 *    (the day was edited after the request was filed); no stated intent
 *    appends only on a day without that punch, and is refused otherwise —
 *    "correct the last one" was the TC-02 defect, "always add" its mirror. */
function breakAdjustTargetRow_(matches, punchType, intent, date) {
  const list = Array.isArray(matches) ? matches : [];
  if (BREAK_PUNCH_TYPES.indexOf(punchType) < 0 || intent === BREAK_INTENT_LAST) {
    return list.length ? { rowIndex: list[list.length - 1].rowIndex } : { append: true };
  }
  const it = breakIntentNorm_(intent);
  const label = punchType === 'LunchIn' ? 'Lunch Return' : 'Lunch Out';
  const on = date ? ' on ' + date : '';
  if (it.mode === 'add') return { append: true };
  if (it.mode === 'correct') {
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].time === it.target) return { rowIndex: list[i].rowIndex };
    }
    return { code: 'stale', label: label, error: 'The ' + label + ' at ' + it.target + on + ' is no longer on the timesheet — the day was changed after this ' +
      'adjustment was filed. Nothing was written; deny it and ask for a new one if it is still needed.' };
  }
  if (!list.length) return { append: true };
  const times = list.map(function (m) { return m.time; }).join(' / ');
  return { code: 'ambiguous', label: label, times: times, error: 'This ' + label + ' adjustment' + on + ' does not say whether it adds a missing break or corrects the one at ' +
    times + ' — nothing was written. Deny it and file it again from Adjust, which now asks.' };
}
/** PURE (Node-pinned) — Cycle 28 F76: which days of a range a range apply
 *  WRITES. A Saturday, a Sunday and a company holiday (`holidays` = {iso: name})
 *  are closed days: skipped, and named, unless the manager asked for them. */
function rangeApplyPlan_(dates, holidays, includeClosed) {
  const write = [], skipped = [];
  (dates || []).forEach(function (date) {
    const dow = new Date(String(date) + 'T00:00:00Z').getUTCDay();
    const hol = holidays && Object.prototype.hasOwnProperty.call(holidays, date);
    const why = (dow === 0 || dow === 6) ? 'a weekend' : (hol ? ('a company holiday' + (holidays[date] ? ' (' + holidays[date] + ')' : '')) : '');
    if (why && includeClosed !== true) skipped.push({ date: date, why: why }); else write.push(date);
  });
  return { write: write, skipped: skipped };
}
/** #4b — manager multi-day adjust. Applies the given punch times to the dates
 *  in [fromDate, toDate] for one rep, ADDITIVELY: each non-empty slot is
 *  set/updated for that day via writeAdjustPunchForEmployee_ (touches only that
 *  punch type). Unlike managerSaveDay (a single-day full reconcile), this never
 *  deletes unspecified punch types — a blank slot leaves that punch untouched
 *  across the range. Manager-gated, locked, window-bounded, span capped at 31.
 *  Cycle 28 F76: "the dates" are the range's WORKDAYS unless `includeClosedDays`
 *  is exactly true. The rule was "every day" (INV-108), which predates 26post
 *  P2: a punch written on a Saturday now counts toward the week's overtime and
 *  one on a company holiday is a holiday worked, so a two-week range quietly
 *  made both. The time-off paths have had a closed-day rule since TC-03; this
 *  path had none. The answer says which days were skipped, and why. */
function managerSaveDayRange(targetEmpId, fromDate, toDate, slots, reason, includeClosedDays) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (!targetEmpId) return { success: false, error: 'No employee specified.' };
    if (!fromDate || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !toDate || !/^\d{4}-\d{2}-\d{2}$/.test(toDate))
      return { success: false, error: 'Invalid date range (expected yyyy-MM-dd).' };
    if (fromDate > toDate) return { success: false, error: 'From date must be on or before To date.' };
    const targetEmp = lookupEmployeeById_(targetEmpId);
    if (!targetEmp) return { success: false, error: 'Employee not found.' };

    // A4 (operator decision, 2026-09-01): range mode REFUSES a multi-break
    // payload rather than guessing what "additive" means for a list. Adding the
    // pairs to each day is not idempotent — re-running the same range doubles
    // them — and replacing that day's breaks contradicts this endpoint's whole
    // contract, which the modal's own hint states: a blank slot is left
    // UNCHANGED, not removed. Neither reading is safe to pick on the operator's
    // behalf for a write that touches up to 31 days of payroll at once, so the
    // combination is rejected by name and multi-break days are edited singly.
    if (slots && Array.isArray(slots.breaks) && slots.breaks.filter(
          b => String((b && b.out) || '').trim() || String((b && b.in) || '').trim()).length > 1) {
      return { success: false, error:
        'Range apply supports one break pair. Applying several across a range is ambiguous — ' +
        'adding them would double on a re-run, and replacing a day\'s breaks would contradict ' +
        'range mode leaving blank slots unchanged. Edit multi-break days one date at a time.' };
    }
    // A single submitted pair maps onto the legacy scalars so everything below
    // — validation, the additive per-day write — is untouched.
    const rangeSlots = Object.assign({}, slots);
    if (slots && Array.isArray(slots.breaks)) {
      const one = slots.breaks.filter(
        b => String((b && b.out) || '').trim() || String((b && b.in) || '').trim())[0] || {};
      rangeSlots.LunchOut = String(one.out || '').trim();
      rangeSlots.LunchIn  = String(one.in  || '').trim();
    }

    const cleanSlots = {};
    let anyTime = false;
    for (let k = 0; k < PUNCH_LABELS_.length; k++) {
      const type = PUNCH_LABELS_[k];
      const raw = String((rangeSlots && rangeSlots[type]) || '').trim();
      if (raw && !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw))
        return { success: false, error: `Invalid time for ${type}: "${raw}" (expected HH:mm, 24-hour)` };
      cleanSlots[type] = raw;
      if (raw) anyTime = true;
    }
    if (!anyTime) return { success: false, error: 'Enter at least one punch time to apply across the range.' };
    const orderErrRange = managerClockOrderError_(cleanSlots);
    if (orderErrRange) return { success: false, error: orderErrRange };

    const dates = [];
    let d = fromDate;
    while (d <= toDate && dates.length <= 366) { dates.push(d); d = addDaysIso_(d, 1); }
    if (dates.length > 31) return { success: false, error: 'Range too large (max 31 days).' };

    const empTz = empTz_(targetEmp);
    const todayStr = fmtDateTz_(new Date(), empTz);
    for (let i = 0; i < dates.length; i++) {
      const db = daysBetween_(dates[i], todayStr);
      if (db < 0) return { success: false, error: 'Range includes a future date.' };
      if (db > CONFIG.ADJUST_WINDOW_DAYS) return { success: false, error: `Range includes dates older than the ${CONFIG.ADJUST_WINDOW_DAYS}-day adjust window.` };
    }
    // F76: the days this run writes. The holiday calendar is the ONE calendar
    // (g123); if it cannot be read the run skips weekends only and SAYS so —
    // never a silent "no holidays in this range".
    const holidays = {};
    let holidayError = '';
    try {
      const y0 = parseInt(fromDate.substring(0, 4), 10), y1 = parseInt(toDate.substring(0, 4), 10);
      for (let y = y0; y <= y1; y++) {
        getCompanyHolidays_(y).forEach(function (h) { if (h && h.date) holidays[h.date] = String(h.name || '').trim(); });
      }
    } catch (hErr) { holidayError = String((hErr && hErr.message) || hErr) || 'unknown error'; }
    const plan = rangeApplyPlan_(dates, holidays, includeClosedDays === true);
    if (!plan.write.length) {
      return { success: false, error: 'Every day from ' + fromDate + ' to ' + toDate + ' is a weekend or a company holiday, so nothing was written. ' +
        'Tick "Include weekends and company holidays" to write on them, or change the dates.' };
    }
    // Cycle-9 L-4 — the slots apply to every WRITTEN date incl. a range ending
    // today; reject a same-day future time atomically like the other
    // validations (see managerSaveDay's guard for the compare rationale).
    if (plan.write[plan.write.length - 1] === todayStr) {
      const nowTime = fmtTimeTz_(new Date(), empTz);
      for (let k = 0; k < PUNCH_LABELS_.length; k++) {
        const t = cleanSlots[PUNCH_LABELS_[k]];
        if (t && t > nowTime)
          return { success: false, error: `Cannot set a future time today (${PUNCH_LABELS_[k]} ${t}). End the range yesterday or clear that slot.` };
      }
    }
    const trimmedReason = String(reason || '').trim();
    if (daysBetween_(dates[0], todayStr) > CONFIG.OLD_ADJUST_ALERT_DAYS && !trimmedReason) {
      return { success: false, error: `A reason is required when the range goes more than ${CONFIG.OLD_ADJUST_ALERT_DAYS} days back.` };
    }

    const dateSet = {};
    plan.write.forEach(function (dd) { dateSet[dd] = true; });
    const ctx = buildAdjustPunchIndex_(targetEmp.id, dateSet);
    // TC-02 (cycle 23): range mode SETS each slot — on a day with ONE break of
    // that type it updates it, on a day with none it adds one. On a day with
    // SEVERAL it cannot know which break the slot means (it used to rewrite the
    // last), so the whole range is refused before anything is written and
    // those days are named for single-day Day Edit.
    const multiBreak = [];
    plan.write.forEach(function (date) {
      BREAK_PUNCH_TYPES.forEach(function (type) {
        if (cleanSlots[type] && (ctx.all[date + '|' + type] || []).length > 1 && multiBreak.indexOf(date) < 0) multiBreak.push(date);
      });
    });
    if (multiBreak.length) {
      return { success: false, error: 'These days already have more than one break, so range apply cannot tell which one to change: ' +
        multiBreak.join(', ') + '. Nothing was written — edit those days one at a time (Day Edit), or leave the break slots blank for the range.' };
    }
    let punchesWritten = 0;
    plan.write.forEach(function (date) {
      PUNCH_LABELS_.forEach(function (type) {
        const t = cleanSlots[type];
        if (!t) return;
        // ≤1 punch of each break type on every day (checked above), so the
        // last-row rule IS the one row — the range's documented set/update.
        const w = writeAdjustPunchForEmployee_(targetEmp, date, type, t, callerEmp.email, trimmedReason || 'multi-day edit', ctx, BREAK_INTENT_LAST);
        if (w && w.error) throw new Error(w.error);
        punchesWritten++;
      });
    });
    // F76: what was written, what was skipped and why — and a calendar that
    // could not be read, so "no holiday skipped" is never taken for "none fell here".
    const out = { success: true, daysTouched: plan.write.length, punchesWritten: punchesWritten,
      daysInRange: dates.length, skippedClosed: plan.skipped.length, skipped: plan.skipped, includedClosed: includeClosedDays === true };
    if (holidayError && includeClosedDays !== true) {
      out.holidayError = 'The company holidays could not be read (' + holidayError.slice(0, 120) + '), so only weekends were skipped — check any holiday in this range by hand.';
    }
    return out;
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
function notifyManagerOldAdjustment_(emp, punchType, date, time, daysBack, reason) {
  const recipients = notifyKeep_(getManagerEmails_(), 'adjustRequests');   // 26post N
  if (recipients.length === 0) return;
  try {
    const empTz = empTz_(emp);
    const mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    const conv = convertDateTime_(date, time, empTz, mgrTz);
    const subj = `⏰ Timesheet Adjustment Alert: ${emp.name} (${daysBack} days back)`;
    const body =
      `An older punch adjustment was submitted and may warrant review.\n\n` +
      `Employee:    ${emp.name} (${emp.id})\n` +
      `User email:  ${emp.email}\n` +
      `Punch type:  ${punchType}\n` +
      `Punch date:  ${date} (${tzAbbr_(empTz)})\n` +
      `Punch time:  ${time} ${tzAbbr_(empTz)}` +
        (empTz !== mgrTz ? `  ·  ${conv.displayTime} ${tzAbbr_(mgrTz)}` : '') + `\n` +
      `Days back:   ${daysBack}\n` +
      `Reason:      ${reason || '<none provided>'}\n` +
      `Submitted:   ${fmtDate_(new Date())} ${fmtTime_(new Date())} ${tzAbbr_(CONFIG.TIMEZONE)}\n\n` +
      `Threshold:   > ${CONFIG.OLD_ADJUST_ALERT_DAYS} days\n` +
      `Window:      ${CONFIG.ADJUST_WINDOW_DAYS} days\n\n` +
      `Audit log:\nhttps://docs.google.com/spreadsheets/d/${getAdpSS_().getId()}/edit\n`;
    const html = buildBrandedEmailHtml_('Timesheet adjustment alert',
      '<p style="margin:0 0 12px;">An older punch adjustment was submitted and may warrant review.</p>' +
      brandedKvRows_([
        ['Employee', emp.name + ' (' + emp.id + ')'],
        ['User email', emp.email],
        ['Punch type', punchType],
        ['Punch date', date + ' (' + tzAbbr_(empTz) + ')'],
        ['Punch time', time + ' ' + tzAbbr_(empTz) + (empTz !== mgrTz ? '  ·  ' + conv.displayTime + ' ' + tzAbbr_(mgrTz) : '')],
        ['Days back', String(daysBack) + ' (alert threshold > ' + CONFIG.OLD_ADJUST_ALERT_DAYS + ', window ' + CONFIG.ADJUST_WINDOW_DAYS + ')'],
        ['Reason', reason || '(none provided)'],
      ]) +
      '',
      { accent: CN_EMAIL_PALETTE.warn, subLabel: 'Time Clock', statusLabel: 'Review',
        ctaUrl: 'https://docs.google.com/spreadsheets/d/' + getAdpSS_().getId() + '/edit',
        ctaLabel: 'Open the audit log' });
    appSendMail_({ to: recipients.join(','), subject: subj, body: body, htmlBody: html });
  } catch (e) { console.warn('Manager alert email failed: ' + e.message); }
}
function notifyEmployeeOfDecision_(emp, date, type, notes, newStatus) {
  if (!emp || !emp.email) return;
  if (!notifyEmailWanted_(emp.email, 'timeOffDecision')) return;   // 26post N
  try {
    const verb = newStatus === 'Approved' ? 'approved' :
                 newStatus === 'Denied'   ? 'denied'   : 'updated';
    const subj = `Your time off request for ${date} was ${verb}`;
    const hasNotes = notes && notes !== 'undefined';
    // Show the balance of the bucket this request actually deducts from —
    // a Sick Leave decision must report the SICK balance, not annual (and an
    // Unpaid Leave decision has no balance line at all, bucket=null).
    let balanceDays = null;
    let balanceLabel = 'annual';
    if (getFlag_('enablePtoTracking')) {
      const dedu = getLeaveDeduction_(type);
      if (dedu.bucket) {
        // Re-fetch fresh balances (cache was invalidated by adjustLeaveBalance_)
        const fresh = lookupEmployeeById_(emp.id);
        if (fresh && fresh.ptoEnabled !== false) {
          balanceDays = dedu.bucket === 'sick' ? fresh.sickLeave : fresh.annualLeave;
          balanceLabel = dedu.bucket === 'sick' ? 'sick' : 'annual';
        }
      }
    }
    // Plain-text fallback
    let body = `Hi ${emp.name},\n\n` +
               `Your time off request has been ${verb}:\n\n` +
               `Date:    ${date}\n` +
               `Type:    ${type}\n`;
    if (hasNotes) body += `Notes:   ${notes}\n`;
    body += `Status:  ${newStatus}\n\n`;
    if (balanceDays !== null) body += `Your current ${balanceLabel} leave balance: ${balanceDays} day(s)\n\n`;
    body += `Please contact your manager with any questions.\n\n— UMS Time Clock (automated)\n`;
    // Branded HTML (item 2) — green/red/navy header by decision
    const accent = newStatus === 'Approved' ? CN_EMAIL_PALETTE.accent
                 : newStatus === 'Denied'   ? CN_EMAIL_PALETTE.danger
                 : CN_EMAIL_PALETTE.brand;
    const kv = [['Date', date], ['Type', type]];
    if (hasNotes) kv.push(['Notes', notes]);
    kv.push(['Status', newStatus]);
    const balLine = (balanceDays !== null)
      ? '<p style="margin:12px 0 0;">Current ' + esc_(balanceLabel) + ' leave balance: <b>' + esc_(balanceDays) + '</b> day(s)</p>' : '';
    const html = buildBrandedEmailHtml_('Time off ' + verb,
      '<p style="margin:0 0 10px;">Hi ' + esc_(emp.name) + ',</p>' +
      '<p style="margin:0 0 12px;">Your time off request has been <b>' + esc_(verb) + '</b>:</p>' +
      brandedKvRows_(kv) + balLine +
      '<p style="margin:14px 0 0;color:' + CN_EMAIL_PALETTE.muted + ';">Please contact your manager with any questions.</p>',
      { accent: accent, subLabel: 'Time Off',
        statusLabel: newStatus === 'Approved' ? 'Approved' : newStatus === 'Denied' ? 'Denied' : 'Updated',
        ctaUrl: safeWebAppUrl_('timeoff'), ctaLabel: 'Open Time / PTO' });
    appSendMail_({ to: emp.email, subject: subj, body: body, htmlBody: html });
  } catch (e) { console.warn('Employee notification email failed: ' + e.message); }
}
/** The chronologically-first stamp of an accumulated punch type, for the
 *  BACK-COMPAT scalar fields (`lunchOut`/`lunchIn`) every existing client still
 *  reads. Identical to the pre-2026-09-01 value on a single-break day, which is
 *  the overwhelming majority; on a multi-break day it now names the FIRST break
 *  (the real lunch) rather than the last. Deliberately independent of
 *  breakPairs_ so an UNPAIRED stamp still renders — a rep who is on lunch right
 *  now has a LunchOut and no LunchIn, and that must keep showing. */
function punchFirst_(v) {
  if (Array.isArray(v)) return v.length ? v.slice().sort()[0] : null;
  return v || null;
}
/** The ordering key a break stamp takes on the SHIFT's timeline: a time at or
 *  before the clock-in belongs to the next calendar day, the same wrap the
 *  clock pair uses. Extracted so breakPairs_ (which pairs TIMES) and the Day
 *  Edit reconcile (which pairs SHEET ROWS) sort identically — two orderings
 *  would silently pair a manager's edit against the wrong existing row. */
function breakSortKey_(time, anchorMins) {
  const m = timeToMins_(time);
  if (m === null) return null;
  return (typeof anchorMins === 'number' && anchorMins !== null && m <= anchorMins) ? m + 1440 : m;
}
/** THE break-pairing rule — one implementation, shared by calcHours_ (which
 *  sums the pairs) and by the display builders (which render them), so the
 *  arithmetic and the UI can never disagree about which stamps form a pair.
 *
 *  `lunchOut`/`lunchIn` accept a single time string OR an array of them: a rep
 *  may legitimately take more than one break (getNextActions_ has always
 *  re-offered Lunch Out after Lunch In), and before 2026-09-01 only the LAST
 *  pair was deducted, so every earlier break was silently paid.
 *
 *  Stamps are normalized onto the SHIFT's own timeline before sorting — a time
 *  at or before the clock-in belongs to the next calendar day, the same wrap
 *  the clock pair uses — so an overnight shift's 02:00 break correctly sorts
 *  AFTER its 23:50 one instead of ahead of it. Pairing is then GREEDY over
 *  two INDEPENDENT cursors: each `out` takes the earliest `in` that can close
 *  it, and an `in` that cannot close the current `out` is skipped ALONE.
 *  Walking both lists on ONE index (the original shape, F1 2026-09-09) made a
 *  single stray early LunchIn shift every later `in` a slot and un-pair the
 *  whole day — so the rep was PAID for every real break they took, the exact
 *  over-payment the 2026-09-01 multi-break round exists to prevent.
 *
 *  An UNPAIRED extra (more outs than ins, a corrupt stamp, or an in that does
 *  not follow its out) is DROPPED rather than guessed at: the same shape as a
 *  missing lunch, so one bad break can never void an otherwise-good clock pair
 *  (INV-176). The sheet doctor is what surfaces those rows as damage.
 *
 *  DROPPING IT DROPS IT ALONE (F1, 2026-09-09). Pairing walks the two sorted
 *  lists with independent cursors: an `in` that cannot close the current `out`
 *  is skipped and the NEXT one is tried against the same out. The original
 *  index-locked loop advanced both cursors together, so one stray early `in`
 *  (a hand-entered row, a mis-keyed AM/PM, the LunchIn half of a break whose
 *  LunchOut was deleted) shifted every later `in` one slot and silently
 *  un-paired the whole day — the rep was then PAID for every real break they
 *  took, which is the exact over-payment the multi-break round exists to
 *  prevent, arriving through the other door. Greedy is also the conservative
 *  reading: each out takes the EARLIEST in that can close it. */
/** THE per-day punch accumulator every hours consumer builds through (A2,
 *  operator 2026-09-01). ClockIn/ClockOut stay LAST-WINS — a second CLOCK pair
 *  is multi-shift support, a different feature, deliberately out of scope and
 *  still collapsed by managerSaveDay / the sheet doctor. LunchOut/LunchIn
 *  ACCUMULATE into arrays, because calcHours_ now deducts every pair.
 *
 *  Five builders feed hours off this shape — the accrual index, the timesheet,
 *  the employee calendar, the team calendar and the dashboard sparkline — and
 *  they each used to inline `map[type] = time`, so a change like this one had
 *  five places to miss. Route new ones through here. */
function punchDayAdd_(pm, type, time) {
  if (type === 'LunchOut' || type === 'LunchIn') {
    if (!pm[type]) pm[type] = [];
    pm[type].push(time);
  } else {
    pm[type] = time;
  }
  return pm;
}
function breakPairs_(lunchOut, lunchIn, clockInMins) {
  const anchor = (typeof clockInMins === 'number') ? clockInMins : null;
  const list = (v) => (Array.isArray(v) ? v : (v === null || v === undefined || v === '' ? [] : [v]))
    .map((t) => ({ raw: t, mins: breakSortKey_(t, anchor) }))
    .filter((x) => x.mins !== null)
    .sort((a, b) => a.mins - b.mins);
  const outs = list(lunchOut), ins = list(lunchIn);
  const pairs = [];
  let j = 0;
  for (let i = 0; i < outs.length; i++) {
    while (j < ins.length && ins[j].mins <= outs[i].mins) j++;  // drop an in that can't close this out
    if (j >= ins.length) break;                                 // outs are sorted: no later out can pair
    pairs.push({ out: outs[i].raw, in: ins[j].raw, minutes: ins[j].mins - outs[i].mins });
    j++;
  }
  return pairs;
}
/** The OPEN break of a day, if it has one: the latest leave (LunchOut) that
 *  comes after every return (LunchIn) — the rep is out right now, or forgot to
 *  punch back. Returns that leave's raw stamp, or null. Pure; the same
 *  clock-in anchor as breakPairs_, so an overnight shift orders the same way.
 *
 *  WHY it exists (cycle 22 T1): breakPairs_ ships PAIRS only, which is right
 *  for the hours — an open leave deducts nothing yet — but Day Edit prefilled
 *  its break list from those pairs alone. A manager opening the day of a rep
 *  who was on lunch saw no break, and saving (to fix a mistyped clock-in, say)
 *  submitted an empty list, which DELETES the lone LunchOut: the rep flipped
 *  back to "clocked in", the state machine then refused their LunchIn, and the
 *  lunch was paid. The server already accepts a trailing half row for exactly
 *  this case; the client simply never received one to send back. */
function breakOpenLeave_(lunchOut, lunchIn, clockInMins) {
  const anchor = (typeof clockInMins === 'number') ? clockInMins : null;
  const keyed = (v) => (Array.isArray(v) ? v : (v === null || v === undefined || v === '' ? [] : [v]))
    .map((t) => ({ raw: t, mins: breakSortKey_(t, anchor) }))
    .filter((x) => x.mins !== null);
  const outs = keyed(lunchOut).sort((a, b) => a.mins - b.mins);
  if (!outs.length) return null;
  const last = outs[outs.length - 1];
  const lastIn = keyed(lunchIn).reduce((m, x) => Math.max(m, x.mins), -Infinity);
  return last.mins > lastIn ? last.raw : null;
}
/** The day's STRAY break stamps: every leave and return that neither pairs
 *  (breakPairs_) nor is the open leave (breakOpenLeave_). The punch flow cannot
 *  make one — the state machine alternates leave/return — so a stray is damage:
 *  a hand-edited sheet, a double punch the debounce missed, a return typed on
 *  the wrong row. Pure; `{ outs: [raw], ins: [raw] }`, each in time order.
 *
 *  WHY it ships (cycle 22 follow-on to T1): Day Edit prefills from the pairs
 *  and the open leave, so a stray was never shown — and the save, which
 *  reconciles the sheet to the submitted list, silently DELETED it. Shipped,
 *  it renders as a half row the parser refuses mid-list, so the manager must
 *  complete it or remove it on purpose before the day will save. */
function breakStrays_(lunchOut, lunchIn, clockInMins) {
  const anchor = (typeof clockInMins === 'number') ? clockInMins : null;
  const keyed = (v) => (Array.isArray(v) ? v : (v === null || v === undefined || v === '' ? [] : [v]))
    .map((t) => ({ raw: t, mins: breakSortKey_(t, anchor) }))
    .filter((x) => x.mins !== null)
    .sort((a, b) => a.mins - b.mins);
  const outs = keyed(lunchOut), ins = keyed(lunchIn);
  // Consume by VALUE, once each, so two identical stamps (a double punch)
  // leave the second behind as the stray it is.
  const take = (list, raw) => { const k = list.findIndex((x) => x.raw === raw); if (k >= 0) list.splice(k, 1); };
  breakPairs_(lunchOut, lunchIn, clockInMins).forEach((p) => { take(outs, p.out); take(ins, p.in); });
  const open = breakOpenLeave_(lunchOut, lunchIn, clockInMins);
  if (open !== null) take(outs, open);
  return { outs: outs.map((x) => x.raw), ins: ins.map((x) => x.raw) };
}
/** 26post R17 (operator 2026-12-08) — PURE (Node-pinned). The unusual-punch
 *  flags for one rep-day against the rep's schedule (`empShiftSchedule_`:
 *  startMin, lengthMin, breaks [{startMin, lenMin, label}]) and the rules
 *  (`PUNCH_FLAG_RULES`). `day` is a Team Punches row: clockIn, clockOut,
 *  breaks [{out, in}], hours, inProgress. [{kind, text}], in the order a
 *  manager reads a day. An in-progress day has only its clock-in read; a
 *  clock-out before the clock-in (overnight) is not read against the end. */
/** 26post R17/R18 — PURE. A schedule's lunch: the break named Lunch, else the longest; null with none. */
function schedLunchBreak_(sched) {
  let lunch = null;
  ((sched && sched.breaks) || []).forEach((b) => { if (!lunch && /lunch/i.test(String(b && b.label))) lunch = b; });
  if (!lunch) ((sched && sched.breaks) || []).forEach((b) => { if (b && (!lunch || Number(b.lenMin) > Number(lunch.lenMin))) lunch = b; });
  return lunch;
}
function punchFlags_(day, sched, rules) {
  const out = [];
  if (!day || !sched) return out;
  const R = rules || {};
  const m = (t) => timeToMins_(t);
  const fmt = (mins) => { const h = Math.floor(mins / 60), mm = mins % 60; return (h % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + (h < 12 ? ' AM' : ' PM'); };
  const start = Number(sched.startMin), end = start + Number(sched.lengthMin || 0);
  const inM = m(day.clockIn), outM = day.clockOut ? m(day.clockOut) : null;
  const gap = Number(R.earlyLateMin) || 0;
  if (inM != null && isFinite(start)) {
    const d = inM - start;
    if (d > gap) out.push({ kind: 'lateIn', text: 'In ' + d + ' min late (scheduled ' + fmt(start) + ')' });
    else if (-d > gap) out.push({ kind: 'earlyIn', text: 'In ' + (-d) + ' min early (scheduled ' + fmt(start) + ')' });
  }
  if (outM != null && inM != null && outM > inM && isFinite(end)) {
    const d = outM - end;
    if (d > gap) out.push({ kind: 'lateOut', text: 'Out ' + d + ' min late (scheduled ' + fmt(end % 1440) + ')' });
    else if (-d > gap) out.push({ kind: 'earlyOut', text: 'Out ' + (-d) + ' min early (scheduled ' + fmt(end % 1440) + ')' });
  }
  const lunch = schedLunchBreak_(sched);   // the break named Lunch, else the longest (the Punctuality rule)
  const pairs = (day.breaks || []).map((b) => { const o = m(b && b.out), i = m(b && b.in); return o != null && i != null && i > o ? i - o : null; })
    .filter((x) => x != null);
  const longest = pairs.length ? Math.max.apply(null, pairs) : null;
  if (lunch && longest != null && longest > Number(lunch.lenMin) + (Number(R.longLunchGraceMin) || 0)) {
    out.push({ kind: 'longLunch', text: 'Lunch ' + longest + ' min (scheduled ' + Number(lunch.lenMin) + ')' });
  }
  if (!day.inProgress && day.hours != null) {
    if (!pairs.length && Number(day.hours) >= Number(R.noLunchHours)) {
      out.push({ kind: 'noLunch', text: 'No lunch punched — ' + Number(day.hours).toFixed(1) + ' h' });
    }
    // Expected: the shift less its LUNCH — the short breaks are paid time (a rep who
    // punches one out and back is deducted for it, which the day's line then shows).
    const expected = Number(sched.lengthMin || 0) - (lunch ? Number(lunch.lenMin) || 0 : 0);
    const worked = Math.round(Number(day.hours) * 60);
    const diff = worked - expected, lim = Number(R.dayDiffMin) || 0;
    if (expected > 0 && diff > lim) out.push({ kind: 'longDay', text: Math.round(diff) + ' min over the scheduled ' + (expected / 60).toFixed(1) + ' h' });
    else if (expected > 0 && -diff > lim) out.push({ kind: 'shortDay', text: Math.round(-diff) + ' min under the scheduled ' + (expected / 60).toFixed(1) + ' h' });
  }
  return out;
}

/** FO-26-61 (26post) — PURE (Node-pinned): a punch map ({ClockIn, ClockOut,
 *  LunchOut, LunchIn}, as punchDayAdd_ builds it) as the day punchFlags_ reads —
 *  the Team Punches row shape, built the way getTeamCalendar builds it, so the
 *  close card and Team Punches flag the same days: an open day keeps hours null
 *  (only its clock-in is read); a day with no clock-in is null. */
function punchFlagDayFromPm_(dateIso, pm, todayIso) {
  if (!pm || !pm.ClockIn) return null;
  let hours = null, inProgress = false;
  if (pm.ClockOut) hours = calcHours_(pm.ClockIn, pm.ClockOut, pm.LunchOut || null, pm.LunchIn || null);   // A3: null stays null
  else if (dateIso === todayIso) inProgress = true;
  return { date: dateIso, clockIn: pm.ClockIn, clockOut: pm.ClockOut || null, hours: hours, inProgress: inProgress,
    breaks: breakPairs_(pm.LunchOut, pm.LunchIn, timeToMins_(pm.ClockIn)).map((b) => ({ out: b.out, in: b.in })) };
}
/** FO-26-61 (26post) — PURE (Node-pinned): THE day filter and flag read for a
 *  rep's days, shared by Team Punches' rule (R17), the pay-period close card and
 *  Day Edit. `days`: [{date, clockIn, clockOut, breaks, hours, inProgress}].
 *  A weekend, a company holiday or a day of approved time off (`skip[date]`)
 *  has no schedule to read a punch against (g154: a half day has no fixed
 *  start). {dateIso: [{kind, text}]} — only flagged days. */
function punchFlagsForDays_(days, sched, rules, skip, actByDate) {
  const out = {};
  if (!sched) return out;
  (days || []).forEach((d) => {
    if (!d || !d.date) return;
    const dow = new Date(d.date + 'T12:00:00Z').getUTCDay();
    const why = skip && skip[d.date];
    if (dow === 0 || dow === 6 || why === 'holiday') return;
    // FO-26-62: the activity flags, as Team Punches reads them — on a day of
    // time off too (it shows them there), never on a weekend or a holiday.
    // `actByDate[date]` undefined = not read (no flag); null = read, nothing.
    const f = (why ? [] : punchFlags_(d, sched, rules))
      .concat(actByDate && actByDate[d.date] !== undefined ? punchActFlags_(d, actByDate[d.date], rules) : []);
    if (f.length) out[d.date] = f;
  });
  return out;
}
/** FO-26-62 (26post) — PURE (Node-pinned): the activity flags for one rep-day,
 *  the SERVER twin of Team Punches' `tcalActFlags_` (a behavioural mirror pin
 *  drives both over one grid). `act` {first, last 'HH:mm'} or null when the
 *  day's read holds nothing for the rep. A day with no clock-in reads nothing. */
function punchActFlags_(day, act, rules) {
  const out = [];
  if (!day || !day.clockIn) return out;
  const gap = Number(rules && rules.activityGapMin) || 0;
  const mins = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null; };
  const inM = mins(day.clockIn), outM = mins(day.clockOut);
  const first = act ? mins(act.first) : null, last = act ? mins(act.last) : null;
  if (first == null) { out.push({ kind: 'noActivity', text: 'No app activity while clocked in' }); return out; }
  if (inM != null && first - inM > gap) out.push({ kind: 'actLate', text: 'App activity starts ' + (first - inM) + ' min after clock-in' });
  else if (inM != null && inM - first > gap) out.push({ kind: 'actEarly', text: 'App activity ' + (inM - first) + ' min before clock-in' });
  if (outM != null && last != null && outM > (inM || 0) && last - outM > gap) out.push({ kind: 'actAfterOut', text: 'App activity ' + (last - outM) + ' min after clock-out' });
  return out;
}
/** FO-26-62 (26post) — PURE (Node-pinned): the condensed activity for a date
 *  range, out of the ActivitySummary rows ([[date, empId, tz, pings, first,
 *  last, …]], header row dropped). {byEmp: {empId: {date: {first, last}}},
 *  condensed: {date: true}}. A date is CONDENSED when any rep has a row for
 *  it — the nightly job ran for that day, so a rep without one had no
 *  activity (null); a date no row names is not read (undefined), never "no
 *  activity" (INV-187). */
function activitySummaryRange_(rows, fromIso, toIso) {
  const byEmp = {}, condensed = {};
  (rows || []).forEach((r) => {
    const d = String(r[0] || '').trim(), id = String(r[1] || '').trim();
    if (!d || !id || d < fromIso || d > toIso) return;
    condensed[d] = true;
    (byEmp[id] = byEmp[id] || {})[d] = { first: String(r[4] || ''), last: String(r[5] || '') };
  });
  return { byEmp: byEmp, condensed: condensed };
}
/** FO-26-62 — one rep's activity map for punchFlagsForDays_: {date: act | null}
 *  for every condensed date; a date not condensed is left out (not read). */
function activityActByDate_(range, empId) {
  const out = {}, mine = (range && range.byEmp && range.byEmp[empId]) || {};
  Object.keys((range && range.condensed) || {}).forEach((d) => { out[d] = mine[d] || null; });
  return out;
}
/** FO-26-61 — the dates a rep's punches are NOT read against the schedule:
 *  company holidays (the ONE calendar, g123) and the rep's APPROVED time off
 *  (status normalised at the read — INV-183). `toRows`: the TimeOffRequests tab. */
function punchFlagSkipDates_(empId, toRows, fromIso, toIso) {
  const skip = {};
  const y0 = parseInt(String(fromIso).substring(0, 4), 10), y1 = parseInt(String(toIso).substring(0, 4), 10);
  for (let y = y0; y <= y1 + 1; y++) {   // +1: a Jan 1 on a Saturday is observed on the prior Dec 31
    getCompanyHolidays_(y).forEach((h) => { if (h.date >= fromIso && h.date <= toIso) skip[h.date] = 'holiday'; });
  }
  (toRows || []).slice(1).forEach((r) => {
    if (String(r[TO.EMP_ID] || '').trim() !== empId) return;
    if (String(r[TO.STATUS] || '').trim().toLowerCase() !== 'approved') return;
    const d = normalizeDate_(r[TO.DATE]);
    if (d && d >= fromIso && d <= toIso && !skip[d]) skip[d] = 'off';   // FO-26-62: why, for the activity flags
  });
  return skip;
}
function calcHours_(clockIn, clockOut, lunchOut, lunchIn) {
  let inMins = timeToMins_(clockIn), outMins = timeToMins_(clockOut);
  // A3 (cycle 13): an unparseable clock pair yields NULL, not NaN. Callers all
  // already have a "hours not computed" branch (the incomplete-day path), so
  // null routes a corrupt cell there instead of poisoning a running total.
  if (inMins === null || outMins === null) return null;
  // Overnight wrap on a STRICT reversal only (2026-09-17). timeToMins_ drops
  // seconds, so a clock-in at 09:00:10 and a clock-out at 09:00:45 — legal on
  // the live path once the 30s debounce clears — compared EQUAL and the old
  // `<=` paid a 24-hour day into timesheet totals, the pay statement, the
  // accrual index and the sparkline. An equal-minute pair is zero hours, not a
  // shift that ended a day later; the manager writers refuse it outright
  // (managerClockOrderError_) and the sheet doctor reports it.
  if (outMins < inMins) outMins += 1440;
  // EVERY break pair is deducted, not just the last (operator 2026-09-01).
  let lunchMins = 0;
  breakPairs_(lunchOut, lunchIn, inMins).forEach((b) => { lunchMins += b.minutes; });
  return (outMins - inMins - lunchMins) / 60;
}
/**
 * "HH:mm[:ss]" → minutes past midnight, or NULL when the cell can't be parsed
 * (A3, cycle 13). It used to return NaN, which is the worst possible sentinel
 * here because NaN comparisons are all FALSE and NaN arithmetic is contagious:
 *   • getPunctualityReport did `if (lateMin > grace) late++; else onTime++;` —
 *     so a NaN day fell through to the ELSE and was scored ON TIME, inflating a
 *     metric managers use in performance conversations. Its earliest-punch pick
 *     (`mins < r.days[d].in`) is also false against NaN, so ONE bad row poisoned
 *     the whole day even when a valid ClockIn existed on it.
 *   • calcHours_ returned NaN, and `totalHours += NaN` turned an entire
 *     timesheet's total into NaN.
 * Returning null makes both callers' explicit null checks fire instead. The
 * guarded writers can't produce such a cell — this is recovery from a
 * hand-edited / corrupted Timesheet TIME cell, which the two-way-Sheet-entry
 * design makes a real (if uncommon) case.
 */
function timeToMins_(t) {
  const p = String(t == null ? '' : t).split(':');
  if (p.length < 2) return null;
  const h = parseInt(p[0], 10), m = parseInt(p[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}
function getAdpSS_() {
  // Script Properties takes precedence over CONFIG.ADP_SS_ID so the deployed
  // Apps Script project can hold the real spreadsheet ID without committing it
  // to the repo. Set it once in Apps Script editor → Project Settings →
  // Script Properties → add ADP_SS_ID = <real ID>. clasp pull/push leaves
  // Script Properties untouched, so the placeholder in CONFIG stays inert.
  // Cycle-9 L-3: memoized per execution — the coercion-recovery helpers
  // (normalizeDate_/normalizeTime_/normalizeAuditTs_/cnTimestampString_)
  // call this PER COERCED CELL inside whole-sheet loops (getManagerDashboard
  // makes five passes over adpRows), which was thousands of un-memoized
  // openById calls per dashboard load. Safe: the resolved ID cannot change
  // mid-execution, and V8 globals reset per execution.
  if (_adpSsMemo) return _adpSsMemo;
  const id = PropertiesService.getScriptProperties().getProperty('ADP_SS_ID')
          || CONFIG.ADP_SS_ID;
  _adpSsMemo = SpreadsheetApp.openById(id);
  return _adpSsMemo;
}
/** Cycle-9 L-3 — the ADP sheet's tz, memoized per execution (each
 *  getSpreadsheetTimeZone() is its own round-trip even on a held object;
 *  the normalize helpers read it per coerced cell). */
function adpSheetTz_() {
  if (!_adpTzMemo) _adpTzMemo = getAdpSS_().getSpreadsheetTimeZone();
  return _adpTzMemo;
}
/** Drop a rep's cached Needs-you list (F4, 2026-09-09). The block is the first
 *  thing on the Dashboard, and a rep who has just DONE the thing it names goes
 *  back to look — so a 2-minute stale entry telling them it is still
 *  outstanding is the one staleness this cache cannot afford. Every completing
 *  flow calls this after its write lands; the key is the rep's own id, so a
 *  targeted delete is enough and no generation salt is needed (the
 *  drCacheGen_ salt exists because a dept request may be resolved by someone
 *  OTHER than its owner — that flow busts both ids for the same reason).
 *  Best-effort by construction: a cache miss is the correct fallback, so this
 *  must never throw into a write that already succeeded. */
function pendingTasksBust_(empId) {
  try {
    var id = String(empId || '').trim();
    if (id) CacheService.getScriptCache().remove(PENDING_TASKS_CACHE_PREFIX + id);
  } catch (e) {}
}
/** T10 (cycle 22) — drop EVERY rep's cached Needs-you list, for a change
 *  that reaches the whole team (revoking an everyone-assignment). One
 *  removeAll over the roster's keys; best-effort like the single bust. */
function pendingTasksBustAll_() {
  try {
    var roster = getEmployeeRosterRows_();
    var keys = [];
    for (var i = 1; i < roster.length; i++) {
      var id = String(roster[i][EMP.ID] || '').trim();
      if (id) keys.push(PENDING_TASKS_CACHE_PREFIX + id);
    }
    if (keys.length) CacheService.getScriptCache().removeAll(keys);
  } catch (e) {}
}
/** Pure sort: overdue first, then by due date (blank due LAST), then title. */
function pendingTasksSort_(items) {
  return (items || []).slice().sort(function (a, b) {
    var ao = a.overdue ? 0 : 1, bo = b.overdue ? 0 : 1;
    if (ao !== bo) return ao - bo;
    var ad = a.dueIso || '9999-99-99', bd = b.dueIso || '9999-99-99';
    if (ad !== bd) return ad < bd ? -1 : 1;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}
function getMyPendingTasks() {
  try {
    var emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    var cache = CacheService.getScriptCache();
    var key = PENDING_TASKS_CACHE_PREFIX + emp.id;
    try {
      var hit = cache.get(key);
      if (hit) { var c = JSON.parse(hit); c.cached = true; return c; }
    } catch (_) {}
    var tz = safeTimezone_(emp.timezone);
    var todayIso = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    var prev = prevWorkdayIso_(todayIso);
    var nowMs = Date.now();
    var items = [];
    var unavailable = [];
    // F2 (2026-09-09) — a store the operator has deliberately NOT configured is
    // not a failed read, and reporting it as one costs twice. On a deployment
    // with no HR_DOCS_SS_ID (no fallback store, by design — INV-122) the two
    // HR-backed sources threw on EVERY call, so every rep saw "Couldn't check
    // coaching, employee docs" forever — an indicator that can never be clean
    // (INV-186) — the block never reached its clean-empty state and so never
    // disappeared, and `!unavailable.length` meant the 2-minute cache was NEVER
    // written: six reads on every Dashboard paint and every focus wake, for the
    // life of the deployment. These kinds ride `notConfigured` instead: honest
    // in the payload, silent in the UI (an unset store is Storage Health's to
    // report, and it already does), and never a reason to skip the cache.
    var notConfigured = [];
    var hrOk = storeConfigured_('HR_DOCS_SS_ID', '',
      typeof _TEST_OVERRIDE_HRDOCS_SS_ID !== 'undefined' && _TEST_OVERRIDE_HRDOCS_SS_ID);
    var kbOk = storeConfigured_('KB_SS_ID', CONFIG.KB.SS_ID,
      typeof _TEST_OVERRIDE_KB_SS_ID !== 'undefined' && _TEST_OVERRIDE_KB_SS_ID);
    var pushDate = function (iso) { return String(iso || '').slice(0, 10); };

    // training — getMyTraining's own status rule (trainDeriveStatus_) decides
    // overdue; a done item is not a task.
    try {
      var tr = getMyTraining();
      if (!tr || tr.error) throw new Error((tr && tr.error) || 'unreadable');
      (tr.items || []).forEach(function (it) {
        if (it.status === 'done') return;
        var due = pushDate(it.dueDate);
        items.push({
          kind: 'training', title: String(it.title || 'Training item'),
          detail: (it.itemType === 'quiz' ? 'Quiz' : 'Training module') + (due ? ' · due ' + due : ''),
          dueIso: due, overdue: it.status === 'overdue', action: 'Start',
          route: { tool: 'develop', tab: 'trainingHome' },
        });
      });
    } catch (e) { (kbOk ? unavailable : notConfigured).push('training'); }

    // coaching — open, NON-praise (praise needs no acknowledgement — PR 4,
    // decision 8). Overdue = ageDays (BUSINESS days, server-computed; null =
    // unknown and never overdue) at or past the reminder window.
    try {
      var co = getMyCoaching();
      if (!co || co.error) throw new Error((co && co.error) || 'unreadable');
      var remind = CONFIG.COACHING_UNACK_REMINDER_DAYS || 7;
      (co.items || []).forEach(function (it) {
        if (it.status !== 'open' || it.severity === 'praise') return;
        var sev = COACH_SEV_LABELS[it.severity] || String(it.severity || '');
        items.push({
          kind: 'coaching', title: 'Coaching note to acknowledge',
          detail: sev + ' · logged ' + pushDate(it.createdAt) + (it.createdByName ? ' by ' + it.createdByName : ''),
          dueIso: '', overdue: (it.ageDays != null) && Number(it.ageDays) >= remind, action: 'Open',
          route: { tool: 'develop', tab: 'coaching' },
        });
      });
    } catch (e) { (hrOk ? unavailable : notConfigured).push('coaching'); }

    // oneOnOne — Batch F (operator 2026-11-02): a MANAGER gets ONE item while
    // any rep on their team (roster column M) is due a 1-on-1 by their own
    // cadence; a rep with none on record is due. HR-backed, so an unset store
    // is notConfigured, a failed read unavailable (never "nobody due").
    if (emp.isManager) {
      try {
        var ooToday = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
        var ooDue = coachOneOnOnesDueFor_(emp.email, ooToday);
        if (ooDue.length) items.push(coachOneOnOneTask_(ooDue));
      } catch (e) { (hrOk ? unavailable : notConfigured).push('oneOnOne'); }
    }

    // payWeek — P1 (operator 2026-11-05): from the reminder day to the end of
    // the rep's pay period, one item to check the timesheet (Review opens Time
    // / PTO). Pure date arithmetic plus the company calendar; nothing to fail.
    try {
      var pwTask = payWeekTask_(payWeekForEmp_(emp, todayIso));
      if (pwTask) items.push(pwTask);
    } catch (e) { unavailable.push('payWeek'); }

    // notes — answered minus logged for the PREVIOUS workday, off getMyMetrics'
    // 5-min result cache (L-1). A failed notes read (noteCountUnavailable) is
    // "couldn't check", never "0 missing" (F5 / INV-187).
    try {
      var m = prev ? getMyMetrics(prev) : null;
      // F-47: cdrUnavailable is the CALL side's noteCountUnavailable — a DQE
      // read that failed is "couldn't check", never "0 answered, 0 missing".
      if (!m || m.error || m.noteCountUnavailable || m.cdrUnavailable) throw new Error('unreadable');
      var answered = (m.cdr && m.cdr.totalAnswered) ? Number(m.cdr.totalAnswered) : 0;
      var logged = Number(m.noteCount) || 0;
      // Cycle 28 Batch 18 (SF-6): counted on the coverage figure's own basis
      // (noteMissing — filler notes counted out); the raw difference only for a
      // cached result from before the field.
      var missing = m.noteMissing != null ? Number(m.noteMissing) : answered - logged;
      if (missing > 0) {
        items.push({
          kind: 'notes', title: missing + ' call' + (missing === 1 ? '' : 's') + ' without a note',
          detail: 'Answered ' + prev + (m.noteCoverage != null ? ' · notes at ' + m.noteCoverage + '%' : ''),
          dueIso: prev, overdue: false, action: 'File',
          route: { tool: 'callNotes', tab: 'callNotes', hint: { date: prev, missingCount: missing } },
        });
      }
    } catch (e) { unavailable.push('notes'); }

    // requests — E1 (operator 2026-10-27): no per-request items any more (a
    // rep's own and incoming requests live on the Dept Requests tab). A MANAGER
    // gets ONE item while any department's replies are running late —
    // drLateDepartments_: at least a quarter of its open requests past SLA and
    // more than three of them. A rep's list never reads the tracker at all.
    try {
      if (emp.isManager) {
        var dr = getDeptRequests();
        if (!dr || dr.error) throw new Error((dr && dr.error) || 'unreadable');
        var late = drLateDepartments_(dr.deptStats);
        if (late.length) {
          items.push({
            kind: 'requests', title: 'Department replies running late',
            detail: late.map(function (d) { return d.dept + ' ' + d.late + ' of ' + d.open + ' past SLA'; }).join(' \u00b7 '),
            dueIso: '', overdue: true, action: 'Open', route: { tool: 'callNotes', tab: 'metricsDeptReq' },
          });
        }
      }
    } catch (e) { unavailable.push('requests'); }

    // sched — the rep's own scheduled call-backs due TODAY (rep tz); a past
    // due time today is overdue.
    try {
      var sc = getMyScheduledCalls();
      if (!sc || sc.error) throw new Error((sc && sc.error) || 'unreadable');
      (sc.calls || []).forEach(function (c) {
        if (!(c.whenMs > 0)) return;
        if (Utilities.formatDate(new Date(c.whenMs), tz, 'yyyy-MM-dd') !== todayIso) return;
        items.push({
          kind: 'sched', title: String(c.label || 'Scheduled call'),
          detail: 'Call-back at ' + Utilities.formatDate(new Date(c.whenMs), tz, 'h:mm a'),
          dueIso: todayIso, overdue: c.whenMs < nowMs, action: 'Open',
          route: { tool: 'callNotes', tab: 'callNotes' },
        });
      });
    } catch (e) { unavailable.push('sched'); }

    // docs — signable / fillable employee docs (getMyDocs' needsAction);
    // overdue = past dueAt (date compare in the rep's own frame).
    try {
      var dc = getMyDocs();
      if (!dc || dc.error) throw new Error((dc && dc.error) || 'unreadable');
      (dc.docs || []).forEach(function (d) {
        if (!d.needsAction) return;
        var due = pushDate(d.dueAt);
        items.push({
          kind: 'docs', title: String(d.title || 'Document'),
          detail: String(d.docType || 'Document') + (d.requiresSignature ? ' · needs your signature' : ' · needs your answers') + (due ? ' · due ' + due : ''),
          dueIso: due, overdue: !!(due && due < todayIso), action: 'Sign',
          route: { tool: 'develop', tab: 'myDocs' },
        });
      });
    } catch (e) { (hrOk ? unavailable : notConfigured).push('docs'); }

    // spanish — 22post C-8: Spanish Inbox requests the rep owns (claimed, or
    // assigned by a manager or the auto-assign) that are still PENDING. Only
    // for a member; the claims tab is a cheap read, and pending-ness comes from
    // the cached id set getSpanishInboxPending keeps (one live read on a miss,
    // and only when the rep owns at least one claim).
    if (canSeeSpanishInbox_(emp) && getSpanishInboxAddress_()) {
      try {
        // Batch C (operator 2026-11-02): ONE reader for the caller's open
        // requests, shared with the assignee badge (g126) — the claims tab,
        // the cached pending ids (SP-1: they decide, never "a manual resolve
        // exists"), and a live read only on a miss for a rep who owns a claim.
        var spMine = spanishMyOpen_(emp, spanishClaimsMap_());
        var spEsc = spMine.escalated;   // E4 (G5)
        var spOpen = spMine.open;
        if (spOpen.length) {
          var spOldest = spOpen[0];
          var spAssigned = spOpen.filter(function (o) { return o.assignedBy; }).length;
          // E4 (cycle 25, G5): a claimed request waiting 7+ days makes the item OVERDUE.
          var spEscN = spOpen.filter(function (o) { return spEsc[o.threadId]; }).length;
          items.push({
            kind: 'spanish',
            title: spOpen.length + ' Spanish Inbox request' + (spOpen.length === 1 ? '' : 's') + ' to work',
            detail: (spEscN ? spEscN + ' waiting ' + SPANISH_ESCALATE_DAYS + '+ days · ' : '') +
              (spAssigned ? spAssigned + ' assigned to you · ' : '') +
              (spOldest.atMs ? 'oldest since ' + Utilities.formatDate(new Date(spOldest.atMs), tz, 'MMM d, h:mm a') : 'yours'),
            dueIso: '', overdue: spEscN > 0, action: 'Open',
            route: { tool: 'timeClock', tab: 'metricsSpanish' },
          });
        }
      } catch (e) { unavailable.push('spanish'); }
    }

    var sorted = pendingTasksSort_(items);
    var result = {
      items: sorted.slice(0, PENDING_TASKS_CAP), total: sorted.length, cap: PENDING_TASKS_CAP,
      overdue: sorted.filter(function (i) { return i.overdue; }).length,
      unavailable: unavailable, notConfigured: notConfigured,
      todayIso: todayIso, prevWorkday: prev,
    };
    // INV-129: cache only a round where every CONFIGURED source was readable —
    // a pinned degraded round would hide a task for the full TTL. A source
    // whose store is unset is not degraded: it will answer the same way on
    // every call, so caching it is correct rather than a pinned failure.
    if (!unavailable.length) {
      try { cache.put(key, JSON.stringify(result), PENDING_TASKS_CACHE_TTL); } catch (_) {}
    }
    return result;
  } catch (err) { return { error: err.message }; }
}
/** 26post R19 (operator 2026-12-08) — MANAGER-gated: the team half of the
 *  Dashboard's Needs-you, in two parts the page asks for one after the other.
 *  'fast': call notes escalated to this manager (teamEscalatedItem_), pending time off, pending punch adjustments, missed clock-outs over
 *  Manage Time's lookback, and Spanish requests past SPANISH_ESCALATE_DAYS
 *  team-wide (from the inbox's own cached read — not yet read is said, never a
 *  zero). 'slow': flagged notes awaiting action, training questions with no
 *  answer in the last PENDING_TEAM_TRAINING_DAYS days, and app-activity times
 *  to confirm before a pay period closes. Each source is tried on its own; one
 *  that cannot be read is NAMED in `unavailable` (INV-187), and a degraded round
 *  is not cached (INV-129). Held department replies stay out — they are answered
 *  under "Replies to check" (a decision the R19 plan kept). */
function getTeamPendingTasks(part) {
  try {
    var emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    part = part === 'slow' ? 'slow' : 'fast';
    var cache = CacheService.getScriptCache();
    var key = PENDING_TEAM_CACHE_PREFIX + emp.id + ':' + part;
    try { var hit = cache.get(key); if (hit) { var c = JSON.parse(hit); c.cached = true; return part === 'fast' ? teamEscalatedItem_(emp, c) : c; } } catch (_) {}
    var items = [], unavailable = [];
    var item = function (kind, n, title, detail, route, overdue) {
      if (!(n > 0)) return;
      items.push({ kind: kind, count: n, title: title, detail: detail || '', action: 'Open', route: route, overdue: !!overdue });
    };
    var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
    var manageRoute = { tool: 'manage', tab: 'manage' };
    if (part === 'fast') {
      try {
        var to = getOrCreateTimeOffSheet_().getDataRange().getValues();
        var nTo = 0;
        for (var i = 1; i < to.length; i++) if (String(to[i][TO.STATUS] || '').trim().toLowerCase() === 'pending') nTo++;
        item('teamTimeOff', nTo, plural(nTo, 'time-off request') + ' to decide', 'Manage Time → Time off', manageRoute, false);
      } catch (e) { unavailable.push('teamTimeOff'); }
      try {
        var adj = managerGetPendingAdjustments();
        if (!adj || adj.error) throw new Error('unreadable');
        var nAdj = (adj.requests || []).length;
        item('teamAdjust', nAdj, plural(nAdj, 'punch adjustment') + ' to decide', 'Manage Time → Adjustments', manageRoute, false);
      } catch (e) { unavailable.push('teamAdjust'); }
      try {
        // F40 (Cycle 28): Manage Time's population — everyone on the roster.
        var missed = computeMissedClockOuts_(CONFIG.MISSED_PUNCH_LOOKBACK_DAYS, { everyone: true });
        item('teamMissed', missed.length, plural(missed.length, 'rep') + ' with a missed clock-out',
          'last ' + CONFIG.MISSED_PUNCH_LOOKBACK_DAYS + ' days · ' + missed.slice(0, 3).map(function (m) { return m.name; }).join(', ') +
          (missed.length > 3 ? ' …' : ''), manageRoute, true);
      } catch (e) { unavailable.push('teamMissed'); }
      if (canSeeSpanishInbox_(emp) && getSpanishInboxAddress_()) {
        try {
          var sp = cache.get(SPANISH_PENDING_IDS_PREFIX + SPANISH_PENDING_WINDOW_DAYS);
          if (!sp) throw new Error('not read yet');
          var esc = (JSON.parse(sp).escalated || []).length;
          item('teamSpanish', esc, plural(esc, 'Spanish request') + ' waiting ' + SPANISH_ESCALATE_DAYS + '+ days', 'team-wide', { tool: 'timeClock', tab: 'metricsSpanish' }, true);
        } catch (e) { unavailable.push('teamSpanish'); }
      }
    } else {
      try {
        var act = managerGetUnresolvedActionCount();
        if (!act || act.error) throw new Error('unreadable');
        if (act.partial) unavailable.push('teamAction');
        item('teamAction', Number(act.count) || 0, plural(Number(act.count) || 0, 'flagged note') + ' awaiting action', 'Team Notes', { tool: 'callNotes', tab: 'callNotesManage' }, false);
      } catch (e) { unavailable.push('teamAction'); }
      try {
        var tzM = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
        var end = Utilities.formatDate(new Date(), tzM, 'yyyy-MM-dd');
        var start = Utilities.formatDate(new Date(Date.now() - PENDING_TEAM_TRAINING_DAYS * 86400000), tzM, 'yyyy-MM-dd');
        var tq = managerGetTrainingQueue({ start: start, end: end });
        if (!tq || tq.error) throw new Error('unreadable');
        if ((tq.skippedReps || []).length) unavailable.push('teamTrainingQ');
        var open = (tq.results || []).filter(teamTrainingQuestionOpen_).length;
        item('teamTrainingQ', open, plural(open, 'training question') + ' with no answer', 'last ' + PENDING_TEAM_TRAINING_DAYS + ' days · Team Notes → Training',
          { tool: 'callNotes', tab: 'callNotesManage' }, false);
      } catch (e) { unavailable.push('teamTrainingQ'); }
      try {
        var pc = getPayPeriodClose();
        if (!pc || pc.error) throw new Error('unreadable');
        var inf = (pc.periods || []).reduce(function (n, p) { return n + ((p && p.counts && p.counts.inferred) || 0); }, 0);
        item('teamInferred', inf, plural(inf, 'time') + ' from app activity to confirm', 'before the pay period closes · Manage Time → Periodic', manageRoute, false);
      } catch (e) { unavailable.push('teamInferred'); }
    }
    var result = { part: part, items: items, unavailable: unavailable };
    if (!unavailable.length) { try { cache.put(key, JSON.stringify(result), PENDING_TASKS_CACHE_TTL); } catch (_) {} }
    return part === 'fast' ? teamEscalatedItem_(emp, result) : result;
  } catch (err) { return { error: err.message }; }
}
/** FO-28-79 (operator 2026-12-23) — the notes reps have escalated to this
 *  manager, first in the Team half. Added to the answer OUTSIDE its two-minute
 *  cache: the id list has a cache of its own that every escalation drops, so a
 *  note resolved a moment ago is not listed as waiting (g67). The manager's own
 *  escalated notes are not their team's. */
function teamEscalatedItem_(emp, result) {
  var items = (result.items || []).slice(), unavailable = (result.unavailable || []).slice();
  try {
    var n = cnEscCount_(emp).team;
    if (n > 0) {
      items.unshift({ kind: 'teamEscalated', count: n, title: n + ' call note' + (n === 1 ? '' : 's') + ' escalated to you',
        detail: 'At the top of your Call Notes log until resolved', action: 'Open', route: { tool: 'callNotes', tab: 'callNotes' }, overdue: false });
    }
  } catch (e) { unavailable.push('teamEscalated'); }
  return Object.assign({}, result, { items: items, unavailable: unavailable });
}
/** 26post R19 — PURE (Node-pinned). Is a training-flagged note's question still
 *  unanswered? A question, and no manager reply (the legacy reply field or a
 *  manager entry in the thread) after it. */
function teamTrainingQuestionOpen_(note) {
  var sfd = (note && note.subformData) || {};
  if (!String(sfd.trainingQuestion || '').trim()) return false;
  if (String(sfd.trainingReply || '').trim()) return false;
  return !(Array.isArray(sfd.feedback) && sfd.feedback.some(function (f) { return f && f.role === 'manager'; }));
}

function empDocSha256Hex_(payload) {
  const buf = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, payload);
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i] < 0 ? buf[i] + 256 : buf[i];
    out += (b < 16 ? '0' : '') + b.toString(16);
  }
  return out;
}
function empDocContentHash_(bodyMd, title, docType, empId, fieldsJson, delim) {
  const d = (delim === undefined) ? '\u0000' : delim;
  let base = String(bodyMd || '') + d + String(title || '') + d + String(docType || '') + d + String(empId || '');
  if (fieldsJson) base += d + String(fieldsJson);
  return empDocSha256Hex_(base);
}
/** Dual-verify: does `stored` match the content fields under the NEW (NUL)
 *  form OR the legacy (space) form? Callers pass the RAW stored cell strings
 *  (INV-135 byte-stability). Returns a boolean; a blank `stored` is the
 *  caller's legacy/no-hash case, not this helper's. */
function empDocContentHashMatches_(stored, bodyMd, title, docType, empId, fieldsJson) {
  const s = String(stored || '');
  if (!s) return false;
  if (empDocContentHash_(bodyMd, title, docType, empId, fieldsJson) === s) return true;
  return empDocContentHash_(bodyMd, title, docType, empId, fieldsJson, EMPDOC_HASH_DELIM_LEGACY) === s;
}
/** Pure — issueDoc payload validation (Node-pinned). Returns {ok, doc} or
 *  {ok:false, error}. Whitelist-built. */
function empDocValidateIssue_(payload, pdf) {
  payload = payload || {};
  const empId = String(payload.empId || '').trim();
  if (!empId) return { ok: false, error: 'Pick an employee.' };
  const docType = String(payload.docType || '').trim().toLowerCase();
  if (EMPDOC_TYPES.indexOf(docType) < 0) return { ok: false, error: 'Invalid document type.' };
  const title = String(payload.title || '').trim();
  if (!title || title.length > EMPDOC_TITLE_MAX) return { ok: false, error: 'Title is required (max ' + EMPDOC_TITLE_MAX + ' chars).' };
  let bodyMd = String(payload.bodyMd || '');
  // Batch H: a PDF document's written body is an optional NOTE, and the frozen
  // body always ends with the line naming the PDF's SHA-256 — so the content
  // hash (and every signature over it) binds the PDF's exact bytes.
  if (pdf) bodyMd = (bodyMd.trim() ? bodyMd.trim() + '\n\n' : '') + empDocPdfLine_(pdf.sha, pdf.name);
  if (!bodyMd.trim()) return { ok: false, error: 'Document body is required.' };
  if (bodyMd.length > EMPDOC_BODY_MAX) return { ok: false, error: 'Document is too long (max ~49,000 chars).' };
  // Cycle 26 F44: what a signer SEES must be what the hash covers. An image by
  // web address is hashed as its address only, and a converted Google Doc's
  // image placeholder never becomes an image here — both are refused.
  const linked = empDocBodyLinkedImage_(bodyMd);
  if (linked) return { ok: false, error: linked.error };
  const dueAt = String(payload.dueAt || '').trim();
  if (dueAt && !/^\d{4}-\d{2}-\d{2}$/.test(dueAt)) return { ok: false, error: 'Invalid due date.' };
  const fv = empDocValidateFields_(payload.fields, { allowBoxes: !!pdf, pages: pdf ? empDocPdfPagesOf_(pdf.pages, payload.pdfPages) : 0 });
  if (!fv.ok) return { ok: false, error: fv.error };
  // ED1: a signature or initials box is filled by the sign panel, so a
  // document that carries one must ask for the signature.
  if (payload.requiresSignature === false && fv.fields.some(function (f) { return EMPDOC_SIGN_FIELD_TYPES.indexOf(f.type) >= 0; })) {
    return { ok: false, error: 'A document with a signature or initials box must require a signature.' };
  }
  return { ok: true, doc: {
    empId: empId, docType: docType, title: title, bodyMd: bodyMd, dueAt: dueAt,
    requiresSignature: payload.requiresSignature !== false,
    fields: fv.fields,
    // v2 — manager can save as a DRAFT (invisible to the employee) and Release
    // later; default behavior (no flag) is to issue immediately (back-compat).
    status: payload.release === false ? 'draft' : 'issued',
  } };
}
/** PURE (Node-pinned) — cycle 26 F44: the first image in a document body that
 *  the content hash cannot vouch for, as { kind, error }, or null. `kbimg:` keys
 *  are content-addressed (the key IS the picture) and pass; a `kbdoc:` token is
 *  the Google Doc converter's placeholder, which only a Reference save ever
 *  turns into an image; any other address is a picture someone else controls. */
function empDocBodyLinkedImage_(bodyMd) {
  const re = /!\[[^\]]*\]\(\s*([^)\s]*)/g;
  let m;
  while ((m = re.exec(String(bodyMd || '')))) {
    const url = m[1];
    if (/^kbimg:kbimg-[a-f0-9]{24}$/.test(url)) continue;
    if (/^kbdoc:/i.test(url)) {
      return { kind: 'kbdoc', error: 'The body still holds a placeholder for an image from the converted Google Doc ("Doc image…"). An employee document cannot carry a Doc\'s images — remove the placeholder, or issue the document as a PDF.' };
    }
    return { kind: 'link', error: 'The body embeds an image by its web address. The integrity hash covers the address, not the picture, so what a signed document shows could change later — remove the image, or issue the document as a PDF.' };
  }
  return null;
}
/** Pure (Node-pinned) — normalize + validate a fillable-field schema. Returns
 *  {ok, fields:[{id,label,type,required}]} or {ok:false,error}. Auto-derives a
 *  stable slug id from the label when absent; dedupes ids. */
function empDocValidateFields_(fields, opts) {
  if (fields == null) return { ok: true, fields: [] };
  if (!Array.isArray(fields)) return { ok: false, error: 'Fields must be a list.' };
  if (fields.length > EMPDOC_FIELD_CAP) return { ok: false, error: 'Too many fields (max ' + EMPDOC_FIELD_CAP + ').' };
  const out = [];
  const seen = {};
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i] || {};
    const label = String(f.label || '').trim();
    if (!label) return { ok: false, error: 'Each field needs a label.' };
    if (label.length > EMPDOC_FIELD_LABEL_MAX) return { ok: false, error: 'A field label is too long.' };
    const type = String(f.type || 'text').trim().toLowerCase();
    if (EMPDOC_FIELD_TYPES.indexOf(type) < 0) return { ok: false, error: 'Invalid field type "' + type + '".' };
    // ED1: signature and initials exist only as a box on the PDF's page.
    if (EMPDOC_SIGN_FIELD_TYPES.indexOf(type) >= 0 && f.box == null) return { ok: false, error: '"' + label + '" is a ' + type + ' field — it must be a box on a PDF page.' };
    let id = String(f.id || f.label || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!id) id = 'f' + (i + 1);
    let base = id, n = 2;
    while (seen[id]) { id = base + '-' + (n++); }
    seen[id] = true;
    const field = { id: id, label: label, type: type, required: f.required !== false };
    // Batch H: a field BOX — where on the PDF the employee fills it in. Only a
    // PDF document may carry one (a box on a written document points nowhere).
    if (f.box != null) {
      if (!(opts && opts.allowBoxes)) return { ok: false, error: 'Field boxes belong on a PDF document.' };
      const b = empDocNormBox_(f.box);
      if (!b) return { ok: false, error: 'The box for "' + label + '" is not on a page.' };
      // ED2: nor on a page the PDF does not have — the employee could never
      // see it, and a required one could never be completed.
      if (opts.pages > 0 && b.page > opts.pages) return { ok: false, error: 'The box for "' + label + '" is on page ' + b.page + ', but the PDF has ' + opts.pages + ' page' + (opts.pages === 1 ? '' : 's') + '.' };
      field.box = b;
    }
    out.push(field);
  }
  return { ok: true, fields: out };
}
/** PURE (Node-pinned) — a field box as {page, x, y, w, h}: a whole page number
 *  (1..EMPDOC_PDF_MAX_PAGES) and a rectangle as fractions of that page, inside
 *  it and big enough to type in; rounded to 4 places so the hashed JSON is the
 *  same however the browser measured it. null for anything else. */
function empDocNormBox_(box) {
  if (!box || typeof box !== 'object') return null;
  const page = Number(box.page);
  if (!(page >= 1 && page <= EMPDOC_PDF_MAX_PAGES && page === Math.floor(page))) return null;
  const r = function (v) { return Math.round(Number(v) * 10000) / 10000; };
  const x = r(box.x), y = r(box.y), w = r(box.w), h = r(box.h);
  if (![x, y, w, h].every(function (v) { return isFinite(v); })) return null;
  if (x < 0 || y < 0 || w < 0.01 || h < 0.005 || x + w > 1.0001 || y + h > 1.0001) return null;
  return { page: page, x: x, y: y, w: w, h: h };
}
/** PURE (Node-pinned) — ED2: how many pages a PDF says it has, read from its
 *  bytes (a latin-1 string): the largest /Count of a /Type /Pages dictionary
 *  written in the clear. null when none is — a PDF that keeps its page tree
 *  in a compressed object stream cannot be counted here. */
function empDocPdfPageCount_(raw) {
  const s = String(raw || '');
  const re = /\/Type\s*\/Pages(?![A-Za-z])/g;
  let best = 0, m;
  while ((m = re.exec(s))) {
    // The dictionary the name sits in: back to its "<<", then forward over it,
    // keeping only its own keys (a nested dictionary, e.g. inherited
    // /Resources, is skipped).
    let start = -1, depth = 0;
    for (let p = m.index - 1; p >= 0 && p >= m.index - 4000; p--) {
      const two = s.substr(p, 2);
      if (two === '>>') { depth++; p--; } else if (two === '<<') { if (depth === 0) { start = p; break; } depth--; p--; }
    }
    if (start < 0) continue;
    let own = '';
    depth = 0;
    for (let q = start + 2; q < s.length && q < start + 20000; q++) {
      const two = s.substr(q, 2);
      if (two === '<<') { depth++; q++; continue; }
      if (two === '>>') { if (depth === 0) break; depth--; q++; continue; }
      if (depth === 0) own += s.charAt(q);
    }
    const c = /\/Count\s+(\d+)/.exec(own);
    if (c) best = Math.max(best, Number(c[1]));
  }
  return best > 0 ? best : null;
}
/** PURE (Node-pinned) — ED2: the page count boxes are checked against: the
 *  bytes' own count when it can be read, else the count the browser's pdf.js
 *  read (a whole number in range), else 0 (unknown — only the page cap holds). */
function empDocPdfPagesOf_(counted, claimed) {
  if (counted > 0) return Math.min(counted, EMPDOC_PDF_MAX_PAGES);
  const n = Number(claimed);
  return n >= 1 && n <= EMPDOC_PDF_MAX_PAGES && n === Math.floor(n) ? n : 0;
}
/** PURE (Node-pinned) — the line a PDF document's frozen body ends with. The
 *  name is the file's, made plain (no quotes, no line breaks, capped). */
function empDocPdfLine_(sha, name) {
  const n = String(name || 'document.pdf').replace(/["\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, EMPDOC_PDF_NAME_MAX) || 'document.pdf';
  return 'PDF document "' + n + '" \u00b7 SHA-256 ' + String(sha || '').toLowerCase();
}
/** PURE (Node-pinned) — the PDF a frozen body names: {sha, name} from its LAST
 *  line, or null for a written document. */
function empDocPdfFromBody_(bodyMd) {
  const lines = String(bodyMd || '').replace(/\s+$/, '').split('\n');
  const m = /^PDF document "([^"]*)" \u00b7 SHA-256 ([a-f0-9]{64})$/.exec(lines[lines.length - 1] || '');
  return m ? { name: m[1], sha: m[2] } : null;
}
/** Pure (Node-pinned) — validate the employee's responses against the doc's
 *  field schema. Every required field must be non-empty; sizes are bounded.
 *  Returns {ok, responses} (keyed by field id, only known fields kept) or
 *  {ok:false,error}. */
function empDocValidateResponses_(fields, responses) {
  fields = Array.isArray(fields) ? fields : [];
  responses = (responses && typeof responses === 'object') ? responses : {};
  const out = {};
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    if (EMPDOC_SIGN_FIELD_TYPES.indexOf(f.type) >= 0) continue;   // ED1: filled by the sign panel's pads, never typed
    const raw = responses[f.id];
    const val = raw == null ? '' : String(raw).trim();
    if (f.required && !val) return { ok: false, error: 'Please complete: ' + f.label };
    if (val.length > EMPDOC_RESPONSE_MAX) return { ok: false, error: 'A response is too long (max ' + EMPDOC_RESPONSE_MAX + ' chars).' };
    if (f.type === 'date' && val && !/^\d{4}-\d{2}-\d{2}$/.test(val)) return { ok: false, error: 'Invalid date for: ' + f.label };
    if (val) out[f.id] = val;
  }
  // Cycle 26 F44: the answers are stored together in ONE cell. Each fits its
  // own limit, yet seven long ones overflowed the cell and the employee was
  // shown the spreadsheet's raw error — refuse here, naming the longest.
  const total = JSON.stringify(out).length;
  if (total > EMPDOC_RESPONSES_TOTAL_MAX) {
    let longest = null;
    fields.forEach(function (f) { if (out[f.id] && (!longest || out[f.id].length > out[longest.id].length)) longest = f; });
    return { ok: false, error: 'Your answers together are ' + total.toLocaleString() + ' characters — more than the ' + EMPDOC_RESPONSES_TOTAL_MAX.toLocaleString() +
      ' this record can hold. Shorten the longest one' + (longest ? ' ("' + longest.label + '")' : '') + ' and submit again.' };
  }
  return { ok: true, responses: out };
}
/** Pure (Node-pinned) — does this doc still need employee action? (an
 *  unsigned signature OR an unfilled required field). Drives "overdue". */
function empDocNeedsAction_(doc) {
  if (!doc || doc.status !== 'issued') return false;
  if (doc.requiresSignature) return true;
  const fields = Array.isArray(doc.fields) ? doc.fields : [];
  return fields.some(function (f) { return f.required; });
}
/** Pure (Node-pinned) — saveEmpDocTemplate validation. */
function empDocTemplateValidate_(payload) {
  payload = payload || {};
  const name = String(payload.name || '').trim();
  if (!name || name.length > EMPDOC_TPL_NAME_MAX) return { ok: false, error: 'Template name is required (max ' + EMPDOC_TPL_NAME_MAX + ' chars).' };
  const docType = String(payload.docType || 'review').trim().toLowerCase();
  if (EMPDOC_TYPES.indexOf(docType) < 0) return { ok: false, error: 'Invalid document type.' };
  const bodyMd = String(payload.bodyMd || '');
  if (!bodyMd.trim()) return { ok: false, error: 'Template body is required.' };
  if (bodyMd.length > EMPDOC_BODY_MAX) return { ok: false, error: 'Template body is too long.' };
  // FO-28-37: the issue refuses this body, so a template must not be saved with
  // it — the refusal came only when someone tried to use the template.
  const linked = empDocBodyLinkedImage_(bodyMd);
  if (linked) return { ok: false, error: linked.error };
  const fv = empDocValidateFields_(payload.fields);
  if (!fv.ok) return { ok: false, error: fv.error };
  return { ok: true, tpl: {
    name: name, docType: docType, bodyMd: bodyMd, fields: fv.fields,
    requiresSignature: payload.requiresSignature !== false,
  } };
}
function empDocRowToObj_(row, ssTz) {
  return {
    docId: String(row[ED.DOC_ID] || '').trim(),
    empId: String(row[ED.EMP_ID] || '').trim(),
    docType: String(row[ED.DOC_TYPE] || '').trim(),
    title: String(row[ED.TITLE] || ''),
    bodyMd: String(row[ED.BODY_MD] || ''),
    contentHash: String(row[ED.CONTENT_HASH] || '').trim(),
    requiresSignature: String(row[ED.REQUIRES_SIG]).toLowerCase() === 'true',
    status: String(row[ED.STATUS] || 'issued').trim(),
    issuedBy: String(row[ED.ISSUED_BY] || '').toLowerCase().trim(),
    issuedAt: trainCellTs_(row[ED.ISSUED_AT], ssTz),
    dueAt: trainCellDate_(row[ED.DUE_AT], ssTz),
    signedAt: trainCellTs_(row[ED.SIGNED_AT], ssTz),
    voidReason: String(row[ED.VOID_REASON] || ''),
    // v2 — keep BOTH the raw cell string (for byte-stable hash recompute) and
    // the parsed shape (for rendering). Legacy rows have undefined cells → ''/[]/{}.
    fieldsRaw: String(row[ED.FIELDS] || ''),
    fields: empDocParseJson_(row[ED.FIELDS], []),
    responsesRaw: String(row[ED.RESPONSES] || ''),
    responses: empDocParseJson_(row[ED.RESPONSES], {}),
    pdfKey: EMPDOC_PDF_KEY_RE.test(String(row[ED.PDF_KEY] || '').trim()) ? String(row[ED.PDF_KEY]).trim() : '',
    letterheadId: /^[a-z0-9-]{1,40}$/.test(String(row[ED.LETTERHEAD] || '').trim()) ? String(row[ED.LETTERHEAD]).trim() : '',   // ED4
  };
}
/** Defensive JSON parse — corrupt blob never throws (returns the fallback). */
function empDocParseJson_(cell, fallback) {
  const s = String(cell || '').trim();
  if (!s) return fallback;
  try { const v = JSON.parse(s); return v == null ? fallback : v; } catch (e) { return fallback; }
}
/** The §9.3 FAIL-CLOSED team-scoping rule: a manager sees a doc only when
 *  they ISSUED it or they are the employee's roster ManagerEmail (column M).
 *  Membership in MANAGER_EMAILS alone grants NOTHING here; a blank column M
 *  narrows visibility to owner+issuer. */
function empDocCanManagerSee_(callerEmp, doc) {
  if (!callerEmp || !callerEmp.isManager) return false;
  const caller = String(callerEmp.email || '').toLowerCase().trim();
  if (caller && caller === doc.issuedBy) return true;
  const target = lookupEmployeeById_(doc.empId);
  return !!(target && target.managerEmail && target.managerEmail === caller);
}
// ── EmpDocs v2 — reusable templates (manager-curated form shells) ───────────
function empDocTemplateRowToObj_(row) {
  return {
    templateId: String(row[EDT.TPL_ID] || '').trim(),
    name: String(row[EDT.NAME] || ''),
    docType: String(row[EDT.DOC_TYPE] || 'review').trim().toLowerCase(),
    bodyMd: String(row[EDT.BODY_MD] || ''),
    fields: empDocParseJson_(row[EDT.FIELDS], []),
    requiresSignature: String(row[EDT.REQUIRES_SIG]).toLowerCase() !== 'false',
    createdBy: String(row[EDT.CREATED_BY] || '').toLowerCase().trim(),
  };
}
