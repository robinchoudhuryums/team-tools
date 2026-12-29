// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 60_intake.js
//  Intake: the PPD recommendation engine, the account forms and their emails.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/** The intake-feedback collection page (?intakefb=<submissionId>&ft=<type>).
 *  A tiny signed-in page: textarea + one button wired to submitIntakeFeedback
 *  via google.script.run (the same bridge every doGet-served page gets). The
 *  ids are injected with the <?!= JSON …?> XSS discipline of INV-78 — here as
 *  plain string building, so both values are JSON-encoded + <-escaped. */
function serveIntakeFeedbackPage_(submissionId, formType) {
  const P = CN_EMAIL_PALETTE;
  const idJs = JSON.stringify(String(submissionId || '').slice(0, 64)).replace(/</g, '\\u003c');
  const ftJs = JSON.stringify(String(formType || '').slice(0, 8)).replace(/</g, '\\u003c');
  const html =
    '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Intake feedback</title></head><body style="margin:0;background:' + P.paper + ';">' +
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:48px auto;padding:28px;background:#ffffff;border:1px solid ' + P.line + ';border-radius:12px;color:' + P.ink + ';">' +
      '<h2 style="font-size:19px;margin:0 0 6px;color:' + P.brand + ';">Feedback on this recommendation</h2>' +
      '<p style="font-size:13px;color:' + P.muted + ';margin:0 0 16px;">Goes to the team that tunes the intake recommendation logic, attached to this exact submission. Please don\u2019t paste patient details beyond what\u2019s needed.</p>' +
      '<textarea id="fb" rows="6" maxlength="4000" style="width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:10px 12px;border:1px solid ' + P.line + ';border-radius:8px;" placeholder="What looked wrong, and what you expected\u2026"></textarea>' +
      '<div style="margin-top:14px;display:flex;align-items:center;gap:12px;">' +
        '<button id="send" style="background:' + P.accent + ';color:#fff;border:0;border-radius:8px;padding:10px 20px;font-size:14px;font-weight:600;cursor:pointer;">Send feedback</button>' +
        '<span id="msg" style="font-size:12px;color:' + P.muted + ';"></span>' +
      '</div>' +
      '<p style="font-size:11px;color:' + P.muted + ';margin-top:20px;">UMS Team Tools \u00b7 Intake</p>' +
    '</div>' +
    '<script>' +
      'var SUB_ID = ' + idJs + ', FORM_TYPE = ' + ftJs + ';' +
      'document.getElementById("send").onclick = function () {' +
        'var btn = this, msg = document.getElementById("msg");' +
        'var text = document.getElementById("fb").value;' +
        'if (!text.trim()) { msg.textContent = "Type the feedback first."; return; }' +
        'btn.disabled = true; msg.textContent = "Sending\u2026";' +
        'google.script.run.withSuccessHandler(function (res) {' +
          'if (res && res.success) { msg.textContent = "Sent \u2014 thank you. You can close this tab."; }' +
          'else { btn.disabled = false; msg.textContent = (res && res.error) || "Could not send \u2014 try again."; }' +
        '}).withFailureHandler(function (err) {' +
          'btn.disabled = false; msg.textContent = (err && err.message) || "Could not send \u2014 try again.";' +
        '}).submitIntakeFeedback(SUB_ID, FORM_TYPE, text);' +
      '};' +
    '</scr' + 'ipt></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Intake feedback')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
/** Operator 2026-08-25 (batch 6) — count the rep's INTAKE-flagged notes in a
 *  range: rows whose SubformData carries `intakeType` (set by the intake
 *  auto-log, INV-143's bounded enum — ppd/pmd/pap). The DATA already existed;
 *  this makes it countable so long intake calls are EXPLAINABLE next to ATT
 *  instead of silently inflating it. Per-call CDR attribution does NOT exist
 *  (DQE is one row per agent+date — the settled cycle-14 Phase 0 fact), so
 *  this is deliberately a COUNT beside the KPI, never a modeled "adjusted
 *  ATT" — an invented subtraction would be presented as data (INV-187).
 *  Same outcome contract as cnCountNotesResult_: {count, unavailable,
 *  unenrolled} — a failed read is never a confident 0. 2-column bounded read
 *  (the taxonomy pattern) + a substring pre-filter before any JSON.parse. */
/** PURE (Node-pinned) — does this note's SubformData count as an INTAKE
 *  CALL? It carries an intakeType, and it is not the note of an amended send
 *  (cycle 26 DQ2): correcting a form already sent is not a new call, so it is
 *  neither counted nor timed. A note saved before DQ2 has no mark and counts
 *  as it always did. */
function cnIntakeNoteCounts_(sd) {
  return !!(sd && sd.intakeType && sd.intakeAmend !== true);
}
function cnCountIntakeNotesResult_(emp, from, to) {
  return cnRepWindowCounts_(emp, from, to).intake;   // 26post S2: one read serves both counts
}
/** Pure (Node-pinned) — bucket submission timestamps into trailing calendar
 *  months. tsByType = {PPD: [ts...], PMD: [...], PAP: [...]}; months = how
 *  many trailing months incl. the current (todayIso anchors the newest).
 *  Returns newest-first rows {month:'yyyy-MM', ppd, pmd, pap, total}. */
function intakeVolumeBuckets_(tsByType, months, todayIso) {
  const out = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(todayIso || ''))) return out;
  let y = parseInt(todayIso.slice(0, 4), 10), m = parseInt(todayIso.slice(5, 7), 10);
  const keys = [];
  for (let i = 0; i < months; i++) {
    keys.push(y + '-' + String(m).padStart(2, '0'));
    m--; if (m < 1) { m = 12; y--; }
  }
  keys.forEach(function (mk) {
    const row = { month: mk, ppd: 0, pmd: 0, pap: 0, total: 0 };
    ['PPD', 'PMD', 'PAP'].forEach(function (ft) {
      ((tsByType || {})[ft] || []).forEach(function (ts) {
        if (String(ts || '').slice(0, 7) === mk) { row[ft.toLowerCase()]++; row.total++; }
      });
    });
    out.push(row);
  });
  return out;
}
/** Pure (Node-pinned) — cycle 25 F43: has a block of submission stamps read
 *  back PAST the window's first month? Rows are appended at submit, so once a
 *  block holds a stamp older than `firstMonth` ('yyyy-MM') the rows above it
 *  are older still and the window is covered. Unreadable stamps prove nothing. */
function intakeVolumeReachesBack_(tsList, firstMonth) {
  return (tsList || []).some(function (ts) {
    const mk = String(ts || '').slice(0, 7);
    return /^\d{4}-\d{2}$/.test(mk) && mk < firstMonth;
  });
}
function getIntakeVolumeStats() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const today = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE, 'yyyy-MM-dd');
    const keys = intakeVolumeBuckets_({}, INTAKE_VOLUME_MONTHS, today);
    const firstMonth = keys.length ? keys[keys.length - 1].month : '';
    const tsByType = {};
    const failed = [];
    const truncated = [];
    INTAKE_FORM_TYPES_.forEach(function (ft) {
      try {
        const sheet = getIntakeSubmissionSheet_(ft);
        const last = sheet.getLastRow();
        tsByType[ft] = [];
        // F43: read back block by block until the stamps pass the window's
        // first month — one 4,000-row tail silently dropped the oldest months
        // of a busy tab. Past the block cap the type is NAMED, never short.
        let end = last;
        for (let blocks = 0; end >= 2; blocks++) {
          if (blocks >= INTAKE_VOLUME_SCAN_BLOCKS) { truncated.push(ft); break; }
          const start = Math.max(2, end - INTAKE_VOLUME_SCAN_MAX + 1);
          const block = sheet.getRange(start, 2, end - start + 1, 1).getValues()
            .map(function (r) { return intakeTsString_(r[0]); });
          tsByType[ft] = block.concat(tsByType[ft]);
          end = start - 1;
          if (intakeVolumeReachesBack_(block, firstMonth)) break;
        }
      } catch (e) { failed.push(ft); }
    });
    return {
      months: intakeVolumeBuckets_(tsByType, INTAKE_VOLUME_MONTHS, today),
      failedTypes: failed,   // INV-187: an unreadable tab is named, never a silent 0 column
      truncatedTypes: truncated,   // F43: a tab read short of the window is named too
    };
  } catch (err) { return { error: err.message }; }
}
function getIntakeSS_() {
  if (typeof _TEST_OVERRIDE_INTAKE_SS_ID !== 'undefined' && _TEST_OVERRIDE_INTAKE_SS_ID) {
    // Test override is never memoized (fixture identity can change mid-run).
    return SpreadsheetApp.openById(_TEST_OVERRIDE_INTAKE_SS_ID);
  }
  // Cycle-11 L-12: memoized per execution — the cycle-9 L-3 getAdpSS_ pattern.
  // intakeTsString_ calls this PER COERCED CELL, so intakeListMySubmissions
  // was up to ~100 un-memoized openById round-trips per Sent-tab open.
  if (_intakeSsMemo) return _intakeSsMemo;
  const id = PropertiesService.getScriptProperties().getProperty('INTAKE_SS_ID') || CONFIG.INTAKE.SS_ID;
  _intakeSsMemo = SpreadsheetApp.openById(id);
  return _intakeSsMemo;
}
function getIntakeSalesEmail_()     { return PropertiesService.getScriptProperties().getProperty('INTAKE_SALES_EMAIL')      || CONFIG.INTAKE.SALES_EMAIL; }
function getIntakeSleepEmail_()     { return PropertiesService.getScriptProperties().getProperty('INTAKE_SLEEP_EMAIL')      || CONFIG.INTAKE.SLEEP_EMAIL; }
function getIntakeBccEmail_()       { return PropertiesService.getScriptProperties().getProperty('INTAKE_BCC_EMAIL')        || CONFIG.INTAKE.BCC_EMAIL; }
function getIntakeAllAgentsEmail_() { return PropertiesService.getScriptProperties().getProperty('INTAKE_ALL_AGENTS_EMAIL') || CONFIG.INTAKE.ALL_AGENTS_EMAIL; }
// Returns the raw 2D Offerings rows [features, hcpcs, weightCap, seatType,
// pdfLink, imageUrl] (A2:F) — the exact shape the ported engine expects.
function getIntakeOfferings_() {
  if (_intakeOfferingsCache) return _intakeOfferingsCache;
  const sheet = getIntakeSS_().getSheetByName(CONFIG.INTAKE.OFFERINGS_TAB);
  if (!sheet) throw new Error('Offerings tab "' + CONFIG.INTAKE.OFFERINGS_TAB + '" not found in the Intake spreadsheet.');
  const last = sheet.getLastRow();
  _intakeOfferingsCache = last < 2 ? [] : sheet.getRange(2, 1, last - 1, 6).getValues();
  return _intakeOfferingsCache;
}
/** F9 (cycle 16) — PURE catalog validator over the raw Offerings rows.
 *
 *  WHY THIS EXISTS: the PPD engine's correctness depends on an
 *  operator-maintained spreadsheet, and nothing anywhere checked its shape. The
 *  F9 fix makes a product with an unreadable weight capacity fail CLOSED (it is
 *  excluded rather than treated as unlimited), which is the safe direction —
 *  but on its own it turns a data-entry slip into a chair that silently stops
 *  being recommended, with no way for the operator to find out. This names the
 *  offending rows.
 *
 *  Checks only what the ENGINE actually reads, and only what is objectively
 *  wrong — never taste. `severity: 'error'` means the row cannot be recommended
 *  at all; 'warn' means it still works but is probably not what was intended.
 *  Row numbers are 1-based SHEET rows (the A2:F read starts at row 2) so the
 *  operator can jump straight to the cell. PHI-free by construction — the
 *  Offerings catalog is product data. */
/** PURE (I2, cycle 22) — what a catalog seat-type cell OFFERS, read WORD BY
 *  WORD. The engine used to test for the LETTER 's' anywhere in the cell, so
 *  "Captain Seat" (it contains an s) read as a solid seat and passed the
 *  clinical solid-seat gate. A word is solid ('s', 'solid'), captain ('c',
 *  'captain', "captain's"), or filler ('seat', 'seats', 'and', 'or'); anything
 *  else is UNKNOWN and named by the catalog validator. The client's catalog
 *  browse filter is the twin `intakeSeatKindsClient_` (pinned to agree). */
