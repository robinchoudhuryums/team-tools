// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 00_config.js
//  CONFIG, the column enums and every top-level constant. Loads FIRST so a
//  constant is defined before any file that reads one at load time.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS  —  Code.gs
//   Web app entry point + Time Clock module server logic. Additional tool
//   modules register more server endpoints in this same project; client-
//   side, each tool is a view registered with the router in
//   script_core.html. Shared helpers (auth, audit, sheet access, tz/date
//   normalization) live alongside the tool-specific endpoints here.
// ════════════════════════════════════════════════════════════════════════════
const CONFIG = {
  ADP_SS_ID:    'YOUR_ADP_SPREADSHEET_ID',
  EMPLOYEE_TAB: 'Employees',
  ADP_TAB:      'Timesheet',
  TIMEOFF_TAB:  'TimeOffRequests',
  PUNCH_ADJUST_TAB: 'PunchAdjustRequests',  // #4a — employee adjustment requests pending manager approval
  AUDIT_TAB:    'AuditLog',
  FORM_TOKENS_TAB:      'FormTokens',
  FORM_SUBMISSIONS_TAB: 'FormSubmissions',

  // ── Interactive form tokens ──────────────────────────────────────
  FORM_TOKEN_EXPIRY_HOURS: 72, // tokens expire after 72 hours
  // Version stamp for the form_public.html Privacy Notice / consent text. The
  // server records this with every submission (it does NOT trust a client-sent
  // version) so a stored submission proves WHICH consent language the signer
  // saw. BUMP this whenever the consent copy in form_public.html changes.
  FORM_CONSENT_VERSION: 'forms-consent-2026-06',
  // PHI data-minimization: purge FormSubmissions + FormTokens rows older than
  // this many days (by SubmittedAt / CreatedAt). 0 = DISABLED (nothing is ever
  // deleted) — the safe default kept in committed code so a fresh deploy / fork
  // never auto-deletes PHI. THIS deployment runs a 90-day window via Script
  // Property FORM_DATA_RETENTION_DAYS=90 (overrides this fallback) — an operator
  // step, not a code default, because the purge is irreversible. Enforced by the
  // daily purgeExpiredFormData trigger (must be installed).
  FORM_DATA_RETENTION_DAYS: 0,
  // Cycle-18 F11 follow-on (2026-09-11): the two append-only DIAGNOSTICS tabs
  // on the ADP spreadsheet — ViewUsage (feature-usage telemetry) and
  // ClientErrors (the client error beacon) — were the only growing stores with
  // no retention tier; "trim manually" was an operator obligation nobody was
  // reminded of. Two INDEPENDENT windows in days; 0 = DISABLED (the safe
  // committed default). Script Properties VIEW_USAGE_RETENTION_DAYS /
  // CLIENT_ERR_RETENTION_DAYS override without a redeploy; the Admin → Config →
  // Retention panel edits them. Both tabs are PHI-free by construction
  // (INV-150 / the observability KDD), so the delete is irreversible but never
  // a PHI question. Enforced by the daily purgeOldDiagnostics trigger.
  VIEW_USAGE_RETENTION_DAYS: 0,
  CLIENT_ERR_RETENTION_DAYS: 0,

  // #7 (INV-153) — Timesheet cold-archive window: rows whose DATE is older than
  // this many days MOVE to a TimesheetArchive tab in the same ADP spreadsheet
  // (never deleted — payroll is keep-forever; this bounds the LIVE tab that
  // getManagerDashboard / exports / calendars read whole). 0 = DISABLED (the
  // safe committed default). Set Script Property TIMESHEET_ARCHIVE_DAYS to
  // enable (recommended 365+); values below TIMESHEET_ARCHIVE_MIN_DAYS clamp
  // UP so an operator typo can never rip current-period payroll rows out of
  // the live tab. Enforced by the daily archiveOldTimesheetRows trigger.
  TIMESHEET_ARCHIVE_DAYS: 0,

  // QA review-record retention (Phase-3 follow-on, 2026-08-28): QaComments +
  // QaScorecards rows older than this many days are irreversibly deleted by
  // the daily purgeOldQaReviews trigger. 0 = DISABLED (the safe committed
  // default — the window CHOICE is the operator's policy call; the QA store
  // is HR-adjacent and stays keep-forever until they set Script Property
  // QA_REVIEW_RETENTION_DAYS). The QaRecordings INDEX and the Drive audio
  // files are NEVER touched by this tier.
  QA_REVIEW_RETENTION_DAYS: 0,
  // 26post QA-R2 (operator 2026-12-01): how long a DROPPED-IN recording's audio
  // stays in the mailbox. A recording whose review is done keeps its audio this
  // many days from the day it was marked done; one nobody finished, this many
  // from the day it was added. The review itself — the row, the scorecard, the
  // comments — is never removed by this. 0 = keep for ever. Script Properties
  // QA_AUDIO_KEEP_REVIEWED_DAYS / QA_AUDIO_KEEP_UNREVIEWED_DAYS override.
  QA_AUDIO_KEEP_REVIEWED_DAYS: 30,
  QA_AUDIO_KEEP_UNREVIEWED_DAYS: 90,
  // 28post Batch D (operator 2026-12-30): how long the call recording on a
  // coaching item is kept — this many days after the rep acknowledges it
  // (praise: after it is logged). A voided item's goes COACH_AUDIO_VOID_DAYS
  // after the void, and one nobody has acknowledged is never removed. The item
  // itself is kept for ever. 0 = keep every recording. Script Property
  // COACH_AUDIO_KEEP_DAYS overrides.
  COACH_AUDIO_KEEP_DAYS: 90,

  TIMEZONE:         'Asia/Kolkata',
  MANAGER_TIMEZONE: 'America/Chicago',
  COVERAGE_MIN_STAFF: 6,   // #3 — Coverage planner: minimum ADEQUATE reps per
                           // manager-tz business hour (after the PTO overlay).
                           // At/above this but below COVERAGE_STAFF_GOOD =
                           // "acceptable" (amber); below this = "concerning" (red).
  COVERAGE_STAFF_GOOD: 7,  // at/above this many working reps = "good" (green).
  // Understaffed is only flagged within these manager-tz business hours
  // [start, end) on weekdays — outside this window / on weekends we're closed,
  // so off-hours and weekend cells are shown but never flagged.
  COVERAGE_BUSINESS_START_HOUR: 8,
  COVERAGE_BUSINESS_END_HOUR:   17,
  COVERAGE_WEEKDAYS_ONLY:       true,
  // Punctuality: a ClockIn within this many minutes of the scheduled shift
  // start counts as on-time (grace). Lunch-out within this of scheduled lunch
  // counts as on-time too.
  PUNCTUALITY_GRACE_MIN:        5,
  // PR 3 (M2): the punctuality report is per-rep PER-DAY, so its range is
  // capped server-side (the QTR preset is 90 days).
  PUNCT_MAX_RANGE_DAYS: 92,
  // Coaching (Training module): un-acknowledged coaching items older than this
  // many days are nudged to the issuing/team manager in the daily overdue
  // digest (the "now a meeting is warranted" reminder). 'praise' never nags.
  COACHING_UNACK_REMINDER_DAYS: 7,
  COACHING_RECAP_DAYS: 7,               // K8 — the weekly agent recap's lookback window (the cadence itself is the Friday trigger)
  COACHING_RECAP_OVERLAP_MIN: 10,       // cycle 26 F44 — how far before the previous recap's stamp the next one reaches (the run stamps when it ends)
  COACHING_ONE_ON_ONE_DAYS: 14,         // Batch F (operator 2026-11-02) — the default 1-on-1 cadence; each manager adjusts their own in the CoachingSettings tab (0 = no reminders)
  QA_AUDIT_TARGET_PER_PERIOD: 3,        // Q4 (design handoff PR 5) — sampled calls owed per employee per audit period (Script Property QA_AUDIT_TARGET_PER_PERIOD overrides, 1..50)
  // Spanish-inbox efficiency tracking (Gmail). All bilingual-assistance requests
  // are sent to this group address; "resolved" = first reply from a configured
  // bilingual group MEMBER (SPANISH_INBOX_MEMBERS, comma-separated emails, via
  // Script Property). The deploying account must be a member of the group so its
  // mailbox receives the threads to scan. Script Properties override these.
  SPANISH_INBOX_ADDRESS:        'spanishcalls@universalmedsupply.com',
  SPANISH_INBOX_MEMBERS:        '',
  // 8x8 A_Q_Spanish voicemail notifications (operator 2026-08-25): 8x8 emails
  // each MEMBER's individual inbox, never the group address — so the scanner
  // (which reads the DEPLOYER's mailbox) folds them in via a sender + subject
  // filter instead. Script Properties SPANISH_VM_SENDER /
  // SPANISH_VM_SUBJECT_FILTER override without a redeploy; blanking EITHER
  // property disables the voicemail fold entirely (fail-quiet, not fail-wide).
  SPANISH_VM_SENDER:            'no-reply@8x8.com',
  SPANISH_VM_SUBJECT_FILTER:    'via A_Q_Spanish',
  // SP4 (operator 2026-09-16) — a voicemail shorter than this many SECONDS is a
  // hang-up, not a request, and never becomes a task card. Read from the 8x8
  // body's `Duration: MM:SS`. Script Property SPANISH_VM_MIN_SECONDS overrides;
  // 0 disables the gate — the escape hatch if 8x8 restyles the body and the
  // operator wants the noise back while the parser is fixed. An UNPARSEABLE
  // duration always SHOWS (fail open): the body belongs to the vendor, and the
  // failure that costs a patient a callback is the silent one.
  SPANISH_VM_MIN_SECONDS:       5,

  MANAGER_EMAILS: ['YOUR_EMAIL@umsupply.com'],

  // CORE-05 (cycle 23): the org's sign-in domains — doGet's outsider check
  // reads them through isOrgEmail_. It tested @umsupply.com alone, while every
  // org address in this file is @universalmedsupply.com (the Workspace domain
  // docs/operator-state.md confirms), so the carve-out never matched it. Both
  // are listed: umsupply.com is the login form the roster and docs use.
  ORG_EMAIL_DOMAINS: ['universalmedsupply.com', 'umsupply.com'],

  ADJUST_WINDOW_DAYS:        30,
  OLD_ADJUST_ALERT_DAYS:     7,   // also: reason becomes required beyond this
  MGR_DELETE_WINDOW_DAYS:    7,   // how far back a manager can delete a punch
  MIN_PUNCH_INTERVAL_SECONDS: 30, // minimum seconds between live punches (prevents fat-finger)
  SELF_UNDO_WINDOW_SECONDS:  300, // 5 min — employees can undo their own live punches within this
  SHOW_TEAMMATE_STATUS:      true, // show teammate status card on Clock page

  ENABLE_PTO_TRACKING:       true,
  ANNUAL_LEAVE_MAX:          15,  // for PTO ring display only (e.g. "12/15")
  SICK_LEAVE_MAX:            10,
  // PTO accrual (operator 2026-08-19). The real entitlement rule is stated as
  // "N PTO hours per 80 hours WORKED" (PH team: 3.08). Column Q holds the N;
  // these two turn it into the DAYS the balance column stores. Changing
  // PTO_HOURS_PER_DAY re-scales every future credit — it is the operator's
  // definition of one PTO day (8, confirmed 2026-08-19), NOT a shift length.
  PTO_ACCRUAL_BASIS_HOURS:   80,
  PTO_HOURS_PER_DAY:         8,

  SHOW_TEAMMATE_TYPE:        true,
  MISSED_PUNCH_LOOKBACK_DAYS:7,

  // 26post R8 (operator 2026-12-03, FO-26-32): the missed clock-out alert runs
  // at this hour in the MANAGERS' timezone. It ran at 6am IST — the managers'
  // previous evening — so a clock-out missed on Friday was said on Monday
  // evening. Re-run installAutomationTriggers after changing it.
  AUTO_MISSED_ALERT_HOUR_MGR: 7,
  AUTO_EXPORT_HOUR_IST:       12,

  // ── Clock-view shift schedule ─────────────────────────────────────────
  // Drives the day-ribbon scheduled band + the "until end of shift"
  // countdown BEFORE a rep clocks in (once they clock in, both re-anchor to
  // their actual ClockIn + the scheduled length — see INV-71). DEFAULT is the
  // 8:00 AM–5:00 PM CST shift most agents work (C3). ALL-CST policy
  // (operator 2026-08-28): every agent, regardless of location, operates on
  // the CST work schedule, so every roster Timezone cell is America/Chicago
  // and schedule times are read in that one frame. BY_TIMEZONE stays as the
  // MECHANISM (a per-tz exception would be legitimate again if the policy
  // ever changed) but ships EMPTY — the old 'Asia/Manila': 8:30 entry was
  // written as a Manila-LOCAL shift, which under the policy is wrong twice
  // over (the PH team works 8:30–5 CST, ~9:30 PM–6 AM Manila). The PH 8:30
  // start now lives in roster column O ('8:30-17:00', read in the rep's tz =
  // CST under the policy); India's 8:00–5 is DEFAULT. Resolved by
  // getShiftSchedule_ and shipped to the client via getEmployeeState.
  SHIFT_SCHEDULE: {
    DEFAULT:     { start: '08:00', end: '17:00',
      // Scheduled breaks (item 1) — drive the Clock-view "next break" chip +
      // the X-min reminder toast. These are the SEED: the Admin → Config
      // "Break schedules" editor (Script Property SHIFT_BREAK_SCHEDULES, no
      // redeploy) overrides them when set — see getBreakSchedules_. A tz entry
      // without its own `breaks` inherits DEFAULT.breaks.
      breaks: [
        { label: 'Morning break',   start: '10:30', len: 15 },
        { label: 'Lunch',           start: '12:30', len: 60 },
        { label: 'Afternoon break', start: '15:00', len: 15 },
      ],
    },
    BY_TIMEZONE: {},   // empty under the ALL-CST policy — see the comment above
    BREAK_REMINDER_MINUTES: 10,         // lead time for the upcoming-break reminder toast
  },

  // ── Metrics module (CDR integration) ──────────────────────────────────
  // Reads the CDR Report spreadsheet (same one backing the Department
  // Dashboard in call-data-reporting) to surface call-volume metrics
  // inside team-tools. The deployer account must have view access to
  // the CDR Report spreadsheet.
  CDR_SS_ID:         'YOUR_CDR_SPREADSHEET_ID',
  CDR_CACHE_TTL:     300,  // 5 min — this app's OWN tier. (The dashboard's report cache is 6 h since its R24; nothing here tracks it, INV-85 keys carry the rate version.)
  // Break coverage planner (operator 2026-09-03, the Admin "Break schedules"
  // card). The demand layer reads the CDR Report's `Inbound Calls` export tab
  // (written by call-data-reporting's inboundCallsExport.js — Op State #49
  // there; one row per inbound call, Call Start stored RAW PST 'HH:MM:SS').
  CDR_INBOUND_TAB:   'Inbound Calls',
  // M1 (operator 2026-11-11): every OUTBOUND call, one row per call, the same
  // export family (call-data-reporting's outboundCallsExport.js; read here BY
  // HEADER — Call Date / Agent Name / Connected / Talk Sec).
  CDR_OUTBOUND_TAB:  'Outbound Calls',
  // Batch PD (cycle 26, operator 2026-11-18): the Department Dashboard's
  // Partial Days tab — a day an agent worked only part of. Columns A–C only
  // (Date | Agent | Credit); see CDR_PARTIAL_COLS.
  CDR_PARTIAL_DAYS_TAB: 'Partial Days',
  // PST(stored) → CST(anchor). A HAND-MIRROR of call-data-reporting's
  // INBOUND_HEATMAP_CST_SHIFT_HOURS (both zones observe DST together, so a
  // fixed 2h holds year-round). Change both or the two dashboards disagree.
  CDR_INBOUND_PST_TO_CST_HOURS: 2,
  // Company holidays (H1, 2026-09-17). The CDR Report workbook carries a
  // `Company Holidays` tab (call-data-reporting's setup() creates it; its
  // Operator State #27 is the grammar: one range per row, `2026-12-25` or
  // `2026-11-26..2026-11-27`, a comma list in one cell also parses, Active
  // FALSE parks a row). getCdrCompanyHolidayRanges_ (40_metrics.js) reads it
  // by HEADER NAME and getCompanyHolidays_ (10_core.js) layers it over the
  // computed US-federal list: the tab WINS the moment it holds one range
  // (never a union), the federal list is only the fail-open when the tab is
  // absent, empty or unreadable. The point is ONE calendar for both apps --
  // Metrics "previous workday" used to walk weekends only and landed on the
  // holiday the morning after every one.
  CDR_HOLIDAYS_TAB:  'Company Holidays',
  BREAK_COVERAGE_SLOT_MIN: 15,        // strip granularity — breaks land on quarter hours
  BREAK_COVERAGE_VOLUME_DAYS: 28,     // trailing window the demand layer averages over
  BREAK_COVERAGE_VOLUME_MAX_ROWS: 40000,  // tail-scan bound on the export tab (truncation REPORTED)
  BREAK_COVERAGE_VOLUME_CACHE_SEC: 3600,  // the average moves once a day; a live-edit strip must not re-scan per keystroke
  // Entry queues that count as THIS team's demand (the export covers the whole
  // phone system). Empty = every non-internal inbound call.
  BREAK_COVERAGE_VOLUME_QUEUES: ['A_Q_CSR', 'A_Q_Intake', 'Backup CSR', 'A_Q_Spanish'],
  CDR_CACHE_KEY:     'cdr_metrics_v6',   // v6 — 26post S3: each agent carries its Spanish share from the Queue Split column. v5 — cycle 22 M3: range ATT is answered-weighted. v4 — H2: pctAnswered = answered/(answered+missed) (INV-85: bump on shape change)
  // H2 (2026-09-17): the answer STANDARD is the Department Dashboard's, read
  // from the CDR Report workbook's `Dashboard Standards` tab (call-data-
  // reporting's setup() creates and republishes it: one row per dashboard
  // dept + a `*` global row -- Answer Target / Amber Band / Team Avg
  // Excludes). CDR_DASHBOARD_DEPT names THIS team's row (the dashboard's
  // roster header, not team-tools' own dept labels); Script Property
  // CDR_DASHBOARD_DEPT overrides it. No tab / no row / unreadable → NO
  // target, NO tone and NO badge, never a hand-carried number (the old
  // CDR_ALERT_THRESHOLD=85 was exactly that, and the CSR manager's dashboard
  // was tinting the same rate against 92 with a 2-pt band).
  CDR_STANDARDS_TAB: 'Dashboard Standards',
  CDR_DASHBOARD_DEPT: 'CSR',
  // KPI colours (28post Batch 1, operator 2026-12-22) — the four cut-offs behind
  // the five colours green · light green · amber · light red · red. Transfer %
  // is better LOWER: green at or under the first, then each next colour at or
  // under its own, red above the last. Coverage is better HIGHER: green at or
  // over the first, amber at or over the third, light red ABOVE the last and red
  // at it or under. These are the defaults: Script Property KPI_BANDS, edited in
  // the app (Manage → Admin → Config → KPI colours), overrides them, and a
  // metric saved with no cut-offs is shown with no colour (a colour is a
  // verdict). % Answered is not here — its standard is the published one above.
  KPI_BANDS: { transfer: [25, 29, 32, 35], coverage: [90, 75, 60, 50] },
  // Cycle-14 Phase 4 — queue → department grouping for the Metrics
  // "By department" view. OPERATOR-SUPPLIED (2026-07-31), not inferred: Phase 1
  // deliberately shipped no grouping because guessing it from queue names would
  // have been a guess about the business. Seeded here (the DEPARTMENT_EMAILS /
  // DR_SLA_TARGETS pattern) so it works on deploy with no operator action;
  // Script Property `CDR_QUEUE_GROUPS` overrides without a redeploy.
  //
  // Sub-queues are DISJOINT from their parent (operator-confirmed): a transfer
  // lands in exactly one column, so a group total is a plain SUM of its
  // members. If that ever changes, `groupQueueRows_` must stop summing — see
  // its comment.
  CDR_QUEUE_GROUPS: {
    'Sales':            ['A_Q_Sales', 'A_Q_PAP', 'A_Q_Sales_MWC'],
    'Customer Success': ['A_Q_CSR', 'A_Q_Intake', 'Backup CSR', 'A_Q_Spanish'],
    'Field Operations': ['A_Q_FieldOps', 'A_Q_FieldOps_Power'],
    'Power':            ['A_Q_PowerChairs', 'A_Q_PAK', 'A_Q_BackUp_Power'],
  },

  // ── Call Notes module ────────────────────────────────────────────────
  // The rolling-note panel; per-rep notes write to the rep's own Sheet
  // (EMP.CALL_NOTES_SHEET_ID, column L), email composer/preview gate is a
  // separate action from log-on-submit. See helper getCallNotesSheet_().
  CALL_NOTES: {
    NOTES_TAB:           'Notes',
    ARCHIVE_TAB:         'NotesArchive', // cold-archive tab in each per-rep Sheet (archiveOldCallNotes moves old rows here)
    DELETE_WINDOW_SECONDS: 300,          // 5 min — self-undo on a just-created note
    NOTE_RETENTION_DAYS: 0,              // rolling auto-delete of old notes; 0 = disabled (irreversible PHI delete; CN_NOTE_RETENTION_DAYS Script Property overrides)
    NOTE_ARCHIVE_DAYS: 0,               // SAFE tier — move notes older than this to a NotesArchive tab (data preserved, live tab bounded); 0 = disabled (CN_NOTE_ARCHIVE_DAYS Script Property overrides)
    ARCHIVE_RETENTION_DAYS: 0,          // 3rd tier — irreversibly delete NotesArchive rows older than this (cold-store purge); 0 = disabled (CN_ARCHIVE_RETENTION_DAYS Script Property overrides; keep ≥ NOTE_ARCHIVE_DAYS)
    CC_EMAIL:            'robin.choudhury@universalmedsupply.com',
    AUTO_COPY_FORMAT:
      'Callback Number: {callback}\n' +
      'Caller Name: {caller}\n' +
      'Relationship: {relationship}\n' +
      'Patient & TRX: {patientAndTrx}\n' +
      'Issue: {issue}\n' +
      'Transferred To: {transferredTo}\n' +
      'Resolution: {resolution}',
    STALE_FLAG_HOURS:    1,              // an `action` flag is "stale" if unresolved beyond this
    // Voice-to-text dictation on Issue / Resolution textareas. OFF by default
    // because browser speech recognition (Chrome/Edge) routes audio to the
    // vendor's speech-to-text service, which is not BAA-covered for PHI.
    // Turn on only after confirming the org's HIPAA stance.
    VOICE_INPUT_ENABLED: false,
    // ── External email (customer / provider) ──────────────────────────
    // Form catalog for PDF attachments fetched from a public GitHub repo.
    // Adding a new form: append an entry here + upload the PDF to /forms/.
    FORM_CATALOG: [
      { id: 'eaa',          name: 'Economic Assistance Application', fileName: 'EAA (Economic Assistance Application) Form.pdf', category: 'customer' },
      { id: 'pt-ot-rx',     name: 'PT/OT Prescription',              fileName: 'Sample PT OT Rx.pdf',                            category: 'provider' },
      { id: 'seating-eval', name: 'Seating Evaluation Form',         fileName: 'Seating_Evaluation_Form (blank sample).pdf',      category: 'provider' },
    ],
    FORM_BASE_URL: 'https://raw.githubusercontent.com/robinchoudhuryums/team-tools/main/forms/',
    // Manager-curated canned message bodies for the external (customer/provider)
    // email composer. Empty by default — populated via the Admin tab, which
    // writes Script Property CN_EMAIL_TEMPLATES (read first by
    // getEmailTemplates_, this serving as the fallback). Each entry:
    // { name, recipientType: 'customer'|'provider'|'any', body }. The body
    // supports a {name} token substituted with the recipient name at insert.
    EMAIL_TEMPLATES: [],
    // Manager-curated quick links the rep can drop into an external email —
    // survey / feedback / Google-review-request URLs hosted OUTSIDE this app
    // (Apps Script web apps can't be served anonymously on this domain — see
    // the admin-block gotcha). Empty by default; populated via the Admin tab,
    // which writes Script Property CN_EXTERNAL_LINKS (read first by
    // getExternalLinks_, this serving as the fallback). Each entry:
    // { label, url } where url is an http(s) link.
    EXTERNAL_LINKS: [],
    // Auto-tag rules (operator 2026-08-13): keyword → tag, matched
    // case-insensitively against the Issue + Resolution text CLIENT-side as
    // the rep types (never sent anywhere — the INV-119 posture; this is why
    // the AI version was deliberately not built). A matching rule ADDS its
    // tag as a normal removable chip; removing it dismisses that rule for
    // the rest of the form session. Admin-editable via the Admin tab
    // (Script Property CN_AUTO_TAG_RULES, read first by getAutoTagRules_ —
    // this seed serves fresh deploys). SEEDED FROM THE UPDATE-TYPE
    // VOCABULARY as a starting point — the operator should review the list
    // (their offer: "if a set list of eligible tags and keywords is needed,
    // let me know").
    AUTO_TAG_RULES: [
      { tag: 'close-order',   keywords: ['close order', 'closing order', 'cancel order', 'cancelled order', 'canceled order'] },
      { tag: 'shipping',      keywords: ['shipping', 'shipped', 'tracking number', 'delivery date'] },
      { tag: 'resupply',      keywords: ['resupply', 're-supply', 'supplies order'] },
      { tag: 'oop',           keywords: ['out of pocket', 'oop order'] },
      { tag: 'billing',       keywords: ['billing', 'invoice', 'charged', 'refund'] },
      { tag: 'insurance',     keywords: ['insurance', 'medicare', 'medicaid', 'payer'] },
      { tag: 'transfer',      keywords: ['transferred to', 'transferred the call', 'warm transfer'] },
      { tag: 'callback',      keywords: ['call back', 'callback requested', 'will call back'] },
    ],
    EOD_WARNING_HOUR:    17,             // 5pm; trigger walks roster, sends per-rep tz match
    // DEAD — retained deliberately, read NOWHERE. The EOD gate is local-hour
    // EQUALITY against EOD_WARNING_HOUR (an hourly trigger), not a ± window.
    EOD_WARNING_WINDOW_MINUTES: 30,
    DR_SLA_DEFAULT_DAYS: 2,              // DeptRequests — default resolution SLA in WORKING DAYS (M6, cycle 22: elapsed time is business time since 2026-08-31, so an hours figure silently meant ~2.5x longer); per-dept overrides via DR_SLA_TARGETS
    DEPARTMENT_EMAILS: {
      'Sales':            'sales@universalmedsupply.com',
      'Eligibility MM&R': 'eligibility@universalmedsupply.com',
      'Manual Mobility':  'patientintake@universalmedsupply.com',
      'Resupply':         'resupply@universalmedsupply.com',
      'Power':            'power@universalmedsupply.com',
      'Field Ops':        'routing@universalmedsupply.com',
      'Service':          'service@universalmedsupply.com',
      'Billing':          'billing@universalmedsupply.com',
      'Denials':          'denials@universalmedsupply.com',
      'CSR':              'robin.choudhury@universalmedsupply.com',
      'Spanish':           'spanishcalls@universalmedsupply.com',
    },
    // Dept-specific update-type suggestions for the email composer datalist.
    UPDATE_SUGGESTIONS_BY_DEPT: {
      'Sales':            ['Appointment Re-scheduled', 'Insurance Details', 'Duplicate'],
      'Service':          ['Pictures/Video', 'Additional Issue', 'Pending Validation'],
      'Eligibility MM&R': ['Close Order', 'OOP Accepted', 'UPG Fee Accepted', 'New Insurance Details', 'Duplicate'],
      'Manual Mobility':  ['Insurance Change', 'Pending Auth'],
      'Power':            ['New Appt Needed', 'New Appt Details', 'Insurance Change', 'Appeal Status', 'PAR Response', 'PT Eval', 'PV-PPD'],
      'Resupply':         ['Repeat Resupply', 'Wrong Item Received', 'Vent Inquiry'],
      'Field Ops':        ['Verified Shipping', 'Re-schedule', 'Delivery Details'],
      'Billing':          ['Receipt Request', 'Refund'],
      'Denials':          ['Appeal Needed', 'Redetermination'],
      'CSR':              ['General Inquiry', 'Status Check'],
      'Spanish':          ['Translator Needed'],
    },
    // Close Order reasons (operator 2026-09-27): a Close Order email REQUIRES
    // a reason — one of these, or "Other" with the reason typed. Shipped to the
    // composer by getCallNotesDepartments; the server refuses a Close Order
    // with no reason on preview AND send (cnCloseReasonError_). The win-back
    // nudge keys on 'Changing suppliers' — keep that wording if you edit it.
    CLOSE_ORDER_REASONS: [
      'Changing suppliers', 'Dissatisfied with services', 'Due to cost',
      'Patient deceased', 'Insurance change', 'No longer needed', 'Patient request',
    ],
    // Batch B (operator 2026-11-02): the TAG a department email adds to its note
    // when it is sent (cnEmailToolTag_). Close Order is tagged PER REASON — the
    // operator asked for that — through this map, because a tag is 2–24
    // characters (sanitizeTagsArray_) and "close-dissatisfied-with-services"
    // would not fit; a typed ("Other") or legacy reason is `close-other`. Every
    // reason above needs an entry (a pin checks); keep the tags ≤ 24 characters.
    CLOSE_REASON_TAGS: {
      'Changing suppliers': 'close-change-supplier', 'Dissatisfied with services': 'close-dissatisfied',
      'Due to cost': 'close-cost', 'Patient deceased': 'close-deceased', 'Insurance change': 'close-insurance',
      'No longer needed': 'close-not-needed', 'Patient request': 'close-pt-request', 'Other': 'close-other',
    },
    // The other email tools, by updateInfoToSubformKey_'s key.
    EMAIL_TOOL_TAGS: { shipping: 'ver-ship', resupply: 'resupply', oop: 'oop-order' },
    // Always offered alongside dept-specific suggestions
    UPDATE_SUGGESTIONS_DEFAULT: [
      'Verified Shipping', 'Repeat Resupply', 'Close Order', 'OOP Order', 'Supervisor/Complaint',
    ],
    // Hardcoded state tax rates (intentionally conservative); used for OOP tax calc.
    STATE_TAX_RATES: {
      'Alabama': 0.03, 'Alaska': 0, 'Arizona': 0.045, 'Arkansas': 0.055,
      'California': 0.06, 'Colorado': 0.02, 'Connecticut': 0.05, 'Delaware': 0,
      'District of Columbia': 0.05, 'Florida': 0.05, 'Georgia': 0.03, 'Hawaii': 0.03,
      'Idaho': 0.05, 'Illinois': 0.05, 'Indiana': 0.06, 'Iowa': 0.05,
      'Kansas': 0.055, 'Kentucky': 0.05, 'Louisiana': 0.035, 'Maine': 0.045,
      'Maryland': 0.05, 'Massachusetts': 0.05, 'Michigan': 0.05, 'Minnesota': 0.055,
      'Mississippi': 0.06, 'Missouri': 0.03, 'Montana': 0, 'Nebraska': 0.045,
      'Nevada': 0.055, 'New Hampshire': 0, 'New Jersey': 0.055, 'New Mexico': 0.04,
      'New York': 0.03, 'North Carolina': 0.035, 'North Dakota': 0.04, 'Ohio': 0.045,
      'Oklahoma': 0.045, 'Oregon': 0, 'Pennsylvania': 0.045, 'Rhode Island': 0.05,
      'South Carolina': 0.04, 'South Dakota': 0.04, 'Tennessee': 0.05, 'Texas': 0.0625,
      'Utah': 0.045, 'Vermont': 0.04, 'Virginia': 0.04, 'Washington': 0.055,
      'West Virginia': 0.04, 'Wisconsin': 0.04, 'Wyoming': 0.03,
    },
    STATE_ABBR_TO_NAME: {
      'AL':'Alabama','AK':'Alaska','AZ':'Arizona','AR':'Arkansas','CA':'California',
      'CO':'Colorado','CT':'Connecticut','DE':'Delaware','DC':'District of Columbia','FL':'Florida',
      'GA':'Georgia','HI':'Hawaii','ID':'Idaho','IL':'Illinois','IN':'Indiana',
      'IA':'Iowa','KS':'Kansas','KY':'Kentucky','LA':'Louisiana','ME':'Maine',
      'MD':'Maryland','MA':'Massachusetts','MI':'Michigan','MN':'Minnesota','MS':'Mississippi',
      'MO':'Missouri','MT':'Montana','NE':'Nebraska','NV':'Nevada','NH':'New Hampshire',
      'NJ':'New Jersey','NM':'New Mexico','NY':'New York','NC':'North Carolina','ND':'North Dakota',
      'OH':'Ohio','OK':'Oklahoma','OR':'Oregon','PA':'Pennsylvania','RI':'Rhode Island',
      'SC':'South Carolina','SD':'South Dakota','TN':'Tennessee','TX':'Texas','UT':'Utah',
      'VT':'Vermont','VA':'Virginia','WA':'Washington','WV':'West Virginia','WI':'Wisconsin',
      'WY':'Wyoming',
    },
  },

  // ── Intake module (PPD + PMD/PAP account creation) ───────────────────
  // Ported from the bound "form-generator" Apps Script. Patient intake forms
  // that render a branded email + persist a PHI backup row. The Offerings
  // catalog (PMD product data the PPD recommendation engine reads) and the
  // per-form submission tabs all live in ONE spreadsheet — set Script Property
  // INTAKE_SS_ID to it (this CONFIG value is the inert fallback). Recipient
  // addresses are Script-Property-backed (INTAKE_SALES_EMAIL / INTAKE_SLEEP_EMAIL
  // / INTAKE_BCC_EMAIL / INTAKE_ALL_AGENTS_EMAIL) so the repo stays clean of
  // real addresses. See getIntakeSS_(), getIntakeOfferings_(), getIntake*Email_().
  INTAKE: {
    SS_ID:               'YOUR_INTAKE_SPREADSHEET_ID',
    OFFERINGS_TAB:       'Offerings',
    PPD_SUBMISSIONS_TAB: 'PPDSubmissions',
    PMD_SUBMISSIONS_TAB: 'PMDSubmissions',
    PAP_SUBMISSIONS_TAB: 'PAPSubmissions',
    FEEDBACK_TAB:        'IntakeFeedback',   // recommendation feedback (operator 2026-08-13)
    SALES_EMAIL:         'sales@universalmedsupply.com',
    SLEEP_EMAIL:         'sleep@universalmedsupply.com',
    BCC_EMAIL:           'robin.choudhury@universalmedsupply.com',
    ALL_AGENTS_EMAIL:    'robin.choudhury@universalmedsupply.com',
    MAX_IMAGES:          12,           // PMD/PAP inline-attachment count cap
    MAX_IMAGE_CHARS:     7000000,      // ~5MB binary per image (base64) — bounded
    // 25post B6 (operator 2026-10-16) — the Sales and PAP teams as recipients.
    // They do not use the app, so they are read from the CDR Report's roster
    // tab (the Department Dashboard's): department names across row 1 from
    // column F, one "Name, ext" cell per agent below. Every company address is
    // first.last@ the org's first domain (CONFIG.ORG_EMAIL_DOMAINS[0]).
    TEAM_ROSTER_TAB:     'DO NOT EDIT!',
    TEAM_ROSTER_FIRST_COL: 6,
    TEAM_DEPTS:          ['Sales', 'PAP'],
    TEAM_CACHE_SEC:      600,
  },

  // ── Reference / Knowledge Base module (Phase 1) ──────────────────────
  // Native per-department reference articles (markdown source) + embedded
  // Drive items (Doc/Sheet/file preview). PHI-free by policy (training/
  // reference content). Backed by a dedicated KB spreadsheet — set Script
  // Property KB_SS_ID (this CONFIG value is the inert fallback). The deploying
  // account needs edit access; reps read via the server, never open the sheet.
  KB: {
    SS_ID: 'YOUR_KB_SPREADSHEET_ID',
    TAB:   'KB',
    REVIEW_DUE_DAYS: 90,   // #4 — an article/embed is "review due" when its last
                           // review (or, for legacy rows, its last edit) is older
                           // than this. Editing an item counts as reviewing it.
  },
};
const ADP = { EMP_ID:0, EMP_NAME:1, DATE:2, TIME:3, DIR:4, LOCATION:5, REASON:6, STATUS:7, COMMENTS:8,
  // 25post round 12 E2 (operator 2026-10-28) — column J, BEYOND the nine the
  // ADP upload carries (the export copies A..I only): ADP_INFERRED_MARK on a
  // Clock In / Clock Out a manager saved from the app-activity suggestion.
  INFERRED:9,
  // 26post P1 (operator 2026-12-09) — column K: the reason an ADJUSTED punch
  // gives (the rep's for their own adjustment or a request a manager
  // approved, the manager's for a Day Edit), so the pay statement can say why
  // a day changed. Past the nine the upload carries; a plain-text cell.
  ADJ_REASON:10 };
