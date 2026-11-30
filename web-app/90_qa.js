// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 90_qa.js
//  QA: the recordings index, playback, scorecards, coverage and the audit log.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/** The in-app QA reviewers editor (operator testing note 8, 2026-09-10 —
 *  "where are QA agents added?": until now ONLY in Script Properties, which
 *  the Admin tab never surfaced). The saveSpanishInboxMembers shape exactly:
 *  admin-gated (INV-136), validates email shape, lowercases + dedupes, caps
 *  30, writes Script Property QA_MEMBERS, AdminConfigChange audit. Managers
 *  never need a listing (canSeeQa_ admits every manager); this list is for
 *  NON-manager reviewers. An EMPTY list is valid = managers only. */
function saveQaMembers(emails) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!Array.isArray(emails)) return { success: false, error: 'Expected a list of reviewer emails.' };
    if (emails.length > 30) return { success: false, error: 'Too many reviewers (max 30).' };
    const seen = {};
    const clean = [];
    for (let i = 0; i < emails.length; i++) {
      const e = String(emails[i] || '').trim().toLowerCase();
      if (!e) continue;
      if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e)) {
        return { success: false, error: 'Not a valid email: "' + e + '"' };
      }
      if (!seen[e]) { seen[e] = true; clean.push(e); }
    }
    propSetBounded_('QA_MEMBERS', clean.join(','), { hint: 'remove a reviewer' });
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0,
      'Updated QA reviewers (' + clean.length + ')', emp.email);
    return { success: true, members: clean };
  } catch (err) { return { success: false, error: err.message }; }
}

/** The Admin "Break schedules" editor's view of the LIVE schedules — every
 *  key's breaks are resolved through the SAME path the Clock chip and the
 *  reminders ticker use (getShiftSchedule_), so the editor can never show a
 *  paraphrase of what actually ships (the INV-185 posture, server-side). Keys
 *  shown: DEFAULT + every CONFIG BY_TIMEZONE tz + every property tz;
 *  rosterTimezones feeds the add-a-timezone picker (best-effort — a failed
 *  roster read still renders the config/property keys). */
// ── Break coverage planner (operator 2026-09-03) ────────────────────────────
// The Admin "Break schedules" card carries a 15-minute strip of who is on the
// desk across the business window, computed from the EFFECTIVE breaks (tz +
// per-agent layers, through the one resolver) of a DRAFT the admin has not
// saved yet, over a background layer of average inbound call volume by time
// of day. It is a SCHEDULE view — every rep on shift, breaks subtracted — not
// a dated one: approved PTO lives on the Coverage planner, which now subtracts
// breaks too (coverageSplitAtBreaks_).
/** QA access predicate — managers OR a rep listed in QA_MEMBERS (the
 *  canSeeSpanishInbox_ pattern). Agents are deliberately OUTSIDE the gate in
 *  v1 (operator decision: they do not see their reviews yet). */
function canSeeQa_(emp) {
  if (!emp) return false;
  if (emp.isManager) return true;
  return !!getQaMembers_()[String(emp.email || '').trim().toLowerCase()];
}
function getQaMembers_() {
  let raw = '';
  try { raw = PropertiesService.getScriptProperties().getProperty('QA_MEMBERS') || ''; } catch (e) {}
  const set = {};
  raw.split(',').forEach(function (s) { const e = s.trim().toLowerCase(); if (e) set[e] = true; });
  return set;
}
/** May this EMAIL review — i.e. would canSeeQa_ admit them? A QA_MEMBERS
 *  entry, OR a roster row marked manager (found via the one inclusion
 *  predicate, empRosterEmail_). Operator testing note 8 (2026-09-10): the
 *  manager, who reviews without a listing, could not be ASSIGNED a recording
 *  by another manager — the assign check consulted QA_MEMBERS alone and
 *  refused the very people canSeeQa_ admits. Best-effort on the roster read
 *  (a failed read falls back to the members list, the pre-fix behaviour). */
function qaCanReviewEmail_(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return false;
  if (getQaMembers_()[e]) return true;
  try {
    const rows = getEmployeeRosterRows_();
    for (let i = 1; i < rows.length; i++) {
      if (empRosterEmail_(rows[i]).toLowerCase() !== e) continue;
      return /^(true|yes|y|1)$/i.test(String(rows[i][EMP.IS_MANAGER] || '').trim());
    }
  } catch (err) {}
  return false;
}
/** QA-4 — the identity the self-review rule needs ({id, name, isAdmin}) for a
 *  reviewer named by email; null when the address is not on the roster
 *  (no identity to compare — the assignment is not refused on a guess). */
function qaReviewerByEmail_(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return null;
  const rows = getEmployeeRosterRows_();
  for (let i = 1; i < rows.length; i++) {
    if (empRosterEmail_(rows[i]).toLowerCase() !== e) continue;
    const mgr = /^(true|yes|y|1)$/i.test(String(rows[i][EMP.IS_MANAGER] || '').trim());
    return { id: String(rows[i][EMP.ID] || '').trim(), name: String(rows[i][EMP.NAME] || '').trim(), isAdmin: empIsAdmin_(e, mgr) };
  }
  return null;
}
function qaFolderId_() {
  try { return String(PropertiesService.getScriptProperties().getProperty(QA_FOLDER_PROP) || '').trim(); }
  catch (e) { return ''; }
}
/** The dedicated QA store — NO fallback (the getHrDocsSS_ posture): an unset
 *  property is a friendly not-configured error, never a silent write into the
 *  ADP/KB sheets. */
function getQaSS_() {
  if (typeof _TEST_OVERRIDE_QA_SS_ID !== 'undefined' && _TEST_OVERRIDE_QA_SS_ID) {
    return SpreadsheetApp.openById(_TEST_OVERRIDE_QA_SS_ID);
  }
  const id = PropertiesService.getScriptProperties().getProperty('QA_SS_ID');
  if (!id) throw new Error('QA is not configured — set Script Property QA_SS_ID to a dedicated spreadsheet.');
  return SpreadsheetApp.openById(id);
}
function getOrCreateQaSheet_(tabName, headers, textIdx) {
  const textCols = (textIdx || []).map(sheetColLetter_);
  const ss = getQaSS_();
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.appendRow(sheetSafeRow_(headers));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    // Pin the free-text columns to PLAIN TEXT for all future rows — a file
    // named "5-12 Maria.mp3"-less "5-12" or a comment starting "5/12" would
    // otherwise coerce to a Date on read (the kbImportDataTable lesson:
    // format FIRST, then write).
    (textCols || []).forEach(function (col) { sheet.getRange(col + '2:' + col).setNumberFormat('@'); });
  } else if (sheet.getLastColumn() < headers.length) {
    // Header self-heal (the KB/EmpDocs pattern): a tab provisioned before a
    // trailing column shipped gets the missing headers appended in place.
    const have = sheet.getLastColumn();
    sheet.getRange(1, have + 1, 1, headers.length - have).setValues(sheetSafeRows_([headers.slice(have)])).setFontWeight('bold');
    (textCols || []).forEach(function (col) {
      if (col.charCodeAt(0) - 64 > have) sheet.getRange(col + '2:' + col).setNumberFormat('@');
    });
  }
  return sheet;
}
function getOrCreateQaRecordingsSheet_() { return getOrCreateQaSheet_(QA_RECORDINGS_TAB, QA_RECORDINGS_HEADERS, QA_RECORDINGS_TEXT_IDX); }
function getOrCreateQaExemptionsSheet_() { return getOrCreateQaSheet_(QA_EXEMPTIONS_TAB, QA_EXEMPTIONS_HEADERS, QA_EXEMPTIONS_TEXT_IDX); }
function getOrCreateQaCommentsSheet_()   { return getOrCreateQaSheet_(QA_COMMENTS_TAB, QA_COMMENTS_HEADERS, QA_COMMENTS_TEXT_IDX); }
function getOrCreateQaScorecardsSheet_() { return getOrCreateQaSheet_(QA_SCORECARDS_TAB, QA_SCORECARDS_HEADERS, QA_SCORECARDS_TEXT_IDX); }
/** PURE: byte range of chunk `idx` of a `size`-byte file cut into
 *  `chunkBytes` slices. null when the file is empty or idx is out of range —
 *  the caller answers "Invalid chunk", never serves bytes it did not mean to. */
function qaChunkRange_(size, idx, chunkBytes) {
  size = Number(size); idx = Number(idx); chunkBytes = Number(chunkBytes);
  if (!isFinite(size) || size <= 0 || !isFinite(chunkBytes) || chunkBytes <= 0) return null;
  if (!isFinite(idx) || idx < 0 || idx !== Math.floor(idx)) return null;
  const chunks = Math.ceil(size / chunkBytes);
  if (idx >= chunks) return null;
  const start = idx * chunkBytes;
  return { start: start, end: Math.min(size, start + chunkBytes), chunks: chunks };
}
/** The review queue. Read-only; QA-gated. An unset QA_SS_ID returns a
 *  notConfigured shape (setup instructions beat an error card on a fresh
 *  deploy); a configured-but-unreachable store is a real error. */
function getQaQueue(period) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !canSeeQa_(emp)) return { error: 'QA access required.' };
    let storeSet = true;
    try { storeSet = !!(PropertiesService.getScriptProperties().getProperty('QA_SS_ID')); } catch (e) {}
    if (typeof _TEST_OVERRIDE_QA_SS_ID !== 'undefined' && _TEST_OVERRIDE_QA_SS_ID) storeSet = true;
    const members = Object.keys(getQaMembers_()).sort();
    // Phase 2: roster NAMES feed the detail's agent datalist (names only —
    // the same disclosure getTeammateStatus already makes; free text stays
    // allowed so an ex-agent's recording is still attributable).
    const agentOptions = [];
    let rosterIdsByName = {};   // Q7 — the coaching hand-off needs the rep's id, not their name
    try {
      const rrows = getEmployeeRosterRows_();
      for (let i = 1; i < rrows.length; i++) {
        if (!empRosterEmail_(rrows[i])) continue;   // INV-183: one inclusion predicate
        const nm = String(rrows[i][EMP.NAME] || '').trim();
        if (nm && agentOptions.indexOf(nm) < 0) agentOptions.push(nm);
      }
      agentOptions.sort();
      rosterIdsByName = qaRosterIdIndex_(rrows);   // QA2-3: every id per name, so a shared name is SEEN
    } catch (e) { /* best-effort — the queue still renders */ }
    // Q4 — the audit period (operator decision 6: derived from DriveCreatedMs).
    // The client sends the key it wants; an absent/invalid one lands on the
    // current month. Options + target ride the payload so the client never
    // mirrors the period arithmetic or the CONFIG target.
    const todayYmd = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const periodOptions = qaPeriodOptions_(todayYmd);
    const periodKey = qaPeriodValid_(period) ? String(period).trim() : periodOptions[0].key;
    const target = qaAuditTarget_();
    const base = {
      members: members, self: String(emp.email || '').trim().toLowerCase(),
      isManager: !!emp.isManager, folderConfigured: !!qaFolderId_(),
      // 26post QA-R1: the limits an upload works to ride the payload — the page
      // never carries its own copy of either number (g131).
      upload: { partBytes: QA_AUDIO_CHUNK_BYTES, maxBytes: QA_AUDIO_MAX_BYTES },
      agentOptions: agentOptions, criteria: getQaScorecardCriteria_(),
      period: periodKey, periodOptions: periodOptions, target: target, todayYmd: todayYmd,
      periodEnd: (qaPeriodBounds_(periodKey) || {}).end || '',
      // QA2-1: an exemption is granted for the period AFTER the one viewed.
      nextPeriod: qaNextPeriod_(periodKey), nextPeriodLabel: qaPeriodLabel_(qaNextPeriod_(periodKey)),
    };
    if (!storeSet) { base.notConfigured = true; base.recordings = []; base.total = 0; base.cap = QA_LIST_CAP; base.coverage = []; return base; }
    const sheet = getOrCreateQaRecordingsSheet_();
    const last = sheet.getLastRow();
    const items = [];
    if (last >= 2) {
      const start = Math.max(2, last - QA_LIST_SCAN + 1);
      const rows = sheet.getRange(start, 1, last - start + 1, QA_RECORDINGS_HEADERS.length).getValues();
      for (let i = 0; i < rows.length; i++) {
        const fid = String(rows[i][QAR.FILE_ID] || '').trim();
        if (!fid) continue;
        items.push({
          fileId: fid,
          name: String(rows[i][QAR.NAME] || ''),
          sizeBytes: Number(rows[i][QAR.SIZE]) || 0,
          mime: String(rows[i][QAR.MIME] || ''),
          createdMs: Number(rows[i][QAR.CREATED_MS]) || 0,
          createdYmd: qaMsToYmd_(Number(rows[i][QAR.CREATED_MS]) || 0),
          status: qaStatus_(rows[i][QAR.STATUS]),
          statusMs: Number(rows[i][QAR.STATUS_MS]) || 0,
          assignee: String(rows[i][QAR.ASSIGNEE] || '').trim().toLowerCase(),
          url: String(rows[i][QAR.URL] || ''),
          agent: String(rows[i][QAR.AGENT] || '').trim(),
          agentEmpId: qaAgentEmpId_(rows[i][QAR.AGENT_ID], rows[i][QAR.AGENT], rosterIdsByName),   // QA2-3
          sharedMs: Number(rows[i][QAR.SHARED_MS]) || 0,
          durationSec: Number(rows[i][QAR.DURATION_SEC]) || 0,
          skipReason: String(rows[i][QAR.SKIP_REASON] || ''),
          comments: 0,
          manual: qaIsManualId_(fid),   // a recording-less audit — no audio to load
          uploaded: qaIsUploadId_(fid), // 26post QA-R1 — dropped into the app; its date is the CALL's
        });
      }
    }
    // One bounded pass over QaComments for the per-recording ACTIVE counts.
    try {
      const cs = getQaSS_().getSheetByName(QA_COMMENTS_TAB);
      if (cs && cs.getLastRow() >= 2) {
        const cLast = cs.getLastRow();
        const cStart = Math.max(2, cLast - QA_COMMENTS_SCAN + 1);
        const cRows = cs.getRange(cStart, 1, cLast - cStart + 1, QA_COMMENTS_HEADERS.length).getValues();
        const counts = {};
        for (let i = 0; i < cRows.length; i++) {
          if (String(cRows[i][QAC.STATUS] || '').trim().toLowerCase() !== 'active') continue;
          const fid = String(cRows[i][QAC.FILE_ID] || '');
          counts[fid] = (counts[fid] || 0) + 1;
        }
        items.forEach(function (it) { it.comments = counts[it.fileId] || 0; });
      }
    } catch (e) { /* counts are decoration — the queue still renders */ }
    items.sort(function (a, b) { return b.createdMs - a.createdMs; });
    // Q4 — the coverage join (one roster row per rep, this period vs the
    // previous). Best-effort with the OUTCOME carried: a failed scorecard or
    // exemption read must not read as "nobody sampled" (INV-187).
    try {
      const latest = qaLatestScorecards_(qaReadScorecards_(null).cards);
      base.coverage = qaCoverageRows_(items, latest, agentOptions, periodKey, target, qaReadExemptions_(), qaPrevPeriod_(periodKey));
    } catch (e) { base.coverage = []; base.coverageUnavailable = true; }
    base.recordings = items.slice(0, QA_LIST_CAP);
    base.total = items.length;
    base.cap = QA_LIST_CAP;
    return base;
  } catch (err) { return { error: err.message }; }
}
function qaStatus_(cell) {
  const s = String(cell || '').trim().toLowerCase();
  return QA_STATUSES.indexOf(s) >= 0 ? s : 'new';
}
/** Index NEW audio files from the QA recordings Drive folder. QA-gated,
 *  IDEMPOTENT (known FileIds are skipped), bounded per run with the
 *  truncation REPORTED (INV-169). Non-audio files are counted, never indexed.
 *  The audit row carries COUNTS ONLY — file names stay in the QA store.
 *
 *  D3 (cycle 22) — RESUMABLE, and the Drive walk runs OUTSIDE the lock.
 *  The budget used to count already-indexed files, and every run restarted
 *  the folder from the top, so a folder past QA_SYNC_MAX_FILES files could
 *  never be fully indexed and "sync again for the rest" was false. A capped
 *  run now saves the iterator's continuation token (QA_SYNC_TOKEN_PROP, keyed
 *  to the folder id) and the next run resumes there; a completed walk clears
 *  it, so the run after that starts fresh and sees files added meanwhile.
 *  The walk also held the ONE ScriptLock for its whole Drive traversal,
 *  queueing every punch and note behind it; only the append is locked now,
 *  and the known set is RE-READ under the lock so two overlapping syncs can
 *  never index a file twice. */
