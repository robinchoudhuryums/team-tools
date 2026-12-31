// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 81_empdocs.js
//  Employee Docs: issuing, releasing, signing and verifying HR documents.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

function getHrDocsSS_() {
  if (typeof _TEST_OVERRIDE_HRDOCS_SS_ID !== 'undefined' && _TEST_OVERRIDE_HRDOCS_SS_ID) {
    return SpreadsheetApp.openById(_TEST_OVERRIDE_HRDOCS_SS_ID);
  }
  const id = PropertiesService.getScriptProperties().getProperty('HR_DOCS_SS_ID');
  if (!id) throw new Error('Employee Docs is not configured — set Script Property HR_DOCS_SS_ID to a dedicated spreadsheet.');
  return SpreadsheetApp.openById(id);
}
/** HR-3 (cycle 23) — is the HR store CONFIGURED here? An unset HR_DOCS_SS_ID
 *  is a deployment without the feature (nothing is overdue because nothing
 *  exists); a set one that throws is a store that could not be read, and the
 *  sweeps that read it must say so rather than report "nothing overdue" (the
 *  g122/A3 unset-vs-unreachable rule). Can't tell → configured, so a real
 *  read failure still reports itself. */
function hrDocsConfigured_() {
  if (typeof _TEST_OVERRIDE_HRDOCS_SS_ID !== 'undefined' && _TEST_OVERRIDE_HRDOCS_SS_ID) return true;
  try { return !!PropertiesService.getScriptProperties().getProperty('HR_DOCS_SS_ID'); }
  catch (e) { return true; }
}
/** HR-3: the one rule for a failed HR sweep — [] only when the store is UNSET,
 *  otherwise a named error the caller reports. */
function hrSweepFailed_(what, e) {
  if (!hrDocsConfigured_()) return [];
  throw new Error('the Employee Docs store (HR_DOCS_SS_ID) could not be read for ' + what + ': ' + ((e && e.message) || e));
}
function getOrCreateEmpDocSheet_(tabName, headers) {
  const ss = getHrDocsSS_();
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.appendRow(sheetSafeRow_(headers));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    return sheet;
  }
  // Self-heal a short header (back-compat: the EmpDocs tab grew trailing v2
  // FieldsJson/ResponsesJson columns — legacy rows read those as ''). Widen +
  // (re)write the header row once so range reads at headers.length don't throw.
  if (sheet.getMaxColumns() < headers.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
  }
  const hdr = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  let missing = false;
  for (let i = 0; i < headers.length; i++) { if (String(hdr[i] || '').trim() !== headers[i]) { missing = true; break; } }
  if (missing) {
    sheet.getRange(1, 1, 1, headers.length).setValues(sheetSafeRows_([headers])).setFontWeight('bold');
  }
  return sheet;
}
/** Signature hash — covers the frozen content hash + identity + the ack
 *  version. Deliberately NOT the timestamp (Sheets coerces datetime cells to
 *  Dates on read, which would break recompute — INV-113); the EmpDocSigned
 *  audit row is the independent timestamp witness. */
function empDocSignatureHash_(contentHash, empId, docId, signatureDataUrl, ackVersion, responsesJson, delim, initialsDataUrl) {
  const d = (delim === undefined) ? '\u0000' : delim;
  let base = String(contentHash || '') + d + String(empId || '') + d + String(docId || '') + d + String(signatureDataUrl || '') + d + String(ackVersion || '');
  if (responsesJson) base += d + String(responsesJson);   // v2 — the signed responses are attested too (back-compat: appended only when present)
  // ED1 — drawn initials are attested too: appended only when present, behind
  // their own tag (so they can never read as a responses segment), which keeps
  // every hash signed before them unchanged.
  if (initialsDataUrl) base += d + 'initials' + d + String(initialsDataUrl);
  return empDocSha256Hex_(base);
}
/** Bounded id-column lookup → { rowIdx, doc } or null. */
function findEmpDocRow_(docId) {
  docId = String(docId || '').trim();
  if (!docId) return null;
  const sheet = getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS);
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const ids = sheet.getRange(2, ED.DOC_ID + 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() !== docId) continue;
    const row = sheet.getRange(i + 2, 1, 1, EMPDOC_HEADERS.length).getValues()[0];
    return { rowIdx: i + 2, doc: empDocRowToObj_(row, getHrDocsSS_().getSpreadsheetTimeZone()) };
  }
  return null;
}
/** Rep-callable, caller-scoped, read-only — METADATA only (no body). */
function getMyDocs() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return { docs: [] };
    const ssTz = getHrDocsSS_().getSpreadsheetTimeZone();
    const rows = sheet.getRange(2, 1, last - 1, EMPDOC_HEADERS.length).getValues();
    const docs = [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][ED.EMP_ID]).trim() !== emp.id) continue;
      const d = empDocRowToObj_(rows[i], ssTz);
      if (d.status === 'draft') continue;   // drafts are invisible until released
      docs.push({
        docId: d.docId, docType: d.docType, title: d.title, status: d.status,
        requiresSignature: d.requiresSignature, issuedAt: d.issuedAt,
        dueAt: d.dueAt, signedAt: d.signedAt,
        fieldCount: (d.fields || []).length, needsAction: empDocNeedsAction_(d), hasPdf: !!d.pdfKey,
      });
    }
    docs.sort(function (a, b) { return a.issuedAt < b.issuedAt ? 1 : -1; });
    return { docs: docs };
  } catch (err) { return { error: err.message }; }
}
/** PURE-ish (the dual-verify matcher is the one acknowledgeDoc and
 *  verifyDocSignature use) — the read-time content check for getMyDoc. */
function empDocReadIntegrity_(d) {
  if (!d || !d.contentHash) return 'unverifiable';
  return empDocContentHashMatches_(d.contentHash, d.bodyMd, d.title, d.docType, d.empId, d.fieldsRaw) ? 'ok' : 'altered';
}
/** Owner-or-AUTHORIZED-manager scoped (§3b) — the full doc incl. the frozen
 *  body. Includes the ack text/version when a signature is still needed. */
/** A document's newest DocSignatures row (a bottom-up id-column scan), or
 *  null. No lock: rows are append-only and the scan reads only the id column. */