const ADP_ADJ_REASON_HEADER = 'AdjReason';
// Cycle 28 F38 — the Timesheet's plain-text ('@') columns, for every writer that
// COPIES whole rows (the cold-archive mover): the reason is free text a person
// typed, and "12/5" or "8:05" must leave the live tab as text and arrive as text.
const ADP_TEXT_IDX = [ADP.ADJ_REASON];
const ADP_ADJ_REASON_MAX = 500;   // the PunchAdjustRequests reason the statement shows is cut the same
const ADP_INFERRED_MARK = 'Inferred (app activity)';
// Cycle 26 DQ3 (operator 2026-11-19): the same column once a manager has
// CONFIRMED an inferred time as it stands. The time did not change; who
// confirmed it is the AuditLog's PunchConfirm row. No surface draws the
// Inferred chip for it, and the export counts it apart from the inferred.
const ADP_CONFIRMED_MARK = 'Confirmed (app activity)';
// 26post R18 (operator 2026-12-08): the same column on a Lunch Out / Lunch In a
// manager ADDED from the "no lunch punched" suggestion — a day of
// PUNCH_FLAG_RULES.noLunchHours or more with no break pair. Real punches, so
// the hours, the pay statement and the ADP export all carry the lunch; the mark
// says where they came from. Never deducted unasked: only a manager's save writes one.
const ADP_SUGGESTED_LUNCH_MARK = 'Suggested lunch (none punched)';
// Cycle 26 FR1: how many unconfirmed inferred times one period of the Pay
// Period Close card names; the count is always the whole number.
const PAY_CLOSE_INFERRED_LIST_MAX = 40;
/** FO-26-61 (26post): the flagged days the close card lists per period (the count is whole). */
const PAY_CLOSE_FLAGGED_LIST_MAX = 40;
// Phase 7: columns I (ANNUAL_LEAVE) and J (SICK_LEAVE)
// Phase 8 (Call Notes): column L (CALL_NOTES_SHEET_ID) — per-rep Sheet ID
const EMP = {
  EMAIL:0, ID:1, NAME:2, SHEET_ID:3, PAY_CYCLE:4, PAY_ANCHOR:5, IS_MANAGER:6,
  TIMEZONE:7, ANNUAL_LEAVE:8, SICK_LEAVE:9, PTO_ENABLED:10, CALL_NOTES_SHEET_ID:11,
  MANAGER_EMAIL:12,   // column M — the rep's manager (Employee Docs team scoping, T3)
  DEPARTMENTS:13,     // column N — dept names the rep staffs (DeptRequests v2 inbox routing)
  SCHEDULE:14,        // column O — optional per-rep shift override 'H:mm-H:mm' in the REP's tz (Turn D; blank = per-tz CONFIG.SHIFT_SCHEDULE)
  PAY_RATE:15,        // column P — optional hourly pay rate (operator 2026-08-17; blank = pay statement shows hours only). Read ONLY via empPayRateById_ inside getMyPayStatement — never spread onto emp objects (leak surface).
  PTO_ACCRUAL:16,     // column Q — optional PTO accrual rate: PTO HOURS EARNED PER `CONFIG.PTO_ACCRUAL_BASIS_HOURS` HOURS WORKED (operator 2026-08-19; PH team = 3.08 per 80). HOURS-DRIVEN, not calendar-driven: creditMonthlyPtoAccruals (daily trigger) credits `hoursWorked(month) × rate / basis / PTO_HOURS_PER_DAY` days into the col-I balance, in arrears. IDEMPOTENT ON HOURS PAID FOR, not on "this month was processed" (INV-205, 2026-09-15): col R still decides which months are OWED, but it no longer closes a month against correction — every run re-values the last PTO_ACCRUAL_RECONCILE_MONTHS completed months against the PtoAccrualCredit audit rows and credits the difference, so a punch approved after the month closed is picked up instead of lost. A month with no worked hours accrues NOTHING *at the time* — that is the rule, not a failure — and it accrues later if hours appear. Blank/garbage = no accrual at all (fixed-allotment tile, no credits). Col I REMAINS the balance of record — manual edits still compose (the credit is a delta, not a recompute).
  COMPANY:18,         // column S — ED4 (operator 2026-11-09): the company the employee works for, by letterhead name or id (e.g. "Infimed Solutions" for the India team); it picks the default letterhead on an issued document. Blank or unknown = the first letterhead.
  START_DATE:19,      // column T — FO-26-109 (operator 2026-12-10): the first day worked, yyyy-MM-dd; filled by Add team member, edited in Team Members. Blank = since before records began. It bounds who is credited a company holiday (empDateBoundsFrom_).
  END_DATE:20,        // column U — FO-26-109: the last day worked; filled by Offboard (the manager's today), edited in Team Members. Blank = still here.
  ACCRUED_THROUGH:17, // column R — AUTO-MANAGED 'yyyy-MM' stamp: the last month whose accrual has been credited (in arrears — month M lands on/after the 1st of M+1). Written only by creditMonthlyPtoAccruals; blank (or unreadable) = the run first asks the credit history (25post): with a PtoAccrualCredit on record it plans from the newest month paid for, so a cleared cell loses nothing; with none it SEEDS (stamps last month, credits nothing — the operator's balance is presumed current through the end of last month at enable time). Either way a PtoAccrualStamp audit row says which. Hand-edit only to deliberately re-credit / skip months. Sheets may coerce it to a Date — read via accrualStampYm_.
};
/** Pure month arithmetic for the accrual credit (Node-pinned). IN ARREARS:
 *  month M's accrual is owed on/after the 1st of M+1, so a run in nowYm owes
 *  the months stamp+1 .. nowYm-1. A blank/garbage/future stamp SEEDS — owes
 *  nothing and restamps to nowYm-1 (the hand-maintained balance is presumed
 *  current through the end of last month at enable time, so enabling never
 *  dumps a surprise back-credit). Catch-up caps at
 *  PTO_ACCRUAL_CATCHUP_MAX_MONTHS with the overflow RETURNED, not silently
 *  absorbed (INV-187 — the audit row names what the cap dropped). */
const PTO_ACCRUAL_CATCHUP_MAX_MONTHS = 12;
// TC-04 (cycle 23): DEDUCTED (col 8, a trailing add, self-healed by
// getOrCreateTimeOffSheet_) records what an APPROVAL actually took from the
// balance — 'annual:1', 'sick:0.5', or 'none' when nothing moved (tracking off,
// the rep's PtoEnabled FALSE, an unpaid type). Un-approving restores exactly
// that. Blank = a row approved before the column existed: the old by-type rule.
const TO  = { EMP_ID:0, EMP_NAME:1, DATE:2, TYPE:3, NOTES:4, STATUS:5, SUBMITTED_AT:6, DEDUCTED:7 };
const TO_HEADERS = ['EmployeeId','EmployeeName','Date','Type','Notes','Status','SubmittedAt','Deducted'];
// Shared AuditLog columns (the ADP-spreadsheet AuditLog tab — writeAuditLog_ /
// getOrCreateAuditSheet_ header order). Batch 3 (cycle-8): the AuditLog was the
// ONE core sheet with NO named column enum, so its cells were read as bare
// numeric indices (`auditData[i][5]`) — untrippable by a source scan, which is
// exactly why the F1 coerced-PunchDate read slipped every tripwire (they were
// per-function). Every AuditLog READ of a coerced column (TS / PUNCH_DATE /
// PUNCH_TIME / IS_ADJUSTMENT) now routes through the typed `auditRowObj_` reader,
// pinned by a global source tripwire (INV-142 pattern) so the next raw read fails
// CI. TS(0) yyyy-MM-dd HH:mm:ss, PUNCH_DATE(5) yyyy-MM-dd, PUNCH_TIME(6) HH:mm:ss,
// IS_ADJUSTMENT(7) TRUE/FALSE — all Sheets-coerced on read (the M-3/M-4/F1 class).
const AUDIT = { TS:0, EMP_ID:1, EMP_NAME:2, ACTOR:3, ACTION:4, PUNCH_DATE:5, PUNCH_TIME:6, IS_ADJUSTMENT:7, DAYS_BACK:8, NOTES:9 };
// Inter-department request tracking (DeptRequests tab). No email body is ever
// stored; since operator testing note 6 (2026-09-10) the row DOES carry the
// note's patient name & TRX (PATIENT_TRX, col 13) — see that column's note.
// NOTE_ID (col 11) is a back-compat trailing add (A5): legacy rows read '' for it
// and never dedupe; new auto-logged rows carry the source noteId so a re-send of
// the same note to the same dept reuses the open row's token instead of opening a
// second request. Same back-compat posture as CN_HEADERS / FS_HEADERS.
const DR = { REQ_ID:0, BY_ID:1, BY_NAME:2, BY_EMAIL:3, TO_DEPT:4, TO_EMAIL:5, CREATED_AT:6, STATUS:7, RESOLVED_AT:8, RESOLVED_BY:9, LABEL:10, NOTE_ID:11, RESOLVED_VIA:12, PATIENT_TRX:13, THREAD_ID:14, REOPENED_AT:15, REPLIED_AT:16, REPLY_VERDICT:17, REPLY_REASON:18 };
// RESOLVED_VIA (trailing, operator 2026-09-10 — back-compat like NOTE_ID; the
// header self-heals): HOW the row was resolved — 'email' = the recipient
// clicked the resolve link in the department email (a real response time),
// 'app' = someone pressed "Mark resolved" in the tracker (a manual clear —
// NOT a response time). A blank cell is a row resolved before the source was
// recorded, and by operator decision it is excluded from the timing stats
// too, reported as "resolved before source tracking".
// PATIENT_TRX (trailing, operator testing note 6, 2026-09-10 — back-compat like
// NOTE_ID; the header self-heals): the source note's "Patient Name & TRX" as
// typed, capped at DR_PATIENT_TRX_MAX. This is the ONE patient-identifying
// cell in the store, added by OPERATOR DECISION: the constructed email subject
// is "<update type> · <patient & trx>", and a collapsed tracker card that
// shows only the update type is unidentifiable to the desk working it. The
// store stays inside the Workspace (the ADP sheet, or DEPT_REQUESTS_SS_ID);
// the daily SLA reminder EMAIL and the shared AuditLog stay LABEL-ONLY —
// `deptRequestsOverdueOpen_` deliberately never reads this column, and no
// audit row carries it (INV-32's discipline for the shared trail).
const DR_HEADERS = ['RequestId','CreatedById','CreatedByName','CreatedByEmail','ToDept','ToEmail','CreatedAt','Status','ResolvedAt','ResolvedBy','Label','NoteId','ResolvedVia','PatientTrx','ThreadId','ReopenedAt','RepliedAt','ReplyVerdict','ReplyReason'];
// 22post D (operator 2026-09-27) — reply = resolution. Four trailing columns
// (the header self-heals; a legacy row reads them blank):
//   ThreadId     the department email's Gmail thread id(s) in the DEPLOYER's
//                mailbox, space-separated, newest last, capped at
//                DR_THREAD_IDS_MAX (a re-send can open a second thread).
//                Recorded at send time; a row without one is never scanned.
//   ReopenedAt   the last "Mark unresolved" (drNowTs_ form) — the scan ignores
//                every reply before it.
//   RepliedAt    the reply the scan acted on (its own timestamp).
//   ReplyVerdict 'resolved' (the reply met all four rules) or 'needs-look'
//                (it met all but the last: it asks a question, puts the
//                request on hold, or has no new text) — PHI-free, never the
//                reply's text.
// ResolvedVia gains 'reply': resolved by the department's own reply, which IS
// a response time (timed, like 'email').
// RES-1 (cycle 23): and 'self' — the email link clicked by the request's own
// SENDER (their sent/BCC copy carries the same link). That is a manual clear,
// not the department responding, so it is UNTIMED, like 'app'.
// 'copy' (cycle 25 F55): the resolve link clicked by a COPY recipient — the CC
// mailbox, a MAIL_BCC_ALL address, or a roster member outside the receiving
// department. Untimed like 'self': only the department's click is a response.
// 'expired' (28post Batch A, operator 2026-12-29): CLOSED with no confirmation —
// nobody said it was done; the app closed it for its age, or a manager did for
// a whole age group. The Status cell says 'resolved' so every reader treats it
// as no longer open, but it is never COUNTED as resolved and never timed
// (drClosedUnconfirmed_), and the department's late answer still resolves it.
const DR_RESOLVED_VIA_VALUES = ['email', 'app', 'reply', 'self', 'copy', 'expired'];
// E4 (cycle 25, ST1, operator 2026-10-15): 'kept-open' — a person answered a
// 'needs-look' with "Still open". The scan never re-raises the SAME reply, and a
// later department reply is read afresh. The order is load-bearing: [0] and [1]
// are the scan's own verdicts.
const DR_REPLY_VERDICTS = ['resolved', 'needs-look', 'kept-open'];
// ReplyReason (trailing, E4 — the header self-heals): WHICH part of rule 4 held
// a reply back, so the "Replies to check" row can say why and the review report
// can count how often people overrode each rule. A code, never the reply's text.
const DR_REPLY_REASONS = {
  question: 'the reply asks a question',
  asks: 'the reply asks for something, or says the request is on hold',
  'not-done': 'the reply says it is not done yet, promises work, or refuses',
  ack: 'the reply only acknowledges the email',
  empty: 'the reply has no new text of its own',
  unattributed: 'the thread is shared with another request and the reply does not name this one',
  urgent: 'the request is urgent, so a person records how it was resolved',   // 28post Batch 3 — a reply that would have resolved it
};
// The answers people give a 'needs-look' (E4): one row each, PHI-free — the
// request id, the rule that held the reply back, the answer and who gave it.
const DR_REVIEWS_TAB = 'DeptReplyReviews';
const DR_REVIEWS_HEADERS = ['Timestamp', 'RequestId', 'Reason', 'Answer', 'By'];
const DR_REVIEW_ANSWERS = ['resolved', 'open'];
const DR_REVIEW_REPORT_DAYS = 90;
const DR_THREAD_IDS_MAX = 3;
const DR_REPLY_SCAN_MAX = 150;      // threads read per hourly run (Gmail read quota + the six-minute limit)
const DR_REPLY_SCAN_DAYS = 30;      // an open request older than this is no longer scanned for replies
// How long a request stays open with no answer before the app closes it, in
// calendar days: DR_AUTO_CLOSE_SEED unless Admin → Config stored another
// number (0 = never). The reply scan stops at DR_REPLY_SCAN_DAYS, so past that
// only a person can end a request.
const DR_AUTO_CLOSE_SEED = 30;
const DR_CLOSE_DAYS_MIN = DR_REPLY_SCAN_DAYS;   // never while a department's reply could still resolve it
const DR_CLOSE_DAYS_MAX = 365;
const DR_CLOSE_WARN_DAYS = 5;       // an open request says it will close this many days before
const DR_CLOSED_SHOWN = 20;         // the sender's own closed ones listed (the rest counted)
const DR_CLOSE_CHUNK = 300;         // requests one locked write closes
const DR_CLOSE_CHUNKS_PER_RUN = 10; // the nightly job's bound; the rest wait for the next night
const DR_CLOSE_BY = 'Team Tools (automatic)';
const DR_REMINDER_HOUR = 10;        // manager tz — the past-SLA reminder's trigger
const DR_REOPEN_WINDOW_DAYS = 7;
// 22post E (operator 2026-09-27) — the Dashboard's widget registry. The ids are
// MIRRORED by the client's CLK_DASH_WIDGETS (pinned equal); the server needs
// them only to sanitize a manager's team default. Order = the base layout.
const DASH_WIDGET_IDS = ['needsYou', 'mine', 'team', 'spanish', 'requests', 'punches', 'teammates', 'badges'];
// {managerEmailLc: {i: ['mine:1:h', …], by, at}} — each item "id:shown:width"
// (1/0, h/f), compact so ~40 managers fit one Script Property value (g07).
const DASH_TEAM_LAYOUTS_PROP = 'DASH_TEAM_LAYOUTS';
const DASH_TEAM_LAYOUTS_MAX = 40;    // how far back the "Recently resolved" list (and its Mark unresolved) reaches
const DR_PATIENT_TRX_MAX = 120;
// Bounded tail scan for the getDeptRequests LIST read only (rows append
// chronologically; the sheet grows one row per dept email with no retention).
// The resolve-by-token scans (resolveDeptRequest / markDeptRequestResolved_)
// stay FULL so an old token still resolves. INV-13 spirit, mirrors CN_AUDIT_MAX_SCAN.
const DR_MAX_SCAN = 4000;
// F18 (cycle 12): the per-LIST payload cap (mine / incoming / allOpen). Distinct
// from DR_MAX_SCAN (the sheet-read bound) — a run can scan 4000 rows and still
// have >100 open requests to show. Reported alongside the lists as listCap +
// *Total so the client can render "showing N of M" instead of implying N is all.
const DR_LIST_CAP = 100;
// 26post DR (operator 2026-12-09) — resolve several requests in one call, as
// the Spanish Inbox does (SPANISH_BULK_RESOLVE_MAX). Each one is judged by the
// single resolve's rule (drCanAct_); every reply is sent after the one lock.
const DR_BULK_RESOLVE_MAX = 50;
// 28post Batch 2 (operator 2026-12-22) — the optional comment a person leaves
// when marking a request resolved. An APPEND-ONLY row in its own tab of the
// Dept Requests store (a new DeptRequests column could write over an operator's
// note column, as above). It is free text that may name a patient, so it is
// kept beside PatientTrx and NEVER written to an audit row. Every cell is
// plain text ('@'): the comment is stored as typed, the time as written.
const DR_COMMENTS_TAB = 'DeptResolveComments';
const DR_COMMENTS_HEADERS = ['Timestamp', 'RequestId', 'Comment', 'By', 'Via'];
const DR_COMMENTS_TEXT_IDX = [0, 1, 2, 3, 4];
const DR_COMMENT_MAX = 500;
const DR_COMMENTS_SHOWN = 5;   // the newest a request's Expand shows (a reopened request can hold several)
// 28post Batch 3 (operator 2026-12-22) — an URGENT request: its email carries the
// [URGENT] subject and a red banner, it is listed first, and it can only be
// resolved WITH a comment saying how. The mark is an APPEND-ONLY row in its own
// tab (never a DeptRequests column, as above), the latest row per request
// winning: a re-send marks it urgent, or takes the mark off. Ids only. Since
// FO-28-91 EVERY re-send writes a row, so a request's newest row says when the
// department was last asked — what its automatic closing counts from.
const DR_URGENT_TAB = 'DeptRequestUrgent';
const DR_URGENT_HEADERS = ['Timestamp', 'RequestId', 'Urgent', 'By'];
const DR_URGENT_SUBJECT = '[URGENT] ';
const DR_URGENT_COMMENT_MSG = 'This request is urgent, so it needs a comment saying how it was resolved. It is still open — add the comment and mark it resolved again.';
// DR1 (operator 2026-11-09) — the audit list and its "Checked in CRM" marks.
// A mark is an APPEND-ONLY row in its own tab of the Dept Requests store (the
// QaExemptions shape: the latest row per request wins), never a new
// DeptRequests column: the live tab may carry an operator note column past
// DR_HEADERS, and a column added there would write over it. Ids, a yes/no and
// who — no patient data. The audit list reads a date SPAN found from the
// CreatedAt column (the H3 span rule), so a range reaches past the list
// read's DR_MAX_SCAN tail; DR_AUDIT_MAX_ROWS caps one answer, newest kept.
const DR_CRM_TAB = 'DeptRequestCrmChecks';
const DR_CRM_HEADERS = ['Timestamp', 'RequestId', 'Checked', 'By', 'AtMs'];
const DR_CRM_SCAN_MAX = 20000;
const DR_AUDIT_MAX_ROWS = 2000;
const DR_AUDIT_MAX_DAYS = 366;
const DR_AUDIT_DEFAULT_DAYS = 30;
// Notes tab schema in each rep's per-rep Sheet — see CONFIG.CALL_NOTES.NOTES_TAB.
const CN = {
  NOTE_ID:0, TIMESTAMP:1, DATE_LOCAL:2,
  CALLBACK:3, CALLER:4, RELATIONSHIP:5, PATIENT_TRX:6,
  ISSUE:7, TRANSFERRED_TO:8, RESOLUTION:9,
  FLAG_TYPE:10, RESOLVED:11,
  EMAILED_AT:12, EMAIL_DEPARTMENTS:13,
  SUBFORM:14, SUBFORM_DATA:15,
};
const CN_HEADERS = [
  'NoteId','Timestamp','DateLocal',
  'Callback','Caller','Relationship','PatientAndTRX',
  'Issue','TransferredTo','Resolution',
  'FlagType','Resolved',
  'EmailedAt','EmailDepartments',
  'Subform','SubformData',
];
// CN-7 (cycle 23) — the free-text note columns are written into PLAIN-TEXT
// ('@') cells: Sheets parsed a callback "0123…" as a number (the zero lost) and
// "12/5" as a Date. One list, read by every writer of these columns.
const CN_TEXT_IDX = [CN.CALLBACK, CN.CALLER, CN.RELATIONSHIP, CN.PATIENT_TRX, CN.ISSUE, CN.TRANSFERRED_TO, CN.RESOLUTION];
const CN_FLAG_TYPES = ['action','training','review'];
/** Cycle 25 F30: the most matches a manager's cross-rep search ships, newest
 *  first; past it the response says `truncated` with the full `total`. */
const CN_MGR_SEARCH_CAP = 500;
/** 26post R3: the most notes Team Notes' "All" view ships for one day, newest
 *  first; past it the response says `truncated` with the full `total` (g152). */
const CN_MGR_ALL_CAP = 400;
// Round 2 · 8e — extended flag set for the multi-select toolbar. 'urgent'
// is new; pin lives separately in subformData.pinned (subject to its own
// 3-cap, INV-50). Order matters — it drives deriveFlagType_'s priority.
// 28post Batch 4: 'escalation' lives where 'urgent' does — in subformData.flags,
// never in the single-valued FlagType column.
const CN_FLAG_TYPES_EXTENDED = ['action','training','review','urgent','escalation'];
const CN_FLAG_PRIORITY = ['action','training','review','urgent','escalation'];
// 28post Batch 4 (operator 2026-12-22) — an ESCALATED note is shown at the top
// of the rep's own manager's Call Notes log as well as the rep's, until either
// marks it resolved. The note lives in the rep's own Sheet, so the manager's log
// finds it through this APPEND-ONLY index on the ADP sheet: one row per change,
// the latest open / resolved / cleared row per note winning. Ids, addresses and
// times only — never a word of the note (the rep's Sheet is the PHI store).
// 'emailed' / 'mailfail' rows record who was emailed: a note emails a manager at
// most once in CN_ESC_MAIL_GAP_MS however often it is flagged and unflagged.
const CN_ESC_TAB = 'NoteEscalations';
const CN_ESC_HEADERS = ['Timestamp', 'NoteId', 'EmpId', 'State', 'By', 'AtMs', 'Detail'];
const CN_ESC_MAIL_GAP_MS = 24 * 3600 * 1000;
const CN_ESC_CACHE_KEY = 'cn_esc_open_v1';   // the open rows, dropped by every append
const CN_ESC_CACHE_SEC = 60;
const CN_ESC_HEAL_MS = 5 * 60 * 1000;        // how old an open row is before a note that says "closed" puts it right
// 28post Batch 9 (operator 2026-12-22) — team badges. An APPEND-ONLY tab on the
// ADP sheet, one row per badge given or taken back; the latest row per
// (employee, kind, period, ref) wins. Ids, dates and counts only — why a review
// badge was given stays with the Praise item in the HR store (Ref names it).
//   day100   — answered every call of a day (Period = the day; Count = its calls)
//   monthTop — the most calls answered in a month (Period = yyyy-MM; Count = them)
//   review   — a customer named the rep in a review (a manager gives it)
const AWARD_TAB = 'TeamBadges';
const AWARD_HEADERS = ['EmpId', 'Kind', 'Period', 'State', 'Count', 'Ref', 'By', 'AtMs'];
const AWARD_TEXT_IDX = [0, 1, 2, 3, 4, 5, 6, 7];   // every column plain text (g144): a month must stay "2026-11"
const AWARD_DAY_MIN_CALLS = 30;       // a 100% day needs at least this many answered calls, and none missed
const AWARD_DAY_WINDOW_DAYS = 31;     // how far back a day is still looked at (late or corrected call data)
const AWARD_NEWS_DAYS = 31;           // how long a badge stays news to its holder who has not put the note away
const AWARD_SEEN_CACHE_KEY = 'team_badges_seen_v1';   // the call data the hourly job last worked through
const AWARD_GEN_CACHE_KEY = 'team_badges_gen';        // bumped by every append, so no page keeps an old answer
const AWARD_VIEW_CACHE_SEC = 600;
const AWARD_LIST_MAX = 60;            // the newest of each kind Stats lists; the totals count every one
const CN_ESC_SHOWN = 30;                     // the newest one log lists; past it the total is said
// ── Compliance audit panel (Admin tab) ──────────────────────────────────
// The call-note-related AuditLog action labels the compliance search covers.
// The audit log is the only cross-rep trail of call-note activity (INV-32),
// so this is the manager's window into it. Includes the external-email + form
// actions since they're part of the call-note compliance surface.
const CN_AUDIT_ACTIONS = [
  'CallNoteCreate', 'CallNoteEdit', 'CallNoteFlag', 'CallNoteResolve',
  'CallNoteDelete', 'CallNoteEmail', 'CallNoteTrainingReply', 'CallNotePin',
  'CallNoteFeedback', 'CallNoteManagerComment', 'CallNoteTagAdmin',
  'CallNotesExport', 'ExternalEmailSent',
  'FormTokenCreated', 'FormTokenVoided', 'FormSubmissionReceived',
];
// Bounded read: the audit search scans at most this many of the most-recent
// AuditLog rows (append-only/chronological), then filters in memory. Keeps the
// read within the Apps Script cell/time budget (INV-13 spirit) while serving a
// compliance need broader than the 20-row dashboard read.
const CN_AUDIT_MAX_SCAN = 4000;
const CN_AUDIT_MAX_RESULTS = 500;
const CN_AUDIT_DEFAULT_DAYS = 30;
const ADMIN_VIEW_MAX_ROWS = 300;  // Tier-2 admin sheet-viewer row cap (browse table)
const CN_EMAIL_TEMPLATE_LIMIT = 50;
const CN_EMAIL_TEMPLATE_BODY_MAX = 4000;
// Cycle-11 L-1 — combined serialized cap on the four email-composer subform
// detail objects (shipping/close/resupply/oop). They were the one
// client-writable subformData input with NO size bound: a huge pasted
// specialNote rode into the ~50k-cap SubformData cell, where the post-send
// stamp failure is swallowed (INV-42) and a near-cap blob makes every LATER
// pin/flag/feedback write on that note throw. 16k leaves headroom for the
// rest of subformData; legitimate details run a few hundred chars.
const CN_EMAIL_DETAILS_MAX_CHARS = 16000;
// Cycle-12 F11 — the L-1 class one surface over. L-1 bounded each email-detail
// object's SIZE, but the two APPEND-ONLY arrays in the same cell were unbounded
// in LENGTH: subformData.feedback[] grows by one entry per manager reply /
// comment / rep ack / clarification (each ≤2000 chars), and
// subformData.externalEmails[] by one per external send. A long-running
// coaching thread on one note, or a note emailed to a customer many times,
// therefore walks the cell toward its ~50k Sheets limit — and at that point
// EVERY later write on that note throws, including the flag/pin/resolve ops a
// rep would use day to day. Two guards per append: an entry-count cap (a
// pathological loop can't get near the byte limit) and a serialized-size check
// that REFUSES the append with an actionable error rather than writing a blob
// that bricks the note (the INV-96 posture — reject, never silently truncate a
// record). Deliberately applied ONLY at the two GROWING appends: the
// flag/resolve/pin writes set scalar fields and must stay writable so an
// already-oversized note can still be un-flagged / edited back down.
const CN_SUBFORM_MAX_CHARS = 45000;          // under the 50k Sheets cell limit
const CN_FEEDBACK_MAX_ENTRIES = 200;         // a Q&A thread this long is pathological
const CN_EXTERNAL_EMAILS_MAX_ENTRIES = 100;  // sends logged per note
const CN_TEMPLATE_RECIPIENT_TYPES = ['customer', 'provider', 'any'];
const CN_EXTERNAL_LINK_LIMIT = 50;
const CN_AUTO_TAG_RULE_LIMIT = 50;   // auto-tag rules (operator 2026-08-13)
// Quick-link categories (the official external-collection path — #2). Order is
// the composer-picker optgroup order; 'other' is the back-compat default.
const CN_EXTERNAL_LINK_CATEGORIES = ['survey', 'review', 'feedback', 'other'];
// COUPLING ALERT: These positions MUST match HISTORICAL_COLS in
// call-data-reporting/apps-script/department-dashboard/Config.gs.
// validateCdrColumns_() checks at runtime. On mismatch, update
// here AND bump CDR_CACHE_KEY. Last verified: 2026-05-28.
// Duration columns (TTT, ATT) MUST be read via getDisplayValues() — see
// the "Spreadsheet TZ ≠ script TZ" gotcha in call-data-reporting/CLAUDE.md.
// AvgAbdWait (col AG / index 33) and CsrAvgAbdWait (col AH / index 34) are
// also duration columns, but are intentionally NOT read by any metric today,
// so they are omitted from this enum to avoid a dead-but-tempting entry —
// `QUEUE_EXT` below was exactly such an entry for years (declared, read
// NOWHERE) until cycle 14's Phase 0 queue inventory finally consumed it. If
// you ever wire them in: re-add them here AND to CDR_EXPECTED_HEADERS, and
// read them through getDisplayValues() (never getValue()) or the phantom
// timezone offset (INV-64) will silently corrupt the parsed seconds.
const CDR = {
  DATE: 2, AGENT: 3, QUEUE_EXT: 4,
  TOTAL_UNIQUE: 5, TOTAL_RUNG: 6, TOTAL_MISSED: 7, TOTAL_ANSWERED: 8,
  TTT: 9, ATT: 10,
};
// 26post S3 (operator 2026-12-09 — "the Bilingual reps' calls from the Spanish Q
// … accounted for and transparently displayed"): the DQE tab's per-queue
// column, written by call-data-reporting's dqeQueueSplitForAgent_ — JSON per
// agent-day, {queueName: {u, r, m, a, t, n, mt}}: unique calls, legs rung,
// missed and answered, talk seconds and the calls with talk (ATT = t / n), and
// the missed legs' times. It is found BY ITS HEADER (g121), never by position:
// it sits at column AI today, after columns this app does not read. An EMPTY
// cell is a day built before the column existed (no split); '{}' is a day
// computed with nothing in it — a split day (the partner dashboard's rule).
// Queue names are the raw pipeline names; Spanish is A_Q_Spanish.
const CDR_QUEUE_SPLIT_HEADER = 'Queue Split';
const CDR_SPANISH_QUEUES = ['A_Q_Spanish'];
const CDR_EXPECTED_HEADERS = {
  // F2 (cycle 15) — col 4 (QUEUE_EXT) is READ by cdrQueueInventory_ but is
  // deliberately NOT validated here yet, and that is a KNOWN, bounded gap.
  // Validation is substring-based, so an entry whose text does not appear in
  // the real header raises a FALSE "Column drift" warning and flips the
  // Automation Health CDR card amber — the exact class of always-wrong health
  // signal cycle 15 removed elsewhere. The header text of col 4 in the
  // `call-data-reporting`-owned sheet has never been recorded here, so adding
  // one would be a guess. TO CLOSE: read the real col-4 header from the DQE
  // tab and add `4: '<that text>',` below. Meanwhile the exposure is small —
  // a column INSERTED at 4 shifts 5..10 and IS caught by the entries below;
  // only an in-place repurpose of col 4 slips through, and the inventory that
  // reads it is a manual diagnostic, not a metric.
  2: 'Date', 3: 'Agent', 5: 'Unique', 6: 'Rung', 7: 'Missed',
  8: 'Answered', 9: 'TTT', 10: 'ATT',
};
// CSR Transfer Historical Data — a SEPARATE tab in the CDR Report spreadsheet
// (T4 #6 transfers trend). Headers A1:S1: Month-Year, Week, Date, CSR Rep Name,
// Transfer %, Total Calls, Total Calls Transferred, then per-queue A_Q_* counts
// (H:R), Comments. Date is M/D/YYYY (handled by cdrRowDateIso_) and Transfer %
// is a "29.79%" string — both read via getDisplayValues() per the CDR
// spreadsheet-tz gotcha (INV-64). The first columns feed the trend; the
// per-queue H:R block is read on demand by this same reader via
// `opts.withQueues` (cycle-14 Phase 1) — it is the ONLY place per-queue REP
// attribution exists, because Phase 0 proved DQE carries one row per
// (agent, date). Phase 0's `cdrQueueInventory_` also reports which of those
// columns carry data. The range is fetched either way, so reading them costs
// nothing extra.
const CSR_TRANSFER_TAB = 'CSR Transfer Historical Data';
const CSRT = { DATE: 2, NAME: 3, TRANSFER_PCT: 4, TOTAL_CALLS: 5, TRANSFERRED: 6 };
const CSR_TRANSFER_NUM_COLS = 19;   // A:S
// Phase 1 (sub-queue, transfer-only) — the per-queue block. Phase 0's inventory
// confirmed DQE carries ONE row per (agent, date), so answered/missed/talk-time
// can NEVER be split by queue. The Transfer tab is the one place per-queue REP
// attribution exists: it is keyed by `CSR Rep Name` and columns H:R hold a
// per-queue transferred count. Those columns are read BY HEADER NAME, not by a
// hardcoded list — the headers are written by the operator-owned
// call-data-reporting repo, so name-reading is self-correcting under a reorder
// and needs no parallel source of truth to drift. (0-indexed 7..17.)
const CSRT_QUEUE_COL_FIRST = 7;
const CSRT_QUEUE_COL_LAST = 17;
// Phase 0 (sub-queue discovery) — bounds for the READ-ONLY queue inventory
// rendered in Admin → Automation Health. Tail-bounded like every other
// diagnostic reader here; the payload cap keeps a sheet with dozens of queues
// from bloating the panel (it reports `truncated` rather than silently
// describing only part of itself).
const CDR_QUEUE_SCAN_MAX = 4000;
const CDR_QUEUE_LIST_CAP = 40;
// Phase 4 — the bucket for a queue that no group claims. A gap to close, not
// a department, so it always sorts last.
const CDR_QUEUE_UNGROUPED = 'Ungrouped';
// Cycle-11 L-2 — expected headers for the columns CSRT actually reads
// (1-indexed, so each key = the CSRT index + 1; a Node pin holds the two
// aligned). The Transfer tab is written by the operator-owned
// call-data-reporting repo — the same cross-repo seam validateCdrColumns_
// guards for the DQE tab; without this, a column insert/reorder there fed
// wrong cells into the Transfer KPI with no warning anywhere.
const CSR_TRANSFER_EXPECTED_HEADERS = {
  3: 'Date', 4: 'CSR Rep Name', 5: 'Transfer %',
  6: 'Total Calls', 7: 'Total Calls Transferred',
};
const MONTH_NAMES = ['January','February','March','April','May','June',
  'July','August','September','October','November','December'];
const DAY_ABBR = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const ROSTER_CACHE_KEY = 'employee_roster_v13';   // bumped: StartDate / EndDate columns T and U (FO-26-109, operator 2026-12-10); v12 was Company column S, v11 AccruedThrough column R
const ROSTER_CACHE_TTL = 300;
// Per-rep call-notes ambient cache: caches the {unresolvedActionCount,
// staleActionCount, todayTotal} aggregate so the 60s sidebar polling doesn't
// re-scan the full per-rep sheet on every tick. TTL-ONLY freshness (INV-43):
// the TTL matches the 60s polling interval, so the badge can be at most 60s
// stale — the same ceiling eager invalidation would give. Mutating endpoints
// deliberately do NOT invalidate (invalidateCnAmbientCache_ is retained for
// manual operator use only; a cycle-17 doc fix — an earlier copy of this
// comment claimed the mutation hot path invalidates, which stopped being
// true when INV-43 landed).
const CN_AMBIENT_CACHE_PREFIX = 'cn_ambient_v1_';
const CN_AMBIENT_CACHE_TTL = 60;
// S2 cached-summary layer: whole-result caches for the two parameterless
// cross-rep manager aggregates that otherwise re-scan every enrolled rep's
// Sheet on each call. (Open-ended substring search is NOT cached — it needs
// the full text, i.e. a real index, which is out of scope.) The taxonomy
// cache is eagerly invalidated by the tag-admin endpoints so the Admin table
// reflects a rename/merge/archive immediately; both otherwise rely on the TTL
// as the freshness ceiling (same philosophy as the ambient cache, INV-43).
const CN_TAXONOMY_CACHE_KEY = 'cn_tag_taxonomy_v1';
const CN_TAXONOMY_CACHE_TTL = 300;   // 5 min — Admin tab is opened infrequently
const CN_UNRESOLVED_CACHE_KEY = 'cn_unresolved_action_v1';
const CN_UNRESOLVED_CACHE_TTL = 120; // 2 min — backs the Team Notes stale-flag badge
const TZ_ABBR = {
  'Asia/Kolkata':        'IST',
  'Asia/Manila':         'PHT',
  'America/Chicago':     'CST',
  'America/New_York':    'EST',
  'America/Los_Angeles': 'PST',
  'America/Denver':      'MST',
  'Europe/London':       'GMT',
  'UTC':                 'UTC',
};
const PUNCH_LABELS_ = ['ClockIn','LunchOut','LunchIn','ClockOut'];
/** Day Edit break-row cap (A4). Not a policy limit — a payload bound, so a
 *  crafted slots.breaks cannot make the reconcile loop unbounded. */
