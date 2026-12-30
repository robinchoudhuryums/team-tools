// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 40_metrics.js
//  Metrics: the CDR Report reads and the per-rep / team aggregates.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/** Admin-gated, read-only — the CDR half of the Team-members panel, split out
 *  of `getOnboardingPanel` so the roster-backed panel paints immediately.
 *  Over the trailing 7 days: has the phone system reported this NAME at all,
 *  and if not, does an off-roster CDR agent look like the same person spelled
 *  differently (the INV-186 pairing)? BEST-EFFORT (the INV-67 posture): an
 *  unreachable CDR Report returns ok:false and every rep reads "unknown",
 *  never "missing" — an unread name is not an absent one (INV-187). */
function getOnboardingCdrReadiness() {
  try {
    var callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    var rows = getEmployeeRosterRows_();
    var names = [];
    for (var i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;          // F3: the one predicate
      var nm = String(rows[i][EMP.NAME] || '').trim();
      if (nm) names.push(nm);
    }
    var to = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE, 'yyyy-MM-dd');
    var fromD = new Date(Date.parse(to + 'T12:00:00Z') - 6 * 86400000);
    var from = isoFromUtc_(fromD);
    var agg = getCdrAgentMetrics_(from, to, names);
    var seenSet = cdrAgentsOrThrow_(agg);   // M7: an unread DQE tab reads unknown, never missing
    var noCdr = names.filter(function (n) { return !seenSet[n]; });
    var likely = cdrLikelyNameMismatches_(noCdr, (agg.meta && agg.meta.offRosterAgents) || []);
    var seen = {}, alias = {};
    names.forEach(function (n) { if (seenSet[n]) seen[n] = true; });
    likely.forEach(function (m) { alias[m.roster] = m.cdr; });
    return { ok: true, from: from, to: to, seen: seen, alias: alias };
  } catch (err) { return { ok: false, error: err.message }; }
}
/** Trailing-window average inbound volume per slot from the CDR export tab.
 *  Best-effort by contract: any failure returns {unavailable: <reason>} and
 *  the strip renders WITHOUT the layer (decoration — INV-187 says name the
 *  gap, never draw zeros). Read with getDisplayValues throughout (INV-64: a
 *  time-shaped column in a foreign sheet is never reinterpreted); widening
 *  TAIL scan on the date column (the tab is date-ascending) bounded by
 *  BREAK_COVERAGE_VOLUME_MAX_ROWS with truncation reported. Cached
 *  BREAK_COVERAGE_VOLUME_CACHE_SEC on a CLEAN round only (INV-129); bypassed
 *  under the CDR test override like every sibling CDR cache. */
function getCdrInboundVolume_(opts) {
  const slotMin = opts.slotMin, startHour = opts.startHour, endHour = opts.endHour;
  const days = Math.max(7, Number(CONFIG.BREAK_COVERAGE_VOLUME_DAYS) || 28);
  const anchor = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const toIso = Utilities.formatDate(new Date(), anchor, 'yyyy-MM-dd');
  const fromIso = addDaysIso_(toIso, -days);
  const queues = (CONFIG.BREAK_COVERAGE_VOLUME_QUEUES || []).map(function (q) { return String(q).trim().toLowerCase(); }).filter(Boolean);
  const qset = queues.length ? queues.reduce(function (m, q) { m[q] = true; return m; }, {}) : null;
  const useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  const cacheKey = 'brk_volume_v1:' + fromIso + ':' + toIso + ':' + slotMin + ':' + startHour + ':' + endHour + ':' + queues.join('|');
  const cache = CacheService.getScriptCache();
  if (useCache) { try { const hit = cache.get(cacheKey); if (hit) return JSON.parse(hit); } catch (_) {} }
  let out;
  try {
    const ss = getCdrSS_();
    const sheet = ss.getSheetByName(CONFIG.CDR_INBOUND_TAB);
    if (!sheet) return { unavailable: 'The "' + CONFIG.CDR_INBOUND_TAB + '" tab is not in the CDR Report spreadsheet (call-data-reporting exports it — its "Inbound Calls tab export" trigger must be installed).' };
    const lastRow = sheet.getLastRow(), lastCol = sheet.getLastColumn();
    if (lastRow < 2) return { unavailable: 'The "' + CONFIG.CDR_INBOUND_TAB + '" tab is empty.' };
    const headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    const maxRows = Math.max(1000, Number(CONFIG.BREAK_COVERAGE_VOLUME_MAX_ROWS) || 40000);
    let win = 4000, startRow, dates, truncated = false;
    for (;;) {
      startRow = Math.max(2, lastRow - win + 1);
      dates = sheet.getRange(startRow, 1, lastRow - startRow + 1, 1).getDisplayValues();
      const oldest = cdrRowDateIso_(dates[0][0], anchor);
      if (startRow === 2 || (oldest && oldest < fromIso)) break;
      if (win >= maxRows) { truncated = true; break; }
      win = Math.min(maxRows, win * 4);
    }
    let first = -1, last = -1, through = null;
    for (let i = 0; i < dates.length; i++) {
      const d = cdrRowDateIso_(dates[i][0], anchor);
      if (!d) continue;
      if (through === null || d > through) through = d;
      if (d >= fromIso && d <= toIso) { if (first < 0) first = i; last = i; }
    }
    const rows = (first < 0) ? [] : sheet.getRange(startRow + first, 1, last - first + 1, lastCol).getDisplayValues();
    const b = inboundVolumeBuckets_(headers, rows, { fromIso: fromIso, toIso: toIso, slotMin: slotMin, startHour: startHour, endHour: endHour,
      shiftHours: Number(CONFIG.CDR_INBOUND_PST_TO_CST_HOURS) || 0, queues: qset, tz: anchor,
      holidays: companyHolidayMap_(fromIso, toIso) });   // MET2-2
    if (b.missing.length) return { unavailable: 'The "' + CONFIG.CDR_INBOUND_TAB + '" tab is missing column(s): ' + b.missing.join(', ') + ' (a pre-extension export — re-run the export in call-data-reporting).' };
    if (!b.weekdays) return { unavailable: 'No inbound rows between ' + fromIso + ' and ' + toIso + ' in the "' + CONFIG.CDR_INBOUND_TAB + '" tab (through ' + (through || '—') + ').' };
    out = { slots: b.slots, weekdays: b.weekdays, counted: b.counted, from: fromIso, to: toIso, through: through,
            queues: queues, truncated: truncated, slotMin: slotMin, startHour: startHour, endHour: endHour };
  } catch (err) {
    return { unavailable: 'Could not read the CDR Report: ' + (err && err.message ? err.message : String(err)) };
  }
  if (useCache && !out.truncated) { try { cache.put(cacheKey, JSON.stringify(out), Number(CONFIG.BREAK_COVERAGE_VOLUME_CACHE_SEC) || 3600); } catch (_) {} }
  return out;
}
function getCdrSS_() {
  // Tests may point the CDR reader at a fixture spreadsheet via the in-memory
  // _TEST_OVERRIDE_CDR_SS_ID global (mirrors _TEST_OVERRIDE_EMAIL). Per-
  // invocation only, so real users are unaffected.
  if (typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID) {
    return SpreadsheetApp.openById(_TEST_OVERRIDE_CDR_SS_ID);
  }
  const id = PropertiesService.getScriptProperties().getProperty('CDR_SS_ID')
          || CONFIG.CDR_SS_ID;
  return SpreadsheetApp.openById(id);
}
function cdrParseHms_(s) {
  if (s == null || s === '') return 0;
  var str = String(s).trim();
  if (!str) return 0;
  if (str.indexOf(':') === -1) return Number(str) || 0;
  var parts = str.split(':');
  var nums = [];
  for (var i = 0; i < parts.length; i++) nums.push(Number(parts[i]) || 0);
  if (nums.length === 3) return nums[0] * 3600 + nums[1] * 60 + nums[2];
  if (nums.length === 2) return nums[0] * 60 + nums[1];
  return 0;
}
function cdrFmtHms_(totalSec) {
  if (!totalSec || totalSec <= 0) return '0:00:00';
  var h = Math.floor(totalSec / 3600);
  var m = Math.floor((totalSec % 3600) / 60);
  var s = totalSec % 60;
  return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
function cdrRowDateIso_(val, tz) {
  if (val instanceof Date) return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  // H3 (2026-09-17): a Sheets SERIAL -- a date cell under a NUMBER format
  // reads as e.g. 46000 (days since 1899-12-30). Before this branch the
  // String() below produced '46000', matched neither shape, and the row was
  // DROPPED with no error (the dashboard's F-8 class). The derived instant
  // is UTC MIDNIGHT of the calendar date, so it MUST be formatted in UTC: a
  // west-of-UTC tz (the CDR workbook's America/Mexico_City) renders the
  // previous evening and silently shifts the row back a day. The plausible
  // range (~1982..~2100) keeps a small integer from reading as a date.
  if (typeof val === 'number' && val > 30000 && val < 100000) {
    var serial = new Date(Math.round((val - 25569) * 86400000));
    return isNaN(serial.getTime()) ? '' : Utilities.formatDate(serial, 'UTC', 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) {
    var yr = m[3].length === 2 ? (parseInt(m[3], 10) < 70 ? '20' + m[3] : '19' + m[3]) : m[3];
    return yr + '-' + String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0');
  }
  return '';
}
function isCdrQueueSentinel_(agent) {
  return /^A_Q_/.test(agent) || agent === 'Backup CSR';
}
/** Normalize a person-name to comparable lowercase alpha tokens.
 *  "Smith, Bob J." -> ['bob','j','smith'] (sorted, deduped, empties dropped). */
function cdrNameTokens_(name) {
  var toks = String(name || '').toLowerCase()
    .replace(/[^a-z]+/g, ' ').trim().split(/\s+/)
    .filter(function (t) { return !!t; });
  var seen = {}, out = [];
  for (var i = 0; i < toks.length; i++) {
    if (!seen[toks[i]]) { seen[toks[i]] = true; out.push(toks[i]); }
  }
  return out.sort();
}
/**
 * Pair the two CDR name-mismatch directions into the ACTIONABLE subset.
 *
 * Neither raw direction is a usable health signal on its own, and toning a
 * status card off either one leaves it permanently amber:
 *   • `unmatchedAgents` — the CDR Report covers the WHOLE phone system (it is
 *     owned by `call-data-reporting`), while our roster is one team, so every
 *     other department's agents sit in it forever. There is no department
 *     filter — CONFIG.CDR_DEPARTMENT is declared and read nowhere.
 *   • `rosterWithNoCdr` — the roster set is every NAMED employee row, so
 *     managers, admin staff, and anyone on PTO across the whole window are in
 *     it forever.
 *
 * The intersection IS meaningful: a roster rep with no call data whose name
 * closely resembles an unmatched CDR agent is almost certainly one person
 * spelled two ways, which means their calls are silently missing from every
 * metric. That set is normally EMPTY and clears itself once an alias is added.
 *
 * Match rule: normalized-equal, OR >= 2 shared name tokens. Two shared tokens
 * (not one) because a shared SURNAME alone is a coincidence on any real
 * roster. A nickname that shares only a surname ("Robert Smith" vs "Bob
 * Smith") is therefore a deliberate false NEGATIVE — under-reporting is the
 * safe direction for something that drives a warning, and the raw lists are
 * still rendered beneath it for the human to scan.
 *
 * PURE: no sheet/Session access, so the Node harness drives it directly.
 */
function cdrLikelyNameMismatches_(rosterWithNoCdr, unmatchedAgents) {
  var roster = Array.isArray(rosterWithNoCdr) ? rosterWithNoCdr : [];
  var agents = Array.isArray(unmatchedAgents) ? unmatchedAgents : [];
  if (!roster.length || !agents.length) return [];

  var agentToks = agents.map(function (a) {
    var t = cdrNameTokens_(a);
    return { name: a, toks: t, key: t.join(' ') };
  });

  var out = [];
  for (var i = 0; i < roster.length; i++) {
    var rTok = cdrNameTokens_(roster[i]);
    if (!rTok.length) continue;
    var rKey = rTok.join(' ');
    for (var j = 0; j < agentToks.length; j++) {
      var a = agentToks[j];
      if (!a.toks.length) continue;
      var shared = 0;
      for (var k = 0; k < rTok.length; k++) {
        if (a.toks.indexOf(rTok[k]) !== -1) shared++;
      }
      if (rKey === a.key || shared >= 2) {
        out.push({ roster: roster[i], cdr: a.name });
      }
    }
  }
  return out;
}
/** H3 (2026-09-17): the SPAN-bounded DQE read, ported from the dashboard's
 *  `dqeWindowRowSpan_` (its R41). Scan the DATE column alone, find the FIRST
 *  and LAST row inside [fromIso, toIso], and let the caller read only that row
 *  span at full width. Before this both DQE readers read the WHOLE sheet at
 *  full width TWICE (getValues + getDisplayValues) on every call -- ~31k rows
 *  and growing daily, shielded only by the 5-min / 6-h caches.
 *  A span is correct whatever the row order is: an out-of-order row WIDENS it
 *  and can never fall outside it, which is why the per-row date filter in
 *  every caller STAYS -- the span bounds the read, it does not replace the
 *  filter. A TAIL scan would be the trap: DQE Historical Data is appended at
 *  getLastRow()+1 and only re-sorted after the fact, so a backfill of older
 *  dates can sit below newer rows and a tail scan stops early and silently
 *  drops them. Returns null when no row is in the window. */
function cdrDqeWindowSpan_(sheet, lastRow, fromIso, toIso, tz, dateCol) {
  if (lastRow < 2) return null;
  // M10 (cycle 22): `dateCol` (1-based) lets the CSR Transfer tab share the
  // span rule; omitted, it is the DQE Date column as before.
  // PF1: the column as ISO days, read once per execution per tab.
  var isos = cdrDateColIsos_(sheet, lastRow, tz, dateCol || CDR.DATE);
  var first = -1, last = -1;
  for (var i = 0; i < isos.length; i++) {
    var iso = isos[i];
    if (!iso || iso < fromIso || iso > toIso) continue;
    if (first < 0) first = i;
    last = i;
  }
  return first < 0 ? null : { startRow: 2 + first, numRows: last - first + 1 };
}
/** PF1 — a tab's date column (data rows) as ISO days, read ONCE per
 *  execution: the dashboard reads a period and its comparison window, and
 *  Stats a 30-day trend and a day, each of which used to re-read the whole
 *  column. Memoized only when the sheet can be named (its spreadsheet's id and
 *  its own id) — keyed with the row count and tz, so a grown tab or another
 *  spreadsheet is never served a stale column; an unnamed sheet reads fresh. */
function cdrDateColIsos_(sheet, lastRow, tz, dateCol) {
  var key = null;
  try {
    if (typeof sheet.getSheetId === 'function' && typeof sheet.getParent === 'function') {
      key = sheet.getParent().getId() + ':' + sheet.getSheetId() + ':' + dateCol + ':' + lastRow + ':' + tz;
    }
  } catch (e) { key = null; }
  if (key && _cdrDateColMemo[key]) return _cdrDateColMemo[key];
  var dates = sheet.getRange(2, dateCol, lastRow - 1, 1).getValues();
  var isos = new Array(dates.length);
  for (var i = 0; i < dates.length; i++) isos[i] = cdrRowDateIso_(dates[i][0], tz);
  if (key) _cdrDateColMemo[key] = isos;
  return isos;
}
/** PF1 — the DQE columns a window read uses, and only those: plain values for
 *  column 1 through TOTAL_ANSWERED (so `values[i][CDR.X - 1]` keeps its
 *  meaning), and DISPLAY values for the two duration columns alone (g00 /
 *  INV-64 — never getValues on a duration). The old read took 34 columns,
 *  twice. `durTtt(i)` / `durAtt(i)` read the duration cells. */
function cdrDqeReadSpan_(sheet, span) {
  var splitCol = cdrQueueSplitCol_(sheet);   // 26post S3: the Queue Split column, by its header
  if (!span) return { values: [], dur: [], split: null, splitCol: splitCol };
  return {
    values: sheet.getRange(span.startRow, 1, span.numRows, CDR.TOTAL_ANSWERED).getValues(),
    dur: sheet.getRange(span.startRow, CDR.TTT, span.numRows, CDR.ATT - CDR.TTT + 1).getDisplayValues(),
    // Text JSON — plain values; null when the tab has no such column (the
    // readers then say "no per-queue column", never "no Spanish calls").
    split: splitCol ? sheet.getRange(span.startRow, splitCol, span.numRows, 1).getValues() : null,
    splitCol: splitCol,
  };
}
/** 26post S3 — the Queue Split column (1-based) found by its header in row 1,
 *  or 0 when the tab has none. Read once per execution per tab (keyed like
 *  the date column). */
var _cdrSplitColMemo = {};
function cdrQueueSplitCol_(sheet) {
  var key = null;
  try {
    if (typeof sheet.getSheetId === 'function' && typeof sheet.getParent === 'function') key = sheet.getParent().getId() + ':' + sheet.getSheetId();
  } catch (e) { key = null; }
  if (key && _cdrSplitColMemo[key] != null) return _cdrSplitColMemo[key];
  var col = 0;
  try {
    var lastCol = typeof sheet.getLastColumn === 'function' ? sheet.getLastColumn() : 0;
    if (lastCol > 0) col = cdrQueueSplitColFrom_(sheet.getRange(1, 1, 1, lastCol).getValues()[0]);
  } catch (e2) { col = 0; }
  if (key) _cdrSplitColMemo[key] = col;
  return col;
}
/** PURE (Node-pinned) — the 1-based column whose header is "Queue Split"
 *  (case and outer spaces ignored), or 0. */
function cdrQueueSplitColFrom_(headers) {
  var want = CDR_QUEUE_SPLIT_HEADER.toLowerCase();
  for (var i = 0; i < (headers || []).length; i++) {
    if (String(headers[i] == null ? '' : headers[i]).trim().toLowerCase() === want) return i + 1;
  }
  return 0;
}
/** PURE (Node-pinned) — one Queue Split cell: the parsed object, or null when
 *  the day carries NO split — an empty cell (built before the column), text
 *  that is not JSON, or JSON that is not an object. '{}' is a split day with
 *  nothing in it (the partner dashboard's rule, Data.gs applyQueueSplitToRows_). */
function cdrQueueSplitParse_(cell) {
  var raw = String(cell == null ? '' : cell).trim();
  if (!raw) return null;
  var o;
  try { o = JSON.parse(raw); } catch (e) { return null; }
  return (o && typeof o === 'object' && !Array.isArray(o)) ? o : null;
}
/** PURE (Node-pinned) — the Spanish part of one split: the queues named in
 *  CDR_SPANISH_QUEUES summed (case ignored) — {rung, answered, missed, unique,
 *  talkSec, talkCount}; zeros for a split day with no Spanish leg. */
function cdrSpanishFromSplit_(split) {
  var out = { rung: 0, answered: 0, missed: 0, unique: 0, talkSec: 0, talkCount: 0 };
  if (!split) return out;
  var want = {};
  CDR_SPANISH_QUEUES.forEach(function (q) { want[String(q).toLowerCase()] = true; });
  Object.keys(split).forEach(function (q) {
    if (!want[String(q).trim().toLowerCase()]) return;
    var e = split[q] || {};
    var n = function (v) { var x = Number(v); return isFinite(x) && x > 0 ? x : 0; };
    out.rung += n(e.r); out.answered += n(e.a); out.missed += n(e.m); out.unique += n(e.u);
    out.talkSec += n(e.t); out.talkCount += n(e.n);
  });
  return out;
}
/** PURE (Node-pinned) — an agent's Spanish figures over a window, from the
 *  accumulated split days, plus how much of the window the split covers:
 *  {days, splitDays, from} always (`from` = the agent's first split day), and
 *  `spanish` ({rung, answered, missed, talkSec, attSec, pctAnswered}) only
 *  when at least one of the agent's days carried a split. */
function cdrSpanishSummary_(acc) {
  var a = acc || {};
  var out = { split: { days: a.days || 0, splitDays: a.splitDays || 0, from: a.from || null } };
  if (a.splitDays > 0) {
    var s = a.sum || {};
    out.spanish = { rung: s.rung || 0, answered: s.answered || 0, missed: s.missed || 0, talkSec: Math.round(s.talkSec || 0),
      attSec: s.talkCount > 0 ? Math.round(s.talkSec / s.talkCount) : null,
      pctAnswered: cdrAnswerPct_(s.answered || 0, s.missed || 0) };
  }
  return out;
}
/** PF1 — a short digest of a string (MD5, hex), for stamps and keys. */
function cdrDigestHex_(str) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(str)).map(function (b) {
    return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0');
  }).join('');
}
/** PURE (Node-pinned) — the stamp of the CDR data from each watched tab's
 *  probe: `probes` = [{ name, lastRow, tail }] where `tail` is the tab's newest
 *  rows as display text (the whole tab for the alias overrides), or
 *  `missing: true`. The same data gives the same stamp; a new row, a changed
 *  cell in the tail, a new alias or a missing tab changes it. `digest` is the
 *  hash (cdrDigestHex_ in production). */
function cdrStampFromProbes_(probes, digest) {
  var parts = (probes || []).map(function (p) {
    if (!p || p.missing) return (p && p.name) + ':none';
    return p.name + ':' + p.lastRow + ':' + digest(JSON.stringify(p.tail || []));
  });
  return digest(parts.join('|'));
}
/** PF1 — the CDR data stamp: '' when it cannot be read (the callers then cache
 *  for the old five minutes only). Probed at most every CDR_STAMP_TTL seconds
 *  across all users (a CacheService entry) and once per execution. Watches the
 *  DQE tab and the transfer tab (row count + the newest CDR_STAMP_TAIL_ROWS
 *  rows of the columns the readers use) and the alias overrides whole — an
 *  alias edit changes who a row counts for. Since cycle 26 F24 the Outbound
 *  Calls tab too (row count + the newest rows, every column — it is read by
 *  header, so no fixed width is ours to name): its reader is keyed by this
 *  stamp like the rest. Since Batch PD the Partial Days tab too — columns A–C
 *  only (CDR_PARTIAL_COLS), whole like the aliases: a mark changes what a
 *  day counts for. Never under the CDR test override (the callers bypass
 *  every cache there). Cycle 28 F33: the DQE probe also reads the Queue Split
 *  column of the same rows, found by its header as the readers find it (26post
 *  S3) — the column sits far past ATT, so a split written into rows already
 *  imported changed nothing the stamp could see, and the Spanish share was
 *  served from the kept window for up to six hours. */
function cdrDataStamp_() {
  if (_cdrStampMemo !== null) return _cdrStampMemo;
  var cache = CacheService.getScriptCache();
  try { var hit = cache.get(CDR_STAMP_CACHE_KEY); if (hit) { _cdrStampMemo = hit; return hit; } } catch (e) {}
  var stamp = '';
  try {
    var ss = getCdrSS_();
    // [tab, width (0 = every column the tab has), whole tab rather than its newest rows, also its Queue Split column]
    var probes = [['DQE Historical Data', CDR.ATT, false, true], [CSR_TRANSFER_TAB, CSRT.TRANSFERRED + 1], ['Agent Alias Overrides', 3, true], [CONFIG.CDR_OUTBOUND_TAB, 0],
      [CONFIG.CDR_PARTIAL_DAYS_TAB, CDR_PARTIAL_COLS, true]].map(function (t) {
      var sh = ss.getSheetByName(t[0]);
      if (!sh) return { name: t[0], missing: true };
      var last = sh.getLastRow();
      var n = t[2] ? Math.max(0, last) : Math.min(CDR_STAMP_TAIL_ROWS, Math.max(0, last - 1));
      var first = t[2] ? 1 : last - n + 1;
      // FQ10 (cycle 26): never wider than the tab. A fixed width past the
      // tab's last column THROWS, and one throw is no stamp for every reader —
      // a tab trimmed narrower cost the whole call-data cache. Clamped, the
      // probe reads what is there (and never more than its own width: the
      // Partial Days probe stays inside column C).
      var lastCol = sh.getLastColumn();
      var width = Math.min(t[1] || lastCol, lastCol);   // F24: 0 = every column the tab has (a tab read by header)
      var tail = n > 0 && width > 0 ? sh.getRange(first, 1, n, width).getDisplayValues() : [];
      if (t[3] && n > 0 && lastCol > width) {
        // F33: the split column beside the rows, never the columns between.
        var splitCol = cdrQueueSplitColFrom_(sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0]);
        if (splitCol > width) {
          var split = sh.getRange(first, splitCol, n, 1).getDisplayValues();
          tail = tail.map(function (row, i) { return row.concat(split[i] || ['']); });
        }
      }
      return { name: t[0], lastRow: last, tail: tail };
    });
    stamp = cdrStampFromProbes_(probes, cdrDigestHex_);
  } catch (e) {
    console.warn('cdrDataStamp_: the CDR stamp could not be read (' + e.message + ') — caching for ' + CONFIG.CDR_CACHE_TTL + 's only');
    stamp = '';
  }
  if (stamp) { try { cache.put(CDR_STAMP_CACHE_KEY, stamp, CDR_STAMP_TTL); } catch (e) {} }
  _cdrStampMemo = stamp;
  return stamp;
}
/** PURE (Node-pinned) — the key and TTL a CDR window aggregate is cached
 *  under: with a stamp, keyed by it and kept CDR_WINDOW_CACHE_TTL; without,
 *  the pre-PF1 key family and the five-minute TTL. */
function cdrWindowCacheSpec_(family, stamp, rosterHash, from, to, extra) {
  return {
    key: CONFIG.CDR_CACHE_KEY + ':' + family + ':' + (stamp || 'nostamp') + ':' + rosterHash + ':' + from + ':' + to + (extra ? ':' + extra : ''),
    ttl: stamp ? CDR_WINDOW_CACHE_TTL : CONFIG.CDR_CACHE_TTL,
  };
}
function validateCdrColumns_(sheet) {
  if (_cdrColumnsValidated) return _cdrColumnWarning;
  _cdrColumnsValidated = true;
  try {
    var headers = sheet.getRange(1, 1, 1, 34).getValues()[0];
    var mismatches = [];
    Object.keys(CDR_EXPECTED_HEADERS).forEach(function (colStr) {
      var col = Number(colStr);
      var expected = CDR_EXPECTED_HEADERS[col].toLowerCase();
      var actual = String(headers[col - 1] || '').toLowerCase().trim();
      if (actual.indexOf(expected) === -1) {
        mismatches.push('col ' + col + ': expected "' + CDR_EXPECTED_HEADERS[col] + '", got "' + headers[col - 1] + '"');
      }
    });
    if (mismatches.length > 0) {
      _cdrColumnWarning = mismatches.join('; ');
      Logger.log('CDR column validation WARNING: ' + _cdrColumnWarning);
    }
  } catch (e) {
    Logger.log('CDR column validation skipped: ' + e.message);
  }
  return _cdrColumnWarning;
}
/** F16 (cycle 25): did the alias read FAIL in this execution? A failure is
 *  answered with {} (the readers keep working, unaliased) but never memoised,
 *  and a caller that caches its own result asks this first — a round read
 *  without the aliases drops every aliased rep as off-roster, and the
 *  dashboard pinned that for its six-hour TTL (g129). */
