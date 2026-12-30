// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 50_deptrequests.js
//  Department requests: the auto-logged tracker and its SLA reminders.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/**
 * THE one reader of the DeptRequests Status cell — trimmed + lowercased, with
 * the same 'open' default `getDeptRequests` already applied (a legacy row with
 * a blank Status is an OPEN request, not an unknown one).
 *
 * WHY A PREDICATE (cycle-18 F5 — the INV-183 shape, on a fifth column): four
 * readers each decided the comparison for themselves and did not agree. ONE
 * normalized (the cycle-16 F8 fix) while THREE compared the RAW cell against a
 * bare literal:
 *   • drFindOpenRequest_        — the re-send dedupe misses, so re-sending a
 *     note to the same dept opens a DUPLICATE request (INV-131 silently void)
 *   • markDeptRequestResolved_  — the already-resolved idempotence check
 *     misses, so a second click OVERWRITES ResolvedAt / ResolvedBy and re-audits
 *   • deptRequestsOverdueOpen_  — a resolved request nags in the daily SLA
 *     digest forever
 * A padded or mixed-case cell therefore made the four DISAGREE — the identical
 * shape column L had before `cnEnrolledSheetId_` (INV-167) and column A before
 * `empRosterEmail_` (INV-183), now on a fifth column. Only a hand edit produces
 * one (every writer stores a canonical literal), which is why this is a
 * correctness fix and not an incident.
 */
function drStatus_(row) {
  return String(row[DR.STATUS] || 'open').trim().toLowerCase();
}
// ── Inter-department request tracking (Part B) ──────────────────────────────
function getDeptRequestsSS_() {
  const id = String(PropertiesService.getScriptProperties().getProperty('DEPT_REQUESTS_SS_ID') || '').trim();
  if (id) {
    // A3 (cycle 22): a CONFIGURED store that will not open is an outage, not
    // a reason to use the payroll sheet. The bare catch used to fall through to
    // getAdpSS_() — reads came back empty from a tab that was never the store,
    // writes created a second DeptRequests tab there (patient TRX beside
    // payroll), and Storage Health probed the fallback and read "reachable".
    try { return SpreadsheetApp.openById(id); }
    catch (e) {
      throw new Error('DEPT_REQUESTS_SS_ID is set but the spreadsheet could not be opened (' + e.message +
        ') — check the id and that the deploying account can edit it. Nothing was read from or written to the ADP sheet instead.');
    }
  }
  // Back-compat fallback — ONLY while the property is unset. NOT PHI-free since operator testing note 6
  // (2026-09-10): the trailing PatientTrx column names a patient, so this
  // co-locates patient-identifying rows with the payroll sheet (F-11) —
  // Storage Health warns while DEPT_REQUESTS_SS_ID is unset; set it to the
  // Intake spreadsheet (the PHI store), the FORMS_SS_ID recommendation.
  return getAdpSS_();
}
function getOrCreateDeptRequestsSheet_() {
  const ss = getDeptRequestsSS_();
  let sh = ss.getSheetByName('DeptRequests');
  if (!sh) { sh = ss.insertSheet('DeptRequests'); sh.appendRow(sheetSafeRow_(DR_HEADERS)); }
  else if (sh.getLastColumn() < DR_HEADERS.length) {
    // The trailing ResolvedVia + PatientTrx columns (operator 2026-09-10) —
    // self-heal the header once (the INV-126/135 pattern); legacy rows read
    // the cells blank.
    sh.getRange(1, 1, 1, DR_HEADERS.length).setValues(sheetSafeRows_([DR_HEADERS]));
  }
  return sh;
}
/** THE one reader of the DeptRequests ResolvedVia cell (the drStatus_
 *  discipline — INV-183): trimmed + lowercased, and ONLY a known value comes
 *  back. A blank or unknown cell reads '' = "source not recorded". */
function drResolvedVia_(row) {
  const v = String(row[DR.RESOLVED_VIA] == null ? '' : row[DR.RESOLVED_VIA]).trim().toLowerCase();
  return DR_RESOLVED_VIA_VALUES.indexOf(v) >= 0 ? v : '';
}
/** PURE (Node-pinned; 28post Batch A) — was this request closed with nobody
 *  confirming it was done? */
function drClosedUnconfirmed_(row) { return drStatus_(row) === 'resolved' && drResolvedVia_(row) === 'expired'; }
function drNowTs_() { return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss"); }
/** Pure (Node-pinned) — parse a roster Departments cell (col N) into canonical
 *  dept names. Splits on `;`/`,`, matches each token case-insensitively against
 *  the known department keys (`validKeys`) and returns the CANONICAL key casing,
 *  deduped; UNKNOWN names are dropped (a typo can't route an inbox to nowhere).
 *  DeptRequests v2 membership (INV-138). */
function drParseDepartments_(raw, validKeys) {
  const lc = {};
  (validKeys || []).forEach(function (k) { lc[String(k).toLowerCase().trim()] = k; });
  const out = [], seen = {};
  String(raw || '').split(/[;,]/).forEach(function (tok) {
    const t = String(tok).toLowerCase().trim();
    if (!t || !lc[t] || seen[lc[t]]) return;
    seen[lc[t]] = true; out.push(lc[t]);
  });
  return out;
}
/** Pure (Node-pinned) — SLA status from elapsed minutes vs an SLA in hours
 *  (M6: BUSINESS hours — callers pass drSlaBizHours_(days)): `ontime` / `atrisk` (≥75% of SLA) / `overdue` (≥100%). A null
 *  age or non-positive SLA → null (no badge). DeptRequests v2 (INV-138). */
function drSlaStatus_(ageMin, slaHours) {
  if (ageMin == null || !(slaHours > 0)) return null;
  const frac = ageMin / (slaHours * 60);
  if (frac >= 1) return 'overdue';
  if (frac >= 0.75) return 'atrisk';
  return 'ontime';
}
/** M6 (cycle 22; operator 2026-09-25) — SLA targets are WORKING DAYS. The
 *  tracker has measured BUSINESS time since 2026-08-31, but the targets stayed
 *  "48 hours", which as business hours is ~5 working days — every deadline had
 *  quietly loosened about 2.5x. A working day is one span of the business
 *  window (businessHours_), so the band still compares business minutes. */
function drBusinessDayHours_() {
  const w = businessHours_();
  return Math.max(1, (w.endMin - w.startMin) / 60);
}
/** PURE — working days → the business hours drSlaStatus_ compares against. */
function drSlaBizHours_(days, dayHours) {
  const d = Number(days);
  return (d > 0) ? d * (Number(dayHours) > 0 ? Number(dayHours) : 9) : 0;
}
/** PURE — "2 working days" / "1 working day" / "0.5 working days". */
function drSlaDaysLabel_(days) {
  const d = Number(days);
  if (!(d > 0)) return '';
  return d + (d === 1 ? ' working day' : ' working days');
}
/** PURE (M6) — the stored DR_SLA_TARGETS blob → {map: {dept: days}, legacy}.
 *  The new shape carries `_unit: 'days'`. A blob WITHOUT it is the pre-M6 map
 *  of HOURS, set when the tracker counted wall-clock time — so each is read as
 *  the calendar intent it was set with (hours ÷ 24, to the nearest half day,
 *  never below half a day): 48 h stays "2 days", 24 h "1 day". `legacy` tells
 *  the Admin editor to ask for a review-and-save. A bad blob → {} (not legacy). */
function drSlaParseTargets_(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { map: out, legacy: false };
  const legacy = obj._unit !== 'days';
  let any = false;
  Object.keys(obj).forEach(function (k) {
    if (k === '_unit') return;
    const n = Number(obj[k]);
    if (!(n > 0)) return;
    any = true;
    out[k] = legacy ? Math.max(0.5, Math.round(n / 12) / 2) : n;
  });
  return { map: out, legacy: legacy && any };
}
/** Per-department SLA target map ({dept: WORKING DAYS}) from Script Property
 *  DR_SLA_TARGETS, sanitized on read (bad blob → {}); a legacy hours map is
 *  converted (drSlaParseTargets_). */
function getDeptRequestSlaConfig_() {
  return getDeptRequestSlaConfigFull_().map;
}
function getDeptRequestSlaConfigFull_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty('DR_SLA_TARGETS');
    if (!raw) return { map: {}, legacy: false };
    return drSlaParseTargets_(JSON.parse(raw));
  } catch (_) { return { map: {}, legacy: false }; }
}
/** SLA (WORKING DAYS) for a department — per-dept override (case-insensitive)
 *  from the config map, else CONFIG.CALL_NOTES.DR_SLA_DEFAULT_DAYS. Pass an
 *  already-read `map` to avoid a Script-Property read per row in a loop. */
function getDeptRequestSla_(dept, map) {
  const def = CONFIG.CALL_NOTES.DR_SLA_DEFAULT_DAYS || 2;
  const cfg = map || getDeptRequestSlaConfig_();
  const want = String(dept || '').toLowerCase().trim();
  for (const k in cfg) {
    if (String(k).toLowerCase().trim() === want) { const d = Number(cfg[k]); return (d > 0) ? d : def; }
  }
  return def;
}
/** F(cycle-8 M-5): a multi-department send stores the JOINED label
 *  ("Billing, Shipping" — emailFromCallNote's drDeptKey) in ToDept. Every
 *  per-dept consumer did an exact whole-string match, so such a request
 *  appeared in NO department's Incoming inbox, a receiving-dept member could
 *  not resolve it in-app, and the SLA lookup fell through to the default.
 *  Split the stored value into its component department names ('Other' is
 *  dropped — the untracked free-text pseudo-department); callers fall back to
 *  the raw string when nothing remains (legacy 'Other'-only rows). Pure —
 *  Node-pinned in test/client/run.js. */
function drSplitDepts_(toDept) {
  return String(toDept || '').split(',')
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return s && s.toLowerCase() !== 'other'; });
}
/** Strictest (minimum-days) SLA across a request's component departments —
 *  every listed department is expected to respond, so the tightest target
 *  governs a multi-dept request. Single-dept values behave exactly as before
 *  (the split is the identity); empty splits fall back to the raw lookup. */
function drSlaForToDept_(toDept, map) {
  const parts = drSplitDepts_(toDept);
  if (!parts.length) return getDeptRequestSla_(toDept, map);
  let min = null;
  parts.forEach(function (d) {
    const h = getDeptRequestSla_(d, map);
    if (min === null || h < min) min = h;
  });
  return min;
}
/** Minimize a recipient list to its unique domain(s) for the PHI-free
 *  DeptRequests ToEmail column. The "Other" department lets a rep enter a
 *  free-text (possibly external/customer) address, and the store can fall back
 *  to the ADP/payroll sheet, so we persist only the domain(s) — the same PII
 *  minimization as the ExternalEmailSent audit row. The column is write-only
 *  (never read back by any endpoint), so domain-only loses no functionality. */
function drRecipientDomains_(toList) {
  const seen = {}, out = [];
  String(toList || '').split(',').forEach(function (a) {
    const dom = intakeEmailDomain_(a.trim());
    if (dom && dom !== '(none)' && !seen[dom]) { seen[dom] = 1; out.push(dom); }
  });
  return out.join(', ') || '(none)';
}
/** Dedup lookup (A5): the ReqId of an existing OPEN DeptRequests row for this
 *  (noteId, deptLabel), else null — so a note re-send to the same dept REUSES
 *  the prior token instead of opening a second request. Bounded tail (the
 *  DR_MAX_SCAN philosophy): a request older than the window is treated as absent
 *  and a re-send legitimately reopens it. Newest-first so the most recent open
 *  row wins. Legacy rows (no NoteId) never match. Best-effort — the caller falls
 *  back to a fresh token on any throw. */
function drFindOpenRequest_(noteId, deptLabel) {
  if (!noteId) return null;
  const sh = getOrCreateDeptRequestsSheet_();
  const lastRow = sh.getLastRow();
  const firstData = Math.max(2, lastRow - DR_MAX_SCAN + 1);
  const numRows = lastRow - firstData + 1;
  if (numRows <= 0) return null;
  const rows = sh.getRange(firstData, 1, numRows, DR_HEADERS.length).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (drStatus_(r) === 'open' &&
        String(r[DR.NOTE_ID] || '') === String(noteId) &&
        String(r[DR.TO_DEPT] || '') === String(deptLabel)) {
      return String(r[DR.REQ_ID]);
    }
  }
  return null;
}
/** "Mark resolved" CTA appended to a tracked department email's SENT body
 *  (added AFTER the INV-41 hash check so the preview/hash contract is unchanged).
 *  esc_'s the URL — same email-escape discipline as the call-note builder. */
function drResolveCtaHtml_(resolveUrl, urgent) {
  const P = CN_EMAIL_PALETTE;
  return '<div style="margin:18px 0 4px;text-align:center;">' +
      '<a href="' + esc_(resolveUrl) + '" style="display:inline-block;background:' + P.accent + ';color:#ffffff;' +
      'text-decoration:none;font-weight:600;padding:10px 20px;border-radius:8px;font-size:13px;">&#10003; Mark this request resolved</a>' +
    '</div>' +
    '<p style="margin:6px 0 0;font-size:11px;color:' + P.muted + ';text-align:center;">' + (urgent
      ? 'Click once you’ve actioned this request. It is urgent, so you will be asked for a short comment on how it was resolved.'
      : 'Click once you’ve actioned this request (or reply to let the sender know).') + '</p>';
}

// sendDeptRequest (the legacy standalone dept-request composer endpoint) was
// retired (audit A6/F6): it had no caller anywhere — inter-department request
// tracking is now AUTOMATIC via emailFromCallNote (auto-logs the DeptRequests
// row + appends the resolve CTA). drResolveCtaHtml_ above is still used by that
// auto-log path.
/** PURE (Node-pinned; cycle 25 F55) — WHO clicked a department email's resolve
 *  link, as a ResolvedVia value. The link reaches more than the department: the
 *  sender's own copy (RES-1 → 'self'), the CC mailbox and every MAIL_BCC_ALL
 *  address, and anyone a copy is forwarded to. Only the department's click is a
 *  response time. The department's own staff are mostly NOT on this roster, so
 *  a clicker the app cannot place stays 'email'; a clicker it CAN place as not
 *  the department is 'copy' (untimed):
 *   - the sender → 'self';
 *   - an address the department map holds for a receiving department →
 *     'email' (`deptAddrs`, from drDeptAddrsFor_). F41 (cycle 26): this rule
 *     read the row's ToEmail cell, which stores only the recipient DOMAINS
 *     ("ums.com") — a full address can never equal one, so it never fired,
 *     and a department mailbox that is also on the roster (without that
 *     department in column N) or on the CC / BCC-all list was recorded as an
 *     untimed 'copy';
 *   - a roster member (`clickerDepts` is their department list; null = not on
 *     the roster) → 'email' when they belong to a receiving department, else
 *     'copy' — a manager or rep reading a copy is not the department;
 *   - an address in `copyAddrs` (the CC + BCC-all lists) → 'copy';
 *   - anyone else → 'email'. */
function drEmailClickVia_(clicker, row, copyAddrs, clickerDepts, deptAddrs) {
  const lc = function (x) { return String(x == null ? '' : x).trim().toLowerCase(); };
  const c = lc(clicker);
  if (!c || !row) return 'email';
  if (c === lc(row[DR.BY_EMAIL])) return 'self';
  if ((deptAddrs || []).map(lc).indexOf(c) >= 0) return 'email';
  if (Array.isArray(clickerDepts)) {
    const toLc = lc(row[DR.TO_DEPT]);
    const parts = {};
    drSplitDepts_(String(row[DR.TO_DEPT] || '')).forEach(function (d) { parts[lc(d)] = true; });
    return clickerDepts.some(function (d) { const k = lc(d); return k === toLc || parts[k]; }) ? 'email' : 'copy';
  }
  return (copyAddrs || []).map(lc).indexOf(c) >= 0 ? 'copy' : 'email';
}
/** PURE (Node-pinned) — F41 (cycle 26): the addresses the department map
 *  holds TODAY for the department(s) a request was sent to, lowercased. A
 *  multi-department send ("Billing, Shipping") gives every component's; a
 *  map value may itself be a list. [] with no map or no such department. */
function drDeptAddrsFor_(toDept, deptMap) {
  const lc = function (x) { return String(x == null ? '' : x).trim().toLowerCase(); };
  const want = {};
  want[lc(toDept)] = true;
  drSplitDepts_(String(toDept || '')).forEach(function (d) { want[lc(d)] = true; });
  const out = {};
  Object.keys(deptMap || {}).forEach(function (k) {
    if (!want[lc(k)]) return;
    String(deptMap[k] == null ? '' : deptMap[k]).split(/[,;\s]+/).forEach(function (a) { if (lc(a)) out[lc(a)] = true; });
  });
  return Object.keys(out);
}
/** Mark a request resolved (the receiver clicked the email link). Idempotent.
 *  `clickCtx` (F55, the email path only): `{ copyAddrs, clickerDepts, deptMap }`
 *  for drEmailClickVia_; without it only the sender rule applies. `comment`
 *  (28post Batch 2) is a drCommentInput_-cleaned string, '' for none. */
function markDeptRequestResolved_(token, byEmail, via, clickCtx, comment) {
  // `via` (operator 2026-09-10): 'email' from the department email's resolve
  // link, 'app' from the tracker's Mark-resolved button. The two paths share
  // this writer, and until the column existed the store could not tell them
  // apart — so every manual clear counted as a response time.
  let viaClean = DR_RESOLVED_VIA_VALUES.indexOf(String(via || '').trim().toLowerCase()) >= 0
    ? String(via).trim().toLowerCase() : '';
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return drResolveRowLocked_(getOrCreateDeptRequestsSheet_(), token, byEmail, viaClean, clickCtx, comment);
  } finally { lock.releaseLock(); }
}
/** The resolve write itself — the CALLER holds the ScriptLock. Split out of
 *  markDeptRequestResolved_ (F41, cycle 26) so answerDeptReplyLook can resolve
 *  and log its answer under ONE lock: it logged the answer, released, and then
 *  waited for the lock again to resolve — a timeout there left "resolved" on
 *  the review report for a request that was still open. */
