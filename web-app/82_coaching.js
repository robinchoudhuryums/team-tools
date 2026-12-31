// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 82_coaching.js
//  Coaching: the log, the signal board and the weekly recap.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/** Pure (Node-pinned) — createCoaching payload validation. Whitelist-built;
 *  references COACH_SEVERITIES / COACH_TEXT_MAX (injected in the Node harness,
 *  the isValidTimeOffType_ pattern). 'whatShould' is optional (praise rarely
 *  needs it); 'whatHappened' is always required. PR 4: the optional
 *  followUpAt / noteDate (yyyy-MM-dd or blank — anything else is dropped, not
 *  rejected, so a stale client cannot be blocked by a field it never sends)
 *  and qaFileId (trimmed, capped) ride the same whitelist. */
function coachValidate_(payload) {
  payload = payload || {};
  var empId = String(payload.empId || '').trim();
  if (!empId) return { ok: false, error: 'Pick an employee.' };
  var severity = String(payload.severity || '').trim().toLowerCase();
  if (COACH_SEVERITIES.indexOf(severity) < 0) {
    // Operator 2026-09-10: the enum leaked here as 'major' while every card
    // and mail says Moderate — derive the words from the ONE label map.
    return { ok: false, error: 'Pick a severity (' + COACH_SEVERITIES.map(function (s) { return COACH_SEV_LABELS[s] || s; }).join(' / ') + ').' };
  }
  var whatHappened = String(payload.whatHappened || '').trim();
  if (!whatHappened) return { ok: false, error: 'Describe what happened.' };
  if (whatHappened.length > COACH_TEXT_MAX) return { ok: false, error: 'What happened is too long (max ' + COACH_TEXT_MAX + ' chars).' };
  var whatShould = String(payload.whatShould || '').trim();
  if (whatShould.length > COACH_TEXT_MAX) return { ok: false, error: 'What should have happened is too long (max ' + COACH_TEXT_MAX + ' chars).' };
  var patientTRX = String(payload.patientTRX || '').trim();
  if (patientTRX.length > COACH_TRX_MAX) return { ok: false, error: 'Patient/TRX reference is too long.' };
  var noteId = String(payload.noteId || '').trim();
  var followUpAt = coachIsoDateOrBlank_(payload.followUpAt);
  var noteDate = coachIsoDateOrBlank_(payload.noteDate);
  var qaFileId = String(payload.qaFileId || '').trim().slice(0, 200);
  return { ok: true, item: { empId: empId, severity: severity, whatHappened: whatHappened, whatShould: whatShould, patientTRX: patientTRX, noteId: noteId,
    followUpAt: followUpAt, noteDate: noteDate, qaFileId: qaFileId } };
}
/** Pure — a yyyy-MM-dd string or ''. Anything else reads as blank. */
function coachIsoDateOrBlank_(v) {
  var s = String(v || '').trim().substring(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}
/** Pure (Node-pinned) — business-day age of an item, or NULL when unknown.
 *  `opts.bizMinutes(startMs, endMs)` is the injected business-hours helper
 *  (production: businessMinutesBetween_ — Apps-Script-bound, so it is passed
 *  in rather than called); `opts.dayMinutes` is the length of one business
 *  day. With no injection the age is wall-clock days (the Node pins' default,
 *  and byte-identical to the pre-PR-4 arithmetic). A null from the helper
 *  means UNKNOWN and is never coerced to 0 (INV-187). */
function coachAgeDays_(createdAtMs, nowMs, opts) {
  if (!(createdAtMs > 0) || !(nowMs > 0)) return null;
  if (opts && typeof opts.bizMinutes === 'function') {
    var min = opts.bizMinutes(createdAtMs, nowMs);
    if (min == null || !isFinite(min)) return null;
    var dm = Number(opts.dayMinutes) || 540;
    return Math.round((min / dm) * 10) / 10;
  }
  return Math.round(((nowMs - createdAtMs) / 86400000) * 10) / 10;
}
/** Pure (Node-pinned) — the open, non-praise coaching items that should nudge
 *  the manager: older than `days` (BUSINESS days when `opts.bizMinutes` is
 *  injected — K9, operator decision 7; wall-clock without it), OR — when
 *  `opts.todayIso` is given — an open item whose FollowUpAt has passed (K10:
 *  the 1-on-1 the manager scheduled is now due). Items carry a precomputed
 *  `createdAtMs`. An item whose age is UNKNOWN (a null from the helper) is
 *  never reported overdue — unknown is not late (INV-187). */
function coachUnackedOverdue_(items, nowMs, days, opts) {
  opts = opts || {};
  var out = [];
  (items || []).forEach(function (it) {
    if (!it || it.status !== 'open') return;
    if (it.severity === 'praise') return;            // praise never nags (K3)
    var age = coachAgeDays_(it.createdAtMs, nowMs, opts);
    var overdue = age != null && age >= (days || 0);
    var followDue = !!(opts.todayIso && it.followUpAt && it.followUpAt < opts.todayIso);
    if (overdue || followDue) { it.followUpDue = followDue; out.push(it); }
  });
  return out;
}
/** Parse a 'yyyy-MM-dd HH:mm:ss' (or 'T'-form) coaching stamp to epoch ms.
 *  NaN on garbage.
 *
 *  D1 (cycle 22): the stamps are CONFIG.TIMEZONE wall-clock (fmtDate_ +
 *  fmtTime_), and they are NOT only differenced — every age is `nowMs − created`
 *  against the real clock, and the business-hours counter needs the true
 *  instant. Read as UTC, an Asia/Kolkata stamp sat 5.5 hours in the future:
 *  an item turned overdue half a working day late and its business minutes
 *  were counted against the wrong hours. The Node pins that load this without
 *  an Apps Script runtime get the old wall-clock-as-UTC reading, which is only
 *  right for differences — the D1 pin supplies a tz-aware Utilities. */
function coachParseTs_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(String(s || ''));
  if (!m) return NaN;
  if (typeof Utilities === 'undefined' || !Utilities.parseDate || typeof CONFIG === 'undefined') {
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  }
  try {
    return Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5] + ':' + m[6],
      CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime();
  } catch (e) { return NaN; }
}
/** Pure — median of a numeric array, 1-decimal rounded; NULL when empty.
 *  D2 (cycle 22): nothing acknowledged has no median — the old 0 rendered as
 *  "median 0 days to ack", the best possible score, for a rep who had never
 *  answered one. */
function coachMedian_(arr) {
  const a = (arr || []).filter(function (x) { return typeof x === 'number' && !isNaN(x); }).sort(function (x, y) { return x - y; });
  if (!a.length) return null;
  const mid = Math.floor(a.length / 2);
  const v = a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  return Math.round(v * 10) / 10;
}
/** Pure (Node-pinned) — manager coaching analytics over the team-scoped items.
 *  Aggregates: totals, by-severity, acknowledged + ack-rate, overdue-unacked,
 *  median days-to-acknowledge, and a per-rep breakdown (most-overdue first).
 *  No PHI — counts + the empName already in the items.
 *  PR 4: (K3, operator decision 8) the ack-rate denominator EXCLUDES praise —
 *  it is a rate over items that require an answer; (K9) overdue + the median
 *  are BUSINESS days when `opts.bizMinutes` is injected. */
function coachAnalytics_(items, nowMs, reminderDays, opts) {
  items = items || [];
  opts = opts || {};
  const sev = { praise: 0, minor: 0, major: 0, critical: 0 };
  const ackDays = [];
  const perRep = {};
  let acknowledged = 0, overdue = 0, needsAck = 0;
  items.forEach(function (it) {
    if (sev[it.severity] != null) sev[it.severity]++;
    const isPraise = it.severity === 'praise';
    const isAck = it.status === 'acknowledged';
    if (!isPraise) needsAck++;
    if (isAck && !isPraise) acknowledged++;
    const c = coachParseTs_(it.createdAt);
    const age = coachAgeDays_(isNaN(c) ? 0 : c, nowMs, opts);
    const isOverdue = it.status === 'open' && !isPraise && age != null && age >= (reminderDays || 0);
    if (isOverdue) overdue++;
    let d = NaN;
    if (isAck && !isPraise && it.acknowledgedAt) {
      const a = coachParseTs_(it.acknowledgedAt);
      if (!isNaN(c) && !isNaN(a) && a >= c) {
        const dd = coachAgeDays_(c, a, opts);
        if (dd != null) { d = dd; ackDays.push(d); }
      }
    }
    const r = perRep[it.empId] || (perRep[it.empId] = { empId: it.empId, empName: it.empName, total: 0, needsAck: 0, acknowledged: 0, overdue: 0, _ackDays: [] });
    r.total++;
    if (!isPraise) r.needsAck++;
    if (isAck && !isPraise) r.acknowledged++;
    if (isOverdue) r.overdue++;
    if (!isNaN(d)) r._ackDays.push(d);
  });
  const reps = Object.keys(perRep).map(function (id) {
    const r = perRep[id];
    return {
      empId: r.empId, empName: r.empName, total: r.total, acknowledged: r.acknowledged,
      overdue: r.overdue,
      ackRatePct: r.needsAck ? Math.round((r.acknowledged / r.needsAck) * 100) : 0,
      medianDaysToAck: coachMedian_(r._ackDays),
    };
  }).sort(function (a, b) {
    if (b.overdue !== a.overdue) return b.overdue - a.overdue;
    return b.total - a.total;
  });
  return {
    total: items.length, bySeverity: sev,
    acknowledged: acknowledged, overdueUnacked: overdue,
    ackRatePct: needsAck ? Math.round((acknowledged / needsAck) * 100) : 0,
    medianDaysToAck: coachMedian_(ackDays),
    perRep: reps,
  };
}
/** The injected business-hours contract every coaching consumer passes to the
 *  pure helpers (K9): ONE definition of a business day, shared with the
 *  Coverage planner and every other elapsed-time figure in the app. */
function coachBizOpts_() {
  const win = businessHours_();
  return {
    bizMinutes: businessMinutesBetween_,
    dayMinutes: Math.max(60, win.endMin - win.startMin),
    todayIso: Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd'),
  };
}
function coachRowToObj_(row, ssTz) {
  return {
    coachId: String(row[CO.COACH_ID] || '').trim(),
    empId: String(row[CO.EMP_ID] || '').trim(),
    empName: String(row[CO.EMP_NAME] || ''),
    patientTRX: String(row[CO.PATIENT_TRX] || ''),
    severity: String(row[CO.SEVERITY] || '').trim().toLowerCase(),
    whatHappened: String(row[CO.WHAT_HAPPENED] || ''),
    whatShould: String(row[CO.WHAT_SHOULD] || ''),
    noteId: String(row[CO.NOTE_ID] || '').trim(),
    status: String(row[CO.STATUS] || 'open').trim(),
    createdBy: String(row[CO.CREATED_BY] || '').toLowerCase().trim(),
    createdAt: trainCellTs_(row[CO.CREATED_AT], ssTz),
    acknowledgedAt: trainCellTs_(row[CO.ACK_AT], ssTz),
    ackBy: String(row[CO.ACK_BY] || '').toLowerCase().trim(),
    voidReason: String(row[CO.VOID_REASON] || ''),
    repResponse: String(row[CO.REP_RESPONSE] || ''),
    followUpAt: trainCellDate_(row[CO.FOLLOW_UP_AT], ssTz),
    nudgedAt: trainCellTs_(row[CO.NUDGED_AT], ssTz),
    noteDate: trainCellDate_(row[CO.NOTE_DATE], ssTz),
    qaFileId: String(row[CO.QA_FILE_ID] || '').trim(),
    imageKey: COACH_IMAGE_KEY_RE.test(String(row[CO.IMAGE_KEY] || '').trim()) ? String(row[CO.IMAGE_KEY]).trim() : '',
    handbook: coachHandbookRead_(row[CO.HANDBOOK]),
    audioKey: COACH_AUDIO_KEY_RE.test(String(row[CO.AUDIO_KEY] || '').trim()) ? String(row[CO.AUDIO_KEY]).trim() : '',
    audioRemovedMs: Number(row[CO.AUDIO_REMOVED_MS]) || 0,
    voidedMs: Number(row[CO.VOIDED_MS]) || 0,
  };
}
// ── 28post Batch 8 (operator 2026-12-22): handbook sections on a coaching item ──
/** Pure — a heading's own handbook number ("10.19.3 Processing a payment" →
 *  "10.19.3"), or ''. The number is what a link keeps: a heading's words change
 *  more often than its number, and the reader finds a heading by either. */