function empDocLatestSigRow_(docId) {
  const sigSheet = getHrDocsSS_().getSheetByName(EMPDOC_SIG_TAB);
  const last = sigSheet ? sigSheet.getLastRow() : 0;
  if (last < 2) return null;
  const ids = sigSheet.getRange(2, EDS.DOC_ID + 1, last - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]).trim() === docId) {
      const row = sigSheet.getRange(i + 2, 1, 1, EMPDOC_SIG_HEADERS.length).getValues()[0];
      return String(row[EDS.DOC_ID]).trim() === docId ? row : null;   // g164: the fetched row still carries its key
    }
  }
  return null;
}
function getMyDoc(docId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const found = findEmpDocRow_(docId);
    if (!found) return { error: 'Document not found.' };
    const d = found.doc;
    const isOwner = d.empId === emp.id;
    if (!isOwner && !empDocCanManagerSee_(emp, d)) return { error: 'Document not found.' };
    // The owner can't see a doc that hasn't been released yet (draft).
    if (isOwner && d.status === 'draft') return { error: 'Document not found.' };
    const out = {
      docId: d.docId, empId: d.empId, docType: d.docType, title: d.title,
      bodyMd: d.bodyMd, status: d.status, requiresSignature: d.requiresSignature,
      issuedAt: d.issuedAt, dueAt: d.dueAt, signedAt: d.signedAt,
      voidReason: d.voidReason, isOwner: isOwner,
      fields: d.fields || [], responses: d.responses || {},
      // Follow-up to D4 (cycle 22): the content hash is checked on EVERY read,
      // not only when a manager thinks to press Verify — an out-of-band edit
      // to the frozen body is visible to the person reading it. 'ok' |
      // 'altered' | 'unverifiable' (no hash on record: legacy or hand-entered —
      // never reported as altered, the F-24 rule). The signature half stays
      // behind Verify (it reads a second tab).
      integrity: empDocReadIntegrity_(d),
      // Batch H: a PDF document names its file; the bytes come from
      // getEmpDocPdf, which re-hashes them on every read.
      pdf: d.pdfKey ? empDocPdfFromBody_(d.bodyMd) : null,
      // ED4: the letterhead it is dressed in (null for none, or one since
      // removed), and the employee's name for a written document's signature block.
      letterhead: empDocLetterheadView_(d.letterheadId),
      empName: (lookupEmployeeById_(d.empId) || {}).name || '',
    };
    // The owner gets the completion affordance while the doc is still issued
    // (signature ack text when it requires a signature, regardless for fields).
    if (isOwner && d.status === 'issued') {
      // Cycle 26 F44: only a document with something to DO offers it. A
      // review-only document (no signature, no fields) showed a Submit that
      // acknowledgeDoc always refused.
      out.canComplete = !!(d.requiresSignature || (d.fields || []).length);
      if (d.requiresSignature) { out.ackText = EMPDOC_ACK_TEXT; out.ackVersion = EMPDOC_ACK_VERSION; }
    }
    // A finished document's signature row: what was drawn (ED1 — for exactly
    // who may read the document) and, since cycle 26 F14, whether the RECORD
    // still verifies. F44: the drawing goes with EVERY signed document — a
    // written one with no [signature] line used to get none, so its finished
    // copy never drew the signature.
    if (d.status === 'signed' || d.status === 'completed') {
      const sr = empDocLatestSigRow_(d.docId);
      if (sr && d.status === 'signed') { out.signatureImage = String(sr[EDS.SIGNATURE] || ''); out.initialsImage = String(sr[EDS.INITIALS] || ''); }
      // The signature hash covers the responses, the signature and the
      // initials — `integrity` above covers only the text and the fields. The
      // PDF's bytes are checked where they are read (getEmpDocPdf).
      out.record = empDocRecordState_(empDocVerdict_(d, sr, { pdf: false }));
    }
    return out;
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — ED1: the initials a signature carries. A document
 *  with an initials box needs a drawn PNG (the pad's export, capped); one
 *  without stores none, whatever the browser sent. → {initials} or {error}. */
function empDocInitialsCheck_(fields, initialsDataUrl) {
  const wants = (Array.isArray(fields) ? fields : []).some(function (f) { return f && f.type === 'initials'; });
  if (!wants) return { initials: '' };
  const v = String(initialsDataUrl || '');
  if (!empDocDrawnPng_(v)) return { error: 'Draw your initials before signing.' };
  if (v.length > EMPDOC_INITIALS_MAX_CHARS) return { error: 'The initials image is too large — clear it and draw them again.' };
  return { initials: v };
}
/** PURE (Node-pinned) — cycle 26 F44: is this a drawn PNG as the pad exports
 *  it — a PNG data URL, base64 throughout, opening with the PNG signature and
 *  long enough to hold a drawing? The signature was checked by its PREFIX
 *  only, so a hand-made call could "sign" with `data:image/png;base64,` or
 *  garbage: the record said signed and hashed it, and every reader then drew
 *  nothing (their own check refused it). */
function empDocDrawnPng_(v) {
  const s = String(v || '');
  return /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+\/]*={0,2}$/.test(s) && s.length >= EMPDOC_SIG_MIN_CHARS;
}
/** Rep-callable, locked (INV-01), OWNER-only — managers cannot sign on an
 *  employee's behalf (the signature's value is that the employee made it).
 *  Verifies the stored contentHash BEFORE accepting (a tampered row refuses
 *  to sign), bounds the signature payload (INV-96), writes the append-only
 *  DocSignatures row + flips the EmpDocs status in the same lock. Audit:
 *  EmpDocSigned (docId + hash + signedAt — the independent witness). */
function acknowledgeDoc(docId, signatureDataUrl, responses, initialsDataUrl, pdfSeen) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    const found = findEmpDocRow_(docId);
    if (!found || found.doc.empId !== emp.id) return { success: false, error: 'Document not found.' };
    const d = found.doc;
    const hasFields = (d.fields || []).length > 0;
    if (!d.requiresSignature && !hasFields) return { success: false, error: 'This document does not require any action.' };
    if (d.status === 'signed' || d.status === 'completed') return { success: false, error: 'Already completed.' };
    if (d.status !== 'issued') return { success: false, error: 'This document is no longer active.' };
    // Validate the employee's field responses against the frozen schema.
    const rv = empDocValidateResponses_(d.fields, responses);
    if (!rv.ok) return { success: false, error: rv.error };
    const responsesRaw = hasFields ? JSON.stringify(rv.responses) : '';
    // A signature is required only when the doc asks for one.
    let sig = '';
    if (d.requiresSignature) {
      sig = String(signatureDataUrl || '');
      if (sig.length > EMPDOC_SIG_MAX_CHARS) return { success: false, error: 'Signature image is too large — clear the pad and sign again.' };
      if (!empDocDrawnPng_(sig)) return { success: false, error: 'Draw your signature before submitting.' };   // F44: the whole shape, not its prefix
    }
    // ED1: a document with an initials box takes the employee's drawn initials
    // (once — they fill every initials box). Any other document stores none.
    const ini = empDocInitialsCheck_(d.fields, initialsDataUrl);
    if (ini.error) return { success: false, error: ini.error };
    // Integrity gate: the row must still hash to what was issued (incl.
    // fields). C13 dual-verify — a doc issued before the NUL-delimiter change
    // carries a legacy space-form hash and must still sign.
    const expect = empDocContentHash_(d.bodyMd, d.title, d.docType, d.empId, d.fieldsRaw);
    // F-24 (2026-09-18): a row with NO ContentHash used to skip the gate
    // entirely — an attestation over content nothing had fixed at issue.
    // Every app-issued doc carries a hash (issueEmpDoc); a blank one is a
    // hand-entered or legacy row, and it is REFUSED rather than signed blind.
    if (!d.contentHash) {
      return { success: false, error: 'This document has no integrity hash on record (it was not issued by the app). Ask your manager to re-issue it before signing.' };
    }
    if (!empDocContentHashMatches_(d.contentHash, d.bodyMd, d.title, d.docType, d.empId, d.fieldsRaw)) {
      return { success: false, error: 'Integrity check failed — this document was altered after issue. Ask your manager to re-issue it.' };
    }
    // Batch H: a PDF document is signed over its BYTES — the stored file is
    // re-hashed against the SHA-256 its frozen body names, and a file that is
    // missing, unreadable or changed is never signed.
    if (d.pdfKey) {
      // Cycle 28 F54: the page says what it drew — the file's SHA-256 as the
      // server gave it and how many pages appeared — and a PDF is not signed
      // without it. Asked BEFORE the stored file is decoded and re-hashed.
      const unseen = empDocPdfSeenError_(d.bodyMd, d.fields, pdfSeen);
      if (unseen) return { success: false, error: unseen };
      const pc = empDocPdfCheck_(d);
      if (!pc.ok) return { success: false, error: pc.error + ' It cannot be signed — ask your manager to re-issue it.' };
    }
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS);
    // Persist responses first (so a signed doc's responses are what was attested).
    if (hasFields) sheet.getRange(found.rowIdx, ED.RESPONSES + 1).setValue(sheetSafe_(responsesRaw));
    if (d.requiresSignature) {
      const sigHash = empDocSignatureHash_(d.contentHash || expect, d.empId, d.docId, sig, EMPDOC_ACK_VERSION, responsesRaw, undefined, ini.initials);
      const cert = JSON.stringify({
        docId: d.docId, empId: d.empId, ackVersion: EMPDOC_ACK_VERSION,
        alg: 'SHA-256', covers: 'contentHash|empId|docId|signature|ackVersion' + (responsesRaw ? '|responses' : '') + (ini.initials ? '|initials' : ''),
      });
      getOrCreateEmpDocSheet_(EMPDOC_SIG_TAB, EMPDOC_SIG_HEADERS)
        .appendRow(sheetSafeRow_([d.docId, d.empId, ts, sig, EMPDOC_ACK_VERSION, sigHash, cert, ini.initials]));
      sheet.getRange(found.rowIdx, ED.STATUS + 1).setValue(sheetSafe_('signed'));
      sheet.getRange(found.rowIdx, ED.SIGNED_AT + 1).setValue(sheetSafe_(ts));
      writeWitnessAuditLog_(emp, 'EmpDocSigned', fmtDate_(now), '', false, 0,
        'docId=' + d.docId + '; hash=' + sigHash + '; signedAt=' + ts);
    } else {
      // Fields-only doc (no signature): completing the fields is the action.
      // Cycle-9 M-8 — the completion now writes the SAME tamper-evidence
      // artifact class as a signature: an append-only DocSignatures row
      // (empty signature cell) whose hash covers
      // contentHash|empId|docId|(empty sig)|ackVersion(+responses), so an
      // out-of-band rewrite of the stored ResponsesJson is detectable by
      // verifyDocSignature. Before this, a completed fields-only doc had
      // ZERO integrity artifact in a store whose premise is tamper evidence
      // (INV-135's "responses are attested" held only for signature docs).
      // Back-compat: docs completed before this ship have no row — verify
      // reports them as unsigned/legacy (null match), never as tampered.
      const compHash = empDocSignatureHash_(d.contentHash || expect, d.empId, d.docId, '', EMPDOC_ACK_VERSION, responsesRaw);
      const compCert = JSON.stringify({
        docId: d.docId, empId: d.empId, ackVersion: EMPDOC_ACK_VERSION, kind: 'completion',
        alg: 'SHA-256', covers: 'contentHash|empId|docId|(no signature)|ackVersion' + (responsesRaw ? '|responses' : ''),
      });
      getOrCreateEmpDocSheet_(EMPDOC_SIG_TAB, EMPDOC_SIG_HEADERS)
        .appendRow(sheetSafeRow_([d.docId, d.empId, ts, '', EMPDOC_ACK_VERSION, compHash, compCert]));
      sheet.getRange(found.rowIdx, ED.STATUS + 1).setValue(sheetSafe_('completed'));
      sheet.getRange(found.rowIdx, ED.SIGNED_AT + 1).setValue(sheetSafe_(ts));
      writeWitnessAuditLog_(emp, 'EmpDocCompleted', fmtDate_(now), '', false, 0,
        'docId=' + d.docId + '; hash=' + compHash + '; completedAt=' + ts);
    }
    // L-6: a fields-only completion emails "completed", not "signed".
    const completedOnly = !d.requiresSignature;
    notifyAfter = function () { notifyEmpDocSigned_(d, emp, completedOnly); };   // M-7: post-lock
    pendingTasksBust_(emp.id);                                   // F4
    return { success: true, signedAt: ts };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Manager-gated (INV-02), locked (INV-01). Issues a doc with FROZEN
 *  markdown content + contentHash. Any manager may issue to any employee
 *  (issuing reveals nothing); READING stays team-scoped. Audit: EmpDocIssue
 *  (docId/empId/type — never the title or body). */
function issueDoc(payload) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  // Batch H: a PDF is checked and hashed first; its SHA-256 goes into the
  // frozen body (empDocValidateIssue_), and the bytes are stored BEFORE the
  // row that names them — a PDF that cannot be stored issues nothing.
  // Cycle 26 F44: all of it — the decode, the SHA-256, the page count and the
  // validation — runs BEFORE the project lock. It changes nothing, and a 4 MB
  // PDF made every punch and note save wait on it (g17).
  let pdf = null, v, lhPick;
  try {
    if (payload && payload.pdf) {
      pdf = empDocPdfItem_(payload.pdf, payload.pdfName);
      if (pdf.error) return { success: false, error: pdf.error };
    }
    v = empDocValidateIssue_(payload, pdf ? { sha: pdf.sha, name: pdf.name, pages: pdf.pages } : null);
    lhPick = empDocLetterheadPick_(payload && payload.letterheadId, empDocLetterheads_());   // ED4
    if (lhPick.error) return { success: false, error: lhPick.error };
    if (!v.ok) return { success: false, error: v.error };
  } catch (err) { return { success: false, error: err.message }; }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    const target = lookupEmployeeById_(v.doc.empId);
    if (!target) return { success: false, error: 'Unknown employee.' };
    if (pdf) empDocPdfStoreCallerLocked_(pdf);
    const docId = Utilities.getUuid();
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    const fieldsRaw = v.doc.fields.length ? JSON.stringify(v.doc.fields) : '';
    const contentHash = empDocContentHash_(v.doc.bodyMd, v.doc.title, v.doc.docType, v.doc.empId, fieldsRaw);
    // HR-1 (cycle 23): the title and body land in '@' cells (EMPDOC_TEXT_IDX)
    // — the hash above is over the TEXT, so the cell must keep the text.
    appendRowsTextSafe_(getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS), [[
      docId, v.doc.empId, v.doc.docType, v.doc.title, v.doc.bodyMd, contentHash,
      v.doc.requiresSignature ? 'TRUE' : 'FALSE', v.doc.status,
      String(callerEmp.email).toLowerCase().trim(), ts, v.doc.dueAt, '', '', fieldsRaw, '', pdf ? pdf.key : '', lhPick.id,
    ]], EMPDOC_TEXT_IDX);
    writeAuditLog_(callerEmp, 'EmpDocIssue', fmtDate_(now), '', false, 0,
      'docId=' + docId + '; empId=' + v.doc.empId + '; type=' + v.doc.docType + '; status=' + v.doc.status + (pdf ? '; pdf=yes' : ''), callerEmp.email);
    // Only a RELEASED (issued) doc is visible to the employee — drafts stay silent.
    if (v.doc.status === 'issued') notifyAfter = function () { notifyEmpDocIssued_(target, v.doc); };   // M-7: post-lock
    // Follow-up to T10 (cycle 22): an issued (non-draft) document is a task the
    // rep must sign — a draft reaches their list only at release, which busts.
    if (v.doc.status !== 'draft') pendingTasksBust_(v.doc.empId);
    return { success: true, docId: docId, status: v.doc.status };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Manager-gated + team-scoped, locked. Releases a DRAFT to the employee
 *  (draft → issued) and notifies them. The frozen content/hash is untouched —
 *  release only flips the gate. Audit: EmpDocRelease. */