function drResolveRowLocked_(sh, token, byEmail, viaClean, clickCtx, comment) {
  {
    // Q5 (Batch Q, 2026-09-11) — the bounded RequestId-column lookup the
    // detail read already used; this path read the WHOLE tab (every
    // PatientTrx cell included) on every resolve click and every email link.
    const hit = drFindRowByReqId_(sh, token);
    if (!hit) return { found: false };
    const row = hit.row, rowIndex = hit.rowIndex;
    // RES-1 (cycle 23): the email link reaches the SENDER too (their sent copy,
    // a BCC-all copy). Their click is not the department responding — it is
    // recorded as 'self', untimed, so it can never pass for a fast reply.
    // F55 (cycle 25): nor is a CC, BCC-all or other non-department copy's click
    // — 'copy', untimed (drEmailClickVia_).
    if (viaClean === 'email') {
      viaClean = drEmailClickVia_(byEmail, row, clickCtx ? clickCtx.copyAddrs : [], clickCtx ? clickCtx.clickerDepts : null,
        drDeptAddrsFor_(row[DR.TO_DEPT], clickCtx ? clickCtx.deptMap : null));
    }
    // 28post Batch A: one closed for its age is not ALREADY resolved — nobody
    // said it was done, so the late answer is recorded as the resolve it is.
    if (drStatus_(row) === 'resolved' && !drClosedUnconfirmed_(row)) {
      return { found: true, already: true, dept: row[DR.TO_DEPT],
               resolvedAt: formTokenIsoString_(row[DR.RESOLVED_AT]),   // L-5 — coercion-safe for the resolve page
               resolvedBy: String(row[DR.RESOLVED_BY] || '') };
    }
    // 28post Batch 3: an urgent request is resolved only WITH a comment saying
    // how — asked here, in the one single-request writer, so no path (the email
    // link, the app, a held reply's answer) can skip it. A refusal writes
    // nothing and the caller sends no reply. Its comment is saved FIRST: one
    // that cannot be kept leaves the request open rather than resolved without
    // the explanation.
    let urgentKept = false;
    if (drIsUrgent_(token)) {
      if (!drCommentSays_(comment)) return { found: true, already: false, refusal: DR_URGENT_COMMENT_MSG, needsComment: true };
      if (!drCommentSave_(token, comment, byEmail, viaClean)) {
        return { found: true, already: false, refusal: 'The comment could not be saved, so this urgent request was not marked resolved. Please try again.' };
      }
      urgentKept = true;
    }
    // Cycle 28 F23: the cells, the audit note and the answer are the SAME ones
    // the bulk resolve writes (drResolveCells_ / drResolveAuditNote_ /
    // drResolveInfo_). FO-28-96: and in the bulk's order — the block that holds
    // Status goes LAST, so a write that fails part-way leaves the request open.
    // One cell at a time put Status FIRST: a failure after it was a request that
    // read as resolved with no time and nobody's name on it.
    drRunWrites_([rowIndex], drResolveCells_(byEmail, viaClean, drNowTs_()), DR.STATUS).forEach(function (w) {
      sh.getRange(w.row, w.col, w.values.length, w.values[0].length).setValues(sheetSafeRows_(w.values));
    });
    drBumpCacheGen_();   // both resolve paths route here — the cached lists must not show it open
    pendingTasksBust_(row[DR.BY_ID]);   // F4 — and neither must the SENDER's Needs-you list
    try { writeAuditLog_({ id: row[DR.BY_ID], name: row[DR.BY_NAME] }, 'DeptRequestResolved',
      '', '', false, 0, drResolveAuditNote_(token, byEmail, viaClean), byEmail || ''); } catch (e) {}
    // DR1: what the system reply needs, read from the row it just resolved —
    // the caller sends it AFTER this lock is released (g34).
    const info = drResolveInfo_(row, viaClean);
    // 28post Batch 2: the comment is kept AFTER the resolve is written, so one
    // that cannot be saved never undoes the resolve — the answer says it was
    // not kept, and the reply still carries it.
    if (comment) { info.comment = comment; info.commentKept = urgentKept || drCommentSave_(token, comment, byEmail, viaClean); }
    return info;
  }
}
/** PURE (Node-pinned; Cycle 28 F23) — THE cells a resolve writes, as
 *  [[0-based column, value], …] in write order: the single resolve writes them
 *  to one row, the bulk resolve to runs of rows. Status is FIRST here and the
 *  bulk writer puts its span LAST, so a row never reads resolved before the
 *  rest of its cells are in. */
function drResolveCells_(byEmail, viaClean, ts) {
  return [[DR.STATUS, 'resolved'], [DR.RESOLVED_AT, ts], [DR.RESOLVED_BY, byEmail || 'unknown'], [DR.RESOLVED_VIA, viaClean]];
}
/** PURE — the DeptRequestResolved audit row's note (ids and who; no patient). */
function drResolveAuditNote_(token, byEmail, viaClean) {
  return 'reqId=' + token + '; by=' + (byEmail || 'unknown') + (viaClean ? '; via=' + viaClean : '');
}
/** PURE — what a resolve answers for the row it resolved (the reply's input). */
function drResolveInfo_(row, viaClean) {
  return { found: true, already: false, dept: row[DR.TO_DEPT], self: viaClean === 'self', copy: viaClean === 'copy',
           reqId: String(row[DR.REQ_ID]), via: viaClean, threadIds: String(row[DR.THREAD_ID] || ''),
           label: String(row[DR.LABEL] || ''), byId: String(row[DR.BY_ID] || ''), byName: String(row[DR.BY_NAME] || '') };
}
// ── 28post Batch 2 (operator 2026-12-22): a comment with the resolve ───────
// Optional (required for an urgent request, Batch 3), on the email link's
// confirm page, the in-app Mark resolved and a held reply's Resolved. It
// goes on the automatic reply and is kept in DR_COMMENTS_TAB; the request's
// Expand shows it, so it is still read when no reply went out (the toggle is
// off, or the request has no thread). A bulk resolve takes none: one comment
// on several requests would put one patient's words on another's email.
/** PURE (Node-pinned) — a typed comment as { comment } ('' for none), or
 *  { error } when it is too long: refused before anything is written, never
 *  cut short in silence. Line breaks are kept; other control characters go. */
function drCommentInput_(v) {
  const s = (typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (s.length > DR_COMMENT_MAX) return { error: 'The comment is ' + s.length + ' characters — the most is ' + DR_COMMENT_MAX + '. Nothing was recorded; shorten it and try again.' };
  return { comment: s };
}
/** PURE (Node-pinned) — 28post Batch 3: does a comment say anything? A dot or a
 *  dash is not an explanation; one letter or digit, in any script, is enough. */
function drCommentSays_(comment) {
  return /[A-Za-z0-9]|[^\x00-\x7F]/.test(String(comment == null ? '' : comment));
}
// ── 28post Batch 3 (operator 2026-12-22): an urgent request ────────────────
/** PURE (Node-pinned) — {requestId: true} for the requests marked urgent, from
 *  the DR_URGENT_TAB rows in append order: the last row for an id wins. */
function drUrgentFold_(rows) {
  const out = {};
  (rows || []).forEach(function (r) {
    const id = String((r && r[1]) == null ? '' : r[1]).trim();
    if (!id) return;
    if (r[2] === true || /^(yes|true|1)$/i.test(String(r[2] == null ? '' : r[2]).trim())) out[id] = true;
    else delete out[id];
  });
  return out;
}
/** The urgent requests, read-only: no tab yet is none. A failed read THROWS —
 *  "not urgent" would let one be resolved with no comment, and list it last. */
function drUrgentSet_() { return drSendMarks_().urgent; }
/** FO-28-91 (28post) — both things the tab says, from one read: `urgent`
 *  {id: true}, and `sentAgain` {id: ms}, each request's newest row's time. A
 *  re-send writes a row whether or not it changes the urgency (drUrgentMark_),
 *  so that is when the department was last asked — what the closing age counts
 *  from. The request's own age and SLA still count from the first send. */
function drSendMarks_() {
  const sh = getDeptRequestsSS_().getSheetByName(DR_URGENT_TAB);
  const last = sh ? sh.getLastRow() : 0;
  const rows = last < 2 ? [] : sh.getRange(2, 1, last - 1, 3).getValues();
  const sentAgain = {};
  rows.forEach(function (r) {
    const id = String(r[1] == null ? '' : r[1]).trim(), at = drCellMs_(r[0]);
    if (id && at > (sentAgain[id] || 0)) sentAgain[id] = at;
  });
  return { urgent: drUrgentFold_(rows), sentAgain: sentAgain };
}
function drIsUrgent_(reqId) { return !!drUrgentSet_()[String(reqId == null ? '' : reqId).trim()]; }
/** Record a sent request's urgency — the CALLER holds the ScriptLock. A row is
 *  written when it changes what the tab says, and for every re-send (`again`,
 *  FO-28-91): its time is when the department was last asked. */
function drUrgentMark_(reqId, urgent, byEmail, again) {
  if (!again && drIsUrgent_(reqId) === !!urgent) return;
  const ss = getDeptRequestsSS_();
  let sh = ss.getSheetByName(DR_URGENT_TAB);
  if (!sh) {
    sh = ss.insertSheet(DR_URGENT_TAB);
    sh.appendRow(sheetSafeRow_(DR_URGENT_HEADERS));
    sh.setFrozenRows(1);
  }
  appendRowsSafe_(sh, [[drNowTs_(), String(reqId), urgent ? 'yes' : 'no', byEmail || 'unknown']]);
}
/** PURE (Node-pinned) — a list's order with the OPEN urgent requests first; the
 *  given order holds within each group. */
function drUrgentFirst_(cmp) {
  const u = function (x) { return x && x.urgent && x.status !== 'resolved' ? 0 : 1; };
  return function (a, b) { return u(a) - u(b) || cmp(a, b); };
}
/** PURE (Node-pinned) — where each note's requests stand, for the managers'
 *  urgent digest: `byNote` = {noteId: {open, resolved, urgentDepts: [dept…]}}
 *  (urgentDepts: its OPEN urgent requests), and `urgentOpen` = those requests,
 *  each with what a line needs when its note cannot be read. */
function drNoteStates_(rows, urgentSet) {
  const byNote = {}, urgentOpen = [];
  (rows || []).forEach(function (r) {
    const id = String(r[DR.REQ_ID] || '').trim();
    if (!id) return;
    const noteId = String(r[DR.NOTE_ID] || '').trim();
    const open = drStatus_(r) !== 'resolved', dept = String(r[DR.TO_DEPT] || '').trim();
    if (!open && drClosedUnconfirmed_(r)) return;   // 28post Batch A: closed for its age is not an answer
    const st = noteId ? (byNote[noteId] || (byNote[noteId] = { open: 0, resolved: 0, urgentDepts: [] })) : null;
    if (st) st[open ? 'open' : 'resolved']++;
    if (!open || !(urgentSet || {})[id]) return;
    if (st && st.urgentDepts.indexOf(dept) < 0) st.urgentDepts.push(dept);
    urgentOpen.push({ requestId: id, noteId: noteId, byId: String(r[DR.BY_ID] || '').trim(), byName: String(r[DR.BY_NAME] || ''),
      dept: dept, label: String(r[DR.LABEL] || ''), patientTrx: String(r[DR.PATIENT_TRX] || '').slice(0, DR_PATIENT_TRX_MAX), createdMs: drCellMs_(r[DR.CREATED_AT]) });
  });
  return { byNote: byNote, urgentOpen: urgentOpen };
}
/** drNoteStates_ over the tab's newest DR_MAX_SCAN rows. Throws on a failed read. */
function drUrgentNoteStates_() {
  const sh = getOrCreateDeptRequestsSheet_();
  const last = sh.getLastRow();
  if (last < 2) return drNoteStates_([], {});
  const first = Math.max(2, last - DR_MAX_SCAN + 1);
  return drNoteStates_(sh.getRange(first, 1, last - first + 1, DR_HEADERS.length).getValues(), drUrgentSet_());
}
function getOrCreateDeptCommentsSheet_() {
  const ss = getDeptRequestsSS_();
  let sh = ss.getSheetByName(DR_COMMENTS_TAB);
  if (!sh) {
    sh = ss.insertSheet(DR_COMMENTS_TAB);
    sh.appendRow(sheetSafeRow_(DR_COMMENTS_HEADERS));
    sh.setFrozenRows(1);
  }
  return sh;
}
/** Keep one resolve comment — the CALLER holds the ScriptLock. True when the
 *  row is in; false when it could not be written (never throws: the request is
 *  already resolved). The log line carries the id, never the comment. */
function drCommentSave_(reqId, comment, byEmail, via) {
  try {
    appendRowsTextSafe_(getOrCreateDeptCommentsSheet_(), [[drNowTs_(), String(reqId), comment, byEmail || 'unknown', via || '']], DR_COMMENTS_TEXT_IDX);
    return true;
  } catch (e) {
    console.warn('drCommentSave_ failed (reqId=' + reqId + '): ' + e.message);
    return false;
  }
}
/** The comments kept for one request, newest first, at most DR_COMMENTS_SHOWN —
 *  [{ text, by, at }]. Read-only: no tab yet is none. The RequestId column is
 *  read, then only this request's own rows, each checked to still carry the
 *  id (g164 — a reader holds no lock). A failed read THROWS: the caller says so. */
function drCommentsFor_(reqId) {
  const id = String(reqId == null ? '' : reqId).trim();
  const sh = getDeptRequestsSS_().getSheetByName(DR_COMMENTS_TAB);
  const last = sh ? sh.getLastRow() : 0;
  if (!id || last < 2) return [];
  const ids = sh.getRange(2, 2, last - 1, 1).getValues();
  const out = [];
  for (let i = ids.length - 1; i >= 0 && out.length < DR_COMMENTS_SHOWN; i--) {
    if (String(ids[i][0]).trim() !== id) continue;
    const r = sh.getRange(i + 2, 1, 1, DR_COMMENTS_HEADERS.length).getValues()[0];
    if (String(r[1]).trim() !== id) continue;
    const ms = drCellMs_(r[0]);
    out.push({ text: String(r[2] == null ? '' : r[2]), by: String(r[3] == null ? '' : r[3]).trim(), at: ms ? mailStampNow_(new Date(ms)) : '' });
  }
  return out;
}
/** PURE (Node-pinned) — what the person is told became of their comment, after
 *  the reply note: on the reply, kept with the request, neither. '' for none. */
function drCommentNote_(res, reply) {
  if (!res || !res.comment) return '';
  const sent = !!(reply && reply.sent);
  if (res.commentKept) return sent ? 'It includes your comment.' : 'Your comment is kept with the request in Team Tools.';
  return sent ? 'It includes your comment, but the comment could not be kept with the request.'
    : 'Your comment could not be saved or sent.';
}
/** PURE (Node-pinned; Cycle 28 F23) — the bulk write's plan: `cells` (the same
 *  on every row) over `rowIndexes` (1-based) as blocks of neighbouring rows ×
 *  neighbouring columns — [{ row, col (1-based), values (2-D), rows: [idx…] }],
 *  one setValues each. Within a run of rows the block holding `lastCol0` comes
 *  last. Fifty requests sent one after another are two writes, not two hundred. */
function drRunWrites_(rowIndexes, cells, lastCol0) {
  const byCol = {};
  (cells || []).forEach(function (c) { byCol[c[0]] = c[1]; });
  const cols = Object.keys(byCol).map(Number).sort(function (a, b) { return a - b; });
  const holds = function (sp) { return lastCol0 >= sp[0] && lastCol0 <= sp[1]; };
  let spans = qaRowRuns_(cols, 0);
  spans = spans.filter(function (sp) { return !holds(sp); }).concat(spans.filter(holds));
  const sorted = (rowIndexes || []).slice().sort(function (a, b) { return a - b; });
  const out = [];
  qaRowRuns_(sorted, 0).forEach(function (run) {
    const n = run[1] - run[0] + 1;
    const rows = [];
    for (let i = 0; i < n; i++) rows.push(run[0] + i);
    spans.forEach(function (sp) {
      const one = [];
      for (let c = sp[0]; c <= sp[1]; c++) one.push(byCol[c]);
      const values = [];
      for (let i = 0; i < n; i++) values.push(one.slice());
      out.push({ row: run[0], col: sp[0] + 1, values: values, rows: rows });
    });
  });
  return out;
}
/** In-app resolve (the manual path that complements the email link): the
 *  request's CREATOR or any manager can mark it resolved from the Dept Requests tab —
 *  e.g. when the recipient replied "done" without clicking the email link.
 *  Rep-callable; ownership/manager-checked before the resolve. */
/** THE one ownership rule for a DeptRequests row (operator testing note 6,
 *  2026-09-10 — extracted from resolveDeptRequest so the scoped detail read
 *  and the resolve write cannot disagree about who may act): the SENDER, any
 *  MANAGER, or a member of the RECEIVING department. F(cycle-8 M-5): a
 *  multi-dept send ("Billing, Shipping") matches on EACH component department,
 *  not just the whole stored string. */
function drCanAct_(emp, row) {
  if (!emp || !row) return false;
  if (emp.isManager) return true;
  if (String(row[DR.BY_ID]).trim() === emp.id) return true;
  const toDept = String(row[DR.TO_DEPT] || '').toLowerCase().trim();
  const partsLc = {};
  drSplitDepts_(toDept).forEach(function (d) { partsLc[d.toLowerCase()] = true; });
  return empDepartments_(emp).some(function (d) {
    const k = String(d).toLowerCase();
    return k === toDept || partsLc[k];
  });
}
/** Bounded single-request lookup (cycle-19 follow-on — the findFormTokenRow_ /
 *  findCallNoteRow_ shape): scan ONLY the RequestId column to locate the row,
 *  then fetch that ONE row at DR_HEADERS width (the header self-heals to it,
 *  so a legacy narrow row reads its trailing cells as ''). RequestIds are
 *  UUIDs, so the first match is the row. Returns { rowIndex, row } or null;
 *  a blank id costs no read at all. */
function drFindRowByReqId_(sheet, reqId) {
  const id = String(reqId || '').trim();
  if (!id) return null;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const ids = sheet.getRange(2, DR.REQ_ID + 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === id) {
      const rowIndex = i + 2;
      return { rowIndex: rowIndex, row: sheet.getRange(rowIndex, 1, 1, DR_HEADERS.length).getValues()[0] };
    }
  }
  return null;
}
/** The tracker card's EXPAND — the source note's fields for a request the
 *  caller may act on (drCanAct_: sender / manager / receiving-dept member —
 *  the SAME rule as resolveDeptRequest, so anyone who may close a request may
 *  read what it was about). Read-only; no lock; no audit row (a read of the
 *  caller's own work item). PHI posture: the note fields are PHI and are
 *  returned ONLY to that scoped set, and a scope refusal reads as the SAME
 *  'Request not found.' a bad id does, so existence never leaks (INV-24's
 *  spirit). The note is fetched from the SENDER's own Sheet
 *  (lookupEmployeeById_ → getCallNotesSheet_ → findCallNoteRow_), whitelist-
 *  built — never the raw row. `note: null` + a named `reason` when the row
 *  predates NoteId tracking, the sender is no longer enrolled, or the note
 *  was deleted (INV-187 — "nothing to show" is stated, never rendered as
 *  an empty note). Bare `{error}` read shape (the GATE-SHAPE rule). */
