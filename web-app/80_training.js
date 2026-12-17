// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 80_training.js
//  Training: assignments, completions and quizzes.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/** Returns the calling rep's most recent training-flagged notes that have a
 *  manager reply (non-empty subformData.trainingReply). Spans ALL dates
 *  (not just today) so the rep can see historical Q&A. Limited to 5,
 *  newest first. Read-only, caller-scoped.
 *  Bounded read (A6): scans the Timestamp / FlagType / SubformData columns to
 *  pick the 5 newest answered training notes, then fetches only those 5 rows
 *  at full width — instead of reading + JSON-parsing the entire history. */
function getMyTrainingQA() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Employee not found.' };
    if (!emp.callNotesSheetId) return { notes: [] };
    const sheet = getCallNotesSheet_(emp);
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return { notes: [] };
    const n = lastRow - 1;
    const tsCol   = sheet.getRange(2, CN.TIMESTAMP + 1, n, 1).getValues();
    const flagCol = sheet.getRange(2, CN.FLAG_TYPE + 1, n, 1).getValues();
    const subCol  = sheet.getRange(2, CN.SUBFORM_DATA + 1, n, 1).getValues();
    const candidates = [];   // { rowIndex, ts }
    for (let i = 0; i < n; i++) {
      if (String(flagCol[i][0] || '').trim().toLowerCase() !== 'training') continue;
      const raw = subCol[i][0];
      if (!raw || String(raw).indexOf('"trainingReply"') < 0) continue;
      let sub = null;
      try { sub = JSON.parse(raw); } catch (e) { continue; }
      if (!sub || !sub.trainingReply) continue;
      candidates.push({ rowIndex: i + 2, ts: cnTimestampString_(tsCol[i][0]) });   // F(M-14): sort key
    }
    candidates.sort(function (a, b) { return b.ts.localeCompare(a.ts); });
    if (candidates.length > 5) candidates.length = 5;
    const notes = candidates.map(function (c) {
      const row = sheet.getRange(c.rowIndex, 1, 1, CN_HEADERS.length).getValues()[0];
      return callNoteRowToObject_({ row: row, rowIndex: c.rowIndex });
    });
    return { notes: notes };
  } catch (err) { return { error: err.message }; }
}
/** Manager replies to a rep's training-flagged note. The reply is merged
 *  into the note's subformData JSON blob (alongside trainingQuestion), so
 *  no schema migration is needed. Stamps the manager's email + timestamp
 *  for accountability. Pass `reply=''` to clear an existing reply.
 *
 *  Manager-gated. Writes a CallNoteTrainingReply audit row.
 *  Rejects when the target note isn't training-flagged (reply has no
 *  meaning on action/review/unflagged notes). */
function setCallNoteTrainingReply(repEmpId, noteId, reply) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const target = lookupEmployeeById_(repEmpId);
    if (!target) return { success: false, error: 'Employee not found.' };
    if (!target.callNotesSheetId) return { success: false, error: 'This rep has no call-notes Sheet configured.' };

    const sheet = getCallNotesSheetForWrite_(target);
    const located = findCallNoteRow_(sheet, noteId);
    if (!located) return { success: false, error: 'Note not found.' };

    const flagType = String(located.row[CN.FLAG_TYPE] || '').trim().toLowerCase();
    if (flagType !== 'training') {
      return { success: false, error: 'Only training-flagged notes can carry a reply.' };
    }

    // Merge into existing subformData (preserves trainingQuestion + anything
    // else that may live there). On clear, drop the reply keys entirely.
    let subformData = null;
    if (located.row[CN.SUBFORM_DATA]) {
      try { subformData = JSON.parse(located.row[CN.SUBFORM_DATA]); }
      catch (e) { subformData = null; }
    }
    if (!subformData || typeof subformData !== 'object') subformData = {};

    // F(cycle-8): cap like the submit path's trainingQuestion (cell-size guard).
    const trimmed = String(reply || '').trim().slice(0, 2000);
    const empTz = target.timezone || CONFIG.TIMEZONE;
    const nowIso = Utilities.formatDate(new Date(), empTz, "yyyy-MM-dd'T'HH:mm:ss");
    if (trimmed) {
      subformData.trainingReply = trimmed;
      subformData.trainingReplyBy = callerEmp.email;
      subformData.trainingReplyAt = nowIso;
      // Round 2 · 8g — also append to feedback[] so multi-turn threads can
      // build on top. Legacy clients still see trainingReply; new clients
      // walk the feedback array. trainingQuestion stays as the seed entry.
      subformData.feedback = Array.isArray(subformData.feedback) ? subformData.feedback : [];
      const fbErr = cnAppendBounded_(subformData, subformData.feedback, {
        role: 'manager',
        message: trimmed,
        at: nowIso,
        by: callerEmp.email,
        kind: 'reply',
      }, CN_FEEDBACK_MAX_ENTRIES, 'feedback');   // F11
      if (fbErr) return { success: false, error: fbErr };
    } else {
      trainingReplyClear_(subformData);   // C8: clear what the THREAD shows, not only the legacy keys
    }
    sheet.getRange(located.rowIndex, CN.SUBFORM_DATA + 1).setValue(sheetSafe_(JSON.stringify(subformData)));

    const dateLocal = cnDateLocalString_(located.row[CN.DATE_LOCAL]);
    writeAuditLog_(target, 'CallNoteTrainingReply', dateLocal, '', false, 0,
      `noteId=${noteId}; ${trimmed ? 'reply set' : 'reply cleared'}`,
      callerEmp.email);

    const updatedRow = sheet.getRange(located.rowIndex, 1, 1, CN_HEADERS.length).getValues()[0];
    return { success: true, note: callNoteRowToObject_({ row: updatedRow, rowIndex: located.rowIndex }) };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** PURE (C8, cycle 22) — "Clear reply", with the semantics of the thread the
 *  rep and the manager both read. The thread renders `feedback[]`, but clear
 *  only deleted the legacy trainingReply* keys, so the reply stayed on screen
 *  and "Clear reply" visibly did nothing. It now removes the LATEST manager
 *  reply from `feedback[]` and re-points the legacy keys at the manager reply
 *  before it (older clients read those), or drops them when none is left. */
function trainingReplyClear_(sfd) {
  const fb = Array.isArray(sfd.feedback) ? sfd.feedback : [];
  for (let i = fb.length - 1; i >= 0; i--) {
    if (fb[i] && fb[i].role === 'manager' && fb[i].kind === 'reply') { fb.splice(i, 1); break; }
  }
  let prev = null;
  for (let j = fb.length - 1; j >= 0; j--) {
    if (fb[j] && fb[j].role === 'manager' && fb[j].kind === 'reply') { prev = fb[j]; break; }
  }
  if (prev) {
    sfd.trainingReply = String(prev.message || '');
    sfd.trainingReplyBy = String(prev.by || '');
    sfd.trainingReplyAt = String(prev.at || '');
  } else {
    delete sfd.trainingReply;
    delete sfd.trainingReplyBy;
    delete sfd.trainingReplyAt;
  }
  if (Array.isArray(sfd.feedback)) sfd.feedback = fb;
  return sfd;
}
/** Manager aggregated training-queue across all enrolled reps. */
function managerGetTrainingQueue(dateRange) {
  return managerAggregateFlagged_('training', dateRange);
}
/** Overdue training items across the whole roster (org-wide; not team-scoped).
 *  Mirrors getTrainingDashboard's per-(emp,item) loop but collects the overdue
 *  rows. Returns [{ empId, empName, title, dueDate }]. */
function trainOverdueForRoster_(todayIso) {
  const assignments = trainReadAssignments_();
  const completions = trainReadCompletions_(null);
  const titles = trainKbTitles_();
  const quizzes = trainReadQuizzes_();
  function itemTitle_(a) {
    // F(L-9): a draft KB item is hidden from the rep checklist, so it must
    // not nag as "overdue" either — null drops it, same as deleted.
    if (a.itemType === 'kb') {
      const kb = titles[a.itemId];
      return (kb && kb.status !== KB_STATUS_DRAFT) ? kb.title : null;
    }
    if (a.itemType === 'quiz') return quizzes[a.itemId] ? quizzes[a.itemId].title : null;
    return null;
  }
  const rows = getEmployeeRosterRows_();
  const out = [];
  for (let r = 1; r < rows.length; r++) {
    if (!empRosterEmail_(rows[r])) continue;   // F3: one predicate
    const empId = String(rows[r][EMP.ID]).trim();
    const empName = String(rows[r][EMP.NAME]).trim();
    const eff = trainEffectiveForEmp_(assignments, empId);
    Object.keys(eff).forEach(function (key) {
      const a = eff[key];
      const title = itemTitle_(a);
      if (!title) return;
      let completedAt = '';
      for (let i = 0; i < completions.length; i++) {
        const c = completions[i];
        if (c.empId === empId && c.itemType === a.itemType && c.itemId === a.itemId && c.completedAt > a.assignedAt) {
          if (c.completedAt > completedAt) completedAt = c.completedAt;
        }
      }
      if (trainDeriveStatus_(!!completedAt, a.dueDate, todayIso) === 'overdue') {
        out.push({ empId: empId, empName: empName, title: title, dueDate: a.dueDate });
      }
    });
  }
  out.sort(function (x, y) {
    if (x.dueDate !== y.dueDate) return x.dueDate < y.dueDate ? -1 : 1;
    return x.empName.localeCompare(y.empName);
  });
  return out;
}
/** Top-level trigger handler (reachable via google.script.run) → gated with
 *  assertManagerCaller_ (INV-44). Daily manager-tz nudge of overdue training
 *  (org-wide) + overdue unsigned docs (team-scoped per manager). */