function qaSyncRecordings() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
    const folderId = qaFolderId_();
    if (!folderId) return { success: false, error: 'The QA recordings folder is not configured — set Script Property QA_RECORDINGS_FOLDER_ID to the Drive folder recordings are dropped into.' };
    let folder;
    try { folder = DriveApp.getFolderById(folderId); }
    catch (e) {
      // QA-1 (cycle 23): a disabled Drive SERVICE is not the folder's fault —
      // "check QA_RECORDINGS_FOLDER_ID" sent the operator to edit a correct id (g142).
      if (driveDisabledError_(e && e.message)) return { success: false, error: DRIVE_DISABLED_MSG, driveDisabled: true };
      return { success: false, error: 'The QA recordings folder could not be opened — check QA_RECORDINGS_FOLDER_ID and the deploying account\'s access to it.' };
    }
    const sheet = getOrCreateQaRecordingsSheet_();
    let known = qaKnownFileIds_(sheet);
    // Resume where the last capped run stopped — only for THIS folder.
    let files = null, resumed = false;
    const saved = qaSyncTokenRead_();
    if (saved && saved.folderId === folderId && saved.token) {
      try { files = DriveApp.continueFileIterator(saved.token); resumed = true; }
      catch (e) { files = null; }   // an expired token restarts the walk
    }
    if (!files) files = folder.getFiles();
    let scanned = 0, nonAudio = 0, truncated = false, nextToken = '';
    const candidates = [];
    while (files.hasNext()) {
      if (scanned >= QA_SYNC_MAX_FILES) {
        truncated = true;
        try { nextToken = files.getContinuationToken(); } catch (e) { nextToken = ''; }
        break;
      }
      const f = files.next(); scanned++;
      const id = f.getId();
      if (known[id]) continue;
      const mime = String(f.getMimeType() || '').toLowerCase();
      if (mime.indexOf('audio/') !== 0) { nonAudio++; continue; }
      candidates.push([
        id, String(f.getName() || ''), f.getSize(), mime,
        f.getDateCreated().getTime(), Date.now(),   // NUMBER cells — coercion-immune
        'new', '', 0, String(f.getUrl() || ''), '', 0, '', '', '',   // Agent + SharedMs + DurationSec + SkipReason + AgentId set later in the detail
      ]);
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let added = 0;
    try {
      known = qaKnownFileIds_(sheet);   // a sync that finished while we walked
      const rows = candidates.filter(function (r) { if (known[r[0]]) return false; known[r[0]] = true; return true; });
      added = rows.length;
      if (rows.length) {
        appendRowsTextSafe_(sheet, rows, QA_RECORDINGS_TEXT_IDX);   // S2: raw into the '@' columns, sheet-safe elsewhere
      }
      qaSyncTokenWrite_(truncated && nextToken ? { folderId: folderId, token: nextToken } : null);
      writeAuditLog_(emp, 'QaSync', '', '', false, 0,
        'scanned=' + scanned + '; added=' + added + '; nonAudio=' + nonAudio + '; truncated=' + truncated + '; resumed=' + resumed, emp.email);
    } finally { lock.releaseLock(); }
    // `resumable` says whether "sync again for the rest" is TRUE: a capped run
    // with no token (the iterator could not give one) restarts from the top.
    return { success: true, scanned: scanned, added: added, nonAudio: nonAudio, truncated: truncated,
             resumed: resumed, resumable: !!(truncated && nextToken) };
  } catch (err) { return { success: false, error: err.message }; }
}
/** {fileId: true} for every indexed recording (the FileId column only). */
function qaKnownFileIds_(sheet) {
  const known = {};
  const last = sheet.getLastRow();
  if (last >= 2) {
    sheet.getRange(2, QAR.FILE_ID + 1, last - 1, 1).getValues()
      .forEach(function (r) { const id = String(r[0] || '').trim(); if (id) known[id] = true; });
  }
  return known;
}
function qaSyncTokenRead_() {
  try {
    const v = JSON.parse(PropertiesService.getScriptProperties().getProperty(QA_SYNC_TOKEN_PROP) || 'null');
    return (v && typeof v === 'object') ? v : null;
  } catch (e) { return null; }
}
/** Save (or, with null, clear) the resume point. Best-effort: a lost token
 *  only means the next run restarts from the top — slower, never wrong. */
function qaSyncTokenWrite_(val) {
  try {
    if (!val) { PropertiesService.getScriptProperties().deleteProperty(QA_SYNC_TOKEN_PROP); return; }
    propSetBounded_(QA_SYNC_TOKEN_PROP, JSON.stringify(val), { mode: 'degrade', shrink: function () { return null; } });
  } catch (e) { /* best-effort */ }
}
/** Locate a recording's sheet row by FileId (bounded tail; LAST match wins —
 *  the findExistingPunch_ agreement, though sync idempotence means duplicates
 *  should not exist). Returns {rowIdx, row} or null. */
function qaFindRecordingRow_(sheet, fileId) {
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const start = Math.max(2, last - QA_LIST_SCAN + 1);
  const hit = function (from, to) {   // newest first within [from, to]
    if (to < from) return null;
    const ids = sheet.getRange(from, QAR.FILE_ID + 1, to - from + 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '').trim() !== fileId) continue;
      const rowIdx = from + i;
      return { rowIdx: rowIdx, row: sheet.getRange(rowIdx, 1, 1, QA_RECORDINGS_HEADERS.length).getValues()[0] };
    }
    return null;
  };
  // QA-5 (cycle 23): the tail first (the common case), then the rest of the
  // ONE id column — a recording older than the tail read "Recording not
  // found." for every action, though its row was there.
  return hit(start, last) || hit(2, start - 1);
}
/** PURE (S6, cycle 22; operator 2026-09-25) — is this recording the caller's
 *  OWN call? By the roster id stored at attribution when there is one, else by
 *  the attributed name (trimmed, case-insensitive) against the caller's roster
 *  name — the same match the agent-facing My Reviews read uses. */
function qaIsOwnRecording_(emp, agentName, agentId) {
  if (!emp) return false;
  const id = String(agentId || '').trim();
  if (id) return id === String(emp.id || '').trim();
  const a = String(agentName || '').trim().toLowerCase();
  return !!a && a === String(emp.name || '').trim().toLowerCase();
}
/** S6 — the operator's rule: a QA reviewer may not review their own calls;
 *  an ADMIN may. '' when allowed, else the refusal. `names` are the agent
 *  attributions the action touches (re-attribution checks the old AND the new). */
function qaSelfReviewRefusal_(emp, names) {
  if (!emp || emp.isAdmin) return '';
  const own = (names || []).some(function (n) { return n && qaIsOwnRecording_(emp, n.name, n.id); });
  return own ? 'This is your own call — another reviewer (or an admin) has to review it.' : '';
}
/** QA-2 (cycle 23) — the S6 rule for a READ: the refusal when `fid` is the
 *  caller's own call, '' otherwise (an unknown id, or no recordings tab, is
 *  left to the caller's own handling). Read-only — never provisions. The
 *  status, agent, scorecard and share writes had the guard; the comment write
 *  and both review READS did not, so a reviewer could read and annotate the
 *  reviews of their own calls before they were released to them. */
function qaSelfReviewRefusalFor_(emp, ss, fid) {
  if (!fid || !emp || emp.isAdmin) return '';
  const sheet = ss.getSheetByName(QA_RECORDINGS_TAB);
  if (!sheet) return '';
  const found = qaFindRecordingRow_(sheet, fid);
  if (!found) return '';
  return qaSelfReviewRefusal_(emp, [{ name: found.row[QAR.AGENT], id: found.row[QAR.AGENT_ID] }]);
}
/** Set a recording's review status. QA-gated, locked; status is enum-bounded
 *  so a crafted call can never write garbage into the column (INV-37 spirit).
 *  Audit row is id + status only (the status is an enum, never free text). */
function qaSetRecordingStatus(fileId, status, reason) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fid = String(fileId || '').trim();
    const st = String(status || '').trim().toLowerCase();
    if (QA_STATUSES.indexOf(st) < 0) return { success: false, error: 'Unknown status.' };
    const sheet = getOrCreateQaRecordingsSheet_();
    const found = qaFindRecordingRow_(sheet, fid);
    if (!found) return { success: false, error: 'Recording not found.' };
    const selfNo = qaSelfReviewRefusal_(emp, [{ name: found.row[QAR.AGENT], id: found.row[QAR.AGENT_ID] }]);   // S6
    if (selfNo) return { success: false, error: selfNo };
    // Q2 — a skip carries its reason (free text, bounded, QA-store only —
    // it may name the caller). Any other status CLEARS a stale reason.
    const why = st === 'skipped' ? String(reason || '').trim().substring(0, QA_SKIP_REASON_MAX) : '';
    sheet.getRange(found.rowIdx, QAR.STATUS + 1).setValue(sheetSafe_(st));
    sheet.getRange(found.rowIdx, QAR.STATUS_MS + 1).setValue(sheetSafe_(Date.now()));
    sheet.getRange(found.rowIdx, QAR.SKIP_REASON + 1).setNumberFormat('@').setValue(sheetText_(why));   // S2: a '@' column
    writeAuditLog_(emp, 'QaStatusChange', '', '', false, 0, 'fileId=' + fid + '; status=' + st, emp.email);
    return { success: true, status: st, skipReason: why };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Assign / release a recording. The Spanish-claim rules (INV-31 round 2):
 *  any QA member self-assigns; assigning someone ELSE is manager-only and the
 *  target must be a configured member; a non-manager cannot take over another
 *  member's live assignment; release is assignee-or-manager, idempotent. */
function qaAssignRecording(fileId, assigneeEmail) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fid = String(fileId || '').trim();
    const self = String(emp.email || '').trim().toLowerCase();
    const target = String(assigneeEmail || '').trim().toLowerCase();
    const sheet = getOrCreateQaRecordingsSheet_();
    const found = qaFindRecordingRow_(sheet, fid);
    if (!found) return { success: false, error: 'Recording not found.' };
    const current = String(found.row[QAR.ASSIGNEE] || '').trim().toLowerCase();
    if (!target) {                              // release
      if (current && current !== self && !emp.isManager) {
        return { success: false, error: 'Only the assignee or a manager can release this recording.' };
      }
      if (current) sheet.getRange(found.rowIdx, QAR.ASSIGNEE + 1).setValue(sheetSafe_(''));
      writeAuditLog_(emp, 'QaAssign', '', '', false, 0, 'fileId=' + fid + '; released', emp.email);
      return { success: true, assignee: '' };
    }
    if (target !== self && !emp.isManager) {
      return { success: false, error: 'Only a manager can assign someone else.' };
    }
    if (!(emp.isManager && target === self)) {
      // The target must be someone who can actually SEE the queue — a
      // QA_MEMBERS listing OR a roster manager (qaCanReviewEmail_ mirrors
      // canSeeQa_; operator testing note 8 — the old QA_MEMBERS-only check
      // refused assigning to a manager).
      if (!qaCanReviewEmail_(target)) {
        return { success: false, error: 'That email is not a QA reviewer — a manager, or a rep listed under Manage → Admin → Config → QA reviewers.' };
      }
    }
    if (current && current !== self && !emp.isManager) {
      return { success: false, error: 'This recording is already assigned — a manager can reassign it.' };
    }
    // QA-4 (cycle 23): never hand a reviewer their own call — the status and
    // scorecard writes refuse it (S6), so the assignment only stranded it.
    const assignee = target === self ? emp : qaReviewerByEmail_(target);
    const recAgent = [{ name: found.row[QAR.AGENT], id: found.row[QAR.AGENT_ID] }];
    if (assignee && qaSelfReviewRefusal_(assignee, recAgent)) {
      return { success: false, error: target === self
        ? 'This is your own call — another reviewer (or an admin) has to review it.'
        : 'That is ' + target + '\'s own call — assign it to another reviewer.' };
    }
    sheet.getRange(found.rowIdx, QAR.ASSIGNEE + 1).setValue(sheetSafe_(target));
    writeAuditLog_(emp, 'QaAssign', '', '', false, 0, 'fileId=' + fid + '; assigned', emp.email);
    return { success: true, assignee: target };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** One base64 chunk of a recording's bytes — the playback path. THE Drive
 *  BOUNDARY (the kbGetImageData rule): the file's parents must include the
 *  QA recordings folder BEFORE any bytes leave, because the app runs as the
 *  deployer — without it, any QA member could read ANY Drive file the
 *  deployer can open, by id. The size cap is checked from metadata BEFORE the
 *  blob is read; an over-cap file names the Drive fallback instead. */
function qaGetAudioChunk(fileId, chunkIndex) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !canSeeQa_(emp)) return { error: 'QA access required.' };
    const fid = String(fileId || '').trim();
    if (!/^[a-zA-Z0-9_-]{10,}$/.test(fid)) return { error: 'Recording not found.' };
    return qaAudioChunkFor_(fid, chunkIndex);
  } catch (err) { return { error: err.message }; }
}
/** The SHARED Drive byte boundary behind both playback paths (reviewer
 *  qaGetAudioChunk + the agent's getMyQaReviewAudioChunk) — folder parentage
 *  checked BEFORE any bytes leave, size cap from METADATA before the blob,
 *  audio-only, pure qaChunkRange_ slicing. Callers own their GATE and (for
 *  the agent path) the share/name scope; this helper owns the bytes. */
function qaAudioChunkFor_(fid, chunkIndex) {
  try {
    // 26post QA-R1: an UPLOADED recording's bytes are in the mailbox, not in
    // Drive — its id is minted here, so the Drive boundary below is never
    // asked about one, and no folder needs to be configured to play it.
    if (qaIsUploadId_(fid)) return qaUploadChunkFor_(fid, chunkIndex);
    const folderId = qaFolderId_();
    if (!folderId) return { error: 'The QA recordings folder is not configured (Script Property QA_RECORDINGS_FOLDER_ID).' };
    let file;
    try { file = DriveApp.getFileById(fid); }
    catch (e) {
      // QA-1 (cycle 23): with the service disabled EVERY recording read
      // "not found" — a claim about the file that the file cannot fix.
      if (driveDisabledError_(e && e.message)) return { error: DRIVE_DISABLED_MSG, driveDisabled: true };
      return { error: 'Recording not found.' };
    }
    let inFolder = false;
    const parents = file.getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) { inFolder = true; break; }
    }
    if (!inFolder) return { error: 'Recording not found.' };
    const size = file.getSize();
    if (size > QA_AUDIO_MAX_BYTES) {
      return {
        error: 'This recording is ' + Math.round(size / 1048576) + ' MB — over the ' +
          Math.round(QA_AUDIO_MAX_BYTES / 1048576) + ' MB in-app playback cap. Open it in Drive instead.',
        oversize: true,
      };
    }
    const mime = String(file.getMimeType() || '').toLowerCase();
    if (mime.indexOf('audio/') !== 0) return { error: 'Not an audio file.' };
    const range = qaChunkRange_(size, chunkIndex, QA_AUDIO_CHUNK_BYTES);
    if (!range) return { error: 'Invalid chunk.' };
    const bytes = qaReadChunkBytes_(file, fid, size, range);
    return {
      success: true,
      b64: Utilities.base64Encode(bytes),
      chunkIndex: Math.floor(Number(chunkIndex)), chunks: range.chunks,
      size: size, mime: mime,
    };
  } catch (err) { return { error: err.message }; }
}
/** PURE (D5, cycle 22) — the HTTP Range header for one chunk (end-inclusive). */
function qaRangeHeader_(range) {
  return 'bytes=' + range.start + '-' + (range.end - 1);
}
/** D5 (cycle 22) — the bytes of ONE chunk. Every chunk request used to read
 *  the WHOLE recording (`getBlob().getBytes()`) and slice it, so a 40 MB file
 *  played in 3 MB chunks downloaded ~560 MB. It asks Drive for the range
 *  (alt=media + a Range header, the same bearer-token pattern the KB image
 *  upload uses) and accepts only an answer of exactly the right length — a
 *  206 of the range, or a 200 of the whole file, which it slices. Anything
 *  else falls back to the old whole-blob read: slower, never wrong, and the
 *  folder-parentage boundary above has already run either way. */
function qaReadChunkBytes_(file, fid, size, range) {
  try {
    const resp = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fid) + '?alt=media&supportsAllDrives=true', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: qaRangeHeader_(range) },
      muteHttpExceptions: true,
    });
    const code = resp.getResponseCode();
    const got = resp.getContent();
    if (code === 206 && got.length === range.end - range.start) return got;
    if (code === 200 && got.length === size) return got.slice(range.start, range.end);
  } catch (e) { /* fall through to the whole-blob read */ }
  return file.getBlob().getBytes().slice(range.start, range.end);
}
/** Agent playback of a SHARED review (Phase-3 follow-on, 2026-08-28) — the
 *  audio path getMyQaReviews deliberately omitted, now with the SAME double
 *  scope: EMPLOYEE-gated (bare read {error} — the GATE-SHAPE rule,
 *  deliberately NOT canSeeQa_), and the recording row is resolved READ-ONLY
 *  from the QA store FIRST — SharedMs set AND Agent = the caller's roster
 *  name — BEFORE any Drive access. Every scope refusal is the generic
 *  'Recording not found.' so existence never leaks. The Drive byte boundary
 *  itself is the SHARED qaAudioChunkFor_, so the two playback paths cannot
 *  drift. Unsharing (SharedMs → 0) revokes playback on the next chunk. */