function coachHandbookNum_(heading) {
  const m = /^((?:\d{1,2}|[A-C])(?:\.(?:\d{1,2}|[A-Z]))+)(?:\s|$)/.exec(String(heading || '').trim());
  return m ? m[1] : '';
}
/** Pure (Node-pinned) — FO-28-97: the link id of the CHAPTER a section's
 *  department names ("Chapter 10 — Billing" → "man-ch-10", "Appendix C — Cards"
 *  → "man-ch-c"), or ''. No section has such an id: a section's is its number or
 *  its slug. The page's kbManualChapterLinkId_ is the twin (one grid drives both). */
function coachHandbookChapterId_(department) {
  const m = /^(?:(?:Chapter|Part) (\d{1,2})|Appendix ([A-Z])) \u2014 ./.exec(String(department || ''));
  return !m ? '' : 'man-ch-' + (m[1] ? ('0' + Number(m[1])).slice(-2) : m[2].toLowerCase());
}
/** Pure — the sections a page asked for, matched against the handbook itself.
 *  Each must be a PUBLISHED handbook section, and a part must be a heading in
 *  it; the title stored is the handbook's, never the page's. FO-28-97: a whole
 *  CHAPTER is a link too — one that has a published section, under the name the
 *  handbook gives it. One that is not
 *  there refuses the save by name — a link to nothing in a permanent record is
 *  worse than asking again. → { list } or { error }. */