function sendTrainingOverdueDigest() {
  assertManagerCaller_('sendTrainingOverdueDigest');  // see sendDailyMissedPunchAlerts note
  // MAIL-4: a throw is not a quiet morning — the runner records it as a
  // FAILED outcome (ST2, cycle 25 E1).
  return runAutomationJob_('TrainingOverdueDigest', function () {
    // 26post R1: not on a weekend or a company holiday — the manager digest AND
    // the employees' own reminders. What is overdue is still overdue on the
    // next workday.
    const day = mailRunToday_();
    if (!day.send) { stampDigestLastRun_('trainingOverdue', null, day.why); return mailSkippedOutcome_('sendTrainingOverdueDigest', day); }
    const mgrEmails = getManagerEmails_();
    if (mgrEmails.length === 0) { Logger.log('No manager emails — skipping training overdue digest.'); return { outcome: automationOutcome_('idle') }; }
    const todayIso = trainTodayIso_();
    const overdueTraining = trainOverdueForRoster_(todayIso);   // org-wide
    // HR-3 (cycle 23): the two HR sweeps throw by name when the store is set
    // but unreadable. Each is caught HERE, so the training section still goes
    // out — but the email and the health dot both say what could not be read,
    // because "nothing overdue" and "could not look" are different answers.
    const unread = [];
    const hrRead = function (label, fn) {
      try { return fn(); }
      catch (e) { Logger.log('training digest: ' + label + ' unreadable: ' + e.message); unread.push(label); return []; }
    };
    const overdueDocs = hrRead('unsigned documents', function () { return empDocsOverdueAll_(todayIso); });            // scope per manager below
    const overdueCoaching = hrRead('un-acknowledged coaching', function () { return coachUnackedAll_(Date.now()); });   // scope per manager below
    // Batch F: the 1-on-1s due rides here too — the brief carries it, and the
    // brief suppresses this digest, so the two must carry the same lines.
    const dueOneOnOnes = hrRead('1-on-1s due', function () { return coachOneOnOnesDueByManager_(todayIso); });   // {managerEmail: due[]}
    let sent = 0, sendFailed = 0, empFailed = 0, lastSendError = '';
    // #2 (INV-151): while the consolidated daily brief is on, the MANAGER
    // nudge rides the 8am brief instead — but the employee-side reminders
    // below always send (the deadline reminds both sides, INV-135).
    // F(cycle-8 M-11): suppression requires a LIVE brief heartbeat, not just the flag.
    // F30 (Cycle 28): …for the managers the brief REACHES. One who turned the
    // brief's email off is nudged here as before the brief
    // (briefStandDown_ records the rest: 'suppressed' / 'off').
    const stand = briefStandDown_(managerBriefSuppressionActive_({ checkTrigger: true }), mgrEmails, 'trainingOverdue', 'trainingOverdue', null);   // G3
    if (stand.covered.length) Logger.log('Training-overdue manager nudge: consolidated into the daily brief for ' + stand.covered.length + ' manager(s).');
    stand.apart.forEach(function (email) {
      const mgr = { email: email, isManager: true };
      const scopedDocs = overdueDocs.filter(function (od) {
        return empDocCanManagerSee_(mgr, od.doc);
      });
      const scopedCoaching = overdueCoaching.filter(function (oc) {
        return coachCanManagerSee_(mgr, oc.item);
      });
      const scopedOneOnOnes = dueOneOnOnes[String(email || '').toLowerCase().trim()] || [];
      // Silent only on a genuine all-clear: an unreadable source is not one.
      const items = overdueTraining.length + scopedDocs.length + scopedCoaching.length + scopedOneOnOnes.length;
      if (!items && !unread.length) { logDigestDelivery_('trainingOverdue', email, 'empty', 0, 'nothing overdue'); return; }   // nothing for this manager (G3)
      if (notifyOff_(email, 'trainingOverdue', 'trainingOverdue', items)) return;   // 26post N
      try {
        sendTrainingOverdueEmail_(email, overdueTraining, scopedDocs, scopedCoaching, todayIso, unread, scopedOneOnOnes);
        sent++;
        logDigestDelivery_('trainingOverdue', email, 'sent', items, unread.length ? 'incomplete — could not read ' + unread.join(' and ') : '');   // G3
      } catch (e) {
        sendFailed++; lastSendError = String((e && e.message) || e); console.warn('sendTrainingOverdueDigest to ' + email + ' failed: ' + lastSendError);
        logDigestDelivery_('trainingOverdue', email, 'failed', items, lastSendError);   // G3
      }
    });
    // v2 — also nudge the EMPLOYEE about their own overdue documents (one
    // email per employee). Best-effort per recipient.
    let empNudged = 0;
    const byEmp = {};
    overdueDocs.forEach(function (od) {
      const key = (od.empEmail || '').toLowerCase();
      if (!key) return;
      (byEmp[key] = byEmp[key] || { name: od.empName, docs: [] }).docs.push(od.doc);
    });
    Object.keys(byEmp).forEach(function (email) {
      const n = byEmp[email].docs.length;
      try {
        sendEmployeeOverdueDocsEmail_(email, byEmp[email].name, byEmp[email].docs, todayIso); empNudged++;
        logDigestDelivery_('trainingOverdueRep', email, 'sent', n, '');   // E1 follow-ups
      } catch (e) {
        empFailed++; lastSendError = String((e && e.message) || e); console.warn('employee overdue-docs nudge to ' + email + ' failed: ' + lastSendError);
        logDigestDelivery_('trainingOverdueRep', email, 'failed', n, lastSendError);   // E1 follow-ups
      }
    });
    stampDigestLastRun_('trainingOverdue');   // the trigger ran
    // HR-3 + MAIL-4 (cycle 23): one outcome names everything that went wrong —
    // an unreadable source, an undelivered manager digest, an undelivered
    // employee nudge — and a clean run clears it. ST2 (cycle 25 E1): partial
    // while anything went out; failed when every send that was due failed.
    const problems = [];
    if (unread.length) problems.push('could not read ' + unread.join(' and ') + ' (the Employee Docs store)');
    if (sendFailed) problems.push(sendFailed + ' manager digest email(s) failed to send');
    if (empFailed) problems.push(empFailed + ' employee overdue-document reminder(s) failed to send');
    Logger.log('sendTrainingOverdueDigest: training=' + overdueTraining.length +
      ' docs=' + overdueDocs.length + ' coaching=' + overdueCoaching.length +
      ' managersEmailed=' + sent + ' employeesNudged=' + empNudged);
    if (!problems.length) return { outcome: automationOutcome_('ok') };
    const nothingWent = (sendFailed || empFailed) && !sent && !empNudged;
    return { outcome: automationOutcome_(nothingWent ? 'failed' : 'partial',
      problems.join(' · ') + (lastSendError ? ' (' + lastSendError + ')' : '')) };
  });
}
/** Branded overdue-digest email to one manager (INV-105 — heading esc_'d in
 *  the wrapper, every user field esc_'d here; plain-text body fallback). */
function sendTrainingOverdueEmail_(toEmail, training, docs, coaching, todayIso, unread, oneOnOnes) {
  const P = CN_EMAIL_PALETTE;
  function section_(label, rowsHtml) {
    return '<div style="font-family:\'IBM Plex Mono\',monospace;font-size:10px;color:' + P.muted +
        ';letter-spacing:.12em;text-transform:uppercase;margin:14px 0 6px;">' + esc_(label) + '</div>' +
      '<table style="width:100%;border-collapse:collapse;">' + rowsHtml + '</table>';
  }
  let html = '<p style="margin:0 0 4px;">These items are past their due date and still incomplete.</p>';
  let text = 'Overdue training & documents (as of ' + todayIso + ')\n';
  if (training.length) {
    const rows = training.map(function (t) {
      return '<tr>' +
        '<td style="padding:6px 10px;color:' + P.ink + ';font-size:13px;"><strong>' + esc_(t.empName) + '</strong> · ' + esc_(t.title) + '</td>' +
        '<td style="padding:6px 10px;font-family:\'IBM Plex Mono\',monospace;font-size:11px;color:' + P.warnDeep + ';white-space:nowrap;text-align:right;">due ' + esc_(t.dueDate) + '</td>' +
        '</tr>';
    }).join('');
    html += section_('Overdue training (' + training.length + ')', rows);
    text += '\nOverdue training:\n' + training.map(function (t) { return '  ' + t.empName + ' · ' + t.title + ' (due ' + t.dueDate + ')'; }).join('\n');
  }
  if (docs.length) {
    const rows = docs.map(function (od) {
      return '<tr>' +
        '<td style="padding:6px 10px;color:' + P.ink + ';font-size:13px;"><strong>' + esc_(od.empName) + '</strong> · ' + esc_(od.doc.title) + '</td>' +
        '<td style="padding:6px 10px;font-family:\'IBM Plex Mono\',monospace;font-size:11px;color:' + P.warnDeep + ';white-space:nowrap;text-align:right;">due ' + esc_(od.doc.dueAt) + '</td>' +
        '</tr>';
    }).join('');
    html += section_('Unsigned documents (' + docs.length + ')', rows);
    text += '\n\nUnsigned documents:\n' + docs.map(function (od) { return '  ' + od.empName + ' · ' + od.doc.title + ' (due ' + od.doc.dueAt + ')'; }).join('\n');
  }
  if (coaching && coaching.length) {
    const rows = coaching.map(function (oc) {
      return '<tr>' +
        // F(L-10): NO patientTRX here — INV-134: coaching notifications are
        // PHI-minimal (severity only, never the patient/TRX or narrative).
        // The manager opens the team-scoped Coaching tab for the detail.
        '<td style="padding:6px 10px;color:' + P.ink + ';font-size:13px;"><strong>' + esc_(oc.empName) + '</strong> · ' + esc_(COACH_SEV_LABELS[oc.item.severity] || oc.item.severity) + '</td>' +
        '<td style="padding:6px 10px;font-family:\'IBM Plex Mono\',monospace;font-size:11px;color:' + P.warnDeep + ';white-space:nowrap;text-align:right;">since ' + esc_(String(oc.item.createdAt).substring(0, 10)) + '</td>' +
        '</tr>';
    }).join('');
    html += section_('Un-acknowledged coaching (' + coaching.length + ')', rows);
    text += '\n\nUn-acknowledged coaching:\n' + coaching.map(function (oc) { return '  ' + oc.empName + ' · ' + (COACH_SEV_LABELS[oc.item.severity] || oc.item.severity) + ' (since ' + String(oc.item.createdAt).substring(0, 10) + ')'; }).join('\n');
  }
  if (oneOnOnes && oneOnOnes.length) {
    // Batch F: names and dates only — never a 1-on-1's note (HR content).
    const rows = oneOnOnes.map(function (o) {
      return '<tr>' +
        '<td style="padding:6px 10px;color:' + P.ink + ';font-size:13px;"><strong>' + esc_(o.empName) + '</strong></td>' +
        '<td style="padding:6px 10px;font-family:\'IBM Plex Mono\',monospace;font-size:11px;color:' + P.warnDeep + ';white-space:nowrap;text-align:right;">' + esc_(coachOneOnOneDueText_(o)) + '</td>' +
        '</tr>';
    }).join('');
    html += section_('1-on-1s due (' + oneOnOnes.length + ')', rows);
    text += '\n\n1-on-1s due:\n' + oneOnOnes.map(function (o) { return '  ' + o.empName + ' \u00b7 ' + coachOneOnOneDueText_(o); }).join('\n');
  }
  if (unread && unread.length) {
    // HR-3 (cycle 23): an empty section here is not an all-clear when the
    // store behind it could not be read — say which, so nobody reads silence.
    html += '<p style="margin:14px 0 0;color:' + P.warnDeep + ';">Could not be checked today: ' + esc_(unread.join(', ')) +
      ' (the Employee Docs store could not be read). Open the app to see them.</p>';
    text += '\n\nCould not be checked today: ' + unread.join(', ') + ' (the Employee Docs store could not be read).';
  }
  html += '<p style="margin:14px 0 0;">Open the web app → <strong>Training &amp; Employee Docs → Team Training / Issue Docs / Coaching</strong> to follow up.</p>';
  text += '\n\nOpen the web app → Training & Employee Docs to follow up.';
  const htmlBody = buildBrandedEmailHtml_('Overdue training, documents & coaching', html,
    { accent: P.warnDeep, subLabel: 'Training', ctaUrl: safeWebAppUrl_('trainingHome'), ctaLabel: 'Open My Training' });
  appSendMail_({ to: toEmail, subject: '⏰ Overdue training, documents & coaching', body: text, htmlBody: htmlBody });
}
function notifyManagerTrainingQuestion_(emp, question, dateLocal) {
  const recipients = notifyKeep_(getManagerEmails_(), 'trainingQuestion');   // 26post N
  if (recipients.length === 0) return;
  try {
    const subj = `Training Q from ${emp.name}: ${String(question).substring(0, 60)}`;
    const body =
      `${emp.name} (${emp.id}) submitted a training-flagged call note with a question:\n\n` +
      `Q: ${question}\n\n` +
      `Date: ${dateLocal}\n\n` +
      `Reply in the web app → Call Notes → Team Notes → Per-Rep View.\n`;
    const html = buildBrandedEmailHtml_('Training question from ' + emp.name,
      '<p style="margin:0 0 12px;"><b>' + esc_(emp.name) + '</b> (' + esc_(emp.id) + ') submitted a training-flagged call note with a question:</p>' +
      '<div style="background:' + CN_EMAIL_PALETTE.brandSoft + ';border-radius:8px;padding:12px 14px;margin:0 0 12px;font-size:15px;color:' + CN_EMAIL_PALETTE.ink + ';">' + esc_(question) + '</div>' +
      brandedKvRows_([['Date', dateLocal]]) +
      '',
      { subLabel: 'Call Notes', statusLabel: 'Question',
        ctaUrl: safeWebAppUrl_('callNotesManage'), ctaLabel: 'Reply in Team Notes' });
    appSendMail_({ to: recipients.join(','), subject: subj, body: body, htmlBody: html });
  } catch (e) { console.warn('Training question notification failed: ' + e.message); }
}
function getOrCreateTrainSheet_(tabName, headers) {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.appendRow(sheetSafeRow_(headers));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sheet;
}
// ── Sheets-coercion read guards ───────────────────────────────────────────
// AssignedAt / CompletedAt are written as 'yyyy-MM-dd HH:mm:ss' strings
// (CONFIG.TIMEZONE wall time, the writeAuditLog_ convention) and DueDate as
// 'yyyy-MM-dd' — Sheets coerces both to Dates on read. Recover them in the
// KB spreadsheet's OWN tz (the tz that coerced them — the normalizeAuditTs_
// / kbGetUsageStats discipline). String compares on the recovered values
// are chronological (lexicographic == chronological for these formats).
function trainCellTs_(v, ssTz) {
  if (v instanceof Date) return Utilities.formatDate(v, ssTz, 'yyyy-MM-dd HH:mm:ss');
  return String(v || '').trim();
}
function trainCellDate_(v, ssTz) {
  if (v instanceof Date) return Utilities.formatDate(v, ssTz, 'yyyy-MM-dd');
  return String(v || '').trim().substring(0, 10);
}
/** Pure status derivation — shared by getMyTraining + getTrainingDashboard
 *  and pinned by a Node test. */