function getMyQaReviewAudioChunk(fileId, chunkIndex) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const fid = String(fileId || '').trim();
    if (!/^[a-zA-Z0-9_-]{10,}$/.test(fid)) return { error: 'Recording not found.' };
    let storeSet = false;
    try { storeSet = !!(PropertiesService.getScriptProperties().getProperty('QA_SS_ID')); } catch (e) {}
    if (typeof _TEST_OVERRIDE_QA_SS_ID !== 'undefined' && _TEST_OVERRIDE_QA_SS_ID) storeSet = true;
    const myName = String(emp.name || '').trim().toLowerCase();
    if (!storeSet || !myName) return { error: 'Recording not found.' };
    const sheet = getQaSS_().getSheetByName(QA_RECORDINGS_TAB);   // read-only — never provisions
    if (!sheet) return { error: 'Recording not found.' };
    const found = qaFindRecordingRow_(sheet, fid);
    if (!found) return { error: 'Recording not found.' };
    if (!(Number(found.row[QAR.SHARED_MS]) > 0)) return { error: 'Recording not found.' };   // shared-gated
    if (!qaRowIsMine_(found.row, emp, qaMyNameUnique_(emp))) return { error: 'Recording not found.' };   // id-scoped (F-16)
    return qaAudioChunkFor_(fid, chunkIndex);
  } catch (err) { return { error: err.message }; }
}
/** A recording's ACTIVE timestamped comments, by timeline position. */
function qaListComments(fileId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !canSeeQa_(emp)) return { error: 'QA access required.' };
    const fid = String(fileId || '').trim();
    const ss = getQaSS_();
    const selfNo = qaSelfReviewRefusalFor_(emp, ss, fid);   // QA-2 (cycle 23)
    if (selfNo) return { error: selfNo };
    const sheet = ss.getSheetByName(QA_COMMENTS_TAB);
    if (!fid || !sheet || sheet.getLastRow() < 2) return { comments: [], canModerate: !!emp.isManager };
    const want = {}; want[fid] = true;
    const rows = qaRowsForFiles_(sheet, QAC.FILE_ID, QA_COMMENTS_HEADERS.length, want);   // F42 — however old
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][QAC.FILE_ID] || '').trim() !== fid) continue;
      if (String(rows[i][QAC.STATUS] || '').trim().toLowerCase() !== 'active') continue;
      out.push({
        commentId: String(rows[i][QAC.ID] || ''),
        empId: String(rows[i][QAC.EMP_ID] || ''),
        name: String(rows[i][QAC.EMP_NAME] || ''),
        atSec: Number(rows[i][QAC.AT_SEC]) || 0,
        text: String(rows[i][QAC.TEXT] || ''),
        createdMs: Number(rows[i][QAC.CREATED_MS]) || 0,
        mine: String(rows[i][QAC.EMP_ID] || '') === String(emp.id),
      });
    }
    out.sort(function (a, b) { return a.atSec - b.atSec; });
    return { comments: out, canModerate: !!emp.isManager };
  } catch (err) { return { error: err.message }; }
}
/** Add a timestamped comment. QA-gated (NOT merely employee — review notes
 *  are QA/HR-adjacent), locked, target-must-exist (a junk fileId cannot seed
 *  rows — the IntakeFeedback posture), over-cap REFUSES. The audit row is
 *  id-only: comment text may name a patient, so it stays in the QA store. */
function qaAddComment(fileId, atSec, text) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fid = String(fileId || '').trim();
    if (!fid) return { success: false, error: 'Missing recording id.' };
    const at = Math.round(Number(atSec) * 10) / 10;
    if (!isFinite(at) || at < 0 || at > QA_COMMENT_MAX_AT_SEC) return { success: false, error: 'Bad timestamp.' };
    const t = String(text || '').trim();
    if (!t) return { success: false, error: 'Write a comment first.' };
    if (t.length > QA_COMMENT_MAX_CHARS) {
      return { success: false, error: 'Comments are capped at ' + QA_COMMENT_MAX_CHARS + ' characters (' + t.length + ') — trim it and post again.' };
    }
    const recSheet = getOrCreateQaRecordingsSheet_();
    const rec = qaFindRecordingRow_(recSheet, fid);
    if (!rec) return { success: false, error: 'Recording not found.' };
    const selfNo = qaSelfReviewRefusal_(emp, [{ name: rec.row[QAR.AGENT], id: rec.row[QAR.AGENT_ID] }]);   // QA-2 (cycle 23)
    if (selfNo) return { success: false, error: selfNo };
    const commentId = Utilities.getUuid();
    appendRowsTextSafe_(getOrCreateQaCommentsSheet_(), [[
      commentId, fid, emp.id, emp.name, at, t, Date.now(), 'active',   // AtSec/CreatedMs: NUMBER cells
    ]], QA_COMMENTS_TEXT_IDX);   // S2: Text is a '@' column — raw there, sheet-safe elsewhere
    writeAuditLog_(emp, 'QaCommentAdd', '', '', false, 0, 'fileId=' + fid + '; commentId=' + commentId, emp.email);
    return { success: true, commentId: commentId, atSec: at };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Soft-delete a comment — its AUTHOR or a manager (the kbDeleteComment
 *  shape: rows are never removed, Status flips to 'deleted'). */
function qaDeleteComment(commentId) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const wanted = String(commentId || '').trim();
    if (!wanted) return { success: false, error: 'Missing comment id.' };
    const sheet = getQaSS_().getSheetByName(QA_COMMENTS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { success: false, error: 'Comment not found.' };
    const last = sheet.getLastRow();
    const start = 2;   // F42 (cycle 25): the whole id column — a comment on an old review is deletable too
    const ids = sheet.getRange(start, QAC.ID + 1, last - start + 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '') !== wanted) continue;
      const rowIdx = start + i;
      const row = sheet.getRange(rowIdx, 1, 1, QA_COMMENTS_HEADERS.length).getValues()[0];
      if (String(row[QAC.STATUS] || '').trim().toLowerCase() !== 'active') return { success: true, already: true };
      if (String(row[QAC.EMP_ID] || '') !== String(emp.id) && !emp.isManager) {
        return { success: false, error: 'Only the comment\'s author or a manager can remove it.' };
      }
      sheet.getRange(rowIdx, QAC.STATUS + 1).setValue(sheetSafe_('deleted'));
      writeAuditLog_(emp, 'QaCommentDelete', '', '', false, 0, 'commentId=' + wanted, emp.email);
      return { success: true };
    }
    return { success: false, error: 'Comment not found.' };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}

// ── QA Phase 2 — agent attribution, scorecards, per-agent stats ─────────────
/** PURE (Node-pinned) — lenient sanitize of the QA_SCORECARD_CRITERIA Script
 *  Property blob (the L-12 rule). [{key,label}]: key kebab 2-24 chars, label
 *  trimmed ≤60, deduped, cap 12; null (→ CONFIG seed) when nothing survives. */
function qaCriteriaSanitize_(arr) {
  if (!Array.isArray(arr)) return null;
  const out = [];
  const seen = {};
  for (let i = 0; i < arr.length && out.length < 12; i++) {
    const c = arr[i] || {};
    const key = String(c.key || '').trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,23}$/.test(key) || seen[key]) continue;
    const label = String(c.label || '').trim().substring(0, 60);
    if (!label) continue;
    const type = qaCritType_(c);
    const entry = { key: key, label: label };
    if (type === 'choice') {
      // A dropdown with fewer than two usable options cannot be answered —
      // the criterion is DROPPED (lenient read), never demoted to a scale
      // that would re-type its stored answers.
      const opts = qaChoiceOptionsSanitize_(c.options);
      if (opts.length < QA_CHOICE_OPTIONS_MIN) continue;
      entry.type = 'choice';
      entry.options = opts;
    } else if (type === 'check') {
      entry.type = 'check';
    }
    seen[key] = true;
    out.push(entry);
  }
  return out.length ? out : null;
}
/** The criterion's type — absent/unknown reads as `scale` (every pre-existing
 *  criterion), so a stored blob written before types existed is unchanged. */
function qaCritType_(c) {
  const t = String((c && c.type) || '').trim().toLowerCase();
  return QA_CRITERION_TYPES.indexOf(t) >= 0 ? t : 'scale';
}
/** PURE (Node-pinned) — a choice criterion's options: trimmed, ≤40 chars,
 *  deduped case-insensitively, capped, and NEVER a bare number (a numeric
 *  option text would parse as a 1–5 score inside the type-blind folds). */
function qaChoiceOptionsSanitize_(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = {};
  for (let i = 0; i < arr.length && out.length < QA_CHOICE_OPTIONS_MAX; i++) {
    const o = String(arr[i] == null ? '' : arr[i]).trim().substring(0, QA_CHOICE_OPTION_MAX_CHARS);
    if (!o || qaOptionIsNumeric_(o) || seen[o.toLowerCase()]) continue;
    seen[o.toLowerCase()] = true;
    out.push(o);
  }
  return out;
}
/** Would this dropdown option READ AS A SCORE downstream? (F5, 2026-09-09.)
 *  The guard must be as wide as the parse it protects, and it was not: the
 *  consumers (qaCardStats_, qaStatsAggregate_, qaCalibration_, the coverage
 *  join) all decide "is this a 1–5 score" with Number(v), which accepts three
 *  forms the old decimal regex refused — "4." → 4, "0x5" → 5, "1e0" → 1. An
 *  option so named would fold its answers into the QA scale averages that
 *  drive coverage avg, calibration means and the exemption thresholds
 *  (avg ≥ 4.5, minCriterion ≥ 4). isFinite(Number()) IS the consumers' own
 *  test, so the accept-set can no longer be narrower than the parse. NOTE the
 *  empty string is deliberately NOT numeric here — Number('') is 0, but a
 *  blank option is already dropped by the caller as falsy. */
function qaOptionIsNumeric_(o) {
  const t = String(o == null ? '' : o).trim();
  return t !== '' && isFinite(Number(t));
}
/** PURE (Node-pinned) — normalize ONE client-supplied rating against its
 *  criterion. Returns {value} (the canonical stored form) or {error}. scale →
 *  an integer 1–5; check → 'yes'/'no' (true/false/1/0/'y'/'n' accepted);
 *  choice → the option text, matched case-insensitively and stored in the
 *  criterion's own spelling. An answer the type cannot take is REFUSED by
 *  name, never coerced (the INV-96 refuse-not-drop posture). */
function qaRatingNormalize_(criterion, raw) {
  const type = qaCritType_(criterion);
  const label = String((criterion && criterion.label) || (criterion && criterion.key) || 'criterion');
  if (type === 'scale') {
    const v = parseInt(raw, 10);
    if (!(v >= 1 && v <= 5) || String(raw).trim() !== String(v)) return { error: 'Ratings must be 1–5 (' + label + ').' };
    return { value: v };
  }
  if (type === 'check') {
    const t = String(raw === true ? 'yes' : raw === false ? 'no' : raw == null ? '' : raw).trim().toLowerCase();
    if (t === 'yes' || t === 'true' || t === 'y' || t === '1') return { value: QA_CHECK_YES };
    if (t === 'no' || t === 'false' || t === 'n' || t === '0') return { value: QA_CHECK_NO };
    return { error: label + ' takes Yes or No.' };
  }
  const want = String(raw == null ? '' : raw).trim().toLowerCase();
  const opts = (criterion && criterion.options) || [];
  for (let i = 0; i < opts.length; i++) {
    if (String(opts[i]).trim().toLowerCase() === want) return { value: String(opts[i]) };
  }
  return { error: label + ' must be one of: ' + opts.join(', ') + '.' };
}
function getQaScorecardCriteria_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty('QA_SCORECARD_CRITERIA');
    if (raw) {
      const clean = qaCriteriaSanitize_(JSON.parse(raw));
      if (clean) return clean;
    }
  } catch (e) { /* corrupt property degrades to the seed */ }
  return QA_SCORECARD_CRITERIA;
}
/** Admin editor for the scorecard criteria (Script Property
 *  QA_SCORECARD_CRITERIA; the CONFIG QA_SCORECARD_CRITERIA list stays the
 *  seed). STRICT named-error save over the lenient sanitize-on-read (the
 *  saveBreakSchedules pattern) — a save this validator accepts always
 *  round-trips through qaCriteriaSanitize_ unchanged. Saving the exact seed
 *  DELETES the property (the umsTheme posture — back to CONFIG entirely).
 *  RENAMING a key orphans old ratings from that column (the stats fold and
 *  scorecards read by key), so the client warns and add/remove is the
 *  recommended edit. Admin tier (INV-136). */
function saveQaScorecardCriteria(list) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!Array.isArray(list)) return { success: false, error: 'Expected a criteria list.' };
    if (!(list.length >= 1 && list.length <= 12)) {
      return { success: false, error: 'Between 1 and 12 criteria.' };
    }
    const clean = [];
    const seen = {};
    for (let i = 0; i < list.length; i++) {
      const c = list[i] || {};
      const key = String(c.key || '').trim().toLowerCase();
      if (!/^[a-z][a-z0-9-]{1,23}$/.test(key)) {
        return { success: false, error: 'Not a valid criterion key: "' + String(c.key || '') +
          '" — lowercase letters/digits/hyphens, 2–24 chars, starting with a letter.' };
      }
      if (seen[key]) return { success: false, error: 'Duplicate criterion key: "' + key + '".' };
      const label = String(c.label || '').trim();
      if (!label) return { success: false, error: 'Criterion "' + key + '" needs a label.' };
      if (label.length > 60) return { success: false, error: 'Label for "' + key + '" is over 60 characters.' };
      const typeRaw = String(c.type || 'scale').trim().toLowerCase();
      if (QA_CRITERION_TYPES.indexOf(typeRaw) < 0) {
        return { success: false, error: 'Unknown type "' + String(c.type) + '" for "' + key + '" — scale, check or choice.' };
      }
      const entry = { key: key, label: label };
      if (typeRaw === 'choice') {
        const rawOpts = Array.isArray(c.options) ? c.options : String(c.options || '').split(',');
        const trimmed = rawOpts.map(function (o) { return String(o == null ? '' : o).trim(); }).filter(Boolean);
        for (let j = 0; j < trimmed.length; j++) {
          if (trimmed[j].length > QA_CHOICE_OPTION_MAX_CHARS) return { success: false, error: 'Option "' + trimmed[j].substring(0, 20) + '…" for "' + key + '" is over ' + QA_CHOICE_OPTION_MAX_CHARS + ' characters.' };
          if (qaOptionIsNumeric_(trimmed[j])) return { success: false, error: 'Option "' + trimmed[j] + '" for "' + key + '" is a bare number — dropdown options must be words, so an answer never reads as a 1–5 score.' };
        }
        const opts = qaChoiceOptionsSanitize_(trimmed);
        if (opts.length !== trimmed.length) return { success: false, error: 'Duplicate option in "' + key + '".' };
        if (opts.length < QA_CHOICE_OPTIONS_MIN || opts.length > QA_CHOICE_OPTIONS_MAX) {
          return { success: false, error: 'Dropdown "' + key + '" needs ' + QA_CHOICE_OPTIONS_MIN + '–' + QA_CHOICE_OPTIONS_MAX + ' options (comma-separated).' };
        }
        entry.type = 'choice';
        entry.options = opts;
      } else if (typeRaw === 'check') {
        entry.type = 'check';
      }
      seen[key] = true;
      clean.push(entry);
    }
    const props = PropertiesService.getScriptProperties();
    if (JSON.stringify(clean) === JSON.stringify(QA_SCORECARD_CRITERIA)) {
      props.deleteProperty('QA_SCORECARD_CRITERIA');   // back to the CONFIG seed entirely
    } else {
      propSetBounded_('QA_SCORECARD_CRITERIA', JSON.stringify(clean), { hint: 'remove a criterion or shorten its options' });
    }
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0,
      'qaScorecardCriteria; count=' + clean.length, emp.email);
    return { success: true, qaCriteria: { live: getQaScorecardCriteria_(), seed: QA_SCORECARD_CRITERIA } };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Is the QA store configured? (Script Property QA_SS_ID, or the test
 *  override.) Consulted by the retention purge + its liveness check so an
 *  enabled window with NO store never runs — or nags (INV-186). */
function qaStoreConfigured_() {
  if (typeof _TEST_OVERRIDE_QA_SS_ID !== 'undefined' && _TEST_OVERRIDE_QA_SS_ID) return true;
  try { return !!(PropertiesService.getScriptProperties().getProperty('QA_SS_ID')); }
  catch (e) { return false; }
}
/** QA review-record retention window: Script Property QA_REVIEW_RETENTION_DAYS
 *  first, else CONFIG.QA_REVIEW_RETENTION_DAYS. 0/neg/unparseable → 0
 *  (disabled — the getNoteRetentionDays_ shape). */
function qaReviewRetentionDays_() {
  const prop = PropertiesService.getScriptProperties().getProperty('QA_REVIEW_RETENTION_DAYS');
  const raw = (prop != null && prop !== '') ? prop : (CONFIG.QA_REVIEW_RETENTION_DAYS || 0);
  const v = parseInt(raw, 10);
  return (isNaN(v) || v < 0) ? 0 : v;
}
/** QA review-record retention purge (Phase-3 follow-on, 2026-08-28 —
 *  default OFF). Irreversibly deletes QaComments + QaScorecards rows older
 *  than the window; the QaRecordings INDEX and the Drive audio files are
 *  NEVER touched (the operator manages recordings in Drive). ms NUMBER
 *  cells, so no date coercion; a 0/garbage CreatedMs is never deleted
 *  (fail-safe — the unparseable-date rule). Top-level trigger target →
 *  reachable via google.script.run, so INV-44-gated; locked (INV-01);
 *  counts-only audit EVERY enabled run (the job-liveness heartbeat,
 *  INV-161). Read-only w.r.t. tab existence — never provisions. */
function purgeOldQaReviews() {
  assertManagerCaller_('purgeOldQaReviews');
  // QA-3: the F4 rule — a caught failure reaches nobody unless recorded; since
  // ST2 (cycle 25 E1) the runner records a throw as a FAILED outcome.
  return runAutomationJob_('QaReviewPurge', function () {
    const days = qaReviewRetentionDays_();
    if (!days) {
      Logger.log('purgeOldQaReviews: retention disabled (QA_REVIEW_RETENTION_DAYS=0) — nothing purged.');
      return { outcome: automationOutcome_('ok') };   // a disabled job is a clean run
    }
    if (!qaStoreConfigured_()) {
      Logger.log('purgeOldQaReviews: QA_SS_ID not set — nothing to purge.');
      return { outcome: automationOutcome_('ok') };   // no QA store — nothing exists to purge
    }
    const cutoffMs = Date.now() - days * 86400000;
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let comments = 0, scorecards = 0;
    try {
      const ss = getQaSS_();
      [[QA_COMMENTS_TAB, QAC.CREATED_MS, function (n) { comments = n; }],
       [QA_SCORECARDS_TAB, QSC.CREATED_MS, function (n) { scorecards = n; }]].forEach(function (t) {
        const sheet = ss.getSheetByName(t[0]);
        if (!sheet || sheet.getLastRow() < 2) return;
        // QA-3 (cycle 23): the shared deleter, not a hand-written loop — the
        // loop had no spare row, so a full grid whose every row had expired
        // threw on its LAST delete (C5's sibling), the audit row below was
        // never written, and every later run threw on the survivor. The cells
        // are NUMBER ms, read by qaPurgeMs_ (a 0/garbage stamp is never deleted).
        t[2](purgeSheetRowsOlderThan_(sheet, t[1], cutoffMs, qaPurgeMs_));
      });
    } finally {
      lock.releaseLock();
    }
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'QaReviewPurge', '', '', false, 0,
      `retentionDays=${days}; commentsRemoved=${comments}; scorecardsRemoved=${scorecards}`);
    Logger.log(`purgeOldQaReviews: removed ${comments} comment(s) + ${scorecards} scorecard(s) older than ${days} day(s).`);
    return { outcome: automationOutcome_('ok') };
  });
}
/** PURE (Node-pinned) — QA-3: a QA review row's CreatedMs as epoch ms, or null
 *  (never deleted) for a 0, blank or non-numeric cell. */