function intakeSeatKinds_(cell) {
  const words = String(cell == null ? '' : cell).toLowerCase().replace(/['\u2019]/g, '').split(/[^a-z]+/).filter(Boolean);
  const out = { solid: false, captain: false, unknown: [] };
  // INT2-1 (cycle 23): a NEGATION cancels the seat word after it. "Not solid"
  // and "Sling (no solid)" read as SOLID — the engine dropped the unknown word
  // and kept "solid" — so a spinal-curvature patient was recommended a sling
  // seat as "Solid Seat indicated", while the validator said the row matched
  // no seat branch. The negation is not an unknown word (it was understood).
  let negated = false;
  words.forEach(function (w) {
    if (w === 'not' || w === 'no' || w === 'non' || w === 'without') { negated = true; return; }
    if (w === 's' || w === 'solid') { if (!negated) out.solid = true; }
    else if (w === 'c' || w === 'captain' || w === 'captains') { if (!negated) out.captain = true; }
    else if (w === 'seat' || w === 'seats' || w === 'and' || w === 'or') return;
    else out.unknown.push(w);
    negated = false;
  });
  return out;
}
/** The HCPCS codes the engine treats as solid-seat whatever the seat cell says
 *  — ONE list, read by the engine and the catalog validator (I6). */
function intakeInherentlySolidCodes_() {
  return [
    'K0822', 'K0824', 'K0826', 'K0828',
    'K0835', 'K0837', 'K0839',
    'K0840', 'K0841', 'K0843',
    'K0848', 'K0849', 'K0850', 'K0851',
    'K0856', 'K0857', 'K0858', 'K0859',
    'K0861', 'K0862', 'K0863', 'K0864',
  ];
}
/** PURE (I3, cycle 22) — the patient weight from a free-text answer: the FIRST
 *  number in it. The old read stripped every non-digit, so "250-260" became
 *  250260 lbs and no chair matched. `unreadable` = the rep typed something
 *  but it holds no number — reported as a decision factor, never silent. */
/*  INT2-2 (cycle 23): read by UNIT, never by first number. "120 kg" read as
 *  120 lbs (a 2.2x under-read: chairs too weak for the patient passed the
 *  capacity filter, and the mobile-home "K0821 only (<285)" rule fired), and
 *  "5'6\", 250" read as 5 lbs — both with `unreadable` false, so the I3
 *  warning never showed. Now a height (5'6", 5 ft 6 in, 66 in, 168 cm) is not
 *  a weight; a number WITH a unit wins (kg converts to lbs); one bare number,
 *  or a range ("250-260", its first number), is lbs — the field's own unit;
 *  and several bare numbers that are not a range are UNREADABLE — a named
 *  decision factor, never a guess (g156). */
function intakeParseWeight_(text) {
  const t = String(text == null ? '' : text).trim();
  if (!t) return { lbs: 0, unreadable: false, raw: t, unit: '', value: 0 };
  let s = t.toLowerCase().replace(/,(?=\d{3}\b)/g, '');
  s = s.replace(/\d+(?:\.\d+)?\s*(?:'|\u2019|ft\b|feet\b|foot\b)\s*(?:\d+(?:\.\d+)?\s*(?:"|\u201d|''|in\b|inch(?:es)?\b)?)?/g, ' ')
       .replace(/\d+(?:\.\d+)?\s*(?:"|\u201d|in\b|inch(?:es)?\b|cm\b|centimet(?:er|re)s?\b)/g, ' ');
  const nums = [];
  const re = /(\d+(?:\.\d+)?)\s*(kilograms?|kilos?|kgs?|pounds?|lbs?|#)?/g;
  let m;
  while ((m = re.exec(s))) {
    nums.push({ v: parseFloat(m[1]), unit: m[2] ? (/^k/.test(m[2]) ? 'kg' : 'lb') : '', start: m.index, end: re.lastIndex });
  }
  let pick = null;
  for (let i = 0; i < nums.length && !pick; i++) if (nums[i].unit) pick = nums[i];
  if (!pick && nums.length === 1) pick = nums[0];
  if (!pick && nums.length === 2 && /^\s*(?:-|\u2013|\u2014|to)\s*$/.test(s.slice(nums[0].end, nums[1].start))) pick = nums[0];
  const value = pick ? pick.v : 0;
  const lbs = !pick ? 0 : (pick.unit === 'kg' ? Math.round(value * 2.20462 * 10) / 10 : value);
  const ok = isFinite(lbs) && lbs > 0;
  // Batch 11: a number outside the weights the catalog serves is a typo or a
  // misread unit, not a patient — unreadable, and says which bound it broke.
  const implausible = ok && (lbs < INTAKE_WEIGHT_MIN_LBS || lbs > INTAKE_WEIGHT_MAX_LBS);
  return { lbs: ok && !implausible ? lbs : 0, unreadable: !ok || implausible, raw: t,
           unit: pick ? (pick.unit || 'lb') : '', value: value,
           implausible: implausible ? lbs : 0 };
}
/** Pure (Node-pinned) — cycle 25 F46: ONE reader for a catalog weight-capacity
 *  number, shared by the engine and the validator (g126). The leading number
 *  is read as a TOKEN, thousands separators included: `parseInt("1,000")` is
 *  1, so a 1,000 lb chair was excluded for every patient while the validator,
 *  reading it the same way, saw a valid number. NaN when there is no leading
 *  number — the F9 fail-closed state. Whatever follows ("lbs", a note) is
 *  ignored, as parseInt always did. */
function intakeCapLbs_(text) {
  const m = /^\s*(\d{1,3}(?:,\d{3})+(?!\d)|\d+)/.exec(String(text == null ? '' : text));
  return m ? parseInt(m[1].replace(/,/g, ''), 10) : NaN;
}
/** PURE (Node-pinned) — A2 (operator 2026-10-27): the weight reason for a
 *  model the patient's weight PUT on the list. A capacity RANGE whose lower
 *  bound is above zero ("301-450") is a heavy-duty model the engine admits only
 *  for a patient at or above that bound — so the weight is part of why it is
 *  recommended, and the reason says so. A plain cap ("300"), a range from zero,
 *  a blank weight or an unreadable cell is '' — the weight is not a reason
 *  there. Fixed vocabulary and numbers only: the justification is the ONE
 *  raw-HTML field (g44), so nothing a rep typed may reach it. */
function intakeWeightReason_(weight, capStr) {
  const w = Number(weight);
  if (!(w > 0)) return '';
  const raw = String(capStr == null ? '' : capStr).trim();
  if (raw.indexOf('-') < 0) return '';
  const parts = raw.split('-');
  const minCap = intakeCapLbs_(parts[0]);
  const maxCap = intakeCapLbs_(parts[1]);
  if (!isFinite(minCap) || !isFinite(maxCap) || !(minCap > 0)) return '';
  if (w < minCap || w > maxCap) return '';
  return 'Weight ' + Math.round(w) + ' lbs \u2014 within this model\u2019s ' + minCap + '\u2013' + maxCap + ' lbs range';
}
function intakeCatalogIssues_(rows) {
  const out = [];
  (rows || []).forEach(function (r, i) {
    const sheetRow = i + 2;                       // A2:F — index 0 is sheet row 2
    const cell = function (n) { return String(r && r[n] == null ? '' : r[n]).trim(); };
    const hcpcs = cell(1);
    // A row with no HCPCS is already dropped by the engine (hcpcsNum === 0) and
    // is almost always a trailing blank row — not worth reporting as an error.
    if (!hcpcs) return;
    const cap = cell(2);
    const seat = cell(3).toLowerCase();
    if (!cap) {
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'error', field: 'weight capacity',
        detail: 'blank — the product is excluded for every patient with a recorded weight' });
    } else if (cap.indexOf('-') >= 0) {
      const parts = cap.split('-');
      const lo = intakeCapLbs_(parts[0]), hi = intakeCapLbs_(parts[1]);
      if (!isFinite(lo) || !isFinite(hi)) {
        out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'error', field: 'weight capacity',
          detail: 'unreadable range "' + cap + '" — expected e.g. "300-450"' });
      } else if (lo > hi) {
        out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'error', field: 'weight capacity',
          detail: 'range "' + cap + '" is inverted (min above max) — it can never match' });
      } else if (hi < INTAKE_WEIGHT_MIN_LBS) {
        out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'error', field: 'weight capacity',
          detail: '"' + cap + '" reads as at most ' + hi + ' lbs — no patient fits; check the number (a "." or space as a thousands separator?)' });
      }
    } else if (!isFinite(intakeCapLbs_(cap))) {
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'error', field: 'weight capacity',
        detail: 'non-numeric "' + cap + '" — the product is excluded for every patient with a recorded weight' });
    } else if (intakeCapLbs_(cap) < INTAKE_WEIGHT_MIN_LBS) {
      // F46 (cycle 25): a cap below any patient weight is a misread number
      // ("1.000", "1 000"), never a real chair — the engine excludes the
      // product for everyone, so the validator says so.
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'error', field: 'weight capacity',
        detail: '"' + cap + '" reads as ' + intakeCapLbs_(cap) + ' lbs — no patient fits; check the number (a "." or space as a thousands separator?)' });
    } else if (/[‐-―]/.test(cap)) {
      // An EN/EM dash is not the ASCII '-' the range branch splits on, so
      // "300–450" silently reads as a flat 300 cap. Stricter than intended
      // rather than dangerous, hence warn — but it is never deliberate.
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'warn', field: 'weight capacity',
        detail: 'contains a non-ASCII dash — "' + cap + '" reads as a flat cap, not a range' });
    }
    // Seat type drives the solid-vs-captain gate. A blank cell is not fatal for
    // an inherently-solid HCPCS (the engine has its own code list) but for
    // anything else it means the row can never satisfy either branch.
    // I6 (cycle 22): an inherently-solid code is solid whatever this cell says
    // (the engine's own list), so it is never an ERROR for it — it used to be.
    const knownSolid = intakeInherentlySolidCodes_().indexOf(hcpcs) >= 0;
    const kinds = intakeSeatKinds_(seat);   // I2: read word by word, like the engine
    if (!seat) {
      if (!knownSolid) out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'warn', field: 'seat type',
        detail: 'blank — ' + hcpcs + ' is not on the engine\'s inherently-solid list, so the row matches no seat branch' });
    } else if (kinds.unknown.length) {
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: knownSolid ? 'warn' : 'error', field: 'seat type',
        detail: '"' + cell(3) + '" has word(s) the engine cannot read (' + kinds.unknown.join(', ') + ') — use S, C, Solid or Captain' +
          (knownSolid ? '; ' + hcpcs + ' is solid by code, so it still recommends' : ' — the row matches no seat branch') });
    } else if (!kinds.solid && !kinds.captain && !knownSolid) {
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'error', field: 'seat type',
        detail: '"' + cell(3) + '" names neither a solid nor a captain seat — the row matches no seat branch' });
    }
    // E/F drive the result card's brochure link + device image. Documented as
    // operator-required in the Operator State Checklist; blank means the agent
    // gets no image to send the patient.
    if (!cell(4)) {
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'warn', field: 'pdfLink',
        detail: 'blank — the HCPCS code renders with no brochure link' });
    } else if (!intakeHttpOnly_(cell(4))) {
      // seams-18 F1 follow-on (INV-187): every sink (rec cards, sent email,
      // Catalog tab) scheme-whitelists this column, so a non-http value —
      // usually a schemeless "www.x.com" — SILENTLY renders no link anywhere.
      // Name it here so the silence is visible to the operator.
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'warn', field: 'pdfLink',
        detail: 'not an http(s) URL — "' + cell(4) + '" renders no brochure link anywhere (add the https:// prefix)' });
    }
    if (!cell(5)) {
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'warn', field: 'imageUrl',
        detail: 'blank — the result card renders no device image for the agent to send' });
    } else if (!intakeHttpOnly_(cell(5))) {
      out.push({ row: sheetRow, hcpcs: hcpcs, severity: 'warn', field: 'imageUrl',
        detail: 'not an http(s) URL — "' + cell(5) + '" renders no device image anywhere (add the https:// prefix)' });
    }
  });
  return out;
}
/** Reads the catalog and validates it. Best-effort and SHAPED so an unreachable
 *  Intake store is distinguishable from a clean catalog (the INV-129 rule — a
 *  failed read must never render as "all good"). Cheap: the catalog is a few
 *  dozen rows and already memoized per execution by getIntakeOfferings_. */
function getIntakeCatalogHealth_() {
  try {
    const rows = getIntakeOfferings_();
    const issues = intakeCatalogIssues_(rows);
    return {
      ok: true,
      totalRows: rows.length,
      errors: issues.filter(function (x) { return x.severity === 'error'; }),
      warnings: issues.filter(function (x) { return x.severity === 'warn'; }),
    };
  } catch (e) {
    return { ok: false, error: e.message, totalRows: null, errors: [], warnings: [] };
  }
}
function getIntakeSubmissionSheet_(formType) {
  const ss = getIntakeSS_();
  let tab, headers;
  if (formType === 'PPD')      { tab = CONFIG.INTAKE.PPD_SUBMISSIONS_TAB; headers = INTAKE_PPD_SUB_HEADERS; }
  else if (formType === 'PMD') { tab = CONFIG.INTAKE.PMD_SUBMISSIONS_TAB; headers = INTAKE_ACCT_SUB_HEADERS; }
  else                         { tab = CONFIG.INTAKE.PAP_SUBMISSIONS_TAB; headers = INTAKE_ACCT_SUB_HEADERS; }
  let sheet = ss.getSheetByName(tab);
  if (!sheet) {
    sheet = ss.insertSheet(tab);
    sheet.appendRow(sheetSafeRow_(headers));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  } else if (sheet.getLastColumn() < headers.length) {
    // Amend-&-re-send (operator 2026-08-25) added the trailing AmendsId
    // column — self-heal the header once (the INV-126/135 pattern; legacy
    // rows read the cell as blank = not an amendment).
    sheet.getRange(1, 1, 1, headers.length).setValues(sheetSafeRows_([headers])).setFontWeight('bold');
  }
  return sheet;
}
function getIntakeFeedbackSheet_() {
  const ss = getIntakeSS_();
  let sheet = ss.getSheetByName(CONFIG.INTAKE.FEEDBACK_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.INTAKE.FEEDBACK_TAB);
    sheet.appendRow(sheetSafeRow_(INTAKE_FEEDBACK_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, INTAKE_FEEDBACK_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
/** The email button. Appended to the FINAL body (post-hash-check, the
 *  drResolveCtaHtml_ pattern — INV-41's preview contract covers the BASE
 *  body, so the CTA never enters the hash). Callers skip it entirely when
 *  the exec URL cannot be resolved — a dead button is worse than none. */
function intakeFeedbackCtaHtml_(url) {
  const P = CN_EMAIL_PALETTE;
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td style="padding:18px 0 2px;text-align:center;">' +
      '<a href="' + esc_(url) + '" style="display:inline-block;background:' + P.paper + ';color:' + P.brand + ';' +
      'border:1px solid ' + P.line + ';text-decoration:none;font-weight:600;padding:9px 18px;border-radius:8px;font-size:12px;">' +
      'Send feedback on this recommendation</a>' +
      '<p style="margin:7px 0 0;font-size:11px;color:' + P.muted + ';">Spot something off? A sentence here reaches the team that tunes the recommendation logic.</p>' +
    '</td></tr></table>';
}
/** URL + button for one submission, or '' when the exec URL cannot be
 *  resolved (a dead button is worse than none — the safeWebAppUrl_ posture). */
function intakeFeedbackCta_(submissionId, formType) {
  try {
    const base = getWebAppExecUrl_();
    if (!base) return '';
    return intakeFeedbackCtaHtml_(base + '?intakefb=' + encodeURIComponent(submissionId) +
      '&ft=' + encodeURIComponent(formType));
  } catch (e) { return ''; }
}
/** Feedback rows for one submission — bounded tail scan, newest-first. */
function intakeFeedbackFor_(formType, submissionId) {
  try {
    const sheet = getIntakeFeedbackSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return [];
    const first = Math.max(2, last - INTAKE_FEEDBACK_SCAN_MAX + 1);
    const rows = sheet.getRange(first, 1, last - first + 1, INTAKE_FEEDBACK_HEADERS.length).getValues();
    const out = [];
    for (let i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][1]).trim() !== submissionId) continue;
      if (String(rows[i][2]).trim().toUpperCase() !== formType) continue;
      out.push({
        at: intakeTsString_(rows[i][0]),
        fromEmail: String(rows[i][3] || ''),
        fromName: String(rows[i][4] || ''),
        text: String(rows[i][5] || ''),
      });
    }
    return out;
  } catch (e) {
    // F8 (2026-09-09): best-effort is right — a feedback read must never take
    // the submission detail down with it — but SILENT was not. `[]` is exactly
    // what a clean submission with no feedback returns, so a swallowed failure
    // rendered as "nobody has said anything", which is the one reading the
    // data cannot support (INV-187). The outcome now rides back and the
    // client says "couldn't load" instead.
    return { unavailable: true, error: String((e && e.message) || e) };
  }
}
/** The read outcome, normalized for a caller that just wants the list (F8).
 *  Returns {items, unavailable} — `unavailable` is the INV-35 distinction:
 *  an empty list is a FACT, an unreadable one is not. */
function intakeFeedbackResult_(formType, submissionId) {
  const r = intakeFeedbackFor_(formType, submissionId);
  return Array.isArray(r)
    ? { items: r, unavailable: false }
    : { items: [], unavailable: true, error: String((r && r.error) || '') };
}
/** PURE (Node-pinned) — F22 (cycle 26): who a feedback row is from. A roster
 *  employee as before; otherwise anyone signed in to an org account, known by
 *  that address alone. null = refuse. The button is put in every copy sent to
 *  an org address (`isOrgEmail_(recipient)`), and since 25post B6 the usual
 *  recipients are the Sales and PAP teams — read from the CDR roster, not on
 *  this app's Employees sheet — so the roster-only gate answered the people
 *  the button is for with "Not authorized." */
function intakeFeedbackCaller_(emp, activeEmail) {
  if (emp) return { id: emp.id, name: emp.name, email: emp.email, onRoster: true };
  const e = String(activeEmail || '').trim().toLowerCase();
  if (e && isOrgEmail_(e)) return { id: '', name: '', email: e, onRoster: false };
  return null;
}
/** FV2 (cycle 26) — may this sender make another feedback call this hour?
 *  The activity log's guard, for the same reason (FS3): cache only and
 *  lock-free — a guard, not an accounting. EVERY identified call counts,
 *  refused ones too, so trying submission ids is limited with the rows. A
 *  cache that cannot be read ALLOWS the call: the limit must never be why a
 *  recipient's feedback is lost. The first refusal of an hour writes ONE
 *  AuditLog row (IntakeFeedbackLimited — the sender and the limit, nothing
 *  typed). Never throws. */
function intakeFeedbackAllowed_(who, nowMs) {
  try {
    const cache = CacheService.getScriptCache();
    const key = INTAKE_FEEDBACK_RATE_PREFIX + who.email + ':' + Math.floor(nowMs / 3600000);
    const d = activityRowDecision_(cache.get(key), INTAKE_FEEDBACK_MAX_PER_HOUR);
    cache.put(key, String(d.next), INTAKE_FEEDBACK_RATE_TTL_SEC);
    if (d.note) {
      const at = new Date(nowMs);
      writeAuditLog_(who, 'IntakeFeedbackLimited', fmtDate_(at), fmtTime_(at), false, 0,
        'More than ' + INTAKE_FEEDBACK_MAX_PER_HOUR + ' intake feedback calls in an hour — the calls past the limit were refused', who.email);
    }
    return d.allow;
  } catch (e) { return true; }
}
/** Callable by a roster employee or anyone signed in to an org account (F22 —
 *  the recipient of the email is one or the other). Locked (INV-01); the row
 *  is appended only when the submission actually EXISTS, so a mistyped/forged
 *  id can't seed junk rows. The audit row is PHI-free (id + type only — the
 *  feedback TEXT may reference the patient and stays in the Intake store). */