/** T11 (cycle 22) — the ONE "today" a training due date is judged against:
 *  the manager-tz work day (the ALL-CST work anchor, `workAnchorTz`). The rep's
 *  checklist used the REP's timezone while the team matrix and the overdue
 *  digest used the manager's, so for a PH rep the same item read "due" on one
 *  surface and "overdue" on the other for most of a day. */
function trainTodayIso_() {
  return Utilities.formatDate(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
}
function trainDeriveStatus_(completed, dueDate, todayIso) {
  if (completed) return 'done';
  if (dueDate && todayIso > dueDate) return 'overdue';
  return 'pending';
}
/** Reads every assignment row into plain objects (small tab — assignments
 *  are rare; full read like the KB tree). */
function trainReadAssignments_() {
  const sheet = getOrCreateTrainSheet_(TRAIN_ASSIGN_TAB, TRAIN_ASSIGN_HEADERS);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const ssTz = getKbSS_().getSpreadsheetTimeZone();
  const rows = sheet.getRange(2, 1, last - 1, TRAIN_ASSIGN_HEADERS.length).getValues();
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i][TA.ASSIGN_ID]) continue;
    out.push({
      assignId: String(rows[i][TA.ASSIGN_ID]).trim(),
      itemType: String(rows[i][TA.ITEM_TYPE] || 'kb').trim(),
      itemId: String(rows[i][TA.ITEM_ID] || '').trim(),
      empId: String(rows[i][TA.EMP_ID] || '').trim(),
      assignedBy: String(rows[i][TA.ASSIGNED_BY] || '').trim(),
      assignedAt: trainCellTs_(rows[i][TA.ASSIGNED_AT], ssTz),
      dueDate: trainCellDate_(rows[i][TA.DUE_DATE], ssTz),
      revoked: !!trainCellTs_(rows[i][TA.REVOKED_AT], ssTz),
    });
  }
  return out;
}
function trainReadCompletions_(empIdFilter) {
  const sheet = getOrCreateTrainSheet_(TRAIN_COMPLETE_TAB, TRAIN_COMPLETE_HEADERS);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const ssTz = getKbSS_().getSpreadsheetTimeZone();
  const count = Math.min(last - 1, TRAIN_COMPLETE_MAX_SCAN);
  const rows = sheet.getRange(last - count + 1, 1, count, TRAIN_COMPLETE_HEADERS.length).getValues();
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const empId = String(rows[i][TCMP.EMP_ID] || '').trim();
    if (!empId) continue;
    if (empIdFilter && empId !== empIdFilter) continue;
    out.push({
      empId: empId,
      itemType: String(rows[i][TCMP.ITEM_TYPE] || 'kb').trim(),
      itemId: String(rows[i][TCMP.ITEM_ID] || '').trim(),
      completedAt: trainCellTs_(rows[i][TCMP.COMPLETED_AT], ssTz),
      via: String(rows[i][TCMP.VIA] || '').trim(),
    });
  }
  return out;
}
/** Effective assignment per item for one employee: rows matching the empId
 *  or '*', non-revoked; the LATEST assignedAt wins (re-assign = reset, the
 *  re-certification mechanism — spec §3a). Returns { itemKey: {itemType,
 *  itemId, assignedAt, dueDate} }. */
function trainEffectiveForEmp_(assignments, empId) {
  const eff = {};
  for (let i = 0; i < assignments.length; i++) {
    const a = assignments[i];
    if (a.revoked || !a.itemId) continue;
    if (a.empId !== empId && a.empId !== '*') continue;
    const key = a.itemType + ':' + a.itemId;
    if (!eff[key] || a.assignedAt > eff[key].assignedAt) {
      eff[key] = { itemType: a.itemType, itemId: a.itemId, assignedAt: a.assignedAt, dueDate: a.dueDate };
    }
  }
  return eff;
}
/** Rep-callable, caller-scoped, read-only — the rep's training checklist. */
function getMyTraining() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const assignments = trainReadAssignments_();
    const eff = trainEffectiveForEmp_(assignments, emp.id);
    const keys = Object.keys(eff);
    if (!keys.length) return { items: [] };
    const completions = trainReadCompletions_(emp.id);
    const titles = trainKbTitles_();
    const quizzes = trainReadQuizzes_();
    let attempts = null;   // lazy — only read when a quiz item is assigned
    const todayIso = trainTodayIso_();   // T11: the frame every "overdue" reader shares
    const items = [];
    keys.forEach(function (key) {
      const a = eff[key];
      let title, kbType = '', quizMeta = null;
      if (a.itemType === 'kb') {
        const kb = titles[a.itemId];
        if (!kb) return;                          // KB item deleted — unactionable, drop
        // F(L-9): a DRAFT is invisible to reps across every read path
        // (INV-140) — getReferenceItem would 404 the reader anyway, so an
        // assigned-then-drafted item drops off the checklist until published.
        if (kb.status === KB_STATUS_DRAFT) return;
        title = kb.title; kbType = kb.kbType;
      } else if (a.itemType === 'quiz') {
        const q = quizzes[a.itemId];
        if (!q) return;                           // quiz deleted — drop (same rule)
        title = q.title;
        if (attempts === null) attempts = trainReadAttempts_(emp.id);
        const stats = trainAttemptStats_(attempts, a.itemId, a.assignedAt);
        // F(cycle-8): the L-9 draft rule applied to the LINKED material too —
        // saveQuiz rejects a draft kbItemId at save time, but flipping the
        // article to draft LATER left the checklist's "Review the material
        // first" link 404ing (getReferenceItem → 'Not found.'). Null the link
        // when the item is gone or drafted; the quiz itself stays assigned.
        const linkedKb = q.kbItemId ? titles[q.kbItemId] : null;
        const linkedKbId = (linkedKb && linkedKb.status !== KB_STATUS_DRAFT) ? q.kbItemId : '';
        quizMeta = { questionCount: q.questionCount, passPct: q.passPct, kbItemId: linkedKbId, attempts: stats.count, lastScorePct: stats.lastScorePct };
      } else return;
      let completedAt = '';
      for (let i = 0; i < completions.length; i++) {
        const c = completions[i];
        if (c.itemType === a.itemType && c.itemId === a.itemId && c.completedAt > a.assignedAt) {
          if (c.completedAt > completedAt) completedAt = c.completedAt;
        }
      }
      items.push({
        itemType: a.itemType, itemId: a.itemId,
        title: title, kbType: kbType, quiz: quizMeta,
        assignedAt: a.assignedAt, dueDate: a.dueDate,
        completed: !!completedAt, completedAt: completedAt,
        status: trainDeriveStatus_(!!completedAt, a.dueDate, todayIso),
      });
    });
    const rank = { overdue: 0, pending: 1, done: 2 };
    items.sort(function (x, y) {
      if (rank[x.status] !== rank[y.status]) return rank[x.status] - rank[y.status];
      const dx = x.dueDate || '9999', dy = y.dueDate || '9999';
      return dx < dy ? -1 : dx > dy ? 1 : x.title.localeCompare(y.title);
    });
    return { items: items };
  } catch (err) { return { error: err.message }; }
}
/** Rep-callable, locked (INV-01). Marks a kb-type training item complete for
 *  the CALLER (via='read' — honor system; kbRecordView rows corroborate).
 *  Requires a live effective assignment; idempotent on an already-complete
 *  item. Audit: TrainingComplete (itemId only — never content). */