function qaPurgeMs_(v) {
  const ms = Number(v);
  return (isFinite(ms) && ms > 0) ? ms : null;
}
/** Set which AGENT a recording belongs to (feeds the per-agent stats). Free
 *  text bounded ≤80 chars — roster names ride the queue payload as a datalist,
 *  but an EX-agent's recording must stay attributable, so this is not
 *  roster-validated. An empty name CLEARS the attribution. QA-gated, locked.
 *  The audit row is id-only: the agent NAME stays in the QA store, the same
 *  INV-32/196 rule as recording file names. */
function qaSetRecordingAgent(fileId, agentName) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fid = String(fileId || '').trim();
    const name = String(agentName || '').trim().substring(0, 80);
    const sheet = getOrCreateQaRecordingsSheet_();
    const found = qaFindRecordingRow_(sheet, fid);
    if (!found) return { success: false, error: 'Recording not found.' };
    // F-16 (2026-09-18): the roster id is resolved AT WRITE and stored beside
    // the name, so the agent-facing reads scope by id ('' when the name is
    // blank, off-roster, or shared by two roster rows — an ambiguous name
    // releases to nobody rather than to both).
    const agentId = qaRosterIdByName_(name);
    // S6: neither the recording's CURRENT agent nor the NEW one may be the
    // caller — moving your own call to someone else, or claiming another's
    // as yours, is reviewing your own record by another route.
    const selfNo = qaSelfReviewRefusal_(emp, [{ name: found.row[QAR.AGENT], id: found.row[QAR.AGENT_ID] }, { name: name, id: agentId }]);
    if (selfNo) return { success: false, error: selfNo };
    // S5 (cycle 22): a share is a release TO an agent. Re-attributing a shared
    // review used to hand it to the NEW agent, and clearing the agent left it
    // "shared with nobody" — a state qaSetRecordingShared itself refuses to
    // create. A changed agent withdraws the share; re-sharing is deliberate.
    const prevAgent = String(found.row[QAR.AGENT] || '').trim();
    const unshare = qaAgentChangeUnshares_(prevAgent, name, found.row[QAR.SHARED_MS]);
    sheet.getRange(found.rowIdx, QAR.AGENT + 1, 1, 1).setNumberFormat('@').setValue(sheetText_(name));   // S2: a '@' column
    sheet.getRange(found.rowIdx, QAR.AGENT_ID + 1, 1, 1).setNumberFormat('@').setValue(sheetText_(agentId));
    if (unshare) sheet.getRange(found.rowIdx, QAR.SHARED_MS + 1).setValue(sheetSafe_(0));
    writeAuditLog_(emp, 'QaAgentSet', '', '', false, 0, 'fileId=' + fid + (name ? '' : '; cleared') + (unshare ? '; unshared' : ''), emp.email);
    // Q7 — the roster id the coaching hand-off keys off (the name itself
    // never leaves the QA store's return; the id is what the composer needs).
    return { success: true, agent: name, agentEmpId: agentId, unshared: unshare };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** PURE (S5, cycle 22) — does setting the agent from `prev` to `next`
 *  withdraw a live share? Only when the recording IS shared and the agent
 *  actually changes (case-insensitive) — re-saving the same name keeps it. */
function qaAgentChangeUnshares_(prev, next, sharedMs) {
  if (!(Number(sharedMs) > 0)) return false;
  return String(prev || '').trim().toLowerCase() !== String(next || '').trim().toLowerCase();
}
/** Save a structured scorecard for a recording. QA-gated, locked,
 *  target-must-exist (the qaAddComment posture). Ratings are validated
 *  against the CURRENT criteria and an UNKNOWN key is REJECTED by name, not
 *  whitelist-dropped — a review record with silently missing ratings would
 *  misrepresent the review (the INV-96 refuse-not-drop posture); the client
 *  reloads and re-scores. Append-only: latest per (recording, reviewer) wins
 *  everywhere it is read (qaLatestScorecards_). Audit row is id-only. */
function qaSaveScorecard(fileId, ratings, notes) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fid = String(fileId || '').trim();
    if (!fid) return { success: false, error: 'Missing recording id.' };
    if (!ratings || typeof ratings !== 'object' || Array.isArray(ratings)) {
      return { success: false, error: 'Expected a ratings map.' };
    }
    const criteria = getQaScorecardCriteria_();
    const known = {};
    criteria.forEach(function (c) { known[c.key] = c; });
    const clean = {};
    let count = 0;
    const keys = Object.keys(ratings);
    for (let i = 0; i < keys.length; i++) {
      const k = String(keys[i]).trim().toLowerCase();
      if (!known[k]) return { success: false, error: 'Scorecard criteria changed since this page loaded — reload and score again.' };
      // Per TYPE (scale 1–5 / check yes-no / choice option) — a non-scale
      // answer is stored NON-NUMERIC so every numeric fold stays type-blind.
      const norm = qaRatingNormalize_(known[k], ratings[keys[i]]);
      if (norm.error) return { success: false, error: norm.error };
      clean[k] = norm.value; count++;
    }
    if (!count) return { success: false, error: 'Rate at least one criterion.' };
    const t = String(notes || '').trim();
    if (t.length > QA_SCORECARD_NOTES_MAX) {
      return { success: false, error: 'Notes are capped at ' + QA_SCORECARD_NOTES_MAX + ' characters (' + t.length + ') — trim them and save again.' };
    }
    const recSheet = getOrCreateQaRecordingsSheet_();
    const rec = qaFindRecordingRow_(recSheet, fid);
    if (!rec) return { success: false, error: 'Recording not found.' };
    const selfNo = qaSelfReviewRefusal_(emp, [{ name: rec.row[QAR.AGENT], id: rec.row[QAR.AGENT_ID] }]);   // S6
    if (selfNo) return { success: false, error: selfNo };
    const scorecardId = Utilities.getUuid();
    appendRowsTextSafe_(getOrCreateQaScorecardsSheet_(), [[
      scorecardId, fid, emp.id, emp.name, JSON.stringify(clean), t, Date.now(),
    ]], QA_SCORECARDS_TEXT_IDX);   // S2: Notes is a '@' column
    writeAuditLog_(emp, 'QaScorecardSave', '', '', false, 0, 'fileId=' + fid + '; scorecardId=' + scorecardId, emp.email);
    return { success: true, scorecardId: scorecardId };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** PURE (Node-pinned; F42, cycle 25) — ascending 0-based row indexes as
 *  inclusive [start, end] runs, joining two when fewer than `gap` rows lie
 *  between them (one range read beats many single-row reads). */
function qaRowRuns_(idxs, gap) {
  const out = [];
  (idxs || []).forEach(function (i) {
    const r = out[out.length - 1];
    if (r && i - r[1] <= (gap || 0) + 1) r[1] = i; else out.push([i, i]);
  });
  return out;
}
/** F42 (cycle 25) — every row of `sheet` whose `fileCol` is in `wanted`
 *  ({fileId: true}), in sheet order, however old: ONE read of the id column,
 *  then only the runs that hold a match. The tail read missed an old review's
 *  rows once newer recordings had pushed them out, and the review rendered
 *  empty. */
function qaRowsForFiles_(sheet, fileCol, width, wanted) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const last = sheet.getLastRow();
  const ids = sheet.getRange(2, fileCol + 1, last - 1, 1).getValues();
  const idxs = [];
  for (let i = 0; i < ids.length; i++) if (qaWants_(wanted, ids[i][0])) idxs.push(i);
  const out = [];
  qaRowRuns_(idxs, QA_ROW_RUN_GAP).forEach(function (run) {
    const rows = sheet.getRange(run[0] + 2, 1, run[1] - run[0] + 1, width).getValues();
    rows.forEach(function (r) { if (qaWants_(wanted, r[fileCol])) out.push(r); });
  });
  return out;
}
/** PURE — is this cell's id one of `wanted`'s OWN keys? A plain lookup would
 *  read an id like "constructor" off the object's prototype. */
function qaWants_(wanted, id) {
  const k = String(id || '').trim();
  return !!k && Object.prototype.hasOwnProperty.call(wanted || {}, k) && !!wanted[k];
}
/** QaScorecards parsed defensively — a corrupt RatingsJson row is skipped,
 *  never a broken read. All rows: a bounded tail (`truncated` says so). One
 *  recording (`fid`) or a set (`fidSet`, {fileId: true}): every row of those
 *  recordings, however old (F42). */
function qaReadScorecards_(fid, fidSet) {
  const sheet = getQaSS_().getSheetByName(QA_SCORECARDS_TAB);
  if (!sheet || sheet.getLastRow() < 2) return { cards: [], truncated: false };
  const last = sheet.getLastRow();
  let rows, start = 2;
  const wanted = fidSet || (fid ? (function () { const w = {}; w[fid] = true; return w; })() : null);
  if (wanted) {
    rows = qaRowsForFiles_(sheet, QSC.FILE_ID, QA_SCORECARDS_HEADERS.length, wanted);
  } else {
    start = Math.max(2, last - QA_SCORECARDS_SCAN + 1);
    rows = sheet.getRange(start, 1, last - start + 1, QA_SCORECARDS_HEADERS.length).getValues();
  }
  const cards = [];
  for (let i = 0; i < rows.length; i++) {
    if (wanted && !qaWants_(wanted, rows[i][QSC.FILE_ID])) continue;
    let ratings = null;
    try { ratings = JSON.parse(String(rows[i][QSC.RATINGS] || '')); } catch (e) { ratings = null; }
    if (!ratings || typeof ratings !== 'object' || Array.isArray(ratings)) continue;
    cards.push({
      scorecardId: String(rows[i][QSC.ID] || ''),
      fileId: String(rows[i][QSC.FILE_ID] || ''),
      empId: String(rows[i][QSC.EMP_ID] || ''),
      name: String(rows[i][QSC.EMP_NAME] || ''),
      ratings: ratings,
      notes: String(rows[i][QSC.NOTES] || ''),
      createdMs: Number(rows[i][QSC.CREATED_MS]) || 0,
    });
  }
  return { cards: cards, truncated: start > 2 };
}
/** PURE (Node-pinned) — latest scorecard per (recording, reviewer). Iterate
 *  in sheet (append) order: a createdMs tie keeps the LATER row. */
function qaLatestScorecards_(cards) {
  const latest = {};
  for (let i = 0; i < (cards || []).length; i++) {
    const c = cards[i] || {};
    const k = String(c.fileId || '') + '|' + String(c.empId || '');
    if (!latest[k] || Number(c.createdMs || 0) >= Number(latest[k].createdMs || 0)) latest[k] = c;
  }
  return Object.keys(latest).map(function (k) { return latest[k]; });
}
/** A recording's scorecards (latest per reviewer, newest first) + the live
 *  criteria, for the detail's scorecard card. QA-gated, read-only. */
function qaListScorecards(fileId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !canSeeQa_(emp)) return { error: 'QA access required.' };
    const fid = String(fileId || '').trim();
    if (!fid) return { error: 'Missing recording id.' };
    const selfNo = qaSelfReviewRefusalFor_(emp, getQaSS_(), fid);   // QA-2 (cycle 23)
    if (selfNo) return { error: selfNo };
    const read = qaReadScorecards_(fid);
    const cards = qaLatestScorecards_(read.cards);
    cards.sort(function (a, b) { return b.createdMs - a.createdMs; });
    return { scorecards: cards, criteria: getQaScorecardCriteria_(), selfEmpId: String(emp.id) };
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — the per-agent stats fold. recs: [{fileId, agent,
 *  status}]; cards: LATEST-folded [{fileId, ratings}]; criteria: the live
 *  set. A blank agent buckets under '(unassigned)' — visible, never dropped
 *  (INV-169 spirit); a card whose recording is not in the indexed set is
 *  SKIPPED (an agent is never invented); a criterion with no ratings reads
 *  null, never a confident 0 (INV-187). avgScore = mean of each card's own
 *  mean, so a card scored on 3 criteria weighs the same as one scored on 5.
 *  Ratings under keys the criteria no longer carry still count toward the
 *  card's own mean (the review happened) but land in no column. */
function qaStatsAggregate_(recs, cards, criteria) {
  const byAgent = {};
  const agentOf = {};
  const mk = function (a) {
    if (!byAgent[a]) {
      const pc = {};
      (criteria || []).forEach(function (c) { pc[c.key] = { sum: 0, n: 0 }; });
      byAgent[a] = { agent: a, recordings: 0, reviewed: 0, scorecards: 0, _scoreSum: 0, _pc: pc };
    }
    return byAgent[a];
  };
  // QA2-5 (cycle 23): one row per agent whatever the capitalisation — "maria
  // garcia" and "Maria Garcia" were two Stats rows. Keyed case-folded,
  // labelled with the first spelling seen (the coverage join's rule).
  const label = {};
  (recs || []).forEach(function (r) {
    const raw = String((r && r.agent) || '').trim() || '(unassigned)';
    const fk = raw.toLowerCase();
    if (!label[fk]) label[fk] = raw;
    const a = label[fk];
    agentOf[String((r && r.fileId) || '')] = a;
    const b = mk(a);
    b.recordings++;
    if (String((r && r.status) || '') === 'done') b.reviewed++;
  });
  (cards || []).forEach(function (c) {
    const a = agentOf[String((c && c.fileId) || '')];
    if (!a) return;
    const b = mk(a);
    let sum = 0, n = 0;
    Object.keys((c && c.ratings) || {}).forEach(function (k) {
      const v = Number(c.ratings[k]);
      if (!(v >= 1 && v <= 5)) return;
      if (b._pc[k]) { b._pc[k].sum += v; b._pc[k].n++; }
      sum += v; n++;
    });
    if (!n) return;
    b.scorecards++;
    b._scoreSum += sum / n;
  });
  return Object.keys(byAgent).map(function (a) {
    const b = byAgent[a];
    const perCriterion = {};
    Object.keys(b._pc).forEach(function (k) {
      perCriterion[k] = b._pc[k].n ? Math.round((b._pc[k].sum / b._pc[k].n) * 10) / 10 : null;
    });
    return {
      agent: b.agent, recordings: b.recordings, reviewed: b.reviewed,
      scorecards: b.scorecards,
      avgScore: b.scorecards ? Math.round((b._scoreSum / b.scorecards) * 10) / 10 : null,
      perCriterion: perCriterion,
    };
  }).sort(function (x, y) { return y.recordings - x.recordings || (x.agent > y.agent ? 1 : -1); });
}
/** Per-agent QA stats (the qaStats tab). QA-gated, read-only, bounded both
 *  reads with truncation REPORTED (INV-169). */
function getQaStats() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !canSeeQa_(emp)) return { error: 'QA access required.' };
    let storeSet = true;
    try { storeSet = !!(PropertiesService.getScriptProperties().getProperty('QA_SS_ID')); } catch (e) {}
    if (typeof _TEST_OVERRIDE_QA_SS_ID !== 'undefined' && _TEST_OVERRIDE_QA_SS_ID) storeSet = true;
    const criteria = getQaScorecardCriteria_();
    if (!storeSet) return { notConfigured: true, agents: [], criteria: criteria };
    const recSheet = getOrCreateQaRecordingsSheet_();
    const recs = [];
    let recTruncated = false;
    const last = recSheet.getLastRow();
    if (last >= 2) {
      const start = Math.max(2, last - QA_LIST_SCAN + 1);
      recTruncated = start > 2;
      const rows = recSheet.getRange(start, 1, last - start + 1, QA_RECORDINGS_HEADERS.length).getValues();
      for (let i = 0; i < rows.length; i++) {
        const fid = String(rows[i][QAR.FILE_ID] || '').trim();
        if (!fid) continue;
        recs.push({ fileId: fid, name: String(rows[i][QAR.NAME] || ''),
                    agent: String(rows[i][QAR.AGENT] || '').trim(), status: qaStatus_(rows[i][QAR.STATUS]) });
      }
    }
    const read = qaReadScorecards_(null);
    const latest = qaLatestScorecards_(read.cards);
    // Phase 3 — calibration: recordings scored by 2+ reviewers, widest
    // overall spread first (facts only; the reader judges). Names joined
    // here so the pure fold stays name-free.
    const nameOf = {};
    recs.forEach(function (r) { nameOf[r.fileId] = r.name; });
    const calibration = qaCalibration_(latest, criteria).map(function (row) {
      row.name = nameOf[row.fileId] || '';
      return row;
    });
    return {
      agents: qaStatsAggregate_(recs, latest, criteria),
      criteria: criteria,
      calibration: calibration,
      totalRecordings: recs.length,
      totalScorecards: latest.length,
      truncated: recTruncated || read.truncated,
    };
  } catch (err) { return { error: err.message }; }
}