function getDeptRequestDetail(requestId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const reqId = String(requestId || '').trim();
    if (!reqId) return { error: 'Request not found.' };
    // Bounded (cycle-19 follow-on): the RequestId column, then ONE row — this
    // fires per Expand click on a rep-facing list and used to read the whole
    // tab, every request's PatientTrx cell included, to find one row.
    const hit = drFindRowByReqId_(getOrCreateDeptRequestsSheet_(), reqId);
    const row = hit ? hit.row : null;
    if (!row || !drCanAct_(emp, row)) return { error: 'Request not found.' };
    const base = {
      requestId: reqId,
      label: String(row[DR.LABEL] || ''),
      patientTrx: String(row[DR.PATIENT_TRX] || '').slice(0, DR_PATIENT_TRX_MAX),
      byName: String(row[DR.BY_NAME] || ''),
      toDept: String(row[DR.TO_DEPT] || ''),
      note: null,
      reason: '',
      status: drStatus_(row),
      comments: [],   // 28post Batch 2 — what was said when it was resolved, newest first
    };
    // A read that failed is said, never shown as "no comment" (INV-187).
    try { base.comments = drCommentsFor_(reqId); }
    catch (e) { base.commentsError = 'The comments left when this was resolved could not be read.'; }
    const noteId = String(row[DR.NOTE_ID] || '').trim();
    if (!noteId) { base.reason = 'This request predates note linking — open the sender\'s notes for the date instead.'; return base; }
    const sender = lookupEmployeeById_(String(row[DR.BY_ID] || '').trim());
    if (!sender || !sender.callNotesSheetId) { base.reason = 'The sender\'s Call Notes Sheet is not available.'; return base; }
    let located = null;
    try { located = findCallNoteRow_(getCallNotesSheet_(sender), noteId); }
    catch (e) { base.reason = 'The sender\'s Call Notes Sheet could not be read.'; return base; }
    if (!located) { base.reason = 'The linked note is no longer in the sender\'s Sheet (deleted or archived).'; return base; }
    const n = callNoteRowToObject_(located);
    base.note = {
      callback: n.callback, caller: n.caller, relationship: n.relationship,
      patientAndTrx: n.patientAndTrx, issue: n.issue, transferredTo: n.transferredTo,
      resolution: n.resolution, dateLocal: n.dateLocal,
    };
    return base;
  } catch (err) { return { error: err.message }; }
}
/** The tracker's Mark resolved. `comment` (28post Batch 2; optional, required
 *  for an urgent request — Batch 3) goes on the
 *  automatic reply and is kept in DR_COMMENTS_TAB — never in an audit row. */
function resolveDeptRequest(requestId, comment) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false, error: 'Your account is not registered.' };
    const cm = drCommentInput_(comment);
    if (cm.error) return { success: false, error: cm.error };
    // Q5 — bounded lookup (the detail read's shape), not a whole-tab read.
    const hit = drFindRowByReqId_(getOrCreateDeptRequestsSheet_(), requestId);
    const row = hit ? hit.row : null;
    if (!row) return { success: false, error: 'Request not found.' };
    // v2: a member of the RECEIVING department can also resolve in-app (the
    // "receiving agent marks resolved" path), alongside the sender + any
    // manager — the ONE rule in drCanAct_, shared with getDeptRequestDetail.
    if (!drCanAct_(emp, row))
      return { success: false, error: 'Only the sender, a member of the receiving department, or a manager can resolve this request.' };
    const res = markDeptRequestResolved_(requestId, emp.email || getActiveUserEmail_() || '', 'app', null, cm.comment);
    if (!res.found) return { success: false, error: 'Request not found.' };
    if (res.refusal) return { success: false, error: res.refusal, needsComment: !!res.needsComment };   // 28post Batch 3: urgent — nothing written, no reply
    // DR1: the system reply on the request's thread, outside the lock.
    const reply = drSendResolvedReply_(res, drResolverLabel_(emp.name, emp.email || getActiveUserEmail_() || ''));
    // F4 — the writer already cleared the SENDER's cached list; a dept member
    // resolving someone else's request is the one case where the acting rep is
    // not the owner, so clear theirs too (a no-op when they are the same rep).
    // Residual, deliberately: another member of the same desk keeps the
    // incoming row for up to PENDING_TASKS_CACHE_TTL. A generation salt would
    // close that by evicting EVERY rep's entry on every resolve — too blunt a
    // trade for a 2-minute cache on the app's busiest surface, and the stale
    // window here is bounded rather than permanent.
    pendingTasksBust_(emp.id);
    return { success: true, already: !!res.already, reply: reply,
      replyNote: [drResolvedReplyNote_(reply), drCommentNote_(res, reply)].filter(Boolean).join(' '),
      // What the page adds to an open Expand without asking again; a comment
      // on a request someone else had already resolved was not recorded.
      comment: res.comment && res.commentKept ? { text: res.comment, by: emp.email || getActiveUserEmail_() || '', at: mailStampNow_() } : null,
      commentLost: !!(cm.comment && (res.already || !res.commentKept)) };
  } catch (err) { return { success: false, error: err.message }; }
}
/** PURE (Node-pinned) — 26post DR: {requestId: sheet row} from ONE read of the
 *  RequestId column (`ids` = its values, row 2 first). The first row for an id
 *  wins, as in drFindRowByReqId_. */
function drReqIdIndexFrom_(ids) {
  const out = {};
  (ids || []).forEach(function (r, i) {
    const id = String((r && r[0]) == null ? '' : r[0]).trim();
    if (id && !out[id]) out[id] = i + 2;
  });
  return out;
}
/** PURE (Node-pinned) — 26post DR: what became of the replies a bulk resolve
 *  sent, from each drSendResolvedReply_ outcome: how many went, and how many
 *  did not by reason. `off` when the reply is switched off (nothing was tried). */
function drBulkReplyTally_(outcomes) {
  const t = { sent: 0, off: false, notSent: {} };
  (outcomes || []).forEach(function (o) {
    if (!o) return;
    if (o.sent) { t.sent++; return; }
    if (o.reason === 'off') { t.off = true; return; }
    const k = String(o.reason || 'failed');
    t.notSent[k] = (t.notSent[k] || 0) + 1;
  });
  return t;
}
/** 26post DR (operator 2026-12-09 — "multi-select resolve, as the Spanish Inbox
 *  has"): resolve several requests in ONE call. The caller is checked before
 *  the lock (g17, cycle 25 F58); each request is judged on its own by the
 *  single resolve's rule (drCanAct_) and gets its own DeptRequestResolved audit
 *  row. Each reply on an email thread is sent AFTER the lock (g34). A request
 *  that could not be resolved is NAMED with its own reason, never folded into
 *  a count (g142, FR2).
 *  Cycle 28 F23: the lock holds ONE read of the RequestId column, ONE read
 *  covering the selected rows, and the resolve's cells written as runs of
 *  neighbouring rows (drRunWrites_) — it had held, per request, a row read,
 *  four single-cell writes, a cache bump and an audit append, up to fifty
 *  times, while every punch and note save waited. The cache is bumped once,
 *  each sender's list once, and the audit rows are appended after the lock.
 *  A run whose write throws names ITS requests in `failed`; the others stand.
 *  FO-28-15: Status, ResolvedAt and ResolvedBy are ONE block, written last, so
 *  the most a failed run can leave on an open row is ResolvedVia — which every
 *  reader asks for only once the Status says resolved, and the next resolve
 *  writes over. */
function resolveDeptRequests(requestIds) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Your account is not registered.' };
    const ids = spanishBulkIds_(requestIds, DR_BULK_RESOLVE_MAX);
    if (ids === null) return { error: 'Select at most ' + DR_BULK_RESOLVE_MAX + ' requests at a time.' };
    if (!ids.length) return { error: 'No requests selected.' };
    const byEmail = emp.email || getActiveUserEmail_() || '';
    const resolved = [], already = [], failed = [], toReply = [], toAudit = [];
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sh = getOrCreateDeptRequestsSheet_();
      const lastRow = sh.getLastRow();
      const index = lastRow < 2 ? {} : drReqIdIndexFrom_(sh.getRange(2, DR.REQ_ID + 1, lastRow - 1, 1).getValues());
      // F23: ONE read covering every selected row (the list shows only the
      // tab's newest DR_MAX_SCAN rows, so the span is no wider than a list read).
      const wanted = ids.map(function (id) { return index[id] || 0; }).filter(function (n) { return n > 0; });
      const top = wanted.length ? Math.min.apply(null, wanted) : 0;
      const block = wanted.length ? sh.getRange(top, 1, Math.max.apply(null, wanted) - top + 1, DR_HEADERS.length).getValues() : [];
      const take = [];   // { id, rowIndex, row } — judged, to be written
      const urgent = drUrgentSet_();   // 28post Batch 3: each needs its own comment, which a bulk resolve does not take
      ids.forEach(function (id) {
        try {
          const rowIndex = index[id];
          const row = rowIndex ? block[rowIndex - top] : null;
          // g164: the fetched row must still carry the id it was found by.
          if (!row || String(row[DR.REQ_ID]).trim() !== id) { failed.push({ requestId: id, error: 'Request not found.' }); return; }
          if (!drCanAct_(emp, row)) { failed.push({ requestId: id, error: 'Only the sender, a member of the receiving department, or a manager can resolve this request.' }); return; }
          if (drStatus_(row) === 'resolved') { already.push(id); return; }
          if (urgent[id]) { failed.push({ requestId: id, error: 'It is urgent — resolve it on its own, with a comment saying how it was resolved.' }); return; }
          take.push({ id: id, rowIndex: rowIndex, row: row });
        } catch (eR) { failed.push({ requestId: id, error: String((eR && eR.message) || eR) }); }
      });
      // The writes, as runs. A run that throws is named; a run whose STATUS
      // span (written last) went in is resolved.
      const lost = {};
      drRunWrites_(take.map(function (t) { return t.rowIndex; }), drResolveCells_(byEmail, 'app', drNowTs_()), DR.STATUS).forEach(function (w) {
        if (w.rows.some(function (r) { return lost[r]; })) return;   // an earlier span of this run failed: leave its status open
        try { sh.getRange(w.row, w.col, w.values.length, w.values[0].length).setValues(sheetSafeRows_(w.values)); }
        catch (eW) { w.rows.forEach(function (r) { lost[r] = String((eW && eW.message) || eW); }); }
      });
      const senders = {};
      take.forEach(function (t) {
        if (lost[t.rowIndex]) { failed.push({ requestId: t.id, error: lost[t.rowIndex] }); return; }
        resolved.push(t.id); toReply.push(drResolveInfo_(t.row, 'app')); toAudit.push(t);
        senders[String(t.row[DR.BY_ID] || '')] = 1;
      });
      if (resolved.length) {
        drBumpCacheGen_();   // once: the cached lists must not show them open
        Object.keys(senders).forEach(function (id) { if (id) pendingTasksBust_(id); });   // F4 — each SENDER's Needs-you list, once
      }
    } finally { lock.releaseLock(); }
    // FO-28-15: the bulk row FIRST — ONE append naming every request it
    // resolved. A run cut off after the write left resolved requests the audit
    // trail said nothing about; now only this one append can be missed. It no
    // longer carries the replies' count (they are not sent yet): each reply that
    // is tried has its own DeptRequestResolvedReply row.
    if (resolved.length) {
      try { writeAuditLog_(emp, 'DeptRequestResolveBulk', '', '', false, 0,
        'resolved=' + resolved.length + ' already=' + already.length + ' failed=' + failed.length +
        ' reqIds=' + resolved.join(','), byEmail); } catch (e) {}
    }
    // Then each request's own audit row — the single resolve's, after the lock.
    toAudit.forEach(function (t) {
      try { writeAuditLog_({ id: t.row[DR.BY_ID], name: t.row[DR.BY_NAME] }, 'DeptRequestResolved',
        '', '', false, 0, drResolveAuditNote_(t.id, byEmail, 'app'), byEmail || ''); } catch (e) {}
    });
    const byLabel = drResolverLabel_(emp.name, byEmail);
    const replies = drBulkReplyTally_(toReply.map(function (res) { return drSendResolvedReply_(res, byLabel); }));
    pendingTasksBust_(emp.id);   // F4 — the acting rep's own Needs-you list (each sender's is busted by the writer)
    return { success: true, resolved: resolved, already: already, failed: failed, replies: replies };
  } catch (err) { return { error: 'Resolve failed: ' + err.message }; }
}
// ── 22post D — a department's reply resolves its request (operator 2026-09-27)
// The tracked department email goes out with the deployer's mailbox on CC AND
// Reply-To (sendRepEmail_'s alsoReplyTo), so the department's reply lands in
// the mailbox the app runs as, in the thread whose id the send recorded
// (DR.THREAD_ID). An hourly rider (scanDeptRequestReplies, runHourlyJobs)
// reads each open request's thread(s) and applies FOUR rules to every message
// (drReplyVerdict_). A reply RESOLVES only when all four hold; one that fails
// only the fourth — it asks a question, puts the request on hold, or carries
// no new text — marks the request "Responded — needs a look" and leaves it
// open. Nothing of a reply's text is stored: the row keeps the reply's time,
// the verdict, and (on a resolve) who replied.

/** PURE (Node-pinned) — merge a thread id into the ThreadId cell: space-
 *  separated, deduped, newest last, capped at DR_THREAD_IDS_MAX. */
function drThreadIdsMerge_(cell, id) {
  const ids = String(cell || '').split(/\s+/).filter(Boolean);
  const add = String(id || '').trim();
  if (add && ids.indexOf(add) < 0) ids.push(add);
  return ids.slice(-DR_THREAD_IDS_MAX).join(' ');
}
/** A re-send of an OPEN request (the A5 dedupe) can open a second thread in
 *  the deployer's mailbox; record it beside the first. Runs INSIDE
 *  emailFromCallNote's ScriptLock, so it takes no lock of its own (g17) and
 *  never throws into the send's bookkeeping. */
function drAddThreadId_(reqId, threadId) {
  try {
    const sh = getOrCreateDeptRequestsSheet_();
    const hit = drFindRowByReqId_(sh, reqId);
    if (!hit) return;
    const next = drThreadIdsMerge_(hit.row[DR.THREAD_ID], threadId);
    if (next !== String(hit.row[DR.THREAD_ID] || '')) sh.getRange(hit.rowIndex, DR.THREAD_ID + 1).setValue(sheetSafe_(next));
  } catch (e) { console.warn('drAddThreadId_ failed (reqId=' + reqId + '): ' + e.message); }
}
/** PURE — the bare, lowercased address out of a From header
 *  ("Ana Ruiz <Ana@X.com>" → "ana@x.com"); '' when there is none. */