var _cdrNameMapFailed = false;
function cdrNameMapDegraded_() { return _cdrNameMapFailed; }
function getCdrNameMap_() {
  var now = Date.now();
  if (_cdrNameMapCache && now < _cdrNameMapExpiry) return _cdrNameMapCache;
  var map = {};
  try {
    var ss = getCdrSS_();
    var sheet = ss.getSheetByName('Agent Alias Overrides');
    if (!sheet) return map;
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      var oldName = String(rows[i][0] || '').trim();
      var canonical = String(rows[i][1] || '').trim();
      var active = rows[i][2];
      if (!oldName || !canonical) continue;
      if (active === false || String(active).toLowerCase() === 'false') continue;
      map[oldName] = canonical;
    }
  } catch (e) {
    Logger.log('getCdrNameMap_ failed: ' + e.message);
    _cdrNameMapFailed = true;   // F16: answered, not memoised — the next call reads again
    return map;
  }
  _cdrNameMapCache = map;   // (the failed flag is NOT cleared: a round whose first read failed stays degraded — module state lives one execution)
  _cdrNameMapExpiry = now + (CONFIG.CDR_CACHE_TTL * 1000);
  return map;
}
// ── Company holidays (H1, 2026-09-17) ────────────────────────────────────
// The dashboard repo publishes its holiday list as a `Company Holidays` tab in
// the CDR Report workbook (its Operator State #27; the tab replaced a Script
// Property nothing outside that project could read). This reader is the one
// place team-tools consumes it. Read BY HEADER NAME (the Inbound / Transfer
// tab discipline -- a column added on the owner's side cannot shift ours),
// one range per row in the owner's Skip Dates grammar, Active FALSE parked.
// A Dates cell Sheets coerced to a Date is keyed in the SPREADSHEET's tz
// (the CDR sheet is America/Mexico_City; the g00/INV-64 twin for dates).
// Fail-OPEN by shape: `source` says what happened -- 'sheet' (ranges came
// from the tab), 'empty' (tab present, no active range), 'no-tab' (a pre-H1
// workbook), 'unavailable' (the read threw; NOT cached, so the next request
// retries) -- and getCompanyHolidays_ falls back to the federal list on
// anything but 'sheet'. Cached one hour (a holiday edit is not urgent to
// the minute; a page load must not open a second workbook every time), and
// the CacheService tier is BYPASSED under _TEST_OVERRIDE_CDR_SS_ID like the
// other CDR readers, so a fixture read never serves prod's list or vice versa.
var CDR_HOLIDAYS_CACHE_KEY_ = 'cdr_holidays_v1';
var CDR_HOLIDAYS_CACHE_TTL_ = 3600;
var CDR_HOLIDAYS_MAX_RANGES_ = 400;   // a runaway tab must not become a runaway payload

/** PURE (Node-pinned): the owner's Skip Dates grammar -- single ISO dates,
 *  inclusive `a..b` ranges, comma lists, whitespace anywhere; malformed tokens
 *  dropped, reversed ranges swapped. Mirrors call-data-reporting's
 *  parseSkipDateRanges_ so the two apps read one cell the same way. */
function cdrParseDateRanges_(raw) {
  if (!raw) return [];
  var iso = /^\d{4}-\d{2}-\d{2}$/;
  var out = [];
  String(raw).split(',').forEach(function (tok) {
    tok = tok.trim();
    if (!tok) return;
    var parts = tok.split('..').map(function (x) { return x.trim(); });
    var from = '', to = '';
    if (parts.length === 1 && iso.test(parts[0])) { from = to = parts[0]; }
    else if (parts.length === 2 && iso.test(parts[0]) && iso.test(parts[1])) {
      from = parts[0]; to = parts[1];
      if (from > to) { var t = from; from = to; to = t; }
    } else return;
    out.push({ from: from, to: to });
  });
  return out;
}

/** { ranges: [{from, to, name}], source } -- see the block comment above. */
function getCdrCompanyHolidayRanges_() {
  if (_cdrHolidaysMemo) return _cdrHolidaysMemo;
  var useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  if (useCache) {
    try {
      var hit = CacheService.getScriptCache().get(CDR_HOLIDAYS_CACHE_KEY_);
      if (hit) { _cdrHolidaysMemo = JSON.parse(hit); return _cdrHolidaysMemo; }
    } catch (_) {}
  }
  var out = { ranges: [], source: 'no-tab' };
  try {
    var ss = getCdrSS_();
    var sheet = ss.getSheetByName(CONFIG.CDR_HOLIDAYS_TAB);
    if (sheet) {
      var rows = sheet.getDataRange().getValues();
      out.source = 'empty';
      if (rows.length >= 2) {
        var hdr = rows[0].map(function (h) { return String(h == null ? '' : h).trim().toLowerCase(); });
        var iDates = hdr.indexOf('dates');
        if (iDates < 0) iDates = hdr.findIndex(function (h) { return /^date/.test(h); });
        if (iDates < 0) iDates = 0;
        var iLabel = hdr.indexOf('label');
        var iActive = hdr.indexOf('active');
        var tz = ss.getSpreadsheetTimeZone();
        for (var i = 1; i < rows.length && out.ranges.length < CDR_HOLIDAYS_MAX_RANGES_; i++) {
          var r = rows[i];
          if (iActive >= 0) {
            var a = r[iActive];
            if (a === false || String(a == null ? '' : a).trim().toLowerCase() === 'false') continue;
          }
          var cell = r[iDates];
          if (cell instanceof Date) {
            if (isNaN(cell.getTime())) continue;
            cell = Utilities.formatDate(cell, tz, 'yyyy-MM-dd');
          }
          var spec = String(cell == null ? '' : cell).trim();
          if (!spec) continue;
          var name = iLabel >= 0 ? String(r[iLabel] == null ? '' : r[iLabel]).trim() : '';
          cdrParseDateRanges_(spec).forEach(function (rg) {
            out.ranges.push({ from: rg.from, to: rg.to, name: name || 'Company holiday' });
          });
        }
        if (out.ranges.length) out.source = 'sheet';
      }
    }
  } catch (e) {
    out = { ranges: [], source: 'unavailable', error: String(e && e.message || e) };
    Logger.log('getCdrCompanyHolidayRanges_ unavailable (federal list serves): ' + out.error);
  }
  if (useCache && out.source !== 'unavailable') {
    try { CacheService.getScriptCache().put(CDR_HOLIDAYS_CACHE_KEY_, JSON.stringify(out), CDR_HOLIDAYS_CACHE_TTL_); } catch (_) {}
  }
  _cdrHolidaysMemo = out;
  return out;
}

// ── Answer % (H2, 2026-09-17) ─────────────────────────────────────────────
// PURE (Node-pinned): the ONE Answer % formula, and it is the Department
// Dashboard's -- answered / (answered + missed). `totalRung` counts EVERY
// window leg in the DQE build (call-data-reporting's
// buildDQEHistoricalData.js), while answered and missed are two specific
// dispositions, so `answered / rung` -- what this app computed until H2 --
// is a DIFFERENT number whenever a leg carries a third disposition, and a
// rep saw one rate here and their manager another for the same DQE row.
// Rounded to a WHOLE percent, because that is what the dashboard's Answer %
// cell prints (script-5-dept.html: `Math.round(pa / pt * 100)`) -- a 91.7
// here against a 92 there would tint amber vs green on the same row, which
// is the disagreement H2 exists to remove. NULL when there is nothing to
// divide (F-32, 2026-09-17): a window with rung calls but no answered or
// missed leg has no answer rate, and the 0 this returned read as "every call
// missed" -- a red row, a crit card and a badge on a day nobody missed a call.
// Every consumer already renders null as a dash and skips it in an average.
function cdrAnswerPct_(answered, missed) {
  var a = Number(answered) || 0, m = Number(missed) || 0;
  var denom = a + m;
  return denom > 0 ? Math.round((a / denom) * 100) : null;
}

// ── Dashboard Standards (H2) ─────────────────────────────────────────────
// The dashboard repo publishes its RESOLVED display standards as a
// `Dashboard Standards` tab in the CDR Report workbook (its Operator State
// #37): one row per dashboard dept plus a `*` global row -- the answer
// target + amber band every dept-context tint resolves through there, and
// the effective team-average exclusions (its INV-26). Read BY HEADER NAME;
// THIS team's row is CONFIG.CDR_DASHBOARD_DEPT (Script Property override),
// with the `*` row as the fallback when the dept has no row. Fail-OPEN by
// shape: `source` says what happened ('sheet' | 'global' (the `*` row served)
// | 'no-row' | 'empty' | 'no-tab' | 'unavailable'), and on anything but
// 'sheet' / 'global' `target` is NULL -- the consumers then render NO target
// line, NO tone and NO badge rather than a number nobody set (g122's rule; a
// colour is a verdict). 'unavailable' is never cached. One-hour tier, bypassed
// under _TEST_OVERRIDE_CDR_SS_ID like every other CDR reader.
var CDR_STANDARDS_CACHE_KEY_ = 'cdr_standards_v1';
var CDR_STANDARDS_CACHE_TTL_ = 3600;

function cdrDashboardDept_() {
  try {
    var p = PropertiesService.getScriptProperties().getProperty('CDR_DASHBOARD_DEPT');
    if (p && String(p).trim()) return String(p).trim();
  } catch (_) {}
  return String(CONFIG.CDR_DASHBOARD_DEPT || '').trim();
}

/** { dept, target, band, teamAvgExcludes: [], source } -- see the block comment. */
function getCdrDashboardStandard_() {
  if (_cdrStandardsMemo) return _cdrStandardsMemo;
  var useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  var dept = cdrDashboardDept_();
  var key = CDR_STANDARDS_CACHE_KEY_ + ':' + dept;
  if (useCache) {
    try {
      var hit = CacheService.getScriptCache().get(key);
      if (hit) { _cdrStandardsMemo = JSON.parse(hit); return _cdrStandardsMemo; }
    } catch (_) {}
  }
  var out = { dept: dept, target: null, band: null, teamAvgExcludes: [], source: 'no-tab' };
  try {
    var ss = getCdrSS_();
    var sheet = ss.getSheetByName(CONFIG.CDR_STANDARDS_TAB);
    if (sheet) {
      var rows = sheet.getDataRange().getValues();
      out.source = 'empty';
      if (rows.length >= 2) {
        var hdr = rows[0].map(function (h) { return String(h == null ? '' : h).trim().toLowerCase(); });
        var iDept = hdr.indexOf('department'), iTarget = hdr.indexOf('answer target'),
            iBand = hdr.indexOf('amber band'), iEx = hdr.indexOf('team avg excludes');
        if (iDept < 0 || iTarget < 0) {
          out.source = 'unavailable';
          out.error = 'header drift: Department / Answer Target not found';
        } else {
          var own = null, star = null;
          for (var i = 1; i < rows.length; i++) {
            var d = String(rows[i][iDept] == null ? '' : rows[i][iDept]).trim();
            if (!d) continue;
            if (d === dept && !own) own = rows[i];
            else if (d === '*' && !star) star = rows[i];
          }
          var row = own || star;
          if (!row) out.source = 'no-row';
          else {
            var t = Number(row[iTarget]);
            var b = iBand >= 0 ? Number(row[iBand]) : NaN;
            if (isFinite(t) && t > 0 && t <= 100) {
              out.target = Math.round(t * 10) / 10;
              out.band = (isFinite(b) && b >= 0 && b <= 50) ? Math.round(b * 10) / 10 : null;
              out.teamAvgExcludes = iEx >= 0
                ? String(row[iEx] == null ? '' : row[iEx]).split(',').map(function (x) { return x.trim(); }).filter(Boolean)
                : [];
              out.source = own ? 'sheet' : 'global';
            } else {
              out.source = 'unavailable';
              out.error = 'row for ' + (own ? dept : '*') + ' has no usable Answer Target';
            }
          }
        }
      }
    }
  } catch (e) {
    out = { dept: dept, target: null, band: null, teamAvgExcludes: [], source: 'unavailable', error: String(e && e.message || e) };
    Logger.log('getCdrDashboardStandard_ unavailable (no target served): ' + out.error);
  }
  if (useCache && out.source !== 'unavailable') {
    try { CacheService.getScriptCache().put(key, JSON.stringify(out), CDR_STANDARDS_CACHE_TTL_); } catch (_) {}
  }
  _cdrStandardsMemo = out;
  return out;
}

/** PURE (Node-pinned) — 28post Batch 1: one metric's KPI colour cut-offs as
 *  stored or typed → { cuts: [4 numbers] | null, error }. null cuts with no
 *  error is "no colours" (nothing given); an error says what is wrong. Four
 *  numbers 0–100, in the metric's own direction — each worse than the last. */
function kpiBandCuts_(key, list) {
  const label = key === 'transfer' ? 'Transfer %' : 'Coverage';
  if (list == null) return { cuts: null, error: null };
  if (!Array.isArray(list)) return { cuts: null, error: label + ': not a list of cut-offs.' };
  const given = list.filter(function (v) { return v != null && String(v).trim() !== ''; });
  if (!given.length) return { cuts: null, error: null };
  if (list.length !== 4 || given.length !== 4) return { cuts: null, error: label + ': fill in all four cut-offs, or leave all four empty for no colours.' };
  const n = list.map(Number);
  if (n.some(function (v) { return !isFinite(v) || v < 0 || v > 100; })) return { cuts: null, error: label + ': each cut-off is a percentage from 0 to 100.' };
  const lower = key === 'transfer';
  for (let i = 1; i < n.length; i++) {
    if (lower ? n[i] <= n[i - 1] : n[i] >= n[i - 1]) {
      return { cuts: null, error: label + ': the cut-offs must go ' + (lower ? 'up' : 'down') + ' from green to red (' + n.join(', ') + ').' };
    }
  }
  return { cuts: n, error: null };
}
/** The KPI colour cut-offs in force: { transfer, coverage }, each four numbers
 *  or null (no colours). Script Property KPI_BANDS over CONFIG.KPI_BANDS, per
 *  metric. A stored value that cannot be read colours NOTHING — never the
 *  defaults, which would be a verdict against numbers nobody set (g122); the
 *  Admin card names it (`unreadable`). */
function kpiBandsFull_() {
  const out = { bands: {}, unreadable: [] };
  let stored = null, bad = false;
  const raw = PropertiesService.getScriptProperties().getProperty('KPI_BANDS');
  if (raw) {
    try { stored = JSON.parse(raw); } catch (e) { bad = true; }
    if (!bad && (!stored || typeof stored !== 'object' || Array.isArray(stored))) bad = true;
  }
  Object.keys(CONFIG.KPI_BANDS).forEach(function (k) {
    if (bad) { out.bands[k] = null; out.unreadable.push(k); return; }
    const own = stored && Object.prototype.hasOwnProperty.call(stored, k);
    const r = kpiBandCuts_(k, own ? stored[k] : CONFIG.KPI_BANDS[k]);
    out.bands[k] = r.cuts;
    if (r.error) out.unreadable.push(k);
  });
  return out;
}
function getKpiBands_() { return kpiBandsFull_().bands; }
/** The Admin card's view: what is in force, the defaults, and any metric whose
 *  stored cut-offs could not be read. */
function kpiBandsAdminView_() {
  const full = kpiBandsFull_();
  return { live: full.bands, seed: CONFIG.KPI_BANDS, unreadable: full.unreadable };
}
/** Admin-gated (INV-136 / INV-57 family) — 28post Batch 1: save the KPI colour
 *  cut-offs, `{ transfer: [4] | null, coverage: [4] | null }`. Both metrics are
 *  stored whole; null (or four empty boxes) means no colours for that metric.
 *  A metric another admin changed meanwhile is merged by name (F15). Reaches
 *  each open page with its next state read. */
function saveKpiBands(map, baseline) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (map == null || typeof map !== 'object' || Array.isArray(map)) return { success: false, error: 'Invalid KPI cut-offs.' };
    const clean = {};
    const keys = Object.keys(CONFIG.KPI_BANDS);
    for (let i = 0; i < keys.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(map, keys[i])) return { success: false, error: 'Invalid KPI cut-offs.' };
      const r = kpiBandCuts_(keys[i], map[keys[i]]);
      if (r.error) return { success: false, error: r.error };
      clean[keys[i]] = r.cuts;
    }
    const w = adminCfgSave_('kpiBands', clean, baseline, { merge: 'map', current: getKpiBands_,
      write: function (v) { propSetBounded_('KPI_BANDS', JSON.stringify(v), { hint: 'shorten the cut-offs' }); } });
    if (w.refusal) return w.refusal;
    const said = keys.map(function (k) { return k + ' ' + (w.value[k] ? w.value[k].join('/') : 'no colours'); }).join('; ');
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0,
      'Updated KPI colours (' + said + (w.merged ? ', merged with a change saved meanwhile' : '') + ')', emp.email);
    return { success: true, bands: w.value, stamp: w.stamp, merged: w.merged };
  } catch (err) { return { success: false, error: err.message }; }
}
/** PURE (Node-pinned): the standard's fields as the endpoints ship them --
 *  null target/band when the standard is not available, so a client renders
 *  nothing rather than a number nobody set. */
function cdrStandardShip_(std) {
  return {
    alertThreshold: (std && std.target != null) ? std.target : null,
    alertBand: (std && std.target != null && std.band != null) ? std.band : null,
    standardSource: (std && std.source) || 'unavailable',
  };
}

function cdrRosterHash_(rosterNames) {
  if (!rosterNames || rosterNames.length === 0) return 'all';
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.MD5,
    rosterNames.slice().sort().join('|'));
  return digest.map(function (b) {
    return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0');
  }).join('');
}
/** M7 (cycle 22): the agents map of a getCdrAgentMetrics_ result, or a THROW
 *  when the reader NAMED a failure (meta.error — the DQE tab missing or
 *  renamed). The reader returns agents:{} beside that error, and a caller that
 *  read only .agents drew — and cached — "nobody took a call". A throw lands in
 *  each caller's existing failure path, none of which caches. */
function cdrAgentsOrThrow_(res) {
  if (res && res.meta && res.meta.error) throw new Error('Call data unavailable: ' + res.meta.error);
  return (res && res.agents) || {};
}
// ── Batch PD (cycle 26, operator 2026-11-18): partial days ─────────────────
// The Department Dashboard (call-data-reporting) lets its admins mark a day
// an agent worked only part of: the CDR Report's `Partial Days` tab, one row
// per (date, agent) — Date | Agent | Credit | Reason | Added By | Added At.
// A marked day counts as its Credit (a share of a day) wherever a call COUNT
// is divided by or compared across DAYS; the calls themselves stay in every
// count, and rates, totals and talk time never change. This app reads columns
// A–C only (CDR_PARTIAL_COLS) and never writes to the workbook.
/** PURE (Node-pinned) — a Credit cell as a share of a day, or null. A number
 *  (or numeric text) with 0 <= credit < 1; blank, non-numeric, negative and
 *  anything >= 1 is no mark — a Credit of 1 is the dashboard's "reviewed: a
 *  whole day" dismissal. A blank is NOT zero (Number('') is 0, g09's class). */
function cdrPartialCredit_(v) {
  if (typeof v === 'number') return (isFinite(v) && v >= 0 && v < 1) ? v : null;
  if (typeof v !== 'string') return null;
  var t = v.trim();
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(t)) return null;
  var n = Number(t);
  return (n >= 0 && n < 1) ? n : null;
}
/** PURE (Node-pinned) — is row 1 the tab this app knows? Date | Agent | Credit
 *  in A–C, by name (case and padding aside). Anything else is a tab whose
 *  columns have moved, and it is not read by position (g121, g41). */
function cdrPartialHeaderOk_(head) {
  var want = ['date', 'agent', 'credit'];
  for (var i = 0; i < want.length; i++) {
    if (String((head || [])[i] == null ? '' : head[i]).trim().toLowerCase() !== want[i]) return false;
  }
  return true;
}
/** PURE (Node-pinned) — the tab's data rows (A–C cells) as marks:
 *  {marks: {agent: {'YYYY-MM-DD': credit}}, kept}. `opts.dateOf(cell)` gives
 *  the ISO day ('' when it is not one); `opts.aliasMap` is the Agent Alias
 *  Overrides map, so a mark written under the phone system's spelling counts
 *  for the roster name the call data counts for. One mark per (date, agent):
 *  the FIRST row wins (a hand edit can leave two). */
function cdrPartialParse_(rows, opts) {
  var o = opts || {}, aliasMap = o.aliasMap || {};
  var marks = {}, kept = 0;
  (rows || []).forEach(function (r) {
    var raw = String(r[1] == null ? '' : r[1]).trim();
    if (!raw) return;
    var iso = o.dateOf(r[0]);
    if (!iso) return;
    var credit = cdrPartialCredit_(r[2]);
    if (credit == null) return;
    var agent = aliasMap[raw] || raw;
    var m = marks[agent] || (marks[agent] = {});
    if (m[iso] != null) return;
    m[iso] = credit; kept++;
  });
  return { marks: marks, kept: kept };
}
/** Batch PD — the Partial Days marks: {source, marks, rows, kept[, error]}.
 *  `source` is the tab's state — 'sheet' (marks read), 'empty' (the tab is
 *  there with no mark in it), 'no-tab' (the dashboard creates it on first use:
 *  a steady state, said nowhere but Storage Health), 'bad-header' (row 1 is
 *  not Date | Agent | Credit — not read by position), 'unavailable' (the read
 *  THREW). Every state but 'sheet' is NO MARKS, so an unmarked rep's numbers
 *  are what they were; a thrown read also sets cdrPartialDaysDegraded_, and
 *  nothing computed in that execution is kept (g129). Read once per execution
 *  and kept against the data stamp, which watches the same three columns.
 *  THE RULE: every range read here is CDR_PARTIAL_COLS wide from column 1. */
function getCdrPartialDays_() {
  if (_cdrPartialMemo) return _cdrPartialMemo;
  var useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  var stamp = useCache ? cdrDataStamp_() : '';
  var key = stamp ? CONFIG.CDR_CACHE_KEY + ':pd:' + stamp : '';
  var cache = CacheService.getScriptCache();
  if (key) {
    try { var hit = cache.get(key); if (hit) { _cdrPartialMemo = JSON.parse(hit); return _cdrPartialMemo; } } catch (e) {}
  }
  var out;
  try {
    var ss = getCdrSS_();
    var sh = ss.getSheetByName(CONFIG.CDR_PARTIAL_DAYS_TAB);
    if (!sh) out = { source: 'no-tab', marks: {}, rows: 0, kept: 0 };
    else {
      var last = sh.getLastRow();
      if (last < 1) out = { source: 'empty', marks: {}, rows: 0, kept: 0 };
      else if (!cdrPartialHeaderOk_(sh.getRange(1, 1, 1, CDR_PARTIAL_COLS).getDisplayValues()[0])) out = { source: 'bad-header', marks: {}, rows: Math.max(0, last - 1), kept: 0 };
      else if (last < 2) out = { source: 'empty', marks: {}, rows: 0, kept: 0 };
      else {
        var tz = ss.getSpreadsheetTimeZone();
        var parsed = cdrPartialParse_(sh.getRange(2, 1, last - 1, CDR_PARTIAL_COLS).getValues(),
          { aliasMap: getCdrNameMap_(), dateOf: function (v) { return cdrRowDateIso_(v, tz); } });
        out = { source: parsed.kept ? 'sheet' : 'empty', marks: parsed.marks, rows: last - 1, kept: parsed.kept };
      }
    }
  } catch (err) {
    _cdrPartialFailed = true;
    console.warn('getCdrPartialDays_: the Partial Days tab could not be read (' + ((err && err.message) || err) + ') — no day is counted as partial in this response, and nothing from it is cached');
    _cdrPartialMemo = { source: 'unavailable', marks: {}, rows: 0, kept: 0, error: String((err && err.message) || err) };
    return _cdrPartialMemo;
  }
  if (key && !cdrNameMapDegraded_()) cdrCachePutSized_(key, JSON.stringify(out), CDR_WINDOW_CACHE_TTL, 'the partial days');
  _cdrPartialMemo = out;
  return out;
}
/** Batch PD — did this execution's read of the Partial Days tab THROW? A
 *  figure computed without the marks is right for nearly everyone and wrong
 *  for a marked rep, so no reader and no endpoint keeps one. */
function cdrPartialDaysDegraded_() { return _cdrPartialFailed; }
/** PURE (Node-pinned) — one rep's marks as a short cache-key part: '0' with
 *  none, else a digest of their days and credits. The Dashboard card is kept
 *  six hours per rep; a mark added or changed for that rep must be a miss. */
function cdrPartialKeyPart_(marksForRep, digest) {
  var days = Object.keys(marksForRep || {}).sort();
  if (!days.length) return '0';
  return String(digest(JSON.stringify(days.map(function (d) { return [d, marksForRep[d]]; })))).slice(0, 10);
}
/** PURE (Node-pinned) — FQ8: one rep's partial days out of a daily
 *  breakdown's `credits` ({dateIso: {rep: credit}}): [{date, credit}], newest
 *  first. Only that rep's — the map holds every marked rep of the read. */
/** PURE (Node-pinned) — cycle 26 DQ1: one rep's partial days out of
 *  getCdrAgentMetrics_'s `partial` ({agent: [[iso, credit]]}) for a MANAGER's
 *  Team Metrics row: [{date, credit}], newest first, [] for none. Dates and
 *  shares only — the reader never opens the Reason column. */
function metricsTeamPartialDays_(partial, name) {
  var days = (partial && partial[name]) || [];
  return days.filter(function (d) { return d && d[0] && d[1] != null && isFinite(Number(d[1])); })
    .map(function (d) { return { date: String(d[0]), credit: Number(d[1]) }; })
    .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
}
/** PURE (Node-pinned) — cycle 26 DS2: a rep's CREDITED days in a window — the
 *  days they took a call on, a marked day counted as its share (the Department
 *  Dashboard's own rule). `partialDays` is metricsTeamPartialDays_'s list, which
 *  holds only marked days that had a call. Two decimals, never below zero. */
function metricsCreditedDays_(daysActive, partialDays) {
  var n = Number(daysActive) || 0;
  var un = 0;
  (partialDays || []).forEach(function (d) {
    var c = Number(d && d.credit);
    if (d && d.credit != null && isFinite(c) && c >= 0 && c < 1) un += 1 - c;
  });
  return Math.max(0, Math.round((n - un) * 100) / 100);
}
/** PURE (Node-pinned) — DS2: a count per credited day, one decimal. Null with
 *  no count, or under ONE credited day — an average over less than a day is
 *  not one (a single half day would read as double its calls). */
function metricsPerCreditedDay_(count, creditedDays) {
  if (count == null || !isFinite(Number(count)) || !(Number(creditedDays) >= 1)) return null;
  return Math.round((Number(count) / Number(creditedDays)) * 10) / 10;
}
function metricsOwnPartialDays_(credits, name) {
  return Object.keys(credits || {}).filter(function (d) { return credits[d] && credits[d][name] != null; })
    .sort().reverse().map(function (d) { return { date: d, credit: Number(credits[d][name]) }; });
}
/** PURE (Node-pinned) — a marked day counts toward an agent's days only when
 *  they took a call on it (the dashboard's rule): a mark on a day with no row,
 *  or a row with nothing rung, answered or missed, changes nothing. */
function cdrPartialDayCounts_(credit, rung, answered, missed) {
  return credit != null && (Number(rung) > 0 || Number(answered) > 0 || Number(missed) > 0);
}
/** PURE (Node-pinned) — what the marks do to a window's divisor for one rep.
 *  `days` is [[iso, credit]] (the marked days they had a call on, from
 *  getCdrAgentMetrics_'s `partial`), kept when inside [from, through] and when
 *  `isWorkday(iso)` — the divisor is WORKDAYS, so a marked Saturday was never
 *  in it. Returns null with no such day, else {uncredited, days} — the share
 *  of days to take out of the divisor, and the days newest first. */
function dashPartialView_(days, from, through, isWorkday) {
  var kept = (days || []).filter(function (d) {
    return d && d[0] >= from && d[0] <= through && isWorkday(d[0]) && d[1] != null && d[1] >= 0 && d[1] < 1;
  });
  if (!kept.length) return null;
  var un = 0;
  kept.forEach(function (d) { un += 1 - Number(d[1]); });
  return { uncredited: Math.round(un * 10000) / 10000,
    days: kept.slice().sort(function (a, b) { return a[0] < b[0] ? 1 : -1; }).map(function (d) { return { date: d[0], credit: Number(d[1]) }; }) };
}
/** PURE (Node-pinned) — the factor the PRIOR window's call counts are
 *  multiplied by before the month-to-date delta, so the two are compared over
 *  the same share of credited days: (this window's credited share) ÷ (the
 *  prior window's). Exactly 1 with no mark in either window — clamped prior
 *  month or not — so an unmarked rep's delta is what it was. 1 as well when
 *  either window has under one credited day: totals are compared as before. */