// ── QA Log (operator 2026-09-04) ─────────────────────────────────────────────
// "One entry per call recording audited" — which is exactly what a scorecard
// row already IS. The Log is therefore a reviewer-centred READ over the same
// QaScorecards store (latest card per recording+reviewer, newest first), never
// a second table; the one addition is the recording-less audit below.
/** Is this FileId a recording-less (manual) audit's synthetic id? Such ids are
 *  minted here, never by Drive, so the audio boundary refuses them by
 *  construction (folder parentage fails) and the client skips the player. */
function qaIsManualId_(fid) { return String(fid || '').indexOf(QA_MANUAL_ID_PREFIX) === 0; }
/** The recording-less FALLBACK (operator: audits happen with a recording
 *  attached, for posterity, but the fallback must exist). Appends a
 *  QaRecordings row with a synthetic `manual-<uuid>` FileId, mime `manual`,
 *  status in_review assigned to the CALLER, so every downstream read — the
 *  scorecard, the coverage join, the stats fold, the Log — treats it as a
 *  reviewed recording. QA-gated, locked, audit row id-only (the label may
 *  name the caller/agent; it stays in the QA store — INV-32/196). */
function qaCreateManualRecording(agentName, label) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const name = String(label || '').trim();
    if (!name) return { success: false, error: 'Give the audit a label (e.g. the call date and caller).' };
    if (name.length > QA_MANUAL_LABEL_MAX) return { success: false, error: 'Label is capped at ' + QA_MANUAL_LABEL_MAX + ' characters.' };
    const agent = String(agentName || '').trim().substring(0, 80);
    // F48 (cycle 25): the roster id is resolved AT WRITE, as qaSetRecordingAgent
    // does (F-16) — a manual audit with no AgentId never released to its agent
    // (My Reviews scopes by id) — and S6 holds here too: an audit of your OWN
    // call, entered by hand, is reviewing your own record by another route.
    const agentId = qaRosterIdByName_(agent);
    const selfNo = qaSelfReviewRefusal_(emp, [{ name: agent, id: agentId }]);
    if (selfNo) return { success: false, error: selfNo };
    const fid = QA_MANUAL_ID_PREFIX + Utilities.getUuid();
    const now = Date.now();
    appendRowsTextSafe_(getOrCreateQaRecordingsSheet_(), [[
      fid, name, 0, 'manual', now, now, 'in_review', String(emp.email || '').trim().toLowerCase(), now, '', agent, 0, 0, '', agentId,
    ]], QA_RECORDINGS_TEXT_IDX);   // S2: FileId/Name/Agent/AgentId are '@' columns
    writeAuditLog_(emp, 'QaManualRecording', '', '', false, 0, 'fileId=' + fid, emp.email);
    return { success: true, fileId: fid };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** PURE (Node-pinned) — the Log fold. latestCards: LATEST-per-(recording,
 *  reviewer) cards; recs: {fileId → recording meta}; commentCounts: {fileId|
 *  empId → active comment count}; reviewerEmpId: '' = every reviewer; from/to
 *  = yyyy-MM-dd bounds (inclusive) compared against the card's day (a
 *  manager-tz yyyy-MM-dd the caller supplies per card via dayOf). Returns
 *  entries newest-first. A card whose recording is NOT indexed still lists
 *  (the audit happened — INV-187), with the recording fields blank. */
function qaLogEntries_(latestCards, recs, commentCounts, reviewerEmpId, from, to, dayOf) {
  const out = [];
  (latestCards || []).forEach(function (c) {
    if (!c) return;
    if (reviewerEmpId && String(c.empId) !== String(reviewerEmpId)) return;
    const day = dayOf(Number(c.createdMs) || 0);
    if (!day || day < from || day > to) return;
    const r = (recs && recs[c.fileId]) || null;
    const st = qaCardStats_(c);
    out.push({
      scorecardId: String(c.scorecardId || ''),
      fileId: String(c.fileId || ''),
      recordingName: r ? String(r.name || '') : '',
      agent: r ? String(r.agent || '') : '',
      agentEmpId: r ? String(r.agentEmpId || '') : '',
      recordingStatus: r ? String(r.status || '') : '',
      recordingCreatedMs: r ? Number(r.createdMs) || 0 : 0,
      manual: qaIsManualId_(c.fileId),
      indexed: !!r,
      reviewerEmpId: String(c.empId || ''),
      reviewerName: String(c.name || ''),
      createdMs: Number(c.createdMs) || 0,
      day: day,
      ratings: c.ratings || {},
      notes: String(c.notes || ''),
      avg: st ? Math.round(st.avg * 10) / 10 : null,
      comments: (commentCounts && commentCounts[String(c.fileId) + '|' + String(c.empId)]) || 0,
    });
  });
  out.sort(function (a, b) { return b.createdMs - a.createdMs; });
  return out;
}
/** The QA Log read. QA-gated; a NON-manager is scoped to their OWN entries
 *  whatever `reviewer` says (managers see every reviewer's log — operator
 *  decision); dates yyyy-MM-dd, span capped, default the trailing 30 days in
 *  the manager tz. One bounded read each of recordings / scorecards /
 *  comments; payload capped with the pre-slice total (INV-169). Also ships
 *  the caller's OPEN assignments (the "Log an audit" picker) and the roster
 *  names (the manual entry's agent datalist). */
function getQaLog(opts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !canSeeQa_(emp)) return { error: 'QA access required.' };
    opts = (opts && typeof opts === 'object') ? opts : {};
    const tz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    const todayYmd = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const dayRe = /^\d{4}-\d{2}-\d{2}$/;
    let to = dayRe.test(String(opts.to || '')) ? String(opts.to) : todayYmd;
    let from = dayRe.test(String(opts.from || '')) ? String(opts.from) : qaMsToYmd_(qaYmdMs_(to, tz) - (QA_LOG_DEFAULT_DAYS - 1) * 86400000);
    if (from > to) { const t = from; from = to; to = t; }
    const spanDays = Math.round((qaYmdMs_(to, tz) - qaYmdMs_(from, tz)) / 86400000) + 1;
    if (!(spanDays >= 1) || spanDays > QA_LOG_MAX_SPAN_DAYS) {
      return { error: 'The log range is at most ' + QA_LOG_MAX_SPAN_DAYS + ' days.' };
    }
    // Scope: a non-manager sees ONLY their own log, whatever they asked for.
    const wantAll = String(opts.reviewer || '') === '*';
    let reviewerEmpId = String(emp.id);
    if (emp.isManager) reviewerEmpId = wantAll ? '' : (String(opts.reviewer || '').trim() || String(emp.id));
    let storeSet = true;
    try { storeSet = !!(PropertiesService.getScriptProperties().getProperty('QA_SS_ID')); } catch (e) {}
    if (typeof _TEST_OVERRIDE_QA_SS_ID !== 'undefined' && _TEST_OVERRIDE_QA_SS_ID) storeSet = true;
    const base = {
      self: String(emp.id), selfName: String(emp.name || ''), isManager: !!emp.isManager,
      reviewer: reviewerEmpId, from: from, to: to, todayYmd: todayYmd,
      criteria: getQaScorecardCriteria_(), agentOptions: [],
      entries: [], total: 0, cap: QA_LOG_CAP, reviewers: [], pending: [], truncated: false,
    };
    try {
      const rrows = getEmployeeRosterRows_();
      for (let i = 1; i < rrows.length; i++) {
        if (!empRosterEmail_(rrows[i])) continue;   // INV-183
        const nm = String(rrows[i][EMP.NAME] || '').trim();
        if (nm && base.agentOptions.indexOf(nm) < 0) base.agentOptions.push(nm);
      }
      base.agentOptions.sort();
    } catch (e) { /* best-effort — the log still renders */ }
    if (!storeSet) { base.notConfigured = true; return base; }
    // Recordings (bounded tail) → meta by FileId + the caller's open assignments.
    const recs = {};
    const recSheet = getOrCreateQaRecordingsSheet_();
    const last = recSheet.getLastRow();
    const selfEmail = String(emp.email || '').trim().toLowerCase();
    let rosterIdsByName = {};
    try { rosterIdsByName = qaRosterIdIndex_(getEmployeeRosterRows_()); } catch (e) { rosterIdsByName = {}; }   // QA2-3
    if (last >= 2) {
      const start = Math.max(2, last - QA_LIST_SCAN + 1);
      base.truncated = start > 2;
      const rows = recSheet.getRange(start, 1, last - start + 1, QA_RECORDINGS_HEADERS.length).getValues();
      for (let i = 0; i < rows.length; i++) {
        const fid = String(rows[i][QAR.FILE_ID] || '').trim();
        if (!fid) continue;
        const agent = String(rows[i][QAR.AGENT] || '').trim();
        const status = qaStatus_(rows[i][QAR.STATUS]);
        recs[fid] = { name: String(rows[i][QAR.NAME] || ''), agent: agent,
                      agentEmpId: qaAgentEmpId_(rows[i][QAR.AGENT_ID], agent, rosterIdsByName),   // QA2-3
                      status: status, createdMs: Number(rows[i][QAR.CREATED_MS]) || 0 };
        if ((status === 'new' || status === 'in_review') &&
            String(rows[i][QAR.ASSIGNEE] || '').trim().toLowerCase() === selfEmail && base.pending.length < QA_LOG_PENDING_CAP) {
          base.pending.push({ fileId: fid, name: recs[fid].name, agent: agent, status: status, manual: qaIsManualId_(fid) });
        }
      }
    }
    const read = qaReadScorecards_(null);
    base.truncated = base.truncated || read.truncated;
    const latest = qaLatestScorecards_(read.cards);
    // Reviewer picker (managers): every reviewer with a card, plus the caller.
    const seenRev = {};
    latest.forEach(function (c) {
      const id = String(c.empId || '');
      if (!id || seenRev[id]) return;
      seenRev[id] = true;
      base.reviewers.push({ empId: id, name: String(c.name || '') });
    });
    if (!seenRev[String(emp.id)]) base.reviewers.push({ empId: String(emp.id), name: String(emp.name || '') });
    base.reviewers.sort(function (a, b) { return a.name.localeCompare(b.name); });
    // Active comment counts per (recording, reviewer) — decoration; a failed
    // read leaves them at 0 rather than failing the log.
    const commentCounts = {};
    try {
      const cs = getQaSS_().getSheetByName(QA_COMMENTS_TAB);
      if (cs && cs.getLastRow() >= 2) {
        const cLast = cs.getLastRow();
        const cStart = Math.max(2, cLast - QA_COMMENTS_SCAN + 1);
        const cRows = cs.getRange(cStart, 1, cLast - cStart + 1, QA_COMMENTS_HEADERS.length).getValues();
        for (let i = 0; i < cRows.length; i++) {
          if (String(cRows[i][QAC.STATUS] || '').trim().toLowerCase() !== 'active') continue;
          const k = String(cRows[i][QAC.FILE_ID] || '') + '|' + String(cRows[i][QAC.EMP_ID] || '');
          commentCounts[k] = (commentCounts[k] || 0) + 1;
        }
      }
    } catch (e) { /* counts are decoration */ }
    const entries = qaLogEntries_(latest, recs, commentCounts, reviewerEmpId, from, to, function (ms) { return qaMsToYmd_(ms); });
    base.entries = entries.slice(0, QA_LOG_CAP);
    base.total = entries.length;
    return base;
  } catch (err) { return { error: err.message }; }
}
/** Midnight (manager tz) of a yyyy-MM-dd as epoch ms — the day arithmetic
 *  the log's range uses; parsed in the tz the days are labelled in. */
function qaYmdMs_(ymd, tz) {
  return Utilities.parseDate(ymd + ' 00:00:00', tz, 'yyyy-MM-dd HH:mm:ss').getTime();
}

// ── QA Phase 3 — sampling, calibration, agent-facing reviews ────────────────
// The v1 "agents do not see their reviews" gate is REVISED here by operator
// order (the Phase-3 scope): agents get a READ-ONLY "My Reviews" tab showing
// ONLY recordings that are (a) attributed to THEIR name AND (b) EXPLICITLY
// shared by a reviewer — sharing is a deliberate per-recording release action
// (the EmpDocs draft→release posture: a status flip never silently publishes
// coaching content). Reviewers/managers keep the full canSeeQa_ tier; the
// agent-facing read is employee-gated + name-scoped + shared-gated.
/** Share (or unshare) a recording's review with its attributed agent — THE
 *  release action. QA-gated, locked. Sharing requires a non-blank Agent
 *  attribution first (the agent-facing read matches by name; sharing an
 *  unattributed recording would release it to nobody while READING as
 *  shared). Audit row is id-only (INV-32/196). */
function qaSetRecordingShared(fileId, shared) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fid = String(fileId || '').trim();
    const sheet = getOrCreateQaRecordingsSheet_();
    const found = qaFindRecordingRow_(sheet, fid);
    if (!found) return { success: false, error: 'Recording not found.' };
    const selfNo = qaSelfReviewRefusal_(emp, [{ name: found.row[QAR.AGENT], id: found.row[QAR.AGENT_ID] }]);   // S6
    if (selfNo) return { success: false, error: selfNo };
    const on = !!shared;
    if (on && !String(found.row[QAR.AGENT] || '').trim()) {
      return { success: false, error: 'Attribute this recording to its agent first — sharing releases the review to that agent\'s My Reviews tab.' };
    }
    const ms = on ? Date.now() : 0;
    sheet.getRange(found.rowIdx, QAR.SHARED_MS + 1).setValue(sheetSafe_(ms));
    writeAuditLog_(emp, 'QaShare', '', '', false, 0, 'fileId=' + fid + '; shared=' + on, emp.email);
    return { success: true, sharedMs: ms };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** The agent-facing read — EMPLOYEE-gated (deliberately NOT canSeeQa_: this
 *  is the Phase-3 gate change), READ-ONLY, and doubly scoped: a row is
 *  returned ONLY when SharedMs is set AND the Agent attribution matches the
 *  CALLER's roster name (trimmed, case-insensitive) — an agent can never see
 *  another agent's reviews, and an unshared review is invisible even to its
 *  own agent. Attaches the latest scorecard per reviewer + ACTIVE comments
 *  (reviewer names shown deliberately — the coaching-module posture). An
 *  unset QA_SS_ID reads as an EMPTY list (agents get no setup instructions).
 *  No audio path — playback stays behind the canSeeQa_ Drive boundary. */
function getMyQaReviews() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    let storeSet = false;
    try { storeSet = !!(PropertiesService.getScriptProperties().getProperty('QA_SS_ID')); } catch (e) {}
    if (typeof _TEST_OVERRIDE_QA_SS_ID !== 'undefined' && _TEST_OVERRIDE_QA_SS_ID) storeSet = true;
    const myName = String(emp.name || '').trim().toLowerCase();
    if (!storeSet || !myName) return { recordings: [], criteria: getQaScorecardCriteria_() };
    const sheet = getQaSS_().getSheetByName(QA_RECORDINGS_TAB);   // read-only — never provisions
    const mine = [];
    const nameUnique = qaMyNameUnique_(emp);   // F-16: the legacy name match needs a unique name
    if (sheet && sheet.getLastRow() >= 2) {
      // QA-5 (cycle 23): every row, not the last 2,000 — a released review
      // dropped out of My Reviews once 2,000 newer recordings were indexed.
      // Three narrow column reads find the caller's shared rows; only those
      // (newest-shared first, capped) are read in full.
      const last = sheet.getLastRow();
      const col = function (c) { return sheet.getRange(2, c + 1, last - 1, 1).getValues(); };
      const idxs = qaMySharedRowIdxs_(col(QAR.AGENT), col(QAR.AGENT_ID), col(QAR.SHARED_MS), emp, nameUnique, QA_MY_REVIEWS_CAP);
      const rows = idxs.map(function (i) { return sheet.getRange(i + 2, 1, 1, QA_RECORDINGS_HEADERS.length).getValues()[0]; });
      for (let i = 0; i < rows.length; i++) {
        const fid = String(rows[i][QAR.FILE_ID] || '').trim();
        if (!fid) continue;
        if (!(Number(rows[i][QAR.SHARED_MS]) > 0)) continue;                                   // shared-gated
        if (!qaRowIsMine_(rows[i], emp, nameUnique)) continue;                                  // id-scoped (F-16)
        mine.push({
          fileId: fid,
          name: String(rows[i][QAR.NAME] || ''),
          createdMs: Number(rows[i][QAR.CREATED_MS]) || 0,
          sharedMs: Number(rows[i][QAR.SHARED_MS]) || 0,
          manual: qaIsManualId_(fid),
          scorecards: [], comments: [],
        });
      }
    }
    mine.sort(function (a, b) { return b.sharedMs - a.sharedMs; });
    if (mine.length > QA_MY_REVIEWS_CAP) mine.length = QA_MY_REVIEWS_CAP;
    if (mine.length) {
      const wanted = {};
      mine.forEach(function (r) { wanted[r.fileId] = r; });
      // F42 (cycle 25): every scorecard and comment row of MY recordings,
      // however old — a released review that had scrolled out of the 4,000-row
      // tails rendered with no scores and no comments.
      const latest = qaLatestScorecards_(qaReadScorecards_(null, wanted).cards);
      latest.sort(function (a, b) { return b.createdMs - a.createdMs; });
      latest.forEach(function (c) {
        const r = wanted[c.fileId];
        if (r) r.scorecards.push({ name: c.name, ratings: c.ratings, notes: c.notes, createdMs: c.createdMs });
      });
      try {
        const cs = getQaSS_().getSheetByName(QA_COMMENTS_TAB);
        if (cs && cs.getLastRow() >= 2) {
          const cRows = qaRowsForFiles_(cs, QAC.FILE_ID, QA_COMMENTS_HEADERS.length, wanted);   // F42
          for (let i = 0; i < cRows.length; i++) {
            if (String(cRows[i][QAC.STATUS] || '').trim().toLowerCase() !== 'active') continue;
            const r = wanted[String(cRows[i][QAC.FILE_ID] || '').trim()];
            if (!r) continue;
            r.comments.push({
              atSec: Number(cRows[i][QAC.AT_SEC]) || 0,
              text: String(cRows[i][QAC.TEXT] || ''),
              name: String(cRows[i][QAC.EMP_NAME] || ''),
            });
          }
          mine.forEach(function (r) { r.comments.sort(function (a, b) { return a.atSec - b.atSec; }); });
        }
      } catch (e) { /* comments are best-effort — the scorecards still render */ }
    }
    return { recordings: mine, criteria: getQaScorecardCriteria_() };
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — coverage-fair sample pick: repeatedly take a
 *  candidate whose AGENT has the lowest (already-reviewed + picked-this-
 *  round) load, random tie-break. `rand` is injectable for deterministic
 *  tests; blank agents bucket under '(unassigned)' so unattributed
 *  recordings still get sampled. */