const MANAGER_DAY_MAX_BREAKS = 12;
// ── Deploy-version beacon (operator 2026-08-27) ─────────────────────────────
// A New-version deploy updates the SERVER half instantly, but an open tab
// keeps the client it booted with until reload — which for most agents means
// the next morning. The beacon lets open clients notice: doGet stamps the
// page with a fingerprint of the client files being served, and the shell
// re-asks every ~15 min (getDeployStamp); a mismatch means a newer client
// exists and the shell shows a sticky reload PROMPT (never a forced reload —
// yanking the page mid-call is worse than a stale UI; the sticky drafts make
// a chosen reload safe).
// The fingerprint is DERIVED (INV-179): MD5 over index.html's raw template
// content plus every include('...') target it names, so a new partial is
// covered the day it ships and there is no version constant for a deploy to
// forget to bump. Reads go through the same channels production serves —
// getRawContent() for index (createHtmlOutputFromFile would choke nothing,
// but raw keeps the scriptlets in the hash) and include()'s own read for
// partials. Memoised per EXECUTION only (U4, cycle 22): a ScriptCache entry is
// shared by HEAD and every versioned deployment, so it could serve another
// version's hash — a false "updated" prompt, or a masked real one. Prompt lag is
// now the client poll alone (≤ 15 min).
let _clientBuildHashMemo = null;
/** Multi-day time-off request (operator 2026-08-18). ONE row per WEEKDAY in
 *  [startDate, endDate] — the store's one-row-per-date model is unchanged, so
 *  every downstream reader (calendar, dashboards, approval queue, INV-03
 *  transitions, bulk approve) works on the rows as if filed singly. ATOMIC
 *  (the INV-106 posture): every weekday is validated — INV-94 dup-date guard,
 *  INV-95 type whitelist, the L-11 horizon — and NOTHING is written unless
 *  all pass; a conflict rejects the whole batch NAMING the dates. Weekends
 *  inside the range are skipped silently (a Mon–Fri×2 range naturally spans
 *  them); a range of only weekend days is rejected. Rows stay Pending — no
 *  balance change until approval (INV-03), each carrying the same submittedAt
 *  (cancel/update match on (date, submittedAt), and dates differ per row). */
const TIMEOFF_RANGE_MAX_DAYS = 31;
// ── Batch L (sheet doctor) — Timesheet duplicate/inversion detector ─────────
// The getPtoReconciliation/fixPtoReconciliation pattern applied to the
// Timesheet: a read-only detector + a locked, idempotent one-click collapse.
// Two detectable signatures over the last TS_DOCTOR_WINDOW_DAYS:
//   • DUPLICATES — >1 row for one (emp, date, punch type). New ones are
//     prevented by the live sequence guard (INV-155), so these are pre-guard
//     rows; the fix keeps the LAST row in append order — the SAME row
//     findExistingPunch_ updates and managerSaveDay's snapshot displays —
//     and deletes the rest with `duplicate collapsed` audit rows.
//   • INVERTED PAIRS — a day whose last ClockOut is at-or-before its first
//     ClockIn. calcHours_ deliberately wraps out<in as an overnight +24h
//     (the pinned C3 decision; an EQUAL minute pair is zero hours since
//     2026-09-17, not a wrap), so a mis-keyed AM/PM pair silently computes
//     a huge day. REPORT-ONLY: the doctor can't know intent — the fix is a
//     manager Day Edit, never an auto-swap.
var TS_DOCTOR_WINDOW_DAYS = 92;   // ~a quarter — covers every open export period
var TS_DOCTOR_MAX_GROUPS = 200;   // payload bound; narrow by fixing + re-running
// Cycle-12 F2 — work bound on the DESTRUCTIVE collapse. Each collapsed row is
// a deleteRow + an audit appendRow (~0.5s), and the whole run holds the ONE
// project-wide ScriptLock, so every rep punch fails on waitLock(15000) for the
// duration. 200 rows ≈ 100s worst case; the op is idempotent, so a larger
// backlog drains over successive clicks instead of starving the floor (the
// same reasoning that moved the Timesheet archive off 1am — INV-153).
var TS_DOCTOR_FIX_MAX_ROWS = 200;
/* ── Timesheet timezone repair (operator 2026-09-02) ─────────────────────────
 * The ALL-CST roster flip (Timezone column → America/Chicago) changes how
 * EXISTING Timesheet rows are READ, not what they hold: every punch was
 * stamped as the rep's local DATE + wall TIME at the moment it was recorded,
 * so a CST shift worked under `Asia/Manila` sits in the sheet as ClockIn on
 * date D at 21:30 and ClockOut on date D+1 at 06:00. Read as Chicago digits,
 * both halves are INCOMPLETE days — excluded from timesheet totals, pay
 * statements, the team calendar and the hours-driven accrual (INV-176/194).
 *
 * This ONE-TIME repair rewrites those rows: each (date, time) is parsed as an
 * instant in the OLD tz and re-formatted in the NEW tz, so a split shift
 * collapses back onto one CST date and every reader recomputes on its own.
 * Design rules, each load-bearing:
 *  - `flippedAt` is REQUIRED (a wall time in the NEW tz): rows stamped at or
 *    after that instant were already written under the new tz and are left
 *    alone. Without it a post-flip punch would be shifted a second time.
 *  - DRY RUN BY DEFAULT — a bare call writes nothing; the plan (every row's
 *    before → after) is logged, and the collision report NAMES rows that
 *    would land on a (date, type) another row already occupies, which is
 *    what a hand-edited or double-punched day looks like after the move.
 *  - It reads THROUGH `TimesheetArchive` (INV-153/F1) and writes only the
 *    DATE and TIME cells in place — never appends or deletes a punch, so a
 *    row's COMMENTS (the `ADJ-` marker, INV-09) and its position survive.
 *  - Bounded (`TZ_REPAIR_MAX_ROWS`), locked while applying (INV-01), one
 *    counts-only `TimesheetTzRepair` audit row per employee (INV-08), and the
 *    personal-sheet mirror is re-pointed best-effort (INV-59).
 *  - It is a repair for the TIMESHEET only. Time-off dates were chosen by the
 *    rep and need nothing; call-note DateLocal stamps are cosmetic (which day
 *    History lists a note under) and are deliberately not touched.
 * Run from the editor with an opts object (dryRun defaults TRUE): read the
 * execution log first, then run again with { dryRun: false }. The 2026-09-02
 * PH flip (Anne Garcia + Margie Ingay, Asia/Manila → America/Chicago,
 * flippedAt '2026-09-02 15:00') was applied on 2026-09-03 — 14 rows moved,
 * four self-colliding clock-in pairs (the midnight-PHT re-clock-ins) reported
 * for Day Edit; its one-time wrappers were deleted afterwards. */
const TZ_REPAIR_MAX_ROWS = 2000;
/* ── Split-day punch repair (operator 2026-09-03) ─────────────────────────
 * The follow-up to repairTimesheetTimezone. A PH agent whose roster row still
 * read Asia/Manila hit the rep-local midnight MID-SHIFT, saw "no Clock In
 * today", and clocked in again — so once the repair collapsed each shift onto
 * its Chicago date, four dates carried TWO ClockIn rows: the real morning one
 * (≈08:xx) and the spurious ~noon re-clock (the old PHT midnight). The tz
 * repair REPORTED those as duplicates and stopped, because which row is real
 * is a judgement; here the judgement is settled by construction — the
 * artifact is always the LATER ClockIn, so the EARLIEST is kept.
 *  - ClockIn ONLY. A duplicate of any other type (or a pair with an
 *    unparseable time) is COUNTED and NAMED in the result, never touched —
 *    nothing about this artifact says which ClockOut/lunch row is real.
 *    (`otherDuplicates`, INV-187.)
 *  - The sheet doctor is the wrong tool for this: its collapse keeps the LAST
 *    appended row (INV-155), and the tz repair wrote the noon row last.
 *  - `adds` is the optional second half — punches the agents CONFIRMED for
 *    the days that lost a lunch pair or clock-out to the split. Each is
 *    validated (date inside the window, HH:mm, a PUNCH_LABELS_ type, exactly
 *    one roster target) and written through writeAdjustPunchForEmployee_,
 *    the manager-approval writer: an ADJ- row, the mirror, an audit row with
 *    the caller as actor (INV-09/26/59). An add whose (employee, date, type)
 *    is a duplicate group in the same run is refused — collapse first.
 *  - Live Timesheet tab only (the artifact lives in the current period; Day
 *    Edit is live-only too). Adds are written BEFORE deletes (an append lands
 *    below every planned row, so row indices stay valid); deletes run
 *    BOTTOM-UP; the mirror is re-pointed at the kept time afterwards
 *    (INV-59) because the tz repair's last mirror write was the noon row.
 *  - dryRun defaults TRUE. Apply is MANAGER_EMAILS-gated (INV-44 — editor-run
 *    but google.script.run-reachable), locked (INV-01), bounded, and writes
 *    one `PunchDelete` audit row per removed row naming the kept time.
 * Editor use:
 *   repairSplitDayPunches({ employees: ['Anne Garcia','Margie Ingay'], from: '2026-08-27', to: '2026-09-02' })
 *   repairSplitDayPunches({ ...same, dryRun: false, adds: [
 *     { employee: 'Anne Garcia', date: '2026-08-27', type: 'ClockOut', time: '17:00' } ] }) */
const SPLIT_REPAIR_MAX_SPAN_DAYS = 92;
// ── Presence signal (operator testing note 10, 2026-09-10) ──────────────────
// "Team Right Now" flags a teammate who appears NOT clocked in but is using
// the app. The signal is a per-rep CacheService stamp written by
// recordPresence(), which the SHELL fires on a real user GESTURE (pointerdown /
// keydown) at most once per 10 minutes per window — deliberately NOT from the
// background polls reps already hit (getEmployeeState's 3-min reconcile, the
// 60s Call Notes ambient poll): a pinned pop-out left open overnight polls all
// night, and stamping there would read a rep as "active" at 7am before they
// arrived — the false positive that teaches reps to ignore the chip. A gesture
// is the one thing a left-open window cannot produce. The stamp's TTL bounds
// the claim: "seen in the app within the last ~30 minutes".
//
// INV-24 amendment: getTeammateStatus carries ONE additive boolean
// (`activeNotIn`) derived from the stamp — never the stamp's timestamp, never
// a last-seen time — so the low-privilege view still leaks nothing a
// teammate could not infer from the chip itself. A failed cache read yields
// NO flags (presenceMap_ → {}): a false "active but not clocked in" is worse
// than a missed one, the INV-190 direction for a nudge.
//
// v1 limits, stated on the chip's tooltip: shift hours and PTO are NOT
// checked — a rep on a day off who opens the app reads as active, which is
// true. Gating on the rep's schedule/PTO is a logged follow-on.
const PRESENCE_CACHE_PREFIX = 'presence_v1:';
const PRESENCE_TTL_SEC = 1800;   // ~30 min — the window the chip's tooltip names
// 25post B8 (operator 2026-10-16) — the in-app idle alert. A second stamp of
// the same gesture time that outlives the 30-minute presence window (the
// cache's six-hour ceiling), so the manager view can say how LONG a clocked-in
// rep has been idle; and the threshold, in minutes of no app activity and no
// punch, scheduled breaks excluded.
const PRESENCE_LAST_PREFIX = 'presence_last_v1:';
const PRESENCE_LAST_TTL_SEC = 21600;
const IDLE_ALERT_MIN = 30;
// 26post R17 (operator 2026-12-08) — the unusual-punch flags on Team Punches:
// MANAGER-ONLY (never on a rep's pay statement), for the Philippines team's app
// punches only (empIsPhTeam_). Shipped to the page as `flagRules`, so no client
// carries a copy of a threshold (g131). Minutes, except the hours one.
const PUNCH_FLAG_RULES = {
  earlyLateMin: 15,       // a clock-in or clock-out this far before or after the scheduled start / end
  longLunchGraceMin: 5,   // a lunch longer than the scheduled lunch by more than this
  dayDiffMin: 60,         // a day this much shorter or longer than the scheduled shift less its lunch
  noLunchHours: 8.5,      // a day this long with no break pair punched (26post R18 offers one)
  activityGapMin: 30,     // app activity starting, or going on, this long away from the clock-in / out
  suggestLunchMin: 30,    // 26post R18: the lunch offered on a no-lunch day, which a manager confirms
};
// 25post round 12 E2 (operator 2026-10-28) — the app-activity RECORD. Each
// presence ping (a real gesture, at most one per window per
// PRESENCE_MIN_GAP_MS on the client) also appends [time, empId, ms] to this
// ADP-sheet tab; the manager's Day Edit charts a day of it in
// ACTIVITY_BLOCK_MIN blocks and offers the first / last ping as a suggested
// Clock In / Clock Out. Ids and times only — no page, no content. Rows past
// ACTIVITY_LOG_DAYS go in the nightly diagnostics purge.
const ACTIVITY_LOG_TAB = 'ActivityLog';
// AC1 (operator 2026-11-11): a row also carries how many clicks and
// keystrokes fell in each 10-minute block since the window's last send —
// COUNTS ONLY, never what was typed or clicked ("29123456c3k12", the block
// number since the epoch). Kind is '' for a ping (a gesture: presence and a
// first/last time) and 'counts' for the flush a window sends after a pause,
// which stamps no presence and is never read as a ping.
const ACTIVITY_LOG_HEADERS = ['Timestamp', 'EmpId', 'Ms', 'Counts', 'Kind'];
const ACTIVITY_COUNTS_KIND = 'counts';
const ACTIVITY_COUNTS_MAX_ENTRIES = 48;     // one send's blocks — 8 hours, far past any real gap
const ACTIVITY_COUNTS_MAX_PER_BLOCK = 5000; // a block's clicks (or keys) past this are not a person
const ACTIVITY_COUNTS_MAX_AGE_MS = 6 * 3600000;   // a block older than this when it arrives is dropped (a laptop asleep overnight)
// FS3 (cycle 26): the most ActivityLog rows ONE person may add in one
// 10-minute block, pings and counts rows together. A window sends at most one
// ping per gap and one counts row per two-minute pause — six a block at the
// very most — so this is five windows at that ceiling, plus margin. Past it
// the sender is not a person at a keyboard, and the tab must not grow by it.
const ACTIVITY_ROWS_MAX_PER_BLOCK = 40;
const ACTIVITY_ROWS_PREFIX = 'act_rows_v1:';
const ACTIVITY_ROWS_TTL_SEC = 1200;   // two blocks — the key names its block, so it only has to outlive it
// Batch G (operator 2026-11-02 — "condense, archive condensed, then delete"):
// each night every FINISHED day's pings become ONE ActivitySummary row per rep
// (the day's 10-minute map included, so Day Edit draws it unchanged), kept
// indefinitely; the raw pings are then kept only ACTIVITY_LOG_DAYS (was 60),
// and never purged before their day is summarised. The purge has its own
// per-run budget, apart from DIAG_PURGE_MAX_ROWS_PER_RUN, so the busiest tab
// cannot starve the others.
// F30 (cycle 26): an ActivityLog row that could not be written is counted here
// — {count, firstMs, lastMs, lastError} — because the append is best-effort
// and its failure reached only console.warn: the day then read "No app
// activity recorded". Read by Automation Health (while the latest failure is
// inside ACTIVITY_LOG_FAIL_RECENT_MS) and by the two activity views (for a day
// the failures touch). Auto-managed; delete to reset.
const ACTIVITY_LOG_FAIL_PROP = 'ACTIVITY_LOG_FAILS';
const ACTIVITY_LOG_FAIL_RECENT_MS = 48 * 3600000;
const ACTIVITY_LOG_DAYS = 14;
const ACTIVITY_LOG_PURGE_MAX_PER_RUN = 6000;
const ACTIVITY_SUMMARY_TAB = 'ActivitySummary';
// AC1: Counts is the day's clicks and keystrokes per block ("48c12k40", the
// block of the rep's day); a row condensed before AC1 has none, and draws on/off.
const ACTIVITY_SUMMARY_HEADERS = ['Date', 'EmpId', 'Timezone', 'Pings', 'First', 'Last', 'ActiveMin', 'Blocks', 'CondensedAt', 'Counts'];
const ACTIVITY_SUMMARY_TEXT_IDX = [0, 1, 2, 4, 5, 7, 8, 9];   // g144: a date, an "08:05" and the block string read back as written
const ACTIVITY_BLOCK_MIN = 10;
// 25post round 12 E2 (b) (operator 2026-10-28) — DRIVING distance for a
// radius rule. Apps Script's built-in route lookup (Maps.newDirectionFinder,
// no key, no billing) counts against the DEPLOYER's daily "Map Direction
// query" quota (documented 10,000 a day on Workspace, rolling), so every
// rep's lookup is the deployer's. The app keeps its own count over the last
// 24 hours in ROUTE_LOOKUP_PROP and stops at ROUTE_LOOKUP_CAP — 2,000 under
// Google's — after which (or on any failure) a check falls back to the
// straight line and says so. Only warehouses already within the limit in a
// straight line are looked up (a straight line over it is a certain no),
// nearest first, at most OOP_DRIVE_MAX_LOOKUPS per check.
const ROUTE_LOOKUP_CAP = 8000;
const ROUTE_LOOKUP_PROP = 'ROUTE_LOOKUPS_24H';
const OOP_DRIVE_MAX_LOOKUPS = 3;
const EXPORT_INFERRED_LIST_MAX = 50;   // the inferred punches an export names beside its link / in its email
// M1 (operator 2026-11-11): an intake form's time (first input to send) rides
// its call note as completionSeconds; a time outside these bounds is not a
// call (a form left open overnight, a resend) and is not counted as timed.
const METRICS_INTAKE_TIMED_MIN_SEC = 30;
const METRICS_INTAKE_TIMED_MAX_SEC = 7200;
const ACTIVITY_PING_GAP_MIN = 10;   // = the client's PRESENCE_MIN_GAP_MS (pinned): a ping is a sample, at most one per window per gap
const CN_PIN_LIMIT = 3;  // max personal pins per rep — keeps the pinned tray a focus tool, not a second inbox
// ── Tag-trend analytics (#5 — manager Admin "Tag Trends" panel) ─────────────
// Turns the same per-rep tag scan the taxonomy uses into a weekly time series
// so a manager can see which issue types are spiking. Manager-gated, read-only,
// cached, PHI-free (tags + dates only). The week-bucketing math is factored
// into the pure cnTrendWeekStarts_ / cnTagTrendsFromEvents_ (Node-pinned).
const CN_TAG_TRENDS_CACHE_KEY = 'cn_tag_trends_v1';
const CN_TAG_TRENDS_CACHE_TTL = 300;   // 5 min — same cadence as the taxonomy
const CN_TAG_TRENDS_WEEKS = 12;        // trailing window
const CN_TAG_TRENDS_TOPK = 12;         // top tags by total (bounds payload + chart)
const CN_ARCHIVED_TAGS_PROP = 'CN_ARCHIVED_TAGS';
// ── Client-side error beacon (#1, INV-150) ──────────────────────────────────
// The field-blindness gap: a throwing client render or a rejected promise
// chain used to surface NOWHERE — the rep sees a dead button, the operator
// sees nothing (the M-1 class shipped exactly this way for two cycles). The
// shell's window.onerror / unhandledrejection hook (script_core.html) posts
// exception METADATA here; the rows surface in the Automation Health panel.
// PHI-SAFE BY CONSTRUCTION: a row carries the exception message/stack + the
// active view key ONLY — never form-field values, note content, or DOM text
// (the client hook reads only the error event, and both sides truncate).
const CLIENT_ERRORS_TAB = 'ClientErrors';
const CLIENT_ERR_MSG_MAX = 400;
const CLIENT_ERR_STACK_MAX = 1500;
const CLIENT_ERR_RATE_MAX_PER_HOUR = 20;  // per rep — a render loop can't flood the tab
const CLIENT_ERR_SCAN_MAX = 2000;         // health-panel tail-scan bound (INV-13 spirit)
const CLIENT_ERR_WINDOW_DAYS = 7;
// ── Pre-pilot observability (operator 2026-08-13): IMMEDIATE spike alert ────
// The ClientErrors tab was panel-only — a pilot rep hitting errors was
// invisible until the operator happened to open Admin → Automation Health.
// This sends managers ONE branded email when errors SPIKE (an org-wide count
// threshold inside a rolling window), cooldown-deduped so a bad hour can't
// flood inboxes. The threshold is what preserves INV-150's original
// "deliberately not pushed" rationale — a single benign browser quirk still
// never emails anyone; a burst that means real breakage does, immediately.
const CLIENT_ERR_ALERT_MIN = 5;                 // org-wide errors in the window
const CLIENT_ERR_ALERT_WINDOW_SEC = 3600;       // rolling ~1h counter
const CLIENT_ERR_ALERT_COOLDOWN_SEC = 6 * 3600; // at most one alert email per 6h
const CLIENT_ERR_PROBLEM_MIN = 10;              // 24h count that trips the health dot/digest
// ── Pre-pilot observability: view-usage telemetry (operator 2026-08-13) ─────
// "What parts of the web app are priorities" needs DATA, and the app had none:
// the AuditLog records state-changing actions and KbViews records article
// opens, but nothing recorded which TABS reps actually spend time in. The
// client fires a throttled, fire-and-forget beacon on each tab enter (the
// kbRecordView posture — PHI-free row: timestamp, empId, tab key, full/compact)
// into a ViewUsage tab in the ADP spreadsheet; the Admin Overview renders the
// aggregate. View-as previews are SKIPPED client-side so an admin exploring
// roles doesn't pollute the numbers.
const VIEW_USAGE_TAB = 'ViewUsage';
const VIEW_USAGE_RATE_MAX_PER_HOUR = 120;   // per rep — navigation, not a firehose
const VIEW_USAGE_SCAN_MAX = 8000;           // stats tail bound (INV-13 spirit)
// Boot-timing beacon (operator 2026-09-04 — "can the app be pre-warmed
// before each shift?"). Nothing measured which phase of a cold start a rep
// actually waits on, so a warm-up would have been a guess. The client's boot
// send now carries three durations — `shell` (navigation start → shell painted
// after getEmployeeState), `state` (the getEmployeeState round trip alone) and
// `view` (navigation start → the landing view's FIRST real data paint) — as a
// JSON cell on the SAME ViewUsage row (no second endpoint, no second row).
// Bounded per value so a garbage client cannot skew the medians.
const VIEW_USAGE_WIDTH = 5;
const VIEW_USAGE_TIMING_MAX_MS = 300000;   // five minutes — beyond that it is not a boot, it is a stall
const VIEW_USAGE_TIMING_KEYS = ['shell', 'state', 'view'];
// ── Diagnostics retention (cycle-18 F11 follow-on, 2026-09-11) ─────────────
// ViewUsage + ClientErrors were the ONLY two growing stores with no retention
// tier — append-only diagnostics that nothing aged out, and neither surfaced
// in Storage Health, so the "trim manually" obligation lived only in CLAUDE.md.
// Two independent windows (Script Property first, then CONFIG — the
// FORM_DATA_RETENTION_DAYS shape), both DISABLED by default, a single daily
// trigger. The rows are PHI-free by construction (INV-150 / the observability
// KDD): the delete is irreversible, never a PHI question — but it is still a
// top-level trigger handler reachable via google.script.run, so it carries the
// INV-44 gate, the INV-01 lock, and a counts-only audit row (the INV-161
// liveness heartbeat). It reads with getSheetByName (never provisions — a
// missing tab means nothing was ever recorded) and is bounded per run so a
// large first enable drains over successive nights (the INV-153/F3 bound).
const VIEW_USAGE_RETENTION_PROP = 'VIEW_USAGE_RETENTION_DAYS';
const CLIENT_ERR_RETENTION_PROP = 'CLIENT_ERR_RETENTION_DAYS';
const DIAG_PURGE_MAX_ROWS_PER_RUN = 2000;   // across all three tabs (G3 added DigestDeliveries), oldest first
// Audit actions written by the automation jobs. Purges write a row only when
// retention is enabled (a disabled purge returns before the audit write), and
// AdpExportAuto only fires at period end — the client captions each
// accordingly so "never seen" isn't misread as "broken".
const AUTOMATION_AUDIT_ACTIONS = [
  'CallNotesReconcile', 'AdpExportAuto', 'FormDataPurge', 'CallNotesPurge',
  'CallNotesArchive', 'CallNotesArchivePurge', 'TimesheetArchive',
  'PtoAccrualCredit', 'QaReviewPurge', 'DiagnosticsPurge',
  'QaAudioCleanup', 'DeptRequestAutoClose', 'CoachingAudioCleanup',
];
const AUTOMATION_SYNCFAIL_WINDOW_DAYS = 30;
// A1 (cycle 22) — the per-job RUN LEDGER. Liveness used to read only the last
// CN_AUDIT_MAX_SCAN AuditLog rows, so the monthly accrual row scrolled out of
// that window within days of the 1st (a daily false "has not run this month")
// and a dead daily job went SILENT the moment its last row scrolled out.
// writeAuditLog_ stamps the job's run on every automation audit row.
// Script Property consolidation (operator 2026-11-02): the stamps share ONE
// property, AUTOMATION_RUNS = {action: {ts, notes}}, written under the A8
// user lock (the same serialisation as AUTOMATION_LAST_ERRORS), where each job
// used to own an AUTOMATION_RUN_<action> key — ten keys the Apps Script editor's
// Script Properties page had to list. The per-action keys are LEGACY: read
// beside the ledger (the newer stamp wins) until
// moveLedgersOutOfScriptProperties() folds them in and deletes them.
// Auto-managed; delete the ledger to forget every job's last run.
const AUTOMATION_RUN_LEDGER_PROP = 'AUTOMATION_RUNS';   // not 'AUTOMATION_RUN_…': no prefix scan can mistake it for a legacy key
const AUTOMATION_RUN_PROP_PREFIX = 'AUTOMATION_RUN_';   // legacy keys only — never written
// S7 (cycle 22) — who has been offboarded, lowercased, newest last. Offboarding
// clears the roster EMAIL cell, so afterwards nothing on the roster can say an
// address in MANAGER_EMAILS / ADMIN_EMAILS belongs to someone who left; the
// managerSource detector keys on this list instead. Auto-managed (capped at
// OFFBOARDED_EMAILS_MAX, oldest dropped first); re-onboarding the same address
// clears the flag by itself (the detector ignores an address back on the roster).
const OFFBOARDED_EMAILS_PROP = 'OFFBOARDED_EMAILS';
const OFFBOARDED_EMAILS_MAX = 100;
// Follow-up to S7 (cycle 22): who last ran installAutomationTriggers, and when
// ({email, at}). Installable triggers run AS their installer and stop when that
// account is disabled, so offboarding the installer silently stops every job.
// Stamped by the installer; read by the triggerOwner detector. Auto-managed.
const AUTOMATION_TRIGGER_OWNER_PROP = 'AUTOMATION_TRIGGER_OWNER';
// INV-478 (seams audit 2026-12-07): the scheduled jobs that are right only when
// the triggers RUN AS the deploying account — each reads or changes the mailbox
// of the account it runs as, and the mail it is about reaches the DEPLOYER's
// (the app sends as the deployer, and replies come back to it). A pin derives
// this list from every trigger handler that reaches Gmail; the triggerRunsAs
// detector names it when the recorded runs-as account is not the deployer.
const TRIGGER_RUNS_AS_DEPLOYER = {
  scanDeptRequestReplies: 'the Dept Request reply scan reads the department replies, which come back to the deploying mailbox',
  autoAssignSpanishThreadsScheduled: 'Spanish auto-assign reads the Spanish inbox threads in the deploying mailbox',
  sendSpanishEscalationDigest: 'the Spanish escalation digest reads the Spanish inbox threads in the deploying mailbox',
  removeExpiredQaAudio: 'the QA audio clean-up removes recording pieces, which are stored in the deploying mailbox (26post QA-R2)',
  removeExpiredCoachingAudio: 'the coaching recording clean-up removes recording pieces, which are stored in the deploying mailbox (28post Batch D)',
};
// 25post (operator 2026-10-16) — when each liveness check was FIRST WATCHED:
// {'digest:<key>' | 'job:<action>': ms}. A digest added by a deploy, or a job a
// deploy or a setting newly enables, was judged from the trigger install (or
// the AuditLog window) — so the morning of a deploy, the new Spanish escalation
// digest and the newly always-on diagnostics purge both read "the trigger may
// be missing" before either had had a slot to run in. Absence now counts only
// from the later of the install and the first watch. A key leaves the map when
// its job is no longer checked, so re-enabling one starts a fresh window; the
// first write seeds every key with the install time, so shipping this masks
// nothing that was already watched. Auto-managed; delete it to re-seed.
const AUTOMATION_WATCH_SINCE_PROP = 'AUTOMATION_WATCH_SINCE';
// 25post (operator 2026-10-16, team rollout) — a rep's note saves are
// serialised on a LEASE for that rep's Sheet, not on the one project
// ScriptLock: two reps saving at once no longer queue behind each other, and
// a note save no longer holds up a punch. Apps Script has no lock per
// resource here (the web app runs as one user and is bound to no document, so
// the user and document locks are useless), so the lease is a Script Property
// `CN_REP_LEASE_<sheetId>` = {token, until}, taken and checked under the
// ScriptLock for a few milliseconds. Every writer that holds the ScriptLock
// and touches a rep's Sheet (manager actions, the email senders, the form
// submit, the tag transforms, the nightly archive / purge / reconcile) waits
// for that rep's lease first (`getCallNotesSheetForWrite_`). A lease outlives
// a killed execution by at most CN_REP_LEASE_MS; a save waits at most
// CN_REP_LEASE_WAIT_MS for one, the same 15 seconds the ScriptLock gave it.
const CN_REP_LEASE_PREFIX = 'CN_REP_LEASE_';
const CN_REP_LEASE_MS = 60000;
const CN_REP_LEASE_WAIT_MS = 15000;
const CN_REP_LEASE_POLL_MS = 200;
// FU1 (cycle 26): a leased save refuses to WRITE once less than this much of
// its lease is left (cnAssertLeaseLive_) — it can no longer be sure the Sheet
// is still its own. A healthy save writes within a second or two of taking a
// 60-second lease.
const CN_REP_LEASE_GUARD_MS = 10000;
// F42 (cycle 26): how long a writer that HOLDS the ScriptLock waits for a
// rep's note-save lease before it refuses by name (getCallNotesSheetForWrite_).
// Under the 15 s every other waiter gives the ScriptLock — so they outlast the
// wait — and far past a healthy save (a second or two).
const CN_REP_LEASE_HOLDER_WAIT_MS = 8000;
// F42: the Scratchpad's own lease — `CN_SCRATCH_LEASE_<sheetId>`, the same
// {token, until} shape, present only while a Scratchpad save or page change
// runs. It replaced the USER lock, which is one lock for every rep (the web
// app runs as the deployer). FU2: that same fact makes the user lock a usable
// MUTEX — the Scratchpad lease's check-and-set (a few milliseconds) is taken
// under it, so a pad save never waits on, or fails with, the project lock.
const CN_SCRATCH_LEASE_PREFIX = 'CN_SCRATCH_LEASE_';
const SCRATCHPAD_LEASE_TIMEOUT_MSG = 'Your scratchpad is still saving from another window — try again in a moment.';
// 25post — Admin → System's daily email-quota line warns at or below this many
// recipients left (MailApp.getRemainingDailyQuota; ~1,500 a day on Workspace).
const MAIL_QUOTA_WARN_REMAINING = 300;
// The two gate lists offboarding edits. An address is REMOVED from each, except
// when it is the list's LAST entry: an empty ADMIN_EMAILS makes EVERY manager an
// admin (empIsAdmin_), and an empty MANAGER_EMAILS stops every trigger handler
// (assertManagerCaller_) — so the removal is refused and named instead.
const OFFBOARD_GATE_LISTS = ['MANAGER_EMAILS', 'ADMIN_EMAILS'];
// ── Per-JOB liveness, derived rather than accumulated (Gap4 / INV-186) ───────
// automationProblems_ grew one hand-written check per SIGNAL, so a job added
// later got an audit row and no alarm: only CallNotesReconcile was ever checked
// for staleness, while the PTO accrual credit — which writes leave BALANCES —
// failed to nobody (F4). This table is the derivation instead.
//
// The `enabled` predicate is the load-bearing part, and it is INV-186 in code:
// "before toning a health indicator off a count, ask what that count reads on a
// healthy production system". Most of these jobs legitimately write NO audit row
// on a correctly-configured deployment (retention disabled, no accruing reps), so
// a bare staleness check would nag every such deployment forever. A job whose
// `enabled()` is false is simply not checked.
//
// `cadence` is 'daily' (expect a row every run) or 'monthly' (expect one per
// calendar month, in arrears — see INV-194). AdpExportAuto is DELIBERATELY
// ABSENT: it fires only at a pay-period boundary, so neither cadence describes
// it, and a check that is wrong most of the month is worse than none.
const AUTOMATION_JOB_CHECKS = [
  { action: 'CallNotesReconcile', label: 'nightly Sheets reconcile',
    cadence: 'daily', staleHours: 30, enabled: function () { return true; } },
  // 25post: `ranAt` is when the job last RAN, row or no row — the reconcile
  // stamp is rewritten on every path. A run this month that wrote no credit row
  // is not a missing trigger, and the line says what it is instead (g142).
  { action: 'PtoAccrualCredit', label: 'monthly PTO accrual credit',
    cadence: 'monthly', graceDays: 3,
    enabled: function () { return !!getFlag_('enablePtoTracking') && rosterHasAccruingRep_(); },
    ranAt: function () { const r = readAccrualReconcile_(); return (r && Number(r.at)) || null; },
    noRowHint: function (thisMonth) {
      const m = /^(\d{4})-(\d{2})$/.exec(String(thisMonth || ''));
      const prev = m ? (+m[2] === 1 ? (+m[1] - 1) + '-12' : m[1] + '-' + String(+m[2] - 1).padStart(2, '0')) : 'last month';
      return 'it credits a month only when one is owed. Check each accruing rep\'s AccruedThrough (Employees column R) — ' +
        'a blank cell is seeded without crediting — and run previewPtoAccruals(\'' + prev + '\') from the editor to see what ' + prev + ' earns';
    } },
  { action: 'TimesheetArchive', label: 'Timesheet cold-archive',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return getTimesheetArchiveDays_() > 0; } },
  { action: 'CallNotesArchive', label: 'call-note cold-archive',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return getNoteArchiveDays_() > 0; } },
  { action: 'CallNotesPurge', label: 'call-note retention purge',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return getNoteRetentionDays_() > 0; } },
  { action: 'CallNotesArchivePurge', label: 'archived-note purge',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return getArchiveRetentionDays_() > 0; } },
  { action: 'FormDataPurge', label: 'form-data retention purge',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return getFormRetentionDays_() > 0; } },
  { action: 'QaReviewPurge', label: 'QA review-record retention purge',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return qaReviewRetentionDays_() > 0 && qaStoreConfigured_(); } },
  // 26post QA-R2: the stored-audio clean-up writes its row every night the QA
  // store is configured — a night with nothing to remove is still a run.
  { action: 'QaAudioCleanup', label: 'QA stored-audio clean-up',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return qaStoreConfigured_(); } },
  // 28post Batch D: writes its row every night the HR store is configured.
  { action: 'CoachingAudioCleanup', label: 'coaching recording clean-up',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return hrDocsConfigured_(); } },
  // 28post Batch A: writes its row every night the setting is on.
  { action: 'DeptRequestAutoClose', label: 'closing Dept Requests nobody answered',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return drAutoCloseDays_().days > 0; } },
  // G3 (cycle 25 E1): the digest delivery log always has a window, so this
  // purge runs (and writes its row) every night on every deployment.
  { action: 'DiagnosticsPurge', label: 'diagnostics retention purge (ViewUsage / ClientErrors / DigestDeliveries)',
    cadence: 'daily', staleHours: 30,
    enabled: function () { return true; } },
];
// A trigger handler that CATCHES its own error reports failure to nobody:
// Apps Script's own failure email fires on a THROW, not on a returned error
// object (F4). Each such job stamps its last error here and clears it on a
// clean run, so the panel and the daily digest can see it.
const AUTOMATION_ERROR_PROP = 'AUTOMATION_LAST_ERRORS';
// FO-28-7 (operator 2026-12-11): the periods whose AUTOMATED payroll export
// failed and has not been exported since — {"<cycle>|<start>..<end>": {at,
// message}}. The daily export check keeps ending `failed` while one is here; a
// manual export that covers the period (or a later automated success) takes
// it out. Auto-managed; capped, so it never nears a property's size limit.
const EXPORT_OWED_PROP = 'EXPORT_FAILED_PERIODS';
const EXPORT_OWED_MAX = 12;
// Cycle 23 (4a follow-ons) — the AUTOMATION_LAST_ERRORS key each digest
// heartbeat's job stamps its failure under. A job that FAILED withholds or
// ages its heartbeat, and the stale line used to blame the trigger ("may be
// disabled") beside a stamp saying the job had just run and failed — g142.
// With this map the stale line names the failure instead.
const DIGEST_ERROR_KEYS = {
  eod: 'CallNotesEodDigest', urgent: 'CallNotesUrgentDigest', weekly: 'CallNotesWeeklyDigests', trainingOverdue: 'TrainingOverdueDigest',
  deptReqReminder: 'DeptRequestReminderDigest', managerBrief: 'ManagerDailyBrief', coachingRecap: 'CoachingRecapDigest',
  spanishAutoAssign: 'SpanishAutoAssign', deptReplyScan: 'DeptReplyScan', missedPunch: 'MissedPunchAlerts',
  exportCheck: 'DailyExportCheck', automationHealth: 'AutomationHealthDigest',
  spanishEscalation: 'SpanishEscalationDigest',   // E4 (cycle 25, G5)
  payWeek: 'PayWeekReminders',   // P1 (operator 2026-11-05)
  cdrWarm: 'CdrCacheWarm',   // PF1 (operator 2026-11-09)
  teamBadges: 'TeamBadges',   // 28post Batch 9
};
// The human label for a stamped key that has no AUTOMATION_JOB_CHECKS row (a
// tabled key takes the table's label). ONE map, shipped on each stamp by
// computeAutomationHealth_, so the digest, the dot and the System tab never
// show a raw key — and the client keeps no copy of its own to drift.
const AUTOMATION_ERROR_LABELS = {
  CallNotesEodDigest: 'End-of-day unresolved-flag reminders',
  CallNotesUrgentDigest: 'Urgent-flag digest', CallNotesWeeklyDigests: 'Weekly call-notes digests',
  TrainingOverdueDigest: 'Training-overdue digest', DeptRequestReminderDigest: 'Dept-request SLA reminder',
  ManagerDailyBrief: 'Manager daily brief', CoachingRecapDigest: 'Weekly coaching recap',
  SpanishAutoAssign: 'Spanish Inbox auto-assign', DeptReplyScan: 'Dept Request reply scan',
  MissedPunchAlerts: 'Daily missed-punch alerts', DailyExportCheck: 'Daily ADP export check',
  AutomationHealthDigest: 'Automation-health failure digest',
  OpenPunchCheck: 'Daily open-punch check',
  NightlySelfTest: 'Nightly self-test',   // ST2 (cycle 25 E1): every job records an outcome now
  SpanishEscalationDigest: 'Spanish Inbox escalation digest',   // E4 (cycle 25, G5)
  PayWeekReminders: 'Pay-week timesheet reminders',   // P1
  CdrCacheWarm: 'Dashboard call-data read-ahead',   // PF1
  TeamBadges: 'Team badges',   // 28post Batch 9
};
// ── ST2 (cycle 25 E1): ONE run-outcome contract for every automation job ──
// Every installable-trigger job — the standalone TARGETS and every handler a
// TRIGGER_GROUPS dispatcher runs — ends through runAutomationJob_, which
// records the outcome its body RETURNS under the job's AUTOMATION_LAST_ERRORS
// key. The F4/F5 class (a job that caught a failure, or skipped a rep Sheet,
// and then cleared its key or returned without a word) was closed one job at a
// time across four cycles; here it is one rule, and a body cannot record by
// hand (pinned: the stamp/clear primitives have no other callers).
//   ok      — the run did its job (a disabled job is an ok run) → clears
//   idle    — a run that did nothing and therefore proves nothing (an hour
//             matching no rep's EOD hour, outside business hours, no manager
//             recipients) → neither stamps nor clears
//   partial — it ran, but part of it did not (a skipped rep Sheet, one of two
//             queues unreadable, some sends failed) → stamps, names the skipped
//   failed  — nothing it exists to do happened → stamps
// A body that returns no valid outcome is itself recorded as failed.
const AUTOMATION_OUTCOME_STATUSES = ['ok', 'idle', 'partial', 'failed'];
const AUTOMATION_OUTCOME_SKIPPED_MAX = 20;   // names kept on a stamp — the message carries the count
// ── G3 (cycle 25 E1): the digest delivery log ────────────────────────────
// One row per manager per digest run — sent, suppressed (it rode the daily
// brief), failed or empty (nothing to report) — so "did my digest go out, and
// why not" has an answer without reading the Logger. PHI-FREE BY CONSTRUCTION:
// the recipient is a staff address, the digest a heartbeat key, the reason a
// fixed phrase or a send error; never note, patient or request content. Rows
// older than DIGEST_DELIVERY_RETENTION_DAYS are removed by the nightly
// diagnostics purge (purgeOldDiagnostics), which is therefore always enabled.
const DIGEST_DELIVERIES_TAB = 'DigestDeliveries';
const DIGEST_DELIVERY_HEADERS = ['Timestamp', 'Digest', 'Recipient', 'Status', 'Items', 'Reason'];
const DIGEST_DELIVERY_STATUSES = ['sent', 'suppressed', 'failed', 'empty', 'off'];   // 26post N: 'off' — the recipient turned this email off
const DIGEST_DELIVERY_RETENTION_DAYS = 90;
const DIGEST_DELIVERY_SCAN_MAX = 4000;    // the Admin view's tail bound (INV-13 spirit)
const DIGEST_DELIVERY_VIEW_DAYS = 14;     // the Admin view's default window
const DIGEST_DELIVERY_REASON_MAX = 200;
// E1 follow-ups (cycle 25, operator 2026-10-15): every AUTOMATED mail is logged,
// not only the manager digests — the rep- and agent-facing reminders and the two
// alerts too. ONE map names every key the log is written under (pinned against
// every logDigestDelivery_ literal in the server) and ships with the Admin read,
// so the panel keeps no label copy of its own. The manager digests reuse their
// heartbeat keys; a mail with no heartbeat of its own gets a key here.
const DIGEST_DELIVERY_LABELS = {
  weekly: 'Weekly training/review digests', urgent: 'Urgent-flag digest', managerBrief: 'Manager daily brief',
  trainingOverdue: 'Training-overdue digest', deptReqReminder: 'Dept-request SLA reminder',
  automationHealth: 'Automation-health failure digest', missedPunch: 'Missed-punch summary (to managers)',
  eod: 'End-of-day flag reminder (to the rep)', coachingRecap: 'Weekly coaching recap (to the agent)',
  missedPunchRep: 'Missed clock-out reminder (to the rep)', trainingOverdueRep: 'Overdue-documents reminder (to the employee)',
  selfTest: 'Nightly self-test failure alert', clientErrSpike: 'Client-error spike alert',
  spanishEscalation: 'Spanish Inbox escalation digest',   // E4 (cycle 25, G5)
  payWeek: 'Pay-week timesheet reminder (to the rep)',   // P1
  formSubmission: 'Filled-in form notice (to the sender)',   // Cycle 28 F79(b)
};
// A delivery row that could not be WRITTEN is counted here — {count, firstMs,
// lastMs, lastError} — and the Admin panel says so for a failure inside its
// window, so a missing row is never read as "nothing was sent". Auto-managed;
// delete the property to reset the count.
const DIGEST_DELIVERY_FAIL_PROP = 'DIGEST_DELIVERY_LOG_FAILS';
// F34 (Cycle 28): the counter also reaches the health dot and the failure
// digest while its latest failure is this recent — the panel was its only reader.
const DIGEST_DELIVERY_FAIL_RECENT_MS = 48 * 3600000;
// Cycle 28 F79(a): a clean EOD hour clears the EOD digest's stamped failure
// only this long after it — the failed timezone's own next hour, a day later
// (23, not 24, for the hourly trigger's jitter). The team's timezones are at
// most about 14 hours apart, so no other timezone's hour gets this far.
const EOD_CLEAR_AFTER_HOURS = 23;
// 26post N (operator 2026-12-09) — each person chooses which automated emails
// they are sent, by type. The in-app notice is always on, so turning an email
// off never hides the thing it was about: each type names where it still shows.
// Documents to sign and coaching are always emailed (the operator's decision),
// and so are the app's own alarms. Stored on the ADP sheet's NotifyPrefs tab —
// one row per person, the types they turned OFF (a missing row is "all on");
// PHI-free: an address, type keys and a time.
const NOTIFY_PREFS_TAB = 'NotifyPrefs';
const NOTIFY_PREFS_HEADERS = ['Email', 'EmailOff', 'UpdatedMs'];
const NOTIFY_PREFS_CACHE_KEY = 'notify_prefs_v1';
const NOTIFY_PREFS_CACHE_SEC = 600;
const NOTIFY_OFF_REASON = 'turned off by the recipient';
// `for`: who is offered the switch — 'all', 'manager' (isManager) or 'spanish'
// (canSeeSpanishInbox_). Every optional key is read by at least one sender, and
// every sender of an automated email either asks for its key or is named on
// NOTIFY_ALWAYS — both pinned (derived from the server's appSendMail_ calls).
const NOTIFY_EMAIL_TYPES = [
  { key: 'adjustDecision', for: 'all', label: 'Your punch adjustment was approved or denied', inApp: 'Time / PTO — your adjustment requests' },
  { key: 'timeOffDecision', for: 'all', label: 'Your time-off request was decided', inApp: 'Time / PTO — your requests' },
  { key: 'missedPunchRep', for: 'all', label: 'You did not clock out yesterday', inApp: 'the Dashboard and Time / PTO' },
  { key: 'payWeek', for: 'all', label: 'Check your timesheet before the pay week closes', inApp: 'Time / PTO — the pay statement' },
  { key: 'trainingAssigned', for: 'all', label: 'New training assigned to you', inApp: 'Training — My Training' },
  { key: 'formSubmission', for: 'all', label: 'A form you sent was filled in', inApp: 'Call Notes — Sent Forms' },
  { key: 'eod', for: 'all', label: 'End of day: your action notes still open', inApp: 'Call Notes — Log and History' },
  { key: 'spanishAssigned', for: 'spanish', label: 'Spanish Inbox requests assigned to you', inApp: 'the Spanish Inbox and Needs you' },
  { key: 'adjustRequests', for: 'manager', label: 'A rep asked for a punch adjustment (and the older-date alert)', inApp: 'Manage Time — Needs you' },
  { key: 'missedPunch', for: 'manager', label: 'Missed clock-outs, the morning summary', inApp: 'Manage Time — Missed clock-outs' },
  { key: 'trainingQuestion', for: 'manager', label: 'A rep asked a training question', inApp: 'Team Notes' },
  { key: 'escalation', for: 'manager', label: 'A rep on your team escalated a call note to you', inApp: 'Call Notes — Log, under Escalated' },
  { key: 'flagDigests', for: 'manager', label: 'The urgent-note digest and the weekly training and review digests', inApp: 'Team Notes' },
  { key: 'trainingOverdue', for: 'manager', label: 'Your team\'s overdue training, documents, coaching and 1-on-1s', inApp: 'Training — Team Training, Issue Docs and Coaching' },
  { key: 'deptReqReminder', for: 'manager', label: 'Department requests past their target', inApp: 'Dept Requests' },
  { key: 'spanishEscalation', for: 'manager', label: 'Spanish Inbox requests past the escalation age', inApp: 'the Spanish Inbox' },
  { key: 'managerBrief', for: 'manager', label: 'The manager daily brief', inApp: 'the Dashboard — Needs you' },
];
// F30 (Cycle 28) — the ONE rule for what the manager daily brief stands in
// for: each stream's email type, the delivery-log key its standalone email is
// recorded under, and the brief sections that carry it. Three readers, no
// second list: the brief leaves a section out for a manager who turned its
// type off (briefForManager_); each standalone digest stands down only for a
// manager the brief reaches (briefStandDown_); and the settings page names
// these types from the payload (getMyNotifyPrefs), never a sentence of its own.
const BRIEF_NOTIFY_TYPE = 'managerBrief';
const BRIEF_STREAMS = [
  { type: 'flagDigests',     digest: 'urgent',          sections: ['urgent'] },
  { type: 'missedPunch',     digest: 'missedPunch',     sections: ['missed'] },
  { type: 'trainingOverdue', digest: 'trainingOverdue', sections: ['training', 'docs', 'coaching', 'oneOnOnes'] },
  { type: 'deptReqReminder', digest: 'deptReqReminder', sections: ['deptOverdue'] },
];
// Always emailed: shown on the page as such, with the reason. `senders` names
// the server functions that send them (the derived pin checks every automated
// sender is either typed or listed here).
const NOTIFY_ALWAYS = [
  { key: 'docs', for: 'all', label: 'Documents to sign, and their reminders', why: 'Always emailed — an HR document waits for your signature.',
    senders: ['notifyEmpDocIssued_', 'notifyEmpDocSigned_', 'sendEmployeeOverdueDocsEmail_'] },
  { key: 'coaching', for: 'all', label: 'Coaching items, acknowledgements and the weekly recap', why: 'Always emailed — coaching is part of your record.',
    senders: ['coachSendMail_'] },
  { key: 'formFailed', for: 'all', label: 'A form someone filled in could not be saved', why: 'Always emailed — what they typed is lost unless you send the form again.',
    senders: ['notifyRepOfFailedSubmission_'] },
  { key: 'system', for: 'manager', label: 'The app\'s own alarms — automation health, the self-test, error spikes, the payroll export', why: 'Always emailed — they say the app itself needs a look.',
    senders: ['clientErrSpikeAlert_', 'selfTestFailureEmail_', 'sendAutomationHealthDigest', 'installAutomationTriggers', 'sendAutomatedExport_'] },
];
const CN_EMAIL_PALETTE = {
  paperCard:    '#ffffff',
  paper:        '#f6f7f9',
  paper2:       '#f0f2f6',
  ink:          '#0f1623',
  muted:        '#3e4756',
  line:         '#dce0e7',
  accent:       '#0f8a52',      // console-redesign primary green
  accentSoft:   '#e4f5ec',
  accentDeep:   '#0b6e40',
  good:         '#0f8a52',      // aliased to accent (one editorial green)
  goodSoft:     '#e4f5ec',
  goodDeep:     '#0b6e40',
  warn:         '#b7791f',
  warnSoft:     '#fbf1d9',
  warnDeep:     '#8a4500',
  danger:       '#c13030',
  dangerSoft:   '#fce5e5',
  dangerDeep:   '#8a1f1f',
  // Email-only semantic borders + accents (2nd-pass email_styling.md). Keep
  // ALL email color on this palette rather than scattering inline literals —
  // that drift is exactly what these replace. Email-safe literal hex (no var()).
  accentBorder: '#abdfc4',
  dangerBorder: '#f3d4d4',
  warnBorder:   '#f0d9a8',
  info:         '#1e63b8',   // link (matches in-app --info)
  star:         '#b7791f',   // preferred-recommendation star (= warn)
  muted2:       '#737c8c',
  muted3:       '#a5acb8',   // N/A / faint
  navyTint:     '#eef2f7',   // navy-soft highlight (Resolution row, default banner)
  // UMS brand navy + pale-blue alternating-row tint. These match the legacy
  // dept-email aesthetic (closeOrderEmail.js, updateOrderEmail.js) so emails
  // sent from the new web app look continuous with the prior tooling.
  brand:        '#223b5d',
  brandSoft:    '#e6f2ff',
  // 25post B7 (operator 2026-10-16) — the intake mails' light-blue accent,
  // hand-resolved from the tokens: --info, --info-soft, --info-deep, and
  // --line-2 for the notes box.
  intakeAccent: '#1e63b8',
  intakeTint:   '#e1ecfa',
  intakeInk:    '#154980',
  lineStrong:   '#c3c9d3',
  logoUrl:      'https://cdn.jsdelivr.net/gh/robinchoudhuryums/marketing-images@main/UMS%20Presentation%20Logo.jpg',
};
/** Round-1 #8 follow-on — the NEUTRAL shared sender, dormant until configured
 *  (the WHATSNEW_KB_ID posture). Script Property `REP_SENDER_FROM` names a
 *  Gmail "Send mail as" alias of the DEPLOYING account (the operator creates
 *  it in Gmail settings first); when set AND registered, rep-initiated emails
 *  send from that address via GmailApp (which honors `from` for registered
 *  aliases — MailApp cannot). Validated against GmailApp.getAliases() so a
 *  typo'd/unregistered property FALLS BACK to the deployer identity with a
 *  console warning instead of throwing every send (fail-safe — a bad property
 *  can never break email). Cached per execution; any throw resolves to ''. */