function markTrainingComplete(itemId) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    itemId = String(itemId || '').trim();
    if (!itemId) return { success: false, error: 'Missing item id.' };
    const eff = trainEffectiveForEmp_(trainReadAssignments_(), emp.id);
    if (eff['quiz:' + itemId]) return { success: false, error: 'This item is completed by passing its quiz.' };
    const a = eff['kb:' + itemId];
    if (!a) return { success: false, error: 'That item is not assigned to you.' };
    const completions = trainReadCompletions_(emp.id);
    for (let i = 0; i < completions.length; i++) {
      const c = completions[i];
      if (c.itemType === 'kb' && c.itemId === itemId && c.completedAt > a.assignedAt) {
        return { success: true, alreadyComplete: true, completedAt: c.completedAt };
      }
    }
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    getOrCreateTrainSheet_(TRAIN_COMPLETE_TAB, TRAIN_COMPLETE_HEADERS)
      .appendRow(sheetSafeRow_([emp.id, 'kb', itemId, ts, 'read', '']));
    writeAuditLog_(emp, 'TrainingComplete', fmtDate_(now), '', false, 0,
      'itemId=' + itemId + '; via=read');
    pendingTasksBust_(emp.id);                                   // F4
    return { success: true, completedAt: ts };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated (INV-02), read-only. Completion matrix (reps × items) +
 *  the active assignment list for the revoke UI. Deliberately NOT
 *  team-scoped — training visibility matches every other manager surface
 *  (managerGetShiftStats, getTeamMetrics); only Employee Docs (T3) carry
 *  the elevated per-team confidentiality (spec §3b). */
function getTrainingDashboard() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const assignments = trainReadAssignments_();
    const completions = trainReadCompletions_(null);
    const titles = trainKbTitles_();
    const quizzes = trainReadQuizzes_();
    const allAttempts = trainReadAttempts_(null);
    const allResets = trainReadQuizResets_(null);   // TRN-1
    const nowMs = Date.now(), mgrTz = empTz_(callerEmp);
    const locked = [];   // TRN-1: reps waiting out the retry limit — the manager can reset them
    function itemTitle_(a) {
      // Cycle-9 L-17: drop DRAFT KB items — getMyTraining and the overdue
      // digest already do (L-9), so the dashboard was counting/overdue-
      // flagging items reps cannot see on their checklist or open at all
      // (managers nagged reps about literally uncompletable items).
      if (a.itemType === 'kb') {
        const t = titles[a.itemId];
        return (t && t.status !== KB_STATUS_DRAFT) ? t.title : null;
      }
      if (a.itemType === 'quiz') return quizzes[a.itemId] ? quizzes[a.itemId].title : null;
      return null;
    }
    const rows = getEmployeeRosterRows_();
    const emps = [];
    for (let i = 1; i < rows.length; i++) {
      if (!empRosterEmail_(rows[i])) continue;   // F3: one predicate
      emps.push({ id: String(rows[i][EMP.ID]).trim(), name: String(rows[i][EMP.NAME]).trim() });
    }
    emps.sort(function (a, b) { return a.name.localeCompare(b.name); });
    const todayIso = trainTodayIso_();
    // Items = distinct itemKeys across live assignments that still exist in the KB.
    const itemMap = {};
    const reps = [];
    emps.forEach(function (e) {
      const eff = trainEffectiveForEmp_(assignments, e.id);
      const cell = {};
      const attemptsByKey = {};
      Object.keys(eff).forEach(function (key) {
        const a = eff[key];
        const title = itemTitle_(a);
        if (!title) return;   // kb item / quiz deleted — drop (same rule as the checklist)
        if (!itemMap[key]) itemMap[key] = { key: key, itemType: a.itemType, itemId: a.itemId, title: title, assigned: 0, done: 0, overdue: 0 };
        let completedAt = '';
        for (let i = 0; i < completions.length; i++) {
          const c = completions[i];
          if (c.empId === e.id && c.itemType === a.itemType && c.itemId === a.itemId && c.completedAt > a.assignedAt) {
            if (c.completedAt > completedAt) completedAt = c.completedAt;
          }
        }
        const status = trainDeriveStatus_(!!completedAt, a.dueDate, todayIso);
        cell[key] = status;
        if (a.itemType === 'quiz') {
          const mine = allAttempts.filter(function (at) { return at.empId === e.id; });
          const stats = trainAttemptStats_(mine, a.itemId, a.assignedAt);
          if (stats.count) attemptsByKey[key] = stats.count;
          if (status !== 'done') {
            const lk = trainQuizLockState_(mine, a.itemId, e.id, a.assignedAt, allResets, nowMs, mgrTz);
            if (lk.locked) locked.push({ empId: e.id, empName: e.name, quizId: a.itemId, title: title, retryAtMs: lk.retryAtMs, retryLabel: lk.retryLabel });
          }
        }
        itemMap[key].assigned++;
        if (status === 'done') itemMap[key].done++;
        if (status === 'overdue') itemMap[key].overdue++;
      });
      if (Object.keys(cell).length) reps.push({ id: e.id, name: e.name, items: cell, attempts: attemptsByKey });
    });
    const items = Object.keys(itemMap).map(function (k) { return itemMap[k]; })
      .sort(function (a, b) { return a.title.localeCompare(b.title); });
    // Active (non-revoked) assignment rows for the revoke UI.
    const empName = {};
    emps.forEach(function (e) { empName[e.id] = e.name; });
    const active = assignments.filter(function (a) { return !a.revoked && itemTitle_(a); })
      .map(function (a) {
        return {
          assignId: a.assignId, itemType: a.itemType, itemId: a.itemId, title: itemTitle_(a),
          empId: a.empId, empLabel: a.empId === '*' ? 'All employees' : (empName[a.empId] || a.empId),
          assignedBy: a.assignedBy, assignedAt: a.assignedAt, dueDate: a.dueDate,
        };
      })
      .sort(function (x, y) { return x.assignedAt < y.assignedAt ? 1 : -1; });
    locked.sort(function (x, y) { return x.retryAtMs - y.retryAtMs; });
    return { items: items, reps: reps, assignments: active, locked: locked, maxAttempts: TRAIN_QUIZ_MAX_ATTEMPTS, lockHours: TRAIN_QUIZ_LOCK_HOURS };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated (INV-02), locked (INV-01). Assigns one KB item to one or
 *  more employees (or '*' = everyone). Always APPENDS — a duplicate
 *  assignment for the same (item, emp) is the deliberate "reset" path (the
 *  newer assignedAt requires a fresh completion, spec §3a). Best-effort
 *  branded notification per employee (INV-14). Audit: TrainingAssign. */
function saveTrainingAssignment(payload) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let notifyAfter = null;
  try {
    payload = payload || {};
    const itemType = payload.itemType === 'quiz' ? 'quiz' : 'kb';
    const itemId = String(payload.itemId || '').trim();
    if (!itemId) return { success: false, error: 'Pick an item to assign.' };
    let itemTitle;
    if (itemType === 'quiz') {
      const q = trainReadQuizzes_()[itemId];
      if (!q) return { success: false, error: 'That quiz no longer exists.' };
      itemTitle = q.title;
    } else {
      const kb = trainKbTitles_()[itemId];
      if (!kb) return { success: false, error: 'That Reference item no longer exists.' };
      // F(L-9): a draft is rep-invisible (INV-140) — assigning it would leak
      // its title into every target's checklist and the reader would 404.
      if (kb.status === KB_STATUS_DRAFT) {
        return { success: false, error: 'That Reference item is a draft — publish it before assigning it as training.' };
      }
      itemTitle = kb.title;
    }
    const dueDate = String(payload.dueDate || '').trim();
    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { success: false, error: 'Invalid due date.' };
    // Resolve targets: '*' or a validated, deduped list of roster ids.
    let targets = [];
    let allMode = false;
    if (payload.empIds === '*' || (Array.isArray(payload.empIds) && payload.empIds.indexOf('*') >= 0)) {
      allMode = true;
    } else if (Array.isArray(payload.empIds)) {
      const rows = getEmployeeRosterRows_();
      const valid = {};
      for (let i = 1; i < rows.length; i++) {
        // C17-3 sibling (cycle 17) — raw positive truthiness was the third
        // divergent predicate on this column (INV-183): a whitespace-only
        // email made an employee a VALID assignment target here while the
        // dashboard/digest walks (empRosterEmail_) excluded them — an
        // assignment that exists but is invisible in the matrix and never
        // nags. The predicate can only narrow, the correct direction.
        if (empRosterEmail_(rows[i])) valid[String(rows[i][EMP.ID]).trim()] = true;
      }
      const seen = {};
      payload.empIds.forEach(function (id) {
        id = String(id || '').trim();
        if (id && valid[id] && !seen[id]) { seen[id] = true; targets.push(id); }
      });
    }
    if (!allMode && !targets.length) return { success: false, error: 'Pick at least one employee.' };
    if (targets.length > TRAIN_ASSIGN_MAX_EMPS) return { success: false, error: 'Too many employees in one assignment (max ' + TRAIN_ASSIGN_MAX_EMPS + ').' };
    const sheet = getOrCreateTrainSheet_(TRAIN_ASSIGN_TAB, TRAIN_ASSIGN_HEADERS);
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    const writeIds = allMode ? ['*'] : targets;
    writeIds.forEach(function (empId) {
      sheet.appendRow(sheetSafeRow_([Utilities.getUuid(), itemType, itemId, empId, callerEmp.email, ts, dueDate, '']));
    });
    writeAuditLog_(callerEmp, 'TrainingAssign', fmtDate_(now), '', false, 0,
      'itemType=' + itemType + '; itemId=' + itemId + '; targets=' + (allMode ? 'all' : targets.length) + (dueDate ? '; due=' + dueDate : ''),
      callerEmp.email);
    // Follow-up to T10 (cycle 22): a NEW assignment is a new task on each
    // target's Needs-you list — it used to wait out the cache's TTL.
    if (allMode) pendingTasksBustAll_(); else targets.forEach(function (id) { pendingTasksBust_(id); });
    // Cycle-9 M-7: the notification loop fires AFTER the lock releases (in
    // the finally) — an '*' assignment walks the WHOLE roster sending one
    // MailApp email per employee (~0.3–0.5s each), and holding the global
    // ScriptLock through that starves every punch/note write toward the 15s
    // waitLock ceiling (the exact class the kbUploadImage /
    // kbResolveDocImages_ / 6pm-archive decisions forbid). Same pattern
    // applied to every single-send notify site; pinned by the
    // no-mail-inside-the-lock tripwire.
    notifyAfter = function () { notifyTrainingAssigned_(allMode ? null : targets, itemTitle, dueDate); };
    return { success: true, assigned: allMode ? 'all' : targets.length };
  } catch (err) { return { success: false, error: err.message }; }
  finally {
    lock.releaseLock();
    // M-7: best-effort mail fires only after the global lock is released.
    if (notifyAfter) { try { notifyAfter(); } catch (e) { console.warn('post-lock notify failed: ' + e.message); } }
  }
}
/** Manager-gated (INV-02), locked (INV-01) — TRN-1 (cycle 23 Batch 11). Ends
 *  a rep's retry wait on one quiz: appends a QuizResets row (ids + the
 *  manager's address only), after which a fresh set of attempts opens.
 *  Attempts and scores are kept. Audit: QuizAttemptsReset. */