function submitIntakeFeedback(submissionId, formType, text) {
  // The caller before the lock (F58). An address we cannot read is a different
  // answer from one that is not ours (g128).
  const active = getActiveUserEmail_();
  const who = intakeFeedbackCaller_(getEmployeeInfo_(), active);
  if (!who) {
    return { success: false, error: active ? 'Not authorized.'
      : 'Could not tell who is signed in \u2014 sign in with your work account, then open the link from the email again.' };
  }
  // FV2: one sender, a few an hour — refused before the lock, like the caller (F58).
  if (!intakeFeedbackAllowed_(who, Date.now())) {
    return { success: false, error: 'That is a lot of feedback in one hour \u2014 nothing more was sent. Try again later.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ft = String(formType || '').trim().toUpperCase();
    if (INTAKE_FORM_TYPES_.indexOf(ft) < 0) return { success: false, error: 'Unknown form type.' };
    const id = String(submissionId || '').trim();
    if (!id || id.length > 64) return { success: false, error: 'Missing submission id.' };
    const body = String(text || '').trim();
    if (!body) return { success: false, error: 'Type the feedback first.' };
    if (body.length > INTAKE_FEEDBACK_MAX_CHARS) {
      return { success: false, error: 'Feedback is too long (max ' + INTAKE_FEEDBACK_MAX_CHARS + ' characters).' };
    }
    // Existence check — a bounded id-column scan of the right submissions tab.
    const sub = getIntakeSubmissionSheet_(ft);
    const lastRow = sub.getLastRow();
    let found = false;
    if (lastRow >= 2) {
      const ids = sub.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]).trim() === id) { found = true; break; }
      }
    }
    if (!found) return { success: false, error: 'Submission not found — the link may be stale.' };
    getIntakeFeedbackSheet_().appendRow(sheetSafeRow_([
      fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), id, ft, who.email, who.name, body,
    ]));
    writeAuditLog_(who, 'IntakeFeedback', fmtDate_(new Date()), '', false, 0,
      'type=' + ft + '; submissionId=' + id + (who.onRoster ? '' : '; sender not on the roster'), who.email);
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
function intakeValidateEmail_(email) {
  // Seams F21 (cycle 24): exactly ONE '@' and no quoted local part. The
  // pattern below accepts `"x@gmail.com,y"@umsupply.com`, which isOrgEmail_
  // reads by its LAST '@' (an org address — no outside-recipient confirm,
  // INV-364) while intakeEmailDomain_ logs its FIRST (gmail.com…). No address
  // a rep sends intake to needs either form.
  const e = String(email);
  if (e.indexOf('"') >= 0 || e.split('@').length !== 2) return false;
  const re = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
  return re.test(String(email).toLowerCase());
}
// spec: { kind:'agent'|'default'|'all'|'custom', id?, email? }
// ── Team recipients from the CDR roster (25post B6, operator 2026-10-16) ───
/** PURE — a roster name → first.last@domain, or '' when the name has no
 *  first and last word to build one from. A parenthetical nickname is dropped
 *  ("Roman (Robin) Paulose" → roman.paulose), accents and punctuation other
 *  than a hyphen are removed, and a trailing Jr/Sr/II/III/IV is not a surname. */
function intakeTeamEmail_(name, domain) {
  let n = String(name == null ? '' : name).replace(/\([^)]*\)/g, ' ');
  try { n = n.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
  const words = n.toLowerCase().replace(/[^a-z\s-]/g, '').split(/\s+/).filter(Boolean);
  while (words.length > 2 && /^(jr|sr|ii|iii|iv)$/.test(words[words.length - 1])) words.pop();
  if (words.length < 2 || !domain) return '';
  return words[0] + '.' + words[words.length - 1] + '@' + domain;
}

/** PURE — the roster block (row 1 = department names from the first roster
 *  column, stopping at the first blank header, the dashboard's own rule; each
 *  cell below "Name, ext1, ext2") → the named departments' people, in the
 *  configured department order, one entry per address per department.
 *  `skipped` counts names no address could be built from, so the picker can
 *  say so rather than drop them silently. */
function intakeTeamRosterParse_(values, depts, domain) {
  const header = (values && values[0]) || [];
  const want = {};
  (depts || []).forEach(function (d, i) { want[String(d).trim().toLowerCase()] = i; });
  const cols = [];
  for (let c = 0; c < header.length; c++) {
    const h = String(header[c] == null ? '' : header[c]).trim();
    if (!h) break;
    if (Object.prototype.hasOwnProperty.call(want, h.toLowerCase())) cols.push({ c: c, dept: depts[want[h.toLowerCase()]], order: want[h.toLowerCase()] });
  }
  cols.sort(function (a, b) { return a.order - b.order; });
  const team = [], seen = {}, found = {};
  let skipped = 0;
  cols.forEach(function (col) {
    found[col.dept] = true;
    const people = [];
    for (let r = 1; r < values.length; r++) {
      const cell = String(values[r][col.c] == null ? '' : values[r][col.c]).trim();
      if (!cell) continue;
      const name = cell.split(',')[0].trim();
      if (!name) continue;
      const email = intakeTeamEmail_(name, domain);
      if (!email) { skipped++; continue; }
      const key = col.dept + '|' + email;
      if (seen[key]) continue;
      seen[key] = true;
      people.push({ dept: col.dept, name: name.replace(/\s+/g, ' '), email: email });
    }
    people.sort(function (a, b) { return a.name.localeCompare(b.name); });
    Array.prototype.push.apply(team, people);
  });
  const missing = (depts || []).filter(function (d) { return !found[d]; });
  return { team: team, skipped: skipped, missingDepts: missing };
}

/** The Sales/PAP people, read from the CDR Report's roster tab and cached for
 *  TEAM_CACHE_SEC. A read that fails THROWS (the caller names it); only a
 *  read that succeeded is cached (g129). */
function intakeTeamRoster_() {
  const cache = CacheService.getScriptCache();
  const key = 'intake_team_roster_v1';
  const hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const sh = getCdrSS_().getSheetByName(CONFIG.INTAKE.TEAM_ROSTER_TAB);
  if (!sh) throw new Error('The CDR Report has no "' + CONFIG.INTAKE.TEAM_ROSTER_TAB + '" tab.');
  const first = CONFIG.INTAKE.TEAM_ROSTER_FIRST_COL;
  const lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (lastRow < 1 || lastCol < first) throw new Error('The "' + CONFIG.INTAKE.TEAM_ROSTER_TAB + '" tab has no department columns.');
  const values = sh.getRange(1, first, lastRow, lastCol - first + 1).getValues();
  const out = intakeTeamRosterParse_(values, CONFIG.INTAKE.TEAM_DEPTS, CONFIG.ORG_EMAIL_DOMAINS[0]);
  try { cache.put(key, JSON.stringify(out), CONFIG.INTAKE.TEAM_CACHE_SEC); } catch (e) {}
  return out;
}

function intakeResolveRecipient_(formType, spec) {
  spec = spec || {};
  if (spec.kind === 'team') {
    // The address must be one the roster produces today — the picker ships
    // addresses (they are built from public names), but a send never trusts
    // the client's copy.
    const em = String(spec.email || '').trim().toLowerCase();
    const hit = intakeTeamRoster_().team.some(function (p) { return p.email === em; });
    if (!hit) throw new Error('That person is no longer on the Sales/PAP roster — preview again to refresh the list.');
    return em;
  }
  if (spec.kind === 'default') return formType === 'PAP' ? getIntakeSleepEmail_() : getIntakeSalesEmail_();
  if (spec.kind === 'all')     return getIntakeAllAgentsEmail_();
  if (spec.kind === 'agent') {
    const rows = getEmployeeRosterRows_();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][EMP.ID]).trim() === String(spec.id).trim()) {
        const em = String(rows[i][EMP.EMAIL]).trim();
        if (em) return em;
      }
    }
    throw new Error('Could not resolve an email for the selected agent.');
  }
  if (spec.kind === 'custom') {
    const em = String(spec.email || '').trim();
    if (!intakeValidateEmail_(em)) throw new Error('Invalid recipient email: ' + em);
    return em;
  }
  throw new Error('No recipient selected.');
}
// Agent picker for the PPD send footer. Any registered employee may call it;
// returns names + ids only (never emails — the server resolves id→email at
// send so agent addresses never reach the client).
function getIntakeAgents() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const rows = getEmployeeRosterRows_();
    const agents = [];
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;   // F3: one predicate
      agents.push({ id: String(rows[i][EMP.ID]).trim(), name: String(rows[i][EMP.NAME]).trim() });
    }
    agents.sort((a, b) => a.name.localeCompare(b.name));
    // 25post B6: the Sales and PAP teams (not app users) from the CDR roster.
    // Their failure is named BESIDE the app users, never as an empty team (g128).
    let team = null, teamError = '', teamSkipped = 0, teamMissing = [];
    try {
      const t = intakeTeamRoster_();
      team = t.team; teamSkipped = t.skipped; teamMissing = t.missingDepts;
    } catch (e) { teamError = 'The Sales/PAP list could not be read from the CDR Report: ' + e.message; }
    return { agents, team, teamError, teamSkipped, teamMissing };
  } catch (err) { return { error: err.message }; }
}
// ── Recommendation engine ─────────────────────────────────────────────────
// Ported verbatim from filterRecommendations.js::getFilteredRecommendations,
// with two changes: (1) answers come from the `answers` object (keyed by bare
// question number, e.g. '38','31a','33') instead of the active sheet, and
// (2) the diagnostic toast is removed. `allProducts` is the raw 2D Offerings
// array [features, hcpcs, weightCap, seatType, pdfLink, imageUrl]. Pure +
// self-contained so the Node harness can unit-test the eligibility branches.
/** PURE (INT-1, cycle 23; Node-pinned, mirrored by the client's chip guard
 *  `intakeNeuroEntryIsDxClient_`) — is ONE Q43 entry a diagnosis? Not when its
 *  LEADING token is a negation ("none", "no", "denies", "not …", "n/a"), nor
 *  when it states uncertainty anywhere ("unsure", "unknown", "not sure",
 *  "don't know", "tbd", "?"). Deliberately conservative the other way:
 *  "normal …" and "non-epileptic …" are real conditions and still count. */
