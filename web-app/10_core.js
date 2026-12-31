// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 10_core.js
//  Shared infrastructure: the web-app entry point, instance markers, admin
//  config, diagnostics, automation health, the trigger dispatchers, email
//  chrome, the Script-Property budget, tz/date normalization and the audit log.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

// ── WEB APP ENTRY ───────────────────────────────────────────────────────────
// Security model: appsscript.json sets access: "ANYONE_ANONYMOUS" so external
// form recipients can reach the ?form=<token> route. The internal app route
// gates on the org-domain check (isOrgEmail_ — CONFIG.ORG_EMAIL_DOMAINS) via Session.getActiveUser().getEmail() —
// with executeAs: "USER_DEPLOYING", this returns the visitor's email when
// they're in the same Workspace domain as the deployer, or empty string for
// external users. EVERY function without a trailing underscore, in EVERY .js
// file clasp pushes (the whole of web-app/, not only filePushOrder — Tests.js
// and DevTools.js ship too), is a google.script.run endpoint, and each must
// gate its caller: an app endpoint through getEmployeeInfo_() (null for
// non-employees) or a manager/admin/QA check, a trigger handler through
// assertManagerCaller_, and the test suite through _assertSuiteCaller_ (the
// script owner only — cycle 22 S1: until then any signed-in user could run it).
// The only endpoints with no identity gate are getFormByToken and
// submitFormByToken, which validate via token. The PUBLIC-GATE pin in
// test/client/run.js enumerates every pushed file to hold this.
/** PURE (CORE-05, cycle 23; Node-pinned) — is this address on one of the
 *  org's own domains? Exact domain match, case-insensitive: a look-alike such
 *  as "x@notumsupply.com" or "x@umsupply.com.evil.test" is not the org. */
function isOrgEmail_(email) {
  const m = /@([^@\s]+)$/.exec(String(email || '').trim().toLowerCase());
  if (!m) return false;
  return (CONFIG.ORG_EMAIL_DOMAINS || []).some(function (d) { return m[1] === String(d).toLowerCase(); });
}
function doGet(e) {
  // ── Public form route ──────────────────────────────────────────────
  // External recipients reach ?form=<token> to fill out interactive forms.
  // No auth needed — the token validates the request.
  if (e && e.parameter && e.parameter.form) {
    return serveExternalForm_(e.parameter.form);
  }
  // ── Inter-department request resolve route ─────────────────────────
  // The "✓ Mark this resolved" link in a tracked dept-request email lands
  // here. The recipient is internal (an org account) so normal auth applies;
  // serveResolvePage_ identifies them via getActiveUserEmail_().
  if (e && e.parameter && e.parameter.resolve) {
    return serveResolvePage_(e.parameter.resolve);
  }
  // ── Intake recommendation-feedback route ───────────────────────────
  // The "Send feedback" button in a PPD/PMD/PAP email lands here. The
  // recipient is on the roster or signed in to an org account (the Sales and
  // PAP teams are not on the roster — F22); submitIntakeFeedback identifies
  // them itself, so this page only COLLECTS the text.
  if (e && e.parameter && e.parameter.intakefb) {
    return serveIntakeFeedbackPage_(e.parameter.intakefb, e.parameter.ft);
  }
  // ── Internal app — access gate ─────────────────────────────────────
  // Defense in depth on top of the per-endpoint getEmployeeInfo_() check.
  // We render an "Access Restricted" page only for a visitor we can
  // POSITIVELY identify as outside the org: a non-empty Google email that
  // is neither an org-domain address (isOrgEmail_) NOR a registered employee. Two deliberate
  // carve-outs:
  //   • Empty email — anonymous / the executeAs:USER_DEPLOYING +
  //     ANYONE_ANONYMOUS "unreliable" case — is fail-open: the shell loads
  //     but every google.script.run endpoint returns null, so no data leaks.
  //   • Registered employees on a non-org login (contractors,
  //     e.g. PH/India reps) are never blocked — gating on domain alone
  //     would lock them out, which is why the prior code skipped the gate.
  const viewerEmail = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (viewerEmail && !isOrgEmail_(viewerEmail) && !getEmployeeInfo_()) {   // CORE-05: both org domains
    return HtmlService.createHtmlOutput(
      '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>UMS Team Tools — Access Restricted</title>' +
      '<style>body{margin:0;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;' +
      'background:#f6f7f9;color:#0f1623;display:flex;align-items:center;justify-content:center;' +
      'min-height:100vh}.card{max-width:420px;background:#fff;border:1px solid #dce0e7;' +
      'border-radius:12px;padding:32px 34px;text-align:center}h1{font-size:20px;margin:0 0 10px}' +
      'p{color:#3e4756;font-size:14px;line-height:1.6;margin:0}</style></head><body>' +
      '<div class="card"><h1>Access Restricted</h1>' +
      '<p>This tool is available only to UniversalMed Supply team members. ' +
      'If you believe you should have access, contact your manager.</p></div></body></html>')
      .setTitle('UMS Team Tools — Access Restricted')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);   // S8 — see the shell below
  }
  // The HTML shell otherwise loads; every google.script.run endpoint still
  // independently requires getEmployeeInfo_() (returns null for non-employees).
  //
  // Round 2 · 8x — pass the URL query params through the template eval.
  // Apps Script's HtmlService iframe (script.googleusercontent.com) doesn't
  // expose the parent deploy URL's query string via window.location.search,
  // so reading ?compact=1 / ?tool=X / ?prefill=… directly from the iframe
  // silently returns empty. The template injects serverQueryParams into
  // window.SERVER_QUERY_PARAMS so client code can read them reliably.
  const tpl = HtmlService.createTemplateFromFile('index');
  tpl.serverQueryParams = (e && e.parameter) || {};
  try { tpl.webAppUrl = getWebAppExecUrl_(); } catch (_) { tpl.webAppUrl = ''; }
  // Deploy-version beacon — '' on any failure: the client skips the check
  // entirely on an empty stamp, so a hash problem can never break boot.
  try { tpl.buildStamp = clientBuildHash_(); } catch (_) { tpl.buildStamp = ''; }
  // H1: the company holiday list (flat ISO dates) so the client's
  // previous-workday walk agrees with the server's -- [] on any failure, and
  // the client then walks weekends only (its pre-H1 behaviour), never breaks.
  try { tpl.companyHolidays = companyHolidayIsoList_(); } catch (_) { tpl.companyHolidays = []; }
  // COA-2 (cycle 23): the zone every stored wall-clock stamp is written in
  // (fmtDate_/fmtTime_), so the client reads a stamp as the server does.
  tpl.storageTz = CONFIG.TIMEZONE;
  return tpl
    .evaluate()
    .setTitle('UMS Team Tools')
    // S8 (cycle 22; operator 2026-09-25: nothing embeds the app). ALLOWALL let
    // ANY website frame the logged-in shell — a clickjacking surface over a
    // session that can send email, approve time off and read PHI. DEFAULT sends
    // X-Frame-Options: SAMEORIGIN; Google's own wrapper page is unaffected.
    // If the app is ever embedded (a Google Site), revisit this deliberately.
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
function clientBuildHash_() {
  // U4 (cycle 22): memoised per EXECUTION only. It used to be cached in
  // ScriptCache, which HEAD (a /dev visit, an editor run) and every versioned
  // deployment SHARE — so a /dev page load could store HEAD's hash and every
  // prod tab would then prompt "updated" with nothing deployed (and a real
  // deploy could be masked the same way). Apps Script exposes no deployment
  // version to key a cache by, so the hash is computed from the code this
  // execution is actually running: ~20 project-local file reads per call.
  if (_clientBuildHashMemo) return _clientBuildHashMemo;
  const idx = HtmlService.createTemplateFromFile('index').getRawContent();
  let all = idx;
  const re = /include\('([^']+)'\)/g;
  let m;
  while ((m = re.exec(idx)) !== null) {
    try { all += include(m[1]); } catch (e) { all += '[missing:' + m[1] + ']'; }
  }
  const buf = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, all, Utilities.Charset.UTF_8);
  let hex = '';
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i] < 0 ? buf[i] + 256 : buf[i];
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  _clientBuildHashMemo = hex;
  return hex;
}
/** The beacon read the shell polls (~15 min). Rep-callable, read-only — a
 *  READ gate returns the bare {error} shape (the GATE-SHAPE contract). */
function getDeployStamp() {
  const emp = getEmployeeInfo_();
  if (!emp) return { error: 'Not authorized.' };
  return { stamp: clientBuildHash_() };
}
// ── Dev / prod instance environment (blue-green deploy support) ──────────────
// A separate DEV Apps Script project (its own scriptId + its own Script
// Properties → COPY sheets + your-inbox email config) runs this SAME source as
// prod. Two OPTIONAL Script Properties tag an instance so the two can't be
// confused and so destructive test-data writes can't land on prod. Both UNSET
// (the prod default) = zero behavior change. See docs/deployment.md.
//   INSTANCE_LABEL   — a short banner label shown in the shell (e.g. "DEV").
//   INSTANCE_IS_PROD — set to 'true' on the PROD project only, to REFUSE the
//                      destructive TEST_-row writers (runAllTests /
//                      setupTestEnvironment) so they can run on dev only.
function instanceLabel_() {
  try { return String(PropertiesService.getScriptProperties().getProperty('INSTANCE_LABEL') || '').trim(); }
  catch (e) { return ''; }
}
function isProdInstance_() {
  try { return String(PropertiesService.getScriptProperties().getProperty('INSTANCE_IS_PROD') || '').trim().toLowerCase() === 'true'; }
  catch (e) { return false; }
}
/** Guards the destructive TEST_-row writers so they run only against a dev
 *  project's copy sheets. Throws on the PROD instance (INSTANCE_IS_PROD='true'),
 *  and — seams F11 (cycle 24) — on an UNMARKED one too, unless the operator
 *  has opened the expiring override (allowFullSuiteHere). It used to PERMIT
 *  an unmarked instance, the opposite of isDevInstance_, and production is
 *  unmarked: the integration tier wrote TEST_ rows into live payroll and PHI
 *  stores (2026-09-18). */
function assertNotProdInstance_(label) {
  if (isProdInstance_()) {
    throw new Error((label || 'This operation') + ' is blocked on the PRODUCTION instance ' +
      '(INSTANCE_IS_PROD is set). Run it on the DEV Apps Script project — see docs/deployment.md.');
  }
  if (isDevInstance_() || suiteUnmarkedOverrideLive_()) return;
  throw new Error((label || 'This operation') + ' refuses to run: this instance is not marked as DEV, and an ' +
    'unmarked instance is treated as production. On the DEV project set INSTANCE_LABEL and INSTANCE_IS_PROD="false" ' +
    '(docs/deployment.md). To run it HERE knowingly — it writes TEST_ rows into this project\'s live payroll and PHI ' +
    'stores — run allowFullSuiteHere() from the editor first; that permits the full suite for ' +
    SUITE_UNMARKED_OVERRIDE_HOURS + ' hours.');
}
/** Seams F11 — is the operator's expiring "run the full suite on this
 *  unmarked instance" override still open? */
function suiteUnmarkedOverrideLive_() {
  try {
    const until = Number(PropertiesService.getScriptProperties().getProperty(SUITE_UNMARKED_OVERRIDE_PROP));
    return isFinite(until) && until > Date.now();
  } catch (e) { return false; }
}
/**
 * THE dev-instance predicate (A5, cycle 13). An instance counts as DEV only
 * when it carries BOTH markers: an `INSTANCE_LABEL` **and** an `INSTANCE_IS_PROD`
 * that is explicitly present and not 'true'.
 *
 * WHY the second half is load-bearing: the old test was
 * `label set && !isProdInstance_()`, and `isProdInstance_()` is false whenever
 * the property is UNSET — which is the DEFAULT state of production (both
 * properties are documented as optional, and prod today has neither). So the
 * old predicate inferred "dev" from the mere PRESENCE of a banner label, and
 * labelling prod — something the docs actively recommend so the two tabs can't
 * be confused — silently flipped prod into dev:
 *   • `runNightlySelfTest` would run the FULL `runAllTests` suite against live
 *     payroll / audit / PHI sheets every night at 1am. `assertNotProdInstance_`
 *     does NOT catch this: it only throws when INSTANCE_IS_PROD === 'true'.
 *     `cleanupTestData()` sweeps at the end, but a run killed by the 6-minute
 *     ceiling (exactly what F15's sentinel exists to detect) leaves `TEST_`
 *     rows behind in the Timesheet and AuditLog.
 *   • `devScrubRoster_` would ANONYMIZE THE LIVE ROSTER — replacing every
 *     employee email with `@example.invalid` and blanking column L.
 * An absent marker is now AMBIGUOUS and resolves to NOT-dev, so the failure
 * direction is "a dev tool refuses until you finish configuring dev" instead of
 * "a prod instance quietly behaves like dev".
 */
function isDevInstance_() {
  if (!instanceLabel_()) return false;
  let raw = null;
  try { raw = PropertiesService.getScriptProperties().getProperty('INSTANCE_IS_PROD'); }
  catch (e) { return false; }
  if (raw === null || String(raw).trim() === '') return false;   // unset = ambiguous = not dev
  return String(raw).trim().toLowerCase() !== 'true';
}
/** Throws UNLESS `isDevInstance_()` — the bulletproof guard for dev-only tooling
 *  that MUTATES sheets (the roster scrubber). */
function assertDevInstance_(label) {
  if (!isDevInstance_()) {
    throw new Error((label || 'This dev tool') + ' refuses to run: this is not a confirmed DEV instance. ' +
      'A dev project needs BOTH Script Properties — INSTANCE_LABEL (e.g. "DEV") and ' +
      'INSTANCE_IS_PROD set explicitly to "false". An UNSET INSTANCE_IS_PROD is treated as ' +
      'production, because that is prod\'s default state. See docs/deployment.md.');
  }
}


// ════════════════════════════════════════════════════════════════════════════
//  EMPLOYEE API
// ════════════════════════════════════════════════════════════════════════════
/** Admin-gated, read-only — everything the "Team members" Admin panel needs
 *  from the ROSTER: per-rep readiness (Call Notes enrolled / ManagerEmail
 *  set+known / timezone shape), the form's option lists (managers,
 *  departments, roster timezones), the biweekly-anchor state, and the
 *  email-less rows.
 *
 *  CDR readiness is DELIBERATELY NOT HERE (operator report 2026-08-11: the
 *  panel took seconds to appear). It needs a 7-day read of the whole CDR
 *  Report — the slowest thing on the Admin tab and the only part that touches
 *  a foreign spreadsheet — while everything above comes off the 5-min-cached
 *  roster. Blocking the panel on it made a cheap read wait for an expensive
 *  one; `getOnboardingCdrReadiness` supplies it separately and the client
 *  patches the chips in when it lands. */
function getOnboardingPanel() {
  try {
    var callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    var rows = getEmployeeRosterRows_();
    var managerEmails = getManagerEmails_().map(function (e) { return String(e).toLowerCase(); });
    var obToday = fmtDateTz_(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE);   // Cycle 27 A6
    var reps = [], offboarded = [], tzSeen = {};
    var hasBiweeklyAnchor = false, anchorOwner = '';
    for (var i = 1; i < rows.length; i++) {
      var name = String(rows[i][EMP.NAME] || '').trim();
      var email = empRosterEmail_(rows[i]);   // F3: the one inclusion predicate
      if (!email) {
        // Carry the ID: an offboarded row still RESERVES its employee ID, and
        // an admin hunting an "already in use" conflict needs to see it
        // (operator report 2026-08-08 — these rows are invisible in the
        // active list, which is exactly where the ID hides).
        if (name || String(rows[i][EMP.ID] || '').trim()) {
          // OFFBOARDED vs INCOMPLETE: offboardEmployee clears ONLY column A,
          // so a real offboarded row keeps its timezone / pay cycle /
          // balances. A row with none of those was never onboarded — it is a
          // hand-stubbed placeholder (operator 2026-08-08). Calling it
          // "offboarded" sent an admin looking for departed staff that do not
          // exist; the two states resolve differently, so name them apart.
          var hasRosterData = !!(String(rows[i][EMP.TIMEZONE] || '').trim() ||
                                 String(rows[i][EMP.PAY_CYCLE] || '').trim() ||
                                 String(rows[i][EMP.ANNUAL_LEAVE] || '').trim() ||
                                 String(rows[i][EMP.SICK_LEAVE] || '').trim());
          offboarded.push({ id: String(rows[i][EMP.ID] || '').trim(), name: name,
                            incomplete: !hasRosterData,
                            startDate: empDateIso_(rows[i][EMP.START_DATE]), endDate: empDateIso_(rows[i][EMP.END_DATE]) });   // FO-26-109
        }
        continue;
      }
      var tz = String(rows[i][EMP.TIMEZONE] || '').trim();
      if (tz) tzSeen[tz] = true;
      var mgr = String(rows[i][EMP.MANAGER_EMAIL] || '').trim().toLowerCase();
      if (String(rows[i][EMP.PAY_CYCLE] || '').trim().toLowerCase() === 'biweekly' &&
          String(rows[i][EMP.PAY_ANCHOR] || '').trim() && !hasBiweeklyAnchor) {
        hasBiweeklyAnchor = true; anchorOwner = name;
      }
      reps.push({
        id: String(rows[i][EMP.ID] || '').trim(),
        name: name,
        email: email,
        timezone: tz,
        tzValid: safeTimezone_(tz) === tz || tz === CONFIG.TIMEZONE,
        enrolled: !!cnEnrolledSheetId_(rows[i]),
        managerEmail: mgr,
        managerEmailKnown: !!mgr && managerEmails.indexOf(mgr) >= 0,
        isManager: /^(true|yes|y|1)$/i.test(String(rows[i][EMP.IS_MANAGER] || '').trim()),
        startDate: empDateIso_(rows[i][EMP.START_DATE]), endDate: empDateIso_(rows[i][EMP.END_DATE]),   // FO-26-109
        endPassed: rosterPastEndDates_([rows[0], rows[i]], obToday).length > 0,   // Cycle 27 A6 — the one rule, per row
      });
    }
    reps.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return {
      reps: reps,
      offboarded: offboarded,
      managers: getManagerEmails_(),
      departments: Object.keys(getDepartmentEmails_()),
      timezones: Object.keys(tzSeen).sort(),
      hasBiweeklyAnchor: hasBiweeklyAnchor,
      anchorOwner: anchorOwner,
      // The client renders "cdr: checking…" for this shape and patches the
      // chips when getOnboardingCdrReadiness lands. Distinct from ok:false,
      // which means the CDR read was ATTEMPTED and failed.
      cdr: { deferred: true },
      callerEmail: String(callerEmp.email || '').toLowerCase(),
    };
  } catch (err) { return { error: err.message }; }
}
function arraysEqual_(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function getAdminConfig() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    return {
      departmentEmails: getDepartmentEmails_(),
      stateTaxRates: getStateTaxRates_(),
      updateSuggestions: getUpdateSuggestions_(),
      defaultSuggestions: CONFIG.CALL_NOTES.UPDATE_SUGGESTIONS_DEFAULT,
      emailTemplates: getEmailTemplates_(),
      externalLinks: getExternalLinks_(),
      autoTagRules: getAutoTagRules_(),
      spanishMembers: Object.keys(getSpanishInboxMembers_()).sort(),
      qaMembers: Object.keys(getQaMembers_()).sort(),   // operator testing note 8 — the QA reviewers editor
      breakSchedules: breakSchedulesAdminView_(),
      qaCriteria: { live: getQaScorecardCriteria_(), seed: QA_SCORECARD_CRITERIA },
      deptSla: drSlaAdminView_(),   // M6: working days, one builder
      deptAutoClose: Object.assign({ seed: DR_AUTO_CLOSE_SEED, min: DR_CLOSE_DAYS_MIN, max: DR_CLOSE_DAYS_MAX }, drAutoCloseDays_()),   // 28post Batch A
      kpiBands: kpiBandsAdminView_(),   // 28post Batch 1: the KPI colour cut-offs
      featureFlags: { registry: FEATURE_FLAGS, values: getFeatureFlagsResolved_() },
      cfgStamps: adminCfgStamps_(),   // F15 (Cycle 28): what each card's save sends back
      propBudget: propBudgetsFor_(ADMIN_PROP_KEYS_),   // Q2 — "N of 9,000 bytes" per editor, from the STORED value
      propValueMax: PROP_VALUE_MAX,
      kbAi: (function () {
        const c = getKbAiConfig_();
        // Never the key itself — only whether one is set.
        return { dailyCap: c.dailyCap, model: c.model, models: Object.keys(KB_AI_MODEL_PRICES),
                 hasKey: !!c.apiKey, spend: kbAiReadSpend_() };
      })(),
    };
  } catch (err) { return { error: err.message }; }
}
/** Pure (Node-pinned) — safety-ordering warnings for the three call-note
 *  retention windows. archiveDays moves Notes→NotesArchive; retentionDays
 *  irreversibly deletes from live; archiveRetentionDays irreversibly deletes
 *  from the cold store. The triggers run 2am (archive-purge) < 3am (archive) <
 *  4am (live purge). No braces inside string literals (extractRawFunction). */
function retentionWarnings_(archiveDays, retentionDays, archiveRetentionDays) {
  var w = [];
  var a = archiveDays || 0, r = retentionDays || 0, ar = archiveRetentionDays || 0;
  if (r > 0 && a === 0) {
    w.push('Live purge is ON but archival is OFF — old notes are irreversibly deleted with NO cold copy. Enable archival (recommended) for a safer setup.');
  }
  if (r > 0 && a > 0 && a > r) {
    w.push('Archive window (' + a + 'd) is LARGER than the live-purge window (' + r + 'd) — the 4am purge can irreversibly delete live rows before the 3am archive reaches them. Set archive ≤ purge, or disable purge.');
  }
  if (ar > 0 && a > 0 && ar < a) {
    w.push('Cold-store purge (' + ar + 'd) is shorter than the archive window (' + a + 'd) — notes get archived, then almost immediately purged from the cold store.');
  }
  return w;
}
/** Retention config (Admin Config panel) — ADMIN-gated (`callerEmp.isAdmin`;
 *  the doc said manager for a whole cycle — F-26), read-only summary of
 *  the three call-note retention windows + their resolved values, source, and
 *  safety-ordering warnings. PHI-free. */
function getRetentionConfig() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    const props = PropertiesService.getScriptProperties();
    const srcOf = function (propName, cfgVal) {
      const p = props.getProperty(propName);
      if (p != null && p !== '') return 'Script Property';
      return (cfgVal && cfgVal > 0) ? 'CONFIG' : 'default';
    };
    const a = getNoteArchiveDays_(), r = getNoteRetentionDays_(), ar = getArchiveRetentionDays_();
    // Cycle-18 F11 follow-on: the two PHI-free diagnostics windows ride the
    // same panel (additive fields — an older client ignores them).
    const vu = viewUsageRetentionDays_(), ce = clientErrRetentionDays_();
    return {
      archiveDays:          { value: a,  source: srcOf('CN_NOTE_ARCHIVE_DAYS', CONFIG.CALL_NOTES.NOTE_ARCHIVE_DAYS) },
      retentionDays:        { value: r,  source: srcOf('CN_NOTE_RETENTION_DAYS', CONFIG.CALL_NOTES.NOTE_RETENTION_DAYS) },
      archiveRetentionDays: { value: ar, source: srcOf('CN_ARCHIVE_RETENTION_DAYS', CONFIG.CALL_NOTES.ARCHIVE_RETENTION_DAYS) },
      viewUsageDays:        { value: vu, source: srcOf(VIEW_USAGE_RETENTION_PROP, CONFIG.VIEW_USAGE_RETENTION_DAYS) },
      clientErrDays:        { value: ce, source: srcOf(CLIENT_ERR_RETENTION_PROP, CONFIG.CLIENT_ERR_RETENTION_DAYS) },
      warnings: retentionWarnings_(a, r, ar),
      archiveTab: CONFIG.CALL_NOTES.ARCHIVE_TAB,
    };
  } catch (err) { return { error: err.message }; }
}
/** ADMIN-gated (`callerEmp.isAdmin` — F-26) write of the three retention
 *  windows to Script Properties
 *  (CN_NOTE_ARCHIVE_DAYS / CN_NOTE_RETENTION_DAYS / CN_ARCHIVE_RETENTION_DAYS).
 *  Each must be a whole number of days ≥ 0 (0 = disabled). Writes an
 *  AdminConfigChange audit row (INV-57 family). Takes effect immediately — the
 *  trigger handlers read the windows fresh per run. The two PURGE windows are
 *  irreversible PHI deletes; the client gates raising them behind a danger
 *  confirm. Returns the post-save safety warnings so the UI can surface them. */
function saveRetentionConfig(settings, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    settings = settings || {};
    const parse = function (v) {
      if (v === '' || v == null) return 0;
      if (String(v).indexOf('.') >= 0) return null;   // whole days only
      const n = parseInt(v, 10);
      return (isNaN(n) || n < 0) ? null : n;
    };
    const a = parse(settings.archiveDays), r = parse(settings.retentionDays), ar = parse(settings.archiveRetentionDays);
    if (a === null || r === null || ar === null) {
      return { success: false, error: 'Each window must be a whole number of days ≥ 0 (0 = disabled).' };
    }
    // Cycle-18 F11 follow-on: the two diagnostics windows are OPTIONAL in the
    // payload — written only when the client sent them, so a client that
    // predates them (or omits them) can never silently reset a window to 0.
    const hasVu = Object.prototype.hasOwnProperty.call(settings, 'viewUsageDays');
    const hasCe = Object.prototype.hasOwnProperty.call(settings, 'clientErrDays');
    const vu = hasVu ? parse(settings.viewUsageDays) : 0, ce = hasCe ? parse(settings.clientErrDays) : 0;
    if (vu === null || ce === null) {
      return { success: false, error: 'Each window must be a whole number of days ≥ 0 (0 = disabled).' };
    }
    // F18 (cycle 26): the page sends EVERY window it shows, and this wrote
    // them all — so a page left open since morning put back the purge window
    // another admin had set to 0 (an irreversible PHI delete, re-armed by
    // someone who never touched it). Only the windows this caller CHANGED are
    // written, and a window somebody else moved meanwhile refuses the save.
    const next = { archiveDays: a, retentionDays: r, archiveRetentionDays: ar };
    if (hasVu) next.viewUsageDays = vu;
    if (hasCe) next.clientErrDays = ce;
    const base = {};
    const keys = Object.keys(next);
    for (let i = 0; i < keys.length; i++) {
      const b = (baseline && typeof baseline === 'object') ? parse(baseline[keys[i]]) : null;
      if (b === null || !Object.prototype.hasOwnProperty.call(baseline, keys[i])) return { success: false, stale: true, error: ADMIN_SAVE_STALE_PAGE };
      base[keys[i]] = b;
    }
    let changed = [];
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const current = retentionWindowsNow_();
      const m = adminSettingsMerge_(next, base, current);
      if (m.conflicts.length) {
        return { success: false, conflict: m.conflicts, error: adminSaveConflictText_(m.conflicts.map(function (k) {
          return RETENTION_WINDOWS[k].label + ' (now ' + (current[k] > 0 ? current[k] + ' days' : 'disabled') + ')';
        })) };
      }
      changed = Object.keys(m.changes);
      const props = PropertiesService.getScriptProperties();
      const ch = m.changes, has = function (k) { return Object.prototype.hasOwnProperty.call(ch, k); };
      if (has('archiveDays')) props.setProperty('CN_NOTE_ARCHIVE_DAYS', String(ch.archiveDays));
      if (has('retentionDays')) props.setProperty('CN_NOTE_RETENTION_DAYS', String(ch.retentionDays));
      if (has('archiveRetentionDays')) props.setProperty('CN_ARCHIVE_RETENTION_DAYS', String(ch.archiveRetentionDays));
      if (has('viewUsageDays')) props.setProperty(VIEW_USAGE_RETENTION_PROP, String(ch.viewUsageDays));
      if (has('clientErrDays')) props.setProperty(CLIENT_ERR_RETENTION_PROP, String(ch.clientErrDays));
    } finally { lock.releaseLock(); }
    if (changed.length) {
      writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
        'Updated retention windows: ' + changed.map(function (k) { return RETENTION_WINDOWS[k].short + '=' + next[k] + 'd'; }).join(', '),
        callerEmp.email);
    }
    const now = retentionWindowsNow_();
    return { success: true, changed: changed, warnings: retentionWarnings_(now.archiveDays, now.retentionDays, now.archiveRetentionDays) };
  } catch (err) { return { success: false, error: err.message }; }
}
/** F18 — the five retention windows the Admin panel saves, by payload key:
 *  what the conflict message and the audit row call each. */
const RETENTION_WINDOWS = {
  archiveDays:          { label: 'Archive after',                short: 'archive' },
  retentionDays:        { label: 'Purge live after',             short: 'purge' },
  archiveRetentionDays: { label: 'Purge cold after',             short: 'archivePurge' },
  viewUsageDays:        { label: 'Purge ViewUsage rows after',   short: 'viewUsage' },
  clientErrDays:        { label: 'Purge ClientErrors rows after', short: 'clientErrors' },
};
/** F18 — every retention window as it is stored NOW (the resolved values the
 *  panel loads; read inside the save's lock). */
function retentionWindowsNow_() {
  return { archiveDays: getNoteArchiveDays_(), retentionDays: getNoteRetentionDays_(), archiveRetentionDays: getArchiveRetentionDays_(),
           viewUsageDays: viewUsageRetentionDays_(), clientErrDays: clientErrRetentionDays_() };
}
const ADMIN_SAVE_STALE_PAGE = 'This page is out of date — reload it, then make your change again. Nothing was saved.';
/** PURE (Node-pinned; cycle 26 F18) — an admin save as a MERGE of what the
 *  caller CHANGED, checked against what is stored now. `next` = the values the
 *  page sent, `base` = the values that page LOADED, `current` = the stored
 *  values at save time (all {key: value}). A key is the caller's change when
 *  next differs from base. It is a CONFLICT when somebody else moved it
 *  meanwhile (current differs from base) — unless they moved it to the very
 *  value asked for. Returns { changes: {key: value}, conflicts: [key] }. A key
 *  the caller did not change is never in `changes`, whatever the page sent for
 *  it: a stale page cannot write an old value back. */
function adminSettingsMerge_(next, base, current) {
  const changes = {}, conflicts = [];
  Object.keys(next || {}).forEach(function (k) {
    if (next[k] === base[k]) return;
    if (current[k] === next[k]) return;
    if (current[k] !== base[k]) { conflicts.push(k); return; }
    changes[k] = next[k];
  });
  return { changes: changes, conflicts: conflicts };
}
/** PURE — the refusal a conflicting save gets: what moved, and what to do. */
function adminSaveConflictText_(names) {
  return 'Changed by someone else since you opened this page: ' + (names || []).join('; ') +
    '. Nothing was saved — reload to see the current settings, then make your change again.';
}
/** F15 (Cycle 28) — the Script Properties behind each Admin → Config card
 *  whose save used to replace the whole stored value from the page's copy. The
 *  card's STAMP is a digest of these, as stored; getAdminConfig ships every
 *  stamp, and a save sends back the one its page loaded. */
const ADMIN_CFG_PROPS = {
  departmentEmails: ['CN_DEPARTMENT_EMAILS'], stateTaxRates: ['CN_STATE_TAX_RATES'], updateSuggestions: ['CN_UPDATE_SUGGESTIONS'],
  emailTemplates: ['CN_EMAIL_TEMPLATES'], externalLinks: ['CN_EXTERNAL_LINKS'], autoTagRules: ['CN_AUTO_TAG_RULES'],
  spanishMembers: ['SPANISH_INBOX_MEMBERS'], qaMembers: ['QA_MEMBERS'], breakSchedules: ['SHIFT_BREAK_SCHEDULES'],
  qaCriteria: ['QA_SCORECARD_CRITERIA'], deptSla: ['DR_SLA_TARGETS'], deptAutoClose: ['DR_AUTO_CLOSE_DAYS'], kpiBands: ['KPI_BANDS'], kbAi: ['KB_AI_DAILY_CAP', 'KB_AI_MODEL'],
};
/** F15 — what a conflict names: the card, as the page titles it. */
const ADMIN_CFG_LABELS = {
  departmentEmails: 'Department emails', stateTaxRates: 'State tax rates', updateSuggestions: 'Update suggestions',
  emailTemplates: 'Email templates', externalLinks: 'Quick links', autoTagRules: 'Auto-tag rules',
  spanishMembers: 'Spanish inbox members', qaMembers: 'QA reviewers', breakSchedules: 'Break schedules',
  qaCriteria: 'QA scorecard criteria', deptSla: 'Dept Request SLA targets', deptAutoClose: 'Closing unanswered Dept Requests', kpiBands: 'KPI colours', kbAi: 'Reference AI settings',
};
/** F15 — a card's stamp: an MD5 of its properties as stored ('' for none
 *  set). A digest, so the page carries a few bytes rather than the value. */
function adminCfgStamp_(card) {
  const props = PropertiesService.getScriptProperties();
  const raw = (ADMIN_CFG_PROPS[card] || []).map(function (k) { const v = props.getProperty(k); return v == null ? null : String(v); });
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(raw), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
function adminCfgStamps_() {
  const out = {};
  Object.keys(ADMIN_CFG_PROPS).forEach(function (k) { try { out[k] = adminCfgStamp_(k); } catch (e) { out[k] = ''; } });
  return out;
}
/** PURE (Node-pinned; F15) — a keyed-map save as a MERGE: the keys this page
 *  CHANGED — added, edited or removed, next against base — applied to the map
 *  as stored now. A key somebody else moved meanwhile to a different value is a
 *  conflict; one moved to the very value asked for is not. Values compare as
 *  JSON. Returns { merged, changes: [key], conflicts: [key] }. */
function adminCfgMergeMap_(next, base, current) {
  const has = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };
  const val = function (o, k) { return has(o, k) ? JSON.stringify(o[k]) : '\u0000absent'; };
  const merged = {};
  Object.keys(current || {}).forEach(function (k) { merged[k] = current[k]; });
  const changes = [], conflicts = [], seen = {};
  Object.keys(next || {}).concat(Object.keys(base || {})).forEach(function (k) {
    if (seen[k]) return;
    seen[k] = true;
    const n = val(next, k), b = val(base, k), c = val(current, k);
    if (n === b || c === n) return;
    if (c !== b) { conflicts.push(k); return; }
    changes.push(k);
    if (has(next, k)) merged[k] = next[k]; else delete merged[k];
  });
  return { merged: merged, changes: changes, conflicts: conflicts };
}
/** PURE (Node-pinned; F15) — a member-list save as a MERGE: the addresses
 *  this page added or removed, applied to the list as stored now. Two admins
 *  cannot disagree about one address, so there is no conflict. */
function adminCfgMergeSet_(next, base, current) {
  const inList = function (list) { const m = {}; (list || []).forEach(function (x) { m[x] = true; }); return m; };
  const n = inList(next), b = inList(base);
  const adds = (next || []).filter(function (x) { return !b[x]; });
  const removes = (base || []).filter(function (x) { return !n[x]; });
  const gone = inList(removes);
  const merged = (current || []).filter(function (x) { return !gone[x]; });
  const have = inList(merged);
  adds.forEach(function (x) { if (!have[x]) { have[x] = true; merged.push(x); } });
  return { merged: merged, changes: adds.concat(removes), conflicts: [] };
}
/** F15 (Cycle 28) — the one write path of the thirteen Admin → Config saves.
 *  They replaced the whole stored value with the page's copy, so a tab left
 *  open put back a department address, a member or a rule another admin had
 *  changed since (FO-26-59; the toggles and retention windows had F18's
 *  baseline). `baseline` is what the page LOADED: `stamp` always, and for a
 *  keyed map or a member list its `value` as getAdminConfig shipped it. Under
 *  the lock: an unchanged stamp writes the page's value as before; a moved one
 *  merges this page's own changes onto the stored value (`opts.merge` 'map' or
 *  'set', with `opts.current()` in the page's shape), and refuses by name a
 *  list-shaped card, which has no keys to merge by. No stamp is a stale page.
 *  Returns { value, stamp } on a write, { refusal } otherwise. The caller is
 *  checked and the payload validated BEFORE this (g17: before the lock). */
function adminCfgSave_(card, next, baseline, opts) {
  const stamp = (baseline && typeof baseline === 'object') ? baseline.stamp : null;
  if (typeof stamp !== 'string' || !stamp) return { refusal: { success: false, stale: true, error: ADMIN_SAVE_STALE_PAGE } };
  const label = ADMIN_CFG_LABELS[card] || card;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    let value = next;
    let merged = false;
    if (adminCfgStamp_(card) !== stamp) {
      if (!opts.merge || !Object.prototype.hasOwnProperty.call(baseline, 'value')) {
        return { refusal: { success: false, conflict: [card], error: adminSaveConflictText_([label]) } };
      }
      const m = (opts.merge === 'set' ? adminCfgMergeSet_ : adminCfgMergeMap_)(next, baseline.value, opts.current());
      if (m.conflicts.length) {
        return { refusal: { success: false, conflict: m.conflicts, error: adminSaveConflictText_(m.conflicts.map(function (k) { return label + ' — ' + k; })) } };
      }
      value = m.merged;
      merged = true;
    }
    opts.write(value);
    return { value: value, merged: merged, stamp: adminCfgStamp_(card) };
  } finally { lock.releaseLock(); }
}
/** Manager-gated read of the feature-toggle registry + resolved values
 *  (also embedded in getAdminConfig; kept standalone for testability). */
// NOTE (cycle-11 L-18, kept by decision): no client calls this today — the
// Admin UI reads flags via getAdminConfig().featureFlags. Kept as the
// symmetric read API beside saveFeatureFlags; it delegates to the SAME
// helpers getAdminConfig uses (no parallel logic to drift) and stays
// admin-gated. Same note on getDeptRequestSla.
function getFeatureFlags() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    return { registry: FEATURE_FLAGS, values: getFeatureFlagsResolved_() };
  } catch (err) { return { error: err.message }; }
}
/** ADMIN-gated (`callerEmp.isAdmin` — F-26) write of the feature toggles to
 *  Script Property
 *  CN_FEATURE_FLAGS. Only registry keys with strict-boolean values are
 *  accepted (unknown key / non-boolean → rejected, never persisted). Writes an
 *  AdminConfigChange audit row (INV-57 family). Takes effect immediately:
 *  server reads getFlag_ fresh per request; clients pick it up on their next
 *  config fetch (page load / view enter) — see the runtime-flag design note. */
function saveFeatureFlags(flagMap, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!flagMap || typeof flagMap !== 'object' || Array.isArray(flagMap)) {
      return { success: false, error: 'Invalid flags payload.' };
    }
    const clean = {};
    const keys = Object.keys(flagMap);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!featureFlagDef_(k)) return { success: false, error: 'Unknown flag: ' + k };
      const v = flagMap[k];
      if (v !== true && v !== false) return { success: false, error: 'Flag "' + k + '" must be true or false.' };
      clean[k] = v;
    }
    // F18 (cycle 26): the page sends EVERY toggle it shows, and this replaced
    // the stored map with them — so a page left open put back a flag another
    // admin had turned off since. `baseline` is what the page LOADED: only the
    // toggles this caller flipped are written, onto the map as stored now, and
    // a toggle somebody else flipped meanwhile refuses the save by name.
    const base = {};
    for (let i = 0; i < keys.length; i++) {
      const b = (baseline && typeof baseline === 'object') ? baseline[keys[i]] : undefined;
      if (b !== true && b !== false) return { success: false, stale: true, error: ADMIN_SAVE_STALE_PAGE };
      base[keys[i]] = b;
    }
    let changed = [];
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // No conflict branch: a toggle has two values, so two admins who both
      // flipped one have made the same change (the merge writes nothing for it).
      const m = adminSettingsMerge_(clean, base, getFeatureFlagsResolved_());
      changed = Object.keys(m.changes);
      if (changed.length) {
        // The stored overrides as they are NOW (registry keys only, as booleans), plus the changes.
        const raw = getFlagOverrides_(), stored = {};
        FEATURE_FLAGS.forEach(function (f) {
          if (Object.prototype.hasOwnProperty.call(raw, f.key)) stored[f.key] = (raw[f.key] === true || raw[f.key] === 'true');
        });
        changed.forEach(function (k) { stored[k] = m.changes[k]; });
        propSetBounded_('CN_FEATURE_FLAGS', JSON.stringify(stored), { hint: 'the registry is bounded — this cannot happen' });
      }
    } finally { lock.releaseLock(); }
    if (changed.length) {
      writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
        'Updated feature toggles: ' + changed.map(function (k) { return k + '=' + (clean[k] ? 'on' : 'off'); }).join(', '),
        callerEmp.email);
    }
    return { success: true, changed: changed, values: getFeatureFlagsResolved_() };
  } catch (err) { return { success: false, error: err.message }; }
}
function saveUpdateSuggestions(suggestionsJson, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!suggestionsJson || typeof suggestionsJson !== 'object') return { success: false, error: 'Invalid suggestions map.' };
    var keys = Object.keys(suggestionsJson);
    for (var i = 0; i < keys.length; i++) {
      if (!Array.isArray(suggestionsJson[keys[i]])) return { success: false, error: 'Each department must map to an array of suggestions.' };
    }
    const w = adminCfgSave_('updateSuggestions', suggestionsJson, baseline, { merge: 'map', current: function () { return getUpdateSuggestions_(); },
      write: function (v) { propSetBounded_('CN_UPDATE_SUGGESTIONS', JSON.stringify(v), { hint: 'remove some suggestions' }); } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
      'Updated update-type suggestions' + (w.merged ? ' (merged with a change saved meanwhile)' : ''), callerEmp.email);
    return { success: true, value: w.value, stamp: w.stamp, merged: w.merged };
  } catch (err) { return { success: false, error: err.message }; }
}
/** ADMIN-gated (`callerEmp.isAdmin` — F-26). Persists the external-email
 *  template library to Script
 *  Property CN_EMAIL_TEMPLATES (JSON array). Validates each entry's name,
 *  recipientType, and body; caps count + body length. Writes an
 *  AdminConfigChange audit row (INV-57). Written through adminCfgSave_ (F15,
 *  Cycle 28): under the lock, and only when the stored list is the one the
 *  page loaded — a list has no keys to merge by, so a change saved meanwhile
 *  refuses the save by name. */
function saveEmailTemplates(templates, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!Array.isArray(templates)) return { success: false, error: 'Invalid templates list.' };
    if (templates.length > CN_EMAIL_TEMPLATE_LIMIT) {
      return { success: false, error: 'Too many templates (max ' + CN_EMAIL_TEMPLATE_LIMIT + ').' };
    }
    const clean = [];
    for (var i = 0; i < templates.length; i++) {
      const t = templates[i] || {};
      const name = String(t.name || '').trim();
      const body = String(t.body || '');
      var rt = String(t.recipientType || 'any').trim().toLowerCase();
      if (CN_TEMPLATE_RECIPIENT_TYPES.indexOf(rt) < 0) rt = 'any';
      if (!name) return { success: false, error: 'Each template needs a name.' };
      if (!body.trim()) return { success: false, error: 'Template "' + name + '" needs a message body.' };
      if (body.length > CN_EMAIL_TEMPLATE_BODY_MAX) {
        return { success: false, error: 'Template "' + name + '" body exceeds ' + CN_EMAIL_TEMPLATE_BODY_MAX + ' chars.' };
      }
      clean.push({ name: name, recipientType: rt, body: body });
    }
    // Q2: the count cap x the body cap advertises ~200KB, but the platform
    // enforces the SERIALIZED size (~9KB), so that is what is checked here.
    const w = adminCfgSave_('emailTemplates', clean, baseline, {
      write: function (v) { propSetBounded_('CN_EMAIL_TEMPLATES', JSON.stringify(v), { hint: 'shorten or remove a template' }); } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
      'Updated email templates (' + clean.length + ')', callerEmp.email);
    return { success: true, value: w.value, stamp: w.stamp };
  } catch (err) { return { success: false, error: err.message }; }
}
/** ADMIN-gated (`callerEmp.isAdmin` — F-26). Persists the external-email
 *  quick-link library to Script
 *  Property CN_EXTERNAL_LINKS (JSON array of {label, url}). Validates each
 *  entry's label + http(s) url; caps count. Writes an AdminConfigChange audit
 *  row (INV-57 family). Same single-property-write pattern as saveEmailTemplates. */
function saveExternalLinks(links, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!Array.isArray(links)) return { success: false, error: 'Invalid links list.' };
    if (links.length > CN_EXTERNAL_LINK_LIMIT) {
      return { success: false, error: 'Too many links (max ' + CN_EXTERNAL_LINK_LIMIT + ').' };
    }
    const clean = [];
    for (var i = 0; i < links.length; i++) {
      const l = links[i] || {};
      const label = String(l.label || '').trim();
      const url = String(l.url || '').trim();
      const cat = String(l.category || '').trim().toLowerCase();
      if (!label) return { success: false, error: 'Each link needs a label.' };
      if (!/^https?:\/\//i.test(url)) return { success: false, error: 'Link "' + label + '" needs an http(s) URL.' };
      clean.push({
        label: label, url: url,
        category: CN_EXTERNAL_LINK_CATEGORIES.indexOf(cat) >= 0 ? cat : 'other',
      });
    }
    const w = adminCfgSave_('externalLinks', clean, baseline, {
      write: function (v) { propSetBounded_('CN_EXTERNAL_LINKS', JSON.stringify(v), { hint: 'remove a link' }); } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
      'Updated external quick links (' + clean.length + ')', callerEmp.email);
    return { success: true, value: w.value, stamp: w.stamp };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Admin-gated (INV-136 tier — CN config, the saveExternalLinks family).
 *  Persists the auto-tag rules the client matcher runs against Issue +
 *  Resolution text. Validation mirrors getAutoTagRules_'s read-side rebuild
 *  so a rejected save and a sanitized read can never disagree about what a
 *  valid rule is; each error names its rule. */
function saveAutoTagRules(rules, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!Array.isArray(rules)) return { success: false, error: 'Invalid rules list.' };
    if (rules.length > CN_AUTO_TAG_RULE_LIMIT) {
      return { success: false, error: 'Too many rules (max ' + CN_AUTO_TAG_RULE_LIMIT + ').' };
    }
    const clean = [];
    const seen = {};
    for (var i = 0; i < rules.length; i++) {
      const r = rules[i] || {};
      const tag = String(r.tag || '').trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      if (tag.length < 2 || tag.length > 24) {
        return { success: false, error: 'Rule ' + (i + 1) + ': the tag must normalize to 2–24 kebab-case characters.' };
      }
      if (seen[tag]) return { success: false, error: 'Tag "' + tag + '" appears twice — merge the keyword lists.' };
      seen[tag] = true;
      const kws = (Array.isArray(r.keywords) ? r.keywords : [])
        .map(function (k) { return String(k || '').trim().toLowerCase(); })
        .filter(function (k) { return k.length > 0; });
      for (var j = 0; j < kws.length; j++) {
        if (kws[j].length < 3 || kws[j].length > 60) {
          return { success: false, error: 'Tag "' + tag + '": each keyword needs 3–60 characters.' };
        }
      }
      if (!kws.length) return { success: false, error: 'Tag "' + tag + '" needs at least one keyword.' };
      clean.push({ tag: tag, keywords: kws });
    }
    const w = adminCfgSave_('autoTagRules', clean, baseline, {
      write: function (v) { propSetBounded_('CN_AUTO_TAG_RULES', JSON.stringify(v), { hint: 'remove a rule or some keywords' }); } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
      'Updated auto-tag rules (' + clean.length + ')', callerEmp.email);
    // A7 (cycle 22): ship back what was STORED — the normalised tags and the
    // lowercased keywords — so the saving browser runs the same rules every
    // rep will, not the raw text it sent. HB1.4: and mirror them for the
    // handbook app's search-signal vocabulary.
    return { success: true, rules: clean, stamp: w.stamp, handbookMirrored: kbMirrorSearchConfig_() };
  } catch (err) { return { success: false, error: err.message }; }
}
function saveDepartmentEmails(deptJson, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!deptJson || typeof deptJson !== 'object') return { success: false, error: 'Invalid department map.' };
    var keys = Object.keys(deptJson);
    for (var i = 0; i < keys.length; i++) {
      // C17 batch-5 — a dept name containing a comma (or semicolon) silently
      // corrupts the DeptRequests round-trip: emailFromCallNote stores
      // `departments.join(', ')` in ToDept and every per-dept consumer
      // (drSplitDepts_, the Incoming inbox, SLA-min, deptStats) splits that
      // on ','. "Billing, West" round-trips as two phantom departments.
      // Nothing enforced the comma-free rule the INTAKE_CONDITION_LISTS
      // already documents for the same join-on-comma shape.
      if (/[,;]/.test(keys[i])) return { success: false, error: 'Department name "' + keys[i] + '" cannot contain a comma or semicolon — it would split into two departments everywhere the joined list is parsed.' };
      if (String(keys[i]).trim().length === 0 || keys[i].length > 60) return { success: false, error: 'Department name must be 1–60 characters.' };
      var email = String(deptJson[keys[i]] || '').trim();
      if (!email || email.indexOf('@') < 1) return { success: false, error: 'Invalid email for ' + keys[i] + ': ' + email };
    }
    const w = adminCfgSave_('departmentEmails', deptJson, baseline, { merge: 'map', current: function () { return getDepartmentEmails_(); },
      write: function (v) { propSetBounded_('CN_DEPARTMENT_EMAILS', JSON.stringify(v), { hint: 'remove a department' }); } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
      'Updated department emails (' + Object.keys(w.value).length + ' depts' + (w.merged ? ', merged with a change saved meanwhile' : '') + ')', callerEmp.email);
    return { success: true, value: w.value, stamp: w.stamp, merged: w.merged };
  } catch (err) { return { success: false, error: err.message }; }
}
function saveStateTaxRates(ratesJson, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!ratesJson || typeof ratesJson !== 'object') return { success: false, error: 'Invalid rates map.' };
    var keys = Object.keys(ratesJson);
    for (var i = 0; i < keys.length; i++) {
      var rate = parseFloat(ratesJson[keys[i]]);
      if (isNaN(rate) || rate < 0 || rate > 1) return { success: false, error: 'Invalid rate for ' + keys[i] + ': must be 0–1.' };
    }
    const w = adminCfgSave_('stateTaxRates', ratesJson, baseline, { merge: 'map', current: function () { return getStateTaxRates_(); },
      write: function (v) { propSetBounded_('CN_STATE_TAX_RATES', JSON.stringify(v), { hint: 'remove a state' }); } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
      'Updated state tax rates (' + Object.keys(w.value).length + ' states' + (w.merged ? ', merged with a change saved meanwhile' : '') + ')', callerEmp.email);
    return { success: true, value: w.value, stamp: w.stamp, merged: w.merged };
  } catch (err) { return { success: false, error: err.message }; }
}

// ── Compliance audit panel (manager-gated) ──────────────────────────────
function getOrCreateClientErrorsSheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(CLIENT_ERRORS_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(CLIENT_ERRORS_TAB);
    sheet.appendRow(sheetSafeRow_([
      `Timestamp (${tzAbbr_(CONFIG.TIMEZONE)})`,
      'EmployeeId', 'View', 'Source', 'Message', 'Stack',
    ]));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/** Rep-callable (requires getEmployeeInfo_), locked (INV-01 — it appends),
 *  append-only. Bounds every field server-side (the client truncates too, but
 *  a crafted RPC must not bloat cells) and rate-caps per rep via CacheService
 *  so an error loop can't flood the tab. Every rejection returns quietly —
 *  the beacon is fire-and-forget and must never surface its own failures. */
function recordClientError(payload) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false };
    const p = payload || {};
    const message = String(p.message || '').trim().substring(0, CLIENT_ERR_MSG_MAX);
    if (!message) return { success: false };
    const stack = String(p.stack || '').substring(0, CLIENT_ERR_STACK_MAX);
    const view = String(p.view || '').substring(0, 40);
    // 'errorState' (pre-pilot observability, operator 2026-08-13): the client
    // also beacons from errorStateHtml_ — the one choke point where a HANDLED
    // failure (server {error} response / RPC failure) becomes a warn card a
    // rep can see. Before this, only unhandled exceptions reached the tab.
    const source = (p.source === 'unhandledrejection' || p.source === 'errorState')
      ? p.source : 'onerror';
    // Approximate per-rep hourly rate cap. CacheService isn't atomic — close
    // enough for flood protection on a diagnostics (not audit) channel.
    const cache = CacheService.getScriptCache();
    const rateKey = 'client_err_rate:' + emp.id;
    const n = parseInt(cache.get(rateKey), 10) || 0;
    if (n >= CLIENT_ERR_RATE_MAX_PER_HOUR) return { success: false };
    cache.put(rateKey, String(n + 1), 3600);
    // Batch K (B) — USER lock, not the global script lock: this is a
    // fire-and-forget single-appendRow diagnostics log, and holding the ONE
    // script lock made punch/note writes queue behind error beacons. The
    // "user" lock is ONE lock for every rep (the app runs as the deployer —
    // cycle 26 F42), so it serialises every beacon, for the length of one
    // append; appendRow itself is atomic, and a rare first-touch tab-create
    // race just fails one best-effort call.
    const lock = LockService.getUserLock();
    lock.waitLock(15000);
    try {
      getOrCreateClientErrorsSheet_().appendRow(sheetSafeRow_([
        fmtDate_(new Date()) + ' ' + fmtTime_(new Date()),
        emp.id, view, source, message, stack,
      ]));
    } finally { lock.releaseLock(); }
    // Post-lock (the M-7 no-mail-in-lock rule): the spike alert may send an
    // email, so it runs only after the user lock is released. Best-effort —
    // the beacon's own success never depends on it.
    clientErrSpikeAlert_();
    return { success: true };
  } catch (e) {
    Logger.log('recordClientError failed: ' + e.message);
    return { success: false };
  }
}
/** Best-effort, post-lock. Counts beacons in a rolling CacheService window;
 *  at the threshold (and outside the cooldown) emails MANAGER_EMAILS a
 *  branded alert with the most recent distinct messages. Never throws. */
function clientErrSpikeAlert_() {
  try {
    const cache = CacheService.getScriptCache();
    const n = (parseInt(cache.get('client_err_spike_n'), 10) || 0) + 1;
    cache.put('client_err_spike_n', String(n), CLIENT_ERR_ALERT_WINDOW_SEC);
    if (n < CLIENT_ERR_ALERT_MIN) return;
    if (cache.get('client_err_spike_sent')) return;   // cooldown — one email per window
    cache.put('client_err_spike_sent', '1', CLIENT_ERR_ALERT_COOLDOWN_SEC);
    const recipients = getManagerEmails_();
    if (!recipients.length) return;
    // A small, bounded tail of the tab for the email body — distinct messages
    // only (metadata the beacon already minimized; never form values, INV-150).
    const P = CN_EMAIL_PALETTE;
    let rowsHtml = '', rowsText = '';
    try {
      const sheet = getAdpSS_().getSheetByName(CLIENT_ERRORS_TAB);
      if (sheet && sheet.getLastRow() >= 2) {
        const lastRow = sheet.getLastRow();
        const startRow = Math.max(2, lastRow - 30 + 1);
        const data = sheet.getRange(startRow, 1, lastRow - startRow + 1, 5).getValues();
        const seen = {};
        for (let i = data.length - 1; i >= 0 && Object.keys(seen).length < 5; i--) {
          const msg = String(data[i][4] || '').trim();
          if (!msg || seen[msg]) continue;
          seen[msg] = true;
          rowsHtml += '<li style="padding:3px 0;color:' + P.ink + ';font-size:13px;">' +
            '<span style="font-family:\'IBM Plex Mono\',monospace;font-size:11px;color:' + P.muted + ';">' +
            esc_(String(data[i][2] || '?')) + '</span> · ' + esc_(msg) + '</li>';
          rowsText += '  [' + String(data[i][2] || '?') + '] ' + msg + '\n';
        }
      }
    } catch (e) { /* body detail is best-effort — the alert still sends */ }
    const inner =
      '<p style="color:' + P.muted + ';font-size:13px;margin:0 0 10px;">' + n +
        ' client error(s) were reported in the last hour across the team&rsquo;s browsers. ' +
        'Most recent distinct messages:</p>' +
      (rowsHtml ? '<ul style="margin:0;padding-left:18px;">' + rowsHtml + '</ul>'
                : '<p style="color:' + P.muted + ';font-size:13px;margin:0;">(could not read the tab for detail)</p>') +
      '<p style="color:' + P.muted + ';font-size:12px;margin:12px 0 0;">Full detail: Manage &rarr; Admin &rarr; Automation Health &rarr; Client errors. ' +
        'At most one of these emails is sent per ' + Math.round(CLIENT_ERR_ALERT_COOLDOWN_SEC / 3600) + 'h.</p>';
    const htmlBody = buildBrandedEmailHtml_('Client errors are spiking', inner,
      { tone: 'danger', subLabel: 'Diagnostics',
        ctaUrl: safeWebAppUrl_('callNotesAdmin'), ctaLabel: 'Open Automation Health' });
    try {
      appSendMail_({
        to: recipients.join(','),
        subject: '⚠ UMS Team Tools — client errors spiking (' + n + ' in the last hour)',
        body: n + ' client error(s) in the last hour.\n\n' + rowsText +
          '\nFull detail: Manage → Admin → Automation Health → Client errors.',
        htmlBody: htmlBody,
      });
    } catch (e) {
      logDigestDelivery_('clientErrSpike', recipients, 'failed', n, e.message);   // E1 follow-ups
      throw e;
    }
    // The cooldown and the threshold are not logged — they decide per beacon,
    // and a row per beacon would bury the log; only a SEND decision is a row.
    logDigestDelivery_('clientErrSpike', recipients, 'sent', n, 'errors in the last hour');   // E1 follow-ups
  } catch (e) { Logger.log('clientErrSpikeAlert_ skipped: ' + e.message); }
}
function getOrCreateViewUsageSheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(VIEW_USAGE_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(VIEW_USAGE_TAB);
    sheet.appendRow(sheetSafeRow_([
      `Timestamp (${tzAbbr_(CONFIG.TIMEZONE)})`,
      'EmployeeId', 'View', 'Mode', 'BootTiming',
    ]));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < VIEW_USAGE_WIDTH) {
    // Trailing column added 2026-09-04 (boot timing) — the header self-heals
    // like CN_HEADERS; pre-existing rows read a blank cell (no timing).
    sheet.getRange(1, VIEW_USAGE_WIDTH).setValue(sheetSafe_('BootTiming'));
  }
  return sheet;
}
/** PURE (Node-pinned): the stored cell for a client-supplied timing object.
 *  Each phase → a whole non-negative ms count ≤ VIEW_USAGE_TIMING_MAX_MS, else
 *  dropped; nothing usable → '' (the row stays a plain view-enter row). */
function viewUsageTimingCell_(timing) {
  if (!timing || typeof timing !== 'object' || Array.isArray(timing)) return '';
  const out = {};
  let any = false;
  VIEW_USAGE_TIMING_KEYS.forEach(function (k) {
    // null/blank = "this phase was not measured" (the fallback send carries
    // view:null) — Number(null) is 0, which would record a confident 0 ms.
    if (timing[k] === null || timing[k] === undefined || timing[k] === '') return;
    const v = Number(timing[k]);
    if (!isFinite(v) || v < 0 || v > VIEW_USAGE_TIMING_MAX_MS) return;
    out[k] = Math.round(v);
    any = true;
  });
  return any ? JSON.stringify(out) : '';
}
/** Inverse of the cell writer — a blank/corrupt cell reads as no timing. */
function viewUsageTimingParse_(cell) {
  const raw = String(cell || '').trim();
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    return (o && typeof o === 'object') ? o : null;
  } catch (e) { return null; }
}
/** Rep-callable, USER-locked (the recordClientError reasoning — a telemetry
 *  append must never queue punch/note writes behind the ONE script lock),
 *  append-only, shape-validated + rate-capped. Fire-and-forget end to end. */
function recordViewEnter(viewKey, mode, timing) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false };
    const v = String(viewKey || '').trim();
    // Tab keys are ASCII identifiers; the server has no TOOLS registry (it is
    // client-side), so shape + length is the validation.
    if (!/^[A-Za-z][A-Za-z0-9]{1,39}$/.test(v)) return { success: false };
    const m = mode === 'compact' ? 'compact' : 'full';
    const cache = CacheService.getScriptCache();
    // The key names its clock hour (the Reference view recorder's shape,
    // Cycle 28 F12): the count was written back with a fresh hour on every
    // row, so for a rep who changed tabs at least once an hour it never
    // ended — it counted the working day, and past the limit their tabs went
    // unrecorded until an hour passed with none (FO-28-39). A cache that
    // cannot be read lets the row through uncounted, and a row that could not
    // be written is not counted.
    const rateKey = 'view_usage_rate:' + emp.id + ':' + Math.floor(Date.now() / 3600000);
    let n = 0, counted = true;
    try { n = parseInt(cache.get(rateKey), 10) || 0; } catch (_) { counted = false; }
    if (n >= VIEW_USAGE_RATE_MAX_PER_HOUR) return { success: false };
    const lock = LockService.getUserLock();
    lock.waitLock(15000);
    try {
      getOrCreateViewUsageSheet_().appendRow(sheetSafeRow_([
        fmtDate_(new Date()) + ' ' + fmtTime_(new Date()),
        emp.id, v, m, viewUsageTimingCell_(timing),
      ]));
    } finally { lock.releaseLock(); }
    if (counted) { try { cache.put(rateKey, String(n + 1), 7200); } catch (_) {} }
    return { success: true };
  } catch (e) {
    Logger.log('recordViewEnter failed: ' + e.message);
    return { success: false };
  }
}
/** PURE (Node-pinned): fold recovered usage events into per-view and per-rep
 *  aggregates. `events` = [{ts, empId, view, mode}] with ts already recovered
 *  to the as-written 'yyyy-MM-dd HH:mm:ss' form; cut7/cut30 are cutoff strings
 *  in the SAME tz+format, so lexicographic compare is chronological. */
function viewUsageAggregate_(events, cut7, cut30) {
  const byView = {}, reps7 = {}, reps30 = {}, byRep = {};
  const boot = { shell: [], state: [], view: [] };
  let n7 = 0, n30 = 0, boot7 = 0;
  (events || []).forEach(function (e) {
    if (!e || !e.ts || e.ts < cut30) return;
    // Boot timings ride the 7-day window only — a startup figure from a month
    // ago describes a build that may no longer be deployed.
    if (e.ts >= cut7 && e.timing && typeof e.timing === 'object') {
      let counted = false;
      VIEW_USAGE_TIMING_KEYS.forEach(function (k) {
        if (e.timing[k] === null || e.timing[k] === undefined || e.timing[k] === '') return;
        const v = Number(e.timing[k]);
        if (isFinite(v) && v >= 0) { boot[k].push(v); counted = true; }
      });
      if (counted) boot7++;
    }
    const v = String(e.view || '?');
    const r = String(e.empId || '?');
    if (!byView[v]) byView[v] = { view: v, n7: 0, n30: 0, reps: {} };
    byView[v].n30++; byView[v].reps[r] = true;
    n30++; reps30[r] = true;
    if (!byRep[r]) byRep[r] = { empId: r, n30: 0, viewCounts: {} };
    byRep[r].n30++;
    byRep[r].viewCounts[v] = (byRep[r].viewCounts[v] || 0) + 1;
    if (e.ts >= cut7) { byView[v].n7++; n7++; reps7[r] = true; }
  });
  const views = Object.keys(byView).map(function (v) {
    return { view: v, n7: byView[v].n7, n30: byView[v].n30, reps30: Object.keys(byView[v].reps).length };
  }).sort(function (a, b) { return b.n30 - a.n30 || a.view.localeCompare(b.view); });
  const reps = Object.keys(byRep).map(function (r) {
    const vc = byRep[r].viewCounts;
    let top = '', topN = 0;
    Object.keys(vc).forEach(function (v) { if (vc[v] > topN) { top = v; topN = vc[v]; } });
    return { empId: r, n30: byRep[r].n30, topView: top };
  }).sort(function (a, b) { return b.n30 - a.n30 || a.empId.localeCompare(b.empId); });
  const stat = function (arr) {
    if (!arr.length) return null;
    const a = arr.slice().sort(function (x, y) { return x - y; });
    const at = function (q) { return a[Math.min(a.length - 1, Math.max(0, Math.ceil(q * a.length) - 1))]; };
    const mid = a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
    return { n: a.length, median: Math.round(mid), p90: Math.round(at(0.9)) };
  };
  return {
    views: views,
    reps: reps,
    totals: { n7: n7, n30: n30, reps7: Object.keys(reps7).length, reps30: Object.keys(reps30).length },
    // Startup: per-phase median + p90 over the trailing 7 days (null = no
    // timed boot in the window — never a 0, INV-187).
    boot: { n7: boot7, shell: stat(boot.shell), state: stat(boot.state), view: stat(boot.view) },
  };
}
/** Admin-gated (INV-136 tier — an operator-priorities surface), read-only,
 *  bounded tail scan. Timestamps recover via normalizeAuditTs_ (same writer
 *  form as ClientErrors); a missing tab (nothing recorded yet) is an EMPTY
 *  aggregate, not an error. */
function getViewUsageStats() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const empty = viewUsageAggregate_([], '', '');
    const ss = getAdpSS_();
    const sheet = ss.getSheetByName(VIEW_USAGE_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { stats: empty, url: '' };
    let url = '';
    try { url = ss.getUrl() + '#gid=' + sheet.getSheetId(); } catch (e) {}
    const lastRow = sheet.getLastRow();
    const startRow = Math.max(2, lastRow - VIEW_USAGE_SCAN_MAX + 1);
    const data = sheet.getRange(startRow, 1, lastRow - startRow + 1, VIEW_USAGE_WIDTH).getValues();
    const events = [];
    for (let i = 0; i < data.length; i++) {
      const ts = normalizeAuditTs_(data[i][0]);
      if (!ts) continue;
      events.push({ ts: ts, empId: String(data[i][1]), view: String(data[i][2]), mode: String(data[i][3]),
                    timing: viewUsageTimingParse_(data[i][4]) });
    }
    const cut7 = Utilities.formatDate(new Date(Date.now() - 7 * 86400000), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    const cut30 = Utilities.formatDate(new Date(Date.now() - 30 * 86400000), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    return { stats: viewUsageAggregate_(events, cut7, cut30), url: url,
             truncated: (lastRow - 1) > VIEW_USAGE_SCAN_MAX };
  } catch (err) { return { error: err.message }; }
}
/** Bounded ClientErrors tail summary for the Automation Health panel.
 *  Read-only + best-effort — no tab yet (no error ever reported) reads as
 *  zero; timestamps recover via normalizeAuditTs_ (the writer uses the same
 *  'yyyy-MM-dd HH:mm:ss' CONFIG.TIMEZONE form as writeAuditLog_). */
function clientErrorsSummary_(mgrTz) {
  const out = { count: 0, last24h: 0, recent: [], windowDays: CLIENT_ERR_WINDOW_DAYS, url: '' };
  try {
    const ss = getAdpSS_();
    const sheet = ss.getSheetByName(CLIENT_ERRORS_TAB);
    if (!sheet) return out;
    try { out.url = ss.getUrl() + '#gid=' + sheet.getSheetId(); } catch (e) {}
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return out;
    const startRow = Math.max(2, lastRow - CLIENT_ERR_SCAN_MAX + 1);
    const data = sheet.getRange(startRow, 1, lastRow - startRow + 1, 5).getValues();
    const cutD = new Date();
    cutD.setDate(cutD.getDate() - out.windowDays);
    // Cycle-9 L-15: the cutoff must be formatted in the tz the rows are
    // STAMPED in (recordClientError writes fmtDate_/fmtTime_ = CONFIG.TIMEZONE)
    // — comparing IST-stamped dates against a manager-tz (CST) cutoff
    // over-included up to ~a day of older rows (the mixed-tz date-compare
    // class INV-92 normalizes the same way).
    const cutoff = fmtDateTz_(cutD, CONFIG.TIMEZONE);
    // Pre-pilot observability: a 24h count feeds automationProblems_ (health
    // dot + failure digest) at a threshold. Same tz-consistent lexicographic
    // compare — both sides are 'yyyy-MM-dd HH:mm:ss' in CONFIG.TIMEZONE.
    const cut24 = Utilities.formatDate(new Date(Date.now() - 24 * 3600000),
      CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    for (let i = data.length - 1; i >= 0; i--) {   // newest-first; append-only tab
      const tsRaw = normalizeAuditTs_(data[i][0]);
      // C6 (cycle 10): a blank/hand-mangled Timestamp cell normalizes to ''
      // (< cutoff), and the old `break` hid every OLDER-INDEXED row above it
      // from the panel with no signal. Skip the malformed row and keep
      // scanning; only a genuinely-older parsed date ends the tail walk.
      if (!tsRaw) continue;
      if (tsRaw.substring(0, 10) < cutoff) break;  // chronological — older rows follow
      out.count++;
      if (tsRaw >= cut24) out.last24h++;
      if (out.recent.length < 5) {
        out.recent.push({
          timestampMgr: convertAuditTs_(tsRaw, CONFIG.TIMEZONE, mgrTz),
          empId: String(data[i][1]),
          view: String(data[i][2]),
          message: String(data[i][4]),
        });
      }
    }
  } catch (e) {
    // A6 (cycle 22): a read that failed is not a quiet tab. The count stays 0
    // (nothing is invented) but `error` rides it, so the panel says "could not
    // read" instead of "no client-side errors reported".
    out.error = String(e.message || e);
    Logger.log('clientErrorsSummary_ skipped: ' + e.message);
  }
  return out;
}
/** Shared window resolver: Script Property first (non-empty wins), else the
 *  CONFIG fallback. 0 / negative / unparseable → 0 (disabled — never NaN). */
function retentionWindowDays_(propName, cfgVal) {
  const prop = PropertiesService.getScriptProperties().getProperty(propName);
  const raw = (prop != null && prop !== '') ? prop : (cfgVal || 0);
  const v = parseInt(raw, 10);
  return (isNaN(v) || v < 0) ? 0 : v;
}
function viewUsageRetentionDays_() { return retentionWindowDays_(VIEW_USAGE_RETENTION_PROP, CONFIG.VIEW_USAGE_RETENTION_DAYS); }
function clientErrRetentionDays_() { return retentionWindowDays_(CLIENT_ERR_RETENTION_PROP, CONFIG.CLIENT_ERR_RETENTION_DAYS); }
/** The one-line summary Storage Health shows on the ADP store row, so the two
 *  windows are visible where every other store's policy is (INV-186: unset is
 *  a FACT — "kept" — never a warning). */
function diagRetentionText_() {
  const vu = viewUsageRetentionDays_(), ce = clientErrRetentionDays_();
  return 'diagnostics tabs — ViewUsage ' + (vu > 0 ? vu + 'd purge' : 'kept') +
    ' · ClientErrors ' + (ce > 0 ? ce + 'd purge' : 'kept') +
    ' · DigestDeliveries ' + DIGEST_DELIVERY_RETENTION_DAYS + 'd purge';   // G3 (cycle 25 E1) — always on
}
/** Epoch ms of a diagnostics Timestamp cell. Both tabs are written
 *  'yyyy-MM-dd HH:mm:ss' in CONFIG.TIMEZONE (recordClientError /
 *  recordViewEnter); Sheets coerces the cell to a Date on read, which
 *  normalizeAuditTs_ recovers in the sheet's own tz. NULL on a blank or
 *  unparseable cell — such a row is never "old" and is NEVER deleted (the
 *  parseRetentionDateMs_ fail-safe). */
function diagTsMs_(cell) {
  const s = normalizeAuditTs_(cell);
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return null;
  try { return Utilities.parseDate(s, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime(); }
  catch (e) { return null; }
}
/** PURE (Node-pinned): 1-based sheet row indices, any order, duplicates
 *  tolerated → contiguous runs [{start, count}] sorted DESCENDING by start, so
 *  deleting them in order never shifts a run still to be deleted. One
 *  deleteRows per run instead of one deleteRow per row: the tabs are
 *  append-only, so the purgeable rows are one long prefix and a 2000-row run
 *  is ONE call (~0.5s per row otherwise — the INV-153 lock-starvation class). */
function contiguousRowRunsDesc_(rowIdxs) {
  const seen = {};
  const sorted = (rowIdxs || []).map(Number).filter(function (n) {
    if (!isFinite(n) || n < 1 || seen[n]) return false;
    seen[n] = true; return true;
  }).sort(function (a, b) { return a - b; });
  const runs = [];
  sorted.forEach(function (n) {
    const last = runs[runs.length - 1];
    if (last && n === last.start + last.count) last.count++;
    else runs.push({ start: n, count: 1 });
  });
  return runs.reverse();
}
/** Delete rows of `sheet` whose column-A stamp is older than cutoffMs —
 *  OLDEST first (append order), at most `budget` rows. Returns
 *  {removed, hitCap}. Caller holds the lock. */
/** PURE (Node-pinned) — FQ2 (cycle 26): which purge hit its per-run cap, and
 *  THAT cap. The note named the shared diagnostics budget whichever tab hit —
 *  the activity log has its own, three times larger, so "hitPerRunCap=2000"
 *  was written for a run that had removed 6000 activity rows. `hits` is
 *  [{name, hit, cap}]; tabs sharing one budget are named together. */
function diagPurgeCapNote_(hits) {
  var by = {}, order = [];
  (hits || []).forEach(function (h) {
    if (!h || !h.hit) return;
    var k = String(h.cap);
    if (!by[k]) { by[k] = []; order.push(k); }
    by[k].push(h.name);
  });
  return order.map(function (k) { return by[k].join('+') + ':' + k; }).join(',');
}
function diagPurgeTab_(sheet, cutoffMs, budget) {
  const out = { removed: 0, hitCap: false };
  if (!sheet || !(budget > 0)) return out;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return out;
  const col = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  const idx = [];
  for (let i = 0; i < col.length && idx.length < budget; i++) {
    const ms = diagTsMs_(col[i][0]);
    if (ms !== null && ms < cutoffMs) idx.push(i + 2);
  }
  if (!idx.length) return out;
  // Sheets REFUSES to delete every non-frozen row of a grid ("not possible to
  // delete all non-frozen rows" — the archive mover's spare-row guard and the
  // _clearTestCallNotes lesson). A window that covers the whole tab would
  // throw on the last run; keep one spare row so the final delete is never
  // "all non-frozen rows".
  if (idx.length >= sheet.getMaxRows() - 1) sheet.insertRowAfter(sheet.getMaxRows());
  contiguousRowRunsDesc_(idx).forEach(function (r) { sheet.deleteRows(r.start, r.count); });
  out.removed = idx.length;
  out.hitCap = idx.length >= budget;
  return out;
}
// ── G3 (cycle 25 E1): the digest delivery log ─────────────────────────────
// One row per manager per digest run (DIGEST_DELIVERY_HEADERS), PHI-free by
// construction — see the constants. Rows past DIGEST_DELIVERY_RETENTION_DAYS
// go in the nightly diagnostics purge.
function getOrCreateDigestDeliveriesSheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(DIGEST_DELIVERIES_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(DIGEST_DELIVERIES_TAB);
    sheet.appendRow(sheetSafeRow_(DIGEST_DELIVERY_HEADERS.map(function (h, i) {
      return i === 0 ? `Timestamp (${tzAbbr_(CONFIG.TIMEZONE)})` : h;
    })));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/** PURE (Node-pinned): the rows one digest decision writes — one per distinct
 *  recipient, lowercased. An unknown status is recorded as `failed` (never as
 *  a delivery); a count that is not a whole non-negative number is blank,
 *  never 0 (g114 — a zero a reader could reach two ways). */
function digestDeliveryRows_(digest, recipients, status, items, reason, stamp) {
  const st = DIGEST_DELIVERY_STATUSES.indexOf(status) >= 0 ? status : 'failed';
  const n = (typeof items === 'number' && isFinite(items) && items >= 0) ? Math.round(items) : '';
  const why = String(reason || '').replace(/\s+/g, ' ').trim().slice(0, DIGEST_DELIVERY_REASON_MAX);
  const seen = {};
  return (Array.isArray(recipients) ? recipients : [recipients])
    .map(function (r) { return String(r || '').trim().toLowerCase(); })
    .filter(function (r) { if (!r || seen[r]) return false; seen[r] = true; return true; })
    .map(function (r) { return [stamp, String(digest || ''), r, st, n, why]; });
}
/** Best-effort and NEVER throws — a digest's delivery must not depend on its
 *  own log. Takes NO lock: it runs from inside jobs (a helper inside a job's
 *  path never re-takes the script lock — A8), and appendRow is atomic. A row
 *  that could not be written is the view's stated limit, not a delivery. */
function logDigestDelivery_(digest, recipients, status, items, reason) {
  try {
    const rows = digestDeliveryRows_(digest, recipients, status, items, reason,
      fmtDate_(new Date()) + ' ' + fmtTime_(new Date()));
    if (!rows.length) return 0;
    const sheet = getOrCreateDigestDeliveriesSheet_();
    rows.forEach(function (row) { sheet.appendRow(sheetSafeRow_(row)); });
    return rows.length;
  } catch (e) {
    Logger.log('logDigestDelivery_(' + digest + ') failed: ' + e.message);
    noteDigestDeliveryWriteFailure_(e);   // E1 follow-ups: a lost row is counted, so the panel can say so
    return 0;
  }
}
/** E1 follow-ups (cycle 25) — counts a delivery row that could not be written
 *  (DIGEST_DELIVERY_FAIL_PROP). Best-effort and lock-free like its caller (A8):
 *  a lost increment under a race undercounts a counter that only has to be
 *  non-zero to be shown. Never throws. */
function noteDigestDeliveryWriteFailure_(err) {
  try {
    const props = PropertiesService.getScriptProperties();
    let rec = null;
    try { rec = JSON.parse(props.getProperty(DIGEST_DELIVERY_FAIL_PROP)); } catch (_) {}
    if (!rec || typeof rec !== 'object') rec = { count: 0, firstMs: Date.now() };
    rec.count = (Number(rec.count) || 0) + 1;
    rec.lastMs = Date.now();
    rec.lastError = String((err && err.message) || err || '').slice(0, 200);
    propSetBounded_(DIGEST_DELIVERY_FAIL_PROP, JSON.stringify(rec), { mode: 'degrade', shrink: propShrinkStripFields_(['lastError']) });
  } catch (e) { /* best-effort — the Logger line above is the floor */ }
}
/** PURE (Node-pinned): the write-failure record as the panel shows it — only
 *  when its latest failure falls inside the view window; else null. */
function digestDeliveryWriteFailuresView_(raw, cutoffMs) {
  let rec = null;
  try { rec = JSON.parse(raw); } catch (_) { return null; }
  if (!rec || typeof rec !== 'object') return null;
  const last = Number(rec.lastMs), n = Number(rec.count);
  if (!(n > 0) || !isFinite(last) || last < cutoffMs) return null;
  return { count: n, lastMs: last, lastError: String(rec.lastError || '') };
}
/** PURE (Node-pinned): the Admin view of the raw tab rows — inside the window
 *  (a stamp that will not parse is KEPT, never silently dropped), newest
 *  first. `at` is shown as written; a Sheets-coerced Date stamp (g11) is
 *  normalised the way every diagnostics read is. */
function digestDeliveriesView_(rows, cutoffMs) {
  const out = [];
  (rows || []).forEach(function (r) {
    if (!r || !String(r[1] || '').trim()) return;
    const ms = diagTsMs_(r[0]);
    if (ms !== null && ms < cutoffMs) return;
    const n = Number(r[4]);
    out.push({ at: normalizeAuditTs_(r[0]), ms: ms, digest: String(r[1]).trim(), recipient: String(r[2] || '').trim(),
      status: DIGEST_DELIVERY_STATUSES.indexOf(String(r[3]).trim()) >= 0 ? String(r[3]).trim() : 'failed',
      items: (r[4] === '' || r[4] === null || !isFinite(n)) ? null : n, reason: String(r[5] || '') });
  });
  return out.reverse();
}
/** G3 — ADMIN-gated read of the delivery log (Manage → Admin → System).
 *  `{rows, days, retentionDays, truncated, missing}` or `{error}`. `missing`
 *  = no digest has written since this shipped; `truncated` = the tail scan
 *  stopped inside the window, so older rows exist that were not read (g152). */
function getDigestDeliveries(opts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    let days = parseInt(opts && opts.days, 10);
    if (!(days >= 1)) days = DIGEST_DELIVERY_VIEW_DAYS;
    days = Math.min(days, DIGEST_DELIVERY_RETENTION_DAYS);
    const cutoff = Date.now() - days * 86400000;
    // E1 follow-ups: the labels ride the payload (the client keeps no copy),
    // and a row that could not be written inside the window is named.
    let failRaw = null;
    try { failRaw = PropertiesService.getScriptProperties().getProperty(DIGEST_DELIVERY_FAIL_PROP); } catch (_) {}
    const base = { rows: [], days: days, retentionDays: DIGEST_DELIVERY_RETENTION_DAYS, truncated: false, missing: false,
                   labels: DIGEST_DELIVERY_LABELS, writeFailures: digestDeliveryWriteFailuresView_(failRaw, cutoff) };
    const sheet = getAdpSS_().getSheetByName(DIGEST_DELIVERIES_TAB);
    if (!sheet) { base.missing = true; return base; }
    const last = sheet.getLastRow();
    if (last < 2) return base;
    const start = Math.max(2, last - DIGEST_DELIVERY_SCAN_MAX + 1);
    const vals = sheet.getRange(start, 1, last - start + 1, DIGEST_DELIVERY_HEADERS.length).getValues();
    base.rows = digestDeliveriesView_(vals, cutoff);
    if (start > 2) {
      const firstMs = diagTsMs_(vals[0][0]);
      base.truncated = firstMs === null || firstMs >= cutoff;
    }
    return base;
  } catch (err) {
    return { error: err.message };
  }
}
/** Daily diagnostics purge (trigger #20). ViewUsage and ClientErrors purge
 *  only while their windows are set (default 0, kept); the DigestDeliveries
 *  log (G3, cycle 25 E1) always keeps DIGEST_DELIVERY_RETENTION_DAYS, and the
 *  Reference search signal (G4, cycle 25 E6 — on the KB store) always keeps
 *  KB_SEARCH_SIGNAL_DAYS, so the
 *  job runs every night and writes its counts-only audit row every night. Its
 *  outcome is recorded by runAutomationJob_ (ST2): a throw stamps
 *  AUTOMATION_LAST_ERRORS (the F4 rule), a clean run clears it. */
function purgeOldDiagnostics() {
  assertManagerCaller_('purgeOldDiagnostics');
  return runAutomationJob_('DiagnosticsPurge', function () {
    const vuDays = viewUsageRetentionDays_(), ceDays = clientErrRetentionDays_();
    const ddDays = DIGEST_DELIVERY_RETENTION_DAYS;
    const ss = getAdpSS_();
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let vu = { removed: 0, hitCap: false }, ce = { removed: 0, hitCap: false }, dd = { removed: 0, hitCap: false };
    let ks = { removed: 0, hitCap: false }, ksError = '';
    let al = { removed: 0, hitCap: false, condensed: 0 }, alError = '';
    try {
      let budget = DIAG_PURGE_MAX_ROWS_PER_RUN;
      if (vuDays) {
        vu = diagPurgeTab_(ss.getSheetByName(VIEW_USAGE_TAB), Date.now() - vuDays * 86400000, budget);
        budget -= vu.removed;
      }
      if (ceDays) {
        ce = diagPurgeTab_(ss.getSheetByName(CLIENT_ERRORS_TAB), Date.now() - ceDays * 86400000, budget);
        budget -= ce.removed;
      }
      dd = diagPurgeTab_(ss.getSheetByName(DIGEST_DELIVERIES_TAB), Date.now() - ddDays * 86400000, budget);
      budget -= dd.removed;
      // Batch G: the app-activity record is CONDENSED (one summary row per
      // rep per finished day, kept) and only then purged past
      // ACTIVITY_LOG_DAYS — on its own budget. A failed condense purges
      // nothing and makes the run partial, named.
      try { al = activityLogCondenseAndPurge_(ss, Date.now()); }
      catch (eA) { alError = String(eA.message || eA); }
      // E6: the search signal lives on the KB store. One that cannot be opened
      // is a PARTIAL run, named — the 90-day promise is not being kept (g53);
      // a store with no signal tab has nothing to purge.
      try {
        const kbSs = getKbSS_();
        ks = diagPurgeTab_(kbSs.getSheetByName(KB_SEARCH_SIGNAL_TAB), Date.now() - KB_SEARCH_SIGNAL_DAYS * 86400000, budget);
        // HB1.4: the handbook app's searches keep the same 90 days.
        const ksHb = diagPurgeTab_(kbSs.getSheetByName(KB_SEARCH_SIGNAL_HB_TAB), Date.now() - KB_SEARCH_SIGNAL_DAYS * 86400000, budget - ks.removed);
        ks = { removed: ks.removed + ksHb.removed, hitCap: ks.hitCap || ksHb.hitCap };
      } catch (e) { ksError = String(e.message || e); }
    } finally {
      lock.releaseLock();
    }
    // FO-26-49: the handbook's copy of the company holidays (and its search
    // settings), refreshed nightly — written only when it changed.
    const hbMirrored = kbMirrorSearchConfig_();
    const capped = vu.hitCap || ce.hitCap || dd.hitCap || ks.hitCap || al.hitCap;
    writeAuditLog_(_SYSTEM_AUDIT_EMP_, 'DiagnosticsPurge', '', '', false, 0,
      `viewUsageDays=${vuDays}; clientErrDays=${ceDays}; digestDeliveryDays=${ddDays}; viewUsageRemoved=${vu.removed}; clientErrorsRemoved=${ce.removed}; digestDeliveriesRemoved=${dd.removed}` +
      `; activityLogDays=${ACTIVITY_LOG_DAYS}; activityDaysCondensed=` + (alError ? 'not run' : al.condensed) + `; activityLogRemoved=${al.removed}` +
      `; searchSignalDays=${KB_SEARCH_SIGNAL_DAYS}; searchSignalRemoved=` + (ksError ? 'not run' : ks.removed) +
      (capped ? '; hitPerRunCap=' + diagPurgeCapNote_([
        { name: 'ViewUsage', hit: vu.hitCap, cap: DIAG_PURGE_MAX_ROWS_PER_RUN }, { name: 'ClientErrors', hit: ce.hitCap, cap: DIAG_PURGE_MAX_ROWS_PER_RUN },
        { name: 'DigestDeliveries', hit: dd.hitCap, cap: DIAG_PURGE_MAX_ROWS_PER_RUN }, { name: 'KbSearchSignal', hit: ks.hitCap, cap: DIAG_PURGE_MAX_ROWS_PER_RUN },
        { name: 'ActivityLog', hit: al.hitCap, cap: ACTIVITY_LOG_PURGE_MAX_PER_RUN }]) : ''));
    Logger.log(`purgeOldDiagnostics: removed ${vu.removed} ViewUsage + ${ce.removed} ClientErrors + ${dd.removed} DigestDeliveries + ${al.removed} ActivityLog + ${ks.removed} KbSearchSignal row(s); condensed ${al.condensed} activity day(s)` +
      (capped ? ' (per-run cap hit — the backlog drains over successive runs)' : '') + (ksError ? ' — the KB store could not be opened: ' + ksError : '') +
      (alError ? ' — the activity log was not condensed (nothing of it purged): ' + alError : '') + '.');
    const partial = [];
    if (ksError) partial.push({ what: 'the search signal was not purged — the KB store could not be opened: ' + ksError, name: 'KbSearchSignal' });
    if (alError) partial.push({ what: 'the activity log was not condensed, so none of it was purged: ' + alError, name: 'ActivityLog' });
    if (!hbMirrored) partial.push({ what: 'the handbook app\'s copy of the company holidays was not written (KbSearchConfig) — its reminders fall back to weekdays after a week', name: 'KbSearchConfig' });
    return { success: true, viewUsageRemoved: vu.removed, clientErrorsRemoved: ce.removed, digestDeliveriesRemoved: dd.removed,
             searchSignalRemoved: ks.removed, activityLogRemoved: al.removed, activityDaysCondensed: al.condensed,
             outcome: partial.length ? automationOutcome_('partial', partial.map(function (p) { return p.what; }).join('; '), partial.map(function (p) { return p.name; }))
                                     : automationOutcome_('ok') };
  });
}

// ── Automation Health (Admin tab) ────────────────────────────────────────
// Operationalizes the "monitor AuditLog for PersonalSheetSyncFail" gotcha and
// the silent-degradation posture: one manager-gated, read-only aggregate that
// surfaces (a) personal-sheet sync failures, (b) CDR reachability / column
// drift / roster↔agent name mismatches, and (c) the last-seen audit row per
// automation job — so a missing trigger or a drifting external sheet shows up
// in the Admin tab instead of only in Logger / the raw AuditLog.
/** A8 (cycle 22) — the AUTOMATION_LAST_ERRORS map is a read-modify-write, and
 *  two jobs failing together (the 8am group) could drop each other's stamp — a
 *  lost failure report, the F4 silence again. Serialised on the USER lock, not
 *  the script lock: every caller is a trigger handler, often in a catch block
 *  that still HOLDS the script lock, and re-acquiring then releasing that lock
 *  here would release the job's own lock early. Every stamping handler runs as
 *  the one installer, so the user lock serialises them all. Fail-OPEN on
 *  contention: a stamp written without the lock beats a stamp never written. */
function withAutomationErrorLock_(fn) {
  let lock = null, locked = false;
  try { lock = LockService.getUserLock(); locked = lock.tryLock(3000); } catch (_) {}
  try { return fn(); }
  finally { if (locked) { try { lock.releaseLock(); } catch (_) {} } }
}
function stampAutomationError_(job, message, extra) {
  withAutomationErrorLock_(function () { stampAutomationErrorUnlocked_(job, message, extra); });
}
function stampAutomationErrorUnlocked_(job, message, extra) {
  try {
    const props = PropertiesService.getScriptProperties();
    let map = {};
    try { map = JSON.parse(props.getProperty(AUTOMATION_ERROR_PROP)) || {}; } catch (_) {}
    if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
    map[job] = { at: fmtDate_(new Date()) + ' ' + fmtTime_(new Date()),
                 message: String(message || '').slice(0, 300) };
    // ST2 (cycle 25 E1): a PARTIAL run says so, and names what it skipped.
    if (extra && extra.status === 'partial') map[job].status = 'partial';
    if (extra && Array.isArray(extra.skipped) && extra.skipped.length) {
      map[job].skipped = extra.skipped.slice(0, AUTOMATION_OUTCOME_SKIPPED_MAX).map(function (n) { return String(n).slice(0, 60); });
    }
    propSetBounded_(AUTOMATION_ERROR_PROP, JSON.stringify(map), { mode: 'degrade', shrink: propShrinkDropOldest_ });   // Q1 — drops the OLDEST stamped job first
  } catch (e) { /* best-effort — never break the job's own error path */ }
}
function clearAutomationError_(job) {
  withAutomationErrorLock_(function () { clearAutomationErrorUnlocked_(job); });
}
function clearAutomationErrorUnlocked_(job) {
  try {
    const props = PropertiesService.getScriptProperties();
    let map = {};
    try { map = JSON.parse(props.getProperty(AUTOMATION_ERROR_PROP)) || {}; } catch (_) {}
    if (!map || typeof map !== 'object' || Array.isArray(map) || !map[job]) return;
    delete map[job];
    propSetBounded_(AUTOMATION_ERROR_PROP, JSON.stringify(map), { mode: 'degrade', shrink: propShrinkDropOldest_ });
  } catch (e) { /* best-effort */ }
}
/** ST2 (cycle 25 E1) — the run-outcome contract (AUTOMATION_OUTCOME_STATUSES
 *  holds the rule). A job body RETURNS one of these; it never stamps or clears
 *  its key by hand. `skipped` names what a partial run left undone. */
function automationOutcome_(status, message, skipped) {
  return { status: status, message: String(message || ''),
           skipped: (Array.isArray(skipped) ? skipped : []).map(String) };
}
/** PURE: a valid outcome has a known status, and a stamping one says why. */
function automationOutcomeValid_(o) {
  if (!o || typeof o !== 'object' || AUTOMATION_OUTCOME_STATUSES.indexOf(o.status) < 0) return false;
  if ((o.status === 'partial' || o.status === 'failed') && !String(o.message || '').trim()) return false;
  return true;
}
/** The ONE recorder: ok clears the job's key, partial and failed stamp it,
 *  idle leaves it as it is. An invalid outcome is recorded as a failure — a
 *  job that cannot say how it went has not gone well. Returns what it recorded. */
function recordAutomationOutcome_(key, outcome) {
  let o = outcome;
  if (!automationOutcomeValid_(o)) {
    o = automationOutcome_('failed', 'the job ended without a valid run outcome (a code defect — every automation job must return one through runAutomationJob_)');
  }
  if (o.status === 'ok') clearAutomationError_(key);
  else if (o.status === 'partial' || o.status === 'failed') {
    stampAutomationError_(key, o.message, { status: o.status, skipped: o.skipped });
  }
  return o;
}
/** Runs a job body under the contract: an unexpected throw is a failed run
 *  (logged, recorded, and returned as {success:false, error} — the shape the
 *  handlers' catch blocks used to return), and the result carries `outcome`
 *  beside the job's own fields, which every caller keeps reading. The caller
 *  gates FIRST (assertManagerCaller_) — a refused caller records nothing. */
function runAutomationJob_(key, body) {
  let res;
  try {
    res = body();
  } catch (err) {
    const msg = (err && err.message) ? err.message : String(err);
    Logger.log(key + ' failed: ' + msg);
    res = { success: false, error: msg, outcome: automationOutcome_('failed', msg) };
  }
  if (!res || typeof res !== 'object') res = {};
  res.outcome = recordAutomationOutcome_(key, res.outcome);
  return res;
}
/** A1 (cycle 22) — the run ledger: each automation action's last run, stamped
 *  beside the action's audit row. Since the Script Property consolidation
 *  (operator 2026-11-02) every action shares ONE property,
 *  AUTOMATION_RUNS = {action: {ts, notes}} — a read-modify-write, so it
 *  is serialised on the A8 user lock (withAutomationErrorLock_: every stamping
 *  job runs as the trigger installer, and none of the user-lock holders writes
 *  an automation audit row, so the lock is never taken twice). Fail-open on
 *  contention, like the error map: a stamp written without the lock beats one
 *  never written, and a lost one leaves the AuditLog tail to answer, as before
 *  the ledger. Best-effort, like every stamp. */
function automationRunKey_(action) { return AUTOMATION_RUN_PROP_PREFIX + String(action || ''); }
/** PURE (Node-pinned) — a stored run-ledger value as a map; anything else is
 *  an empty ledger (a stamp is never written on top of an unreadable one
 *  without starting it afresh, which costs one job's stamp at most). */
function automationRunLedgerParse_(str) {
  let m = null;
  try { m = JSON.parse(str || 'null'); } catch (_) { m = null; }
  return (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
}
/** PURE (Node-pinned) — is run stamp `a` newer than `b`? The stamps are
 *  writeAuditLog_'s 'yyyy-MM-dd HH:mm:ss' (CONFIG.TIMEZONE), which order as
 *  text; a well-formed stamp beats a malformed one, and a missing one loses. */
function automationRunNewer_(a, b) {
  const re = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
  const ta = String((a && a.ts) || ''), tb = String((b && b.ts) || '');
  if (!re.test(ta)) return false;
  if (!re.test(tb)) return true;
  return ta > tb;
}
/** Degrade shrinker for the run ledger (Q1): strips the OLDEST stamp's notes
 *  first, then drops the oldest stamps — the newest run is the one worth
 *  keeping. Ten jobs with 300-character notes sit near 4KB, so this is a
 *  backstop. Pure. */
function propShrinkRunLedger_(str, max) {
  const map = automationRunLedgerParse_(str);
  const cap = (typeof max === 'number' && max > 0) ? max : PROP_VALUE_MAX;
  const order = Object.keys(map).sort(function (a, b) {
    const sa = String((map[a] && map[a].ts) || ''), sb = String((map[b] && map[b].ts) || '');
    return sa < sb ? -1 : sa > sb ? 1 : (a < b ? -1 : 1);
  });
  for (let i = 0; i < order.length; i++) {
    if (map[order[i]] && map[order[i]].notes) {
      map[order[i]] = { ts: String(map[order[i]].ts || ''), notes: '' };
      const next = JSON.stringify(map);
      if (utf8Len_(next) <= cap) return next;
    }
  }
  for (let i = 0; i < order.length; i++) {
    delete map[order[i]];
    if (!Object.keys(map).length) return null;
    const next = JSON.stringify(map);
    if (utf8Len_(next) <= cap) return next;
  }
  return null;
}
function stampAutomationRun_(action, ts, notes) {
  withAutomationErrorLock_(function () {
    try {
      const props = PropertiesService.getScriptProperties();
      const map = automationRunLedgerParse_(props.getProperty(AUTOMATION_RUN_LEDGER_PROP));
      map[String(action || '')] = { ts: String(ts || ''), notes: String(notes || '').slice(0, 300) };
      propSetBounded_(AUTOMATION_RUN_LEDGER_PROP, JSON.stringify(map), { mode: 'degrade', shrink: propShrinkRunLedger_ });
    } catch (e) { /* best-effort — the audit row itself already landed */ }
  });
}
/** PURE (Node-pinned) — {action: {ts, notes}} from the ledger value and every
 *  Script Property (`props`), whose AUTOMATION_RUN_<action> keys are the legacy
 *  copy: per action the NEWER stamp (automationRunNewer_). Only the actions in
 *  `actions` are read. `legacy` names the legacy keys still there. */
function automationRunLedgerCombine_(ledgerStr, props, actions) {
  const out = { byAction: {}, legacy: [] };
  const map = automationRunLedgerParse_(ledgerStr);
  const p = props || {};
  (actions || []).forEach(function (a) {
    let best = null;
    const fromLedger = map[a];
    if (fromLedger && typeof fromLedger === 'object' && fromLedger.ts) best = fromLedger;
    const key = automationRunKey_(a);
    if (Object.prototype.hasOwnProperty.call(p, key)) {
      out.legacy.push(key);
      const v = automationRunLedgerParse_(p[key]);
      if (v.ts && (!best || automationRunNewer_(v, best))) best = v;
    }
    if (best) out.byAction[a] = { ts: String(best.ts), notes: String(best.notes || '') };
  });
  return out;
}
/** {action: {ts, notes}} for every action that has stamped the ledger. A job
 *  missing here has not run since the ledger shipped (the tail scan covers it). */
function readAutomationRunLedger_() {
  let all;
  try { all = PropertiesService.getScriptProperties().getProperties() || {}; } catch (e) { return {}; }
  return automationRunLedgerCombine_(all[AUTOMATION_RUN_LEDGER_PROP], all, AUTOMATION_AUDIT_ACTIONS).byAction;
}
/** Script Property consolidation — fold every legacy AUTOMATION_RUN_<action>
 *  key into the one ledger (the newer stamp wins), READ IT BACK, and delete
 *  each key whose stamp the ledger now holds at least as new. Anything not
 *  verified is kept and named; it stays readable beside the ledger. */
function moveAutomationRunsToLedger_() {
  const props = PropertiesService.getScriptProperties();
  const out = { found: 0, moved: 0, kept: [] };
  let legacy = [];
  withAutomationErrorLock_(function () {
    const all = props.getProperties() || {};
    const c = automationRunLedgerCombine_(all[AUTOMATION_RUN_LEDGER_PROP], all, AUTOMATION_AUDIT_ACTIONS);
    legacy = c.legacy;
    out.found = legacy.length;
    if (!legacy.length) return;
    const map = automationRunLedgerParse_(all[AUTOMATION_RUN_LEDGER_PROP]);
    Object.keys(c.byAction).forEach(function (a) { map[a] = c.byAction[a]; });
    propSetBounded_(AUTOMATION_RUN_LEDGER_PROP, JSON.stringify(map), { mode: 'degrade', shrink: propShrinkRunLedger_ });
    const back = automationRunLedgerParse_(props.getProperty(AUTOMATION_RUN_LEDGER_PROP));
    legacy.forEach(function (key) {
      const a = key.slice(AUTOMATION_RUN_PROP_PREFIX.length);
      const was = automationRunLedgerParse_(all[key]);
      const now = back[a];
      if (was.ts && !(now && now.ts && !automationRunNewer_(was, now))) {
        out.kept.push(key + ' — the ledger read back does not hold its run');
        return;
      }
      props.deleteProperty(key);
      out.moved++;
    });
  });
  return out;
}
/** Script Property consolidation (operator 2026-11-02) — the one-time move,
 *  run from the Apps Script editor by the script owner: the PTO accrual side
 *  ledger's per-rep keys into the PtoAccrualLedger tab, and the per-job
 *  AUTOMATION_RUN_<action> keys into AUTOMATION_RUNS. Each copy is READ
 *  BACK before its key is deleted, and a key that does not verify is kept and
 *  named (both readers still read it, so keeping it loses nothing). Safe to
 *  run again: a second run finds nothing to move. Logs and returns the report;
 *  one counts-only audit row. */
function moveLedgersOutOfScriptProperties() {
  assertManagerCaller_('moveLedgersOutOfScriptProperties');
  if (!callerIsScriptOwner_()) {
    throw new Error('moveLedgersOutOfScriptProperties runs from the Apps Script editor as the script owner — not from the browser. Nothing was changed.');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const report = { pto: null, runs: null };
  try {
    try { report.pto = moveAccrualLedgerToTab_(); }
    catch (e) { report.pto = { found: 0, moved: 0, kept: [], error: String((e && e.message) || e) }; }
    try { report.runs = moveAutomationRunsToLedger_(); }
    catch (e) { report.runs = { found: 0, moved: 0, kept: [], error: String((e && e.message) || e) }; }
  } finally { lock.releaseLock(); }
  const line = function (label, r) {
    return label + ': ' + r.moved + ' of ' + r.found + ' moved' +
      (r.kept.length ? '; KEPT ' + r.kept.length + ' — ' + r.kept.join('; ') : '') +
      (r.error ? '; FAILED before anything was deleted — ' + r.error : '');
  };
  Logger.log(line('PTO accrual ledger → ' + PTO_ACCRUAL_LEDGER_TAB + ' tab', report.pto));
  Logger.log(line('Automation runs → ' + AUTOMATION_RUN_LEDGER_PROP, report.runs));
  writeAuditLog_({ id: 'SYSTEM', name: 'System', email: '' }, 'ScriptPropertyLedgerMove', fmtDate_(new Date()), '', false, 0,
    'pto=' + report.pto.moved + '/' + report.pto.found + ' runs=' + report.runs.moved + '/' + report.runs.found +
    ' kept=' + (report.pto.kept.length + report.runs.kept.length) +
    ((report.pto.error || report.runs.error) ? ' failed=1' : ''));
  return report;
}
/** F2 (cycle 26) — THE one builder of a job's last-run record, from its stored
 *  stamp ('yyyy-MM-dd HH:mm:ss', written in CONFIG.TIMEZONE): `ms` the run's
 *  time, `ym` its MONTH in the manager's timezone, `timestampMgr` the DISPLAY
 *  string ("Nov 1, 6:02 PM"). "Ran this month" is decided on `ym`. It used to
 *  be decided on `timestampMgr` — tested for a '2026-11' prefix it can never
 *  have — so the monthly accrual line read "has not run this month" from the
 *  3rd to month end, every month, beside a credit that had been paid. An
 *  unparseable stamp gives ms null and ym '' (unknown — never "this month",
 *  never "another month"). Never throws. */
function automationRunRecord_(tsRaw, mgrTz, notes) {
  let ms = null;
  try { ms = Utilities.parseDate(String(tsRaw), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime(); } catch (_) { ms = null; }
  if (!isFinite(ms)) ms = null;
  let ym = '';
  if (ms) { try { ym = Utilities.formatDate(new Date(ms), mgrTz, 'yyyy-MM'); } catch (_) { ym = ''; } }
  return { timestampMgr: convertAuditTs_(tsRaw, CONFIG.TIMEZONE, mgrTz), ms: ms, ym: ym, notes: notes };
}
/** PURE-ish (the record builder is passed — automationRunRecord_) — folds the
 *  run ledger into the tail scan's {action: last} map IN PLACE. The NEWER run
 *  wins, so a ledger stamp never hides a later tail row and vice versa; an
 *  unparseable ledger stamp never displaces a tail row that parsed. */
function automationLastRunMerge_(byAction, ledger, build) {
  Object.keys(ledger || {}).forEach(function (a) {
    const rec = build(ledger[a].ts, ledger[a].notes);
    const tail = byAction[a];
    if (tail && (!rec.ms || (tail.ms && tail.ms >= rec.ms))) return;
    rec.source = 'ledger';
    byAction[a] = rec;
  });
  return byAction;
}
/** PURE — does the AuditLog window that was actually read reach back to the
 *  start of `monthPrefix` ('yyyy-MM', manager tz)? A complete scan always
 *  does; a truncated one does only when its OLDEST row predates the 1st. When
 *  it does not, "no row this month" is UNKNOWN, not "did not run" (A1). */
function auditWindowCoversMonth_(win, monthPrefix) {
  if (!win || win.complete) return true;
  const start = String(win.startMgr || '');
  return !!start && start < String(monthPrefix || '') + '-01';
}
/** PURE — does the AuditLog window read reach back more than `staleHours`
 *  before `nowMs`? Only then is a daily job's missing row evidence that it did
 *  not run (the monthly twin is auditWindowCoversMonth_). */
function auditWindowProvesAbsence_(win, nowMs, staleHours) {
  const start = win && Number(win.startMs);
  if (!start || !isFinite(start) || !(staleHours > 0)) return false;
  return (nowMs - start) > staleHours * 3600000;
}
/** 4a follow-ons (cycle 23) — each stamp carries its human label: the job
 *  table's for a tabled key, AUTOMATION_ERROR_LABELS' otherwise, the key last. */
function automationErrorsLabelled_(map) {
  const tabled = {};
  AUTOMATION_JOB_CHECKS.forEach(function (j) { tabled[j.action] = j.label; });
  const out = {};
  Object.keys(map || {}).forEach(function (k) {
    const e = (map[k] && typeof map[k] === 'object') ? map[k] : {};
    out[k] = { at: e.at, message: e.message, label: tabled[k] || AUTOMATION_ERROR_LABELS[k] || k };
    // ST2 (cycle 25 E1): a partial run says so, with what it skipped.
    if (e.status === 'partial') out[k].status = 'partial';
    if (Array.isArray(e.skipped) && e.skipped.length) out[k].skipped = e.skipped.map(String);
  });
  return out;
}
/** PURE (Node-pinned) — 4a follow-ons: the stamp's time when it lies inside
 *  the last `hours` before `nowMs`, else ''. A failure older than the window
 *  says nothing about why the heartbeat is stale now (the trigger may have
 *  died since), so it is not offered as the cause. */
function automationFailedWithin_(e, hours, nowMs) {
  if (!e || !e.at || !(hours > 0)) return '';
  try {
    const ms = Utilities.parseDate(String(e.at), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime();
    return (nowMs - ms) <= hours * 3600000 ? String(e.at) : '';
  } catch (_) { return ''; }
}
function readAutomationErrors_() {
  try {
    const map = JSON.parse(PropertiesService.getScriptProperties()
      .getProperty(AUTOMATION_ERROR_PROP)) || {};
    return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  } catch (e) { return {}; }
}
/** PURE-ish: the per-job problem lines for `automationLastRuns`, given the
 *  table above. `nowMs`/`todayDom`/`thisMonth` are passed so the decision is
 *  testable without a clock. */
function automationJobProblems_(lastRuns, errors, nowMs, todayDom, thisMonthPrefix, auditWindow, opts) {
  // A2 (cycle 22): each line carries its KIND and job, so the Admin System tab
  // can render the SAME list the health dot and the digest count ({items:true}).
  const out = [];
  const push = function (kind, key, text) { out.push({ kind: kind, key: key, text: text }); };
  const byAction = {};
  (lastRuns || []).forEach(function (a) { if (a && a.action) byAction[a.action] = a.last || null; });
  AUTOMATION_JOB_CHECKS.forEach(function (job) {
    let on = false;
    try { on = !!job.enabled(); } catch (e) { on = false; }
    if (!on) return;                       // not expected to run — never nags
    const last = byAction[job.action];
    // 25post: when this check was first watched ({ms, ym} — the install time
    // for anything watched before the record existed), and when the job last
    // RAN whether or not it wrote a row ({ms, ym, mgr}, only for a job with a
    // `ranAt`). Absence is evidence only from the first watch on.
    const watched = (opts && opts.watchSince && opts.watchSince[job.action]) || null;
    const ran = (opts && opts.ranAt && opts.ranAt[job.action]) || null;
    const watchedWithin = function (hours) {
      return !!(watched && watched.ms && isFinite(watched.ms) && (nowMs - watched.ms) <= hours * 3600000);
    };
    if (job.cadence === 'monthly') {
      // In arrears: a row is expected on/just after the 1st. Before the grace
      // day the absence is normal, so the LIVENESS check does not apply yet.
      // F17 (cycle 26): only the liveness check — this was a `return` out of
      // the whole job, so a FAILURE the job stamped on the 1st was hidden on
      // the 1st and 2nd of every month, the two days it is most likely.
      const judged = todayDom >= (job.graceDays || 3);
      // F2 (cycle 26): the run's MONTH (`last.ym` — automationRunRecord_),
      // never its display string.
      const ranThisMonth = !!(last && last.ym && last.ym === thisMonthPrefix);
      if (!judged || ranThisMonth) {
        // nothing to say about liveness
      } else if (ran && ran.ym === thisMonthPrefix) {
        // 25post: the job RAN this month and wrote no row — the trigger is
        // alive, and "may be missing" would send the operator to reinstall it.
        push('job', job.action, 'The ' + job.label + ' ran on ' + ran.mgr + ' but wrote no row this month, so its trigger is running' +
          (typeof job.noRowHint === 'function' ? ' — ' + job.noRowHint(thisMonthPrefix) : '') + '.');
      } else if (watched && watched.ym === thisMonthPrefix) {
        // 25post: first watched this month, after the 1st it is judged on — a
        // deploy or a setting started the watch, and the 1st was never seen.
      } else if (last && !last.ym) {
        // F2: a run is on record but its stamp cannot be read — which month it
        // ran in is UNKNOWN, and "the trigger may be missing" would be a guess.
        push('job', job.action, 'The ' + job.label + ' has a run on record (' + (last.timestampMgr || 'no time') +
          ') whose time could not be read, so whether it ran this month is unknown — check the ' + AUTOMATION_RUN_LEDGER_PROP + ' Script Property.');
      } else if (last || auditWindowCoversMonth_(auditWindow, thisMonthPrefix)) {
        // A1 (cycle 22): with NO run on record, absence is only evidence when the
        // AuditLog window read reaches back past the 1st. A truncated window that
        // starts mid-month cannot tell "did not run" from "scrolled out" — that is
        // UNKNOWN, rendered as such on the panel row, never a false alarm. A run
        // on record from an EARLIER month is real evidence either way.
        push('job', job.action, 'The ' + job.label + ' has not run this month (expected on the 1st) — ' +
          'the trigger may be missing. Re-run installAutomationTriggers().');
      }
    } else if (last && last.ms && (nowMs - last.ms) > job.staleHours * 3600000) {
      push('job', job.action, 'The ' + job.label + ' last ran ' + last.timestampMgr +
        ' (over ' + job.staleHours + 'h ago) — the trigger may be disabled.');
    } else if (!last && !watchedWithin(job.staleHours) && auditWindowProvesAbsence_(auditWindow, nowMs, job.staleHours)) {
      // Follow-up to A1 (cycle 22): a daily job with NO run on record used to
      // be silent for ever — the stale check needs a last run to age. Absence
      // is evidence only when the rows read reach back past the stale window
      // (a fresh AuditLog, or an unparseable oldest row, proves nothing).
      push('job', job.action, 'The ' + job.label + ' has no run on record in the last ' + job.staleHours +
        'h, and the AuditLog read reaches back further — the trigger may be missing. Re-run installAutomationTriggers().');
    }
    const err = errors && errors[job.action];
    if (err) {
      push('jobError', job.action, 'The ' + job.label + (err.status === 'partial' ? ' ran only in part on ' : ' FAILED on ') + err.at + ': ' + err.message);
    }
  });
  return (opts && opts.items) ? out : out.map(function (i) { return i.text; });
}
/** ADMIN-gated (`callerEmp.isAdmin` — F-26), read-only. One bounded AuditLog
 *  tail scan (CN_AUDIT_MAX_SCAN
 *  rows, INV-13 spirit) + the 5-min-cached CDR aggregate. Never throws — CDR
 *  unreachability degrades to { cdr: { ok:false, error } } so the rest of the
 *  panel still renders (same best-effort posture as the shift-stats overlay). */
function getAutomationHealth(opts) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    // Phase 0: the panel wants the queue inventory; the 10-min-per-manager
    // BADGE and the daily digest call computeAutomationHealth_ directly and so
    // never pay for it. getDeployReadiness opts out explicitly (it only bands
    // store config — the getStorageHealth({scanEmbeds:false}) precedent).
    const scanQueues = !(opts && opts.scanQueues === false);
    // F9 (cycle 16) — the Offerings catalog check rides the SAME opt-in gate as
    // the queue scan, for the same reason: it opens the Intake spreadsheet, and
    // the badge/digest callers must not pay for a diagnostic.
    const report = computeAutomationHealth_({ scanQueues: scanQueues, scanCatalog: scanQueues });
    // A2 (cycle 22) — the exact list behind the health dot and the digest, so
    // the System tab can never read clean while the dot is red.
    report.problems = automationProblems_(report, { items: true });
    return report;
  } catch (err) { return { error: err.message }; }
}
/** Internal, UN-GATED automation-health report — the body of getAutomationHealth,
 *  factored out so the manager-gated Admin panel AND the automation-failure push
 *  (sendAutomationHealthDigest) share ONE computation (no parallel-source drift).
 *  May throw; every caller wraps it in try/catch. */
/** Cycle 7 Turn C — detector-liveness checks ("can the detector detect?").
 *  Twice in cycle 7 a shipped detector could never fire — H-1: the coaching
 *  overdue consumers parsed the writer's space-form stamp with a T-only
 *  parser (null for every row, the digest never nagged); M-11: the
 *  unmatched-agent diagnostic iterated a pre-filtered set (always empty) —
 *  and NOTHING surfaced it: CI, the health panels, and the field were all
 *  blind, because "the job ran" says nothing about "the job's detector
 *  works". Each check feeds a WRITER's own output through the exact
 *  PARSER/CHANNEL its consumer uses, so a format/shape drift between the two
 *  sides fails loudly in the Automation Health panel, the daily failure
 *  digest, and the test suites. Pure round-trips — NO sheet reads (the CDR
 *  channel check is appended by computeAutomationHealth_'s existing CDR
 *  read). Smoke-test-pinned: every check must be ok. */
/** Pure (Node-pinned) — F9 manager-source drift. The trigger handlers gate on the
 *  MANAGER_EMAILS Script Property (`assertManagerCaller_` — a trigger runs as the
 *  installer, so it can't do a roster "who's calling" lookup), while every in-app
 *  endpoint gates on the roster `isManager` column. The split is intentional, but
 *  the two lists can DRIFT: an off-boarded/demoted manager removed from the roster
 *  (isManager→false) yet still listed in MANAGER_EMAILS retains trigger + purge
 *  power via `google.script.run` even though every in-app manager surface now
 *  rejects them.
 *
 *  Given the MANAGER_EMAILS list (`propEmails`) and the roster projected to
 *  {email, isManager} pairs, returns the lowercased emails that are in
 *  MANAGER_EMAILS AND have a roster row explicitly marked NOT a manager. Emails
 *  with NO roster row are DELIBERATELY not flagged — a legitimate non-roster
 *  deployer / service account in MANAGER_EMAILS is normal — so the check is
 *  false-positive-free (it never nags the daily failure digest or the smoke
 *  suite on a well-maintained deployment). */
function managerSourceDrift_(propEmails, rosterPairs, offboarded) {
  const props = {};
  (propEmails || []).forEach(function (e) {
    const k = String(e || '').toLowerCase().trim();
    if (k) props[k] = true;
  });
  const out = [], seen = {}, onRoster = {};
  (rosterPairs || []).forEach(function (r) {
    const email = String((r && r.email) || '').toLowerCase().trim();
    if (email) onRoster[email] = true;
    if (!email || !props[email] || (r && r.isManager) || seen[email]) return;
    seen[email] = true;
    out.push(email);
  });
  // S7 (cycle 22) — keyed on the LIST: offboarding CLEARS the roster email, so
  // the loop above can never see an offboarded manager. An address the app
  // itself recorded as offboarded, still listed, and not back on the roster
  // (a re-onboard clears it) is drift — still false-positive-free, because
  // only offboardEmployee writes that record.
  (offboarded || []).forEach(function (e) {
    const k = String(e || '').toLowerCase().trim();
    if (!k || !props[k] || onRoster[k] || seen[k]) return;
    seen[k] = true;
    out.push(k);
  });
  return out;
}
/** PURE — the trigger installer, if offboarding has removed them: their
 *  address is on the app's own offboarded record and NOT back on the roster
 *  (a re-onboard clears it). Returns the lowercased email, or ''. Only
 *  offboardEmployee writes the record, so this cannot fire on a deployer or
 *  service account that simply has no roster row. */
function triggerOwnerOffboarded_(owner, rosterEmails, offboarded) {
  const email = String((owner && owner.email) || '').toLowerCase().trim();
  if (!email) return '';
  const onRoster = (rosterEmails || []).some(function (e) { return String(e || '').toLowerCase().trim() === email; });
  const gone = (offboarded || []).some(function (e) { return String(e || '').toLowerCase().trim() === email; });
  return (gone && !onRoster) ? email : '';
}
/** PURE (Node-pinned; INV-478, seams audit 2026-12-07) — the account the
 *  triggers run as, when it is NOT the deploying account; '' when they are the
 *  same or either cannot be told. Read from the web app, `deployer` is the
 *  effective user (the app runs as the deployer); inside a trigger it is the
 *  runs-as account itself, so this never fires there. */
function triggerRunsAsMismatch_(owner, deployer) {
  const runsAs = String((owner && owner.email) || '').toLowerCase().trim();
  const me = String(deployer || '').toLowerCase().trim();
  return (runsAs && me && runsAs !== me) ? runsAs : '';
}
/** PURE (Node-pinned; cycle 26 F32) — the roster as managerSourceDrift_ needs
 *  it for the ADMIN_EMAILS check: who is ON the roster, with nobody "demoted"
 *  (that half is MANAGER_EMAILS' — an admin listed without the manager bit
 *  simply has no power). */
function adminDriftRoster_(pairs) {
  return (pairs || []).map(function (p) { return { email: p && p.email, isManager: true }; });
}
function readOffboardedEmails_() {
  try {
    const a = JSON.parse(PropertiesService.getScriptProperties().getProperty(OFFBOARDED_EMAILS_PROP) || '[]');
    return Array.isArray(a) ? a.map(String) : [];
  } catch (e) { return []; }
}
function automationDetectorChecks_() {
  const checks = [];
  const add = function (key, label, fn) {
    try { fn(); checks.push({ key: key, label: label, ok: true, detail: '' }); }
    catch (e) { checks.push({ key: key, label: label, ok: false, detail: e.message }); }
  };
  const now = new Date();
  add('coachOverdue', 'Coaching overdue parser reads the coaching writer stamp', function () {
    const stamp = fmtDate_(now) + ' ' + fmtTime_(now);   // createCoaching's writer format
    if (!isFinite(coachParseTs_(stamp))) {               // the overdue consumers' parser
      throw new Error('coachParseTs_ cannot parse "' + stamp + '" — overdue detection is dead (the H-1 class)');
    }
  });
  add('auditStaleness', 'Automation last-run staleness math reads the audit writer stamp', function () {
    const stamp = Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');  // writeAuditLog_'s format
    const ms = Utilities.parseDate(stamp, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime();
    if (!isFinite(ms)) throw new Error('audit writer stamp "' + stamp + '" not parseable — stale-run detection (the F1 class) is dead');
  });
  add('deptReqSla', 'DeptRequests SLA/elapsed math reads the DR writer stamp', function () {
    const stamp = drNowTs_();
    if (!parseTimestampMs_(stamp, CONFIG.TIMEZONE)) {
      throw new Error('parseTimestampMs_ cannot parse drNowTs_() "' + stamp + '" — SLA banding + elapsed math are dead');
    }
  });
  add('cnTimestamp', 'CN delete-window/stale math reads the CN timestamp boundary', function () {
    const recovered = cnTimestampString_(now);           // a locale-coerced Date cell, recovered
    if (!parseTimestampMs_(recovered, CONFIG.TIMEZONE)) {
      throw new Error('parseTimestampMs_ cannot parse cnTimestampString_(Date) "' + recovered + '" — the 5-min delete window fails open (the M-14 class)');
    }
  });
  add('formTokenExpiry', 'Form-token expiry reads both token cell shapes', function () {
    const stamp = Utilities.formatDate(now, CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");  // the token writer format
    const asString = formTokenCellMs_(stamp);
    if (!asString.present || !asString.ms) throw new Error('formTokenCellMs_ cannot read the writer string "' + stamp + '" — fresh tokens would read expired (the #89 class)');
    const asDate = formTokenCellMs_(now);                // the locale-coerced Date shape
    if (!asDate.present || !asDate.ms) throw new Error('formTokenCellMs_ cannot read a coerced Date cell — segregated-store tokens would read expired');
  });
  // F(cycle-8 M-11): config-coherence, not a parser round-trip — the flag's
  // second operator step (installAutomationTriggers) is easy to miss. The
  // fail-safe in managerBriefSuppressionActive_ keeps the separate digests
  // sending meanwhile, so this surfaces the misconfiguration instead of an
  // outage: the panel shows DEAD and the failure digest emails it.
  add('briefConfig', 'managerDailyBrief flag has a live brief trigger behind it', function () {
    // F32 (Cycle 28): this check is about the TRIGGER, so it reads the brief's
    // liveness heartbeat (`liveness`), as it always has — the digests stand
    // down on the delivery beat, which is also stale the day a brief is
    // switched back on, and that is not a missing trigger.
    if (getFlag_('managerDailyBrief') && !managerBriefSuppressionActive_({ liveness: true })) {
      // CORE-01 (cycle 23): the heartbeat is now withheld when a brief fails to
      // send, so a stale one has TWO causes — naming only the trigger sent the
      // operator to reinstall triggers that were fine (g142).
      throw new Error('managerDailyBrief is ON but sendManagerDailyBrief has no fresh heartbeat — either its trigger is missing (run installAutomationTriggers()) or its last run did not deliver (see the ManagerDailyBrief failure). The separate manager digests keep sending until then (fail-safe).');
    }
  });
  // F9: config-coherence, not a parser round-trip — surfaces MANAGER_EMAILS ↔
  // roster drift (the intentional dual-source split, `assertManagerCaller_` vs
  // `emp.isManager`, can leave a demoted manager still trigger-privileged). Only
  // flags a roster row explicitly marked NOT a manager whose email is still in
  // MANAGER_EMAILS (false-positive-free — a non-roster deployer email is fine).
  add('managerSource', 'MANAGER_EMAILS grants no trigger power to a demoted roster manager', function () {
    const roster = getEmployeeRosterRows_();
    const pairs = [];
    for (let i = 1; i < roster.length; i++) {
      const mgrRaw = String(roster[i][EMP.IS_MANAGER] || '').trim().toLowerCase();
      pairs.push({
        email: String(roster[i][EMP.EMAIL] || ''),
        isManager: (mgrRaw === 'true' || mgrRaw === 'yes' || mgrRaw === 'y' || mgrRaw === '1'),
      });
    }
    const offboarded = readOffboardedEmails_();
    const drift = managerSourceDrift_(getManagerEmails_(), pairs, offboarded);
    if (drift.length) {
      throw new Error('MANAGER_EMAILS still grants trigger/purge power (and the daily brief) to ' +
        drift.join(', ') + ' — marked NOT a manager on the roster, or offboarded. Remove them from the ' +
        'MANAGER_EMAILS Script Property: in-app manager access is already revoked, but assertManagerCaller_-gated ' +
        'trigger endpoints (installs, purges, digests) still accept them (F9, S7).');
    }
    // S7 (cycle 22): ADMIN_EMAILS carries no power without the roster manager
    // bit (empIsAdmin_ is a subset check), but an offboarded address left there
    // is re-armed by a re-onboard as manager — name it.
    const adminRaw = String(PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '');
    // F32 (cycle 26): this passed an EMPTY roster, so "not back on the roster"
    // was true of everyone and a re-onboarded admin was named for ever — the
    // offboarded record keeps the address. The roster rides along (every row
    // as a manager: ADMIN_EMAILS has no demotion half to judge, only presence).
    const adminDrift = managerSourceDrift_(adminRaw.split(','), adminDriftRoster_(pairs), offboarded);
    if (adminDrift.length) {
      throw new Error('ADMIN_EMAILS still lists offboarded ' + adminDrift.join(', ') +
        ' — remove them (offboarding keeps a list\'s LAST entry rather than empty it; add a replacement first).');
    }
  });
  // Cycle 27 A6 (INV-537): offboarding writes an EndDate; a row put back on the
  // roster by hand keeps it, and from that day its holidays stop being credited
  // on the pay statement, the close card, Team Punches and the export list.
  add('rosterEndDate', 'Nobody on the roster carries an end date that has passed', function () {
    const past = rosterPastEndDates_(getEmployeeRosterRows_(), fmtDateTz_(now, CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE));
    if (past.length) {
      throw new Error(past.join(', ') + (past.length === 1 ? ' is' : ' are') + ' on the roster with an end date that has passed — ' +
        'probably re-onboarded by hand. No holiday after that date is credited to them. Clear or correct the date in Admin → Config → Team Members.');
    }
  });
  // Follow-up to S7 (cycle 22): installable triggers run AS the account that
  // installed them. Offboarding that person disables the account and every
  // job stops at once — each would then only surface as a stale heartbeat,
  // one by one, with nothing naming the cause.
  add('triggerOwner', 'The automation triggers\' installer is still on the team', function () {
    let owner = null;
    try { owner = JSON.parse(PropertiesService.getScriptProperties().getProperty(AUTOMATION_TRIGGER_OWNER_PROP) || 'null'); } catch (_) { owner = null; }
    if (!owner) return;   // installed before the record existed — nothing to say
    const roster = getEmployeeRosterRows_();
    const emails = [];
    for (let i = 1; i < roster.length; i++) emails.push(String(roster[i][EMP.EMAIL] || ''));
    const gone = triggerOwnerOffboarded_(owner, emails, readOffboardedEmails_());
    if (gone) {
      throw new Error('The automation triggers were installed by ' + gone + ' (' + (owner.at || 'date unknown') +
        '), who has been offboarded. Installable triggers run as their installer and stop when that account is ' +
        'disabled — re-run installAutomationTriggers() from an active manager account.');
    }
  });
  // INV-478 (seams audit 2026-12-07): the jobs in TRIGGER_RUNS_AS_DEPLOYER read
  // or change the mailbox of the account they run as. Installed from the editor
  // by another account, they read THAT mailbox — the reply scan finds no replies,
  // the clean-up finds no recordings to remove — and nothing failed to say so.
  add('triggerRunsAs', 'The automation triggers run as the deploying account', function () {
    let owner = null;
    try { owner = JSON.parse(PropertiesService.getScriptProperties().getProperty(AUTOMATION_TRIGGER_OWNER_PROP) || 'null'); } catch (_) { owner = null; }
    if (!owner) return;
    let me = '';
    try { me = String(Session.getEffectiveUser().getEmail() || ''); } catch (_) { me = ''; }
    const other = triggerRunsAsMismatch_(owner, me);
    if (other) {
      const jobs = Object.keys(TRIGGER_RUNS_AS_DEPLOYER).map(function (k) { return TRIGGER_RUNS_AS_DEPLOYER[k]; });
      throw new Error('The automation triggers run as ' + other + ', but the app is deployed as ' + me.toLowerCase() +
        '. These jobs read or change the mailbox of the account they run as: ' + jobs.join('; ') +
        '. Run removeAutomationTriggers() as ' + other + ', then installAutomationTriggers() from the app (Admin) or as the deploying account.');
    }
  });
  return checks;
}
/** PURE (Node-pinned) — F60 (cycle 25): a digest with no heartbeat on record
 *  is overdue once the triggers have been installed for longer than its stale
 *  window. An unknown install time is never overdue (the fresh-deploy
 *  posture: nothing says a trigger should have fired yet). */
/** PURE (25post) — the first-watched map, kept to the CURRENT set of checks.
 *  `prev` null (no record yet) seeds every key with `seedMs` — the install
 *  time — so the first write masks nothing already watched; afterwards a new
 *  key gets `nowMs` and a key no longer checked is dropped (re-enabling it
 *  starts a fresh window). Returns {map, changed}. */
function automationWatchMerge_(prev, keys, nowMs, seedMs) {
  const fresh = !prev || typeof prev !== 'object' || Array.isArray(prev);
  const out = {};
  let changed = fresh;
  (keys || []).forEach(function (k) {
    const had = !fresh && Object.prototype.hasOwnProperty.call(prev, k) && isFinite(Number(prev[k]));
    if (had) { out[k] = Number(prev[k]); return; }
    out[k] = fresh ? (isFinite(Number(seedMs)) && seedMs !== null ? Number(seedMs) : 0) : Number(nowMs);
    changed = true;
  });
  if (!fresh && Object.keys(prev).some(function (k) { return !Object.prototype.hasOwnProperty.call(out, k); })) changed = true;
  return { map: out, changed: changed };
}
/** Reads, merges and (only when it changed) writes the first-watched map.
 *  Best-effort: an unreadable record re-seeds, a failed write is retried on the
 *  next read — a later first-watch only ever WIDENS a window, never narrows one. */
function automationWatchSince_(keys, seedMs) {
  let prev = null;
  let props = null;
  try {
    props = PropertiesService.getScriptProperties();
    prev = JSON.parse(props.getProperty(AUTOMATION_WATCH_SINCE_PROP) || 'null');
  } catch (_) { prev = null; }
  const r = automationWatchMerge_(prev, keys, Date.now(), seedMs);
  if (r.changed && props) {
    try { propSetBounded_(AUTOMATION_WATCH_SINCE_PROP, JSON.stringify(r.map), { mode: 'degrade' }); } catch (_) { /* next read retries */ }
  }
  return r.map;
}
function digestNeverRanOverdue_(installedMs, nowMs, staleHours) {
  if (installedMs === null || installedMs === undefined || !isFinite(installedMs)) return false;
  return (Number(nowMs) - Number(installedMs)) > Number(staleHours) * 3600000;
}
function computeAutomationHealth_(opts) {
    const mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    // Default OFF: the three direct callers (badge, digest, deploy-readiness)
    // must not pay for a diagnostic scan. Only getAutomationHealth() opts in.
    const scanQueues = !!(opts && opts.scanQueues);
    // F9 (cycle 16) — same gate, same reason (this one opens the Intake store).
    const scanCatalog = !!(opts && opts.scanCatalog);

    // ── (e) detector liveness (Turn C) — pure writer↔parser round-trips ──
    const detectors = automationDetectorChecks_();

    // ── (a) + (c): one bounded tail scan of the AuditLog ─────────────────
    const syncFails = { count: 0, recent: [], windowDays: AUTOMATION_SYNCFAIL_WINDOW_DAYS };
    const lastRunByAction = {};
    let scannedAll = true;
    const auditSheet = getOrCreateAuditSheet_();
    // Deep-link to the AuditLog tab (the source of the sync-fail + job-last-run
    // evidence below) so a manager can jump straight to the raw rows.
    let auditLogUrl = '';
    try { auditLogUrl = auditSheet.getParent().getUrl() + '#gid=' + auditSheet.getSheetId(); } catch (e) {}
    const lastRow = auditSheet.getLastRow();
    // A1 (cycle 22): the window that was actually read — a truncated scan names
    // its OLDEST row, so "no row in the window" can be weighed against it.
    let auditWindowStartMgr = '';
    // Follow-up to A1: the instant of the OLDEST row read, complete scan or
    // not — how far back "no row on record" is evidence for a daily job.
    let auditWindowStartMs = null;
    if (lastRow > 1) {
      const startRow = Math.max(2, lastRow - CN_AUDIT_MAX_SCAN + 1);
      scannedAll = startRow === 2;
      const data = auditSheet.getRange(startRow, 1, lastRow - startRow + 1, 10).getValues();
      if (!scannedAll && data.length) {
        auditWindowStartMgr = convertAuditTs_(normalizeAuditTs_(data[0][AUDIT.TS]), CONFIG.TIMEZONE, mgrTz);
      }
      if (data.length) {
        try { auditWindowStartMs = Utilities.parseDate(normalizeAuditTs_(data[0][AUDIT.TS]), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime(); }
        catch (_) { auditWindowStartMs = null; }   // unparseable = no evidence, never a false alarm
      }
      // Day-string comparison against IST-written timestamps — same accepted
      // boundary fuzz as getCallNotesAuditLog's date filter.
      const cutD = new Date();
      cutD.setDate(cutD.getDate() - AUTOMATION_SYNCFAIL_WINDOW_DAYS);
      const cutoff = fmtDateTz_(cutD, mgrTz);
      for (let i = data.length - 1; i >= 0; i--) {   // newest-first
        // Batch 3: named AUDIT cols (this reader touches no coerced date/time
        // cells — only TS via normalizeAuditTs_ + string cols).
        const action = String(data[i][AUDIT.ACTION]);
        const tsRaw = normalizeAuditTs_(data[i][AUDIT.TS]);
        if (action === 'PersonalSheetSyncFail') {
          if (tsRaw.substring(0, 10) >= cutoff) {
            syncFails.count++;
            if (syncFails.recent.length < 5) {
              syncFails.recent.push({
                timestampMgr: convertAuditTs_(tsRaw, CONFIG.TIMEZONE, mgrTz),
                empName: String(data[i][AUDIT.EMP_NAME]),
                notes: String(data[i][AUDIT.NOTES]),
              });
            }
          }
        } else if (AUTOMATION_AUDIT_ACTIONS.indexOf(action) >= 0 && !lastRunByAction[action]) {
          // `ms` (raw run time) is additive — the Admin panel renders timestampMgr/
          // notes; sendAutomationHealthDigest uses ms to detect a STALE last run
          // (the F1 class — a daily job that silently stopped).
          // F2 (cycle 26): `ym` rides the record too — the one builder.
          lastRunByAction[action] = automationRunRecord_(tsRaw, mgrTz, String(data[i][AUDIT.NOTES]));
        }
      }
    }
    // A1 (cycle 22): the run ledger is the primary source; the tail scan fills
    // a job that has not stamped it yet (every job, the day this ships). The
    // NEWER of the two wins, so neither can mask the other's later run.
    automationLastRunMerge_(lastRunByAction, readAutomationRunLedger_(),
      function (ts, notes) { return automationRunRecord_(ts, mgrTz, notes); });
    const automationLastRuns = AUTOMATION_AUDIT_ACTIONS.map(function (a) {
      return { action: a, last: lastRunByAction[a] || null };
    });
    // F4: a job that catches its own error reports failure to nobody unless the
    // error is stamped somewhere the panel and the digest can read.
    const automationErrors = automationErrorsLabelled_(readAutomationErrors_());

    // ── (b): CDR reachability + name-match health (last 7 days) ──────────
    let cdr;
    try {
      const now = new Date();
      const to = fmtDateTz_(now, mgrTz);
      const fromD = new Date(now);
      fromD.setDate(fromD.getDate() - 7);
      const from = fmtDateTz_(fromD, mgrTz);
      const result = getCdrAgentMetrics_(from, to, null);   // unfiltered — all agents
      if (result.meta && result.meta.error) {
        cdr = { ok: false, error: result.meta.error };
      } else {
        // Canonicalize agent names through the alias map before comparing to
        // the roster (the unfiltered read doesn't apply aliases itself), so an
        // aliased agent isn't reported as unmatched.
        const aliasMap = getCdrNameMap_();
        const roster = getEmployeeRosterRows_();
        const rosterSet = {};
        for (let r = 1; r < roster.length; r++) {
          const nm = String(roster[r][EMP.NAME]).trim();
          if (nm) rosterSet[nm] = true;
        }
        const canonicalAgents = {};
        Object.keys(result.agents || {}).forEach(function (a) {
          canonicalAgents[aliasMap[a] || a] = true;
        });
        // L-2 (cycle 11): probe the CSR Transfer tab's header layout too — a
        // header-row read only (no data scan). The tab is optional (absent →
        // the Transfer KPI is simply missing, not a drift warning).
        let transferColumnWarning = null;
        try {
          const trSheet = getCdrSS_().getSheetByName(CSR_TRANSFER_TAB);
          if (trSheet) transferColumnWarning = validateCsrTransferColumns_(trSheet);
        } catch (trErr) { transferColumnWarning = null; }
        cdr = {
          ok: true, from: from, to: to,
          rowsMatched: (result.meta && result.meta.rowsMatched) || 0,
          columnWarning: (result.meta && result.meta.columnWarning) || null,
          transferColumnWarning: transferColumnWarning,
          unmatchedAgents: Object.keys(canonicalAgents).filter(function (a) { return !rosterSet[a]; }).sort(),
          rosterWithNoCdr: Object.keys(rosterSet).filter(function (n) { return !canonicalAgents[n]; }).sort(),
        };
        // The ACTIONABLE subset — neither raw direction can drive the status
        // card without pinning it amber forever (see cdrLikelyNameMismatches_).
        cdr.likelyMismatches = cdrLikelyNameMismatches_(cdr.rosterWithNoCdr, cdr.unmatchedAgents);
        // Phase 0 (sub-queue discovery) — opt-in, panel only. Best-effort: a
        // failure here must never take down a health report that is otherwise
        // fine, so it degrades to an error string inside its own field.
        if (scanQueues) {
          try { cdr.queueInventory = cdrQueueInventory_(from, to); }
          catch (qErr) { cdr.queueInventory = { ok: false, error: qErr.message }; }
        }
        // Turn C (the M-11 class): the off-roster diagnostic CHANNEL must
        // exist on the reader's meta — Team Metrics' unmatchedAgents sources
        // from it, and it was structurally absent (always-empty) until M-11.
        // Only checkable when CDR is reachable, so it rides this block.
        const chanOk = Array.isArray(result.meta && result.meta.offRosterAgents);
        detectors.push({ key: 'cdrOffRoster', label: 'CDR off-roster diagnostic channel present', ok: chanOk,
          detail: chanOk ? '' : 'getCdrAgentMetrics_ meta lacks offRosterAgents[] — unmatched-agent detection is dead (the M-11 class)' });
      }
    } catch (cdrErr) {
      cdr = { ok: false, error: cdrErr.message };
    }

    // ── (d) digest heartbeats (Script Property — no audit rows by design) ──
    // Staleness windows: EOD trigger is hourly (stale > 2h), urgent is daily
    // (> 26h), weekly is Friday-only (> 8 days). last:null = no heartbeat
    // recorded yet (pre-heartbeat deploy or trigger never installed).
    // F-20 (2026-09-18): the three daily jobs that write NO audit row and had
    // no heartbeat either — the missed-punch alerts, the ADP export check and
    // this failure digest itself — could die silently. Each stamps here now.
    const DIGEST_STALE_HOURS = { eod: 2, urgent: 26, weekly: 192, trainingOverdue: 26, deptReqReminder: 26, managerBrief: 26, selfTest: 26, coachingRecap: 192, spanishAutoAssign: 2, deptReplyScan: 2,
                                 missedPunch: 26, exportCheck: 26, automationHealth: 26, spanishEscalation: 26, payWeek: 2, cdrWarm: 2, teamBadges: 2 };
    let digestMap = {};
    try {
      digestMap = JSON.parse(PropertiesService.getScriptProperties()
        .getProperty(DIGEST_LAST_RUN_PROP)) || {};
    } catch (_) {}
    if (!digestMap || typeof digestMap !== 'object' || Array.isArray(digestMap)) digestMap = {};
    // F60 (cycle 25): when the triggers were installed. A digest with NO
    // heartbeat used to be the fresh-deploy posture for ever — a trigger that
    // never got created, or whose job died before its first stamp, never
    // reached the dot. Past its window since the install, it is stale. No
    // record (installed before cycle 22 kept one) keeps the old posture.
    let installedMs = null, installedAt = '';
    try {
      const owner = JSON.parse(PropertiesService.getScriptProperties().getProperty(AUTOMATION_TRIGGER_OWNER_PROP) || 'null');
      if (owner && owner.at) {
        installedMs = Utilities.parseDate(String(owner.at), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime();
        installedAt = convertAuditTs_(String(owner.at), CONFIG.TIMEZONE, mgrTz);
      }
    } catch (_) { installedMs = null; installedAt = ''; }
    // 25post: what is watched, and since when — every digest, and every job
    // the table currently checks. A digest's "never ran" counts from the LATER
    // of the install and its first watch, so a digest a deploy added is not
    // overdue before it has had a slot to run in.
    const watchKeys = Object.keys(DIGEST_STALE_HOURS).map(function (k) { return 'digest:' + k; });
    AUTOMATION_JOB_CHECKS.forEach(function (j) {
      let on = false;
      try { on = !!j.enabled(); } catch (_) { on = false; }
      if (on) watchKeys.push('job:' + j.action);
    });
    const watchMap = automationWatchSince_(watchKeys, installedMs);
    const watchSince = {};
    AUTOMATION_JOB_CHECKS.forEach(function (j) {
      const ms = Number(watchMap['job:' + j.action]);
      if (ms > 0) watchSince[j.action] = { ms: ms, ym: Utilities.formatDate(new Date(ms), mgrTz, 'yyyy-MM') };
    });
    // 25post: when a job last RAN, row or no row (a job with a `ranAt`).
    const jobRanAt = {};
    AUTOMATION_JOB_CHECKS.forEach(function (j) {
      if (typeof j.ranAt !== 'function') return;
      let ms = null;
      try { ms = Number(j.ranAt()); } catch (_) { ms = null; }
      if (!(ms > 0)) return;
      const d = new Date(ms);
      jobRanAt[j.action] = { ms: ms, ym: Utilities.formatDate(d, mgrTz, 'yyyy-MM'), mgr: Utilities.formatDate(d, mgrTz, 'yyyy-MM-dd HH:mm') };
    });
    // The reported set is DERIVED from the staleness map (INV-179) — a
    // heartbeat with a window but no row here would be stamped and never read.
    const digestHealth = Object.keys(DIGEST_STALE_HOURS).map(function (k) {
      const raw = String(digestMap[k] || '');
      let stale = false, neverRan = false;
      if (raw) {
        try {
          const ms = Utilities.parseDate(raw, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss').getTime();
          stale = (Date.now() - ms) > DIGEST_STALE_HOURS[k] * 3600000;
        } catch (_) { stale = true; }
      } else {
        const firstWatch = Number(watchMap['digest:' + k]);
        neverRan = stale = digestNeverRanOverdue_(
          (installedMs !== null && firstWatch > installedMs) ? firstWatch : installedMs, Date.now(), DIGEST_STALE_HOURS[k]);
      }
      // 4a follow-ons (cycle 23): a stale heartbeat whose job STAMPED a failure
      // inside the same window ran — and failed. Ship that, so the stale line
      // names the failure instead of a missing trigger (g142).
      const errorKey = DIGEST_ERROR_KEYS[k] || '';
      return {
        key: k,
        skipped: digestSkipOf_(digestMap, k),   // Cycle 28 F17
        last: raw ? convertAuditTs_(raw, CONFIG.TIMEZONE, mgrTz) : null,
        stale: stale,
        neverRan: neverRan,
        installedAt: neverRan ? installedAt : '',
        failedAt: (stale && errorKey) ? automationFailedWithin_(automationErrors[errorKey], DIGEST_STALE_HOURS[k], Date.now()) : '',
        errorKey: errorKey,
      };
    });

    // C4 (cycle 10) — lost witness-row counter (WITNESS_AUDIT_FAILS, stamped
    // by writeWitnessAuditLog_ after a failed retry). `recent` = a loss in the
    // last 48h (what the failure digest pushes); the panel shows the total.
    let witnessFails = { count: 0, lastAt: null, lastAction: '', recent: false };
    try {
      const wf = JSON.parse(PropertiesService.getScriptProperties()
        .getProperty('WITNESS_AUDIT_FAILS') || '{}') || {};
      if (Number(wf.count) > 0) {
        witnessFails = {
          count: Number(wf.count), lastAt: Number(wf.lastAt) || null,
          lastAction: String(wf.lastAction || ''),
          recent: !!(Number(wf.lastAt) && (Date.now() - Number(wf.lastAt)) < 48 * 3600000),
        };
      }
    } catch (_) {}

    // F30 (cycle 26) — ActivityLog rows that could not be written
    // (ACTIVITY_LOG_FAIL_PROP, stamped by activityLogAppend_). Reported while
    // the latest failure is inside ACTIVITY_LOG_FAIL_RECENT_MS; an old blip is
    // history, and the counter does not know about later successes.
    let activityLogFails = null;
    try {
      const nowMs = Date.now();
      activityLogFails = activityLogFailsView_(PropertiesService.getScriptProperties().getProperty(ACTIVITY_LOG_FAIL_PROP),
        nowMs - ACTIVITY_LOG_FAIL_RECENT_MS, nowMs);
      if (activityLogFails) activityLogFails.lastMgr = Utilities.formatDate(new Date(activityLogFails.lastMs), mgrTz, 'yyyy-MM-dd HH:mm');
    } catch (_) { activityLogFails = null; }

    // F34 (Cycle 28) — delivery-log rows that could not be written
    // (DIGEST_DELIVERY_FAIL_PROP, stamped by logDigestDelivery_'s catch). The
    // Email deliveries panel was the counter's only reader, so a log that had
    // stopped recording was known only to an admin who opened that fold.
    let deliveryLogFails = null;
    try {
      deliveryLogFails = digestDeliveryWriteFailuresView_(
        PropertiesService.getScriptProperties().getProperty(DIGEST_DELIVERY_FAIL_PROP), Date.now() - DIGEST_DELIVERY_FAIL_RECENT_MS);
      if (deliveryLogFails) deliveryLogFails.lastMgr = Utilities.formatDate(new Date(deliveryLogFails.lastMs), mgrTz, 'yyyy-MM-dd HH:mm');
    } catch (_) { deliveryLogFails = null; }

    // F31 (Cycle 28): an unreadable Company Holidays tab sends routine mail
    // on every weekday and the working-day counts fall back to the federal
    // list — said on the dot, where an admin will see it.
    let holidayCalendar = null;
    try { const why = holidayCalendarUnreadable_(); if (why) holidayCalendar = { error: why }; } catch (_) { holidayCalendar = null; }

    // K-A alternative — last nightly self-test outcome (SELF_TEST_LAST_RESULT
    // Script Property; null = never ran, the fresh-deploy posture).
    let selfTest = null;
    try {
      const st = JSON.parse(PropertiesService.getScriptProperties().getProperty(SELF_TEST_RESULT_PROP));
      if (st && typeof st === 'object') {
        selfTest = {
          date: String(st.date || ''), mode: String(st.mode || ''),
          pass: Number(st.pass) || 0, fail: Number(st.fail) || 0, skip: Number(st.skip) || 0,
          error: String(st.error || ''),
          // A5: a half-configured instance (labelled, but no explicit
          // INSTANCE_IS_PROD) runs SMOKE and says why, so the downgrade is
          // visible in the panel instead of looking like a settled choice.
          note: String(st.note || ''),
          // F15: the RUNNING sentinel. A run that was KILLED (execution-time
          // limit — not catchable, so the outcome write never happens) leaves
          // this set. `stuck` = it has been "running" far longer than any real
          // suite takes, which means the last run never finished.
          running: !!st.running,
          startedAt: Number(st.startedAt) || null,
          stuck: !!(st.running && Number(st.startedAt) &&
                    (Date.now() - Number(st.startedAt)) > SELF_TEST_STUCK_MS),
        };
      }
    } catch (_) {}

    // ST2 (cycle 25 E1): two jobs report their failure through a finding of
    // their own — the open-punch scan's stamp ("the scan could not run") and
    // the self-test result (mode 'error'). Since every job records an outcome,
    // their AUTOMATION_LAST_ERRORS entry would say it a second time; mark it so
    // the problem list and the System tab show the one, more specific line.
    const openPunches = readOpenPunchCheck_();
    if (automationErrors.OpenPunchCheck && openPunches && openPunches.error) automationErrors.OpenPunchCheck.ownFinding = 'openPunches';
    if (automationErrors.NightlySelfTest && selfTest && selfTest.mode === 'error') automationErrors.NightlySelfTest.ownFinding = 'selfTest';
    return {
      syncFails: syncFails,
      automationLastRuns: automationLastRuns,
      automationErrors: automationErrors,
      digests: digestHealth,
      cdr: cdr,
      detectors: detectors,   // Turn C — detector-liveness checks
      clientErrors: clientErrorsSummary_(mgrTz),   // #1 — client error beacon (INV-150)
      witnessFails: witnessFails,   // C4 — lost tamper-witness audit rows
      activityLogFails: activityLogFails,   // F30 — app-activity rows that could not be written (recent), or null
      deliveryLogFails: deliveryLogFails,   // F34 (Cycle 28) — delivery-log rows that could not be written (recent), or null
      holidayCalendar: holidayCalendar,   // F31 (Cycle 28) — {error} while the Company Holidays tab cannot be read, or null
      accrualReconcile: readAccrualReconcile_(),   // the last PTO accrual reconcile pass (operator 2026-09-15)
      openPunches: openPunches,                    // the last open-punch scan (operator 2026-09-15)
      selfTest: selfTest,     // K-A alternative — nightly self-test outcome
      // F9 (cycle 16) — Offerings catalog shape. null when not scanned (the
      // badge/digest path), so the client can tell "not checked" from "clean".
      intakeCatalog: scanCatalog ? getIntakeCatalogHealth_() : null,
      auditScanComplete: scannedAll,
      // A1 (cycle 22) — what "no audit row" is measured against. Read by
      // automationProblems_ (a monthly job's absence is only evidence when the
      // window reaches the 1st) and by the panel's "last seen" rows.
      auditWindow: { complete: scannedAll, startMgr: auditWindowStartMgr, startMs: auditWindowStartMs, rows: CN_AUDIT_MAX_SCAN },
      watchSince: watchSince,   // 25post: {action: {ms, ym}} — when each checked job was first watched
      jobRanAt: jobRanAt,       // 25post: {action: {ms, ym, mgr}} — a job's last RUN, row or no row
      managerTzAbbr: tzAbbr_(mgrTz),
      auditLogUrl: auditLogUrl,
    };
}
/** Daily org-wide automation-FAILURE push (manager-tz 9am). Reuses
 *  computeAutomationHealth_() and emails MANAGER_EMAILS ONLY when something is
 *  actually wrong — a stale digest heartbeat, a stale nightly reconcile (the F1
 *  class: a daily trigger that silently stopped), personal-sheet sync failures,
 *  or CDR unreachable. A HEALTHY system is silent (no daily nag), mirroring the
 *  urgent digest's "sends nothing when none". Top-level trigger handler, so it
 *  carries the MANAGER_EMAILS assertManagerCaller_ gate (INV-44); best-effort
 *  (INV-14, never throws past the catch); PHI-free. */
/** Batch K (E) — the ONE derivation of "which automation checks are failing",
 *  shared by the daily failure digest AND the shell health-badge endpoint so
 *  the two can never drift (the K-D single-source discipline). Takes a
 *  computeAutomationHealth_() report; returns human-readable problem strings.
 *  Failure classes: (a) stale digest heartbeats (never-ran is NOT a problem —
 *  fresh-deploy posture), (b) stale nightly reconcile (the F1 dead-trigger
 *  signal; only when a prior run EXISTS), (c) personal-sheet sync failures,
 *  (c2) a RECENT lost tamper-witness row (48h window, C4/INV-158), (d) dead
 *  detectors (Turn C — "the job ran" ≠ "the job's detector works"). CDR
 *  reachability is deliberately EXCLUDED (not a trigger; an unset CDR_SS_ID
 *  would false-nag a non-CDR deployment — the panels surface it). */
function automationProblems_(report, opts) {
  // A2 (cycle 22): ONE list, three readers. The digest and the dot take the
  // text; the Admin System tab takes {items:true} — {kind, key, text} — so it
  // renders every line the dot counted instead of deriving its own subset
  // (it omitted job staleness, open punches and accrual shortfalls, and read
  // "Nothing needs attention" under a red dot).
  const items = [];
  const add = function (kind, key, text) { items.push({ kind: kind, key: String(key || ''), text: text }); };
  const done = function () { return (opts && opts.items) ? items : items.map(function (i) { return i.text; }); };
  if (!report) return done();
  (report.digests || []).forEach(function (d) {
    if (d && d.stale) {
      // F60 (cycle 25): a digest with no run on record, past its window since
      // the install, says so — "last ran too long ago" would invent a run.
      const ran = d.neverRan
        ? 'The "' + d.key + '" digest has no run on record since the triggers were installed' + (d.installedAt ? ' (' + d.installedAt + ')' : '')
        : 'The "' + d.key + '" digest last ran ' + (d.last || 'too long ago');
      add('digest', d.key, d.failedAt
        ? ran + ' — it ran and FAILED at ' + d.failedAt + ' (see that failure), so this is not a missing trigger.'
        : ran + (d.neverRan ? ' — its trigger may be missing; re-run installAutomationTriggers().' : ' — the trigger may be disabled.'));
    }
  });
  // Per-JOB liveness + last-error, DERIVED from AUTOMATION_JOB_CHECKS rather
  // than hand-listed here (Gap4). This block used to check exactly one job
  // (CallNotesReconcile), which is why the PTO accrual credit could fail every
  // month in silence — see F4 and the table's own comment.
  const mgrTzNow = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const nowD = new Date();
  automationJobProblems_(
    report.automationLastRuns,
    report.automationErrors,
    Date.now(),
    parseInt(Utilities.formatDate(nowD, mgrTzNow, 'd'), 10),
    Utilities.formatDate(nowD, mgrTzNow, 'yyyy-MM'),
    report.auditWindow,
    { items: true, watchSince: report.watchSince, ranAt: report.jobRanAt }
  ).forEach(function (m) { add(m.kind, m.key, m.text); });
  // F-20 (2026-09-18): a failure stamped under a key OUTSIDE the JOB_CHECKS
  // table — the heartbeat-only jobs (MissedPunchAlerts, DailyExportCheck) and
  // this digest's own AutomationHealthDigest — reaches the digest too. The
  // table's rows are handled above; a stamp nobody reads is the F4 silence.
  const tabledActions = {};
  AUTOMATION_JOB_CHECKS.forEach(function (j) { tabledActions[j.action] = true; });
  Object.keys(report.automationErrors || {}).forEach(function (k) {
    if (tabledActions[k]) return;
    const e = report.automationErrors[k] || {};
    if (e.ownFinding) return;   // ST2: said once, by its own finding below
    add('jobError', k, 'The ' + (e.label && e.label !== k ? e.label + ' (' + k + ')' : k) +
      (e.status === 'partial' ? ' job ran only in part on ' : ' job FAILED on ') + (e.at || '?') + ': ' + (e.message || 'unknown error'));
  });
  // PTO accrual reconciliation (operator 2026-09-15). The top-up heals late
  // data on its own, so a top-up is NOT a problem — it is the system working.
  // What reaches a manager is what the pass deliberately would NOT fix: hours
  // that went DOWN (never clawed back, by design), a month-set it could not
  // value, and a ledger read that could not see the whole window.
  // Open punches (operator 2026-09-15) — PREVENTION, and the only finding here
  // that is about the rep's data rather than the automation. It leads with the
  // count because "three reps, nine days" is the actionable shape, and names
  // the adjust-window boundary because a day past it cannot be fixed in-app.
  const op = report.openPunches;
  if (op) {
    if (op.error) {
      add('openPunch', 'scan', 'Open-punch check: the scan could not run (' + op.error +
        ') — an empty open-punch list below is NOT a clean board.');
    } else if (op.days > 0) {
      const who = (op.detail || []).map(function (d) {
        return d.name + (d.offboarded ? ', offboarded' : '') + ' (' + d.count + ')';   // F19 (cycle 25 E2)
      }).join(', ');
      add('openPunch', 'days', 'Open punches: ' + op.days + ' day(s) across ' + op.reps +
        ' rep(s) have no usable clock-in/clock-out pair — ' + who +
        '. Those days earn no hours and no PTO until they are fixed' +
        (op.window ? ' (checked ' + op.window.start + '…' + op.window.end + ')' : '') + '.');
      if (op.expiring > 0) {
        add('openPunch', 'expiring', 'Open punches: ' + op.expiring + ' of them fall out of the ' +
          ((op.window && op.window.adjustWindowDays) || CONFIG.ADJUST_WINDOW_DAYS) +
          '-day adjust window within a week — after that the in-app fix is gone and only a hand-edit will do.');
      }
    }
  }
  const ar = report.accrualReconcile;
  if (ar) {
    (ar.shortfalls || []).forEach(function (sf) {
      add('accrual', sf.id, 'PTO accrual: ' + sf.id + ' was credited for ' + sf.was + ' h in ' + sf.months +
        ' but the Timesheet now reads ' + sf.now + ' h — the balance was NOT reduced; check for a deleted punch.');
    });
    (ar.skipped || []).forEach(function (sk) {
      add('accrual', sk.id, 'PTO accrual: ' + sk.id + '\'s ' + sk.months + ' could not be reconciled (' + sk.why + ').');
    });
    if (ar.truncated) {
      add('accrual', 'truncated', 'PTO accrual: the reconcile ledger read hit its row cap, so an older month may not have been ' +
        'checked. Nothing was credited from a partial read.');
    }
    (ar.incomplete || []).forEach(function (ic) {
      add('accrual', ic.id, 'PTO accrual: ' + ic.id + ' has ' + ic.days + ' day(s) in ' + ic.months +
        ' with no usable clock-in/clock-out pair — those hours are earning no PTO until the punches are fixed.');
    });
  }
  if (report.syncFails && report.syncFails.count > 0) {
    add('syncFails', '', report.syncFails.count + ' personal-sheet sync failure(s) in the last ' + report.syncFails.windowDays + ' day(s).');
  }
  if (report.witnessFails && report.witnessFails.recent) {
    add('witness', '', 'A tamper-witness audit row was LOST in the last 48h (' +
      report.witnessFails.lastAction + '; ' + report.witnessFails.count +
      ' total) — a signed/submitted record has no independent audit witness. See INV-113/122.');
  }
  // F30 (cycle 26): the app-activity record is written best-effort on every
  // gesture ping, and a failed write reached only console.warn — Day Edit then
  // read "No app activity recorded" for a rep who was working.
  if (report.activityLogFails && report.activityLogFails.count > 0) {
    const af = report.activityLogFails;
    add('activityLog', '', 'The app-activity log could not be written ' + af.count + ' time(s), most recently ' + (af.lastMgr || 'recently') +
      (af.lastError ? ' (' + af.lastError + ')' : '') + ' — Day Edit and Team Punches may show no activity, or less, for work that happened.');
  }
  // F34 (Cycle 28): the delivery log is how "was that email sent?" is
  // answered, and a row it could not write is an email with no record.
  if (report.deliveryLogFails && report.deliveryLogFails.count > 0) {
    const df = report.deliveryLogFails;
    add('deliveryLog', '', 'The email delivery log could not be written ' + df.count + ' time(s), most recently ' + (df.lastMgr || 'recently') +
      (df.lastError ? ' (' + df.lastError + ')' : '') + ' — Admin → System → Email deliveries may show no row for an email that was sent, refused or turned off.');
  }
  // F31 (Cycle 28): the holiday calendar could not be read.
  if (report.holidayCalendar && report.holidayCalendar.error) {
    add('holidays', 'unreadable', 'The Company Holidays calendar (the CDR Report) could not be read (' + String(report.holidayCalendar.error).slice(0, 160) +
      ') — routine mail goes out on every weekday until it can, a company holiday included, and working-day counts use the US federal list.');
  }
  (report.detectors || []).forEach(function (c) {
    if (c && c.ok === false) add('detector', c.key, 'Detector dead: ' + c.label + ' — ' + c.detail);
  });
  // (e) K-A alternative — the last nightly self-test reported failures (or
  // crashed). null = never ran, NOT a problem (fresh-deploy posture).
  if (report.selfTest && report.selfTest.fail > 0) {
    add('selfTest', 'fail', 'The nightly self-test (' + (report.selfTest.mode || '?') + ') reported ' +
      report.selfTest.fail + ' failing test(s) on ' + (report.selfTest.date || '?') +
      (report.selfTest.error ? ' — ' + report.selfTest.error : '') + '.');
  }
  // (g) Pre-pilot observability (operator 2026-08-13): a client-error BURST in
  // the last 24h rides the health dot + daily failure digest. THRESHOLDED —
  // INV-150's "a single benign browser quirk must not nag daily" rationale is
  // preserved by the floor, not abandoned; a burst this size means reps are
  // hitting real breakage.
  if (report.clientErrors && report.clientErrors.error) {
    // Follow-up to A6 (cycle 22): the panel named an unreadable beacon, but
    // the dot and the digest counted 0 errors — a burst would read as quiet.
    add('clientErrors', 'read', 'Client errors could not be read (' + report.clientErrors.error +
      ') — a burst of rep-side failures would not show here. See Admin → Automation Health → Client errors.');
  } else if (report.clientErrors && report.clientErrors.last24h >= CLIENT_ERR_PROBLEM_MIN) {
    add('clientErrors', '', report.clientErrors.last24h + ' client error(s) in the last 24h — reps are hitting ' +
      'real breakage. See Admin → Automation Health → Client errors.');
  }
  // (f) F15 — the self-test STARTED and never finished (a stuck {running:true}
  // sentinel). An execution-time-limit kill is not catchable, so without this
  // the run's outcome stayed at the PREVIOUS value — a chronically
  // timing-out suite reported green beside a fresh heartbeat. A run in flight
  // right now is NOT a problem; only a stale sentinel is.
  if (report.selfTest && report.selfTest.stuck) {
    add('selfTest', 'stuck', 'The nightly self-test (' + (report.selfTest.mode || '?') +
      ') started on ' + (report.selfTest.date || '?') +
      ' and never finished — it was almost certainly killed by the 6-minute execution limit, ' +
      'so its last reported result is stale. Run it from the editor to see where it stalls.');
  }
  return done();
}
/** Batch K (E) — lightweight manager health badge behind the shell's Manage
 *  health dot. MANAGER-gated (the failure digest's audience — the Admin-gated
 *  panels stay the detail surface; this returns only a count, no config
 *  detail). Whole-result cached 10 min org-wide; best-effort throughout —
 *  any failure returns {failing:false} silently (the daily digest and the
 *  Admin Automation Health panel are the backstops, so a broken badge must
 *  never noise the shell). */
function getAutomationHealthBadge() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const cache = CacheService.getScriptCache();
    const KEY = 'auto_health_badge_v1';
    const hit = cache.get(KEY);
    if (hit) { try { return JSON.parse(hit); } catch (e) {} }
    let res;
    try {
      const problems = automationProblems_(computeAutomationHealth_());
      res = { failing: problems.length > 0, count: problems.length };
    } catch (e) {
      // CORE-02 (cycle 23): a check that could not run is UNKNOWN, never
      // "not failing" — and it is not cached, or one bad read would clear
      // every manager's dot for ten minutes. The client keeps the dot as-is.
      Logger.log('getAutomationHealthBadge compute failed: ' + e.message);
      return { failing: null, unknown: true, count: 0 };
    }
    try { cache.put(KEY, JSON.stringify(res), 600); } catch (e) {}
    return res;
  } catch (err) {
    return { failing: null, unknown: true, count: 0 };
  }
}
/** K-A alternative (operator-approved) — nightly IN-PROJECT self-test, the
 *  credential-free stand-in for editor-suite CI. Runs where the code lives:
 *  on the DEV blue-green instance (INSTANCE_LABEL set, INSTANCE_IS_PROD not
 *  'true') the FULL runAllTests suite executes against the copy sheets; on
 *  any other instance (incl. plain prod) only runSmokeTests runs — pure
 *  logic, zero spreadsheet writes, safe on the live store by construction
 *  (and runAllTests' own assertNotProdInstance_ guard stays the backstop).
 *  Outcome lands in the SELF_TEST_LAST_RESULT Script Property, which
 *  computeAutomationHealth_/automationProblems_ surface (Admin panel, shell
 *  health dot, failure digest); a failing run ALSO emails MANAGER_EMAILS
 *  directly (best-effort) with the failed test names. Heartbeat-stamped
 *  BEFORE the run (trigger liveness observable even if the suite crashes,
 *  the INV-151 posture). INV-44 trigger-handler gate. Silent when green. */
function runNightlySelfTest() {
  assertManagerCaller_('runNightlySelfTest');
  // CORE-03 (cycle 23): a MANAGER could call this from the browser. It stamped
  // the heartbeat and the running sentinel, then the suite's owner check threw,
  // so it stored a failed self-test and emailed every manager — a false red,
  // and a fresh heartbeat that masked a dead 1am trigger for 26 hours. It runs
  // from its own trigger (the script owner); anyone else is refused BEFORE
  // anything is stamped.
  if (!callerIsScriptOwner_()) {
    return { error: 'runNightlySelfTest runs from its own trigger as the script owner — not from the browser. Nothing was recorded.' };
  }
  stampDigestLastRun_('selfTest');
  // ST2 (cycle 25 E1): the run's outcome is recorded under NightlySelfTest.
  // Failing TESTS are a finished run (ok) — they ride SELF_TEST_LAST_RESULT
  // and their own finding; a CRASHED run is a failed one.
  return runAutomationJob_('NightlySelfTest', function () {
    try {
      if (typeof runSmokeTests !== 'function' || typeof _TEST_STATE === 'undefined') {
        Logger.log('runNightlySelfTest: test suite not present in this project — skipping.');
        return { outcome: automationOutcome_('ok') };
      }
      // A5 (cycle 13): the full suite runs ONLY on a CONFIRMED dev instance —
      // both markers present (isDevInstance_). The old inline test inferred dev
      // from the presence of INSTANCE_LABEL alone, so labelling prod (which the
      // docs recommend, to tell the two tabs apart) silently promoted this to
      // `runAllTests` against live payroll every night; assertNotProdInstance_
      // does not catch it, because it only fires on INSTANCE_IS_PROD === 'true'.
      const isDev = isDevInstance_();
      const mode = isDev ? 'full' : 'smoke';
      // …and say so when a HALF-configured dev instance gets downgraded, rather
      // than silently running smoke forever. A labelled instance with no explicit
      // INSTANCE_IS_PROD is exactly the ambiguous case; the note rides the stored
      // result into Automation Health so the operator can finish the setup.
      const needsMarker = !isDev && !!instanceLabel_();
      const note = needsMarker
        ? 'Full suite skipped: INSTANCE_LABEL is set but INSTANCE_IS_PROD is not. ' +
          'Set it explicitly ("false" on dev, "true" on prod) — an unset value is treated as production.'
        : '';
      // F15 (cycle 12) — RUNNING sentinel. The heartbeat above proves the TRIGGER
      // fired, but the outcome below is written only on a normal return or a
      // CATCHABLE throw. An Apps Script execution-time-limit kill is not
      // reliably catchable, and on the dev instance this branch runs the FULL
      // 281-test suite against live spreadsheets — plausibly over the 6-minute
      // ceiling. In that case the heartbeat was fresh while
      // SELF_TEST_LAST_RESULT still held the PREVIOUS result, so a chronically
      // timing-out suite reported GREEN and nothing surfaced it: the mechanism
      // built to catch post-deploy regressions could silently stop running (the
      // cycle-7 "detector that can never fire" class, in the newest detector).
      // Stamping {running:true} first means a killed run leaves the sentinel
      // behind, and automationProblems_ treats a STALE one as a failure.
      try {
        propSetBounded_(SELF_TEST_RESULT_PROP, JSON.stringify({
          running: true, startedAt: Date.now(), mode: mode,
          date: fmtDate_(new Date()) + ' ' + fmtTime_(new Date()),
          pass: 0, fail: 0, skip: 0,
        }), { mode: 'degrade', shrink: propShrinkStripFields_(['note', 'error']) });
      } catch (e) {}
      // Batch S: runAllTests runs the sharded list (smoke, then integration A,
      // then B) SEQUENTIALLY in this one execution — the ~6-min quiet-window
      // runtime sits far under the 30-min ceiling; the Part A/B entry points
      // exist for a mid-shift manual run, not for the nightly.
      if (isDev) runAllTests(); else runSmokeTests();
      const res = {
        date: fmtDate_(new Date()) + ' ' + fmtTime_(new Date()),
        mode: mode, pass: _TEST_STATE.pass, fail: _TEST_STATE.fail, skip: _TEST_STATE.skip,
        note: note,   // A5 — surfaced in the Admin panel; '' on a settled instance
      };
      try { propSetBounded_(SELF_TEST_RESULT_PROP, JSON.stringify(res), { mode: 'degrade', shrink: propShrinkStripFields_(['note', 'error']) }); } catch (e) {}
      if (res.fail > 0) {
        const names = (_TEST_STATE.results || [])
          .filter(function (r) { return r.status === 'FAIL'; })
          .map(function (r) { return r.name; }).slice(0, 20);
        selfTestFailureEmail_(mode, res, names);
      }
      Logger.log('runNightlySelfTest (' + mode + '): ' + res.pass + ' passed, ' + res.fail + ' failed, ' + res.skip + ' skipped.');
      return { pass: res.pass, fail: res.fail, skip: res.skip, mode: mode, outcome: automationOutcome_('ok') };
    } catch (err) {
      // A crashed run IS a failure — record + email best-effort.
      const res = {
        date: fmtDate_(new Date()) + ' ' + fmtTime_(new Date()),
        mode: 'error', pass: 0, fail: 1, skip: 0,
        error: String(err && err.message || err).substring(0, 300),
      };
      try { propSetBounded_(SELF_TEST_RESULT_PROP, JSON.stringify(res), { mode: 'degrade', shrink: propShrinkStripFields_(['note', 'error']) }); } catch (e) {}
      selfTestFailureEmail_('error', res, [res.error]);
      Logger.log('runNightlySelfTest failed: ' + (err && err.message));
      return { outcome: automationOutcome_('failed', 'the self-test run crashed: ' + res.error) };
    }
  });
}
/** Best-effort failure notification for the nightly self-test (INV-14 —
 *  never throws). PHI-free: test names / a truncated error only. */
function selfTestFailureEmail_(mode, res, names) {
  try {
    const mgrEmails = getManagerEmails_();
    if (!mgrEmails.length) return;
    const items = (names || []).map(function (n) {
      return '<li style="margin:3px 0;">' + esc_(String(n)) + '</li>';
    }).join('');
    const bodyHtml = '<p style="margin:0 0 10px;">The nightly self-test (' + esc_(mode) + ' mode) reported ' +
      esc_(String(res.fail)) + ' failure(s) — ' + esc_(String(res.pass)) + ' passed, ' +
      esc_(String(res.skip)) + ' skipped.</p>' +
      (items ? '<ul style="margin:0;padding-left:18px;">' + items + '</ul>' : '') +
      '<p style="margin:10px 0 0;">Open the Apps Script editor and run the suite for detail.</p>';
    try {
      appSendMail_({
        to: mgrEmails.join(','),
        subject: 'Team Tools — nightly self-test: ' + res.fail + ' failure(s)',
        body: 'Nightly self-test (' + mode + '): ' + res.fail + ' failure(s).\n\n' + (names || []).join('\n'),
        htmlBody: buildBrandedEmailHtml_('Nightly self-test failed', bodyHtml, { tone: 'warn', subLabel: 'Self-Test' }),
      });
    } catch (e) {
      logDigestDelivery_('selfTest', mgrEmails, 'failed', res.fail, e.message);   // E1 follow-ups
      throw e;
    }
    logDigestDelivery_('selfTest', mgrEmails, 'sent', res.fail, mode + ' mode');   // E1 follow-ups
  } catch (e) { Logger.log('selfTestFailureEmail_ failed: ' + e.message); }
}
function sendAutomationHealthDigest() {
  assertManagerCaller_('sendAutomationHealthDigest');
  return runAutomationJob_('AutomationHealthDigest', function () {
    const mgrEmails = getManagerEmails_();
    if (!mgrEmails.length) {
      Logger.log('No manager emails — skipping automation-health digest.');
      return { outcome: automationOutcome_('idle') };   // nobody to send to proves nothing
    }
    let report = null;
    try { report = computeAutomationHealth_(); }
    catch (e) {
      // F-20: the watchdog's own failure used to reach nobody — a Logger line
      // and a silent return. It is a FAILED run (the panel lists every stamped
      // key) and the heartbeat stays UNSTAMPED, so a dead computation reads
      // stale too.
      Logger.log('automation-health digest: report failed: ' + e.message);
      logDigestDelivery_('automationHealth', mgrEmails, 'failed', null, 'the health report could not be computed: ' + e.message);   // G3
      return { outcome: automationOutcome_('failed', e.message) };
    }

    const problems = automationProblems_(report);

    if (!problems.length) {
      stampDigestLastRun_('automationHealth');
      logDigestDelivery_('automationHealth', mgrEmails, 'empty', 0, 'all clear — nothing to report');   // G3
      Logger.log('automation-health digest: all clear, nothing to send.');
      return { outcome: automationOutcome_('ok') };
    }

    const itemsHtml = '<ul style="margin:0;padding-left:18px;">' +
      problems.map(function (p) { return '<li style="margin:4px 0;">' + esc_(p) + '</li>'; }).join('') + '</ul>';
    const bodyHtml = '<p style="margin:0 0 10px;">Automated checks found ' + problems.length +
      ' issue(s) with the Team Tools automation. Open Call Notes → Admin → Automation Health for detail.</p>' + itemsHtml;
    const textBody = 'Automation health — ' + problems.length + ' issue(s):\n\n' +
      problems.map(function (p) { return '• ' + p; }).join('\n') +
      '\n\nOpen Call Notes → Admin → Automation Health for detail.';
    try {
      appSendMail_({
        to: mgrEmails.join(','),
        subject: 'Team Tools — automation health: ' + problems.length + ' issue(s) need attention',
        body: textBody,
        htmlBody: buildBrandedEmailHtml_('Automation health needs attention', bodyHtml, { tone: 'warn', subLabel: 'Automation Health' }),
      });
    } catch (mailErr) {
      // CORE-02 + MAIL-4 (cycle 23): the heartbeat and the clear used to land
      // BEFORE the send, so an undelivered digest read as a clean run.
      Logger.log('automation-health digest send failed: ' + mailErr.message);
      logDigestDelivery_('automationHealth', mgrEmails, 'failed', problems.length, mailErr.message);   // G3
      return { outcome: automationOutcome_('failed', 'the digest found ' + problems.length + ' issue(s) but could not be sent: ' + mailErr.message) };
    }
    stampDigestLastRun_('automationHealth');
    logDigestDelivery_('automationHealth', mgrEmails, 'sent', problems.length, '');   // G3
    Logger.log('sendAutomationHealthDigest: ' + problems.length + ' issue(s) emailed to ' + mgrEmails.length + ' manager(s).');
    return { outcome: automationOutcome_('ok') };
  });
}
/** Storage Health (#1) — ADMIN-gated (`callerEmp.isAdmin` — F-26), read-only
 *  one-pane-of-glass over every
 *  spreadsheet the app uses: which Script Property resolves it, whether it's
 *  configured + reachable, and — the headline — whether its timezone matches
 *  CONFIG.TIMEZONE (a mismatch silently drifts every coerced date/time read;
 *  the runAllTests S1.1 tripwire only covers the ADP sheet, this covers all of
 *  them). PHI-free: returns store metadata + names/urls + tz only, never any
 *  row content. Rendered in the Call Notes Admin tab beside Automation Health. */
function getStorageHealth(opts) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    // #3 — the KB-embed Drive scan runs for the Storage Health panel (default)
    // but is skipped by getDeployReadiness, which only bands store config.
    const scanEmbeds = !opts || opts.scanEmbeds !== false;
    // FO-26-98: the unused-article-image count rides the same opt-out — a
    // search of two spreadsheets, so deploy readiness skips it.
    const scanImages = !opts || opts.scanImages !== false;
    // Drive capability probe — same opt-out posture as the embed scan, so
    // getDeployReadiness keeps its documented "composes, never scans"
    // property (it makes no network call of its own).
    const checkDrive = !opts || opts.checkDrive !== false;
    const props = PropertiesService.getScriptProperties();
    const cfgTz = CONFIG.TIMEZONE;
    const isPlaceholder = storePlaceholder_;

    // Open a resolved id and report reachability / name / tz / tz-match.
    const probe = function (spec) {
      const out = {
        label: spec.label, role: spec.role, cls: spec.cls, retention: spec.retention,
        prop: spec.prop, source: spec.source, note: spec.note || '',
        // ADM-04 (cycle 23): a store that FALLS BACK onto another one is NOT
        // configured — `!!spec.id` was always true for Forms and Dept Requests
        // (the fallback id is the ADP sheet's), so "PHI on the payroll sheet"
        // read as OK on every surface. The fallback is still opened below, so
        // reachability and tz stay visible.
        configured: (spec.configured !== undefined) ? !!spec.configured : !!spec.id,
        reachable: false, name: '', tz: '', tzMatch: null, url: '',
      };
      if (!spec.id) return out;
      try {
        const ss = SpreadsheetApp.openById(spec.id);
        out.reachable = true;
        out.name = ss.getName();
        out.tz = ss.getSpreadsheetTimeZone();
        out.tzMatch = tzEquivalent_(out.tz, cfgTz);   // alias-aware (Calcutta ≡ Kolkata)
        // Cycle 7 (M-14 class): surface the LOCALE too — a coercing locale
        // turns stored ISO-T strings into Dates on read (the formTokenCellMs_
        // bug class); tz checks alone never showed this drift axis.
        try { out.locale = ss.getSpreadsheetLocale(); } catch (e2) { out.locale = ''; }
        out.url = ss.getUrl();
      } catch (e) { out.error = e.message; }
      return out;
    };

    const stores = [];
    const adpProp = props.getProperty('ADP_SS_ID');
    const adpId = adpProp || (isPlaceholder(CONFIG.ADP_SS_ID) ? '' : CONFIG.ADP_SS_ID);
    stores.push(probe({ label: 'Time Clock / ADP', role: 'Roster, Timesheet, TimeOffRequests, shared AuditLog, punch-adjust',
      cls: 'Payroll', retention: 'Kept · ' + diagRetentionText_(), prop: 'ADP_SS_ID', id: adpId,
      source: adpProp ? 'Script Property' : (adpId ? 'CONFIG' : 'unset'),
      note: adpId ? '' : 'Set ADP_SS_ID — the app fails on first sheet open without it.' }));

    const cdrProp = props.getProperty('CDR_SS_ID');
    const cdrId = cdrProp || (isPlaceholder(CONFIG.CDR_SS_ID) ? '' : CONFIG.CDR_SS_ID);
    const cdrStore = probe({ label: 'CDR Report', role: 'DQE + CSR Transfer + Agent Alias Overrides + Company Holidays + Dashboard Standards (read-only)',
      cls: 'External', retention: 'n/a — owned by call-data-reporting', prop: 'CDR_SS_ID', id: cdrId,
      source: cdrProp ? 'Script Property' : (cdrId ? 'CONFIG' : 'unset'),
      note: cdrId ? '' : 'Optional — Metrics + the shift-stats CDR overlay degrade gracefully when unset.' });
    // F-08 / F-09 (2026-09-17): the two PUBLISHED tabs this app judges against
    // ride the row, each with the SOURCE its reader resolved. Both readers
    // fall back or go silent without a word to the operator — the answer
    // standard to "no target, tone or badge" (H2), the holiday calendar to
    // the computed federal list (H1, g123) — and neither state was visible
    // anywhere. Reachable store only: an unreachable one is already the
    // row's own fail finding. Each probe is best-effort and reports its own
    // failure as source 'unavailable' rather than taking the inventory down.
    if (cdrStore.reachable) {
      cdrStore.standard = cdrStandardProbe_();
      cdrStore.holidays = cdrHolidayProbe_();
      cdrStore.partialDays = cdrPartialProbe_();   // Batch PD
    }
    stores.push(cdrStore);

    const intakeProp = props.getProperty('INTAKE_SS_ID');
    const intakeId = intakeProp || (isPlaceholder(CONFIG.INTAKE.SS_ID) ? '' : CONFIG.INTAKE.SS_ID);
    // F23 (cycle 26): this row said "Optional purge". No purge of this store
    // exists — every submission, and the feedback written about one, is kept —
    // and an operator deciding what to do about PHI at rest read it as a
    // setting they had. The feedback tab was not named anywhere either.
    stores.push(probe({ label: 'Intake (PHI)', role: 'Offerings + PPD/PMD/PAP submissions + ' + CONFIG.INTAKE.FEEDBACK_TAB,
      cls: 'PHI', retention: 'Kept — no purge exists', prop: 'INTAKE_SS_ID', id: intakeId,
      source: intakeProp ? 'Script Property' : (intakeId ? 'CONFIG' : 'unset'),
      note: intakeId ? '' : 'Set INTAKE_SS_ID — Intake fails on first preview/send without it.' }));

    const formsProp = props.getProperty('FORMS_SS_ID');
    const formsId = formsProp || adpId;
    stores.push(probe({ label: 'Forms (PHI)', role: 'FormTokens + FormSubmissions',
      cls: 'PHI', retention: '90-day purge (if enabled)', prop: 'FORMS_SS_ID', id: formsId, configured: !!formsProp,
      source: formsProp ? 'Script Property' : (formsId ? 'ADP fallback' : 'unset'),
      note: formsProp ? '' : 'Unset → form PHI is co-located with the ADP/payroll sheet. Recommend setting FORMS_SS_ID to the Intake spreadsheet.' }));

    // F-11 (2026-09-18): the DeptRequests tab carries a PatientTrx column
    // (operator testing note 6) — the store is PHI-adjacent, defaults onto
    // the ADP/payroll sheet, and was probed by nothing. Same fallback posture
    // as Forms: unset warns and recommends the PHI store.
    const drProp = props.getProperty('DEPT_REQUESTS_SS_ID');
    const drId = drProp || adpId;
    stores.push(probe({ label: 'Dept Requests (PHI-adjacent)', role: 'DeptRequests (inter-department request tracker; PatientTrx names a patient)',
      cls: 'PHI-adjacent', retention: 'Kept', prop: 'DEPT_REQUESTS_SS_ID', id: drId, configured: !!drProp,
      source: drProp ? 'Script Property' : (drId ? 'ADP fallback' : 'unset'),
      note: drProp ? '' : 'Unset → DeptRequests rows (each names a patient + TRX) are co-located with the ADP/payroll sheet. Recommend setting DEPT_REQUESTS_SS_ID to the Intake spreadsheet.' }));

    const kbProp = props.getProperty('KB_SS_ID');
    const kbId = kbProp || (isPlaceholder(CONFIG.KB.SS_ID) ? '' : CONFIG.KB.SS_ID);
    // OOP pricing and delivery reach are NAMED TABS in this store rather than a
    // store of their own (operator 2026-09-16) — the InsurancePayors pattern.
    // They are named in the role so this row's reachability and TIMEZONE verdict
    // is visibly theirs too: an EffectiveDate column is a coerced date read, so
    // a tz drift here shows a customer a different date than the sheet does.
    const kbStore = probe({ label: 'Knowledge Base + Training',
      role: 'KB, KbViews, Training/Quiz tabs, InsurancePayors, OopPricing, LocationAcceptance',
      cls: 'PHI-free', retention: 'Kept · KbSearchSignal ' + KB_SEARCH_SIGNAL_DAYS + 'd purge', prop: 'KB_SS_ID', id: kbId,
      source: kbProp ? 'Script Property' : (kbId ? 'CONFIG' : 'unset'),
      note: kbId ? '' : 'Set KB_SS_ID — Reference + Training fail without it.' });
    stores.push(kbStore);

    const hrProp = props.getProperty('HR_DOCS_SS_ID');
    stores.push(probe({ label: 'Employee Docs (HR)', role: 'EmpDocs + DocSignatures',
      cls: 'HR — keep-forever', retention: 'Never purged', prop: 'HR_DOCS_SS_ID', id: hrProp || '',
      source: hrProp ? 'Script Property' : 'unset',
      note: hrProp ? '' : 'Unset → Employee Docs is disabled (no fallback store, by design — INV-122).' }));

    // QA (recordings) store — operator 2026-08-28 #3: the retention field
    // reflects the LIVE review-record window (qaReviewRetentionDays_), so an
    // enabled purge is visible where every other store's policy already is.
    // Review RECORDS only — the QaRecordings index + Drive audio files are
    // never purged (INV-196).
    const qaProp = props.getProperty('QA_SS_ID');
    const qaDays = qaReviewRetentionDays_();
    stores.push(probe({ label: 'QA (recordings)', role: 'QaRecordings index + QaComments + QaScorecards',
      cls: 'QA/HR-adjacent', prop: 'QA_SS_ID', id: qaProp || '',
      retention: qaDays > 0
        ? ('Review-record purge ENABLED — ' + qaDays + ' days (QaComments + QaScorecards only; recordings index + Drive files never touched)')
        : 'Review-record purge disabled (QA_REVIEW_RETENTION_DAYS unset/0) — review records kept',
      source: qaProp ? 'Script Property' : 'unset',
      note: qaProp ? '' : 'Unset → the QA tool shows its not-configured screen (no fallback store, by design — INV-196).' }));

    // Per-rep Call Notes Sheets — probe each enrolled rep (the established
    // cross-rep walk cost, e.g. managerGetUnresolvedActionCount). Summarize
    // reachability + tz drift; list up to 20 problem Sheets.
    const roster = getEmployeeRosterRows_();
    let enrolled = 0, reachable = 0, tzMismatch = 0;
    const problems = [];
    for (let i = 1; i < roster.length; i++) {
      const sid = cnEnrolledSheetId_(roster[i]);   // F14: trimmed predicate
      if (!sid) continue;
      enrolled++;
      const nm = String(roster[i][EMP.NAME] || '').trim();
      try {
        const rss = SpreadsheetApp.openById(sid);
        reachable++;
        const rtz = rss.getSpreadsheetTimeZone();
        if (!tzEquivalent_(rtz, cfgTz)) {
          tzMismatch++;
          if (problems.length < 20) {
            let rurl = '';
            try { rurl = rss.getUrl(); } catch (e2) {}
            problems.push({ name: nm, issue: 'tz ' + rtz, url: rurl });
          }
        }
      } catch (e) { if (problems.length < 20) problems.push({ name: nm, issue: 'unreachable' }); }
    }
    stores.push({
      label: 'Call Notes (per-rep)', role: enrolled + ' enrolled rep Sheet(s)',
      cls: 'PHI', retention: 'Optional purge', prop: 'Employees col L (CallNotesSheetId)',
      source: 'roster', configured: enrolled > 0,
      reachable: enrolled === 0 ? null : (reachable === enrolled),
      tzMatch: enrolled === 0 ? null : (tzMismatch === 0),
      perRep: { enrolled: enrolled, reachable: reachable, tzMismatch: tzMismatch, problems: problems },
      note: enrolled === 0 ? 'No reps enrolled yet.'
        : (reachable + '/' + enrolled + ' reachable' + (tzMismatch ? ('; ' + tzMismatch + ' tz-mismatched') : '')),
    });

    // #3 — probe KB embeds for a dead/moved Drive file or lost deployer access
    // (a silently-broken embed reads as neither "stale" nor "unreachable store").
    // Only when the KB store itself is reachable; bounded + best-effort; PHI-free.
    let kbEmbeds = null;
    if (scanEmbeds && kbStore.reachable) kbEmbeds = kbScanBrokenEmbeds_(KB_EMBED_SCAN_CAP);
    const kbImages = (scanImages && kbStore.reachable) ? kbImageUsage_() : null;   // FO-26-98

    // Cycle 7 (M-14 class): locale-consistency pass — every store's locale
    // should match the ADP sheet's (the baseline the coercion-recovery helpers
    // assume). A drifted locale is warn-level: it changes WHICH string shapes
    // Sheets coerces to Dates on read.
    const adpLocale = (stores[0] && stores[0].locale) || '';
    if (adpLocale) {
      stores.forEach(function (s) {
        if (s.locale === undefined) return;             // per-rep summary row
        s.localeMatch = s.locale ? (s.locale === adpLocale) : null;
      });
    }

    // Drive is the ONE capability every store probe above cannot see: the
    // stores are Sheets, and a missing /auth/drive grant breaks the KB image
    // export, the embed reachability scan and QA recording playback while
    // every row here still reads OK. driveAccessStatus_ is total (it swallows
    // its own failures into granted:null), but keep the call defensive so a
    // surprise can never take down the inventory.
    let drive = null;
    if (checkDrive) {
      try { drive = driveAccessStatus_(); }
      catch (e) { drive = { scope: DRIVE_WRITE_SCOPE, granted: null, error: String((e && e.message) || e),
                            reauthHint: DRIVE_REAUTH_HINT, folderProp: KB_IMAGES_FOLDER_PROP,
                            folderId: '', folderOk: null, folderError: '' }; }
    }
    // F3 — the SECOND app-wide fact no store row can see: where copies of
    // every outgoing email are going. One property read, already memoized;
    // no probe, so it rides every call (unlike the Drive check).
    let mailBcc = null;
    try { mailBcc = mailBccStatus_(); } catch (e) { mailBcc = null; }
    // Q3 — the THIRD app-wide fact no store row can see: the Script Property
    // store itself (a 500KB store, 9KB per value — every operator blob lives
    // there). One read, values counted and never returned.
    let propStore = null;
    try { propStore = scriptPropertiesStatus_(); } catch (e) { propStore = null; }
    // 25post — the deploying account's email allowance left today.
    const mailQuota = mailQuotaStatus_();
    const routeLookups = routeLookupStatus_();   // 25post round 12 E2 (b)
    return { configTimezone: cfgTz, adpLocale: adpLocale, stores: stores, kbEmbeds: kbEmbeds, kbImages: kbImages,
             drive: drive, mailBcc: mailBcc, propStore: propStore, mailQuota: mailQuota, routeLookups: routeLookups };
  } catch (err) { return { error: err.message }; }
}

// ── Stored-formula scan (cycle 22 S2 follow-on) ────────────────────────────
// S2 made every app write land as LITERAL text, but it cannot reach back: a
// note, a label or a reason typed as `=…` (or `+`/`-`/`@` before a non-number)
// BEFORE the boundary shipped was stored as a live formula, and still is. The
// app never writes a formula, so every hit on an app-written tab is text that
// Sheets evaluated. This walks every store the app writes — the same resolvers
// the writers use, so it scans exactly where they wrote — and reports each
// formula cell by store, tab and A1. READ-ONLY: it changes nothing, and fixing
// a hit is a hand edit (prefix the cell with an apostrophe).
//
// Honest failure (g48/g53): a store that could not be opened, and every store
// the time budget did not reach, is NAMED in the result — an empty hit list is
// a clean bill only when `unscanned` and every `error` are empty too.
const FORMULA_SCAN_MAX_HITS = 200;
const FORMULA_SCAN_EXCERPT = 60;
const FORMULA_SCAN_BUDGET_MS = 240000;
// Tabs an operator maintains by hand: a formula there may be theirs on purpose,
// so a hit is labelled rather than presumed to be typed text.
const FORMULA_SCAN_OPERATOR_TABS = ['Employees', 'InsurancePayors', 'OopPricing', 'LocationAcceptance', 'Offerings'];

/** A1 column letters for a 0-based index (A … Z, AA …) — sheetColLetter_ stops at Z. */
function formulaScanCol_(i) {
  let n = i + 1, s = '';
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
/** PURE — the formula cells of one tab's getFormulas() grid, as
 *  `{ cell, formula }` (the formula cut to an excerpt), up to `room` of them;
 *  `count` is the true total so a capped list still says how many there were. */
function formulaHitsFromGrid_(grid, room) {
  const hits = [];
  let count = 0;
  (grid || []).forEach(function (row, r) {
    (row || []).forEach(function (f, c) {
      if (!f) return;
      count++;
      if (hits.length < room) {
        const s = String(f);
        hits.push({ cell: formulaScanCol_(c) + (r + 1),
          formula: s.length > FORMULA_SCAN_EXCERPT ? s.slice(0, FORMULA_SCAN_EXCERPT) + '…' : s });
      }
    });
  });
  return { hits: hits, count: count };
}
/** The walk, over `targets` = [{ label, open: fn → Spreadsheet }]. A store is
 *  scanned once however many labels resolve to it (Forms and Dept Requests
 *  fall back onto the ADP sheet). `now` is injectable for the budget pin. */
function scanStoredFormulas_(targets, deadline, now) {
  const clock = now || function () { return Date.now(); };
  const out = { stores: [], hits: [], total: 0, capped: false, unscanned: [] };
  const seen = {};
  for (let t = 0; t < targets.length; t++) {
    const tg = targets[t];
    if (clock() > deadline) { out.unscanned.push(tg.label); continue; }
    // ADM-08 (cycle 23): a NO-FALLBACK store that is simply unset (HR, QA) is
    // a deployment without that feature, not a store that could not be opened
    // — reported as an error, it kept the scan from ever reading clean (g02).
    let isSet = true;
    try { isSet = !tg.configured || !!tg.configured(); } catch (e) { isSet = true; }
    if (!isSet) { out.stores.push({ label: tg.label, notConfigured: true }); continue; }
    let ss;
    try { ss = tg.open(); } catch (e) { out.stores.push({ label: tg.label, error: e.message }); continue; }
    if (!ss) { out.stores.push({ label: tg.label, error: 'not configured' }); continue; }
    let id = '';
    try { id = ss.getId(); } catch (e) { id = ''; }
    if (id && seen[id]) { out.stores.push({ label: tg.label, sameAs: seen[id] }); continue; }
    if (id) seen[id] = tg.label;
    const row = { label: tg.label, tabs: 0, count: 0 };
    try {
      const sheets = ss.getSheets();
      for (let k = 0; k < sheets.length; k++) {
        const sh = sheets[k];
        const name = sh.getName();
        if (sh.getLastRow() < 1 || sh.getLastColumn() < 1) { row.tabs++; continue; }
        const found = formulaHitsFromGrid_(sh.getDataRange().getFormulas(), FORMULA_SCAN_MAX_HITS - out.hits.length);
        row.tabs++;
        row.count += found.count;
        found.hits.forEach(function (h) {
          out.hits.push({ store: tg.label, tab: name, cell: h.cell, formula: h.formula,
            operatorTab: FORMULA_SCAN_OPERATOR_TABS.indexOf(name) >= 0 });
        });
      }
    } catch (e) { row.error = e.message; }
    out.total += row.count;
    out.stores.push(row);
  }
  out.capped = out.total > out.hits.length;
  return out;
}
/** Admin → System → "Scan for stored formulas". ADMIN-gated (the stores it
 *  reads include PHI); read-only; returns cell references and a short formula
 *  excerpt, never a row. The CDR Report is not scanned — another repo owns it,
 *  and its formulas are its own. */
function adminScanStoredFormulas() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    const targets = [
      { label: 'Time Clock / ADP', open: getAdpSS_ },
      { label: 'Forms (PHI)', open: getFormsSS_ },
      { label: 'Dept Requests', open: getDeptRequestsSS_ },
      { label: 'Intake (PHI)', open: getIntakeSS_ },
      { label: 'Knowledge Base + Training', open: getKbSS_ },
      { label: 'Employee Docs (HR)', open: getHrDocsSS_, configured: hrDocsConfigured_ },
      { label: 'QA (recordings)', open: getQaSS_, configured: qaStoreConfigured_ },
    ];
    const roster = getEmployeeRosterRows_();
    for (let i = 1; i < roster.length; i++) {
      const sid = cnEnrolledSheetId_(roster[i]);
      if (!sid) continue;
      const nm = String(roster[i][EMP.NAME] || '').trim() || sid;
      targets.push({ label: 'Call Notes — ' + nm, open: function () { return SpreadsheetApp.openById(sid); } });
    }
    const res = scanStoredFormulas_(targets, Date.now() + FORMULA_SCAN_BUDGET_MS);
    res.maxHits = FORMULA_SCAN_MAX_HITS;
    return res;
  } catch (err) { return { error: err.message }; }
}

/** F-08 — the Dashboard Standards verdict as the Storage Health row carries
 *  it: {dept, target, band, source, error}. Same reader as Metrics
 *  (getCdrDashboardStandard_, so its 1h cache applies — the detail says so). */
function cdrStandardProbe_() {
  try {
    const std = getCdrDashboardStandard_() || {};
    return { dept: std.dept || '', target: (std.target == null ? null : std.target),
             band: (std.band == null ? null : std.band), source: std.source || 'unavailable',
             error: std.error || '' };
  } catch (e) { return { dept: '', target: null, band: null, source: 'unavailable', error: String((e && e.message) || e) }; }
}
/** F-09 — the Company Holidays verdict: {source, ranges, thisYear, error}.
 *  `source` is what getCompanyHolidays_ decides on: only 'sheet' with ≥1 range
 *  uses the tab; everything else is the federal fallback, silently, and this
 *  is the ONE place that says which calendar is live. `thisYear` counts the
 *  tab's dates inside the current year (an unlisted year is a year with no
 *  holidays, so a zero here on a 'sheet' source is the yearly-maintenance
 *  reminder). */
function cdrHolidayProbe_() {
  try {
    const hol = getCdrCompanyHolidayRanges_() || {};
    const ranges = hol.ranges || [];
    const source = (hol.source === 'sheet' && !ranges.length) ? 'empty' : (hol.source || 'unavailable');
    const year = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy');
    let thisYear = 0;
    try { thisYear = (source === 'sheet') ? companyHolidayDatesInYear_(ranges, year).length : 0; } catch (e2) { thisYear = 0; }
    return { source: source, ranges: ranges.length, thisYear: thisYear, year: year, error: hol.error || '' };
  } catch (e) { return { source: 'unavailable', ranges: 0, thisYear: 0, year: '', error: String((e && e.message) || e) }; }
}

/** Batch PD (cycle 26) — the Partial Days tab's state as the Storage Health
 *  row carries it: {source, rows, marks, agents, offRoster, error}. COUNTS
 *  only — no name, no date and no reason (the Reason column is never read).
 *  `offRoster` is how many marked agents are not on this roster: on a phone
 *  system shared with other departments that is normal, so it is a fact on
 *  the row and never a warning (g02). A missing tab is the steady state — the
 *  dashboard creates it on first use. */
function cdrPartialProbe_() {
  try {
    const pd = getCdrPartialDays_() || {};
    const onRoster = {};
    cdrCohortNames_(getEmployeeRosterRows_()).forEach(function (n) { onRoster[n] = true; });
    const agents = Object.keys(pd.marks || {});
    const off = agents.filter(function (a) { return !onRoster[a]; });
    // FQ9 (cycle 26): the count could not tell another department's agent
    // from a colleague whose name is spelled differently in the tab — and the
    // second one's partial days are silently not applied. The pairing Team
    // Metrics uses for call data (two shared name tokens) picks those out:
    // NAMES only, for the admin who can add the alias row — never a date, a
    // credit or a reason. Roster names that already have a mark are not
    // offered (their marks are applied).
    const unmarked = Object.keys(onRoster).filter(function (n) { return !(pd.marks || {})[n]; });
    const likely = cdrLikelyNameMismatches_(unmarked, off).slice(0, CDR_PARTIAL_LIKELY_MAX);
    return { source: pd.source || 'unavailable', rows: pd.rows || 0, marks: pd.kept || 0, agents: agents.length,
             offRoster: off.length, likely: likely, error: pd.error || '' };
  } catch (e) { return { source: 'unavailable', rows: 0, marks: 0, agents: 0, offRoster: 0, likely: [], error: String((e && e.message) || e) }; }
}

// ════════════════════════════════════════════════════════════════════════════
//  ADMIN SHEET VIEWER (Tier 2) — read-only, highlighted, in-app table view of
//  a SAFE, allowlisted tab. The view KEY is the security boundary: a caller can
//  only request a pre-vetted, PHI-free, column-projected view. PHI/payroll/HR
//  tabs are deliberately ABSENT from the registry (Intake/Forms/per-rep Notes/
//  Timesheet/Employees/EmpDocs, and the Quizzes answer key) — see INV-32 (the
//  AuditLog is PHI-free) / INV-121 / INV-122. Read-only: there is NO write path.
// ════════════════════════════════════════════════════════════════════════════
/** The allowlist of admin sheet-view keys (the security boundary). Every key is
 *  a pre-vetted, column-projected, PHI-free view — PHI/payroll/HR tabs are
 *  deliberately absent (INV-32/121/122). */
function adminSheetViewKeys_() { return ['auditLog', 'kb', 'trainingAssign', 'trainingComplete']; }
/** Pure (Node-pinned) — row tone for the AuditLog view, by action name only.
 *  danger = destructive (purge/delete/void); warn = degradation/correction
 *  (sync-fail, PTO reconciliation fix); info = automation/admin (reconcile,
 *  export, archive, provision, install/remove, digest); else neutral. */
function adminAuditRowTone_(action) {
  var a = String(action || '');
  if (/Purge|Delete|Void/i.test(a)) return 'danger';
  if (/SyncFail|PtoReconciliationFix/i.test(a)) return 'warn';
  if (/Reconcile|Export|Archive|Provision|Install|Remove|Digest/i.test(a)) return 'info';
  return '';
}
/** ADMIN-gated (`callerEmp.isAdmin` — F-26; INV-02 names the tier, the code
 *  enforces admin), read-only, PHI-free in-app viewer of an allowlisted
 *  tab. Returns { ok, viewKey, label, storeUrl, mgrTzAbbr, columns, rows, truncated }
 *  where each row is { cells:{...}, tone, rowUrl }. rowUrl deep-links to that
 *  exact row in Sheets (the Tier-1 pattern, per-row). */
function getAdminSheetView(viewKey, opts) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    viewKey = String(viewKey || '');
    if (adminSheetViewKeys_().indexOf(viewKey) < 0) return { error: 'Unknown view.' };
    if (viewKey === 'auditLog') return adminSheetView_auditLog_();
    if (viewKey === 'kb') return adminSheetView_kb_();
    if (viewKey === 'trainingAssign') return adminSheetView_trainingAssign_();
    if (viewKey === 'trainingComplete') return adminSheetView_trainingComplete_();
    return { error: 'Unknown view.' };
  } catch (err) { return { error: err.message }; }
}
/** AuditLog view — newest-first bounded tail scan (the cnReadCallNoteAuditRows_
 *  pattern), ALL actions (not just call-note ones), tone-flagged + row-deep-linked.
 *  PHI-free (INV-32 — the AuditLog never carries note content). */
function adminSheetView_auditLog_() {
  const sheet = getOrCreateAuditSheet_();
  let baseUrl = '';
  try { baseUrl = sheet.getParent().getUrl() + '#gid=' + sheet.getSheetId(); } catch (e) {}
  const columns = [
    { key: 'ts', label: 'Time' },
    { key: 'action', label: 'Action' },
    { key: 'rep', label: 'Employee' },
    { key: 'actor', label: 'Actor' },
    { key: 'notes', label: 'Detail' },
  ];
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return { ok: true, viewKey: 'auditLog', label: 'AuditLog · ADP', storeUrl: baseUrl, columns: columns, rows: [], truncated: false };
  }
  const cap = ADMIN_VIEW_MAX_ROWS;
  const startRow = Math.max(2, lastRow - CN_AUDIT_MAX_SCAN + 1);
  const scannedAll = startRow === 2;
  const numRows = lastRow - startRow + 1;
  const data = sheet.getRange(startRow, 1, numRows, 10).getValues();
  const mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const rows = [];
  for (let i = data.length - 1; i >= 0 && rows.length < cap; i--) {  // newest-first
    // Batch 3: named AUDIT cols (PHI-free projection — TS via normalizeAuditTs_ +
    // string cols; this view reads no coerced date/time cells).
    const action = String(data[i][AUDIT.ACTION] || '');
    const tsRaw = normalizeAuditTs_(data[i][AUDIT.TS]);
    const sheetRow = startRow + i;
    rows.push({
      tone: adminAuditRowTone_(action),
      rowUrl: baseUrl ? (baseUrl + '&range=A' + sheetRow) : '',
      cells: {
        ts:     convertAuditTs_(tsRaw, CONFIG.TIMEZONE, mgrTz),
        action: action,
        rep:    String(data[i][AUDIT.EMP_NAME] || data[i][AUDIT.EMP_ID] || ''),
        actor:  String(data[i][AUDIT.ACTOR] || ''),
        notes:  String(data[i][AUDIT.NOTES] || ''),
      },
    });
  }
  // Truncated when the scan window didn't reach row 2, or the cap clipped the result.
  const truncated = !scannedAll || (data.length > cap);
  return {
    ok: true, viewKey: 'auditLog', label: 'AuditLog · ADP', storeUrl: baseUrl,
    mgrTzAbbr: tzAbbr_(mgrTz), columns: columns, rows: rows, truncated: truncated,
    legend: [
      { tone: 'danger', label: 'destructive' },
      { tone: 'warn', label: 'degradation' },
      { tone: 'info', label: 'automation' },
    ],
  };
}
/** Shared 2b builder — bounded newest-first tail read of `sheet`, each data row
 *  mapped via rowMapper(rowArray) → { cells, tone } (or null to skip), with a
 *  per-row #gid&range deep-link. PHI-free by the caller's column projection. */
function adminSheetViewBuild_(sheet, viewKey, label, columns, legend, rowMapper) {
  let baseUrl = '';
  try { baseUrl = sheet.getParent().getUrl() + '#gid=' + sheet.getSheetId(); } catch (e) {}
  const out = {
    ok: true, viewKey: viewKey, label: label, storeUrl: baseUrl,
    columns: columns, rows: [], truncated: false, legend: legend || [],
  };
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return out;
  const lastCol = Math.max(1, sheet.getLastColumn());
  const cap = ADMIN_VIEW_MAX_ROWS;
  const startRow = Math.max(2, lastRow - CN_AUDIT_MAX_SCAN + 1);
  const numRows = lastRow - startRow + 1;
  const data = sheet.getRange(startRow, 1, numRows, lastCol).getValues();
  const rows = [];
  for (let i = data.length - 1; i >= 0 && rows.length < cap; i--) {  // newest-first
    const mapped = rowMapper(data[i]);
    if (!mapped) continue;
    const sheetRow = startRow + i;
    rows.push({ cells: mapped.cells, tone: mapped.tone || '', rowUrl: baseUrl ? (baseUrl + '&range=A' + sheetRow) : '' });
  }
  out.rows = rows;
  out.truncated = (startRow > 2) || (data.length > cap);
  return out;
}
/** KB view — the PHI-free-by-policy content tab, projected to metadata only
 *  (NO BodyMd), review-due rows warn-tinted (INV-126). */
function adminSheetView_kb_() {
  const ss = getKbSS_();
  const ssTz = ss.getSpreadsheetTimeZone();
  const sheet = getOrCreateKbSheet_();
  const dueDays = (CONFIG.KB && CONFIG.KB.REVIEW_DUE_DAYS) || 90;
  const todayNum = cnIsoToDayNum_(fmtDate_(new Date()));
  const columns = [
    { key: 'title', label: 'Title' },
    { key: 'dept', label: 'Department' },
    { key: 'type', label: 'Type' },
    { key: 'updated', label: 'Updated' },
    { key: 'reviewed', label: 'Reviewed' },
  ];
  return adminSheetViewBuild_(sheet, 'kb', 'Knowledge Base · KB', columns,
    [{ tone: 'warn', label: 'review due (' + dueDays + 'd+)' }],
    function (r) {
      const id = String(r[KB.ID] || '').trim();
      if (!id) return null;
      const reviewedIso = kbCellDateIso_(r[KB.REVIEWED_AT], ssTz);
      const updatedIso = kbCellDateIso_(r[KB.UPDATED_AT], ssTz);
      const baseIso = reviewedIso || updatedIso;
      let ageDays = null;
      if (baseIso) { const n = cnIsoToDayNum_(baseIso); if (n != null && todayNum != null) ageDays = todayNum - n; }
      return {
        tone: adminKbReviewTone_(ageDays, dueDays),
        cells: {
          title: String(r[KB.TITLE] || '(untitled)'),
          dept: String(r[KB.DEPARTMENT] || ''),
          type: String(r[KB.TYPE] || 'article'),
          updated: updatedIso || '',
          reviewed: reviewedIso || '(never)',
        },
      };
    });
}
/** Training assignments — PHI-free (roster ids only); revoked rows muted. */
function adminSheetView_trainingAssign_() {
  const ssTz = getKbSS_().getSpreadsheetTimeZone();
  const sheet = getOrCreateTrainSheet_(TRAIN_ASSIGN_TAB, TRAIN_ASSIGN_HEADERS);
  const columns = [
    { key: 'item', label: 'Item' },
    { key: 'emp', label: 'Employee' },
    { key: 'assigned', label: 'Assigned' },
    { key: 'due', label: 'Due' },
    { key: 'revoked', label: 'Revoked' },
  ];
  return adminSheetViewBuild_(sheet, 'trainingAssign', 'Training assignments', columns,
    [{ tone: 'info', label: 'revoked' }],
    function (r) {
      const assignId = String(r[TA.ASSIGN_ID] || '').trim();
      if (!assignId) return null;
      const revoked = trainCellDate_(r[TA.REVOKED_AT], ssTz);
      return {
        tone: revoked ? 'info' : '',
        cells: {
          item: String(r[TA.ITEM_TYPE] || '') + ':' + String(r[TA.ITEM_ID] || ''),
          emp: String(r[TA.EMP_ID] || ''),
          assigned: trainCellDate_(r[TA.ASSIGNED_AT], ssTz) || '',
          due: trainCellDate_(r[TA.DUE_DATE], ssTz) || '',
          revoked: revoked || '',
        },
      };
    });
}
/** Training completions — PHI-free (roster ids only); browse + deep-link. */
function adminSheetView_trainingComplete_() {
  const ssTz = getKbSS_().getSpreadsheetTimeZone();
  const sheet = getOrCreateTrainSheet_(TRAIN_COMPLETE_TAB, TRAIN_COMPLETE_HEADERS);
  const columns = [
    { key: 'emp', label: 'Employee' },
    { key: 'item', label: 'Item' },
    { key: 'completed', label: 'Completed' },
    { key: 'via', label: 'Via' },
  ];
  return adminSheetViewBuild_(sheet, 'trainingComplete', 'Training completions', columns, [],
    function (r) {
      const emp = String(r[TCMP.EMP_ID] || '').trim();
      if (!emp) return null;
      return {
        tone: '',
        cells: {
          emp: emp,
          item: String(r[TCMP.ITEM_TYPE] || '') + ':' + String(r[TCMP.ITEM_ID] || ''),
          completed: trainCellDate_(r[TCMP.COMPLETED_AT], ssTz) || '',
          via: String(r[TCMP.VIA] || ''),
        },
      };
    });
}
/** Pure (Node-pinned) — derives the deploy-readiness checklist from the
 *  Storage + Automation health payloads + the manager-email count. Each item
 *  is {key,label,status:'ok'|'warn'|'fail',detail}; a `summary` tallies the
 *  three statuses. Required stores (ADP/KB/Intake) FAIL when unset; optional
 *  stores (CDR/Forms/HR/per-rep) only WARN; a tz mismatch on any store WARNs
 *  (the silent coerced-read drift). No braces inside string literals
 *  (extractRawFunction caveat). */
function deployReadinessItems_(storage, automation, managerCount) {
  var REQUIRED = { ADP_SS_ID: 1, KB_SS_ID: 1, INTAKE_SS_ID: 1 };
  var items = [];
  var push = function (key, label, status, detail) {
    items.push({ key: key, label: label, status: status, detail: detail || '' });
  };

  push('managers', 'Manager emails configured',
    (managerCount > 0) ? 'ok' : 'fail',
    (managerCount > 0) ? (managerCount + ' configured')
      : 'Set MANAGER_EMAILS — no one passes the manager gate without it.');

  var cfgTz = (storage && storage.configTimezone) || '';
  var stores = (storage && storage.stores) || [];
  stores.forEach(function (s) {
    var prop = s.prop || '';
    var required = !!REQUIRED[prop];
    var status, detail;
    if (s.configured === false) {
      status = required ? 'fail' : 'warn';
      detail = s.note || (required ? ('Required — set ' + prop) : 'Optional — unset');
    } else if (s.reachable === false) {
      status = 'fail';
      detail = 'Configured but unreachable' + (s.error ? (': ' + s.error) : '.');
    } else if (s.tzMatch === false) {
      status = 'warn';
      detail = 'Timezone ' + (s.tz || s.note || '?') + ' differs from CONFIG ' + cfgTz + ' — coerced date/time reads drift.';
    } else if (s.localeMatch === false) {
      // Turn A: locale drift bands warn like tz drift — a differing locale
      // changes WHICH string shapes Sheets coerces to Dates on read (the
      // formTokenCellMs_/M-14 class).
      status = 'warn';
      detail = 'Locale ' + (s.locale || '?') + ' differs from the ADP sheet — string→Date coercion behavior drifts.';
    } else {
      status = 'ok';
      detail = s.note || s.name || 'OK';
    }
    push('store_' + (prop || s.label), s.label, status, detail);
  });

  // A5 (cycle 22): an automation report that could not be READ says so on
  // both rows. It used to arrive as {} or {error}, and both rows then blamed
  // the deployment — "run installAutomationTriggers()" and "CDR unreachable" —
  // for what was a failed health read.
  var autoErr = !automation ? 'no automation report came back'
    : (automation.error ? String(automation.error) : (automation.readFailed ? String(automation.readFailed) : ''));
  if (autoErr) {
    push('triggers', 'Automation triggers (digest heartbeats)', 'warn',
      'Could not check — the automation health read failed (' + autoErr + '). This says nothing about the triggers; reload to retry.');
    push('cdr', 'CDR reachability (Metrics)', 'warn',
      'Could not check — the automation health read failed (' + autoErr + '). This says nothing about the CDR store; reload to retry.');
  }
  var digests = (automation && automation.digests) || [];
  var anyHeartbeat = digests.some(function (d) { return !!d.last; });
  var anyStale = digests.some(function (d) { return !!d.stale; });
  if (!autoErr) push('triggers', 'Automation triggers (digest heartbeats)',
    !anyHeartbeat ? 'warn' : (anyStale ? 'warn' : 'ok'),
    // F60 (cycle 25): no heartbeat at all, long after the install, is not a fresh deploy.
    !anyHeartbeat ? (anyStale ? 'No digest has run since the triggers were installed — re-run installAutomationTriggers() and check the trigger list.'
        : 'No digest has run yet — run installAutomationTriggers() (expected on a fresh deploy).')
      : (anyStale ? 'A digest looks stale — check the cross-account trigger-ownership trap.' : 'Heartbeats fresh.'));

  // ADM-09 (cycle 23): the readiness headline read "All clear" under a red
  // health dot — it checked stores, heartbeats and CDR, never the problem list
  // the dot counts (job failures, dead detectors, a failing self-test, open
  // punches, accrual shortfalls). It reads that ONE list now (g151), as items
  // so a count and the first few lines ride the row.
  if (!autoErr) {
    var probs = Array.isArray(automation && automation.problems) ? automation.problems : null;
    if (!probs) {
      push('health', 'Automation health (what the health dot counts)', 'warn',
        'Could not check — the report carried no problem list. Reload to retry.');
    } else {
      var texts = probs.map(function (p) { return (p && p.text) || String(p); });
      push('health', 'Automation health (what the health dot counts)', probs.length ? 'warn' : 'ok',
        probs.length ? (probs.length + ' issue(s): ' + texts.slice(0, 3).join(' · ') +
          (texts.length > 3 ? ' (+' + (texts.length - 3) + ' more — see Manage → Admin → System)' : ''))
          : 'Nothing the health dot counts is failing.');
    }
  }

  var cdrOk = !!(automation && automation.cdr && automation.cdr.ok);
  if (!autoErr) push('cdr', 'CDR reachability (Metrics)',
    cdrOk ? 'ok' : 'warn',
    cdrOk ? 'Reachable.' : 'CDR unreachable/unset — Metrics + the shift-stats overlay degrade gracefully (optional).');

  var summary = { ok: 0, warn: 0, fail: 0 };
  items.forEach(function (it) { summary[it.status] = (summary[it.status] || 0) + 1; });
  return { items: items, summary: summary };
}
/** Deploy-readiness checklist (#1) — ADMIN-gated (`callerEmp.isAdmin` — F-26),
 *  read-only. One-click
 *  pre-deploy report: composes the existing Storage Health (all 7 stores'
 *  configured/reachable/tz-vs-CONFIG) + Automation Health (digest heartbeats,
 *  CDR) + the MANAGER_EMAILS count into a pass/warn/fail checklist. PHI-free
 *  (store metadata only). Surfaced atop the Call Notes Admin Overview. */
function getDeployReadiness() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { error: 'Admin access required.' };
    const storage = getStorageHealth({ scanEmbeds: false, checkDrive: false, scanImages: false });   // #3 — deploy-readiness bands store config only; no Drive scan, no network probe
    if (storage && storage.error) return { error: storage.error };
    let automation = {};
    try { automation = getAutomationHealth({ scanQueues: false }) || { readFailed: 'no report' }; }
    catch (e) { automation = { readFailed: e.message }; }
    const managerCount = getManagerEmails_().length;
    const res = deployReadinessItems_(storage, automation, managerCount);
    return {
      items: res.items, summary: res.summary,
      configTimezone: (storage && storage.configTimezone) || CONFIG.TIMEZONE,
    };
  } catch (err) { return { error: err.message }; }
}
/** Cycle 7 (H-2/M-14 class fix): the ONLY sanctioned way to create a new
 *  spreadsheet. SpreadsheetApp.create() inherits the SCRIPT timezone
 *  (appsscript.json = America/Chicago) and the deployer's default LOCALE —
 *  BOTH have bitten: a tz mismatch shifts every raw coerced Date/time cell
 *  copied into the new sheet (the ADP payroll export, H-2), and a coercing
 *  locale turns stored ISO-T strings into Dates on read (the formTokenCellMs_
 *  / M-14 class). Pin both to the ADP sheet's values so every sheet this app
 *  creates behaves like the stores it mirrors. A Node tripwire forbids bare
 *  SpreadsheetApp.create() calls outside this factory. */
function createPinnedSpreadsheet_(name) {
  const ss = SpreadsheetApp.create(name);
  try {
    const adp = getAdpSS_();
    try { ss.setSpreadsheetTimeZone(adp.getSpreadsheetTimeZone()); } catch (e) {}
    try { ss.setSpreadsheetLocale(adp.getSpreadsheetLocale()); } catch (e) {}
  } catch (e) { /* ADP store unreachable — keep the created sheet usable */ }
  return ss;
}
/** Parse a "yyyy-MM-dd'T'HH:mm:ss" timestamp string back to epoch ms in the rep's tz. */
function parseTimestampMs_(tsStr, tz) {
  if (!tsStr) return null;
  try {
    const d = Utilities.parseDate(tsStr, tz, "yyyy-MM-dd'T'HH:mm:ss");
    return d.getTime();
  } catch (e) { return null; }
}
/** Shared branded wrapper for automated notification emails — HYBRID style
 *  (design rev §5): navy wordmark + navy underline rule + a top-right status
 *  dot for the company cue; a soft semantic CHIP (the heading as a mono label),
 *  a warm-paper card, and a mono footer for the Console cue. Email-safe (tables,
 *  inline hex; clients strip <style>/vars). `heading` is esc_'d here; `bodyHtml`
 *  is caller-built and MUST already esc_ any user data (INV-105).
 *  Semantic state is tone-driven: `opts.tone` ∈ success|danger|warn|info, else
 *  reverse-mapped from the legacy `opts.accent` hex, else 'info' (navy). So the
 *  13 existing callers keep their colors with no change. Optional `opts.subLabel`
 *  (header sub-line, default 'Notification') + `opts.ctaUrl`/`opts.ctaLabel`
 *  (green primary action button). */
function buildBrandedEmailHtml_(heading, bodyHtml, opts) {
  opts = opts || {};
  const P = CN_EMAIL_PALETTE;
  const TONES = {
    success: { dot: P.goodDeep,   bg: P.goodSoft,   text: P.goodDeep,   border: P.accentBorder },
    danger:  { dot: P.dangerDeep, bg: P.dangerSoft, text: P.dangerDeep, border: P.dangerBorder },
    warn:    { dot: P.warnDeep,   bg: P.warnSoft,   text: P.warnDeep,   border: P.warnBorder },
    info:    { dot: P.brand,      bg: P.navyTint,   text: P.brand,      border: P.line },
  };
  const ACCENT_TONE = {};
  ACCENT_TONE[P.accent] = 'success'; ACCENT_TONE[P.good] = 'success';
  ACCENT_TONE[P.goodDeep] = 'success'; ACCENT_TONE[P.accentDeep] = 'success';
  ACCENT_TONE[P.danger] = 'danger'; ACCENT_TONE[P.dangerDeep] = 'danger';
  ACCENT_TONE[P.warn] = 'warn'; ACCENT_TONE[P.warnDeep] = 'warn';
  ACCENT_TONE[P.brand] = 'info';
  const tone = TONES[opts.tone] ? opts.tone : ((opts.accent && ACCENT_TONE[opts.accent]) || 'info');
  const T = TONES[tone];
  const TONE_WORD = { success: 'Complete', danger: 'Action needed', warn: 'Needs attention', info: 'Update' };
  const statusWord = opts.statusLabel || TONE_WORD[tone];
  // The eyebrow names the MODULE this came from ('Time Clock', 'Payroll', …).
  // It defaults to EMPTY rather than the old generic 'Notification', which said
  // nothing on any email — and repeating the wordmark here would be worse than
  // blank, since it sits directly beside the wordmark.
  const cta = (opts.ctaUrl && opts.ctaLabel)
    ? '<tr><td style="padding:6px 26px 22px;"><a href="' + esc_(opts.ctaUrl) + '" style="display:inline-block;' +
        'font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;color:#ffffff;background:' + P.accent +
        ';text-decoration:none;border-radius:8px;padding:11px 20px;">' + esc_(opts.ctaLabel) + ' &#8594;</a></td></tr>'
    : '';
  return (
    '<div style="margin:0;padding:0;background:' + P.paper + ';">' +
    '<div style="max-width:600px;margin:0 auto;padding:22px 12px;font-family:Arial,Helvetica,sans-serif;color:' + P.ink + ';">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + P.paperCard +
        ';border:1px solid ' + P.line + ';border-radius:12px;overflow:hidden;">' +
        // ── Logo bar. The dept / Intake / form emails all lead with the UMS
        // mark over a navy rule ON THE CARD — leading these with a text
        // wordmark instead was the biggest break in continuity across the
        // app's mail. The mark stays on the light card rather than on a navy
        // band: logoUrl is a JPEG (no transparency), so a navy band would
        // frame a white rectangle.
        '<tr><td style="padding:20px 26px 0;">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
            // The alt text is STYLED, not incidental: many clients block remote
            // images by default, and an unstyled alt leaves a hole where the
            // identity should be. Blocked -> a navy wordmark; loaded -> the mark.
            '<td style="padding-bottom:14px;border-bottom:2px solid ' + P.brand + ';vertical-align:bottom;' +
              'font-size:15px;font-weight:700;letter-spacing:.4px;color:' + P.brand + ';">' +
              '<img src="' + P.logoUrl + '" alt="UMS Team Tools" style="display:block;border:0;height:40px;width:auto;">' +
            '</td>' +
            '<td align="right" style="padding-bottom:14px;border-bottom:2px solid ' + P.brand + ';' +
              'vertical-align:bottom;font-family:\'Courier New\',monospace;font-size:9px;' +
              'font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:' + P.muted3 + ';">' +
              esc_(opts.subLabel || '') + '</td>' +
          '</tr></table></td></tr>' +
        // ── Status pill + the heading as a REAL heading. The heading used to
        // be an 11px mono chip, which made the one line saying what happened
        // the least prominent thing in the message.
        '<tr><td style="padding:18px 26px 0;">' +
          '<table role="presentation" cellpadding="0" cellspacing="0" style="background:' + T.bg +
            ';border:1px solid ' + T.border + ';border-radius:999px;"><tr><td style="padding:4px 12px;' +
            'font-family:\'Courier New\',monospace;font-size:10px;font-weight:700;letter-spacing:1.2px;' +
            'text-transform:uppercase;color:' + T.text + ';">' + esc_(statusWord) + '</td></tr></table>' +
        '</td></tr>' +
        '<tr><td style="padding:10px 26px 0;font-size:22px;line-height:1.25;font-weight:700;' +
          'letter-spacing:-.01em;color:' + P.ink + ';">' + esc_(heading) + '</td></tr>' +
        // A short tone-coloured rule under the heading carries the semantic
        // state at a size that is actually visible (the old cue was a 9px dot).
        '<tr><td style="padding:12px 26px 0;"><div style="width:46px;height:3px;border-radius:2px;background:' + T.dot + ';"></div></td></tr>' +
        // ── Body
        '<tr><td style="padding:16px 26px 6px;font-size:14px;line-height:1.6;color:' + P.ink + ';">' + bodyHtml + '</td></tr>' +
        cta +
        // ── Footer
        '<tr><td style="padding:0 26px 20px;"><div style="border-top:1px solid ' + P.line +
          ';padding-top:14px;font-family:\'Courier New\',monospace;font-size:10px;letter-spacing:1px;' +
          'text-transform:uppercase;color:' + P.muted3 + ';">UMS Team Tools &middot; automated &middot; do not reply</div></td></tr>' +
      '</table>' +
    '</div></div>'
  );
}
/** Renders an array of [label, value] pairs as the app's detail table for
 *  branded emails — hairline-separated rows with a pale navy tint on
 *  alternating rows, matching the Call Details table in the department emails
 *  (the two used to look like different products). Both label and value are
 *  esc_'d (INV-105). */
function brandedKvRows_(pairs) {
  const P = CN_EMAIL_PALETTE;
  return '<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;' +
    'margin:6px 0 4px;border:1px solid ' + P.line + ';border-radius:8px;overflow:hidden;">' +
    pairs.map(function (p, idx) {
      const bg = (idx % 2) ? P.navyTint : P.paperCard;
      return '<tr style="background:' + bg + ';">' +
        '<td style="padding:9px 14px;border-top:' + (idx ? '1px solid ' + P.line : 'none') +
          ';color:' + P.muted + ';font-size:11px;font-family:\'Courier New\',monospace;font-weight:700;' +
          'letter-spacing:.8px;text-transform:uppercase;white-space:nowrap;vertical-align:top;width:38%;">' +
          esc_(p[0]) + '</td>' +
        '<td style="padding:9px 14px;border-top:' + (idx ? '1px solid ' + P.line : 'none') +
          ';color:' + P.ink + ';vertical-align:top;">' + esc_(p[1]) + '</td></tr>';
    }).join('') +
  '</table>';
}
/** Round-1 pilot feedback #8 (2026-08-21) — rep-initiated correspondence
 *  should read as coming from the AGENT, not the deploying account. The web
 *  app runs as USER_DEPLOYING, so the true From ADDRESS cannot change (MailApp
 *  always sends as the deployer; a neutral shared sender needs a Workspace
 *  "Send mail as" alias on the deployer account — an operator action, not
 *  code). What code controls is the display NAME recipients see and where a
 *  reply lands: name = the agent's name ALONE, replyTo = the agent's own
 *  inbox. (Operator correction 2026-08-27: the former "· Universal Medical
 *  Supply" org suffix was the WRONG company name — it fired live on a pilot
 *  agent's send — and is unnecessary anyway: dept emails never leave the org,
 *  and the external/intake emails carry the brand in their body chrome. Do
 *  not re-add an org suffix here without the operator supplying the exact
 *  string.) Returns {} for a missing/partial emp so Object.assign is a no-op
 *  and the send proceeds with the system identity rather than failing.
 *  SCOPE: rep-initiated sends ONLY (dept email, external email, the three
 *  intake sends) — automated digests/alerts/exports deliberately keep the
 *  system identity, and the notifyAfter/best-effort senders are untouched. */
function repSenderOpts_(emp) {
  const opts = {};
  if (emp && emp.name) opts.name = String(emp.name);
  if (emp && emp.email) opts.replyTo = String(emp.email);
  return opts;
}
function repSenderFrom_() {
  if (_repSenderFromResolved !== null) return _repSenderFromResolved;
  let resolved = '';
  try {
    const want = String(PropertiesService.getScriptProperties().getProperty('REP_SENDER_FROM') || '').trim();
    if (want) {
      const aliases = GmailApp.getAliases() || [];
      const ok = aliases.some(function (a) { return String(a).toLowerCase() === want.toLowerCase(); });
      if (ok) resolved = want;
      else console.warn('REP_SENDER_FROM="' + want + '" is not a registered Send-mail-as alias of the deploying account — falling back to the deployer identity. Add the alias in Gmail settings (Accounts → Send mail as) first.');
    }
  } catch (e) { console.warn('repSenderFrom_ failed: ' + e.message); }
  _repSenderFromResolved = resolved;
  return resolved;
}
/** Sends ONE rep-initiated email with the agent identity applied (round-1 #8):
 *  display name + replyTo always (repSenderOpts_), and the neutral From
 *  address too when REP_SENDER_FROM is configured (repSenderFrom_). `opts` is
 *  the MailApp single-object form ({to, subject, body?, htmlBody?, cc?, bcc?,
 *  attachments?, inlineImages?}). Throws exactly like MailApp.sendEmail on a
 *  genuine send failure, so every caller's existing try/catch semantics are
 *  unchanged. GmailApp adds no new OAuth scope here (the Spanish-inbox
 *  feature already uses it) and shares the MailApp send quota. */
/** PURE (Node-pinned) — 22post D: merge two comma-separated address lists,
 *  keeping the first spelling of each address (case-insensitive) in order. */
function addrListMerge_(a, b) {
  const seen = {}, out = [];
  (String(a || '') + ',' + String(b || '')).split(',').forEach(function (x) {
    const v = x.trim();
    if (v && !seen[v.toLowerCase()]) { seen[v.toLowerCase()] = 1; out.push(v); }
  });
  return out.join(', ');
}
function sendRepEmail_(emp, opts) {
  // 22post D (operator 2026-09-27) — two options for the tracked department
  // email, stripped before the send so neither reaches MailApp/GmailApp:
  //   alsoReplyTo   an address appended to the agent's Reply-To (the
  //                 deployer's mailbox, so a plain Reply lands where the
  //                 reply scan can read it — reply-all already did, via CC);
  //   wantThreadId  send through a GmailApp DRAFT, whose send() returns the
  //                 message, and RETURN its thread id (MailApp returns
  //                 nothing). Same quota, same scope (GmailApp is already in
  //                 use); a failed send deletes the draft and throws as before.
  const o = Object.assign({}, opts);
  const alsoReplyTo = o.alsoReplyTo; delete o.alsoReplyTo;
  const wantThreadId = !!o.wantThreadId; delete o.wantThreadId;
  const merged = mailMergeBcc_(Object.assign(o, repSenderOpts_(emp)));   // MAIL_BCC_ALL rides both branches
  if (alsoReplyTo) merged.replyTo = addrListMerge_(merged.replyTo, alsoReplyTo);
  // Operator ask 2026-08-27: the sending agent gets their own copy of every
  // email they send from the app. A true Sent-folder entry in the AGENT's
  // mailbox is impossible — the app sends as USER_DEPLOYING, so only the
  // deployer's Sent folder records the send (which GmailApp does when the
  // REP_SENDER_FROM alias is active) — so the copy is a self-BCC into the
  // agent's inbox. APPENDED, never clobbering a caller's own bcc (the intake
  // routes set INTAKE_BCC_EMAIL), and skipped when the agent is already a
  // bcc recipient.
  if (emp && emp.email) {
    const self = String(emp.email);
    const bcc = String(merged.bcc || '');
    // F43 (cycle 26): whole addresses. A substring test skipped the copy for
    // ann@x.com whenever the list already held maryann@x.com.
    if (!mailListHasAddress_(bcc, self)) {
      merged.bcc = bcc ? bcc + ',' + self : self;
    }
  }
  const from = repSenderFrom_();
  if (from || wantThreadId) {
    // GmailApp's signature is positional (to, subject, body, options) — the
    // options object must NOT repeat to/subject/body.
    const gOpts = Object.assign({}, merged);
    if (from) gOpts.from = from;
    delete gOpts.to; delete gOpts.subject; delete gOpts.body;
    if (wantThreadId) {
      const draft = GmailApp.createDraft(merged.to, merged.subject, merged.body || '', gOpts);
      let msg;
      try { msg = draft.send(); }
      catch (e) { try { draft.deleteDraft(); } catch (_) {} throw e; }
      try { return String(msg.getThread().getId() || ''); } catch (_) { return ''; }
    }
    GmailApp.sendEmail(merged.to, merged.subject, merged.body || '', gOpts);
  } else {
    MailApp.sendEmail(merged);
  }
  return '';
}
function mailBccAll_() {
  if (_mailBccAllCache !== null) return _mailBccAllCache;
  let v = '';
  try { v = String(PropertiesService.getScriptProperties().getProperty('MAIL_BCC_ALL') || ''); } catch (e) { v = ''; }
  _mailBccAllCache = v.split(',').map((x) => x.trim()).filter((x) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(x));
  return _mailBccAllCache;
}
/** UTF-8 byte length of a string — the unit the platform caps in, which a
 *  `.length` in UTF-16 code units under-counts for anything non-ASCII. Pure. */
function utf8Len_(str) {
  const s = String(str == null ? '' : str);
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length && (s.charCodeAt(i + 1) & 0xFC00) === 0xDC00) { n += 4; i++; }
    else n += 3;
  }
  return n;
}
/** Pure — the serialized budget of one value: {key, bytes, max, pct}. */
function propValueBudget_(key, value) {
  const bytes = utf8Len_(value);
  return { key: String(key), bytes: bytes, max: PROP_VALUE_MAX, pct: Math.round(bytes * 100 / PROP_VALUE_MAX) };
}
/** The ONE writer for a JSON-blob Script Property.
 *  opts.mode: 'refuse' (default — operator-edited: throw a NAMED error, write
 *  nothing) | 'degrade' (auto-managed: apply opts.shrink(str) → str | null
 *  until the value fits; null = delete the property and log why).
 *  opts.hint: what the operator can do about a refusal ("shorten or remove a
 *  template"). Returns the value's byte count that was written (0 on delete).
 *  A refusal is an Error whose message names the key, the size and the cap,
 *  so every admin save endpoint's catch turns it into {success:false, error}. */
function propSetBounded_(key, value, opts) {
  const o = opts || {};
  const props = PropertiesService.getScriptProperties();
  let str = String(value == null ? '' : value);
  let bytes = utf8Len_(str);
  if (bytes <= PROP_VALUE_MAX) { props.setProperty(key, str); return bytes; }
  if (o.mode !== 'degrade' || typeof o.shrink !== 'function') {
    throw new Error(key + ' would be ' + bytes.toLocaleString() + ' bytes; Script Properties hold ~' +
      PROP_VALUE_MAX.toLocaleString() + ' per value — ' + (o.hint || 'shorten or remove an entry') + '. Nothing was saved.');
  }
  for (let i = 0; i < 50 && bytes > PROP_VALUE_MAX; i++) {
    const next = o.shrink(str, PROP_VALUE_MAX);
    if (next == null) {
      try { props.deleteProperty(key); } catch (_) {}
      Logger.log('propSetBounded_: ' + key + ' could not be shrunk under ' + PROP_VALUE_MAX + ' bytes (' + bytes + ') — property cleared.');
      return 0;
    }
    str = String(next);
    bytes = utf8Len_(str);
  }
  if (bytes > PROP_VALUE_MAX) {
    try { props.deleteProperty(key); } catch (_) {}
    Logger.log('propSetBounded_: ' + key + ' still ' + bytes + ' bytes after shrinking — property cleared.');
    return 0;
  }
  Logger.log('propSetBounded_: ' + key + ' degraded to fit (' + bytes + ' bytes).');
  props.setProperty(key, str);
  return bytes;
}
/** Shrinker for a {name: {at: 'yyyy-MM-dd HH:mm:ss', …}} or {name: 'stamp'}
 *  map: drops the entry with the OLDEST stamp (insertion order when no `at`);
 *  null once the map is empty. Pure. */
function propShrinkDropOldest_(str, max) {
  let map;
  try { map = JSON.parse(str); } catch (_) { return null; }
  if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
  const stampOf = function (k) { const v = map[k]; return typeof v === 'string' ? v : (v && typeof v.at === 'string') ? v.at : ''; };
  // Oldest first — the NEWEST stamp is the one worth keeping. Drop until it
  // FITS rather than one-per-call: a caller's retry loop is a safety net, not
  // the mechanism (a 400-entry blob would exhaust it and clear the property).
  const order = Object.keys(map).sort(function (a, b) {
    const sa = stampOf(a), sb = stampOf(b);
    return sa < sb ? -1 : sa > sb ? 1 : (a < b ? -1 : 1);
  });
  const cap = (typeof max === 'number' && max > 0) ? max : PROP_VALUE_MAX;
  for (let i = 0; i < order.length; i++) {
    delete map[order[i]];
    if (!Object.keys(map).length) return null;
    const next = JSON.stringify(map);
    if (utf8Len_(next) <= cap) return next;
  }
  return null;
}
/** Shrinker that strips the named free-text fields from a fixed-shape object;
 *  null once none of them is left to strip. Pure. */
function propShrinkStripFields_(fields) {
  return function (str) {
    let o;
    try { o = JSON.parse(str); } catch (_) { return null; }
    if (!o || typeof o !== 'object') return null;
    let stripped = false;
    (fields || []).forEach(function (f) { if (o[f] != null && o[f] !== '') { delete o[f]; stripped = true; } });
    return stripped ? JSON.stringify(o) : null;
  };
}
/** {key: {bytes, max, pct, set}} for the STORED values of the given keys —
 *  the "N of 9,000 bytes" badge every Admin editor shows. One read. */
function propBudgetsFor_(keys) {
  const out = {};
  let props = null;
  try { props = PropertiesService.getScriptProperties(); } catch (e) { props = null; }
  (keys || []).forEach(function (k) {
    let v = null;
    try { v = props ? props.getProperty(k) : null; } catch (e) { v = null; }
    const b = propValueBudget_(k, v == null ? '' : v);
    b.set = v != null && v !== '';
    out[k] = b;
  });
  return out;
}
/** Storage Health's Script Properties line (Q3): bytes used of the 500KB
 *  store and the largest value against the 9KB per-value cap. READ-ONLY;
 *  `bytes: null` means the store could not be read (unknown, never OK —
 *  INV-187). Values are counted, never returned. */
function scriptPropertiesStatus_() {
  const out = { valueMax: PROP_VALUE_MAX, storeMax: PROP_STORE_MAX, warnPct: PROP_WARN_PCT,
                count: null, bytes: null, largestKey: '', largestBytes: null, error: '',
                accrualLedger: null,     // cycle 25 FU3 — {count, bytes} of the F17 per-rep side copies (legacy keys since the consolidation)
                runLedgerLegacy: null }; // the consolidation — legacy AUTOMATION_RUN_<action> keys not yet moved
  try {
    const all = PropertiesService.getScriptProperties().getProperties() || {};
    const keys = Object.keys(all);
    let total = 0, bigKey = '', big = 0;
    const led = { count: 0, bytes: 0 };
    let runs = 0;
    keys.forEach(function (k) {
      const vb = utf8Len_(all[k]);
      total += utf8Len_(k) + vb;
      if (vb > big) { big = vb; bigKey = k; }
      // FU3: one Script Property per accruing rep grows with the roster, so
      // its share of the store is named rather than lost in the total.
      if (k.indexOf(PTO_ACCRUAL_LEDGER_PREFIX) === 0 && k !== PTO_ACCRUAL_LEDGER_SINCE) { led.count++; led.bytes += utf8Len_(k) + vb; }
      if (k.indexOf(AUTOMATION_RUN_PROP_PREFIX) === 0) runs++;
    });
    out.count = keys.length; out.bytes = total; out.largestKey = bigKey; out.largestBytes = keys.length ? big : 0;
    out.accrualLedger = led;
    out.runLedgerLegacy = runs;
  } catch (e) { out.error = String((e && e.message) || e); }
  return out;
}
function mailBccStatus_() {
  const list = mailBccAll_();
  const out = { prop: 'MAIL_BCC_ALL', enabled: list.length > 0, addresses: list, external: null, ownDomain: '' };
  if (!out.enabled) return out;
  let own = '';
  try { own = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { own = ''; }
  const at = own.lastIndexOf('@');
  if (at < 0) return out;                       // can't tell whose domain is ours → external stays null
  out.ownDomain = own.slice(at + 1);
  out.external = list.filter((a) => String(a).toLowerCase().slice(String(a).lastIndexOf('@') + 1) !== out.ownDomain);
  return out;
}
/** 25post (operator 2026-10-16, team rollout) — how many more recipients the
 *  app may email today. Every send rides the deploying account's MailApp
 *  allowance (~1,500 recipients a day on Workspace, 100 on a consumer
 *  account): department notes, intake, digests and reminders alike, each
 *  recipient counted, a MAIL_BCC_ALL copy included. Google gives the
 *  remaining figure only, never the total. `remaining: null` with an `error`
 *  is UNKNOWN — never read as fine (INV-187). */
function mailQuotaStatus_() {
  const out = { remaining: null, warnAt: MAIL_QUOTA_WARN_REMAINING, bccPerSend: mailBccAll_().length, error: '' };
  try {
    const n = Number(MailApp.getRemainingDailyQuota());
    if (isFinite(n) && n >= 0) out.remaining = n;
    else out.error = 'the mail service returned no figure';
  } catch (e) { out.error = String((e && e.message) || e); }
  return out;
}
function mailMergeBcc_(opts) {
  const extra = mailBccAll_();
  if (!extra.length || !opts) return opts;
  const split = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  const have = split(opts.bcc);
  const seen = {};
  [].concat(split(opts.to), split(opts.cc), have).forEach((x) => { seen[x.toLowerCase()] = true; });
  extra.forEach((e) => { if (!seen[e.toLowerCase()]) { have.push(e); seen[e.toLowerCase()] = true; } });
  return Object.assign({}, opts, { bcc: have.join(',') });
}
/** The ONE MailApp call for every automated (system-identity) send. */
function appSendMail_(opts) {
  MailApp.sendEmail(mailMergeBcc_(opts));
}
// ── 26post N (operator 2026-12-09) — per-person email preferences ──────────
/** PURE (Node-pinned) — the preference rows as {email: {typeKey: true}} for the
 *  types each person turned OFF. Only keys NOTIFY_EMAIL_TYPES offers survive:
 *  an always-emailed or unknown key in a cell can never switch a send off. */
function notifyPrefsFromRows_(rows) {
  const known = {};
  NOTIFY_EMAIL_TYPES.forEach(function (t) { known[t.key] = 1; });
  const out = {};
  (rows || []).forEach(function (r) {
    const em = String((r && r[0]) || '').trim().toLowerCase();
    if (!em || em.indexOf('@') < 0) return;
    const off = {};
    String(r[1] == null ? '' : r[1]).split(',').forEach(function (k) {
      const key = k.trim();
      if (known[key]) off[key] = true;
    });
    out[em] = off;   // a later row for the same person wins
  });
  return out;
}
let _notifyPrefsMemo = null;   // one read per execution; `{failed}` when unreadable
/** Every person's switched-off types. Throws when the tab cannot be read — a
 *  tab that does not exist yet is "everyone has every email on", not a failure.
 *  Cached against NOTIFY_PREFS_CACHE_KEY, never with a failure in it (g129). */
function notifyPrefsAll_() {
  if (_notifyPrefsMemo && !_notifyPrefsMemo.failed) return _notifyPrefsMemo.map;
  let cache = null;
  try { cache = CacheService.getScriptCache(); } catch (_) { cache = null; }
  if (cache) {
    try {
      const hit = cache.get(NOTIFY_PREFS_CACHE_KEY);
      if (hit) { const map = JSON.parse(hit); _notifyPrefsMemo = { map: map }; return map; }
    } catch (_) {}
  }
  const sheet = getAdpSS_().getSheetByName(NOTIFY_PREFS_TAB);
  let map = {};
  if (sheet && sheet.getLastRow() > 1) {
    map = notifyPrefsFromRows_(sheet.getRange(2, 1, sheet.getLastRow() - 1, NOTIFY_PREFS_HEADERS.length).getValues());
  }
  _notifyPrefsMemo = { map: map };
  if (cache) { try { cache.put(NOTIFY_PREFS_CACHE_KEY, JSON.stringify(map), NOTIFY_PREFS_CACHE_SEC); } catch (_) {} }
  return map;
}
/** Does this person want this type of email? A type that is not optional, an
 *  empty address or an UNREADABLE preference store answers yes: a mail someone
 *  turned off is a nuisance, a mail they wanted and never got is a miss. */
function notifyEmailWanted_(email, type) {
  const em = String(email || '').trim().toLowerCase();
  if (!em) return true;
  if (!NOTIFY_EMAIL_TYPES.some(function (t) { return t.key === type; })) return true;
  if (_notifyPrefsMemo && _notifyPrefsMemo.failed) return true;
  let map;
  try { map = notifyPrefsAll_(); }
  catch (e) {
    _notifyPrefsMemo = { failed: true };
    Logger.log('notify preferences unreadable — sending every email (' + e.message + ')');
    return true;
  }
  return !(map[em] && map[em][type]);
}
/** The recipients (an array or a comma list) who want this type, in order. Those
 *  who turned it off are logged under `digestKey` as 'off' when one is given,
 *  so the delivery log never reads a choice as a silent gap. */
function notifyKeep_(recipients, type, digestKey, items) {
  const list = (Array.isArray(recipients) ? recipients : String(recipients || '').split(','))
    .map(function (x) { return String(x || '').trim(); }).filter(Boolean);
  const kept = [], off = [];
  list.forEach(function (x) { (notifyEmailWanted_(x, type) ? kept : off).push(x); });
  if (digestKey && off.length) logDigestDelivery_(digestKey, off, 'off', items, NOTIFY_OFF_REASON);
  return kept;
}
/** One recipient: true when they turned this type off (and it was logged). */
function notifyOff_(email, type, digestKey, items) {
  if (!String(email || '').trim()) return false;
  return !notifyKeep_([email], type, digestKey, items).length;
}
/** PURE (Node-pinned) — the types offered to this person, and the always-emailed
 *  list, from the registry. */
function notifyTypesFor_(emp, spanish) {
  const fits = function (t) { return t.for === 'all' || (t.for === 'manager' && !!(emp && emp.isManager)) || (t.for === 'spanish' && !!spanish); };
  return { types: NOTIFY_EMAIL_TYPES.filter(fits), always: NOTIFY_ALWAYS.filter(fits) };
}
/** Any enrolled employee — their OWN email preferences: {types: [{key, label,
 *  inApp, on, viaBrief?}], always: [{key, label, why}], briefOn, briefKey} or
 *  {error}. `viaBrief` marks a type the daily brief carries while it is on
 *  (BRIEF_STREAMS — F30). An unreadable
 *  store is said, never drawn as "everything on". */
function getMyNotifyPrefs() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Your account is not registered. Contact your manager.' };
    const me = String(emp.email || '').trim().toLowerCase();
    let spanish = false;
    try { spanish = canSeeSpanishInbox_(emp); } catch (_) { spanish = false; }
    const offer = notifyTypesFor_(emp, spanish);
    let map;
    try { map = notifyPrefsAll_(); }
    catch (e) { return { error: 'Your email settings could not be read just now (' + e.message + '). Nothing has changed — try again shortly.' }; }
    const off = map[me] || {};
    // F30 (Cycle 28): the flag's key is the REGISTRY's ('managerDailyBrief' —
    // this read 'managerBrief', the email type, so the brief was never "on" for
    // the page), and which emails ride the brief is BRIEF_STREAMS' to say.
    let briefOn = false;
    try { briefOn = !!emp.isManager && !!getFlag_('managerDailyBrief'); } catch (_) {}
    const inBrief = {};
    if (briefOn) BRIEF_STREAMS.forEach(function (b) { inBrief[b.type] = true; });
    return {
      types: offer.types.map(function (t) {
        const row = { key: t.key, label: t.label, inApp: t.inApp, on: !off[t.key], group: t.for };
        if (inBrief[t.key]) row.viaBrief = true;
        return row;
      }),
      always: offer.always.map(function (t) { return { key: t.key, label: t.label, why: t.why }; }),
      briefOn: briefOn,
      briefKey: BRIEF_NOTIFY_TYPE,
    };
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — applies {key: on} changes to a stored off-list. Only
 *  keys in `allowed` move; the result is the sorted comma list. */
function notifyOffListApply_(storedCsv, changes, allowed) {
  const off = {};
  String(storedCsv || '').split(',').forEach(function (k) { if (k.trim()) off[k.trim()] = true; });
  Object.keys(changes || {}).forEach(function (k) {
    if (allowed.indexOf(k) < 0) return;
    if (changes[k] === false) off[k] = true;
    else if (changes[k] === true) delete off[k];
  });
  return Object.keys(off).sort().join(',');
}
/** Any enrolled employee — turns their OWN emails on or off. `changes` is
 *  {typeKey: true|false}, only what the page changed: the server merges it into
 *  the stored row under the lock (F18 — never a whole map from a stale tab). */
function saveMyNotifyPrefs(changes) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false, error: 'Your account is not registered. Contact your manager.' };
    const me = String(emp.email || '').trim().toLowerCase();
    if (!me) return { success: false, error: 'Your roster row has no email.' };
    let spanish = false;
    try { spanish = canSeeSpanishInbox_(emp); } catch (_) { spanish = false; }
    const allowed = notifyTypesFor_(emp, spanish).types.map(function (t) { return t.key; });
    const ch = {};
    Object.keys((changes && typeof changes === 'object') ? changes : {}).slice(0, 40).forEach(function (k) {
      if (allowed.indexOf(k) >= 0 && typeof changes[k] === 'boolean') ch[k] = changes[k];
    });
    if (!Object.keys(ch).length) return { success: false, error: 'Nothing to change.' };
    let offCsv = '';
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const ss = getAdpSS_();
      let sheet = ss.getSheetByName(NOTIFY_PREFS_TAB);
      if (!sheet) {
        sheet = ss.insertSheet(NOTIFY_PREFS_TAB);
        sheet.appendRow(sheetSafeRow_(NOTIFY_PREFS_HEADERS));
        sheet.setFrozenRows(1);
      }
      const last = sheet.getLastRow();
      const rows = last > 1 ? sheet.getRange(2, 1, last - 1, NOTIFY_PREFS_HEADERS.length).getValues() : [];
      let at = -1;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (String(rows[i][0] || '').trim().toLowerCase() === me) { at = i; break; }
      }
      offCsv = notifyOffListApply_(at >= 0 ? rows[at][1] : '', ch, allowed);
      const row = [me, offCsv, Date.now()];
      if (at >= 0) sheet.getRange(at + 2, 1, 1, NOTIFY_PREFS_HEADERS.length).setValues(sheetSafeRows_([row]));
      else appendRowsSafe_(sheet, [row]);
      _notifyPrefsMemo = null;
      try { CacheService.getScriptCache().remove(NOTIFY_PREFS_CACHE_KEY); } catch (_) {}
    } finally { lock.releaseLock(); }
    try { writeAuditLog_(emp, 'NotifyPrefs', '', '', false, 0, 'emails off: ' + (offCsv || 'none')); } catch (_) {}
    const offSet = {};
    offCsv.split(',').forEach(function (k) { if (k) offSet[k] = true; });
    const now = {};
    allowed.forEach(function (k) { now[k] = !offSet[k]; });
    return { success: true, on: now };
  } catch (err) { return { success: false, error: err.message }; }
}
/** PURE (Node-pinned; cycle 26 F12 + F33) — every address in the given header
 *  values, lowercased, de-duplicated, in order. Read by PATTERN, never by
 *  splitting on commas: a display name may hold one ("Ruiz, Ana" <ana@x.com>). */
function mailHeaderAddrs_(headers) {
  const seen = {}, out = [];
  (Array.isArray(headers) ? headers : [headers]).forEach(function (h) {
    (String(h == null ? '' : h).match(/[^\s<>"',;:()]+@[^\s<>"',;:()]+/g) || []).forEach(function (a) {
      const v = a.toLowerCase();
      if (!seen[v]) { seen[v] = 1; out.push(v); }
    });
  });
  return out;
}
/** PURE (Node-pinned) — F43 (cycle 26): is this WHOLE address in a bcc / cc /
 *  to list? By address, never by substring. */
function mailListHasAddress_(list, addr) {
  const want = String(addr == null ? '' : addr).trim().toLowerCase();
  return !!want && mailHeaderAddrs_(list).indexOf(want) >= 0;
}
/** Everyone a reply-all to this Gmail message can reach: its From, Reply-To,
 *  To and Cc. Deliberately the WIDEST reading (Gmail answers Reply-To when
 *  there is one, else From) — a caller deciding whether a reply may leave the
 *  company must see every address either reading could mail. */
function mailReplyAudience_(message) {
  return mailHeaderAddrs_([message.getFrom(), message.getReplyTo(), message.getTo(), message.getCc()]);
}
/** Cycle 26 F33 — THE one reply on an existing thread, for every automated
 *  reply (the Dept Request and Spanish "resolved" replies). A reply is a send:
 *  both call sites called `replyAll` themselves, so MAIL_BCC_ALL — which rides
 *  every other mail the app sends — never saw them, and the MAIL-SWEEP pin
 *  counted `sendEmail` only. The BCC list rides here (never an address already
 *  on the message), as "UMS Team Tools", from the Send-mail-as alias when one
 *  is set. Throws like any send; the caller records the outcome. */
function appReplyAll_(message, text, htmlBody) {
  const opts = mailMergeBcc_({ to: mailReplyAudience_(message).join(','), htmlBody: htmlBody, name: 'UMS Team Tools' });
  delete opts.to;   // only there so the merge can skip an address the reply already reaches
  const from = repSenderFrom_();
  if (from) opts.from = from;
  message.replyAll(text, opts);
}
function esc_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}


// ════════════════════════════════════════════════════════════════════════════
//  CALL NOTES — EXTERNAL EMAIL (CUSTOMER / PROVIDER)
//  ────────────────────────────────────────────────────────────────────────
//  Separate flow from the internal department email. Sends directly to a
//  customer or provider address with optional PDF form attachments from the
//  GitHub-hosted form catalog. No preview gate — the modal shows a summary
//  before send. If a noteId is linked, stamps subformData.externalEmails[]
//  on the note for tracking.
// ════════════════════════════════════════════════════════════════════════════
/** Deletes data rows whose date column (0-based `dateColIdx`) is strictly older
 *  than `cutoffMs`. Deletes descending so row-index shifts don't skip rows.
 *  Returns the count removed. Caller holds the lock. `msOf` (QA-3, cycle 23)
 *  reads a cell as epoch ms or null (null = never deleted); it defaults to the
 *  date-string reader, and a tab of NUMBER ms cells passes its own so it shares
 *  this one deletion path — the C5 spare-row guard included. `keep(row)` true
 *  (FO-28-86) leaves an expired row where it is. */
function purgeSheetRowsOlderThan_(sheet, dateColIdx, cutoffMs, msOf, keep) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const readMs = msOf || parseRetentionDateMs_;
  const rows = sheet.getDataRange().getValues();
  const toDelete = [];
  for (let i = 1; i < rows.length; i++) {
    const ms = readMs(rows[i][dateColIdx]);
    if (ms !== null && ms < cutoffMs && !(keep && keep(rows[i]))) toDelete.push(i + 1);  // 1-based sheet row
  }
  // C5 (cycle 22): Sheets REFUSES to delete every non-frozen row of a grid
  // ("not possible to delete all non-frozen rows"). A purge whose cutoff covers
  // the whole tab on a grid with no spare rows — a departed rep's notes all
  // past retention on a full 1000-row grid — threw on the LAST delete, after
  // N-1 PHI rows were already gone irreversibly; the per-rep catch then
  // skipped the count, so the purge audit row under-reported the deletions and
  // that last row survived forever. Keep one spare row, as the archive mover
  // does (archiveSheetRowsOlderThan_, 2026-09-04), so the final delete never
  // empties the grid.
  if (toDelete.length && toDelete.length >= sheet.getMaxRows() - 1) {
    sheet.insertRowAfter(sheet.getMaxRows());
  }
  // 4a follow-ons (cycle 23): one deleteRows per CONTIGUOUS run, descending
  // (the diagnostics purge's helper), not one deleteRow per row — every caller
  // holds the global ScriptLock, and a first backlog of a few thousand rows
  // held it for minutes (~0.5s a row), queueing every punch and note.
  contiguousRowRunsDesc_(toDelete).forEach(function (r) { sheet.deleteRows(r.start, r.count); });
  return toDelete.length;
}
// Runs a dispatcher's jobs one after another, each in its own try/catch, so a
// job that throws never starves the ones after it. Since ST2 (cycle 25 E1)
// every job records its own outcome through runAutomationJob_, so the
// dispatcher no longer clears or stamps on a job's behalf; it VERIFIES that an
// outcome came back and stamps under the job's key (TRIGGER_HANDLER_JOB_KEYS)
// when one did not — a missing handler, a throw that escaped (a gate refusal,
// or a body outside the contract), or a return with no valid outcome — so the
// health dot + failure digest see it, labelled (INV-161). Any stamp a pre-F3
// run left under the raw handler name is cleared on the way past.
// KNOWN LIMIT: the group shares ONE six-minute execution. All eight grouped
// jobs are cheap by default (the purges no-op while their windows are 0), but
// a purge enabled against a large backlog that runs long is killed by the
// execution limit WITH the jobs after it — each job's own liveness row then
// reads stale on Automation Health, which is the signal to re-order or split.
function runTriggerGroup_(label) {
  const jobs = TRIGGER_GROUPS[label] || [];
  const results = [];
  jobs.forEach(function (name) {
    const fn = globalThis[name];
    const key = TRIGGER_HANDLER_JOB_KEYS[name] || name;
    if (typeof fn !== 'function') {
      results.push({ job: name, ok: false, error: 'not a defined function' });
      stampAutomationError_(key, label + ': "' + name + '" is not a defined top-level function');
      return;
    }
    try {
      const r = fn();
      if (key !== name) clearAutomationError_(name);   // a pre-F3 stamp under the handler name
      const outcome = r && r.outcome;
      if (!automationOutcomeValid_(outcome)) {
        stampAutomationError_(key, name + ' returned no run outcome — every automation job must end through runAutomationJob_ (ST2)');
        results.push({ job: name, ok: false, error: 'no run outcome' });
        return;
      }
      results.push({ job: name, ok: outcome.status !== 'failed', status: outcome.status, result: r });
    } catch (e) {
      const msg = (e && e.message) ? e.message : String(e);
      Logger.log(label + ': ' + name + ' threw: ' + msg);
      stampAutomationError_(key, name + ' stopped with an unexpected error: ' + msg);
      results.push({ job: name, ok: false, error: msg });
    }
  });
  return { success: results.every(function (r) { return r.ok; }), label: label, results: results };
}
// Hourly: the Call Notes EOD reminder (matches each rep's local EOD hour),
// the flag-gated Spanish Inbox auto-assign (business hours only) and the
// flag-gated Dept Request reply scan (22post D).
function runHourlyJobs() {
  assertManagerCaller_('runHourlyJobs');
  return runTriggerGroup_('runHourlyJobs');
}
// Friday manager-tz 8am: the manager training/review digests and the agent
// coaching recap. Agent-facing mail never consults the manager brief flag.
function runWeeklyDigests() {
  assertManagerCaller_('runWeeklyDigests');
  return runTriggerGroup_('runWeeklyDigests');
}
// Daily manager-tz 2am, BEFORE the 3am cold-archive: the four delete-only
// retention purges (diagnostics, QA review records, form PHI, archived call
// notes). Every window defaults to 0, so each no-ops before its lock; the
// row-MOVING archive (3am) and the live-notes purge (4am) keep their own
// triggers because their ORDER after this slot is load-bearing (archive-first).
function runNightlyPurges() {
  assertManagerCaller_('runNightlyPurges');
  return runTriggerGroup_('runNightlyPurges');
}
function runDailyChecks() {
  assertManagerCaller_('runDailyChecks');
  return runTriggerGroup_('runDailyChecks');
}
function installAutomationTriggers() {
  // Use getActiveUserEmail_() so test impersonation via _TEST_OVERRIDE_EMAIL
  // is respected, and getManagerEmails_() so the Script-Properties override
  // is respected — matches the auth path of every other manager-gated
  // function.
  const userEmail = String(getActiveUserEmail_() || '').toLowerCase();
  const allowed = getManagerEmails_().map(e => String(e).toLowerCase());
  if (!userEmail || allowed.indexOf(userEmail) < 0) {
    throw new Error('Only managers (per MANAGER_EMAILS) can install triggers. ' +
                    `Current user: ${userEmail || '<unknown>'}`);
  }
  // ONE trigger per SLOT. Same-slot jobs run inside the three dispatchers
  // (TRIGGER_GROUPS); the handlers they run are in RETIRED_TRIGGER_HANDLERS,
  // never here. TARGETS.length is the number of triggers this install creates
  // (pinned equal to the newTrigger set), which the quota pre-flight relies on.
  const TARGETS = [
    'sendDailyMissedPunchAlerts',
    'runDailyExportCheck',
    'runHourlyJobs',
    'runWeeklyDigests',
    'runDailyChecks',
    'runNightlyPurges',
    'archiveOldCallNotes',
    'purgeOldCallNotes',
    'reconcileCallNotes',
    'sendTrainingOverdueDigest',
    'sendAutomationHealthDigest',
    'sendDeptRequestReminderDigest',
    'sendManagerDailyBrief',
    'archiveOldTimesheetRows',
    'runNightlySelfTest',
    'creditMonthlyPtoAccruals',
  ];
  // QUOTA PRE-FLIGHT — BEFORE anything is deleted. Apps Script caps installable
  // triggers per user per script; the 2026-09-11 install hit the cap on the
  // last create after the dedupe loop had removed every existing trigger, and
  // left the deployment with no accrual trigger. Count what would exist after
  // this run (our set + any trigger this account owns that is not ours) and
  // refuse with nothing touched when it would not fit.
  const existing = ScriptApp.getProjectTriggers();
  const isOurs = function (h) {
    return TARGETS.indexOf(h) >= 0 || RETIRED_TRIGGER_HANDLERS.indexOf(h) >= 0;
  };
  const foreign = existing.filter(function (t) { return !isOurs(t.getHandlerFunction()); });
  if (foreign.length + TARGETS.length > AUTOMATION_TRIGGER_QUOTA) {
    throw new Error(
      'Refusing to install: ' + TARGETS.length + ' automation trigger(s) plus ' + foreign.length +
      ' other trigger(s) this account owns on this script (' +
      foreign.map(function (t) { return t.getHandlerFunction(); }).join(', ') +
      ') would exceed Apps Script\'s limit of ' + AUTOMATION_TRIGGER_QUOTA +
      ' per user per script. NOTHING was deleted. Remove the other trigger(s) in the ' +
      'editor\'s Triggers panel, or fold a job into a same-slot dispatcher (TRIGGER_GROUPS), then re-run.');
  }
  existing.forEach(function (t) {
    if (isOurs(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
  });
  try {
    ScriptApp.newTrigger('sendDailyMissedPunchAlerts')
      .timeBased().atHour(CONFIG.AUTO_MISSED_ALERT_HOUR_MGR).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();   // 26post R8: the managers' morning
    ScriptApp.newTrigger('runDailyExportCheck')
      .timeBased().atHour(CONFIG.AUTO_EXPORT_HOUR_IST).everyDays(1)
      .inTimezone(CONFIG.TIMEZONE).create();
    // HOURLY dispatcher — sendCallNotesEodDigest (G4: the handler walks the
    // roster and emails each enrolled rep only during the run that lands in
    // their LOCAL EOD hour, so one hourly trigger reaches every timezone; most
    // runs send nothing) + autoAssignSpanishThreadsScheduled (acts only inside
    // business hours and only while the `spanishAutoAssign` flag is on,
    // default OFF — it heartbeats regardless so its liveness shows on
    // Automation Health). Both ran on their own hourly trigger until
    // 2026-09-11 (the quota).
    ScriptApp.newTrigger('runHourlyJobs')
      .timeBased().everyHours(1).create();
    // WEEKLY dispatcher, Friday manager-tz 8am — sendCallNotesWeeklyDigests
    // (the manager training-queue + review-candidate digests) and
    // sendCoachingRecapDigest (K8 — the per-AGENT recap of non-critical
    // coaching; agent-facing, never consults the manager-brief flag, INV-151).
    // Weekday is HARDCODED here on purpose. Two CONFIG knobs (TRAINING_/
    // REVIEW_DIGEST_WEEKDAY) used to imply it was configurable while being read
    // nowhere — editing them was a silent no-op — so they were removed (F1).
    // To move BOTH digests, change the day here and re-run installAutomationTriggers().
    ScriptApp.newTrigger('runWeeklyDigests')
      .timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(8)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Daily urgent-flag digest (manager-tz 8am) — recent urgent-flagged notes.
    // DAILY-CHECKS dispatcher, manager-tz 8am — checkOpenPunches (the
    // open-punch scan, which only stamps) then sendCallNotesUrgentDigest.
    // sendCallNotesUrgentDigest used to own this trigger; folding it into a
    // group keeps the installed count unchanged while giving the scan a home.
    ScriptApp.newTrigger('runDailyChecks')
      .timeBased().atHour(8).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // NIGHTLY PURGES dispatcher, manager-tz 2am — the four DELETE-ONLY
    // retention purges: purgeOldDiagnostics (ViewUsage + ClientErrors past
    // VIEW_USAGE_/CLIENT_ERR_RETENTION_DAYS), purgeOldQaReviews (QaComments +
    // QaScorecards past QA_REVIEW_RETENTION_DAYS; the recordings index + Drive
    // never touched), purgeExpiredFormData (FormSubmissions + FormTokens past
    // FORM_DATA_RETENTION_DAYS — ran at 3am until 2026-09-11; the hour was
    // never load-bearing) and purgeArchivedCallNotes (the 3rd-tier cold-store
    // purge past CN_ARCHIVE_RETENTION_DAYS). EVERY window defaults to 0, so
    // each no-ops before its lock — installing this is harmless. A fifth rides
    // before that last walk since 26post QA-R2: removeExpiredQaAudio (dropped-in recordings'
    // audio past QA_AUDIO_KEEP_*_DAYS, and abandoned uploads' pieces) — the one
    // whose windows are NOT 0 by default; it does nothing without a QA store,
    // and stops itself on a clock. removeExpiredCoachingAudio (28post Batch D) rides
    // beside it, the same way, for the recordings on coaching items. 2am is BEFORE
    // the 3am archive so the cold-store purge operates on the settled cold
    // store from prior runs.
    ScriptApp.newTrigger('runNightlyPurges')
      .timeBased().atHour(NIGHTLY_PURGES_HOUR).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Cold-archive tier (SAFE retention) — moves old notes to a NotesArchive tab
    // (data preserved, live tab bounded). No-ops while CN_NOTE_ARCHIVE_DAYS=0 (the
    // default), so installing it is harmless. Staggered to 3am, AFTER the 2am
    // purges and BEFORE the 4am live purge, so if both are enabled the safe
    // archive-first ordering holds. Keeps its OWN trigger: it MOVES rows
    // (append-then-delete), and its place in the order is load-bearing.
    ScriptApp.newTrigger('archiveOldCallNotes')
      .timeBased().atHour(3).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Rolling note retention (item 7) — also no-ops while CN_NOTE_RETENTION_DAYS=0
    // (the default), so installing it is harmless. Staggered to 4am, after the
    // archive, so the live purge never runs ahead of the move. Own trigger for
    // the same ordering reason.
    ScriptApp.newTrigger('purgeOldCallNotes')
      .timeBased().atHour(4).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Two-way Sheets reconcile (item 8) — back-fills NoteId/Timestamp/DateLocal on
    // rows added directly in a rep's Sheet outside the app. Non-destructive (never
    // touches content cells) + idempotent (skips rows already stamped), so the
    // daily run is harmless. Staggered to 5am, after the purges.
    ScriptApp.newTrigger('reconcileCallNotes')
      .timeBased().atHour(5).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Training & Employee Docs overdue digest (T4) — daily manager-tz 7am.
    // Org-wide overdue training + per-manager team-scoped overdue unsigned docs.
    // Sends nothing to a manager with nothing overdue in their scope.
    ScriptApp.newTrigger('sendTrainingOverdueDigest')
      .timeBased().atHour(7).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Automation-FAILURE push (manager-tz 9am, AFTER the nightly jobs + digests so
    // the report reflects their latest runs). Emails MANAGER_EMAILS ONLY when a
    // check is failing (stale heartbeat / stale reconcile / sync-fails / CDR down);
    // silent when healthy. Turns a silently-dead nightly trigger (the F1 class)
    // into a push instead of relying on a manager opening the Health panel.
    ScriptApp.newTrigger('sendAutomationHealthDigest')
      .timeBased().atHour(9).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // DeptRequests v2 — daily manager-tz 10am reminder of OPEN dept requests past
    // their SLA (manager summary; silent when none).
    ScriptApp.newTrigger('sendDeptRequestReminderDigest')
      .timeBased().atHour(DR_REMINDER_HOUR).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Consolidated manager daily brief (#2, INV-151) — daily manager-tz 8am.
    // No-ops (heartbeat only) while the managerDailyBrief flag is off, so
    // installing it is harmless; when the flag is on it replaces the separate
    // daily manager emails those handlers suppress. Keeps its OWN trigger:
    // managerBriefSuppressionActive_({checkTrigger:true}) looks for a live
    // trigger on THIS handler name, so folding it into a dispatcher would
    // silently un-suppress the digests it replaces.
    ScriptApp.newTrigger('sendManagerDailyBrief')
      .timeBased().atHour(MANAGER_BRIEF_HOUR).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Timesheet cold-archive (#7, INV-153) — daily manager-tz 6pm. F(cycle-8):
    // moved OFF the 1am slot — 1am CT is ~11:30am IST / ~2pm PHT, the middle of
    // both offshore shifts, and the move holds the global ScriptLock while it
    // deletes rows one at a time (a large first enabled run could starve
    // concurrent recordPunch calls past their 15s waitLock). 6pm CT sits in the
    // all-team quiet window (CST shift ended; offshore shifts not yet started).
    // MOVES (never deletes) Timesheet rows older than TIMESHEET_ARCHIVE_DAYS to
    // the TimesheetArchive tab; no-ops while the window is 0 (the default), so
    // installing it is harmless. NOT folded into a dispatcher with the accrual
    // credit below: both hold the ONE project lock and either can run long on
    // the night that matters, and a shared six-minute execution would raise
    // the duplicate-append hazard F3 (cycle 12) exists to prevent.
    ScriptApp.newTrigger('archiveOldTimesheetRows')
      .timeBased().atHour(18).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Nightly self-test (K-A alternative) — daily manager-tz 1am. Smoke-only on
    // prod (no writes, no locks); the FULL suite only on the DEV instance.
    ScriptApp.newTrigger('runNightlySelfTest')
      .timeBased().atHour(1).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
    // Monthly PTO accrual credit (operator 2026-08-18) — daily manager-tz 18:00,
    // alongside the Timesheet cold-archive. NOT 6am (F10, cycle 18): 6am CT is
    // ~4:30pm IST / 7pm PHT, the tail of the offshore shift, and on the 1st of
    // the month this run holds the ONE project ScriptLock through a full
    // Timesheet read — the exact starvation reasoning that moved
    // archiveOldTimesheetRows off 1am (INV-153). "Both take the lock briefly"
    // was true on 29 days a month and false on the one that matters. 18:00 CT is
    // the all-team quiet window; the daily-with-idempotence cadence is unchanged,
    // so a missed run still catches up via the col-R stamp.
    // Daily-with-idempotence rather than a monthly trigger: if the 1st's run is
    // missed (dead trigger, quota), the next day's run catches up via the col-R
    // stamp instead of silently losing the month. No-ops for reps with a blank
    // column-Q rate, so installing it is harmless on a roster with no accruers.
    ScriptApp.newTrigger('creditMonthlyPtoAccruals')
      .timeBased().atHour(18).everyDays(1)
      .inTimezone(CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE).create();
  } catch (e) {
    // A throw here lands AFTER the dedupe loop deleted the previous set, so say
    // exactly what is and is not installed instead of leaving the operator to
    // count the Triggers panel (the 2026-09-11 shape: 20 of 21, accrual missing).
    const installed = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
    const missing = TARGETS.filter(function (t) { return installed.indexOf(t) < 0; });
    throw new Error('Trigger install FAILED part-way: ' + (TARGETS.length - missing.length) + ' of ' +
      TARGETS.length + ' installed; NOT installed: ' + (missing.join(', ') || '(none)') +
      '. Cause: ' + ((e && e.message) ? e.message : String(e)) +
      '. Fix the cause and re-run installAutomationTriggers() — the dedupe loop makes a re-run safe.');
  }
  Logger.log('Automation triggers installed by ' + userEmail + ' (' + TARGETS.length + ' of the ' +
             AUTOMATION_TRIGGER_QUOTA + ' Apps Script allows).');
  // Follow-up to S7 (cycle 22): record the installer, so offboarding them —
  // which disables the account every trigger runs as — is named, not silent.
  // CORE-03 (cycle 23): record the account the triggers RUN AS — the effective
  // user. From the web app that is the deployer whoever pressed the button;
  // recording the visiting manager raised a false "installer offboarded" alarm
  // when they left and never watched the real owner. `by` keeps who asked.
  try {
    let runsAs = '';
    try { runsAs = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (_) { runsAs = ''; }
    propSetBounded_(AUTOMATION_TRIGGER_OWNER_PROP, JSON.stringify({ email: runsAs || userEmail, by: userEmail, at: fmtDate_(new Date()) + ' ' + fmtTime_(new Date()) }));
  } catch (e) { Logger.log('installAutomationTriggers: could not record the installer — ' + e.message); }

  // Trigger-ownership warning: Apps Script time-triggers are owned by the
  // installing user, and ScriptApp.getProjectTriggers() only returns triggers
  // owned by the *current* user. If a different account previously installed
  // these triggers, they are still firing under that account but invisible
  // here — leading to duplicate emails / exports. We can't detect that
  // programmatically, so surface the risk via email instead.
  try {
    const recipients = getManagerEmails_();
    if (recipients.length > 0) {
      appSendMail_({
        to: recipients.join(','),
        subject: `UMS Team Tools — automation triggers installed by ${userEmail}`,
        body:
          `installAutomationTriggers() ran as ${userEmail}.\n\n` +
          `Triggers installed (${TARGETS.length} of the ${AUTOMATION_TRIGGER_QUOTA} Apps Script allows):\n` +
          TARGETS.map(function (t) {
            const grp = TRIGGER_GROUPS[t];
            return '  • ' + t + (grp ? ' → runs ' + grp.join(', ') : '');
          }).join('\n') + '\n\n' +
          `Reminder: time-based triggers are owned by the installing user, and ` +
          `Apps Script's getProjectTriggers() only returns triggers owned by ` +
          `the current user. If a different account previously installed these ` +
          `triggers, they are still firing under that account but are invisible ` +
          `to this script run — leading to duplicate emails / exports. If this ` +
          `is the first install on this project, no action is needed; otherwise ` +
          `have the prior installer run removeAutomationTriggers() to dedupe.\n\n` +
          `— UMS Team Tools (automated)`,
      });
    }
  } catch (e) { Logger.log('Trigger-install warning email failed: ' + e.message); }
}
function removeAutomationTriggers() {
  assertManagerCaller_('removeAutomationTriggers');
  // Mirrors the install TARGETS (pinned equal); RETIRED_TRIGGER_HANDLERS covers
  // the standalone triggers an older install created for jobs that now run
  // inside a dispatcher.
  const TARGETS = [
    'sendDailyMissedPunchAlerts',
    'runDailyExportCheck',
    'runHourlyJobs',
    'runWeeklyDigests',
    'runDailyChecks',
    'runNightlyPurges',
    'archiveOldCallNotes',
    'purgeOldCallNotes',
    'reconcileCallNotes',
    'sendTrainingOverdueDigest',
    'sendAutomationHealthDigest',
    'sendDeptRequestReminderDigest',
    'sendManagerDailyBrief',
    'archiveOldTimesheetRows',
    'runNightlySelfTest',
    'creditMonthlyPtoAccruals',
  ];
  let removed = 0;
  ScriptApp.getProjectTriggers().forEach(t => {
    const h = t.getHandlerFunction();
    if (TARGETS.indexOf(h) >= 0 || RETIRED_TRIGGER_HANDLERS.indexOf(h) >= 0) { ScriptApp.deleteTrigger(t); removed++; }
  });
  Logger.log('Automation triggers removed.');
  // CORE-03 (cycle 23): this deletes EVERY automation trigger, the failure
  // digest included — the one job that would have reported the silence — and
  // it left no trace but a Logger line. The shared AuditLog now records who.
  try {
    const caller = getEmployeeInfo_() || _SYSTEM_AUDIT_EMP_;
    writeAuditLog_(caller, 'AutomationTriggersRemoved', '', '', false, 0,
      'removed=' + removed + ' — every automation job (the failure digest included) is OFF until installAutomationTriggers() runs again',
      String(getActiveUserEmail_() || ''));
  } catch (e) { Logger.log('removeAutomationTriggers: could not write the audit row — ' + e.message); }
  return { removed: removed };
}
function clearCaches_() {
  // Private (underscore-suffixed) so it is NOT reachable via google.script.run.
  // Run from the Apps Script editor when bumping ROSTER_CACHE_KEY or clearing
  // a stuck cache after a manual Employees-sheet edit.
  CacheService.getScriptCache().removeAll([ROSTER_CACHE_KEY]);
  Logger.log('Caches cleared.');
}
/** Best-effort heartbeat stamp ({ key: "yyyy-MM-dd HH:mm:ss" in
 *  CONFIG.TIMEZONE }) — never blocks or fails the digest itself.
 *  Cycle 28 F17: `skipWhy` ('weekend' / 'company holiday') marks a run that
 *  sent nothing because routine mail goes out on workdays — `skipped:<key>`
 *  = {at, why}, written with the SAME stamp as the heartbeat, so the jobs
 *  table can tell a skip from an ordinary run: the mark describes the
 *  heartbeat only while their stamps are equal (the next real run moves the
 *  heartbeat past it). */
function stampDigestLastRun_(key, at, skipWhy) {
  // Cycle-9 L-19: the read-modify-write of the shared heartbeat blob runs
  // under a brief tryLock (the kbAiTryReserveSpend_ pattern) — the urgent
  // digest and the brief both fire at manager-tz 8am, and two concurrent
  // unlocked RMWs could drop each other's stamp (a ~24h-stale value = a false
  // "stale digest" line in the failure digest, or a fail-safe doubled email
  // via suppression reading stale). Fail-OPEN on lock contention: a missed
  // stamp beats a digest blocked on its own best-effort heartbeat.
  const lock = LockService.getScriptLock();
  let locked = false;
  try { locked = lock.tryLock(3000); } catch (_) {}
  try {
    const props = PropertiesService.getScriptProperties();
    let map = {};
    try { map = JSON.parse(props.getProperty(DIGEST_LAST_RUN_PROP)) || {}; } catch (_) {}
    if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
    map[key] = at ? String(at) : (fmtDate_(new Date()) + ' ' + fmtTime_(new Date()));   // `at` (26post R1): a stamp carried from another key, as it stood
    if (skipWhy) map['skipped:' + key] = { at: map[key], why: String(skipWhy) };
    propSetBounded_(DIGEST_LAST_RUN_PROP, JSON.stringify(map), { mode: 'degrade', shrink: propShrinkDropOldest_ });   // Q1 — a fixed key set; the oldest heartbeat goes first
  } catch (e) { /* heartbeat is best-effort */ }
  finally { if (locked) { try { lock.releaseLock(); } catch (_) {} } }
}
/** The key for "when were the managers last TOLD" of a stream (FO-28-18 /
 *  FO-28-92, 28post) — a delivery, or a run that read it and had nothing to
 *  say; never a failed send, a skip day or a dead trigger. `apart` is the same
 *  for the managers the daily brief does not reach (briefStandDown_). */
function digestToldKey_(key, apart) { return 'told:' + key + (apart ? ':apart' : ''); }
/** Stamp them. Everyone told → both; the brief tells only the managers it
 *  covers → 'brief'; a digest sent only to the rest, or with nobody apart to
 *  send to → 'apart'. A lost stamp widens the next window: a repeat, not a gap. */
function stampDigestTold_(key, who) {
  if (who !== 'apart') stampDigestLastRun_(digestToldKey_(key));
  if (who !== 'brief') stampDigestLastRun_(digestToldKey_(key, true));
}
/** PURE (Node-pinned) — where a digest's window starts: the previous workday,
 *  or the day the managers were last told when that is earlier (g115: the
 *  window starts where the last run ENDED), at most DIGEST_REACH_DAYS back. */
function digestWindowStart_(sinceIso, toldIso, todayIso) {
  if (!sinceIso || !toldIso || toldIso >= sinceIso) return sinceIso;
  const floor = addDaysIso_(todayIso, -DIGEST_REACH_DAYS);
  return toldIso < floor ? (floor < sinceIso ? floor : sinceIso) : toldIso;
}
/** This run's window for a stream: `day` is mailRunToday_'s answer. {since,
 *  toldMs} — toldMs (0 when not known) for a caller that counts from the hour.
 *  Nothing recorded, or a record that cannot be read: the previous workday. */
function digestWindow_(key, day, apart) {
  try {
    const map = JSON.parse(PropertiesService.getScriptProperties().getProperty(DIGEST_LAST_RUN_PROP) || '{}') || {};
    const raw = String(map[digestToldKey_(key, apart)] || '');
    if (!raw) return { since: day.since, toldMs: 0 };
    const told = Utilities.parseDate(raw, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    const toldIso = Utilities.formatDate(told, CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const since = digestWindowStart_(day.since, toldIso, day.today);
    return { since: since, toldMs: toldIso < since ? 0 : told.getTime() };
  } catch (e) {
    console.warn('digestWindow_(' + key + '): the last delivery could not be read: ' + e.message);
    return { since: day.since, toldMs: 0 };
  }
}
/** PURE (Node-pinned; Cycle 28 F17) — why the digest's LAST heartbeat sent
 *  nothing ('weekend' / 'company holiday'), or ''. The skip mark describes the
 *  heartbeat only while it carries the heartbeat's own stamp: a later run
 *  moves the heartbeat and the mark stops applying, never cleared by hand. */
function digestSkipOf_(map, key) {
  const m = map && map['skipped:' + key];
  const last = map && map[key];
  if (!m || typeof m !== 'object' || !last || String(m.at || '') !== String(last)) return '';
  return String(m.why || '');
}
/** F(cycle-8 M-11): the four digest-suppression branches gate on THIS, never
 *  on the flag alone. Flipping `managerDailyBrief` ON without ALSO re-running
 *  installAutomationTriggers() (the documented-but-easy-to-miss second step)
 *  used to suppress every separate manager email while the brief itself never
 *  fired — and the failure watchdog deliberately doesn't flag a never-stamped
 *  heartbeat ("fresh deploy" posture), so EVERY daily manager notification
 *  silently stopped with nothing to surface it. Suppress only while the brief
 *  trigger is demonstrably ALIVE: its `managerBrief` heartbeat (stamped on
 *  every 8am run, even while the flag is off — INV-151) is younger than 26h.
 *  Missing/stale/unparseable heartbeat → FAIL SAFE: the individual digests
 *  keep sending (a doubled email beats a silent outage). */
/** PURE (Node-pinned) — F8 (cycle 25): does the brief's last delivery cover
 *  NOW? Days are manager-tz yyyy-MM-dd. Today's beat covers the rest of the
 *  day; yesterday's covers only until today's brief hour has passed (the
 *  trigger fires within that hour, so the end of it); anything older, or none,
 *  never does — the digests send (the fail-safe direction, M-11). */
function briefBeatCoversNow_(beatDay, todayDay, yesterdayDay, nowHour, briefHour) {
  if (!beatDay) return false;
  if (beatDay === todayDay) return true;
  return beatDay === yesterdayDay && Number(nowHour) < Number(briefHour) + 1;
}
/** PURE (Node-pinned) — F32 (Cycle 28): the stamp of the brief's last
 *  DELIVERY in the heartbeat map. `managerBriefSent` once one exists; the
 *  `managerBrief` heartbeat before then (what the gate read until this
 *  shipped — the coachingRecapThrough precedent, 26post R1). */
function managerBriefSentRaw_(map) {
  const m = (map && typeof map === 'object') ? map : {};
  return String(m.managerBriefSent || m.managerBrief || '');
}
/** PURE (Node-pinned) — F32: does a day the brief does not send (a weekend, a
 *  company holiday) carry the delivery beat forward? Only an UNBROKEN one:
 *  the beat is yesterday's or today's (manager-tz days). After a brief that
 *  failed on Friday there is nothing to carry, so Monday's standalone digests
 *  send — the weekend's stamps used to keep them standing down behind a brief
 *  that had not delivered since Thursday. */
function briefSkipDayCarries_(beatDay, todayDay, yesterdayDay) {
  return !!beatDay && (beatDay === todayDay || beatDay === yesterdayDay);
}
/** F32 — does a skip-day run at `now` carry the delivery beat forward? Reads
 *  the beat's manager-tz day. Best-effort, and false on any doubt: with no
 *  carried beat the standalone digests send (a doubled email beats a silent
 *  outage — the M-11 direction). */
function managerBriefCarriesNow_(mgrTz, now) {
  try {
    let map = {};
    try { map = JSON.parse(PropertiesService.getScriptProperties().getProperty(DIGEST_LAST_RUN_PROP)) || {}; } catch (_) {}
    const raw = managerBriefSentRaw_(map);
    if (!raw) return false;
    const beatDay = Utilities.formatDate(Utilities.parseDate(raw, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss'), mgrTz, 'yyyy-MM-dd');
    const today = Utilities.formatDate(now, mgrTz, 'yyyy-MM-dd');
    return briefSkipDayCarries_(beatDay, today, addDaysIso_(today, -1));
  } catch (e) { return false; }
}
/** PURE (Node-pinned) — F30 (Cycle 28): of `emails`, who the daily brief
 *  stands in for. `active` is managerBriefSuppressionActive_'s answer (nobody
 *  while the brief is not demonstrably delivering — the M-11 fail-safe);
 *  `wantsBrief(email)` is that manager's own switch for the brief's email. A
 *  manager who turned the brief OFF is `apart`: the standalone digests they
 *  left on reach them as they did before the brief — the heartbeat used to
 *  stand all four down for every manager, so that switch removed every daily
 *  manager email at once. */
function briefStandInSplit_(emails, active, wantsBrief) {
  const list = (Array.isArray(emails) ? emails : String(emails || '').split(','))
    .map(function (x) { return String(x || '').trim(); }).filter(Boolean);
  if (!active) return { covered: [], apart: list };
  const covered = [], apart = [];
  list.forEach(function (e) { (wantsBrief(e) ? covered : apart).push(e); });
  return { covered: covered, apart: apart };
}
/** F30 — one question for the four standalone digests the brief replaces:
 *  {covered, apart}. `apart` is who this digest still emails (then asked the
 *  stream's own switch by the caller, as before); the covered are recorded —
 *  'suppressed' (it rode the brief) for those with the stream on, 'off' for
 *  those who turned the stream off, which the brief leaves out for them too. */
function briefStandDown_(active, emails, type, digestKey, items) {
  const split = briefStandInSplit_(emails, active, function (e) { return notifyEmailWanted_(e, BRIEF_NOTIFY_TYPE); });
  if (split.covered.length) {
    const via = notifyKeep_(split.covered, type, digestKey, items);
    if (via.length) logDigestDelivery_(digestKey, via, 'suppressed', items, 'rode the daily brief');
  }
  return split;
}
/** PURE (Node-pinned) — F30: ONE manager's brief. Each BRIEF_STREAMS section
 *  is emptied when `wanted(type)` is false, and an unreadable source is named
 *  only when its stream is one they want — a manager who turned the urgent
 *  digest off is not sent a brief to say the urgent notes could not be read.
 *  `failed` is [{label, type}]. Returns {data, failed: [labels]}. */
function briefForManager_(d, failed, wanted) {
  const data = Object.assign({}, d || {});
  const on = {};
  BRIEF_STREAMS.forEach(function (b) {
    on[b.type] = !!wanted(b.type);
    if (!on[b.type]) b.sections.forEach(function (k) { data[k] = []; });
  });
  const labels = (failed || []).filter(function (f) { return !f.type || on[f.type] !== false; })
    .map(function (f) { return f.label; });
  data.failedSources = labels;
  return { data: data, failed: labels };
}
function managerBriefSuppressionActive_(opts) {
  if (!getFlag_('managerDailyBrief')) return false;
  try {
    let map = {};
    try { map = JSON.parse(PropertiesService.getScriptProperties().getProperty(DIGEST_LAST_RUN_PROP)) || {}; } catch (_) {}
    // F32 (Cycle 28): the beat read here is the brief's DELIVERY
    // (`managerBriefSent`), not its liveness heartbeat — a skip day stamps the
    // heartbeat whatever happened on Friday. The heartbeat is read only until
    // the first delivery under this code has written the new key.
    // `liveness` (the briefConfig detector only): the heartbeat itself.
    const raw = (opts && opts.liveness) ? String(map.managerBrief || '') : managerBriefSentRaw_(map);
    if (!raw) return false;
    // F8 (cycle 25): "a heartbeat under 26h old" let every digest that runs
    // AFTER the brief stand down on YESTERDAY's beat — the 10am dept reminder
    // and the evening missed-punch summary skipped the day a brief failed, and
    // nothing resent them (CORE-01's "the digests resume" held only the next
    // day). A digest now stands down only while the brief has delivered
    // TODAY (manager tz), or delivered yesterday and today's brief has not yet
    // had its hour. The 7am training digest and the 8am urgent digest still
    // decide before the brief runs; on a failed day they resume tomorrow (both
    // windows carry their items forward) and the failure is stamped.
    const mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    const now = new Date();
    const beat = Utilities.parseDate(raw, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    const today = Utilities.formatDate(now, mgrTz, 'yyyy-MM-dd');
    if (!briefBeatCoversNow_(Utilities.formatDate(beat, mgrTz, 'yyyy-MM-dd'), today, addDaysIso_(today, -1),
        parseInt(Utilities.formatDate(now, mgrTz, 'H'), 10), MANAGER_BRIEF_HOUR)) return false;
    // Cycle-9 L-18: the heartbeat proves "the handler RAN", not "a trigger
    // exists" — a manual editor/console run of sendManagerDailyBrief stamps
    // it, opening a window (the rest of that day, since F8 cycle 25) where the four digests suppress but no 8am
    // brief will ever fire (the silent-outage class M-11 closed, re-opened by
    // a manual run; the briefConfig detector can't see it because suppression
    // reads active). The four DIGEST call sites pass {checkTrigger:true}: in
    // their trigger context the runner IS the installer, so
    // ScriptApp.getProjectTriggers() sees the brief trigger. The PANEL
    // detector must NOT pass it — a viewing manager isn't the installer, so
    // every trigger is invisible in that context and the check would false-
    // alarm. Fail direction on any trigger-check miss/error: NOT suppressed
    // (a doubled manager email beats a silent outage — the M-11 decision).
    if (opts && opts.checkTrigger) {
      try {
        const trigs = ScriptApp.getProjectTriggers();
        let found = false;
        for (let i = 0; i < trigs.length; i++) {
          if (String(trigs[i].getHandlerFunction()) === 'sendManagerDailyBrief') { found = true; break; }
        }
        if (!found) return false;
      } catch (e) { return false; }
    }
    return true;
  } catch (e) { return false; }
}


// ════════════════════════════════════════════════════════════════════════════
//  CALL NOTES — AUTOMATED EMAIL DIGESTS
//  ────────────────────────────────────────────────────────────────────────
//  Two scheduled jobs:
//
//    sendCallNotesEodDigest()         — runs HOURLY. On each run it walks
//      the roster and emails a rep only when their *current local hour*
//      equals CONFIG.CALL_NOTES.EOD_WARNING_HOUR AND they have unresolved
//      action-flagged notes from today. Hour-equality (not a ±minute
//      window — EOD_WARNING_WINDOW_MINUTES is legacy, no longer consulted)
//      reliably reaches every timezone; the prior once-at-manager-5pm
//      design silently skipped offshore reps. (F L-14: this banner
//      described the retired design and was restore-bait.)
//
//    sendCallNotesWeeklyDigests()    — runs Friday morning. Sends two
//      separate manager-targeted emails: training queue (rep-flagged
//      notes wanting clarification) and review candidates (5-star
//      flagged notes). Both digests cover the current week.
//
//  Both are wrapped in try/catch and never throw (INV-14 — automated
//  emails are best-effort).
// ════════════════════════════════════════════════════════════════════════════
/** Pure — which brief sections have content, in render order. Drives the
 *  subject line, the section loop, and the send/skip decision (no sections =
 *  silent all-clear morning). Node-pinned via extractRawFunction. */
function managerBriefSections_(data) {
  const d = data || {};
  const defs = [
    { key: 'urgent',      label: 'Urgent notes' },
    { key: 'missed',      label: 'Missed clock-outs' },
    { key: 'training',    label: 'Overdue training' },
    { key: 'docs',        label: 'Unsigned documents' },
    { key: 'coaching',    label: 'Un-acknowledged coaching' },
    { key: 'oneOnOnes',   label: '1-on-1s due' },
    { key: 'deptOverdue', label: 'Dept requests newly past SLA or urgent' },
  ];
  const out = [];
  for (let i = 0; i < defs.length; i++) {
    const items = d[defs[i].key];
    if (Array.isArray(items) && items.length > 0) {
      out.push({ key: defs[i].key, label: defs[i].label, count: items.length });
    }
  }
  return out;
}
/** One branded brief email to ONE manager. Rows mirror the standalone digests
 *  (INV-105 — every user field esc_'d; coaching rows stay PHI-minimal per
 *  INV-134: severity only, never the patient/TRX or narrative). Plain-text
 *  fallback throughout. */
function sendManagerBriefEmail_(toEmail, sections, d, todayIso) {
  const P = CN_EMAIL_PALETTE;
  const secLabel = function (label) {
    return '<div style="font-family:\'IBM Plex Mono\',monospace;font-size:10px;color:' + P.muted +
      ';letter-spacing:.12em;text-transform:uppercase;margin:16px 0 6px;">' + esc_(label) + '</div>';
  };
  const row2 = function (leftHtml, rightText) {
    return '<tr>' +
      '<td style="padding:6px 10px;color:' + P.ink + ';font-size:13px;">' + leftHtml + '</td>' +
      '<td style="padding:6px 10px;font-family:\'IBM Plex Mono\',monospace;font-size:11px;color:' + P.warnDeep + ';white-space:nowrap;text-align:right;vertical-align:top;">' + esc_(rightText) + '</td>' +
      '</tr>';
  };
  const table = function (rowsHtml) {
    return '<table style="width:100%;border-collapse:collapse;">' + rowsHtml + '</table>';
  };
  const totalItems = sections.reduce(function (s, x) { return s + x.count; }, 0);

  let html = '<p style="margin:0 0 4px;">Your consolidated morning brief — <strong>' + totalItems +
    '</strong> item(s) across ' + sections.length + ' area(s).</p>';
  let text = 'Team Tools daily brief (' + todayIso + ') — ' + totalItems + ' item(s):\n';
  // A source that could not be read is NOT an all-clear for that area, and this
  // brief suppresses the standalone digest that would otherwise have covered it
  // (INV-187). Say so at the TOP, where an absent section would be read.
  const failed = (d && d.failedSources) || [];
  if (failed.length) {
    html += '<p style="margin:8px 0;padding:8px 10px;border-left:3px solid ' + P.warnDeep +
      ';background:' + P.warnBorder + ';font-size:12px;color:' + P.ink + ';">' +
      '<strong>Incomplete brief.</strong> ' + esc_(failed.join(', ')) +
      ' could not be read this morning, so ' + (failed.length === 1 ? 'that area is' : 'those areas are') +
      ' missing below — treat their absence as unknown, not as clear.</p>';
    text += '! INCOMPLETE — could not read: ' + failed.join(', ') +
      ' (their absence below is unknown, not clear)\n';
  }

  sections.forEach(function (s) {
    html += secLabel(s.label + ' (' + s.count + ')');
    text += '\n' + s.label + ' (' + s.count + '):\n';
    if (s.key === 'urgent') {
      html += table(d.urgent.map(function (n) {
        return row2('<strong>' + esc_(n.repName) + '</strong> · ' + esc_(n.caller || n.patientAndTrx || '—') +
          (n.issue ? '<br><span style="color:' + P.muted + ';font-size:12px;">' + cnFmtEmailHtml_(esc_(n.issue)) + '</span>' : '') +
          (n.urgentRequest ? '<br><span style="color:' + P.dangerDeep + ';font-size:12px;font-weight:600;">' + esc_(n.urgentRequest) + '</span>' : ''),   // 28post Batch 3
          n.dateLocal || '');
      }).join(''));
      text += d.urgent.map(function (n) {
        return '  ' + (n.dateLocal || '') + '  ' + n.repName + ' · ' + (n.caller || n.patientAndTrx || '—') + (n.issue ? ' — ' + n.issue : '') +
          (n.urgentRequest ? ' (' + n.urgentRequest + ')' : '');
      }).join('\n');
    } else if (s.key === 'missed') {
      html += table(d.missed.map(function (e) {
        return row2('<strong>' + esc_(e.name) + '</strong> (' + esc_(e.id) + ')',
          'missed ' + e.yesterdayStr + ' ' + tzAbbr_(e.timezone));
      }).join(''));
      text += d.missed.map(function (e) {
        return '  ' + e.name + ' (' + e.id + ') — missed ' + e.yesterdayStr + ' ' + tzAbbr_(e.timezone);
      }).join('\n');
    } else if (s.key === 'training') {
      html += table(d.training.map(function (t) {
        return row2('<strong>' + esc_(t.empName) + '</strong> · ' + esc_(t.title), 'due ' + t.dueDate);
      }).join(''));
      text += d.training.map(function (t) { return '  ' + t.empName + ' · ' + t.title + ' (due ' + t.dueDate + ')'; }).join('\n');
    } else if (s.key === 'docs') {
      html += table(d.docs.map(function (od) {
        return row2('<strong>' + esc_(od.empName) + '</strong> · ' + esc_(od.doc.title), 'due ' + od.doc.dueAt);
      }).join(''));
      text += d.docs.map(function (od) { return '  ' + od.empName + ' · ' + od.doc.title + ' (due ' + od.doc.dueAt + ')'; }).join('\n');
    } else if (s.key === 'coaching') {
      html += table(d.coaching.map(function (oc) {
        return row2('<strong>' + esc_(oc.empName) + '</strong> · ' + esc_(COACH_SEV_LABELS[oc.item.severity] || oc.item.severity),
          'since ' + String(oc.item.createdAt).substring(0, 10));
      }).join(''));
      text += d.coaching.map(function (oc) {
        return '  ' + oc.empName + ' · ' + (COACH_SEV_LABELS[oc.item.severity] || oc.item.severity) + ' (since ' + String(oc.item.createdAt).substring(0, 10) + ')';
      }).join('\n');
    } else if (s.key === 'oneOnOnes') {
      // Batch F: names and dates only — never a 1-on-1's note (HR content).
      html += table(d.oneOnOnes.map(function (o) {
        return row2('<strong>' + esc_(o.empName) + '</strong>', coachOneOnOneDueText_(o));
      }).join(''));
      text += d.oneOnOnes.map(function (o) { return '  ' + o.empName + ' \u00b7 ' + coachOneOnOneDueText_(o); }).join('\n');
    } else if (s.key === 'deptOverdue') {
      html += table(d.deptOverdue.map(function (o) {
        return row2(drUrgentWordHtml_(o) + '<strong>' + esc_(o.dept) + '</strong> · ' + esc_(o.label || 'request') + ' — ' + esc_(o.byName || 'unknown'),
          o.ageDaysLabel);
      }).join(''));
      if (d.deptOlder) html += '<p style="margin:6px 10px 0;font-size:12px;color:' + P.muted + ';">' + esc_(d.deptOlder) + '</p>';
      text += d.deptOverdue.map(function (o) {
        return '  ' + (o.urgent ? DR_URGENT_SUBJECT : '') + o.dept + ' · ' + (o.label || 'request') + ' — ' + (o.byName || 'unknown') + ' · ' + o.ageDaysLabel;
      }).join('\n') + (d.deptOlder ? '\n  ' + d.deptOlder : '');
    }
  });

  html += '<p style="margin:16px 0 0;">Open the web app for detail — the separate digest emails for these streams are suppressed while the brief is on.</p>';
  text += '\n\nOpen the web app for detail.';
  appSendMail_({
    to: toEmail,
    subject: 'Team Tools daily brief — ' + totalItems + ' item(s) · ' + todayIso,
    body: text,
    htmlBody: buildBrandedEmailHtml_('Daily brief · ' + todayIso, html, { tone: 'info', subLabel: 'Daily brief' }),
  });
}
/** Top-level trigger handler (daily manager-tz 8am; reachable via
 *  google.script.run) → gated with assertManagerCaller_ (INV-44). Best-effort
 *  end to end: every data source is individually try/catch'd (one broken
 *  store must not kill the brief) and the whole body never throws past the
 *  catch (INV-14). Docs + coaching are TEAM-SCOPED (INV-122/134 fail-closed),
 *  so the brief builds PER MANAGER — the sendTrainingOverdueDigest model. An
 *  all-clear morning sends nothing (house style: silent when healthy). */
function sendManagerDailyBrief() {
  assertManagerCaller_('sendManagerDailyBrief');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('ManagerDailyBrief', function () {
    // Heartbeat stamps while the flag is off — the trigger ran; the Automation
    // Health caption explains the flag gate. CORE-01 (cycle 23): with the flag
    // ON the heartbeat is what makes the four standalone digests stand down
    // (managerBriefSuppressionActive_), so it is stamped only once the brief
    // has DELIVERED — stamped first, a brief that failed to send left every
    // manager with no daily mail at all and the health dot green.
    // ST2 (cycle 25 E1): a throw is a failed run (CORE-01: not a quiet
    // morning); the flag off is a clean one; no recipients proves nothing.
    if (!getFlag_('managerDailyBrief')) { stampDigestLastRun_('managerBrief'); Logger.log('managerDailyBrief flag is off — brief not sent.'); return { outcome: automationOutcome_('ok') }; }
    const mgrEmails = getManagerEmails_();
    if (!mgrEmails.length) { stampDigestLastRun_('managerBrief'); Logger.log('No manager emails — skipping daily brief.'); return { outcome: automationOutcome_('idle') }; }
    const mgrTz = CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
    const now = new Date();
    // 26post R1: not on a weekend or a company holiday. The heartbeat is
    // stamped all the same — it is what makes the standalone digests stand
    // down, and on Monday morning a Friday stamp is too old to: without this
    // stamp the 7 am training digest and the 8 am brief would both arrive.
    // F32 (Cycle 28): that stamp is the LIVENESS heartbeat only. What makes
    // the digests stand down is the delivery beat, and a skip day only CARRIES
    // one forward — after a brief that failed on Friday there is none to
    // carry, so Monday's standalone digests send (briefSkipDayCarries_).
    const day = mailRunToday_(mgrTz, now);
    if (!day.send) {
      // Read BEFORE the heartbeat is stamped: until the first delivery under
      // this code the beat falls back to the heartbeat itself.
      const carry = managerBriefCarriesNow_(mgrTz, now);
      stampDigestLastRun_('managerBrief', null, day.why);   // F17: the run is on record as a skip
      if (carry) stampDigestLastRun_('managerBriefSent');
      return mailSkippedOutcome_('sendManagerDailyBrief', day);
    }
    const todayIso = day.today;
    // …and the first brief after one reaches back to the last day it went out.
    // FO-28-18: …or to the last day the managers were told of urgent notes,
    // when a brief that failed left a day nobody was told about.
    const urgentWin = digestWindow_('urgent', day), deptWin = digestWindow_('deptReqReminder', day);
    const dateRange = { start: urgentWin.since, end: todayIso };

    // Each source is best-effort so one broken store cannot cost a manager the
    // whole brief — but a source that fails must not simply VANISH from it.
    // The brief SUPPRESSES the four standalone digests it replaces, so a
    // silently-omitted section means that signal reached nobody at all, and an
    // all-clear brief is indistinguishable from a brief that could not look
    // (INV-187). `failedSources` rides into the email, and the whole run stamps
    // an automation error so the health panel and failure digest see it too.
    // F30 (Cycle 28): each failed source carries the stream it belongs to
    // (BRIEF_STREAMS), so a manager's brief names only the ones they want.
    const failedSources = [], failedTyped = [], unread = {};
    const fail = function (label, type) { failedSources.push(label); failedTyped.push({ label: label, type: type }); };
    const src = function (label, type, fn) {
      try { return fn() || []; }
      catch (e) {
        Logger.log('brief: ' + label + ' source failed: ' + e.message);
        fail(label, type); unread[type] = true;
        return [];
      }
    };
    const missed      = src('missed punches', 'missedPunch', function () { return computeMissedClockOuts_(day.daysBack); });
    // Follow-up to C2 (cycle 22): the aggregate names the rep Sheets it could
    // not read, and reading only `.results` dropped them — a partly-read urgent
    // list rode the brief as if complete. Name the gap with the other sources.
    const urgentAgg   = src('urgent notes', 'flagDigests', function () { return managerAggregateUrgent_(dateRange); });
    const urgent      = Array.isArray(urgentAgg) ? urgentAgg : (urgentAgg.results || []);
    if (!Array.isArray(urgentAgg) && (urgentAgg.skippedReps || []).length) {
      fail('urgent notes (' + urgentAgg.skippedReps.length + ' rep Sheet(s) unreadable)', 'flagDigests');
    }
    if (!Array.isArray(urgentAgg) && urgentAgg.requestsUnread) fail('which urgent requests are still open', 'flagDigests');   // 28post Batch 3
    const training    = src('overdue training', 'trainingOverdue', function () { return trainOverdueForRoster_(todayIso); });
    const docs        = src('unsigned documents', 'trainingOverdue', function () { return empDocsOverdueAll_(todayIso); });
    const coaching    = src('un-acknowledged coaching', 'trainingOverdue', function () { return coachUnackedAll_(Date.now()); });
    const oneOnOnes   = src('1-on-1s due', 'trainingOverdue', function () { return coachOneOnOnesDueByManager_(todayIso); });   // Batch F — {managerEmail: due[]}
    // 28post Batch A: the same split as the standalone reminder — newly late and
    // urgent are listed, the rest counted (drOverdueSplit_).
    const deptLate    = drOverdueSplit_(src('overdue department requests', 'deptReqReminder', function () { return deptRequestsOverdueOpen_(drSinceMs_(deptWin.since, MANAGER_BRIEF_HOUR, deptWin.toldMs)); }));
    const deptOverdue = deptLate.listed;

    let sent = 0, sendFailed = 0, lastSendError = '';
    mgrEmails.forEach(function (email) {
      const mgr = { email: email, isManager: true };
      const d = {
        missed: missed,
        urgent: urgent,
        training: training,
        docs: docs.filter(function (od) { return empDocCanManagerSee_(mgr, od.doc); }),
        coaching: coaching.filter(function (oc) { return coachCanManagerSee_(mgr, oc.item); }),
        oneOnOnes: oneOnOnes[String(email || '').toLowerCase().trim()] || [],   // their own team only
        deptOverdue: deptOverdue,
        deptOlder: drOlderLine_(deptLate),
      };
      d.failedSources = failedSources;
      // Silent ONLY on a genuine all-clear. If a source could not be read, the
      // absence of sections is not an all-clear and the brief says so.
      const allItems = managerBriefSections_(d).reduce(function (n, x) { return n + x.count; }, 0);
      if (!allItems && !failedSources.length) { logDigestDelivery_('managerBrief', email, 'empty', 0, 'all clear — nothing to report'); return; }   // G3
      // 26post N: the brief's own switch. F30 (Cycle 28): a manager who turned
      // it off is sent the standalone digests they left on (briefStandDown_).
      if (notifyOff_(email, BRIEF_NOTIFY_TYPE, 'managerBrief', allItems)) return;
      // F30: …and one who kept it is sent only the streams they kept — the
      // brief asked its own type alone, so every other switch did nothing.
      const mine = briefForManager_(d, failedTyped, function (type) { return notifyEmailWanted_(email, type); });
      const sections = managerBriefSections_(mine.data);
      const items = sections.reduce(function (n, x) { return n + x.count; }, 0);
      if (!sections.length && !mine.failed.length) { logDigestDelivery_('managerBrief', email, 'off', allItems, 'every part with something to report was ' + NOTIFY_OFF_REASON); return; }
      try { sendManagerBriefEmail_(email, sections, mine.data, todayIso); sent++; logDigestDelivery_('managerBrief', email, 'sent', items, mine.failed.length ? 'incomplete — could not read ' + mine.failed.join(', ') : ''); }
      catch (e) { sendFailed++; lastSendError = String((e && e.message) || e); console.warn('daily brief to ' + email + ' failed: ' + lastSendError); logDigestDelivery_('managerBrief', email, 'failed', items, lastSendError); }
    });
    // One outcome names everything that went wrong this run — a source that
    // could not be read AND a brief that could not be sent. Partial while any
    // brief went out; failed when every one that should have went nowhere.
    const problems = [];
    if (failedSources.length) problems.push(failedSources.length + ' source(s) unreadable: ' + failedSources.join(', '));
    if (sendFailed) problems.push(sendFailed + ' of ' + (sent + sendFailed) + ' brief email(s) failed to send (' + lastSendError + ')');
    // A manager whose brief failed got none of the four suppressed digests
    // either — withholding the heartbeat lets them send again (fail-safe).
    // F32 (Cycle 28): two stamps — the heartbeat (the run is alive) and the
    // delivery beat the digests stand down on, which a skip day cannot make.
    if (!sendFailed) { stampDigestLastRun_('managerBrief'); stampDigestLastRun_('managerBriefSent'); }
    // FO-28-18: and what it told them of, per stream it could read. The missed
    // clock-outs need none: after a brief that failed, that job's own summary
    // goes to every manager the same day.
    if (!sendFailed) ['flagDigests:urgent', 'deptReqReminder:deptReqReminder'].forEach(function (x) {
      const p = x.split(':');
      if (!unread[p[0]]) stampDigestTold_(p[1], 'brief');
    });
    Logger.log('sendManagerDailyBrief: managersEmailed=' + sent +
      ' missed=' + missed.length + ' urgent=' + urgent.length +
      ' training=' + training.length + ' docs=' + docs.length +
      ' coaching=' + coaching.length + ' deptOverdue=' + deptOverdue.length);
    if (!problems.length) return { outcome: automationOutcome_('ok') };
    return { outcome: automationOutcome_(sendFailed && !sent ? 'failed' : 'partial', problems.join(' · ')) };
  });
}
/** H1 (2026-09-17): the ONE company holiday calendar -- [{date, name}] for
 *  `year`, the getUsHolidays_ shape every consumer already reads. Source: the
 *  CDR Report workbook's `Company Holidays` tab (getCdrCompanyHolidayRanges_,
 *  the list call-data-reporting's dashboard walks its own business days on),
 *  falling back to the computed US-federal list ONLY when that tab is absent,
 *  empty or unreadable. Precedence is "the tab wins", never a union: a merged
 *  read would keep Columbus / Veterans Day as holidays after the operator
 *  listed the real closures, which is the two-calendars bug this closes. An
 *  unlisted year is therefore a year with no holidays -- the same rule the
 *  dashboard has -- so the tab is maintained yearly (its Operator State #27). */
function getCompanyHolidays_(year) {
  var src = null;
  try { src = (typeof getCdrCompanyHolidayRanges_ === 'function') ? getCdrCompanyHolidayRanges_() : null; }
  catch (e) { src = null; }
  if (!src || src.source !== 'sheet' || !src.ranges || !src.ranges.length) return getUsHolidays_(year);
  return companyHolidayDatesInYear_(src.ranges, year);
}
/** PURE (Node-pinned): expand [{from, to, name}] ranges to the [{date, name}]
 *  days that fall inside `year`, sorted, de-duplicated, each range bounded. */
function companyHolidayDatesInYear_(ranges, year) {
  var y = String(year);
  var lo = y + '-01-01', hi = y + '-12-31';
  var iso = /^\d{4}-\d{2}-\d{2}$/;
  var seen = {}, out = [];
  (ranges || []).forEach(function (r) {
    if (!r || !iso.test(String(r.from || '')) || !iso.test(String(r.to || ''))) return;
    var from = r.from > lo ? r.from : lo;
    var to = r.to < hi ? r.to : hi;
    if (from > to) return;
    var d = new Date(from + 'T12:00:00Z'), end = new Date(to + 'T12:00:00Z');
    for (var steps = 0; d <= end && steps < 366; steps++) {
      var day = d.toISOString().slice(0, 10);
      if (!seen[day]) { seen[day] = true; out.push({ date: day, name: r.name || 'Company holiday' }); }
      d.setUTCDate(d.getUTCDate() + 1);
    }
  });
  out.sort(function (a, b) { return a.date.localeCompare(b.date); });
  return out;
}
/** {iso: true} for every company holiday in the years spanned by
 *  [fromIso, toIso] (bounded to 3 years, the businessMinutesBetween_ rule).
 *  Never throws -- the walks that read it degrade to weekends-only. */
function companyHolidayMap_(fromIso, toIso) {
  var map = {};
  try {
    var y0 = parseInt(String(fromIso || '').substring(0, 4), 10);
    var y1 = parseInt(String(toIso || fromIso || '').substring(0, 4), 10);
    if (!(y0 > 1970)) return map;
    if (!(y1 >= y0)) y1 = y0;
    for (var y = y0; y <= y1 && (y - y0) <= 2; y++) {
      getCompanyHolidays_(y).forEach(function (h) { if (h && h.date) map[h.date] = true; });
    }
  } catch (e) { /* weekends-only is the honest degrade */ }
  return map;
}
/** F31 (Cycle 28, the operator 2026-12-17): why the Company Holidays tab
 *  could not be READ — a configured CDR Report whose read failed — or '' (it
 *  was read; it is absent or empty; or this deployment has no CDR store, which
 *  is not a failure: g02). Absent and empty keep the federal fallback (F-09);
 *  only a read that failed changes what routine mail does. */
function holidayCalendarUnreadable_() {
  try {
    const override = (typeof _TEST_OVERRIDE_CDR_SS_ID !== 'undefined' && _TEST_OVERRIDE_CDR_SS_ID) ? _TEST_OVERRIDE_CDR_SS_ID : '';
    if (!storeConfigured_('CDR_SS_ID', CONFIG.CDR_SS_ID, override)) return '';
    const src = getCdrCompanyHolidayRanges_() || {};
    return src.source === 'unavailable' ? String(src.error || 'the tab could not be read') : '';
  } catch (e) { return String((e && e.message) || e); }
}
/** F31 — the holiday map ROUTINE MAIL decides on (mailRunToday_, the EOD
 *  reminder, the weekly look-back). With the calendar UNREADABLE it is no
 *  holidays, so routine mail goes out every weekday — a company that works a
 *  federal holiday still gets its mail — and the health dot names the read
 *  (automationProblems_, kind 'holidays'). Otherwise companyHolidayMap_. */
function mailHolidayMap_(fromIso, toIso) {
  if (holidayCalendarUnreadable_()) return {};
  return companyHolidayMap_(fromIso, toIso);
}
/** PURE (Node-pinned) — F-09 (the operator 2026-12-17): the federal list
 *  stands in for the company calendar while the Company Holidays tab is
 *  absent, empty or unreadable, and a PAYROLL surface says so, because the
 *  holidays it credits and skips are then the federal ones. `src` is
 *  getCdrCompanyHolidayRanges_'s answer; '' when the tab is the calendar. */
function holidayFallbackNotice_(src) {
  const s = src || {};
  if (s.source === 'sheet' && s.ranges && s.ranges.length) return '';
  const why = s.source === 'no-tab' ? 'the CDR Report has no Company Holidays tab'
    : (s.source === 'empty' ? 'the CDR Report\'s Company Holidays tab lists no holidays'
    : 'the CDR Report\'s Company Holidays tab could not be read' + (s.error ? ' (' + String(s.error).slice(0, 120) + ')' : ''));
  return 'Holidays are the US federal list, not the company calendar — ' + why + '. Check each holiday against the company\'s own before it is paid.';
}
/** F-09 — the notice for the live calendar; never throws. */
function payrollHolidayNotice_() {
  try { return holidayFallbackNotice_(getCdrCompanyHolidayRanges_()); }
  catch (e) { return holidayFallbackNotice_({ source: 'unavailable', error: String((e && e.message) || e) }); }
}
/** The flat ISO list the page ships to the client (index.html injects it as
 *  window.SERVER_COMPANY_HOLIDAYS) so the CLIENT's previous-workday walk
 *  (mPrevWorkdayIso_) agrees with the server's. Last year, this year, next. */
function companyHolidayIsoList_() {
  var out = [];
  try {
    var y = new Date().getFullYear();
    for (var yy = y - 1; yy <= y + 1; yy++) {
      getCompanyHolidays_(yy).forEach(function (h) { if (h && h.date) out.push(h.date); });
    }
  } catch (e) { return []; }
  return out.slice(0, 1200);
}
function getUsHolidays_(year) {
  const list = [
    fixedHoliday_(year, 0,  1,  "New Year's Day"),
    nthWeekday_  (year, 0,  1, 3,  "Martin Luther King Jr. Day"),
    nthWeekday_  (year, 1,  1, 3,  "Presidents' Day"),
    lastWeekday_ (year, 4,  1,     "Memorial Day"),
    fixedHoliday_(year, 5, 19,     "Juneteenth"),
    fixedHoliday_(year, 6,  4,     "Independence Day"),
    nthWeekday_  (year, 8,  1, 1,  "Labor Day"),
    nthWeekday_  (year, 9,  1, 2,  "Columbus Day"),
    fixedHoliday_(year, 10, 11,    "Veterans Day"),
    nthWeekday_  (year, 10, 4, 4,  "Thanksgiving Day"),
    fixedHoliday_(year, 11, 25,    "Christmas Day"),
  ];
  // F(L-3): when NEXT year's Jan 1 falls on a Saturday, its observance is
  // Dec 31 of THIS year — but every consumer builds its holiday map from
  // getUsHolidays_(yearOfTheDateViewed), so the observed day was invisible in
  // all December views (next occurrence: Fri Dec 31 2027 for NYD 2028).
  const nextNy = fixedHoliday_(year + 1, 0, 1, "New Year's Day (observed)");
  if (nextNy.date.substring(0, 4) === String(year)) list.push(nextNy);
  return list;
}
function fixedHoliday_(year, month, day, name) {
  const d = new Date(year, month, day);
  const dow = d.getDay();
  if (dow === 6) d.setDate(day - 1);
  if (dow === 0) d.setDate(day + 1);
  return { date: isoLocalDate_(d), name };
}
function nthWeekday_(year, month, weekday, n, name) {
  const d = new Date(year, month, 1);
  const offset = (weekday - d.getDay() + 7) % 7;
  d.setDate(1 + offset + (n - 1) * 7);
  return { date: isoLocalDate_(d), name };
}
function lastWeekday_(year, month, weekday, name) {
  const d = new Date(year, month + 1, 0);
  while (d.getDay() !== weekday) d.setDate(d.getDate() - 1);
  return { date: isoLocalDate_(d), name };
}
function isoLocalDate_(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}


// ════════════════════════════════════════════════════════════════════════════
//  PTO HELPERS
// ════════════════════════════════════════════════════════════════════════════
function invalidateRosterCache_() {
  CacheService.getScriptCache().remove(ROSTER_CACHE_KEY);
}
function getDepartmentEmails_() {
  // C17 batch-5 — sanitize-on-read (the cycle-9 L-12 rule this one getter
  // skipped): a hand-edited Script Property holding an array / non-string
  // values previously fed Object.keys() surfaces unfiltered — the composer
  // dept list, drParseDepartments_ validKeys, empDepartments_, and
  // resolveEmailRecipients_, where a non-string value rode raw into the
  // MailApp `to`. Whitelist-rebuild: keep only non-empty string keys mapping
  // to plausible email strings; anything else degrades to the CONFIG
  // fallback entry-wise (an empty rebuilt map falls back whole).
  const prop = PropertiesService.getScriptProperties().getProperty('CN_DEPARTMENT_EMAILS');
  if (prop) {
    try {
      const raw = JSON.parse(prop);
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const clean = {};
        Object.keys(raw).forEach(function (k) {
          const name = String(k || '').trim();
          const email = (typeof raw[k] === 'string') ? raw[k].trim() : '';
          if (name && email && email.indexOf('@') > 0) clean[name] = email;
        });
        // CORE-04 (cycle 23): a deliberately-cleared map ({} saved through
        // saveDepartmentEmails) stays EMPTY — the C5 rule tax rates and update
        // suggestions got in cycle 10. It used to fall back to CONFIG's eleven
        // real department addresses, so composers kept offering, and sending
        // to, departments the admin had removed. An object whose entries ALL
        // failed validation still degrades to CONFIG (the corrupt-blob intent).
        if (Object.keys(raw).length === 0 || Object.keys(clean).length > 0) return clean;
      }
    } catch (_) {}
  }
  return CONFIG.CALL_NOTES.DEPARTMENT_EMAILS;
}
function featureFlagDef_(key) {
  for (let i = 0; i < FEATURE_FLAGS.length; i++) {
    if (FEATURE_FLAGS[i].key === key) return FEATURE_FLAGS[i];
  }
  return null;
}
/** Reads the CN_FEATURE_FLAGS Script Property as a { key: bool } override map.
 *  Sanitizes on read — a corrupt/non-object blob degrades to {} (never throws),
 *  so a bad property can't break every flag read. */
function getFlagOverrides_() {
  const prop = PropertiesService.getScriptProperties().getProperty('CN_FEATURE_FLAGS');
  if (!prop) return {};
  try {
    const obj = JSON.parse(prop);
    return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch (_) { return {}; }
}
/** Resolve a single flag: Script-Property override first, else the registry
 *  default. An unknown key fails safe to false. */
function getFlag_(key) {
  const overrides = getFlagOverrides_();
  if (Object.prototype.hasOwnProperty.call(overrides, key)) {
    return overrides[key] === true || overrides[key] === 'true';
  }
  const def = featureFlagDef_(key);
  return def ? !!def.default : false;
}
/** Every registry flag → resolved boolean. */
function getFeatureFlagsResolved_() {
  const overrides = getFlagOverrides_();
  const out = {};
  FEATURE_FLAGS.forEach(function (f) {
    out[f.key] = Object.prototype.hasOwnProperty.call(overrides, f.key)
      ? (overrides[f.key] === true || overrides[f.key] === 'true')
      : !!f.default;
  });
  return out;
}
/** Client-deliverable flags — the resolved values for non-server-only flags.
 *  (Pure 'server' flags aren't shipped to the client; managerDailyBrief is the
 *  first — it gates only email routing, no client UI depends on it.)
 *  Rides getEmployeeState (empState.flags) + getCallNotesDepartments
 *  (deptConfig.flags); the client reads them via flagOn_(). */
function getClientFeatureFlags_() {
  const resolved = getFeatureFlagsResolved_();
  const out = {};
  FEATURE_FLAGS.forEach(function (f) {
    if (f.scope !== 'server') out[f.key] = resolved[f.key];
  });
  return out;
}
function getStateTaxRates_() {
  const prop = PropertiesService.getScriptProperties().getProperty('CN_STATE_TAX_RATES');
  if (prop) {
    // Cycle-9 L-12: SANITIZE on read, matching getEmailTemplates_/
    // getExternalLinks_ — a hand-edited property holding a JSON scalar/array
    // was returned as-is to getCallNotesDepartments/getAdminConfig and the
    // OOP tax path (the documented "corrupt blob degrades" claim didn't hold
    // for these two getters). Keep only string→finite-number entries.
    try {
      const parsed = JSON.parse(prop);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const clean = {};
        Object.keys(parsed).forEach(function (k) {
          const v = Number(parsed[k]);
          if (isFinite(v) && v >= 0 && v <= 1) clean[String(k)] = v;
        });
        // C5 (cycle 10): a deliberately-cleared config ({} saved via the
        // Admin tab) must stay empty — the old non-empty gate silently
        // resurrected the CONFIG defaults, making "no tax rates" an
        // unrepresentable state. An object whose entries ALL failed
        // validation still degrades to CONFIG (the L-12 corrupt-blob intent).
        if (Object.keys(parsed).length === 0 || Object.keys(clean).length > 0) return clean;
      }
    } catch (_) {}
  }
  return CONFIG.CALL_NOTES.STATE_TAX_RATES;
}
function getUpdateSuggestions_() {
  const prop = PropertiesService.getScriptProperties().getProperty('CN_UPDATE_SUGGESTIONS');
  if (prop) {
    // Cycle-9 L-12: sanitize on read (see getStateTaxRates_) — keep only
    // deptName → array-of-strings entries.
    try {
      const parsed = JSON.parse(prop);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const clean = {};
        Object.keys(parsed).forEach(function (k) {
          if (Array.isArray(parsed[k])) {
            clean[String(k)] = parsed[k].filter(function (s) { return typeof s === 'string'; });
          }
        });
        // C5 (cycle 10): a cleared {} stays empty (see getStateTaxRates_).
        if (Object.keys(parsed).length === 0 || Object.keys(clean).length > 0) return clean;
      }
    } catch (_) {}
  }
  return CONFIG.CALL_NOTES.UPDATE_SUGGESTIONS_BY_DEPT;
}
/** Manager-curated external-email message templates. Reads Script Property
 *  CN_EMAIL_TEMPLATES (JSON array) first, falling back to the CONFIG default.
 *  Always returns a sanitized array of { name, recipientType, body } — a
 *  corrupt/non-array property degrades to the CONFIG fallback rather than
 *  throwing, so a bad blob can't break the rep-facing composer. */
function getEmailTemplates_() {
  const prop = PropertiesService.getScriptProperties().getProperty('CN_EMAIL_TEMPLATES');
  let raw = CONFIG.CALL_NOTES.EMAIL_TEMPLATES || [];
  if (prop) {
    try {
      const parsed = JSON.parse(prop);
      if (Array.isArray(parsed)) raw = parsed;
    } catch (_) {}
  }
  return raw.map(function (t) {
    const rt = String((t && t.recipientType) || 'any').trim().toLowerCase();
    return {
      name: String((t && t.name) || '').trim(),
      recipientType: CN_TEMPLATE_RECIPIENT_TYPES.indexOf(rt) >= 0 ? rt : 'any',
      body: String((t && t.body) || ''),
    };
  }).filter(function (t) { return t.name && t.body; });
}
/** Manager-curated quick links (surveys / reviews) for the external composer.
 *  Script Property CN_EXTERNAL_LINKS first, CONFIG fallback; sanitize-on-read
 *  (corrupt blob → fallback, never throws), keeping only entries with a label
 *  and an http(s) url. */
/** Auto-tag rules — Script Property CN_AUTO_TAG_RULES first (Admin-edited),
 *  else the CONFIG seed. Sanitize-on-read (the L-12 rule): each entry is
 *  whitelist-rebuilt — the tag through the same normalization the client
 *  applies (kebab, 2–24 chars), keywords as non-empty lowercased strings —
 *  and a malformed entry is dropped rather than shipped to every rep's
 *  matcher. A corrupt blob degrades to the CONFIG seed. */
function getAutoTagRules_() {
  const prop = PropertiesService.getScriptProperties().getProperty('CN_AUTO_TAG_RULES');
  let raw = CONFIG.CALL_NOTES.AUTO_TAG_RULES || [];
  if (prop) {
    try {
      const parsed = JSON.parse(prop);
      if (Array.isArray(parsed)) raw = parsed;
    } catch (_) {}
  }
  return autoTagRulesNormalize_(raw);
}
/** PURE — auto-tag rules, whitelist-rebuilt (the L-12 rule above). HB1.4: the
 *  handbook app reads the KbSearchConfig mirror through this too. */
function autoTagRulesNormalize_(raw) {
  const out = [];
  (Array.isArray(raw) ? raw : []).forEach(function (r) {
    const tag = String((r && r.tag) || '').trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (tag.length < 2 || tag.length > 24) return;
    const kws = (Array.isArray(r.keywords) ? r.keywords : [])
      .map(function (k) { return String(k || '').trim().toLowerCase(); })
      .filter(function (k) { return k.length >= 3 && k.length <= 60; });
    if (kws.length) out.push({ tag: tag, keywords: kws });
  });
  return out;
}
function getExternalLinks_() {
  const prop = PropertiesService.getScriptProperties().getProperty('CN_EXTERNAL_LINKS');
  let raw = CONFIG.CALL_NOTES.EXTERNAL_LINKS || [];
  if (prop) {
    try {
      const parsed = JSON.parse(prop);
      if (Array.isArray(parsed)) raw = parsed;
    } catch (_) {}
  }
  return raw.map(function (l) {
    // Quick-links are the OFFICIAL external-collection path (the in-app ?form
    // route is admin-blocked on this domain). `category` groups them in the
    // composer picker — back-compat: absent/unknown → 'other'.
    const cat = String((l && l.category) || '').trim().toLowerCase();
    return {
      label: String((l && l.label) || '').trim(),
      url: String((l && l.url) || '').trim(),
      category: CN_EXTERNAL_LINK_CATEGORIES.indexOf(cat) >= 0 ? cat : 'other',
    };
  }).filter(function (l) { return l.label && /^https?:\/\//i.test(l.url); });
}
function getManagerEmails_() {
  // Script Properties takes precedence: set MANAGER_EMAILS = a comma-separated
  // list in Apps Script editor → Project Settings → Script Properties. Same
  // rationale as ADP_SS_ID — the placeholder in CONFIG never has to be
  // swapped on clasp pull/push cycles.
  const propEmails = PropertiesService.getScriptProperties().getProperty('MANAGER_EMAILS');
  const arr = propEmails
    ? propEmails.split(',').map(s => s.trim()).filter(s => s.length > 0)
    : (CONFIG.MANAGER_EMAILS || []);
  return arr.filter(e =>
    e && typeof e === 'string' &&
    e.indexOf('YOUR_EMAIL') !== 0 &&
    e.indexOf('@') > 0
  );
}
/** Throws if the active user is not in MANAGER_EMAILS. Used by trigger-handler
 *  endpoints (sendDailyMissedPunchAlerts, runDailyExportCheck,
 *  sendCallNotesEodDigest, sendCallNotesWeeklyDigests) that must be public
 *  for time-based triggers and are therefore also reachable via
 *  google.script.run — without this gate, any logged-in rep could fire them.
 *
 *  F5 — NOTE the two "who is a manager" sources: this gate (trigger/digest
 *  endpoints) keys off the MANAGER_EMAILS Script Property, while the in-app
 *  endpoints gate off `emp.isManager` (Employees roster column). They are
 *  intentionally distinct (triggers run as the installer, not a roster lookup),
 *  but a person who is a manager in ONE source and not the OTHER gets
 *  inconsistent capability — keep the roster column and MANAGER_EMAILS in sync
 *  when onboarding/offboarding a manager. */
/** PURE (CORE-03, cycle 23; Node-pinned) — the active user IS the effective
 *  user, both known: the script owner, in the editor or an owner-installed
 *  trigger. A visitor through the web app runs AS the owner (executeAs
 *  USER_DEPLOYING) but is a different active user. The rule the suite's
 *  `_suiteCallerAllowed_` applies, held here so production code does not
 *  depend on Tests.js. */
function scriptOwnerMatch_(activeEmail, effectiveEmail) {
  const a = String(activeEmail == null ? '' : activeEmail).trim().toLowerCase();
  const e = String(effectiveEmail == null ? '' : effectiveEmail).trim().toLowerCase();
  return !!a && !!e && a === e;
}
function callerIsScriptOwner_() {
  let a = '', e = '';
  try { a = Session.getActiveUser().getEmail(); } catch (_) { a = ''; }
  try { e = Session.getEffectiveUser().getEmail(); } catch (_) { e = ''; }
  return scriptOwnerMatch_(a, e);
}
function assertManagerCaller_(label) {
  const userEmail = String(getActiveUserEmail_() || '').toLowerCase();
  const allowed = getManagerEmails_().map(e => String(e).toLowerCase());
  if (!userEmail || allowed.indexOf(userEmail) < 0) {
    throw new Error(`${label}: manager access required. Current user: ${userEmail || '<unknown>'}`);
  }
}
function tzAbbr_(tz) { return TZ_ABBR[tz] || tz; }
function fmtDateTz_(d, tz) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); }
function fmtTimeTz_(d, tz) { return Utilities.formatDate(d, tz, 'HH:mm:ss'); }

// ── Business-hours elapsed (operator 2026-08-31) ────────────────────────────
// Response-time figures were RAW WALL CLOCK: a request arriving Friday 4pm and
// answered Monday 9am counted as ~41 hours, not the ~1 hour of working time it
// actually took. Because nobody replies overnight or at the weekend, those
// spans dominated the AVERAGE and pulled the MEDIAN on any window containing a
// weekend — and the per-department SLA targets are chosen against exactly
// those numbers, so the distortion fed back into the thresholds.
//
// The business calendar is the app's EXISTING one (the `COVERAGE_BUSINESS_*`
// CONFIG the Coverage planner bands against — the prefix is historical; there
// is one business calendar, not two) plus the US holidays the calendar already
// stars. Deliberate consequence: retuning those CONFIG values moves BOTH the
// coverage bands and these figures, which is the correct coupling.
//
// This is tractable precisely because of the ALL-CST policy — every agent
// shares one business calendar, so there is a single frame to subtract
// against instead of a per-rep timezone question.
/** The business window, read once. */
function businessHours_() {
  return {
    startMin: ((CONFIG.COVERAGE_BUSINESS_START_HOUR != null) ? CONFIG.COVERAGE_BUSINESS_START_HOUR : 8) * 60,
    endMin:   ((CONFIG.COVERAGE_BUSINESS_END_HOUR   != null) ? CONFIG.COVERAGE_BUSINESS_END_HOUR   : 17) * 60,
    weekdaysOnly: CONFIG.COVERAGE_WEEKDAYS_ONLY !== false,
  };
}
/** PURE core (Node-pinned). `start`/`end` are {date:'yyyy-MM-dd', min:0..1439}
 *  ALREADY expressed in the business timezone; `opts` carries the window, the
 *  holiday set, and the weekday rule. Returns business minutes, or NULL when
 *  the pair cannot be computed honestly — a reversed pair is corrupt data, and
 *  a plausible substitute is worse than a gap (the F8 rule).
 *
 *  Per-day overlap, which handles every clamp uniformly: a start before the
 *  window opens counts from the open, a start after it closes contributes
 *  nothing that day, and a weekend/holiday day contributes nothing at all. A
 *  span lying wholly outside business hours legitimately yields 0 — that is a
 *  real answer (nothing was owed during it), not a missing one. */
function bizMinutesLocal_(start, end, opts) {
  if (!start || !end || !opts) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(start.date)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(end.date))) return null;
  const sMin = Number(start.min), eMin = Number(end.min);
  if (!isFinite(sMin) || !isFinite(eMin)) return null;
  if (end.date < start.date || (end.date === start.date && eMin < sMin)) return null;   // reversed → unknown
  const span = daysBetween_(start.date, end.date);
  if (!isFinite(span) || span < 0 || span > BIZ_MAX_SPAN_DAYS) return null;             // absurd range → unknown
  const openMin = Number(opts.startMin), closeMin = Number(opts.endMin);
  if (!isFinite(openMin) || !isFinite(closeMin) || closeMin <= openMin) return null;
  const hol = opts.holidays || {};
  let total = 0;
  for (let i = 0; i <= span; i++) {
    // UTC-anchored day walk — no tz drift, and no Utilities dependency, which
    // is what keeps this core testable off-platform.
    const d = new Date(start.date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().substring(0, 10);
    const dow = d.getUTCDay();
    if (opts.weekdaysOnly !== false && (dow === 0 || dow === 6)) continue;
    if (hol[iso]) continue;
    const segStart = (iso === start.date) ? sMin : 0;
    const segEnd   = (iso === end.date)   ? eMin : 1440;
    const overlap = Math.min(segEnd, closeMin) - Math.max(segStart, openMin);
    if (overlap > 0) total += overlap;
  }
  return Math.round(total);
}
/** One instant → {date, min} in the business timezone. */
function bizPointInTz_(ms, tz) {
  const d = new Date(ms);
  return {
    date: Utilities.formatDate(d, tz, 'yyyy-MM-dd'),
    min: parseInt(Utilities.formatDate(d, tz, 'H'), 10) * 60 + parseInt(Utilities.formatDate(d, tz, 'm'), 10),
  };
}
/** Business minutes between two epoch-ms instants, in the manager timezone
 *  (the app's operating anchor — MANAGER_TIMEZONE, not CONFIG.TIMEZONE, which
 *  is the storage frame). NULL on any unusable input, so a caller renders
 *  "unknown" instead of a confident zero (INV-187). */
function businessMinutesBetween_(startMs, endMs, tz) {
  try {
    if (!(Number(startMs) > 0) || !(Number(endMs) > 0)) return null;
    const zone = tz || CONFIG.MANAGER_TIMEZONE;
    const s = bizPointInTz_(Number(startMs), zone);
    const e = bizPointInTz_(Number(endMs), zone);
    const hol = {};
    const y0 = parseInt(s.date.substring(0, 4), 10), y1 = parseInt(e.date.substring(0, 4), 10);
    for (let y = y0; y <= y1 && (y - y0) <= 2; y++) {
      getCompanyHolidays_(y).forEach(function (h) { hol[h.date] = true; });
    }
    const win = businessHours_();
    return bizMinutesLocal_(s, e, { startMin: win.startMin, endMin: win.endMin,
      holidays: hol, weekdaysOnly: win.weekdaysOnly });
  } catch (e) {
    Logger.log('businessMinutesBetween_ failed: ' + e.message);
    return null;
  }
}

// ── #3 Coverage planner (manager, forward staffing view) ────────────────────
// getCoveragePlan(from,to): for each manager-tz day, lists every rep's shift
// (per-tz schedule, converted to the manager's tz) with a PTO overlay
// (Approved = off, Pending = tentative), plus an hourly concurrency strip that
// flags understaffed hours (< CONFIG.COVERAGE_MIN_STAFF). Manager-gated,
// read-only, PHI-free (names + schedule + PTO status only — never balances).
// v1 LIMITATION: schedules are per-TIMEZONE, not per-rep (CLAUDE.md — there's
// no per-rep schedule UI), so coverage assumes everyone in a tz works that tz's
// shift. The hourly math is the pure, Node-pinned coverageBucketHours_.
/** PURE (Node-pinned): average inbound calls per weekday per slot from the
 *  CDR `Inbound Calls` export rows (DISPLAY values). Columns are found BY
 *  HEADER NAME (the Phase-1 rule — self-correcting under a reorder, no parallel
 *  header map to drift): Call Date / Call Start / Is Internal / Entry Queue.
 *  Mirrors call-data-reporting's heatmap fallback: Call Start is RAW PST
 *  'HH:MM:SS' shifted by `opts.shiftHours` (% 1440 wrap), internal calls
 *  excluded, weekends and company holidays (`opts.holidays`) excluded, an
 *  optional lowercase entry-queue set. The
 *  denominator is the number of DISTINCT weekday dates that carried ANY
 *  counted row (a day with no export is not a quiet day). A missing column is
 *  NAMED in `missing` and yields no slots — never a strip of zeros. */
function inboundVolumeBuckets_(headers, rows, opts) {
  const need = { date: 'call date', start: 'call start', internal: 'is internal', queue: 'entry queue' };
  const col = {};
  (headers || []).forEach(function (h, i) {
    const k = String(h == null ? '' : h).trim().toLowerCase();
    Object.keys(need).forEach(function (key) { if (k === need[key] && col[key] === undefined) col[key] = i; });
  });
  const missing = Object.keys(need).filter(function (k) { return col[k] === undefined; }).map(function (k) { return need[k]; });
  const slotMin = Math.max(5, Number(opts && opts.slotMin) || 15);
  const startMin = (Number(opts && opts.startHour) || 0) * 60;
  const endMin = (Number(opts && opts.endHour) || 24) * 60;
  const nSlots = Math.max(0, Math.ceil((endMin - startMin) / slotMin));
  const shift = (Number(opts && opts.shiftHours) || 0) * 60;
  const qset = opts && opts.queues;
  const counts = []; for (let i = 0; i < nSlots; i++) counts.push(0);
  if (missing.length) return { slots: [], counts: counts, weekdays: 0, counted: 0, missing: missing };
  const days = {};
  let counted = 0;
  (rows || []).forEach(function (r) {
    const iso = cdrRowDateIso_(r[col.date], (opts && opts.tz) || 'UTC');
    if (!iso || (opts && opts.fromIso && iso < opts.fromIso) || (opts && opts.toIso && iso > opts.toIso)) return;
    if (String(r[col.internal] == null ? '' : r[col.internal]).trim().toUpperCase() === 'TRUE') return;
    if (qset && !qset[String(r[col.queue] == null ? '' : r[col.queue]).trim().toLowerCase()]) return;
    const wd = new Date(iso + 'T00:00:00Z').getUTCDay();
    if (wd === 0 || wd === 6) return;
    // MET2-2 (cycle 23): a company holiday is not a working weekday either —
    // its handful of calls counted it in the denominator and pulled every
    // slot's average down (`opts.holidays`: {iso: truthy}, the ONE calendar).
    if (opts && opts.holidays && opts.holidays[iso]) return;
    const cs = String(r[col.start] == null ? '' : r[col.start]).trim();
    const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(cs);
    if (!m) return;
    days[iso] = true;
    const mins = (((+m[1]) * 60 + (+m[2])) + shift) % 1440;
    if (mins < startMin || mins >= endMin) return;
    counts[Math.floor((mins - startMin) / slotMin)]++;
    counted++;
  });
  const nDays = Object.keys(days).length;
  return { slots: nDays ? counts.map(function (c) { return Math.round((c / nDays) * 10) / 10; }) : [],
           counts: counts, weekdays: nDays, counted: counted, missing: [] };
}
/** Extract the bare email from a "Name <email@x>" / "email@x" From header. */
function emailAddrOnly_(from) {
  const s = String(from || '');
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim().toLowerCase();
}
/** One-shot operator helper to FORCE the Gmail OAuth consent prompt.
 *  The Spanish-inbox features call GmailApp, but `appsscript.json` auto-detects
 *  scopes and NO test exercises GmailApp — so `runAllTests` never needs the
 *  Gmail scope and never prompts, leaving the deployed app unauthorized
 *  ("script does not have permission … gmail.readonly …"). Run THIS function
 *  from the Apps Script editor (Run ▶) as the deploying account, accept the
 *  Gmail permission, THEN re-deploy a New version so the web app picks up the
 *  scope. Read-only (a 1-result search) — gated like the other Gmail funcs. */
function authorizeGmailScope() {
  assertManagerCaller_('authorizeGmailScope');
  const n = GmailApp.search('to:me', 0, 1).length;   // forces the gmail.readonly grant
  Logger.log('Gmail scope OK — search returned ' + n + ' thread(s). Now redeploy a New version.');
  return { ok: true, threads: n };
}
function tzCanonical_(tz) {
  const t = String(tz || '').trim();
  return TZ_CANONICAL[t] || t;
}
/** Equality across known IANA aliases (Asia/Calcutta ≡ Asia/Kolkata, etc.). */
function tzEquivalent_(a, b) { return tzCanonical_(a) === tzCanonical_(b); }
function safeTimezone_(tz) {
  if (!tz) return CONFIG.TIMEZONE;
  const t = String(tz).trim();
  // Shape gate first: the V8 runtime's formatDate no longer throws on an
  // unknown tz id (it silently resolves it to GMT), so the try/catch probe
  // alone can't catch a roster typo like "NotATimezone". Require an IANA
  // Area/Location id or an explicit UTC/GMT token before probing.
  const shapeOk = /^[A-Za-z]+(\/[A-Za-z0-9_+\-]+)+$/.test(t) ||
                  /^(UTC|GMT([+-]\d{1,2}(:\d{2})?)?)$/i.test(t);
  if (!shapeOk) {
    Logger.log('Invalid timezone "' + t + '" — falling back to ' + CONFIG.TIMEZONE);
    return CONFIG.TIMEZONE;
  }
  try { Utilities.formatDate(new Date(), t, 'z'); return t; }
  catch (_) { Logger.log('Invalid timezone "' + t + '" — falling back to ' + CONFIG.TIMEZONE); return CONFIG.TIMEZONE; }
}
function convertDateTime_(dateStr, timeStr, fromTz, toTz) {
  if (!dateStr || !timeStr) return { date: '', time: '', displayTime: '' };
  try {
    const d = Utilities.parseDate(dateStr + 'T' + timeStr, fromTz, "yyyy-MM-dd'T'HH:mm:ss");
    return {
      date: Utilities.formatDate(d, toTz, 'yyyy-MM-dd'),
      time: Utilities.formatDate(d, toTz, 'HH:mm:ss'),
      displayTime: Utilities.formatDate(d, toTz, 'h:mm a'),
    };
  } catch (e) { return { date: dateStr, time: timeStr, displayTime: timeStr }; }
}
function convertAuditTs_(tsStr, fromTz, toTz) {
  if (!tsStr) return '';
  try {
    const d = Utilities.parseDate(tsStr, fromTz, 'yyyy-MM-dd HH:mm:ss');
    return Utilities.formatDate(d, toTz, "MMM d, h:mm a");
  } catch (e) { return tsStr; }
}
/**
 * Returns the active user's email. Tests may set the global
 * `_TEST_OVERRIDE_EMAIL` to impersonate any employee for a single call.
 * The override is in-memory only (per-invocation), so concurrent real
 * users hitting the deployed app are not affected.
 */
function getActiveUserEmail_() {
  if (typeof _TEST_OVERRIDE_EMAIL !== 'undefined' && _TEST_OVERRIDE_EMAIL) {
    return String(_TEST_OVERRIDE_EMAIL).toLowerCase();
  }
  return Session.getActiveUser().getEmail().toLowerCase();
}
// ── Sheet write boundary (cycle 22 S2) ─────────────────────────────────────
// Range.setValue / setValues / Sheet.appendRow parse a STRING the way a person
// typing into the cell would: a leading `=` makes a FORMULA, and so does a
// leading `+` or `-` in front of anything that is not a number. getValues()
// then returns the COMPUTED result. The app never writes a formula on purpose,
// but it writes a great deal of text a rep or an anonymous form recipient
// typed: a time-off note of `=TEXTJOIN(",",TRUE,Employees!A2:P80)` became a
// live formula in the ADP/payroll spreadsheet and read every colleague's pay
// rate back into the author's own calendar; a callback typed `+1 555-0100`
// stored #ERROR! in place of the number; a KB comment or a note starting `-`
// did the same.
//
// EVERY write in the server goes through these three helpers — the SHEET-SAFE
// pin refuses an unwrapped appendRow/setValue/setValues anywhere in a pushed
// server file, so the rule does not depend on anyone judging which text is
// "user-supplied". A leading apostrophe is Sheets' own literal-text marker: it
// is NOT part of the stored value (getValue/getDisplayValue return the text
// without it), so the neutralised string reads back byte-identical. Only
// strings change; numbers, booleans and Dates pass through, and so does a
// string that IS a plain number ("-1.5", "+2") — Sheets reads that as the
// number it always did, which is what the existing numeric columns rely on.
function sheetSafe_(v) {
  if (typeof v !== 'string' || !v) return v;
  const t = v.replace(/^\s+/, '');
  const c = t.charAt(0);
  if (c === '=') return "'" + v;
  if ((c === '+' || c === '-' || c === '@') && !/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t.replace(/\s+$/, ''))) return "'" + v;
  return v;
}
/** One ROW (an array of cells) for appendRow / a single setValues row. */
function sheetSafeRow_(row) {
  return Array.isArray(row) ? row.map(sheetSafe_) : row;
}
/** A 2-D block for Range.setValues. */
function sheetSafeRows_(rows) {
  return Array.isArray(rows) ? rows.map(sheetSafeRow_) : rows;
}
// PLAIN-TEXT cells are the one exception, and the reason is the apostrophe. A
// cell formatted '@' never evaluates a formula — that format IS the
// neutraliser — but it also takes its input LITERALLY, so the apostrophe
// sheetSafe_ adds would be stored and read back ("- call back" returning as
// "'- call back"). The scratchpad, the KB data-table import and the QA text
// columns write into '@' cells, so they write the raw value — and because a
// format that was lost, never applied, or not inherited by an appended row
// would silently turn that raw value back into a formula, the '@' is
// RE-ASSERTED on the exact target cells by the same statement that writes them
// (the SHEET-SAFE pin requires a setNumberFormat('@') before every use).
/** A value for a cell the CALLER has just formatted '@' (plain text). */
function sheetText_(v) { return v; }
/** A block whose columns in `textIdx` (0-based; null = every column) land in
 *  cells the caller has just formatted '@'; every other cell is sheetSafe_'d. */
function sheetTextRows_(rows, textIdx) {
  if (!Array.isArray(rows)) return rows;
  const all = textIdx == null;
  return rows.map(function (r) {
    return Array.isArray(r) ? r.map(function (v, i) {
      return (all || textIdx.indexOf(i) >= 0) ? v : sheetSafe_(v);
    }) : r;
  });
}
/** appendRow for rows with plain-text columns: formats those cells '@' on the
 *  NEW rows, then writes them — raw where '@', sheet-safe everywhere else. The
 *  caller MUST hold the ScriptLock: `getLastRow() + 1` is only the next free
 *  row while no other writer can append. Grows the grid first, because
 *  getRange past the last grid row THROWS where appendRow would have extended
 *  it. Returns the first row written. */
function appendRowsTextSafe_(sheet, rows, textIdx) {
  if (!rows || !rows.length) return 0;
  const width = rows[0].length;
  const r = sheet.getLastRow() + 1;
  const need = r + rows.length - 1;
  if (need > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows());
  (textIdx || []).forEach(function (i) { sheet.getRange(r, i + 1, rows.length, 1).setNumberFormat('@'); });
  sheet.getRange(r, 1, rows.length, width).setValues(sheetTextRows_(rows, textIdx || []));
  return r;
}
/** PURE (Node-pinned) — THE first row worth reading of an append-only tab whose
 *  rows carry an epoch-ms NUMBER stamp: the row after the LAST one stamped
 *  before `cutoffMs`. `msCells` is that column's getValues(), from row 2. A row
 *  with no stamp never moves the start, so it is read rather than skipped; with
 *  nothing before the cutoff the whole tab is read. FO-26-91: the Spanish tabs
 *  (SP-3) and the scheduled calls (CN-1) each carried this same function. */
function stampSpanStartRow_(msCells, cutoffMs) {
  let lastOld = -1;
  for (let i = 0; i < (msCells || []).length; i++) {
    const ms = Number(msCells[i] && msCells[i][0]);
    if (ms > 0 && ms < cutoffMs) lastOld = i;
  }
  return 2 + lastOld + 1;   // data starts at row 2
}
/** A multi-row appendRow: ONE positional write of sheet-safe rows at the next
 *  free row. The caller MUST hold the ScriptLock (the appendRowsTextSafe_
 *  contract). Grows the grid first — the cycle-22 C1 class: getRange past the
 *  last grid row THROWS where appendRow would have extended it, so a tab that
 *  outgrows its 1000-row default fails every run from then on. Returns the
 *  first row written. */
function appendRowsSafe_(sheet, rows) {
  if (!rows || !rows.length) return 0;
  const r = sheet.getLastRow() + 1;
  const need = r + rows.length - 1;
  if (need > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows());
  sheet.getRange(r, 1, rows.length, rows[0].length).setValues(sheetSafeRows_(rows));
  return r;
}
/** Cycle 26 F40 — REPLACE a tab's data rows (row 2 down) with `rows`, in ONE
 *  write. The block written covers the new rows AND whatever the tab held
 *  before — the old rows past the new ones, and any columns past `width`, are
 *  written blank in the same call — so the tab goes from the old table to the
 *  new one in a single step, or (when the write throws) stays the old one.
 *  The writers this replaces cleared the tab first and wrote after: a write
 *  that failed left the handbook's images, quizzes or forms EMPTY, with no
 *  copy to put back. `textIdx` are the plain-text columns ('@' formatted on
 *  the new rows before the write, their cells written raw — g144); every other
 *  cell is sheet-safe. The grid is grown first (g145). The caller holds the
 *  ScriptLock and writes the header row itself — unless it passes `header`
 *  (Cycle 28 F7), which is then written in the SAME call, as row 1: a table
 *  whose header is part of what is imported changes header and rows together.
 *  `textIdx` null (Cycle 28 F7) means every column is plain text, formatted in
 *  one call. Returns the rows written. */
function sheetReplaceBody_(sheet, width, rows, textIdx, header) {
  const n = rows ? rows.length : 0;
  const head = Array.isArray(header) ? 1 : 0;
  const before = Math.max(0, sheet.getLastRow() - 1);
  const span = Math.max(n, before);
  if (!span && !head) return 0;
  const wide = Math.max(sheet.getLastColumn(), width);
  if (span + 1 > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), span + 1 - sheet.getMaxRows());
  if (wide > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), wide - sheet.getMaxColumns());
  const all = textIdx === null;
  const idx = all ? null : (textIdx || []);
  const top = 2 - head;
  if (all) { if (n + head) sheet.getRange(top, 1, n + head, width).setNumberFormat('@'); }
  else if (n) idx.forEach(function (i) { sheet.getRange(2, i + 1, n, 1).setNumberFormat('@'); });
  const block = [];
  if (head) { const h = header.slice(0, wide); while (h.length < wide) h.push(''); block.push(h); }
  for (let r = 0; r < span; r++) {
    const row = r < n ? rows[r].slice(0, wide) : [];
    while (row.length < wide) row.push('');
    block.push(row);
  }
  sheet.getRange(top, 1, span + head, wide).setValues(sheetTextRows_(block, idx));
  return n;
}
/** Column LETTER for a 0-based index (A..Z — every '@' column in this app is
 *  inside the first 26). One source for the '@' columns: the index list. */
function sheetColLetter_(i) { return String.fromCharCode(65 + i); }
function getOrCreateAuditSheet_() {
  const ss = getAdpSS_();
  let sheet = ss.getSheetByName(CONFIG.AUDIT_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.AUDIT_TAB);
    sheet.appendRow(sheetSafeRow_([
      `Timestamp (${tzAbbr_(CONFIG.TIMEZONE)})`,
      'EmployeeId','EmployeeName','UserEmail',
      'Action','PunchDate','PunchTime','IsAdjustment','DaysBack','Notes',
    ]));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/**
 * Append a row to the audit log. The first argument is the TARGET employee
 * (the one whose record was changed). If actorEmail is provided and differs
 * from targetEmp.email, the UserEmail column reflects the actor (e.g. a
 * manager editing on behalf of an employee).
 */
function writeAuditLog_(targetEmp, action, punchDate, punchTime, isAdjustment, daysBack, notes, actorEmail) {
  try {
    const now = new Date();
    const ts  = fmtDate_(now) + ' ' + fmtTime_(now);
    getOrCreateAuditSheet_().appendRow(sheetSafeRow_([
      ts, targetEmp.id, targetEmp.name, actorEmail || targetEmp.email, action,
      punchDate, punchTime || '',
      isAdjustment ? 'TRUE' : 'FALSE', daysBack || 0, notes || '',
    ]));
    // A1 (cycle 22) — an automation job's row also stamps the run ledger, so
    // its liveness never depends on the row staying inside the tail scan.
    if (AUTOMATION_AUDIT_ACTIONS.indexOf(action) >= 0) stampAutomationRun_(action, ts, notes);
    return true;   // C4 (cycle 10) — witness-class callers need the outcome
  } catch (e) { console.warn('writeAuditLog_ failed: ' + e.message); return false; }
}
// C4 (cycle 10) — the WITNESS-class audit writes. Three audit rows are
// documented as tamper-evidence witnesses (FormSubmissionReceived per
// INV-113; EmpDocSigned / EmpDocCompleted per INV-122/135): the docs said
// "the audit row IS the witness", but writeAuditLog_ swallows failures, so a
// transient ADP-spreadsheet outage could silently drop a witness while the
// attested mutation (on a DIFFERENT store) succeeded — and nothing counted
// the gap. This wrapper retries once, then stamps the WITNESS_AUDIT_FAILS
// Script Property (best-effort — the PersonalSheetSyncFail posture: the
// witness store itself just failed, so a same-store signal can't work);
// computeAutomationHealth_ surfaces it and the failure digest pushes a
// RECENT failure (48h window, so an old blip doesn't nag forever).
function writeWitnessAuditLog_(targetEmp, action, punchDate, punchTime, isAdjustment, daysBack, notes, actorEmail) {
  if (writeAuditLog_(targetEmp, action, punchDate, punchTime, isAdjustment, daysBack, notes, actorEmail)) return true;
  if (writeAuditLog_(targetEmp, action, punchDate, punchTime, isAdjustment, daysBack, notes, actorEmail)) return true;
  try {
    const props = PropertiesService.getScriptProperties();
    let rec = {};
    try { rec = JSON.parse(props.getProperty('WITNESS_AUDIT_FAILS') || '{}') || {}; } catch (_) { rec = {}; }
    rec.count = (Number(rec.count) || 0) + 1;
    rec.lastAt = Date.now();
    rec.lastAction = String(action || '');
    propSetBounded_('WITNESS_AUDIT_FAILS', JSON.stringify(rec), { mode: 'degrade', shrink: propShrinkStripFields_(['lastAction']) });
  } catch (e) { console.error('WITNESS_AUDIT_FAILS stamp failed: ' + e.message); }
  console.error('WITNESS audit row lost after retry: ' + action);
  return false;
}
/** PURE — DR-3 (cycle 23): the median of whole minutes, as a whole number;
 *  NULL for an empty set. Four readers took the upper-middle element, which
 *  for an even count is not a median (two samples of 10 and 90 read 90).
 *  Callers pass a SORTED array (each already sorts it for other reads). */
function medianWhole_(sorted) {
  const a = sorted || [];
  if (!a.length) return null;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : Math.round((a[mid - 1] + a[mid]) / 2);
}
function daysBetween_(earlierIso, laterIso) {
  return Math.round((new Date(laterIso+'T00:00:00Z') - new Date(earlierIso+'T00:00:00Z')) / 86400000);
}
/** Advance a yyyy-MM-dd string by n days (UTC math → no tz drift). */
function addDaysIso_(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}
function normalizeType_(rawComment) { return String(rawComment).replace(/^ADJ-/, ''); }
/** The time a person is told in an email the app writes on a thread — "marked
 *  resolved … on Dec 8, 2026 1:02 PM CST". In the MANAGERS' timezone, the one
 *  the team and the departments read the day in; CONFIG.TIMEZONE is the
 *  storage frame, and stamped the replies in IST (operator 2026-12-08). The
 *  zone's own abbreviation follows, so a summer stamp reads CDT. */
function mailStampNow_(d) {
  return Utilities.formatDate(d || new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'MMM d, yyyy h:mm a z');
}
function fmtDate_(d)    { return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd'); }
function fmtTime_(d)    { return Utilities.formatDate(d, CONFIG.TIMEZONE, 'HH:mm:ss'); }
function normalizeDate_(val) {
  if (val instanceof Date) {
    const ssTz = adpSheetTz_();
    return Utilities.formatDate(val, ssTz, 'yyyy-MM-dd');
  }
  return String(val).trim().substring(0, 10);
}
/** Sheets auto-coerces "HH:mm:ss" strings to Date objects when written via appendRow.
 *  On read, getValues returns that Date — String(date) produces "Sat Dec 30 1899 ..." which
 *  breaks all downstream display logic. This helper reads the time back safely regardless of
 *  whether the cell stored a string or an auto-coerced Date. */
function normalizeTime_(val) {
  if (val instanceof Date) {
    const ssTz = adpSheetTz_();
    return Utilities.formatDate(val, ssTz, 'HH:mm:ss');
  }
  return String(val).trim();
}
/** AuditLog timestamp cells are written as "yyyy-MM-dd HH:mm:ss" strings
 *  (CONFIG.TIMEZONE wall time) but Sheets coerces them to datetime values on
 *  write. String(date) yields "Tue Jun 10 2026 ..." — which silently fails
 *  every substring(0,10) date filter and convertAuditTs_ parse downstream.
 *  Formatting the coerced Date back in the SAME tz the sheet used to parse it
 *  (the audit/ADP sheet's own tz) recovers the as-written digits. Plain-text
 *  cells pass through untouched. Same family as normalizeDate_/normalizeTime_. */
function normalizeAuditTs_(val) {
  if (val instanceof Date) {
    const ssTz = adpSheetTz_();
    return Utilities.formatDate(val, ssTz, 'yyyy-MM-dd HH:mm:ss');
  }
  return String(val == null ? '' : val).trim();
}
/** Typed AuditLog row reader — the SINGLE coercion-recovery point for the shared
 *  AuditLog (Batch 3, cycle-8). Sheets coerces the Timestamp, PunchDate
 *  (yyyy-MM-dd), PunchTime (HH:mm:ss), and IsAdjustment (TRUE/FALSE) cells to
 *  Date/boolean values on read — a raw `String(row[i])` renders "Wed Jul 15 2026
 *  …" / "Sat Dec 30 1899 …" / the-always-false `=== 'TRUE'` (the M-3/M-4/F1
 *  class). This recovers ALL of them ONCE via the established normalize helpers,
 *  so no caller re-derives a raw read. Returns canonical fields keyed by role;
 *  callers add their own display/derived fields (timestampMgr via convertAuditTs_,
 *  the `dateLocal` alias, noteId parsed from `notes`). PHI-free by the AuditLog's
 *  own contract (INV-32) — this only re-shapes what the row already holds. */
function auditRowObj_(row) {
  row = row || [];
  return {
    ts:           normalizeAuditTs_(row[AUDIT.TS]),
    empId:        String(row[AUDIT.EMP_ID] == null ? '' : row[AUDIT.EMP_ID]),
    empName:      String(row[AUDIT.EMP_NAME] == null ? '' : row[AUDIT.EMP_NAME]),
    actor:        String(row[AUDIT.ACTOR] == null ? '' : row[AUDIT.ACTOR]),
    action:       String(row[AUDIT.ACTION] == null ? '' : row[AUDIT.ACTION]),
    punchDate:    normalizeDate_(row[AUDIT.PUNCH_DATE]),
    punchTime:    normalizeTime_(row[AUDIT.PUNCH_TIME]),
    isAdjustment: String(row[AUDIT.IS_ADJUSTMENT] == null ? '' : row[AUDIT.IS_ADJUSTMENT]).toUpperCase() === 'TRUE',
    daysBack:     parseInt(row[AUDIT.DAYS_BACK], 10) || 0,
    notes:        String(row[AUDIT.NOTES] == null ? '' : row[AUDIT.NOTES]),
  };
}
/** Difference in seconds between two "HH:mm:ss" or "HH:mm" strings (later - earlier).
 *  Returns negative if earlier > later (treat as "different day", skip the check). */
function timeDiffSeconds_(earlier, later) {
  const toSec = (t) => {
    const p = String(t).split(':');
    if (p.length < 2) return NaN;
    return (parseInt(p[0],10)||0) * 3600 + (parseInt(p[1],10)||0) * 60 + (parseInt(p[2],10)||0);
  };
  const a = toSec(earlier), b = toSec(later);
  if (isNaN(a) || isNaN(b)) return -1;
  return b - a;
}
function isoFromUtc_(d) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
}
function toDisplayTime_(t) {
  const p = String(t).split(':'), h = parseInt(p[0],10);
  return `${h%12||12}:${p[1]} ${h>=12?'PM':'AM'}`;
}

// ════════════════════════════════════════════════════════════════════════════
//  METRICS MODULE — CDR Integration
//  ────────────────────────────────────────────────────────────────────────
//  Reads the CDR Report spreadsheet's DQE Historical Data sheet to surface
//  call-volume metrics for the CSR team inside team-tools. Option A (direct
//  spreadsheet read); designed for a future swap to Neon Postgres (Option C).
// ════════════════════════════════════════════════════════════════════════════
/** Previous WORKDAY before an ISO date — the server twin of the client's
 *  mPrevWorkdayIso_ (operator 2026-08-17: CDR data is never populated
 *  same-day, so "calls without a note" is a previous-workday question).
 *  Steps back over weekends AND company holidays (H1: the morning after a
 *  holiday, "yesterday" is an empty CDR day). `holidays` is an {iso:true}
 *  map; omitted, the company calendar is consulted (typeof-guarded so the
 *  one-arg form stays PURE for the Node pin). Bounded at 14 steps like the
 *  dashboard's prevBusinessDayIso_. A bad input yields ''. */
function prevWorkdayIso_(iso, holidays) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
  var d = new Date(iso + 'T12:00:00Z');
  if (isNaN(d.getTime())) return '';
  var hol = holidays;
  if (!hol) {
    try { hol = (typeof companyHolidayMap_ === 'function') ? companyHolidayMap_(String(Number(iso.slice(0, 4)) - 1) + '-01-01', iso) : {}; }
    catch (e) { hol = {}; }
  }
  var fmt = function (x) { return x.getUTCFullYear() + '-' + String(x.getUTCMonth() + 1).padStart(2, '0') + '-' + String(x.getUTCDate()).padStart(2, '0'); };
  for (var steps = 0; steps < 14; steps++) {
    d.setUTCDate(d.getUTCDate() - 1);
    var dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && !(hol && hol[fmt(d)])) return fmt(d);
  }
  return fmt(d);
}
// ── 26post R1 (operator 2026-12-01): routine mail goes out on workdays ───────
// The scheduled digests and reminders used to fire every day the trigger did,
// so a Saturday or a company holiday brought the same mail as a Tuesday. One
// rule decides, for every scheduled job that sends ROUTINE mail: Monday to
// Friday, and not a day the Company Holidays calendar lists. The admin failure
// alert (sendAutomationHealthDigest) is not routine and still sends.
// A job that skips a day must not LOSE that day: `since` is the last day mail
// went out, so a job whose window was "yesterday" reaches back to it, and
// `daysBack` is how many mornings that is. A skipped run still stamps its
// heartbeat — the trigger is alive; it chose not to send.
/** PURE (Node-pinned) — the plan for a routine-mail run on `todayIso`, given
 *  the company holidays as an {iso: true} map: { today, send, why, since,
 *  daysBack }. `why` is 'weekend' or 'company holiday' when it does not send;
 *  `since` is the previous workday; `daysBack` the calendar days from it to
 *  today (1 on an ordinary Tuesday, 3 on a Monday). A date that is not a date
 *  SENDS — a calendar slip must never silence the mail. */
function mailRunPlan_(todayIso, holidays) {
  const iso = String(todayIso || '');
  const hol = holidays || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || isNaN(new Date(iso + 'T12:00:00Z').getTime())) {
    return { today: iso, send: true, why: '', since: '', daysBack: 1 };
  }
  const d = new Date(iso + 'T12:00:00Z');
  const dow = d.getUTCDay();
  const weekend = dow === 0 || dow === 6;
  const holiday = !!hol[iso];
  const since = prevWorkdayIso_(iso, hol);
  const daysBack = Math.max(1, Math.round((d.getTime() - new Date(since + 'T12:00:00Z').getTime()) / 86400000));
  return { today: iso, send: !weekend && !holiday, why: weekend ? 'weekend' : (holiday ? 'company holiday' : ''), since: since, daysBack: daysBack };
}
/** PURE (Node-pinned) — how many days a FRIDAY weekly digest looks back: seven,
 *  and seven more for each Friday before it that was not a workday (its digest
 *  was not sent), up to four weeks. */
function mailWeeklyLookbackDays_(todayIso, holidays) {
  let days = 7;
  const at = function (n) { const x = new Date(String(todayIso) + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - n); return x.toISOString().slice(0, 10); };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(todayIso || ''))) return days;
  while (days < 28 && !mailRunPlan_(at(days), holidays).send) days += 7;
  return days;
}
/** Today's routine-mail plan in `tz` (the managers' timezone unless a rep's is
 *  given). Never throws: a holiday calendar that cannot be read is weekends
 *  only, which errs toward SENDING — since Cycle 28 F31 through
 *  mailHolidayMap_; before it, companyHolidayMap_ served the FEDERAL list for
 *  an unreadable tab and this comment's promise was not kept. */
function mailRunToday_(tz, now) {
  const zone = tz || CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE;
  const iso = Utilities.formatDate(now || new Date(), zone, 'yyyy-MM-dd');
  return mailRunPlan_(iso, mailHolidayMap_(String(Number(iso.slice(0, 4)) - 1) + '-01-01', iso));
}
/** The line a job logs when it does not send, and its outcome: `idle` — a run
 *  that proves nothing neither clears a stamped failure nor stamps one. */
function mailSkippedOutcome_(job, day) {
  Logger.log(job + ': not sent today (' + day.today + ') — ' + day.why + '. Routine mail goes out on workdays.');
  return { skipped: day.why, outcome: automationOutcome_('idle') };
}
// ── "What's new" panel (#4, INV-152) ─────────────────────────────────────────
// A dismissible in-app changelog: Script Property WHATSNEW_KB_ID points at a
// PUBLISHED KB *article* (the operator maintains it in Reference like any other
// article — same kbMd_ authoring + escape boundary); the shell auto-opens it
// once per content change via a localStorage seen-stamp (umsWhatsNew, the
// umsTour pattern). Rep-callable, read-only; every quiet-failure path (unset
// property, missing/draft/embed item, any throw) returns { none: true } so the
// feature is dormant until configured and can never break boot.
function getWhatsNew() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { none: true };
    let art = null;
    const id = String(PropertiesService.getScriptProperties().getProperty('WHATSNEW_KB_ID') || '').trim();
    const sheet = id ? getOrCreateKbSheet_() : null;
    const last = sheet ? sheet.getLastRow() : 0;
    if (id && last >= 2) {
      const ssTz = getKbSS_().getSpreadsheetTimeZone();
      // F(cycle-8): id-COLUMN scan + one full-row fetch (the findCallNoteRow_
      // pattern). This fires on every Dashboard load for every rep, and the old
      // full-tab read pulled all 13 columns INCLUDING every article's BodyMd —
      // read volume that grew with total KB body size × page loads.
      const ids = sheet.getRange(2, KB.ID + 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) !== id) continue;
        const row = sheet.getRange(i + 2, 1, 1, KB_HEADERS.length).getValues()[0];
        // F43 (cycle 26, g164): the row is fetched by INDEX after an unlocked
        // id scan — an article deleted between the two reads puts ANOTHER
        // article under that index, and its title and body would open for
        // every rep as "What's new". The fetched row must still carry the id.
        if (String(row[KB.ID]) !== id) break;
        // A DRAFT stays invisible to EVERYONE here (INV-140/147 — this is a
        // broadcast surface; an admin previews drafts in Reference, not here),
        // and only native articles render (an embed has no body for kbMd_).
        if (kbRowStatus_(row[KB.STATUS]) === KB_STATUS_DRAFT) break;
        if (String(row[KB.TYPE] || 'article') !== 'article') break;
        art = {
          id: id,
          title: String(row[KB.TITLE] || 'What\'s new'),
          bodyMd: String(row[KB.BODY_MD] || ''),
          // The edit-time stamp drives the client seen-flag — editing the
          // article re-surfaces the panel for everyone (datetime-granular via
          // kbCellTs_, recovered in the KB sheet's own tz).
          stamp: kbCellTs_(row[KB.UPDATED_AT], ssTz),
        };
        break;
      }
    }
    // Batch M4 (operator 2026-09-29): the procedures manual's recent changes
    // ride the same panel — and the Reference landing reads them from here too,
    // so the two cannot disagree about what "recently changed" means. A manual
    // change joins the seen-stamp, so it lights the NEW accent like an edit.
    const man = kbManualRecentPayload_();
    const recent = man && man.items && man.items.length ? man : null;
    if (!art && !recent) return man && man.error ? { none: true, manualError: true } : { none: true };
    const out = art || { id: '', title: 'What\'s new', bodyMd: '', stamp: '' };
    if (recent) {
      out.manualRecent = recent.items;
      out.manualRecentTotal = recent.total;
      out.manualRecentDays = recent.days;
      out.manualVersion = recent.version;
      out.stamp = String(out.stamp || '') + '|manual:' + recent.items[0].date + ':' + recent.total;
    } else if (man && man.error) {
      out.manualError = true;
    }
    return out;
  } catch (err) { return { none: true }; }
}
/** PURE: is this error Apps Script's own missing-SCOPE refusal (the runtime
 *  declining locally) rather than a failure Drive itself returned? The ONE
 *  rule, shared by the folder helper and the Admin diagnostic so the two
 *  cannot disagree about what a scope error looks like. */
function driveScopeError_(msg) {
  const s = String(msg || '');
  if (/authorization is required to perform that action/i.test(s)) return true;
  return /do not have permission to call/i.test(s) && /googleapis\.com\/auth\/drive/i.test(s);
}
/** PURE (Node-pinned) — DRV-1 (cycle 23): is this the domain's refusal of the
 *  Drive SERVICE itself ("The feature you are attempting to use has been
 *  disabled by your domain administrator.")? It is NOT a missing scope — the
 *  token can carry /auth/drive while every DriveApp call throws this — and NOT
 *  a folder problem, so no advice about scopes or folder ids applies to it. */
function driveDisabledError_(msg) {
  return /disabled by (?:your|the) (?:domain )?administrator/i.test(String(msg || ''));
}
/** PURE (Node-pinned) — DRV-4 (cycle 23): does Drive say the item is GONE
 *  (deleted, or never shared with this account)? The one open failure a
 *  replacement folder can fix; a timeout, a quota or a disabled service is
 *  not, and replacing the folder on one strands every image already in it. */
function driveItemGoneError_(msg) {
  return /no item with the given id could be found/i.test(String(msg || ''));
}
/** Is the Drive scope the KB image export needs actually GRANTED to the
 *  identity this app runs as? SIDE-EFFECT FREE BY CONSTRUCTION: it
 *  introspects the OAuth token instead of attempting a write, so opening the
 *  Admin tab never creates a folder or a file — and it probes the stored
 *  folder id with getFolderById, NEVER getOrCreateKbImagesFolder_, which
 *  would provision one as a side effect of looking.
 *  granted:null means the PROBE failed and is reported as unknown, never as
 *  OK (INV-187). Only a fully-clean round is cached (INV-129), so the panel
 *  updates immediately while an operator is fixing the grant. */
function driveAccessStatus_() {
  const out = {
    scope: DRIVE_WRITE_SCOPE, granted: null, error: '', reauthHint: DRIVE_REAUTH_HINT,
    service: null, serviceError: '', disabledMsg: DRIVE_DISABLED_MSG,
    folderProp: KB_IMAGES_FOLDER_PROP, folderId: '', folderOk: null, folderError: '',
    qaFolderProp: QA_FOLDER_PROP, qaFolderId: '', qaFolderOk: null, qaFolderError: '',
  };
  const cache = CacheService.getScriptCache();
  try {
    const hit = cache.get(DRIVE_ACCESS_CACHE_KEY);
    if (hit) {
      const prev = JSON.parse(hit);
      if (prev && typeof prev.granted !== 'undefined') return prev;
    }
  } catch (e) { /* cache is best-effort */ }

  try {
    const resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo', {
      method: 'post',
      payload: { access_token: ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
    });
    if (resp.getResponseCode() !== 200) {
      out.error = 'token introspection returned HTTP ' + resp.getResponseCode();
    } else {
      const scopes = String((JSON.parse(resp.getContentText()) || {}).scope || '').split(/\s+/);
      out.granted = scopes.indexOf(DRIVE_WRITE_SCOPE) >= 0;
    }
  } catch (e) { out.error = String((e && e.message) || e); }

  // DRV-1 (cycle 23): EXERCISE the service, not just the grant. On this domain
  // the token carries /auth/drive (the scope is auto-detected from the code),
  // so `granted` read true while every DriveApp call threw "disabled by your
  // domain administrator" — and the line read green ("Drive access granted")
  // over a dead QA module and invisible article images. A read of the root
  // folder's id is side-effect free and fails exactly when the service does.
  if (out.granted !== false) {
    try { DriveApp.getRootFolder().getId(); out.service = 'ok'; }
    catch (e) {
      out.serviceError = String((e && e.message) || e);
      out.service = driveDisabledError_(out.serviceError) ? 'disabled' : 'error';
    }
  }
  // The folders are probed only while the service answers: with it disabled,
  // every folder "fails", and reporting that as the FOLDER's fault told the
  // operator to clear the property (g142) — which would strand every image
  // once the service came back.
  const probeFolder = function (prop) {
    const r = { id: '', ok: null, error: '' };
    try {
      r.id = String(PropertiesService.getScriptProperties().getProperty(prop) || '').trim();
      if (r.id && out.service !== 'disabled') {
        try { DriveApp.getFolderById(r.id).getName(); r.ok = true; }
        catch (e) { r.ok = false; r.error = String((e && e.message) || e); }
      }
    } catch (e) { r.error = String((e && e.message) || e); }
    return r;
  };
  const kbF = probeFolder(KB_IMAGES_FOLDER_PROP);
  out.folderId = kbF.id; out.folderOk = kbF.ok; out.folderError = kbF.error;
  const qaF = probeFolder(QA_FOLDER_PROP);   // DRV-1/QA-1: the QA recordings folder was probed by nothing
  out.qaFolderId = qaF.id; out.qaFolderOk = qaF.ok; out.qaFolderError = qaF.error;

  if (!out.error && out.granted === true && out.service === 'ok' && out.folderOk !== false && out.qaFolderOk !== false) {
    try { cache.put(DRIVE_ACCESS_CACHE_KEY, JSON.stringify(out), DRIVE_ACCESS_CACHE_SEC); } catch (e) {}
  }
  return out;
}
/** A store id that is absent or still the shipped CONFIG placeholder — i.e.
 *  the store is NOT configured on this deployment. Hoisted out of
 *  getStorageHealth (F2, 2026-09-09) so "is this store set up?" has ONE
 *  definition: getMyPendingTasks now asks the same question to tell a
 *  deliberately-unset feature apart from a read that failed. */
function storePlaceholder_(v) { return !v || /^YOUR_/.test(String(v)); }
/** Is a spreadsheet store CONFIGURED here? A Script Property, a non-placeholder
 *  CONFIG fallback, or an active test override all count. Answering this is the
 *  only way to distinguish "this deployment does not have the feature" from
 *  "the feature is set up and the read failed" — the cnCountNotesResult_
 *  unenrolled-vs-unavailable rule (INV-35), applied to a store. */
function storeConfigured_(prop, configFallback, testOverride) {
  if (testOverride) return true;
  try {
    if (PropertiesService.getScriptProperties().getProperty(prop)) return true;
  } catch (e) { return true; }   // can't tell → assume configured (a real read failure then reports itself)
  return !storePlaceholder_(configFallback);
}