function resetQuizAttempts(empId, quizId) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    empId = String(empId || '').trim();
    quizId = String(quizId || '').trim();
    if (!empId || !quizId) return { success: false, error: 'Missing employee or quiz.' };
    if (!trainReadQuizzes_()[quizId]) return { success: false, error: 'That quiz no longer exists.' };
    const rows = getEmployeeRosterRows_();
    let known = false;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][EMP.ID]).trim() === empId && empRosterEmail_(rows[i])) { known = true; break; }
    }
    if (!known) return { success: false, error: 'That employee is not on the roster.' };
    const now = new Date();
    getOrCreateTrainSheet_(TRAIN_QUIZ_RESET_TAB, TRAIN_QUIZ_RESET_HEADERS).appendRow(sheetSafeRow_([
      fmtDate_(now) + ' ' + fmtTime_(now), quizId, empId, callerEmp.email, now.getTime(),
    ]));
    writeAuditLog_(callerEmp, 'QuizAttemptsReset', fmtDate_(now), '', false, 0,
      'quizId=' + quizId + '; empId=' + empId, callerEmp.email);
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated (INV-02), locked (INV-01). Revokes one assignment row
 *  (sets RevokedAt — never deletes; the history stays legible). Idempotent.
 *  Audit: TrainingRevoke. */
function revokeTrainingAssignment(assignId) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    assignId = String(assignId || '').trim();
    if (!assignId) return { success: false, error: 'Missing assignment id.' };
    const sheet = getOrCreateTrainSheet_(TRAIN_ASSIGN_TAB, TRAIN_ASSIGN_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return { success: false, error: 'Assignment not found.' };
    const ids = sheet.getRange(2, TA.ASSIGN_ID + 1, last - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() !== assignId) continue;
      const rowIdx = i + 2;
      const revokedCell = sheet.getRange(rowIdx, TA.REVOKED_AT + 1);
      const ssTz = getKbSS_().getSpreadsheetTimeZone();
      if (trainCellTs_(revokedCell.getValue(), ssTz)) return { success: true, alreadyRevoked: true };
      const now = new Date();
      revokedCell.setValue(sheetSafe_(fmtDate_(now) + ' ' + fmtTime_(now)));
      writeAuditLog_(callerEmp, 'TrainingRevoke', fmtDate_(now), '', false, 0,
        'assignId=' + assignId, callerEmp.email);
      // T10 (cycle 22): the revoked item leaves the rep's Needs-you list now,
      // not when the 2-minute cache runs out — every rep's, for an everyone ('*') assignment.
      const target = String(sheet.getRange(rowIdx, TA.EMP_ID + 1).getValue() || '').trim();
      if (target === '*') pendingTasksBustAll_(); else pendingTasksBust_(target);
      return { success: true };
    }
    return { success: false, error: 'Assignment not found.' };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Best-effort (INV-14): branded "training assigned" email to each target
 *  employee (null targets = everyone on the roster with an email). Failures
 *  log and never block the assignment. */
function notifyTrainingAssigned_(targetIds, itemTitle, dueDate) {
  try {
    const rows = getEmployeeRosterRows_();
    const wanted = targetIds ? {} : null;
    if (targetIds) targetIds.forEach(function (id) { wanted[id] = true; });
    for (let i = 1; i < rows.length; i++) {
      const email = String(rows[i][EMP.EMAIL] || '').trim();
      const id = String(rows[i][EMP.ID] || '').trim();
      if (!email) continue;
      if (wanted && !wanted[id]) continue;
      if (!notifyEmailWanted_(email, 'trainingAssigned')) continue;   // 26post N
      try {
        const name = String(rows[i][EMP.NAME] || '').trim();
        const body = 'Hi ' + name + ',\n\nNew training has been assigned to you: ' + itemTitle +
          (dueDate ? '\nDue: ' + dueDate : '') +
          '\n\nOpen the web app → Training & Employee Docs → My Training to review and mark it complete.';
        const htmlBody = buildBrandedEmailHtml_('New training assigned',
          '<p style="margin:0 0 12px;">Hi ' + esc_(name) + ',</p>' +
          brandedKvRows_([['Training item', itemTitle]].concat(dueDate ? [['Due', dueDate]] : [])) +
          '', { subLabel: 'Training', ctaUrl: safeWebAppUrl_('trainingHome'), ctaLabel: 'Open My Training' });
        appSendMail_({ to: email, subject: '📚 New training assigned: ' + itemTitle, body: body, htmlBody: htmlBody });
      } catch (e) { console.warn('notifyTrainingAssigned_ to one recipient failed: ' + e.message); }
    }
  } catch (e) { console.warn('notifyTrainingAssigned_ failed: ' + e.message); }
}
// ── HB3.1 — the quiz engine both apps share ─────────────────────────────────
// PURE, and nothing here reads CONFIG, a sheet or the clock, so the handbook
// app's sync can copy it verbatim (scripts/handbook-sync.mjs). Team Tools'
// trainValidateQuizDef_ / trainGradeQuiz_ / trainStripQuizForRep_ below are
// this engine with Team Tools' stored shape — byte-identical results for its
// single-answer quizzes. The retry limit, trainQuizLockout_, was already pure
// and keyed by nothing: an attempt list is a list, whoever it belongs to.

/** PURE — one question, validated and normalized: { question } or { error }.
 *  type 'single' (the default; `correct` an option index), 'multi' (`correct`
 *  the list of right indices — every one must be chosen, and nothing else) or
 *  'truefalse' (options True, False). `explain` is what a wrong answer is
 *  shown; `section` / `anchor` the handbook section it tests. opts.types limits
 *  the types; opts.sectionIds (an id → 1 map), when given, requires every
 *  question to name one of them. */
function quizQuestion_(q, i, opts) {
  q = q || {};
  opts = opts || {};
  const n = 'Question ' + (i + 1);
  const type = q.type == null || q.type === '' ? 'single' : String(q.type);
  if ((opts.types || ['single']).indexOf(type) < 0) return { error: n + ': "' + type.substring(0, 20) + '" is not a question type here.' };
  const text = String(q.q || '').trim();
  if (!text || text.length > QUIZ_TEXT_MAX) return { error: n + ': text is required (max ' + QUIZ_TEXT_MAX + ' chars).' };
  let options;
  if (type === 'truefalse') {
    options = QUIZ_TF_OPTIONS.slice();
    if (q.options != null && (!Array.isArray(q.options) || q.options.map(function (o) { return String(o).trim(); }).join('\n') !== options.join('\n'))) {
      return { error: n + ': a true/false question\'s options are True and False.' };
    }
  } else {
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > TRAIN_QUIZ_MAX_OPTIONS) {
      return { error: n + ': needs 2–' + TRAIN_QUIZ_MAX_OPTIONS + ' options.' };
    }
    options = [];
    for (let j = 0; j < q.options.length; j++) {
      const opt = String(q.options[j] || '').trim();
      if (!opt || opt.length > QUIZ_OPTION_MAX) return { error: n + ', option ' + (j + 1) + ': text is required (max ' + QUIZ_OPTION_MAX + ' chars).' };
      options.push(opt);
    }
  }
  let correct;
  if (type === 'multi') {
    const list = Array.isArray(q.correct) ? q.correct.map(function (c) { return Math.round(Number(c)); }) : [];
    const seen = {};
    const ok = list.length >= 1 && list.every(function (c) { if (!(c >= 0 && c < options.length) || seen[c]) return false; seen[c] = 1; return true; });
    if (!ok) return { error: n + ': pick the correct options (each once).' };
    correct = list.slice().sort(function (a, b) { return a - b; });
  } else {
    correct = Math.round(Number(q.correct));
    if (!(correct >= 0 && correct < options.length)) return { error: n + ': pick the correct option.' };
  }
  const explain = String(q.explain == null ? '' : q.explain).trim();
  if (explain.length > QUIZ_EXPLAIN_MAX) return { error: n + ': the explanation is longer than ' + QUIZ_EXPLAIN_MAX + ' characters.' };
  const section = String(q.section == null ? '' : q.section).trim();
  const anchor = String(q.anchor == null ? '' : q.anchor).trim();
  if (opts.sectionIds && !opts.sectionIds[section]) return { error: n + ': it must name the handbook section it tests' + (section ? ' (' + section.substring(0, 30) + ' is not one).' : '.') };
  return { question: { type: type, q: text, options: options, correct: correct, explain: explain, section: section, anchor: anchor } };
}
/** PURE — a quiz: title, pass mark and questions. Returns { ok, quiz } or
 *  { ok:false, error } (the first problem). Whitelist-built: only known fields
 *  survive; a caller adds its own (Team Tools' kbItemId, the bank's id). */