function releaseDoc(docId) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    const found = findEmpDocRow_(docId);
    if (!found || !empDocCanManagerSee_(callerEmp, found.doc)) return { success: false, error: 'Document not found.' };
    if (found.doc.status !== 'draft') return { success: false, error: 'Only a draft can be released.' };
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS);
    sheet.getRange(found.rowIdx, ED.STATUS + 1).setValue(sheetSafe_('issued'));
    const now = new Date();
    writeAuditLog_(callerEmp, 'EmpDocRelease', fmtDate_(now), '', false, 0,
      'docId=' + found.doc.docId + '; empId=' + found.doc.empId, callerEmp.email);
    pendingTasksBust_(found.doc.empId);   // T10 (cycle 22): the rep now has a document to sign
    const target = lookupEmployeeById_(found.doc.empId);
    if (target) notifyAfter = function () { notifyEmpDocIssued_(target, found.doc); };   // M-7: post-lock
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Manager-gated, TEAM-scoped (§3b): only docs the caller issued or where
 *  the caller is the employee's roster ManagerEmail. Read-only. */
function getDocsDashboard() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return { docs: [] };
    const ssTz = getHrDocsSS_().getSpreadsheetTimeZone();
    const todayIso = Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const rows = sheet.getRange(2, 1, last - 1, EMPDOC_HEADERS.length).getValues();
    const docs = [];
    for (let i = 0; i < rows.length; i++) {
      const d = empDocRowToObj_(rows[i], ssTz);
      if (!d.docId) continue;
      if (!empDocCanManagerSee_(callerEmp, d)) continue;
      const target = lookupEmployeeById_(d.empId);
      docs.push({
        docId: d.docId, empId: d.empId,
        empName: target ? target.name : 'former employee',
        docType: d.docType, title: d.title, status: d.status,
        requiresSignature: d.requiresSignature, issuedBy: d.issuedBy,
        issuedAt: d.issuedAt, dueAt: d.dueAt, signedAt: d.signedAt,
        fieldCount: (d.fields || []).length, hasPdf: !!d.pdfKey,
        overdue: empDocNeedsAction_(d) && !!d.dueAt && todayIso > d.dueAt,
      });
    }
    docs.sort(function (a, b) { return a.issuedAt < b.issuedAt ? 1 : -1; });
    return { docs: docs, ackVersion: EMPDOC_ACK_VERSION };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated + team-scoped, locked. Sets status='void' — NEVER deletes
 *  and never edits the frozen body; a correction is a NEW issued doc. A
 *  signed doc keeps its DocSignatures row ("signed, later voided"). Audit:
 *  EmpDocVoid (docId only — the reason lives in the scoped HR sheet). */
function voidDoc(docId, reason) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const found = findEmpDocRow_(docId);
    if (!found || !empDocCanManagerSee_(callerEmp, found.doc)) return { success: false, error: 'Document not found.' };
    if (found.doc.status === 'void') return { success: true, alreadyVoid: true };
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TAB, EMPDOC_HEADERS);
    sheet.getRange(found.rowIdx, ED.STATUS + 1).setValue(sheetSafe_('void'));
    sheet.getRange(found.rowIdx, ED.VOID_REASON + 1).setNumberFormat('@').setValue(sheetText_(String(reason || '').substring(0, 500)));   // HR-1: a '@' column
    const now = new Date();
    writeAuditLog_(callerEmp, 'EmpDocVoid', fmtDate_(now), '', false, 0,
      'docId=' + found.doc.docId, callerEmp.email);
    pendingTasksBust_(found.doc.empId);   // T10 (cycle 22): a voided doc is no longer the rep's task
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated + team-scoped, read-only — the verifyFormSubmissionIntegrity_
 *  twin. Recomputes the content hash from the stored row AND the signature
 *  hash from the stored DocSignatures row; a mismatch means out-of-band
 *  alteration. Legacy/unsigned rows report explicitly, never as failures. */
function verifyDocSignature(docId) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const found = findEmpDocRow_(docId);
    if (!found || !empDocCanManagerSee_(callerEmp, found.doc)) return { error: 'Document not found.' };
    const d = found.doc;
    // Cycle 26 F14: the recompute is empDocVerdict_ — the ONE rule Verify, the
    // certificate and the reader share.
    return empDocVerdict_(d, empDocLatestSigRow_(d.docId));
  } catch (err) { return { error: err.message }; }
}
/** Cycle 26 F14 — whether a document's RECORD still matches what was issued
 *  and signed: the content hash recomputed from the stored row, the signature
 *  hash from its newest DocSignatures row (`sigRow`, or null when there is
 *  none), and — unless `opts.pdf === false` — the stored PDF re-hashed.
 *  Legacy and unsigned rows report explicitly, never as failures.
 *
 *  `verified` is the one answer to "may this say verified?" (F13): TRUE only
 *  when there is a signature or completion row, nothing mismatched, and
 *  NOTHING was left unchecked. A check that could not be made is listed in
 *  `unchecked` — a PDF that could not be read used to leave `tampered` false,
 *  and Verify said "Integrity verified" about bytes nobody had hashed. */
function empDocVerdict_(d, sigRow, opts) {
  const o = opts || {};
  const expectContent = empDocContentHash_(d.bodyMd, d.title, d.docType, d.empId, d.fieldsRaw);
  // C13 dual-verify — legacy space-form hashes stay valid (never tampered).
  const contentMatch = !d.contentHash ? null
    : empDocContentHashMatches_(d.contentHash, d.bodyMd, d.title, d.docType, d.empId, d.fieldsRaw);
  // F-24: a null contentMatch is "cannot verify", not "verified" — say so.
  const hashWarning = (contentMatch === null) ? 'No content hash on record — integrity cannot be verified (legacy or hand-entered row).' : '';
  // Batch H: a PDF document's file is re-hashed too. A file that no longer
  // matches is tampering; one that cannot be READ is unknown (null), never
  // a verdict either way (g128).
  let pdfMatch = null, pdfNote = '';
  const checkPdf = !!d.pdfKey && o.pdf !== false;
  if (checkPdf) {
    const pc = empDocPdfCheck_(d);
    pdfMatch = pc.ok ? true : (pc.why === 'altered' || pc.why === 'missing' ? false : null);
    if (!pc.ok) pdfNote = pc.error;
  }
  const unchecked = [];
  if (contentMatch === null) unchecked.push('no content hash is on record');
  if (checkPdf && pdfMatch === null) unchecked.push('the PDF could not be read');
  // FO-28-37: a document issued before cycle 26 F44 may name an image by its
  // address. The hash matches — over the address — so Verify said "content
  // hashes match" of a picture nothing covers. The TEXT is still checked, so
  // this is a check not made, never tampering.
  const imageNote = empDocBodyLinkedImage_(d.bodyMd)
    ? 'An image in this document is named by its address only, so its picture is not covered by the integrity check.' : '';
  if (imageNote) unchecked.push('an image in it is named by its address only and its picture is not covered');
  if (!sigRow) {
    return { signed: false, contentMatch: contentMatch, pdfMatch: pdfMatch, pdfNote: pdfNote, tampered: (contentMatch === false || pdfMatch === false), warning: hashWarning,
      verified: false, unchecked: unchecked, imageNote: imageNote, hasPdf: !!d.pdfKey };
  }
  const rowSig = String(sigRow[EDS.SIGNATURE] || '');
  // Cycle-9 M-8: an EMPTY signature cell marks a fields-only COMPLETION row
  // (acknowledgeDoc's else-branch) — same hash machinery, no signature
  // segment. Report it as completed (not signed) so consumers don't render
  // a signature that doesn't exist; match/tampered semantics identical.
  const isCompletion = !rowSig.trim();
  const storedHash = String(sigRow[EDS.SIG_HASH] || '').trim();
  // F(cycle-8): mirror acknowledgeDoc's blank-stored-hash fallback — the
  // sign path hashes with `d.contentHash || <freshly computed>`, so a
  // legitimately-signed hand-entered/legacy row (blank ContentHash cell)
  // used to recompute against '' here and report a FALSE tampered:true.
  // C13 dual-verify — try the NUL form, then the legacy space form. For the
  // blank-stored-ContentHash fallback each attempt uses ITS OWN era's
  // content-hash recompute (a pre-change sign hashed a space-form expect;
  // a post-change sign hashes the NUL form).
  const ackVer = String(sigRow[EDS.ACK_VERSION] || '');
  const rowInitials = String(sigRow[EDS.INITIALS] || '');   // ED1 — blank on every row signed before initials existed
  const recomputed = empDocSignatureHash_(
    d.contentHash || expectContent, d.empId, d.docId, rowSig, ackVer, d.responsesRaw, undefined, rowInitials);
  const expectContentLegacy = empDocContentHash_(
    d.bodyMd, d.title, d.docType, d.empId, d.fieldsRaw, EMPDOC_HASH_DELIM_LEGACY);
  const recomputedLegacy = empDocSignatureHash_(
    d.contentHash || expectContentLegacy, d.empId, d.docId, rowSig, ackVer,
    d.responsesRaw, EMPDOC_HASH_DELIM_LEGACY);
  const match = storedHash ? (storedHash === recomputed || storedHash === recomputedLegacy) : null;
  if (match === null) unchecked.push('no signature hash is on record');
  // L-4 — a body-only rewrite trips `contentMatch` (body↔stored hash); a
  // consistent body+contentHash rewrite trips `match` (the signature hash
  // bound the sign-time contentHash). EITHER being false means tamper, so
  // expose a single definitive flag — a consumer checking `match` alone
  // would miss the body-only case. The append-only `EmpDocSigned` audit row
  // remains the deeper independent witness. (legacy/unsigned → null, not
  // tampered.)
  const tampered = (contentMatch === false || match === false || pdfMatch === false);
  return {
    signed: !isCompletion,
    completed: isCompletion,
    contentMatch: contentMatch,
    match: match,
    pdfMatch: pdfMatch, pdfNote: pdfNote,   // Batch H
    tampered: tampered,
    warning: hashWarning,   // F-24
    signedAt: trainCellTs_(sigRow[EDS.SIGNED_AT], getHrDocsSS_().getSpreadsheetTimeZone()),
    ackVersion: String(sigRow[EDS.ACK_VERSION] || ''),
    verified: !tampered && !unchecked.length,   // F13
    unchecked: unchecked,
    imageNote: imageNote,   // FO-28-37
    hasPdf: !!d.pdfKey,
  };
}
/** PURE (Node-pinned) — F14: a verdict as the reader's one word: 'altered'
 *  (something mismatched), 'ok' (everything asked for was checked and
 *  matches) or 'unverifiable' (a hash is not on record — a legacy row). An
 *  uncovered image alone is 'ok' here: the reader draws its own note for it
 *  (F55), and "no signature hash on record" would be the wrong reason. */