function qaSamplePick_(candidates, count, reviewedByAgent, rand, targets) {
  const pool = (candidates || []).slice();
  const r = typeof rand === 'function' ? rand : Math.random;
  const key = function (c) { return String((c && c.agent) || '').trim() || '(unassigned)'; };
  const n = Math.max(0, Math.min(Math.floor(Number(count) || 0), pool.length));
  const picked = [];
  const load = {};
  // Q4 — target-aware: an agent whose (done + picked) load has reached the
  // period target is SKIPPED, so a sample never pulls a covered agent ahead
  // of one still short. Only agents PRESENT in `targets` are capped — an
  // absent map (the legacy 4-arg call) keeps the pure coverage-fair pick.
  const capped = function (k, l) {
    return !!(targets && Object.prototype.hasOwnProperty.call(targets, k)) && l >= (Number(targets[k]) || 0);
  };
  while (picked.length < n) {
    let bestLoad = Infinity, ties = [];
    for (let i = 0; i < pool.length; i++) {
      const l = (Number((reviewedByAgent || {})[key(pool[i])]) || 0) + (load[key(pool[i])] || 0);
      if (capped(key(pool[i]), l)) continue;
      if (l < bestLoad) { bestLoad = l; ties = [i]; }
      else if (l === bestLoad) ties.push(i);
    }
    if (!ties.length) break;   // everyone left is at target
    const idx = ties[Math.floor(r() * ties.length) % ties.length];
    const c = pool.splice(idx, 1)[0];
    load[key(c)] = (load[key(c)] || 0) + 1;
    picked.push(c);
  }
  return picked;
}
/** Sample up to `count` un-reviewed, un-assigned recordings and assign them
 *  to the CALLER (never a third party — a manager who wants to route work
 *  uses Assign on the queue). QA-gated, locked; coverage-fair via
 *  qaSamplePick_ (agents with the fewest DONE reviews first). Counts-only
 *  audit (INV-32/196). */
function qaSampleRecordings(count, period) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const n = Math.floor(Number(count) || 0);
    if (!(n >= 1 && n <= 10)) return { success: false, error: 'Sample 1–10 recordings.' };
    const self = String(emp.email || '').trim().toLowerCase();
    const sheet = getOrCreateQaRecordingsSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return { success: false, error: 'No recordings indexed yet — Sync first.' };
    const start = Math.max(2, last - QA_LIST_SCAN + 1);
    const rows = sheet.getRange(start, 1, last - start + 1, QA_RECORDINGS_HEADERS.length).getValues();
    // Q4 — period-scoped, target-aware: only DONE reviews whose recording
    // falls in the period count as load, and a roster agent at the period
    // target (or exempt this period — target 0) is skipped. Roster names
    // are matched case-insensitively (the coverage join's rule); an
    // off-roster agent string is uncapped (no target to reach).
    const periodKey = qaPeriodValid_(period) ? String(period).trim()
      : qaPeriodOptions_(Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd'))[0].key;
    const target = qaAuditTarget_();
    // F47 (cycle 25): an input that could not be read is NAMED in the answer —
    // an unreadable exemption list samples an exempt agent, an unreadable
    // roster samples with no targets, and both used to read as a clean pick.
    const unread = [];
    let exemptions = {};
    try { exemptions = qaReadExemptions_(); } catch (e) { exemptions = {}; unread.push('exemptions'); }
    const canon = {};    // lowercase roster name → roster spelling
    const targets = {};  // roster spelling → target for this period
    try {
      const rrows = getEmployeeRosterRows_();
      for (let i = 1; i < rrows.length; i++) {
        if (!empRosterEmail_(rrows[i])) continue;   // INV-183
        const nm = String(rrows[i][EMP.NAME] || '').trim();
        if (!nm) continue;
        canon[nm.toLowerCase()] = nm;
        targets[nm] = qaExemptFor_(exemptions, nm.toLowerCase(), periodKey) ? 0 : target;   // QA2-1: one key rule
      }
    } catch (e) { unread.push('roster'); /* degrades to the uncapped pick — and says so (F47) */ }
    const candidates = [];
    const reviewedByAgent = {};
    for (let i = 0; i < rows.length; i++) {
      const fid = String(rows[i][QAR.FILE_ID] || '').trim();
      if (!fid) continue;
      const rawAgent = String(rows[i][QAR.AGENT] || '').trim();
      const agent = (rawAgent && canon[rawAgent.toLowerCase()]) || rawAgent || '(unassigned)';
      const createdYmd = qaMsToYmd_(Number(rows[i][QAR.CREATED_MS]) || 0);
      if (qaStatus_(rows[i][QAR.STATUS]) === 'done' && qaPeriodMatches_(createdYmd, periodKey)) {
        reviewedByAgent[agent] = (reviewedByAgent[agent] || 0) + 1;
      }
      if (qaStatus_(rows[i][QAR.STATUS]) !== 'new') continue;
      if (String(rows[i][QAR.ASSIGNEE] || '').trim()) continue;
      // QA2-2 (cycle 23): only the period's own calls — a pick from another
      // period counts toward nothing, so "Sample the gaps" never closed them.
      if (!qaPeriodMatches_(createdYmd, periodKey)) continue;
      // QA-4 (cycle 23): never the caller's own call (S6 refuses reviewing it).
      if (qaSelfReviewRefusal_(emp, [{ name: rows[i][QAR.AGENT], id: rows[i][QAR.AGENT_ID] }])) continue;
      candidates.push({ fileId: fid, agent: agent, rowIdx: start + i });
    }
    if (!candidates.length) return { success: false, error: 'Nothing to sample — no unassigned new recording from ' + qaPeriodLabel_(periodKey) + ' that you can review.' };
    const picked = qaSamplePick_(candidates, n, reviewedByAgent, null, targets);
    if (!picked.length) return { success: false, error: 'Nothing to sample — every unassigned recording belongs to an agent already at target this period.' };
    picked.forEach(function (c) { sheet.getRange(c.rowIdx, QAR.ASSIGNEE + 1).setValue(sheetSafe_(self)); });
    writeAuditLog_(emp, 'QaSample', '', '', false, 0,
      'requested=' + n + '; assigned=' + picked.length + (unread.length ? '; unread=' + unread.join(',') : ''), emp.email);
    return { success: true, assigned: picked.length,
             fileIds: picked.map(function (c) { return c.fileId; }),
             unread: unread };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
// ── Q4 (design handoff PR 5) — audit periods, coverage, exemptions ────────
/** The per-period sample target: Script Property QA_AUDIT_TARGET_PER_PERIOD
 *  (1..50) overrides the CONFIG seed; garbage degrades to the seed. */
function qaAuditTarget_() {
  const seed = Math.max(1, Math.floor(Number(CONFIG.QA_AUDIT_TARGET_PER_PERIOD) || 3));
  try {
    const raw = PropertiesService.getScriptProperties().getProperty('QA_AUDIT_TARGET_PER_PERIOD');
    if (raw == null || String(raw).trim() === '') return seed;
    const n = Math.floor(Number(raw));
    return (n >= 1 && n <= 50) ? n : seed;
  } catch (e) { return seed; }
}
/** The roster id for an agent NAME (case-insensitive, INV-183 inclusion);
 *  '' when the name is not on the roster or the roster is unreadable. */
function qaRosterIdByName_(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return '';
  try {
    // F-16: an AMBIGUOUS name (two roster rows) resolves to '' — never to
    // whichever row happens to come first.
    const ids = qaRosterIdsForName_(getEmployeeRosterRows_(), key);
    return ids.length === 1 ? ids[0] : '';
  } catch (e) { /* best-effort */ }
  return '';
}
/** PURE (Node-pinned) — QA2-3 (cycle 23): { lowercase name: [every included
 *  roster id with that name] }. The queue and the log kept the FIRST row's id
 *  per name, so for a name two roster rows share, "Coach on this call" filed
 *  the coaching record on whichever came first — a never-purged HR record on
 *  the wrong person. */
function qaRosterIdIndex_(rrows) {
  const out = {};
  for (let i = 1; i < (rrows || []).length; i++) {
    if (!empRosterEmail_(rrows[i])) continue;   // INV-183
    const nm = String(rrows[i][EMP.NAME] || '').trim().toLowerCase();
    if (!nm) continue;
    const id = String(rrows[i][EMP.ID] || '').trim();
    (out[nm] = out[nm] || []).push(id);
  }
  return out;
}
/** PURE (Node-pinned) — QA2-3: the roster id a recording's agent resolves to.
 *  The AgentId stored at attribution wins (F-16 resolved it then); a legacy
 *  row falls back to the name ONLY when exactly one roster row carries it —
 *  an ambiguous or unknown name is '' (no hand-off), never a guess. */
function qaAgentEmpId_(storedId, agentName, idsByName) {
  const id = String(storedId == null ? '' : storedId).trim();
  if (id) return id;
  const ids = (idsByName || {})[String(agentName || '').trim().toLowerCase()] || [];
  return ids.length === 1 ? ids[0] : '';
}
/** PURE (Node-pinned): every INCLUDED roster row's id whose name matches
 *  `key` (already trimmed + lowercased). Two ids = an ambiguous name. */
function qaRosterIdsForName_(rrows, key) {
  const out = [];
  for (let i = 1; i < (rrows || []).length; i++) {
    if (!empRosterEmail_(rrows[i])) continue;
    if (String(rrows[i][EMP.NAME] || '').trim().toLowerCase() === key) out.push(String(rrows[i][EMP.ID] || '').trim());
  }
  return out;
}
/** PURE (Node-pinned): does this QaRecordings row belong to the calling
 *  agent? (F-16, 2026-09-18.) An AgentId cell wins outright — it was resolved
 *  from the roster when the reviewer attributed the recording. A legacy row
 *  (blank AgentId) falls back to the name, but ONLY when `nameUnique` says the
 *  caller's name has exactly one roster row: a name two agents share must
 *  never release one agent's review to the other. */
function qaRowIsMine_(row, emp, nameUnique) {
  const id = String((row && row[QAR.AGENT_ID]) || '').trim();
  const myId = String((emp && emp.id) || '').trim();
  if (id) return !!myId && id === myId;
  if (!nameUnique) return false;
  const n = String((row && row[QAR.AGENT]) || '').trim().toLowerCase();
  const myName = String((emp && emp.name) || '').trim().toLowerCase();
  return !!n && !!myName && n === myName;
}
/** PURE (Node-pinned) — QA-5: the 0-based data indexes of the caller's
 *  SHARED rows, newest share first, at most `cap`, from three single-column
 *  reads (Agent, AgentId, SharedMs). The match is qaRowIsMine_'s own rule. */
function qaMySharedRowIdxs_(agents, agentIds, sharedMs, emp, nameUnique, cap) {
  const hits = [];
  for (let i = 0; i < (sharedMs || []).length; i++) {
    const ms = Number(sharedMs[i] && sharedMs[i][0]);
    if (!(ms > 0)) continue;
    const row = [];
    row[QAR.AGENT] = agents[i] && agents[i][0];
    row[QAR.AGENT_ID] = agentIds[i] && agentIds[i][0];
    if (!qaRowIsMine_(row, emp, nameUnique)) continue;
    hits.push({ i: i, ms: ms });
  }
  hits.sort(function (a, b) { return b.ms - a.ms; });
  return hits.slice(0, Math.max(0, Number(cap) || 0)).map(function (h) { return h.i; });
}
/** Is the caller's roster name unique (exactly one included row)? */
function qaMyNameUnique_(emp) {
  const key = String((emp && emp.name) || '').trim().toLowerCase();
  if (!key) return false;
  try { return qaRosterIdsForName_(getEmployeeRosterRows_(), key).length === 1; } catch (e) { return false; }
}
/** PURE — a period key is `yyyy-MM` (a month) or `yyyy-Qn` (a quarter). */
function qaPeriodValid_(key) {
  const k = String(key || '').trim();
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(k) || /^\d{4}-Q[1-4]$/.test(k);
}
/** PURE — epoch ms → yyyy-MM-dd in the MANAGER tz (the app's operating
 *  anchor; DriveCreatedMs is the recording's own stamp). 0/garbage → ''. */
function qaMsToYmd_(ms) {
  const n = Number(ms);
  if (!(n > 0)) return '';
  try { return Utilities.formatDate(new Date(n), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd'); }
  catch (e) { return ''; }
}
/** PURE — the month + quarter keys a yyyy-MM-dd date falls in. */
function qaPeriodKeysForYmd_(ymd) {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(ymd || ''));
  if (!m) return null;
  const mo = Number(m[2]);
  if (!(mo >= 1 && mo <= 12)) return null;
  return { month: m[1] + '-' + m[2], quarter: m[1] + '-Q' + Math.ceil(mo / 3) };
}
/** PURE — does a yyyy-MM-dd date fall in the period? Unknown date → false. */
function qaPeriodMatches_(ymd, key) {
  const ks = qaPeriodKeysForYmd_(ymd);
  if (!ks) return false;
  return ks.month === key || ks.quarter === key;
}
/** PURE — the period immediately before `key` (same shape). */
function qaPrevPeriod_(key) {
  const k = String(key || '').trim();
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) {
    let y = Number(m[1]), mo = Number(m[2]) - 1;
    if (mo < 1) { mo = 12; y--; }
    return y + '-' + (mo < 10 ? '0' : '') + mo;
  }
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) {
    let y = Number(m[1]), q = Number(m[2]) - 1;
    if (q < 1) { q = 4; y--; }
    return y + '-Q' + q;
  }
  return '';
}
/** PURE (Node-pinned) — QA2-1: the period immediately AFTER `key` (same
 *  shape); '' on a bad key. */
function qaNextPeriod_(key) {
  const k = String(key || '').trim();
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) {
    let y = Number(m[1]), mo = Number(m[2]) + 1;
    if (mo > 12) { mo = 1; y++; }
    return y + '-' + (mo < 10 ? '0' : '') + mo;
  }
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) {
    let y = Number(m[1]), q = Number(m[2]) + 1;
    if (q > 4) { q = 1; y++; }
    return y + '-Q' + q;
  }
  return '';
}
/** PURE (Node-pinned) — QA2-1: the exemption KEY that makes `nameKey`
 *  (lowercased) exempt for `period`, or '' when none does. Its own key, or —
 *  for a month — the quarter it falls in, so an exemption granted from the
 *  quarter view holds in each of its months. A month's exemption does not
 *  exempt the whole quarter. Seams F1 (cycle 24): the KEY rides the coverage
 *  row, because a revoke must clear the row that GRANTED the exemption — a
 *  revoke of the viewed month left a quarter's grant standing. */
function qaExemptKeyFor_(exemptions, nameKey, period) {
  const ex = exemptions || {};
  if (ex[nameKey + '|' + period]) return String(period);
  const ks = /^\d{4}-\d{2}$/.test(String(period || '')) ? qaPeriodKeysForYmd_(period + '-01') : null;
  return (ks && ex[nameKey + '|' + ks.quarter]) ? ks.quarter : '';
}
/** PURE (Node-pinned) — QA2-1: is `nameKey` exempt for `period`? The ONE
 *  key rule, qaExemptKeyFor_. */
function qaExemptFor_(exemptions, nameKey, period) {
  return !!qaExemptKeyFor_(exemptions, nameKey, period);
}
/** PURE — a human label: `2026-08` → 'Aug 2026', `2026-Q3` → 'Q3 2026'. */
function qaPeriodLabel_(key) {
  const k = String(key || '').trim();
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) return MON[Number(m[2]) - 1] + ' ' + m[1];
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) return 'Q' + m[2] + ' ' + m[1];
  return k;
}
/** PURE — inclusive yyyy-MM-dd bounds of a period (null on a bad key). */
function qaPeriodBounds_(key) {
  const k = String(key || '').trim();
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]);
    const lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return { start: k + '-01', end: k + '-' + (lastDay < 10 ? '0' : '') + lastDay };
  }
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) {
    const y = Number(m[1]), q = Number(m[2]);
    const mo1 = (q - 1) * 3 + 1, mo3 = mo1 + 2;
    const lastDay = new Date(Date.UTC(y, mo3, 0)).getUTCDate();
    const pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return { start: y + '-' + pad(mo1) + '-01', end: y + '-' + pad(mo3) + '-' + pad(lastDay) };
  }
  return null;
}
/** PURE — the period options the client offers: this month, this quarter,
 *  the previous quarter (each {key, label}). */
function qaPeriodOptions_(todayYmd) {
  const ks = qaPeriodKeysForYmd_(todayYmd) || { month: '', quarter: '' };
  const out = [];
  if (ks.month) out.push({ key: ks.month, label: qaPeriodLabel_(ks.month) });
  if (ks.quarter) {
    out.push({ key: ks.quarter, label: qaPeriodLabel_(ks.quarter) });
    const prev = qaPrevPeriod_(ks.quarter);
    if (prev) out.push({ key: prev, label: qaPeriodLabel_(prev) });
  }
  return out;
}
/** PURE — the mean of a scorecard's 1..5 ratings and its lowest rating;
 *  null when the card carries no valid rating. */