function quizValidate_(def, opts) {
  def = def || {};
  const title = String(def.title || '').trim();
  if (!title || title.length > QUIZ_TITLE_MAX) return { ok: false, error: 'Quiz title is required (max ' + QUIZ_TITLE_MAX + ' chars).' };
  const passPct = Math.round(Number(def.passPct));
  if (!(passPct >= 0 && passPct <= 100)) return { ok: false, error: 'Pass threshold must be 0–100.' };
  if (!Array.isArray(def.questions) || def.questions.length < 1 || def.questions.length > TRAIN_QUIZ_MAX_QUESTIONS) {
    return { ok: false, error: 'A quiz needs 1–' + TRAIN_QUIZ_MAX_QUESTIONS + ' questions.' };
  }
  const questions = [];
  for (let i = 0; i < def.questions.length; i++) {
    const r = quizQuestion_(def.questions[i], i, opts);
    if (r.error) return { ok: false, error: r.error };
    questions.push(r.question);
  }
  return { ok: true, quiz: { title: title, passPct: passPct, questions: questions } };
}
/** PURE — is one answer right? A multi-select answer is right only when it
 *  chooses exactly the right options. */
function quizAnswerRight_(question, answer) {
  if (question.type === 'multi') {
    const want = (question.correct || []).slice().sort(function (a, b) { return a - b; });
    if (!Array.isArray(answer)) return false;
    const got = [];
    for (let i = 0; i < answer.length; i++) {
      const a = Math.round(Number(answer[i]));
      if (got.indexOf(a) < 0) got.push(a);
    }
    got.sort(function (a, b) { return a - b; });
    return got.length === want.length && got.every(function (a, i) { return a === want[i]; });
  }
  return Math.round(Number(answer)) === question.correct;
}
/** PURE — grades answers (missing/invalid = wrong) against the full question
 *  defs: { right, total, perQuestion, scorePct }. NEVER returns the key. */
function quizGrade_(questions, answers) {
  const perQuestion = [];
  let right = 0;
  for (let i = 0; i < questions.length; i++) {
    const has = answers && answers.length > i && answers[i] != null;
    const ok = has && quizAnswerRight_(questions[i], answers[i]);
    perQuestion.push(ok);
    if (ok) right++;
  }
  const total = questions.length || 1;
  return { right: right, total: questions.length, perQuestion: perQuestion, scorePct: Math.round(100 * right / total) };
}
/** PURE — a question as the person taking the quiz receives it: the text and
 *  the options (and the type, unless it is plain single-answer). WHITELIST-
 *  built, so the key, the explanation and the section cannot leak through a
 *  missed field. */
function quizStripQuestion_(q) {
  const out = { q: q.q, options: (q.options || []).slice() };
  if (q.type && q.type !== 'single') out.type = q.type;
  return out;
}
/** PURE — what each WRONG answer is shown after a submit: its explanation and
 *  the section to go back to. Never which option was right. */
function quizReview_(questions, perQuestion) {
  const out = [];
  (questions || []).forEach(function (q, i) {
    if (perQuestion && perQuestion[i]) return;
    out.push({ i: i, explain: String(q.explain || ''), section: String(q.section || ''), anchor: String(q.anchor || '') });
  });
  return out;
}

/** Pure — Team Tools' quiz definition: the engine's single-answer quiz, in
 *  the shape the Quizzes tab stores ({q, options, correct} per question). */
function trainValidateQuizDef_(def) {
  def = def || {};
  const v = quizValidate_(def, { types: ['single'] });
  if (!v.ok) return v;
  return { ok: true, quiz: { title: v.quiz.title, kbItemId: String(def.kbItemId || '').trim(), passPct: v.quiz.passPct,
    questions: v.quiz.questions.map(function (q) { return { q: q.q, options: q.options, correct: q.correct }; }) } };
}
/** Pure — grades answers (option indices; missing/invalid = wrong) against
 *  the full question defs. Returns { scorePct, passed-less data }: right,
 *  total, perQuestion booleans. NEVER returns the correct indices. */
function trainGradeQuiz_(questions, answers) {
  return quizGrade_(questions, answers);
}
/** Pure — the rep-facing shape. WHITELIST-constructed (never a delete-key
 *  copy), so `correct` cannot leak through a missed field (the privacy
 *  boundary — pinned by a Node test + a getQuiz source tripwire). */
/** F59 (Cycle 28) — a quiz's VERSION: a digest of what grading reads (its
 *  questions, keys included, and its pass mark). Shared by both apps. */
function quizVersion_(questions, passPct) {
  const text = JSON.stringify({ q: questions || [], p: Number(passPct) || 0 });
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, text).map(function (b) {
    return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0');
  }).join('').slice(0, 16);
}
/** PURE (Node-pinned) — F59: '' when a sitting may be graded, else the
 *  refusal. `sat` is the version the page was sent; an EMPTY one is a page
 *  opened before versions existed, graded as it always was. */
function quizVersionRefusal_(sat, now) {
  const v = String(sat == null ? '' : sat).trim();
  return !v || v === String(now || '') ? '' : QUIZ_CHANGED_REFUSAL;
}
function trainStripQuizForRep_(quizId, quiz) {
  return {
    quizId: quizId, title: quiz.title, passPct: quiz.passPct, version: quiz.version || '',
    kbItemId: quiz.kbItemId || '',
    questions: (quiz.questions || []).map(quizStripQuestion_),
  };
}
/** All quiz rows as { quizId: {title, kbItemId, passPct, questions[], questionCount} }.
 *  Corrupt QuestionsJson → quiz skipped (callNoteRowToObject_ discipline). */
function trainReadQuizzes_() {
  const sheet = getOrCreateTrainSheet_(TRAIN_QUIZ_TAB, TRAIN_QUIZ_HEADERS);
  const last = sheet.getLastRow();
  const map = {};
  if (last < 2) return map;
  const rows = sheet.getRange(2, 1, last - 1, TRAIN_QUIZ_HEADERS.length).getValues();
  for (let i = 0; i < rows.length; i++) {
    const id = String(rows[i][TQ.QUIZ_ID] || '').trim();
    if (!id) continue;
    let questions = null;
    try { questions = JSON.parse(String(rows[i][TQ.QUESTIONS_JSON] || '')); } catch (_) {}
    if (!Array.isArray(questions) || !questions.length) continue;
    map[id] = {
      title: String(rows[i][TQ.TITLE] || '(untitled quiz)'),
      kbItemId: String(rows[i][TQ.KB_ITEM_ID] || '').trim(),
      passPct: Math.round(Number(rows[i][TQ.PASS_PCT])) || 0,
      questions: questions,
      questionCount: questions.length,
      version: quizVersion_(questions, Math.round(Number(rows[i][TQ.PASS_PCT])) || 0),   // F59
      rowIdx: i + 2,
    };
  }
  return map;
}
/** Attempts for one rep (or all when empIdFilter is null), coercion-guarded. */
function trainReadAttempts_(empIdFilter) {
  const sheet = getOrCreateTrainSheet_(TRAIN_ATTEMPT_TAB, TRAIN_ATTEMPT_HEADERS);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const ssTz = getKbSS_().getSpreadsheetTimeZone();
  const count = Math.min(last - 1, TRAIN_ATTEMPT_MAX_SCAN);   // L-21 — unlimited retries grow this tab fastest
  const rows = sheet.getRange(last - count + 1, 1, count, TRAIN_ATTEMPT_HEADERS.length).getValues();
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const empId = String(rows[i][TQA.EMP_ID] || '').trim();
    if (!empId) continue;
    if (empIdFilter && empId !== empIdFilter) continue;
    out.push({
      quizId: String(rows[i][TQA.QUIZ_ID] || '').trim(),
      empId: empId,
      submittedAt: trainCellTs_(rows[i][TQA.SUBMITTED_AT], ssTz),
      scorePct: Math.round(Number(rows[i][TQA.SCORE_PCT])) || 0,
      passed: String(rows[i][TQA.PASSED]).toLowerCase() === 'true',
    });
  }
  return out;
}
/** Attempts since the current assignment round (the §3a reset semantics —
 *  a re-assign starts the attempt count over too). */
function trainAttemptStats_(attempts, quizId, assignedAt) {
  let count = 0, lastScore = null;
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    if (a.quizId !== quizId || a.submittedAt <= assignedAt) continue;
    count++;
    if (lastScore === null || a.submittedAt >= lastScore.at) lastScore = { at: a.submittedAt, scorePct: a.scorePct };
  }
  return { count: count, lastScorePct: lastScore ? lastScore.scorePct : null };
}
/** PURE (TRN-1, cycle 23 Batch 11; Node-pinned) — the retry limit over one
 *  rep's attempts at one quiz in the current round (`list` = [{ms, passed}],
 *  any order). A failed attempt uses one of `max`; a pass starts the count
 *  over; once `max` are used the rep waits `waitMs` from the LAST of them,
 *  after which a fresh set of `max` opens. Returns
 *  { locked, retryAtMs, attemptsLeft } — retryAtMs is set only while locked. */
function trainQuizLockout_(list, nowMs, max, waitMs) {
  const xs = (list || []).filter(function (a) { return a && isFinite(a.ms); })
    .slice().sort(function (a, b) { return a.ms - b.ms; });
  let used = 0, lastMs = 0;
  xs.forEach(function (a) {
    if (used >= max && a.ms - lastMs >= waitMs) used = 0;   // the wait elapsed: a new set
    lastMs = a.ms;
    if (a.passed) { used = 0; return; }
    used++;
  });
  if (used >= max && nowMs - lastMs < waitMs) return { locked: true, retryAtMs: lastMs + waitMs, attemptsLeft: 0 };
  return { locked: false, retryAtMs: null, attemptsLeft: used >= max ? max : max - used };
}
/** PURE (TRN-1) — the attempts the limit counts: this quiz, after the current
 *  assignment round began (the §3a rule trainAttemptStats_ already uses), and
 *  after the latest manager reset. Stamps are CONFIG.TIMEZONE wall clock,
 *  parsed by coachParseTs_ (g149 — never read as UTC on the server). */
function trainQuizAttemptList_(attempts, quizId, assignedAt, resetMs) {
  const out = [];
  (attempts || []).forEach(function (a) {
    if (a.quizId !== quizId || !(a.submittedAt > assignedAt)) return;
    const ms = coachParseTs_(a.submittedAt);
    if (!isFinite(ms) || (resetMs && ms <= resetMs)) return;
    out.push({ ms: ms, passed: !!a.passed });
  });
  return out;
}
/** The latest manager reset per 'empId|quizId' (epoch ms). A failed read
 *  THROWS — "no resets" is a reading the limit acts on (g53). */