function drAddrOf_(from) {
  const s = String(from || '');
  const m = /<([^<>\s]+@[^<>\s]+)>/.exec(s) || /([^\s<>"',;]+@[^\s<>"',;]+)/.exec(s);
  return m ? m[1].trim().toLowerCase() : '';
}
/** PURE (Node-pinned) — the NEW text of a reply: quoted history and the
 *  signature removed. Cuts at the first quote header ("On … wrote:", an
 *  Outlook "From: … / Sent:" block, "----- Original Message -----", a row of
 *  underscores) and at a signature marker ("-- ", "Sent from my …"), and drops
 *  every ">"-quoted line. */
function drReplyNewText_(body) {
  let t = String(body || '').replace(/\r\n?/g, '\n');
  const cuts = [
    /^[ \t]*On [^\n]{0,300}(?:\n[^\n]{0,300})?wrote:[ \t]*$/im,
    /^[ \t]*-{2,}\s*Original Message\s*-{2,}/im,
    /^[ \t]*From:[^\n]*\n[ \t]*(?:Sent|Date|To):/im,
    /^[ \t]*_{5,}[ \t]*$/m,
    /^[ \t]*--[ \t]*$/m,
    /^[ \t]*Sent from my /im,
  ];
  cuts.forEach(function (re) {
    const m = re.exec(t);
    if (m) t = t.slice(0, m.index);
  });
  return t.split('\n').filter(function (l) { return !/^[ \t]*>/.test(l); }).join('\n').trim();
}
/** PURE (Node-pinned) — rule 4's negative: the new text asks a question or
 *  puts the request on hold. A "?" anywhere, or a question / hold phrase. */
const DR_REPLY_HOLD_RE_ = /\b(can you|could you|would you|will you|do you|please (?:confirm|send|provide|advise|clarify|verify|let (?:me|us) know)|need (?:more )?(?:info|information|details)|need (?:the|a|an|your)\b|will look into|looking into|working on|in progress|pending|following up|follow up|get back to you|on hold|waiting (?:on|for))\b/i;
const DR_REPLY_QUESTION_LINE_RE_ = /^[ \t]*(is|are|was|were|do|does|did|should|shall|may|which|what|when|where|why|how|who)\b/im;
function drReplyAsksOrHolds_(text) { return !!drReplyHoldReason_(text); }
/** PURE (Node-pinned) — E4 (cycle 25, ST1): rule 4's negative, NAMED. '' when
 *  the new text neither asks nor holds; else the DR_REPLY_REASONS code of the
 *  first test it meets, in this order: question, asks, not-done, ack. */
function drReplyHoldReason_(text) {
  const t = String(text || '');
  // A question often arrives without its "?" — "Is this the right patient" —
  // so a LINE that opens with a question word counts too. A false match only
  // means "needs a look", the safe direction; a missed one resolves a request
  // that is not done.
  if (t.indexOf('?') >= 0 || DR_REPLY_QUESTION_LINE_RE_.test(t)) return 'question';
  if (DR_REPLY_HOLD_RE_.test(t)) return 'asks';
  // F2 (cycle 25): the hold list knew "working on" and "waiting for", so "Not
  // yet, still waiting", "On it!", "Will do", "I'll take care of it today",
  // "Let me check with the warehouse" and "We cannot process this" all
  // RESOLVED their requests. A reply that is not done yet, promises work,
  // refuses, or passes the request on is a look — the same over-match the
  // question test makes on purpose (g159).
  const notDone = /\b(?:not yet|not (?:done|complete|completed|finished|processed)|still (?:waiting|working|checking|looking|pending|processing|open)|waiting|(?:i|we)(?:'ll|’ll| will| shall)|will (?:do|update|check|send|process|confirm|review|handle|ship|call|reach|let|get|follow|fix|take|work)|let (?:me|us) (?:check|see|look|confirm|verify|ask|find)|on it|checking (?:on|with|into|in)|looking (?:at|for)|reviewing|processing|investigating|researching|shortly|asap|cannot|can(?:'|’)?t|can not|unable|not able|won(?:'|’)?t|not possible|denied|rejected|declined?|escalat\w*)\b/i;
  if (notDone.test(t)) return 'not-done';
  // An acknowledgement and nothing else ("Received.", "Got it, thanks") says
  // the mail arrived, not that the work is done. A bare thank-you stays a
  // resolution: it is how a department signs off after the answer (DR-2).
  const ackOnly = /^(?:(?:ok(?:ay)?|got it|received|noted|acknowledged|copy(?: that)?|sure|thanks?|thank you|ty)\b[\s,.!-]*)+$/i;
  return (ackOnly.test(t.trim()) && /\b(?:ok(?:ay)?|got it|received|noted|acknowledged|copy|sure)\b/i.test(t)) ? 'ack' : '';
}
/** PURE (Node-pinned) — rule 2's automatic-sender half: a bounce, a no-reply
 *  sender, an auto-reply or out-of-office subject, or an Auto-Submitted /
 *  X-Autoreply / bulk Precedence header. */
function drReplyIsAutomatic_(m) {
  const addr = String((m && m.fromAddr) || '');
  if (/(^|[._+-])(mailer-daemon|postmaster|no-?reply|do-?not-?reply)([._+-]|@)/i.test(addr)) return true;
  if (/^\s*(automatic reply|auto[- ]?reply|autoreply|out of (the )?office|undeliverable|undelivered|delivery status notification|returned mail|mail delivery failed)\b/i.test(String((m && m.subject) || ''))) return true;
  const as = String((m && m.autoSubmitted) || '').trim().toLowerCase();
  if (as && as !== 'no') return true;
  if (String((m && m.xAutoreply) || '').trim()) return true;
  return /^(auto_reply|bulk|junk|list)$/i.test(String((m && m.precedence) || '').trim());
}
/** PURE (Node-pinned) — THE one rule set. `m` = {fromAddr, ms, subject,
 *  autoSubmitted, xAutoreply, precedence, body}; `ctx` = {afterMs, excluded
 *  {addr:1}, deptAddrs {addr:1}, deptDomains {domain:1}}. Returns
 *  'resolved' | 'needs-look' | '' (not a department reply to this request):
 *   1. it arrived after the send, and after any reopen (ctx.afterMs);
 *   2. it is not from the requesting agent, the deployer / CC mailbox, or an
 *      automatic sender;
 *   3. it is from the DEPARTMENT: a configured department address, a roster
 *      member of the department, or the department address's domain;
 *   4. its new text is non-empty and neither asks nor holds.
 *  Failing only rule 4 is 'needs-look'. The verdict literals are
 *  DR_REPLY_VERDICTS. DR-1 (cycle 23) adds `ctx.token` / `ctx.sharedTokens`:
 *  on a thread another request shares, see the block at the end. */
function drReplyVerdict_(m, ctx) { return drReplyVerdictFull_(m, ctx).verdict; }
/** PURE (Node-pinned) — E4 (cycle 25, ST1): drReplyVerdict_ with the REASON a
 *  'needs-look' was held back ({verdict, reason}; reason '' unless needs-look).
 *  The one rule set; drReplyVerdict_ is its verdict alone. */
function drReplyVerdictFull_(m, ctx) {
  const none = { verdict: '', reason: '' };
  if (!m || !ctx) return none;
  if (!(Number(m.ms) > Number(ctx.afterMs || 0))) return none;
  const addr = String(m.fromAddr || '').toLowerCase();
  if (!addr || (ctx.excluded || {})[addr] || drReplyIsAutomatic_(m)) return none;
  const dom = addr.slice(addr.indexOf('@') + 1);
  if (!(ctx.deptAddrs || {})[addr] && !(ctx.deptDomains || {})[dom]) return none;
  const text = drReplyNewText_(m.body);
  const hold = text ? drReplyHoldReason_(text) : 'empty';
  const verdict = hold ? { verdict: DR_REPLY_VERDICTS[1], reason: hold } : { verdict: DR_REPLY_VERDICTS[0], reason: '' };
  // DR-1 (cycle 23): two requests can share ONE Gmail thread (Gmail threads
  // same-subject mail), and one department reply then resolved both. On a
  // shared thread a reply counts for THIS request only when it names it — the
  // sent email's resolve link carries the request id, and a reply quotes it.
  // A reply that names only ANOTHER sharer is not ours; one that names none
  // cannot be attributed, so it can only ask for a look (g159), never resolve.
  const others = ctx.sharedTokens || [];
  if (others.length && ctx.token) {
    const body = String(m.body || '');
    if (body.indexOf(ctx.token) < 0) {
      if (others.some(function (t) { return t && body.indexOf(t) >= 0; })) return none;
      return { verdict: DR_REPLY_VERDICTS[1], reason: 'unattributed' };
    }
  }
  // 28post Batch 3: a reply never resolves an URGENT request — it takes a
  // comment saying how, so a person answers it under Replies to check.
  if (ctx.urgent && verdict.verdict === DR_REPLY_VERDICTS[0]) return { verdict: DR_REPLY_VERDICTS[1], reason: 'urgent' };
  return verdict;
}
/** PURE (Node-pinned) — over a request's messages (any order), the one the
 *  scan acts on. DR-2 (cycle 23): the LATEST department reply decides. It used
 *  to be the EARLIEST resolving one, so "Done" followed by "wait — which
 *  patient?" in the same scan window closed the request and the question was
 *  never seen (g159: a rule that closes work fails toward a look). So: the
 *  latest reply needs a look → needs-look (that reply); else resolved, timed at
 *  the FIRST resolving reply after the last needs-look one — the answer that
 *  settled it, not a later "thanks". Null when no department reply counts.
 *  Returns {verdict, msg}. */
function drReplyPick_(msgs, ctx) {
  const sorted = (msgs || []).slice().sort(function (a, b) { return Number(a.ms) - Number(b.ms); });
  const seen = [];
  for (let i = 0; i < sorted.length; i++) {
    const v = drReplyVerdictFull_(sorted[i], ctx);
    if (v.verdict) seen.push({ verdict: v.verdict, msg: sorted[i], reason: v.reason });   // E4: the reason rides along
  }
  if (!seen.length) return null;
  const last = seen[seen.length - 1];
  if (last.verdict === 'needs-look') return last;
  let start = 0;
  for (let j = seen.length - 1; j >= 0; j--) { if (seen[j].verdict === 'needs-look') { start = j + 1; break; } }
  return seen[start];
}
/** The department side of rule 3, per request: every address in the
 *  department map for each component department, every roster member of it
 *  (col N), and the domains of the department addresses. Also returns the
 *  roster's name for each address (the resolver's display). */
function drReplyDirectory_() {
  const deptMap = getDepartmentEmails_() || {};
  const keys = Object.keys(deptMap);
  const byDept = {}, names = {};
  keys.forEach(function (k) {
    const addrs = String(deptMap[k] || '').split(/[,;\s]+/).map(function (a) { return a.trim().toLowerCase(); })
      .filter(function (a) { return a.indexOf('@') > 0; });
    byDept[k.toLowerCase()] = { addrs: addrs.slice(), domains: addrs.map(function (a) { return a.slice(a.indexOf('@') + 1); }) };
  });
  const rows = getEmployeeRosterRows_();
  for (let i = 1; i < rows.length; i++) {
    const email = empRosterEmail_(rows[i]);
    if (!email) continue;
    const lc = email.toLowerCase();
    names[lc] = String(rows[i][EMP.NAME] || '').trim();
    drParseDepartments_(String(rows[i][EMP.DEPARTMENTS] || ''), keys).forEach(function (d) {
      const b = byDept[String(d).toLowerCase()];
      if (b) b.addrs.push(lc);
    });
  }
  return { byDept: byDept, names: names };
}
/** The mailbox addresses that are never the department: the deployer, the CC
 *  mailbox and the optional sending alias. */
function drReplyExcludedBase_() {
  const out = {};
  [CONFIG.CALL_NOTES.CC_EMAIL, (function () { try { return Session.getEffectiveUser().getEmail(); } catch (_) { return ''; } })(),
   (function () { try { return repSenderFrom_(); } catch (_) { return ''; } })()]
    .forEach(function (a) { const v = String(a || '').trim().toLowerCase(); if (v) out[v] = 1; });
  return out;
}
/** ONE request's decisive department reply — the reply-scan's per-request
 *  half, shared by the hourly scan and the card's Show reply (DR-3, operator
 *  2026-10-27), so the reply a rep reads is always the one the status was
 *  decided on (g126: two readers of one thing share one reader). Reads the
 *  request's thread(s) from the mailbox the app runs as and applies the
 *  rules (drReplyPick_) with this row's context: after the send and any
 *  reopen, not the agent or the app's own mailboxes, from the department,
 *  and on a shared thread only a reply that names this request. Returns
 *  drReplyPick_'s {verdict, msg, reason} or null. Throws on a Gmail failure. */
function drRequestReplyPick_(r, reqId, createdMs, dir, baseExcl, sharedIds, urgent) {
  const parseMs = function (v) { return (v instanceof Date) ? v.getTime() : (parseTimestampMs_(String(v || ''), CONFIG.TIMEZONE) || 0); };
  const reopenedMs = parseMs(r[DR.REOPENED_AT]);
  const excluded = Object.assign({}, baseExcl);
  const agent = String(r[DR.BY_EMAIL] || '').trim().toLowerCase();
  if (agent) excluded[agent] = 1;
  const deptAddrs = {}, deptDomains = {};
  drSplitDepts_(String(r[DR.TO_DEPT] || '')).forEach(function (d) {
    const b = dir.byDept[String(d).toLowerCase()];
    if (!b) return;
    b.addrs.forEach(function (a) { deptAddrs[a] = 1; });
    b.domains.forEach(function (x) { deptDomains[x] = 1; });
  });
  const msgs = [];
  String(r[DR.THREAD_ID] || '').split(/\s+/).filter(Boolean).forEach(function (tid) {
    const th = GmailApp.getThreadById(tid);
    if (!th) return;
    th.getMessages().forEach(function (gm) {
      msgs.push({
        fromAddr: drAddrOf_(gm.getFrom()), ms: gm.getDate().getTime(), subject: gm.getSubject(),
        autoSubmitted: gm.getHeader('Auto-Submitted'), xAutoreply: gm.getHeader('X-Autoreply'),
        precedence: gm.getHeader('Precedence'), body: gm.getPlainBody(),
      });
    });
  });
  return drReplyPick_(msgs, { afterMs: Math.max(createdMs || 0, reopenedMs || 0), excluded: excluded,
    deptAddrs: deptAddrs, deptDomains: deptDomains, token: reqId, sharedTokens: sharedIds || [], urgent: !!urgent });
}
/** The other request ids that share any of `threadIds`, over the window the
 *  hourly scan reads (DR_MAX_SCAN rows) — the shared-thread context of DR-1. */
function drSharedRequestIds_(sh, reqId, threadIds) {
  const lastRow = sh.getLastRow();
  const first = Math.max(2, lastRow - DR_MAX_SCAN + 1);
  if (lastRow < first) return [];
  const want = {};
  threadIds.forEach(function (t) { want[t] = 1; });
  const ids = sh.getRange(first, DR.REQ_ID + 1, lastRow - first + 1, 1).getValues();
  const tids = sh.getRange(first, DR.THREAD_ID + 1, lastRow - first + 1, 1).getValues();
  const out = {};
  for (let i = 0; i < ids.length; i++) {
    const rid = String(ids[i][0] || '').trim();
    if (!rid || rid === reqId) continue;
    if (String(tids[i][0] || '').split(/\s+/).some(function (t) { return want[t]; })) out[rid] = 1;
  }
  return Object.keys(out);
}
/** DR-3 (operator 2026-10-27) — the department's reply a request's status was
 *  decided on, read LIVE for the card's Show reply: "Responded — needs a look"
 *  and "Replies to check" said "check the thread", but the reply sits in the
 *  sender's Gmail and the app's mailbox only, so a receiving-desk member or a
 *  manager answering the look could not read it. Gated by drCanAct_ — the
 *  sender, a member of the receiving department, or a manager: whoever may
 *  close the request may read what closed it (the detail read's rule). Never
 *  stored, cached or logged — the reply scan's "nothing of a reply's text is
 *  stored" holds; the client draws it with the Spanish Inbox's conversation
 *  renderer. {reply: null, reason} when there is no reply to show, so the
 *  panel says why (INV-187). */
function getDeptRequestReply(requestId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const reqId = String(requestId || '').trim();
    if (!reqId) return { error: 'Request not found.' };
    const sh = getOrCreateDeptRequestsSheet_();
    const hit = drFindRowByReqId_(sh, reqId);
    const row = hit ? hit.row : null;
    if (!row || !drCanAct_(emp, row)) return { error: 'Request not found.' };
    const tids = String(row[DR.THREAD_ID] || '').split(/\s+/).filter(Boolean);
    if (!tids.length) return { requestId: reqId, reply: null, reason: 'This request was sent before replies were tracked — any reply is in the sender\'s Gmail.' };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available.' };
    const createdMs = (row[DR.CREATED_AT] instanceof Date) ? row[DR.CREATED_AT].getTime()
      : (parseTimestampMs_(String(row[DR.CREATED_AT] || ''), CONFIG.TIMEZONE) || 0);
    const dir = drReplyDirectory_();
    const pick = drRequestReplyPick_(row, reqId, createdMs, dir, drReplyExcludedBase_(), drSharedRequestIds_(sh, reqId, tids), drIsUrgent_(reqId));
    if (!pick) return { requestId: reqId, reply: null, reason: 'No reply from the department in the thread yet.' };
    const m = pick.msg;
    return {
      requestId: reqId,
      reply: {
        from: dir.names[m.fromAddr] || m.fromAddr,
        at: Utilities.formatDate(new Date(m.ms), CONFIG.TIMEZONE, 'MMM d, yyyy h:mm a'),
        verdict: pick.verdict,
        body: String(m.body || '').trim().slice(0, 8000),
      },
    };
  } catch (err) { return { error: 'Could not read the reply: ' + err.message }; }
}
/** Reads the candidate rows (no lock — Gmail reads are slow), decides each,
 *  then applies the writes under the ScriptLock after re-reading every row
 *  (a request resolved, reopened or already marked in the meantime is left
 *  alone). Returns {candidates, scanned, resolved, needsLook, truncated,
 *  errors}. */
function drReplyScanCore_() {
  const out = { candidates: 0, scanned: 0, resolved: 0, needsLook: 0, truncated: false, errors: 0 };
  const sh = getOrCreateDeptRequestsSheet_();
  const lastRow = sh.getLastRow();
  const firstData = Math.max(2, lastRow - DR_MAX_SCAN + 1);
  const numRows = lastRow - firstData + 1;
  if (numRows <= 0) return out;
  const rows = sh.getRange(firstData, 1, numRows, DR_HEADERS.length).getValues();
  const parseMs = function (v) { return (v instanceof Date) ? v.getTime() : (parseTimestampMs_(String(v || ''), CONFIG.TIMEZONE) || 0); };
  const oldest = Date.now() - DR_REPLY_SCAN_DAYS * 86400000;
  let cands = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r[DR.REQ_ID] || drStatus_(r) !== 'open' || !String(r[DR.THREAD_ID] || '').trim()) continue;
    const createdMs = parseMs(r[DR.CREATED_AT]);
    if (!createdMs || createdMs < oldest) continue;
    cands.push({ reqId: String(r[DR.REQ_ID]), row: r, createdMs: createdMs });
  }
  out.candidates = cands.length;
  // DR-1 (cycle 23): which request ids share each thread, over every row the
  // window read (a resolved sharer still owns its replies).
  const byThread = {};
  for (let i = 0; i < rows.length; i++) {
    const rid = String(rows[i][DR.REQ_ID] || '').trim();
    if (!rid) continue;
    String(rows[i][DR.THREAD_ID] || '').split(/\s+/).filter(Boolean).forEach(function (tid) {
      (byThread[tid] || (byThread[tid] = [])).push(rid);
    });
  }
  cands.sort(function (a, b) { return b.createdMs - a.createdMs; });
  if (cands.length > DR_REPLY_SCAN_MAX) { out.truncated = true; cands = cands.slice(0, DR_REPLY_SCAN_MAX); }
  if (!cands.length) return out;
  const dir = drReplyDirectory_();
  const baseExcl = drReplyExcludedBase_();
  const urgent = drUrgentSet_();   // 28post Batch 3
  const decisions = [];
  cands.forEach(function (c) {
    try {
      const r = c.row;
      const shared = {};
      String(r[DR.THREAD_ID] || '').split(/\s+/).filter(Boolean).forEach(function (tid) {
        (byThread[tid] || []).forEach(function (rid) { if (rid !== c.reqId) shared[rid] = 1; });
      });
      const pick = drRequestReplyPick_(r, c.reqId, c.createdMs, dir, baseExcl, Object.keys(shared), urgent[c.reqId]);
      out.scanned++;
      if (!pick) return;
      const at = Utilities.formatDate(new Date(pick.msg.ms), CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
      // Already recorded — or a person already answered THIS reply "Still open"
      // (E4: 'kept-open'); only a later reply asks again.
      const stored = String(r[DR.REPLY_VERDICT] || '');
      if (pick.verdict === 'needs-look' && (stored === 'needs-look' || stored === 'kept-open') &&
          parseMs(r[DR.REPLIED_AT]) === parseMs(at)) return;
      decisions.push({ reqId: c.reqId, verdict: pick.verdict, reason: pick.reason || '', at: at, reopened: String(r[DR.REOPENED_AT] || ''),
        by: dir.names[pick.msg.fromAddr] || pick.msg.fromAddr, byAddr: pick.msg.fromAddr });
    } catch (e) { out.errors++; console.warn('drReplyScanCore_: ' + c.reqId + ': ' + e.message); }
  });
  if (!decisions.length) return out;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  const busts = [];
  try {
    // 28post Batch 3: a request re-sent as urgent while the threads were read is
    // not resolved by the reply — the next run holds it for a person.
    const urgentNow = decisions.some(function (d) { return d.verdict === 'resolved'; }) ? drUrgentSet_() : {};
    decisions.forEach(function (d) {
      const hit = drFindRowByReqId_(sh, d.reqId);
      if (!hit || drStatus_(hit.row) !== 'open' || String(hit.row[DR.REOPENED_AT] || '') !== d.reopened) return;
      if (d.verdict === 'resolved' && urgentNow[d.reqId]) return;
      const ri = hit.rowIndex;
      // FO-28-96: the block that holds Status LAST (drRunWrites_), so a write that
      // fails part-way leaves the request OPEN and the next run reads it again.
      let cells = [[DR.REPLIED_AT, d.at], [DR.REPLY_VERDICT, d.verdict], [DR.REPLY_REASON, d.reason]];   // E4: + ReplyReason
      if (d.verdict === 'resolved') cells = cells.concat([[DR.STATUS, 'resolved'], [DR.RESOLVED_AT, d.at], [DR.RESOLVED_BY, d.by], [DR.RESOLVED_VIA, 'reply']]);
      drRunWrites_([ri], cells, DR.STATUS).forEach(function (w) {
        sh.getRange(w.row, w.col, w.values.length, w.values[0].length).setValues(sheetSafeRows_(w.values));
      });
      if (d.verdict === 'resolved') {
        out.resolved++;
        try { writeAuditLog_({ id: hit.row[DR.BY_ID], name: hit.row[DR.BY_NAME] }, 'DeptRequestResolved', '', '', false, 0,
          'reqId=' + d.reqId + '; by=' + d.byAddr + '; via=reply', d.byAddr); } catch (e) {}
      } else {
        out.needsLook++;
      }
      busts.push(String(hit.row[DR.BY_ID] || ''));
    });
    if (busts.length) drBumpCacheGen_();
  } finally { lock.releaseLock(); }
  busts.forEach(function (id) { if (id) pendingTasksBust_(id); });
  return out;
}
/** Hourly rider (TRIGGER_GROUPS.runHourlyJobs). Heartbeats before the flag
 *  check (liveness is observable while off), and a failure is stamped. */
function scanDeptRequestReplies() {
  assertManagerCaller_('scanDeptRequestReplies');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('DeptReplyScan', function () {
    stampDigestLastRun_('deptReplyScan');
    if (!getFlag_('deptReplyResolve')) { Logger.log('deptReplyResolve flag is off — no replies read.'); return { outcome: automationOutcome_('ok') }; }
    const r = drReplyScanCore_();
    // F54 (cycle 25): the per-run cap reads the NEWEST open requests, so past
    // it the oldest were never read — and the run cleared its key and read as
    // healthy. Those requests wait on a person now, so the run says how many.
    const problems = [];
    if (r.errors) problems.push(r.errors + ' request thread(s) could not be read');
    if (r.truncated) problems.push((r.candidates - DR_REPLY_SCAN_MAX) + ' of ' + r.candidates + ' open request(s) were past the ' +
      DR_REPLY_SCAN_MAX + '-thread cap, so the oldest were not read for replies — resolve them by hand or close the stale ones');
    Logger.log('deptReplyScan: ' + JSON.stringify(r));
    // ST2 (cycle 25 E1): the scan read what it could — a PARTIAL run, named.
    r.outcome = problems.length ? automationOutcome_('partial', problems.join('; ')) : automationOutcome_('ok');
    return r;
  });
}
/** "Mark unresolved" — the sender, a manager or a member of the receiving
 *  department (drCanAct_, the resolve rule) reopens a RESOLVED request, by any
 *  path. The resolution cells clear, ReopenedAt is stamped, and the reply scan
 *  then ignores every reply before it. */
function reopenDeptRequest(requestId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false, error: 'Your account is not registered.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let row;
    try {
      const sh = getOrCreateDeptRequestsSheet_();
      const hit = drFindRowByReqId_(sh, requestId);
      row = hit ? hit.row : null;
      if (!row) return { success: false, error: 'Request not found.' };
      if (!drCanAct_(emp, row))
        return { success: false, error: 'Only the sender, a member of the receiving department, or a manager can reopen this request.' };
      if (drStatus_(row) !== 'resolved') return { success: true, already: true };
      sh.getRange(hit.rowIndex, DR.STATUS + 1, 1, 3).setValues(sheetSafeRows_([['open', '', '']]));   // Status, ResolvedAt, ResolvedBy
      sh.getRange(hit.rowIndex, DR.RESOLVED_VIA + 1).setValue(sheetSafe_(''));
      sh.getRange(hit.rowIndex, DR.REOPENED_AT + 1, 1, 4).setValues(sheetSafeRows_([[drNowTs_(), '', '', '']]));   // E4: + ReplyReason
      drBumpCacheGen_();
    } finally { lock.releaseLock(); }
    pendingTasksBust_(String(row[DR.BY_ID] || ''));
    pendingTasksBust_(emp.id);
    try { writeAuditLog_(emp, 'DeptRequestReopened', '', '', false, 0, 'reqId=' + String(requestId) +
      '; was=' + (drResolvedVia_(row) || 'unrecorded')); } catch (e) {}
    return { success: true, already: false };
  } catch (err) { return { success: false, error: err.message }; }
}
// ── E4 (cycle 25, ST1, operator 2026-10-15): the reply scan's review queue.
// A 'needs-look' row tells the Dept Requests tab WHY the scan held back; a
// person answers it Resolved or Still open from the "Replies to check" group;
// every answer is logged with the rule that held the reply back, and Admin →
// System counts how often people overrode each rule. The scan never loosens
// itself from those answers — a wrong automatic resolve hides unfinished work
// (g159); the report is for a person to decide a rule change.

/** THE one reader of the ReplyReason cell: a known code, else ''. */
function drReplyReasonOf_(row) {
  const v = String((row && row[DR.REPLY_REASON]) || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(DR_REPLY_REASONS, v) ? v : '';
}
function getOrCreateDeptReplyReviewsSheet_() {
  const ss = getDeptRequestsSS_();
  let sh = ss.getSheetByName(DR_REVIEWS_TAB);
  if (!sh) {
    sh = ss.insertSheet(DR_REVIEWS_TAB);
    sh.appendRow(sheetSafeRow_(DR_REVIEWS_HEADERS));
    sh.setFrozenRows(1);
  }
  return sh;
}
/** Answer a "needs a look": `answer` 'resolved' (the reply did finish it —
 *  resolved in-app, untimed like any manual clear) or 'open' (it did not — the
 *  verdict becomes 'kept-open', so the same reply is never raised again).
 *  drCanAct_'s people only. Refused unless the row is still open AND still
 *  'needs-look' when the lock is held (another person, or the scan, may have
 *  settled it). Logged per answer, PHI-free; audited by id.
 *  `comment` (28post Batch 3, FO-28-76): with Resolved, the same comment Mark
 *  resolved takes — required when the request is urgent. */
function answerDeptReplyLook(requestId, answer, comment) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false, error: 'Your account is not registered.' };
    const ans = String(answer || '').trim().toLowerCase();
    if (DR_REVIEW_ANSWERS.indexOf(ans) < 0) return { success: false, error: 'Answer Resolved or Still open.' };
    const cm = drCommentInput_(ans === 'resolved' ? comment : '');
    if (cm.error) return { success: false, error: cm.error };
    const sh = getOrCreateDeptRequestsSheet_();
    const first = drFindRowByReqId_(sh, requestId);
    if (!first) return { success: false, error: 'Request not found.' };
    if (!drCanAct_(emp, first.row))
      return { success: false, error: 'Only the sender, a member of the receiving department, or a manager can answer this.' };
    const id = String(first.row[DR.REQ_ID]);
    const who = emp.email || getActiveUserEmail_() || '';
    let reason = '', res = null;
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const hit = drFindRowByReqId_(sh, id);   // re-read under the lock
      if (!hit || drStatus_(hit.row) !== 'open' || String(hit.row[DR.REPLY_VERDICT] || '').trim().toLowerCase() !== 'needs-look')
        return { success: false, stale: true, error: 'This reply was already answered — the list will refresh.' };
      reason = drReplyReasonOf_(hit.row);
      if (ans === 'open') {
        hit.row[DR.REPLY_VERDICT] = 'kept-open';
        sh.getRange(hit.rowIndex, DR.REPLY_VERDICT + 1).setValue(sheetSafe_('kept-open'));
      } else {
        // F41 (cycle 26): the resolve FIRST, under this same lock — the answer
        // row below is written only for a request that is now resolved. (The
        // shared writer: Status, ResolvedAt/By, via 'app'.)
        res = drResolveRowLocked_(sh, id, who, 'app', null, cm.comment);
        if (!res.found) return { success: false, error: 'Request not found.' };
        if (res.refusal) return { success: false, error: res.refusal, needsComment: !!res.needsComment };   // urgent, no comment: still open, still held
      }
      appendRowsSafe_(getOrCreateDeptReplyReviewsSheet_(), sheetSafeRows_([[drNowTs_(), id, reason, ans, emp.email || '']]));
      drBumpCacheGen_();
    } finally { lock.releaseLock(); }
    let reply = null;
    if (res) reply = drSendResolvedReply_(res, drResolverLabel_(emp.name, who));   // DR1 — after the lock (g34)
    pendingTasksBust_(String(first.row[DR.BY_ID] || ''));
    pendingTasksBust_(emp.id);
    try { writeAuditLog_(emp, 'DeptReplyLookAnswered', '', '', false, 0, 'reqId=' + id + '; reason=' + (reason || 'unrecorded') + '; answer=' + ans); } catch (e) {}
    return { success: true, answer: ans, reason: reason, reply: reply,
      replyNote: [drResolvedReplyNote_(reply), drCommentNote_(res, reply)].filter(Boolean).join(' '),
      comment: res && res.comment && res.commentKept ? { text: res.comment, by: who, at: mailStampNow_() } : null,
      commentLost: !!(res && res.comment && !res.commentKept) };
  } catch (err) { return { success: false, error: err.message }; }
}
/** PURE (Node-pinned) — the review report from the answer rows and the open
 *  'needs-look' rows: per reason, how many are waiting, how many people
 *  answered Resolved (the rule held back a reply that HAD finished the
 *  request) and Still open (the rule was right), and the override share.
 *  `reviews` = [{ms, reason, answer}], `openReasons` = [reason], `sinceMs`. */