function coachHandbookResolve_(picks, index) {
  const want = Array.isArray(picks) ? picks : [];
  const list = [], seen = {}, byId = {};
  (index || []).forEach(function (it) { if (it && it.id) byId[it.id] = it; });
  const missing = function (id, anchor) {
    return { error: 'Section ' + (anchor || id.replace(/^man-/, '').replace(/-/g, '.')) + ' is not in the published handbook. Remove it and pick another.' };
  };
  for (let i = 0; i < want.length; i++) {
    const id = String((want[i] && want[i].id) || '').trim();
    const anchor = String((want[i] && want[i].anchor) || '').trim();
    if (!KB_MANUAL_ID_RE.test(id) || !/^[A-Za-z0-9.\-]{0,200}$/.test(anchor)) return { error: 'Pick the section from the handbook search.' };
    if (/^man-ch-/.test(id)) {
      const first = (index || []).filter(function (x) {
        return x && x.status !== KB_STATUS_DRAFT && KB_MANUAL_ID_RE.test(String(x.id || '')) && coachHandbookChapterId_(x.department) === id;
      })[0];
      if (!first || anchor) return { error: 'That chapter is not in the published handbook. Remove it and pick another.' };
      if (!seen[id]) { seen[id] = 1; list.push({ id: id, anchor: '', title: String(first.department) }); }
      continue;
    }
    const it = byId[id];
    if (!it || it.status === KB_STATUS_DRAFT) return missing(id, anchor);
    const title = String(it.title || id);
    let ref = { id: id, anchor: '', title: title };
    // A part named by its section's own number IS the section.
    if (anchor && anchor !== coachHandbookNum_(title)) {
      const part = (it.sections || []).filter(function (s) {
        return s.heading && (s.anchor === anchor || coachHandbookNum_(s.heading) === anchor);
      })[0];
      if (!part) return missing(id, anchor);
      const head = String(part.heading).replace(/[*`]/g, '').trim(), num = coachHandbookNum_(head);
      ref = { id: id, anchor: num || part.anchor, title: num ? head : title + ' \u2014 ' + head };
    }
    const key = ref.id + '#' + ref.anchor;
    if (seen[key]) continue;
    seen[key] = 1;
    list.push(ref);
  }
  if (list.length > COACH_HANDBOOK_MAX) return { error: 'At most ' + COACH_HANDBOOK_MAX + ' handbook sections on one item.' };
  return { list: list };
}
/** The same, over the live handbook (the Reference search's cached index).
 *  Nothing asked for reads nothing. A handbook that cannot be read refuses the
 *  save and says so, with the way round it. */
function coachHandbookPick_(picks) {
  if (!Array.isArray(picks) || !picks.length) return { list: [] };
  let index;
  try { index = kbSearchIndex_(); }
  catch (e) {
    return { error: 'The handbook could not be read, so its sections could not be added. Try again, or remove them to log this without them.' };
  }
  return coachHandbookResolve_(picks, index);
}
/** Pure — the stored cell → [{id, anchor, title}]. Blank (every older row), or
 *  a cell a person changed by hand into something else, reads as none. */
function coachHandbookRead_(cell) {
  const s = String(cell || '').trim();
  if (!s) return [];
  let a;
  try { a = JSON.parse(s); } catch (e) { return []; }
  return (Array.isArray(a) ? a : []).filter(function (r) { return r && KB_MANUAL_ID_RE.test(String(r.id || '')); })
    .slice(0, COACH_HANDBOOK_MAX).map(function (r) {
      return { id: String(r.id), anchor: String(r.anchor || ''), title: String(r.title || r.id) };
    });
}
/** Bounded id-column lookup → { rowIdx, item } or null (the findEmpDocRow_ pattern). */
function findCoachingRow_(coachId) {
  coachId = String(coachId || '').trim();
  if (!coachId) return null;
  const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const ids = sheet.getRange(2, CO.COACH_ID + 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() !== coachId) continue;
    const row = sheet.getRange(i + 2, 1, 1, COACH_HEADERS.length).getValues()[0];
    return { rowIdx: i + 2, item: coachRowToObj_(row, getHrDocsSS_().getSpreadsheetTimeZone()) };
  }
  return null;
}
/** FAIL-CLOSED team scoping (the empDocCanManagerSee_ rule): a manager sees a
 *  coaching item only when they CREATED it or they are the employee's roster
 *  ManagerEmail (column M). MANAGER_EMAILS membership alone grants nothing. */
function coachCanManagerSee_(callerEmp, item) {
  if (!callerEmp || !callerEmp.isManager) return false;
  const caller = String(callerEmp.email || '').toLowerCase().trim();
  if (caller && caller === String(item.createdBy || '').toLowerCase().trim()) return true;
  const target = lookupEmployeeById_(item.empId);
  return !!(target && target.managerEmail && target.managerEmail === caller);
}
/** Manager-gated (INV-02), locked (INV-01). Creates a coaching item for an
 *  employee. Any manager may issue (issuing reveals nothing); READING stays
 *  team-scoped. The patient/TRX + free text are HR-class PHI-adjacent and live
 *  ONLY in the HR store; the audit row is content-free (coachId/empId/severity
 *  — never the patient/TRX or the narrative).
 *  K8 (operator decision 1): ONLY a CRITICAL item mails the rep immediately —
 *  minor / moderate / praise arrive in the weekly recap instead. The send is
 *  post-lock (M-7) and best-effort; `mailed` on the response is TRUE only when
 *  the send actually went (false when it threw, absent when none was owed). */
function createCoaching(payload) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  // Cycle 26 F44: the validation and the screenshot's decode-and-hash change
  // nothing, so they run BEFORE the project lock (g17) — only the store and
  // the append are inside it.
  let v, image = null, handbook = [], audioKey = '';
  try {
    v = coachValidate_(payload);
    if (!v.ok) return { success: false, error: v.error };
    if (payload && payload.image) {
      image = coachImageItem_(payload.image);
      if (image.error) return { success: false, error: image.error };
    }
    // 28post Batch 8: the handbook is read before the lock too (g17). Praise
    // carries no coaching point, so it carries no sections either.
    if (v.item.severity !== 'praise') {
      const hb = coachHandbookPick_(payload && payload.handbook);
      if (hb.error) return { success: false, error: hb.error };
      handbook = hb.list;
    }
    // 28post Batch D: the recording was sent first, piece by piece. An item only
    // ever names one that is whole — asked here, before the lock (g17).
    if (payload && payload.audio) {
      const au = coachAudioReady_(payload.audio.id, Date.now());
      if (au.error) return { success: false, error: au.error };
      audioKey = au.key;
    }
  } catch (err) { return { success: false, error: err.message }; }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  let result = null;
  try {
    const target = lookupEmployeeById_(v.item.empId);
    if (!target) return { success: false, error: 'Unknown employee.' };
    // 28post Batch D: one recording, one item. A Log pressed again after the
    // first one's answer was lost lands here instead of filing it twice.
    if (audioKey && coachAudioNamed_(getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS), audioKey)) {
      return { success: false, error: 'This recording is already on a coaching item, so it looks as if this was logged a moment ago. Close this and check the list first.' };
    }
    // Batch F: the optional screenshot is stored BEFORE the row, so an item
    // never names an image that is not there; a screenshot that cannot be
    // stored logs nothing (the manager can send it again without one).
    if (image) coachImageStoreCallerLocked_(image);
    const coachId = Utilities.getUuid();
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    // HR-1 (cycle 23): the free text lands in '@' cells (COACH_TEXT_IDX).
    appendRowsTextSafe_(getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS), [[
      coachId, target.id, target.name, v.item.patientTRX, v.item.severity,
      v.item.whatHappened, v.item.whatShould, v.item.noteId, 'open',
      callerEmp.email, ts, '', '', '', '', v.item.followUpAt, '', v.item.noteDate, v.item.qaFileId, image ? image.key : '',
      handbook.length ? JSON.stringify(handbook) : '', audioKey, '', '',
    ]], COACH_TEXT_IDX);
    writeAuditLog_(callerEmp, 'CoachingCreate', fmtDate_(now), '', false, 0,
      'coachId=' + coachId + '; empId=' + target.id + '; severity=' + v.item.severity + (image ? '; screenshot=yes' : '') + (handbook.length ? '; handbookSections=' + handbook.length : '') + (audioKey ? '; recording=yes' : ''), callerEmp.email);
    pendingTasksBust_(target.id);   // follow-up to T10 (cycle 22): a new item to acknowledge
    result = { success: true, coachId: coachId };
    // 28post Batch 9: the Positive review badge, with praise only. The praise is
    // already on the record, so a badge that could not be given is SAID, never
    // an error over a save that happened.
    if (v.item.severity === 'praise' && payload && payload.badge === true) {
      try { awardReviewLocked_(target.id, fmtDate_(now), coachId, callerEmp.email); result.badge = true; }
      catch (e) { console.warn('createCoaching badge: ' + ((e && e.message) || e)); result.badge = false; }
    }
    if (v.item.severity === 'critical') {
      result.mailed = false;
      notifyAfter = function () { result.mailed = notifyRepOfCoaching_(target, v.item, callerEmp, ts); };   // M-7: post-lock
    }
    return result;
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released. The
    // result object is already the caller's return value; mutating `mailed`
    // here is visible to them because JS returns the REFERENCE.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Rep-callable, caller-scoped, read-only — the caller's OWN coaching items
 *  (full content; it's their own record). Newest first; excludes voided.
 *  PR 4: each item carries `ageDays` (BUSINESS days since logged — null when
 *  unknown) so the rep view can name the age of the oldest open item. */
function getMyCoaching() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return { items: [] };
    const ssTz = getHrDocsSS_().getSpreadsheetTimeZone();
    const rows = sheet.getRange(2, 1, last - 1, COACH_HEADERS.length).getValues();
    const biz = coachBizOpts_();
    const nowMs = Date.now();
    const keepDays = coachAudioKeepDays_();
    const items = [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][CO.EMP_ID]).trim() !== emp.id) continue;
      const c = coachRowToObj_(rows[i], ssTz);
      if (c.status === 'void') continue;
      const createdMs = coachParseTs_(c.createdAt);
      c.ageDays = coachAgeDays_(isNaN(createdMs) ? 0 : createdMs, nowMs, biz);
      c.createdByName = coachActorName_(c.createdBy);
      c.audio = coachAudioView_(c, keepDays, nowMs);
      items.push(c);
    }
    items.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    coachMarkBadges_(items);
    return { items: items, businessDayMinutes: biz.dayMinutes };
  } catch (err) { return { error: err.message }; }
}
/** 28post Batch 9: `badge: true` on the praise items whose Positive review badge
 *  is still held. Read only when there is praise to mark. */
function coachMarkBadges_(items) {
  const praise = items.filter(function (c) { return c.severity === 'praise'; });
  const refs = praise.length ? awardReviewRefs_() : null;
  if (refs) praise.forEach(function (c) { if (refs[c.coachId]) c.badge = true; });
}
/** The display name for a coaching actor email (roster lookup, best-effort;
 *  falls back to the email's local part). Reps could not see WHO logged an
 *  item before PR 4. */
function coachActorName_(email) {
  email = String(email || '').toLowerCase().trim();
  if (!email) return '';
  try {
    const rows = getEmployeeRosterRows_();
    for (let i = 1; i < rows.length; i++) {
      if (empRosterEmail_(rows[i]).toLowerCase() === email) return String(rows[i][EMP.NAME] || '').trim() || email;
    }
  } catch (e) { /* best-effort */ }
  return email.split('@')[0];
}
/** Rep-callable, locked (INV-01), OWNER-only — the employee acknowledges they
 *  have read the coaching. Idempotent (already-acked → friendly no-op). Audit
 *  CoachingAck (content-free). K2: the optional `response` (≤ 2000 chars) is
 *  written to RepResponse ONLY on the open→acknowledged transition — a second
 *  ack never overwrites the reply; the reply itself stays in the HR store. */
function acknowledgeCoaching(coachId, response) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    const found = findCoachingRow_(coachId);
    if (!found || found.item.empId !== emp.id) return { success: false, error: 'Coaching item not found.' };
    if (found.item.status === 'void') return { success: false, error: 'This item is no longer active.' };
    if (found.item.status === 'acknowledged') return { success: true, alreadyAcknowledged: true, acknowledgedAt: found.item.acknowledgedAt };
    const reply = String(response || '').trim();
    if (reply.length > COACH_RESPONSE_MAX) return { success: false, error: 'Reply is too long (max ' + COACH_RESPONSE_MAX + ' chars).' };
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
    sheet.getRange(found.rowIdx, CO.STATUS + 1).setValue(sheetSafe_('acknowledged'));
    sheet.getRange(found.rowIdx, CO.ACK_AT + 1).setValue(sheetSafe_(ts));
    sheet.getRange(found.rowIdx, CO.ACK_BY + 1).setValue(sheetSafe_(emp.email));
    if (reply) sheet.getRange(found.rowIdx, CO.REP_RESPONSE + 1).setNumberFormat('@').setValue(sheetText_(reply));   // HR-1: a '@' column
    writeAuditLog_(emp, 'CoachingAck', fmtDate_(now), '', false, 0,
      'coachId=' + found.item.coachId + '; ackAt=' + ts);
    notifyAfter = function () { notifyManagerOfCoachingAck_(found.item, emp, !!reply); };   // M-7: post-lock
    pendingTasksBust_(emp.id);                                   // F4
    return { success: true, acknowledgedAt: ts };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Manager-gated (INV-02), read-only, TEAM-SCOPED (coachCanManagerSee_).
 *  Returns the coaching items the manager may see + summary counts (open /
 *  acknowledged / overdue-unacked / praise). PR 4: praise is EXCLUDED from
 *  `counts.open` and from overdue (K3 — it needs no acknowledgement); ages
 *  are BUSINESS days (K9); `voided[]` (team-scoped, newest first, capped) so
 *  the void reason is finally visible somewhere other than the sheet (K6). */
function getCoachingDashboard() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
    const last = sheet.getLastRow();
    const reminderDays = CONFIG.COACHING_UNACK_REMINDER_DAYS || 7;
    const biz = coachBizOpts_();
    // Batch F: the caller's 1-on-1 board. A failed read is NAMED, never an
    // empty team (g53) — the coaching feed still renders beside it.
    let oneOnOne;
    try { oneOnOne = coachOneOnOneFor_(callerEmp, biz.todayIso); }
    catch (e) { oneOnOne = { error: 'Could not read the 1-on-1 log: ' + ((e && e.message) || e) }; }
    if (last < 2) {
      // The empty shape carries every field the populated one does (INV-185 —
      // the visual fixture's empty twin mirrors THIS, not a narrower payload).
      return { items: [], voided: [], voidedTotal: 0, counts: { open: 0, acknowledged: 0, overdueUnacked: 0, praise: 0 },
        reminderDays: reminderDays, businessDayMinutes: biz.dayMinutes, todayIso: biz.todayIso,
        analytics: coachAnalytics_([], Date.now(), reminderDays, biz), oneOnOne: oneOnOne };
    }
    const ssTz = getHrDocsSS_().getSpreadsheetTimeZone();
    const rows = sheet.getRange(2, 1, last - 1, COACH_HEADERS.length).getValues();
    const nowMs = Date.now();
    const keepDays = coachAudioKeepDays_();
    const items = [];
    const voided = [];
    const counts = { open: 0, acknowledged: 0, overdueUnacked: 0, praise: 0 };
    for (let i = 0; i < rows.length; i++) {
      const c = coachRowToObj_(rows[i], ssTz);
      if (!c.coachId) continue;
      if (!coachCanManagerSee_(callerEmp, c)) continue;
      c.audio = coachAudioView_(c, keepDays, nowMs);
      if (c.status === 'void') { voided.push(c); continue; }
      // F(H-1): CreatedAt is stamped in SPACE form ('yyyy-MM-dd HH:mm:ss');
      // parseTimestampMs_ expects the 'T' form and returned null for every row,
      // so overdueUnacked was permanently false. coachParseTs_ accepts both.
      const createdMs = coachParseTs_(c.createdAt);
      c.ageDays = coachAgeDays_(isNaN(createdMs) ? 0 : createdMs, nowMs, biz);
      c.overdueUnacked = (c.status === 'open' && c.severity !== 'praise' && c.ageDays != null && c.ageDays >= reminderDays);
      c.followUpDue = !!(c.status === 'open' && c.followUpAt && c.followUpAt < biz.todayIso);
      c.nudgedToday = !!(c.nudgedAt && coachStampDayMgr_(c.nudgedAt) === biz.todayIso);
      if (c.status === 'open' && c.severity !== 'praise') counts.open++;
      if (c.status === 'acknowledged') counts.acknowledged++;
      if (c.severity === 'praise') counts.praise++;
      if (c.overdueUnacked) counts.overdueUnacked++;
      items.push(c);
    }
    items.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    coachMarkBadges_(items);
    voided.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    return { items: items, voided: voided.slice(0, COACH_VOIDED_CAP), voidedTotal: voided.length,
      counts: counts, reminderDays: reminderDays, businessDayMinutes: biz.dayMinutes, todayIso: biz.todayIso,
      analytics: coachAnalytics_(items, nowMs, reminderDays, biz), oneOnOne: oneOnOne };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated (INV-02), locked (INV-01). Soft-voids a coaching item (a
 *  mistaken/duplicate entry) — never deletes. Audit CoachingVoid. K8: voiding
 *  a CRITICAL item sends a short retraction to the same recipient (post-lock)
 *  — an unretracted "critical" notice in a rep's inbox is worse than none. */
function voidCoaching(coachId, reason) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    const found = findCoachingRow_(coachId);
    if (!found) return { success: false, error: 'Coaching item not found.' };
    if (!coachCanManagerSee_(callerEmp, found.item)) return { success: false, error: 'Coaching item not found.' };
    // F45 (cycle 25): idempotent, like voidDoc — a second void (a double
    // click, a second manager, a stale drawer) rewrote the VoidReason on a
    // keep-forever HR row and wrote a second audit row.
    if (found.item.status === 'void') return { success: true, alreadyVoid: true };
    // 28post Batch 9: the badge this praise gave goes with it — taken back FIRST,
    // so a tab that cannot be read refuses the void rather than leaving the team
    // looking at a badge whose praise is gone.
    const badgeTaken = found.item.severity === 'praise' && awardReviewWithdrawLocked_(found.item.coachId, callerEmp.email);
    const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
    sheet.getRange(found.rowIdx, CO.VOIDED_MS + 1).setValue(sheetSafe_(Date.now()));   // 28post Batch D: its recording is timed from here
    sheet.getRange(found.rowIdx, CO.STATUS + 1).setValue(sheetSafe_('void'));
    // F(cycle-8 M-6): the reason (free text plausibly naming a patient/TRX —
    // "logged against wrong patient, TRX 4482…") persists in the team-scoped
    // HR store's VoidReason column, NEVER in the shared PHI-free AuditLog
    // (INV-134/INV-32 — the row previously carried `reason=` and surfaced in
    // the compliance panel + admin sheet viewer). Mirrors voidDoc.
    if (reason) sheet.getRange(found.rowIdx, CO.VOID_REASON + 1).setNumberFormat('@').setValue(sheetText_(String(reason).slice(0, 500)));   // HR-1: a '@' column
    writeAuditLog_(callerEmp, 'CoachingVoid', '', '', false, 0,
      'coachId=' + found.item.coachId, callerEmp.email);
    pendingTasksBust_(found.item.empId);   // T10 (cycle 22): nothing left to acknowledge
    // (FX7, cycle 26: this also read `&& found.item.status !== 'void'` — always
    // true since F45's early return above, so it guarded nothing.)
    if (found.item.severity === 'critical') {
      const item = found.item;
      notifyAfter = function () { notifyRepOfCoachingRetraction_(item, callerEmp); };   // M-7: post-lock
    }
    return badgeTaken ? { success: true, badgeTaken: true } : { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** K10 — manager-gated (INV-02), TEAM-SCOPED, locked (INV-01). Sets or clears
 *  the item's FollowUpAt (a calendar DATE — "Revisit on"). Audit
 *  CoachingFollowUp, id-only (the date is HR-record detail). */
function setCoachingFollowUp(coachId, dateOrNull) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const iso = coachIsoDateOrBlank_(dateOrNull);
    if (dateOrNull && !iso) return { success: false, error: 'Pick a date (yyyy-MM-dd) or clear it.' };
    const found = findCoachingRow_(coachId);
    if (!found || !coachCanManagerSee_(callerEmp, found.item)) return { success: false, error: 'Coaching item not found.' };
    if (found.item.status === 'void') return { success: false, error: 'This item is no longer active.' };
    const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
    sheet.getRange(found.rowIdx, CO.FOLLOW_UP_AT + 1).setValue(sheetSafe_(iso));
    writeAuditLog_(callerEmp, 'CoachingFollowUp', '', '', false, 0,
      'coachId=' + found.item.coachId + '; set=' + (iso ? 'yes' : 'cleared'), callerEmp.email);
    return { success: true, followUpAt: iso };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** K11 — manager-gated (INV-02), TEAM-SCOPED, locked (INV-01). Re-sends the
 *  reminder for an UNACKNOWLEDGED item, at most once per item per manager-tz
 *  day (the NudgedAt stamp is the rate limit). Mail post-lock (M-7), audit
 *  CoachingNudge id-only. */
/** The MANAGER-tz calendar day of a coaching stamp. Stamps are written by
 *  fmtDate_/fmtTime_ in CONFIG.TIMEZONE (Asia/Kolkata) while "today" for the
 *  once-per-day nudge rule is the manager's day (America/Chicago) — the two
 *  frames disagree from 13:30 CDT onward, so a raw `substring(0, 10)` compare
 *  let a manager nudge twice every afternoon and then blocked the next
 *  morning against yesterday's stamp (caught by the post-deploy runAllTests,
 *  2026-09-02). Returns '' for an unparseable stamp — never a day that
 *  happens to match. */
function coachStampDayMgr_(ts) {
  try {
    const d = Utilities.parseDate(String(ts || '').trim(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    return Utilities.formatDate(d, CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
  } catch (_) { return ''; }
}
function nudgeCoaching(coachId) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  let result = null;
  try {
    const found = findCoachingRow_(coachId);
    if (!found || !coachCanManagerSee_(callerEmp, found.item)) return { success: false, error: 'Coaching item not found.' };
    if (found.item.status !== 'open') return { success: false, error: 'Only an open (unacknowledged) item can be nudged.' };
    if (found.item.severity === 'praise') return { success: false, error: 'Praise needs no acknowledgement.' };
    const todayIso = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
    if (found.item.nudgedAt && coachStampDayMgr_(found.item.nudgedAt) === todayIso) {
      return { success: false, error: 'Already nudged today — once per day per item.' };
    }
    const target = lookupEmployeeById_(found.item.empId);
    if (!target || !target.email) return { success: false, error: 'The employee has no login email on the roster.' };
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
    sheet.getRange(found.rowIdx, CO.NUDGED_AT + 1).setValue(sheetSafe_(ts));
    writeAuditLog_(callerEmp, 'CoachingNudge', fmtDate_(now), '', false, 0,
      'coachId=' + found.item.coachId, callerEmp.email);
    result = { success: true, nudgedAt: ts, mailed: false };
    const item = found.item;
    notifyAfter = function () { result.mailed = notifyRepOfCoachingNudge_(target, item, callerEmp); };   // M-7: post-lock
    return result;
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** All open, non-praise coaching items past the reminder window (BUSINESS
 *  days, K9) or past their FollowUpAt (K10), as [{ item, empName }] for
 *  per-manager scoping in the digest. Returns [] (never throws) when the HR
 *  store is unavailable. */
function coachUnackedAll_(nowMs) {
  try {
    const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return [];
    const ssTz = getHrDocsSS_().getSpreadsheetTimeZone();
    const rows = sheet.getRange(2, 1, last - 1, COACH_HEADERS.length).getValues();
    const items = [];
    for (let i = 0; i < rows.length; i++) {
      const c = coachRowToObj_(rows[i], ssTz);
      if (!c.coachId) continue;
      // F(H-1): coachParseTs_ (both stamp forms), NOT parseTimestampMs_ ('T'-only
      // — it nulled every space-form stamp and the digest nudge never fired).
      c.createdAtMs = coachParseTs_(c.createdAt);
      items.push(c);
    }
    return coachUnackedOverdue_(items, nowMs, CONFIG.COACHING_UNACK_REMINDER_DAYS || 7, coachBizOpts_())
      .map(function (c) { return { item: c, empName: c.empName }; });
  } catch (e) {
    // HR-3 (cycle 23): an unreachable store is not "nothing un-acknowledged".
    Logger.log('coachUnackedAll_: HR docs store unavailable: ' + e.message);
    return hrSweepFailed_('un-acknowledged coaching', e);
  }
}

// ── Batch F (operator 2026-11-02 — "Last 1-on-1 date, reminders for managers,
// adjustable cadence; optional screenshot for logged issues"). A manager logs
// each 1-on-1 (the OneOnOnes tab); their cadence (CoachingSettings, default
// CONFIG.COACHING_ONE_ON_ONE_DAYS) decides when the next is due; a rep past
// due is a Needs-you item and a brief / digest line for THEIR roster manager.
// A rep with no 1-on-1 on record is due — "never" is not "not yet".

/** PURE (Node-pinned) — a yyyy-MM-dd date `n` calendar days on ('' for a bad date). */
function coachIsoAddDays_(iso, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + (Math.floor(Number(n)) || 0))).toISOString().substring(0, 10);
}
/** PURE (Node-pinned) — whole calendar days from `a` to `b` (yyyy-MM-dd); null for a bad date. */
function coachIsoDaysBetween_(a, b) {
  const p = function (s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
  const d = (p(b) - p(a)) / 86400000;
  return isFinite(d) ? Math.round(d) : null;
}
/** PURE (Node-pinned) — a cadence a manager typed: a whole number of days,
 *  0 (no reminders) .. COACH_CADENCE_MAX; null for anything else. */
function coachNormCadence_(v) {
  if (v === '' || v == null || typeof v === 'boolean') return null;
  const n = Number(v);
  if (!isFinite(n) || n !== Math.floor(n) || n < 0 || n > COACH_CADENCE_MAX) return null;
  return n;
}
/** PURE (Node-pinned) — validate a 1-on-1 to log: a real date, not after
 *  `todayIso` (the manager's day) and not more than COACH_MEET_BACK_DAYS
 *  before it; an optional note, trimmed and capped. */
function coachOneOnOneValidate_(empId, dateIso, note, todayIso) {
  const id = String(empId || '').trim();
  if (!id) return { ok: false, error: 'Pick an employee.' };
  const d = coachIsoDateOrBlank_(dateIso);
  if (!d || coachIsoAddDays_(d, 0) !== d) return { ok: false, error: 'Pick the date the 1-on-1 was held.' };
  if (d > todayIso) return { ok: false, error: 'A 1-on-1 cannot be logged for a date that has not come yet.' };
  if (coachIsoDaysBetween_(d, todayIso) > COACH_MEET_BACK_DAYS) return { ok: false, error: 'That date is more than a year ago.' };
  const n = String(note == null ? '' : note).trim();
  if (n.length > COACH_MEET_NOTE_MAX) return { ok: false, error: 'The note is too long (max ' + COACH_MEET_NOTE_MAX + ' chars).' };
  return { ok: true, empId: id, date: d, note: n };
}
/** PURE (Node-pinned) — each rep's 1-on-1 standing against a cadence.
 *  reps: [{empId, empName}] (the manager's team); logs: [{empId, meetDate,
 *  status}]. A VOIDED row never counts, and neither does a date after today
 *  (a hand-edited cell is not a 1-on-1 that happened). With a cadence of 0
 *  nobody is ever due. A rep with none on record IS due (last ''). Returns
 *  [{empId, empName, last, count, nextDue, due, daysOver}] — `daysOver` is
 *  the days past `nextDue` (0 on the day it falls due), null when there is
 *  no last 1-on-1 to count from. */
function coachOneOnOneStanding_(reps, logs, cadenceDays, todayIso) {
  const cad = coachNormCadence_(cadenceDays) || 0;
  const byRep = {};
  (logs || []).forEach(function (l) {
    if (!l || String(l.status || '').trim() === 'void') return;
    const d = coachIsoDateOrBlank_(l.meetDate);
    if (!d || d > todayIso) return;
    const r = byRep[l.empId] || (byRep[l.empId] = { last: '', count: 0 });
    r.count++;
    if (d > r.last) r.last = d;
  });
  return (reps || []).map(function (rep) {
    const h = byRep[rep.empId] || { last: '', count: 0 };
    const nextDue = cad && h.last ? coachIsoAddDays_(h.last, cad) : '';
    const due = !!cad && (!h.last || nextDue <= todayIso);
    return { empId: rep.empId, empName: rep.empName, last: h.last, count: h.count, nextDue: nextDue, due: due,
      daysOver: due && h.last ? coachIsoDaysBetween_(nextDue, todayIso) : null };
  });
}
/** PURE (Node-pinned) — a manager's team for 1-on-1s: every roster row whose
 *  ManagerEmail (column M) is `mgrEmail`, counted as a person by the ONE
 *  inclusion predicate (g03), the manager themself left out. Sorted by name. */
function coachTeamReps_(mgrEmail, roster) {
  const me = String(mgrEmail || '').toLowerCase().trim();
  const out = [];
  if (!me) return out;
  for (let i = 1; i < (roster || []).length; i++) {
    const row = roster[i];
    const email = String(empRosterEmail_(row) || '').toLowerCase().trim();
    if (!email || email === me) continue;
    if (String(row[EMP.MANAGER_EMAIL] || '').toLowerCase().trim() !== me) continue;
    const id = String(row[EMP.ID] || '').trim();
    if (id) out.push({ empId: id, empName: String(row[EMP.NAME] || '').trim() || id });
  }
  return out.sort(function (a, b) { return a.empName.localeCompare(b.empName); });
}
/** Every 1-on-1 on file (voided rows included — the readers decide). A
 *  missing tab is none logged yet. MeetDate is a plain-text cell; a
 *  hand-typed date Sheets coerced reads back in the store's own zone. */
function coachOneOnOneLogs_() {
  const ss = getHrDocsSS_();
  const sheet = ss.getSheetByName(COACH_MEET_TAB);
  const last = sheet ? sheet.getLastRow() : 0;
  if (last < 2) return [];
  const tz = ss.getSpreadsheetTimeZone();
  return sheet.getRange(2, 1, last - 1, COACH_MEET_HEADERS.length).getValues().map(function (r, i) {
    return { rowIdx: i + 2, id: String(r[CMT.ID] || '').trim(), empId: String(r[CMT.EMP_ID] || '').trim(),
      meetDate: trainCellDate_(r[CMT.MEET_DATE], tz), loggedBy: String(r[CMT.LOGGED_BY] || '').toLowerCase().trim(),
      note: String(r[CMT.NOTE] || ''), status: String(r[CMT.STATUS] || '').trim() || 'ok' };
  }).filter(function (l) { return l.id && l.empId; });
}
/** The cadence settings on file: {managerEmail: {days, rowIdx}}. A missing
 *  tab, or a cell that is not a cadence, is the default. */
function coachSettingsRead_() {
  const sheet = getHrDocsSS_().getSheetByName(COACH_SETTINGS_TAB);
  const out = {};
  const last = sheet ? sheet.getLastRow() : 0;
  if (last < 2) return out;
  sheet.getRange(2, 1, last - 1, 2).getValues().forEach(function (r, i) {
    const e = String(r[0] || '').toLowerCase().trim();
    const d = coachNormCadence_(r[1]);
    if (e && d != null) out[e] = { days: d, rowIdx: i + 2 };
  });
  return out;
}
function coachCadenceOf_(settings, email) {
  const s = (settings || {})[String(email || '').toLowerCase().trim()];
  return s ? s.days : (CONFIG.COACHING_ONE_ON_ONE_DAYS || 14);
}
/** One manager's 1-on-1 board: their cadence, each team rep's standing, and
 *  the latest COACH_MEET_HISTORY 1-on-1s per rep (date, who logged it, the
 *  note — HR content, for the rep's own manager only). Throws on a store it
 *  cannot read; the dashboard ships that as `oneOnOne.error`. */
function coachOneOnOneFor_(callerEmp, todayIso) {
  const roster = getEmployeeRosterRows_();
  const email = String(callerEmp.email || '').toLowerCase().trim();
  const reps = coachTeamReps_(email, roster);
  const settings = coachSettingsRead_();
  const cadence = coachCadenceOf_(settings, email);
  const logs = coachOneOnOneLogs_();
  const names = {};
  for (let i = 1; i < roster.length; i++) {
    const e = String(empRosterEmail_(roster[i]) || '').toLowerCase().trim();
    if (e) names[e] = String(roster[i][EMP.NAME] || '').trim();
  }
  const mine = {};
  reps.forEach(function (r) { mine[r.empId] = true; });
  const history = {};
  logs.forEach(function (l) {
    if (!mine[l.empId] || l.status === 'void' || !l.meetDate) return;
    (history[l.empId] = history[l.empId] || []).push({ id: l.id, date: l.meetDate,
      byName: names[l.loggedBy] || l.loggedBy.split('@')[0], note: l.note, mine: l.loggedBy === email });
  });
  Object.keys(history).forEach(function (k) {
    history[k] = history[k].sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); }).slice(0, COACH_MEET_HISTORY);
  });
  return { cadenceDays: cadence, cadenceSet: !!settings[email], defaultDays: CONFIG.COACHING_ONE_ON_ONE_DAYS || 14,
    maxDays: COACH_CADENCE_MAX, todayIso: todayIso,
    reps: coachOneOnOneStanding_(reps, logs, cadence, todayIso), history: history };
}
/** Every manager's DUE reps, for the brief, the standalone digest and
 *  Needs-you: {managerEmail: [standing row]} — one roster, log and settings
 *  read for the whole team. An unset HR store is {} (nothing to remind of);
 *  a set one that cannot be read throws by name (HR-3: "could not look" is
 *  not "nobody due"). */
function coachOneOnOnesDueByManager_(todayIso) {
  try {
    const roster = getEmployeeRosterRows_();
    const settings = coachSettingsRead_();
    const logs = coachOneOnOneLogs_();
    const mgrs = {};
    for (let i = 1; i < roster.length; i++) {
      const m = String(roster[i][EMP.MANAGER_EMAIL] || '').toLowerCase().trim();
      if (m) mgrs[m] = true;
    }
    const out = {};
    Object.keys(mgrs).forEach(function (m) {
      const due = coachOneOnOneStanding_(coachTeamReps_(m, roster), logs, coachCadenceOf_(settings, m), todayIso)
        .filter(function (s) { return s.due; });
      if (due.length) out[m] = coachOneOnOneDueSort_(due);
    });
    return out;
  } catch (e) {
    if (!hrDocsConfigured_()) return {};
    throw new Error('the Employee Docs store (HR_DOCS_SS_ID) could not be read for 1-on-1s: ' + ((e && e.message) || e));
  }
}
/** One manager's DUE reps (Needs-you), most urgent first: none on record,
 *  then the most days past due. Throws on a store it cannot read. */
function coachOneOnOnesDueFor_(mgrEmail, todayIso) {
  const me = String(mgrEmail || '').toLowerCase().trim();
  const roster = getEmployeeRosterRows_();
  return coachOneOnOneDueSort_(coachOneOnOneStanding_(coachTeamReps_(me, roster), coachOneOnOneLogs_(),
    coachCadenceOf_(coachSettingsRead_(), me), todayIso).filter(function (s) { return s.due; }));
}
/** PURE (Node-pinned) — a due list in the order every reader shows it: a rep
 *  with none on record first, then the most days past due, then by name. */
function coachOneOnOneDueSort_(due) {
  return (due || []).slice().sort(function (a, b) {
    const an = a.last ? 1 : 0, bn = b.last ? 1 : 0;
    if (an !== bn) return an - bn;
    if ((b.daysOver || 0) !== (a.daysOver || 0)) return (b.daysOver || 0) - (a.daysOver || 0);
    return String(a.empName).localeCompare(String(b.empName));
  });
}
/** PURE (Node-pinned) — the ONE Needs-you item a manager's due list becomes:
 *  a count, the first three names, and how many have none on record. Overdue
 *  only once someone is PAST their due date ("never" has no date to be past). */
function coachOneOnOneTask_(due) {
  const list = coachOneOnOneDueSort_(due);
  const never = list.filter(function (s) { return !s.last; }).length;
  const late = list.filter(function (s) { return s.last && s.daysOver > 0; }).length;
  const names = list.slice(0, 3).map(function (s) { return s.empName; }).join(', ') + (list.length > 3 ? ' +' + (list.length - 3) + ' more' : '');
  return { kind: 'oneOnOne', title: list.length + ' 1-on-1' + (list.length === 1 ? '' : 's') + ' due',
    detail: names + (never ? ' \u00b7 ' + never + ' with none on record' : ''),
    dueIso: '', overdue: late > 0, action: 'Open', route: { tool: 'develop', tab: 'coaching' } };
}
/** The one line a due list reads as — "never" for a rep with none on record. */
function coachOneOnOneDueText_(s) {
  return s.last ? 'last ' + s.last + ' · due ' + s.nextDue : 'none on record';
}
/** Manager-gated (INV-02), team-scoped (the rep's roster ManagerEmail is the
 *  caller), locked (INV-01). Logs a 1-on-1 held on `dateIso` with an optional
 *  note (a plain-text cell, HR store only). Audit CoachingOneOnOne carries
 *  ids only — the date and the note are HR-record detail. */
function logOneOnOne(empId, dateIso, note) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const todayIso = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const v = coachOneOnOneValidate_(empId, dateIso, note, todayIso);
  if (!v.ok) return { success: false, error: v.error };
  const target = lookupEmployeeById_(v.empId);
  const me = String(callerEmp.email || '').toLowerCase().trim();
  if (!target || !me || String(target.managerEmail || '').toLowerCase().trim() !== me) {
    return { success: false, error: 'Only the employee’s own manager (Employees column M) can log their 1-on-1.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const id = Utilities.getUuid();
    const now = new Date();
    const stamp = fmtDate_(now) + ' ' + fmtTime_(now);
    const row = [id, target.id, target.name, v.date, me, v.note, stamp, 'ok'];
    appendRowsTextSafe_(getOrCreateEmpDocSheet_(COACH_MEET_TAB, COACH_MEET_HEADERS), [row], COACH_MEET_TEXT_IDX);
    writeAuditLog_(callerEmp, 'CoachingOneOnOne', fmtDate_(now), '', false, 0, 'id=' + id + '; empId=' + target.id, callerEmp.email);
    pendingTasksBust_(callerEmp.id);   // the manager's Needs-you item may be gone now
    return { success: true, id: id, date: v.date };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated (INV-02), locked (INV-01). Voids a mistaken 1-on-1 — the row
 *  is kept, marked void, and no reader counts it. Who logged it, or the rep's
 *  roster manager, may void it; idempotent. Audit CoachingOneOnOneVoid, id-only. */
function voidOneOnOne(id) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const want = String(id || '').trim();
  if (!want) return { success: false, error: '1-on-1 not found.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const found = coachOneOnOneLogs_().filter(function (l) { return l.id === want; })[0];
    if (!found) return { success: false, error: '1-on-1 not found.' };
    const me = String(callerEmp.email || '').toLowerCase().trim();
    const target = lookupEmployeeById_(found.empId);
    const repMgr = target ? String(target.managerEmail || '').toLowerCase().trim() : '';
    if (!me || (found.loggedBy !== me && repMgr !== me)) return { success: false, error: '1-on-1 not found.' };
    if (found.status === 'void') return { success: true, alreadyVoid: true };
    const sheet = getHrDocsSS_().getSheetByName(COACH_MEET_TAB);
    // g164: the row is re-read under the lock and must still carry its id.
    if (String(sheet.getRange(found.rowIdx, CMT.ID + 1).getValue() || '').trim() !== want) return { success: false, error: 'The 1-on-1 log changed — reload and try again.' };
    sheet.getRange(found.rowIdx, CMT.STATUS + 1).setValue(sheetSafe_('void'));
    writeAuditLog_(callerEmp, 'CoachingOneOnOneVoid', '', '', false, 0, 'id=' + want + '; empId=' + found.empId, callerEmp.email);
    pendingTasksBust_(callerEmp.id);
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated (INV-02), locked (INV-01). Sets the CALLER's own 1-on-1
 *  cadence (whole days, 0 = no reminders, at most COACH_CADENCE_MAX) in the
 *  CoachingSettings tab — one row per manager, rewritten in place. */
function setOneOnOneCadence(days) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const d = coachNormCadence_(days);
  if (d == null) return { success: false, error: 'Pick a whole number of days from 0 (no reminders) to ' + COACH_CADENCE_MAX + '.' };
  const me = String(callerEmp.email || '').toLowerCase().trim();
  if (!me) return { success: false, error: 'Your roster row has no login email.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const now = new Date();
    const stamp = fmtDate_(now) + ' ' + fmtTime_(now);
    const sheet = getOrCreateEmpDocSheet_(COACH_SETTINGS_TAB, COACH_SETTINGS_HEADERS);
    const cur = coachSettingsRead_()[me];
    if (cur) {
      sheet.getRange(cur.rowIdx, 2).setValue(sheetSafe_(d));
      sheet.getRange(cur.rowIdx, 3).setNumberFormat('@').setValue(sheetText_(stamp));
    } else {
      const row = [me, d, stamp];
      appendRowsTextSafe_(sheet, [row], COACH_SETTINGS_TEXT_IDX);
    }
    writeAuditLog_(callerEmp, 'CoachingCadence', '', '', false, 0, 'days=' + d, callerEmp.email);
    pendingTasksBust_(callerEmp.id);
    return { success: true, cadenceDays: d };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}

// ── The optional screenshot on a coaching item (Batch F). Drive is disabled
// on this domain (DRV-1), so it is stored in the HR store's CoachingImages tab
// in the KbImages row shape — the browser fits it under KB_IMAGE_MAX_BYTES
// first — and read back only through getCoachingImage.
/** A pasted / chosen image as a CoachingImages item, or { error }. */
function coachImageItem_(dataUrl) {
  const raw = String(dataUrl || '');
  if (raw.length > KB_IMG_UPLOAD_MAX_CHARS) return { error: 'The screenshot is too large (max ' + (KB_IMAGE_MAX_BYTES / 1048576) + ' MB).' };
  const parsed = kbParseImageDataUrl_(raw);
  if (!parsed || KB_IMG_UPLOAD_TYPES.indexOf(parsed.contentType) < 0) return { error: 'The screenshot must be a PNG, JPEG, GIF or WebP image.' };
  const it = kbImageItem_(parsed.contentType, parsed.base64, 'coaching', kbSha256Hex_);
  if (it.error) return { error: 'The screenshot is ' + it.error + '.' };
  it.key = 'coachimg-' + it.sha.substring(0, 24);
  return it;
}
/** Under the CALLER's lock (createCoaching): store one screenshot. Append-only
 *  and keyed by content, so the same image twice is one row set; a tab whose
 *  header someone changed is refused by name (g142) — and so is the coaching
 *  item, which is never logged pointing at bytes nobody can find. */
function coachImageStoreCallerLocked_(it) {
  const ss = getHrDocsSS_();
  let sheet = ss.getSheetByName(COACH_IMAGES_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(COACH_IMAGES_TAB);
    sheet.appendRow(sheetSafeRow_(KB_MANUAL_IMAGES_HEADERS));
    sheet.setFrozenRows(1);
  }
  if (!kbImageTabHeaderOk_(sheet, KB_MANUAL_IMAGES_HEADERS)) {
    throw new Error('the ' + COACH_IMAGES_TAB + ' tab’s header row was changed — restore it to ' + KB_MANUAL_IMAGES_HEADERS.join(', ') + ' (nothing was logged)');
  }
  if (kbImageTabLedger_(sheet, KB_MANUAL_IMAGES_HEADERS, COACH_IMAGE_KEY_RE)[it.key]) return { reused: true };
  appendRowsSafe_(sheet, kbManualImagesRows_([it], fmtDate_(new Date()) + ' ' + fmtTime_(new Date())));
  return { reused: false };
}
/** Employee-callable, read-only. A coaching item's screenshot as a data URL,
 *  for exactly who may read the item: the rep it is about (while it is not
 *  void), or a manager coachCanManagerSee_ admits. Never cached (HR content).
 *  "Not stored" and "could not read" are different answers (g128). */
function getCoachingImage(coachId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const found = findCoachingRow_(coachId);
    const item = found && found.item;
    const mine = !!(item && item.empId === emp.id && item.status !== 'void');
    if (!item || !(mine || coachCanManagerSee_(emp, item))) return { error: 'Coaching item not found.' };
    if (!item.imageKey) return { error: 'This item has no screenshot.' };
    const r = kbImageTabServe_(getHrDocsSS_().getSheetByName(COACH_IMAGES_TAB), [item.imageKey], {
      headers: KB_MANUAL_IMAGES_HEADERS, keyRe: COACH_IMAGE_KEY_RE, batch: 1, types: KB_IMG_UPLOAD_TYPES,
      maxBytes: KB_IMAGE_MAX_BYTES, cachePrefix: '', headerChangedFails: true, noCache: true });
    if (r.images[item.imageKey]) return { success: true, dataUrl: r.images[item.imageKey] };
    if (r.failed.length) return { error: 'The screenshot could not be read' + (r.headerChanged ? ' — the ' + COACH_IMAGES_TAB + ' tab’s header row was changed.' : '.') };
    return { error: 'The screenshot is not stored.' };
  } catch (err) { return { error: err.message }; }
}

// ── The optional call recording on a coaching item (28post Batch D, operator
// 2026-12-30). The manager's browser sends the file in pieces BEFORE the item
// is logged (coachAudioBegin → coachAudioPart), so an item never names audio
// that is not whole; an upload no item ever named is removed after two days.
// The pieces are stored, read and deleted by the QA recordings' own functions
// (90_qa.js), in a separate ledger under a separate mailbox label.
function getOrCreateCoachAudioSheet_() { return getOrCreateEmpDocSheet_(COACH_AUDIO_TAB, QA_UPLOAD_PARTS_HEADERS); }
/** Is this an id coachAudioBegin minted? */
function coachAudioIsId_(id) { return COACH_AUDIO_KEY_RE.test(String(id == null ? '' : id)); }
/** PURE (Node-pinned) — an upload's size and id, checked: { fileId, name: '',
 *  size } or { error }. The file's own name is not asked for: it can carry the
 *  caller's number. With `needId` the id must be one minted here. */
function coachAudioMeta_(meta, needId) {
  const m = meta || {};
  const size = Number(m.size);
  if (!isFinite(size) || size <= 0 || size !== Math.floor(size)) return { error: 'The recording is empty.' };
  if (size > QA_AUDIO_MAX_BYTES) {
    return { error: 'This recording is ' + Math.round(size / 1048576) + ' MB — over the ' + Math.round(QA_AUDIO_MAX_BYTES / 1048576) + ' MB limit.' };
  }
  const id = String(m.fileId == null ? '' : m.fileId).trim();
  if ((needId || id) && !coachAudioIsId_(id)) return { error: 'This upload was not started here — choose the recording again.' };
  return { fileId: id, name: '', size: size };
}
/** Start (or pick up) a recording for a coaching item. Manager-gated,
 *  read-only. `meta.fileId`, when given, is the upload an earlier press of Log
 *  began: `have` lists the pieces already stored. */
function coachAudioBegin(meta) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
    const m = coachAudioMeta_(meta, false);
    if (m.error) return { success: false, error: m.error };
    const held = m.fileId ? qaUploadPartsOf_(getOrCreateCoachAudioSheet_(), m.fileId) : { parts: 0, have: {}, size: 0 };
    const again = held.parts > 0 && held.size === m.size;   // the same file, or the pieces belong to another one
    return { success: true, fileId: again ? m.fileId : COACH_AUDIO_ID_PREFIX + Utilities.getUuid().replace(/-/g, ''),
      parts: qaChunkRange_(m.size, 0, QA_AUDIO_CHUNK_BYTES).chunks, partBytes: QA_AUDIO_CHUNK_BYTES,
      have: again ? Object.keys(held.have).map(Number).sort(function (a, b) { return a - b; }) : [] };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Store ONE piece of a coaching recording. Manager-gated; the checks, the
 *  mailbox and the lock are audioPartPut_'s. */
function coachAudioPart(meta, partIndex, b64) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
  try {
    const m = coachAudioMeta_(meta, true);
    if (m.error) return { success: false, error: m.error };
    return audioPartPut_(emp, m, partIndex, b64, getOrCreateCoachAudioSheet_(), COACH_AUDIO_STORE);
  } catch (err) { return { success: false, error: err.message, fatal: !!(err && err.qaFatal) }; }
}
/** May an item name this upload? { key } when every piece is stored and the
 *  upload is recent (COACH_AUDIO_ATTACH_MS says why), else { error }. */
function coachAudioReady_(id, nowMs) {
  const key = String(id == null ? '' : id).trim();
  if (!coachAudioIsId_(key)) return { error: 'The recording was not sent — press Log again.' };
  const held = qaUploadPartsOf_(getOrCreateCoachAudioSheet_(), key);
  if (!held.parts) return { error: 'The recording was not sent — press Log again.' };
  const short = qaUploadNotWhole_(held, held.size, COACH_AUDIO_STORE);
  if (short) return { error: short };
  let newest = 0;
  Object.keys(held.have).forEach(function (i) { newest = Math.max(newest, held.have[i].addedMs || 0); });
  if (!(newest > nowMs - COACH_AUDIO_ATTACH_MS)) return { error: 'This recording was sent over a day ago and was never logged. Remove it, choose it again and press Log.' };
  return { key: key };
}
/** Does a coaching item already name this recording? */
function coachAudioNamed_(sheet, key) {
  const last = sheet.getLastRow();
  if (last < 2) return false;
  return sheet.getRange(2, CO.AUDIO_KEY + 1, last - 1, 1).getValues().some(function (r) { return String(r[0] || '').trim() === key; });
}
/** How many days a coaching recording is kept; 0 = for good. */
function coachAudioKeepDays_() { return audioKeepSetting_('COACH_AUDIO_KEEP_DAYS', CONFIG.COACH_AUDIO_KEEP_DAYS); }
/** PURE (Node-pinned) — when one item's recording is past its time. The ONE
 *  rule: the nightly clean-up removes by it and the cards say a date from it.
 *  null = kept (nobody has acknowledged it, or the setting is 0);
 *  { unreadable: true } = no readable date, so it is kept; else { endMs }.
 *  `keepDays` after the rep acknowledged it, or after it was logged for praise,
 *  which nobody acknowledges; a voided item's, COACH_AUDIO_VOID_DAYS after the
 *  void, or the setting when that is shorter. */
function coachAudioEnd_(item, keepDays) {
  if (!(keepDays > 0)) return null;
  let from = NaN, days = keepDays;
  if (item.status === 'void') { from = item.voidedMs > 0 ? item.voidedMs : NaN; days = Math.min(keepDays, COACH_AUDIO_VOID_DAYS); }
  else if (item.severity === 'praise') from = coachParseTs_(item.createdAt);
  else if (item.status === 'acknowledged') from = coachParseTs_(item.acknowledgedAt);
  else return null;
  if (!(from > 0)) return { unreadable: true };
  return { endMs: from + days * 86400000 };
}
/** What a card says of its recording, or null when it never had one:
 *  { removed: day } once the clean-up took it; else { days (the setting, 0 =
 *  for good), waiting (nobody has acknowledged the item yet), day, daysLeft }. */
function coachAudioView_(item, keepDays, nowMs) {
  if (!item.audioKey) return null;
  if (item.audioRemovedMs > 0) {
    return { removed: Utilities.formatDate(new Date(item.audioRemovedMs), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd') };
  }
  const e = coachAudioEnd_(item, keepDays);
  const last = e && !e.unreadable ? audioLastDay_(e.endMs, nowMs) : null;
  return { days: keepDays, waiting: keepDays > 0 && !e, day: last ? last.day : '', daysLeft: last ? last.daysLeft : null };
}
/** Employee-callable, read-only. One piece of a coaching item's recording, for
 *  exactly who may read the item — the getCoachingImage rule, asked again on
 *  EVERY piece, so a void stops the rep's playback at the next one. Removed,
 *  damaged and "none on this item" are different answers (g128). */
function getCoachingAudioChunk(coachId, chunkIndex) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const found = findCoachingRow_(coachId);
    const item = found && found.item;
    const mine = !!(item && item.empId === emp.id && item.status !== 'void');
    if (!item || !(mine || coachCanManagerSee_(emp, item))) return { error: 'Coaching item not found.' };
    if (!item.audioKey) return { error: 'This item has no recording.' };
    if (item.audioRemovedMs > 0) {
      return { error: 'This recording was removed on ' + Utilities.formatDate(new Date(item.audioRemovedMs), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'MMM d, yyyy') +
        ' by the nightly clean-up. The coaching item itself is kept.', audioRemoved: true };
    }
    const sheet = getHrDocsSS_().getSheetByName(COACH_AUDIO_TAB);   // read-only — never provisions
    const held = sheet ? qaUploadPartsOf_(sheet, item.audioKey) : { parts: 0, have: {} };
    if (!held.parts) return { error: 'None of this recording is stored any more. The coaching item itself is kept.' };
    const idx = Number(chunkIndex);
    if (!isFinite(idx) || idx < 0 || idx !== Math.floor(idx) || idx >= held.parts) return { error: 'Invalid chunk.' };
    const got = qaUploadPieceRead_(held, idx, held.parts);
    if (got.error) return { error: got.error + 'Open it again; if it still does not play, the coaching item itself is kept.' };
    return { success: true, b64: Utilities.base64Encode(got.bytes), chunkIndex: idx, chunks: held.parts, size: held.bytes, mime: held.mime || 'audio/mpeg' };
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — what tonight's clean-up removes. `items` is EVERY
 *  coaching item (one missing from a partial read would look like an abandoned
 *  upload) and `partRows` the whole ledger. An item's recording goes by
 *  coachAudioEnd_; an upload no item names goes once its newest piece is
 *  `abandonDays` old. Returns { expire: [id], abandoned: [id], lost: [id], unreadable },
 *  oldest first. */
function coachAudioCleanupPlan_(items, partRows, nowMs, keepDays, abandonDays) {
  const newest = {};
  (partRows || []).forEach(function (r) {
    const id = String(r[QAU.FILE_ID] || '').trim();
    if (coachAudioIsId_(id)) newest[id] = Math.max(newest[id] || 0, Number(r[QAU.ADDED_MS]) || 0);
  });
  const named = {}, expire = [];
  let unreadable = 0;
  (items || []).forEach(function (it) {
    if (!it.audioKey || !Object.prototype.hasOwnProperty.call(newest, it.audioKey)) return;
    named[it.audioKey] = true;
    const e = coachAudioEnd_(it, keepDays);
    if (!e) return;
    if (e.unreadable) { unreadable++; return; }
    if (e.endMs < nowMs) expire.push({ id: it.audioKey, endMs: e.endMs });
  });
  expire.sort(function (a, b) { return a.endMs - b.endMs; });
  const cut = nowMs - (Number(abandonDays) || 0) * 86400000;
  const lost = audioLostIds_(partRows, named);   // FO-28-99: on an item once, and on none now
  return { expire: expire.map(function (e) { return e.id; }), unreadable: unreadable, lost: lost,
    abandoned: Object.keys(newest).filter(function (id) { return !named[id] && lost.indexOf(id) < 0 && newest[id] > 0 && newest[id] < cut; })
      .sort(function (a, b) { return newest[a] - newest[b]; }) };
}
/** The nightly clean-up of coaching recordings (rides the nightly purges, after
 *  QA's). Removes, for good, the mailbox messages of recordings past their time
 *  and of uploads no item ever named; the ITEM is never touched beyond its
 *  AudioRemovedMs stamp. Top-level trigger target, so gated (INV-44). A
 *  Coaching tab that is missing while recordings are stored is a store that
 *  could not be read, not a store with no items: it removes nothing and says
 *  so; and a recording an item once named is kept when none does (FO-28-99 —
 *  opening Coaching makes a new empty tab in place of a renamed one). Counts-only audit row on every run with an HR store — its heartbeat. */
function removeExpiredCoachingAudio() {
  assertManagerCaller_('removeExpiredCoachingAudio');
  return runAutomationJob_('CoachingAudioCleanup', function () {
    if (!hrDocsConfigured_()) {
      Logger.log('removeExpiredCoachingAudio: HR_DOCS_SS_ID not set — nothing stored, nothing to remove.');
      return { outcome: automationOutcome_('ok') };
    }
    const started = Date.now();
    const keepDays = coachAudioKeepDays_();
    const ss = getHrDocsSS_();
    const partSheet = ss.getSheetByName(COACH_AUDIO_TAB) ? getOrCreateCoachAudioSheet_() : null;   // never provisions; heals the header of one that is there
    let unreadable = 0, lost = 0;
    let r = { done: 0, abandoned: 0, messages: 0, failed: 0, left: 0, elsewhere: 0, elsewhereWhy: '' };
    if (partSheet && partSheet.getLastRow() >= 2) {
      if (!ss.getSheetByName(COACH_TAB)) throw new Error('the ' + COACH_TAB + ' tab is missing from the Employee Docs store, so no coaching recording was removed. If it was renamed, put its name back');
      const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);   // self-heals the header of a tab made before the audio columns
      const last = sheet.getLastRow(), ssTz = ss.getSpreadsheetTimeZone();
      const items = last >= 2 ? sheet.getRange(2, 1, last - 1, COACH_HEADERS.length).getValues().map(function (row) { return coachRowToObj_(row, ssTz); }) : [];
      const partRows = partSheet.getRange(2, 1, partSheet.getLastRow() - 1, QA_UPLOAD_PARTS_HEADERS.length).getValues();
      const plan = coachAudioCleanupPlan_(items, partRows, started, keepDays, QA_UPLOAD_ABANDON_DAYS);
      unreadable = plan.unreadable;
      lost = plan.lost.length;
      const named = {};
      items.forEach(function (it) { if (it.audioKey) named[it.audioKey] = true; });
      audioMarkListed_(partSheet, partRows, named);
      r = audioCleanupRun_({ partSheet: partSheet, partRows: partRows, label: COACH_AUDIO_LABEL,
        work: plan.expire.map(function (id) { return { fid: id, kind: 'expired' }; }).concat(plan.abandoned.map(function (id) { return { fid: id, kind: 'abandoned' }; })),
        maxMsgs: COACH_AUDIO_CLEAN_MAX_MSGS, maxMs: COACH_AUDIO_CLEAN_MAX_MS, started: started,
        inUse: function (id) { return coachAudioNamed_(sheet, id); },
        forget: function (w) {
          audioPartRowsForget_(partSheet, w.fid);
          if (w.kind !== 'abandoned') coachAudioStampRemoved_(sheet, w.fid, Date.now());
        } });
    }
    r.lost = lost;
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'CoachingAudioCleanup', '', '', false, 0,
      'keepDays=' + keepDays + '; recordings=' + r.done + '; abandonedUploads=' + r.abandoned + '; messages=' + r.messages + '; failed=' + r.failed + '; left=' + r.left +
      (unreadable ? '; noDate=' + unreadable : '') + (r.elsewhere ? '; otherMailbox=' + r.elsewhere : '') + (lost ? '; notListed=' + lost : ''));
    return { outcome: audioCleanupOutcome_(r, 'coaching', COACH_TAB, COACH_AUDIO_TAB) };
  });
}
/** Caller holds the lock: the item that names this recording says it is gone.
 *  The row is found again by the recording's id (rows move). */
function coachAudioStampRemoved_(sheet, key, nowMs) {
  const last = sheet.getLastRow();
  if (last < 2) return;
  const col = sheet.getRange(2, CO.AUDIO_KEY + 1, last - 1, 1).getValues();
  for (let i = 0; i < col.length; i++) {
    if (String(col[i][0] || '').trim() === key) sheet.getRange(i + 2, CO.AUDIO_REMOVED_MS + 1).setValue(sheetSafe_(nowMs));
  }
}

// ── K8 — the coaching mail family. EVERY builder here is NARRATIVE-FREE BY
// CONSTRUCTION: none of them receives whatHappened / whatShould / patientTRX /
// noteId as a parameter, so a future edit cannot leak them without changing a
// signature (the pure Node pin feeds the builders and asserts the output holds
// none of the four). An inbox is not behind authentication (INV-134).
/** One send path for every coaching mail — the test seam lives here. Returns
 *  true when the send went, false when it threw (best-effort, INV-14). */
function coachSendMail_(msg) {
  try {
    if (typeof _TEST_OVERRIDE_COACH_MAIL === 'function') { _TEST_OVERRIDE_COACH_MAIL(msg); return true; }
    appSendMail_(msg);
    return true;
  } catch (e) { console.warn('coaching mail failed: ' + e.message); return false; }
}
/** Pure (Node-pinned) — the CRITICAL notice body (doc §5). Takes only what
 *  the email may carry: who logged it, when, the follow-up date (row omitted
 *  when unset), and the CTA. */
function coachCriticalMailHtml_(mgrName, loggedAt, followUpAt, ctaUrl) {
  const P = CN_EMAIL_PALETTE;
  const rows = [
    ['Logged by', mgrName],
    ['Logged', loggedAt],
    ['Severity', COACH_SEV_LABELS.critical],
    ['Acknowledgement', 'Required — overdue after ' + (CONFIG.COACHING_UNACK_REMINDER_DAYS || 7) + ' business days'],
  ];
  if (followUpAt) rows.push(['1-on-1', 'Scheduled for ' + followUpAt]);
  const body =
    '<p style="margin:0 0 10px;">' + esc_(mgrName) + ' logged a <strong>critical</strong> coaching item for you. Please open Team Tools to read it and acknowledge it — you can reply in the same place.</p>' +
    brandedKvRows_(rows) +
    '<div style="margin:14px 0 0;padding:10px 12px;background:' + P.paper + ';border:1px solid ' + P.line + ';border-radius:8px;font-size:12px;color:' + P.muted + ';">' +
      'This notice contains no patient information and no narrative — the detail is only visible inside the app, behind your login.</div>' +
    '<p style="margin:12px 0 0;font-size:12px;color:' + P.muted + ';">Minor and moderate items are not emailed individually; they arrive in your weekly coaching recap.</p>';
  return buildBrandedEmailHtml_(mgrName + ' logged a critical coaching item for you', body,
    { tone: 'danger', subLabel: 'Training · Coaching', statusLabel: 'Needs your acknowledgement',
      ctaUrl: ctaUrl, ctaLabel: 'Open Coaching' });
}
/** Pure (Node-pinned) — the retraction sent when a critical item is voided. */
function coachRetractionMailHtml_(mgrName, loggedAt, ctaUrl) {
  return buildBrandedEmailHtml_('A critical coaching item was withdrawn',
    '<p style="margin:0 0 10px;">The critical coaching item ' + esc_(mgrName) + ' logged for you on ' + esc_(loggedAt) + ' has been voided. No action is needed on it.</p>' +
    brandedKvRows_([['Logged by', mgrName], ['Logged', loggedAt], ['Status', 'Withdrawn']]),
    { tone: 'info', subLabel: 'Training · Coaching', statusLabel: 'Withdrawn', ctaUrl: ctaUrl, ctaLabel: 'Open Coaching' });
}
/** Pure (Node-pinned) — the Nudge reminder (K11). */
function coachNudgeMailHtml_(mgrName, loggedAt, severity, ctaUrl) {
  return buildBrandedEmailHtml_('Reminder: coaching awaiting your acknowledgement',
    '<p style="margin:0 0 10px;">' + esc_(mgrName) + ' is asking you to read and acknowledge a coaching item logged on ' + esc_(loggedAt) + '.</p>' +
    brandedKvRows_([['Logged by', mgrName], ['Logged', loggedAt], ['Severity', COACH_SEV_LABELS[severity] || severity]]),
    { tone: 'warn', subLabel: 'Training · Coaching', statusLabel: 'Reminder', ctaUrl: ctaUrl, ctaLabel: 'Open Coaching' });
}
/** Best-effort (INV-14) — the CRITICAL notice to the rep, cc the logging
 *  manager (their record that it went). Returns true/false (mailed). Called
 *  ONLY for severity === 'critical' (K8). */
function notifyRepOfCoaching_(target, item, manager, loggedAt) {
  if (!target.email) return false;
  if (item.severity !== 'critical') return false;
  const htmlBody = coachCriticalMailHtml_(manager.name, loggedAt, item.followUpAt || '', safeWebAppUrl_('coaching'));
  const body = manager.name + ' logged a critical coaching item for you on ' + loggedAt + '. Please open Team Tools → Training & Employee Docs → Coaching to read and acknowledge it.' +
    (item.followUpAt ? ' A 1-on-1 is scheduled for ' + item.followUpAt + '.' : '') +
    '\n\nThis notice contains no patient information and no narrative. Minor and moderate items arrive in your weekly coaching recap.';
  return coachSendMail_({ to: target.email, cc: manager.email || '', subject: 'Action needed: coaching logged for you — please acknowledge', body: body, htmlBody: htmlBody });
}
/** Best-effort — the retraction when a critical item is voided (K8). */
function notifyRepOfCoachingRetraction_(item, manager) {
  const target = lookupEmployeeById_(item.empId);
  if (!target || !target.email) return false;
  const loggedAt = String(item.createdAt || '').substring(0, 16);
  return coachSendMail_({ to: target.email, cc: manager.email || '', subject: 'Withdrawn: the critical coaching item logged for you',
    body: 'The critical coaching item ' + manager.name + ' logged for you on ' + loggedAt + ' has been voided. No action is needed.',
    htmlBody: coachRetractionMailHtml_(manager.name, loggedAt, safeWebAppUrl_('coaching')) });
}
/** Best-effort — the Nudge reminder (K11). */
function notifyRepOfCoachingNudge_(target, item, manager) {
  const loggedAt = String(item.createdAt || '').substring(0, 16);
  return coachSendMail_({ to: target.email, subject: 'Reminder: coaching awaiting your acknowledgement',
    body: manager.name + ' is asking you to read and acknowledge the coaching item logged on ' + loggedAt + '. Open Team Tools → Training & Employee Docs → Coaching.',
    htmlBody: coachNudgeMailHtml_(manager.name, loggedAt, item.severity, safeWebAppUrl_('coaching')) });
}
/** Best-effort — tell the issuing manager their coaching was acknowledged
 *  (and whether the rep replied — the reply itself stays in the app). */
function notifyManagerOfCoachingAck_(item, rep, replied) {
  try {
    if (!item.createdBy) return;
    const route = hrNoticeTargets_(item.createdBy, rep && rep.managerEmail);   // F41 — the FORM-5 rule
    if (!route.to.length) return;
    const lead = route.rerouted ? hrDepartedIssuerLine_(item.createdBy, 'coaching item') : '';
    const sevLabel = COACH_SEV_LABELS[item.severity] || item.severity;
    const body = (lead ? lead + '\n\n' : '') + rep.name + ' acknowledged ' + (lead ? 'the' : 'your') + ' coaching (' + sevLabel + ').' + (replied ? ' They left a reply — open Coaching to read it.' : '');
    coachSendMail_({ to: route.to.join(','), subject: 'Acknowledged: coaching for ' + rep.name,
      body: body, htmlBody: buildBrandedEmailHtml_('Coaching acknowledged',
        (lead ? '<p style="margin:0 0 12px;">' + esc_(lead) + '</p>' : '') + brandedKvRows_([['Employee', rep.name], ['Type', sevLabel], ['Reply', replied ? 'Yes — in the app' : 'None']]),
        { tone: 'success', subLabel: 'Training · Coaching', ctaUrl: safeWebAppUrl_('coaching'), ctaLabel: 'Open Coaching' }) });
  } catch (e) { console.warn('notifyManagerOfCoachingAck_ failed: ' + e.message); }
}
/** PURE (Node-pinned) — cycle 26 F44: where this recap's window STARTS. The
 *  window was "now − 7×24 h", and the weekly trigger does not fire at the same
 *  second each week: an item logged just after last Friday's run and more than
 *  seven days before this one was in neither recap (and a non-critical item
 *  gets no other email); the opposite drift listed one twice. So the window
 *  starts where the PREVIOUS recap ended — its heartbeat stamp, less a short
 *  overlap, because that stamp is written when the run finishes and an item
 *  logged while it ran must not fall between the two. With no previous run on
 *  record, or one too recent or too old to be last week's (under a day, or
 *  more than four windows back), it is the plain window. → { cutoff, since }. */
function coachRecapCutoff_(nowMs, windowDays, prevRunMs, overlapMs) {
  const win = (windowDays || 7) * 86400000;
  const prev = Number(prevRunMs);
  if (isFinite(prev) && prev > 0 && nowMs - prev >= 86400000 && nowMs - prev <= 4 * win) {
    return { cutoff: prev - (overlapMs || 0), since: 'lastRecap' };
  }
  return { cutoff: nowMs - win, since: 'window' };
}
/** Cycle 28 F56 — the recaps that could not be sent are OWED. The window
 *  stamp is the team's, so a send that failed for one rep cannot hold it back
 *  (everyone else's items would come again next week); the failed rep's own
 *  window start is kept instead, in ONE small property `{empId: ms}`, and
 *  their next recap reaches back to it. Pure (Node-pinned): where a rep's
 *  window starts — the owed start when there is one and it is earlier. */
function coachRecapRepCutoff_(owed, empId, cutoff) {
  const o = owed ? Number(owed[empId]) : NaN;
  return (isFinite(o) && o > 0 && o < cutoff) ? o : cutoff;
}
/** Pure (Node-pinned) — the owed map after a run: a rep whose recap FAILED
 *  keeps the start that recap covered; a rep who was sent one, or had nothing
 *  to send, or has no roster address (offboarded — nothing can be sent), owes
 *  nothing. `results` is {empId: 'sent' | 'failed' | 'skipped'}. */
function coachRecapOwedNext_(owed, cutoff, results) {
  const next = {};
  Object.keys(results || {}).forEach(function (empId) {
    if (results[empId] === 'failed') next[empId] = coachRecapRepCutoff_(owed, empId, cutoff);
  });
  return next;
}
/** Pure (Node-pinned) — bucket the trailing-window NON-critical items by rep.
 *  Returns { empId: [items] }; critical items are excluded (they mailed at
 *  create), voided rows are excluded, older rows are excluded. `cutoffMs`
 *  (F44) is where the window starts; without it, windowDays before now. */
function coachRecapBuckets_(items, nowMs, windowDays, cutoffMs) {
  const cutoff = (cutoffMs != null && isFinite(cutoffMs)) ? cutoffMs : nowMs - (windowDays || 7) * 86400000;
  const by = {};
  (items || []).forEach(function (c) {
    if (!c || !c.coachId || c.status === 'void' || c.severity === 'critical') return;
    const ms = coachParseTs_(c.createdAt);
    if (isNaN(ms) || ms < cutoff) return;
    (by[c.empId] = by[c.empId] || []).push(c);
  });
  return by;
}
/** K8 (operator decision 1) — WEEKLY per-agent recap of the NON-critical
 *  coaching (minor / moderate / praise) logged for them in the trailing
 *  CONFIG.COACHING_RECAP_DAYS. Top-level trigger handler (Friday 8am
 *  manager-tz, beside the weekly CN digests), so it carries the MANAGER_EMAILS
 *  assertManagerCaller_ gate (INV-44). AGENT-facing, so it NEVER consults the
 *  manager-brief flag (INV-151: employee-facing mail always sends) and the
 *  manager receives nothing from it. One branded email per agent with ≥1
 *  item; an agent with nothing new gets nothing. NO narrative / TRX / noteId
 *  (INV-134). Heartbeat `coachingRecap`. */
function sendCoachingRecapDigest() {
  assertManagerCaller_('sendCoachingRecapDigest');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('CoachingRecapDigest', function () {
    // 26post R1: not on a company holiday (the trigger is Friday's). TWO stamps
    // since then: `coachingRecap` is the heartbeat — stamped on a skipped day
    // too, or a holiday Friday would read as a dead trigger for a week — and
    // `coachingRecapThrough` is where the last recap's WINDOW ended, stamped
    // only when recaps were built. Reading the window off the heartbeat would
    // have dropped the skipped week's coaching from every recap.
    const day = mailRunToday_();
    if (!day.send) {
      let before = {};
      try { before = JSON.parse(PropertiesService.getScriptProperties().getProperty(DIGEST_LAST_RUN_PROP)) || {}; } catch (eB) { before = {}; }
      if (!before.coachingRecapThrough && before.coachingRecap) stampDigestLastRun_('coachingRecapThrough', before.coachingRecap);   // carry the old window end forward, as it stood
      stampDigestLastRun_('coachingRecap', null, day.why);   // F17
      return mailSkippedOutcome_('sendCoachingRecapDigest', day);
    }
    const windowDays = CONFIG.COACHING_RECAP_DAYS || 7;
    const nowMs = Date.now();
    let items = [];
    try {
      const sheet = getOrCreateEmpDocSheet_(COACH_TAB, COACH_HEADERS);
      const last = sheet.getLastRow();
      if (last >= 2) {
        const ssTz = getHrDocsSS_().getSpreadsheetTimeZone();
        const rows = sheet.getRange(2, 1, last - 1, COACH_HEADERS.length).getValues();
        for (let i = 0; i < rows.length; i++) items.push(coachRowToObj_(rows[i], ssTz));
      }
    } catch (e) {
      Logger.log('sendCoachingRecapDigest: HR store unavailable — ' + e.message);
      stampDigestLastRun_('coachingRecap');   // the trigger ran
      // HR-3 (cycle 23): an UNSET store is a deployment without coaching; a set
      // one that throws means nobody got a recap, and that is a failure.
      // ST2 (cycle 25 E1): returned as the run's outcome.
      if (hrDocsConfigured_()) return { outcome: automationOutcome_('failed', 'the Employee Docs store (HR_DOCS_SS_ID) could not be read: ' + e.message) };
      return { outcome: automationOutcome_('ok') };
    }
    // F44: the window starts where the last recap ended (coachRecapCutoff_).
    let prevRunMs = NaN;
    try {
      const runs = JSON.parse(PropertiesService.getScriptProperties().getProperty(DIGEST_LAST_RUN_PROP)) || {};
      prevRunMs = coachParseTs_(runs.coachingRecapThrough || runs.coachingRecap);   // 26post R1: the window's own stamp; the heartbeat before it existed
    } catch (eRuns) { prevRunMs = NaN; }
    const from = coachRecapCutoff_(nowMs, windowDays, prevRunMs, (CONFIG.COACHING_RECAP_OVERLAP_MIN || 0) * 60000);
    const span = from.since === 'lastRecap' ? 'since your last recap' : 'in the last ' + windowDays + ' days';
    // Cycle 28 F56: a rep whose last recap failed reaches back to that recap's start.
    let owed = {};
    try { owed = JSON.parse(PropertiesService.getScriptProperties().getProperty('COACHING_RECAP_OWED')) || {}; } catch (eOwed) { owed = {}; }
    let earliest = from.cutoff;
    Object.keys(owed).forEach(function (k) { earliest = coachRecapRepCutoff_(owed, k, earliest); });
    const allBuckets = coachRecapBuckets_(items, nowMs, windowDays, earliest);
    const buckets = {};
    Object.keys(allBuckets).forEach(function (empId) {
      const repCut = coachRecapRepCutoff_(owed, empId, from.cutoff);
      const list = allBuckets[empId].filter(function (c) { const ms = coachParseTs_(c.createdAt); return !(ms < repCut); });
      if (list.length) buckets[empId] = list;
    });
    const results = {};
    const roster = getEmployeeRosterRows_();
    const byId = {}, nameByEmail = {};
    for (let r = 1; r < roster.length; r++) {
      const email = empRosterEmail_(roster[r]);
      if (!email) continue;
      byId[String(roster[r][EMP.ID]).trim()] = { email: email, name: String(roster[r][EMP.NAME] || '').trim() };
      nameByEmail[email.toLowerCase()] = String(roster[r][EMP.NAME] || '').trim();
    }
    let sent = 0, skipped = 0, failed = 0;
    Object.keys(buckets).forEach(function (empId) {
      const who = byId[empId];
      if (!who || !who.email) { skipped++; results[empId] = 'skipped'; return; }
      const repCut = coachRecapRepCutoff_(owed, empId, from.cutoff);
      const repSpan = repCut < from.cutoff ? 'in the last ' + Math.ceil((nowMs - repCut) / 86400000) + ' days' : span;   // F56: an owed recap says how far it reaches
      const list = buckets[empId].slice().sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
      const rowsHtml = list.map(function (c) {
        return [COACH_SEV_LABELS[c.severity] || c.severity,
          String(c.createdAt || '').substring(0, 10) + ' · by ' + (nameByEmail[c.createdBy] || c.createdBy) +
          (c.severity === 'praise' ? '' : (c.status === 'acknowledged' ? ' · acknowledged' : ' · not yet acknowledged')) +
          (c.followUpAt ? ' · revisit ' + c.followUpAt : '')];
      });
      const html = '<p style="margin:0 0 6px;">Hi ' + esc_(who.name || 'there') + ', here is the coaching logged for you ' + repSpan + '. Open the app to read each item' +
        (list.some(function (c) { return c.severity !== 'praise' && c.status !== 'acknowledged'; }) ? ' and acknowledge the ones still waiting on you' : '') + '.</p>' +
        brandedKvRows_(rowsHtml);
      const text = 'Coaching logged for you ' + repSpan + ':\n' +
        rowsHtml.map(function (r) { return '  ' + r[0] + ' — ' + r[1]; }).join('\n') +
        '\n\nOpen Team Tools → Training & Employee Docs → Coaching to read them.';
      // HR-3 / MAIL-3 (cycle 23): coachSendMail_ RETURNS false on a failed
      // send (it never throws), so counting every call as sent reported
      // undelivered recaps as delivered.
      let ok = false;
      try {
        ok = coachSendMail_({ to: who.email, subject: 'Your weekly coaching recap', body: text,
          htmlBody: buildBrandedEmailHtml_('Your weekly coaching recap', html,
            { tone: 'info', subLabel: 'Training · Coaching', statusLabel: 'Weekly recap', ctaUrl: safeWebAppUrl_('coaching'), ctaLabel: 'Open Coaching' }) });
      } catch (e) { console.warn('coaching recap to ' + who.email + ' failed: ' + e.message); }
      if (ok) sent++; else failed++;
      results[empId] = ok ? 'sent' : 'failed';
      // E1 follow-ups: coachSendMail_ returns false and logs its own reason, so
      // the row names the failure without the error text.
      logDigestDelivery_('coachingRecap', who.email, ok ? 'sent' : 'failed', list.length, ok ? '' : 'the recap email could not be sent');
    });
    stampDigestLastRun_('coachingRecap');
    stampDigestLastRun_('coachingRecapThrough');   // 26post R1: this recap's window ended here
    // Cycle 28 F56: what failed is owed to the next run; what was sent is not.
    const owedNext = coachRecapOwedNext_(owed, from.cutoff, results);
    if (JSON.stringify(owedNext) !== JSON.stringify(owed)) {
      try {
        const props = PropertiesService.getScriptProperties();
        if (Object.keys(owedNext).length) propSetBounded_('COACHING_RECAP_OWED', JSON.stringify(owedNext), { hint: 'one entry per rep whose recap failed — this cannot grow past the team' });
        else props.deleteProperty('COACHING_RECAP_OWED');
      } catch (eW) { Logger.log('sendCoachingRecapDigest: the owed recaps could not be recorded — ' + eW.message); }
    }
    Logger.log('sendCoachingRecapDigest: agents=' + Object.keys(buckets).length + ' sent=' + sent + ' failed=' + failed + ' noEmail=' + skipped);
    // ST2 (cycle 25 E1): partial while any recap went out, failed when none did.
    if (failed) return { outcome: automationOutcome_(sent ? 'partial' : 'failed', failed + ' of ' + (sent + failed) + ' coaching recap email(s) failed to send — each is tried again, with its items, next week') };
    return { outcome: automationOutcome_('ok') };
  });
}

// ── T2 extension: import a quiz from a Google Forms quiz ──────────────────
// Operator feedback (2026-06-15): managers have existing quizzes in Google
// Forms. READ-ONLY, review-before-save (the kbConvertDriveDoc pattern): this
// returns a quiz def for the editor; the manager reviews and the normal
// saveQuiz persists it. FormApp is the project's first Forms call — the
// deploy adds the Forms OAuth scope (one-time re-auth, like the Docs scope).