let _repSenderFromResolved = null;
/* Operator 2026-09-03: "any email the app sends, BCC me". Script Property
 * MAIL_BCC_ALL — a comma-separated list; unset = no change. Applied in ONE
 * place (appSendMail_, which every automated sender now calls, plus
 * sendRepEmail_'s two branches) so none of the ~26 senders carries its own
 * copy of the rule. It APPENDS to a caller's bcc, never clobbers it; dedupes
 * case-insensitively against to/cc/bcc so a manager already addressed does
 * not get a second copy; a malformed entry is dropped; memoized per execution. */
let _mailBccAllCache = null;
/** What MAIL_BCC_ALL is currently doing, for the Admin System tab (F3,
 *  2026-09-09). The property is merged into EVERY email the app sends —
 *  intake PPD/PMD/PAP bodies carry full patient answers, department emails
 *  carry the patient name + TRX — and until this shipped it appeared NOWHERE
 *  in the app: not Admin, not Storage Health, not Automation Health, not the
 *  feature-flag surface. Its documented purpose is transient ("set it while
 *  testing, clear it after"), which is exactly the setting most likely to be
 *  left on, and a silent standing PHI copy is the kind of thing an audit
 *  finds rather than an operator remembers.
 *
 *  It REPORTS, it does not enforce. An address outside the deploying
 *  account's own domain is escalated to a blocking finding rather than
 *  dropped: silently discarding an address the operator deliberately typed
 *  would leave them believing they are getting copies they are not — a worse
 *  failure than the one being guarded (INV-187's direction). The domain comes
 *  from Session.getEffectiveUser(), the account that owns every store and
 *  sends every message, so there is no second copy of the org domain to
 *  drift from doGet's own check. `external` is null when that account cannot
 *  be read: unknown, never "all clear". */
// ════════════════════════════════════════════════════════════════════════════
//  SCRIPT PROPERTY SIZE GUARD (Batch Q, 2026-09-11)
//  Apps Script caps a Script Property VALUE at 9KB and the whole store at
//  500KB, and until this batch no code or doc accounted for either: the email
//  template caps alone (CN_EMAIL_TEMPLATE_LIMIT × CN_EMAIL_TEMPLATE_BODY_MAX)
//  admit ~200KB, so a validator could pass a blob the platform then refused
//  with an opaque "Argument too large" — after the audit row, or mid-write.
//  ONE writer for every JSON-blob property: `propSetBounded_`. Operator-edited
//  blobs REFUSE by name with nothing written (the INV-96 posture); auto-managed
//  blobs DEGRADE by name through a caller-supplied shrinker (a cache resets on
//  BYTES, a stamp map drops its oldest entry). Scalar writers (a day count,
//  a model key, a folder id, a generation counter) stay on setProperty and are
//  allowlisted BY NAME in the Q-1 pin with a reason each.
// ════════════════════════════════════════════════════════════════════════════
const PROP_VALUE_MAX = 9000;         // bytes — under the platform's 9KB per-value cap
const PROP_STORE_MAX = 500 * 1024;   // bytes — the platform's per-store cap
const PROP_WARN_PCT = 80;            // Storage Health warns past this share of either cap
/** The operator-edited JSON-blob properties whose editors show a budget —
 *  every key here is written through propSetBounded_ in refuse mode. */
const ADMIN_PROP_KEYS_ = ['CN_DEPARTMENT_EMAILS', 'CN_STATE_TAX_RATES', 'CN_UPDATE_SUGGESTIONS', 'CN_EMAIL_TEMPLATES',
  'CN_EXTERNAL_LINKS', 'CN_AUTO_TAG_RULES', 'DR_SLA_TARGETS', 'SPANISH_INBOX_MEMBERS', 'SHIFT_BREAK_SCHEDULES',
  'QA_SCORECARD_CRITERIA', 'QA_MEMBERS', 'CN_FEATURE_FLAGS', 'CN_ARCHIVED_TAGS', 'KPI_BANDS'];
// FormTokens tab schema
const FT = {
  TOKEN:0, FORM_TYPE:1, RECIPIENT_EMAIL:2, RECIPIENT_NAME:3,
  CREATED_AT:4, EXPIRES_AT:5, STATUS:6, PREFILL_DATA:7,
  CREATED_BY:8, NOTE_ID:9,
};
const FT_HEADERS = [
  'Token','FormType','RecipientEmail','RecipientName',
  'CreatedAt','ExpiresAt','Status','PrefillData',
  'CreatedBy','NoteId',
];
// FormSubmissions tab schema. Cols 6–10 added by the forms-hardening pass
// (tamper hash + stored consent + Certificate of Completion). TRAILING columns
// — existing 6-col rows read back with the new fields undefined, handled
// gracefully; freshly-provisioned sheets (e.g. the segregated FORMS_SS_ID)
// carry the full header. Same back-compat discipline as CN_HEADERS.
const FS = {
  TOKEN:0, FORM_TYPE:1, RECIPIENT_EMAIL:2, SUBMITTED_AT:3,
  FORM_DATA:4, SIGNATURE_DATA:5,
  SUBMISSION_HASH:6, CONSENT_VERSION:7, CONSENT_AT:8, OPENED_AT:9, CERTIFICATE:10,
};
const FS_HEADERS = [
  'Token','FormType','RecipientEmail','SubmittedAt',
  'FormData','SignatureData',
  'SubmissionHash','ConsentVersion','ConsentAt','OpenedAt','Certificate',
];
// ── Valid interactive form type IDs (subset of FORM_CATALOG) ─────────
const INTERACTIVE_FORM_TYPES = ['eaa', 'pt-ot-rx', 'seating-eval'];
// Cycle-12 F3-sibling: rows moved per nightly archiveOldCallNotes run, shared
// across ALL reps (the walk is one execution + one global ScriptLock, so a
// per-rep cap would not bound the run). Same order as the Timesheet twin's cap
// — sized for "drains a multi-year backlog over a couple of weeks of quiet 3am
// runs" while staying comfortably inside the 6-minute execution ceiling.
const CN_NOTE_ARCHIVE_MAX_ROWS_PER_RUN = 2000;
// ── Timesheet cold-archive tier (#7, INV-153) ───────────────────────────────
// Every store had a retention/archive story EXCEPT the Timesheet itself — it
// grew unboundedly while getManagerDashboard / the exports / the calendars
// read it whole (getDataRange), so dashboard opens slow down year over year.
// This is the CN cold-tier model applied to the payroll tab: rows older than
// the window MOVE (never delete — payroll is keep-forever) to a
// TimesheetArchive tab in the SAME ADP spreadsheet via the shared
// archiveSheetRowsOlderThan_ (append-then-delete + flush: a mid-run failure
// can only duplicate into the archive, never lose a payroll row).
const TIMESHEET_ARCHIVE_TAB = 'TimesheetArchive';
// TC2-9 (cycle 23 Batch 14): the cached newest date in TimesheetArchive — see
// timesheetArchiveReach_. Cleared by archiveOldTimesheetRows after a move.
const TS_ARCHIVE_REACH_CACHE_KEY = 'ts_archive_reach_v1';
// Floor: the live tab must always retain every ACTIVE window — adjustments
// (ADJUST_WINDOW_DAYS 30), manager day-edit/delete, the current export period
// (≤ ~31d), dashboard trends (14d) — with generous margin. A configured window
// below this clamps UP (never down to "archive more"), so an operator typo
// like 7 can never rip current-period payroll rows out of the live tab.
const TIMESHEET_ARCHIVE_MIN_DAYS = 120;
// Cycle-12 F3 — rows moved per nightly run. The move holds the global
// ScriptLock and deletes row-by-row, so an unbounded first enable (a year is
// ~20k rows here) cannot finish inside the 6-minute ceiling — and a killed run
// re-appends whatever it failed to delete, duplicating payroll into the archive
// run after run. 2000 rows/night drains a multi-year backlog in a couple of
// weeks of quiet 6pm runs while keeping each run comfortably finite.
const TIMESHEET_ARCHIVE_MAX_ROWS_PER_RUN = 2000;
// ── Automation trigger quota + same-slot dispatchers (operator 2026-09-11) ──
// Apps Script allows at most AUTOMATION_TRIGGER_QUOTA installable triggers per
// USER per SCRIPT. The follow-ons round took this installer to 21, and the
// operator's install threw "This script has too many triggers" on the LAST
// create — AFTER the dedupe loop had deleted every existing trigger — so the
// deployment was left with 20 of 21 and NO creditMonthlyPtoAccruals. Two
// fixes: (a) a trigger per SLOT rather than per job — same-slot jobs run
// inside one of the dispatchers below, driven by TRIGGER_GROUPS (the ONE
// source for the dispatcher bodies, the retired-handler dedupe list, the
// install email and the Node pins); (b) the installer COUNTS before it
// deletes and refuses when the total would exceed the quota, so a future
// overflow fails with nothing removed.
const AUTOMATION_TRIGGER_QUOTA = 20;

// How many COMPLETED months the accrual credit re-examines on every run
// (operator 2026-09-15). The column-R stamp closes a month permanently, but the
// Timesheet is not final on the 1st — an adjustment approved days later used to
// be lost behind the stamp, and was, for all three PH reps in 2026-08. Three
// months is the window in which late payroll corrections actually arrive; the
// reconcile pass re-values those months on every run and credits the
// difference, so nothing is lost and nothing is credited twice. Widening this
// costs nothing at read time (the range index reads the whole tab regardless)
// and lengthens only the in-memory per-month slicing.
const PTO_ACCRUAL_RECONCILE_MONTHS = 3;
// F17 (cycle 25): the accrual ledger's SIDE copy — one Script Property per
// accruing rep, `PTO_ACCRUAL_LEDGER_<empId>` = {"YYYY-MM": hoursCreditedFor},
// written beside every PtoAccrualCredit audit row (the cycle-22 A1 run-ledger
// pattern). The audit rows stay the record; this copy is what the reconcile can
// still READ once a month's row has scrolled out of the AuditLog tail it scans.
// `…_SINCE` is the first month the side copy existed (manager tz): a window whose
// oldest month is at or after it is fully covered, so a truncated tail read no
// longer matters there. Each rep's map keeps its newest KEEP months.
//
// Script Property consolidation (operator 2026-11-02): the side copy now lives
// in the ADP sheet's PtoAccrualLedger tab — one row per rep, every cell plain
// text: the EmpId, the {"YYYY-MM": hours} map as JSON, and when it was written.
// One Script Property per accruing rep grew with the roster and filled the Apps
// Script editor's Script Properties page. The PTO_ACCRUAL_LEDGER_<empId> keys
// are LEGACY: read beside the tab (per month the higher figure wins, so neither
// copy can lower what was paid for) until moveLedgersOutOfScriptProperties()
// has copied them, read them back and deleted each one the tab holds. `…_SINCE`
// stays a Script Property: one key, and the coverage claim it carries is
// unchanged.
const PTO_ACCRUAL_LEDGER_TAB = 'PtoAccrualLedger';
const PTO_ACCRUAL_LEDGER_HEADERS = ['EmpId', 'Months', 'Updated'];
const PTO_ACCRUAL_LEDGER_TEXT_IDX = [0, 1, 2];   // every column plain text (g144): an id, a JSON map, a stamp
// 26post P2 (operator 2026-12-09) — paid holidays and overtime.
// A manager's overtime mark on a day: one row per change, append-only, the
// latest per (rep, date) wins. The punches themselves stay ordinary Timesheet
// rows; the mark lives here so it never moves a row or reaches the ADP upload.
const OVERTIME_DAYS_TAB = 'OvertimeDays';
const OVERTIME_DAYS_HEADERS = ['EmpId', 'Date', 'Overtime', 'By', 'At'];
const OVERTIME_DAYS_TEXT_IDX = [0, 1, 2, 3, 4];   // every column plain text (g144): a date must stay "2026-11-27"
// The rules, as the operator gave them on 2026-12-09:
// - a company holiday on Monday–Friday (every rep's workdays) credits
//   HOLIDAY_CREDIT_HOURS with no punches; a weekend holiday credits nothing;
// - hours WORKED on a holiday are overtime;
// - a day a manager marked overtime: on a weekday the hours past
//   PAY_OVERTIME_DAY_HOURS; on a weekend or holiday every hour;
// - the rest counts toward PAY_OVERTIME_WEEKLY_HOURS in the Sunday–Saturday
//   week (worked hours only — credited holiday hours do not count), and what
//   passes it is overtime, on the day it passes;
// - the statement's estimate pays holiday hours at the rate and overtime at
//   1× (no premium); the ADP upload is unchanged — holiday credits are LISTED
//   beside it for entry by hand, and the overtime mark stays in Team Tools.
const HOLIDAY_CREDIT_HOURS = 8;
const PAY_OVERTIME_DAY_HOURS = 8;
const PAY_OVERTIME_WEEKLY_HOURS = 40;
const PAY_WORKWEEK_START_DOW = 0;   // Sunday
const PTO_ACCRUAL_LEDGER_PREFIX = 'PTO_ACCRUAL_LEDGER_';   // legacy keys only — never written
const PTO_ACCRUAL_LEDGER_SINCE = 'PTO_ACCRUAL_LEDGER_SINCE';
const PTO_ACCRUAL_LEDGER_KEEP_MONTHS = 12;
// Dispatcher → the top-level handlers it runs, IN ORDER. Every name must be a
// defined top-level function that carries its own assertManagerCaller_ gate
// (INV-44) — each stays reachable via google.script.run and keeps its own
// audit rows / heartbeats, so Automation Health's per-job liveness is
// unchanged. Order inside a group: the cheapest / bounded jobs first, the
// cross-rep walk last, so a job that runs long cannot starve the others.
const TRIGGER_GROUPS = {
  runHourlyJobs:    ['sendCallNotesEodDigest', 'scanDeptRequestReplies', 'sendPayWeekReminders', 'warmCdrMetricsCache', 'awardTeamBadges', 'autoAssignSpanishThreadsScheduled'],   // 22post D: the reply scan rides hourly (count-neutral); P1: the pay-week reminder too; PF1: the call-data read-ahead; 28post Batch 9: the badges, after it, on the windows it read
  runWeeklyDigests: ['sendCallNotesWeeklyDigests', 'sendCoachingRecapDigest'],
  runNightlyPurges: ['purgeOldDiagnostics', 'purgeOldQaReviews', 'purgeExpiredFormData', 'closeExpiredDeptRequests', 'removeExpiredQaAudio', 'removeExpiredCoachingAudio', 'purgeArchivedCallNotes'],   // QA-R2, Batch D: the audio clean-ups stop themselves on a clock, so they ride BEFORE the cross-rep walk, which stays last
  // 8am manager-tz. checkOpenPunches STAMPS and sendAutomationHealthDigest
  // (9am) reads that stamp, so an open punch reaches a manager by email the
  // same morning without this group sending mail of its own — the hour gap is
  // the wiring, not a coincidence. sendCallNotesUrgentDigest moved in here from
  // a standalone trigger of its own, so the group is COUNT-NEUTRAL against the
  // quota that already bit this deployment once (RETIRED_TRIGGER_HANDLERS is
  // derived from these lists, so a re-install removes its old trigger).
  runDailyChecks:   ['checkOpenPunches', 'sendCallNotesUrgentDigest', 'sendSpanishEscalationDigest'],   // E4 (cycle 25, G5): count-neutral
};
// Seams F3 (cycle 24) — the KEY each grouped handler's failures live under
// (it used the raw handler name, which no label map or heartbeat knew). Since
// ST2 (cycle 25 E1) every handler records its own outcome under this key
// through runAutomationJob_; the dispatcher only verifies that an outcome came
// back, and stamps here when a handler is missing or returns none. The
// `owns` flag went with the hand-written stamps it described: no job clears
// or stamps by hand any more. Every TRIGGER_GROUPS handler has a row, and each
// row equals the key the handler passes to runAutomationJob_ (pinned).
const TRIGGER_HANDLER_JOB_KEYS = {
  sendCallNotesEodDigest:            'CallNotesEodDigest',
  scanDeptRequestReplies:            'DeptReplyScan',
  autoAssignSpanishThreadsScheduled: 'SpanishAutoAssign',
  sendCallNotesWeeklyDigests:        'CallNotesWeeklyDigests',
  sendCoachingRecapDigest:           'CoachingRecapDigest',
  purgeOldDiagnostics:               'DiagnosticsPurge',
  purgeOldQaReviews:                 'QaReviewPurge',
  closeExpiredDeptRequests:          'DeptRequestAutoClose',   // 28post Batch A
  removeExpiredQaAudio:              'QaAudioCleanup',   // 26post QA-R2
  removeExpiredCoachingAudio:        'CoachingAudioCleanup',   // 28post Batch D
  purgeExpiredFormData:              'FormDataPurge',
  purgeArchivedCallNotes:            'CallNotesArchivePurge',
  checkOpenPunches:                  'OpenPunchCheck',
  sendCallNotesUrgentDigest:         'CallNotesUrgentDigest',
  sendSpanishEscalationDigest:       'SpanishEscalationDigest',
  sendPayWeekReminders:              'PayWeekReminders',
  warmCdrMetricsCache:               'CdrCacheWarm',   // PF1
  awardTeamBadges:                   'TeamBadges',   // 28post Batch 9
};
// Handlers that USED to own a trigger of their own. Both delete loops consult
// this list so a re-install removes the standalone triggers a previous install
// created (the 2026-09-11 deployment holds eight of them). DERIVED from the
// groups — never a second list. A name here is never also in TARGETS (pinned).
const RETIRED_TRIGGER_HANDLERS = Object.keys(TRIGGER_GROUPS)
  .reduce(function (acc, k) { return acc.concat(TRIGGER_GROUPS[k]); }, []);
// Synthetic "employee" identity for system-initiated audit rows (no real actor).
const _SYSTEM_AUDIT_EMP_ = { id: 'SYSTEM', name: 'Automation', email: 'automation@system' };
// ── Digest last-run heartbeats (Automation Health) ──────────────────────────
// The three digest jobs deliberately write NO audit rows: the EOD digest runs
// hourly, and 24 rows/day would crowd the bounded AuditLog tail scans that
// back the compliance + health panels. Each run instead stamps a Script
// Property heartbeat; getAutomationHealth surfaces it with a staleness flag —
// closing the "silently dead digest trigger" blind spot.
const DIGEST_LAST_RUN_PROP = 'AUTOMATION_DIGEST_LAST_RUNS';
const DIGEST_REACH_DAYS = 14;   // FO-28-18: how far back a digest that failed reaches for what nobody was told
// F8 (cycle 25): the manager-tz hour the consolidated daily brief's trigger
// fires in. ONE value for the trigger and for the suppression rule — a digest
// stands down only while that hour's brief has delivered today, or has not
// yet had its chance to (briefBeatCoversNow_).
const MANAGER_BRIEF_HOUR = 8;
// Seams F11 (cycle 24): an UNMARKED instance is treated as production by the
// suite guard too (isDevInstance_ already was). Running the full suite on one
// knowingly takes an explicit, EXPIRING override: allowFullSuiteHere() (an
// owner-only editor entry point in Tests.js) stamps this property with an
// epoch-ms deadline SUITE_UNMARKED_OVERRIDE_HOURS ahead.
const SUITE_UNMARKED_OVERRIDE_PROP = 'SUITE_UNMARKED_OK_UNTIL';
const SUITE_UNMARKED_OVERRIDE_HOURS = 2;
const SELF_TEST_RESULT_PROP = 'SELF_TEST_LAST_RESULT';   // {date, mode, pass, fail, skip[, error]} — nightly self-test outcome
// F15 (cycle 12): how long a {running:true} sentinel may persist before it means
// "the last run never finished". Apps Script kills an execution at 6 minutes and
// the kill is not reliably catchable, so a killed run leaves the sentinel behind;
// 2h is far beyond any real suite and well inside the daily cadence.
const SELF_TEST_STUCK_MS = 2 * 3600000;
/**
 * Returns { bucket: 'sick'|'annual'|null, days: <number> } for the given type.
 * null bucket means no deduction (e.g., unpaid leave — if added in future).
 */