function empDocRecordState_(v) {
  if (!v) return 'unverifiable';
  if (v.tampered) return 'altered';
  return v.verified || (v.imageNote && (v.unchecked || []).length === 1) ? 'ok' : 'unverifiable';
}
/** PURE (Node-pinned) — F14: the sentence a certificate (and the copy made
 *  with it) carries about its own record, from the verdict; `when` is the
 *  moment it was checked. Never a bare "verified": it says WHAT was checked,
 *  or what was not and why. */
function empDocVerdictLine_(v, when) {
  if (!v) return 'NOT VERIFIED — the record could not be checked.';
  const what = v.completed ? 'completed' : 'signed';
  if (v.tampered) {
    const why = [];
    if (v.contentMatch === false) why.push('the document\'s text or fields were changed after it was issued');
    if (v.match === false) why.push('the ' + (v.completed ? 'responses' : 'signature, the responses or the initials') + ' were changed after it was ' + what);
    if (v.pdfMatch === false) why.push(String(v.pdfNote || 'the PDF on file is not the one that was issued').replace(/\.$/, '').replace(/^T/, 't'));
    return 'NOT VERIFIED — the HR record no longer matches what was ' + what + ': ' + why.join('; ') + '. Do not rely on this certificate.';
  }
  if (!v.verified) return 'NOT VERIFIED — ' + (v.unchecked || []).join('; ') + ', so this record could not be ' +
    (v.imageNote && (v.unchecked || []).length === 1 ? 'checked in full.' : 'checked.');
  return 'Verified ' + when + ': the content hash' + (v.hasPdf ? ', the PDF\'s SHA-256' : '') + ' and the ' + (v.completed ? 'completion' : 'signature') +
    ' hash were recomputed from the HR record when this certificate was made, and match.';
}
/** PURE (Node-pinned) — F44: the acknowledgement as it read at `version` (the
 *  version on the signature row), or a line saying that version's text is not
 *  on file — never the CURRENT text under an older signature. */
function empDocAckTextFor_(version) {
  const v = String(version == null ? '' : version).trim();
  if (v && Object.prototype.hasOwnProperty.call(EMPDOC_ACK_TEXTS, v)) return 'v' + v + ' — ' + EMPDOC_ACK_TEXTS[v];
  return v ? 'v' + v + ' — the text of this version is not on file.' : 'No acknowledgement version is on record.';
}
// ── Batch H (operator 2026-11-02): a document issued AS A PDF ───────────────
/** PURE (Node-pinned) — Cycle 28 F64: the base64 of a PDF data URL, whitespace
 *  taken out, or null when it is not one. The check was ONE regex with a
 *  repeated group over the whole payload — `^data:…;base64,([A-Za-z0-9+/=\s]+)$`
 *  — which V8 can run recursively, a frame a character: at about 4 million
 *  characters it threw "Maximum call stack size exceeded" (reproduced in Node
 *  without regexp optimisation; the pin that fed it 5.6 M flaked), and a 4 MB
 *  PDF is 5.6 M characters. So: the prefix is compared as text, and the payload
 *  is walked one character code at a time — no regex ever sees it whole.
 *  What is accepted is what the regex accepted: the prefix in any letter case,
 *  then one or more of A–Z a–z 0–9 + / = and whitespace. */
function empDocPdfBase64Of_(dataUrl) {
  const s = String(dataUrl || '');
  const PREFIX = 'data:application/pdf;base64,';
  if (s.length <= PREFIX.length || s.slice(0, PREFIX.length).toLowerCase() !== PREFIX) return null;
  let spaced = false;
  for (let i = PREFIX.length; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 43 || c === 47 || c === 61) continue;
    // Whitespace (a wrapped base64 body): the ASCII ones by code, any other by
    // the one-character class — never a pattern over the payload.
    if (c === 32 || (c >= 9 && c <= 13) || (c > 127 && /\s/.test(s.charAt(i)))) { spaced = true; continue; }
    return null;
  }
  if (!spaced) return s.slice(PREFIX.length);
  // Taken out piece by piece (split on a single-character class is a scan, not a backtrack).
  return s.slice(PREFIX.length).split(/\s/).join('');
}
/** A chosen PDF as an EmpDocFiles item — {key, sha, contentType, kind, base64,
 *  bytes, name} — or { error }. The SHA-256 is over the file's BYTES, so anyone
 *  can check it against the file with a standard tool. */
function empDocPdfItem_(dataUrl, name) {
  const b64 = empDocPdfBase64Of_(dataUrl);
  if (b64 === null) return { error: 'The document must be a PDF file.' };
  if (b64.indexOf('JVBERi0') !== 0) return { error: 'That file is not a PDF (it does not start like one).' };
  const bytes = Math.floor(b64.length * 3 / 4);
  if (bytes > EMPDOC_PDF_MAX_BYTES) return { error: 'The PDF is ' + (Math.round(bytes / 104857.6) / 10) + ' MB — over the ' + (EMPDOC_PDF_MAX_BYTES / 1048576) + ' MB limit.' };
  const raw = Utilities.base64Decode(b64);
  const sha = empDocSha256Hex_(raw);
  // ED2: its page count, where the bytes say it in the clear (boxes are
  // checked against it at issue).
  let pages = null;
  try { pages = empDocPdfPageCount_(Utilities.newBlob(raw).getDataAsString('ISO-8859-1')); } catch (e) { pages = null; }
  return { key: 'empdocpdf-' + sha.substring(0, 24), sha: sha, contentType: 'application/pdf', kind: 'empdoc',
    base64: b64, bytes: bytes, name: String(name || ''), pages: pages };
}
/** Under the CALLER's lock (issueDoc): store one PDF, append-only and keyed by
 *  content (the same file twice is one row set). A tab whose header someone
 *  changed is refused by name (g142) — and so is the document, which is never
 *  issued pointing at bytes nobody can find. */
function empDocPdfStoreCallerLocked_(item) {
  const ss = getHrDocsSS_();
  let sheet = ss.getSheetByName(EMPDOC_FILES_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(EMPDOC_FILES_TAB);
    sheet.appendRow(sheetSafeRow_(KB_MANUAL_IMAGES_HEADERS));
    sheet.setFrozenRows(1);
  }
  if (!kbImageTabHeaderOk_(sheet, KB_MANUAL_IMAGES_HEADERS)) {
    throw new Error('the ' + EMPDOC_FILES_TAB + ' tab’s header row was changed — restore it to ' + KB_MANUAL_IMAGES_HEADERS.join(', ') + ' (nothing was issued)');
  }
  if (kbImageTabLedger_(sheet, KB_MANUAL_IMAGES_HEADERS, EMPDOC_PDF_KEY_RE)[item.key]) return { reused: true };
  appendRowsSafe_(sheet, kbManualImagesRows_([item], fmtDate_(new Date()) + ' ' + fmtTime_(new Date())));
  return { reused: false };
}
/** A document's PDF, read and RE-HASHED: {ok:true, base64, sha} when the bytes
 *  on file are the ones its frozen body names; otherwise {ok:false, error,
 *  why: 'missing' | 'unreadable' | 'altered'} — never a guess (g128). Never
 *  cached (HR content). */
function empDocPdfCheck_(d) {
  const named = empDocPdfFromBody_(d && d.bodyMd);
  if (!d || !d.pdfKey || !named) return { ok: false, why: 'missing', error: 'This document has no PDF on record.' };
  const r = kbImageTabServe_(getHrDocsSS_().getSheetByName(EMPDOC_FILES_TAB), [d.pdfKey], {
    headers: KB_MANUAL_IMAGES_HEADERS, keyRe: EMPDOC_PDF_KEY_RE, batch: 1, types: ['application/pdf'],
    maxBytes: EMPDOC_PDF_MAX_BYTES, cachePrefix: '', headerChangedFails: true, noCache: true });
  const url = r.images[d.pdfKey];
  if (!url) {
    return r.failed.length
      ? { ok: false, why: 'unreadable', error: 'The PDF could not be read' + (r.headerChanged ? ' — the ' + EMPDOC_FILES_TAB + ' tab’s header row was changed' : '') + '.' }
      : { ok: false, why: 'missing', error: 'The PDF is not stored.' };
  }
  const b64 = url.slice(url.indexOf(',') + 1);
  const sha = empDocSha256Hex_(Utilities.base64Decode(b64));
  if (sha !== named.sha) return { ok: false, why: 'altered', error: 'The PDF on file is not the one that was issued (its SHA-256 differs).' };
  return { ok: true, base64: b64, sha: sha, name: named.name };
}
/** PURE (Node-pinned) — Cycle 28 F54: may a PDF document be signed on what
 *  the page says it showed? '' when it may, else the refusal. `seen` is
 *  {sha, pages} from the page: the SHA-256 getEmpDocPdf answered with (it
 *  answers only for the issued bytes) and the number of pages drawn. The page
 *  must have drawn the issued file, at least one page of it, and every page a
 *  field box sits on. A document whose body names no PDF is left to
 *  empDocPdfCheck_, which refuses it by name. The server cannot see a screen:
 *  this holds the app's own page to "all pages drawn before Sign", and a page
 *  from before this rule (which sends nothing) is told to reload. */