function drReplyReviewReport_(reviews, openReasons, sinceMs) {
  const by = {};
  Object.keys(DR_REPLY_REASONS).concat(['']).forEach(function (k) {
    by[k] = { reason: k, label: DR_REPLY_REASONS[k] || 'reason not recorded (held before the reason was kept)', waiting: 0, resolved: 0, open: 0 };
  });
  (openReasons || []).forEach(function (k) { (by[k] || by['']).waiting++; });
  (reviews || []).forEach(function (r) {
    if (!(Number(r.ms) >= Number(sinceMs || 0))) return;
    const b = by[r.reason] || by[''];
    if (r.answer === 'resolved') b.resolved++; else if (r.answer === 'open') b.open++;
  });
  return Object.keys(by).map(function (k) { return by[k]; }).filter(function (b) { return b.waiting || b.resolved || b.open; })
    .map(function (b) {
      const n = b.resolved + b.open;
      b.answered = n;
      b.overridePct = n ? Math.round(100 * b.resolved / n) : null;   // null: no answers yet — never "0%"
      return b;
    });
}
/** Admin — the reply scan's review report (Admin → System). Admin-gated before
 *  any read; read-only. The answers over DR_REVIEW_REPORT_DAYS, the waiting
 *  rows over the request tab's tail. A failed read is an {error}, never an
 *  empty report (g53). */
function getDeptReplyReviewStats() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const sinceMs = Date.now() - DR_REVIEW_REPORT_DAYS * 86400000;
    const reviews = [];
    const rsh = getDeptRequestsSS_().getSheetByName(DR_REVIEWS_TAB);
    if (rsh && rsh.getLastRow() >= 2) {
      rsh.getRange(2, 1, rsh.getLastRow() - 1, DR_REVIEWS_HEADERS.length).getValues().forEach(function (v) {
        const ms = (v[0] instanceof Date) ? v[0].getTime() : (parseTimestampMs_(String(v[0] || ''), CONFIG.TIMEZONE) || 0);
        reviews.push({ ms: ms, reason: String(v[2] || '').trim().toLowerCase(), answer: String(v[3] || '').trim().toLowerCase() });
      });
    }
    const sh = getOrCreateDeptRequestsSheet_();
    const last = sh.getLastRow();
    const open = [];
    if (last >= 2) {
      const first = Math.max(2, last - DR_MAX_SCAN + 1);
      sh.getRange(first, 1, last - first + 1, DR_HEADERS.length).getValues().forEach(function (r) {
        if (r[DR.REQ_ID] && drStatus_(r) === 'open' && String(r[DR.REPLY_VERDICT] || '').trim().toLowerCase() === 'needs-look') open.push(drReplyReasonOf_(r));
      });
    }
    return { rows: drReplyReviewReport_(reviews, open, sinceMs), days: DR_REVIEW_REPORT_DAYS, flagOn: !!getFlag_('deptReplyResolve') };
  } catch (err) { return { error: err.message }; }
}
function drCacheGen_() {
  try { return CacheService.getScriptCache().get('dr_gen_v1') || '0'; } catch (_) { return '0'; }
}
function drBumpCacheGen_() {
  try { CacheService.getScriptCache().put('dr_gen_v1', String(Date.now()), 21600); } catch (_) {}
}
/** PURE (Node-pinned) — the per-department aggregate over the request items
 *  `getDeptRequests` built. Counts a multi-dept request under EACH component
 *  department (F cycle-8 M-5). Response-time figures (avg / median) come ONLY
 *  from rows resolved through the department email's link (`resolvedVia ===
 *  'email'`): a tracker "Mark resolved" is a manual clear (`manualResolved`),
 *  and a row resolved before the source was recorded (`untrackedResolved`) is
 *  excluded by operator decision (2026-09-10) — both are REPORTED as counts,
 *  never silently dropped (INV-187). `timed` is the sample size behind the
 *  two figures, so a department whose every resolve was manual reads "—" with
 *  the reason beside it. Open rows: `open` + `overdueOpen` (slaStatus). */
function drDeptStats_(items, slaCfg) {
  const byDept = {};
  (items || []).forEach(function (it) {
    const parts = drSplitDepts_(it.toDept);
    (parts.length ? parts : [it.toDept || '—']).forEach(function (k) {
      if (!byDept[k]) byDept[k] = { dept: k, open: 0, resolved: 0, overdueOpen: 0, unanswered: 0, manualResolved: 0, untrackedResolved: 0, durations: [] };
      const b = byDept[k];
      if (it.resolvedVia === 'expired') b.unanswered++;   // 28post Batch A: closed for its age — neither open nor resolved
      else if (it.status === 'resolved') {
        b.resolved++;
        if (it.resolvedVia === 'app' || it.resolvedVia === 'self' || it.resolvedVia === 'copy') b.manualResolved++;   // RES-1: the sender's own click is manual too; F55: so is a copy's
        else if (it.resolvedVia !== 'email' && it.resolvedVia !== 'reply') b.untrackedResolved++;   // 22post D: a reply is a response time
        else if (it.elapsedMin != null) b.durations.push(it.elapsedMin);
      } else { b.open++; if (it.slaStatus === 'overdue') b.overdueOpen++; }
    });
  });
  return Object.keys(byDept).map(function (k) {
    const b = byDept[k];
    b.durations.sort(function (x, y) { return x - y; });
    const avg = b.durations.length ? Math.round(b.durations.reduce(function (s, x) { return s + x; }, 0) / b.durations.length) : null;
    const med = medianWhole_(b.durations);   // DR-3: a true median
    return { dept: b.dept, open: b.open, resolved: b.resolved, overdueOpen: b.overdueOpen, unanswered: b.unanswered,
             manualResolved: b.manualResolved, untrackedResolved: b.untrackedResolved, timed: b.durations.length,
             slaDays: getDeptRequestSla_(b.dept, slaCfg), avgMinutes: avg, medianMinutes: med };   // M6: working days
  }).sort(function (a, b) { return b.open - a.open; });
}
/** PURE (Node-pinned) — E1 (operator 2026-10-27): the departments whose
 *  replies are running late, for the ONE manager Needs-you item. A department
 *  counts when at least a quarter of its OPEN requests are past their SLA
 *  (working days, M6) AND more than three are — so one stale request in a
 *  quiet department never raises it. Worst share first. `deptStats` is
 *  drDeptStats_'s output; a malformed row is skipped, never counted. */