function trainReadQuizResets_(empIdFilter) {
  const sheet = getOrCreateTrainSheet_(TRAIN_QUIZ_RESET_TAB, TRAIN_QUIZ_RESET_HEADERS);
  const last = sheet.getLastRow();
  const map = {};
  if (last < 2) return map;
  const rows = sheet.getRange(2, 1, last - 1, TRAIN_QUIZ_RESET_HEADERS.length).getValues();
  rows.forEach(function (r) {
    const empId = String(r[TQR.EMP_ID] || '').trim();
    if (!empId || (empIdFilter && empId !== empIdFilter)) return;
    const ms = Number(r[TQR.AT_MS]);
    if (!isFinite(ms) || ms <= 0) return;
    const k = empId + '|' + String(r[TQR.QUIZ_ID] || '').trim();
    if (!map[k] || ms > map[k]) map[k] = ms;
  });
  return map;
}
/** The lock state the rep (or a manager) is shown, with the retry time
 *  formatted in `tz`. */
function trainQuizLockState_(attempts, quizId, empId, assignedAt, resets, nowMs, tz) {
  const list = trainQuizAttemptList_(attempts, quizId, assignedAt, (resets || {})[empId + '|' + quizId] || 0);
  const lk = trainQuizLockout_(list, nowMs, TRAIN_QUIZ_MAX_ATTEMPTS, TRAIN_QUIZ_LOCK_HOURS * 3600000);
  lk.maxAttempts = TRAIN_QUIZ_MAX_ATTEMPTS;
  lk.retryLabel = lk.locked ? Utilities.formatDate(new Date(lk.retryAtMs), tz || CONFIG.TIMEZONE, 'EEE MMM d, h:mm a') : '';
  return lk;
}
/** Rep-callable — the quiz WITHOUT its answer key (trainStripQuizForRep_ is
 *  the only shape that leaves the server; the caller must hold a live
 *  assignment, same scoping rule as markTrainingComplete). */
function getQuiz(quizId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    quizId = String(quizId || '').trim();
    const quiz = trainReadQuizzes_()[quizId];
    if (!quiz) return { error: 'Quiz not found.' };
    const eff = trainEffectiveForEmp_(trainReadAssignments_(), emp.id);
    if (!eff['quiz:' + quizId] && !emp.isManager) return { error: 'That quiz is not assigned to you.' };
    const out = trainStripQuizForRep_(quizId, quiz);
    // TRN-1: the rep sees the retry limit before answering, not only after.
    if (eff['quiz:' + quizId]) {
      out.lockout = trainQuizLockState_(trainReadAttempts_(emp.id), quizId, emp.id, eff['quiz:' + quizId].assignedAt,
        trainReadQuizResets_(emp.id), Date.now(), empTz_(emp));
    }
    return out;
  } catch (err) { return { error: err.message }; }
}
/** Rep-callable, locked (INV-01). Grades server-side, appends the attempt,
 *  and on a pass appends the TrainingCompletions row (via='quiz'). Returns
 *  score + per-question right/wrong ONLY — never the correct options
 *  (spec §9.4). Retries are capped (TRN-1: TRAIN_QUIZ_MAX_ATTEMPTS failed
 *  attempts, then a TRAIN_QUIZ_LOCK_HOURS wait or a manager reset); the
 *  attempt #, attempts left and any wait ride back for display. */
function submitQuizAttempt(quizId, answers, version) {
  // ── A10 (cycle 13): auth, assignment check and GRADING run BEFORE the lock ──
  // This is the F12 shape the project already ruled against: every one of these
  // reads sat inside the ONE project-wide ScriptLock that every punch write
  // contends for, on a 15s waitLock ceiling. None of them is transactional —
  // they only decide whether to accept the submission and what score it gets.
  // Hoisting them means an unauthorized / unknown-quiz / unassigned request
  // never takes the lock at all, and two of the four store reads leave it.
  // What DELIBERATELY stays inside (below): the attempt append, the completions
  // dedup (a read-check-write that guards against a double completion row), and
  // the post-append attempt count, which must observe the row just written.
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  quizId = String(quizId || '').trim();
  let quiz, a, resets;
  try {
    quiz = trainReadQuizzes_()[quizId];
    if (!quiz) return { success: false, error: 'Quiz not found.' };
    // F59 (Cycle 28): graded only against the questions the page was sent —
    // asked before the lock, and a refusal is no attempt (nothing appended).
    const changed = quizVersionRefusal_(version, quiz.version);
    if (changed) return { success: false, changed: true, error: changed };
    a = trainEffectiveForEmp_(trainReadAssignments_(), emp.id)['quiz:' + quizId];
    if (!a) return { success: false, error: 'That quiz is not assigned to you.' };
    resets = trainReadQuizResets_(emp.id);   // TRN-1 (a failed read refuses the attempt, never reads as "no reset")
  } catch (err) { return { success: false, error: err.message }; }
  if (!Array.isArray(answers)) answers = [];
  const graded = trainGradeQuiz_(quiz.questions, answers);   // pure
  const passed = graded.scorePct >= quiz.passPct;

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    // TRN-1: the retry limit is checked INSIDE the lock, over the same read the
    // attempt count uses — two quick submits cannot both slip under it.
    const prior = trainReadAttempts_(emp.id);
    const tz = empTz_(emp);
    const before = trainQuizLockState_(prior, quizId, emp.id, a.assignedAt, resets, now.getTime(), tz);
    if (before.locked) {
      return { success: false, locked: true, retryAtMs: before.retryAtMs, retryLabel: before.retryLabel,
        error: 'You have used all ' + TRAIN_QUIZ_MAX_ATTEMPTS + ' attempts. You can try again after ' + before.retryLabel +
          ', or ask your manager to reset your attempts. This attempt was not recorded.' };
    }
    const attemptId = Utilities.getUuid();
    getOrCreateTrainSheet_(TRAIN_ATTEMPT_TAB, TRAIN_ATTEMPT_HEADERS).appendRow(sheetSafeRow_([
      attemptId, quizId, emp.id, ts, graded.scorePct, passed ? 'TRUE' : 'FALSE',
      JSON.stringify(graded.perQuestion),
    ]));
    // The row just written joins the read in memory (it was a second read).
    const withThis = prior.concat([{ quizId: quizId, empId: emp.id, submittedAt: ts, scorePct: graded.scorePct, passed: passed }]);
    const stats = trainAttemptStats_(withThis, quizId, a.assignedAt);
    const after = trainQuizLockState_(withThis, quizId, emp.id, a.assignedAt, resets, now.getTime(), tz);
    // Completion: only on a pass, and only once per assignment round.
    let alreadyComplete = false;
    if (passed) {
      const completions = trainReadCompletions_(emp.id);
      for (let i = 0; i < completions.length; i++) {
        const c = completions[i];
        if (c.itemType === 'quiz' && c.itemId === quizId && c.completedAt > a.assignedAt) { alreadyComplete = true; break; }
      }
      if (!alreadyComplete) {
        getOrCreateTrainSheet_(TRAIN_COMPLETE_TAB, TRAIN_COMPLETE_HEADERS)
          .appendRow(sheetSafeRow_([emp.id, 'quiz', quizId, ts, 'quiz', attemptId]));
      }
    }
    writeAuditLog_(emp, 'QuizAttempt', fmtDate_(now), '', false, 0,
      'quizId=' + quizId + '; score=' + graded.scorePct + '; passed=' + passed + '; attempt=' + stats.count);
    if (passed) pendingTasksBust_(emp.id);                       // F4
    return {
      success: true, scorePct: graded.scorePct, passed: passed,
      right: graded.right, total: graded.total,
      // TRN-1 (cycle 23 Batch 11, operator 2026-10-05): the marks ride every
      // attempt — which questions were wrong, NEVER the right option. S10 had
      // withheld them on a fail because unlimited retries made right/wrong an
      // answer key by elimination; the retry limit (TRAIN_QUIZ_MAX_ATTEMPTS,
      // then a TRAIN_QUIZ_LOCK_HOURS wait) is what closes that now.
      perQuestion: graded.perQuestion, attempt: stats.count, passPct: quiz.passPct,
      attemptsLeft: after.attemptsLeft, maxAttempts: TRAIN_QUIZ_MAX_ATTEMPTS,
      locked: after.locked, retryAtMs: after.retryAtMs, retryLabel: after.retryLabel,
    };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated — full quiz defs INCLUDING answer keys (managers author
 *  them); feeds the editor + the assignment form's quiz picker. */
function getQuizzes() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const map = trainReadQuizzes_();
    const quizzes = Object.keys(map).map(function (id) {
      const q = map[id];
      return { quizId: id, title: q.title, kbItemId: q.kbItemId, passPct: q.passPct, questionCount: q.questionCount, questions: q.questions };
    }).sort(function (a, b) { return a.title.localeCompare(b.title); });
    return { quizzes: quizzes };
  } catch (err) { return { error: err.message }; }
}
/** Manager-gated (INV-02), locked (INV-01). Create-or-update by quizId.
 *  Validates via the pure trainValidateQuizDef_; bounds the stored JSON
 *  (INV-96 spirit). Audit: QuizSave (id + question count — never text). */
function saveQuiz(def) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const v = trainValidateQuizDef_(def);
    if (!v.ok) return { success: false, error: v.error };
    if (v.quiz.kbItemId) {
      const linkedKb = trainKbTitles_()[v.quiz.kbItemId];
      if (!linkedKb) return { success: false, error: 'The linked Reference item no longer exists.' };
      // Turn A (L-9 sibling): a DRAFT is rep-invisible (INV-140) — the quiz's
      // "Review the material first" link would 404 for every rep.
      if (linkedKb.status === KB_STATUS_DRAFT) {
        return { success: false, error: 'The linked Reference item is a draft — publish it before linking it to a quiz.' };
      }
    }
    const qJson = JSON.stringify(v.quiz.questions);
    if (qJson.length > TRAIN_QUIZ_JSON_MAX) return { success: false, error: 'Quiz is too large — split it into two quizzes.' };
    const sheet = getOrCreateTrainSheet_(TRAIN_QUIZ_TAB, TRAIN_QUIZ_HEADERS);
    const quizId = String((def && def.quizId) || '').trim() || Utilities.getUuid();
    const now = new Date();
    const ts = fmtDate_(now) + ' ' + fmtTime_(now);
    const rowVals = [quizId, v.quiz.title, v.quiz.kbItemId, v.quiz.passPct, qJson, callerEmp.email, ts];
    const existing = trainReadQuizzes_()[quizId];
    // F44 (cycle 26): the title is an '@' cell (TRAIN_QUIZ_TEXT_IDX) — a quiz
    // named "3/4" read back as a date.
    if (existing) {
      TRAIN_QUIZ_TEXT_IDX.forEach(function (i) { sheet.getRange(existing.rowIdx, i + 1).setNumberFormat('@'); });
      sheet.getRange(existing.rowIdx, 1, 1, TRAIN_QUIZ_HEADERS.length).setValues(sheetTextRows_([rowVals], TRAIN_QUIZ_TEXT_IDX));
    } else appendRowsTextSafe_(sheet, [rowVals], TRAIN_QUIZ_TEXT_IDX);
    writeAuditLog_(callerEmp, 'QuizSave', fmtDate_(now), '', false, 0,
      'quizId=' + quizId + '; questions=' + v.quiz.questions.length + '; passPct=' + v.quiz.passPct, callerEmp.email);
    return { success: true, quizId: quizId };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Manager-gated (INV-02), locked (INV-01). Deletes the quiz ROW (attempts
 *  + completions stay — append-only history); live assignments referencing
 *  it drop off checklists/dashboards via the title join, same as a deleted
 *  KB item. Audit: QuizDelete. */