function empDocPdfSeenError_(bodyMd, fields, seen) {
  const named = empDocPdfFromBody_(bodyMd);
  if (!named) return '';
  const sha = String((seen && seen.sha) || '').toLowerCase();
  const n = Number(seen && seen.pages);
  const whole = n >= 1 && n <= EMPDOC_PDF_MAX_PAGES && n === Math.floor(n);
  if (!sha || !whole) {
    return 'The PDF had not finished appearing on your page, so nothing was recorded. Wait until every page shows (reload the app if they do not), then try again.';
  }
  if (sha !== named.sha) {
    return 'The PDF your page showed is not the one on record for this document, so nothing was recorded. Close the document, open it again, and try once every page shows.';
  }
  let last = 0;
  (Array.isArray(fields) ? fields : []).forEach(function (f) { if (f && f.box && Number(f.box.page) > last) last = Number(f.box.page); });
  if (n < last) {
    return 'Your page showed ' + n + ' page' + (n === 1 ? '' : 's') + ' of this PDF, but it has a box to fill on page ' + last + ', so nothing was recorded. Reload the app and open the document again.';
  }
  return '';
}
/** Employee-callable, read-only — a document's PDF for exactly who may read
 *  the document (getMyDoc's rule: the owner once released, or a manager
 *  empDocCanManagerSee_ admits). The bytes are re-hashed on every read, so a
 *  file that no longer matches what was issued is said, never shown as it. */
function getEmpDocPdf(docId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const found = findEmpDocRow_(docId);
    if (!found) return { error: 'Document not found.' };
    const d = found.doc;
    const isOwner = d.empId === emp.id;
    if (!isOwner && !empDocCanManagerSee_(emp, d)) return { error: 'Document not found.' };
    if (isOwner && d.status === 'draft') return { error: 'Document not found.' };
    const pc = empDocPdfCheck_(d);
    if (!pc.ok) return { error: pc.error, why: pc.why };
    return { success: true, dataUri: 'data:application/pdf;base64,' + pc.base64, sha: pc.sha, name: pc.name };
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — the signed certificate's HTML (the forms module's
 *  HTML→PDF route makes it a PDF). Every stored string is escaped; the
 *  signature is the stored PNG data URL, and only that shape is drawn. */
function empDocCertificateHtml_(c) {
  const row = function (k, v) { return '<tr><th style="text-align:left;padding:4px 10px 4px 0;color:#555;font-weight:600;vertical-align:top;white-space:nowrap">' + esc_(k) + '</th><td style="padding:4px 0;vertical-align:top;word-break:break-all">' + esc_(v) + '</td></tr>'; };
  const png = function (v) { return /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(String(v || '')); };
  const fields = (c.fields || []).map(function (f) {
    const where = f.box ? ' (page ' + f.box.page + ')' : '';
    // ED1: a signature or initials box holds the drawing shown below, never text.
    if (f.type === 'signature') return row(f.label + where, 'The signature below');
    if (f.type === 'initials') return row(f.label + where, png(c.initials) ? 'The initials below' : '—');
    const v = (c.responses || {})[f.id];
    return row(f.label + where, v == null || v === '' ? '—' : String(v));
  }).join('');
  const sig = (png(c.signature)
    ? '<p style="margin:14px 0 4px;color:#555;font-weight:600">Signature</p><img alt="Signature" style="max-width:320px;max-height:120px;border:1px solid #ccc" src="' + c.signature + '">'
    : '') + (png(c.initials)
    ? '<p style="margin:14px 0 4px;color:#555;font-weight:600">Initials</p><img alt="Initials" style="max-width:160px;max-height:70px;border:1px solid #ccc" src="' + c.initials + '">'
    : '');
  // ED4: the document's letterhead heads the certificate and its footer ends
  // it — a logo only as a PNG or JPEG data URL, every word escaped.
  const lh = c.letterhead;
  const logoOk = lh && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(String(lh.logo || ''));
  // A table, not flex: Apps Script's HTML→PDF conversion lays out tables.
  const head = lh ? '<table style="border-collapse:collapse;width:100%;border-bottom:2px solid #1b3a5c;margin-bottom:16px"><tr>' +
    (logoOk ? '<td style="padding:0 14px 10px 0;width:1%;vertical-align:middle"><img alt="" style="max-height:56px;max-width:180px" src="' + lh.logo + '"></td>' : '') +
    '<td style="padding:0 0 10px;vertical-align:middle"><div style="font-size:16px;font-weight:700;color:#1b3a5c">' + esc_(lh.name) + '</div>' +
    (lh.address ? '<div style="color:#555;font-size:11px">' + String(lh.address).split('\n').map(esc_).join('<br>') + '</div>' : '') + '</td></tr></table>' : '';
  const foot = lh && lh.footer ? '<p style="margin:22px 0 0;padding-top:8px;border-top:1px solid #ccc;color:#777;font-size:10px;text-align:center">' + esc_(lh.footer) + '</p>' : '';
  // Cycle 26 F14: the certificate says whether its own record verified when it
  // was made. NOT verified is a box under the title nobody can miss; verified
  // is a row of the table. A caller that passes no verdict draws neither.
  const vBad = c.verdict && !c.verified
    ? '<table style="border-collapse:collapse;width:100%;margin:0 0 14px"><tr><td style="border:2px solid #b3261e;background:#fdecea;color:#7a1410;padding:8px 10px;font-weight:700">' + esc_(c.verdict) + '</td></tr></table>' : '';
  return '<html><body style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#111;margin:28px">' + head +
    '<h1 style="font-size:18px;margin:0 0 4px">Certificate of ' + (c.signed ? 'signature' : 'completion') + '</h1>' +
    '<p style="margin:0 0 14px;color:#555">UMS Team Tools · Employee documents</p>' + vBad +
    '<table style="border-collapse:collapse">' +
      row('Document', c.title) + row('Type', c.docType) + row('Employee', c.empName + ' (' + c.empId + ')') +
      row('Issued', c.issuedAt + (c.issuedBy ? ' by ' + c.issuedBy : '')) +
      row(c.signed ? 'Signed' : 'Completed', c.signedAt) +
      (c.pdf ? row('PDF file', c.pdf.name) + row('PDF SHA-256', c.pdf.sha) : '') +
      row('Content hash', c.contentHash) + row('Signature hash', c.sigHash) +
      row('Acknowledgement', c.ackText) +
      (c.verdict && c.verified ? row('Verification', c.verdict) : '') +
    '</table>' +
    (fields ? '<p style="margin:14px 0 4px;color:#555;font-weight:600">Responses</p><table style="border-collapse:collapse">' + fields + '</table>' : '') +
    sig +
    '<p style="margin:18px 0 0;color:#777;font-size:10px">The SHA-256 of the PDF is computed over the file’s bytes. The signature hash covers the content hash, the employee, the document, the signature, the responses and any initials; recompute both from the HR record to verify.</p>' +
    foot + '</body></html>';
}
/** Employee-callable, read-only — the signed (or completed) document's
 *  certificate as a PDF, for the owner or a manager who can see the document.
 *  Built from HTML by Apps Script's own conversion (the forms module's route,
 *  no Drive); a conversion that fails is named, never a blank file. */
function getEmpDocCertificate(docId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const found = findEmpDocRow_(docId);
    if (!found) return { error: 'Document not found.' };
    const d = found.doc;
    const isOwner = d.empId === emp.id;
    if (!isOwner && !empDocCanManagerSee_(emp, d)) return { error: 'Document not found.' };
    if (d.status !== 'signed' && d.status !== 'completed') return { error: 'A certificate exists once the document is signed or completed.' };
    const sigRow = empDocLatestSigRow_(d.docId);
    if (!sigRow) return { error: 'No signature record was found for this document.' };
    const target = lookupEmployeeById_(d.empId);
    // Cycle 26 F14: the record is verified HERE, as Verify does it — the
    // certificate was built straight from the stored cells, so an altered
    // response printed beside the original signature hash.
    const verdict = empDocVerdict_(d, sigRow);
    const now = new Date();
    const verdictLine = empDocVerdictLine_(verdict, fmtDate_(now) + ' ' + fmtTime_(now) + ' ' + tzAbbr_(CONFIG.TIMEZONE));
    const html = empDocCertificateHtml_({
      verified: verdict.verified, verdict: verdictLine,
      title: d.title, docType: d.docType, empId: d.empId, empName: target ? target.name : 'former employee',
      issuedAt: d.issuedAt, issuedBy: d.issuedBy, signed: d.status === 'signed',
      signedAt: trainCellTs_(sigRow[EDS.SIGNED_AT], getHrDocsSS_().getSpreadsheetTimeZone()) || d.signedAt,
      pdf: d.pdfKey ? empDocPdfFromBody_(d.bodyMd) : null, contentHash: d.contentHash,
      sigHash: String(sigRow[EDS.SIG_HASH] || ''), ackText: empDocAckTextFor_(sigRow[EDS.ACK_VERSION]),   // F44: the version that was signed
      fields: d.fields || [], responses: d.responses || {}, signature: String(sigRow[EDS.SIGNATURE] || ''),
      initials: String(sigRow[EDS.INITIALS] || ''), letterhead: empDocLetterheadView_(d.letterheadId) });
    let pdf;
    try { pdf = Utilities.newBlob(html, 'text/html', 'certificate.html').getAs('application/pdf'); }
    catch (e) { return { error: 'The certificate could not be made into a PDF here: ' + ((e && e.message) || e) }; }
    const name = (String(d.title || 'document').replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'document') + ' - certificate.pdf';
    return { success: true, dataUri: 'data:application/pdf;base64,' + Utilities.base64Encode(pdf.getBytes()), fileName: name,
      verified: verdict.verified, tampered: verdict.tampered, verdict: verdictLine };   // F14: the viewer and the copy read it
  } catch (err) { return { error: err.message }; }
}
// ── ED4 (operator 2026-11-09): letterheads ───────────────────────────────────
/** PURE (Node-pinned) — ED4: the letterheads, from the stored property (JSON)
 *  or, while none is stored, the two companies by name. Each is {id, name,
 *  address, footer, logoKey}: an id is a slug, a name is required, the address
 *  keeps its lines; anything else is dropped, and at most
 *  EMPDOC_LETTERHEAD_MAX are kept. A stored list that cannot be read, or reads
 *  as empty, gives the seed — never no letterheads. */