const DR_LATE_SHARE = 0.25;
const DR_LATE_MIN = 4;   // "more than 3"
function drLateDepartments_(deptStats) {
  return (deptStats || []).filter(function (d) {
    const open = Number(d && d.open) || 0, late = Number(d && d.overdueOpen) || 0;
    return open > 0 && late >= DR_LATE_MIN && late / open >= DR_LATE_SHARE;
  }).map(function (d) { return { dept: String(d.dept), late: Number(d.overdueOpen), open: Number(d.open) }; })
    .sort(function (a, b) { return (b.late / b.open) - (a.late / a.open) || b.late - a.late; });
}
function getDeptRequests() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Your account is not registered.' };
    const drCache = CacheService.getScriptCache();
    const drCacheKey = 'dept_req_v5:' + emp.id + ':' + drCacheGen_();
    try { const hit = drCache.get(drCacheKey); if (hit) return JSON.parse(hit); } catch (_) {}
    // Bounded tail read — never the whole sheet. Rows append chronologically, so
    // the most-recent DR_MAX_SCAN rows are the relevant ones for the list/aggregate.
    // (resolveDeptRequest / markDeptRequestResolved_ keep their FULL scans so an
    // old token still resolves — only this LIST read is bounded; F1/A4.)
    const sh = getOrCreateDeptRequestsSheet_();
    const lastRow = sh.getLastRow();
    const firstData = Math.max(2, lastRow - DR_MAX_SCAN + 1);
    const numRows = lastRow - firstData + 1;
    const rows = numRows > 0 ? sh.getRange(firstData, 1, numRows, DR_HEADERS.length).getValues() : [];
    const truncated = (lastRow - 1) > DR_MAX_SCAN;   // data rows exceed the cap
    const mine = [], all = [];
    // CreatedAt/ResolvedAt are written in the ISO 'T' form (drNowTs_) so Sheets
    // keeps them as strings — but tolerate a legacy space-form row that Sheets
    // coerced to a Date (the AuditLog/TO.SUBMITTED_AT coercion gotcha).
    const parseMs = function (v) {
      if (v instanceof Date) return v.getTime();
      const ms = parseTimestampMs_(String(v || ''), CONFIG.TIMEZONE);
      return ms || null;
    };
    const fmtTs = function (ms) {
      return ms ? Utilities.formatDate(new Date(ms), CONFIG.TIMEZONE, 'MMM d, yyyy h:mm a') : '';
    };
    // SLA config read ONCE (not per row); each item carries slaDays + slaStatus
    // (ontime/atrisk/overdue) — for open rows it's current age, for resolved rows
    // whether resolution beat the SLA (v2 phase 3). M6: the days become business
    // hours through the one business window (drSlaBizHours_).
    const slaCfg = getDeptRequestSlaConfig_();
    const dayHours = drBusinessDayHours_();
    const marks = rows.length ? drSendMarks_() : { urgent: {}, sentAgain: {} };   // 28post Batch 3; FO-28-91
    const urgentSet = marks.urgent;
    const closeDays = drAutoCloseDays_().days;   // 28post Batch A
    for (let i = 0; i < rows.length; i++) {   // i=0: tail slice has no header row
      const r = rows[i];
      if (!r[DR.REQ_ID]) continue;
      const createdMs = parseMs(r[DR.CREATED_AT]);
      // F8 (cycle 16): NORMALIZE the status once. This line used to compare the
      // RAW cell (`r[DR.STATUS] === 'resolved'`) while every other line in this
      // function went through `String(r[DR.STATUS] || 'open')`, so a
      // whitespace-padded cell made the two disagree: the item's `status` read
      // 'resolved ' (so it was excluded from `incoming` and from `allOpen`) but
      // this test was false, so `deptStats` counted it as OPEN. The INV-167 /
      // INV-183 whitespace class on a third column.
      const status = drStatus_(r);
      const isResolved = (status === 'resolved');
      const resolvedMs = isResolved ? parseMs(r[DR.RESOLVED_AT]) : null;
      // F8: a row marked resolved whose ResolvedAt is blank or unparseable has
      // an UNKNOWN resolution time, not "however long it has been since it was
      // created". The old fallthrough pushed that ever-growing age into
      // deptStats.durations, so one such row inflated a department's average
      // and median resolution time a little more every day. Reachable if a
      // write fails between markDeptRequestResolved_'s two setValue calls, or
      // via a manual sheet edit.
      const elapsedMin =
        isResolved
          ? ((resolvedMs && createdMs) ? Math.round((resolvedMs - createdMs) / 60000) : null)
          : (createdMs ? Math.round((Date.now() - createdMs) / 60000) : null);
      // Operator 2026-08-31 — BUSINESS elapsed (weekends + US holidays and
      // out-of-hours excluded) is what the SLA now bands on. The wall-clock
      // figure rides along as `elapsedWallMin` so nothing that used to be
      // readable disappears, but a request that sat over a weekend must not
      // read as breached when nobody was on shift to answer it. Null (a corrupt
      // stamp pair, or a resolved row with no ResolvedAt — the F8 case) stays
      // null: drSlaStatus_ already renders an unknown elapsed as no verdict.
      const elapsedBizMin = isResolved
        ? ((resolvedMs && createdMs) ? businessMinutesBetween_(createdMs, resolvedMs) : null)
        : (createdMs ? businessMinutesBetween_(createdMs, Date.now()) : null);
      const slaDays = drSlaForToDept_(String(r[DR.TO_DEPT] || ''), slaCfg);   // F(cycle-8 M-5): strictest across a multi-dept send; M6: working days
      // Operator 2026-09-10: only an EMAIL-link resolution is a RESPONSE time.
      // A tracker "Mark resolved" ('app') is a manual clear, and a row resolved
      // before the source was recorded ('') cannot be told apart from one —
      // both read as UNTIMED (null, INV-187), so every consumer (the per-dept
      // fold, the client median, the card) excludes them by the same null
      // guard. `resolvedVia` rides beside it so the exclusion is visible.
      const resolvedVia = isResolved ? drResolvedVia_(r) : '';
      const timed = !isResolved || resolvedVia === 'email' || resolvedVia === 'reply';   // 22post D: the department's reply is a response time
      const replyVerdictRaw = String(r[DR.REPLY_VERDICT] || '').trim().toLowerCase();
      const item = {
        requestId: String(r[DR.REQ_ID]), byName: String(r[DR.BY_NAME] || ''),
        toDept: String(r[DR.TO_DEPT] || ''), createdAt: fmtTs(createdMs),
        createdMs: createdMs || null,   // 22post A-6: the client's date sort + range filter
        // F8: the NORMALIZED status, so every downstream consumer (the
        // `incoming` filter, `deptStats`, `allOpen`, the client's chips) reads
        // the same value a padded/mixed-case cell would otherwise split.
        status: status, resolvedAt: fmtTs(resolvedMs),
        urgent: !!urgentSet[String(r[DR.REQ_ID]).trim()],   // 28post Batch 3: marked, listed first, resolved with a comment
        resolvedBy: isResolved ? String(r[DR.RESOLVED_BY] || '') : '', label: String(r[DR.LABEL] || ''),
        // Operator testing note 6: the collapsed card's subject is
        // "<label> · <patient & trx>" — a legacy row reads '' and renders
        // the label alone (the client guards on it).
        patientTrx: String(r[DR.PATIENT_TRX] || '').slice(0, DR_PATIENT_TRX_MAX),
        // `elapsedMin` is the BUSINESS figure (what the tracker and the SLA
        // read); the raw wall-clock span is kept beside it, both for the
        // "N wall-clock" secondary line and so the change is auditable.
        resolvedVia: resolvedVia,
        elapsedMin: (timed && elapsedBizMin != null) ? elapsedBizMin : null,
        elapsedWallMin: timed ? elapsedMin : null,
        slaDays: slaDays, slaStatus: drSlaStatus_(elapsedBizMin, drSlaBizHours_(slaDays, dayHours)),
        slaBusiness: true,
        // 22post D — reply tracking. `threadTracked`: the send recorded a
        // thread the hourly scan can read (older rows cannot be). The verdict
        // is the scan's last reading ('needs-look' shows on an open card);
        // `resolvedMs` orders the Recently resolved list.
        threadTracked: !!String(r[DR.THREAD_ID] || '').trim(),
        replyVerdict: DR_REPLY_VERDICTS.indexOf(replyVerdictRaw) >= 0 ? replyVerdictRaw : '',
        // E4 (ST1): why the scan held a reply back — the label, never the text.
        replyReason: drReplyReasonOf_(r),
        replyReasonLabel: DR_REPLY_REASONS[drReplyReasonOf_(r)] || '',
        repliedAt: fmtTs(parseMs(r[DR.REPLIED_AT])),
        repliedMs: parseMs(r[DR.REPLIED_AT]) || null,   // E4: "Replies to check" orders by it (repliedAt is a display string)
        reopenedAt: fmtTs(parseMs(r[DR.REOPENED_AT])),
        resolvedMs: resolvedMs || null,
        closesInDays: drClosesInDays_(drCloseAtMs_(r, closeDays, urgentSet, marks.sentAgain), Date.now()),   // 28post Batch A — null unless it is close
      };
      all.push(item);
      if (String(r[DR.BY_ID]).trim() === emp.id) mine.push(item);
    }
    // 22post A-6: open first, then NEWEST first — the list cap keeps the newest
    // rather than the oldest-appended rows (the client re-sorts on request).
    // 28post Batch 3: every open list puts its urgent requests first, so the
    // cap never cuts one off.
    mine.sort(drUrgentFirst_(drNewestOpenFirst_));
    // Departments the composer can target — only those with a resolvable email.
    const deptMap = getDepartmentEmails_() || {};
    const departments = Object.keys(deptMap).filter(function (d) { return !!deptMap[d]; });
    // DeptRequests v2 — the "Incoming" inbox: OPEN requests addressed to a
    // department the caller staffs (roster column N). PHI-free (requester name +
    // label + age). A rep on no dept desk gets []. Managers also get allOpen below.
    const myDepts = empDepartments_(emp);
    const myDeptsLc = {};
    myDepts.forEach(function (d) { myDeptsLc[String(d).toLowerCase()] = true; });
    // F(cycle-8 M-5): a multi-dept send matches the inbox of EACH component
    // department (whole-string kept for back-compat with single-dept rows).
    const incoming = myDepts.length
      ? all.filter(function (it) {
              if (it.status !== 'open') return false;
              if (myDeptsLc[String(it.toDept).toLowerCase().trim()]) return true;
              return drSplitDepts_(it.toDept).some(function (d) { return myDeptsLc[d.toLowerCase()]; });
            })
            .sort(drUrgentFirst_(function (a, b) { return (b.elapsedMin || 0) - (a.elapsedMin || 0); }))
      : [];
    // F18 (cycle 12): the three lists were silently `.slice(0, 100)`'d with no
    // signal, so a 240-request backlog rendered as exactly 100 and read as the
    // complete picture — the F2 class (a bounded reader must say it is bounded).
    // `truncated` above covers the SCAN cap; these cover the LIST caps.
    const result = { mine: mine.slice(0, DR_LIST_CAP), isManager: !!emp.isManager,
                     departments: departments, myDepts: myDepts,
                     incoming: incoming.slice(0, DR_LIST_CAP), truncated: truncated,
                     listCap: DR_LIST_CAP, mineTotal: mine.length,
                     incomingTotal: incoming.length, autoCloseDays: closeDays };
    // 28post Batch A — the caller's OWN requests closed lately with no
    // confirmation. They were sent long ago, so the lists' 30-day range hides
    // them; the page names them so a closing is never silent to its sender.
    const closedSince = Date.now() - DR_REOPEN_WINDOW_DAYS * 86400000;
    const closedMine = mine.filter(function (it) { return it.resolvedVia === 'expired' && it.resolvedMs >= closedSince; })
      .sort(function (a, b) { return b.resolvedMs - a.resolvedMs; });
    result.closedMine = closedMine.slice(0, DR_CLOSED_SHOWN);
    result.closedMineTotal = closedMine.length;
    // 22post D — "Recently resolved": the requests the caller may REOPEN that
    // are not their own (My requests already lists those): resolved within
    // DR_REOPEN_WINDOW_DAYS and addressed to a department the caller staffs,
    // or any department for a manager. Newest resolution first.
    const reopenSince = Date.now() - DR_REOPEN_WINDOW_DAYS * 86400000;
    const mineIds = {};
    mine.forEach(function (it) { mineIds[it.requestId] = 1; });
    const recent = all.filter(function (it) {
      if (it.status !== 'resolved' || !it.resolvedMs || it.resolvedMs < reopenSince) return false;
      if (mineIds[it.requestId]) return false;
      if (emp.isManager) return true;
      if (myDeptsLc[String(it.toDept).toLowerCase().trim()]) return true;
      return drSplitDepts_(it.toDept).some(function (d) { return myDeptsLc[d.toLowerCase()]; });
    }).sort(function (a, b) {   // 28post Batch A: a night's closings never push the real resolves past the cap
      return (a.resolvedVia === 'expired' ? 1 : 0) - (b.resolvedVia === 'expired' ? 1 : 0) || (b.resolvedMs || 0) - (a.resolvedMs || 0);
    });
    result.recentResolved = recent.slice(0, DR_LIST_CAP);
    result.recentResolvedTotal = recent.length;
    result.reopenDays = DR_REOPEN_WINDOW_DAYS;
    if (emp.isManager) {
      result.deptStats = drDeptStats_(all, slaCfg);
      result.teamKpis = drTeamKpis_(all);   // 22post A-7: managers' summary cards are team-wide
      const allOpenSorted = all.filter(function (it) { return it.status === 'open'; })
        .sort(drUrgentFirst_(function (a, b) { return (b.elapsedMin || 0) - (a.elapsedMin || 0); }));
      result.allOpen = allOpenSorted.slice(0, DR_LIST_CAP);
      result.allOpenTotal = allOpenSorted.length;
    }
    try {
      const payload = JSON.stringify(result);
      if (payload.length <= 90000) drCache.put(drCacheKey, payload, DR_RESULT_CACHE_TTL);
    } catch (_) {}
    return result;
  } catch (err) { return { error: err.message }; }
}
/** PURE (22post A-6) — open before resolved, then newest first; an undated
 *  row sorts after the dated ones in its group. */
function drNewestOpenFirst_(a, b) {
  if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
  const am = a.createdMs || 0, bm = b.createdMs || 0;
  return bm - am;
}
/** PURE (22post A-7) — the team-wide summary a manager's cards show, over every
 *  request in the scanned window. The median counts TIMED resolves only (an
 *  email-link resolve carries a reply time; an in-app one does not — the
 *  note #3 rule the rep's own strip applies). */
function drTeamKpis_(items) {
  let open = 0, overdue = 0, resolved = 0, manual = 0, unanswered = 0;
  const mins = [];
  (items || []).forEach(function (it) {
    if (it.resolvedVia === 'expired') unanswered++;   // 28post Batch A
    else if (it.status === 'resolved') {
      resolved++;
      if (it.resolvedVia === 'app' || it.resolvedVia === 'self' || it.resolvedVia === 'copy') manual++;   // RES-1; F55
      else if (it.elapsedMin != null) mins.push(it.elapsedMin);
    } else {
      open++;
      if (it.slaStatus === 'overdue') overdue++;
    }
  });
  mins.sort(function (a, b) { return a - b; });
  return { open: open, overdue: overdue, resolved: resolved, total: (items || []).length, unanswered: unanswered,
           medianMin: medianWhole_(mins), manualCount: manual };   // DR-3
}
// ── 28post Batch A (operator 2026-12-29): closing requests nobody answered ──
// A request is the RECEIVING department's to answer, and nothing ended one that
// never was: it stayed open and late for good, and the daily past-SLA mail grew
// by every one of them. Now an open request with no answer for N days is closed
// as "no confirmation" — nightly by itself, or by a manager for everything past
// an age. Never closed: an URGENT request, and one whose reply waits for a
// person ("Replies to check" — the department did answer; g159). The days count
// from the send, or from a later reopen or reply. Closing sends no email.

/** The stored setting: { days, source, unreadable }. A value that is not one
 *  the editor could have saved reads as OFF — closing on a guess is the wrong
 *  way to fail. */
function drAutoCloseDays_() {
  const raw = PropertiesService.getScriptProperties().getProperty('DR_AUTO_CLOSE_DAYS');
  if (raw == null || String(raw).trim() === '') return { days: DR_AUTO_CLOSE_SEED, source: 'default', unreadable: false };
  const v = drCloseDaysInput_(raw, true);
  return v.error ? { days: 0, source: 'stored', unreadable: true } : { days: v.days, source: 'stored', unreadable: false };
}
/** PURE (Node-pinned) — a typed number of days: { days } or { error }. */
function drCloseDaysInput_(v, zeroIsOff) {
  const s = String(v == null ? '' : v).trim(), n = Number(s);
  if (zeroIsOff && s === '0') return { days: 0 };
  if (!/^\d+$/.test(s) || n < DR_CLOSE_DAYS_MIN || n > DR_CLOSE_DAYS_MAX) {
    return { error: 'Enter a whole number of days from ' + DR_CLOSE_DAYS_MIN + ' to ' + DR_CLOSE_DAYS_MAX + (zeroIsOff ? ', or 0 to turn it off.' : '.') };
  }
  return { days: n };
}
/** PURE (Node-pinned) — THE closing rule: when this request closes, in ms, or
 *  null for one that never does (not open, urgent, a reply waiting for a
 *  person, no readable send time, or `days` 0). The page's warning, the mail,
 *  the nightly job and the managers' button all ask it. Counted from the
 *  latest of the send, a re-send (`sentAgain`, drSendMarks_ — FO-28-91), a
 *  reopen and a reply. */
function drCloseAtMs_(row, days, urgentSet, sentAgain) {
  if (!(days > 0) || drStatus_(row) !== 'open') return null;
  if ((urgentSet || {})[String(row[DR.REQ_ID] || '').trim()]) return null;
  if (String(row[DR.REPLY_VERDICT] || '').trim().toLowerCase() === 'needs-look') return null;
  const sent = drCellMs_(row[DR.CREATED_AT]);
  if (!sent) return null;
  return Math.max(sent, (sentAgain || {})[String(row[DR.REQ_ID] || '').trim()] || 0,
    drCellMs_(row[DR.REOPENED_AT]) || 0, drCellMs_(row[DR.REPLIED_AT]) || 0) + days * 86400000;
}
/** PURE (Node-pinned) — whole days left before it closes, 0 = tonight; null
 *  when it does not close, or not within DR_CLOSE_WARN_DAYS. */
function drClosesInDays_(closeAtMs, nowMs) {
  if (closeAtMs == null) return null;
  const left = Math.max(0, Math.ceil((closeAtMs - nowMs) / 86400000));
  return left <= DR_CLOSE_WARN_DAYS ? left : null;
}
/** PURE (Node-pinned) — the requests an age closes: `rows` are the tab's data
 *  rows, the first at sheet row 2. `close` = [{ rowIndex, id, byId, dept }] in
 *  sheet order; `urgent` / `waiting` = how many past the age stay open, by why. */
function drClosePlan_(rows, days, urgentSet, nowMs, sentAgain) {
  const out = { close: [], byDept: [], urgent: 0, waiting: 0 };
  const by = {};
  (rows || []).forEach(function (r, i) {
    const id = String(r[DR.REQ_ID] || '').trim();
    if (!id || drStatus_(r) !== 'open') return;
    const at = drCloseAtMs_(r, days, urgentSet, sentAgain);
    if (at == null) {
      const plain = r.slice(); plain[DR.REPLY_VERDICT] = '';
      const age = drCloseAtMs_(plain, days, {}, sentAgain);   // old enough, but kept for one of the two reasons
      if (age != null && age <= nowMs) out[(urgentSet || {})[id] ? 'urgent' : 'waiting']++;
      return;
    }
    if (at > nowMs) return;
    const dept = String(r[DR.TO_DEPT] || '').trim() || '—';
    out.close.push({ rowIndex: i + 2, id: id, byId: String(r[DR.BY_ID] || '').trim(), dept: dept });
    by[dept] = (by[dept] || 0) + 1;
  });
  out.byDept = Object.keys(by).map(function (k) { return { dept: k, n: by[k] }; })
    .sort(function (a, b) { return b.n - a.n || (a.dept < b.dept ? -1 : 1); });
  return out;
}
/** Every data row — the whole tab, not the list's tail: the oldest are the point. */
function drAllRows_(sh) {
  const last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, DR_HEADERS.length).getValues();
}
/** Close up to DR_CLOSE_CHUNK requests older than `days`, under one lock:
 *  { closed: [{id, byId, dept}], left }. The plan is made INSIDE the lock, so
 *  one answered a moment ago is not closed. One write per column over every row
 *  (a RangeList), Status LAST — a write that fails part-way leaves them open. */
function drCloseOlderThan_(days, byLabel) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let batch = [], left = 0;
  try {
    const sh = getOrCreateDeptRequestsSheet_();
    const marks = drSendMarks_();
    const plan = drClosePlan_(drAllRows_(sh), days, marks.urgent, Date.now(), marks.sentAgain);
    batch = plan.close.slice(0, DR_CLOSE_CHUNK);
    left = plan.close.length - batch.length;
    if (!batch.length) return { closed: [], left: 0 };
    const runs = qaRowRuns_(batch.map(function (x) { return x.rowIndex; }), 0);
    const cells = drResolveCells_(byLabel, 'expired', drNowTs_());
    cells.slice(1).concat([cells[0]]).forEach(function (c) {
      const col = String.fromCharCode(65 + c[0]);   // the columns written all sit before Z
      sh.getRangeList(runs.map(function (x) { return col + x[0] + ':' + col + x[1]; })).setValue(sheetSafe_(c[1]));
    });
    SpreadsheetApp.flush();   // before the lock goes: the next reader must see them closed
    drBumpCacheGen_();
  } finally { lock.releaseLock(); }
  return { closed: batch, left: left };
}
/** PURE — one closing's audit note (ids only). */
function drCloseAuditNote_(days, closed) {
  return 'days=' + days + '; closed=' + closed.length + '; reqIds=' + closed.map(function (x) { return x.id; }).join(',');
}
/** Nightly (runNightlyPurges): close what the setting's age has passed. A
 *  trigger handler is reachable from the page, so it is gated (g26). */