function intakeNeuroEntryIsDx_(entry) {
  const e = String(entry == null ? '' : entry).toLowerCase().trim();
  if (!e || /^\?+$/.test(e)) return false;
  const toks = e.replace(/['\u2019]/g, '').split(/[^a-z0-9/]+/).filter(Boolean);
  if (!toks.length) return false;
  if (['no', 'n/a', 'na', 'none', 'nothing', 'denies', 'denied', 'negative', 'neg', 'not', 'nil'].indexOf(toks[0]) >= 0) return false;
  if (toks.some(function (t) { return ['unsure', 'unknown', 'unk', 'uncertain', 'tbd', 'dunno'].indexOf(t) >= 0; })) return false;
  if (/\bnot\s+sure\b|\bdon'?t\s+know\b|\bdo\s+not\s+know\b|\?/.test(e.replace(/\u2019/g, "'"))) return false;
  return true;
}
/** PURE (INT-1) — the Q43 entries (the multi-select is comma-joined) that are
 *  diagnoses. */
function intakeNeuroDxEntries_(text) {
  return String(text == null ? '' : text).split(',').map(function (x) { return x.trim(); })
    .filter(function (x) { return intakeNeuroEntryIsDx_(x); });
}
/** Pure — derive the PPD engine's clinical decision FACTORS from the raw answer
 *  map (bare question numbers). Extracted from intakeFilterRecommendations_ so the
 *  engine AND the read-only explainability surface (intakeExplainFactors_) share
 *  ONE derivation — no parallel-source drift (INV-112). Returns the patient flag
 *  bag + the eligibility booleans; the engine destructures these back into the
 *  same local names so the rest of the engine is byte-for-byte unchanged. */
function intakeDeriveClinicalFactors_(answers) {
  answers = answers || {};
  const getAnswerText = (q) => String(answers[q] == null ? '' : answers[q]).toLowerCase().trim();
  const isPositive = (q) => { const a = getAnswerText(q); return a.includes('yes') || a.includes('true'); };

  const patient = {
    // F(cycle-8): keep the decimal point — the old \D strip turned "250.5"
    // into 2505 lbs, failing every weight-cap filter AND reading as ≥285 for
    // the Q39a mobile-home rule. Units/commas still drop.
    weight: intakeParseWeight_(getAnswerText('38')).lbs,   // I3 + INT2-2: by unit, not by first number
    weightUnreadable: intakeParseWeight_(getAnswerText('38')).unreadable,
    weightFromKg: intakeParseWeight_(getAnswerText('38')).unit === 'kg' ? intakeParseWeight_(getAnswerText('38')).value : 0,
    weightImplausible: intakeParseWeight_(getAnswerText('38')).implausible,   // Batch 11: the out-of-range reading, 0 when none
    neuroCondition: getAnswerText('43'),
    numbnessAnswer: getAnswerText('25'),
    amputationStatus: getAnswerText('34'),
    strokeDetails: getAnswerText('31a'),
    dwelling: getAnswerText('39a'),
    hasSpineCurvature: isPositive('35'),
    isOnOxygen: isPositive('44'),
    hasPressureUlcers: isPositive('33'),
    hasSpasticity: isPositive('32'),
    hasSwelling: isPositive('36'),
    hasFallHistory: isPositive('13'),
    usesCatheters: isPositive('30'),
  };

  patient.hasLowerExtremityNumbness = patient.numbnessAnswer.includes('feet') || patient.numbnessAnswer.includes('legs');
  // Q39a dwelling (operator rule 2026-07-09): a Mobile Home constrains what we
  // can physically deliver — consumed by the K0821-only restriction in
  // intakeFilterRecommendations_. Old submissions without a 39a answer read ''
  // → false (no restriction), so historical recomputes are unchanged.
  patient.livesInMobileHome = patient.dwelling.includes('mobile');
  patient.hasAmputation = (patient.amputationStatus.includes('knee') ||
                           patient.amputationStatus.includes('left') ||
                           patient.amputationStatus.includes('right')) &&
                          !patient.amputationStatus.includes('no');

  // --- STROKE ANALYSIS ---
  let qualifiesForHemiplegia = false;
  let hasStrokeWeakness = false;
  let hemiplegiaSide = '';
  if (patient.strokeDetails && !patient.strokeDetails.includes('no')) {
    const parts = patient.strokeDetails.split(/[,;\n\r]+/);
    let rightParaCount = 0, leftParaCount = 0;
    parts.forEach(part => {
      const p = part.trim();
      if (p.includes('weakness') || p.includes('paralysis')) hasStrokeWeakness = true;
      if (p.includes('paralysis')) {
        if (p.includes('right arm'))  rightParaCount++;
        if (p.includes('right leg'))  rightParaCount++;
        if (p.includes('right side')) rightParaCount += 2;
        if (p.includes('left arm'))   leftParaCount++;
        if (p.includes('left leg'))   leftParaCount++;
        if (p.includes('left side'))  leftParaCount += 2;
      }
    });
    if (rightParaCount >= 2)      { qualifiesForHemiplegia = true; hemiplegiaSide = 'Right'; }
    else if (leftParaCount >= 2)  { qualifiesForHemiplegia = true; hemiplegiaSide = 'Left'; }
  }

  // INT-1 (cycle 23): read ENTRY BY ENTRY, by token (g156). Any non-empty text
  // used to count, so a custom chip "Not sure", "Unknown" or "Pt unsure" (or
  // any direct RPC) switched on the solid-seat requirement and Group-3, and
  // the email justified it as "Medically Necessary Upgrade due to: Neuro Dx".
  const hasValidNeuroDiagnosis = intakeNeuroDxEntries_(patient.neuroCondition).length > 0;

  const isNeuroEligible = hasValidNeuroDiagnosis || patient.hasSpasticity || qualifiesForHemiplegia;
  const isSPOEligible = patient.hasSwelling || patient.hasPressureUlcers || isNeuroEligible ||
                        patient.usesCatheters || patient.hasSpineCurvature || patient.hasAmputation;
  const isMPOEligible = patient.usesCatheters || isNeuroEligible;

  return {
    patient: patient,
    qualifiesForHemiplegia: qualifiesForHemiplegia,
    hasStrokeWeakness: hasStrokeWeakness,
    hemiplegiaSide: hemiplegiaSide,
    hasValidNeuroDiagnosis: !!hasValidNeuroDiagnosis,
    isNeuroEligible: isNeuroEligible,
    isSPOEligible: isSPOEligible,
    isMPOEligible: isMPOEligible,
  };
}
/** Pure — a read-only, human-readable EXPLANATION of the engine's decision
 *  factors for a PPD answer set (manager-auditable; INV-112 explainability).
 *  Reuses intakeDeriveClinicalFactors_ (so it can never drift from what the
 *  engine actually evaluated) and returns a flat list of `{label, value}` rows
 *  — the clinical inputs that drive solid-seat / Group-3 / SPO / MPO eligibility
 *  + the substitutions. PHI: derived from the patient's own answers (already in
 *  the submission); adds no new data. */
function intakeExplainFactors_(answers) {
  const F = intakeDeriveClinicalFactors_(answers);
  const p = F.patient;
  const yn = (b) => b ? 'Yes' : 'No';
  const rows = [];
  rows.push({ label: 'Weight', value: p.weight ? (p.weight + ' lbs' + (p.weightFromKg ? ' (from ' + p.weightFromKg + ' kg)' : ''))
    : (p.weightImplausible ? 'UNREADABLE — the answer reads as ' + p.weightImplausible + ' lbs, outside ' + INTAKE_WEIGHT_MIN_LBS + '–' + INTAKE_WEIGHT_MAX_LBS + ' lbs (a typo or a wrong unit), so NO weight-capacity check was applied; re-enter it as one number in lbs'
      : p.weightUnreadable ? 'UNREADABLE — the answer could not be read as one weight (no number, or several numbers without a unit), so NO weight-capacity check was applied; re-enter it as one number in lbs'
      : 'not provided') });
  rows.push({ label: 'Dwelling (Q39a)', value: p.dwelling || 'not provided' });
  if (p.livesInMobileHome) {
    rows.push({ label: 'Mobile-home restriction', value: (p.weight > 0 && p.weight < 285)
      ? 'Yes — K0821 only (weight under 285 lbs)'
      : ('No — ' + (p.weight ? 'weight is 285 lbs or more' : 'weight not provided')) });
  }
  rows.push({ label: 'Valid neuro diagnosis (Q43)', value: F.hasValidNeuroDiagnosis ? ('Yes — "' + p.neuroCondition + '"') : 'No' });
  rows.push({ label: 'Spasticity (Q32)', value: yn(p.hasSpasticity) });
  rows.push({ label: 'Hemiplegia from stroke (Q31a)', value: F.qualifiesForHemiplegia ? ('Yes — ' + F.hemiplegiaSide + ' side') : (F.hasStrokeWeakness ? 'Weakness only (no hemiplegia)' : 'No') });
  rows.push({ label: 'Amputation (Q34)', value: yn(p.hasAmputation) });
  rows.push({ label: 'Pressure ulcers (Q33)', value: yn(p.hasPressureUlcers) });
  rows.push({ label: 'Spinal curvature (Q35)', value: yn(p.hasSpineCurvature) });
  rows.push({ label: 'Lower-extremity numbness (Q25)', value: yn(p.hasLowerExtremityNumbness) });
  rows.push({ label: 'Uses catheters (Q30)', value: yn(p.usesCatheters) });
  rows.push({ label: 'Swelling/edema (Q36)', value: yn(p.hasSwelling) });
  rows.push({ label: 'On oxygen (Q44)', value: yn(p.isOnOxygen) + (p.isOnOxygen ? ' — excludes K0837/K0838' : '') });
  // Derived eligibility — the gates the engine applies to the catalog.
  rows.push({ label: 'Solid-seat required', value: yn(p.hasSpineCurvature || p.hasPressureUlcers || p.hasSpasticity || F.hasValidNeuroDiagnosis || F.qualifiesForHemiplegia || F.hasStrokeWeakness || p.hasLowerExtremityNumbness || p.usesCatheters || p.hasAmputation) });
  rows.push({ label: 'Group-3 / neuro eligible', value: yn(F.isNeuroEligible) });
  rows.push({ label: 'Power-tilt (SPO) eligible', value: yn(F.isSPOEligible) });
  rows.push({ label: 'Power-options (MPO) eligible', value: yn(F.isMPOEligible) });
  return rows;
}
function intakeFilterRecommendations_(answers, allProducts) {
  answers = answers || {};
  allProducts = allProducts || [];

  // Decision factors derived ONCE via the shared helper, destructured back into
  // the original local names so the filter / substitution / justify logic below
  // is unchanged (the explainability surface reuses the same derivation).
  const F = intakeDeriveClinicalFactors_(answers);
  const patient = F.patient;
  const qualifiesForHemiplegia = F.qualifiesForHemiplegia;
  const hasStrokeWeakness = F.hasStrokeWeakness;
  const hemiplegiaSide = F.hemiplegiaSide;
  const hasValidNeuroDiagnosis = F.hasValidNeuroDiagnosis;
  const isNeuroEligible = F.isNeuroEligible;
  const isSPOEligible = F.isSPOEligible;
  const isMPOEligible = F.isMPOEligible;

  // ── Q39a mobile-home restriction (operator rule, 2026-07-09) ─────────────
  // Mobile Home + weight under 285 lbs → K0821 is the ONLY chair we can
  // provide. Operator decisions: (a) the HOME constraint WINS over the
  // clinical gates — K0821 returns even when solid-seat / Group-3 eligibility
  // would normally exclude it, and the justification tells the agent why no
  // upgrade is offered; (b) at/above 285 lbs the standard logic runs
  // unchanged; (c) a BLANK weight also runs standard logic (the rule is
  // "under 285" — fill Q38 for it to apply). K0821 missing from the
  // operator-owned Offerings catalog → empty result (the panel shows no
  // recommendations rather than silently ignoring the home constraint).
  const mobileHomeRestricted = patient.livesInMobileHome && patient.weight > 0 && patient.weight < 285;
  if (mobileHomeRestricted) {
    const k0821Row = allProducts.find(r => String(r[1] == null ? '' : r[1]).trim() === 'K0821');
    if (!k0821Row) return { standard: [], complex: [] };
    return {
      standard: [{
        hcpcs: 'K0821',
        pdfLink: String(k0821Row[4] == null ? '' : k0821Row[4]),
        imageUrl: String(k0821Row[5] == null ? '' : k0821Row[5]),
        category: 'Standard',
        sortOrder: 821,
        // Fixed server vocabulary only (the justification is the ONE raw-HTML
        // exception — never put a user-supplied value in it).
        justification: 'Mobile-home residence with weight under 285 lbs — <strong>K0821</strong> is the only option we can provide.',
      }],
      complex: [],
    };
  }

  const inherentlySolidCodes = intakeInherentlySolidCodes_();   // I6: the ONE list

  const eligibleProducts = allProducts
    .map(productRow => {
      const [features, hcpcs, weightCapacityStr, seatType, pdfLink, imageUrl] = productRow.map(p => String(p == null ? '' : p));
      return { features, hcpcs, weightCapacityStr, seatType, pdfLink, imageUrl };
    })
    .filter(product => {
      const hcpcs = product.hcpcs.trim();
      const hcpcsNum = parseInt(hcpcs.replace(/\D/g, ''), 10) || 0;
      if (hcpcsNum === 0) return false;

      const seatKinds = intakeSeatKinds_(product.seatType);   // I2: word by word, never a letter
      const isKnownSolid = inherentlySolidCodes.includes(hcpcs);
      const sheetSaysSolid = seatKinds.solid;
      const offersSolid = isKnownSolid || sheetSaysSolid;
      const offersCaptain = seatKinds.captain && !isKnownSolid && !sheetSaysSolid;

      // ── Weight capacity (F9, cycle 16 — FAIL CLOSED) ────────────────────
      // `parseInt('')` is NaN and EVERY comparison against NaN is false, so a
      // blank / non-numeric / half-written capacity cell used to pass this
      // filter for ANY patient weight — the engine read it as unlimited
      // capacity. Measured against the exact branch: '', '   ', 'n/a', '300-'
      // and '-450' all admitted a 400 lb patient. The Offerings catalog is an
      // operator-maintained sheet (a new product row with the capacity not yet
      // filled in is ordinary), so the failure direction mattered: recommending
      // a chair that cannot carry the patient.
      //
      // A capacity we cannot READ is not a capacity we can honour. Excluding
      // the product matches the engine's own posture 40 lines above, where a
      // catalog missing K0821 returns NO recommendations rather than silently
      // dropping the mobile-home constraint. The complaint an agent gets is
      // "this chair stopped appearing", which points at the catalog; the
      // alternative complaint is a patient receiving unsuitable equipment.
      // `getIntakeCatalogIssues_` surfaces the offending rows so the operator
      // is not left guessing.
      if (patient.weight > 0) {
        const capRaw = product.weightCapacityStr.trim();
        if (capRaw.indexOf('-') >= 0) {
          const parts = capRaw.split('-');
          const minCap = intakeCapLbs_(parts[0]);   // F46: "1,000" is 1000, not 1
          const maxCap = intakeCapLbs_(parts[1]);
          if (!isFinite(minCap) || !isFinite(maxCap)) return false;   // unreadable range
          if (patient.weight < minCap) return false;
          if (patient.weight > maxCap) return false;
        } else {
          const maxCap = intakeCapLbs_(capRaw);
          if (!isFinite(maxCap)) return false;                        // unreadable cap
          if (patient.weight > maxCap) return false;
        }
      }

      const isGroup3 = hcpcsNum >= 848;
      const isMPO = (hcpcsNum >= 840 && hcpcsNum <= 843) || (hcpcsNum >= 861 && hcpcsNum <= 864);
      const isSPO = (hcpcsNum >= 835 && hcpcsNum <= 839) || (hcpcsNum >= 856 && hcpcsNum <= 859);

      const needsSolidSeat = patient.hasSpineCurvature || patient.hasPressureUlcers || patient.hasSpasticity ||
                             hasValidNeuroDiagnosis || qualifiesForHemiplegia || hasStrokeWeakness ||
                             patient.hasLowerExtremityNumbness || patient.usesCatheters || patient.hasAmputation;

      if (needsSolidSeat) { if (!offersSolid) return false; }
      else { if (!isGroup3 && !offersCaptain) return false; }

      if (patient.isOnOxygen && (hcpcs === 'K0837' || hcpcs === 'K0838')) return false;

      if (isGroup3 && !isNeuroEligible) return false;
      if (isMPO && !isMPOEligible) return false;
      if (isSPO && !isSPOEligible) return false;

      return true;
    });

  // --- SUBSTITUTION ---
  const substitutions = { 'K0856': 'K0861', 'K0838': 'K0837' };
  const processedMap = new Map();

  eligibleProducts.forEach(product => {
    let finalHcpcs = product.hcpcs.trim();
    let finalProduct = Object.assign({}, product);

    if (['K0841', 'K0842', 'K0843'].includes(finalHcpcs)) {
      if (isNeuroEligible) {
        if (finalHcpcs === 'K0843') finalHcpcs = 'K0862';
        else finalHcpcs = 'K0861';
        const targetDetails = allProducts.find(r => String(r[1]).trim() === finalHcpcs);
        if (targetDetails) {
          finalProduct.hcpcs = finalHcpcs;
          finalProduct.pdfLink = String(targetDetails[4] == null ? '' : targetDetails[4]);
          finalProduct.imageUrl = String(targetDetails[5] == null ? '' : targetDetails[5]);
        }
      }
    } else if (substitutions[finalHcpcs]) {
      const targetHcpcs = substitutions[finalHcpcs];
      const targetIsGroup3 = parseInt(targetHcpcs.replace(/\D/g, ''), 10) >= 848;
      const originalIsGroup2 = parseInt(finalHcpcs.replace(/\D/g, ''), 10) < 848;
      if (originalIsGroup2 && targetIsGroup3 && !isNeuroEligible) {
        finalHcpcs = product.hcpcs.trim();
      } else {
        finalHcpcs = targetHcpcs;
        const targetDetails = allProducts.find(r => String(r[1]).trim() === targetHcpcs);
        if (targetDetails) {
          finalProduct.hcpcs = finalHcpcs;
          finalProduct.pdfLink = String(targetDetails[4] == null ? '' : targetDetails[4]);
          finalProduct.imageUrl = String(targetDetails[5] == null ? '' : targetDetails[5]);
        }
      }
    }

    if (!processedMap.has(finalHcpcs)) processedMap.set(finalHcpcs, finalProduct);
  });

  // --- SORT & JUSTIFY ---
  const finalResults = Array.from(processedMap.values()).map(p => {
    const hcpcsNum = parseInt(p.hcpcs.replace(/\D/g, ''), 10) || 0;
    const isGroup3 = hcpcsNum >= 848;
    const isComplex = hcpcsNum >= 835;
    const isSPO = (hcpcsNum >= 835 && hcpcsNum <= 839) || (hcpcsNum >= 856 && hcpcsNum <= 859);

    const isKnownSolid = inherentlySolidCodes.includes(p.hcpcs);
    const seatKinds = intakeSeatKinds_(p.seatType);   // I2
    const sheetSaysSolid = seatKinds.solid;
    const offersSolid = isKnownSolid || sheetSaysSolid;
    const isCaptainOnly = seatKinds.captain && !offersSolid;

    let displayHcpcs = p.hcpcs;
    let justification = 'Eligible option';

    if (isGroup3) {
      const reasons = [];
      if (hasValidNeuroDiagnosis) reasons.push('Neuro Dx');
      if (patient.hasSpasticity) reasons.push('Spasticity');
      if (qualifiesForHemiplegia) reasons.push('Hemiplegia (' + hemiplegiaSide + ' Side)');
      if (patient.hasAmputation) reasons.push('Amputation');
      justification = 'Medically Necessary Upgrade due to: ' + reasons.join(', ');
    } else {
      const solidReasons = [];
      if (patient.hasPressureUlcers) solidReasons.push('Pressure Ulcers');
      if (patient.hasSpineCurvature) solidReasons.push('Spinal Curvature');
      if (patient.hasLowerExtremityNumbness) solidReasons.push('Impaired Sensation');
      if (patient.hasSpasticity) solidReasons.push('Spasticity');
      if (hasValidNeuroDiagnosis) solidReasons.push('Neuro Dx');
      if (hasStrokeWeakness && !qualifiesForHemiplegia) solidReasons.push('CVA/Stroke Weakness');
      if (patient.hasAmputation) solidReasons.push('Amputation (Center of Gravity/Pressure Relief)');
      if (patient.usesCatheters) solidReasons.push('Intermittent Catheterization');

      if (isSPO) {
        const spoReasons = [];
        if (patient.hasSwelling) spoReasons.push('Power Legs (Edema)');
        if (patient.hasPressureUlcers) spoReasons.push('Power Tilt (Pressure Relief)');
        if (patient.hasSpineCurvature || patient.hasAmputation || isNeuroEligible) spoReasons.push('Power Tilt (Positioning/Stability)');
        if (patient.usesCatheters) spoReasons.push('Power Tilt (Catheterization)');
        const spoText = spoReasons.length > 0 ? spoReasons.join(', ') : 'Power Accessory';
        justification = 'Indicated for: ' + spoText;
      }

      if (solidReasons.length > 0 && offersSolid) {
        if (justification === 'Eligible option') justification = '';
        else justification += ' | ';
        justification += 'Solid Seat indicated for: ' + solidReasons.join(', ');
      } else if (!isSPO && offersSolid) {
        if (justification === 'Eligible option') justification = 'Solid Seat';
        else justification += ' (Solid Seat)';
      } else if (isCaptainOnly && !isSPO) {
        justification = "Captain's Seat";
      }

      if (['K0841', 'K0842', 'K0843'].includes(p.hcpcs)) {
        const subTarget = (p.hcpcs === 'K0843') ? 'K0862' : 'K0861';
        displayHcpcs = p.hcpcs + ' (substitute ' + subTarget + ')';
        let reason = 'MPO';
        if (patient.usesCatheters) reason += ' (for Intermittent Cath)';
        justification = reason + ' - <span style="text-decoration: underline;">Provide <strong>' + subTarget + '</strong> as free upgrade</span>';
      }
      if (['K0800', 'K0801'].includes(p.hcpcs)) justification += ' | (if POV eligible)';
    }
    // A2: the weight is a reason only where it put the model on the list.
    const weightReason = intakeWeightReason_(patient.weight, p.weightCapacityStr);
    if (weightReason) justification = (justification === 'Eligible option' ? '' : justification + ' | ') + weightReason;

    return {
      hcpcs: displayHcpcs,
      pdfLink: p.pdfLink,
      imageUrl: p.imageUrl,
      category: isComplex ? 'Complex' : 'Standard',
      sortOrder: hcpcsNum,
      justification: justification,
    };
  });

  finalResults.sort((a, b) => b.sortOrder - a.sortOrder);
  return {
    standard: finalResults.filter(p => p.category === 'Standard'),
    complex: finalResults.filter(p => p.category === 'Complex'),
  };
}
// ── Email body builders (all user fields esc_'d — INV-89 discipline) ──────
function intakeEmailShell_(title, innerHtml, subLabel) {
  // Chrome matched to buildBrandedEmailHtml_ (the 2026-08-11 restyle) so the
  // intake mail reads as the same product as the rest of the app's email —
  // in the intake mails' own light-blue accent since 25post B7: the
  // UMS mark ON THE CARD over a navy rule (logoUrl is a JPEG with no
  // transparency, so a navy band would frame a white rectangle), a right-
  // aligned mono module label, then the subject as a REAL heading rather than
  // an 18px line beside the logo.
  const P = CN_EMAIL_PALETTE;
  return (
    '<div style="margin:0;padding:0;background:' + P.paper + ';">' +
    '<div style="max-width:680px;margin:0 auto;padding:22px 12px;font-family:Arial,Helvetica,sans-serif;color:' + P.ink + ';">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + P.paperCard +
        ';border:1px solid ' + P.line + ';border-radius:12px;overflow:hidden;">' +
        '<tr><td style="padding:20px 26px 0;">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
            // The alt text carries the identity when a client blocks remote
            // images, which most do by default.
            '<td style="padding-bottom:14px;border-bottom:2px solid ' + P.intakeAccent + ';vertical-align:bottom;' +
              'font-size:15px;font-weight:700;letter-spacing:.4px;color:' + P.intakeInk + ';">' +
              '<img src="' + P.logoUrl + '" alt="UMS Team Tools" style="display:block;border:0;height:40px;width:auto;">' +
            '</td>' +
            '<td align="right" style="padding-bottom:14px;border-bottom:2px solid ' + P.intakeAccent + ';vertical-align:bottom;' +
              'font-family:\'Courier New\',monospace;font-size:9px;font-weight:700;letter-spacing:1.6px;' +
              'text-transform:uppercase;color:' + P.muted3 + ';">' + esc_(subLabel || 'Intake') + '</td>' +
          '</tr></table></td></tr>' +
        '<tr><td style="padding:18px 26px 0;font-size:22px;line-height:1.25;font-weight:700;' +
          'letter-spacing:-.01em;color:' + P.ink + ';">' + esc_(title) + '</td></tr>' +
        '<tr><td style="padding:12px 26px 0;"><div style="width:46px;height:3px;border-radius:2px;background:' + P.intakeAccent + ';"></div></td></tr>' +
        '<tr><td style="padding:16px 26px 6px;">' + innerHtml + '</td></tr>' +
        '<tr><td style="padding:0 26px 20px;"><div style="border-top:1px solid ' + P.line +
          ';padding-top:14px;font-family:\'Courier New\',monospace;font-size:10px;letter-spacing:1px;' +
          'text-transform:uppercase;color:' + P.muted3 + ';">UMS Team Tools &middot; Intake</div></td></tr>' +
      '</table>' +
    '</div></div>'
  );
}
/** The section band shared by the PPD and account bodies: an uppercase label
 *  on the intake tint (light blue since 25post B7, operator 2026-10-16 — the
 *  intake mails' own accent, not the navy of the other branded mail). */
function intakeSectionRowHtml_(label) {
  const P = CN_EMAIL_PALETTE;
  return '<tr><td colspan="2" style="height:16px;"></td></tr>' +
    '<tr><td colspan="2" style="padding:8px 10px;background:' + P.intakeTint +
      ';font-size:11px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:' + P.intakeInk + ';">' + label + '</td></tr>';
}
/** The answer chips — the form's own colours (25post B7): Yes green, No red,
 *  a picked option green, a warning option amber, a paralysis option light
 *  red, a "No" among severity options the dark chip. */
function intakePpdAnswerStyles_() {
  const P = CN_EMAIL_PALETTE;
  const chip = 'font-weight:bold;border-radius:4px;padding:2px 8px;display:inline-block;margin:1px 2px 1px 0;';
  return {
    green:  'background-color:' + P.accentSoft + ';color:' + P.accentDeep + ';border:1px solid ' + P.accentBorder + ';' + chip,
    red:    'background-color:' + P.dangerSoft + ';color:' + P.dangerDeep + ';border:1px solid ' + P.dangerBorder + ';' + chip,
    yellow: 'background-color:' + P.warnSoft + ';color:' + P.warnDeep + ';border:1px solid ' + P.warnBorder + ';' + chip,
    ink:    'background-color:' + P.ink + ';color:' + P.paperCard + ';border:1px solid ' + P.ink + ';' + chip,
  };
}
/** F-27 (2026-09-18): the PPD email rows, built SERVER-SIDE from the English
 *  bank and the client's ANSWERS map — the same walk as the client's
 *  `intakeCollectPpd_`, so the row order, headers, secondary flags and the
 *  notes pseudo-question are the bank's; the client's `rows[].label` is never
 *  read. `answers` keys are question numbers ('1', '31a', 'notes'). PURE. */
function intakePpdRowsEn_(answers) {
  const a = answers || {};
  const rows = [];
  for (let i = 1; i < INTAKE_PPD_Q_EN.length; i++) {
    const raw = INTAKE_PPD_Q_EN[i];
    if (!raw || !String(raw).trim()) continue;
    const isSecondary = /^\s+/.test(raw);
    const text = String(raw).trim();
    const m = text.match(/^(\d+[a-z]?)\./);
    if (!m) { rows.push({ isHeader: true, label: text }); continue; }
    const qNum = m[1];
    const v = a[qNum];
    rows.push({ qNum: qNum, label: text, value: (v == null ? '' : String(v)), isSecondary: isSecondary });
  }
  rows.push({ isHeader: true, label: INTAKE_PPD_NOTES_EN.title });
  const nv = a.notes;
  rows.push({ qNum: 'notes', label: INTAKE_PPD_NOTES_EN.label, value: (nv == null ? '' : String(nv)), isSecondary: false });
  return rows;
}
/** F-27: the PPD label for one question number, from the bank (amend banners). */
function intakePpdLabelEn_(qNum) {
  const rows = intakePpdRowsEn_({});
  for (let i = 0; i < rows.length; i++) if (rows[i].qNum === String(qNum)) return rows[i].label;
  return '';
}
/** F-27: the account-form rows (PMD / PAP), built from the English bank and the
 *  client's ANSWERS map keyed by form index — the client's `intakeCollectAcct_`
 *  walk. Headers come from the server layout (1-based HEADER_ROWS). PURE. */
function intakeAcctRowsEn_(formType, answers) {
  const qs = formType === 'PAP' ? INTAKE_PAP_Q_EN : INTAKE_PMD_Q_EN;
  const layout = formType === 'PAP' ? INTAKE_PAP_LAYOUT : INTAKE_PMD_LAYOUT;
  const a = answers || {};
  const rows = [], after = layout.PLACE_AFTER || {}, order = [];
  for (let i = 0; i < qs.length; i++) {   // the client's intakeAcctOrder_: a question named in PLACE_AFTER follows the one it names
    if (after[i] != null) continue;
    order.push(i);
    Object.keys(after).forEach(function (k) { if (after[k] === i) order.push(Number(k)); });
  }
  order.forEach(function (i) {
    const label = String(qs[i] || '');
    if (layout.HEADER_ROWS.indexOf(i + 1) >= 0) { rows.push({ qIndex: i, label: label, isHeader: true }); return; }
    const v = a[i] != null ? a[i] : a[String(i)];
    rows.push({ qIndex: i, label: label, value: (v == null ? '' : String(v)),
                // I8 (cycle 22): SECONDARY_QUESTION_ROWS is 0-based, as the body
                // builder reads it (only HEADER_ROWS is 1-based).
                isSecondary: layout.SECONDARY_QUESTION_ROWS.indexOf(i) >= 0 });
  });
  return rows;
}
/** PURE (25post B7) — the PPD rows grouped the way the email draws them
 *  (operator 2026-10-16): one row per question, except the arm questions 7–9
 *  and leg questions 10–12 on one row each, height and weight on one row, the
 *  ten pain sites 14–23 as one two-column block, and a lettered sub-question
 *  (31a, 33a, 39a) under its parent. The notes pseudo-question is its own box. */
function intakePpdEmailUnits_(rows) {
  const byQ = {};
  (rows || []).forEach(function (r) { if (r.qNum) byQ[r.qNum] = r; });
  const comboAt = {}, inCombo = {};
  INTAKE_PPD_EMAIL_COMBOS.forEach(function (c) {
    comboAt[c.qs[0]] = c;
    c.qs.forEach(function (q) { inCombo[q] = true; });
  });
  const pain = {};
  INTAKE_PPD_EMAIL_PAIN.forEach(function (q) { pain[q] = true; });
  const units = [];
  let painDone = false;
  (rows || []).forEach(function (r) {
    if (r.isHeader) { units.push({ kind: 'header', label: r.label }); return; }
    const q = String(r.qNum || '');
    if (q === 'notes') {
      // The notes box carries its own title, so the band above it would only
      // repeat it.
      if (units.length && units[units.length - 1].kind === 'header') units.pop();
      units.push({ kind: 'notes', label: r.label, value: r.value });
      return;
    }
    if (pain[q]) {
      if (painDone) return;
      painDone = true;
      units.push({ kind: 'pain', items: INTAKE_PPD_EMAIL_PAIN.map(function (p) {
        const pr = byQ[p] || {};
        return { qNum: p, label: String(pr.label || '').replace(/\?\s*$/, ''), value: pr.value || '' };
      }) });
      return;
    }
    if (comboAt[q]) {
      const c = comboAt[q];
      units.push({ kind: 'combo', label: c.label, parts: c.qs.map(function (x) {
        let v = (byQ[x] || {}).value || '';
        // A bare number gets its unit back (the form stores 64, says "in.").
        if (c.units && c.units[x] && /^\d+(\.\d+)?$/.test(String(v).trim())) v = String(v).trim() + ' ' + c.units[x];
        return { qNum: x, value: v };
      }) });
      return;
    }
    if (inCombo[q]) return;
    const sub = /^(\d+)[a-z]$/.exec(q);
    const prev = units[units.length - 1];
    if (sub && prev && prev.kind === 'row' && prev.qNum === sub[1] && !prev.sub) {
      prev.sub = { qNum: q, label: String(r.label || '').trim(), value: r.value };
      return;
    }
    units.push({ kind: 'row', qNum: q, label: r.label, value: r.value });
  });
  return units;
}
/** One PPD answer as the form colours it. Every value is escaped. */
function intakePpdAnswerHtml_(qNum, answerRaw) {
  const P = CN_EMAIL_PALETTE;
  const s = intakePpdAnswerStyles_();
  answerRaw = String(answerRaw == null ? '' : answerRaw);
  if (!answerRaw) return '<span style="color:' + P.muted3 + ';font-style:italic;font-weight:normal;">N/A</span>';
  const tones = INTAKE_PPD_EMAIL_TONES[qNum];
  if (tones) {
    return answerRaw.split(',').map(function (part) {
      const v = part.trim();
      const t = tones[v];
      const st = t === 'no' ? s.ink : t === 'danger' ? s.red : t === 'warn' ? s.yellow : '';
      return st ? '<span style="' + st + '">' + esc_(v) + '</span>' : '<b>' + esc_(v) + '</b>';
    }).join(' ');
  }
  if (INTAKE_PPD_EMAIL_PICKED_QS.indexOf(qNum) >= 0) {
    const parts = qNum === '1' ? answerRaw.split(',') : [answerRaw];
    return parts.map(function (part) { return '<span style="' + s.green + '">' + esc_(part.trim()) + '</span>'; }).join(' ');
  }
  if (answerRaw === 'Yes') return '<span style="' + s.green + '">Yes</span>';
  if (answerRaw === 'No') return '<span style="' + s.red + '">No</span>';
  return '<b>' + cnNlBr_(esc_(answerRaw)) + '</b>';
}
// rows: [{ qNum, label, value, isHeader, isSecondary }] — from intakePpdRowsEn_ (F-27)
function intakeBuildPpdBodyHtml_(patientInfo, rows, recData, selections) {
  const P = CN_EMAIL_PALETTE;
  const sep = ' <span style="color:' + P.muted2 + ';">&middot;</span> ';
  let html = '<table role="presentation" style="border-collapse:collapse;width:100%;font-size:14px;">';
  let notesHtml = '';
  intakePpdEmailUnits_(rows).forEach(function (u) {
    if (u.kind === 'header') { const label = esc_(u.label || ''); html += intakeSectionRowHtml_(label); return; }
    if (u.kind === 'notes') {
      notesHtml = intakeNotesBoxHtml_('Additional notes', u.value);
      return;
    }
    if (u.kind === 'pain') {
      const col = function (items) {
        return '<td width="50%" style="vertical-align:top;padding:0 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
          items.map(function (it) {
            return '<tr><td style="padding:7px 0;border-bottom:1px solid ' + P.line + ';font-size:14px;font-weight:600;color:' + P.ink + ';">' + esc_(it.label) + '</td>' +
              '<td align="right" style="padding:7px 0;border-bottom:1px solid ' + P.line + ';font-size:14px;">' + intakePpdAnswerHtml_(it.qNum, it.value) + '</td></tr>';
          }).join('') + '</table></td>';
      };
      const half = Math.ceil(u.items.length / 2);
      html += '<tr><td colspan="2" style="padding:4px 2px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
        col(u.items.slice(0, half)) + col(u.items.slice(half)) + '</tr></table></td></tr>';
      return;
    }
    const rowHtml = function (labelHtml, valueHtml) {
      return '<tr>' +
        '<td style="padding:8px 10px;border-bottom:1px solid ' + P.line + ';width:52%;vertical-align:top;font-weight:600;color:' + P.ink + ';">' + labelHtml + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid ' + P.line + ';vertical-align:top;">' + valueHtml + '</td></tr>';
    };
    if (u.kind === 'combo') {
      html += rowHtml(esc_(u.label), u.parts.map(function (pt) { return intakePpdAnswerHtml_(pt.qNum, pt.value); }).join(sep));
      return;
    }
    const r = u;
    const label = esc_(r.label || '');
    const answerRaw = String(r.value == null ? '' : r.value);
    let value = intakePpdAnswerHtml_(String(r.qNum || ''), answerRaw);
    let labelHtml = label;
    if (u.sub) {
      labelHtml += '<div style="margin-top:4px;padding-left:14px;font-weight:normal;font-style:italic;color:' + P.muted2 + ';">' + esc_(u.sub.label) + '</div>';
      value += '<div style="margin-top:4px;">' + intakePpdAnswerHtml_(u.sub.qNum, u.sub.value) + '</div>';
    }
    html += rowHtml(labelHtml, value);
  });
  html += '</table>' + notesHtml;

  // --- Recommendations ---
  html += '<table role="presentation" style="border-collapse:collapse;width:100%;font-size:14px;">' +
    intakeSectionRowHtml_('Recommended HCPCS') +
    '<tr><td colspan="2" style="padding:12px 0 0;">';
  const hasComplex = recData && recData.complex && recData.complex.length > 0;
  const hasStandard = recData && recData.standard && recData.standard.length > 0;
  if (!hasComplex && !hasStandard) {
    html += '<p style="color:' + P.muted2 + ';font-style:italic;">No products matched all criteria based on the provided answers.</p>';
  } else {
    if (hasComplex) {
      html += '<h4 style="margin:0 0 6px;color:' + P.intakeInk + ';">Complex Rehab</h4>' + intakeRecListHtml_(recData.complex, selections);
    }
    if (hasStandard) {
      if (hasComplex) html += '<div style="height:20px;"></div>';
      html += '<h4 style="margin:0 0 6px;color:' + P.intakeInk + ';">Standard Powerchair</h4>' + intakeRecListHtml_(recData.standard, selections);
    }
  }
  html += '</td></tr></table>';
  return html;
}
/** The boxed notes block both bodies close with — notes about the patient or
 *  the order as a whole, kept apart from the rows above (operator 2026-10-16). */
function intakeNotesBoxHtml_(title, value) {
  const P = CN_EMAIL_PALETTE;
  const v = String(value == null ? '' : value).trim();
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 4px;"><tr>' +
    '<td style="border:1px solid ' + P.lineStrong + ';border-radius:8px;padding:12px 14px;">' +
      '<div style="font-size:13px;font-weight:700;color:' + P.ink + ';">' + esc_(title) + '</div>' +
      '<div style="margin-top:4px;font-size:14px;line-height:1.5;color:' + (v ? P.ink : P.muted3) + ';' + (v ? '' : 'font-style:italic;') + '">' +
        (v ? cnNlBr_(esc_(v)) : 'None') + '</div>' +
    '</td></tr></table>';
}
// selections: { itemId: { status:'accepted'|'rejected'|'undecided'|'none', preferred:bool } }
// justification is server-generated (trusted) and intentionally carries inline
// markup, so it is injected raw; hcpcs / links / images are esc_'d.
/** Offerings URL scheme whitelist — the SERVER twin of the client
 *  intakeHttpOnly_ (intake/script_intake.html). esc_ prevents attribute
 *  breakout, but a `javascript:` URL typed into the operator-owned Offerings
 *  sheet (cols E/F) would still ship as a LIVE href/src — and this builder's
 *  output is injected into the preview modal via innerHTML
 *  (script_intake.html .intk-prev), where clicking it executes in the rep's
 *  session. The client rec cards (cycle-9 L-19) and the Catalog tab (batch 8)
 *  have carried this exact guard for the same two columns; the server sink was
 *  the one left open (seams-18 F1). Returns the raw trimmed URL or '' — the
 *  sinks keep their esc_. The regex is pinned byte-identical to the client
 *  twin, so the two boundaries cannot drift apart again. */
function intakeHttpOnly_(u) {
  u = String(u == null ? '' : u).trim();
  return /^https?:\/\//i.test(u) ? u : '';
}
function intakeRecListHtml_(items, selections) {
  selections = selections || {};
  const P = CN_EMAIL_PALETTE;
  // 2nd-pass email_styling.md: each product is a 2-cell TABLE row (image cell +
  // content cell) — NOT a flex <li> with filter:grayscale, both of which Outlook
  // drops. Rejected rows grey explicitly (bg + muted text), no filter.
  let out = '<table style="width:100%;border-collapse:collapse;font-size:14px;">';
  (items || []).forEach(function (product) {
    const itemId = String(product.hcpcs).replace(/\s+/g, '-');
    const pdfUrl = intakeHttpOnly_(product.pdfLink);   // seams-18 F1 — scheme-whitelist BEFORE the href/src
    const imgUrl = intakeHttpOnly_(product.imageUrl);
    const sel = selections[itemId] || {};
    const status = sel.status || 'none';
    const isPreferred = !!sel.preferred;
    const rejected = status === 'rejected';
    const rowBg = rejected ? P.paper : P.paperCard;
    const textColor = rejected ? P.muted3 : P.ink;

    let badge;
    if (status === 'accepted')       badge = '<span style="background:' + P.accentSoft + ';color:' + P.accentDeep + ';border:1px solid ' + P.accentBorder + ';padding:2px 6px;border-radius:4px;font-size:12px;">&#10004; Accepted</span>';
    else if (status === 'rejected')  badge = '<span style="background:' + P.dangerSoft + ';color:' + P.dangerDeep + ';border:1px solid ' + P.dangerBorder + ';padding:2px 6px;border-radius:4px;font-size:12px;">&#10008; Rejected</span>';
    else if (status === 'undecided') badge = '<span style="background:' + P.warnSoft + ';color:' + P.warnDeep + ';border:1px solid ' + P.warnBorder + ';padding:2px 6px;border-radius:4px;font-size:12px;">&#129300; Undecided/Maybe</span>';
    else                             badge = '<span style="background:' + P.paper + ';color:' + P.muted2 + ';border:1px solid ' + P.line + ';padding:2px 6px;border-radius:4px;font-size:12px;">Unconfirmed</span>';

    const star = isPreferred
      ? '<span style="font-size:20px;color:' + P.star + ';line-height:1;vertical-align:middle;">&#9733;</span> '
      : '';
    const title = pdfUrl
      ? '<a href="' + esc_(pdfUrl) + '" target="_blank" style="text-decoration:none;color:' + P.info + ';">' + esc_(product.hcpcs) + '</a>'
      : esc_(product.hcpcs);

    const imgCell = imgUrl
      ? '<td style="width:110px;padding:10px;border-bottom:1px solid ' + P.line + ';vertical-align:top;background:' + rowBg + ';"><img src="' + esc_(imgUrl) + (imgUrl.indexOf('?') >= 0 ? '&v=' : '?v=') + esc_(product.hcpcs) + '" alt="' + esc_(product.hcpcs) + '" style="width:100px;height:auto;border:1px solid ' + P.line + ';display:block;"></td>'
      : '<td style="width:1px;padding:0;border-bottom:1px solid ' + P.line + ';background:' + rowBg + ';"></td>';

    // justification is server-generated (trusted) + carries inline markup, so
    // it is injected RAW (INV-89 exception); hcpcs / links / images are esc_'d.
    out += '<tr>' + imgCell +
      '<td style="padding:10px;border-bottom:1px solid ' + P.line + ';vertical-align:top;background:' + rowBg + ';color:' + textColor + ';">' +
        '<table style="width:100%;border-collapse:collapse;"><tr>' +
          '<td style="font-weight:bold;font-size:16px;vertical-align:middle;">' + star + '<span>' + title + '</span></td>' +
          '<td style="text-align:right;vertical-align:middle;white-space:nowrap;">' + badge + '</td>' +
        '</tr></table>' +
        '<div style="color:' + (rejected ? P.muted3 : P.muted2) + ';margin-top:6px;">' + (product.justification || 'Eligible match.') + '</div>' +
      '</td>' +
    '</tr>';
  });
  out += '</table>';
  return out;
}
// rows: [{ qIndex, label, value, isHeader, isSecondary }] — account-creation forms.
// layout: INTAKE_PMD_LAYOUT | INTAKE_PAP_LAYOUT (server-held structural rules).
// imagesHtml: the insurance-card images block (send only — never in the preview
// hash); placed at the end of the Insurance section, and nothing at all when
// no image was attached (operator 2026-10-16).
// 25post B7: a label/value ledger with identifiers in a fixed-width face; from
// the attestations down, the statements the rep made are full-width boxes —
// green when confirmed, amber when not (a check, a cross for a deliberate No,
// an empty circle for no answer — operator 2026-10-19) — the availability answers sit side by
// side, and Other Notes closes the body in its own box.
function intakeBuildAcctBodyHtml_(rows, layout, imagesHtml) {
  const P = CN_EMAIL_PALETTE;
  const attest = layout.ATTEST_ROWS || [], avail = layout.AVAIL_ROWS || [], mono = layout.MONO_ROWS || [];
  let html = '<table role="presentation" style="border-collapse:collapse;width:100%;font-size:14px;">';
  let notesHtml = '';
  let availCells = [];
  const blank = '<span style="color:' + P.muted3 + ';font-style:italic;font-weight:normal;">N/A</span>';
  function flushAvail() {
    if (!availCells.length) return;
    html += '<tr><td colspan="2" style="padding:10px 10px 8px;border-bottom:1px solid ' + P.line + ';">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' + availCells.join('') + '</tr></table></td></tr>';
    availCells = [];
  }
  (rows || []).forEach(function (r) {
    const i = Number(r.qIndex);
    const label = esc_(r.label || '');
    const answerRaw = String(r.value == null ? '' : r.value);
    const isHeader = layout.HEADER_ROWS.indexOf(i + 1) >= 0;
    if (avail.indexOf(i) < 0) flushAvail();

    if (isHeader) {
      if (i === layout.IMAGES_BEFORE_ROW && imagesHtml) html += imagesHtml;
      html += intakeSectionRowHtml_(label);
      return;
    }
    if (!answerRaw && (layout.OMIT_BLANK_ROWS || []).indexOf(i) >= 0) return;   // an optional line nobody filled in
    if (i === layout.NOTES_ROW) { notesHtml = intakeNotesBoxHtml_(r.label || 'Other Notes', answerRaw); return; }
    if (attest.indexOf(i) >= 0) {
      const yes = answerRaw === 'TRUE';
      const tail = yes ? '' : ' &mdash; <strong>' + (answerRaw === 'FALSE' ? 'answered No' : 'not confirmed') + '</strong>';
      html += '<tr><td colspan="2" style="padding:5px 0;">' +
        '<div style="padding:10px 12px;border-radius:8px;font-size:14px;line-height:1.45;background:' + (yes ? P.accentSoft : P.warnSoft) +
          ';border:1px solid ' + (yes ? P.accentBorder : P.warnBorder) + ';color:' + (yes ? P.accentDeep : P.warnDeep) + ';">' +
          '<strong>' + (yes ? '&#10003; ' : answerRaw === 'FALSE' ? '&#10007; ' : '&#9675; ') + label + '</strong>' + tail + '</div></td></tr>';
      return;
    }
    if (avail.indexOf(i) >= 0) {
      const cutAt = answerRaw.indexOf(' — ');
      const head = cutAt >= 0 ? answerRaw.substring(0, cutAt) : answerRaw;
      const note = cutAt >= 0 ? answerRaw.substring(cutAt + 3) : '';
      availCells.push('<td width="50%" style="vertical-align:top;padding-right:12px;">' +
        '<div style="font-size:11px;color:' + P.muted2 + ';">' + label + '</div>' +
        '<div style="font-size:15px;font-weight:600;color:' + P.ink + ';">' + (head ? esc_(head) : blank) + '</div>' +
        (note ? '<div style="font-size:13px;color:' + P.muted + ';">' + esc_(note) + '</div>' : '') + '</td>');
      return;
    }

    let displayAnswer;
    const cond = layout.CONDITIONAL_FORMATTING_ROWS[i];
    if (cond && cond[answerRaw]) {
      const rule = cond[answerRaw];
      displayAnswer = '<span style="background-color:' + rule.bg + ';color:' + rule.fg + ';border:1px solid ' + rule.bg + ';border-radius:4px;padding:2px 8px;font-weight:bold;display:inline-block;">' + esc_(answerRaw) + '</span>';
    } else if (layout.CHECKBOX_ROWS.indexOf(i) >= 0) {
      // I5 (cycle 22): THREE states — a skipped toggle is not a "No".
      const checkColor = layout.CHECKBOX_WARN_ROWS.indexOf(i) >= 0 ? P.warnDeep : P.accentDeep;
      displayAnswer = (answerRaw === 'TRUE')
        ? '<span style="font-weight:bold;color:' + checkColor + ';">&#10003; Yes</span>'
        : (answerRaw === 'FALSE'
          ? '<span style="font-weight:bold;color:' + P.ink + ';">No</span>'
          : '<span style="color:' + P.muted3 + ';font-style:italic;">Not answered</span>');
    } else if (!answerRaw) {
      displayAnswer = blank;
    } else {
      displayAnswer = '<span style="font-weight:600;color:' + P.ink + ';' + (mono.indexOf(i) >= 0 ? 'font-family:\'Courier New\',monospace;font-weight:bold;' : '') + '">' + esc_(answerRaw) + '</span>';
    }

    const qStyle = layout.SECONDARY_QUESTION_ROWS.indexOf(i) >= 0
      ? 'font-weight:normal;font-style:italic;color:' + P.muted2 + ';padding-left:24px;'
      : 'font-weight:normal;color:' + P.muted + ';';
    html += '<tr>' +
      '<td style="padding:8px 10px;border-bottom:1px solid ' + P.line + ';width:44%;vertical-align:top;' + qStyle + '">' + label + '</td>' +
      '<td style="padding:8px 10px;border-bottom:1px solid ' + P.line + ';vertical-align:top;">' + displayAnswer + '</td></tr>';
  });
  flushAvail();
  html += '</table>' + notesHtml;
  return html;
}
// SHA-256 over the body+subject — guards the patient answers between Preview
// and Send (the rep may edit the form in between). Mirrors INV-41.
function intakeBodyHash_(html, subject) { return computeCnEmailHash_(html, subject, ''); }
// Two cards to a row at 260px (28post Batch B, operator 2026-12-29: too big in
// the email). They were 340px, one under another, so a front and a back took a
// screen of their own. A TABLE of fixed halves, never floats or inline blocks:
// Outlook keeps the halves, and on a phone the picture shrinks with its half.
// The width attribute is for Outlook, which ignores CSS width on an image.
const INTAKE_EMAIL_IMG_WIDTH = 260;
const INTAKE_EMAIL_IMG_PER_ROW = 2;
function intakeEmailImgStyle_() {
  return 'display:block;width:' + INTAKE_EMAIL_IMG_WIDTH + 'px;max-width:100%;height:auto;border:1px solid ' + CN_EMAIL_PALETTE.line + ';border-radius:6px;';
}
/** The table around the images. The preview draws it too, from this object
 *  (`imgGrid`), so its numbers live here alone. */
function intakeEmailImgGrid_() {
  return { per: INTAKE_EMAIL_IMG_PER_ROW, width: INTAKE_EMAIL_IMG_WIDTH, table: 'border-collapse:collapse;table-layout:fixed;width:100%;',
    cell: 'width:' + Math.round(100 / INTAKE_EMAIL_IMG_PER_ROW) + '%;padding:8px 8px 0 0;vertical-align:top;', img: intakeEmailImgStyle_() };
}
/** PURE — image sources to the grid. MIRRORED by the preview's
 *  intakePreviewImgGrid_ (script_intake.html); a Node pin compares the two. */
function intakeEmailImgGridHtml_(srcs, g) {
  let out = '';
  for (let r = 0; r < srcs.length; r += g.per) {
    out += '<tr>';
    for (let c = 0; c < g.per; c++) {
      const n = r + c;
      out += '<td style="' + g.cell + '">' + (n < srcs.length
        ? '<img src="' + esc_(srcs[n]) + '" alt="Insurance card image ' + (n + 1) + '" width="' + g.width + '" style="' + g.img + '" />' : '') + '</td>';
    }
    out += '</tr>';
  }
  return '<table width="100%" style="' + g.table + '">' + out + '</table>';
}
// The preview's place for the images (operator 2026-10-19): the images never
// travel at preview, so the browser fills this row from the ones the rep
// attached. It is outside the hashed body, so the INV-41 contract is untouched.
const INTAKE_PREVIEW_IMG_SLOT = '<tr data-intk-img-slot="1"></tr>';
function intakeDecodeImages_(images) {
  const inlineImagesObj = {};
  let sectionHtml = '';
  if (!images || !images.length) return { inlineImagesObj: inlineImagesObj, sectionHtml: '', count: 0 };
  const capped = images.slice(0, CONFIG.INTAKE.MAX_IMAGES);
  // 25post B7: a row INSIDE the body table, at the end of the Insurance
  // section — the cards beside the member IDs they show, two to a row
  // (intakeEmailImgGridHtml_); returned empty when no image decodes, so an
  // email without cards has no images section at all.
  const cids = [];
  capped.forEach(function (b64, index) {
    const str = String(b64 || '');
    if (str.length > CONFIG.INTAKE.MAX_IMAGE_CHARS) throw new Error('An attached image is too large (max ~5MB each).');
    if (str.indexOf('data:') !== 0 || str.indexOf(',') < 0) return;
    const cid = 'attachedImage' + index;
    // Parse the data URL robustly: data:[<mediatype>][;base64],<payload>.
    // The mediatype runs from after 'data:' to the first ','; a naive
    // substring(5, indexOf(';')) yields a garbage type (or "data:") when the
    // URL has no ';' marker — and Utilities.base64Decode then throws on a
    // non-base64 payload. We only inline base64 data URLs (what the client
    // sends); anything else is skipped rather than crashing the whole send.
    const comma = str.indexOf(',');
    const meta = str.substring(5, comma);            // between 'data:' and ','
    if (!/;base64$/i.test(meta)) return;             // not a base64 data URL — skip
    const contentType = meta.replace(/;base64$/i, '') || 'application/octet-stream';
    const data = str.substring(comma + 1);
    const blob = Utilities.newBlob(Utilities.base64Decode(data), contentType, cid);
    inlineImagesObj[cid] = blob;
    cids.push('cid:' + cid);
  });
  const n = cids.length;
  if (n) {
    sectionHtml = '<tr><td colspan="2" style="padding:10px 10px 12px;border-bottom:1px solid ' + CN_EMAIL_PALETTE.line + ';">' +   // mirrored by the preview's imgCellStyle
      '<div style="font-size:12px;color:' + CN_EMAIL_PALETTE.muted + ';">Insurance card images (' + n + ')</div>' + intakeEmailImgGridHtml_(cids, intakeEmailImgGrid_()) + '</td></tr>';
  }
  // F57 (Cycle 28): `count` is the images INLINED — the store and the audit
  // row recorded the number offered, so one that was not a base64 picture
  // (skipped above) still counted as sent.
  return { inlineImagesObj: inlineImagesObj, sectionHtml: sectionHtml, count: n };
}

// ════════════════════════════════════════════════════════════════════════════
//  INTAKE ENDPOINTS  (two-stage: preview → send; all require an enrolled rep)
// ════════════════════════════════════════════════════════════════════════════

// ── PPD ──
// ── Amend & re-send (operator 2026-08-25 — batch 4) ─────────────────────────
// The submission tabs are APPEND-ONLY (the §164.312(c) discipline shared with
// FormSubmissions) — an amendment is a NEW submission row linked to the
// original via the trailing AmendsId column; the original row is never
// touched. Both the USER and the RECIPIENT always see it is an amendment:
// the subject gains an "AMENDED: " prefix and the email opens with a banner
// naming the original send date + the changed fields (both applied AFTER the
// INV-41 hash check, the feedbackCta/drResolveCta placement, so the
// preview-hash contract over the BASE body/subject is untouched).
/** Pure (Node-pinned): the answer keys whose trimmed values differ. Union of
 *  keys, insertion-ordered old→new. An EMPTY diff means a re-send — the
 *  banner says so instead of implying content changed. */
function intakeAmendDiff_(oldAnswers, newAnswers) {
  const a = oldAnswers || {}, b = newAnswers || {};
  const keys = Object.keys(a);
  Object.keys(b).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
  return keys.filter(function (k) {
    return String(a[k] == null ? '' : a[k]).trim() !== String(b[k] == null ? '' : b[k]).trim();
  });
}
/** The amendment banner (email-safe: table/inline styles only — no flex). */
function intakeAmendBannerHtml_(sentTs, changedLabels) {
  const P = CN_EMAIL_PALETTE;
  const what = (changedLabels && changedLabels.length)
    ? 'Changed: ' + changedLabels.slice(0, 8).map(function (l) { return esc_(l); }).join('; ') +
      (changedLabels.length > 8 ? '; and ' + (changedLabels.length - 8) + ' more' : '')
    : 'Content unchanged — this is a re-send of the original.';
  return '<table style="border-collapse:collapse;width:100%;margin-bottom:14px;"><tr>' +
    '<td style="background:' + P.warnSoft + ';border:1px solid ' + P.warnBorder + ';border-radius:6px;padding:10px 14px;">' +
      '<div style="font-weight:700;color:' + P.brand + ';">AMENDED SUBMISSION</div>' +
      '<div style="font-size:13px;color:' + P.muted2 + ';margin-top:2px;">Supersedes the version sent ' + esc_(sentTs) + '. ' + what + '</div>' +
    '</td></tr></table>';
}
/** Locate + validate the amendment source: must exist for this form type and
 *  belong to the CALLER (owner-only — an amendment sends under the sender's
 *  name; the IntakeFeedback forged-id rule applied to a write). Bounded
 *  id-column scan. Returns { ts, answers } or null. */
/** INT-2 (cycle 23) — the refusal for amending a submission someone already
 *  amended: name the newer one, so the rep amends THAT. */
function intakeSupersededMsg_(sup) {
  return 'This submission was already amended' + (sup && sup.timestamp ? ' on ' + sup.timestamp : '') +
    ' — open the newest version from the Sent tab and amend that, so the earlier amendment\'s changes are kept. Nothing was sent.';
}
function intakeAmendSource_(ft, amendsId, emp) {
  const id = String(amendsId || '').trim();
  if (!id) return null;
  const sheet = getIntakeSubmissionSheet_(ft);
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const isPpd = ft === 'PPD';
  const width = isPpd ? INTAKE_PPD_SUB_HEADERS.length : INTAKE_ACCT_SUB_HEADERS.length;
  const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() !== id) continue;
    const row = sheet.getRange(i + 2, 1, 1, width).getValues()[0];
    if (String(row[2] || '').trim() !== emp.id) return null;   // owner-only
    // INT-2 (cycle 23): an amendment that is itself ALREADY AMENDED is refused.
    // The guard was client-only, so a stale detail view or a second window
    // amended the original again — dropping the first amendment's changes
    // under a banner that said it superseded the original. AmendsId is the
    // trailing header column (the detail view's supersededBy reads the same).
    if (sheet.getLastColumn() >= width) {
      const amends = sheet.getRange(2, width, last - 1, 1).getValues();
      for (let k = 0; k < amends.length; k++) {
        if (String(amends[k][0] || '').trim() === id) {
          const meta = sheet.getRange(k + 2, 1, 1, 2).getValues()[0];
          return { superseded: { submissionId: String(meta[0] || ''), timestamp: intakeTsString_(meta[1]) } };
        }
      }
    }
    let answers = {};
    try { answers = JSON.parse(isPpd ? row[6] : row[7]) || {}; } catch (e) {}
    return { ts: intakeTsString_(row[1]), answers: answers };
  }
  return null;
}
function intakePreviewPPD(payload) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    payload = payload || {};
    const patientInfo = String(payload.patientInfo || '').trim();
    if (!patientInfo) return { error: 'Enter the Patient Name & Trx# before previewing.' };
    const recData = intakeFilterRecommendations_(payload.answers || {}, getIntakeOfferings_());
    const subject = 'PPD for ' + patientInfo;
    const body = intakeBuildPpdBodyHtml_(patientInfo, intakePpdRowsEn_(payload.answers), recData, null);   // F-27: labels from the bank, never the client
    const html = intakeEmailShell_(subject, body, 'Intake · PPD');
    // I3 follow-up (cycle 22): an answer with no number in it ran NO weight-
    // capacity check — said in the explain factors, now also on the screen the
    // rep reads before sending (additive; the engine is unchanged).
    const wp = intakeDeriveClinicalFactors_(payload.answers || {}).patient;
    const weightUnreadable = !!wp.weightUnreadable;
    return { success: true, html: html, subject: subject, recommendations: recData, bodyHash: intakeBodyHash_(body, subject),
             answersHash: intakePpdAnswersHash_(patientInfo, payload.answers, subject),   // INT2-4
             weightUnreadable: weightUnreadable,
             // Batch 11: the out-of-range reading and the bounds, so the warning names them
             weightImplausible: wp.weightImplausible || 0,
             weightRange: [INTAKE_WEIGHT_MIN_LBS, INTAKE_WEIGHT_MAX_LBS] };
  } catch (err) { return { error: err.message }; }
}
/** INT2-4 (cycle 23) — the preview hash of the ANSWERS alone: the PPD body
 *  built with no recommendations. Lets a failed send tell "your answers
 *  changed" from "the catalog changed". */