function qaCardStats_(card) {
  let sum = 0, n = 0, min = Infinity;
  Object.keys((card && card.ratings) || {}).forEach(function (k) {
    const v = Number(card.ratings[k]);
    if (v >= 1 && v <= 5) { sum += v; n++; if (v < min) min = v; }
  });
  return n ? { avg: sum / n, min: min, n: n } : null;
}
/** PURE (Node-pinned) — exemption eligibility (operator decision 6): two
 *  consecutive COVERED periods (sampled ≥ target in both) at avg ≥ 4.5 with
 *  no criterion under 4. A row short in EITHER period is never eligible —
 *  silence is not merit. */
function qaExemptEligible_(row) {
  if (!row) return false;
  const target = Number(row.target) || 0;
  if (!(target > 0)) return false;   // an exempt (target 0) or targetless row is never re-eligible
  if (!(row.sampled >= target && row.prevSampled >= target)) return false;
  if (!(row.avg != null && row.prevAvg != null)) return false;
  if (!(row.avg >= QA_EXEMPT_AVG_MIN && row.prevAvg >= QA_EXEMPT_AVG_MIN)) return false;
  if (!(row.minCriterion != null && row.prevMinCriterion != null)) return false;
  return row.minCriterion >= QA_EXEMPT_CRIT_MIN && row.prevMinCriterion >= QA_EXEMPT_CRIT_MIN;
}
/** PURE (Node-pinned) — the coverage join: ONE row per roster name.
 *  `sampled` = DONE recordings attributed to the rep (case-insensitive) whose
 *  DriveCreatedMs falls in the period; `avg` = the mean of the LATEST
 *  scorecards' own means over those recordings (null when none — never 0);
 *  `minCriterion` = the lowest single rating across them. The previous
 *  period rides alongside so the client can show a delta and the
 *  eligibility rule can read two periods. An exempt rep's target is 0. */
function qaCoverageRows_(recs, latestCards, rosterNames, period, target, exemptions, prevPeriod) {
  const cardsByFile = {};
  (latestCards || []).forEach(function (c) {
    const f = String((c && c.fileId) || '');
    if (f) (cardsByFile[f] = cardsByFile[f] || []).push(c);
  });
  const byName = {};
  (rosterNames || []).forEach(function (nm) {
    const n = String(nm || '').trim();
    if (!n) return;
    byName[n.toLowerCase()] = { name: n, cur: { sampled: 0, sum: 0, cards: 0, min: Infinity }, prev: { sampled: 0, sum: 0, cards: 0, min: Infinity }, lastReviewedMs: 0 };
  });
  (recs || []).forEach(function (r) {
    if (!r || r.status !== 'done') return;
    const row = byName[String(r.agent || '').trim().toLowerCase()];
    if (!row) return;
    if (Number(r.statusMs) > row.lastReviewedMs) row.lastReviewedMs = Number(r.statusMs);
    const bucket = qaPeriodMatches_(r.createdYmd, period) ? row.cur
      : (prevPeriod && qaPeriodMatches_(r.createdYmd, prevPeriod)) ? row.prev : null;
    if (!bucket) return;
    bucket.sampled++;
    (cardsByFile[r.fileId] || []).forEach(function (c) {
      const st = qaCardStats_(c);
      if (!st) return;
      bucket.sum += st.avg; bucket.cards++;
      if (st.min < bucket.min) bucket.min = st.min;
    });
  });
  const fin = function (b) {
    return { avg: b.cards ? Math.round((b.sum / b.cards) * 100) / 100 : null,
             min: b.cards ? b.min : null };
  };
  return Object.keys(byName).sort().map(function (k) {
    const row = byName[k];
    const cur = fin(row.cur), prev = fin(row.prev);
    // QA2-1 (cycle 23): an exemption EARNED in this period applies to the
    // NEXT one — granting it for the period that earned it saved no review —
    // and a quarter's exemption covers its months (qaExemptFor_).
    // Seams F1 (cycle 24): each flag ships the KEY that set it, which is
    // what a revoke must clear (a quarter's grant read in a month view).
    const exemptKey = qaExemptKeyFor_(exemptions, k, period);
    const exempt = !!exemptKey;
    const next = qaNextPeriod_(period);
    const exemptNextKey = next ? qaExemptKeyFor_(exemptions, k, next) : '';
    const exemptNext = !!exemptNextKey;
    const out = {
      name: row.name, sampled: row.cur.sampled, target: exempt ? 0 : (Number(target) || 0),
      cardCount: row.cur.cards, avg: cur.avg, minCriterion: cur.min,
      prevSampled: row.prev.sampled, prevCardCount: row.prev.cards, prevAvg: prev.avg, prevMinCriterion: prev.min,
      lastReviewedMs: row.lastReviewedMs, exempt: exempt, exemptUntil: exempt ? period : '',
      exemptNext: exemptNext, exemptKey: exemptKey, exemptNextKey: exemptNextKey,
    };
    out.eligible = !exempt && !exemptNext && qaExemptEligible_(out);
    return out;
  });
}
/** Read the exemption ledger into { 'lowercase name|period': true } — latest
 *  row per key wins; Sheets' TRUE coercion handled. READ-ONLY (never
 *  provisions the tab); an absent tab reads as no exemptions. */
function qaReadExemptions_() {
  const sheet = getQaSS_().getSheetByName(QA_EXEMPTIONS_TAB);
  const out = {};
  if (!sheet || sheet.getLastRow() < 2) return out;
  const last = sheet.getLastRow();
  const start = Math.max(2, last - QA_EXEMPTIONS_SCAN + 1);
  const rows = sheet.getRange(start, 1, last - start + 1, QA_EXEMPTIONS_HEADERS.length).getValues();
  for (let i = 0; i < rows.length; i++) {
    const nm = String(rows[i][QAE.EMP_NAME] || '').trim().toLowerCase();
    const per = String(rows[i][QAE.PERIOD] || '').trim();
    if (!nm || !per) continue;
    const a = rows[i][QAE.ACTIVE];
    const active = a === true || String(a || '').trim().toUpperCase() === 'TRUE';
    if (active) out[nm + '|' + per] = true; else delete out[nm + '|' + per];
  }
  return out;
}
/** Grant / revoke an audit-period exemption. MANAGER-gated (INV-02 — a QA
 *  member reviews, a manager decides who may skip a period), locked,
 *  append-only ledger; the audit row carries period + flag only (the name
 *  stays in the QA store — INV-196's name rule). */
function qaSetExemption(empName, period, on) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const name = String(empName || '').trim().substring(0, 80);
    const per = String(period || '').trim();
    if (!name) return { success: false, error: 'Employee name required.' };
    if (!qaPeriodValid_(per)) return { success: false, error: 'Unknown audit period.' };
    const sheet = getOrCreateQaExemptionsSheet_();
    const active = !!on;
    // Seams F1 (cycle 24): a revoke must clear a grant that EXISTS under this
    // exact key. An inactive row for a key that was never granted changed
    // nothing — a month revoke under a quarter's grant — yet answered
    // "revoked" while the rep stayed exempt. Refuse it by name instead.
    if (!active && !qaReadExemptions_()[name.toLowerCase() + '|' + per]) {
      return { success: false, error: name + ' has no exemption recorded for ' + qaPeriodLabel_(per) + ' — nothing was changed. Reload to see which period their exemption covers.' };
    }
    appendRowsTextSafe_(sheet, [[name, per, String(emp.email || ''), Date.now(), active ? 'TRUE' : 'FALSE']], QA_EXEMPTIONS_TEXT_IDX);
    writeAuditLog_(emp, 'QaExemption', '', '', false, 0, 'period=' + per + '; active=' + active, emp.email);
    return { success: true, active: active, period: per };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Write a recording's duration ONCE (the client learns it on
 *  loadedmetadata; the queue's Length column reads it). QA-gated, locked,
 *  bounded; a non-blank cell is never overwritten, no audit row (it is
 *  metadata the file already carries, not a review action). */