function closeExpiredDeptRequests() {
  assertManagerCaller_('closeExpiredDeptRequests');
  return runAutomationJob_('DeptRequestAutoClose', function () {
    const cfg = drAutoCloseDays_();
    if (cfg.unreadable) return { outcome: automationOutcome_('failed', 'the stored number of days (DR_AUTO_CLOSE_DAYS) is not one the app understands, so nothing was closed — set it again in Admin → Config') };
    if (!cfg.days) return { outcome: automationOutcome_('ok') };
    let closed = 0, left = 0;
    for (let i = 0; i < DR_CLOSE_CHUNKS_PER_RUN; i++) {
      const r = drCloseOlderThan_(cfg.days, DR_CLOSE_BY);
      left = r.left;
      if (r.closed.length) {
        closed += r.closed.length;
        writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'DeptRequestsClosed', '', '', false, 0, drCloseAuditNote_(cfg.days, r.closed));
      }
      if (!left) break;
    }
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'DeptRequestAutoClose', '', '', false, 0, 'days=' + cfg.days + '; closed=' + closed + '; left=' + left);
    return { closed: closed, left: left, outcome: automationOutcome_('ok') };
  });
}
/** Manager-gated — what "Close old requests" would close, nothing written:
 *  { days, count, byDept: [{dept, n}], urgent, waiting }. */
function previewOldDeptRequests(days) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const v = drCloseDaysInput_(days, false);
    if (v.error) return { error: v.error };
    const marks = drSendMarks_();
    const plan = drClosePlan_(drAllRows_(getOrCreateDeptRequestsSheet_()), v.days, marks.urgent, Date.now(), marks.sentAgain);
    return { days: v.days, count: plan.close.length, byDept: plan.byDept, urgent: plan.urgent, waiting: plan.waiting };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated — close one chunk of them; the page calls again while `left`
 *  is not 0, so a large clean-up never outlives one execution. */
function closeOldDeptRequests(days) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
    const v = drCloseDaysInput_(days, false);
    if (v.error) return { success: false, error: v.error };
    const by = emp.email || getActiveUserEmail_() || '';
    const r = drCloseOlderThan_(v.days, by);
    if (r.closed.length) {
      try { writeAuditLog_(emp, 'DeptRequestsClosed', '', '', false, 0, drCloseAuditNote_(v.days, r.closed), by); } catch (e) {}
      pendingTasksBust_(emp.id);
    }
    return { success: true, closed: r.closed.length, left: r.left };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Admin-gated — store the automatic closing's days (0 = off). Whole-value
 *  card: a change saved meanwhile refuses by name (F15). */
function saveDeptAutoClose(days, baseline) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    const v = drCloseDaysInput_(days, true);
    if (v.error) return { success: false, error: v.error };
    const w = adminCfgSave_('deptAutoClose', v.days, baseline, {
      write: function (n) { PropertiesService.getScriptProperties().setProperty('DR_AUTO_CLOSE_DAYS', String(n)); } });
    if (w.refusal) return w.refusal;
    drBumpCacheGen_();   // the lists say when each request closes
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0,
      'Dept Requests nobody answers: ' + (v.days ? 'closed after ' + v.days + ' days' : 'never closed automatically'), emp.email);
    return { success: true, days: v.days, stamp: w.stamp };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Admin-gated (INV-136): read the DeptRequests SLA config for the editor —
 *  the per-dept overrides + the default + the known departments. */
// Uncalled by the current Admin UI (reads via getAdminConfig().deptSla) —
// kept by decision as the symmetric read API; see the getFeatureFlags note.
function getDeptRequestSla() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    return drSlaAdminView_();
  } catch (err) { return { error: err.message }; }
}
/** The Admin editor's view of the SLA config — ONE builder for getAdminConfig
 *  and getDeptRequestSla (M6): working days, the business-day length they
 *  convert through, and whether the stored map is still the pre-M6 hours map. */
function drSlaAdminView_() {
  const full = getDeptRequestSlaConfigFull_();
  return { defaultDays: CONFIG.CALL_NOTES.DR_SLA_DEFAULT_DAYS || 2, targets: full.map, legacy: full.legacy,
           businessDayHours: drBusinessDayHours_(), departments: Object.keys(getDepartmentEmails_() || {}) };
}
/** Admin-gated (INV-136 / INV-57 family): persist the per-dept SLA target map to
 *  Script Property DR_SLA_TARGETS. Each value is WORKING DAYS 0.5–30 in half
 *  days (M6); unknown depts and entries equal to the default are dropped (keeps
 *  the map lean). Stored with `_unit: 'days'`, which retires a legacy hours map.
 *  Writes an AdminConfigChange audit row. */
function saveDeptRequestSla(map, baseline) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (map == null || typeof map !== 'object' || Array.isArray(map)) return { success: false, error: 'Invalid SLA map.' };
    const validDepts = {};
    Object.keys(getDepartmentEmails_() || {}).forEach(function (d) { validDepts[String(d).toLowerCase().trim()] = d; });
    const def = CONFIG.CALL_NOTES.DR_SLA_DEFAULT_DAYS || 2;
    const clean = {};
    for (const k in map) {
      const canon = validDepts[String(k).toLowerCase().trim()];
      if (!canon) continue;                          // drop unknown departments
      const d = Number(map[k]);
      if (!(d > 0)) continue;                         // blank/0 → fall back to default (omit)
      if (d > 30 || Math.round(d * 2) !== d * 2) return { success: false, error: 'SLA for "' + canon + '" must be 0.5–30 working days, in half days.' };
      if (d === def) continue;                        // equals default → omit (lean map)
      clean[canon] = d;
    }
    // F15 (Cycle 28): a department's target is merged by name onto the stored map.
    const w = adminCfgSave_('deptSla', clean, baseline, { merge: 'map', current: function () { return getDeptRequestSlaConfigFull_().map; },
      write: function (v) { propSetBounded_('DR_SLA_TARGETS', JSON.stringify(Object.assign({ _unit: 'days' }, v)), { hint: 'remove an override' }); } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0,
      'Updated Dept-Request SLA targets (' + Object.keys(w.value).length + ' override(s)' + (w.merged ? ', merged with a change saved meanwhile' : '') + ')', emp.email);
    return { success: true, targets: w.value, stamp: w.stamp, merged: w.merged };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Daily manager-tz reminder of OPEN department requests past their SLA — a
 *  PHI-free summary push to MANAGER_EMAILS (the operator chose a manager summary
 *  over per-dept member nudges). Silent when nothing is overdue (the urgent-digest
 *  posture). Top-level trigger handler (assertManagerCaller_ INV-44, best-effort
 *  INV-14, never throws past the catch). Heartbeat-stamped. DeptRequests v2 phase 4. */
/** OPEN dept requests past their resolution SLA (bounded DR tail scan),
 *  factored from sendDeptRequestReminderDigest so the consolidated daily brief
 *  (#2, INV-151) shares ONE computation. Read-only.
 *  Returns [{ dept, byName, label, ageHours, urgent }], the urgent ones first
 *  (FO-28-77). Marks that cannot be read stop the run rather than mail an urgent
 *  request as an ordinary one (drUrgentSet_ throws).
 *  28post Batch A: `isNew` — not yet past its SLA at `sinceMs`, the previous
 *  mailing (absent: every one is new); `closesInDays` as the page shows it. */
function deptRequestsOverdueOpen_(sinceMs) {
  const sh = getOrCreateDeptRequestsSheet_();
  const lastRow = sh.getLastRow();
  const firstData = Math.max(2, lastRow - DR_MAX_SCAN + 1);
  const numRows = lastRow - firstData + 1;
  const rows = numRows > 0 ? sh.getRange(firstData, 1, numRows, DR_HEADERS.length).getValues() : [];
  const slaCfg = getDeptRequestSlaConfig_();
  const dayHours = drBusinessDayHours_();
  const marks = drSendMarks_(), urgent = marks.urgent;
  const closeDays = drAutoCloseDays_().days;
  const overdue = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r[DR.REQ_ID] || drStatus_(r) === 'resolved') continue;
    const cv = r[DR.CREATED_AT];
    const createdMs = (cv instanceof Date) ? cv.getTime() : parseTimestampMs_(String(cv || ''), CONFIG.TIMEZONE);
    if (!createdMs) continue;
    // Operator 2026-08-31 — band on BUSINESS minutes, the same figure the
    // tracker shows. Computing wall-clock here while getDeptRequests computed
    // business elapsed would make the daily digest and the on-screen card
    // disagree about which requests are overdue — the parallel-source class.
    // A null (unusable stamp) is NOT overdue: drSlaStatus_ gives no verdict on
    // an unknown elapsed, and the digest must not invent one.
    const ageMin = businessMinutesBetween_(createdMs, Date.now());
    if (ageMin == null) continue;
    const dept = String(r[DR.TO_DEPT] || '');
    const slaDays = drSlaForToDept_(dept, slaCfg);   // F(cycle-8 M-5)
    if (drSlaStatus_(ageMin, drSlaBizHours_(slaDays, dayHours)) !== 'overdue') continue;
    const wasMin = sinceMs ? (createdMs >= sinceMs ? 0 : businessMinutesBetween_(createdMs, sinceMs)) : 0;
    // M6: the age is BUSINESS time, so it is reported as working days open —
    // "30h open" read as a day and a quarter when it was over three working days.
    overdue.push({ dept: dept || '—', byName: String(r[DR.BY_NAME] || ''),
                   label: String(r[DR.LABEL] || ''), ageHours: Math.round(ageMin / 60),
                   ageDaysLabel: drAgeWorkingDaysLabel_(ageMin, dayHours), slaDays: slaDays,
                   isNew: drSlaStatus_(wasMin, drSlaBizHours_(slaDays, dayHours)) !== 'overdue',
                   closesInDays: drClosesInDays_(drCloseAtMs_(r, closeDays, urgent, marks.sentAgain), Date.now()),
                   urgent: !!urgent[String(r[DR.REQ_ID]).trim()] });
  }
  return overdue.sort(drUrgentFirst_(function () { return 0; }));
}
/** PURE (M6) — business minutes → "3.5 working days open" (to the half day). */
function drAgeWorkingDaysLabel_(bizMin, dayHours) {
  const d = Math.round((Number(bizMin) / 60) / (Number(dayHours) > 0 ? Number(dayHours) : 9) * 2) / 2;
  return d + (d === 1 ? ' working day' : ' working days') + ' open';
}
/** PURE (Node-pinned) — FO-28-77: the word an urgent request leads with in an
 *  email that lists requests ('' for any other). */
function drUrgentWordHtml_(o) {
  return o && o.urgent ? '<strong style="color:' + CN_EMAIL_PALETTE.dangerDeep + ';">URGENT</strong> · ' : '';
}
/** 28post Batch A — the moment of the previous mailing: the last workday
 *  (`day.since`, mailRunPlan_) at `hour` in the managers' timezone. The mark is
 *  the trigger's hour, not the run's own minute, so a run that starts late can
 *  name a request twice but never skip one. 0 when the day is unknown. */
function drSinceMs_(sinceIso, hour, toldMs) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(sinceIso || ''))) return 0;
  const tz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const at = Utilities.parseDate(sinceIso + ' ' + ('0' + hour).slice(-2) + ':00', tz, 'yyyy-MM-dd HH:mm').getTime();
  // FO-28-92: the last telling itself, when it was earlier in that day — the
  // 8 am brief's, read by the 10 am reminder.
  return toldMs > 0 ? Math.min(at, toldMs) : at;
}
/** PURE (Node-pinned; 28post Batch A) — what the past-SLA mail NAMES and what
 *  it only counts. Named: newly late since the last mailing, and every urgent
 *  one (it stays open until a person answers, so it is never folded away).
 *  Counted: the rest, per department, with how many are about to close.
 *  { listed: [item], older: [{ dept, n, closing }], olderTotal, closing }. */
function drOverdueSplit_(overdue) {
  const listed = [], by = {}, order = [];
  let closing = 0;
  (overdue || []).forEach(function (o) {
    if (o.isNew || o.urgent) { listed.push(o); return; }
    if (!by[o.dept]) { by[o.dept] = { dept: o.dept, n: 0, closing: 0 }; order.push(o.dept); }
    by[o.dept].n++;
    if (o.closesInDays != null) { by[o.dept].closing++; closing++; }
  });
  const older = order.sort().map(function (k) { return by[k]; });
  return { listed: listed, older: older, closing: closing, olderTotal: older.reduce(function (n, x) { return n + x.n; }, 0) };
}
/** PURE — "Also still past SLA: 14 — Billing 9 · Shipping 5. 3 of them close
 *  by themselves within 5 days." ('' when nothing older is open). */
function drOlderLine_(split) {
  if (!split || !split.olderTotal) return '';
  return 'Also still past SLA from before: ' + split.olderTotal + ' — ' +
    split.older.map(function (x) { return x.dept + ' ' + x.n; }).join(' · ') + '.' +
    (split.closing ? ' ' + split.closing + ' of them will close within ' + DR_CLOSE_WARN_DAYS + ' days unless the department answers.' : '');
}
function sendDeptRequestReminderDigest() {
  assertManagerCaller_('sendDeptRequestReminderDigest');
  // MAIL-4: a failed read is not "nothing overdue" — a throw is a FAILED
  // outcome (ST2, cycle 25 E1).
  return runAutomationJob_('DeptRequestReminderDigest', function () {
    // 26post R1: not on a weekend or a company holiday. What is overdue then
    // is still overdue on the next workday, so nothing is lost.
    const day = mailRunToday_();
    if (!day.send) { stampDigestLastRun_('deptReqReminder', null, day.why); return mailSkippedOutcome_('sendDeptRequestReminderDigest', day); }
    // #2 (INV-151): while the consolidated daily brief is on, the SLA overdue
    // list rides the 8am brief instead. Stamp the heartbeat first — the
    // trigger ran; a dead trigger stays detectable.
    // F(cycle-8 M-11): suppression requires a LIVE brief heartbeat, not just the flag.
    // F30 (Cycle 28): …for the managers the brief REACHES. One who turned the
    // brief's email off is sent this reminder as before the brief, so the run
    // goes on for them (briefStandDown_ records the rest: 'suppressed' / 'off').
    const stand = briefStandDown_(managerBriefSuppressionActive_({ checkTrigger: true }), getManagerEmails_(), 'deptReqReminder', 'deptReqReminder', null);   // G3
    if (stand.covered.length && !stand.apart.length) {
      stampDigestLastRun_('deptReqReminder');
      stampDigestTold_('deptReqReminder', 'apart');   // FO-28-92: nobody is apart from the brief, so nobody apart is owed
      Logger.log('Dept-request reminder: consolidated into the daily brief.');
      return { outcome: automationOutcome_('ok') };   // ST2: the decision ran clean
    }
    const mgrEmails = stand.apart;
    if (!mgrEmails.length) { Logger.log('No manager emails — skipping dept-request reminder.'); return { outcome: automationOutcome_('idle') }; }
    // 28post Batch A (operator 2026-12-29): the mail NAMES only what became late
    // since the last one, and every urgent request; what was late before is a
    // count. A morning with nothing to name sends nothing — the tracker and the
    // managers' Dashboard still show the rest.
    // FO-28-92 (28post): "the last one" is the last DELIVERED one. Counted from
    // the previous workday, what became late on a day the mail failed was only
    // ever a number in the next one.
    const apartOnly = stand.covered.length > 0;
    const win = digestWindow_('deptReqReminder', day, apartOnly);
    const told = function () { stampDigestTold_('deptReqReminder', apartOnly ? 'apart' : 'all'); };
    const split = drOverdueSplit_(deptRequestsOverdueOpen_(drSinceMs_(win.since, DR_REMINDER_HOUR, win.toldMs)));
    const overdue = split.listed;
    stampDigestLastRun_('deptReqReminder');
    if (!overdue.length) {
      logDigestDelivery_('deptReqReminder', mgrEmails, 'empty', 0,   // G3
        split.olderTotal ? 'nothing newly overdue (' + split.olderTotal + ' from before)' : 'nothing overdue');
      told();
      Logger.log('dept-request reminder: nothing newly overdue.');
      return { outcome: automationOutcome_('ok') };
    }
    const older = drOlderLine_(split);

    const to = notifyKeep_(mgrEmails, 'deptReqReminder', 'deptReqReminder', overdue.length);   // 26post N
    if (!to.length) { told(); return { outcome: automationOutcome_('ok') }; }
    const byDept = {};
    overdue.forEach(function (o) { (byDept[o.dept] = byDept[o.dept] || []).push(o); });
    const depts = Object.keys(byDept).sort();
    const urgentN = overdue.filter(function (o) { return o.urgent; }).length;   // FO-28-77
    const lead = overdue.length + ' department request(s) to look at' + (urgentN ? ', ' + urgentN + ' of them urgent' : '') +
      ': newly past the SLA, or urgent. They are waiting on the department each was sent to.';
    let bodyHtml = '<p style="margin:0 0 10px;">' + esc_(lead) + ' Open Call Notes → Dept Requests for the full list.</p>';
    depts.forEach(function (dept) {
      bodyHtml += '<div style="margin:10px 0 4px;font-weight:700;">' + esc_(dept) + ' (' + byDept[dept].length + ')</div><ul style="margin:0;padding-left:18px;">';
      byDept[dept].slice(0, 25).forEach(function (o) {
        bodyHtml += '<li style="margin:3px 0;">' + drUrgentWordHtml_(o) + esc_(o.label || 'request') + ' — ' + esc_(o.byName || 'unknown') + ' · ' + esc_(o.ageDaysLabel) + '</li>';
      });
      bodyHtml += '</ul>';
    });
    if (older) bodyHtml += '<p style="margin:14px 0 0;">' + esc_(older) + '</p>';
    const textBody = lead + '\n\n' + depts.map(function (dept) {
      return dept + ' (' + byDept[dept].length + '):\n' + byDept[dept].slice(0, 25).map(function (o) {
        return '  • ' + (o.urgent ? DR_URGENT_SUBJECT : '') + (o.label || 'request') + ' — ' + (o.byName || 'unknown') + ' · ' + o.ageDaysLabel;
      }).join('\n');
    }).join('\n\n') + (older ? '\n\n' + older : '') + '\n\nOpen Call Notes → Dept Requests for the full list.';
    try {
      appSendMail_({
        to: to.join(','),
        subject: 'Team Tools — ' + overdue.length + ' department request(s) newly past SLA or urgent',
        body: textBody,
        htmlBody: buildBrandedEmailHtml_('Department requests past SLA', bodyHtml, { tone: 'warn', subLabel: 'Dept Requests' }),
      });
    } catch (mailErr) {
      // MAIL-4 (cycle 23): an undelivered reminder used to reach only the log.
      Logger.log('dept-request reminder send failed: ' + mailErr.message);
      logDigestDelivery_('deptReqReminder', to, 'failed', overdue.length, mailErr.message);   // G3
      return { outcome: automationOutcome_('failed', overdue.length + ' overdue request(s) found but the reminder could not be sent: ' + mailErr.message) };
    }
    logDigestDelivery_('deptReqReminder', to, 'sent', overdue.length, '');   // G3
    told();
    Logger.log('sendDeptRequestReminderDigest: ' + overdue.length + ' overdue emailed to ' + to.length + ' manager(s).');
    return { outcome: automationOutcome_('ok') };
  });
}