function intakePpdAnswersHash_(patientInfo, answers, subject) {
  return intakeBodyHash_(intakeBuildPpdBodyHtml_(patientInfo, intakePpdRowsEn_(answers), { complex: [], standard: [] }, null), subject);
}
function intakeStoreOversizeError_(cellStrings) {
  for (let i = 0; i < cellStrings.length; i++) {
    if (String(cellStrings[i] || '').length > INTAKE_STORE_CELL_MAX) {
      return 'This submission is too large to store (a field exceeds the ' +
        'spreadsheet cell limit). Trim any very long pasted text and try again.';
    }
  }
  return null;
}
function intakeStoreFailWarn_(emp, formType, submissionId, err) {
  const msg = String((err && err.message) || err || 'unknown').substring(0, 300);
  console.warn('intake ' + formType + ' submission store failed: ' + msg);
  try {
    writeAuditLog_(emp, 'IntakeStoreFail', fmtDate_(new Date()), '', false, 0,
      'type=' + formType + '; submissionId=' + submissionId + '; err=' + msg, emp.email);
  } catch (e) { console.warn('IntakeStoreFail audit write failed: ' + e.message); }
  return 'Email sent, but the submission record could NOT be saved (' + msg + '). ' +
    'The Sent tab will not show this submission — tell your manager.';
}
function intakeSendPPD(payload, recipientSpec, expectedBodyHash) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false, error: 'Not authorized.' };
    payload = payload || {};
    const patientInfo = String(payload.patientInfo || '').trim();
    if (!patientInfo) return { success: false, error: 'Patient Name & Trx# is required.' };

    const recData = intakeFilterRecommendations_(payload.answers || {}, getIntakeOfferings_());
    const subject = 'PPD for ' + patientInfo;
    // Re-build WITHOUT selections to verify the patient answers haven't drifted.
    const ppdRows = intakePpdRowsEn_(payload.answers);   // F-27
    const baseBody = intakeBuildPpdBodyHtml_(patientInfo, ppdRows, recData, null);
    // The hash is REQUIRED (L2 — parity with emailFromCallNote/INV-41): a
    // direct RPC without it must not bypass the preview gate.
    if (!expectedBodyHash) {
      return { success: false, error: 'Missing preview hash — open Preview and send from there.' };
    }
    if (intakeBodyHash_(baseBody, subject) !== expectedBodyHash) {
      // INT2-4 (cycle 23): the body hash covers the RECOMMENDATIONS too, so an
      // operator's catalog edit between preview and send read as "The form
      // changed" — the rep re-checked answers that had not moved. When the
      // answers alone still match the preview, say what really changed.
      const answersSame = !!payload.previewAnswersHash &&
        intakePpdAnswersHash_(patientInfo, payload.answers, subject) === payload.previewAnswersHash;
      return { success: false, error: answersSame
        ? 'The recommended products changed since you previewed (the product catalog was updated). Preview again to see the current list before sending.'
        : 'The form changed since you previewed it. Please preview again before sending.' };
    }
    const recipient = intakeResolveRecipient_('PPD', recipientSpec);
    const extRefuse = intakeExternalRecipientCheck_(recipient, recipientSpec);   // INT-3
    if (extRefuse) return extRefuse;
    // Amend & re-send (operator 2026-08-25): validate the source BEFORE the
    // send — a bad/foreign id fails the whole send rather than silently
    // sending an unmarked amendment.
    const amendId = String(payload.amendsSubmissionId || '').trim();
    let amendSrc = null;
    if (amendId) {
      amendSrc = intakeAmendSource_('PPD', amendId, emp);
      if (!amendSrc) return { success: false, error: 'The submission being amended was not found (or is not yours).' };
    if (amendSrc.superseded) return { success: false, error: intakeSupersededMsg_(amendSrc.superseded) };   // INT-2
    }
    // The submission id is minted BEFORE the send so the feedback button can
    // reference it; the CTA + the amendment banner/prefix ride the FINAL body
    // only (post-hash-check — the drResolveCtaHtml_ pattern), so the INV-41
    // preview contract, which covers the BASE body + subject, is untouched.
    const submissionId = Utilities.getUuid();
    let amendBanner = '', sendSubject = subject;
    if (amendSrc) {
      const changedKeys = intakeAmendDiff_(amendSrc.answers, payload.answers || {});
      const amendLabels = changedKeys.map(function (k) { const lbl = intakePpdLabelEn_(k); return lbl || ('Q' + k); });   // F-27: the bank's labels
      amendBanner = intakeAmendBannerHtml_(amendSrc.ts, amendLabels);
      sendSubject = 'AMENDED: ' + subject;
    }
    const finalBody = amendBanner + intakeBuildPpdBodyHtml_(patientInfo, ppdRows, recData, payload.selections || {})
      + (isOrgEmail_(recipient) ? intakeFeedbackCta_(submissionId, 'PPD') : '');   // INT-3: the feedback page needs a staff sign-in
    const html = intakeEmailShell_(sendSubject, finalBody, 'Intake · PPD');

    // M-5 (cycle 10): size-bound the PHI store cells BEFORE the send (INV-96
    // spirit — the public form path has had these caps since the hardening
    // pass; this authenticated path had none). Rejecting pre-send means we
    // never email a submission we can't record.
    const answersJson = JSON.stringify(payload.answers || {});
    const recJson = JSON.stringify(recData);
    const selJson = JSON.stringify(payload.selections || {});
    const oversize = intakeStoreOversizeError_([answersJson, recJson, selJson]);
    if (oversize) return { success: false, error: oversize };

    sendRepEmail_(emp, { to: recipient, bcc: getIntakeBccEmail_(), subject: sendSubject, htmlBody: html });   // Round-1 #8

    let storeWarning = null;
    try {
      getIntakeSubmissionSheet_('PPD').appendRow(sheetSafeRow_([
        submissionId, fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), emp.id, emp.name,
        patientInfo, String(payload.language || 'EN'),
        answersJson, recJson, selJson, recipient, amendId,
      ]));
    } catch (e) { storeWarning = intakeStoreFailWarn_(emp, 'PPD', submissionId, e); }

    writeAuditLog_(emp, 'IntakeSent', fmtDate_(new Date()), '', false, 0,
      'type=PPD; submissionId=' + submissionId + '; recipientDomain=' + intakeEmailDomain_(recipient) +
      (amendId ? '; amends=' + amendId : ''), emp.email);

    return { success: true, recipient: recipient, submissionId: submissionId, storeWarning: storeWarning };
  } catch (err) { return { success: false, error: err.message }; }
}
// ── PMD / PAP account creation (shared shape) ──
function intakePreviewAcct_(formType, payload) {
  const emp = getEmployeeInfo_();
  if (!emp) return { error: 'Not authorized.' };
  payload = payload || {};
  const patientInfo = String(payload.patientInfo || '').trim();
  if (!patientInfo) return { error: 'Enter the Patient Name before previewing.' };
  const dob = String(payload.dob || '').trim();
  const layout = formType === 'PAP' ? INTAKE_PAP_LAYOUT : INTAKE_PMD_LAYOUT;
  const subject = (formType === 'PAP' ? 'PAP' : 'PMD') + ' Account Creation for ' + patientInfo + (dob ? ' ' + dob : '');
  const rows = intakeAcctRowsEn_(formType, payload.answers);   // F-27
  const body = intakeBuildAcctBodyHtml_(rows, layout);
  const html = intakeEmailShell_(subject, intakeBuildAcctBodyHtml_(rows, layout, INTAKE_PREVIEW_IMG_SLOT), 'Intake · ' + (formType === 'PAP' ? 'PAP' : 'PMD'));
  return { success: true, html: html, subject: subject, bodyHash: intakeBodyHash_(body, subject),
    imgCellStyle: 'padding:10px 10px 12px;border-bottom:1px solid ' + CN_EMAIL_PALETTE.line + ';',
    imgCaptionStyle: 'font-size:12px;color:' + CN_EMAIL_PALETTE.muted + ';', imgGrid: intakeEmailImgGrid_() };
}
function intakeSendAcct_(formType, payload, recipientSpec, images, expectedBodyHash) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  payload = payload || {};
  const patientInfo = String(payload.patientInfo || '').trim();
  if (!patientInfo) return { success: false, error: 'Patient Name is required.' };
  const dob = String(payload.dob || '').trim();
  const layout = formType === 'PAP' ? INTAKE_PAP_LAYOUT : INTAKE_PMD_LAYOUT;
  const subject = (formType === 'PAP' ? 'PAP' : 'PMD') + ' Account Creation for ' + patientInfo + (dob ? ' ' + dob : '');

  const acctRows = intakeAcctRowsEn_(formType, payload.answers);   // F-27
  const body = intakeBuildAcctBodyHtml_(acctRows, layout);
  // Hash REQUIRED (L2) — same preview-gate parity as intakeSendPPD.
  if (!expectedBodyHash) {
    return { success: false, error: 'Missing preview hash — open Preview and send from there.' };
  }
  if (intakeBodyHash_(body, subject) !== expectedBodyHash) {
    return { success: false, error: 'The form changed since you previewed it. Please preview again before sending.' };
  }
  const recipient = intakeResolveRecipient_(formType, recipientSpec);
  const extRefuse = intakeExternalRecipientCheck_(recipient, recipientSpec);   // INT-3
  if (extRefuse) return extRefuse;

  // Amend & re-send (operator 2026-08-25) — see intakeSendPPD; validated
  // before the send, applied post-hash.
  const amendId = String(payload.amendsSubmissionId || '').trim();
  let amendSrc = null;
  if (amendId) {
    amendSrc = intakeAmendSource_(formType, amendId, emp);
    if (!amendSrc) return { success: false, error: 'The submission being amended was not found (or is not yours).' };
    if (amendSrc.superseded) return { success: false, error: intakeSupersededMsg_(amendSrc.superseded) };   // INT-2
  }
  let sendSubject = subject, amendBanner = '';
  if (amendSrc) {
    const changedKeys = intakeAmendDiff_(amendSrc.answers, payload.answers || {});
    const labelByKey = {};
    acctRows.forEach(function (r) { if (r.qIndex != null && !r.isHeader) labelByKey[r.qIndex] = r.label || String(r.qIndex); });   // F-27: the bank's labels
    amendBanner = intakeAmendBannerHtml_(amendSrc.ts, changedKeys.map(function (k) { return labelByKey[k] || ('#' + k); }));
    sendSubject = 'AMENDED: ' + subject;
  }

  // Images ride at send only (not part of the preview hash). Append the image
  // section to the inner body, then wrap — no brittle string surgery.
  let inlineImagesObj = {}, imagesHtml = '', imgCount = 0;
  const imgOffered = (images && images.length) ? images.length : 0;
  if (imgOffered > 0) {
    const decoded = intakeDecodeImages_(images);
    inlineImagesObj = decoded.inlineImagesObj;
    imagesHtml = decoded.sectionHtml;
    imgCount = decoded.count;   // F57: what the email carries, never what was offered
  }
  // 25post B7: the images sit inside the Insurance section, so the final body
  // is rebuilt with them; the hash above was checked over the image-free body.
  const innerBody = amendBanner + (imagesHtml ? intakeBuildAcctBodyHtml_(acctRows, layout, imagesHtml) : body);
  // Feedback CTA: id minted pre-send (see intakeSendPPD); the acct forms have
  // no preview-hash over the inner body sections the CTA joins, but the same
  // final-body-only placement keeps the two send paths uniform.
  const submissionId = Utilities.getUuid();
  const htmlBody = intakeEmailShell_(sendSubject, innerBody + (isOrgEmail_(recipient) ? intakeFeedbackCta_(submissionId, formType) : ''),   // INT-3
    'Intake · ' + (formType === 'PAP' ? 'PAP' : 'PMD'));

  // M-5 (cycle 10): size-bound the PHI store cell BEFORE the send (INV-96
  // spirit) — never email a submission we can't record.
  const answersJson = JSON.stringify(payload.answers || {});
  const oversize = intakeStoreOversizeError_([answersJson]);
  if (oversize) return { success: false, error: oversize };

  sendRepEmail_(emp, { to: recipient, bcc: getIntakeBccEmail_(), subject: sendSubject, htmlBody: htmlBody, inlineImages: inlineImagesObj });   // Round-1 #8

  let storeWarning = null;
  // F49 (cycle 25): the DOB lands in a '@' cell (INTAKE_ACCT_TEXT_IDX) through
  // the positional text-safe append, which needs the ScriptLock held — taken
  // for the store write only, AFTER the send (g34: mail never inside a lock).
  // A lock timeout is a store failure like any other: warned, never a lost send.
  const storeLock = LockService.getScriptLock();
  try {
    storeLock.waitLock(15000);
    appendRowsTextSafe_(getIntakeSubmissionSheet_(formType), [[
      submissionId, fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), emp.id, emp.name,
      patientInfo, dob, String(payload.language || 'EN'),
      answersJson, recipient, imgCount, amendId,
    ]], INTAKE_ACCT_TEXT_IDX);
  } catch (e) { storeWarning = intakeStoreFailWarn_(emp, formType, submissionId, e); }
  finally { try { storeLock.releaseLock(); } catch (_) {} }

  writeAuditLog_(emp, 'IntakeSent', fmtDate_(new Date()), '', false, 0,
    'type=' + formType + '; submissionId=' + submissionId + '; recipientDomain=' + intakeEmailDomain_(recipient) + '; images=' + imgCount +
    (amendId ? '; amends=' + amendId : ''), emp.email);

  return { success: true, recipient: recipient, submissionId: submissionId, storeWarning: storeWarning,
    imagesSent: imgCount, imagesOffered: imgOffered };   // F57: the page says when they differ
}
function intakePreviewPMD(payload) { try { return intakePreviewAcct_('PMD', payload); } catch (e) { return { error: e.message }; } }
function intakeSendPMD(payload, recipientSpec, images, expectedBodyHash) { try { return intakeSendAcct_('PMD', payload, recipientSpec, images, expectedBodyHash); } catch (e) { return { success: false, error: e.message }; } }
function intakePreviewPAP(payload) { try { return intakePreviewAcct_('PAP', payload); } catch (e) { return { error: e.message }; } }
function intakeSendPAP(payload, recipientSpec, images, expectedBodyHash) { try { return intakeSendAcct_('PAP', payload, recipientSpec, images, expectedBodyHash); } catch (e) { return { success: false, error: e.message }; } }
/** PURE (INT-3, cycle 23 Batch 11; Node-pinned) — an intake email carries
 *  full PHI, and the custom recipient accepts any address. One outside the
 *  org's domains (CONFIG.ORG_EMAIL_DOMAINS, read through isOrgEmail_) is sent
 *  only once the rep has CONFIRMED that domain: the refusal names it, the
 *  client asks, and the resend carries `confirmedExternal` equal to it. The
 *  check is the server's (INT-2's lesson: a client-only guard is no guard),
 *  and nothing is sent until it passes. Returns null when the send may go. */