function deleteQuiz(quizId) {
  const callerEmp = getEmployeeInfo_();
  if (!callerEmp || !callerEmp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    quizId = String(quizId || '').trim();
    const existing = trainReadQuizzes_()[quizId];
    if (!existing) return { success: false, error: 'Quiz not found.' };
    getOrCreateTrainSheet_(TRAIN_QUIZ_TAB, TRAIN_QUIZ_HEADERS).deleteRow(existing.rowIdx);
    const now = new Date();
    writeAuditLog_(callerEmp, 'QuizDelete', fmtDate_(now), '', false, 0, 'quizId=' + quizId, callerEmp.email);
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}

// ── T4: Quiz analytics (manager-gated, read-only aggregate) ────────────────
// docs/training-employee-docs-spec.md §5 ("quiz score summaries"). A bounded
// full read of the small Quizzes + QuizAttempts tabs, aggregated per quiz.
// Returns ONLY counts/averages — no answer keys, no per-question booleans, no
// rep-identifying detail beyond distinct counts (INV-121 stays intact: the
// answer key never leaves the server, and this surface adds nothing per-rep).
/** Pure — per-quiz aggregate over all attempt rows. Pinned by a Node test.
 *  `quizzesMap` is trainReadQuizzes_()'s shape ({id:{title,passPct,...}});
 *  `attempts` is trainReadAttempts_(null)'s shape ([{quizId,empId,scorePct,
 *  passed}]). Quizzes with zero attempts still appear (passRate/avgScore
 *  null) so the manager sees an assigned-but-untaken quiz. */
function trainQuizAnalytics_(quizzesMap, attempts) {
  const acc = {};
  Object.keys(quizzesMap || {}).forEach(function (id) {
    acc[id] = {
      quizId: id, title: quizzesMap[id].title, passPct: quizzesMap[id].passPct,
      attemptCount: 0, scoreSum: 0,
      attemptedReps: {}, passedReps: {},
    };
  });
  (attempts || []).forEach(function (a) {
    const e = acc[a.quizId];
    if (!e) return;                       // attempt for a since-deleted quiz — drop
    e.attemptCount++;
    e.scoreSum += (Number(a.scorePct) || 0);
    if (a.empId) {
      e.attemptedReps[a.empId] = true;
      if (a.passed) e.passedReps[a.empId] = true;
    }
  });
  return Object.keys(acc).map(function (id) {
    const e = acc[id];
    const repsAttempted = Object.keys(e.attemptedReps).length;
    const repsPassed = Object.keys(e.passedReps).length;
    return {
      quizId: e.quizId, title: e.title, passPct: e.passPct,
      attemptCount: e.attemptCount,
      repsAttempted: repsAttempted,
      repsPassed: repsPassed,
      passRate: repsAttempted ? Math.round(100 * repsPassed / repsAttempted) : null,
      avgScore: e.attemptCount ? Math.round(e.scoreSum / e.attemptCount) : null,
      avgAttemptsPerRep: repsAttempted ? Math.round(10 * e.attemptCount / repsAttempted) / 10 : null,
    };
  }).sort(function (a, b) { return a.title.localeCompare(b.title); });
}
/** Manager-gated (INV-02), read-only. Quiz score summaries for the Team
 *  Training analytics panel. Aggregate-only — no answer keys, no per-rep
 *  rows (INV-121). */
function getQuizAnalytics() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    return { quizzes: trainQuizAnalytics_(trainReadQuizzes_(), trainReadAttempts_(null)) };
  } catch (err) { return { error: err.message }; }
}
/** Pure (Node-pinned) — resolve a Google Forms reference to its file id.
 *  Returns { id } on success, { error:'published-link' } for a /forms/d/e/
 *  published URL (that id is the response endpoint, NOT openable by
 *  FormApp.openById), or { id:'' } when nothing parses. */
function trainParseFormId_(ref) {
  const s = String(ref || '').trim();
  if (!s) return { id: '' };
  if (/\/forms\/d\/e\//.test(s)) return { error: 'published-link' };
  let m = s.match(/\/forms\/d\/([a-zA-Z0-9_-]+)/);
  if (m) return { id: m[1] };
  // A bare id pasted on its own (no slashes, Drive-id shaped).
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return { id: s };
  return { id: '' };
}
function importQuizFromForm(formRef) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const parsed = trainParseFormId_(formRef);
    if (parsed.error === 'published-link') {
      return { error: 'That is a published form link. Open the form in EDIT mode and copy the URL from the address bar — it contains /forms/d/<id>/edit.' };
    }
    if (!parsed.id) return { error: 'Could not read a Google Form ID from that — paste the form’s edit URL.' };
    let form;
    try { form = FormApp.openById(parsed.id); }
    catch (e) {
      return { error: 'Could not open that form — the deploying account needs at least view access to it. (' + e.message + ')' };
    }
    const warnings = [];
    const questions = [];
    const items = form.getItems();
    for (let i = 0; i < items.length; i++) {
      if (questions.length >= TRAIN_QUIZ_MAX_QUESTIONS) {
        warnings.push('Only the first ' + TRAIN_QUIZ_MAX_QUESTIONS + ' questions were imported.');
        break;
      }
      const type = String(items[i].getType());
      let mc = null;
      if (type === 'MULTIPLE_CHOICE') mc = items[i].asMultipleChoiceItem();
      else if (type === 'CHECKBOX') mc = items[i].asCheckboxItem();
      else continue;   // TEXT / PARAGRAPH / SCALE / GRID / layout items — skip silently
      let title = String(mc.getTitle() || '').trim();
      if (title.length > 500) { title = title.substring(0, 500); }
      const choices = mc.getChoices();
      const options = [];
      let correctIdx = -1, correctCount = 0;
      let cutOffCorrect = 0;   // TRN-2: the 1-based option the form marked correct, when the cap cut it off
      for (let j = 0; j < choices.length; j++) {
        let v = String(choices[j].getValue() || '').trim();
        if (v.length > 200) v = v.substring(0, 200);
        options.push(v);
        let isC = false;
        try { isC = choices[j].isCorrectAnswer(); } catch (_) {}
        if (isC) { correctCount++; if (correctIdx < 0) correctIdx = j; }
      }
      if (options.length < 2) { warnings.push('Skipped "' + title + '" — fewer than 2 options.'); continue; }
      if (options.length > TRAIN_QUIZ_MAX_OPTIONS) {
        warnings.push('"' + title + '" had ' + options.length + ' options; kept the first ' + TRAIN_QUIZ_MAX_OPTIONS + '.');
        options.length = TRAIN_QUIZ_MAX_OPTIONS;
        if (correctIdx >= TRAIN_QUIZ_MAX_OPTIONS) { cutOffCorrect = correctIdx + 1; correctIdx = -1; }
      }
      if (type === 'CHECKBOX' && correctCount > 1) {
        warnings.push('"' + title + '" allows multiple correct answers; this tool grades ONE answer — set the right one after import.');
      }
      if (correctIdx < 0) {
        // TRN-2 (cycle 23): a correct answer the option cap CUT OFF is not "no
        // correct answer marked" — that said the form was wrong when it was
        // the import, and sent the manager looking in the wrong place.
        warnings.push(cutOffCorrect
          ? '"' + title + '": its marked correct answer (option ' + cutOffCorrect + ') was past the first ' + TRAIN_QUIZ_MAX_OPTIONS +
            ' options kept, so it was not imported — option 1 is a placeholder; edit the options and set the right answer before saving.'
          : '"' + title + '" had no correct answer marked — defaulted to the first option; set it after import.');
        correctIdx = 0;
      }
      questions.push({ q: title || ('Question ' + (questions.length + 1)), options: options, correct: correctIdx });
    }
    if (!questions.length) {
      return { error: 'No multiple-choice questions found. Only multiple-choice and single-answer checkbox questions can be imported (text, scale, and grid items are skipped).' };
    }
    let title = String(form.getTitle() || '').trim();
    if (title.length > 120) title = title.substring(0, 120);
    return { success: true, title: title, passPct: 80, questions: questions, warnings: warnings };
  } catch (err) { return { error: err.message }; }
}

// ═══════════════════════════════════════════════════════════════════════════
// QA MODULE — Phase 1 (operator 2026-08-27): call-recording review queue.
// Ingestion model (operator decision): the operator DROPS recordings into ONE
// Drive folder (Script Property QA_RECORDINGS_FOLDER_ID); a manual Sync
// indexes new audio files into a DEDICATED QA spreadsheet (QA_SS_ID — NO
// fallback store, the HR_DOCS_SS_ID posture: recordings + review comments
// plausibly reference agents AND patients, so they never co-locate with the
// ADP/KB stores). Access (operator decision): QA reps + managers ONLY —
// agents do NOT see their reviews in v1. The gate is canSeeQa_ (isManager OR
// QA_MEMBERS — the canSeeSpanishInbox_ pattern, INV-31 family) and every
// endpoint checks it BEFORE any store/Drive access.
// Playback: audio bytes are served in base64 chunks through qaGetAudioChunk
// (the kbGetImageData Drive boundary — the file must live IN the QA folder
// before any bytes leave, because the app runs as the deployer) and the
// client assembles them into a Blob URL. Timestamped comments live in a
// QaComments tab (the KbComments shape + an AtSec anchor).
// Shared-AuditLog rows are id/count-only — recording FILE NAMES can carry a
// patient or agent name, so they stay in the QA store (the INV-32 rule).
// ═══════════════════════════════════════════════════════════════════════════