function empDocLetterheadList_(raw) {
  let list = null;
  if (raw) { try { list = JSON.parse(raw); } catch (e) { list = null; } }
  if (!Array.isArray(list)) list = EMPDOC_LETTERHEAD_SEED;
  const seen = {}, out = [];
  list.forEach(function (x) {
    if (!x || out.length >= EMPDOC_LETTERHEAD_MAX) return;
    const id = String(x.id || '').trim().toLowerCase();
    const name = String(x.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!/^[a-z0-9-]{1,40}$/.test(id) || !name || seen[id]) return;
    seen[id] = true;
    out.push({ id: id, name: name,
      address: String(x.address || '').replace(/\r\n?/g, '\n').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 4).join('\n').slice(0, 300),
      footer: String(x.footer || '').replace(/\s+/g, ' ').trim().slice(0, 200),
      logoKey: EMPDOC_LOGO_KEY_RE.test(String(x.logoKey || '')) ? String(x.logoKey) : '' });
  });
  return out.length ? out : empDocLetterheadList_(JSON.stringify(EMPDOC_LETTERHEAD_SEED));
}
/** PURE (Node-pinned) — ED4: the letterhead an employee's document starts
 *  with: the one whose id or name is the roster Company (case and spacing
 *  ignored), else the first. */
function empDocLetterheadFor_(company, list) {
  const norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); };
  const c = norm(company);
  const hit = c ? (list || []).filter(function (l) { return norm(l.id) === c || norm(l.name) === c; })[0] : null;
  return hit ? hit.id : ((list && list[0] && list[0].id) || '');
}
/** PURE (Node-pinned) — ED4: an admin's edit to one letterhead, checked
 *  against the list: an existing id is replaced, a new one gets an id made
 *  from its name (made unique), within the cap. → {list} or {error}. */
function empDocLetterheadUpsert_(list, lh) {
  lh = lh || {};
  const name = String(lh.name || '').replace(/\s+/g, ' ').trim();
  if (!name) return { error: 'A letterhead needs a company name.' };
  if (name.length > 80) return { error: 'The company name is too long (max 80 characters).' };
  if (String(lh.address || '').length > 300) return { error: 'The address is too long (max 300 characters).' };
  if (String(lh.footer || '').length > 200) return { error: 'The footer is too long (max 200 characters).' };
  const out = (list || []).map(function (l) { return Object.assign({}, l); });
  let id = String(lh.id || '').trim().toLowerCase();
  const at = id ? out.map(function (l) { return l.id; }).indexOf(id) : -1;
  if (id && at < 0) return { error: 'That letterhead no longer exists.' };
  if (at < 0) {
    if (out.length >= EMPDOC_LETTERHEAD_MAX) return { error: 'At most ' + EMPDOC_LETTERHEAD_MAX + ' letterheads.' };
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'letterhead';
    id = base;
    for (let n = 2; out.some(function (l) { return l.id === id; }); n++) id = base + '-' + n;
  }
  const item = { id: id, name: name, address: String(lh.address || ''), footer: String(lh.footer || ''),
    logoKey: at >= 0 ? out[at].logoKey : '' };
  if (at >= 0) out[at] = item; else out.push(item);
  return { list: empDocLetterheadList_(JSON.stringify(out)), id: id };
}
/** The letterheads as stored now. */
function empDocLetterheads_() {
  return empDocLetterheadList_(PropertiesService.getScriptProperties().getProperty(EMPDOC_LETTERHEADS_PROP));
}
/** ED4 — the logos for some letterheads, as data URLs by key ({} when the tab
 *  is missing). A logo that cannot be read is left out — its letterhead shows
 *  its name and address, never a broken image. */
function empDocLogoUrls_(keys) {
  keys = (keys || []).filter(Boolean);
  if (!keys.length) return {};
  const sheet = getHrDocsSS_().getSheetByName(EMPDOC_LOGO_TAB);
  if (!sheet) return {};
  const r = kbImageTabServe_(sheet, keys, { headers: KB_MANUAL_IMAGES_HEADERS, keyRe: EMPDOC_LOGO_KEY_RE, batch: keys.length,
    types: EMPDOC_LOGO_TYPES, maxBytes: EMPDOC_LOGO_MAX_BYTES, cachePrefix: 'lhlogo:', headerChangedFails: true });
  return r.images || {};
}
/** ED4 — one letterhead as a document carries it ({id, name, address, footer,
 *  logo}), or null for none / one since removed. */
function empDocLetterheadView_(id) {
  if (!id) return null;
  const lh = empDocLetterheads_().filter(function (l) { return l.id === id; })[0];
  if (!lh) return null;
  const logos = empDocLogoUrls_([lh.logoKey]);
  return { id: lh.id, name: lh.name, address: lh.address, footer: lh.footer, logo: logos[lh.logoKey] || '' };
}
/** Manager-gated, read-only — ED4: the letterheads (with their logos) for the
 *  issue form's picker and the admin's editor, and the one each employee's
 *  document starts with (from the roster Company). */
function getEmpDocLetterheads() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const list = empDocLetterheads_();
    const logos = empDocLogoUrls_(list.map(function (l) { return l.logoKey; }));
    const rows = getEmployeeRosterRows_();
    const forEmp = {};
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;
      forEmp[String(rows[i][EMP.ID]).trim()] = empDocLetterheadFor_(rows[i][EMP.COMPANY], list);
    }
    return { letterheads: list.map(function (l) { return Object.assign({ logo: logos[l.logoKey] || '' }, l); }), forEmp: forEmp,
      canEdit: !!emp.isAdmin, stored: !!PropertiesService.getScriptProperties().getProperty(EMPDOC_LETTERHEADS_PROP) };
  } catch (err) { return { error: err.message }; }
}
/** Admin-gated, locked — ED4: add or change one letterhead (name, address,
 *  footer; the logo has its own call). */
function saveEmpDocLetterhead(lh) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const r = empDocLetterheadUpsert_(empDocLetterheads_(), lh);
      if (r.error) return { error: r.error };
      propSetBounded_(EMPDOC_LETTERHEADS_PROP, JSON.stringify(r.list), { hint: 'shorten an address or footer' });
      writeAuditLog_(emp, 'EmpDocLetterheadSave', fmtDate_(new Date()), '', false, 0, 'id=' + r.id, emp.email);
      return { success: true, id: r.id, letterheads: r.list };
    } finally { lock.releaseLock(); }
  } catch (err) { return { error: err.message }; }
}
/** Admin-gated, locked — ED4: remove a letterhead (never the last one). A
 *  document that named it is shown without one. */
function deleteEmpDocLetterhead(id) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const list = empDocLetterheads_();
      const rest = list.filter(function (l) { return l.id !== String(id || ''); });
      if (rest.length === list.length) return { error: 'That letterhead no longer exists.' };
      if (!rest.length) return { error: 'Keep at least one letterhead.' };
      propSetBounded_(EMPDOC_LETTERHEADS_PROP, JSON.stringify(rest));
      writeAuditLog_(emp, 'EmpDocLetterheadDelete', fmtDate_(new Date()), '', false, 0, 'id=' + id, emp.email);
      return { success: true, letterheads: rest };
    } finally { lock.releaseLock(); }
  } catch (err) { return { error: err.message }; }
}
/** Admin-gated, locked — ED4: set (a PNG or JPEG data URL, the browser fits it
 *  under EMPDOC_LOGO_MAX_BYTES) or clear ('') a letterhead's logo. The bytes go
 *  to the LetterheadLogos tab, keyed by content and append-only; a tab whose
 *  header was changed is refused by name (g142). */
function setEmpDocLetterheadLogo(id, dataUrl) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    let it = null;
    if (dataUrl) {
      const parsed = kbParseImageDataUrl_(String(dataUrl));
      if (!parsed || EMPDOC_LOGO_TYPES.indexOf(parsed.contentType) < 0) return { error: 'The logo must be a PNG or JPEG image.' };
      // Its bytes must start like one (the browser re-encodes a chosen logo,
      // so only a hand-made call could differ — and a PDF builder may never
      // return from a broken image).
      if (parsed.base64.indexOf(parsed.contentType === 'image/png' ? 'iVBORw0KGgo' : '/9j/') !== 0) return { error: 'The logo is not a readable PNG or JPEG image.' };
      it = kbImageItem_(parsed.contentType, parsed.base64, 'letterhead', kbSha256Hex_);
      if (it.error) return { error: 'The logo is ' + it.error + '.' };
      if (it.bytes > EMPDOC_LOGO_MAX_BYTES) return { error: 'The logo is too large (max ' + Math.round(EMPDOC_LOGO_MAX_BYTES / 1024) + ' KB).' };
      it.key = 'lhlogo-' + it.sha.substring(0, 24);
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const list = empDocLetterheads_();
      const lh = list.filter(function (l) { return l.id === String(id || ''); })[0];
      if (!lh) return { error: 'That letterhead no longer exists.' };
      if (it) {
        const ss = getHrDocsSS_();
        let sheet = ss.getSheetByName(EMPDOC_LOGO_TAB);
        if (!sheet) {
          sheet = ss.insertSheet(EMPDOC_LOGO_TAB);
          sheet.appendRow(sheetSafeRow_(KB_MANUAL_IMAGES_HEADERS));
          sheet.setFrozenRows(1);
        }
        if (!kbImageTabHeaderOk_(sheet, KB_MANUAL_IMAGES_HEADERS)) {
          return { error: 'The ' + EMPDOC_LOGO_TAB + ' tab’s header row was changed — restore it to ' + KB_MANUAL_IMAGES_HEADERS.join(', ') + ' (the logo was not saved).' };
        }
        if (!kbImageTabLedger_(sheet, KB_MANUAL_IMAGES_HEADERS, EMPDOC_LOGO_KEY_RE)[it.key]) {
          appendRowsSafe_(sheet, kbManualImagesRows_([it], fmtDate_(new Date()) + ' ' + fmtTime_(new Date())));
        }
      }
      lh.logoKey = it ? it.key : '';
      propSetBounded_(EMPDOC_LETTERHEADS_PROP, JSON.stringify(list));
      writeAuditLog_(emp, 'EmpDocLetterheadLogo', fmtDate_(new Date()), '', false, 0, 'id=' + lh.id + '; logo=' + (it ? it.key : 'cleared'), emp.email);
      return { success: true, logoKey: lh.logoKey };
    } finally { lock.releaseLock(); }
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — ED4: the letterhead a new document is dressed in: ''
 *  (none) or one that exists. → {id} or {error}. */