// Canonical set of leave types the app accepts. Mirrors the Type <select>
// options in modals.html plus 'Unpaid Leave' (recognized by
// getLeaveDeduction_ but not offered in the picker). Validated server-side
// so a client bug / direct RPC can't write a garbage type that
// getLeaveDeduction_ then silently defaults to annual/1.0 (M1).
// 'Sick Leave' was removed (deferred #2 / C1 — employees have no sick days), so
// no new sick request can be created via ANY path (UI select + this submit
// whitelist). The sick BUCKET intentionally remains in getLeaveDeduction_ /
// adjustLeaveBalance_ / the reconciliation + decision-email code so HISTORICAL
// Approved-sick rows still revert/reconcile to the correct (sick) balance —
// removing it would restore legacy sick reverts into the annual bucket. Roster
// column J (SICK_LEAVE) is likewise kept (dormant, never surfaced in the UI).
const TIME_OFF_TYPES = [
  'Full Day', 'Half Day - Morning', 'Half Day - Afternoon',
  'Personal Day', 'Unpaid Leave', 'Other',
];
// ── Runtime feature toggles (Admin) ───────────────────────────────────────
// Manager-flippable booleans, live without a redeploy (same Script-Property
// pattern as the config getters above). The registry is the single source of
// truth — only these keys are honored, and each `default` mirrors the legacy
// CONFIG constant so migrating a read to getFlag_() is a behavioral no-op
// until a flag is actually set. `scope` decides enforcement: 'client' flags
// only gate UI (delivered to the client); 'server'/'both' flags are ALSO
// checked server-side in their endpoint — hiding a button never disables an
// endpoint (INV-02 / S30). `danger` carries a confirm/warning for the Admin UI.
const FEATURE_FLAGS = [
  { key: 'showTeammateStatus', label: 'Teammate status card',
    description: 'Show the teammate status card on the Clock page.',
    default: !!CONFIG.SHOW_TEAMMATE_STATUS, scope: 'both' },
  { key: 'showTeammateType', label: 'Teammate punch type',
    description: 'Include each teammate’s current punch type in the status card.',
    default: !!CONFIG.SHOW_TEAMMATE_TYPE, scope: 'both' },
  { key: 'enablePtoTracking', label: 'PTO tracking',
    description: 'Master switch for PTO balances, accrual UI, and deductions.',
    default: !!CONFIG.ENABLE_PTO_TRACKING, scope: 'both',
    danger: 'Stateful — disabling mid-cycle hides PTO and stops new deductions but does NOT reverse approvals already applied. Flip only between cycles.' },
  { key: 'voiceInput', label: 'Voice dictation (Call Notes)',
    description: 'Mic-to-text on the Issue / Resolution fields.',
    default: !!CONFIG.CALL_NOTES.VOICE_INPUT_ENABLED, scope: 'client',
    danger: 'HIPAA — routes dictated audio to the browser vendor’s speech-to-text service, which is NOT covered by a typical Google Workspace BAA. Confirm the org’s stance first.' },
  { key: 'oopSalesTax', label: 'OOP sales-tax calculator',
    description: 'Show the state sales-tax field + tax line in the OOP Order subform.',
    default: true, scope: 'client' },
  { key: 'employeeImmediateAdjust', label: 'Employee immediate punch fix',
    description: 'Let employees apply punch adjustments instantly (an "Apply now" button alongside the approval-request flow). Off = all employee adjustments require manager approval (#4a).',
    default: false, scope: 'both' },
  { key: 'managerDailyBrief', label: 'Consolidated manager daily brief',
    description: 'One branded morning email (manager-tz 8am) consolidating the daily manager streams — urgent notes, missed clock-outs, overdue training / unsigned docs / un-acknowledged coaching, and dept requests past SLA. While ON, the separate manager emails for those streams are suppressed (employee-facing reminders, the weekly training/review digests, and the automation-failure watchdog still send independently). Run installAutomationTriggers() once after first enabling so the 8am trigger exists. Silent on an all-clear morning.',
    default: false, scope: 'server' },
  { key: 'spanishResolveReply', label: 'Spanish Inbox resolved reply',
    description: 'When someone marks a Spanish request resolved, reply on its email thread (from the mailbox the app runs as, to everyone on the request’s email — the requester and anyone copied) with who resolved it, the outcome they chose and their note. A voicemail-only request gets no reply, and neither does an email that includes an address outside the company. Off = no reply is sent; the resolve itself is unchanged.',
    default: true, scope: 'server' },
  { key: 'spanishAssignOnThread', label: 'Spanish assignment note on the request’s thread',
    description: 'Tell the person a Spanish request is assigned to with a note ON THE REQUEST’S OWN EMAIL CONVERSATION (sent to them only, from the mailbox the app runs as, threaded to the request), instead of a separate email. They answer the requester with Reply all from that conversation, and Team Tools marks it resolved when the reply reaches the Spanish inbox. A request that cannot take a note (no thread, the mail service refused, an address outside the company) is told in the summary email as before. Each request assigned gets its own note.',
    default: false, scope: 'server' },
  { key: 'spanishAutoAssign', label: 'Scheduled Spanish Inbox auto-assign',
    description: 'Every hour during business hours (weekdays inside the Coverage business window, US holidays excluded), hand every UNCLAIMED pending Spanish Inbox request — voicemails included — to the least-loaded configured bilingual member, exactly as the manager "Auto-assign N unclaimed" button does. Needs the Spanish bilingual members list; existing claims are never reassigned. Run installAutomationTriggers() once after first enabling so the hourly trigger exists; it heartbeats even while off.',
    default: false, scope: 'server' },
  { key: 'intakeAddressCheck', label: 'Intake address check (Google Maps)',
    description: 'On the PMD and PAP account forms, check the patient\'s home address (and the PAP form\'s doctor address) with Google Maps when the rep leaves the field: found, found only the area, matched only part, or not found — with "Use this" for Google\'s spelling. A warning only; nothing is blocked. Address only, cached for 6 hours, at most 1,000 checks a day.',
    default: false, scope: 'both',
    danger: 'The typed address (and nothing else from the form) is sent to Google Maps, which may not be covered by the organization\'s Google Workspace business associate agreement. Confirm before turning it on.' },
  { key: 'payWeekReminderEmail', label: 'Pay-week timesheet reminder email',
    description: 'On the Monday of each pay period\'s final week (biweekly), or the last Monday with at least 4 days left in the month (monthly), email each employee at 9am Central (the same time for everyone, inside working hours) asking them to check their timesheet and request any edits before the period ends. The Needs-you item and the Time / PTO banner show either way. Rides the hourly dispatcher — no new trigger.',
    default: true, scope: 'server' },
  { key: 'indiaClockReminders', label: 'Clock reminders for the India team',
    description: 'The India team (everyone not on the biweekly pay cycle) punches in ADP, not in this app, so their clock nudges are OFF by default: the in-app "you are not clocked in" and "you are still clocked in" reminders, and the missed clock-out email (and the managers\' missed clock-out email leaves them out; Manage Time still lists anyone who clocked in here and never out). Turn this ON when they start punching here. The pay-week reminder email is not affected.',
    default: false, scope: 'server' },
  { key: 'deptReplyResolve', label: 'Dept Request reply resolves',
    description: 'Every hour, read each open department request\'s email thread (in the mailbox the app runs as). A reply from the department that arrived after the send (or the last reopen), is not automatic, and neither asks a question nor puts the request on hold RESOLVES it, credited to the replier; a reply that asks or holds marks it "Responded — needs a look". Only requests sent after this feature shipped carry a thread to read. Off = replies are never read; the resolve link and Mark resolved still work.',
    default: true, scope: 'server' },
  { key: 'deptResolvedReply', label: 'Dept Request resolved reply',
    description: 'When someone marks a department request resolved \u2014 from the email\'s link or in the app \u2014 reply on the request\'s email thread (from the mailbox the app runs as, to the sender and the department) saying it was marked resolved, by whom and when. A request sent before thread tracking has no thread, so it gets no reply, and the person resolving it is told so. Off = no reply is sent; the resolve itself is unchanged.',
    default: true, scope: 'server' },
  { key: 'kbAiGuidance', label: 'AI guidance (Reference drawer)',
    description: 'Show an AI-generated guidance card in the Reference drawer, built from whitelisted call facets (department / update type / tags / flag) + excerpts from your own KB articles. Configure the cap + model in the "AI Guidance" section below; set Script Property KB_AI_API_KEY first.',
    default: false, scope: 'both',
    danger: 'External AI vendor — whitelisted facet enums + your own (PHI-free-by-policy) KB excerpts are sent to the Anthropic API. No free-typed note text or patient data ever enters the payload (INV-119), but confirm the org’s stance on the vendor before enabling.' },
];
/** Roster employee-id shape for a per-employee break key (the EMP.ID column's
 *  own vocabulary: letters/digits/_/-; TEST_ ids included so the suite can
 *  drive it). */
const BREAK_EMP_KEY_RE = /^[A-Za-z0-9_\-]{1,40}$/;
const BREAK_EMP_MAX_KEYS = 200;
/** Memoized per execution — getShiftSchedule_ runs per-rep-per-day inside the
 *  coverage/punctuality walks, so the property read must not repeat (the
 *  adpSheetTz_/L-3 pattern). undefined = not read this execution; null =
 *  property unset or corrupt (CONFIG.SHIFT_SCHEDULE stays the source). */
let _breakSchedulesCache;
/** Walk bound — an absurd pair (a corrupt stamp, a decade-old open request)
 *  must not spin a per-day loop through the execution budget. Beyond this the
 *  answer is "unknown", not a number. */
const BIZ_MAX_SPAN_DAYS = 400;
// Batch-6 (cycle 17): the three Spanish-inbox readers share ONE scan cap —
// GmailApp.search silently returns at most this many threads, so a window
// busier than the cap under-reported with no signal (the INV-169 class). Each
// reader now returns `truncated` (threads.length >= the cap ⇒ possibly more)
// and the Spanish tab renders a "narrow the window" warning.
const SPANISH_THREAD_SCAN_MAX = 200;
// ── Spanish inbox — manual mark-resolved (operator feedback 2026-07-09) ─────
// A request handled OUTSIDE the thread (phone call, walked over, done in the
// CRM) never gets a member reply, so it sat "pending" forever with no way to
// clear it. Members/managers can now mark a thread resolved manually. The
// record is PHI-FREE — threadId + who + when only, never subject/body (the
// same minimization as every Spanish surface) — in a small append-only
// SpanishManualResolved tab on the ADP spreadsheet. The resolved-at ms is
// stored as a NUMBER cell (immune to the Sheets date-coercion class).
const SPANISH_RESOLVED_TAB = 'SpanishManualResolved';
// ── Spanish inbox — claim / assign (pilot round 2, 2026-08-24) ──────────────
// Pilot ask #4: agents mark that they are WORKING a pending request so
// teammates don't duplicate the work, and managers can assign one to a
// specific agent. ADVISORY by design — a claim locks nothing (two agents
// racing resolves socially), which keeps the concurrency story trivial.
// Same store posture as SpanishManualResolved: a small APPEND-ONLY tab on the
// ADP sheet, PHI-free (threadId + internal emails + ms-number only — never
// subject/body), latest row per thread wins, a 'release' row clears it.
const SPANISH_CLAIMS_TAB = 'SpanishClaims';
// SP-3 (cycle 23): both tabs are read by a TIME span, never a fixed row
// count. A 1000-row tail let a resolve or a claim inside the inbox's own window
// scroll out of the read, so an old request came back as pending (or
// unclaimed). Rows are append-only in time order, so the read starts after the
// last row stamped before this many days ago — every newer row is kept however
// many there are. It spans twice the longest window a reader asks for (90).
const SPANISH_STATE_SPAN_DAYS = 180;
/** The SCHEDULED twin of the button (operator testing note 4's "might follow",
 *  2026-09-11): an hourly trigger that runs the SAME spanishAutoAssignCore_
 *  — one scope rule, one voicemail fold, one picker, one claim-row shape —
 *  behind the `spanishAutoAssign` feature flag (server scope, default OFF,
 *  the managerDailyBrief posture), so a fresh deploy is a behavioural no-op
 *  and the operator turns it on from Manage → Admin → Feature Toggles.
 *
 *  Trigger handler: top-level, MANAGER_EMAILS-gated (INV-44), heartbeat
 *  `spanishAutoAssign` stamped BEFORE the flag check so the trigger's
 *  liveness stays observable while the feature is off (INV-151). It acts
 *  ONLY inside business hours — the ONE definition the app has
 *  (`businessMinutesBetween_`: the Coverage window, weekdays, US holidays),
 *  never a second weekday/hour arithmetic — because a request auto-assigned
 *  at 2am sits on somebody's plate all night reading as "claimed", which is
 *  worse than unclaimed. The actor is the INSTALLER's roster row (the
 *  claim's `assignedBy` and the audit actor), falling back to the SYSTEM
 *  placeholder when the installer is not on the roster (the
 *  reconcileCallNotes precedent). A failed run — no members configured, a
 *  Gmail read that threw — is stamped into AUTOMATION_LAST_ERRORS (the F4
 *  rule: a handler that merely RETURNS an error reaches nobody) and cleared
 *  on the next clean run. The core's own audit row (`SpanishInboxAutoAssign`,
 *  counts only) is written only when something was unclaimed, so an idle
 *  hour adds nothing to the bounded AuditLog tail scans. */
// F14 (cycle 25): ONE pending window for every reader that is not the tab's
// own select — the scheduled auto-assign, the Dashboard's Needs-you claims and
// the Dashboard's pending card — and it is the tab's default (30). At 7, a
// claimed request left 8+ days dropped off its owner's Needs-you while the tab
// still listed it pending, and the scheduled run never assigned it.
const SPANISH_PENDING_WINDOW_DAYS = 30;
// E4 (cycle 25, G5, operator 2026-10-15): a pending Spanish request is ESCALATED
// once it has waited this many CALENDAR days (wall clock — the tab's own age
// measure). It reads "Escalated · N days" on the tab and the Dashboard card,
// its claimant's Needs-you item turns overdue, and the 8am escalation digest
// lists it to the managers. The digest read the tab's widest window (90) so a
// request older than the 30-day default was still escalated; the operator
// (2026-11-02) asked for the last 30 days only, so it now reads the ONE
// pending window every other reader uses — an older request still shows on
// the tab when its select is widened.
const SPANISH_ESCALATE_DAYS = 7;
const SPANISH_ESCALATE_READ_DAYS = SPANISH_PENDING_WINDOW_DAYS;
// 22post C-8: the PHI-free set of pending THREAD IDS (no subject, no body) that
// getSpanishInboxPending last read, per window — so the Dashboard's Needs-you
// list can tell which of a rep's claims are still pending WITHOUT a Gmail read
// on every dashboard paint. A miss falls back to one live read.
const SPANISH_PENDING_IDS_PREFIX = 'spanish_pending_ids_v1:';
const SPANISH_PENDING_IDS_TTL = 900;   // 15 min — a reply-resolved request leaves Needs-you within this
// Batch C (operator 2026-11-02 — "multi-select manual resolve"): the most
// requests one Resolve-selected call may act on. A bigger selection is refused
// whole (never a silent prefix); every thread is a Gmail read before the lock.
const SPANISH_BULK_RESOLVE_MAX = 50;
// Cycle 28 F22 + F24 — what a card that is no longer true is told. F22: a
// resolve says which request the card showed (`shownMs`, the newest request on
// the card), and is refused while the thread holds a newer one — it closed a
// voicemail or follow-up nobody had read. F24: a claim or an assignment of a
// request that has since been resolved is refused the same way.
const SPANISH_STALE_CARD_MSG = 'A newer request arrived on this conversation after the list was loaded, so nothing was resolved. The list is refreshing — read the new request, then resolve.';
const SPANISH_GONE_CARD_MSG = 'This request is already resolved — nothing was claimed.';
// 26post R2 (operator 2026-12-01): an assignment email now carries each
// request's details — who it is from, when it came, its subject, the start of
// its text and its Gmail link (the 22post C-8 email carried a count only). One
// email per assignee per action, however many requests it hands over; it lists
// at most this many and says how many more are in the Spanish Inbox. A request
// is described only to an address inside the org's domains — anyone else is
// sent the count, as before. Bulk assign shares the bulk resolve's cap.
const SPANISH_ASSIGN_DETAIL_MAX = 10;
const SPANISH_ASSIGN_SNIPPET_CHARS = 240;
// 26post R2b (operator 2026-12-01, behind the `spanishAssignOnThread` toggle):
// an assignment can be told as a NOTE ON THE REQUEST'S OWN EMAIL THREAD — sent
// to the assignee only, threaded to the request (In-Reply-To / References),
// with Reply-To set to the requester and the Spanish inbox, so the assignee
// answers from the conversation they already have. The note is the app's own
// message: it OPENS with the lead and carries the marker, and the thread walk
// reads such a message as neutral — it is never a member's answer, whoever
// the deploying account is (spanishIsAppNotice_).
const SPANISH_ASSIGN_NOTICE_LEAD = 'Team Tools: this request is assigned to ';
const SPANISH_ASSIGN_NOTICE_MARKER = 'Sent automatically by UMS Team Tools when this request was assigned.';
// SP1 (operator 2026-11-09) — resolving a Spanish request names its OUTCOME
// (one of these, PHI-free, kept in the SpanishManualResolved tab's trailing
// Outcome column) and may carry a short note; the app then replies on the
// request's email thread so the requester sees it was handled. The note rides
// only that reply (the thread already holds the request) and is never stored —
// the tab lives on the ADP sheet, which is PHI-free. A voicemail-only request
// (the phone system's mail) gets no reply. The marker line identifies the
// app's own reply, so it never reads as a requester's follow-up.
const SPANISH_RESOLVE_OUTCOMES = { reached: 'Reached the patient', voicemail: 'Left a voicemail', noanswer: 'No answer', wrong: 'Wrong number' };
const SPANISH_RESOLVE_NOTE_MAX = 500;
const SPANISH_APP_REPLY_MARKER = 'Sent automatically by UMS Team Tools when this request was marked resolved.';
// Cycle 26 F3: the marker alone was not proof — a requester's follow-up QUOTES
// the app's reply, marker included, and was read as that reply (so it never
// became a request). The app's own reply also OPENS with this lead; a message
// that quotes it opens with the person's own words or a quote header.
const SPANISH_APP_REPLY_LEAD = 'This request was marked resolved by ';
// ── Scheduled-call reminders (pilot round 2, 2026-08-24) ────────────────────
// Pilot ask #3: "sometimes a translated call is scheduled for a certain time"
// — a rep schedules a reminder for a specific call and the SHELL reminder
// ticker (chime + sticky toast, every open window incl. the pinned pop-out)
// fires it at lead time. CALLER-SCOPED v1: a rep sees/edits only their own.
// STORE: the forms PHI store (getFormsSS_ — the label plausibly names a
// patient, so it belongs beside FormTokens/FormSubmissions, never the KB or
// a PHI-free tab). Times are EPOCH-MS NUMBER cells (the SpanishManualResolved
// discipline — immune to the whole Sheets date/locale-coercion class).
// DELIVERY LIMIT (documented, not fixable here): Apps Script web apps have no
// background push — a closed browser gets nothing. The reminder serves a rep
// with the app open, which is the pilot's case (the pinned pop-out).
const SCHED_CALLS_TAB = 'ScheduledCalls';
const SCHED_ACTIVE_CAP = 20;        // per-rep active bound (stale ones surface in the list)
const SCHED_LABEL_MAX = 300;
const SCHED_MAX_DAYS_AHEAD = 60;
// CN-1 (cycle 23) — how far back the reminder read reaches, by CREATION time:
// past the furthest a reminder may be set ahead, plus 30 days for one left
// active (overdue, not marked done) to stay on the rep's list.
const SCHED_STATE_SPAN_DAYS = SCHED_MAX_DAYS_AHEAD + 30;
const SC = { ID: 0, EMP_ID: 1, WHEN_MS: 2, LEAD_MIN: 3, LABEL: 4, STATUS: 5, CREATED_MS: 6 };
// ── Per-rep scratchpad (pilot round 3 #5 — server-backed sticky notes) ──────
// Personal scratch space that follows the rep across browsers/devices —
// operator decision: stored in the rep's OWN per-rep Call Notes spreadsheet
// (a `Scratchpad` tab beside their Notes), so it inherits that store's
// PHI-class handling and per-rep isolation BY CONSTRUCTION (no cross-rep
// read path exists — the resolver is the caller's own callNotesSheetId, the
// INV-167-guarded field the employee builders populate).
const SCRATCHPAD_TAB = 'Scratchpad';
const SCRATCHPAD_MAX_CHARS = 40000;   // comfortably under the ~50k cell limit
// Batch S (operator 2026-11-02): named PAGES — one row of the Scratchpad tab
// each: A the page (the same '@' html cell), B its save time, C its format,
// D its name, E its id. Row 1 is the legacy pad, page `main` (named in D1
// once renamed; "Notes" until then), so a pad from before pages is simply the
// first page and an older client keeps reading and writing row 1.
const SCRATCHPAD_MAX_PAGES = 10;
const SCRATCHPAD_PAGE_NAME_MAX = 40;
const SCRATCHPAD_MAIN_PAGE = 'main';
/** Inter-department requests for the caller (rep: own; manager: all) + a
 *  per-department resolution-time aggregate for managers. Manager-gated fields
 *  (the aggregate + cross-rep rows) only return for managers. */
// Result cache for getDeptRequests (operator 2026-08-18 load-time sweep). The
// DR store is PHI-free by design (labels + categories only), so unlike the
// Spanish pending list — deliberately uncached because it carries request
// content — a short CacheService result cache is safe here. Keyed per CALLER
// (the response is caller-scoped) + a generation salt bumped by every DR
// mutation (new auto-tracked request, either resolve path), so a resolve is
// visible on the next read rather than aging out; the 90s TTL only bounds
// the open-request ages' staleness (the INV-43 posture). Cache-only-on-success
// (INV-129); an evicted gen key just means a cache miss.
const DR_RESULT_CACHE_TTL = 90;
// IANA timezone aliases that resolve to the SAME zone (identical offset + rules).
// Google Sheets often STORES the legacy alias (e.g. "Asia/Calcutta") for what
// CONFIG names canonically ("Asia/Kolkata"). They're functionally identical at
// runtime — Utilities.formatDate treats them the same, so the coercion-recovery
// helpers (normalizeDate_/normalizeAuditTs_) round-trip correctly across an
// alias. ONLY string-EQUALITY checks (the S1.1 tripwire, Storage Health's tz
// badge) need to canonicalize first, so a correctly-configured GMT+5:30 sheet
// stored as "Asia/Calcutta" isn't falsely flagged as drifted.
const TZ_CANONICAL = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Ulan_Bator': 'Asia/Ulaanbaatar',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'Pacific/Ponape': 'Pacific/Pohnpei',
};
// C17-9 — per-execution personal-spreadsheet handle memo (the L-3 getAdpSS_
// pattern): a 31-day range edit mirrored up to 124 punches, each re-opening
// the SAME per-rep spreadsheet by id inside the global lock. A handle is
// stable within one execution; the month-sheet DATA is still re-read per
// write (a personal month grid is tiny — the openById round-trip was the
// cost). An openById throw is never cached.
let _personalSsCache = Object.create(null);
// ── #4a Punch-adjustment requests (employee batch → manager approval) ─────
// Parallels TimeOffRequests: employees submit adjustment REQUESTS (no immediate
// punch change); a manager approves (writes the ADJ- punch for the target emp)
// or denies. Distinct from the manager Day Edit (managerSaveDay), which is an
// immediate full-day reconcile and must NOT be reused here (it would delete
// punch types not present in its slots).
// B3 (2026-09-01): ACTION is a TRAILING add — a legacy row reads '' and means
// 'set', the ordinary "write this punch" request. The only other value is
// 'resume' (reopen a clocked-out day). Back-compat like every other trailing
// column here (CN_HEADERS, FS_HEADERS, AmendsId).
// T3 (cycle 22): END_TIME is a second trailing add — a RESUME request's
// finish time. A resume reopens a day, and the rep cannot clock out of it live
// once that day has ended, so the finish rides the request: filed with Adjust →
// Clock Out while the resume is pending, written as the day's Clock Out when the
// resume is approved. HH:mm, a coerced column (g10) — read via normalizeTime_.
// TC-02 (cycle 23): BREAK_TARGET is a third trailing add — what a BREAK
// adjustment (LunchOut / LunchIn) means on a day that may hold several breaks:
// 'add' (a missing break — append) or 'correct@HH:mm' (rewrite the punch of
// that type stamped HH:mm). Until it existed the writers overwrote the LAST
// punch of the type, so a forgotten second break rewrote the first. '' on a
// legacy row (or any non-break type) — a break with no stated intent is
// refused at approval when the day already has that punch. Stored with the
// prefix so the cell is never coerced to a time (g10); read via
// breakIntentNorm_.
const PAR = { REQ_ID:0, EMP_ID:1, EMP_NAME:2, DATE:3, PUNCH_TYPE:4, REQ_TIME:5, REASON:6, STATUS:7, SUBMITTED_AT:8, ACTION:9, END_TIME:10, BREAK_TARGET:11 };
// Cycle 28 F38 — PunchAdjustRequests' plain-text ('@') column: the rep's reason.
// It was appended sheet-safe into an ordinary cell, so "12/5" or "8:05" became
// a Date there — and came back as one in Timesheet column K, the audit row, the
// decision email and the pay statement's "why this day changed".
const PAR_TEXT_IDX = [PAR.REASON];
const PAR_HEADERS = ['ReqId','EmpId','EmpName','Date','PunchType','RequestedTime','Reason','Status','SubmittedAt','Action','EndTime','BreakTarget'];
/** TC-02 — the punch types a day can carry more than one of (multi-break days
 *  are legal: getNextActions_ offers LunchOut again after LunchIn). */
const BREAK_PUNCH_TYPES = ['LunchOut', 'LunchIn'];
/** TC-02 — the caller-side intent that keeps the pre-TC-02 rule (update the
 *  LAST punch of the type, else append), for the two server callers where that
 *  rule is unambiguous: the editor-run split-day repair, whose dry run already
 *  names the row it will update, and managerSaveDayRange, AFTER it has refused
 *  any day with more than one punch of a break type it sets. Matched by
 *  IDENTITY, so no RPC payload can produce it. */
const BREAK_INTENT_LAST = Object.freeze({ mode: 'last' });
const PUNCH_ADJUST_BULK_MAX = 50;
// Cycle-11 L-11 — time-off date sanity horizon (see the submit paths).
const TIMEOFF_MAX_DAYS_AHEAD = 370;   // ~a year of planned leave + slop
const TIMEOFF_MAX_DAYS_BACK  = 90;    // retroactive filing window
// TC-05 (cycle 23) — the longest shift a REP's own adjustment may create.
// calcHours_ wraps Clock Out < Clock In as overnight on purpose (overnight-local
// reps exist), so an AM/PM typo (in 08:00, out 05:00) used to be paid as a
// 21-hour shift. A real overnight shift is ~9 h; anything past this bound is
// refused and the rep is asked to check AM and PM. Managers (Day Edit) are not
// bound by it.
const ADJUST_MAX_SHIFT_HOURS = 16;
let _adpSsMemo = null;
let _adpTzMemo = null;
// ── Host-sheet timezone for CN coercion recovery (Part A, operator 2026-08-27) ──
// A per-rep sheet whose LOCALE coerces a stored string interprets the digits in
// ITS OWN timezone, so recovery must format in that SAME tz or the digits shift
// by the tz delta. The live failure this closed: the operator's sheet (tz
// America/Chicago) coerced "…T14:16:xx" to 14:16 Chicago wall time, and
// recovery in the ADP tz (Asia/Kolkata) rendered it as 00:46 the NEXT day; a
// PH rep's DateLocal cell (midnight Asia/Manila) recovered in IST as 21:30 the
// PREVIOUS day, so their just-logged note vanished from the rolling stack and
// surfaced under yesterday in History. Recovering in the HOST sheet's own tz
// returns the as-written digits BY CONSTRUCTION for any sheet tz — a no-op on
// sheets pinned to the ADP tz (INV-110), and retroactively correct for every
// historical row on a drifted sheet (the stored strings were never wrong).
// "Last-opened wins" is safe because getCallNotesSheet_ is the single per-rep
// opener (the INV-167 boundary) and every cross-rep walk converts rows INLINE
// within its own rep's iteration — no deferred cross-rep conversion exists
// (verified across all callNoteRowToObject_ call sites). The NotesArchive
// readers reach the cold tab via sheet.getParent() off the same handle, so the
// memo covers them too.
let _cnHostTz = null;
const _cnHostTzById = {};
var _cdrColumnsValidated = false;
var _cdrColumnWarning = null;
var _cdrNameMapCache = null;
var _cdrNameMapExpiry = 0;
// PF1 (operator 2026-11-09): the CDR "has the data changed" stamp, memoized
// per execution (its CacheService tier is cdrDataStamp_'s), and each tab's
// date column as ISO days, per execution — one window read after another
// (the dashboard's period and its comparison, the Stats trend and the day)
// read the whole column once, not once per window. _resetCdrCaches_ clears both.
var _cdrStampMemo = null;
var _cdrDateColMemo = {};
// Batch PD (cycle 26): the Partial Days tab, read once per execution
// (getCdrPartialDays_; its CacheService tier is keyed by the data stamp) —
// and whether that read FAILED, so nothing computed without the marks is kept.
// _resetCdrCaches_ clears both.
var _cdrPartialMemo = null;
var _cdrPartialFailed = false;
// THE WIDTH of every read of the Partial Days tab: Date | Agent | Credit.
// Column D is the Reason — for admins of the Department Dashboard only — and
// E–F are who added the row and when. This app never reads past column C:
// not for a header check, not for the data stamp. One constant, so the pin
// can require it at every read.
var CDR_PARTIAL_COLS = 3;
// FQ9 / FQ7 (cycle 26): how many likely name mismatches a diagnostic lists.
var CDR_PARTIAL_LIKELY_MAX = 12;
/** Cycle 28 F29: the fewest reps a team figure must combine before a REP is
 *  sent it. A "team" total one or two people make is theirs (g33) — the rule
 *  F36 applied to outbound and S3 to Spanish, now asked of every figure the
 *  rep view of Team Metrics carries. Managers get every figure. */
var TEAM_REP_COHORT_MIN = 3;
var CDR_OUTBOUND_OFFROSTER_MAX = 200;   // off-roster outbound agent names kept beside a window (names only)
// H1: the Company Holidays tab, memoized per execution (the CacheService tier
// is inside getCdrCompanyHolidayRanges_); _resetCdrCaches_ clears it.
var _cdrHolidaysMemo = null;
// H2: the Dashboard Standards tab, memoized per execution likewise.
var _cdrStandardsMemo = null;
// Once-per-session like _cdrColumnsValidated (the validateCdrColumns_ pattern).
var _csrTransferValidated = false;
var _csrTransferWarning = null;
/** Intake volume per month (manager-gated, read-only, PHI-free — counts
 *  only). Sourced from the SUBMISSION tabs' Timestamp column (every send =
 *  one row), bounded tail per tab. Answers "average occurrences per month"
 *  with real monthly counts rather than a single averaged number. */
/** Batch 11 (cycle 23, operator 2026-10-05): the weights a PPD answer may
 *  carry. Nothing in the catalog is pediatric, and nothing is rated past
 *  1000 lbs, so a reading outside [MIN, MAX] is a typo or a misread unit
 *  (an "18 st", a "12" meant as 120) — read as UNREADABLE, with the reason,
 *  never fed to the capacity filter. */
const INTAKE_WEIGHT_MIN_LBS = 20;
const INTAKE_WEIGHT_MAX_LBS = 1000;
const INTAKE_VOLUME_MONTHS = 6;
const INTAKE_VOLUME_SCAN_MAX = 4000;
/** Cycle 25 F43: the volume read goes back in SCAN_MAX-row blocks until it
 *  passes the window's first month; past this many blocks the type is named
 *  in `truncatedTypes` rather than counted short. */
const INTAKE_VOLUME_SCAN_BLOCKS = 10;
// ════════════════════════════════════════════════════════════════════════════
//  DASHBOARD METRICS (Time Clock → Dashboard)
//  Period-aggregated own + cohort-guarded team CDR for the Dashboard carousels.
//  Reuses the CDR layer (getCdrAgentMetrics_ / getCsrTransferPerRepDaily_) over a
//  SERVER-resolved period (Yesterday / MTD / YTD), so the 92-day getMyMetricsRange
//  cap (INV-129) doesn't apply — the period is server-controlled, not arbitrary
//  user input. Caller-scoped own; team is the whole-roster aggregate (the N=3
//  cohort hide was DROPPED for this card by operator decision 2026-08-06 —
//  INV-124's per-day My Stats series guard is unchanged). Result-cached per
//  (emp, period) like getMyMetrics.
// ════════════════════════════════════════════════════════════════════════════
var DASHBOARD_PERIOD_KEYS = ['yesterday', 'mtd', 'ytd'];
// Dashboard payload TTL (v4, operator 2026-08-18) — see the cacheKey comment
// in getDashboardMetrics for the staleness reasoning. Raised 1800 → 21600
// (the CacheService MAX) the same day, operator-approved: the CDR data will
// not change for the rest of the day once the daily import lands, and the
// day-scoped key still rolls the cache at the rep-local midnight. Worst case
// stays the documented trade: a load BEFORE the import pins the pre-import
// aggregate for up to 6h (the Stats pages keep their 5-min caches).
var DASHBOARD_CACHE_TTL = 21600;
// PF1 (operator 2026-11-09 — "Your numbers", "Department" and Stats load
// slowly). Every aggregate read from the CDR Report (a DQE window, a transfer
// window, the 30-day breakdown) is cached against a STAMP of the data rather
// than for five minutes: each tab's row count and a digest of its newest
// CDR_STAMP_TAIL_ROWS rows (where the daily import writes), and the alias tab
// whole — the DQE, transfer and (cycle 26 F24) Outbound Calls tabs. The stamp itself is re-probed every CDR_STAMP_TTL seconds, so new or
// corrected data reaches every reader within that — sooner than the old
// five-minute tier — and an unchanged tab is never re-scanned for the window
// TTL. A stamp that cannot be read caches nothing longer than before.
var CDR_STAMP_CACHE_KEY = 'cdr_stamp_v1';
var CDR_STAMP_TTL = 120;
var CDR_STAMP_TAIL_ROWS = 300;
var CDR_WINDOW_CACHE_TTL = 21600;
// 26post S2: a finished day's per-rep note and intake counts are kept this
// long (CacheService's ceiling) — a Sheet edited by hand for a past day shows
// within six hours; a manager's delete clears its day at once.
var CN_WIN_COUNT_TTL = 21600;
// 26post FO-26-107 (operator 2026-12-10) — note coverage is capped at 100%,
// and a note that looks like FILLER is not counted toward it: almost no words
// in Issue and Resolution together (fewer than CN_FILLER_MIN_WORDS words of two
// letters or more), only placeholder words (CN_FILLER_WORDS, or one character
// repeated), or an exact copy of another note the same rep saved that day
// (caller, patient, issue and resolution all the same — a template differs in
// its caller and patient). A burst — CN_NOTE_BURST_MIN notes or more, each
// within CN_NOTE_BURST_GAP_SEC of the last — is listed for managers, never
// counted out: catching up after a busy stretch looks the same.
var CN_FILLER_MIN_WORDS = 2;
var CN_FILLER_WORDS = ['test', 'testing', 'tst', 'na', 'none', 'nothing', 'nil', 'null', 'xx', 'xxx', 'asdf', 'qwerty', 'abc', 'abcd',
  'ok', 'okay', 'same', 'note', 'notes', 'idk', 'tbd', 'blah', 'lorem', 'ipsum', 'dummy', 'filler', 'placeholder', 'aaa', 'zzz', 'call', 'calls', 'done'];