function intakeExternalRecipientCheck_(recipient, spec) {
  if (isOrgEmail_(recipient)) return null;
  const domain = intakeEmailDomain_(recipient);
  if (spec && String(spec.confirmedExternal || '').trim().toLowerCase() === domain) return null;
  return { success: false, needsExternalConfirm: domain,
    error: recipient + ' is outside UniversalMed Supply (' + domain + '). Confirm before patient information is sent there. Nothing was sent.' };
}
function intakeEmailDomain_(email) {
  const at = String(email || '').indexOf('@');
  return at >= 0 ? String(email).substring(at + 1).toLowerCase() : '(none)';
}

// ── Intake submissions viewer (P15) ─────────────────────────────────────────
// In-app review of sent PPD / PMD / PAP submissions, replacing "open the PHI
// spreadsheet". Caller-scoped: a rep sees only rows they authored; a manager
// sees everyone's (parallels the Sent Forms / managerGetFormSubmission model).
// Read-only — the submission tabs stay append-only.
/** Timestamp cells ("yyyy-MM-dd HH:mm:ss") are Sheets-coerced to Dates on
 *  read — recover them in the INTAKE spreadsheet's OWN tz (the tz that did
 *  the coercing), like every sibling helper (kbCellTs_/trainCellTs_/
 *  cnTimestampString_). F(cycle-8): this used CONFIG.TIMEZONE, which is only
 *  equivalent while the Intake sheet's tz matches CONFIG — the exact drift
 *  Storage Health warns about; under drift the Sent-tab timestamps + the
 *  ACCT dob shifted by the offset. Falls back to CONFIG.TIMEZONE if the
 *  spreadsheet is unreachable (the caller is already reading from it, so
 *  that path is theoretical). */