function dashPartialScale_(curWorkdays, curUncredited, prevWorkdays, prevUncredited) {
  var uc = Number(curUncredited) || 0, up = Number(prevUncredited) || 0;
  if (!(uc > 0) && !(up > 0)) return 1;
  var wc = Number(curWorkdays) || 0, wp = Number(prevWorkdays) || 0;
  if (!(wc - uc >= 1) || !(wp - up >= 1)) return 1;
  return Math.round(((wc - uc) / wc) / ((wp - up) / wp) * 10000) / 10000;
}
// ── M1 (operator 2026-11-11): outbound calls and the adjusted figures ──────
/** PURE (Node-pinned) — the Outbound Calls tab's columns BY HEADER (the
 *  Inbound / Transfer tab discipline: a column the owner adds cannot shift
 *  ours). {date, agent, connected, talk} 0-based, and `missing` names any
 *  header not found. */
function cdrOutboundColumns_(headers) {
  var need = { date: 'call date', agent: 'agent name', connected: 'connected', talk: 'talk sec' };
  var col = {};
  (headers || []).forEach(function (h, i) {
    var k = String(h == null ? '' : h).trim().toLowerCase();
    Object.keys(need).forEach(function (key) { if (k === need[key] && col[key] === undefined) col[key] = i; });
  });
  col.missing = Object.keys(need).filter(function (k) { return col[k] === undefined; }).map(function (k) { return need[k]; });
  return col;
}
/** PURE (Node-pinned) — one window's outbound rows per roster rep. `rows` are
 *  the tab's cells (getValues), `col` from cdrOutboundColumns_; `opts` =
 *  {from, to, dateOf(cell) → 'YYYY-MM-DD', aliasMap, rosterNames}. A row counts
 *  for a rep when its date is inside [from, to] and its agent — through the
 *  alias overrides, as the DQE reader resolves it — is on the roster. Connected
 *  is TRUE however Sheets returns it (a boolean or the text, g09); talk is the
 *  seconds cell. {agents: {name: {placed, connected, talkSec}}, latestDate}. */
function cdrOutboundAggregate_(rows, col, opts) {
  var o = opts || {};
  var aliasMap = o.aliasMap || {};
  var nameSet = {};
  (o.rosterNames || []).forEach(function (n) { nameSet[n] = true; });
  var agents = {}, latestDate = null, off = {};
  (rows || []).forEach(function (r) {
    var raw = String(r[col.agent] == null ? '' : r[col.agent]).trim();
    if (!raw) return;
    var iso = o.dateOf(r[col.date]);
    if (!iso || iso < o.from || iso > o.to) return;
    var agent = (aliasMap[raw] && nameSet[aliasMap[raw]]) ? aliasMap[raw] : raw;
    // FQ7 (cycle 26): an in-window agent NOT on the roster is remembered by
    // name (alias-resolved, as the DQE reader records its own) — the only way
    // a colleague spelled differently here can be found.
    if (!nameSet[agent]) { off[aliasMap[raw] || raw] = true; return; }
    var a = agents[agent] || (agents[agent] = { placed: 0, connected: 0, talkSec: 0 });
    a.placed++;
    var c = r[col.connected];
    if (c === true || String(c).trim().toUpperCase() === 'TRUE') a.connected++;
    var t = r[col.talk];
    var sec = typeof t === 'number' ? t : (String(t || '').indexOf(':') >= 0 ? cdrParseHms_(t) : Number(t));
    if (isFinite(sec) && sec > 0) a.talkSec += Math.round(sec);
    if (!latestDate || iso > latestDate) latestDate = iso;
  });
  return { agents: agents, latestDate: latestDate, offRoster: Object.keys(off).sort() };
}
/** M1 — each roster rep's OUTBOUND calls over [from, to] from the CDR
 *  Report's `Outbound Calls` tab. The date column bounds the read
 *  (cdrDqeWindowSpan_ — the tab is date-sorted, a backfill only widens the
 *  span) and the per-row filter decides what counts; `through` is the newest
 *  day the whole tab holds (the export runs each morning, so today is never
 *  there yet). {agents, through} or {error, steady} — a missing tab or column
 *  is NAMED, never an empty map that reads as "no outbound calls" (g128);
 *  `steady` marks a configuration state (cacheable) apart from a failed read.
 *
 *  F24 (cycle 26): keyed by the CDR data stamp like every other window reader
 *  (cdrWindowCacheSpec_ — kept until the data changes, five minutes without a
 *  stamp), and every endpoint asks with the ONE cohort list, so a window is
 *  read once for the team and not once per rep. Until then the key carried the
 *  asking rep's own name and lived five minutes, so each open Dashboard re-read
 *  the tab's whole date column about every five minutes — for a `today` the
 *  export never holds. The tab's newest day is kept against the stamp too, so
 *  a window that starts after it opens no sheet at all. Kept only from a clean
 *  round read with the aliases (F16, g129); bypassed under the CDR test
 *  override like every sibling reader. */
function getCdrOutboundPerRep_(from, to, rosterNames) {
  var useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  var stamp = useCache ? cdrDataStamp_() : '';
  var spec = cdrWindowCacheSpec_('ob', stamp, cdrRosterHash_(rosterNames), from, to);
  var throughKey = stamp ? CONFIG.CDR_CACHE_KEY + ':obthrough:' + stamp : '';
  var cache = CacheService.getScriptCache();
  if (useCache) { try { var hit = cache.get(spec.key); if (hit) return JSON.parse(hit); } catch (e) {} }
  if (throughKey) {
    try {
      var kept = cache.get(throughKey);
      if (cdrOutboundWindowIsPastData_(from, kept)) return { agents: {}, through: kept };
    } catch (e) {}
  }
  var tab = CONFIG.CDR_OUTBOUND_TAB;
  try {
    var ss = getCdrSS_();
    var sheet = ss.getSheetByName(tab);
    if (!sheet) return { error: 'The "' + tab + '" tab is not in the CDR Report spreadsheet (call-data-reporting exports it each morning — its outbound export must be set up).', steady: true };
    var lastRow = sheet.getLastRow(), lastCol = sheet.getLastColumn();
    var col = cdrOutboundColumns_(lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0] : []);
    if (col.missing.length) return { error: 'The "' + tab + '" tab is missing column(s): ' + col.missing.join(', ') + '.', steady: true };
    var out = { agents: {}, through: null };
    if (lastRow >= 2) {
      var tz = ss.getSpreadsheetTimeZone();
      cdrDateColIsos_(sheet, lastRow, tz, col.date + 1).forEach(function (iso) { if (iso && (!out.through || iso > out.through)) out.through = iso; });
      var span = cdrDqeWindowSpan_(sheet, lastRow, from, to, tz, col.date + 1);
      if (span) {
        var c0 = Math.min(col.date, col.agent, col.connected, col.talk), c1 = Math.max(col.date, col.agent, col.connected, col.talk);
        var rows = sheet.getRange(span.startRow, c0 + 1, span.numRows, c1 - c0 + 1).getValues();
        var shifted = { date: col.date - c0, agent: col.agent - c0, connected: col.connected - c0, talk: col.talk - c0 };
        var agg = cdrOutboundAggregate_(rows, shifted, { from: from, to: to, aliasMap: getCdrNameMap_(), rosterNames: rosterNames || [],
          dateOf: function (v) { return cdrRowDateIso_(v, tz); } });
        out.agents = agg.agents;
        if (agg.offRoster && agg.offRoster.length) out.offRoster = agg.offRoster.slice(0, CDR_OUTBOUND_OFFROSTER_MAX);   // FQ7
      }
    }
    if (useCache) {
      if (throughKey && out.through) { try { cache.put(throughKey, out.through, spec.ttl); } catch (e) {} }
      if (!cdrNameMapDegraded_()) cdrCachePutSized_(spec.key, JSON.stringify(out), spec.ttl, 'the outbound calls ' + from + '..' + to);
    }
    return out;
  } catch (err) {
    return { error: 'The "' + tab + '" tab could not be read: ' + (err && err.message ? err.message : String(err)), steady: false };
  }
}
/** PURE (Node-pinned) — F24: a window that STARTS after the newest day the
 *  Outbound Calls tab holds has no row to find. `through` is that day as kept
 *  against the data stamp; anything that is not a day is no answer (read). */
function cdrOutboundWindowIsPastData_(from, through) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(through || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(from || '')) && String(from) > String(through);
}
/** PURE (Node-pinned) — the ADJUSTED figures beside the actual ones, never in
 *  place of them. `cdr` = {totalAnswered, tttSeconds} or null; `outbound` =
 *  {placed, connected, talkSec} or null (unread); `intake` = {timed, seconds}
 *  or null. handled = answered + connected outbound; talk = inbound talk +
 *  outbound talk; the average talk excluding the TIMED intake calls (their
 *  form time stands in for their length — an estimate, said so on screen),
 *  only while a call is left to average. Null when there is nothing to adjust
 *  — no outbound call and no timed intake — so no Adjusted line repeats the
 *  actual one. Answer % is never adjusted: it is the inbound standard.
 *
 *  F34 (cycle 26): a form's time is the LEAST its call can have lasted, so the
 *  figure is given only when the timed forms averaged LONGER than the rep's
 *  own average — taking shorter "calls" out raised the average, and the panel
 *  that exists to explain a long talk time showed a longer one (40 calls at
 *  4:00 with two forms of 60 s and 90 s read 4:09). And it is given beside
 *  the average it was taken from, `attSec` = talk ÷ answered — the SAME sum,
 *  not the sheet's own ATT column, so the two can be compared. */
function metricsAdjusted_(cdr, outbound, intake) {
  var ans = (cdr && Number(cdr.totalAnswered)) || 0;
  var ttt = (cdr && Number(cdr.tttSeconds)) || 0;
  var ob = outbound ? { placed: Number(outbound.placed) || 0, connected: Number(outbound.connected) || 0, talkSec: Number(outbound.talkSec) || 0 } : null;
  var timed = (intake && Number(intake.timed)) || 0;
  var isec = (intake && Number(intake.seconds)) || 0;
  if (!(ob && ob.placed > 0) && !(timed > 0)) return null;
  var out = { handled: ans + (ob ? ob.connected : 0), talkSec: ttt + (ob ? ob.talkSec : 0), outbound: ob,
    intakeTimed: timed, intakeAvgSec: timed > 0 ? Math.round(isec / timed) : null, attExIntakeSec: null };
  out.talkFormatted = cdrFmtHms_(out.talkSec);
  if (ob) ob.talkFormatted = cdrFmtHms_(ob.talkSec);
  out.attSec = ans > 0 ? Math.round(ttt / ans) : null;
  out.attFormatted = out.attSec == null ? null : cdrFmtHms_(out.attSec);
  if (timed > 0 && ans > timed && ttt > isec && isec * ans > ttt * timed) out.attExIntakeSec = Math.round((ttt - isec) / (ans - timed));
  out.attExIntakeFormatted = out.attExIntakeSec == null ? null : cdrFmtHms_(out.attExIntakeSec);
  return out;
}
/** M1 — one rep's outbound totals out of a reader result: zeros when the tab
 *  was read and holds no call of theirs, null when it was not read. */
function metricsOutboundOf_(res, name) {
  if (!res || res.error) return null;
  var a = (res.agents || {})[name];
  return { placed: a ? a.placed : 0, connected: a ? a.connected : 0, talkSec: a ? a.talkSec : 0 };
}
/**
 * Core CDR data reader. Fetches per-agent DQE metrics for a date range,
 * filtered to the `rosterNames` passed in (pass null/[] for an unfiltered
 * read). NOTE: there is no department filter — CONFIG.CDR_DEPARTMENT is
 * declared and read NOWHERE; this comment used to claim otherwise. Agents
 * dropped by the roster filter are reported in `meta.offRosterAgents`.
 * Isolated so a future Neon swap replaces only this function.
 */
function getCdrAgentMetrics_(from, to, rosterNames) {
  var rHash = cdrRosterHash_(rosterNames);
  var cache = CacheService.getScriptCache();
  // F-31 (cycle 20): bypass the cache whenever a test points the CDR reader at
  // a fixture spreadsheet — the getMyMetrics pattern, which every OTHER cached
  // CDR reader here already follows. This is the LOWEST tier, the one all of
  // them sit on, and it was the one still serving production's numbers to a
  // fixture read (and writing the fixture's numbers back under a key
  // production reads). The editor suite cleared two guessed keys by hand
  // instead; a bypass needs no guessing.
  var useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  // PF1: keyed by the data's stamp and kept until the data changes.
  var spec = cdrWindowCacheSpec_('dqe', useCache ? cdrDataStamp_() : '', rHash, from, to);
  var cacheKey = spec.key;
  var cached = useCache ? cache.get(cacheKey) : null;
  if (cached) {
    try { return JSON.parse(cached); } catch (_) {}
  }

  var ss = getCdrSS_();
  var sheet = ss.getSheetByName('DQE Historical Data');
  if (!sheet) return { agents: {}, meta: { error: 'DQE Historical Data sheet not found' } };

  var colWarning = validateCdrColumns_(sheet);

  var tz = ss.getSpreadsheetTimeZone();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { agents: {}, meta: { rowsScanned: 0, columnWarning: colWarning } };

  // H3: span-bounded -- the date column decides which rows are read at full
  // width; the per-row date filter below still decides which rows COUNT.
  var span = cdrDqeWindowSpan_(sheet, lastRow, from, to, tz);
  var read = cdrDqeReadSpan_(sheet, span);   // PF1: the columns used, the durations as display text
  var values = read.values, dur = read.dur;
  var oTtt = 0, oAtt = CDR.ATT - CDR.TTT;
  var splitCells = read.split;   // 26post S3: null when the tab has no Queue Split column
  var winSplit = { days: {}, splitDays: {}, from: null };   // the window's days, and those with a split

  var aliasMap = getCdrNameMap_();
  var nameSet = {};
  if (rosterNames) {
    for (var n = 0; n < rosterNames.length; n++) nameSet[rosterNames[n]] = true;
  }
  var useRoster = rosterNames && rosterNames.length > 0;

  var agents = {};
  var spAcc = {};   // 26post S3: agent -> {days, splitDays, from, sum} — beside `agents`, folded in below
  var offRoster = {};   // F(M-11): canonical in-range agent names NOT on the roster
  var rowsMatched = 0;
  var latestDate = null;   // MET-5
  // Batch PD: the marked days each agent took a call on. Kept in a map of its
  // own BESIDE `agents`, never on an agent's object — several endpoints pass
  // those objects on, and a rep's partial days are shown to that rep only.
  var pdMarks = getCdrPartialDays_().marks || {};
  var partial = {};

  for (var i = 0; i < values.length; i++) {
    var rawAgent = String(values[i][CDR.AGENT - 1] || '').trim();
    if (!rawAgent) continue;
    if (isCdrQueueSentinel_(rawAgent)) continue;
    // F(M-11): date-filter BEFORE the roster drop, and record dropped
    // (alias-canonicalized) agents. The roster filter previously discarded
    // off-roster rows outright, so getTeamMetrics' "unmatchedAgents"
    // diagnostic iterated a set that was a subset of the roster by
    // construction — it could NEVER be non-empty (a new CDR agent or a
    // renamed rep never surfaced, INV-66/S42 silently dead).
    var dateIso = cdrRowDateIso_(values[i][CDR.DATE - 1], tz);
    if (!dateIso || dateIso < from || dateIso > to) continue;
    var agent = (aliasMap[rawAgent] && useRoster && nameSet[aliasMap[rawAgent]])
      ? aliasMap[rawAgent] : rawAgent;
    if (useRoster && !nameSet[agent]) { offRoster[aliasMap[rawAgent] || rawAgent] = true; continue; }

    rowsMatched++;
    if (!agents[agent]) {
      agents[agent] = {
        agent: agent, totalUnique: 0, totalRung: 0, totalMissed: 0,
        totalAnswered: 0, tttSeconds: 0, attSum: 0, attCount: 0,
        daysActive: 0, _dates: {},
      };
    }
    var a = agents[agent];
    a.totalUnique  += Number(values[i][CDR.TOTAL_UNIQUE - 1]) || 0;
    a.totalRung    += Number(values[i][CDR.TOTAL_RUNG - 1]) || 0;
    a.totalMissed  += Number(values[i][CDR.TOTAL_MISSED - 1]) || 0;
    var ansRow = Number(values[i][CDR.TOTAL_ANSWERED - 1]) || 0;
    a.totalAnswered += ansRow;
    a.tttSeconds   += cdrParseHms_(dur[i][oTtt]);
    var att = cdrParseHms_(dur[i][oAtt]);
    // M3 (cycle 22): each DQE row is ONE DAY's average, so a range's ATT is
    // the ANSWERED-WEIGHTED mean of them. The plain mean gave a 2-call day the
    // same vote as a 60-call day (and disagreed with the team aggregate,
    // which was already answered-weighted).
    if (att > 0 && ansRow > 0) { a.attSum += att * ansRow; a.attCount += ansRow; }
    var newDay = !a._dates[dateIso];
    if (newDay) { a._dates[dateIso] = true; a.daysActive++; }
    if (!latestDate || dateIso > latestDate) latestDate = dateIso;   // MET-5: the newest day the window holds
    if (splitCells) {
      // 26post S3: the agent-day's Spanish part, when the day carries a split.
      var sp = spAcc[agent] || (spAcc[agent] = { days: 0, splitDays: 0, from: null, sum: cdrSpanishFromSplit_(null) });
      var split = cdrQueueSplitParse_(splitCells[i][0]);
      if (newDay) sp.days++;
      winSplit.days[dateIso] = true;
      if (split) {
        if (newDay) sp.splitDays++;
        if (!sp.from || dateIso < sp.from) sp.from = dateIso;
        winSplit.splitDays[dateIso] = true;
        if (!winSplit.from || dateIso < winSplit.from) winSplit.from = dateIso;
        var spd = cdrSpanishFromSplit_(split);
        Object.keys(spd).forEach(function (k) { sp.sum[k] += spd[k]; });
      }
    }
    var pdc = pdMarks[agent] ? pdMarks[agent][dateIso] : null;
    if (cdrPartialDayCounts_(pdc, values[i][CDR.TOTAL_RUNG - 1], ansRow, values[i][CDR.TOTAL_MISSED - 1])) {
      (partial[agent] || (partial[agent] = {}))[dateIso] = pdc;
    }
  }

  Object.keys(agents).forEach(function (k) {
    var a = agents[k];
    a.attSeconds = a.attCount > 0 ? Math.round(a.attSum / a.attCount) : 0;
    a.pctAnswered = cdrAnswerPct_(a.totalAnswered, a.totalMissed);   // H2: the dashboard's formula
    a.tttFormatted = cdrFmtHms_(a.tttSeconds);
    a.attFormatted = cdrFmtHms_(a.attSeconds);
    delete a._dates; delete a.attSum; delete a.attCount;
    if (spAcc[k]) {   // 26post S3
      var sum = cdrSpanishSummary_(spAcc[k]);
      a.split = sum.split;
      if (sum.spanish) a.spanish = sum.spanish;
    }
  });

  var result = { agents: agents, meta: { rowsScanned: values.length, rowsMatched: rowsMatched, columnWarning: colWarning,
    offRosterAgents: Object.keys(offRoster).sort(), latestDate: latestDate,   // F(M-11); MET-5
    // 26post S3: whether the tab has the column, and how much of the window's
    // call days carry a split — the label for days before it rides on this.
    queueSplit: { column: !!splitCells, days: Object.keys(winSplit.days).length,
      splitDays: Object.keys(winSplit.splitDays).length, from: winSplit.from } } };
  // Batch PD: {agent: [[iso, credit]]}, only for agents with a marked day they took a call on.
  var pdOut = {};
  Object.keys(partial).forEach(function (ag) { pdOut[ag] = Object.keys(partial[ag]).sort().map(function (d) { return [d, partial[ag][d]]; }); });
  if (Object.keys(pdOut).length) result.partial = pdOut;
  try {
    if (!useCache) return result;   // F-31: a fixture read never writes prod's key
    if (cdrNameMapDegraded_()) return result;   // F16 / PF1: a round read without the aliases is never kept for the window TTL
    if (cdrPartialDaysDegraded_()) return result;   // Batch PD: nor one read without the partial-day marks
    var payload = JSON.stringify(result);
    // C10 (cycle 10): CacheService hard-caps values at 100KB — an oversized
    // put THROWS (caught below, but every subsequent read then re-reads the
    // DQE window twice per open). Skip the doomed put explicitly with a
    // headroom margin so the behavior is deliberate + logged, not an
    // exception path; a large-team YTD aggregate is the realistic trigger.
    if (payload.length > CDR_CACHE_VALUE_MAX) {
      // F25 (cycle 26): said to the read-ahead too — every read of this range
      // re-scans the DQE tab until the range narrows.
      cdrCacheOversizeNote_('the call totals ' + from + '..' + to, payload.length);
    } else {
      if (payload.length > 90000) {
        console.warn('CDR cache payload near 100KB limit: ' + payload.length + ' bytes for ' + cacheKey);
      }
      cache.put(cacheKey, payload, spec.ttl);
    }
  } catch (e) {
    console.warn('CDR cache put failed: ' + (e.message || e));
  }
  return result;
}
/**
 * Returns per-day CDR data for a date range and optional agent filter.
 * Used by the 30-day trend sparkline and date-range team view.
 * Returns { daily: { 'YYYY-MM-DD': { rung, answered, missed, pctAnswered } }, agents: {...} }
 */
function getCdrDailyBreakdown_(from, to, rosterNames) {
  // PF1: cached against the data's stamp like the other window readers (it
  // was the one CDR reader with no cache at all — every Stats open re-read the
  // roster's 30 days). A named failure or a round read without the aliases is
  // never kept (g129, F16).
  var useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  var spec = useCache ? cdrWindowCacheSpec_('daily', cdrDataStamp_(), cdrRosterHash_(rosterNames), from, to) : null;
  if (spec) {
    try { var hit = CacheService.getScriptCache().get(spec.key); if (hit) return JSON.parse(hit); } catch (_) {}
  }
  var out = cdrDailyBreakdownUncached_(from, to, rosterNames);
  if (spec && out && !out.error && !cdrNameMapDegraded_() && !cdrPartialDaysDegraded_()) {   // Batch PD: a round read without the marks is not kept
    try {
      var payload = JSON.stringify(out);
      if (payload.length <= CDR_CACHE_VALUE_MAX) CacheService.getScriptCache().put(spec.key, payload, spec.ttl);
      else cdrCacheOversizeNote_('the daily breakdown ' + from + '..' + to, payload.length);   // F25: said to the read-ahead too
    } catch (_) {}
  }
  return out;
}
function cdrDailyBreakdownUncached_(from, to, rosterNames) {
  var ss = getCdrSS_();
  var sheet = ss.getSheetByName('DQE Historical Data');
  // MET-1 (cycle 23): a MISSING tab is not an empty one — it names itself
  // beside the empty maps (the getCdrAgentMetrics_ meta.error shape), so a
  // caller can tell "no calls" from "could not read the calls" (g128).
  if (!sheet) return { daily: {}, agents: {}, error: 'the DQE Historical Data tab was not found in the CDR Report' };

  validateCdrColumns_(sheet);

  var tz = ss.getSpreadsheetTimeZone();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { daily: {}, agents: {} };

  // H3: span-bounded (see cdrDqeWindowSpan_); the per-row filter below stays.
  var span = cdrDqeWindowSpan_(sheet, lastRow, from, to, tz);
  var read = cdrDqeReadSpan_(sheet, span);   // PF1: the columns used, the durations as display text
  var values = read.values, dur = read.dur;
  var oTtt = 0, oAtt = CDR.ATT - CDR.TTT;

  var aliasMap = getCdrNameMap_();
  var nameSet = {};
  if (rosterNames) {
    for (var n = 0; n < rosterNames.length; n++) nameSet[rosterNames[n]] = true;
  }
  var useRoster = rosterNames && rosterNames.length > 0;

  var daily = {};
  var agents = {};
  var perRepDaily = {};   // T4 #5/#6: { dateIso: { agent: {rung,answered,missed,pctAnswered,attSeconds} } }

  for (var i = 0; i < values.length; i++) {
    var rawAgent = String(values[i][CDR.AGENT - 1] || '').trim();
    if (!rawAgent) continue;
    if (isCdrQueueSentinel_(rawAgent)) continue;
    var agent = (aliasMap[rawAgent] && useRoster && nameSet[aliasMap[rawAgent]])
      ? aliasMap[rawAgent] : rawAgent;
    if (useRoster && !nameSet[agent]) continue;

    var dateIso = cdrRowDateIso_(values[i][CDR.DATE - 1], tz);
    if (!dateIso || dateIso < from || dateIso > to) continue;

    var rung    = Number(values[i][CDR.TOTAL_RUNG - 1]) || 0;
    var ans     = Number(values[i][CDR.TOTAL_ANSWERED - 1]) || 0;
    var missed  = Number(values[i][CDR.TOTAL_MISSED - 1]) || 0;
    var attSec  = cdrParseHms_(dur[i][oAtt]);

    if (!daily[dateIso]) daily[dateIso] = { rung: 0, answered: 0, missed: 0 };
    daily[dateIso].rung += rung;
    daily[dateIso].answered += ans;
    daily[dateIso].missed += missed;

    if (!agents[agent]) {
      agents[agent] = {
        agent: agent, totalRung: 0, totalAnswered: 0, totalMissed: 0,
        tttSeconds: 0, attSum: 0, attCount: 0, daysActive: 0, _dates: {},
      };
    }
    var a = agents[agent];
    a.totalRung += rung; a.totalAnswered += ans; a.totalMissed += missed;
    a.tttSeconds += cdrParseHms_(dur[i][oTtt]);
    if (attSec > 0 && ans > 0) { a.attSum += attSec * ans; a.attCount += ans; }   // M3: answered-weighted
    if (!a._dates[dateIso]) { a._dates[dateIso] = true; a.daysActive++; }

    // T4 #5/#6 — per-rep-per-day matrix for the anonymized team-avg + own
    // trend (metricsTeamAvgSeries_ / metricsBuildKpiSeries_ consume this).
    if (!perRepDaily[dateIso]) perRepDaily[dateIso] = {};
    var prd = perRepDaily[dateIso][agent] ||
      (perRepDaily[dateIso][agent] = { rung: 0, answered: 0, missed: 0, _attSum: 0, _attCount: 0 });
    prd.rung += rung; prd.answered += ans; prd.missed += missed;
    if (attSec > 0 && ans > 0) { prd._attSum += attSec * ans; prd._attCount += ans; }   // M3
  }

  Object.keys(daily).forEach(function (d) {
    daily[d].pctAnswered = cdrAnswerPct_(daily[d].answered, daily[d].missed);   // H2
  });
  Object.keys(agents).forEach(function (k) {
    var a = agents[k];
    a.attSeconds = a.attCount > 0 ? Math.round(a.attSum / a.attCount) : 0;
    a.pctAnswered = cdrAnswerPct_(a.totalAnswered, a.totalMissed);   // H2
    a.tttFormatted = cdrFmtHms_(a.tttSeconds);
    a.attFormatted = cdrFmtHms_(a.attSeconds);
    delete a._dates; delete a.attSum; delete a.attCount;
  });
  // Batch PD: {dateIso: {agent: credit}} for a marked day the agent took a
  // call on — a map of its own, never a field on the per-rep-day object.
  var pdMarks = getCdrPartialDays_().marks || {};
  var credits = {};
  Object.keys(perRepDaily).forEach(function (d) {
    Object.keys(perRepDaily[d]).forEach(function (ag) {
      var p = perRepDaily[d][ag];
      var pdc = pdMarks[ag] ? pdMarks[ag][d] : null;
      if (cdrPartialDayCounts_(pdc, p.rung, p.answered, p.missed)) (credits[d] || (credits[d] = {}))[ag] = pdc;
      p.pctAnswered = cdrAnswerPct_(p.answered, p.missed);   // H2
      // C17-4 (cycle 17) — a rep-day with zero answered calls has NO average
      // talk time, not an average of 0 (the INV-180 zero-is-absence rule).
      // The literal 0 here fed metricsTeamAvgSeries_ (`v != null` — 0 passes),
      // dragging the anonymized team Avg-Talk benchmark toward 0 on any day a
      // rep answered nothing, while every sibling aggregate already treats
      // att<=0 as absence (`if (att > 0)`). null is skipped by both the team
      // mean and the own-point builder (`raw != null && isFinite(raw)`).
      p.attSeconds = p._attCount > 0 ? Math.round(p._attSum / p._attCount) : null;
      delete p._attSum; delete p._attCount;
    });
  });

  var dailyOut = { daily: daily, agents: agents, perRepDaily: perRepDaily };
  if (Object.keys(credits).length) dailyOut.credits = credits;   // Batch PD
  return dailyOut;
}