var CN_NOTE_BURST_MIN = 5;
var CN_NOTE_BURST_GAP_SEC = 20;
var CN_THIN_LIST_MAX = 200;
// 26post S2: the hourly read-ahead stops starting new Stats windows past this
// many milliseconds of its run (an execution ends at six minutes); the rest
// wait for the next hour and the run says how many.
var CDR_WARM_BUDGET_MS = 240000;
// F25 (cycle 26): CacheService caps a value at 100 KB and an oversize put
// THROWS. Every CDR window reader skips a payload over this headroom on
// purpose and notes it (cdrCacheOversizeNote_), so the hourly read-ahead can
// say which window it could not keep.
var CDR_CACHE_VALUE_MAX = 95000;
var CDR_WARM_CACHE_KEY = 'cdr_warm_stamp_v1';
var DASH_MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// ── Dashboard "Needs you" — one rep-callable aggregate of pending tasks ─────
// (design handoff PR 6, T1). The dashboard already pays ~3 RPCs for the
// carousels + 2 for the extras on every focus wake past the SWR window; five
// more per-source fetches would be felt on the Apps Script webview, so the
// client asks ONE question. Six sources, each try/catch'd INDIVIDUALLY: a
// source that could not be read is NAMED in `unavailable` so the client
// renders "couldn't check", never a confident zero (INV-187) — and a degraded
// round is never cached (INV-129). Operator decisions (2026-09-02, #3): the QA
// source is OMITTED (there is no ack on a QA review, and agents do not see the
// tool), Requests = dept requests open + incoming (what the extras card
// shows; a rep's own pending punch-edit already renders as the chip above the
// punch buttons and their pending PTO waits on the MANAGER), and signable docs
// are the sixth kind. Every route below names a REGISTERED TOOLS tab (pinned
// like safeWebAppUrl_'s keys); the notes route carries the CLK_NAV_HINT
// payload fileMissingCalls_ already speaks.
var PENDING_TASKS_CACHE_TTL = 120;         // seconds, per rep
var PENDING_TASKS_CACHE_PREFIX = 'pending_tasks_v1:';
// 26post R19 (operator 2026-12-08): the manager's TEAM half of Needs-you — its
// own manager-gated endpoint and cache (per manager and part, clean rounds
// only), so a rep's list is never made to wait on the team's reads. 'fast'
// reads what Manage Time already reads; 'slow' walks the reps' note Sheets
// and the pay-period close, and the page asks for it after.
var PENDING_TEAM_CACHE_PREFIX = 'pending_team_v1:';
var PENDING_TEAM_KINDS = ['teamTimeOff', 'teamAdjust', 'teamMissed', 'teamSpanish', 'teamAction', 'teamTrainingQ', 'teamInferred', 'teamEscalated'];
var PENDING_TEAM_TRAINING_DAYS = 30;   // how far back an unanswered training question is looked for
var PENDING_TASKS_CAP = 30;                // items returned; `total` carries the pre-slice count (INV-169)
var PENDING_TASKS_KINDS = ['training', 'coaching', 'notes', 'requests', 'sched', 'docs', 'spanish', 'oneOnOne', 'payWeek'];   // 22post C-8: Spanish Inbox requests claimed by / assigned to the rep; Batch F: a manager's 1-on-1s due; P1: the pay-week timesheet check
// P1 (operator 2026-11-05 — "a reminder to team members to check their
// timesheet and request edits if needed on pay weeks"): ONE rule for the day
// (payWeekReminder_). Biweekly: the Monday of the period's final week. Monthly
// (the India team, finalized on the month's last day): the last Monday with at
// least PAY_WEEK_MONTHLY_MIN_DAYS days left in the month, counting that Monday
// and the last day. A Monday that is a company holiday moves to the next
// workday. The email goes at PAY_WEEK_REMINDER_HOUR CENTRAL (CONFIG.MANAGER_TIMEZONE)
// on that day for everyone (operator 2026-11-06), from the hourly dispatcher,
// while the `payWeekReminderEmail` toggle is on.
// I1 (operator 2026-11-05/06): the intake address check's own daily counter
// (one Script Property, 24 hourly buckets — the route-lookup shape) and cap,
// kept apart from the route lookups so neither starves the other.
const INTAKE_ADDR_CHECK_PROP = 'INTAKE_ADDR_CHECKS_24H';
const INTAKE_ADDR_CHECK_CAP = 1000;
const INTAKE_ADDR_CACHE_SECONDS = 21600;
const PAY_WEEK_MONTHLY_MIN_DAYS = 4;
const PAY_WEEK_REMINDER_HOUR = 9;
// F28 (cycle 26): who has been sent TODAY's pay-week reminder — {day, to:
// [addresses]} — so the hourly job sends at or after the hour exactly once per
// person, and a run that was missed or failed is made up by the next one.
// Auto-managed; one day only (the next remind day replaces it).
const PAY_WEEK_SENT_PROP = 'PAY_WEEK_REMINDER_SENT';
const INTAKE_PPD_SUB_HEADERS  = ['SubmissionId','Timestamp','RepId','RepName','PatientInfo','Language','AnswersJSON','Recommendations','Selections','Recipient','AmendsId'];
const INTAKE_ACCT_SUB_HEADERS = ['SubmissionId','Timestamp','RepId','RepName','PatientInfo','DOB','Language','AnswersJSON','Recipient','ImageCount','AmendsId'];
// F49 (cycle 25): the DOB is typed text, and an ordinary cell COERCES it —
// "3/4/28" was stored as the date 2028-03-04. A '@' column (g144), derived from
// the header list so the index cannot drift from it.
const INTAKE_ACCT_TEXT_IDX = [INTAKE_ACCT_SUB_HEADERS.indexOf('DOB')];
// ── F-27 (2026-09-18): the ENGLISH question banks, server-held ─────────────
// The email is ALWAYS English whatever language the form was completed in
// (g43), and until Batch 5 the server rendered whatever LABEL text the client
// sent beside each answer — the English rule was enforced on the client only,
// and a client that sent Spanish (or anything) labels put them in the Power
// dept's inbox. The server now builds the email rows from these banks + the
// client's ANSWERS (keyed by question number / form index) and ignores
// client-sent labels entirely. These three arrays and the notes pair are a
// BYTE-FOR-BYTE MIRROR of the client's `INTAKE_PPD_Q.EN` / `INTAKE_PMD_Q.EN` /
// `INTAKE_PAP_Q.EN` / `INTAKE_PPD_NOTES.EN` (script_intake.html) — a drift
// costs a wrong label in an email, never a refused send (g120), and the F-27
// pin holds them equal. Edit the client bank, then copy it here.
const INTAKE_PPD_Q_EN = [
    "PPD (English)", "", "", "MRADL",
    "1. Do you currently use a cane, walker, manual wheelchair, scooter, or PWC?",
    "2. Going to the restroom and using the toilet", "3. Preparing meals in the kitchen",
    "4. Getting fully dressed", "5. Grooming (fixing hair, shaving, etc.)",
    "6. Bathing (getting in & out of shower/tub, washing all areas)", "",
    "Extremity Strength", "7. Can you move both arms at all?",
    "8. Can you raise both arms straight out in front of you, as if pointing?",
    "9. Can you raise both hands straight above your head?", "10. Can you move your legs at all?",
    "11. While sitting, can you extend your legs straight out in front of you?",
    "12. Could you push an unlocked door open with your feet?",
    "13. Have you fallen, nearly fallen, or experienced dizziness in the past six months? If so, how many times?", "",
    "Consistent Pain", "14. Neck?", "15. Shoulder?", "16. Elbows?", "17. Arms?",
    "18. Hands?", "19. Back?", "20. Hips?", "21. Knees?", "22. Legs?", "23. Ankles?", "",
    "Additional Information", "24. Do you take pain medications (over the counter or prescribed)?",
    "25. Do you have consistent or frequent numbness/tingling in hands, feet or legs?",
    "26. Do you use caloric/nutritional supplements like Ensure or Boost?",
    "27. Do you ever have the need for incontinence supplies?",
    "28. Do you have diabetes?",
    "29. Do you have any peripheral vascular disease?",
    "30. Do you use intermittent catheters?",
    "31. Have you had a stroke in the past?",
    "        31a. Did it result in weakness or paralysis in either side?",
    "32. Do you have spasticity?",
    "33. History of pressure ulcers or “bedsores”?",
    "        33a. If so, where and do you have absent or impaired sensation in that area?",
    "34. Any amputations? If so, where and is it above or below the knee?",
    "35. Any curvature of the spine (like scoliosis or humpback)?",
    "36. Consistent swelling in feet, ankles, or legs?",
    "37. Height (inches):",
    "38. Weight (lbs):",
    "39. Live alone or w/ friends/family?",
    "39a. Does the patient live in a House, Apartment, or Mobile Home?",
    "40. Do you have a home health attendant at your home for a few hours per week?",
    "41. What diagnoses do you have that would qualify you for the PWC?",
    "42. Any heart or lung conditions not already mentioned?",
    "43. Any neurological conditions not already mentioned?",
    "44. Are you on Oxygen?",
    "45. Do you have arthritis? If so, where and what type (Rheumatoid, Osteo, Psoriatic)?",
];
const INTAKE_PPD_NOTES_EN = { title: 'Additional Notes', label: 'Additional notes (optional)' };
const INTAKE_PMD_Q_EN = [
    "Demographics", "Patient Full Name", "Patient Primary Contact Phone #", "Secondary Contact Ph#",
    "Patient Email Address", "DOB", "Home Address",
    "Insurance", "Primary Insurance & Member ID#", "Secondary Insurance & Member ID#", "SSN # (if insurance details N/A)",
    "Clinical Information", "PCP Name", "MDO Ph#", "MDO Fax#", "Height (inches)", "Weight (lbs)",
    "Currently used mobility devices", "Diagnoses", "Currently staying at Home or Facility?",
    "If in facility what is the approximate discharge date?",
    "Mobility Evaluation & Scheduling", "Already had a Power Mobility Evaluation in last 6 months?",
    "If so please provide appointment details",
    "Explained mobility evaluation with doctor is needed for insurance purposes and that we will send MDO paperwork to be filled out during the appointment to be sent back to us",
    "Permission to call & schedule Mobility Evaluation with MDO?", "ME Availability", "PPD Availability", "Other Notes",
    "Medicare ID# (MBI), if the patient also has one",
];
const INTAKE_PAP_Q_EN = [
    "Demographics", "Patient Full Name", "Patient Primary Contact Phone #", "Secondary Contact Ph#", "Patient Email Address", "DOB", "Home Address",
    "Insurance", "Primary Insurance & Member ID#", "Secondary Insurance & Member ID#", "SSN # (if insurance details N/A)",
    "Clinical Information", "PCP Name", "MDO Ph#", "MDO Fax#", "MDO Address", "Height (inches)", "Weight (lbs)",
    "PAP Details", "Already have a CPAP?", "Make & Model of current CPAP (if applicable)?", "How long have you had the current CPAP (if applicable)?",
    "What kind of mask are you using (make/model/size)?", "Looking for Machine, PAP Supplies, or Both?", "Have you done a Sleep Study in the past?",
    "If so please provide Sleep Study details (approx. date & provider details)",
    "Informed that we will reach out to MDO for the information required by insurance, and work with both to process your order efficiently.", "Other Notes",
    "Medicare ID# (MBI), if the patient also has one",
];
// Per-form structural layout (0-based FORM_RANGE row index → role). Ported from
// the bound tool's AC_CONFIG / PAP_CONFIG. The question LABELS come from the
// server-held English banks above since F-27 (they used to arrive from the
// client); these fixed structural rules stay server-side so styling can't be
// spoofed.
const INTAKE_PMD_LAYOUT = {
  HEADER_ROWS:             [1, 8, 12, 22],          // 1-based offset rows (matches original HEADER_ROWS check i+1)
  CHECKBOX_ROWS:           [22, 24, 25],
  SECONDARY_QUESTION_ROWS: [3, 10, 19, 20, 23, 26, 28, 29], // 0-based; index 3 is the secondary phone (was 2, the primary — 2026-10-16)
  CHECKBOX_WARN_ROWS:      [22],                     // amber check instead of green
  CONDITIONAL_FORMATTING_ROWS: {},
  // 25post B7 (0-based) — mirrored from the client's attest / avail / notes.
  ATTEST_ROWS:             [24, 25],
  AVAIL_ROWS:              [26, 27],
  NOTES_ROW:               28,
  MONO_ROWS:               [2, 3, 5, 8, 9, 10, 13, 14, 29],   // phones, DOB, member IDs, SSN
  // 28post Batch C (C6): the optional Medicare ID sits at the END of the bank, so
  // no question's index moved, and is drawn after the secondary insurance. Left
  // out of the email when blank. Mirrored from the client's placeAfter / mbi.
  PLACE_AFTER:             { 29: 9 },
  OMIT_BLANK_ROWS:         [29],
  IMAGES_BEFORE_ROW:       11,   // the Clinical header — images close the Insurance section
};
const INTAKE_PAP_LAYOUT = {
  HEADER_ROWS:             [1, 8, 12, 19],
  CHECKBOX_ROWS:           [24, 26],
  SECONDARY_QUESTION_ROWS: [3, 10, 20, 21, 22, 25, 27, 28],
  CHECKBOX_WARN_ROWS:      [],
  // 2nd-pass email_styling.md: green=accentSoft/accentDeep, amber=warnSoft/warnDeep.
  CONDITIONAL_FORMATTING_ROWS: {
    19: { 'No': { bg: '#e4f5ec', fg: '#0b6e40' }, 'Yes': { bg: '#fbf1d9', fg: '#8a4500' } },
    21: { 'Less than 5 years': { bg: '#fbf1d9', fg: '#8a4500' }, 'More than 5 years': { bg: '#e4f5ec', fg: '#0b6e40' } },
  },
  ATTEST_ROWS:             [26],
  AVAIL_ROWS:              [],
  NOTES_ROW:               27,
  MONO_ROWS:               [2, 3, 5, 8, 9, 10, 13, 14, 28],
  PLACE_AFTER:             { 28: 9 },
  OMIT_BLANK_ROWS:         [28],
  IMAGES_BEFORE_ROW:       11,
};
// ── Isolated spreadsheet + config getters (Script Property first) ──────────
var _intakeSsMemo = null;
let _intakeOfferingsCache = null;
// ── Intake recommendation feedback (operator 2026-08-13) ─────────────────────
// The PPD/PMD/PAP emails carry a "Send feedback" button so the RECIPIENT (an
// internal agent — intakeResolveRecipient_ resolves from the roster) can flag
// a recommendation the engine got wrong, and that feedback lands back in the
// web app instead of a reply nobody sees. An email client can't host a live
// comment box (forms in email are stripped by most clients), so the button
// links to a tiny signed-in page served by doGet (?intakefb=…), the
// serveResolvePage_ pattern with a textarea. Rows are append-only in the
// Intake spreadsheet (feedback may reference the patient, so it stays in the
// PHI store — never the shared AuditLog).
const INTAKE_FEEDBACK_HEADERS = ['Timestamp', 'SubmissionId', 'FormType', 'FromEmail', 'FromName', 'Feedback'];
// FV2 (cycle 26): the most feedback calls ONE sender may make in an hour.
// Since F22 the sender may be any org account, and nothing limited the rows
// one could add (or the submission ids one could try). A person writes one or
// two about a recommendation; past this the caller is not a person reading
// an intake email.
const INTAKE_FEEDBACK_MAX_PER_HOUR = 12;
const INTAKE_FEEDBACK_RATE_PREFIX = 'intk_fb_v1:';
const INTAKE_FEEDBACK_RATE_TTL_SEC = 7200;   // two hours — the key names its hour, so it only has to outlive it
const INTAKE_FEEDBACK_MAX_CHARS = 4000;
const INTAKE_FEEDBACK_SCAN_MAX = 2000;   // bounded tail — feedback is recent-biased
// 25post B7 — how the PPD email groups and colours its answers (the client
// form's colours). TONES mirrors the `tone` of each option in the client's
// INTAKE_PPD_CONTROL (25 / 31a / 34); PICKED_QS are the single- and multi-
// choice questions whose picked option the form shows green. Both are pinned
// against the client. A plain Yes / No anywhere else is a Yes/No toggle.
const INTAKE_PPD_EMAIL_TONES = {
  '25':  { 'No': 'no', 'Hands': 'warn', 'Feet': 'warn', 'Legs': 'warn' },
  '31a': { 'No': 'no', 'Paralysis Left Arm': 'danger', 'Paralysis Right Arm': 'danger', 'Paralysis Left Leg': 'danger', 'Paralysis Right Leg': 'danger', 'Weakness Left Side': 'warn', 'Weakness Right Side': 'warn' },
  '34':  { 'No': 'no', 'Left (Above Knee)': 'warn', 'Left (Below Knee)': 'warn', 'Right (Above Knee)': 'warn', 'Right (Below Knee)': 'warn' },
};
const INTAKE_PPD_EMAIL_PICKED_QS = ['1', '2', '3', '4', '5', '6', '24', '39', '39a'];
const INTAKE_PPD_EMAIL_COMBOS = [
  { qs: ['7', '8', '9'],    label: '7–9. Arms: can move · raise in front · raise above head' },
  { qs: ['10', '11', '12'], label: '10–12. Legs: can move · extend while sitting · push a door open' },
  { qs: ['37', '38'],       label: '37–38. Height · weight', units: { '37': 'in.', '38': 'lbs.' } },
];
const INTAKE_PPD_EMAIL_PAIN = ['14', '15', '16', '17', '18', '19', '20', '21', '22', '23'];
// M-5 (cycle 10) — intake PHI-store integrity helpers.
// The store append is deliberately best-effort AFTER a successful send (the
// email can't be unsent), but a failure must be LOUD, not a console.warn: the
// rep gets a storeWarning toast and the shared AuditLog gains a PHI-free
// IntakeStoreFail row (submissionId + type + trimmed error — the
// PersonalSheetSyncFail pattern) so the gap is investigable. Oversized
// payloads are rejected BEFORE the send so no email ever lacks a record.
const INTAKE_STORE_CELL_MAX = 45000;   // under the 50k Sheets cell limit (INV-96)
const INTAKE_FORM_TYPES_ = ['PPD', 'PMD', 'PAP'];
const INTAKE_LIST_CAP_ = 100;
/** Rep-facing READ-ONLY browse of the PMD Offerings catalog (cycle-18 batch 8).
 *
 *  WHY: the catalog is the clinical product list the PPD engine recommends
 *  FROM, and until now the only way to see what a HCPCS code means, what a
 *  chair's weight capacity is, or which brochure to send was to open the
 *  Intake SPREADSHEET — which also holds the PPD/PMD/PAP PHI submission tabs.
 *  So "what does K0861 support?" cost a rep a trip into a PHI store, or a
 *  message to a manager. This surfaces the same six columns the engine reads,
 *  and NOTHING else from that spreadsheet.
 *
 *  PHI-free by construction: `getIntakeOfferings_` reads only `Offerings!A2:F`
 *  (product data — the same rationale `intakeCatalogIssues_` records), so no
 *  submission tab is touched and no patient value can enter the payload.
 *
 *  Rep-callable (an enrolled employee, like every other Intake read) and
 *  strictly read-only. Payload-capped with the pre-slice `total` reported
 *  (INV-169) so a future catalog past the cap reads as capped, not as
 *  complete. A row with no HCPCS is dropped — the engine already treats it as
 *  inert (`hcpcsNum === 0`), so listing it would advertise a product the
 *  recommendation engine can never return. */
const INTAKE_OFFERINGS_LIST_CAP_ = 200;
// ════════════════════════════════════════════════════════════════════════════
//  REFERENCE / KNOWLEDGE BASE  (Phase 1)
//  Per-department reference articles (markdown source, rendered client-side) +
//  embedded Drive items (Doc/Sheet/file preview) — a navigable, searchable
//  in-app KB. PHI-free by policy. Backed by a dedicated KB spreadsheet
//  (KB_SS_ID), read by the server; reps never open the sheet directly.
// ════════════════════════════════════════════════════════════════════════════
const KB = { ID:0, DEPARTMENT:1, TITLE:2, TYPE:3, BODY_MD:4, DRIVE_KIND:5, DRIVE_FILE_ID:6, SORT_ORDER:7, UPDATED_AT:8, UPDATED_BY:9, REVIEWED_AT:10, REVIEWED_BY:11, STATUS:12 };
const KB_HEADERS = ['Id','Department','Title','Type','BodyMd','DriveKind','DriveFileId','SortOrder','UpdatedAt','UpdatedBy','ReviewedAt','ReviewedBy','Status'];
// #4 — draft→publish: a blank/absent Status cell (legacy rows) reads as published.
const KB_STATUS_DRAFT = 'draft';
const KB_STATUS_PUBLISHED = 'published';
const KB_CACHE_KEY = 'kb_tree_v2';   // v2 — items now carry `status` (#4 draft→publish)
const KB_CACHE_TTL = 300;
const KB_BODY_MAX = 49000; // under the 50k Sheets cell limit
// ── Section-aware search ──────────────────────────────────────────────────
// Results are heading-delimited CHUNKS of articles (read inline, jump to the
// section in the full doc), not just doc titles — multiple chunks from
// multiple docs surface side by side. Embeds have no stored content, so they
// match on title only (another native-first nudge).
const KB_SEARCH_MAX_RESULTS = 20;
const KB_SEARCH_MAX_PER_ITEM = 3;
/** A fenced block is atomic, so a chunk may exceed KB_CHUNK_MAX_CHARS by up
 *  to this factor to keep one whole rather than emit half of it. */
const KB_CHUNK_FENCE_OVERAGE = 4;
const KB_CHUNK_MAX_CHARS = 1200;
// #8 — search synonym groups (Script Property `KB_SEARCH_SYNONYMS`, JSON array
// of arrays of equivalent lowercase terms, e.g. [["cpap","pap"],["pmd","power
// chair"]]). Token-level: a query token in a group pulls in the other members'
// tokens so "cpap" also matches "pap". Admin-editable via kbSaveSearchConfig.
const KB_SYNONYMS_PROP = 'KB_SEARCH_SYNONYMS';
const KB_SYNONYM_GROUPS_MAX = 100;
const KB_SYNONYM_TERMS_MAX = 20;      // per group
const KB_SYNONYM_TERM_MAXLEN = 40;
const KB_SEARCH_TOKENS_MAX = 40;      // cap after synonym expansion
const KB_ROUTER_MATCH_SHARE = 0.6;   // M5b — share of the typed words a call-router row must carry to join search
const KB_ROUTER_BONUS = 3;           // M5b — a curated caller phrase outranks the same words in an article
// M5b — the cached section index (kbSearchIndex_): pieces of at most
// KB_INDEX_CHUNK characters (a cache value holds 100 KB; a UTF-8 dash is 3
// bytes), at most KB_INDEX_MAX_CHUNKS of them (else it is not cached), for
// KB_INDEX_TTL seconds — the bound on how long a by-hand edit to the sheet can
// go unseen; every edit made through the app is seen at once (the generation).
const KB_INDEX_CACHE_PREFIX = 'kbidx:';
const KB_INDEX_CHUNK = 30000;
const KB_INDEX_MAX_CHUNKS = 150;
const KB_INDEX_TTL = 300;
// #7 — "See also" from KbViews co-occurrence (no AI, just counting): items a rep
// opened in the same (rep, day) session as the current one, ranked by co-views.
const KB_RELATED_MIN_COVIEWS = 2;     // silent below this — thin data shows nothing
const KB_RELATED_TOP = 5;
// ── Usage feedback loop (drawer + Reference reader) ───────────────────────
// Append-only KbViews tab in the KB spreadsheet: one tiny PHI-free row per
// article/embed open (timestamp, itemId, repId, context). Written
// fire-and-forget from the client; aggregated on demand for managers so the
// "most referenced during calls" signal drives conversion/curation priority.
const KB_VIEWS_TAB = 'KbViews';
// Cycle 28 F12: KbViews rows one person may add in an hour. An article open
// is a row; a busy hour on calls is a few dozen. The ActivityLog and ViewUsage
// beacons were limited (FS3, `VIEW_USAGE_RATE_MAX_PER_HOUR`); this one was not.
const KB_VIEW_RATE_MAX_PER_HOUR = 240;
const KB_VIEWS_HEADERS = ['Timestamp', 'ItemId', 'RepId', 'Context'];
const KB_VIEWS_MAX_SCAN = 4000;   // bounded tail scan, INV-13 spirit
// F18: review-due payload cap, reported with the pre-slice total so a long
// backlog does not render as "exactly 50 items are due".
const KB_REVIEW_DUE_CAP = 50;
const KB_USAGE_WINDOW_DAYS = 30;
const KB_USAGE_TOP_N = 5;
// ── Self-improving-KB loop: rep freshness signal (#2) + content-gap requests
// (#1). Both feed the manager review workflow. Two new PHI-free-by-policy tabs
// in the KB spreadsheet (the KbViews posture — deployer-only, append-only, zero
// new operator state).
const KB_FEEDBACK_TAB = 'KbFeedback';
const KB_FEEDBACK_HEADERS = ['Timestamp', 'ItemId', 'RepId', 'RepName', 'Kind', 'Note'];
const KBF = { TS: 0, ITEM_ID: 1, REP_ID: 2, REP_NAME: 3, KIND: 4, NOTE: 5 };
// E3 (cycle 25, operator 2026-10-15): 'suggest' is the handbook reader's
// "Suggest an edit" — it was written as 'stale', so a suggested wording and an
// "out of date" click read the same in the queue. Both are OPEN until the
// item's next review, and both carry the rep's note.
const KB_FEEDBACK_KINDS = { helpful: 1, notHelpful: 1, stale: 1, suggest: 1 };
const KB_FEEDBACK_NOTED = { stale: 1, suggest: 1 };   // the kinds that keep a note and stay open until a review
const KB_FEEDBACK_NOTE_MAX = 500;
const KB_FEEDBACK_MAX_SCAN = 4000;
const KB_REQUESTS_TAB = 'KbContentRequests';
const KB_REQUESTS_HEADERS = ['Timestamp', 'ReqId', 'RepId', 'RepName', 'Topic', 'Note', 'Query', 'Status', 'ResolvedAt', 'ResolvedBy'];
const KBR = { TS: 0, REQ_ID: 1, REP_ID: 2, REP_NAME: 3, TOPIC: 4, NOTE: 5, QUERY: 6, STATUS: 7, RESOLVED_AT: 8, RESOLVED_BY: 9 };
const KB_REQUEST_TOPIC_MAX = 200;
const KB_REQUEST_NOTE_MAX = 1000;
const KB_REQUESTS_MAX_SCAN = 2000;
const KB_REQUESTS_RESOLVED_TAIL = 10;
// E6 (cycle 25, G4, operator 2026-10-14): the Reference search signal — what
// reps search for, and what found nothing, without storing what they typed. A
// typed search (the Reference box and the drawer — never the AI guidance or the
// Issue-field strip, which carry rep text) is reduced to the terms of an
// ADMIN-AUTHORED vocabulary: the auto-tag taxonomy, the handbook glossary,
// published handbook headings and the HCPCS codes in OopPricing. Only those
// terms are written; everything else is dropped, so the KB store stays
// PHI-free by construction (g146, g167 — the vocabulary is never built from rep
// text). No rep id or name is stored: team-level counts only. One person's
// repeats of a term within KB_SEARCH_SIGNAL_DEDUPE_SECS count once (the box
// searches as they type). Kept KB_SEARCH_SIGNAL_DAYS by the nightly diagnostics
// purge; read by the admin-only kbGetSearchSignal and the content-request hint.
const KB_SEARCH_SIGNAL_TAB = 'KbSearchSignal';
const KB_SEARCH_SIGNAL_HB_TAB = 'KbSearchSignalHb';   // HB1.4: the handbook app's searches — its own tab (appendRow only), the same report and purge
const KB_SEARCH_CONFIG_TAB = 'KbSearchConfig';        // HB1.4: the synonyms + auto-tag rules mirrored for the handbook app (A2, JSON)
const KB_SEARCH_CONFIG_HEADERS = ['Config'];
const KB_SEARCH_SIGNAL_HEADERS = ['Timestamp', 'Term', 'Source', 'Event'];
const KBSS = { TS: 0, TERM: 1, SOURCE: 2, EVENT: 3 };
const KB_SEARCH_SIGNAL_TEXT_IDX = [KBSS.TERM];   // a term is kept as typed text ('@' — a heading like "3/4" must not become a date)
const KB_SEARCH_SIGNAL_SOURCES = ['hcpcs', 'glossary', 'tag', 'heading'];   // also the precedence when two sources share a term
const KB_SEARCH_SIGNAL_EVENTS = ['search', 'zero'];   // a search with the term; a search with the term that found nothing
const KB_SEARCH_SIGNAL_DAYS = 90;
const KB_SEARCH_SIGNAL_MIN = 2;            // a term shows once it was searched at least this often in the window
const KB_SEARCH_SIGNAL_DEDUPE_SECS = 21600; // CacheService's ceiling (6 h)
const KB_SEARCH_SIGNAL_TERMS_MAX = 5;      // terms recorded from one search
const KB_SEARCH_SIGNAL_SCAN_MAX = 20000;   // rows the report reads back (it says when this cuts the window)
const KB_SEARCH_SIGNAL_SHOW = 40;          // terms the report lists
const KB_SEARCH_SIGNAL_HINT_MAX = 3;       // terms a content request's hint names
const KB_SEARCH_VOCAB_MAX = 4000;          // vocabulary entries kept
const KB_SEARCH_VOCAB_HEADING_WORDS = 6;   // a longer heading is not something a rep types
const KB_SEARCH_VOCAB_TTL = 3600;          // the vocabulary is cached this long, keyed by its code and the KB generation
const KB_SEARCH_VOCAB_CACHE_PREFIX = 'kb_signal_vocab:';
const KB_EMBED_SCAN_CAP = 150;   // #3 — max embeds Drive-probed per Storage Health run
// #4 — article revision history. One append-only snapshot of the PRIOR content
// per edit/revert (so a manager can view history + roll back). PHI-free by policy.
const KB_REVISIONS_TAB = 'KbRevisions';
const KB_REVISIONS_HEADERS = ['CapturedAt', 'RevId', 'ItemId', 'Title', 'Type', 'BodyMd', 'DriveKind', 'DriveFileId', 'PriorUpdatedAt', 'PriorUpdatedBy', 'ReplacedBy', 'Action'];
const KBREV = { CAPTURED_AT: 0, REV_ID: 1, ITEM_ID: 2, TITLE: 3, TYPE: 4, BODY_MD: 5, DRIVE_KIND: 6, DRIVE_FILE_ID: 7, PRIOR_UPDATED_AT: 8, PRIOR_UPDATED_BY: 9, REPLACED_BY: 10, ACTION: 11 };
const KB_REVISIONS_MAX_SCAN = 4000;
const KB_REVISIONS_PER_ITEM = 30;   // most-recent snapshots surfaced per item
// Batch M1 — the CSR Procedures Manual import. The manual's build writes
// articles.json (manual/export_reference.py); an admin points kbImportManual at
// it on Drive. Every article id is `man-…` (the prefix is how a manual article
// is told apart from a hand-written one). The ledger records, per article, the
// export's SourceHash and a hash of the dept/title/body the import WROTE — so a
// re-import of unchanged source writes nothing, and an article someone edited
// in the app (its row no longer hashes to BodyHash) is skipped and reported,
// never overwritten.
const KB_MANUAL_ID_RE = /^man-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KB_MANUAL_IMPORT_TAB = 'ManualImport';
const KB_MANUAL_IMPORT_HEADERS = ['Id', 'SourceHash', 'BodyHash', 'ImportedAt', 'ImportedBy'];
const KBMI = { ID: 0, SOURCE_HASH: 1, BODY_HASH: 2, IMPORTED_AT: 3, IMPORTED_BY: 4 };
const KB_MANUAL_MAX_ARTICLES = 400;   // the manual is ~160; a file far past this is not the manual
const KB_MANUAL_FILE_MAX = 5000000;   // characters — manual.json is ~1.6 MB with its images (M3); it arrives as text from the admin's browser (M4-FU3)
// Batch M2 — the export is ONE file, manual.json: {format, version, built,
// router, changelog, articles}. The meta (everything but the articles) lives in
// the ManualMeta tab — A2 holds its JSON — and drives the Manual reader: the
// version line, the "Updated" badges and the Ctrl+K drawer's call router.
const KB_MANUAL_FORMAT = 'ums-manual/1';
const KB_MANUAL_META_TAB = 'ManualMeta';
const KB_MANUAL_META_CACHE_KEY = 'kb_manual_meta_v1';
const KB_MANUAL_META_MAX = 45000;    // chars — one cell, under the 50k Sheets limit
const KB_MANUAL_SYNONYMS_MAX = 300;  // glossary abbreviations the export may send as search synonyms (M5b; the manual has ~100)
// Batch M4 — "recently changed": the changelog entries the What's new panel and
// the Reference landing list (getWhatsNew carries them, one rule for both). The
// badge on a section keeps the build's own 12-month window; this list is the
// short one a rep scans.
const KB_MANUAL_RECENT_DAYS = 90;
const KB_MANUAL_RECENT_MAX = 8;
const KB_MANUAL_READONLY_MSG = 'This section comes from the Policies & Procedures Handbook. Change it in the handbook source and re-import — edits made here would be overwritten or lost.';
// Batch M3 — the manual's images. manual.json carries them ({key: {alt, kind,
// dataUri}}). M4-FU3 (2026-09-29): this domain's administrator has DISABLED
// Apps Script's Drive service, so they are stored IN the ManualImages tab —
// each image's base64 split across rows of KB_MANUAL_IMAGE_CELL_MAX characters
// (a cell holds 50,000), one row per piece, keyed by key + content hash. An
// import rewrites the tab only when an image changed. Readers ask
// getManualImages for a page's images in one call; it reads only this tab.
const KB_MANUAL_IMAGES_TAB = 'ManualImages';
// HB3.1 — the handbook's official quizzes (manual/data/quizzes.json, checked
// by manual/quizzes.py, carried in manual.json): one row per quiz, the
// questions as JSON with their answer key. The app never sends a client this
// tab — the handbook app strips the key (quizStripQuestion_) before a quiz
// leaves its server. Written by the import only, and only when it changed.
const KB_MANUAL_QUIZZES_TAB = 'ManualQuizzes';
const KB_MANUAL_QUIZZES_HEADERS = ['Id', 'Title', 'Section', 'Anchor', 'PassPct', 'QuestionsJson'];
const KB_MANUAL_QUIZZES_TEXT_IDX = [0, 1, 2, 3, 5];   // every column but PassPct is text ('@')
const KB_MANUAL_QUIZ_ID_RE = /^q-[a-z0-9]+(?:-[a-z0-9]+)*$/;   // mirrors manual/quizzes.py ID_RE (pinned)
const KB_MANUAL_QUIZ_ID_MAX = 48;
const KB_MANUAL_QUIZZES_MAX = 300;
// HB4.1 — the handbook's form library (manual/data/forms.json, checked by
// manual/forms.py, the PDFs from the repo's forms/ folder, carried in
// manual.json as data URIs). Stored in the ManualFiles tab in the ManualImages
// row shape — the PDF's base64 split across rows by part, keyed by form key +
// content hash — so the images' ledger and reader serve it, with the form's
// title, summary and sections (JSON) as trailing columns on every row. Written
// by the import only, and only when a form changed; the handbook app reads it.
const KB_MANUAL_FILES_TAB = 'ManualFiles';
const KB_MANUAL_FILES_HEADERS = ['Key', 'Sha', 'Type', 'Kind', 'Part', 'Data', 'ImportedAt', 'Title', 'Summary', 'Sections'];
const KBMF = { TITLE: 7, SUMMARY: 8, SECTIONS: 9 };   // the trailing columns; 0–6 are KBMG's
const KB_MANUAL_FILES_TEXT_IDX = [0, 1, 2, 3, 5, 7, 8, 9];   // every column but Part and ImportedAt is text ('@')
const KB_MANUAL_FORM_KEY_RE = /^form-[a-z0-9]+(?:-[a-z0-9]+)*$/;   // mirrors manual/forms.py ID_RE (pinned)
const KB_MANUAL_FORM_KEY_MAX = 48;
const KB_MANUAL_FORM_TITLE_MAX = 120;
const KB_MANUAL_FORM_SUMMARY_MAX = 300;
const KB_MANUAL_FORM_SECTIONS_MAX = 8;
const KB_MANUAL_FORMS_MAX = 40;
const KB_MANUAL_FORM_MAX_BYTES = 1024 * 1024;   // one PDF; the EAA is ~200 KB
const KB_MANUAL_FORM_TYPES = ['application/pdf'];
const KB_MANUAL_FORM_CACHE_PREFIX = 'kbmform_';   // + content hash (g157)
const KB_MANUAL_IMAGES_HEADERS = ['Key', 'Sha', 'Type', 'Kind', 'Part', 'Data', 'ImportedAt'];
const KBMG = { KEY: 0, SHA: 1, TYPE: 2, KIND: 3, PART: 4, DATA: 5, IMPORTED_AT: 6 };
const KB_MANUAL_IMAGE_CELL_MAX = 45000;        // base64 characters per row — under the 50,000-character cell limit
const KB_MANUAL_IMAGE_KEY_RE = /^(icon|thumb|fig)-[a-z0-9-]{1,80}$/;
const KB_MANUAL_IMAGE_TYPES = ['image/png', 'image/jpeg'];
const KB_MANUAL_IMAGES_MAX = 400;              // the manual cites ~160
const KB_MANUAL_IMAGE_MAX_BYTES = 1024 * 1024; // one image; the largest figure is ~85 KB
const KB_MANUAL_IMAGES_BATCH = 40;             // keys per getManualImages call
const KB_MANUAL_IMAGE_CACHE_PREFIX = 'kbmimg_'; // + content hash: names the bytes, not the code, so deployments may share it (g157)
// ── Insurance payor lookup (operator 2026-08-25 — batch 3) ──────────────────
// A ~1,000-row payor/HCPCS acceptance sheet lives with another dept and was
// too slow to reference mid-call. The operator's cleaned CSV imports into an
// `InsurancePayors` tab in the KB spreadsheet (PHI-free by policy — plan
// names + acceptance criteria only, never a patient), and this endpoint is a
// DETERMINISTIC search over it: a wrong in/out-of-network answer is a billing
// error, and deterministic matching's failure mode is "no match" (visible),
// not a confident wrong answer. Reps read via the server and never open the
// sheet (the KB posture).
//
// Bounded read (the INV-46 family): the NAME column is scanned for scoring;
// only the top-N matched rows are fetched full-width. Column semantics are
// discovered BY HEADER NAME (the csrTransferQueueColumns_ precedent — the
// operator's other CSV pages vary in shape, so fixed positions would drift):
// waystar/network/qualif/reimbur match the known fields; EVERY other
// non-empty header is a generic attribute column (the per-HCPCS acceptance
// grid, the Hawaii marker, whatever a future import adds) passed through
// VERBATIM — the operator rule: unknown tokens render as-is in neutral tone,
// never guessed at.
// ── OOP pricing lookup (operator 2026-09-16) ────────────────────────────────
// Out-of-pocket prices for items a patient is most likely to order OOP. The
// operator maintains them in a tab of the KB spreadsheet, read LIVE on every
// lookup — NOT imported the way the payor table is.
//
// WHY LIVE, and it is the whole design: the payor table is ADVISORY (an
// unlisted plan falls through to the TRY rules, and a stale copy costs a
// re-check), but a rep QUOTES an OOP price and TAKES PAYMENT on that call.
// Under an import model the app's copy lags the operator's sheet by however
// long since the last upload, and the failure is a rep collecting a superseded
// price — discovered from the customer, never from the app.
//
// Columns are discovered BY HEADER NAME, not by position (the
// searchInsurancePayors discipline): the operator owns the file and may
// reorder it. The FIRST column is the item name the search scans. Anything
// the role matcher does not recognise rides along as a verbatim attribute —
// unknown tokens render as-is, never guessed at.
// WHERE IT LIVES (operator 2026-09-16, revised same day): a NAMED TAB in the
// KB spreadsheet, not a store of its own. `InsurancePayors` is already an
// operator-imported, read-only lookup table in that store — same class
// (PHI-free by policy), same maintainer, same access pattern, and the OOP
// search literally reuses the payor scorer. A second spreadsheet bought a
// Script Property and a Storage Health row and nothing else.
//
// It is NOT in the Intake store, which was the other candidate: Intake is PHI
// and the app WRITES to it, so pricing there would mean anyone maintaining
// prices needs edit access to patient submissions.
const OOP_PRICING_TAB = 'OopPricing';
const OOP_MAX_ROWS = 5000;      // bounded tail — the INV-46 family
const OOP_TOP = 8;              // top-N fetched full-width; ties ride along so the REP judges
// NO result cache, deliberately — searchInsurancePayors has none either, and
// here a cache is the staleness this whole design exists to remove. The plan
// said "cache SHORT"; the honest answer on a price someone collects on is
// "do not cache at all". One openById per lookup is what every other resolver
// already costs.
// OOP-B — the most price lines one external email may carry. A quote is a
// COMMITMENT (the rep takes payment on that call), so every inserted line is
// re-verified against the live sheet at send time and every one of them lands
// in the audit row. The cap bounds both: the verification read and the audit
// details string. Ten is far above any real quote and well under either limit.
const OOP_QUOTE_MAX = 10;
// 26post O1 (operator 2026-12-09) — the OOP Order tool: an item picked from the
// pricing sheet, a delivery method that is one of its price columns, a quantity.
const OOP_ORDER_QTY_MAX = 99;
const OOP_ORDER_ITEMS_MAX = 10;   // 28post Batch 6: items on one order — the window's CN_OOP_ITEMS_MAX is its twin (pinned)
const OOP_ORDER_ELIG = ['yes', 'no', 'unknown', 'unchecked'];   // the delivery-area answer the order carries
const OOP_ORDER_WHY_MAX = 300;
// 26post O2 (operator 2026-12-09) — item images. The operator puts a picture
// IN the OopPricing image cell (Insert → Image in cell, or by URL). An admin
// press reads that column on the server — a cell image's Google-hosted URL is
// tagged with the deployer's account, so it is fetched here and NEVER sent to a
// page — and keeps each image in the KB store's OopImages tab, keyed by its
// content (the KbImages row shape), with an index from item (name + code) to
// key. The tabs are the app's own; the operator edits only the pricing sheet.
const OOP_IMAGES_TAB = 'OopImages';
const OOP_IMAGES_HEADERS = KB_MANUAL_IMAGES_HEADERS;
const OOP_IMAGE_KEY_RE = /^oopimg-[a-f0-9]{24}$/;
const OOP_IMAGE_INDEX_TAB = 'OopImageIndex';
const OOP_IMAGE_INDEX_HEADERS = ['Item', 'Code', 'Key', 'Status', 'Detail', 'SourceSig', 'ReadAt'];
const OOP_IMAGES_BATCH = 8;                 // keys per getOopItemImages call
const OOP_IMAGE_CACHE_PREFIX = 'oopimg_';   // + content hash
const OOP_IMAGE_SYNC_MAX = 250;             // images fetched per press — the rest are read by the next
const OOP_IMAGE_THUMB_PX = 600;             // a Google-hosted image is asked for at this size first
const OOP_EMAIL_PICS_MAX_BYTES = 8388608;   // 28post Batch 7: the pictures one order's email may carry (8 MB) — one past it is left out and named