function empDocLetterheadPick_(id, list) {
  const v = String(id == null ? '' : id).trim();
  if (!v) return { id: '' };
  return (list || []).some(function (l) { return l.id === v; }) ? { id: v } : { error: 'That letterhead no longer exists — pick another.' };
}
// ── ED3 (operator 2026-11-06): a finished document's copy, emailed ──────────
/** PURE (Node-pinned) — ED3: who a finished document's copy goes to. The
 *  employee is To; the managers (when chosen) and any other addresses are Cc;
 *  each address once, lower-cased. An address that is not one is listed in
 *  `bad`; one off the org's domains in `outside` (it needs a confirm). With no
 *  employee address (an offboarded employee) the first Cc becomes To. */
function empDocCopyRecipients_(empEmail, managerEmails, extra, isOrg) {
  const out = { to: [], cc: [], outside: [], bad: [] };
  const seen = {};
  const add = function (list, a) { if (!a || seen[a]) return; seen[a] = true; list.push(a); };
  const norm = function (a) { return String(a || '').trim().toLowerCase(); };
  if (norm(empEmail)) add(out.to, norm(empEmail));
  (managerEmails || []).forEach(function (m) { add(out.cc, norm(m)); });
  (extra || []).forEach(function (x) {
    const a = norm(x);
    if (!a) return;
    if (!/^[^\s@,;<>"']+@[^\s@,;<>"']+\.[a-z]{2,}$/.test(a)) { out.bad.push(String(x).trim()); return; }
    if (seen[a]) return;
    add(out.cc, a);
    if (!isOrg(a)) out.outside.push(a);
  });
  if (!out.to.length && out.cc.length) out.to.push(out.cc.shift());
  return out;
}
/** PURE (Node-pinned) — ED3: the copy's file name, from the document's title
 *  (never the browser's): safe on every system, and saying it is a copy. */
function empDocCopyFileName_(title) {
  return (String(title || 'document').replace(/[\\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'document') + ' (copy).pdf';
}
/** PURE (Node-pinned) — ED3: the email's subject, plain text and inner HTML
 *  (the branded chrome wraps it). Every stored or typed string is escaped; the
 *  note is the sender's own words, capped. The message says what the file is:
 *  a copy made from the signed original, the certificate at its end the record. */
function empDocCopyEmailParts_(c) {
  const what = c.signed ? 'signed' : 'completed';
  const note = String(c.note || '').trim().slice(0, 1000);
  const when = String(c.signedAt || '').slice(0, 10);
  const subject = 'Copy: ' + String(c.title || 'Document') + ' (' + what + (when ? ' ' + when : '') + ')';
  // Cycle 26 F15: the attachment is put together in the SENDER's browser — the
  // server cannot vouch for its bytes — so the message says so, and where the
  // record is.
  const made = 'This copy was put together on ' + c.senderName + '\'s computer; Team Tools did not produce the attachment. The record is the certificate held in Team Tools (Training & Employee Docs).';
  const lines = [
    c.senderName + ' sent you a copy of "' + c.title + '", ' + what + ' by ' + c.empName + (when ? ' on ' + when : '') + '.',
    note ? '\n' + c.senderName + ' wrote: ' + note : '',
    '\nThe attached PDF (' + c.fileName + ') is a copy made from the ' + what + ' original. The certificate on its last pages is the record; the HR record holds the original.',
    '\n' + made,
  ];
  const inner = '<p style="margin:0 0 12px;">' + esc_(c.senderName) + ' sent you a copy of <b>' + esc_(c.title) + '</b>, ' + what + ' by ' + esc_(c.empName) + (when ? ' on ' + esc_(when) : '') + '.</p>' +
    (note ? '<p style="margin:0 0 12px;white-space:pre-wrap;"><i>' + esc_(c.senderName) + ' wrote:</i> ' + esc_(note) + '</p>' : '') +
    '<p style="margin:0 0 8px;">Attached: <b>' + esc_(c.fileName) + '</b> — a copy made from the ' + what + ' original. The certificate on its last pages is the record; the HR record holds the original.</p>' +
    '<p style="margin:0 0 4px;color:#555;font-size:12px;">' + esc_(made) + '</p>';
  return { subject: subject, body: lines.join('\n'), inner: inner };
}
/** PURE (Node-pinned) — ED3: the audit row's note: the document, the copy's
 *  SHA-256 and size (so any copy can be matched to the send), the org
 *  addresses, and only the DOMAIN of an outside one (g36). Never contents. */
function empDocCopyAuditNote_(docId, sha, bytes, r, isOrg) {
  const all = r.to.concat(r.cc);
  const org = all.filter(function (a) { return isOrg(a); });
  const out = all.filter(function (a) { return !isOrg(a); }).map(function (a) { return a.split('@')[1]; });
  return 'docId=' + docId + '; sha256=' + sha + '; bytes=' + bytes + '; to=' + org.join(',') + (out.length ? '; outside=' + out.join(',') : '');
}
/** PURE (Node-pinned) — cycle 26 F15: which of a document's two manager
 *  addresses — its stored issuer and the employee's roster manager — a COPY
 *  may go to. Only one that is a manager on the roster NOW: the stored issuer
 *  outlives the role (g153), and this is the whole signed document, not a
 *  notice, so it is never rerouted to anyone else either. `rosterManagers` is
 *  the lower-cased addresses of the roster's managers, or null when the roster
 *  could not be read — then neither is included. → { list, dropped, why }. */
function empDocCopyManagers_(issuedBy, repManagerEmail, rosterManagers) {
  const out = { list: [], dropped: [], why: '' };
  const seen = {};
  [issuedBy, repManagerEmail].forEach(function (a) {
    const s = String(a || '').trim().toLowerCase();
    if (!s || seen[s]) return;
    seen[s] = true;
    if (rosterManagers && rosterManagers.indexOf(s) >= 0) out.list.push(s); else out.dropped.push(s);
  });
  if (out.dropped.length) out.why = rosterManagers ? 'no longer a manager on the team roster' : 'the team roster could not be read, so nobody could be confirmed as a manager';
  return out;
}
/** F15 — how many copies this person has emailed inside the window (0 when the
 *  cache cannot be read: the cap is a guard, and an unreadable cache must not
 *  stop an HR document being sent). */
function empDocCopySentCount_(empId) {
  try { return Number(CacheService.getScriptCache().get('edcopy:' + empId)) || 0; } catch (e) { return 0; }
}
/** Employee-callable — ED3: email a finished document's filled copy (built in
 *  the browser) to the employee, the managers if chosen (its issuer and the
 *  roster manager), and up to EMPDOC_COPY_EXTRA_MAX other addresses — an
 *  outside one only with `outsideOk`. Who may: whoever may read the document
 *  (the owner, or a manager empDocCanManagerSee_ admits), once it is signed
 *  or completed. `preview: true` returns exactly what would be sent (one
 *  builder) and needs no file. The file must be a PDF within
 *  EMPDOC_COPY_MAX_BYTES; its SHA-256 rides the audit row. A failed send is
 *  said, never a success. */
function emailEmpDocCopy(docId, opts) {
  try {
    opts = opts || {};
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const found = findEmpDocRow_(docId);
    if (!found) return { error: 'Document not found.' };
    const d = found.doc;
    const isOwner = d.empId === emp.id;
    if (!isOwner && !empDocCanManagerSee_(emp, d)) return { error: 'Document not found.' };
    if (d.status !== 'signed' && d.status !== 'completed') return { error: 'A copy can be emailed once the document is signed or completed.' };
    const extra = Array.isArray(opts.extra) ? opts.extra : [];
    if (extra.length > EMPDOC_COPY_EXTRA_MAX) return { error: 'At most ' + EMPDOC_COPY_EXTRA_MAX + ' other addresses.' };
    const target = lookupEmployeeById_(d.empId);
    // F15: "the managers" are the issuer and the roster manager only while
    // each is a manager on the roster today; one who is not is left out and
    // named in the preview.
    let mgr = { list: [], dropped: [], why: '' };
    if (opts.managers) {
      let rosterMgrs = null;
      try { rosterMgrs = rosterManagerEmails_(); } catch (eR) { rosterMgrs = null; }
      mgr = empDocCopyManagers_(d.issuedBy, target && target.managerEmail, rosterMgrs);
    }
    const r = empDocCopyRecipients_(target && target.email, mgr.list, extra, isOrgEmail_);
    if (r.bad.length) return { error: 'Not an email address: ' + r.bad.join(', ') + '.' };
    if (!r.to.length) return { error: 'There is no one to send it to — the employee has no email on the roster.' };
    const fileName = empDocCopyFileName_(d.title);
    const parts = empDocCopyEmailParts_({ title: d.title, empName: target ? target.name : 'a former employee', signed: d.status === 'signed',
      signedAt: d.signedAt, senderName: emp.name, note: opts.note, fileName: fileName });
    if (opts.preview) {
      return { success: true, preview: true, to: r.to, cc: r.cc, outside: r.outside, subject: parts.subject, html: parts.inner, fileName: fileName,
        maxBytes: EMPDOC_COPY_MAX_BYTES, notIncluded: mgr.dropped, notIncludedWhy: mgr.why };
    }
    // F15: a cap per person. Nothing limited repeats, and every send spends
    // the one daily mail allowance the alerts and digests share.
    const sentSoFar = empDocCopySentCount_(emp.id);
    if (sentSoFar >= EMPDOC_COPY_WINDOW_MAX) {
      return { error: 'You have emailed ' + sentSoFar + ' copies in the last few hours, which is the limit. Download the copy and attach it to your own email, or try again later.', capped: true };
    }
    if (r.outside.length && opts.outsideOk !== true) {
      return { error: 'Sending outside the company (' + r.outside.join(', ') + ') needs a confirm.', needsConfirm: true, outside: r.outside };
    }
    const b64 = empDocPdfBase64Of_(opts.pdf);   // FO-28-84: never one pattern over the whole file (F64)
    if (b64 === null || b64.indexOf('JVBERi0') !== 0) return { error: 'The copy did not arrive as a PDF.' };
    const raw = Utilities.base64Decode(b64);
    if (raw.length > EMPDOC_COPY_MAX_BYTES) {
      return { error: 'The copy is ' + (Math.round(raw.length / 104857.6) / 10) + ' MB — over the ' + (EMPDOC_COPY_MAX_BYTES / 1048576) + ' MB email limit. Download it and attach it yourself.' };
    }
    const sha = empDocSha256Hex_(raw);
    sendRepEmail_(emp, { to: r.to.join(','), cc: r.cc.join(','), subject: parts.subject, body: parts.body,
      htmlBody: buildBrandedEmailHtml_('A copy of ' + d.title, parts.inner, { subLabel: 'Employee documents', statusLabel: 'Copy' }),
      attachments: [Utilities.newBlob(raw, 'application/pdf', fileName)] });
    try { CacheService.getScriptCache().put('edcopy:' + emp.id, String(sentSoFar + 1), EMPDOC_COPY_WINDOW_SECS); } catch (eC) { /* the cap is best-effort */ }
    writeAuditLog_(emp, 'EmpDocCopyEmailed', fmtDate_(new Date()), '', false, 0, empDocCopyAuditNote_(d.docId, sha, raw.length, r, isOrgEmail_));
    return { success: true, sent: r.to.length + r.cc.length, to: r.to, cc: r.cc };
  } catch (err) { return { error: 'The copy was not sent: ' + ((err && err.message) || err) }; }
}
function findEmpDocTemplateRow_(templateId) {
  templateId = String(templateId || '').trim();
  if (!templateId) return null;
  const sheet = getOrCreateEmpDocSheet_(EMPDOC_TPL_TAB, EMPDOC_TPL_HEADERS);
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const ids = sheet.getRange(2, EDT.TPL_ID + 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() !== templateId) continue;
    return { rowIdx: i + 2, tpl: empDocTemplateRowToObj_(sheet.getRange(i + 2, 1, 1, EMPDOC_TPL_HEADERS.length).getValues()[0]) };
  }
  return null;
}
/** Manager-gated, read-only. Templates are org-wide + PHI-free (form shells),
 *  so NOT team-scoped — any manager may use any template. */
function getEmpDocTemplates() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TPL_TAB, EMPDOC_TPL_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return { templates: [] };
    const rows = sheet.getRange(2, 1, last - 1, EMPDOC_TPL_HEADERS.length).getValues();
    const templates = [];
    for (let i = 0; i < rows.length; i++) {
      const t = empDocTemplateRowToObj_(rows[i]);
      if (t.templateId) templates.push(t);
    }
    templates.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return { templates: templates };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated (INV-02), locked (INV-01). Upsert a template by templateId
 *  (new id minted when absent). Validates via empDocTemplateValidate_. Audit:
 *  EmpDocTemplateSave (id + name only — PHI-free). */
function saveEmpDocTemplate(payload) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const v = empDocTemplateValidate_(payload);
    if (!v.ok) return { success: false, error: v.error };
    const fieldsRaw = v.tpl.fields.length ? JSON.stringify(v.tpl.fields) : '';
    const sheet = getOrCreateEmpDocSheet_(EMPDOC_TPL_TAB, EMPDOC_TPL_HEADERS);
    const existing = (payload && payload.templateId) ? findEmpDocTemplateRow_(payload.templateId) : null;
    let templateId;
    if (existing) {
      templateId = existing.tpl.templateId;
      const r = existing.rowIdx;
      // F44 (cycle 26): the name and body are '@' cells (EMPDOC_TPL_TEXT_IDX) —
      // "3/4" stays a name, and a body that opens with an apostrophe keeps it.
      sheet.getRange(r, EDT.NAME + 1).setNumberFormat('@').setValue(sheetText_(v.tpl.name));
      sheet.getRange(r, EDT.DOC_TYPE + 1).setValue(sheetSafe_(v.tpl.docType));
      sheet.getRange(r, EDT.BODY_MD + 1).setNumberFormat('@').setValue(sheetText_(v.tpl.bodyMd));
      sheet.getRange(r, EDT.FIELDS + 1).setValue(sheetSafe_(fieldsRaw));
      sheet.getRange(r, EDT.REQUIRES_SIG + 1).setValue(sheetSafe_(v.tpl.requiresSignature ? 'TRUE' : 'FALSE'));
    } else {
      templateId = Utilities.getUuid();
      const now = new Date();
      appendRowsTextSafe_(sheet, [[templateId, v.tpl.name, v.tpl.docType, v.tpl.bodyMd, fieldsRaw,
        v.tpl.requiresSignature ? 'TRUE' : 'FALSE', callerEmp.email, fmtDate_(now) + ' ' + fmtTime_(now)]], EMPDOC_TPL_TEXT_IDX);
    }
    writeAuditLog_(callerEmp, 'EmpDocTemplateSave', '', '', false, 0,
      'templateId=' + templateId + '; name=' + v.tpl.name, callerEmp.email);
    return { success: true, templateId: templateId };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated (INV-02), locked (INV-01). Removes a template row only —
 *  already-issued docs are independent (the body was frozen at issue). A
 *  template is not an HR record: the store's "never purged" is about issued
 *  documents and signatures (FO-28-62, operator 2026-12-17). */
function deleteEmpDocTemplate(templateId) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const found = findEmpDocTemplateRow_(templateId);
    if (!found) return { success: false, error: 'Template not found.' };
    getOrCreateEmpDocSheet_(EMPDOC_TPL_TAB, EMPDOC_TPL_HEADERS).deleteRow(found.rowIdx);
    writeAuditLog_(callerEmp, 'EmpDocTemplateDelete', '', '', false, 0,
      'templateId=' + found.tpl.templateId, callerEmp.email);
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Best-effort (INV-14) — employee notification on issue. Title only; the
 *  recipient is the doc's subject, so the title is theirs to see. */
function notifyEmpDocIssued_(target, doc) {
  try {
    if (!target.email) return;
    const action = doc.requiresSignature ? 'review and sign' : 'review';
    const body = 'Hi ' + target.name + ',\n\nA document has been issued to you: ' + doc.title +
      (doc.dueAt ? '\nDue: ' + doc.dueAt : '') +
      '\n\nOpen the web app -> Training & Employee Docs -> My Docs to ' + action + ' it.';
    const htmlBody = buildBrandedEmailHtml_('Document for your ' + (doc.requiresSignature ? 'signature' : 'review'),
      '<p style="margin:0 0 12px;">Hi ' + esc_(target.name) + ',</p>' +
      brandedKvRows_([['Document', doc.title]].concat(doc.dueAt ? [['Due', doc.dueAt]] : [])) +
      '<p style="margin:12px 0 0;">Please ' + esc_(action) + ' it.</p>',
      { subLabel: 'Employee Docs', statusLabel: doc.requiresSignature ? 'Signature needed' : 'Review needed',
        ctaUrl: safeWebAppUrl_('myDocs'), ctaLabel: 'Open My Docs' });
    appSendMail_({ to: target.email, subject: 'Document for your ' + (doc.requiresSignature ? 'signature' : 'review') + ': ' + doc.title, body: body, htmlBody: htmlBody });
  } catch (e) { console.warn('notifyEmpDocIssued_ failed: ' + e.message); }
}
/** Best-effort (INV-14) — issuer notification on signature. */
/** PURE (Node-pinned; F41, cycle 25 — the FORM-5 rule for HR notices). Who a
 *  notice addressed to a stored issuer or creator actually goes to. That
 *  address outlives the role: a manager who was demoted or offboarded kept
 *  receiving "signed" and "acknowledged" notices about the team. Only a
 *  current roster MANAGER is mailed; otherwise the rep's own manager (column M)
 *  when they are one, else every address in MANAGER_EMAILS — and `rerouted`
 *  says the notice must open by saying why. rosterManagers: lowercased emails
 *  of roster rows that are managers. */
function hrNoticeRoute_(stored, repManagerEmail, rosterManagers, gateManagers) {
  const s = String(stored || '').trim().toLowerCase();
  if (!s) return { to: [], rerouted: false };
  const mgrs = (rosterManagers || []).map(function (e) { return String(e).toLowerCase(); });
  if (mgrs.indexOf(s) >= 0) return { to: [String(stored).trim()], rerouted: false };
  const rm = String(repManagerEmail || '').trim().toLowerCase();
  if (rm && rm !== s && mgrs.indexOf(rm) >= 0) return { to: [rm], rerouted: true };
  return { to: (gateManagers || []).filter(function (e) { return String(e).trim().toLowerCase() !== s; }), rerouted: true };
}
/** F41 — hrNoticeRoute_ over the live roster's managers and MANAGER_EMAILS. */
function hrNoticeTargets_(stored, repManagerEmail) {
  let mgrs;
  // An unreadable roster cannot say who left — the notice goes where it was
  // always sent rather than nowhere (a best-effort mail never blocks the sign).
  try { mgrs = rosterManagerEmails_(); } catch (e) { return { to: stored ? [String(stored).trim()] : [], rerouted: false }; }
  return hrNoticeRoute_(stored, repManagerEmail, mgrs, getManagerEmails_());
}
/** The lower-cased addresses of the roster rows that are managers today.
 *  THROWS when the roster cannot be read — each caller chooses what that means. */
function rosterManagerEmails_() {
  const rows = getEmployeeRosterRows_();
  const mgrs = [];
  for (let i = 1; i < rows.length; i++) {
    const e = empRosterEmail_(rows[i]).toLowerCase();
    if (e && /^(true|yes|y|1)$/i.test(String(rows[i][EMP.IS_MANAGER] || '').trim())) mgrs.push(e);
  }
  return mgrs;
}
/** F41 — the line a rerouted HR notice opens with. */
function hrDepartedIssuerLine_(who, what) {
  return 'This ' + what + ' was set up by ' + who + ', who is no longer a manager on the team roster, so this notice comes to you instead.';
}
function notifyEmpDocSigned_(doc, signer, completedOnly) {
  try {
    if (!doc.issuedBy) return;
    const route = hrNoticeTargets_(doc.issuedBy, signer && signer.managerEmail);   // F41
    if (!route.to.length) return;
    const lead = route.rerouted ? hrDepartedIssuerLine_(doc.issuedBy, 'document') : '';
    // Cycle-11 L-6: a fields-only COMPLETION (no signature) must not tell the
    // issuer the doc was "signed" — an HR paper-trail mislabel. The stored
    // artifacts (EmpDocCompleted witness row, completion cert) were always
    // correct; only this notification's wording was wrong.
    const verb = completedOnly ? 'completed' : 'signed';
    const body = (lead ? lead + '\n\n' : '') + signer.name + ' ' + verb + ' "' + doc.title + '".';
    const htmlBody = buildBrandedEmailHtml_(completedOnly ? 'Document completed' : 'Document signed',
      (lead ? '<p style="margin:0 0 12px;">' + esc_(lead) + '</p>' : '') +
      brandedKvRows_([['Document', doc.title], [completedOnly ? 'Completed by' : 'Signed by', signer.name]]),
      { tone: 'success', subLabel: 'Employee Docs' });
    appSendMail_({ to: route.to.join(','), subject: (completedOnly ? 'Completed: ' : 'Signed: ') + doc.title,
      body: body, htmlBody: htmlBody });
  } catch (e) { console.warn('notifyEmpDocSigned_ failed: ' + e.message); }
}