// ── T4 #5/#6: anonymized team-avg + Transfers data layer ──────────────────
// All NEW metrics surfaces (the rep-facing team benchmark + the 5-KPI trends)
// build on these. The two pure helpers are Node-pinned; the reader is the
// isolated parallel to getCdrDailyBreakdown_ for the separate Transfer sheet.
/** Pure — parse a "29.79%" (or bare "29.79", or number) into a Number, else
 *  null. Pinned by a Node test. */
function metricsParsePercent_(s) {
  if (s == null || s === '') return null;
  const str = String(s).replace('%', '').replace(/,/g, '').trim();
  if (str === '') return null;
  const n = Number(str);
  return isFinite(n) ? n : null;
}
/** Pure — anonymized team-average series with a minimum-cohort guard (the #5
 *  privacy boundary). `perRepDaily` is { dateIso: { repName: {<valueKey>:num} } };
 *  for each date in `dates` it averages valueKey over the reps that reported,
 *  returning { date, cohort, avg } with avg=null when cohort < minCohort so a
 *  small team can't be back-solved to an individual. Pinned by a Node test. */
/** PURE (Node-pinned) — the yyyy-MM-dd WORKDAYS (Mon–Fri, UTC-noon anchored
 *  like every metrics date walk) from `fromIso` to `toIso` inclusive. The
 *  Metrics trends walk THIS instead of every calendar day (operator 2026-09-03
 *  follow-on, shipped 2026-09-04): CDR carries no weekend rows, so a calendar
 *  walk rendered two gaps per week on every sparkline. Weekends only — the
 *  manager trends (mgrWorkdaysEnding_) draw the same line. A reversed range
 *  yields []. */
function metricsWorkdayIsos_(fromIso, toIso, holidays) {
  const out = [];
  // H1: company holidays are not workdays either -- a holiday in the axis is
  // an empty CDR day that reads as a zero. `holidays` is an {iso:true} map;
  // omitted, the company calendar is consulted (federal fallback inside it).
  // The typeof guard keeps the function PURE for the Node pin's bare vm.
  let hol = holidays;
  if (!hol) {
    try { hol = (typeof companyHolidayMap_ === 'function') ? companyHolidayMap_(fromIso, toIso) : {}; }
    catch (e) { hol = {}; }
  }
  const endD = new Date(toIso + 'T12:00:00Z');
  for (let d = new Date(fromIso + 'T12:00:00Z'); d <= endD; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const iso = isoFromUtc_(d);
    if (hol && hol[iso]) continue;
    out.push(iso);
  }
  return out;
}
/** PURE: an {name: true} set from the dashboard's Team Avg Excludes list. */
function cdrExcludeSet_(excludes) {
  var ex = {};
  (excludes || []).forEach(function (n) { var k = String(n == null ? '' : n).trim(); if (k) ex[k] = true; });
  return ex;
}
/** Batch PD (cycle 26): `credits` ({dateIso: {rep: credit}}, from the daily
 *  breakdown) applies to the COUNT keys only — answered and missed. A rep on a
 *  partial day keeps their calls in the sum and counts as their credit in the
 *  divisor, so the average is per credited rep-day; under one credited day in
 *  all there is no average. The cohort is still the HEAD count (the privacy
 *  guard is about people). Rates and talk time are untouched, and with no
 *  credit for a day the divisor is the head count, as before. */
function metricsKpiIsCount_(key) { return key === 'answered' || key === 'missed'; }
function metricsTeamAvgSeries_(perRepDaily, dates, valueKey, minCohort, excludes, credits) {
  const min = minCohort || 3;
  const ex = cdrExcludeSet_(excludes);   // H2: INV-26 exclusions leave the benchmark
  const counted = metricsKpiIsCount_(valueKey);
  return (dates || []).map(function (d) {
    const byRep = (perRepDaily && perRepDaily[d]) || {};
    const cr = (counted && credits && credits[d]) || {};
    let sum = 0, count = 0, days = 0;
    Object.keys(byRep).forEach(function (rep) {
      if (ex[rep]) return;
      const v = byRep[rep] ? byRep[rep][valueKey] : null;
      if (v != null && isFinite(v)) { sum += Number(v); count++; days += (cr[rep] != null) ? Number(cr[rep]) : 1; }
    });
    return { date: d, cohort: count, avg: (count >= min && days >= 1) ? Math.round((sum / days) * 10) / 10 : null };
  });
}
/** Pure — combine the rep's OWN per-day value with the anonymized team-avg
 *  (metricsTeamAvgSeries_) for one KPI, aligned to `dates`. Returns
 *  [{ date, own, team, cohort }] (own/team null when absent / cohort-suppressed).
 *  Pinned by a Node test. */
function metricsBuildKpiSeries_(perRepDaily, dates, empName, key, minCohort, excludes, credits) {
  var team = metricsTeamAvgSeries_(perRepDaily, dates, key, minCohort, excludes, credits);
  var counted = metricsKpiIsCount_(key);
  return (dates || []).map(function (d, i) {
    var byRep = (perRepDaily && perRepDaily[d]) || {};
    var raw = byRep[empName] ? byRep[empName][key] : null;
    var own = (raw != null && isFinite(raw)) ? Number(raw) : null;
    var pt = { date: d, own: own, team: team[i].avg, cohort: team[i].cohort };
    // Batch PD: the rep's OWN partial day is marked on their own point — the
    // count is theirs and stays; nobody else's credit rides the series.
    var c = (counted && own != null && credits && credits[d]) ? credits[d][empName] : null;
    if (c != null) pt.partial = Number(c);
    return pt;
  });
}
/** Isolated reader for the CSR Transfer Historical Data tab — the
 *  getCdrDailyBreakdown_ parallel for transfers. Returns per-rep-per-day
 *  { perRepDaily: { dateIso: { agent: {totalCalls, transferred, transferPct} } },
 *  agents: { agent: {totalCalls, transferred, transferPct, daysActive} } }.
 *  Reads via getDisplayValues() (Date is M/D/YYYY, Transfer % is a string —
 *  the CDR spreadsheet-tz gotcha, INV-64), parses the date with the shared
 *  cdrRowDateIso_, canonicalizes names through the alias map, and filters to
 *  rosterNames when supplied. A future data-source swap touches only this. */
/** Pure core of the Transfer-tab header check (Node-pinned). Same matching
 *  rule as validateCdrColumns_: case-insensitive substring at the expected
 *  1-indexed position. Returns an array of mismatch strings (empty = OK). */
function csrTransferHeaderMismatches_(headers) {
  const mismatches = [];
  Object.keys(CSR_TRANSFER_EXPECTED_HEADERS).forEach(function (colStr) {
    const col = Number(colStr);
    const expected = CSR_TRANSFER_EXPECTED_HEADERS[col].toLowerCase();
    const actual = String((headers && headers[col - 1]) || '').toLowerCase().trim();
    if (actual.indexOf(expected) === -1) {
      mismatches.push('col ' + col + ': expected "' + CSR_TRANSFER_EXPECTED_HEADERS[col] + '", got "' + ((headers && headers[col - 1]) || '') + '"');
    }
  });
  return mismatches;
}
function validateCsrTransferColumns_(sheet) {
  if (_csrTransferValidated) return _csrTransferWarning;
  _csrTransferValidated = true;
  try {
    const headers = sheet.getRange(1, 1, 1, CSR_TRANSFER_NUM_COLS).getValues()[0];
    const mismatches = csrTransferHeaderMismatches_(headers);
    if (mismatches.length > 0) {
      _csrTransferWarning = mismatches.join('; ');
      Logger.log('CSR Transfer column validation WARNING: ' + _csrTransferWarning);
    }
  } catch (e) {
    Logger.log('CSR Transfer column validation skipped: ' + e.message);
  }
  return _csrTransferWarning;
}
/** Reads the H:R header row into `[{col, queue}]`, skipping blanks. Pure given
 *  the header array so it unit-tests without a sheet. Reading by NAME is what
 *  makes a reorder inside the block self-correcting. */
function csrTransferQueueColumns_(headers) {
  const out = [];
  if (!headers) return out;
  for (let c = CSRT_QUEUE_COL_FIRST; c <= CSRT_QUEUE_COL_LAST; c++) {
    const name = String(headers[c] == null ? '' : headers[c]).trim();
    if (name) out.push({ col: c, queue: name });
  }
  return out;
}
/** Phase 1 — `opts.withQueues` adds per-queue transfer counts. DEFAULT OFF, so
 *  the three existing 3-arg callers (getDashboardMetrics ×2, getMyMetrics's
 *  trend) are byte-identical and their cached payloads keep their shape (no
 *  INV-85 bump needed). */
function getCsrTransferPerRepDaily_(from, to, rosterNames, opts) {
  const withQueues = !!(opts && opts.withQueues);
  // F25 (cycle 26): `aggregatesOnly` returns (and caches) the per-agent totals
  // WITHOUT the per-day map. The Dashboard reads only `.agents`, and its
  // year-to-date window's per-day map — every rep, every workday — was far
  // over CacheService's 100 KB value cap: the put threw into a bare catch, so
  // that window was never cached and the hourly read-ahead reported ok having
  // kept nothing. A caller that asks for the totals gets no `perRepDaily` key
  // at all — never an empty one that could read as "no transfers".
  const aggregatesOnly = !!(opts && opts.aggregatesOnly);
  // M10 (cycle 22): RESULT-CACHED like the DQE reader it sits beside (the same
  // key family, TTL and fixture bypass — F-31), because a cold Dashboard load
  // called it up to four times and each call read the whole tab.
  const useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
  // PF1: keyed by the data's stamp and kept until the data changes.
  const spec = cdrWindowCacheSpec_('csrt', useCache ? cdrDataStamp_() : '', cdrRosterHash_(rosterNames), from, to, (withQueues ? 'q' : '-') + (aggregatesOnly ? 'a' : ''));
  if (useCache) {
    try { const hit = CacheService.getScriptCache().get(spec.key); if (hit) return JSON.parse(hit); } catch (_) {}
  }
  let out = csrTransferReadUncached_(from, to, rosterNames, withQueues);
  if (aggregatesOnly && out) out = { agents: out.agents, meta: out.meta };
  // Only a CLEAN read is cached — an error must not be served for five minutes (g129),
  // nor a round read without the aliases (F16).
  if (useCache && out && out.meta && !out.meta.error && !cdrNameMapDegraded_()) {
    cdrCachePutSized_(spec.key, JSON.stringify(out), spec.ttl, 'transfers ' + from + '..' + to);
  }
  return out;
}
/** F25 (cycle 26) — a CDR window that was READ but could NOT be kept, this
 *  execution: [{what, bytes}]. CacheService caps a value at 100 KB and an
 *  oversize put throws; each window reader skips it on purpose and says so
 *  here, so the read-ahead job can report what it did not manage to keep
 *  instead of "ok". */
var _cdrCacheOversize = [];
function cdrCacheOversizeNote_(what, bytes) {
  _cdrCacheOversize.push({ what: String(what), bytes: Number(bytes) || 0 });
  console.warn('CDR cache SKIPPED: ' + what + ' is ' + bytes + ' bytes, over the ' + CDR_CACHE_VALUE_MAX + '-byte headroom under the 100 KB cap');
}
/** F25 — put a CDR window payload, or skip it and say so (never a throw into
 *  a bare catch). Returns whether it was kept. */
function cdrCachePutSized_(key, payload, ttl, what) {
  if (String(payload).length > CDR_CACHE_VALUE_MAX) { cdrCacheOversizeNote_(what, String(payload).length); return false; }
  try { CacheService.getScriptCache().put(key, payload, ttl); return true; }
  catch (e) { console.warn('CDR cache put failed for ' + what + ': ' + ((e && e.message) || e)); return false; }
}
function csrTransferReadUncached_(from, to, rosterNames, withQueues) {
  const ss = getCdrSS_();
  const sheet = ss.getSheetByName(CSR_TRANSFER_TAB);
  // F25: the tab is OPTIONAL (no tab = no Transfer KPI) — `missingTab` tells
  // that apart from a read that failed, for a caller that must not call it one.
  if (!sheet) return { perRepDaily: {}, agents: {}, meta: { error: 'CSR Transfer Historical Data sheet not found', missingTab: true } };
  const colWarning = validateCsrTransferColumns_(sheet);   // L-2: advisory, never blocks
  const tz = ss.getSpreadsheetTimeZone();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { perRepDaily: {}, agents: {}, meta: { columnWarning: colWarning } };
  // M10 (cycle 22): span-bounded by the Date column (the H3 rule, g125) —
  // the per-row date filter below still decides which rows COUNT.
  const span = cdrDqeWindowSpan_(sheet, lastRow, from, to, tz, CSRT.DATE + 1);
  // PF1: without the per-queue block, only the columns through TRANSFERRED are
  // read (the indices below are unchanged — the read still starts at column 1).
  const trWidth = withQueues ? CSR_TRANSFER_NUM_COLS : CSRT.TRANSFERRED + 1;
  const displays = span ? sheet.getRange(span.startRow, 1, span.numRows, trWidth).getDisplayValues() : [];
  // Header row is a separate 1-row read — the data range starts at row 2.
  const queueCols = withQueues
    ? csrTransferQueueColumns_(sheet.getRange(1, 1, 1, CSR_TRANSFER_NUM_COLS).getDisplayValues()[0])
    : [];
  const aliasMap = getCdrNameMap_();
  const useRoster = rosterNames && rosterNames.length > 0;
  const nameSet = {};
  if (useRoster) for (let n = 0; n < rosterNames.length; n++) nameSet[rosterNames[n]] = true;
  const perRepDaily = {};
  const agents = {};
  for (let i = 0; i < displays.length; i++) {
    const rawName = String(displays[i][CSRT.NAME] || '').trim();
    if (!rawName) continue;
    const name = (aliasMap[rawName] && useRoster && nameSet[aliasMap[rawName]]) ? aliasMap[rawName] : rawName;
    if (useRoster && !nameSet[name]) continue;
    const dateIso = cdrRowDateIso_(displays[i][CSRT.DATE], tz);
    if (!dateIso || dateIso < from || dateIso > to) continue;
    const totalCalls = Number(String(displays[i][CSRT.TOTAL_CALLS] || '').replace(/,/g, '')) || 0;
    const transferred = Number(String(displays[i][CSRT.TRANSFERRED] || '').replace(/,/g, '')) || 0;
    let pct = metricsParsePercent_(displays[i][CSRT.TRANSFER_PCT]);
    if (pct == null) pct = totalCalls > 0 ? Math.round((transferred / totalCalls) * 1000) / 10 : null;
    if (!perRepDaily[dateIso]) perRepDaily[dateIso] = {};
    // Cycle-9 L-14: ACCUMULATE like the aggregate below (and the DQE
    // sibling's `prd.rung +=`) instead of overwriting — two rows collapsing
    // to one canonical (rep, date) (an alias row + a raw row, a duplicate
    // import) made the per-day series keep only the LAST row while the range
    // aggregate double-counted: the two shapes silently disagreed. The
    // single-row path keeps the sheet's stored pct byte-identical (the
    // fixture pins 29.79); only a genuine collision recomputes from the
    // accumulated counts (stored pcts can't be averaged).
    const prdT = perRepDaily[dateIso][name];
    if (!prdT) {
      perRepDaily[dateIso][name] = { totalCalls: totalCalls, transferred: transferred, transferPct: pct };
    } else {
      prdT.totalCalls += totalCalls;
      prdT.transferred += transferred;
      if (prdT.totalCalls > 0) prdT.transferPct = Math.round((prdT.transferred / prdT.totalCalls) * 1000) / 10;
    }
    if (!agents[name]) agents[name] = { agent: name, totalCalls: 0, transferred: 0, daysActive: 0, _days: {} };
    const a = agents[name];
    a.totalCalls += totalCalls; a.transferred += transferred;
    if (!a._days[dateIso]) { a._days[dateIso] = true; a.daysActive++; }
    // Phase 1 — per-queue counts, ACCUMULATED on collision exactly like the
    // two totals above (the cycle-9 L-14 rule: an alias row + a raw row
    // collapsing to one canonical (rep, date) must not make the per-day shape
    // and the range aggregate disagree).
    if (withQueues && queueCols.length) {
      const prd = perRepDaily[dateIso][name];
      if (!prd.queues) prd.queues = {};
      if (!a.queues) a.queues = {};
      for (let q = 0; q < queueCols.length; q++) {
        const qn = queueCols[q].queue;
        const cell = String(displays[i][queueCols[q].col] || '').replace(/,/g, '').trim();
        if (cell === '') continue;
        const n = Number(cell);
        if (!isFinite(n) || n === 0) continue;
        prd.queues[qn] = (prd.queues[qn] || 0) + n;
        a.queues[qn] = (a.queues[qn] || 0) + n;
      }
    }
  }
  Object.keys(agents).forEach(function (k) {
    const a = agents[k];
    a.transferPct = a.totalCalls > 0 ? Math.round((a.transferred / a.totalCalls) * 1000) / 10 : null;
    delete a._days;
    // TRANSPARENCY (the operator's actual ask): the per-queue counts are a
    // COMPONENT of `transferred`, not a partition of it — the sheet may route
    // transfers somewhere that has no A_Q_ column. Reporting the attributed
    // subtotal alongside the total lets the UI say "N of M attributed" rather
    // than implying the breakdown is complete. NEVER derive `transferred` by
    // summing queues.
    if (withQueues) {
      a.queues = a.queues || {};
      let qt = 0;
      Object.keys(a.queues).forEach(function (q) { qt += a.queues[q]; });
      a.queueTotal = qt;
      a.queueUnattributed = Math.max(0, a.transferred - qt);
    }
  });
  const meta = { columnWarning: colWarning };
  if (withQueues) {
    meta.queueColumns = queueCols.map(function (q) { return q.queue; });
    // An empty block is worth surfacing: it means the H:R headers are blank,
    // which reads identically to "no transfers" unless we say so.
    if (!queueCols.length) meta.queueWarning = 'No per-queue headers found in columns H:R of ' + CSR_TRANSFER_TAB + '.';
  }
  return { perRepDaily: perRepDaily, agents: agents, meta: meta };
}
/** Phase 4 — resolved queue→department map. Script Property `CDR_QUEUE_GROUPS`
 *  first, else the CONFIG seed. SANITIZE-ON-READ (the getStateTaxRates_ / L-12
 *  rule): a hand-edited property holding anything but {string: [string]}
 *  degrades to the CONFIG fallback rather than being returned as-is, and a
 *  queue listed under two groups is kept only in the FIRST — the grouping is a
 *  partition, and silently double-counting a queue is exactly the class INV-180
 *  exists to prevent. */
function getCdrQueueGroups_() {
  var fallback = CONFIG.CDR_QUEUE_GROUPS || {};
  var raw = null;
  try { raw = PropertiesService.getScriptProperties().getProperty('CDR_QUEUE_GROUPS'); } catch (e) { raw = null; }
  var src = fallback;
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) src = parsed;
    } catch (e) { /* corrupt blob → CONFIG fallback */ }
  }
  var out = {}, claimed = {};
  Object.keys(src).forEach(function (g) {
    var name = String(g || '').trim();
    if (!name || !Array.isArray(src[g])) return;
    var members = [];
    src[g].forEach(function (q) {
      var qn = String(q == null ? '' : q).trim();
      if (!qn || claimed[qn]) return;   // first group wins — never double-count
      claimed[qn] = true;
      members.push(qn);
    });
    if (members.length) out[name] = members;
  });
  return out;
}
/** Phase 4 — fold per-queue rows into department rows. PURE (given rows +
 *  groups) so it unit-tests without a sheet.
 *
 *  Sub-queues are DISJOINT from their parents (operator-confirmed 2026-07-31),
 *  so a group total is a plain SUM of its members. If 8x8 ever rolls sub-queue
 *  traffic up into the parent column, this MUST change — summing would then
 *  report a group at roughly 1.5x its real volume. The `reps` count is a UNION,
 *  not a sum: one rep working two queues in a group is one rep.
 *
 *  A queue in no group lands in a single trailing "Ungrouped" row rather than
 *  being dropped or exploded into pseudo-groups — an unmapped queue must stay
 *  visible and legible as unmapped. */
function groupQueueRows_(queueRows, groups) {
  var rows = queueRows || [];
  var map = groups || {};
  var owner = {};
  Object.keys(map).forEach(function (g) {
    map[g].forEach(function (q) { if (!(q in owner)) owner[q] = g; });
  });
  var acc = {}, order = [];
  rows.forEach(function (r) {
    var g = owner[r.queue] || CDR_QUEUE_UNGROUPED;
    if (!acc[g]) { acc[g] = { group: g, transferred: 0, reps: 0, queues: [] }; order.push(g); }
    acc[g].transferred += (r.transferred || 0);
    acc[g].reps = Math.max(acc[g].reps, r.reps || 0);   // see below
    acc[g].queues.push({ queue: r.queue, transferred: r.transferred || 0, reps: r.reps || 0 });
  });
  // `reps` per queue is a COUNT, not a roster, so a true union is not
  // recoverable here — max() is the tightest correct LOWER bound (the group has
  // at least as many reps as its busiest queue). Labelled as such in the UI so
  // it is never read as a total.
  return order.map(function (g) {
    var e = acc[g];
    e.queues.sort(function (a, b) { return b.transferred - a.transferred; });
    return e;
  }).sort(function (a, b) {
    // Ungrouped always sorts last, whatever its volume — it is a gap to close,
    // not a department to compare against.
    if (a.group === CDR_QUEUE_UNGROUPED) return 1;
    if (b.group === CDR_QUEUE_UNGROUPED) return -1;
    return b.transferred - a.transferred;
  });
}
/** PHASE 0 (sub-queue work) — READ-ONLY queue inventory over the CDR feed.
 *
 *  The app has always had queue data and has always thrown it away: DQE rows
 *  whose Agent cell is `A_Q_*` (or 'Backup CSR') are dropped by
 *  isCdrQueueSentinel_, `CDR.QUEUE_EXT` (col 4) is declared but read NOWHERE,
 *  and the CSR Transfer tab's per-queue H:R block is fetched into memory on
 *  every read and ignored. Before building any per-queue UI we need FACTS
 *  about the operator's actual sheet, because the whole design rests on one
 *  assumption this repo cannot verify: that DQE carries one row per
 *  (agent, queue, date) rather than one row per (agent, date). If it is the
 *  latter, per-queue REP attribution does not exist in the data at all and the
 *  feature has to change shape.
 *
 *  Cost: ONE narrow read of DQE (3 columns, not the sibling's 34) plus a
 *  bounded tail of the Transfer tab. It is deliberately NOT folded into
 *  getCdrAgentMetrics_'s meta — that result is cached and consumed by every
 *  Metrics call, so widening it would tax the hot path and force an INV-85
 *  cache bump for a diagnostic. Gated OFF by default for the same reason: the
 *  10-minute-per-manager health BADGE and the daily digest call
 *  computeAutomationHealth_ directly and must not pay for this.
 *
 *  PHI-free by construction: queue identifiers, agent-name counts, and row
 *  tallies only — never call content.
 */
function cdrQueueInventory_(from, to) {
  const out = {
    ok: false, from: from, to: to,
    queues: [], sentinels: [], transferCols: [],
    rowsScanned: 0, rowsInWindow: 0,
    agentDateRows: { max: 0, multiCount: 0, sampleMulti: [] },
    truncated: false, error: null,
  };
  try {
    const ss = getCdrSS_();
    const sheet = ss.getSheetByName('DQE Historical Data');
    if (!sheet) { out.error = 'DQE Historical Data sheet not found'; return out; }
    const tz = ss.getSpreadsheetTimeZone();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) { out.ok = true; return out; }

    // F-33 (cycle 20): SPAN-bound, not tail-bound — the H3 posture the two
    // sibling DQE readers already use. The tail scan read the last
    // CDR_QUEUE_SCAN_MAX rows whatever the window asked for, and set
    // `truncated` from the SHEET's length rather than the window's: on a tab
    // longer than the cap the diagnostic said "possibly incomplete" on every
    // single run, for ever, including the runs that had read every row in the
    // window. A caution that is always on is a caution nobody reads (g02).
    // Now the date column decides the rows, and `truncated` means what it
    // says: the WINDOW itself was wider than the cap and the newest `cap` rows
    // of it are what this describes (INV-169).
    const cap = CDR_QUEUE_SCAN_MAX;
    const span = cdrDqeWindowSpan_(sheet, lastRow, from, to, tz);
    if (!span) { out.ok = true; return out; }   // no row in the window
    let startRow = span.startRow, nRows = span.numRows;
    if (nRows > cap) { startRow = span.startRow + (nRows - cap); nRows = cap; out.truncated = true; }
    // Columns 2..4 = DATE, AGENT, QUEUE_EXT. Reading 3 columns instead of 34.
    // Offsets are DERIVED from the enum rather than written as 0/1/2, so the
    // read follows a column move instead of silently reading its neighbour.
    const qFirst = CDR.DATE;
    const qWidth = (CDR.QUEUE_EXT - CDR.DATE) + 1;
    const oDate = CDR.DATE - qFirst, oAgent = CDR.AGENT - qFirst, oQueue = CDR.QUEUE_EXT - qFirst;
    const vals = sheet.getRange(startRow, qFirst, nRows, qWidth).getValues();
    out.rowsScanned = nRows;

    const queues = {};      // queue ext -> {rows, agents:{}}
    const sentinels = {};   // A_Q_* / Backup CSR -> rows
    const agentDate = {};   // "agent|date" -> row count
    for (let i = 0; i < vals.length; i++) {
      const agent = String(vals[i][oAgent] || '').trim();
      if (!agent) continue;
      const dateIso = cdrRowDateIso_(vals[i][oDate], tz);
      if (!dateIso || dateIso < from || dateIso > to) continue;
      out.rowsInWindow++;
      const queueRaw = String(vals[i][oQueue] == null ? '' : vals[i][oQueue]).trim();
      if (isCdrQueueSentinel_(agent)) {
        sentinels[agent] = (sentinels[agent] || 0) + 1;
        continue;   // queue-AGGREGATE row: not a rep row, never an agent/date key
      }
      // The gate question. If DQE is one row per (agent, date), every count
      // here is 1 and per-queue rep attribution is not in the data.
      const key = agent + '|' + dateIso;
      agentDate[key] = (agentDate[key] || 0) + 1;
      const qk = queueRaw || '(blank)';
      if (!queues[qk]) queues[qk] = { queue: qk, rows: 0, agents: {} };
      queues[qk].rows++;
      queues[qk].agents[agent] = true;
    }

    Object.keys(agentDate).forEach(function (k) {
      const n = agentDate[k];
      if (n > out.agentDateRows.max) out.agentDateRows.max = n;
      if (n > 1) {
        out.agentDateRows.multiCount++;
        if (out.agentDateRows.sampleMulti.length < 3) {
          out.agentDateRows.sampleMulti.push({ key: k, rows: n });
        }
      }
    });
    out.queues = Object.keys(queues).map(function (k) {
      return { queue: k, rows: queues[k].rows, agents: Object.keys(queues[k].agents).length };
    }).sort(function (a, b) { return b.rows - a.rows; }).slice(0, CDR_QUEUE_LIST_CAP);
    out.sentinels = Object.keys(sentinels).map(function (k) {
      return { name: k, rows: sentinels[k] };
    }).sort(function (a, b) { return b.rows - a.rows; }).slice(0, CDR_QUEUE_LIST_CAP);

    // The Transfer tab's per-queue block (H:R). Header text tells us what the
    // queues are CALLED there; the populated count tells us whether the
    // columns actually carry data or are a reserved-but-empty block.
    try {
      const trSheet = ss.getSheetByName(CSR_TRANSFER_TAB);
      if (trSheet) {
        const trLast = trSheet.getLastRow();
        const headers = trSheet.getRange(1, 1, 1, CSR_TRANSFER_NUM_COLS).getDisplayValues()[0];
        if (trLast >= 2) {
          const trCap = Math.min(trLast - 1, CDR_QUEUE_SCAN_MAX);
          const trStart = trLast - trCap + 1;
          const trVals = trSheet.getRange(trStart, 1, trCap, CSR_TRANSFER_NUM_COLS).getDisplayValues();
          // Columns H..R are 0-indexed 7..17 — everything between the counts
          // CSRT reads and the trailing Comments column.
          // C17 batch-3: derived from the CSRT constants — this scan
          // re-hardcoded 7..17 thirty lines below a comment calling bare
          // positional offsets the F1 class (INV-184); a block move updated
          // via the constants would have silently split the two halves of
          // the same Automation Health card.
          for (let c = CSRT_QUEUE_COL_FIRST; c <= CSRT_QUEUE_COL_LAST; c++) {
            let populated = 0;
            for (let r = 0; r < trVals.length; r++) {
              const cell = String(trVals[r][c] == null ? '' : trVals[r][c]).trim();
              if (cell !== '' && cell !== '0') populated++;
            }
            out.transferCols.push({
              col: c + 1, header: String(headers[c] || '').trim(), populated: populated, scanned: trVals.length,
            });
          }
        }
      }
    } catch (trErr) {
      out.transferError = trErr.message;   // best-effort — the DQE half still reports
    }

    // PHASE 1 consumer. The occupancy counts above answer "do these columns
    // carry data at all" over a long tail; this answers "how many transfers
    // landed in each queue IN THE WINDOW, and how many reps contributed" —
    // and it does so through the REAL reader, so the production code path is
    // exercised on live data rather than only by fixtures. Costs one extra
    // read of the Transfer tab on an admin panel that already does a
    // 34-column span-bounded DQE read; best-effort like everything else here.
    try {
      const tr = getCsrTransferPerRepDaily_(from, to, null, { withQueues: true });
      const totals = {}, reps = {};
      const ag = tr.agents || {};
      Object.keys(ag).forEach(function (nm) {
        const qs = ag[nm].queues || {};
        Object.keys(qs).forEach(function (q) {
          totals[q] = (totals[q] || 0) + qs[q];
          if (!reps[q]) reps[q] = {};
          reps[q][nm] = true;
        });
      });
      out.transferQueueTotals = Object.keys(totals).map(function (q) {
        return { queue: q, transferred: totals[q], reps: Object.keys(reps[q]).length };
      }).sort(function (a, b) { return b.transferred - a.transferred; }).slice(0, CDR_QUEUE_LIST_CAP);
      out.transferQueueMeta = {
        columns: (tr.meta && tr.meta.queueColumns) || [],
        warning: (tr.meta && tr.meta.queueWarning) || null,
      };
    } catch (qErr) {
      out.transferQueueError = qErr.message;
    }

    out.ok = true;
    return out;
  } catch (e) {
    out.error = e.message;
    return out;
  }
}