// ── ELIG (operator 2026-09-16) — area eligibility off the same column ───────
// The OOP sheet's "Area Eligibility" column states the rule for an order going
// THROUGH INSURANCE. Paying out of pocket TRANSFORMS it, and the transform is
// not a lookup table — it is one rule that keeps working on values nobody has
// written yet:
//
//   A restriction that exists because of WHO IS PAYING lifts when nobody is
//   billing insurance. A restriction that exists because of HOW IT PHYSICALLY
//   GETS THERE does not.
//
// A state limit is licensure and network: it lifts. A delivery radius is a van:
// it does not. So `TX` means Texas through insurance and the whole US out of
// pocket, while `100 miles of Dallas` means 100 miles either way. Both verdicts
// are shown, labelled — a rep mid-call is usually deciding BETWEEN the two, and
// a payment-method toggle would make them ask the question twice.
//
// UNKNOWN never lifts. A value the parser cannot read might be a delivery
// constraint, and guessing in the permissive direction is the one guess that
// puts an undeliverable order in the system.
const OOP_ELIG_MAX_ITEMS = 60;      // items returned by one eligibility check
// Straight-line distance is never LONGER than the drive, so a radius verdict of
// NO is certain while a YES near the boundary is provisional. This is the band
// (as a fraction of the limit) inside which a YES says so rather than implying
// a precision the measurement does not have.
const OOP_ELIG_NEAR_BAND = 0.8;
// The delivery-reach table, a NAMED TAB beside the pricing one. It carries TWO
// row kinds under a `Type` column, because they answer the same question from
// two directions:
//   warehouse | Name + Address  → the vocabulary the radius grammar matches,
//                                 and the address that gets geocoded
//   city      | Name + State + Accepts → places we deliver POVs/scooters to
//
// A SHEET, not a Script Property, and the reason is a failure mode rather than
// convenience: a malformed JSON property fell back to a CONFIG seed of bare
// city names, which geocode to city CENTRES — so a warehouse twenty miles out
// of town made every near-boundary radius answer wrong by up to twenty miles,
// silently. That is the plausible-substitute failure (g114) the radius verdict
// exists to avoid. **There is deliberately NO SEED and NO FALLBACK:** a missing
// or empty tab makes radius rules read UNKNOWN and says so in the diagnostics.
const LOCATION_ACCEPTANCE_TAB = 'LocationAcceptance';
const LOC_MAX_ROWS = 2000;      // bounded tail — the INV-46 family
// Two-letter codes the STATES grammar accepts. The 50 states plus DC and PR —
// a token outside this list is not a state code, and a value made only of
// tokens outside it parses as UNKNOWN rather than as a state rule.
const US_STATE_CODES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY','DC','PR',
];
// K4 (cycle 22): the FULL names a LocationAcceptance State cell may carry
// instead of a code ("Texas"). `locStateCode_` reads either; anything else is
// UNREADABLE, never a mismatch — a State cell of "Texas" used to compare as
// unequal to the geocoder's "TX" and turned a listed city into a confident NO.
const US_STATE_NAMES = {
  'alabama': 'AL', 'alaska': 'AK', 'arizona': 'AZ', 'arkansas': 'AR', 'california': 'CA',
  'colorado': 'CO', 'connecticut': 'CT', 'delaware': 'DE', 'florida': 'FL', 'georgia': 'GA',
  'hawaii': 'HI', 'idaho': 'ID', 'illinois': 'IL', 'indiana': 'IN', 'iowa': 'IA',
  'kansas': 'KS', 'kentucky': 'KY', 'louisiana': 'LA', 'maine': 'ME', 'maryland': 'MD',
  'massachusetts': 'MA', 'michigan': 'MI', 'minnesota': 'MN', 'mississippi': 'MS', 'missouri': 'MO',
  'montana': 'MT', 'nebraska': 'NE', 'nevada': 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
  'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', 'ohio': 'OH',
  'oklahoma': 'OK', 'oregon': 'OR', 'pennsylvania': 'PA', 'rhode island': 'RI', 'south carolina': 'SC',
  'south dakota': 'SD', 'tennessee': 'TN', 'texas': 'TX', 'utah': 'UT', 'vermont': 'VT',
  'virginia': 'VA', 'washington': 'WA', 'west virginia': 'WV', 'wisconsin': 'WI', 'wyoming': 'WY',
  'district of columbia': 'DC', 'washington dc': 'DC', 'puerto rico': 'PR',
};
const INS_PAYOR_TAB = 'InsurancePayors';
const INS_PAYOR_TOP = 8;
// PT3: the most listings of a matched plan in OTHER payor tables one search
// reads to compare answers ("Also on … — answer differs") — bounded, like the
// search's own reads (INV-46).
const INS_PAYOR_ALSO_MAX = 12;
// Cycle 28 F2: the near-spelling step before "not listed". A typed word is
// compared with the sheets' words only when it has at least MIN_LEN letters
// (a short word is one slip from too many others); a word of LONG letters or
// more may be two slips off, a shorter one only one. At most MAX_WORDS typed
// words are read this way, each as at most MAX_READS sheet words.
const INS_PAYOR_NEAR_MIN_LEN = 5;
const INS_PAYOR_NEAR_LONG = 8;
const INS_PAYOR_NEAR_MAX_WORDS = 3;
const INS_PAYOR_NEAR_MAX_READS = 3;
// FO-28-2: two DIFFERENT programs whose names are two letters apart. Typed as
// they stand, neither is a misspelling of the other, whatever tables are loaded.
const INS_PAYOR_PROGRAM_WORDS = ['medicare', 'medicaid'];
// PT4: a code the source sheet mistyped in a column header, corrected at import
// (and listed in the preview) — only as the operator confirmed it.
const INS_CODE_HEADER_FIXES = {
  E1930: { to: 'E1390', why: 'E1390 is the oxygen concentrator — the operator confirmed, 2026-11-10' },
};
// PT1a (operator 2026-11-09): the source sheet's standing note — the rule its
// top-left cell states for every plan ("No power orders in OR, WA, ID…"). A
// source-format import stores it here and every insurance result shows it.
// PT1: ONE key for every payor table, a map {dataTableKey: {text, key, at, by}}
// — `key` is the source export's own key ("Try = Create account…"). A value
// in PT1a's single-table shape ({text, at, by}) reads as InsurancePayors'.
// A few hundred characters per table (g07); there is no seed.
const INS_PAYOR_NOTE_PROP = 'INS_PAYOR_NOTE';
const INS_PAYOR_NOTE_MAX = 2000;
// FO-26-97 (operator 2026-12-09): a payor table imported this many days ago or
// more is said to be old on every answer it gives — its source sheet is
// maintained by someone else and changes without the app being told.
const INS_PAYOR_STALE_DAYS = 90;
// D2 (operator 2026-10-27): payor alias FAMILIES the Synonyms editor offers
// when one of their terms appears in the InsurancePayors sheet. A suggestion,
// never a write: the admin reviews the lines and saves them into
// KB_SEARCH_SYNONYMS, the one alias list both searches read. A term that is
// also a state code or an everyday word ("va", "ma", "hip") is left out,
// because it would read as a state in the payor search or widen KB search.
const INS_PAYOR_ALIAS_FAMILIES = [
  ['uhc', 'unitedhealthcare', 'united healthcare', 'united health care'],
  ['bcbs', 'blue cross blue shield', 'blue cross and blue shield', 'bluecross blueshield'],
  ['tricare', 'champus'],
  ['amerigroup', 'wellpoint'],
  ['anthem', 'elevance'],
  ['kaiser', 'kaiser permanente', 'kp'],
  ['wellcare', 'well care'],
  ['hcsc', 'health care service corporation'],
  ['harvard pilgrim', 'hphc'],
  ['bcn', 'blue care network'],
  ['hap', 'health alliance plan'],
  ['superior', 'superior healthplan', 'superior health plan'],
  ['chip', 'childrens health insurance program'],
];
const INS_PAYOR_MAX_ROWS = 5000;
// ════════════════════════════════════════════════════════════════════════════
//  REFERENCE DATA TABLES — operator-uploaded CSV → a NAMED KB sheet tab
//  (operator 2026-08-25)
//
//  The insurance lookup queries a sheet TAB, not an article: it has its own
//  search endpoint, tone legend and column semantics, so the payor CSV is a
//  QUERYABLE DATASET, not prose. Updating it meant File → Import → "Insert new
//  sheet(s)" → rename the tab by hand, every time — the one manual step left in
//  that feature. This replaces it with an upload.
//
//  THE ALLOWLIST IS THE SECURITY BOUNDARY. `KB_DATA_TABLES` names the only tabs
//  an upload may write, and each entry says what the app expects of the file.
//  Without it this would be an arbitrary sheet-writer aimed at the KB store —
//  an admin-gated endpoint that can overwrite ANY tab is a different (and much
//  worse) thing than one that can refresh a known dataset. A tab not in the map
//  is refused BY NAME, and adding one is a deliberate code change beside the
//  reader that consumes it.
const KB_DATA_TABLES = {
  InsurancePayors: {
    tab: INS_PAYOR_TAB,
    label: 'Insurance payor acceptance',
    describe: 'Payor / plan rows behind the Reference insurance lookup',
    // The FIRST column is the name column searchInsurancePayors scans — a CSV
    // whose first column is something else would silently search the wrong
    // field and return nothing for every real query, which reads as "we do not
    // take that plan". Warn, do not block: the operator owns the source file
    // and may legitimately re-title the column.
    // Measured against the operator's real export, whose first column is
    // titled 'Insurance' — a warning that fires on the actual file is a
    // false alarm, and false alarms are how a check stops being read
    // (INV-186 applied to a one-off validator).
    nameHeader: /payor|plan|name|insur/i,
    minCols: 2,
    // PT1a: the upload also takes the SOURCE sheet's own export (two header
    // rows, a note in A1, a key in the trailing columns) and converts it —
    // insPayorFromSource_. A file already in this tab's shape imports as before.
    sourceFormat: 'payorAcceptance',
    // PT1: the label the insurance lookup groups this table's plans under.
    payorTable: 'Medicare / MA',
  },
  // PT1 (operator 2026-11-09): the source sheet's Primary Medicaid tab — the
  // same layout, its own rule and key; searched with every payor table.
  MedicaidPayors: {
    tab: 'MedicaidPayors',
    label: 'Primary Medicaid acceptance',
    describe: 'Primary Medicaid payor / plan rows behind the Reference insurance lookup',
    nameHeader: /payor|plan|name|insur|medicaid/i,
    minCols: 2,
    sourceFormat: 'payorAcceptance',
    payorTable: 'Primary Medicaid',
  },
  // PT2 (operator 2026-11-10): the source sheet's UHC-by-state and BCBS / Anthem
  // tabs — grouped by state in the sheet; the converter gives every plan its
  // State (and BCBS its insurer as Company).
  UhcPayors: {
    tab: 'UhcPayors',
    label: 'UHC by state acceptance',
    describe: 'UnitedHealthcare plans by state behind the Reference insurance lookup',
    nameHeader: /payor|plan|name|insur|uhc|united/i,
    minCols: 2,
    sourceFormat: 'payorAcceptance',
    payorTable: 'UHC by state',
  },
  BcbsPayors: {
    tab: 'BcbsPayors',
    label: 'BCBS / Anthem acceptance',
    describe: 'Blue Cross Blue Shield and Anthem plans by state behind the Reference insurance lookup',
    nameHeader: /payor|plan|name|insur|bcbs|blue|anthem/i,
    minCols: 2,
    sourceFormat: 'payorAcceptance',
    payorTable: 'BCBS / Anthem',
    beforeSections: 'drop',   // FO-26-2 (operator 2026-12-08): the rows above Alabama are hidden in the sheet — left out, and the preview says so
  },
  // PT4 (operator 2026-11-10): the non-PMD sheet — a row per PAYOR, item
  // categories over its codes, its key written below the table.
  ManualMobilityPayors: {
    tab: 'ManualMobilityPayors',
    label: 'Manual mobility acceptance',
    describe: 'Manual mobility and other non-PMD items by payor behind the Reference insurance lookup',
    nameHeader: /payor|plan|name|insur/i,
    minCols: 2,
    sourceFormat: 'payorAcceptance',
    payorTable: 'Manual Mobility items',
  },
};
const KB_DATA_TABLE_MAX_ROWS = 5000;
const KB_DATA_TABLE_MAX_COLS = 60;
const KB_DATA_TABLE_MAX_CHARS = 6000000;   // ~4.5MB of CSV after base64 decode
const KB_DATA_TABLE_MAX_CELL_CHARS = 50000;   // ADM-05: Sheets' per-cell ceiling — refused before the live tab is cleared
// ── Reference comments, Phase A (pilot round 3 #6) ──────────────────────────
// A visible per-article comment thread — the DISCUSSION complement to the
// private kbFlagItem signal (INV-139). Append-only `KbComments` tab in the KB
// spreadsheet (PHI-free-by-policy like every KB store — the UI carries the
// reminder); moderation is SOFT-delete (Status='deleted', the append-only
// posture — rows are never removed), author-or-manager. Phase A surfaces
// comments in the Reference TAB reader only — the Ctrl/⌘+K drawer is the
// mid-call surface and stays comment-free (the INV-139 drawer-parity
// follow-on shape; add it there only if reps ask).
const KB_COMMENTS_TAB = 'KbComments';
const KB_COMMENTS_HEADERS = ['CommentId', 'ItemId', 'EmpId', 'EmpName', 'Text', 'AtMs', 'Status'];
const KBC = { ID: 0, ITEM_ID: 1, EMP_ID: 2, EMP_NAME: 3, TEXT: 4, AT_MS: 5, STATUS: 6 };
const KB_COMMENT_MAX_CHARS = 2000;
const KB_COMMENTS_SCAN = 2000;      // bounded tail — reads stay cheap as the tab grows
const KB_COMMENTS_LIST_CAP = 100;   // payload cap; pre-slice total reported (INV-169)
// ── KB Phase 2b — converter image export ────────────────────────────────────
// The converter emits kbdoc:<fileId>:<n> image tokens (read-only, INV-115);
// kbSaveItem resolves them at save: re-walk the Doc in the SAME order, export
// the blobs to a deployer-owned "KB Images" Drive folder (Script Property
// KB_IMAGES_FOLDER_ID, auto-provisioned, domain-link-viewable), and swap each
// token for the Drive thumbnail URL kbMd_ renders. Exported files use the
// deterministic name kbdoc-<fileId>-<n> and are REUSED on re-save (idempotent,
// no folder litter) — delete the exported file to force a refresh after the
// Doc's image changed.
const KB_IMAGES_FOLDER_PROP = 'KB_IMAGES_FOLDER_ID';
const KB_DOC_IMAGE_CAP = 20;   // per-doc export cap — extras stay placeholders
// --- Drive capability (operator 2026-09-09) --------------------------------
// Every Drive call in this project runs on ONE grant: the web app is
// executeAs USER_DEPLOYING, so the token is the DEPLOYING account's. A
// `clasp push` + New version NEVER re-prompts for consent, so a deploy that
// widens the auto-detected scope set leaves that grant short and every Drive
// call fails with Apps Script's missing-SCOPE refusal — raised by the runtime
// before any request reaches Drive, which is why the execution log carries
// nothing further. Nothing surfaced it: the editor suite makes ZERO DriveApp
// calls, so a green runAllTests says nothing about Drive.
const DRIVE_WRITE_SCOPE = 'https://www.googleapis.com/auth/drive';
const DRIVE_ACCESS_CACHE_KEY = 'drive_access_v1';
const DRIVE_ACCESS_CACHE_SEC = 300;
const DRIVE_REAUTH_HINT = 'the DEPLOYING account must re-authorize — open the Apps Script editor, run any function, and accept the Drive permission (a clasp push + New version never re-prompts). If Google refuses the consent screen, the scope is blocked by Workspace admin policy.';
/** DRV-1 (cycle 23) — the ONE message for a disabled Drive service, shared by
 *  every surface that hits it (image export, paste upload, QA sync, QA
 *  playback), so none of them names a cause the operator can act on wrongly. */
const DRIVE_DISABLED_MSG = 'Apps Script\u2019s Drive service is disabled for this domain (a Workspace admin setting) \u2014 ' +
  'nothing about this app\u2019s folder ids or permissions can fix it. Ask IT to allow Drive for Apps Script.';
// ── KB Phase 3 — paste-a-screenshot upload (article editor) ─────────────────
// The editor textarea accepts a pasted image: the client reads it as a data
// URL and calls kbUploadImage, which exports the blob to the same KB Images
// folder Phase 2b provisions and returns the thumbnail URL the editor inserts
// as markdown. The KB is PHI-free BY POLICY — the editor reminds the manager
// to scrub patient data before pasting. Orphaned uploads (pasted but never
// saved into an article) stay in the folder — trim manually if it bothers you
// (same posture as KbViews growth).
const KB_IMG_UPLOAD_MAX_CHARS = 4 * 1024 * 1024;   // base64 chars ≈ 3MB binary — the request sanity cap, before the store cap below
const KB_IMG_UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
// ── DRV-3 (cycle 23 Batch 12, operator 2026-10-05): article images live in the
// KbImages TAB, not a Drive folder — this domain disables Apps Script's Drive,
// so every image the converter exported or a paste uploaded was unreadable.
// The ManualImages row shape (Key, Sha, Type, Kind, Part, Data, ImportedAt —
// KBMG), its ledger and its reader are shared; the difference is that this tab
// is APPEND-ONLY (an article holds a key for good) and keyed by CONTENT hash,
// so storing the same image twice stores it once. An article cites
// `![alt](kbimg:<key>)`; any employee reads it through getKbImages. Kind is
// 'paste' or 'doc'. Old Drive-thumbnail links keep rendering through the http
// path and the kbGetImageData fallback below.
const KB_IMAGES_TAB = 'KbImages';
const KB_IMAGES_HEADERS = KB_MANUAL_IMAGES_HEADERS;
const KB_IMAGE_KEY_RE = /^kbimg-[a-f0-9]{24}$/;
const KB_IMAGE_MAX_BYTES = 1572864;            // 1.5 MB per image (operator default); the client downscales pasted images to fit
const KB_IMAGES_BATCH = 6;                     // keys per getKbImages call — an article image is far larger than a manual icon
const KB_IMAGE_CACHE_PREFIX = 'kbimg_';        // + content hash (g157: names the bytes, not the code)
// FO-26-98 (operator 2026-12-09): an article image no stored text names —
// no article, revision, comment, quiz or employee document in the KB or HR
// spreadsheets — may be removed by an admin, but only once it has been stored
// this many days: an image pasted into an editor is stored before the article
// that cites it is saved, and the editor may still be open.
const KB_IMAGE_ORPHAN_GRACE_DAYS = 30;
// The image tabs themselves (their key column names every key) are not read as
// references; every other tab of the KB and HR spreadsheets is.
const KB_IMAGE_REF_SKIP_TABS = ['KbImages', 'ManualImages', 'ManualFiles', 'EmpDocFiles', 'LetterheadLogos', 'CoachingImages', 'OopImages', 'OopImageIndex'];   // 26post O2: the item images and their index name no article image
// ── Article-image fallback: serve KB Images through the app ─────────────────
// (Operator 2026-08-13.) The Drive thumbnail URLs kbMd_ renders load only for
// accounts the KB Images folder is visible to — and on this domain Workspace
// policy blocks the domain-link sharing getOrCreateKbImagesFolder_ attempts,
// so reps see the alt text plus a Workspace "blocked" page behind the anchor.
// The web app runs as the DEPLOYER, who owns the folder — so the server can
// read the bytes any rep's browser cannot. The client's onerror fallback
// (kb/script_kb.html) swaps a blocked thumbnail <img> for a data URL fetched
// here. Progressive enhancement: when the thumbnail loads (folder shared, or
// policy relaxed), this endpoint is never called.
const KB_IMG_FETCH_MAX_BYTES = 4 * 1024 * 1024;   // response cap — degrade past it
// ── Warehouse-distance lookups (` ```map ` KB block — Tier A, no billing) ────
// (Operator 2026-08-13: "don't want any cost/billing for this".) Apps Script's
// BUILT-IN Maps.newGeocoder() is the whole geo stack — free, no API key, no
// billing account, bounded by a daily courtesy quota. The endpoint geocodes
// the operator's warehouse addresses (cached PERMANENTLY in a Script Property
// — static addresses, and the cache keeps steady-state quota use at ~ONE
// geocode per lookup) plus the rep's query, and returns straight-line miles
// per warehouse. THE QUERY IS NEVER PERSISTED — no cache entry, no audit row,
// no log line: a looked-up address may be a patient's (the client UI asks for
// a ZIP for exactly that reason). Straight-line is stated as such; the
// client's Directions link is the honest path to a drive figure (INV-187).
const KB_MAP_MAX_WH = 20;
const KB_MAP_QUERY_MAX = 200;
const KB_MAP_GEOCODE_CACHE_PROP = 'KB_MAP_GEOCODE_CACHE';
const KB_MAP_GEOCODE_CACHE_MAX = 200;   // hygiene bound — the property must stay small
// ── KB AI Phase A — facet-based guidance (Reference drawer) ─────────────────
// kbGetFacetGuidance(facets): rep-callable. Sends ONLY whitelisted enum
// facets (department / update type / tags / flag type) plus excerpts from our
// own PHI-free-by-policy KB articles to the Anthropic Messages API, and
// returns a short guidance blurb with section sources for the drawer's
// Guidance card. The load-bearing privacy invariant (INV-119): no free-typed
// note text, patient data, or any non-enum value ever enters the vendor
// payload — every facet is validated against the server-side vocabularies
// (novel values DROPPED, never errored), and the prompt builder takes only
// the sanitized facets + KB chunks, so there is no parameter through which
// free text could reach the wire. Best-effort posture throughout: ANY
// failure (flag off, no key, thin retrieval, daily cap reached, vendor
// error) returns { none: true } and the drawer silently falls back to its
// existing suggestions. Results are cached org-wide for 6h per canonical
// facet hash; the cache key embeds a generation salt bumped by every KB
// save/delete (invalidateKbCache_) so edited articles invalidate at once.
const KB_AI_CACHE_PREFIX = 'kb_ai_guid_v1:';
const KB_AI_CACHE_TTL = 21600;            // 6h — the CacheService maximum
const KB_AI_GEN_PROP = 'KB_AI_GENERATION';
const KB_AI_SPEND_PROP = 'KB_AI_SPEND';   // {date, usd, calls} — daily org spend
const KB_AI_MAX_CHUNKS = 4;
const KB_AI_SCORE_FLOOR = 4;              // top-chunk minimum — thin matches never hit the API
const KB_AI_DEFAULT_MODEL = 'claude-haiku-4-5';
const KB_AI_DEFAULT_DAILY_CAP = 3;        // USD/day org-wide; Admin-adjustable (KB_AI_DAILY_CAP)
const KB_AI_CALL_RESERVE_USD = 0.02;      // L-2 — conservative per-call reservation held while a
                                          // vendor call is in flight, reconciled to actual cost
                                          // after. Bounds concurrent-miss overshoot of the daily cap.
// $/MTok per model — the Admin model <select> renders from these keys (via
// getAdminConfig), so client and server can't drift. An unknown model id
// (operator typo in KB_AI_MODEL) is costed at the most expensive known rates
// so the daily cap can never be silently undercounted.
const KB_AI_MODEL_PRICES = {
  'claude-haiku-4-5':  { input: 1.0,  output: 5.0  },
  'claude-sonnet-4-6': { input: 3.0,  output: 15.0 },
  'claude-opus-4-8':   { input: 5.0,  output: 25.0 },
};
const KB_DOC_HEADING_PREFIX = {
  TITLE: '# ', HEADING1: '# ', HEADING2: '## ', HEADING3: '### ',
  HEADING4: '#### ', HEADING5: '##### ', HEADING6: '###### ', SUBTITLE: '## ',
};
/** Manager-gated, READ-ONLY converter endpoint. Accepts { itemId } (an
 *  existing doc-embed KB item — title/department come back for the editor) or
 *  { driveUrl } (editor embed mode, pre-save). Opens the Doc with the
 *  DEPLOYER's access (same trust model as embedding it) and returns
 *  { markdown, warnings, docTitle, title, department }. Never writes — the
 *  manager reviews in the editor and saves via the existing kbSaveItem,
 *  which is what flips the row to type=article in place. */