// ── DR1 (operator 2026-11-09) — the audit list, "Checked in CRM", and the
// system reply on Mark Resolved. The operator checks a department's requests
// (a list of Close Orders, say) against the CRM: a manager-only list filtered
// by type, department and date, copied as a table or a CSV, with a per-row
// mark recorded in DR_CRM_TAB. And when a person marks a request resolved —
// the email's link or in the app — the app replies on the request's email
// thread so the department and the sender both see it. A request sent before
// thread tracking (22post D) has no thread, so it gets no reply, and the
// person resolving it is told so.

/** PURE (Node-pinned) — the thread a resolved reply goes on: the NEWEST id in
 *  the ThreadId cell (a re-send's thread is the one the department last saw),
 *  or '' for a request sent before thread tracking. */
function drReplyThreadId_(cell) {
  const ids = String(cell == null ? '' : cell).split(/\s+/).filter(Boolean);
  return ids.length ? ids[ids.length - 1] : '';
}
/** PURE (Node-pinned) — who resolved it, as the reply names them: "Name
 *  (address)", the address alone, the name alone, or "someone". */
function drResolverLabel_(name, email) {
  const n = String(name == null ? '' : name).trim(), e = String(email == null ? '' : email).trim();
  if (n && e) return n + ' (' + e + ')';
  return n || e || 'someone';
}
/** PURE (Node-pinned) — the system reply's text and HTML. `info` =
 *  { by, at, via, label }. `via` 'app' reads "in UMS Team Tools"; the email
 *  link's values ('email', 'self', 'copy') read "from the link in the email".
 *  `comment` (28post Batch 2) is quoted under the line, its breaks kept; with
 *  one, the "No further action is needed" sentence goes — the person's own
 *  words may say otherwise, and the app must not contradict them.
 *  Every value is esc_'d (INV-105); nothing of the note rides along — the
 *  thread already carries it. */
function drResolvedReplyParts_(info) {
  const o = info || {};
  const P = CN_EMAIL_PALETTE;
  const what = String(o.label || '').trim() ? 'This ' + String(o.label).trim() + ' request' : 'This request';
  const how = o.via === 'app' ? 'in UMS Team Tools' : 'from the link in the email';
  const by = String(o.by || 'someone'), at = String(o.at || '');
  const comment = String(o.comment || '').trim(), said = 'Comment from ' + by + ':';
  const line = what + ' was marked resolved by ' + by + (at ? ' on ' + at : '') + ' (' + how + ').' + (comment ? '' : ' No further action is needed.');
  const foot = 'This is an automatic message from UMS Team Tools.';
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:' + P.ink + ';line-height:1.5;">' +
      '<p style="margin:0 0 10px;"><span style="color:' + P.accent + ';font-weight:700;">&#10003;</span> ' + esc_(line) + '</p>' +
      (comment ? '<div style="margin:0 0 12px;padding:8px 12px;border-left:3px solid ' + P.accent + ';">' +
        '<div style="font-size:12px;color:' + P.muted + ';margin:0 0 4px;">' + esc_(said) + '</div>' +
        '<div style="overflow-wrap:anywhere;">' + cnNlBr_(esc_(comment)) + '</div></div>' : '') +
      '<p style="margin:0;font-size:11px;color:' + P.muted + ';">' + esc_(foot) + '</p>' +
    '</div>';
  return { text: line + (comment ? '\n\n' + said + '\n' + comment : '') + '\n\n' + foot, html: html };
}
/** PURE (Node-pinned) — what the person who resolved it is told about the
 *  reply: '' when nothing was attempted (already resolved, or the toggle is
 *  off — saying nothing is the honest answer to a reply never tried). */
function drResolvedReplyNote_(reply) {
  if (!reply) return '';
  if (reply.sent) return 'A reply saying so was sent on the email thread.';
  if (reply.reason === 'untracked') return 'No reply was sent on the email thread: this request was sent before thread tracking began, so it has no thread to reply on.';
  if (reply.reason === 'missing') return 'No reply was sent: the request\'s email thread is no longer in the mailbox the app runs as.';
  if (reply.reason === 'unmatched') return 'No reply was sent: this request\'s own email could not be found on its thread, and a reply to another message could reach the wrong people.';
  if (reply.reason === 'failed') return 'The reply on the email thread could not be sent — the request is still resolved.';
  return '';
}
/** PURE (Node-pinned; cycle 26 F9) — the message a resolved reply answers: the
 *  request's OWN email. Two requests can share one Gmail thread (DR-1 — Gmail
 *  threads same-subject mail), and the reply went to the thread's FIRST
 *  message: the OTHER request's email, so that request's department was told
 *  "this request was marked resolved". The request's email is the one the app
 *  sent (a `selfAddrs` address) whose body carries this request's id — its
 *  resolve link; a re-send carries the same id, so the NEWEST wins. -1 when
 *  none does: the caller sends nothing rather than guess (g159).
 *  `msgs` = [{fromAddr, body}] in thread order. */
function drReplyTargetIdx_(msgs, reqId, selfAddrs) {
  const id = String(reqId == null ? '' : reqId).trim();
  if (!id) return -1;
  for (let i = (msgs || []).length - 1; i >= 0; i--) {
    const m = msgs[i] || {};
    if ((selfAddrs || {})[String(m.fromAddr || '').toLowerCase()] && String(m.body || '').indexOf(id) >= 0) return i;
  }
  return -1;
}
/** DR1 — reply on a freshly resolved request's email thread. Called AFTER
 *  markDeptRequestResolved_ has released its lock (g34: no mail inside a
 *  lock), and never throws — the resolve already happened. Replies-all to
 *  the request's OWN email (drReplyTargetIdx_ — F9: not the thread's first
 *  message, which on a shared thread is another request's): its Reply-To is
 *  the sender and the deployer's mailbox, its To the department and its CC
 *  the deployer (sendRepEmail_'s tracked send), so the reply reaches exactly
 *  the people on the request — never whoever wrote last. Sent through
 *  appReplyAll_ (F33 — MAIL_BCC_ALL rides it). Returns null (nothing
 *  attempted: already resolved, or not found) or { sent: true } or
 *  { sent: false, reason } — 'off' (the deptResolvedReply toggle),
 *  'untracked', 'missing', 'unmatched' or 'failed'. Audited by id, PHI-free. */
function drSendResolvedReply_(res, byLabel) {
  if (!res || !res.found || res.already) return null;
  let outcome;
  try {
    if (!getFlag_('deptResolvedReply')) return { sent: false, reason: 'off' };
    const tid = drReplyThreadId_(res.threadIds);
    if (!tid) outcome = { sent: false, reason: 'untracked' };
    else {
      let msgs = [];
      try { const th = GmailApp.getThreadById(tid); msgs = th ? th.getMessages() : []; } catch (e) { msgs = []; }
      if (!msgs.length) outcome = { sent: false, reason: 'missing' };
      else {
        // F9: only the app's own messages can be the request email, so only
        // their bodies are read.
        const self = drReplyExcludedBase_();
        const idx = drReplyTargetIdx_(msgs.map(function (gm) {
          const fromAddr = drAddrOf_(gm.getFrom());
          return { fromAddr: fromAddr, body: self[fromAddr] ? gm.getPlainBody() : '' };
        }), res.reqId, self);
        if (idx < 0) outcome = { sent: false, reason: 'unmatched' };
        else {
          const parts = drResolvedReplyParts_({ by: byLabel, label: res.label, via: res.via, comment: res.comment,
            at: mailStampNow_() });   // operator 2026-12-08: the managers' timezone, not IST
          appReplyAll_(msgs[idx], parts.text, parts.html);
          outcome = { sent: true };
        }
      }
    }
  } catch (e) {
    console.warn('drSendResolvedReply_ failed (reqId=' + (res && res.reqId) + '): ' + e.message);
    outcome = { sent: false, reason: 'failed' };
  }
  try { writeAuditLog_({ id: res.byId, name: res.byName }, 'DeptRequestResolvedReply', '', '', false, 0,
    'reqId=' + res.reqId + '; ' + (outcome.sent ? 'sent' : 'notSent=' + outcome.reason), ''); } catch (e) {}
  return outcome;
}

/** PURE (Node-pinned) — the latest Checked-in-CRM mark per request from the
 *  DR_CRM_TAB rows ([Timestamp, RequestId, Checked, By, AtMs], append order —
 *  the last row for an id wins). Checked is stored 'yes'/'no'; a TRUE that
 *  Sheets coerced (g09) reads as checked too. */
function drCrmFold_(rows) {
  const out = {};
  (rows || []).forEach(function (r) {
    if (!r) return;
    const id = String(r[1] == null ? '' : r[1]).trim();
    if (!id) return;
    const c = r[2];
    const checked = c === true || /^(yes|true|1)$/i.test(String(c == null ? '' : c).trim());
    const at = Number(r[4]);
    out[id] = { checked: checked, by: String(r[3] == null ? '' : r[3]).trim(), atMs: (isFinite(at) && at > 0) ? at : null };
  });
  return out;
}
function getOrCreateDeptCrmChecksSheet_() {
  const ss = getDeptRequestsSS_();
  let sh = ss.getSheetByName(DR_CRM_TAB);
  if (!sh) { sh = ss.insertSheet(DR_CRM_TAB); sh.appendRow(sheetSafeRow_(DR_CRM_HEADERS)); }
  return sh;
}
/** The marks, read-only: no tab yet is no marks. `truncated` says the tab has
 *  outgrown DR_CRM_SCAN_MAX, so a mark older than the window reads unchecked
 *  — stated, never silent (g152). */
function drCrmMarks_() {
  const sh = getDeptRequestsSS_().getSheetByName(DR_CRM_TAB);
  if (!sh) return { marks: {}, truncated: false };
  const last = sh.getLastRow();
  if (last < 2) return { marks: {}, truncated: false };
  const first = Math.max(2, last - DR_CRM_SCAN_MAX + 1);
  return { marks: drCrmFold_(sh.getRange(first, 1, last - first + 1, DR_CRM_HEADERS.length).getValues()),
           truncated: first > 2 };
}
/** A CreatedAt / ResolvedAt cell as epoch ms (the ISO-T string the writers
 *  store, or a legacy cell Sheets coerced to a Date); null when unreadable. */
function drCellMs_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v.getTime();
  return parseTimestampMs_(String(v == null ? '' : v).trim(), CONFIG.TIMEZONE) || null;
}
/** PURE (Node-pinned) — the audit list's range. `from` / `to` are
 *  'yyyy-MM-dd' calendar days in CONFIG.TIMEZONE, both inclusive; absent, the
 *  last DR_AUDIT_DEFAULT_DAYS days to today. `dayStartMs(iso)` converts a day
 *  to its midnight (the caller's tz-aware Utilities.parseDate). Refuses a
 *  malformed day, a start after the end, or a span over DR_AUDIT_MAX_DAYS. */
function drAuditRange_(from, to, todayIso, dayStartMs) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const f = String(from == null ? '' : from).trim(), t = String(to == null ? '' : to).trim();
  if ((f && !re.test(f)) || (t && !re.test(t))) return { error: 'Choose dates as year-month-day.' };
  const toIso = t || todayIso;
  let fromIso = f;
  if (!fromIso) fromIso = drShiftIsoDay_(toIso, -(DR_AUDIT_DEFAULT_DAYS - 1));
  if (fromIso > toIso) return { error: 'The start date is after the end date.' };
  const fromMs = dayStartMs(fromIso), toEnd = dayStartMs(drShiftIsoDay_(toIso, 1)) - 1;
  if (fromMs == null || toEnd == null || !isFinite(fromMs) || !isFinite(toEnd)) return { error: 'Choose dates as year-month-day.' };
  if ((toEnd - fromMs) / 86400000 > DR_AUDIT_MAX_DAYS) return { error: 'Choose a range of at most ' + DR_AUDIT_MAX_DAYS + ' days.' };
  return { from: fromIso, to: toIso, fromMs: fromMs, toMs: toEnd };
}
/** PURE — an ISO day moved by `n` calendar days (UTC arithmetic on the date
 *  alone, so no timezone or DST hour moves it). */
function drShiftIsoDay_(iso, n) {
  const p = String(iso).split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
}
/** PURE (Node-pinned) — the data rows to read for a range, from the CreatedAt
 *  column's times (`msList`, 0-based data-row order; null = unreadable). The
 *  span runs from the first to the last row inside [fromMs, toMs] (rows append
 *  in time order, so one contiguous read; the caller filters it again). Past
 *  `max` rows the NEWEST `max` are kept and `truncated` says so. null when no
 *  row is inside. */
function drAuditSpan_(msList, fromMs, toMs, max) {
  let lo = -1, hi = -1;
  (msList || []).forEach(function (ms, i) {
    if (ms == null || ms < fromMs || ms > toMs) return;
    if (lo < 0) lo = i;
    hi = i;
  });
  if (lo < 0) return null;
  const truncated = hi - lo + 1 > max;
  return { lo: truncated ? hi - max + 1 : lo, hi: hi, truncated: truncated };
}
/** PURE (Node-pinned) — one audit-list row from a DeptRequests row and the
 *  CRM marks. `fmt(ms)` is the display time; `iso(ms)` the sortable one. */
function drAuditRowOf_(r, marks, fmt, iso, urgent) {
  const id = String(r[DR.REQ_ID] == null ? '' : r[DR.REQ_ID]).trim();
  const createdMs = drCellMs_(r[DR.CREATED_AT]);
  const status = drStatus_(r);
  const resolvedMs = status === 'resolved' ? drCellMs_(r[DR.RESOLVED_AT]) : null;
  const m = (marks && marks[id]) || null;
  return {
    requestId: id, createdMs: createdMs, createdAt: createdMs ? fmt(createdMs) : '', createdIso: createdMs ? iso(createdMs) : '',
    type: String(r[DR.LABEL] == null ? '' : r[DR.LABEL]).trim(), toDept: String(r[DR.TO_DEPT] || '').trim(),
    byName: String(r[DR.BY_NAME] || '').trim(), patientTrx: String(r[DR.PATIENT_TRX] || '').slice(0, DR_PATIENT_TRX_MAX),
    status: status, resolvedMs: resolvedMs, resolvedAt: resolvedMs ? fmt(resolvedMs) : '', resolvedIso: resolvedMs ? iso(resolvedMs) : '',
    resolvedBy: status === 'resolved' ? String(r[DR.RESOLVED_BY] || '').trim() : '',
    resolvedVia: status === 'resolved' ? drResolvedVia_(r) : '',
    threadTracked: !!String(r[DR.THREAD_ID] || '').trim(),
    crmChecked: !!(m && m.checked), crmBy: m ? m.by : '', crmAtMs: m ? m.atMs : null,
    urgent: !!(urgent && urgent[id]),   // FO-28-77
  };
}
/** PURE (Node-pinned) — the filter menus' choices: each distinct type (first
 *  spelling of a case-insensitive key) and each department component (a
 *  multi-department send counts for each — drSplitDepts_), sorted. */
function drAuditFacets_(rows) {
  const types = {}, depts = {};
  (rows || []).forEach(function (it) {
    const t = String(it.type || '').trim();
    if (t && !types[t.toLowerCase()]) types[t.toLowerCase()] = t;
    drSplitDepts_(it.toDept).forEach(function (d) { if (d && !depts[d.toLowerCase()]) depts[d.toLowerCase()] = d; });
  });
  const vals = function (o) { return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; }); };
  return { types: vals(types), departments: vals(depts) };
}
/** Manager-gated — the audit list: every request sent inside the range,
 *  newest first, each with its Checked-in-CRM mark; the type and department
 *  menus come with it (the client filters on them without a round trip). The
 *  rows name patients (PatientTrx), so it is managers only, like the
 *  team-wide list. Read-only; no lock. Bare `{error}` read shape. */
function getDeptRequestAudit(opts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const o = opts || {};
    const tz = CONFIG.TIMEZONE;
    const range = drAuditRange_(o.from, o.to, Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'),
      function (iso) { try { return Utilities.parseDate(iso + ' 00:00:00', tz, 'yyyy-MM-dd HH:mm:ss').getTime(); } catch (e) { return null; } });
    if (range.error) return { error: range.error };
    const out = { from: range.from, to: range.to, rows: [], types: [], departments: [], truncated: false,
                  max: DR_AUDIT_MAX_ROWS, crmTruncated: false };
    const sh = getOrCreateDeptRequestsSheet_();
    const last = sh.getLastRow();
    if (last < 2) return out;
    const msList = sh.getRange(2, DR.CREATED_AT + 1, last - 1, 1).getValues().map(function (x) { return drCellMs_(x[0]); });
    const span = drAuditSpan_(msList, range.fromMs, range.toMs, DR_AUDIT_MAX_ROWS);
    if (!span) return out;
    const crm = drCrmMarks_();
    const urgent = drUrgentSet_();   // FO-28-77 — unreadable marks fail the list: a "No" would be a guess
    const fmt = function (ms) { return Utilities.formatDate(new Date(ms), tz, 'MMM d, yyyy h:mm a'); };
    const iso = function (ms) { return Utilities.formatDate(new Date(ms), tz, 'yyyy-MM-dd HH:mm'); };
    const rows = sh.getRange(2 + span.lo, 1, span.hi - span.lo + 1, DR_HEADERS.length).getValues();
    rows.forEach(function (r) {
      if (!String(r[DR.REQ_ID] || '').trim()) return;
      const it = drAuditRowOf_(r, crm.marks, fmt, iso, urgent);
      if (it.createdMs == null || it.createdMs < range.fromMs || it.createdMs > range.toMs) return;
      out.rows.push(it);
    });
    out.rows.sort(function (a, b) { return (b.createdMs || 0) - (a.createdMs || 0); });
    const f = drAuditFacets_(out.rows);
    out.types = f.types; out.departments = f.departments;
    out.truncated = span.truncated;
    out.crmTruncated = crm.truncated;
    return out;
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated — mark a request Checked in CRM (or clear the mark). An
 *  appended row in DR_CRM_TAB, under the lock (a positional append — g17);
 *  the caller is checked before it (F58). The tab is the record of who
 *  checked what and when, so no AuditLog row. */
function setDeptRequestCrmCheck(requestId, checked) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
    const id = String(requestId == null ? '' : requestId).trim();
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return { success: false, error: 'Request not found.' };
    if (!drFindRowByReqId_(getOrCreateDeptRequestsSheet_(), id)) return { success: false, error: 'Request not found.' };
    const on = checked === true;
    const by = emp.email || getActiveUserEmail_() || '';
    const atMs = Date.now();
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      appendRowsSafe_(getOrCreateDeptCrmChecksSheet_(), [[drNowTs_(), id, on ? 'yes' : 'no', by, atMs]]);
    } finally { lock.releaseLock(); }
    return { success: true, requestId: id, checked: on, by: by, atMs: atMs };
  } catch (err) { return { success: false, error: err.message }; }
}