// ── Metrics public endpoints ──────────────────────────────────────────
/** Pure (Node-pinned) — resolve a period key to {from,to,label} given today's
 *  ISO date (yyyy-MM-dd, in the caller's tz). String/UTC math only.
 *
 *  M2 (cycle 22): 'yesterday' is the previous WORKDAY (prevWorkdayIso_ — skips
 *  weekends and company holidays), not the calendar day. The CDR has no rows
 *  for a Sunday or a holiday, so the calendar form was an empty card every
 *  Monday and every morning after a holiday. The label names the date when it
 *  is not literally yesterday, so "Yesterday" never sits over Friday's calls.
 *  `holidays` is an {iso:true} map (Node pins pass one); omitted, the company
 *  calendar is consulted by prevWorkdayIso_.
 *
 *  M8 (cycle 22): MTD/YTD carry `dataThrough` — the last day the CDR can hold
 *  (calendar yesterday; CDR data is never populated same-day), or null when
 *  the period has no complete day yet. The run-rate projection divides by the
 *  days that HAVE data, not by a today that never does. */
function dashboardPeriodRange_(periodKey, todayIso, holidays) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(todayIso || ''))) return null;
  var y = todayIso.slice(0, 4), m = todayIso.slice(5, 7);
  var fmt = function (x) { return x.getUTCFullYear() + '-' + String(x.getUTCMonth() + 1).padStart(2, '0') + '-' + String(x.getUTCDate()).padStart(2, '0'); };
  var yi = new Date(Date.parse(todayIso + 'T00:00:00Z') - 86400000);
  var calYesterday = fmt(yi);
  if (periodKey === 'yesterday') {
    var iso = prevWorkdayIso_(todayIso, holidays);
    if (!iso) return null;
    var wd = new Date(iso + 'T12:00:00Z');
    var label = (iso === calYesterday) ? 'Yesterday'
      : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][wd.getUTCDay()] + ' ' + DASH_MONTH_ABBR[wd.getUTCMonth()] + ' ' + wd.getUTCDate();
    return { from: iso, to: iso, label: label };
  }
  var through = function (from) { return calYesterday >= from ? calYesterday : null; };
  if (periodKey === 'mtd') { var mf = y + '-' + m + '-01'; return { from: mf, to: todayIso, label: 'Month to date', dataThrough: through(mf) }; }
  if (periodKey === 'ytd') { var yf = y + '-01-01'; return { from: yf, to: todayIso, label: 'Year to date', dataThrough: through(yf) }; }
  return null;
}
/** PURE (MET-5, cycle 23; Node-pinned) — has the daily CDR import NOT yet
 *  landed for a period-to-date window? True when the window should hold the
 *  previous workday (it starts on or before it, and has a complete day) but
 *  its newest data day is earlier. 'yesterday' and a window with no complete
 *  day are never pending here (M2 already declines to cache an empty one). */
function dashboardImportPending_(range, latestDate, prevWorkday) {
  if (!range || !range.dataThrough || !prevWorkday) return false;
  if (prevWorkday < range.from) return false;
  return !latestDate || latestDate < prevWorkday;
}
/** PURE (MET-5 follow-up, cycle 23 Batch 11; Node-pinned) — where a
 *  period-to-date window's DATA actually ends. M8 lag-aligns on the assumption
 *  that the previous workday is in; before the daily import it is not, so the
 *  window holds a day fewer than the prior window it is compared with (every
 *  volume delta read ~1/d low) and the run-rate divided by a day with no data.
 *  While the import is pending the window ends on its NEWEST DATA DAY: that is
 *  the projection's denominator, and the prior window is anchored the day after
 *  it, so dashboardPrevRange_ takes the same days of last month. No data day in
 *  the window yet means no denominator and no comparison.
 *  Returns { importPending, dataThrough, prevAnchor } — prevAnchor is the
 *  "today" dashboardPrevRange_ is called with (null = no comparison). */
function dashboardAlignToData_(range, latestDate, prevWorkday, todayIso) {
  var through = (range && range.dataThrough) || null;
  if (!dashboardImportPending_(range, latestDate, prevWorkday)) {
    return { importPending: false, dataThrough: through, prevAnchor: todayIso };
  }
  if (!latestDate || latestDate < range.from) return { importPending: true, dataThrough: null, prevAnchor: null };
  var d = new Date(Date.parse(latestDate + 'T00:00:00Z') + 86400000);
  var next = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  return { importPending: true, dataThrough: latestDate, prevAnchor: next };
}
/** PURE (F12, cycle 25; Node-pinned) — the workdays (Mon–Fri, not a company
 *  holiday in `holidays`, an {iso:true} map) in [fromIso, toIso], inclusive.
 *  0 for a bad or empty range. The CDR holds no weekend or holiday rows, so a
 *  workday is the unit a period's call volume accrues in. */
function dashWorkdayCount_(fromIso, toIso, holidays) {
  var re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(String(fromIso || '')) || !re.test(String(toIso || '')) || toIso < fromIso) return 0;
  var fmt = function (x) { return x.getUTCFullYear() + '-' + String(x.getUTCMonth() + 1).padStart(2, '0') + '-' + String(x.getUTCDate()).padStart(2, '0'); };
  var d = new Date(fromIso + 'T12:00:00Z'), end = Date.parse(toIso + 'T12:00:00Z'), n = 0;
  for (var steps = 0; d.getTime() <= end && steps < 400; steps++) {
    var dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && !(holidays && holidays[fmt(d)])) n++;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return n;
}
/** Pure (Node-pinned) — the LIKE-FOR-LIKE prior window for a period, used for
 *  the MTD deltas (operator 2026-08-12: "show the delta from last month").
 *
 *  MTD compares against the PRIOR MONTH'S SAME NUMBER OF WORKDAYS OF DATA, not
 *  the whole prior month. That choice is load-bearing for the VOLUME metrics: on
 *  the 12th, 12 days of answered calls against a full 31-day month is not a
 *  delta, it is an arithmetic artifact that would read as a collapse every
 *  month and recover on the 31st.
 *
 *  F12 (cycle 25): WORKDAYS, not calendar days. Calls accrue on workdays only,
 *  and a month's first days differ in how many of them are weekends or a
 *  holiday — "Oct 1–2" (Wed–Thu, two workdays) against "Sep 1–2" (Labor Day and
 *  a Tuesday, one) read +100% with nothing changed, and the first week of every
 *  month swung −50% to +200%. The current window's data days are counted as
 *  workdays (W), and the prior window runs from the 1st to the prior month's
 *  W-th workday. A prior month with fewer than W workdays is CLAMPED to its
 *  end — the comparison gets SHORTER, never longer (under-reporting is the
 *  safe direction for a figure a rep is judged by). `holidays` is the company
 *  calendar ({iso:true}); omitted, it is read through companyHolidayMap_
 *  (typeof-guarded so the Node pin stays pure — weekends only there).
 *  Returns null for periods we do not compare (yesterday / ytd — deliberately
 *  out of scope) and for a window with no workday of data yet. */
function dashboardPrevRange_(periodKey, todayIso, holidays) {
  if (periodKey !== 'mtd' || !/^\d{4}-\d{2}-\d{2}$/.test(String(todayIso || ''))) return null;
  var y = +todayIso.slice(0, 4), m = +todayIso.slice(5, 7), d = +todayIso.slice(8, 10);
  var py = (m === 1) ? y - 1 : y, pm = (m === 1) ? 12 : m - 1;
  var pLen = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var prevFrom = py + '-' + pad(pm) + '-01';
  // M8 (cycle 22): LAG-ALIGNED. The current window runs to today but the CDR
  // holds nothing for today, so its data is days 1..d-1. On the 1st there is no
  // complete day, so there is no comparison.
  var have = d - 1;
  if (have < 1) return null;
  var hol = holidays;
  if (!hol) {
    try { hol = (typeof companyHolidayMap_ === 'function') ? companyHolidayMap_(prevFrom, todayIso) : {}; }
    catch (e) { hol = {}; }
  }
  var w = dashWorkdayCount_(todayIso.slice(0, 8) + '01', todayIso.slice(0, 8) + pad(have), hol);
  if (w < 1) return null;   // the month's data days so far are a weekend or holidays: nothing to compare yet
  var pd = 0, seen = 0;
  for (var day = 1; day <= pLen; day++) {
    if (dashWorkdayCount_(py + '-' + pad(pm) + '-' + pad(day), py + '-' + pad(pm) + '-' + pad(day), hol)) seen++;
    if (seen === w) { pd = day; break; }
  }
  var clamped = !pd;
  if (clamped) pd = pLen;
  return {
    from: prevFrom,
    to: py + '-' + pad(pm) + '-' + pad(pd),
    label: DASH_MONTH_ABBR[pm - 1] + (pd === 1 ? ' 1' : ' 1–' + pd),
    clamped: clamped,
    workdays: w,
  };
}
/** Pure (Node-pinned) — team CDR aggregate from getCdrAgentMetrics_'s .agents
 *  map. Cohort = agents with totalRung > 0; team is null below minCohort
 *  (INV-124 — a small team can't be back-solved to an individual). ATT is
 *  answered-weighted across agents. */
function dashboardTeamAggregate_(agentsMap, minCohort, excludes) {
  var rung = 0, answered = 0, missed = 0, attWeighted = 0, attDenom = 0, cohort = 0;
  // H2: the dashboard's INV-26 exclusions (a manager on the roster who takes
  // a token number of calls) leave the BENCHMARK, exactly as they leave the
  // dashboard's team average; dept TOTALS (getTeamMetrics.teamTotals) keep
  // everyone, matching its R18 ruling.
  var ex = cdrExcludeSet_(excludes);
  Object.keys(agentsMap || {}).forEach(function (k) {
    var a = agentsMap[k];
    if (!a || !(a.totalRung > 0) || ex[k]) return;
    cohort++;
    rung += a.totalRung; answered += a.totalAnswered || 0; missed += a.totalMissed || 0;
    if (a.attSeconds > 0 && a.totalAnswered > 0) { attWeighted += a.attSeconds * a.totalAnswered; attDenom += a.totalAnswered; }
  });
  if (cohort < minCohort) return { cohort: cohort, team: null };
  return {
    cohort: cohort,
    team: {
      rung: rung, answered: answered, missed: missed,
      pctAnswered: cdrAnswerPct_(answered, missed),   // H2
      attSeconds: attDenom > 0 ? Math.round(attWeighted / attDenom) : 0,
    },
  };
}
/** Pure (Node-pinned) — team transfer aggregate from getCsrTransferPerRepDaily_'s
 *  .agents map. Cohort = agents with totalCalls > 0; null below minCohort. */
function dashboardTeamTransfer_(transferAgentsMap, minCohort) {
  var calls = 0, transferred = 0, cohort = 0;
  Object.keys(transferAgentsMap || {}).forEach(function (k) {
    var a = transferAgentsMap[k];
    if (!a || !(a.totalCalls > 0)) return;
    cohort++; calls += a.totalCalls; transferred += a.transferred || 0;
  });
  if (cohort < minCohort) return { cohort: cohort, transfer: null };
  return { cohort: cohort, transfer: { totalCalls: calls, transferred: transferred, transferPct: calls > 0 ? Math.round((transferred / calls) * 1000) / 10 : null } };
}
/** PURE (Node-pinned; PF1) — the CDR cohort: every roster row with a name and
 *  an email, in roster order. F4 (cycle 12): skip rows with no email — the skip
 *  every sibling roster walk applies (getManagerDashboard, getTeammateStatus,
 *  getEmployeesList, computeMissedClockOuts_, getCoveragePlan). These names are
 *  the cohort for INV-124's N=3 anonymization guard AND the team benchmark, so
 *  an offboarded/placeholder row (name kept, email cleared) whose name still
 *  appears in DQE history both inflated the cohort and contaminated the average
 *  reps compare themselves to. getDashboardMetrics, getMyMetrics and the warm
 *  job each walked this list by hand; one list means one roster hash, so a
 *  window the warm job reads is the window the cards ask for. */
function cdrCohortNames_(roster) {
  var out = [];
  for (var r = 1; r < (roster || []).length; r++) {
    var nm = String(roster[r][EMP.NAME] || '').trim();
    if (!nm) continue;
    if (!empRosterEmail_(roster[r])) continue;   // F3: one predicate
    out.push(nm);
  }
  return out;
}
/** Dashboard carousels — period-aggregated own + cohort-guarded team CDR.
 *  Rep-callable (own is the caller's; team is anonymized per INV-124).
 *  periodKey ∈ DASHBOARD_PERIOD_KEYS. Result-cached per (emp, period) for
 *  CDR_CACHE_TTL, bypassed under the CDR test override (the getMyMetrics
 *  discipline). Returns own:null / team:null when there's no data / cohort < 3. */
function getDashboardMetrics(periodKey) {
  var t0 = Date.now();   // PF1: the time to the execution log
  try {
    var emp = getEmployeeInfo_();
    if (!emp) return { error: 'Account not registered.' };
    periodKey = String(periodKey || '');
    if (DASHBOARD_PERIOD_KEYS.indexOf(periodKey) < 0) return { error: 'Unknown period.' };

    var useCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
    var cache = CacheService.getScriptCache();
    // v2 (operator 2026-08-06): the team field's semantics changed (cohort
    // guard dropped for this card — see MIN_COHORT below), so stale v1
    // entries must not serve the old hidden-team payload for the TTL.
    // v3 (operator 2026-08-12): the payload gained prev/thresholds, so a stale
    // v2 entry would serve delta-less cards for the TTL after the deploy.
    // v4 (operator 2026-08-18, load-time sweep): the key now carries the
    // rep-local DAY and the TTL rose 300s → DASHBOARD_CACHE_TTL (21600s —
    // the CacheService max, operator-approved same day). The
    // underlying CDR data changes at most once a day (yesterday-and-earlier
    // aggregates), so the 5-min TTL re-paid the whole-roster MTD/YTD scans
    // ~12×/hour per rep for identical answers; the day in the key makes a new
    // rep-local day a natural miss, so a payload can never straddle midnight.
    // Bounded-staleness trade (INV-43 posture): a load BEFORE the daily CDR
    // import can pin the pre-import aggregate for up to the TTL (the Metrics
    // tabs keep their 5-min caches); after the import lands, the data does
    // not change again that day — the operator's stated acceptance.
    var todayIso = Utilities.formatDate(new Date(), empTz_(emp), 'yyyy-MM-dd');
    // v5 (H2, 2026-09-17): pctAnswered = answered/(answered+missed); the
    // standard (alertThreshold/alertBand/standardSource) rides the payload
    // from the published Dashboard Standards tab; the benchmark applies the
    // dashboard's team-avg excludes.
    // v6 (cycle 22 M2/M8): 'yesterday' is the previous workday, the MTD prior
    // window is lag-aligned, and the payload carries dataThrough.
    // v7 (cycle 23 Batch 11): a pre-import window ends on its newest data day
    // and the payload carries importPending — a v6 entry cached by the code
    // before MET-5 could still be a misaligned pre-import round.
    // v8 (cycle 25 F12): the MTD prior window counts WORKDAYS and the payload
    // carries the projection's workday basis — a v7 entry is a calendar-day one.
    // v9 (Batch PD, cycle 26): the payload carries the rep's partial days and
    // the comparison's scale, and the key carries a digest of the rep's own
    // marks — a mark added or changed today must not wait out the six hours.
    var pdAll = getCdrPartialDays_();
    var cacheKey = 'dash_metrics_v9:' + emp.id + ':' + periodKey + ':' + todayIso + ':' + cdrPartialKeyPart_(pdAll.marks[emp.name], cdrDigestHex_);
    if (useCache) {
      try { var hit = cache.get(cacheKey); if (hit) { var co = JSON.parse(hit); co.cached = true; console.log('getDashboardMetrics ' + periodKey + ': cached, ' + (Date.now() - t0) + ' ms'); return co; } } catch (_) {}
    }

    var range = dashboardPeriodRange_(periodKey, todayIso);
    var std = getCdrDashboardStandard_();   // H2 -- one read per execution (memo)
    var ship = cdrStandardShip_(std);
    if (!range) return { error: 'Unknown period.' };
    var from = range.from, to = range.to;

    var allNames = cdrCohortNames_(getEmployeeRosterRows_());   // PF1: the one cohort list (the warm job reads the same, so its key matches)

    // OPERATOR DECISION (2026-08-06): the Dashboard Team/Department card shows
    // the team aggregate whenever ANY rep reported — the N=3 hide is dropped
    // HERE ONLY. INV-124's per-day anonymized SERIES guard in getMyMetrics
    // (the peer-benchmark surface a small cohort can be back-solved from) is
    // UNCHANGED and must stay 3. team:null now means "no data at all".
    var MIN_COHORT = 1;
    // ONE shaper for the period and its comparison window, so the delta can
    // never be computed from a differently-shaped figure than the value it
    // sits under (the LEAVE_DEDUCTION_CLIENT lesson, inside one function).
    var shapeWindow = function (wFrom, wTo) {
      // ONE pair of reads per window (operator 2026-08-13 — "the cards take a
      // while to load initially"): the caller's own row is DERIVED from the
      // team maps rather than read again. The old shape issued a second
      // [emp.name]-filtered scan of each sheet per window — same rows, same
      // alias map, different roster filter — which doubled the cold-start
      // cost across the 3 periods (and the MTD prev window). emp.name is in
      // allNames by construction: the caller passed getEmployeeInfo_, so
      // their roster row has an email and survives the F3/F4 skip above.
      var dqRes = getCdrAgentMetrics_(wFrom, wTo, allNames);
      var dqMap = cdrAgentsOrThrow_(dqRes);   // M7: never cached as no calls
      var trMap = getCsrTransferPerRepDaily_(wFrom, wTo, allNames, { aggregatesOnly: true }).agents || {};   // F25: the totals only — a year of days does not fit the cache
      var dq = dqMap[emp.name] || null;
      var tr = trMap[emp.name] || null;
      var agg = dashboardTeamAggregate_(dqMap, MIN_COHORT, std.teamAvgExcludes);   // H2
      var trAgg = dashboardTeamTransfer_(trMap, MIN_COHORT);
      return {
        ownDq: dq,
        own: dq ? {
          rung: dq.totalRung, answered: dq.totalAnswered, missed: dq.totalMissed,
          pctAnswered: dq.pctAnswered, attSeconds: dq.attSeconds, attFormatted: dq.attFormatted,
          transferPct: tr ? tr.transferPct : null, calls: tr ? tr.totalCalls : null,
        } : null,
        team: agg.team ? {
          rung: agg.team.rung, answered: agg.team.answered, missed: agg.team.missed,
          pctAnswered: agg.team.pctAnswered, attSeconds: agg.team.attSeconds,
          transferPct: trAgg.transfer ? trAgg.transfer.transferPct : null,
        } : null,
        cohort: agg.cohort,
        latestDate: (dqRes && dqRes.meta && dqRes.meta.latestDate) || null,   // MET-5
        ownPartial: (dqRes && dqRes.partial && dqRes.partial[emp.name]) || null,   // Batch PD: the caller's own marked days, nobody else's
      };
    };
    var cur = shapeWindow(from, to);
    var ownDq = cur.ownDq;

    // Prior like-for-like window (MTD only) for the KPI deltas. BEST-EFFORT:
    // a failed comparison read drops the DELTAS, never the numbers — but it is
    // reported (prevUnavailable) rather than rendering as "no change", which is
    // the reassuring-silence failure INV-187 exists to stop.
    // MET-5 follow-up (Batch 11): before the daily import, both windows end on
    // the newest DATA day, so the comparison stays like-for-like.
    var align = dashboardAlignToData_(range, cur.latestDate, prevWorkdayIso_(todayIso), todayIso);
    // F12 (cycle 25): ONE company-calendar read covers the prior month, this
    // period and the period's end — the workday-aligned comparison and the
    // projection's workday basis both read it. Unreadable: weekends only (the
    // prevWorkdayIso_ posture).
    var periodEnd = periodKey === 'ytd' ? todayIso.slice(0, 4) + '-12-31'
      : (periodKey === 'mtd' ? todayIso.slice(0, 8) + String(new Date(Date.UTC(+todayIso.slice(0, 4), +todayIso.slice(5, 7), 0)).getUTCDate()).padStart(2, '0') : todayIso);
    var dashHol = {};
    try { dashHol = companyHolidayMap_(String(+todayIso.slice(0, 4) - 1) + '-12-01', periodEnd) || {}; } catch (e) { dashHol = {}; }
    var prevRange = align.prevAnchor ? dashboardPrevRange_(periodKey, align.prevAnchor, dashHol) : null, prev = null, prevUnavailable = false;
    // Batch PD: the workday basis and what the rep's partial days take out of
    // it. `workdays` stays the calendar's (the Team card reads it too); the
    // rep's own divisor rides `partial`, for their own card only.
    var isWorkday = function (iso) { return dashWorkdayCount_(iso, iso, dashHol) === 1; };
    var workdays = (align.dataThrough && (periodKey === 'mtd' || periodKey === 'ytd'))
      ? { elapsed: dashWorkdayCount_(from, align.dataThrough, dashHol), total: dashWorkdayCount_(from, periodEnd, dashHol) } : null;
    var pdView = workdays ? dashPartialView_(cur.ownPartial, from, align.dataThrough, isWorkday) : null;
    if (prevRange) {
      try {
        var pShaped = shapeWindow(prevRange.from, prevRange.to);
        prev = {
          from: prevRange.from, to: prevRange.to, label: prevRange.label,
          clamped: !!prevRange.clamped, own: pShaped.own, team: pShaped.team,
        };
        // The rep's counts are compared over the same share of credited days
        // (dashPartialScale_) — shipped only when it is not 1.
        if (workdays && pShaped.own) {
          var pdPrev = dashPartialView_(pShaped.ownPartial, prevRange.from, prevRange.to, isWorkday);
          var scale = dashPartialScale_(workdays.elapsed, pdView ? pdView.uncredited : 0,
            dashWorkdayCount_(prevRange.from, prevRange.to, dashHol), pdPrev ? pdPrev.uncredited : 0);
          if (scale !== 1) prev.ownScale = scale;
        }
      } catch (e) { prevUnavailable = true; }
    }

    // F5: a failed Sheet read must not read as "0 notes filed".
    var noteRes = cnCountNotesResult_(emp, from, to);
    var noteCount = noteRes.count;

    var result = {
      periodKey: periodKey, from: from, to: to, label: range.label,
      dataThrough: align.dataThrough,   // M8: the projection's denominator; MET-5 follow-up: the newest data day while the import is pending
      importPending: align.importPending,   // MET-5 follow-up: the card says the latest day is not in yet
      // F12 (cycle 25): the run-rate projects over WORKDAYS — the days with data
      // so far and the workdays in the whole period — never calendar days.
      workdays: workdays,
      // Batch PD: the rep's partial days in this period — the days and their
      // shares (never a reason; the tab's column D is not read), and the
      // credited days the "on pace" line divides by. Null with none.
      partial: pdView ? { uncredited: pdView.uncredited, credited: Math.round((workdays.elapsed - pdView.uncredited) * 100) / 100, days: pdView.days } : null,
      own: cur.own,
      team: cur.team,
      cohort: cur.cohort,
      noteCount: noteCount,
      noteCoverage: noteRes.unavailable
        ? null : cnNoteCoverage_(noteCount, ownDq ? ownDq.totalAnswered : 0, noteRes.filler),
      noteCountUnavailable: !!noteRes.unavailable,   // F5
      kpiMinCohort: MIN_COHORT,
      // Operator 2026-08-12: the KPI banding thresholds ride the payload so the
      // client never mirrors a number the operator can change (INV-186 shape).
      // (Transfer % is coloured by the KPI cut-offs, which ride getEmployeeState.)
      alertThreshold: ship.alertThreshold,   // H2: the published dashboard standard, null = none
      alertBand: ship.alertBand,
      standardSource: ship.standardSource,
      prev: prev,
      prevUnavailable: prevUnavailable,
    };
    // F5: never stamp a degraded round as fresh — a failed notes read would
    // otherwise be pinned for the full TTL (the L-3 / INV-129 rule). A failed
    // COMPARISON read is the same class: caching it would pin "no deltas" for
    // the TTL after the underlying blip cleared.
    // M2 (cycle 22): a window NOBODY reported in is not cached either. Before
    // the daily CDR import lands, the previous workday is empty for everyone;
    // cached, that empty card was pinned for the whole TTL after the import.
    // A genuinely empty window is cheap to re-read, so the cost is nil.
    // MET-5 (cycle 23): nor is a period-to-date window read BEFORE the daily
    // import. M8 lag-aligns the window on the assumption that the previous
    // workday is in; before the import it holds one day fewer, so the deltas
    // read ~1/d low and the run-rate divides by a day with no data — and the
    // 6-hour TTL pinned those WRONG numbers past the import. Not cached until
    // the newest data day reaches the previous workday.
    var importPending = align.importPending;
    if (useCache && !noteRes.unavailable && !prevUnavailable && cur.team && !importPending && !cdrNameMapDegraded_() && !cdrPartialDaysDegraded_()) {   // F16: never pin a round read without the aliases; Batch PD: or without the marks
      try { cache.put(cacheKey, JSON.stringify(result), DASHBOARD_CACHE_TTL); } catch (_) {}
    }
    console.log('getDashboardMetrics ' + periodKey + ': read, ' + (Date.now() - t0) + ' ms');   // PF1
    return result;
  } catch (err) { return { error: err.message }; }
}
/**
 * Self-view: the calling rep's own call metrics for a date, plus their
 * call-notes count for the same day (notes-vs-calls correlation).
 * Also returns a 30-day % Answered trend ending on the given date.
 */