function intakeTsString_(v) {
  if (!(v instanceof Date)) return String(v == null ? '' : v);
  let tz = CONFIG.TIMEZONE;
  try { tz = getIntakeSS_().getSpreadsheetTimeZone() || tz; } catch (e) {}
  return Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm:ss');
}
/** Metadata-only list across all three submission tabs, newest-first, capped
 *  at INTAKE_LIST_CAP_. Answers never ride the list — details come one at a
 *  time via intakeGetSubmission. An unreachable Intake spreadsheet / tab skips
 *  that form type rather than failing the whole list (best-effort posture). */
function intakeListMySubmissions() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const out = [];
    // I4 (cycle 22): a form type whose tab could not be read is NAMED. It used
    // to be skipped silently, so an unreachable Intake store rendered "No
    // matching intake submissions" — which invites a PHI re-send.
    const failedTypes = [];
    INTAKE_FORM_TYPES_.forEach(function (ft) {
      let sheet;
      try { sheet = getIntakeSubmissionSheet_(ft); } catch (e) { failedTypes.push(ft); return; }
      const last = sheet.getLastRow();
      if (last < 2) return;
      const isPpd = ft === 'PPD';
      // Cycle-9 L-16: METADATA-ONLY projection — the old full-width read
      // pulled every patient's AnswersJSON (+ the PPD Recommendations/
      // Selections blobs) on every Sent-tab open, for a list that surfaces
      // only id/timestamp/rep/patient/language/recipient. Two column-bounded
      // reads per tab skip the heavy JSON columns entirely; the detail
      // endpoint keeps its own bounded one-row lookup (INV-116).
      const metaWidth = isPpd ? 6 : 7;   // …Language (PPD) / …Language incl. DOB (ACCT)
      const recipCol = isPpd ? 9 : 8;    // Recipient (0-based; past the JSON blobs)
      const n = last - 1;
      const rows = sheet.getRange(2, 1, n, metaWidth).getValues();
      const recips = sheet.getRange(2, recipCol + 1, n, 1).getValues();
      // Amend & re-send (operator 2026-08-25): the trailing AmendsId column —
      // a legacy tab narrower than the healed header reads as blank.
      const amendCol = (isPpd ? INTAKE_PPD_SUB_HEADERS : INTAKE_ACCT_SUB_HEADERS).length;   // 1-based
      const amends = sheet.getLastColumn() >= amendCol ? sheet.getRange(2, amendCol, n, 1).getValues() : null;
      // id → the amending submission's {id, ts}: an item someone amended
      // renders "superseded". Built over the FULL tab (pre-visibility) so a
      // manager view and the owner view agree.
      const superseded = {};
      if (amends) for (let i = 0; i < n; i++) {
        const src = String(amends[i][0] || '').trim();
        if (src) superseded[src] = { submissionId: String(rows[i][0] || ''), timestamp: intakeTsString_(rows[i][1]) };
      }
      for (let i = 0; i < rows.length; i++) {
        const repId = String(rows[i][2] || '').trim();
        if (!emp.isManager && repId !== emp.id) continue;
        const sid = String(rows[i][0] || '');
        out.push({
          formType: ft,
          submissionId: sid,
          timestamp: intakeTsString_(rows[i][1]),
          repId: repId,
          repName: String(rows[i][3] || ''),
          patientInfo: String(rows[i][4] || ''),
          language: isPpd ? String(rows[i][5] || 'EN') : String(rows[i][6] || 'EN'),
          recipient: String(recips[i][0] || ''),
          amendsId: amends ? String(amends[i][0] || '').trim() : '',
          supersededBy: superseded[sid] || null,
        });
      }
    });
    out.sort(function (a, b) { return b.timestamp.localeCompare(a.timestamp); });
    // C17 batch-5 (INV-169): a payload-capped reader returns its PRE-SLICE
    // total — for a manager this list spans ALL reps × 3 form types, so a
    // silent 100-cap read as "exactly 100 submissions exist".
    const total = out.length;
    if (out.length > INTAKE_LIST_CAP_) out.length = INTAKE_LIST_CAP_;
    return { submissions: out, isManager: !!emp.isManager, total: total, cap: INTAKE_LIST_CAP_, failedTypes: failedTypes };
  } catch (err) { return { error: err.message }; }
}
/** Full detail for one submission — same scoping as the list (owner or
 *  manager). Bounded lookup: id-column scan, then a single full-row fetch
 *  (the L9 pattern), so viewing one submission never reads every patient's
 *  answers. */