function qaSetRecordingDuration(fileId, sec) {
  const emp = getEmployeeInfo_();
  if (!emp || !canSeeQa_(emp)) return { success: false, error: 'QA access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fid = String(fileId || '').trim();
    const n = Math.round(Number(sec));
    if (!(n >= 1 && n <= QA_DURATION_MAX_SEC)) return { success: false, error: 'Invalid duration.' };
    const sheet = getOrCreateQaRecordingsSheet_();
    const found = qaFindRecordingRow_(sheet, fid);
    if (!found) return { success: false, error: 'Recording not found.' };
    const have = Number(found.row[QAR.DURATION_SEC]) || 0;
    if (have > 0) return { success: true, durationSec: have, written: false };
    sheet.getRange(found.rowIdx, QAR.DURATION_SEC + 1).setValue(sheetSafe_(n));
    return { success: true, durationSec: n, written: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** PURE (Node-pinned) — calibration rows: recordings whose LATEST-folded
 *  scorecards span 2+ reviewers, each reviewer's own card mean, the overall
 *  spread (max−min of those means) and the widest per-criterion spread where
 *  2+ reviewers rated the SAME criterion. FACTS ONLY — no verdict tone
 *  (the Coverage rule): the reader judges what a 2-point spread means.
 *  Single-reviewer recordings are EXCLUDED — calibration compares reviewers,
 *  and a lone card has nothing to compare against. */
function qaCalibration_(latestCards, criteria) {
  const byFile = {};
  (latestCards || []).forEach(function (c) {
    const f = String((c && c.fileId) || '');
    if (!f) return;
    (byFile[f] = byFile[f] || []).push(c);
  });
  const rows = [];
  Object.keys(byFile).forEach(function (f) {
    const cards = byFile[f];
    if (cards.length < 2) return;
    const reviewers = [];
    cards.forEach(function (c) {
      let sum = 0, n = 0;
      Object.keys(c.ratings || {}).forEach(function (k) {
        const v = Number(c.ratings[k]);
        if (v >= 1 && v <= 5) { sum += v; n++; }
      });
      if (n) reviewers.push({ name: String(c.name || ''), avg: Math.round((sum / n) * 10) / 10 });
    });
    if (reviewers.length < 2) return;
    const avgs = reviewers.map(function (rv) { return rv.avg; });
    const spread = Math.round((Math.max.apply(null, avgs) - Math.min.apply(null, avgs)) * 10) / 10;
    let maxCritSpread = 0, maxCritKey = '';
    (criteria || []).forEach(function (cr) {
      const vals = [];
      cards.forEach(function (c) {
        const v = Number((c.ratings || {})[cr.key]);
        if (v >= 1 && v <= 5) vals.push(v);
      });
      if (vals.length < 2) return;
      const s = Math.max.apply(null, vals) - Math.min.apply(null, vals);
      if (s > maxCritSpread) { maxCritSpread = s; maxCritKey = cr.key; }
    });
    rows.push({ fileId: f, reviewers: reviewers, spread: spread,
                maxCritSpread: maxCritSpread, maxCritKey: maxCritKey });
  });
  rows.sort(function (a, b) { return b.spread - a.spread; });
  return rows;
}

// ── QA recordings without Drive (26post QA-R1, operator 2026-11-30) ─────────
// The domain's administrator has disabled Apps Script's Drive service, so the
// recordings folder cannot be read. A manager drops a ZIP or audio files on
// the Recordings tab instead; the BROWSER opens the ZIP and sends each
// recording in pieces of QA_AUDIO_CHUNK_BYTES — one request cannot carry a
// whole recording — and each piece becomes a message placed in the deploying
// account's mailbox through Gmail's web API (a spreadsheet cannot hold dozens
// of recordings; the operator's proof stored and read 3 MB in under 2 s).
// A piece is exactly one playback chunk, so playing chunk i reads piece i.
/** Is this FileId an UPLOADED recording's? Minted here (`upl-` + 32 hex),
 *  never by Drive, so the Drive boundary is never asked about one. */
function qaIsUploadId_(fid) { return /^upl-[a-f0-9]{32}$/.test(String(fid == null ? '' : fid)); }
function getOrCreateQaUploadPartsSheet_() { return getOrCreateQaSheet_(QA_UPLOAD_PARTS_TAB, QA_UPLOAD_PARTS_HEADERS, QA_UPLOAD_PARTS_TEXT_IDX); }
/** PURE (Node-pinned) — an upload's name and size, checked. The name is the
 *  file's own (its folder path dropped, control characters removed); the size
 *  is a whole number of bytes inside the playback cap. With `needId` the
 *  FileId must be one this module minted. Returns {name, size, fileId} or
 *  {error}. */
function qaUploadMeta_(meta, needId) {
  const m = meta || {};
  let name = String(m.name == null ? '' : m.name).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  name = name.split(/[\\/]/).pop().trim();
  if (!name) return { error: 'The recording has no file name.' };
  if (name.length > QA_UPLOAD_NAME_MAX) return { error: 'The file name is over ' + QA_UPLOAD_NAME_MAX + ' characters.' };
  const size = Number(m.size);
  if (!isFinite(size) || size <= 0 || size !== Math.floor(size)) return { error: 'The recording is empty.' };
  if (size > QA_AUDIO_MAX_BYTES) {
    return { error: 'This recording is ' + Math.round(size / 1048576) + ' MB — over the ' + Math.round(QA_AUDIO_MAX_BYTES / 1048576) + ' MB cap.' };
  }
  const fid = String(m.fileId == null ? '' : m.fileId).trim();
  if (needId && !qaIsUploadId_(fid)) return { error: 'This upload was not started here — drop the file again.' };
  return { name: name, size: size, fileId: fid };
}
/** PURE (Node-pinned) — what a recording's file name says. The phone system
 *  names a recording "…callrecording.users.359.1795638228234-…-x359u1_E-999":
 *  the agent's EXTENSION after "users.", then the call's time in milliseconds
 *  (the operator confirmed their sample decodes to the call's own time).
 *  A time before 2015 or more than a day ahead of `nowMs` is not a call time.
 *  Returns { ext, callMs } — '' and 0 where the name does not say. */
function qaUploadNameParse_(name, nowMs) {
  const s = String(name == null ? '' : name);
  let ext = '', callMs = 0;
  const m = /(?:^|[^A-Za-z0-9])users\.(\d{2,6})\.(\d{13})(?!\d)/i.exec(s);
  if (m) { ext = m[1]; callMs = Number(m[2]); }
  if (!ext) { const x = /-x(\d{2,6})u\d/i.exec(s); if (x) ext = x[1]; }
  if (!(callMs >= 1420070400000 && callMs <= Number(nowMs) + 86400000)) callMs = 0;
  return { ext: ext, callMs: callMs };
}
/** PURE (Node-pinned) — the kind of audio a file's FIRST bytes say it is, as a
 *  MIME type, or '' when they are not audio this app's player takes. The file
 *  name is not asked: the phone system's names carry no ".mp3". Bytes may be
 *  signed (Apps Script) or unsigned. */
function qaUploadAudioKind_(bytes) {
  const b = [];
  for (let i = 0; i < 12; i++) b.push(bytes && i < bytes.length ? ((Number(bytes[i]) % 256) + 256) % 256 : -1);
  const is = function (at, str) { for (let k = 0; k < str.length; k++) if (b[at + k] !== str.charCodeAt(k)) return false; return true; };
  if (is(0, 'ID3')) return 'audio/mpeg';
  if (is(0, 'RIFF') && is(8, 'WAVE')) return 'audio/wav';
  if (is(4, 'ftyp')) return 'audio/mp4';
  if (is(0, 'OggS')) return 'audio/ogg';
  // An MP3 with no tag opens on a frame: eleven set bits, a real layer, a real bitrate and sample rate.
  if (b[0] === 255 && (b[1] & 0xE0) === 0xE0 && (b[1] & 0x06) !== 0 && (b[2] & 0xF0) !== 0xF0 && (b[2] & 0x0C) !== 0x0C) return 'audio/mpeg';
  return '';
}
/** PURE (Node-pinned) — how many bytes a base64 string holds, or -1 when it is
 *  not base64 (padded, in fours). The piece is placed in the mailbox as the
 *  text the browser sent, so this — not a decode — is the length check, and
 *  the strict alphabet is what keeps anything else out of the message. */
function qaUploadB64Bytes_(b64) {
  const s = String(b64 == null ? '' : b64);
  if (!s || s.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return -1;
  const pad = s.charAt(s.length - 2) === '=' ? 2 : (s.charAt(s.length - 1) === '=' ? 1 : 0);
  return s.length / 4 * 3 - pad;
}
/** PURE (Node-pinned) — the CDR roster block (row 1 = department names from
 *  the first roster column to the first blank header; each cell below
 *  "Name, ext1, ext2", every department) as { extension: [names] }. The NAME
 *  is everything before the first part that is a number — so a cell written
 *  "Doe, Jane, 359" keeps both of its words — and the extensions are the
 *  parts that are numbers ("359", "x359", "ext 359"). A "(nickname)" is
 *  dropped. */
function qaUploadExtIndex_(values) {
  const header = (values && values[0]) || [];
  const out = {};
  const extOf = function (s) { const m = /^(?:x|ext\.?)?\s*(\d{2,6})$/i.exec(String(s).trim()); return m ? m[1] : ''; };
  for (let c = 0; c < header.length; c++) {
    if (!String(header[c] == null ? '' : header[c]).trim()) break;
    for (let r = 1; r < values.length; r++) {
      const bits = String(values[r][c] == null ? '' : values[r][c]).split(',');
      let at = 0;
      while (at < bits.length && !extOf(bits[at])) at++;
      const name = bits.slice(0, at).join(', ').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
      if (!name) continue;
      for (let k = at; k < bits.length; k++) {
        const ext = extOf(bits[k]);
        if (!ext) continue;
        const list = (out[ext] = out[ext] || []);
        if (list.indexOf(name) < 0) list.push(name);
      }
    }
  }
  return out;
}
/** PURE (Node-pinned) — the agent an extension belongs to, never a guess: no
 *  extension in the name, an extension the roster tab does not list, or one
 *  it lists for two people leaves the agent BLANK and says why. A name the
 *  Team Tools roster spells differently ("Smith, Bob" / "Bob Smith") takes the
 *  roster's spelling when exactly one roster name has the same words; one
 *  person the tab lists twice, spelled two ways, is one person.
 *  Returns { agent, matched, why }. */
function qaUploadResolveAgent_(ext, byExt, rosterNames) {
  const x = String(ext == null ? '' : ext).trim();
  if (!x) return { agent: '', matched: false, why: 'the file name carries no extension' };
  // One person listed twice ("Doe, Jane" under one department, "Jane Doe"
  // under another) is one person: names are told apart by their WORDS.
  const names = [], keys = {};
  ((byExt && Object.prototype.hasOwnProperty.call(byExt, x) && byExt[x]) || []).forEach(function (n) {
    const k = cdrNameTokens_(n).join(' ');
    if (k && !keys[k]) { keys[k] = true; names.push(n); }
  });
  if (!names.length) return { agent: '', matched: false, why: 'extension ' + x + ' is not on the call report\'s roster tab' };
  if (names.length > 1) return { agent: '', matched: false, why: 'extension ' + x + ' is listed for more than one person on the roster tab' };
  const key = cdrNameTokens_(names[0]).join(' ');
  const same = (rosterNames || []).filter(function (n) { return cdrNameTokens_(n).join(' ') === key; });
  if (same.length === 1) return { agent: same[0], matched: true, why: '' };
  return { agent: names[0], matched: false, why: names[0] + ' (extension ' + x + ') is not a name on the Team Tools roster' };
}
/** The extension index, read from the CDR Report's roster tab and kept for
 *  QA_UPLOAD_ROSTER_CACHE_SEC. A failed read THROWS (the caller says the agent
 *  could not be filled in, and why); only a read that worked is kept (g129). */
function qaUploadExtRoster_() {
  const cache = CacheService.getScriptCache();
  const key = 'qa_upload_ext_roster_v1';
  const hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const tab = CONFIG.INTAKE.TEAM_ROSTER_TAB;
  const sh = getCdrSS_().getSheetByName(tab);
  if (!sh) throw new Error('the call report has no "' + tab + '" tab');
  const first = CONFIG.INTAKE.TEAM_ROSTER_FIRST_COL;
  const lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (lastRow < 2 || lastCol < first) throw new Error('the "' + tab + '" tab lists nobody');
  const out = qaUploadExtIndex_(sh.getRange(1, first, lastRow, lastCol - first + 1).getDisplayValues());
  try { cache.put(key, JSON.stringify(out), QA_UPLOAD_ROSTER_CACHE_SEC); } catch (e) {}
  return out;
}
/** PURE (Node-pinned) — the stored pieces of ONE upload, from its QaUploadParts
 *  rows: { parts (how many it has in all), have: {index: row}, bytes (of the
 *  pieces held), mime (the first piece's), name, size }. A piece stored twice
 *  counts once (the first row). */
function qaUploadFold_(rows) {
  const out = { parts: 0, have: {}, bytes: 0, mime: '', name: '', size: 0 };
  (rows || []).forEach(function (r) {
    const i = Number(r[QAU.PART]);
    if (!isFinite(i) || i < 0 || i !== Math.floor(i) || out.have[i]) return;
    out.have[i] = { msgId: String(r[QAU.MSG_ID] || '').trim(), bytes: Number(r[QAU.BYTES]) || 0, addedMs: Number(r[QAU.ADDED_MS]) || 0 };
    out.bytes += out.have[i].bytes;
    out.parts = Math.max(out.parts, Number(r[QAU.PARTS]) || 0);
    if (i === 0) out.mime = String(r[QAU.MIME] || '').trim();
    out.name = out.name || String(r[QAU.NAME] || '');
    out.size = out.size || Number(r[QAU.SIZE]) || 0;
  });
  return out;
}
function qaUploadPartsOf_(sheet, fid) {
  const want = {}; want[fid] = true;
  return qaUploadFold_(qaRowsForFiles_(sheet, QAU.FILE_ID, QA_UPLOAD_PARTS_HEADERS.length, want));
}
/** PURE (Node-pinned) — one email, as text, with one attached file whose body
 *  is the base64 given (already checked by qaUploadB64Bytes_). The subject and
 *  the attachment's name carry the upload's id and piece number ONLY: a
 *  recording's own file name holds the caller's phone number, and stays in
 *  the QA store. */
function qaUploadRawMessage_(me, fid, partIndex, parts, mime, b64) {
  const bd = 'qa_upload_' + fid.slice(4, 20) + '_' + partIndex;
  const fname = fid + '.' + (partIndex + 1) + 'of' + parts + '.part';
  return ['From: ' + me, 'To: ' + me, 'Subject: QA recording ' + fid + ' - piece ' + (partIndex + 1) + ' of ' + parts, 'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="' + bd + '"', '',
    '--' + bd, 'Content-Type: text/plain; charset=UTF-8', '',
    'A call recording stored by Team Tools for QA review. Do not delete or move it: the QA module plays it from here.', '',
    '--' + bd, 'Content-Type: ' + mime + '; name="' + fname + '"', 'Content-Disposition: attachment; filename="' + fname + '"',
    'Content-Transfer-Encoding: base64', '', String(b64).replace(/(.{76})/g, '$1\r\n'), '--' + bd + '--', ''].join('\r\n');
}
/** PURE (Node-pinned) — what to tell a manager when the mailbox refuses a
 *  piece. Gmail's web API being off for the project is its own answer: it is
 *  fixed in the editor, and nothing about the file or the mailbox is wrong. */
function qaUploadGmailRefusal_(code, body) {
  const text = String(body == null ? '' : body).replace(/\s+/g, ' ');
  if (Number(code) === 403 && /has not been used in project|it is disabled|accessNotConfigured/i.test(text)) {
    return 'Gmail\'s API is not switched on for this Apps Script project, so recordings cannot be stored. In the Apps Script editor press + beside Services, add "Gmail API", then drop the files again.';
  }
  return 'The mailbox would not take the recording (code ' + code + '): ' + text.slice(0, 200);
}
/** Place ONE piece in the deploying account's mailbox; returns its message id.
 *  The label is for the mailbox's owner (a search for it finds every stored
 *  piece); a piece that could not be labelled is stored and plays all the same. */
function qaUploadStorePart_(fid, partIndex, parts, mime, b64) {
  const me = Session.getEffectiveUser().getEmail();
  const resp = UrlFetchApp.fetch('https://gmail.googleapis.com/upload/gmail/v1/users/me/messages?uploadType=media', {
    method: 'post', contentType: 'message/rfc822', muteHttpExceptions: true,
    payload: qaUploadRawMessage_(me, fid, partIndex, parts, mime, b64),
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  const code = resp.getResponseCode();
  if (code < 200 || code >= 300) {
    // A refusal of the ACCOUNT or the PROJECT (401 / 403) will meet every
    // other piece too — the page ends its run on `fatal` rather than read and
    // send dozens of recordings into the same answer.
    const err = new Error(qaUploadGmailRefusal_(code, resp.getContentText()));
    err.qaFatal = code === 401 || code === 403;
    throw err;
  }
  const id = String((JSON.parse(resp.getContentText()) || {}).id || '').trim();
  if (!id) throw new Error('The mailbox took the recording but gave no id for it — drop the file again.');
  try {
    const label = GmailApp.getUserLabelByName(QA_UPLOAD_LABEL) || GmailApp.createLabel(QA_UPLOAD_LABEL);
    GmailApp.getMessageById(id).getThread().addLabel(label);
  } catch (e) { console.warn('qaUploadStorePart_: could not label ' + id + ' — ' + (e && e.message)); }
  return id;
}
/** Remove one stored piece for good (not to Trash). True when it is gone. */
function qaUploadDeleteMsg_(msgId) {
  try {
    const resp = UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + encodeURIComponent(msgId), {
      method: 'delete', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
    const code = resp.getResponseCode();
    return (code >= 200 && code < 300) || code === 404;
  } catch (e) { return false; }
}
/** Start (or pick up) an upload. Manager-gated, read-only. A recording with
 *  this NAME AND SIZE already in the queue is not uploaded again; one whose
 *  pieces are partly stored is resumed — `have` lists the pieces held. */
function qaUploadBegin(meta) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
    const m = qaUploadMeta_(meta, false);
    if (m.error) return { success: false, error: m.error };
    if (!qaStoreConfigured_()) return { success: false, fatal: true, error: 'QA is not set up yet — an admin sets Script Property QA_SS_ID to a dedicated spreadsheet first.' };
    const plan = qaChunkRange_(m.size, 0, QA_AUDIO_CHUNK_BYTES);
    const rec = getOrCreateQaRecordingsSheet_();
    const last = rec.getLastRow();
    const indexed = {};
    if (last >= 2) {
      const rows = rec.getRange(2, 1, last - 1, QAR.SIZE + 1).getValues();
      for (let i = 0; i < rows.length; i++) {
        const id = String(rows[i][QAR.FILE_ID] || '').trim();
        if (!id) continue;
        indexed[id] = true;
        if (String(rows[i][QAR.NAME] || '') === m.name && Number(rows[i][QAR.SIZE]) === m.size) {
          return { success: true, duplicate: true, fileId: id };
        }
      }
    }
    const sheet = getOrCreateQaUploadPartsSheet_();
    const pLast = sheet.getLastRow();
    let resume = '';
    if (pLast >= 2) {
      const prow = sheet.getRange(2, 1, pLast - 1, QA_UPLOAD_PARTS_HEADERS.length).getValues();
      for (let i = prow.length - 1; i >= 0 && !resume; i--) {
        const id = String(prow[i][QAU.FILE_ID] || '').trim();
        if (qaIsUploadId_(id) && !indexed[id] && String(prow[i][QAU.NAME] || '') === m.name && Number(prow[i][QAU.SIZE]) === m.size) resume = id;
      }
    }
    const have = resume ? Object.keys(qaUploadPartsOf_(sheet, resume).have).map(Number).sort(function (a, b) { return a - b; }) : [];
    return { success: true, fileId: resume || (QA_UPLOAD_ID_PREFIX + Utilities.getUuid().replace(/-/g, '')),
      parts: plan.chunks, partBytes: QA_AUDIO_CHUNK_BYTES, have: have };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Store ONE piece. Manager-gated. The piece is checked (its place, its exact
 *  length, base64 and nothing else; the first piece must open like audio),
 *  placed in the mailbox BEFORE the lock — seconds of work that changes no
 *  sheet (g17) — and its row appended under it. A piece that is already
 *  stored is not stored twice: the copy just made is removed. */
function qaUploadPart(meta, partIndex, b64) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
  let msgId = '';
  try {
    const m = qaUploadMeta_(meta, true);
    if (m.error) return { success: false, error: m.error };
    const range = qaChunkRange_(m.size, partIndex, QA_AUDIO_CHUNK_BYTES);
    if (!range) return { success: false, error: 'That piece is not part of this recording.' };
    const idx = Math.floor(Number(partIndex));
    const data = String(b64 == null ? '' : b64);
    if (qaUploadB64Bytes_(data) !== range.end - range.start) {
      return { success: false, error: 'Piece ' + (idx + 1) + ' of ' + range.chunks + ' did not arrive whole — drop the file again to send it.' };
    }
    const sheet = getOrCreateQaUploadPartsSheet_();
    let held = qaUploadPartsOf_(sheet, m.fileId);
    if (held.have[idx]) return { success: true, already: true };
    let mime = held.mime;
    if (idx === 0) {
      mime = qaUploadAudioKind_(Utilities.base64Decode(data.slice(0, 16)));
      if (!mime) return { success: false, error: 'This is not an audio file the player takes (MP3, WAV, M4A or OGG).', notAudio: true };
    } else if (!mime) {
      return { success: false, error: 'The first piece of this recording is not stored yet — drop the file again.' };
    }
    msgId = qaUploadStorePart_(m.fileId, idx, range.chunks, mime, data);
    let twice = false;
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      held = qaUploadPartsOf_(sheet, m.fileId);   // another window may have sent the same piece meanwhile
      if (held.have[idx]) twice = true;
      else {
        appendRowsTextSafe_(sheet, [[m.fileId, idx, range.chunks, msgId, range.end - range.start, mime, Date.now(), m.name, m.size,
          String(emp.email || '').trim().toLowerCase()]], QA_UPLOAD_PARTS_TEXT_IDX);
      }
    } finally { lock.releaseLock(); }
    if (twice) { qaUploadDeleteMsg_(msgId); return { success: true, already: true }; }
    return { success: true };
  } catch (err) {
    // A piece placed in the mailbox whose row was never written would be audio
    // nothing points at — take it back out.
    if (msgId) { try { qaUploadDeleteMsg_(msgId); } catch (e) {} }
    return { success: false, error: err.message, fatal: !!(err && err.qaFatal) };
  }
}
/** Put a fully stored recording in the queue. Manager-gated, locked. The
 *  agent comes from the extension in the file name through the CDR roster tab,
 *  and the call's time from the name too — worked out BEFORE the lock; an
 *  agent that could not be filled in is left blank and `agentNote` says why.
 *  The audit row carries the id and the piece count only. */
function qaUploadFinish(meta) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
  try {
    const m = qaUploadMeta_(meta, true);
    if (m.error) return { success: false, error: m.error };
    const now = Date.now();
    const said = qaUploadNameParse_(m.name, now);
    let who = { agent: '', matched: false, why: '' };
    try {
      const names = [];
      const rrows = getEmployeeRosterRows_();
      for (let i = 1; i < rrows.length; i++) {
        if (!empRosterEmail_(rrows[i])) continue;   // INV-183: one inclusion predicate
        const nm = String(rrows[i][EMP.NAME] || '').trim();
        if (nm && names.indexOf(nm) < 0) names.push(nm);
      }
      who = qaUploadResolveAgent_(said.ext, said.ext ? qaUploadExtRoster_() : {}, names);
    } catch (eW) { who = { agent: '', matched: false, why: 'the roster could not be read (' + (eW && eW.message) + ')' }; }
    const agentId = who.agent ? qaRosterIdByName_(who.agent) : '';
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const rec = getOrCreateQaRecordingsSheet_();
      if (qaKnownFileIds_(rec)[m.fileId]) return { success: true, fileId: m.fileId, already: true };
      const held = qaUploadPartsOf_(getOrCreateQaUploadPartsSheet_(), m.fileId);
      const plan = qaChunkRange_(m.size, 0, QA_AUDIO_CHUNK_BYTES);
      const missing = [];
      for (let i = 0; i < plan.chunks; i++) if (!held.have[i]) missing.push(i + 1);
      if (missing.length) {
        return { success: false, error: 'Piece' + (missing.length === 1 ? ' ' : 's ') + missing.join(', ') + ' of ' + plan.chunks +
          ' did not arrive — drop the file again to finish it.' };
      }
      if (held.bytes !== m.size) return { success: false, error: 'The stored pieces do not add up to the file (' + held.bytes + ' of ' + m.size + ' bytes) — drop the file again.' };
      appendRowsTextSafe_(rec, [[
        m.fileId, m.name, m.size, held.mime, said.callMs || now, now, 'new', '', 0, '', who.agent, 0, 0, '', agentId,
      ]], QA_RECORDINGS_TEXT_IDX);
      writeAuditLog_(emp, 'QaUpload', '', '', false, 0, 'fileId=' + m.fileId + '; pieces=' + plan.chunks, emp.email);
    } finally { lock.releaseLock(); }
    return { success: true, fileId: m.fileId, agent: who.agent, agentMatched: who.matched && !!agentId, agentNote: who.why, callMs: said.callMs };
  } catch (err) { return { success: false, error: err.message }; }
}
/** One playback chunk of an UPLOADED recording — piece `chunkIndex`, read from
 *  the mailbox. Callers own their gate (qaGetAudioChunk, getMyQaReviewAudioChunk).
 *  A piece that is missing, gone from the mailbox or the wrong length is SAID,
 *  with its number — never "Recording not found" about audio that was stored. */
function qaUploadChunkFor_(fid, chunkIndex) {
  const sheet = getQaSS_().getSheetByName(QA_UPLOAD_PARTS_TAB);   // read-only — never provisions
  if (!sheet) return { error: 'Recording not found.' };
  const held = qaUploadPartsOf_(sheet, fid);
  if (!held.parts) return { error: 'Recording not found.' };
  const idx = Number(chunkIndex);
  if (!isFinite(idx) || idx < 0 || idx !== Math.floor(idx) || idx >= held.parts) return { error: 'Invalid chunk.' };
  const piece = held.have[idx];
  const label = 'piece ' + (idx + 1) + ' of ' + held.parts;
  if (!piece || !piece.msgId) return { error: 'This recording is not whole (' + label + ' was never stored) — a manager can drop the file again.' };
  let bytes;
  try {
    const atts = GmailApp.getMessageById(piece.msgId).getAttachments();
    if (!atts.length) throw new Error('the message has no attachment');
    bytes = atts[0].getBytes();
  } catch (e) {
    return { error: 'This recording\'s audio could not be read from the mailbox (' + label + '): ' + (e && e.message) +
      '. It may have been deleted there — a manager can drop the file again.' };
  }
  if (bytes.length !== piece.bytes) return { error: 'This recording\'s audio came back the wrong length from the mailbox (' + label + ').' };
  return { success: true, b64: Utilities.base64Encode(bytes), chunkIndex: idx, chunks: held.parts, size: held.bytes, mime: held.mime || 'audio/mpeg' };
}