function getMyMetrics(date) {
  var t0 = Date.now();   // PF1: the time to the execution log
  try {
    var emp = getEmployeeInfo_();
    if (!emp) return { error: 'Account not registered.' };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      return { error: 'Invalid date (expected yyyy-MM-dd).' };

    // L-1 — this self-view is the only rep-facing CDR read, and it scans the
    // WHOLE roster's per-rep matrix (INV-124 team average) PLUS the Transfer
    // sheet, UNCACHED, on every open. Cache the assembled result per
    // (rep, date) for CDR_CACHE_TTL so a tab re-enter / date toggle doesn't
    // re-scan. Same staleness tradeoff as getMetricsAmbient and the Clock
    // coverage strip — a just-filed note surfaces within the TTL. Keyed by
    // emp.id so no rep ever reads another rep's cached self-view.
    var metricsCache = CacheService.getScriptCache();
    var myCacheKey = 'metrics_my_v7:' + emp.id + ':' + date;   // v7 (26post S3): the rep's Spanish share   // v6 (Batch PD): the count series are per credited day and mark the rep's partial days   // v5 (cycle 26 F34): the same-basis adjusted average   // v4 (M1): outbound + adjusted   // v3 (H2): the dashboard's rate formula + published standard + excluded benchmark (INV-85)
    // Bypass the endpoint cache whenever a test points the CDR reader at a
    // fixture/bogus id (the getCdrSS_ override pattern) — otherwise a stale
    // entry from a prior fixture read would mask a later test's CDR state
    // (e.g. the cdrUnavailableErrors error-path test). Always active in prod
    // (the override is undefined there).
    var useMetricsCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
    if (useMetricsCache) {
      try {
        var cachedMy = metricsCache.get(myCacheKey);
        if (cachedMy) { var co = JSON.parse(cachedMy); co.cached = true; console.log('getMyMetrics: cached, ' + (Date.now() - t0) + ' ms'); return co; }
      } catch (_) {}
    }

    // Compute 30-day window ending on `date`
    var endD = new Date(date + 'T12:00:00Z');
    var startD = new Date(endD.getTime() - 29 * 86400000);
    var trendFrom = isoFromUtc_(startD);
    var trendTo = date;

    // T4 #5/#6 — read the WHOLE roster's per-rep-per-day matrix so the team
    // average can be computed (anonymized, cohort-guarded). Only AGGREGATES
    // leave the server; no individual rep's row is ever returned to the caller.
    var allNames = cdrCohortNames_(getEmployeeRosterRows_());   // PF1: the one cohort list
    var breakdown = getCdrDailyBreakdown_(trendFrom, trendTo, allNames);
    var transfer = getCsrTransferPerRepDaily_(trendFrom, trendTo, allNames);
    var dqPRD = breakdown.perRepDaily || {};
    var trPRD = transfer.perRepDaily || {};
    var dqCredits = breakdown.credits || null;   // Batch PD: partial-day credits, for the two count series

    // FQ6 (cycle 26): the COHORT's read, the rep's own row out of it — the
    // window Team Metrics and the hourly read-ahead already keep. Asked with
    // [emp.name] the key carried the rep's own roster hash, so the day every
    // rep opens Stats on was read once per rep.
    var todayResult = getCdrAgentMetrics_(date, date, allNames);
    var todayCdr = todayResult.agents[emp.name] || null;
    // F-47 (2026-09-17): a reader-returned meta.error (the DQE tab missing or
    // renamed) came back as agents:{} and shipped cdr:null — indistinguishable
    // from "no calls that day". Carry the failure so a consumer can refuse to
    // treat it as zero (the pending-tasks "calls without a note" row did).
    var cdrUnavailable = !!(todayResult.meta && todayResult.meta.error);

    // Date axis for the 30-day window — WORKDAYS only (weekends carry no CDR
    // rows and rendered as gaps).
    var dates = metricsWorkdayIsos_(trendFrom, trendTo);

    // Legacy own % Answered trend (back-compat for the current client) — now
    // sourced from the rep's own row in the all-reps perRepDaily matrix.
    var trend = dates.map(function (iso) {
      var own = dqPRD[iso] && dqPRD[iso][emp.name];
      // M9 (cycle 22): a workday with no CDR row is NO DATA, not zero calls —
      // the rail sparklines drew a PTO day as a dive to 0 (g136's class).
      // Every consumer (mMiniSparkSvg_, mTrendWeightedPct_) skips null.
      return {
        date: iso,
        pctAnswered: own ? own.pctAnswered : null,
        rung: own ? own.rung : null,
        answered: own ? own.answered : null,
        missed: own ? own.missed : null,
      };
    });

    // 5-KPI own-vs-team series (#6); team values are anonymized via the N=3
    // cohort guard (#5). Transfers come from the separate Transfer sheet.
    var MIN_COHORT = 3;
    var std = getCdrDashboardStandard_();   // H2: the published standard + its team-avg excludes
    var ship = cdrStandardShip_(std);
    var series = {
      pctAnswered: metricsBuildKpiSeries_(dqPRD, dates, emp.name, 'pctAnswered', MIN_COHORT, std.teamAvgExcludes),
      answered:    metricsBuildKpiSeries_(dqPRD, dates, emp.name, 'answered', MIN_COHORT, std.teamAvgExcludes, dqCredits),
      missed:      metricsBuildKpiSeries_(dqPRD, dates, emp.name, 'missed', MIN_COHORT, std.teamAvgExcludes, dqCredits),
      attSeconds:  metricsBuildKpiSeries_(dqPRD, dates, emp.name, 'attSeconds', MIN_COHORT, std.teamAvgExcludes),
      transferPct: metricsBuildKpiSeries_(trPRD, dates, emp.name, 'transferPct', MIN_COHORT, std.teamAvgExcludes),
    };

    // F5: distinguish "couldn't read the rep's Sheet" from "zero notes" — this
    // result feeds the Clock coverage strip's "File N missing" CTA.
    // 26post S2: both counts from ONE read of the rep's Sheet.
    var winCounts = cnRepWindowCounts_(emp, date, date);
    var noteRes = winCounts.notes;
    var noteCount = noteRes.count;
    // Operator 2026-08-25 (batch 6): intake-flagged note count — additive,
    // null on a failed read (absence ≠ 0, INV-180/187).
    var intakeRes = winCounts.intake;
    var obRes = getCdrOutboundPerRep_(date, date, allNames);   // M1; F24: the cohort's one read, the rep's own row out of it
    var ob = metricsOutboundOf_(obRes, emp.name);

    var result = {
      date: date,
      repName: emp.name,
      intakeNotes: intakeRes.unavailable ? null : intakeRes.count,
      // M1 — outbound calls and the adjusted figures, beside the actual ones.
      outbound: ob,
      outboundThrough: obRes.error ? null : obRes.through,
      outboundUnavailable: obRes.error || null,
      intakeTimed: intakeRes.unavailable ? null : { timed: intakeRes.timed || 0, seconds: intakeRes.seconds || 0 },
      adjusted: cdrUnavailable ? null : metricsAdjusted_(todayCdr, ob, intakeRes.unavailable ? null : intakeRes),   // an unread inbound day has nothing to adjust
      cdr: todayCdr ? {
        totalRung:    todayCdr.totalRung,
        totalAnswered: todayCdr.totalAnswered,
        totalMissed:  todayCdr.totalMissed,
        pctAnswered:  todayCdr.pctAnswered,
        tttFormatted: todayCdr.tttFormatted,
        attFormatted: todayCdr.attFormatted,
        tttSeconds:   todayCdr.tttSeconds,
        attSeconds:   todayCdr.attSeconds,
        spanish:      todayCdr.spanish || null,   // 26post S3: the rep's own Spanish part (null: no split day)
        split:        todayCdr.split || null,
      } : null,
      queueSplit: (todayResult && todayResult.meta && todayResult.meta.queueSplit) ? { column: !!todayResult.meta.queueSplit.column } : null,
      noteCount: noteCount,
      noteCoverage: noteRes.unavailable
        ? null : cnNoteCoverage_(noteCount, todayCdr ? todayCdr.totalAnswered : 0, noteRes.filler),
      // Cycle 28 Batch 18 (SF-6): the Clock strip's "File N missing" on the
      // percentage's own basis — filler notes counted out (FO-26-107) — so the
      // count beside the rate can never say "covered" under a 60%.
      noteMissing: cnNoteMissing_(noteCount, todayCdr ? todayCdr.totalAnswered : 0, noteRes.filler, noteRes.unavailable),
      noteCountUnavailable: !!noteRes.unavailable,   // F5
      cdrUnavailable: cdrUnavailable,                // F-47 — cdr:null by IGNORANCE, not by fact
      trend: trend,
      series: series,
      kpiMinCohort: MIN_COHORT,
      // #5 (operator 2026-08-06) — own transfer scalar for the day (the series
      // carries only the pct; the rail row wants the count too). Null when the
      // Transfer sheet has no row for this rep+date — absence, not zero
      // (INV-180), so the client renders no row rather than a confident 0.
      transfer: (trPRD[date] && trPRD[date][emp.name])
        ? { transferred: trPRD[date][emp.name].transferred,
            transferPct: trPRD[date][emp.name].transferPct }
        : null,
      // #4 / H2 — the answer standard, shipped so the client draws the target
      // line + bands the table off the SAME number the manager's dashboard
      // uses (the published Dashboard Standards tab). No client mirror: a null
      // target renders no line, no tone.
      alertThreshold: ship.alertThreshold,
      alertBand: ship.alertBand,
      standardSource: ship.standardSource,
    };
    // F5: a failed notes read must not be cached as fresh — the Clock coverage
    // strip reads this endpoint, so a 5-minute-pinned degraded result would
    // outlive the transient failure that caused it (the L-3 rule).
    // MET-2 (cycle 23): and neither is a CDR read flagged unavailable (F-47) —
    // the flag was honest, but pinning it for CDR_CACHE_TTL outlived the blip (g129).
    if (useMetricsCache && !noteRes.unavailable && !cdrUnavailable && !(obRes.error && !obRes.steady) && !cdrPartialDaysDegraded_()) {   // M1: a failed outbound read is never kept; Batch PD: nor a round without the marks
      try { metricsCache.put(myCacheKey, JSON.stringify(result), CONFIG.CDR_CACHE_TTL); } catch (_) {}
    }
    console.log('getMyMetrics: read, ' + (Date.now() - t0) + ' ms');   // PF1
    return result;
  } catch (err) { return { error: err.message }; }
}
/**
 * My Stats over a date RANGE (deferred #1). Caller-scoped self-view: aggregates
 * the calling rep's own CDR over [from, to] (reusing getCdrAgentMetrics_ for the
 * rep's name) + a per-day trend (getCdrDailyBreakdown_) for the hero/rail
 * sparklines + the rep's note count/coverage over the range. Range-capped at 92
 * days. Returns ONLY the rep's own aggregates (no team/other-rep data and no
 * own-vs-team series — that anonymized series is a single-day-anchored concept,
 * INV-124). Shape mirrors getMyMetrics's cdr block so the client renderer is shared.
 */
function getMyMetricsRange(from, to) {
  try {
    var emp = getEmployeeInfo_();
    if (!emp) return { error: 'Employee not found.' };
    if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(from)) return { error: 'Invalid start date (expected yyyy-MM-dd).' };
    if (!to || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return { error: 'Invalid end date (expected yyyy-MM-dd).' };
    if (from > to) return { error: 'Start date must be on or before end date.' };
    var spanDays = Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1;
    if (spanDays > 92) return { error: 'Range capped at 92 days.' };

    // Cycle-9 L-13 — the L-1 endpoint-cache pattern: getCdrDailyBreakdown_ is
    // deliberately uncached (INV-67) and read the full DQE tab with BOTH
    // getValues + getDisplayValues (span-bounded since H3, but still two
    // reads of the window), so every Today/7D/30D preset toggle re-scanned. Keyed by emp.id (no cross-rep reads);
    // error results never cached; bypassed under the CDR test override for
    // the same fixture-masking reason as getMyMetrics.
    var rangeCache = CacheService.getScriptCache();
    var rangeKey = 'metrics_range_v7:' + emp.id + ':' + from + ':' + to;   // v7 (26post S3): the rep's Spanish share   // v6 (cycle 26 FQ8): the rep's partial days   // v5 (cycle 26 F34): the same-basis adjusted average   // v4 (M1): outbound + adjusted   // v3 (H2): rate formula + published standard (INV-85)
    var useRangeCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
    if (useRangeCache) {
      try {
        var cachedR = rangeCache.get(rangeKey);
        if (cachedR) { var ro = JSON.parse(cachedR); ro.cached = true; return ro; }
      } catch (_) {}
    }

    var std = getCdrDashboardStandard_();   // H2 -- the published standard (memoized per execution)
    var ship = cdrStandardShip_(std);
    // MET-1 (cycle 23): the M7 refusal — a CDR read that names its failure
    // beside an empty `agents` map read as "a rep who took no calls", and was
    // CACHED that way. It now throws into the catch below: an honest {error},
    // never cached.
    var cohort = cdrCohortNames_(getEmployeeRosterRows_());   // FQ6: one list, one key (the outbound read below asks with it too)
    var rangeAgg = getCdrAgentMetrics_(from, to, cohort);
    var c = cdrAgentsOrThrow_(rangeAgg)[emp.name] || null;
    var rangeSplitColumn = !!(rangeAgg.meta && rangeAgg.meta.queueSplit && rangeAgg.meta.queueSplit.column);   // 26post S3

    // Per-day trend across the range for the sparklines (own row only).
    // L-3 (cycle 11): a thrown breakdown read degrades to trend=[] for THIS
    // response, but the degraded result must never be CACHED as fresh — the
    // "error results never cached" rule applied to the partial-failure case
    // (a transient CDR read failure used to pin an empty sparkline beside a
    // healthy aggregate for the full CDR_CACHE_TTL).
    var trend = [];
    var trendFailed = false;
    var rangePartial = [];   // FQ8 (cycle 26): the rep's own partial days inside the range
    try {
      // 26post S2: the cohort's read — the window Team and the read-ahead keep —
      // with only this rep's own rows taken out of it (as getMyMetrics does, FQ6).
      var bd = getCdrDailyBreakdown_(from, to, cohort);
      if (bd && bd.error) throw new Error(bd.error);   // MET-1: a missing tab is a failed trend, not an empty one
      var prd = (bd && bd.perRepDaily) || {};
      rangePartial = metricsOwnPartialDays_(bd && bd.credits, emp.name);
      metricsWorkdayIsos_(from, to).forEach(function (iso) {   // workdays only
        var own = prd[iso] && prd[iso][emp.name];
        trend.push({
          date: iso,
          pctAnswered: own ? own.pctAnswered : null,
          answered: own ? own.answered : null,   // M9: no row is no data
          missed: own ? own.missed : null,
        });
      });
    } catch (e) { trend = []; trendFailed = true; }

    // #5 (operator 2026-08-06) — own transfer aggregate over the range.
    // Best-effort like the trend read above: a THROWN read degrades to null
    // for this response and skips the cache put (the L-3 partial-failure
    // rule); a reader-returned meta.error (Transfer tab absent — a steady
    // config state, not transient) also yields null but still caches, per
    // the documented "missing tab → the Transfer trend is simply absent"
    // posture.
    var trTotals = null;
    var transferThrew = false;
    try {
      var trAgg = getCsrTransferPerRepDaily_(from, to, cohort, { withQueues: true });   // 26post S2: Team's kept window
      var ta = trAgg && trAgg.agents && trAgg.agents[emp.name];
      if (ta) trTotals = { transferred: ta.transferred, transferPct: ta.transferPct };
    } catch (eTr) { trTotals = null; transferThrew = true; }

    var winCounts = cnRepWindowCounts_(emp, from, to);   // 26post S2: one read, both counts
    var noteRes = winCounts.notes;   // F5
    var noteCount = noteRes.count;
    var intakeRes = winCounts.intake;   // batch 6 — additive
    var obRes = getCdrOutboundPerRep_(from, to, cohort);   // M1; F24: the cohort's one read
    var ob = metricsOutboundOf_(obRes, emp.name);
    var rangeResult = {
      from: from, to: to, repName: emp.name,
      intakeNotes: intakeRes.unavailable ? null : intakeRes.count,
      outbound: ob,                                            // M1 — see getMyMetrics
      outboundThrough: obRes.error ? null : obRes.through,
      outboundUnavailable: obRes.error || null,
      intakeTimed: intakeRes.unavailable ? null : { timed: intakeRes.timed || 0, seconds: intakeRes.seconds || 0 },
      adjusted: metricsAdjusted_(c, ob, intakeRes.unavailable ? null : intakeRes),
      cdr: c ? {
        totalRung:    c.totalRung,
        totalAnswered: c.totalAnswered,
        totalMissed:  c.totalMissed,
        pctAnswered:  c.pctAnswered,
        tttFormatted: c.tttFormatted,
        attFormatted: c.attFormatted,
        tttSeconds:   c.tttSeconds,
        attSeconds:   c.attSeconds,
        spanish:      c.spanish || null,   // 26post S3
        split:        c.split || null,
      } : null,
      queueSplit: { column: rangeSplitColumn },
      noteCount: noteCount,
      noteCoverage: noteRes.unavailable
        ? null : cnNoteCoverage_(noteCount, c ? c.totalAnswered : 0, noteRes.filler),
      noteCountUnavailable: !!noteRes.unavailable,   // F5
      trend: trend,
      // FQ8: [{date, credit}] newest first, the caller's own — the range's
      // sparklines are raw daily counts, and a low day now says why.
      partialDays: rangePartial,
      transfer: trTotals,                                   // #5 — null = absent, never 0
      alertThreshold: ship.alertThreshold,     // #4 / H2 — see getMyMetrics
      alertBand: ship.alertBand,
      standardSource: ship.standardSource,
    };
    // FO-26-74: a custom range whose call data is over the cache's 100 KB is read
    // from the sheet every time. The read-ahead says so for the presets it keeps;
    // nobody was told for a range typed in — the page was only slow.
    if (_cdrCacheOversize.length) rangeResult.rangeTooLarge = true;
    if (trendFailed) rangeResult.trendUnavailable = true;   // L-3: honest partial, client-ignorable
    // F5: a failed note read is the same class of partial as a failed trend
    // read (L-3) — never stamp it into the cache as a fresh, confident 0.
    if (useRangeCache && !trendFailed && !transferThrew && !noteRes.unavailable && !(obRes.error && !obRes.steady) && !cdrPartialDaysDegraded_()) {   // FQ8: nor a round read without the marks
      try { rangeCache.put(rangeKey, JSON.stringify(rangeResult), CONFIG.CDR_CACHE_TTL); } catch (_) {}
    }
    return rangeResult;
  } catch (err) { return { error: err.message }; }
}
/**
 * Manager view: per-rep CDR metrics + note counts for a date range.
 * Accepts either a single date or from/to. Also returns a 30-day team
 * % Answered trend when viewing a single date.
 */
/** PURE (Node-pinned) — Cycle 28 F29: whether a figure `n` reps made may be
 *  sent to a REP. A figure nobody made (0) is nobody's; one or two people's is
 *  theirs, and so is a figure whose count is not known — an older payload, a
 *  field a later change forgets to count — which is withheld, never assumed. */
function teamCohortOk_(n) {
  if (n == null || n === '' || !isFinite(Number(n))) return false;
  var k = Number(n);
  return k === 0 || k >= TEAM_REP_COHORT_MIN;
}
/** PURE (Node-pinned) — the team totals a REP is sent: built FIELD BY FIELD
 *  (Cycle 28 F29 — it was a copy of every key not named `outbound*`,
 *  `adjusted` or `spanish`, so each new total reached reps by default), and
 *  only the fields the rep page draws. Three groups, each behind the count of
 *  reps that made it (`teamCohortOk_`): the CALL figures (`callReps`), the
 *  TRANSFER figures (`transferReps`) and the NOTE figures (`noteReps`); a
 *  group one or two people made is absent and `withheld` says which, so the
 *  page says why instead of drawing a blank.
 *  Never sent, whatever the counts: the outbound totals and the adjusted
 *  figures built from them (26post F36, operator 2026-11-24 — Handled calls
 *  and Talk incl. outbound give the outbound figure back by subtraction) and
 *  the Spanish figures (26post S3). The intake half of the adjustment stays,
 *  behind the call floor and its own (`intakeReps`). Managers get the whole
 *  object. */
function teamTotalsForRep_(tt) {
  if (!tt) return tt;
  var calls = teamCohortOk_(tt.callReps);
  var transfers = teamCohortOk_(tt.transferReps);
  var notes = teamCohortOk_(tt.noteReps);
  var out = {
    hasCallData: tt.hasCallData, callDataPending: tt.callDataPending, hasTransferData: tt.hasTransferData,
    cohortMin: TEAM_REP_COHORT_MIN,
    withheld: { calls: !calls, transfers: !transfers, notes: !notes },
    adjusted: null,
  };
  if (calls) {
    out.rung = tt.rung; out.answered = tt.answered; out.missed = tt.missed; out.pctAnswered = tt.pctAnswered;
    out.attFormatted = tt.attFormatted; out.tttFormatted = tt.tttFormatted;
    out.activeReps = tt.activeReps; out.recentReps = tt.recentReps;
    var a = tt.adjusted;
    if (a && a.attExIntakeSec != null && teamCohortOk_(tt.intakeReps)) {
      out.adjusted = { outbound: null, intakeTimed: a.intakeTimed, intakeAvgSec: a.intakeAvgSec, attSec: a.attSec, attFormatted: a.attFormatted,
        attExIntakeSec: a.attExIntakeSec, attExIntakeFormatted: a.attExIntakeFormatted };
    }
  }
  if (transfers) { out.transferred = tt.transferred; out.transferPct = tt.transferPct; }
  if (notes) {
    out.noteCount = tt.noteCount; out.noteCountPartial = tt.noteCountPartial;
    // Coverage is notes over answered: beside the note count it gives the
    // answered figure back, so it needs the call floor too.
    out.noteCoverage = calls ? tt.noteCoverage : null;
  }
  return out;
}
/** PURE (Node-pinned) — Cycle 28 F29: the trend a REP is sent. Each point
 *  carries the count of reps who took a call that day (`reps`); a day one or
 *  two people worked — a holiday, a weekend shift — is theirs, so its figures
 *  are nulled and the point marked `withheld` (the sparkline draws a null day
 *  as a gap, and the page counts the marked ones). `reps` itself is not sent. */
function teamTrendForRep_(trend) {
  if (!trend) return trend;
  return trend.map(function (p) {
    p = p || {};
    if (teamCohortOk_(p.reps)) return { date: p.date, pctAnswered: p.pctAnswered, rung: p.rung, answered: p.answered, missed: p.missed };
    return { date: p.date, pctAnswered: null, rung: null, answered: null, missed: null, withheld: true };
  });
}
/** The REP view of the team aggregate (operator 2026-08-18: "users should
 *  have the team metrics available as well") — whitelist-BUILT, the
 *  trainStripQuizForRep_ discipline: a field missed by a delete-key copy
 *  can't leak here because nothing rides unless named — and since Cycle 28
 *  F29 that holds one level down too (`teamTotalsForRep_`, `teamTrendForRep_`).
 *  Reps get the TEAM-LEVEL aggregate (totals and trend, each behind the
 *  minimum-cohort floor) and NEVER the per-rep `reps[]` rows or the
 *  roster↔CDR name diagnostics: INV-124's posture is that individual peers'
 *  numbers stay manager-only (My Stats anonymizes the team line for the same
 *  reason), and the reps table names every colleague. The queue and
 *  department transfer rows are not sent either (F29): the rep page never
 *  drew them, and a queue one rep transferred to is that rep's count.
 *  `repView: true` tells the client which shape it holds. */
function teamMetricsRepView_(full) {
  var tm = full.transferMeta;
  return {
    repView: true,
    from: full.from, to: full.to, date: full.date,
    teamTotals: teamTotalsForRep_(full.teamTotals),
    trend: teamTrendForRep_(full.trend),
    queueSplit: full.queueSplit ? { column: !!full.queueSplit.column, days: full.queueSplit.days, splitDays: full.queueSplit.splitDays, from: full.queueSplit.from } : null,
    // FO-28-41: `unread` (never the error's text) when the transfer report could
    // not be READ. A deployment without the tab has nothing to say.
    transferMeta: tm ? Object.assign({ available: !!tm.available }, tm.error && !tm.missing ? { unread: true } : null) : tm,
    rangeTooLarge: !!full.rangeTooLarge,   // FO-26-74: about the range, not about anyone
    // 26post (F36): no `outboundMeta` — a rep is sent nothing about the team's
    // outbound calls, so the tab's state has nothing to explain either.
    alertThreshold: full.alertThreshold,
    alertBand: full.alertBand,             // H2: the amber band rides with the target
    standardSource: full.standardSource,
  };
}
/** PURE (Node-pinned) — F35: whether a Team Metrics window holds ANY call
 *  data, and, when it holds none, whether that is a day still to come: the
 *  call report is imported the next morning, so a window that ends on the
 *  previous workday or later may simply not be in yet. An older window with
 *  no row is a window with no calls (a weekend, a holiday). */
function teamCallDataState_(anyRepHasCdr, toDate, prevWorkday) {
  var has = !!anyRepHasCdr;
  return { hasCallData: has, callDataPending: !has && !!prevWorkday && String(toDate || '') >= String(prevWorkday) };
}
/** PURE (Node-pinned) — Cycle 28 F29: how many reps took a call on one day
 *  of a daily breakdown (a rung call — the Dashboard cohort's rule,
 *  `dashboardTeamAggregate_`); 0 for a day with no row. */