function intakeGetSubmission(formType, submissionId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const ft = String(formType || '').trim().toUpperCase();
    if (INTAKE_FORM_TYPES_.indexOf(ft) < 0) return { error: 'Unknown form type.' };
    const id = String(submissionId || '').trim();
    if (!id) return { error: 'Missing submission id.' };
    const sheet = getIntakeSubmissionSheet_(ft);
    const last = sheet.getLastRow();
    if (last < 2) return { error: 'Submission not found.' };
    const isPpd = ft === 'PPD';
    const width = isPpd ? INTAKE_PPD_SUB_HEADERS.length : INTAKE_ACCT_SUB_HEADERS.length;
    const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
    let row = null;
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === id) {
        row = sheet.getRange(i + 2, 1, 1, width).getValues()[0];
        break;
      }
    }
    if (!row) return { error: 'Submission not found.' };
    const repId = String(row[2] || '').trim();
    if (!emp.isManager && repId !== emp.id) {
      return { error: 'You can only view your own intake submissions.' };
    }
    const parse = function (raw) { try { return JSON.parse(raw) || {}; } catch (e) { return {}; } };
    // Amend & re-send (operator 2026-08-25): AmendsId is the LAST header
    // column (index width-1 in the fetched row — a legacy row reads blank);
    // supersededBy needs one bounded pass over that column to find a LATER
    // amendment pointing at this id (last match wins = the newest).
    let supersededBy = null;
    const amendColD = width;   // 1-based — AmendsId is the trailing header col
    if (sheet.getLastColumn() >= amendColD) {
      const amendsAll = sheet.getRange(2, amendColD, last - 1, 1).getValues();
      for (let i = 0; i < amendsAll.length; i++) {
        if (String(amendsAll[i][0] || '').trim() === id) {
          const meta = sheet.getRange(i + 2, 1, 1, 2).getValues()[0];
          supersededBy = { submissionId: String(meta[0] || ''), timestamp: intakeTsString_(meta[1]) };
        }
      }
    }
    const fbRes = intakeFeedbackResult_(ft, id);
    const result = {
      formType: ft,
      submissionId: id,
      isOwn: repId === emp.id,
      amendsId: String(row[width - 1] == null ? '' : row[width - 1]).trim(),
      supersededBy: supersededBy,
      // Recipient feedback, all three forms (2026-08-13). F8: `feedback` keeps
      // its array shape for an older client; `feedbackUnavailable` is additive
      // and says the list is empty because the read FAILED, not because there
      // is none.
      feedback: fbRes.items,
      feedbackUnavailable: fbRes.unavailable,
      timestamp: intakeTsString_(row[1]),
      repId: repId,
      repName: String(row[3] || ''),
      patientInfo: String(row[4] || ''),
      language: isPpd ? String(row[5] || 'EN') : String(row[6] || 'EN'),
      answers: parse(isPpd ? row[6] : row[7]),
      recipient: isPpd ? String(row[9] || '') : String(row[8] || ''),
    };
    if (isPpd) {
      result.recommendations = parse(row[7]);
      result.selections = parse(row[8]);
      // Read-only engine explainability (manager-auditable) — recomputed from the
      // STORED answers via the same derivation the engine used (intakeExplainFactors_
      // → intakeDeriveClinicalFactors_), so there's no schema change and it can
      // never drift from what actually fired. PHI-free beyond the answers already here.
      result.factors = intakeExplainFactors_(result.answers);
    } else {
      // DOB is user-typed text but Sheets may coerce a date-like value.
      // F(cycle-8): recover in the INTAKE sheet's own tz (the coercer), not
      // CONFIG.TIMEZONE — same rationale as intakeTsString_.
      result.dob = (row[5] instanceof Date)
        ? Utilities.formatDate(row[5], (function () { try { return getIntakeSS_().getSpreadsheetTimeZone() || CONFIG.TIMEZONE; } catch (e) { return CONFIG.TIMEZONE; } })(), 'yyyy-MM-dd')
        : String(row[5] || '');
      result.imageCount = Number(row[9]) || 0;
    }
    return result;
  } catch (err) { return { error: err.message }; }
}
function intakeListOfferings() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const rows = getIntakeOfferings_();
    const out = [];
    (rows || []).forEach(function (r) {
      const cell = function (n) { return String(r && r[n] == null ? '' : r[n]).trim(); };
      const hcpcs = cell(1);
      if (!hcpcs) return;                       // inert to the engine — see above
      out.push({
        hcpcs: hcpcs,
        features: cell(0),
        weightCapacity: cell(2),
        seatType: cell(3),
        pdfLink: cell(4),
        imageUrl: cell(5),
      });
    });
    out.sort(function (a, b) { return a.hcpcs.localeCompare(b.hcpcs); });
    const total = out.length;
    if (out.length > INTAKE_OFFERINGS_LIST_CAP_) out.length = INTAKE_OFFERINGS_LIST_CAP_;
    return { offerings: out, total: total, cap: INTAKE_OFFERINGS_LIST_CAP_ };
  } catch (err) { return { error: err.message }; }
}

// ── I1 (operator 2026-11-05/06): the intake address check ──────────────────
/** PURE (Node-pinned) — one geocode of a typed address as the rep's answer:
 *  found (a street address), area (Google placed the area, not the street),
 *  partial (it guessed — K5), notFound, outside (not the US — KB2-3), or
 *  unavailable (the SERVICE failed — never "not found", g128). The formatted
 *  address drops a trailing ", USA". */
function intakeAddrVerdict_(g) {
  if (!g) return { status: 'notFound' };
  if (g.unavailable) return { status: 'unavailable' };
  const f = String(g.formatted || '').replace(/,\s*(USA|United States)$/i, '');
  if (g.partial) return { status: 'partial', formatted: f };
  if (kbGeoOutsideUs_(g)) return { status: 'outside', formatted: f };
  const t = Array.isArray(g.types) ? g.types : [];
  const street = ['street_address', 'premise', 'subpremise'].some(function (x) { return t.indexOf(x) >= 0; });
  return { status: street ? 'found' : 'area', formatted: f };
}
/** Employee-callable, read-only — I1: check one typed address with Google
 *  Maps, only while the `intakeAddressCheck` toggle is on. The address alone
 *  is sent (nothing else from the form); an answer is cached for 6 hours under
 *  a hash of the address (never the address itself as a key); the check counts
 *  against its own daily cap, and a capped, failed or unreadable count is
 *  "could not check", never "not found". No message ever quotes the address
 *  (g146), and nothing is written to the AuditLog (it is a patient's home). */
function checkIntakeAddress(address) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    if (!getFlag_('intakeAddressCheck')) return { status: 'off' };
    const a = String(address == null ? '' : address).replace(/\s+/g, ' ').trim();
    if (a.length < 6 || a.length > 300) return { status: 'skipped' };
    const key = 'iac:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, a.toLowerCase()));
    const cache = CacheService.getScriptCache();
    try { const hit = cache.get(key); if (hit) return JSON.parse(hit); } catch (e) {}
    const room = intakeAddrCheckReserve_();
    if (!room.ok) return { status: 'unavailable', capped: !room.error };
    const v = intakeAddrVerdict_(kbGeocodeOne_(a));
    if (v.status !== 'unavailable') { try { cache.put(key, JSON.stringify(v), INTAKE_ADDR_CACHE_SECONDS); } catch (e) {} }
    return v;
  } catch (err) { return { status: 'unavailable' }; }
}
/** I1 — reserve one check against INTAKE_ADDR_CHECK_CAP (the route-lookup
 *  counter's shape, its own property). { ok } — an unreadable count is
 *  refused (an unknown count is not room). */
function intakeAddrCheckReserve_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const nowHour = Math.floor(Date.now() / 3600000);
    const w = routeLookupWindow_(props.getProperty(INTAKE_ADDR_CHECK_PROP), nowHour);
    if (w.used + 1 > INTAKE_ADDR_CHECK_CAP) return { ok: false, used: w.used };
    w.buckets[nowHour] = (w.buckets[nowHour] || 0) + 1;
    propSetBounded_(INTAKE_ADDR_CHECK_PROP, JSON.stringify(w.buckets), { hint: 'the intake address-check counter keeps 24 hourly counts' });
    return { ok: true, used: w.used + 1 };
  } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
}