// ── Sheet → article conversion (operator 2026-08-11) ───────────────────────
// A Drive SHEET embed is the weakest item type in the KB: searchReference
// treats every embed as a title-only hit, and the Ctrl/⌘+K drawer can't host
// an iframe at 400px, so a roster embedded as a sheet is invisible at exactly
// the moment a rep needs it mid-call. Converting it to a native article makes
// it full-text searchable, readable in the drawer, and independent of whether
// each rep personally has Drive access to the file.
//
// Bounds — a spreadsheet's used range can be enormous, and this runs behind an
// admin click, not a poll. Truncation is REPORTED, never silent (INV-169).
const KB_SHEET_MAX_ROWS = 400;
const KB_SHEET_MAX_COLS = 30;
// ════════════════════════════════════════════════════════════════════════════
//  KB FILE INGEST — drag/drop or pick a LOCAL file in the editor
//  (operator 2026-08-25)
//
//  Until now a document could only enter Reference two ways: paste markdown,
//  or put the file in Drive by hand and paste its share URL. This takes the
//  file directly. It is READ-ONLY with respect to the KB sheet — like the two
//  converters (INV-115), it returns content for REVIEW and the normal
//  kbSaveItem persists it.
//
//  WHAT HAPPENS DEPENDS ON THE FILE, and the split is a capability fact, not a
//  preference:
//   • .md/.markdown/.txt — the bytes ARE the article body. No Drive round trip.
//   • .csv — parsed and handed to the PRODUCTION sheet converter
//     (kbSheetGridToMarkdown_), so a CSV becomes the same GFM table an
//     imported Sheet would. No second markdown generator to drift.
//   • anything else (.docx/.pdf/.xlsx/…) — Apps Script cannot parse these
//     natively. The file is uploaded to the KB Drive folder and, when the
//     format is convertible, we ASK DRIVE to convert it (see below) and run
//     the existing converter over the result. If that is refused, the file
//     still lands in Drive and comes back as an EMBED — the thing the
//     operator would have created by hand — with the reason NAMED (INV-187).
//
//  THE CONVERSION DELIBERATELY DOES NOT USE THE ADVANCED DRIVE SERVICE. That
//  would mean declaring a dependency in appsscript.json, and if the domain
//  restricts the API the whole project's authorization is at risk — a bad
//  trade for a convenience. Instead we call the Drive REST endpoint with the
//  token the script ALREADY holds (DriveApp is authorized today for the KB
//  images folder — same scope), inside a try/catch that degrades to the embed
//  path. Nothing new is declared and nothing new must be granted.
const KB_INGEST_MAX_CHARS = 6000000;          // ~4.5MB after base64 decode
const KB_INGEST_TEXT_EXT = /\.(md|markdown|txt|text)$/i;
const KB_INGEST_CSV_EXT = /\.csv$/i;
// Formats Drive can convert to a native Google file. Anything outside this map
// goes straight to the embed path — we never pretend a .pdf became an article.
const KB_INGEST_CONVERT = {
  docx: { mime: 'application/vnd.google-apps.document',    kind: 'doc' },
  doc:  { mime: 'application/vnd.google-apps.document',    kind: 'doc' },
  rtf:  { mime: 'application/vnd.google-apps.document',    kind: 'doc' },
  odt:  { mime: 'application/vnd.google-apps.document',    kind: 'doc' },
  xlsx: { mime: 'application/vnd.google-apps.spreadsheet', kind: 'sheet' },
  xls:  { mime: 'application/vnd.google-apps.spreadsheet', kind: 'sheet' },
  ods:  { mime: 'application/vnd.google-apps.spreadsheet', kind: 'sheet' },
};
// ════════════════════════════════════════════════════════════════════════════
//  TRAINING & EMPLOYEE DOCS — T1: training assignments + completion tracking
//  (docs/training-employee-docs-spec.md). Training CONTENT is KB items; the
//  tracking tabs live in the KB spreadsheet (PHI-free, deployer-only sheet
//  access, server-mediated reads — the KbViews posture). Quizzes are T2;
//  per-employee signable docs (HR_DOCS_SS_ID) are T3.
// ════════════════════════════════════════════════════════════════════════════
const TRAIN_ASSIGN_TAB = 'TrainingAssignments';
const TRAIN_COMPLETE_TAB = 'TrainingCompletions';
const TRAIN_ASSIGN_HEADERS = ['AssignId','ItemType','ItemId','EmpId','AssignedBy','AssignedAt','DueDate','RevokedAt'];
const TRAIN_COMPLETE_HEADERS = ['EmpId','ItemType','ItemId','CompletedAt','Via','QuizAttemptId'];
const TA = { ASSIGN_ID:0, ITEM_TYPE:1, ITEM_ID:2, EMP_ID:3, ASSIGNED_BY:4, ASSIGNED_AT:5, DUE_DATE:6, REVOKED_AT:7 };
const TCMP = { EMP_ID:0, ITEM_TYPE:1, ITEM_ID:2, COMPLETED_AT:3, VIA:4, QUIZ_ATTEMPT_ID:5 };
const TRAIN_ASSIGN_MAX_EMPS = 100;   // per saveTrainingAssignment call
// Cycle-9 L-21 — tail bounds for the two append-only-forever training tabs
// (they sit on hot paths: every getMyTraining open, the dashboard, every quiz
// submit, the daily overdue digest). Completions are STATE (complete = the
// newest row strictly after the assignment, INV-120), so their cap is a
// deliberately-generous quota backstop, not an analytics window: a completion
// older than the newest 10,000 completion rows would read as Pending again —
// at realistic volume (tens of reps × dozens of items × annual re-certs)
// that horizon is decades out. Attempts are display/analytics only (the
// pass→completion write checks completions, never attempts), so they take
// the standard 4,000 KbViews-style window.
const TRAIN_COMPLETE_MAX_SCAN = 10000;
const TRAIN_ATTEMPT_MAX_SCAN = 4000;
// ── T2: Quizzes (server-graded; answer keys NEVER ship to the client) ──────
// docs/training-employee-docs-spec.md §5 + §9.4 (never reveal correct answers
// — only per-question right/wrong; attempts tracked; retries capped since
// cycle 23 TRN-1, see TRAIN_QUIZ_MAX_ATTEMPTS below).
const TRAIN_QUIZ_TAB = 'Quizzes';
const TRAIN_ATTEMPT_TAB = 'QuizAttempts';
const TRAIN_QUIZ_HEADERS = ['QuizId','Title','KbItemId','PassPct','QuestionsJson','UpdatedBy','UpdatedAt'];
const TRAIN_ATTEMPT_HEADERS = ['AttemptId','QuizId','EmpId','SubmittedAt','ScorePct','Passed','PerQuestionJson'];
const TQ = { QUIZ_ID:0, TITLE:1, KB_ITEM_ID:2, PASS_PCT:3, QUESTIONS_JSON:4, UPDATED_BY:5, UPDATED_AT:6 };
const TRAIN_QUIZ_TEXT_IDX = [TQ.TITLE];   // cycle 26 F44: a quiz title is free text — an '@' cell
const TQA = { ATTEMPT_ID:0, QUIZ_ID:1, EMP_ID:2, SUBMITTED_AT:3, SCORE_PCT:4, PASSED:5, PER_QUESTION_JSON:6 };
const TRAIN_QUIZ_MAX_QUESTIONS = 50;
const TRAIN_QUIZ_MAX_OPTIONS = 6;
const TRAIN_QUIZ_JSON_MAX = 45000;   // under the 50k Sheets cell limit (INV-96 spirit)
// HB3.1 (handbook app plan, operator 2026-10-28): ONE quiz engine for both
// apps (80_training.js, quiz…_). Team Tools' own quizzes are single-answer; the
// handbook's official quizzes (manual/data/quizzes.json, mirrored by
// manual/quizzes.py — pinned equal) may also be multi-select or true/false,
// and every question explains itself and names the section it tests.
const QUIZ_TYPES = ['single', 'multi', 'truefalse'];
const QUIZ_TF_OPTIONS = ['True', 'False'];
const QUIZ_TEXT_MAX = 500;
const QUIZ_OPTION_MAX = 200;
const QUIZ_TITLE_MAX = 120;
const QUIZ_EXPLAIN_MAX = 600;
// TRN-1 (cycle 23 Batch 11, operator 2026-10-05): retries are no longer
// unlimited. A failed attempt now shows WHICH questions were wrong (never the
// right option), and with unlimited retries that is an answer key by
// elimination — so after MAX failed attempts in a row the rep waits LOCK_HOURS
// before the next set, unless a manager resets them (QuizResets: one row per
// reset, append-only, ids only). A pass, a re-assignment (§3a) or a reset
// starts the count over.
const TRAIN_QUIZ_MAX_ATTEMPTS = 3;
// F59 (Cycle 28): a quiz carries a VERSION (quizVersion_ — a digest of its
// questions and pass mark), sent with the questions and returned with the
// answers. A quiz edited while someone was taking it used to be graded against
// the NEW questions whenever the count was unchanged: answers to one question
// were marked against another's key. Such a sitting is refused, not counted.
const QUIZ_CHANGED_REFUSAL = 'This quiz was changed while you were taking it, so your answers were not graded or counted \u2014 open it again to see the current questions.';
const TRAIN_QUIZ_LOCK_HOURS = 24;
const TRAIN_QUIZ_RESET_TAB = 'QuizResets';
const TRAIN_QUIZ_RESET_HEADERS = ['ResetAt','QuizId','EmpId','ResetBy','AtMs'];
const TQR = { RESET_AT:0, QUIZ_ID:1, EMP_ID:2, RESET_BY:3, AT_MS:4 };
// ── T3: Employee Docs (per-employee signable documents) ────────────────────
// docs/training-employee-docs-spec.md §3b/§4/§5. A DEDICATED spreadsheet
// (Script Property HR_DOCS_SS_ID — NEVER co-located with the KB, ADP, or PHI
// sheets; there is deliberately NO fallback store) holds per-employee docs
// (reviews, PIPs, policy acks). Content is FROZEN at issue (markdown +
// contentHash in the row); signatures are append-only + tamper-evident
// (hash excludes the timestamp — the INV-113 lesson; the audit row is the
// independent witness). Manager visibility is PER-TEAM and FAIL-CLOSED
// (§9.3): owner + issuer + the employee's roster ManagerEmail (column M) —
// a blank column M narrows to owner+issuer, never widens. These tabs are
// EXCLUDED from every retention purge: HR records are keep-forever.
const EMPDOC_TAB = 'EmpDocs';
const EMPDOC_SIG_TAB = 'DocSignatures';
// Batch H (operator 2026-11-02): ONE more trailing column, PdfKey — the issued
// PDF's key in the EmpDocFiles tab (blank for a written document and every
// older row; getOrCreateEmpDocSheet_ self-heals the header).
// ED4 (operator 2026-11-09): ONE more trailing column, LetterheadId — the
// letterhead the issuer picked (blank = none, and every older row). It is how
// the document is DRESSED, not what it says, so it is not in the content hash.
const EMPDOC_HEADERS = ['DocId','EmpId','DocType','Title','BodyMd','ContentHash','RequiresSignature','Status','IssuedBy','IssuedAt','DueAt','SignedAt','VoidReason','FieldsJson','ResponsesJson','PdfKey','LetterheadId'];
const EMPDOC_SIG_HEADERS = ['DocId','EmpId','SignedAt','SignatureDataUrl','AckVersion','SignatureHash','Certificate','InitialsDataUrl'];
const ED = { DOC_ID:0, EMP_ID:1, DOC_TYPE:2, TITLE:3, BODY_MD:4, CONTENT_HASH:5, REQUIRES_SIG:6, STATUS:7, ISSUED_BY:8, ISSUED_AT:9, DUE_AT:10, SIGNED_AT:11, VOID_REASON:12, FIELDS:13, RESPONSES:14, PDF_KEY:15, LETTERHEAD:16 };
// HR-1 (cycle 23) — the doc's text columns are written into '@' cells: a title
// that read as a date or number was coerced on write, so the content hash
// recomputed from the cell never matched — the doc could not be signed and
// verified as TAMPERED.
const EMPDOC_TEXT_IDX = [ED.TITLE, ED.BODY_MD, ED.VOID_REASON];
const EDS = { DOC_ID:0, EMP_ID:1, SIGNED_AT:2, SIGNATURE:3, ACK_VERSION:4, SIG_HASH:5, CERTIFICATE:6, INITIALS:7 };
const EMPDOC_TYPES = ['review','pip','policy','other'];
// v2 — manager-curated reusable templates (e.g. "Annual Performance Review").
// Org-wide + PHI-free (form shells, not employee data) → not team-scoped.
const EMPDOC_TPL_TAB = 'EmpDocTemplates';
const EMPDOC_TPL_HEADERS = ['TemplateId','Name','DocType','BodyMd','FieldsJson','RequiresSignature','CreatedBy','CreatedAt'];
const EDT = { TPL_ID:0, NAME:1, DOC_TYPE:2, BODY_MD:3, FIELDS:4, REQUIRES_SIG:5, CREATED_BY:6, CREATED_AT:7 };
// Cycle 26 F44: a template's name and body are free text — '@' cells, like an
// issued document's (a template named "3/4" read back as a date).
const EMPDOC_TPL_TEXT_IDX = [EDT.NAME, EDT.BODY_MD];
// v2 — employee-completable fields on a doc (in addition to the signature).
const EMPDOC_FIELD_TYPES = ['text','textarea','date','signature','initials'];
// ED1 (operator 2026-11-05 — "a 'signature' box type that allows for a
// mouse-drawn signature"): a SIGNATURE or INITIALS field is a box on a PDF the
// employee does not type into — the sign panel's pads fill every such box. It
// stores no response (empDocValidateResponses_ skips it); it is only valid as a
// box, on a document that requires a signature (empDocValidateIssue_). The
// initials are drawn once, kept in the DocSignatures row's trailing
// InitialsDataUrl column, and covered by the signature hash when present.
const EMPDOC_SIGN_FIELD_TYPES = ['signature','initials'];
const EMPDOC_INITIALS_MAX_CHARS = 20000;   // the pad exports at <= 300px wide
const EMPDOC_FIELD_CAP = 40;              // max fields per doc/template
const EMPDOC_FIELD_LABEL_MAX = 200;
const EMPDOC_RESPONSE_MAX = 8000;         // per free-text response
const EMPDOC_RESPONSES_TOTAL_MAX = 45000; // cycle 26 F44: every answer together, as stored JSON — under the 50k cell limit
const EMPDOC_TPL_NAME_MAX = 120;
const EMPDOC_TITLE_MAX = 200;
const EMPDOC_BODY_MAX = 49000;        // under the 50k Sheets cell limit
const EMPDOC_SIG_MAX_CHARS = 45000;   // INV-96 cap; the pad export downscales to <=600px
const EMPDOC_SIG_MIN_CHARS = 200;     // cycle 26 F44: shorter than any drawn PNG — a blank or hand-made value is not a signature
// ── Batch H (operator 2026-11-02 — "it needs to at least work with PDFs; can I
// add highlighted boxes that indicate what needs to be completed, like a date"):
// a document may be ISSUED AS A PDF. The bytes live in the HR store's
// EmpDocFiles tab (the KbImages row shape — Drive is disabled here, DRV-1),
// keyed by their SHA-256; the frozen body ends with a line naming that SHA-256
// (empDocPdfLine_), so the content hash — and through it every signature hash —
// binds the PDF's exact bytes, and the sign path re-hashes the stored bytes
// before it accepts a signature. A field may carry a BOX — a page and a
// rectangle as fractions of the page — that the employee fills in place.
const EMPDOC_FILES_TAB = 'EmpDocFiles';
const EMPDOC_PDF_KEY_RE = /^empdocpdf-[a-f0-9]{24}$/;
const EMPDOC_PDF_MAX_BYTES = 4194304;          // 4 MB — a Google Doc exported as PDF is ~100 KB
const EMPDOC_PDF_NAME_MAX = 120;
const EMPDOC_PDF_MAX_PAGES = 200;              // the highest page a field box may name
// ED3 (operator 2026-11-06): a finished document's filled copy is built in the
// browser and may be emailed — up to this size (the PDF and its certificate),
// to the employee, the managers if chosen, and at most this many other addresses.
const EMPDOC_COPY_MAX_BYTES = 10485760;        // 10 MB
const EMPDOC_COPY_EXTRA_MAX = 5;
// Cycle 26 F15: how many copies one person may email inside the window. The
// attachment is made in the sender's browser, so the server cannot vouch for
// its bytes — the cap bounds what one account can send under the app's name.
const EMPDOC_COPY_WINDOW_MAX = 10;
const EMPDOC_COPY_WINDOW_SECS = 21600;       // 6 hours — the longest a ScriptCache entry lives
// ED4 (operator 2026-11-09): the company letterheads an employee document is
// dressed in — each a name, an address (lines), a footer and a logo. The admin
// keeps them (Manage → Admin → Config → Letterheads) in ONE Script Property;
// until then the two companies are offered by name alone. Logos live in the HR
// store's LetterheadLogos tab (the KbImages row shape, keyed by content).
const EMPDOC_LETTERHEADS_PROP = 'EMPDOC_LETTERHEADS';
const EMPDOC_LETTERHEAD_SEED = [{ id: 'ums', name: 'UniversalMed Supply' }, { id: 'infimed', name: 'Infimed Solutions' }];
const EMPDOC_LETTERHEAD_MAX = 6;
const EMPDOC_LOGO_TAB = 'LetterheadLogos';
const EMPDOC_LOGO_KEY_RE = /^lhlogo-[a-f0-9]{24}$/;
const EMPDOC_LOGO_MAX_BYTES = 307200;          // 300 KB — the browser fits a logo under it
const EMPDOC_LOGO_TYPES = ['image/png', 'image/jpeg'];   // what the certificate and pdf-lib both draw
// Bump when the acknowledgment copy below changes, so stored signatures
// prove which language the signer saw (the FORM_CONSENT_VERSION pattern).
const EMPDOC_ACK_VERSION = 1;
const EMPDOC_ACK_TEXT = 'I acknowledge that I have read and understood this document. ' +
  'I understand this electronic acknowledgment has the same effect as a handwritten signature.';
// Cycle 26 F44: the acknowledgement as it read at EACH version. A certificate
// prints the text for the version on the signature row — when the wording is
// bumped, add the new version here and keep the old ones.
const EMPDOC_ACK_TEXTS = { 1: EMPDOC_ACK_TEXT };
/** Content hash — freezes what was issued (body+title+type+empId, + the v2
 *  fillable-field SCHEMA when present). `fieldsJson` is appended ONLY when
 *  non-empty so legacy 4-arg callers / fieldless rows hash identically to
 *  before (back-compat — old stored hashes stay valid). Callers MUST pass the
 *  RAW stored FieldsJson cell string (not a re-serialized object) so recompute
 *  is byte-stable. */
// C13 (batch L) — NEW hashes join fields with a '\u0000' delimiter (the
// computeFormSubmissionHash_ discipline): the old ' ' join was field-boundary
// ambiguous, since titles/bodies themselves contain spaces. Legacy stored
// hashes keep validating via DUAL-VERIFY — every recompute site tries the
// NUL form first, then the legacy space form (EMPDOC_HASH_DELIM_LEGACY),
// through the *HashMatches_ helpers below. The conditional trailing append
// (INV-135 back-compat) is preserved unchanged in both forms.
var EMPDOC_HASH_DELIM_LEGACY = ' ';
// ════════════════════════════════════════════════════════════════════════════
//  COACHING — granular, NON-routine manager coaching feedback on a specific
//  interaction (patient/TRX). Severity praise→critical; rep acknowledges; the
//  daily overdue digest nudges the manager on un-acked items. Lives in the HR
//  store (keep-forever, team-scoped per roster column M — the EmpDocs posture),
//  the per-rep coaching record that feeds reviews/PIPs. Tied to the call-note
//  'training' flag via the "Coach on this" prefill.
// ════════════════════════════════════════════════════════════════════════════
const COACH_TAB = 'Coaching';
// F(cycle-8 M-6): trailing VoidReason column (back-compat like the EmpDocs v2
// columns — getOrCreateEmpDocSheet_ self-heals the header width; legacy rows
// read ''). The void reason is manager free text about a specific patient/TRX
// interaction, so it belongs ONLY in this team-scoped HR store — the shared
// AuditLog row must stay content-free (INV-134/INV-32), exactly like voidDoc's
// VoidReason column.
// Design handoff PR 4 (2026-09-02): FIVE more trailing columns, same
// self-healing back-compat — RepResponse (the rep's optional reply on ack,
// K2), FollowUpAt (a calendar DATE for the 1-on-1 — "Revisit on", K10),
// NudgedAt (the once-per-day reminder stamp, K11), NoteDate (the linked call
// note's DateLocal — the drill-through is date-keyed, so the id alone could
// never open it, K5) and QaFileId (the QA recording's Drive id, K13). All of
// them stay in the HR store; none reaches the shared AuditLog.
// Batch F (operator 2026-11-02): ONE more trailing column, the same
// self-healing back-compat — ImageKey, the optional screenshot's key in the
// CoachingImages tab (blank for no screenshot, and for every older row).
// 28post Batch 8 (operator 2026-12-22): ONE more trailing column, the same
// back-compat — HandbookJson, the handbook sections a manager linked to the
// coaching point: [{id, anchor, title}], the title as the handbook gave it when
// the item was logged. Written only by the server's own look-up
// (coachHandbookPick_), read through coachHandbookRead_.
// 28post Batch D (operator 2026-12-30): THREE more, the same back-compat —
// AudioKey, the item's call recording (its id in the CoachingAudioParts tab;
// blank for none); AudioRemovedMs, when the nightly clean-up removed it; and
// VoidedMs, when the item was voided, which a voided item's recording is timed
// from (blank on an item voided before the column existed).
const COACH_HEADERS = ['CoachId','EmpId','EmpName','PatientTRX','Severity','WhatHappened','WhatShould','NoteId','Status','CreatedBy','CreatedAt','AcknowledgedAt','AckBy','VoidReason','RepResponse','FollowUpAt','NudgedAt','NoteDate','QaFileId','ImageKey','HandbookJson','AudioKey','AudioRemovedMs','VoidedMs'];
const CO = { COACH_ID:0, EMP_ID:1, EMP_NAME:2, PATIENT_TRX:3, SEVERITY:4, WHAT_HAPPENED:5, WHAT_SHOULD:6, NOTE_ID:7, STATUS:8, CREATED_BY:9, CREATED_AT:10, ACK_AT:11, ACK_BY:12, VOID_REASON:13, REP_RESPONSE:14, FOLLOW_UP_AT:15, NUDGED_AT:16, NOTE_DATE:17, QA_FILE_ID:18, IMAGE_KEY:19, HANDBOOK:20, AUDIO_KEY:21, AUDIO_REMOVED_MS:22, VOIDED_MS:23 };
// HR-1 (cycle 23) — the coaching free text is written into '@' cells (a TRX
// "0012" lost its zeros, a "3/4" became a Date).
const COACH_TEXT_IDX = [CO.PATIENT_TRX, CO.WHAT_HAPPENED, CO.WHAT_SHOULD, CO.VOID_REASON, CO.REP_RESPONSE, CO.HANDBOOK];
const COACH_SEVERITIES = ['praise','minor','major','critical'];
// K4 — DISPLAY labels only. The stored enum is untouched (`major` stays
// `major` in every row, every audit line, `coachSevTone_` and the analytics
// keys); the word the UI shows is "Moderate". Mirrored byte-for-byte by the
// client's COACH_SEV_LABELS (a MIRROR_INDEX entry) so the emails and the cards
// cannot name one severity two ways.
const COACH_SEV_LABELS = { praise: 'Praise', minor: 'Minor', major: 'Moderate', critical: 'Critical' };
const COACH_TEXT_MAX = 4000;
const COACH_TRX_MAX = 200;
const COACH_RESPONSE_MAX = 2000;
const COACH_VOIDED_CAP = 50;
const COACH_HANDBOOK_MAX = 5;          // handbook sections on one coaching item (the page's COACH_HB_MAX)
// ── Batch F (operator 2026-11-02 — "Last 1-on-1 date, reminders for managers,
// adjustable cadence; optional screenshot on a logged issue"). Three HR-store
// tabs, all keep-forever and team-scoped like Coaching itself:
//   • OneOnOnes — one row per 1-on-1 a manager logs (the date it was held, the
//     rep, who logged it, an optional note in a plain-text cell). Never
//     deleted: a mistaken row is VOIDED, and a voided row never counts.
//   • CoachingSettings — one row per manager: their 1-on-1 cadence in days
//     (0 = no reminders). Not a Script Property (g07: the editor's page filled).
//   • CoachingImages — a coaching item's optional screenshot, in the KbImages
//     row shape (KBMG), keyed by content hash and append-only. Read only
//     through getCoachingImage, which asks the coaching item's own visibility
//     rule (the rep, or a manager coachCanManagerSee_ admits) — never cached.
const COACH_MEET_TAB = 'OneOnOnes';
const COACH_MEET_HEADERS = ['OneOnOneId','EmpId','EmpName','MeetDate','LoggedBy','Note','LoggedAt','Status'];
const CMT = { ID:0, EMP_ID:1, EMP_NAME:2, MEET_DATE:3, LOGGED_BY:4, NOTE:5, LOGGED_AT:6, STATUS:7 };
const COACH_MEET_TEXT_IDX = [CMT.EMP_NAME, CMT.MEET_DATE, CMT.NOTE, CMT.LOGGED_AT];
const COACH_MEET_NOTE_MAX = 2000;
const COACH_MEET_HISTORY = 5;          // the latest N 1-on-1s per rep the board's dialog lists
const COACH_MEET_BACK_DAYS = 366;      // a 1-on-1 may be logged up to a year back, never ahead
const COACH_CADENCE_MAX = 90;          // the longest cadence a manager may set (0 = off)
const COACH_SETTINGS_TAB = 'CoachingSettings';
const COACH_SETTINGS_HEADERS = ['ManagerEmail','CadenceDays','UpdatedAt'];
const COACH_SETTINGS_TEXT_IDX = [0, 2];
const COACH_IMAGES_TAB = 'CoachingImages';
const COACH_IMAGE_KEY_RE = /^coachimg-[a-f0-9]{24}$/;
// ── 28post Batch D (operator 2026-12-30): the call recording on a coaching item.
// Stored exactly as a recording dropped on QA is — pieces of
// QA_AUDIO_CHUNK_BYTES, each a message in the deploying account's mailbox — by
// the SAME functions (audioPartPut_, qaUploadPieceRead_, audioCleanupRun_), but
// under its own label and its own ledger tab in the HR store, so QA's clean-up
// never sees it. The ledger has the QaUploadParts columns with Name left BLANK:
// the file's own name can carry the caller's number, and is never sent here.
const COACH_AUDIO_TAB = 'CoachingAudioParts';
const COACH_AUDIO_ID_PREFIX = 'cau-';
const COACH_AUDIO_KEY_RE = /^cau-[a-f0-9]{32}$/;
const COACH_AUDIO_LABEL = 'Coaching-Recordings';
const COACH_AUDIO_VOID_DAYS = 30;      // a voided item's recording goes this long after the void (sooner when the setting is shorter)
// An item may only name an upload finished within this time: the nightly
// clean-up takes an upload no item names after QA_UPLOAD_ABANDON_DAYS, and the
// day between the two means it can never take one an item is just naming.
const COACH_AUDIO_ATTACH_MS = 86400000;
const COACH_AUDIO_CLEAN_MAX_MSGS = 150;   // one nightly run; it shares its execution with the other purges
const COACH_AUDIO_CLEAN_MAX_MS = 45000;
/** Whose recordings a stored piece belongs to: the mailbox label, the words in
 *  the message, the audio taken, and what a person does to send a file again. */
const COACH_AUDIO_STORE = { label: COACH_AUDIO_LABEL, subject: 'Coaching recording', webm: true, types: 'MP3, WAV, M4A, OGG or WebM', again: 'press Log again',
  body: 'A call recording stored by Team Tools with a coaching item. Do not delete or move it: the Coaching tab plays it from here.' };
const QA_RECORDINGS_TAB = 'QaRecordings';
/** The Script Property naming the Drive folder QA recordings are dropped into —
 *  ONE name, read by qaFolderId_ and probed by Admin → System's Drive line (DRV-1). */
const QA_FOLDER_PROP = 'QA_RECORDINGS_FOLDER_ID';
// Phase 2 added the trailing Agent column (which agent the call belongs to —
// feeds the per-agent stats); Phase 3 added SharedMs (the explicit
// release-to-agent stamp — 0/blank = not shared). Both extended IN PLACE
// rather than self-healed: the QA module is merged but NOT deployed and
// QA_SS_ID is unset everywhere, so no QaRecordings tab exists to migrate.
// Design handoff PR 5 (2026-09-02) added DurationSec (written back once by the
// client on loadedmetadata — the queue's Length column) and SkipReason (the
// free-text reason a recording was skipped; plain-text-pinned). These two
// self-heal: getOrCreateQaSheet_ extends a short header in place.
// F-16 (2026-09-18): the trailing AgentId column — the ROSTER ID resolved when
// the reviewer attributes a recording (qaSetRecordingAgent), so the agent-
// facing reads scope by id rather than by a free-text name that any two roster
// rows could share. A legacy row (blank AgentId) still matches by name, but
// ONLY when that name is unique on the roster. Header self-heals (PR 5).
// 26post QA-R2 (2026-12-01): the trailing AudioRemovedMs column — when the
// nightly clean-up removed a dropped-in recording's audio from the mailbox
// (0/blank = the audio is there). The row and its review stay. Self-heals.
// Cycle 28 F51 (2026-12-14): the trailing DoneMs column — when the review was
// LAST marked done. StatusMs is rewritten by every status change, so a reopened
// review had no done time left: the clean-up measured it as never reviewed,
// from the day it was added. DoneMs is stamped by Mark done and is not cleared
// by a reopen (a row marked done before the column existed gets its StatusMs
// copied across when it is reopened). 0/blank = never marked done. Self-heals.
// X4 (operator 2026-12-28): the trailing AudioRestoredMs column — when a manager
// last put removed audio back. AudioRemovedMs goes back to 0 then, and the
// audio's time is measured from here too (qaAudioEnd_): by its old dates alone
// the next nightly run would take it straight out again. Self-heals.
const QA_RECORDINGS_HEADERS = ['FileId', 'Name', 'SizeBytes', 'MimeType', 'DriveCreatedMs', 'AddedMs', 'Status', 'Assignee', 'StatusMs', 'Url', 'Agent', 'SharedMs', 'DurationSec', 'SkipReason', 'AgentId', 'AudioRemovedMs', 'DeletedMs', 'DoneMs', 'AudioRestoredMs'];
const QAR = { FILE_ID: 0, NAME: 1, SIZE: 2, MIME: 3, CREATED_MS: 4, ADDED_MS: 5, STATUS: 6, ASSIGNEE: 7, STATUS_MS: 8, URL: 9, AGENT: 10, SHARED_MS: 11, DURATION_SEC: 12, SKIP_REASON: 13, AGENT_ID: 14, AUDIO_REMOVED_MS: 15, DELETED_MS: 16, DONE_MS: 17, AUDIO_RESTORED_MS: 18 };
// 26post R6 — what every write says to a recording a manager deleted from the queue.
const QA_DELETED_REFUSAL = 'This recording was deleted from the QA queue.';
// X4 — the answer to putting audio back on a recording that has it.
const QA_RESTORE_HELD = 'This recording still has its audio.';
// F48 (Cycle 28) — what the AGENT is told when they press Play on a shared
// review whose recording a manager has since deleted.
// FO-28-32 (Cycle 28, operator 2026-12-15) — a deleted recording's review is
// FROZEN: nothing is added to it. Removing a comment still goes through, as an
// unshare and a release do (INV-468: what only withdraws).
const QA_DELETED_FROZEN = 'This recording was deleted from the QA queue, so its review is closed \u2014 no score or comment can be added. What was recorded is kept.';
const QA_DELETED_AGENT_NOTE = 'This recording was deleted from the QA queue, so it is no longer played here. The review itself is kept.';
// FO-28-34: what the reviewer's playback answers for a recording a manager deleted.
const QA_DELETED_AUDIO_MSG = 'A manager deleted this recording from the queue, so its audio is not played. Its review is kept.';
// F50 (Cycle 28) — what can actually be done about stored audio that cannot be
// played. X5 (operator 2026-12-28): it is replaced in place, from the open
// review — before that the only route was to delete the recording and drop the
// file in as a new one. Dropping it in the queue still does not replace it (it
// is answered "already in the queue"), so the note names the one place that does.
const QA_AUDIO_REPLACE_NOTE = 'If it still does not play when you open it again, a manager can replace it: “Put the audio back…”, ' +
  'on the open recording in QA → Recordings, takes the same file. The review stays as it is.';
// The PLAIN-TEXT ('@') columns of each QA tab — ONE list per tab, read both by
// getOrCreateQaSheet_ (which formats them) and by every writer into them
// (cycle 22 S2: a '@' cell takes its value literally, so those writers skip
// sheetSafe_'s apostrophe and re-assert the format instead).
const QA_RECORDINGS_TEXT_IDX = [QAR.FILE_ID, QAR.NAME, QAR.AGENT, QAR.SKIP_REASON, QAR.AGENT_ID];
const QA_SKIP_REASON_MAX = 500;
const QA_DURATION_MAX_SEC = 86400;
// Q4 — audit-period exemptions (operator decision 6): a manager grants an
// employee a pass for ONE period; latest row per (name, period) wins.
const QA_EXEMPTIONS_TAB = 'QaExemptions';
const QA_EXEMPTIONS_HEADERS = ['EmpName', 'Period', 'GrantedBy', 'GrantedMs', 'Active'];
const QAE = { EMP_NAME: 0, PERIOD: 1, GRANTED_BY: 2, GRANTED_MS: 3, ACTIVE: 4 };
const QA_EXEMPTIONS_TEXT_IDX = [QAE.EMP_NAME, QAE.PERIOD, QAE.GRANTED_BY];
const QA_EXEMPT_AVG_MIN = 4.5;        // eligibility: avg ≥ 4.5 this period AND last
const QA_EXEMPT_CRIT_MIN = 4;         // eligibility: no criterion under 4 in either period
const QA_MY_REVIEWS_CAP = 50;         // agent-facing list cap (newest shared first)
const QA_COMMENTS_TAB = 'QaComments';
const QA_COMMENTS_HEADERS = ['CommentId', 'FileId', 'EmpId', 'EmpName', 'AtSec', 'Text', 'CreatedMs', 'Status'];
const QAC = { ID: 0, FILE_ID: 1, EMP_ID: 2, EMP_NAME: 3, AT_SEC: 4, TEXT: 5, CREATED_MS: 6, STATUS: 7 };
const QA_COMMENTS_TEXT_IDX = [QAC.TEXT];
// Phase 2 — structured scorecards (append-only; a re-score by the same
// reviewer appends a NEW row and the latest per (recording, reviewer) wins,
// so a mis-entry is corrected by re-scoring, never by editing a review row).
const QA_SCORECARDS_TAB = 'QaScorecards';
const QA_SCORECARDS_HEADERS = ['ScorecardId', 'FileId', 'ReviewerEmpId', 'ReviewerName', 'RatingsJson', 'Notes', 'CreatedMs'];
const QSC = { ID: 0, FILE_ID: 1, EMP_ID: 2, EMP_NAME: 3, RATINGS: 4, NOTES: 5, CREATED_MS: 6 };
const QA_SCORECARDS_TEXT_IDX = [QSC.NOTES];
const QA_SCORECARDS_SCAN = 4000;      // the Log's newest rows of QaScorecards; it reaches back further when the range asks (FO-28-31)
const QA_SCORECARD_NOTES_MAX = 2000;
// Rubric criterion TYPES (operator 2026-09-04 — the QA Log round). `scale` is
// the 1–5 rating every criterion was until now; `check` is a Yes/No; `choice`
// is a dropdown over operator-defined options. THE STORAGE RULE THAT KEEPS
// EVERY NUMERIC FOLD TYPE-BLIND: a non-scale answer is stored as a NON-NUMERIC
// string ('yes'/'no', or the option text — which the criteria editor refuses
// when it is a bare number), so qaCardStats_ / qaStatsAggregate_ /
// qaCalibration_ / the coverage join keep averaging exactly the 1–5 values
// they always did without knowing a criterion's type. The canonical criterion
// shape carries `type` ONLY when it is not `scale` (and `options` only for
// `choice`), so the CONFIG seed, every stored property blob and the
// save-the-seed-deletes-the-property rule stay byte-identical.
const QA_CRITERION_TYPES = ['scale', 'check', 'choice'];
const QA_CHOICE_OPTIONS_MIN = 2;
const QA_CHOICE_OPTIONS_MAX = 12;
const QA_CHOICE_OPTION_MAX_CHARS = 40;
const QA_CHECK_YES = 'yes';
const QA_CHECK_NO = 'no';
// QA Log (operator 2026-09-04): the reviewer-centred ledger over the SAME
// scorecard store — one entry per recording audited, never a second table.
const QA_LOG_CAP = 300;               // payload cap; pre-slice total reported (INV-169)
const QA_LOG_MAX_SPAN_DAYS = 92;      // the QTR preset fits
const QA_LOG_DEFAULT_DAYS = 30;
const QA_LOG_PENDING_CAP = 50;        // "Log an audit" picker — the caller's open assignments
const QA_MANUAL_ID_PREFIX = 'manual-';   // a recording-less audit's synthetic FileId (never a Drive id)
const QA_MANUAL_LABEL_MAX = 120;
// The scorecard criteria SEED — Script Property QA_SCORECARD_CRITERIA
// (JSON [{key,label}], sanitize-on-read via qaCriteriaSanitize_) overrides
// without a redeploy. Keys ride stored RatingsJson, so renaming a key orphans
// old ratings from that column (they still count toward each card's own
// average) — prefer adding/removing criteria over renaming.
const QA_SCORECARD_CRITERIA = [
  { key: 'greeting',      label: 'Greeting & opening' },
  { key: 'communication', label: 'Communication & tone' },
  { key: 'accuracy',      label: 'Accuracy & process' },
  { key: 'resolution',    label: 'Resolution & next steps' },
  { key: 'compliance',    label: 'Compliance (verification, disclosures)' },
];
const QA_STATUSES = ['new', 'in_review', 'done', 'skipped'];
const QA_LIST_SCAN = 2000;            // bounded tail over QaRecordings
const QA_LIST_CAP = 200;              // payload cap; pre-slice total reported (INV-169)
const QA_COMMENTS_SCAN = 4000;        // bounded tail over QaComments (the queue's comment COUNTS only — F42)
// F42 (cycle 25): a per-recording read (its comments, its scorecards, My
// Reviews, a comment's delete) finds its rows through the WHOLE id column and
// reads only those, in runs — rows closer than this are read as one range.
const QA_ROW_RUN_GAP = 25;
const QA_COMMENT_MAX_CHARS = 2000;
const QA_COMMENT_MAX_AT_SEC = 86400;  // sanity bound on the timestamp anchor
const QA_SYNC_MAX_FILES = 500;        // folder files SCANNED per sync run; truncated reported
// D3 (cycle 22) — the resume point of a capped sync: {folderId, token}. Auto-managed;
// cleared by a completed walk. Delete it to make the next sync start from the top.
const QA_SYNC_TOKEN_PROP = 'QA_SYNC_CONTINUATION';
// 3 MB raw per chunk (~4 MB base64 on the wire) — a 15-min ~64kbps MP3 is
// 2-3 chunks. DriveApp has no ranged reads, so each chunk call re-reads the
// blob; the size cap bounds that.
const QA_AUDIO_CHUNK_BYTES = 3145728;
const QA_AUDIO_MAX_BYTES = 41943040;  // 40 MB — over it, the client offers the Drive link instead
// ── QA recordings without Drive (26post QA-R1, operator 2026-11-30) ─────────
// An uploaded recording is stored in pieces of QA_AUDIO_CHUNK_BYTES, each a
// message in the deploying account's mailbox under QA_UPLOAD_LABEL; the
// QaUploadParts tab (QA store) says which message holds which piece. The tab
// holds ids, sizes and the recording's own file name — which carries the
// caller's phone number, so it lives in the QA store and nowhere else.
// An uploaded recording's FileId is upl- + 32 hex — never a Drive id.
const QA_UPLOAD_ID_PREFIX = 'upl-';
const QA_UPLOAD_PARTS_TAB = 'QaUploadParts';
// 26post QA-R2: the trailing Mailbox column — the account whose mailbox holds
// the piece (the one the web app runs as). The nightly clean-up runs as the
// account that installed the triggers; when that is someone else, the message
// is not in ITS mailbox, and "not found" there must never read as "removed".
const QA_UPLOAD_PARTS_HEADERS = ['FileId', 'Part', 'Parts', 'MsgId', 'Bytes', 'Mime', 'AddedMs', 'Name', 'SizeBytes', 'By', 'Mailbox', 'ListedAs'];
const QAU = { FILE_ID: 0, PART: 1, PARTS: 2, MSG_ID: 3, BYTES: 4, MIME: 5, ADDED_MS: 6, NAME: 7, SIZE: 8, BY: 9, BOX: 10, LISTED: 11 };
const QA_UPLOAD_PARTS_TEXT_IDX = [QAU.FILE_ID, QAU.MSG_ID, QAU.MIME, QAU.NAME, QAU.BY, QAU.BOX, QAU.LISTED];
const QA_UPLOAD_LABEL = 'QA-Recordings';
// Whose recordings a stored piece belongs to — see COACH_AUDIO_STORE.
const QA_AUDIO_STORE = { label: QA_UPLOAD_LABEL, subject: 'QA recording', webm: false, types: 'MP3, WAV, M4A or OGG', again: 'drop the file again',
  body: 'A call recording stored by Team Tools for QA review. Do not delete or move it: the QA module plays it from here.' };
const QA_UPLOAD_NAME_MAX = 240;
// How long the extension → name index (from the CDR roster tab) is kept.
const QA_UPLOAD_ROSTER_CACHE_SEC = 600;
// ── 26post QA-R2 (operator 2026-12-01) ──────────────────────────────────────
// An upload whose pieces never became a recording is ABANDONED once its newest
// piece is this old; the nightly clean-up removes its pieces.
const QA_UPLOAD_ABANDON_DAYS = 2;
// One clean-up run removes at most this many mailbox messages, and stops
// starting new recordings after this long — it shares its execution with the
// other nightly purges. What is left is said, and the next run takes it.
const QA_AUDIO_CLEAN_MAX_MSGS = 300;
const QA_AUDIO_CLEAN_MAX_MS = 90000;
// The managers'-timezone hour the nightly purges run in — the trigger is
// installed at it, and the day a recording's audio goes is said from it (X3).
const NIGHTLY_PURGES_HOUR = 2;
// The skip reason a recording gets when its audio went unreviewed.
const QA_AUDIO_EXPIRED_REASON = 'Audio removed — not reviewed in time';
// Setting one agent on many recordings: at most this many in one call.
const QA_BULK_AGENT_MAX = 200;
// Who took calls on a day (the call report), kept this long for the queue's
// "who took these calls" suggestion; asked for at most this many days.
const QA_ATTRIB_CACHE_SEC = 600;
const QA_ATTRIB_MAX_SPAN_DAYS = 120;