function teamTrendDayReps_(breakdown, iso) {
  var day = breakdown && breakdown.perRepDaily && breakdown.perRepDaily[iso];
  if (!day) return 0;
  return Object.keys(day).filter(function (ag) { return day[ag] && day[ag].rung > 0; }).length;
}
function getTeamMetrics(dateOrFrom, to) {
  try {
    var t0 = Date.now();
    var callerEmp = getEmployeeInfo_();
    // Operator 2026-08-18: enrolled REPS may read the TEAM AGGREGATE (the
    // whitelist-built teamMetricsRepView_ above — applied on BOTH return
    // paths, cache hit included, because the cache stores the FULL manager
    // payload under a caller-free key). Managers keep the full response.
    if (!callerEmp) return { error: 'Your account is not registered.' };

    var dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    var from, toDate;
    if (to && dateRegex.test(to)) {
      from = dateOrFrom;
      toDate = to;
    } else {
      from = dateOrFrom;
      toDate = dateOrFrom;
    }
    if (!from || !dateRegex.test(from))
      return { error: 'Invalid date (expected yyyy-MM-dd).' };
    if (!toDate || !dateRegex.test(toDate))
      return { error: 'Invalid end date (expected yyyy-MM-dd).' };
    if (from > toDate) return { error: 'Start date must be on or before end date.' };
    // F3 (cycle 18) — SPAN CAP. Every sibling range endpoint is capped
    // (getMyMetricsRange 92, getMyCallNotesRange 90, buildTimesheetForEmployee_
    // 370); this one was the outlier, and on 2026-08-18 it was opened to every
    // enrolled REP as the whitelist-built aggregate (INV-66). The threat model
    // changed and the cap did not follow: a rep could ask for a decade, driving
    // the full cross-rep note walk plus a per-day CDR breakdown, and mint
    // arbitrarily many distinct org-wide cache keys (`team_metrics_v2:<from>:<to>`)
    // that evict managers' warm entries LRU. 92 matches getMyMetricsRange —
    // the same window the multi-day trend below already refuses to exceed.
    var teamSpanDays = Math.round((Date.parse(toDate + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1;
    if (teamSpanDays > 92) return { error: 'Range capped at 92 days.' };

    // Endpoint result cache (operator 2026-08-13 "Team Metrics takes a while"):
    // the assembled response for a (from, to) range, org-wide — every manager
    // sees the same aggregate, so the key carries no caller id. Same TTL and
    // test-override bypass as the getMyMetrics/getMyMetricsRange siblings
    // (L-1/INV-129); the WRITE below skips any degraded round, so a partial
    // aggregate is never pinned for the TTL.
    var teamCacheKey = 'team_metrics_v12:' + from + ':' + toDate;   // v12 (28post Batch 9): the 100% day mark on a single day's rows   // v11 (Cycle 28 F29): the counts of reps behind each figure, which the rep view's floor reads; v10 (26post S3): Spanish per rep and for the team, team ATT, active reps   // v9 (cycle 26 DT1): Handled (adj.) per credited day on each manager row; v8 was DS2's answered per credited day
    var teamMetricsCache = CacheService.getScriptCache();
    var useTeamCache = !(typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID);
    if (useTeamCache) {
      try {
        var cachedTeam = teamMetricsCache.get(teamCacheKey);
        if (cachedTeam) {
          var cto = JSON.parse(cachedTeam); cto.cached = true;
          return callerEmp.isManager ? cto : teamMetricsRepView_(cto);
        }
      } catch (_) {}
    }

    var isSingleDay = (from === toDate);
    var std = getCdrDashboardStandard_();   // H2 -- the published standard (memoized per execution)
    var ship = cdrStandardShip_(std);

    var roster = getEmployeeRosterRows_();
    var rosterNames = [];
    var repMap = {};
    for (var r = 1; r < roster.length; r++) {
      var name = String(roster[r][EMP.NAME]).trim();
      // F3 (cycle 15): an offboarded row keeps its NAME and clears its email.
      // Without this skip such a row still matched DQE history by name, so a
      // departed employee got a full row in the manager's team table and their
      // volume flowed into teamTotals. Seven sibling walks already skipped;
      // this one did not.
      if (!empRosterEmail_(roster[r])) continue;
      var cnSheetId = cnEnrolledSheetId_(roster[r]);   // F14: trimmed predicate
      if (name) {
        rosterNames.push(name);
        repMap[name] = {
          repId: String(roster[r][EMP.ID]).trim(),
          repName: name,
          cnSheetId: cnSheetId || null,
        };
      }
    }

    // For single-day, also compute 30-day trend
    var trendData = null;
    var trendRecentReps = null;   // 26post S1: roster reps with call data in the 30-day trend (single day only)
    var trendFailed = false;   // MET-4 (cycle 23): a failed trend read is never cached (g129)
    if (isSingleDay) {
      var endD = new Date(from + 'T12:00:00Z');
      var startD = new Date(endD.getTime() - 29 * 86400000);
      var trendFrom = isoFromUtc_(startD);
      var trendBreakdown = getCdrDailyBreakdown_(trendFrom, from, rosterNames);
      if (trendBreakdown && trendBreakdown.error) throw new Error('Call data unavailable: ' + trendBreakdown.error);   // MET-1's named miss
      trendRecentReps = Object.keys(trendBreakdown.agents || {}).length;
      trendData = [];
      metricsWorkdayIsos_(trendFrom, from).forEach(function (iso) {   // workdays only
        var day = trendBreakdown.daily[iso];
        trendData.push({
          date: iso,
          pctAnswered: day ? day.pctAnswered : null,
          rung: day ? day.rung : null,            // M9: no row is no data
          answered: day ? day.answered : null,
          missed: day ? day.missed : null,
          reps: teamTrendDayReps_(trendBreakdown, iso),   // F29: who made the day's figure — the rep view asks
        });
      });
    } else {
      // #8 (operator 2026-08-06) — per-day TEAM trend over the selected range,
      // so a multi-day range gets the hero sparkline instead of a bare number.
      // BEST-EFFORT (the INV-67 posture): a failed read leaves trend null and
      // the client renders the pre-#8 shape — a missing chart is not a
      // reassuring degradation (INV-187's test). Span-capped at 92 days like
      // getMyMetricsRange: getTeamMetrics has no overall span cap, and an
      // unbounded manual range must not trigger this extra per-day span
      // read (the aggregate read above still serves it).
      var rangeSpan = Math.round((Date.parse(toDate + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1;
      if (rangeSpan >= 2 && rangeSpan <= 92) {
        try {
          var rangeBreakdown = getCdrDailyBreakdown_(from, toDate, rosterNames);
          if (rangeBreakdown && rangeBreakdown.error) throw new Error(rangeBreakdown.error);
          trendData = [];
          metricsWorkdayIsos_(from, toDate).forEach(function (rIso) {   // workdays only
            var rDay = rangeBreakdown.daily[rIso];
            trendData.push({
              date: rIso,
              pctAnswered: rDay ? rDay.pctAnswered : null,
              rung: rDay ? rDay.rung : null,      // M9: no row is no data
              answered: rDay ? rDay.answered : null,
              missed: rDay ? rDay.missed : null,
              reps: teamTrendDayReps_(rangeBreakdown, rIso),   // F29
            });
          });
        } catch (eRt) { trendData = null; trendFailed = true; }
      }
    }

    var cdrResult = getCdrAgentMetrics_(from, toDate, rosterNames);
    cdrAgentsOrThrow_(cdrResult);   // M7: a missing DQE tab is an error, not a team that took no calls
    // Cycle-14 Phase 2 — per-queue TRANSFER attribution. BEST-EFFORT, the same
    // posture as the CDR overlay in managerGetShiftStats (INV-67): the Transfer
    // tab is optional, and a manager's whole team table must not disappear
    // because one auxiliary tab is unreachable. On failure `transferMeta.error`
    // is set and the client renders an error strip (INV-175) while the rest of
    // the table stands.
    var trAgents = {}, transferMeta = { available: false, error: null, queueColumns: [] };
    try {
      var trRes = getCsrTransferPerRepDaily_(from, toDate, rosterNames, { withQueues: true });
      if (trRes.meta && trRes.meta.error) {
        transferMeta.error = trRes.meta.error;
        if (trRes.meta.missingTab) transferMeta.missing = true;   // FO-28-41: no tab is not a failed read
      } else {
        trAgents = trRes.agents || {};
        transferMeta.available = true;
        transferMeta.queueColumns = (trRes.meta && trRes.meta.queueColumns) || [];
        transferMeta.queueWarning = (trRes.meta && trRes.meta.queueWarning) || null;
      }
    } catch (trErr) {
      transferMeta.error = trErr.message;
    }
    // M1 — outbound calls per rep. Best-effort like the transfers: a missing
    // or unreadable tab is NAMED (outboundMeta.error) and the reps' outbound
    // cells are null, never zero; the rest of the table stands.
    var obRes = getCdrOutboundPerRep_(from, toDate, rosterNames);
    var outboundMeta = { available: !obRes.error, error: obRes.error || null, through: obRes.error ? null : obRes.through };
    // FQ7 (cycle 26): roster reps with no outbound call in the window, paired
    // with the window's off-roster outbound agents by name. On a shared phone
    // system both lists are long and mean nothing alone; a PAIR is a colleague
    // whose outbound calls are missing here. Managers only (see the rep view).
    if (!obRes.error) {
      outboundMeta.likelyMismatches = cdrLikelyNameMismatches_(
        rosterNames.filter(function (nm) { return !(obRes.agents || {})[nm]; }), obRes.offRoster || []).slice(0, CDR_PARTIAL_LIKELY_MAX);
    }
    var reps = [];
    var teamTotals = { rung: 0, answered: 0, missed: 0, tttSeconds: 0, noteCount: 0,
      transferred: 0, queueTotal: 0, transferCalls: 0,
      activeReps: 0,   // 26post S1: "Active N of M" — N reps with call data in the window,
      // M those with call data in the 30 days the single-day trend read (the
      // partner dashboard's denominator: the roster holds people who take no calls).
      recentReps: trendRecentReps,
      // Cycle 28 F29: who MADE each figure — reps with a rung call, with calls
      // on the Transfer tab, with a note, with a timed intake form. The rep
      // view sends a figure only when at least TEAM_REP_COHORT_MIN reps made
      // it (`activeReps` counts call-data ROWS, which a row of zeros has too).
      callReps: 0, transferReps: 0, noteReps: 0, intakeReps: 0 };
    var teamAtt = { sum: 0, count: 0 };
    if (outboundMeta.available) { teamTotals.outboundPlaced = 0; teamTotals.outboundConnected = 0; teamTotals.outboundTalkSec = 0; }
    var teamIntake = { timed: 0, seconds: 0 };
    var teamQueues = {};        // queue -> {transferred, reps:{}}
    var unmatchedAgents = [];

    Object.keys(repMap).forEach(function (name) {
      var rm = repMap[name];
      var cdr = cdrResult.agents[name] || null;
      // F5: an unreadable per-rep Sheet must not render as "0 notes / 0%
      // coverage" in a manager's team table — that reads as a rep who logged
      // nothing, which is a performance judgement drawn from a failed read.
      // 26post S2: ONE read of the rep's Sheet serves both counts — it was two
      // opens and three whole-history columns per rep on every load — and a
      // window of finished days reads no Sheet at all (cnRepWindowCounts_).
      var winCounts = cnRepWindowCounts_(
        { id: rm.repId, name: rm.repName, callNotesSheetId: rm.cnSheetId }, from, toDate);
      var noteRes = winCounts.notes;
      var noteCount = noteRes.count;
      // Batch 6 (2026-08-25): intake-flagged count per rep — the visual
      // correlation beside ATT ("this rep's long talk time carried N intake
      // calls"), never a modeled adjustment. Null on a failed read.
      var intakeRes = winCounts.intake;

      var rep = {
        intakeNotes: intakeRes.unavailable ? null : intakeRes.count,
        repId: rm.repId, repName: rm.repName,
        totalRung:    cdr ? cdr.totalRung    : 0,
        totalAnswered: cdr ? cdr.totalAnswered : 0,
        totalMissed:  cdr ? cdr.totalMissed  : 0,
        // M1 (cycle 22): no call-data row is NO rate, not 0% — a rep who took
        // no calls in the range (PTO, non-phone day, the lagged Today) rendered
        // as a red "0%" beside colleagues who answered nine in ten. The table
        // draws null as "—" and sorts it lowest; the H2 formula
        // (cdrAnswerPct_) already returns null when there is no denominator.
        pctAnswered:  cdr ? cdr.pctAnswered  : null,
        tttFormatted: cdr ? cdr.tttFormatted : '0:00:00',
        attFormatted: cdr ? cdr.attFormatted : '0:00:00',
        tttSeconds:   cdr ? cdr.tttSeconds   : 0,
        attSeconds:   cdr ? cdr.attSeconds   : 0,
        noteCount: noteCount,
        noteCoverage: noteRes.unavailable
          ? null : cnNoteCoverage_(noteCount, cdr ? cdr.totalAnswered : 0, noteRes.filler),
        noteFiller: noteRes.unavailable ? null : (noteRes.filler || 0),   // FO-26-107: manager-only rows
        noteCountUnavailable: !!noteRes.unavailable,   // F5
        hasCdrData: !!cdr,
        spanish: cdr && cdr.spanish ? cdr.spanish : null,   // 26post S3 — manager rows only (`reps` never reaches a rep)
        split: cdr && cdr.split ? cdr.split : null,
        // 28post Batch 9: a 100% day, on a single day only (managers' rows).
        day100: !!(isSingleDay && cdr && awardDay100_(cdr.totalAnswered, cdr.totalMissed)),
      };
      rep.outbound = metricsOutboundOf_(obRes, name);   // M1 — null when the tab was not read
      // DQ1 (operator 2026-11-19): the rep's partial days, for the MANAGER's
      // row. `reps` never reaches a rep (teamMetricsRepView_ does not list it).
      rep.partialDays = metricsTeamPartialDays_(cdrResult.partial, name);
      // DS2 (operator 2026-11-19): the ONE figure on this table a partial day
      // belongs in — answered per day, over the days the rep took calls with a
      // marked day as its share. No count, rate or talk time above is changed.
      rep.daysActive = cdr ? (cdr.daysActive || 0) : 0;
      rep.creditedDays = metricsCreditedDays_(rep.daysActive, rep.partialDays);
      rep.answeredPerDay = metricsPerCreditedDay_(cdr ? cdr.totalAnswered : null, rep.creditedDays);
      rep.intakeTimed = intakeRes.unavailable ? null : { timed: intakeRes.timed || 0, seconds: intakeRes.seconds || 0 };
      rep.adjusted = metricsAdjusted_(cdr, rep.outbound, intakeRes.unavailable ? null : intakeRes);
      // DT1 (operator 2026-11-19): Handled (adj.) per credited day, beside Ans /
      // day and over the SAME days — the days the rep took inbound calls. With
      // nothing adjusted it is the answered figure, as the Handled column reads.
      rep.handledPerDay = metricsPerCreditedDay_(rep.adjusted ? rep.adjusted.handled : rep.totalAnswered, rep.creditedDays);
      // Phase 2 — transfers + their per-queue split. INV-180: `queues` is a
      // COMPONENT of `transferred`, so `queueUnattributed` rides along and the
      // total is never derived by summing queues.
      var tr = trAgents[name] || null;
      rep.transferred = tr ? tr.transferred : 0;
      rep.transferPct = tr ? tr.transferPct : null;
      rep.queues = (tr && tr.queues) || {};
      rep.queueTotal = tr ? (tr.queueTotal || 0) : 0;
      rep.queueUnattributed = tr ? (tr.queueUnattributed || 0) : 0;
      rep.hasTransferData = !!tr;
      // F5: a rep whose Sheet failed to read is still listed (their CDR row is
      // real) — the row just says "—" for notes instead of "0".
      if (cdr || noteCount > 0 || noteRes.unavailable || (rep.outbound && rep.outbound.placed > 0)) {   // M1: an outbound-only day is a day of work
        reps.push(rep);
        if (rep.outbound && outboundMeta.available) {
          teamTotals.outboundPlaced += rep.outbound.placed;
          teamTotals.outboundConnected += rep.outbound.connected;
          teamTotals.outboundTalkSec += rep.outbound.talkSec;
        }
        if (rep.intakeTimed) { teamIntake.timed += rep.intakeTimed.timed; teamIntake.seconds += rep.intakeTimed.seconds; }
        if (rep.intakeTimed && rep.intakeTimed.timed > 0) teamTotals.intakeReps++;   // F29
        if (rep.totalRung > 0) teamTotals.callReps++;
        if (tr && tr.totalCalls > 0) teamTotals.transferReps++;
        if (noteCount > 0) teamTotals.noteReps++;
        teamTotals.rung += rep.totalRung;
        teamTotals.answered += rep.totalAnswered;
        teamTotals.missed += rep.totalMissed;
        teamTotals.tttSeconds += rep.tttSeconds;
        if (rep.attSeconds > 0 && rep.totalAnswered > 0) { teamAtt.sum += rep.attSeconds * rep.totalAnswered; teamAtt.count += rep.totalAnswered; }   // 26post S1: answered-weighted (M3)
        if (rep.hasCdrData) teamTotals.activeReps++;
        if (rep.spanish) {   // 26post S3
          var tsp = teamTotals.spanish || (teamTotals.spanish = { rung: 0, answered: 0, missed: 0, talkSec: 0, reps: 0 });
          tsp.rung += rep.spanish.rung; tsp.answered += rep.spanish.answered; tsp.missed += rep.spanish.missed; tsp.talkSec += rep.spanish.talkSec;
          if (rep.spanish.rung > 0) tsp.reps++;
        }
        teamTotals.noteCount += noteCount;
        teamTotals.noteFiller = (teamTotals.noteFiller || 0) + (noteRes.unavailable ? 0 : (noteRes.filler || 0));   // FO-26-107
        if (noteRes.unavailable) teamTotals.noteCountPartial = true;   // F5
        // Batch 6: intake total — sum of the KNOWN counts; any failed rep
        // read marks the total partial (the client renders ≥, INV-187).
        if (rep.intakeNotes != null) teamTotals.intakeNotes = (teamTotals.intakeNotes || 0) + rep.intakeNotes;
        else teamTotals.intakeNotesPartial = true;
        // Phase 2 — team roll-up + the by-queue view's rows. Only reps that
        // made the table contribute, so the two modes always describe the same
        // population.
        teamTotals.transferred += rep.transferred;
        teamTotals.queueTotal += rep.queueTotal;
        // #5 — the team Transfer-% denominator (the Transfer sheet's own
        // Total Calls figure, summed over the same population as the rest of
        // teamTotals). Kept separate from `rung`: the two sheets count calls
        // differently, and pct must use its OWN sheet's denominator.
        teamTotals.transferCalls += (tr && tr.totalCalls) || 0;
        Object.keys(rep.queues).forEach(function (q) {
          if (!teamQueues[q]) teamQueues[q] = { queue: q, transferred: 0, reps: {} };
          teamQueues[q].transferred += rep.queues[q];
          teamQueues[q].reps[rep.repName] = true;
        });
      }
    });

    // Direction 1: CDR agents NOT on the team-tools roster. F(M-11): sourced
    // from the reader's offRosterAgents (recorded BEFORE its roster filter) —
    // cdrResult.agents is roster-filtered by construction, so the old loop
    // over its keys could never find an unmatched agent.
    unmatchedAgents = ((cdrResult.meta && cdrResult.meta.offRosterAgents) || []).slice();
    // Direction 2: team-tools reps with zero CDR match
    var rosterWithNoCdr = [];
    Object.keys(repMap).forEach(function (name) {
      if (!cdrResult.agents[name]) rosterWithNoCdr.push(name);
    });

    teamTotals.pctAnswered = cdrAnswerPct_(teamTotals.answered, teamTotals.missed);   // H2
    // 26post S1: the team's average talk, answered-weighted like each rep's (M3);
    // null with nothing answered (INV-180 — no rate is not a zero).
    teamTotals.attSeconds = teamAtt.count > 0 ? Math.round(teamAtt.sum / teamAtt.count) : null;
    teamTotals.attFormatted = teamTotals.attSeconds != null ? cdrFmtHms_(teamTotals.attSeconds) : null;
    if (teamTotals.spanish) teamTotals.spanish.pctAnswered = cdrAnswerPct_(teamTotals.spanish.answered, teamTotals.spanish.missed);
    // F35 (cycle 26): the call side of these totals starts at zero, and stays
    // there when no rep has a call-data row — the page drew "Answered 0,
    // Missed 0" in green for a today the import never holds. The state rides
    // the totals (no names, no count — the rep view sends both flags, F29).
    var callState = teamCallDataState_(reps.some(function (rp) { return rp.hasCdrData; }), toDate,
      prevWorkdayIso_(Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd')));
    teamTotals.hasCallData = callState.hasCallData;
    teamTotals.callDataPending = callState.callDataPending;
    // FQ3 (cycle 26): the same question of the Transfer tab — a window in
    // which no listed rep has a transfer row has no transfer figure, and the
    // rail drew "Transfers 0" beside "Calls —".
    teamTotals.hasTransferData = reps.some(function (rp) { return rp.hasTransferData; });
    // M1 — the team's adjusted figures, by the same rule as each rep's.
    teamTotals.adjusted = metricsAdjusted_({ totalAnswered: teamTotals.answered, tttSeconds: teamTotals.tttSeconds },
      outboundMeta.available ? { placed: teamTotals.outboundPlaced, connected: teamTotals.outboundConnected, talkSec: teamTotals.outboundTalkSec } : null,
      teamTotals.intakeNotesPartial ? null : teamIntake);
    teamTotals.tttFormatted = cdrFmtHms_(teamTotals.tttSeconds);
    // F5 (cycle 16): the PER-REP coverage is already nulled when that rep's
    // Sheet failed (see the rep block above), but the TEAM total was computed
    // unconditionally from the understated sum — so the rail row said "partial"
    // while the hint four lines below it in the client rendered a confident
    // "Team-wide coverage below 80%" from the same contaminated number. A
    // coverage figure assembled from an incomplete numerator is not a coverage
    // figure (INV-129); noteCount still rides so the count itself is visible
    // beside its `noteCountPartial` warning.
    teamTotals.noteCoverage = teamTotals.noteCountPartial
      ? null : cnNoteCoverage_(teamTotals.noteCount, teamTotals.answered, teamTotals.noteFiller);
    // #5 — null (not 0) when the Transfer read failed or produced no calls:
    // a pct assembled without its denominator is not a pct (the INV-129 rule).
    teamTotals.transferPct = (transferMeta.available && teamTotals.transferCalls > 0)
      ? Math.round((teamTotals.transferred / teamTotals.transferCalls) * 1000) / 10 : null;

    reps.sort(function (a, b) { return a.repName.localeCompare(b.repName); });

    // Phase 2/4 — computed once so the by-queue and by-department views are
    // literally the same numbers folded two ways.
    var qRows = Object.keys(teamQueues).map(function (q) {
      return { queue: q, transferred: teamQueues[q].transferred,
               reps: Object.keys(teamQueues[q].reps).length };
    }).sort(function (a, b) { return b.transferred - a.transferred; });

    var teamResult = {
      from: from,
      to: toDate,
      date: from,
      reps: reps,
      teamTotals: teamTotals,
      unmatchedAgents: unmatchedAgents,
      rosterWithNoCdr: rosterWithNoCdr,
      // The actionable intersection of the two directions above — see
      // cdrLikelyNameMismatches_ for why neither list alone is a signal.
      likelyMismatches: cdrLikelyNameMismatches_(rosterWithNoCdr, unmatchedAgents),
      trend: trendData,
      queueSplit: (cdrResult.meta && cdrResult.meta.queueSplit) || null,   // 26post S3: how much of the window carries a split
      // Phase 2 — the "By queue" mode's rows, largest first, and the metadata
      // the client needs to tell "no transfer data" apart from "the read
      // failed" (INV-175).
      transferMeta: transferMeta,
      rangeTooLarge: from !== toDate && _cdrCacheOversize.length > 0,   // FO-26-74
      outboundMeta: outboundMeta,   // M1
      // DQ1: the marks could not be read this round, so "no partial days" on a
      // row is not known (g53). Managers only — the rep view does not carry it.
      partialDaysUnavailable: cdrPartialDaysDegraded_(),
      badgeMinCalls: AWARD_DAY_MIN_CALLS,   // 28post Batch 9: managers only, with the rows' day100
      queueRows: qRows,
      alertThreshold: ship.alertThreshold,   // #4 / H2 — see getMyMetrics
      alertBand: ship.alertBand,
      standardSource: ship.standardSource,

      // Phase 4 — the "By department" mode. Derived server-side from the same
      // qRows the by-queue mode uses, so the two views can never disagree.
      groupRows: groupQueueRows_(qRows, getCdrQueueGroups_()),
      meta: { rowsScanned: cdrResult.meta.rowsScanned, rowsMatched: cdrResult.meta.rowsMatched,
              columnWarning: cdrResult.meta.columnWarning, computeMs: Date.now() - t0 },
    };
    // Cache ONLY a fully-successful round (INV-129): a per-rep-Sheet failure
    // (noteCountPartial) or ANY transfer-read error would pin a degraded
    // aggregate as authoritative for the TTL. On a deployment with no Transfer
    // tab this endpoint simply stays uncached — the pre-cache behaviour.
    if (useTeamCache && !teamTotals.noteCountPartial && !transferMeta.error && !trendFailed && !(obRes.error && !obRes.steady) && !cdrPartialDaysDegraded_()) {   // DQ1: nor a round read without the marks
      try { teamMetricsCache.put(teamCacheKey, JSON.stringify(teamResult), CONFIG.CDR_CACHE_TTL || 300); }
      catch (_) { /* >100KB or transient — the cache is a convenience */ }
    }
    return callerEmp.isManager ? teamResult : teamMetricsRepView_(teamResult);
  } catch (err) { return { error: err.message }; }
}
/**
 * Lightweight ambient check: yesterday's team answer rate for the sidebar
 * badge. Manager-only. Returns { badge: { type, label, date } | null }.
 */
function getMetricsAmbient() {
  try {
    var emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { badge: null };

    var cache = CacheService.getScriptCache();
    // H2: the cutoff is the published dashboard standard. Threshold rides in
    // the cache key (INV-85 versioned-key discipline) so a republished
    // standard takes effect on the next poll instead of serving a badge
    // computed against the old cutoff for up to the TTL. No standard → no
    // badge, and the response SAYS so (never a hand-carried cutoff).
    var ambientStd = getCdrDashboardStandard_();
    var ambientThreshold = ambientStd.target;
    if (ambientThreshold == null) return { badge: null, unavailable: 'standard', standardSource: ambientStd.source };
    var ck = 'metrics_ambient_v2:' + ambientThreshold;
    var cached = cache.get(ck);
    if (cached) { try { return JSON.parse(cached); } catch (_) {} }

    // The badge day is the PREVIOUS WORKDAY before the manager-tz "today"
    // (F-35, 2026-09-17) -- the same prevWorkdayIso_ the rep's pending-tasks
    // card and the shift-stats overlay use, stepping over weekends AND the
    // company holidays (H1). Calendar-yesterday went silent every Sunday and
    // Monday (a weekend yesterday) and judged the morning after a holiday on
    // an empty CDR day. Manager tz, not the script's, so the date does not
    // drift near midnight / DST when the two differ.
    var now = new Date();
    var mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    var todayMgr = Utilities.formatDate(now, mgrTz, 'yyyy-MM-dd');
    var yIso = prevWorkdayIso_(todayMgr);
    if (!yIso) return { badge: null };

    var roster = getEmployeeRosterRows_();
    var names = [];
    for (var r = 1; r < roster.length; r++) {
      // C17-3 (cycle 17) — INV-183: this was the fifteenth roster walk, and
      // the one with NO inclusion guard at all (a shape the F3 tripwire's
      // banned-pattern scan can't see). An offboarded row (name kept, email
      // cleared) whose name still matches DQE history contaminated the team
      // answer rate behind the manager alert badge.
      if (!empRosterEmail_(roster[r])) continue;
      var n = String(roster[r][EMP.NAME]).trim();
      if (n) names.push(n);
    }

    // MET-3 (cycle 23): a CDR read that failed BESIDE an empty agents map
    // (meta.error) made "no badge" mean both "the team is fine" and "the call
    // data could not be read" — and that silence was cached. The M7 refusal
    // throws it into the catch below, which says so and caches nothing.
    var agents = cdrAgentsOrThrow_(getCdrAgentMetrics_(yIso, yIso, names));
    var totalAns = 0, totalMissed = 0, anyRung = false;
    Object.keys(agents).forEach(function (k) {
      totalAns += agents[k].totalAnswered;
      totalMissed += agents[k].totalMissed;
      if (agents[k].totalRung > 0) anyRung = true;
    });
    var pct = (anyRung && (totalAns + totalMissed) > 0) ? cdrAnswerPct_(totalAns, totalMissed) : null;   // H2
    var badge = (pct !== null && pct < ambientThreshold)
      ? { type: 'warn', label: pct + '%', date: yIso } : null;
    var out = { badge: badge, pctAnswered: pct, date: yIso, threshold: ambientThreshold };
    try { cache.put(ck, JSON.stringify(out), CONFIG.CDR_CACHE_TTL); } catch (_) {}
    return out;
  } catch (err) {
    // C17-3 — a permanently failing CDR read makes the badge's ABSENCE
    // indistinguishable from a healthy team (INV-187's reassuring-degradation
    // test). The badge surface has no error affordance, so the DESIGNATED
    // detector for a broken CDR read stays the Automation Health CDR card +
    // failure digest; this catch now at least logs instead of `catch (_)`.
    try { console.warn('getMetricsAmbient failed: ' + err.message); } catch (_) {}
    // MET-3: the payload now says so — `unavailable: 'cdr'` is UNKNOWN, and the
    // client keeps whatever badge it had (METUI-1). Never cached (this catch
    // returns before the put).
    return { badge: null, unavailable: 'cdr' };
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  INTAKE MODULE  —  PPD + PMD/PAP account-creation forms
//  Ported from the bound "form-generator" Apps Script. That reference copy was
//  DELETED in cycle 13 once the port was settled — it lives in git history at
//  incoming/form-generator/, last present as of commit 9586b29.
//  Web-app rewrite: the bound tool used the active sheet's cells as the form;
//  here each form is a web form whose answers arrive as a payload, render a
//  branded email (esc_'d throughout — closing the original's raw-interpolation
//  XSS hole), persist a PHI backup row to the Intake spreadsheet, and write a
//  PHI-free audit row. Two-stage (preview→send), bodyHash-guarded like the
//  Call Notes email flow (INV-41). The PPD recommendation engine
//  (intakeFilterRecommendations_) is server-authoritative + Node-tested.
// ════════════════════════════════════════════════════════════════════════════

/** Hourly rider (TRIGGER_GROUPS.runHourlyJobs; PF1, operator 2026-11-09) —
 *  after the daily CDR import, read the dashboard's three windows (yesterday,
 *  month to date, year to date) and the Stats page's default 30-day trend for
 *  the whole cohort once, so the first person to open the Dashboard or Stats
 *  does not wait for a year of call data. It does
 *  nothing while the CDR stamp is the one it last warmed (no data changed) and
 *  under the CDR test override. The windows are the ones getDashboardMetrics
 *  asks for in CONFIG.TIMEZONE's today; a rep in another timezone on another
 *  date reads their own window as before. Heartbeats before anything else. */
/** FO-28-17 — how many runs IN A ROW the time budget has cut short. One is a
 *  busy hour (F35); CDR_WARM_UNFINISHED_MAX of them is a read-ahead that does
 *  not finish, which nothing said: every run ended `idle`, so the job read OK
 *  while the same Stats windows opened slowly all day. Kept in the cache — a
 *  lost count starts again, late and never wrong. */
const CDR_WARM_UNFINISHED_KEY = 'cdr_warm_unfinished_v1';
const CDR_WARM_UNFINISHED_MAX = 4;
function cdrWarmUnfinished_(cache) {
  let n = 0;
  try { n = Number(cache.get(CDR_WARM_UNFINISHED_KEY)) || 0; } catch (e) { n = 0; }
  n++;
  try { cache.put(CDR_WARM_UNFINISHED_KEY, String(n), 21600); } catch (e) {}
  return n;
}
function warmCdrMetricsCache() {
  assertManagerCaller_('warmCdrMetricsCache');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('CdrCacheWarm', function () {
    stampDigestLastRun_('cdrWarm');
    if (typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID) return { outcome: automationOutcome_('idle') };
    // F25 (cycle 26): a deployment with NO CDR store has nothing to read
    // ahead — that is not a failure. It failed every hour (the stamp read
    // throws on the placeholder id), a red dot nobody could clear. `ok`, not
    // `idle`: it also clears a failure stamped before the store was removed.
    if (!storeConfigured_('CDR_SS_ID', CONFIG.CDR_SS_ID, false)) return { outcome: automationOutcome_('ok') };
    _cdrCacheOversize = [];
    var stamp = cdrDataStamp_();
    if (!stamp) return { outcome: automationOutcome_('failed', 'The CDR Report could not be read to check for new data.') };
    var cache = CacheService.getScriptCache();
    var last = null;
    try { last = cache.get(CDR_WARM_CACHE_KEY); } catch (e) { last = null; }
    // 26post S2: the Stats windows end on TODAY, so a new day is new work even
    // when the data has not changed — the marker is the stamp AND the days.
    var todayIso = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
    var statsTodays = [Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE, 'yyyy-MM-dd'), todayIso]
      .filter(function (d, i, a) { return a.indexOf(d) === i; });
    var marker = stamp + '|' + statsTodays.join(',');
    if (last === marker) return { outcome: automationOutcome_('idle') };
    var names = cdrCohortNames_(getEmployeeRosterRows_());
    var t0 = Date.now(), failed = [];
    DASHBOARD_PERIOD_KEYS.forEach(function (pk) {
      var range = dashboardPeriodRange_(pk, todayIso);
      if (!range) return;
      try {
        cdrAgentsOrThrow_(getCdrAgentMetrics_(range.from, range.to, names));
        // F25: the read getDashboardMetrics makes (the totals only), and a
        // MISSING Transfer tab is not a failed read — the tab is optional, and
        // treating it as one left the job "partial" every hour for ever.
        var tr = getCsrTransferPerRepDaily_(range.from, range.to, names, { aggregatesOnly: true });
        if (cdrWarmReadFailed_(tr && tr.meta)) throw new Error(tr.meta.error);
      } catch (e) { failed.push(pk + ': ' + e.message); }
    });
    // The Stats page's default view: the previous workday and its 30-day
    // trend, read the way getMyMetrics reads them (the window and the cohort).
    var statsDay = prevWorkdayIso_(todayIso);
    if (statsDay) {
      try {
        var sFrom = isoFromUtc_(new Date(new Date(statsDay + 'T12:00:00Z').getTime() - 29 * 86400000));
        var bd = getCdrDailyBreakdown_(sFrom, statsDay, names);
        if (bd && bd.error) throw new Error(bd.error);
        var str = getCsrTransferPerRepDaily_(sFrom, statsDay, names);
        if (cdrWarmReadFailed_(str && str.meta)) throw new Error(str.meta.error);
      } catch (e) { failed.push('stats: ' + e.message); }
    }
    // 26post S2 (operator 2026-12-09): the windows the Stats page asks for —
    // Team's Today / Yesterday / 7D / 30D and the Me ranges, which read the same
    // cohort windows — in the manager's day and the storage day. Bounded: a run
    // past the budget stops and says how many it left for the next hour.
    var statsWins = statsWarmWindows_(statsTodays, function (d) { return prevWorkdayIso_(d); });
    var skipped = 0;
    statsWins.forEach(function (w) {
      if (Date.now() - t0 > CDR_WARM_BUDGET_MS) { skipped++; return; }
      try {
        if (w.fam === 'daily') { var b = getCdrDailyBreakdown_(w.from, w.to, names); if (b && b.error) throw new Error(b.error); }
        else if (w.fam === 'dqe') cdrAgentsOrThrow_(getCdrAgentMetrics_(w.from, w.to, names));
        else if (w.fam === 'csrtq') { var q = getCsrTransferPerRepDaily_(w.from, w.to, names, { withQueues: true }); if (cdrWarmReadFailed_(q && q.meta)) throw new Error(q.meta.error); }
        else if (w.fam === 'ob') { var o = getCdrOutboundPerRep_(w.from, w.to, names); if (o && o.error && !o.steady) throw new Error(o.error); }
      } catch (e) { failed.push(w.fam + ' ' + w.from + '..' + w.to + ': ' + e.message); }
    });
    // F35 (Cycle 28): windows left for the next hour by the time budget are
    // not a failure — they were pushed onto `failed`, so every busy hour ended
    // `partial` and put the job on the health dot (g02). They are counted on
    // their own; the run ends `idle` below when that is all that happened.
    console.log('warmCdrMetricsCache: ' + DASHBOARD_PERIOD_KEYS.length + ' dashboard windows + the Stats trend + ' + (statsWins.length - skipped) + ' Stats windows, ' + (Date.now() - t0) + ' ms' + (skipped ? ', ' + skipped + ' left for the next run (time budget)' : '') + (failed.length ? ', failed ' + failed.join('; ') : ''));
    if (failed.length) {
      return { outcome: automationOutcome_('partial', 'Some call-data windows could not be read ahead: ' + failed.join('; ') +
        (skipped ? ' (and ' + skipped + ' Stats window(s) were left for the next run by the time budget)' : ''), failed) };
    }
    // Batch PD: a round read without the Partial Days marks is kept by no
    // reader (cdrPartialDaysDegraded_), so nothing was read ahead — said.
    if (cdrPartialDaysDegraded_()) {
      return { outcome: automationOutcome_('partial', 'The Partial Days tab could not be read, so the call-data windows read ahead were not kept.', ['Partial Days']) };
    }
    // F25: a window that was read but is too large to KEEP was not read ahead —
    // the next person still waits for it. Said, never "ok".
    if (_cdrCacheOversize.length) {
      var big = _cdrCacheOversize.map(function (o) { return o.what + ' (' + o.bytes + ' bytes)'; });
      return { outcome: automationOutcome_('partial', 'Some call-data windows were read but are too large to keep in the cache (100 KB each): ' + big.join('; '), big) };
    }
    // F35: nothing failed, but the budget left Stats windows unread. `idle` —
    // neither a failure nor a clean pass: an earlier failure stays stamped, and
    // the marker is NOT kept, so the next hour's run reads what is left (the
    // windows read now come back from the cache, so each run gets further).
    // FO-28-17: several unfinished runs in a row are not a busy hour any more.
    if (skipped) {
      const inRow = cdrWarmUnfinished_(cache);
      if (inRow >= CDR_WARM_UNFINISHED_MAX) {
        return { skipped: skipped, outcome: automationOutcome_('partial', 'The call-data read-ahead has run out of time ' + inRow + ' runs in a row: ' + skipped +
          ' Stats window(s) were left unread this time, so those open slowly.', ['Stats windows']) };
      }
    }
    if (skipped) return { skipped: skipped, outcome: automationOutcome_('idle', skipped + ' Stats window(s) left for the next run (time budget)') };
    try { cache.put(CDR_WARM_CACHE_KEY, marker, CDR_WINDOW_CACHE_TTL); cache.remove(CDR_WARM_UNFINISHED_KEY); } catch (e) {}
    return { outcome: automationOutcome_('ok') };
  });
}
/** PURE (Node-pinned) — 26post S2: the call-data windows the Stats page reads,
 *  for each "today" a viewer may be in (the client's presets: Today, the
 *  previous workday, 7D = today-6..today, 30D = today-29..today; a single day
 *  also reads its 30-day trend). Families: 'daily' (the per-day breakdown),
 *  'dqe' (the totals), 'csrtq' (transfers with queues), 'ob' (outbound) — each
 *  read with the cohort list, so getTeamMetrics and getMyMetricsRange hit the
 *  same keys. Deduplicated; `prevFn` is the previous-workday rule. */
function statsWarmWindows_(todays, prevFn) {
  var out = [], seen = {};
  var iso = function (t) { return isoFromUtc_(new Date(t)); };
  var back = function (d, n) { return iso(Date.parse(d + 'T12:00:00Z') - n * 86400000); };
  var add = function (fam, from, to) { var k = fam + ':' + from + ':' + to; if (seen[k]) return; seen[k] = 1; out.push({ fam: fam, from: from, to: to }); };
  var four = function (from, to) { add('daily', from, to); add('dqe', from, to); add('csrtq', from, to); add('ob', from, to); };
  (todays || []).forEach(function (t) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(t || ''))) return;
    var days = [t];
    var yd = prevFn ? prevFn(t) : '';
    if (yd) days.push(yd);
    days.forEach(function (d) { add('daily', back(d, 29), d); add('dqe', d, d); add('csrtq', d, d); add('ob', d, d); });
    four(back(t, 6), t);
    four(back(t, 29), t);
  });
  return out;
}
/** PURE (Node-pinned; cycle 26 F25) — did a Transfer read FAIL, for the
 *  read-ahead's purposes? An error, unless it is only the optional tab that
 *  is not there. */
function cdrWarmReadFailed_(meta) {
  return !!(meta && meta.error && !meta.missingTab);
}
// ════════════════════════════════════════════════════════════════════════════
//  28post Batch 9 (operator 2026-12-22) — TEAM BADGES
//  The monthly Most answered badge and the Positive review badge are the whole
//  team's to see (name, kind, month — never the winner's number); a 100% day is
//  its holder's and the managers'. Kept in the append-only AWARD_TAB.
// ════════════════════════════════════════════════════════════════════════════
/** PURE (Node-pinned) — THE 100% day rule, for the hourly job and the Team
 *  table alike: enough answered calls, and not one missed. Never the rounded
 *  rate — 299 of 300 rounds to 100. */
function awardDay100_(answered, missed) {
  return Number(answered) >= AWARD_DAY_MIN_CALLS && missed != null && Number(missed) === 0;
}
/** PURE — one badge's identity in the tab. */
function awardKey_(a) { return [a.empId, a.kind, a.period, a.ref || ''].join('|'); }
/** PURE (Node-pinned) — the tab's rows → {live: [badges held], keys: {every
 *  badge ever written}}. The latest row per badge wins, so one taken back is
 *  not live; it stays in `keys`, so the hourly job never gives it again. A row
 *  that is not a badge (a hand edit, an unknown kind) is not read. */
function awardsParse_(rows) {
  const last = {}, keys = {};
  for (let i = 1; i < (rows || []).length; i++) {
    const r = rows[i], cell = function (j) { return String(r[j] == null ? '' : r[j]).trim(); };
    const a = { empId: cell(0), kind: cell(1), period: cell(2), count: Number(cell(4)) || 0, ref: cell(5), at: Number(cell(7)) || 0, state: cell(3).toLowerCase() };
    const shape = a.kind === 'monthTop' ? /^\d{4}-\d{2}$/ : (a.kind === 'day100' || a.kind === 'review') ? /^\d{4}-\d{2}-\d{2}$/ : null;
    if (!a.empId || !shape || !shape.test(a.period)) continue;
    keys[awardKey_(a)] = true;
    last[awardKey_(a)] = a;
  }
  const live = Object.keys(last).map(function (k) { return last[k]; }).filter(function (a) { return a.state === 'given'; });
  live.forEach(function (a) { delete a.state; });
  return { live: live, keys: keys };
}
/** The tab, read. No tab yet is "no badges"; a failed read THROWS — a caller
 *  says so, never "nobody has one" (g128). */
function awardsRead_() {
  const sh = getAdpSS_().getSheetByName(AWARD_TAB);
  return awardsParse_(sh ? sh.getDataRange().getValues() : []);
}
/** Append badge rows. The caller HOLDS the ScriptLock (appendRowsTextSafe_). */
function awardsAppendLocked_(list, by) {
  if (!list || !list.length) return 0;
  const ss = getAdpSS_();
  let sh = ss.getSheetByName(AWARD_TAB);
  if (!sh) {
    sh = ss.insertSheet(AWARD_TAB);
    appendRowsTextSafe_(sh, [AWARD_HEADERS], AWARD_TEXT_IDX);
    sh.setFrozenRows(1);
  }
  const at = String(Date.now());
  appendRowsTextSafe_(sh, list.map(function (a) {
    return [a.empId, a.kind, a.period, a.state || 'given', a.count ? String(a.count) : '', a.ref || '', String(by || ''), at];
  }), AWARD_TEXT_IDX);
  try { CacheService.getScriptCache().put(AWARD_GEN_CACHE_KEY, at, 21600); } catch (e) { /* the views' own ten minutes answer */ }
  return list.length;
}
/** PURE (Node-pinned) — roster name → employee id, for the names a badge can be
 *  given to: people with a sign-in (g03). A name two people share is neither's —
 *  the call data cannot say whose the calls were. */
function awardNameIds_(roster) {
  const out = {}, twice = {};
  for (let r = 1; r < (roster || []).length; r++) {
    const nm = String(roster[r][EMP.NAME] || '').trim(), id = String(roster[r][EMP.ID] || '').trim();
    if (!nm || !id || !empRosterEmail_(roster[r])) continue;
    if (out[nm]) twice[nm] = true;
    out[nm] = id;
  }
  Object.keys(twice).forEach(function (nm) { delete out[nm]; });
  return out;
}
/** PURE (Node-pinned) — the 100% days in a per-rep-per-day matrix that have not
 *  been given yet. Only days BEFORE today: today's calls are still coming in. */
function awardDaysDue_(perRepDaily, ids, keys, todayIso) {
  const out = [];
  Object.keys(perRepDaily || {}).sort().forEach(function (d) {
    if (!(d < todayIso)) return;
    Object.keys(perRepDaily[d]).sort().forEach(function (nm) {
      const p = perRepDaily[d][nm];
      if (!ids[nm] || !awardDay100_(p.answered, p.missed)) return;
      const a = { empId: ids[nm], kind: 'day100', period: d, count: Number(p.answered) };
      if (!keys[awardKey_(a)]) out.push(a);
    });
  });
  return out;
}
/** PURE (Node-pinned) — the month's most answered: the RAW total (operator
 *  2026-12-22), everyone tied for it. [] when nobody answered a call. */
function awardMonthWinners_(agents, ids, month) {
  let best = 0;
  const n = function (nm) { return Number((agents[nm] || {}).totalAnswered) || 0; };
  const names = Object.keys(agents || {}).filter(function (nm) { return !!ids[nm]; }).sort();
  names.forEach(function (nm) { best = Math.max(best, n(nm)); });
  if (!best) return [];
  return names.filter(function (nm) { return n(nm) === best; })
    .map(function (nm) { return { empId: ids[nm], kind: 'monthTop', period: month, count: best }; });
}
/** PURE (Node-pinned) — the months whose winner may be named now. Last month
 *  closes when a call of THIS month is in the data (its last day is in by
 *  then); the month before it is asked too, so a job that was down over a
 *  month's end catches up. A month with a winner is never asked again. */
function awardMonthsOwed_(todayIso, datesWithCalls, keys) {
  const first = String(todayIso || '').slice(0, 8) + '01';
  const back = function (iso) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(0); return isoFromUtc_(d); };
  const prevEnd = back(first), olderEnd = back(prevEnd.slice(0, 8) + '01');
  const done = {};
  Object.keys(keys || {}).forEach(function (k) { const p = k.split('|'); if (p[1] === 'monthTop') done[p[2]] = true; });
  const closed = (datesWithCalls || []).some(function (d) { return d >= first; });
  return [olderEnd].concat(closed ? [prevEnd] : [])
    .map(function (end) { return { month: end.slice(0, 7), from: end.slice(0, 8) + '01', to: end }; })
    .filter(function (m) { return !done[m.month]; });
}
/** Trigger job (28post Batch 9; rides runHourlyJobs): give the 100% day and
 *  Most answered badges the call data has earned. Idle while the call data and
 *  the day are the ones it last worked through. Nothing is written unless a
 *  badge is owed, and what is owed is asked again under the lock. Mails nobody. */
function awardTeamBadges() {
  assertManagerCaller_('awardTeamBadges');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('TeamBadges', function () {
    stampDigestLastRun_('teamBadges');
    if (typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID) return { outcome: automationOutcome_('idle') };
    if (!storeConfigured_('CDR_SS_ID', CONFIG.CDR_SS_ID, false)) return { outcome: automationOutcome_('ok') };   // F25: no call data here is not a failure
    const stamp = cdrDataStamp_();
    if (!stamp) return { outcome: automationOutcome_('failed', 'The CDR Report could not be read, so no badges were looked for.') };
    const todayIso = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const cache = CacheService.getScriptCache(), marker = stamp + '|' + todayIso;
    let seen = null;
    try { seen = cache.get(AWARD_SEEN_CACHE_KEY); } catch (e) { seen = null; }
    if (seen === marker) return { outcome: automationOutcome_('idle') };
    const roster = getEmployeeRosterRows_(), names = cdrCohortNames_(roster), ids = awardNameIds_(roster);
    const ago = function (n) { return isoFromUtc_(new Date(Date.parse(todayIso + 'T12:00:00Z') - n * 86400000)); };
    const bd = getCdrDailyBreakdown_(ago(AWARD_DAY_WINDOW_DAYS), ago(1), names);
    if (!bd || bd.error) throw new Error((bd && bd.error) || 'the call data could not be read');
    const keys = awardsRead_().keys;
    let due = awardDaysDue_(bd.perRepDaily, ids, keys, todayIso);
    awardMonthsOwed_(todayIso, Object.keys(bd.daily || {}), keys).forEach(function (m) {
      due = due.concat(awardMonthWinners_(cdrAgentsOrThrow_(getCdrAgentMetrics_(m.from, m.to, names)), ids, m.month));
    });
    let given = 0;
    if (due.length) {
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) return { outcome: automationOutcome_('idle', 'busy — the next hour gives them') };
      try {
        const now = awardsRead_().keys;
        given = awardsAppendLocked_(due.filter(function (a) { return !now[awardKey_(a)]; }), 'auto');
      } finally { lock.releaseLock(); }
    }
    try { cache.put(AWARD_SEEN_CACHE_KEY, marker, 21600); } catch (e) { /* the next hour looks again */ }
    return { given: given, outcome: automationOutcome_('ok') };
  });
}
/** Give the Positive review badge with a Praise item (createCoaching holds the
 *  lock). Ref is the item, so voiding it finds the badge again. */
function awardReviewLocked_(empId, dateIso, coachId, by) {
  return awardsAppendLocked_([{ empId: empId, kind: 'review', period: dateIso, ref: coachId }], by);
}
/** Take back the badge a Praise item gave (voidCoaching holds the lock). True
 *  when there was one. */
function awardReviewWithdrawLocked_(coachId, by) {
  const held = awardsRead_().live.filter(function (a) { return a.kind === 'review' && a.ref === coachId; });
  held.forEach(function (a) { a.state = 'withdrawn'; });
  return awardsAppendLocked_(held, by) > 0;
}
/** {coachId: true} for the Praise items that gave a badge still held, or null
 *  when the tab could not be read (the cards then say nothing about badges). */
function awardReviewRefs_() {
  try {
    const out = {};
    awardsRead_().live.forEach(function (a) { if (a.kind === 'review' && a.ref) out[a.ref] = true; });
    return out;
  } catch (e) { console.warn('awardReviewRefs_: ' + ((e && e.message) || e)); return null; }
}
/** PURE (Node-pinned) — what one person is sent: their own badges in full, and
 *  the TEAM's as name, kind and month alone, with `times` when one month
 *  brought someone more than one review. A teammate's 100% days are never in
 *  it, nor anyone's call count (INV-124). Most answered shows until the next
 *  month's winner is named; a review badge to the end of its month. `past` is
 *  every other month's most answered, newest first: names, and how many of
 *  that month's winners have left (`left`), so no month is silently missing.
 *  `notes` is every badge of THEIRS given in the last AWARD_NEWS_DAYS, by when
 *  it was given and not by the day it is for (late call data is news too); the
 *  page leaves out the ones its person has put away. */
function awardsViewFor_(live, empId, idNames, todayIso, nowMs) {
  const month = String(todayIso).slice(0, 7);
  const mine = function (kind) {
    return live.filter(function (a) { return a.empId === empId && a.kind === kind; })
      .sort(function (a, b) { return a.period < b.period ? 1 : a.period > b.period ? -1 : 0; });
  };
  const list = function (rows) { return { total: rows.length, items: rows.slice(0, AWARD_LIST_MAX).map(function (a) { return a.count ? { period: a.period, count: a.count } : { period: a.period }; }) }; };
  const days = mine('day100');
  const inMonth = function (m) { return days.filter(function (a) { return a.period.slice(0, 7) === m; }).length; };
  let lastMonth = '';
  live.forEach(function (a) { if (a.kind === 'monthTop' && a.period > lastMonth) lastMonth = a.period; });
  const seen = {}, team = [], past = {};
  live.forEach(function (a) {
    const m = a.period.slice(0, 7), k = a.kind + '|' + a.empId;
    const shows = (a.kind === 'monthTop' && a.period === lastMonth) || (a.kind === 'review' && m === month);
    if (!shows || !idNames[a.empId]) return;
    if (seen[k]) { if (a.kind === 'review') seen[k].times = (seen[k].times || 1) + 1; return; }
    seen[k] = { name: idNames[a.empId], isSelf: a.empId === empId, kind: a.kind, month: m };
    team.push(seen[k]);
  });
  const named = team.some(function (a) { return a.kind === 'monthTop'; }) ? lastMonth : '';
  live.forEach(function (a) {
    if (a.kind !== 'monthTop' || a.period === named) return;
    const p = past[a.period] || (past[a.period] = { month: a.period, names: [], left: 0 });
    if (idNames[a.empId]) p.names.push(idNames[a.empId]); else p.left++;
  });
  team.sort(function (a, b) { return a.kind !== b.kind ? (a.kind === 'monthTop' ? -1 : 1) : a.name.localeCompare(b.name); });
  const day = list(days);
  day.thisMonth = inMonth(month);
  return {
    minCalls: AWARD_DAY_MIN_CALLS, todayIso: todayIso,
    mine: { day100: day, monthTop: list(mine('monthTop')), review: list(mine('review')) },
    team: team,
    past: Object.keys(past).sort().reverse().slice(0, AWARD_LIST_MAX).map(function (m) { past[m].names.sort(); return past[m]; }),
    notes: days.concat(mine('monthTop'), mine('review')).filter(function (a) { return a.at > nowMs - AWARD_NEWS_DAYS * 86400000; }).map(function (a) {
      const n = { kind: a.kind, period: a.period, at: a.at };
      if (a.count) n.count = a.count;
      // Which 100% day of its month it was, whatever has come after it.
      if (a.kind === 'day100') n.nth = days.filter(function (d) { return d.period.slice(0, 7) === a.period.slice(0, 7) && d.period <= a.period; }).length;
      return n;
    }),
  };
}
/** PURE — employee id → name, for the people a badge is shown for: those with
 *  a sign-in (g03). */
function awardIdNames_(roster) {
  const names = {};
  for (let r = 1; r < (roster || []).length; r++) {
    if (empRosterEmail_(roster[r])) names[String(roster[r][EMP.ID] || '').trim()] = String(roster[r][EMP.NAME] || '').trim();
  }
  return names;
}
/** PURE (Node-pinned) — the managers' summary: per person with a badge, how
 *  many of each kind fall in the dates (`n`) and how many they hold in all
 *  (`total`). A month's winner counts on the month's LAST day, so a month half
 *  in the dates is not half a win. People who have left are a count (`left`). */
function awardsSummaryFor_(live, idNames, from, to) {
  const by = {}, left = {};
  live.forEach(function (a) {
    if (!idNames[a.empId]) { left[a.empId] = true; return; }
    const row = by[a.empId] || (by[a.empId] = { name: idNames[a.empId], n: 0, all: 0,
      day100: { n: 0, total: 0 }, monthTop: { n: 0, total: 0 }, review: { n: 0, total: 0 } });
    const day = a.kind === 'monthTop' ? isoFromUtc_(new Date(Date.UTC(+a.period.slice(0, 4), +a.period.slice(5, 7), 0, 12))) : a.period;
    row[a.kind].total++; row.all++;
    if (day >= from && day <= to) { row[a.kind].n++; row.n++; }
  });
  const rows = Object.keys(by).map(function (id) { return by[id]; })
    .sort(function (a, b) { return b.n - a.n || b.all - a.all || a.name.localeCompare(b.name); });
  return { from: from, to: to, rows: rows, left: Object.keys(left).length };
}
/** Manager-gated, read-only: everyone's badge counts over the Stats → Team
 *  dates. A tab that cannot be read is an error, never an empty table (g128). */
function getTeamBadgeSummary(from, to) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const iso = /^\d{4}-\d{2}-\d{2}$/;
    if (!iso.test(String(from || '')) || !iso.test(String(to || '')) || from > to) return { error: 'Invalid dates (expected yyyy-MM-dd, the start first).' };
    return awardsSummaryFor_(awardsRead_().live, awardIdNames_(getEmployeeRosterRows_()), from, to);
  } catch (err) { return { error: 'The badges could not be read: ' + err.message }; }
}
/** Rep-callable, caller-identified, read-only: awardsViewFor_ over the tab. */
function getTeamBadges() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Your account is not registered.' };
    const todayIso = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const cache = CacheService.getScriptCache();
    let gen = '', hit = null;
    // v3: `notes`, the holder's new badges (g157)
    try { gen = cache.get(AWARD_GEN_CACHE_KEY) || '0'; hit = cache.get('team_badges_v3:' + gen + ':' + todayIso + ':' + emp.id); } catch (e) { gen = ''; }
    if (hit) return JSON.parse(hit);
    const view = awardsViewFor_(awardsRead_().live, emp.id, awardIdNames_(getEmployeeRosterRows_()), todayIso, Date.now());
    if (gen) { try { cache.put('team_badges_v3:' + gen + ':' + todayIso + ':' + emp.id, JSON.stringify(view), AWARD_VIEW_CACHE_SEC); } catch (e) { /* a convenience */ } }
    return view;
  } catch (err) { return { error: 'The badges could not be read: ' + err.message }; }
}
