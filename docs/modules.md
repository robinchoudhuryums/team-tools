# Module narratives

Moved VERBATIM out of CLAUDE.md's `## Projects` section by Batch D2
(2026-09-14). Nothing was rewritten — CLAUDE.md keeps a MAP table (what each
tool is, its tabs, its store, its gate) and links here for the detail: what
each module actually does, which redesign changed what, and why a given
behaviour is shaped as it is.

The client partials for each module are listed in `.cycle/config.md`'s
Subsystems section, which is the one place that mapping lives — this file does
not restate it. Server endpoints live in the fourteen server files
`web-app/.clasp.json`'s `filePushOrder` names (Batch F2 split them out of
`Code.js`).

---


<a id="time-clock"></a>
## Time Clock

   - **Time Clock** — cross-timezone time tracking, PTO requests,
     manager dashboard, ADP-format export, and a manager-only
     **Coverage** planner (forward staffing across timezones with PTO
     overlaid + understaffed-hour flagging — `getCoveragePlan`, INV-127;
     redesigned as a days×hours heatmap + understaffed callout). The Clock
     view was redesigned into a sky-gradient clock card + tz selector with
     the day ribbon as the primary control surface (hours/state header,
     break bands, a note-volume histogram via `getMyNoteHourBuckets(date)` —
     sourced from the rep's LOGGED NOTES per rep-local hour, NOT CDR — and
     the punch buttons mounted directly beneath it, lunch color-coded), plus
     a one-row Punches · Team · Annual-PTO layout. **Sick leave was removed
     from the UI** (backend kept for legacy reverts — see Common Gotchas).
     **Manager-visible leave balances (operator 2026-09-16):** a rep's remaining
     annual PTO shows on the manager's live-status card and on the team-calendar
     off-chip, where the approve decision is made. Until then a manager could see
     a balance ONLY on a rep who happened to have a pending request. Both surfaces
     go through one predicate and render NOTHING — not a zero — for a rep the
     balance does not apply to, because `adjustLeaveBalance_` no-ops for a
     pto-disabled rep (INV-27).
     Backs a shared Google Sheet (`CONFIG.ADP_SS_ID` in `web-app/00_config.js`).

     **Cycle 22 Batch 4 (2026-09-23):** the Dashboard's "Yesterday" card
     shows the last workday (Friday on a Monday, the day before a holiday),
     labelled by its date, and an empty pre-import card is no longer cached for
     six hours (M2). Month to date compares against last month's same days OF
     DATA, and "On pace for" divides by the days that have data (M8, g148).

     **Cycle 22 Batch 7 + follow-ups (2026-09-25) — working days.** A HALF day
     of approved PTO is neither a day off nor a normal day (g154): Punctuality
     grades it on hours worked (at least half the typical day), never on its
     start or lunch, and the reminder ticker gives no break or clock-out
     reminders that day and nudges "not clocked in" only once the hours can no
     longer fit. The graded lunch is the LunchOut nearest the scheduled lunch,
     not the day's first break (T4). A time-off range skips company holidays,
     in the preview and on the server (T7), and the reminders treat a company
     holiday as a day off (T8). The Dashboard's Needs-you list refreshes as
     soon as a task is done, created or withdrawn — in this window and in the
     pop-out (T9, T10, g67).

     **22post Batch C (operator testing notes, 2026-09-28) — app activity on
     the live views.** A rep who is using the app but has not clocked in now
     shows on the live team views by the operator's rule: outside the
     Philippines team they read fully IN, and the manager's card says so ("in
     by app activity · no clock-in · seen 9:42 AM CST", counted "· N by app
     activity" under Active); a Philippines rep keeps the amber "active · not
     clocked in" chip, with the time last seen on the manager's card. A rep
     active after clocking out is flagged for everyone. A rep's own card is
     never re-labelled, and the teammates' view still ships only name, status,
     isSelf and the one flag (g33). Activity never writes or implies a punch.
     The Philippines team is roster PayCycle `biweekly` (the operator-state
     column E entry). The Needs-you list gains a **Spanish Inbox** item for a
     member who holds open claims (see Metrics).

     **22post Batch E (2026-09-28) — the Dashboard is widgets.** The main
     column is an ordered grid of seven widgets: Needs you, Your numbers, Team
     numbers, Spanish Inbox (with access), Dept Requests, Today's punches and
     Team right now — and, since 28post Batch 9, an eighth, Team badges. The clock card, punch buttons and shift strip stay fixed.
     "Customize dashboard" (the settings gear, or the link at the foot of the
     Dashboard) shows or hides each widget, moves it up or down and sets it to
     half or full width. The layout a person sees is their own (saved in their
     browser), else their manager's optional team default, else the standard
     layout (today's arrangement), and a layout that would show nothing falls
     through, so the Dashboard is never empty. A manager saves or clears the
     team default from the same panel. A hidden widget loads nothing.

     **25post round 12 E1 (operator 2026-10-27) — Dept Requests leave Needs
     you.** The list no longer carries one item per open or incoming request (a
     rep's list does not read the tracker at all). A manager gets ONE item,
     "Department replies running late", while any department has at least a
     quarter of its open requests past their SLA and more than three of them
     (`drLateDepartments_`, `DR_LATE_SHARE` / `DR_LATE_MIN`), naming each such
     department ("Billing 5 of 12 past SLA"), worst share first, and opening the
     Dept Requests tab. Spanish Inbox items stay as they were.

     **Cycle 23 Batch 6a (2026-10-02) — PTO and punch correctness.** A
     single-date time-off request on a weekend or company holiday is refused by
     name, as the range path already skipped them (rep and manager). An
     approval records what it took on the request row (`Deducted`), and Deny
     restores exactly that — nothing, when tracking or the rep's PTO was off. A
     rep's adjustment that would leave an equal Clock In / Clock Out or a shift
     over 16 hours (an AM/PM slip) is refused at Apply now, at submit and again
     at approval; a real overnight shift is allowed. On Manage Time, the PTO
     drift card's Credit & reconcile refuses while tracking is off and no longer
     lists reps with PTO off; the Timesheet Doctor keeps the stamp the hours
     already count ("keeps HH:MM:SS" on each line), so a collapse never changes
     pay; Day Edit's hint says "check AM or PM"; and the offboarding audit row
     names the person offboarded.

     **Cycle 23 Batch 6b (2026-10-02) — schedules, reminders, planner.** The
     reminder ticker uses a state snapshot only for its own day, so a window
     left open overnight fetches the new day's state before it reminds of
     anything. A column-O shift override keeps only the default breaks inside
     its own shift. Onboarding refuses a timezone the system does not
     recognise. On Manage: the Coverage planner closes company holidays and
     shows an approved half day as a tentative presence; Punctuality reads "not
     started yet" before the shift, and Team on-time "—" when nothing in the
     range was graded; the manager sparkline and trends skip holidays. The
     coaching board reads its stamps in the server's storage timezone, and the
     inbound-volume average leaves holidays out.

     **Cycle 23 Batch 14 (2026-10-05) — archived periods read whole.** With
     Timesheet archiving on, the pay statement, the timesheet views, the rep
     calendar, the team punches calendar and Punctuality (both windows) read
     the archived rows, through the same reader the payroll export and the
     accrual use; that reader no longer skips the archive when one late
     correction for an old date sits in the live tab. The pay statement and
     team-calendar notes now appear only when the archive could not be read
     (they used to say "may have been moved" on every old period), and
     Punctuality says so too (TC2-9).

<a id="call-notes"></a>
     **2026-09-17 (the /broad-scan's Batches 1 + 2):** an EQUAL Clock In /
     Clock Out is zero hours, not the 24-hour day the `<=` overnight wrap paid
     (INV-215 — the manager writers refuse it by name and the sheet doctor
     reports it at minute granularity); Day Edit's Save is disabled until the
     prefill lands (a Save in that window sent blank slots, which delete
     punches); the Dashboard's two metric carousels render a failed read as the
     warn card, never "No call data for this period"; the shift-strip coverage
     chip says "coverage unavailable" on a failed read instead of the blank that
     means "no call activity"; and the Needs-you "calls without a note" row
     treats a failed DQE read as "couldn't check", never "0 missing"
     (`getMyMetrics.cdrUnavailable`).
     **Batch 4 (2026-09-18):** the monthly PTO accrual credit writes ONE
     `PtoAccrualCredit` ledger row per MONTH (a catch-up is per-month keys, and
     the total is the per-month sum — the accrual decision, F-19); the accrual
     job rewrites its reconcile stamp on every path (F-46); the team calendar
     reads the time-off tab through its provisioner, so a fresh deployment
     renders it (F-49); the missed-punch alerts and the export check heartbeat
     (F-20, the Automation Health decision).

     **Batch 6 (2026-09-18):** the five static modals (Adjust, Day Detail, Day
     Edit, Export, Manager Time-Off) open through `ensureOverlay` and close
     through `closeOverlay`, so focus moves into the dialog and returns to the
     control that opened it (F-40); the day popover keeps its `hover-mode`
     across that rewrite (g134). The ADP export renders the generated sheet's
     LINK into the dialog and keeps it open, so a pop-up blocker can no longer
     take the URL with it (F-36, g135).

     **Batch 7 (2026-09-18):** the live-status card's 7-workday sparkline has
     THREE bar states rather than two. A day the rep did not work stays the dim
     `zero` bar (V-10); a day the server could not MEASURE — the rep is still
     clocked in at the moment of the read, or a stamp `calcHours_` refused —
     is a hatched full-height bar reading "no data"; a measured day is its own
     height, including a genuine `0.0h` day, which is told apart from the
     others by PRESENCE in the hours map rather than by truthiness. The total
     under the bars counts only what could be measured and carries a `·N?`
     suffix naming how many it could not, and a week of nothing but unknowns
     renders instead of collapsing to nothing (F-48, g136, the sparkline
     decision).

     **Cycle 22 (2026-09-23):** Day Edit no longer loses a break stamp it was
     never shown. A rep who is ON a break right now has their open leave
     prefilled as a trailing half row (T1 — a save used to delete it, flip the
     rep back to "clocked in" and pay the lunch), and a damaged day's STRAY
     stamps (a double-punched leave, a return with no leave) render as flagged
     half rows the save refuses until the manager completes or removes them
     (F5). A resume approved after its day has ended now closes the day with
     the finish the rep filed: an Adjust → Clock Out for a day with a pending
     resume ATTACHES to it as its finish, the manager card reads "finished
     HH:mm" or "no finish filed yet", and a past-day resume with no finish is
     refused rather than left open (T3, the resume decision). The two editor
     repair tools re-verify their planned rows inside the lock and refuse on
     drift (T2), and the sheet doctor accepts a finished break plus one in
     progress as legal data (T6).

     **Cycle 23 Batch 1 (2026-10-01):** the ADP export no longer fails on a
     long period. Its new spreadsheet is a fixed 1000-row grid and the punch
     rows were written as one block from row 3, so a range past ~998 rows threw
     — the automated monthly run and its manual retry alike. The rows now go
     through `appendRowsSafe_`, which grows the grid first (TC-01, g145).

     **Cycle 23 TC-02 (2026-10-02, operator option (a)) — a break adjustment says
     which break.** On a day that already has a Lunch Out (or Lunch Return), the
     Adjust modal reads that day's breaks and asks: "A missing break (add another
     …)" or "A fix to the … at HH:MM" — nothing preselected, and the break cannot be
     filed until it is chosen (or while the read is loading or has failed). A day
     without that punch is plainly an add. The choice rides Add to list, Submit and
     Apply now, and the lists say "(adds a break)" / "(corrects the 12:00 one)". The
     manager's queue says "(adds a break)" or "(moves the 12:30 punch)"; a break
     request filed before the deploy says approval is refused if that day already
     has one — deny it and ask for it again. Range mode in Day Edit refuses a range
     that includes a day with more than one break when its break slots are filled,
     and names those days (g163, the break-adjustment decision).

     **Cycle 23 Batch 9 (2026-10-02) — shell.** A self-undo whose dashboard
     refresh fails now says so ("The punch was undone, but the dashboard could not
     refresh — … Reload to see the change.") instead of leaving the undone punch on
     screen in silence (TCUI-1). The onboarding tour is a named dialog: focus moves
     into it each step, Tab stays inside, and focus goes back when it ends (SH-04).
     A view-as switch no longer adds another pair of sidebar-drag listeners
     (SH-05). Every close button returns focus to whatever opened the dialog, and
     Tab cannot leave the keyboard-shortcuts dialog (SH-02, SH-03 — g100).

     **T1 (operator 2026-11-11) — the onboarding tour.** The tour now visits every
     tool — Dashboard, Stats, Spanish Inbox, Time / PTO, Call Notes, Dept
     Requests, Reference, Intake, Training, QA, Manage, Admin — and shows each
     step only to someone who can see its tab. People who took the first tour get
     a short "what's new" run on their next load instead of the whole thing. It is
     replayed from Settings → Replay the tour.

     **Cycle 23 Batch 10 (2026-10-02) — shell and automation.** The outsider page
     reads the org's two domains exactly (`CONFIG.ORG_EMAIL_DOMAINS` —
     universalmedsupply.com and umsupply.com); it had tested `@umsupply.com` alone
     (CORE-05). The nightly self-test refuses a browser caller who is not the
     script owner before it stamps anything, so a manager can no longer store a
     false red result and mask a dead trigger; the trigger-owner stamp names the
     account the triggers run as, and removing the triggers writes an audit row
     (CORE-03, g26).

     **Cycle 23 Batch 11 (2026-10-05) — Dashboard.** Before the day's call-data
     import lands, the month-to-date cards end on the newest day with data, the
     comparison takes the same days of last month, and the card foot says "calls
     through Mon Oct 5 — the latest day is not imported yet" (the MET-5 follow-up,
     g148).

     **Cycle 24 seams (2026-10-05) — Time / PTO and automation.** The Time /
     PTO calendar says when the timesheet archive could not be read, instead of
     showing a short month as complete (F8). Un-approving a request while PTO
     tracking or the rep's PTO is off keeps the record of the day taken and
     names it, and re-approving that row never takes the day twice — no screen
     un-approves today (F19). A grouped automation job that crashes is reported
     under its own, labelled name (F3).

     **Cycle 25 E2 (2026-10-15) — closing a pay period.** Manage Time →
     Periodic carries a standing **Pay Period Close** card (`getPayPeriodClose`,
     manager-gated, read-only): for each pay cycle with reps, the period that
     just ended and the current one, listing every rep with an open or
     incomplete day (counted up to two days before today, so a shift in
     progress is not flagged) and every pending time-off or punch-adjustment
     request dated inside the period. An open day inside the 30-day edit window
     opens Day Edit; an older one is named as a hand-edit. "Today" is the
     manager's (the 8 am open-punch scan's frame), a day is "inside the window"
     by the REP's own today — Day Edit's rule — and the caption names the
     roster's timezone (cycle 26 F31; it was CONFIG.TIMEZONE and "Dates in IST"). The collapsed
     Periodic row says critical / warning / ready / check failed — a failed read
     never reads as ready. An offboarded rep whose punches the export still
     ships by ID is found too, labelled (`payrollSubjectId_`, F19), and Day Edit
     opens for them in their own roster timezone; the open-punch check sees them
     as well. `biweeklyRangeFor_` is the one biweekly period rule, shared with
     the automated export.

     **25post round 2 (operator 2026-10-16):** a manager's view of a rep's
     pay statement offers **Edit day** inside Day Edit's window (in the rep's
     timezone); Day Edit opens on that rep and date, and a Save reopens the
     statement on the same period. Each adjusted day lists its punch-adjustment
     requests — what was asked, the rep's reason, the status
     (`payStmtAdjustments_`; a failed read is named). Manage Time's Live Status
     flags a clocked-in rep idle 30+ minutes — no app activity and no punch,
     scheduled breaks taken out — with an amber chip and a line under the card
     (`liveIdleMin_`, INV-391; in-app only). Since cycle 26 (F29) the time is
     measured from the rep's last gesture (the pause flush reports it), the
     chip says "about", and when the activity stamps cannot be read the card
     says the check did not run instead of flagging everyone.

     **25post round 12 E2 (operator 2026-10-28): app activity and inferred
     punches.** Every presence ping (a real gesture, at most one per window per
     10 minutes) also appends `[time, empId, ms]` to the ADP sheet's
     **ActivityLog** tab (`activityLogAppend_` — best-effort, unlocked, ids and
     times only; the nightly diagnostics purge keeps `ACTIVITY_LOG_DAYS`, 60).
     Day Edit reads the rep's day in their timezone (`managerGetDayActivity`,
     manager-gated; a binary search on the time column, then only that slice's
     ids) and draws it as 10-minute blocks. The first ping is offered as Clock
     In and the last as Clock Out — Out only on a past day, never in range
     mode, each only for an empty slot. **Apply** fills the slot, which stays
     editable and is tagged **Inferred (app activity)** while it holds that
     value; the save sends `slots.inferred` and `managerSaveDay` writes
     `ADP_INFERRED_MARK` into Timesheet **column J** (`ADP.INFERRED`, past the
     nine columns the ADP upload copies). The team calendar, the pay statement
     and Day Edit show the mark (`infClockIn` / `infClockOut` — the shown, last
     row's); a rep's adjustment or an approval that rewrites the time clears
     it. The export file is untouched: the inferred punches are listed beside
     the export link and in the automated export email
     (`exportInferredLines_`).

     **Cycle 26 DQ3 (operator 2026-11-19) — Confirm as is.** A time already
     saved as inferred has a "Confirm as is" button in Day Edit. Saving keeps
     the time, sets column J to `Confirmed (app activity)` and writes a
     `PunchConfirm` audit row. The Inferred chip goes from every timesheet
     surface; the export's inferred list drops the punch and a line counts
     the confirmed ones. A time applied in the same open cannot be confirmed
     until it has been saved.

     **Cycle 26 follow-ons (FR, 2026-11-19).** The Pay Period Close card lists
     each period's inferred times nobody has confirmed, each a button into Day
     Edit; they are named beside "Ready to close", never counted against it.
     A bulk approve or deny that partly fails opens a notice naming each
     request it could not decide and why. Team Punches says when today's
     activity bars are from an earlier read.

     **Cycle 26 DS1 (operator 2026-11-19) — a rep's confirm request.** On
     their own pay statement a rep sees "Confirm Clock In" (or Out) under a
     day whose time a manager set from app activity. Pressing it files a
     request on the punch-adjustment queue; nothing changes until a manager
     approves it, and then only the Inferred mark moves to Confirmed. A
     request that no longer matches the day (the time was changed) cannot be
     approved — the manager denies it. **Since FS1** the Pay Period Close
     card's list of unconfirmed inferred times says which ones already have
     the rep's request waiting, and where to approve it.

     **AC1 (operator 2026-11-11) — activity levels.** The ping also counts the
     clicks and keystrokes in each 10-minute block (counts only; a two-minute
     pause flushes the rest without a presence stamp). Day Edit draws bars per
     10 minutes or per hour, and the Team Punches day table has an App
     activity column — every rep's hours on one range, from one read.

**Operator round 2026-11-02 (Batch A):** the clock reminders carry their punch.
The still-clocked-in reminder offers Clock out, the not-clocked-in nudge offers
Clock in, and the Lunch reminder offers Lunch out. One click records it from any
page, but only while that punch is allowed, and it is checked again at the click.
The Lunch Out button, the lunch break chip and the other amber fills paint the
lighter `--warn-fill`.

**Routine mail and clock nudges (26post R1, operator 2026-12-01).** The
scheduled digests and reminders are sent Monday to Friday and not on a company
holiday (`mailRunToday_`); the first run after a skipped day covers it, so a
missed clock-out on Friday is said on Monday and an export due on a Saturday
goes out on Monday. The admin failure alert is the one that still sends every
day. For the India team — everyone not on the biweekly pay cycle — the in-app
clock-in / clock-out reminders and the missed clock-out email are off until
the *Clock reminders for the India team* toggle is turned on; the pay-week
reminder, break reminders and a rep's own scheduled reminders are unchanged.

**26post O1 (operator 2026-12-09):** the department email's OOP Order subform picks the item from the
OOP pricing sheet (name or HCPCS), its delivery method from the item's price columns, and a quantity;
the shipping address is checked against the item's Area Eligibility (outside asks the rep to confirm);
the price is re-read from the sheet at Preview and Send and a change refuses. "Enter a price by hand"
keeps the old fields, and the email says so — see [p26-o1](design-decisions.md#p26-o1).
**Cycle 28 (F3 + FO-28-1, operator 2026-12-11):** the delivery-area answer belongs to the address it was checked
for — editing the shipping address drops it and leaving the field checks again — and an order from the sheet is
previewed only with an answer: the first Preview press makes the check when there is none, and the server refuses
an unchecked order or an answer for another address (INV-544) — see [c28-batch-1](design-decisions.md#c28-batch-1).
**28post Batch 5 (operator 2026-12-22):** the delivery-area answer is one bold line with its reasons under it, in
the window and the email alike; an (i) explains each delivery method; Preview outlines every missing field at once;
"Payment Processing Tutorial (handbook 10.19.3)" opens in the Reference drawer over the window. The email's Resolution
is the rep's own words, then the order's details one to a row, and "price effective" is gone (INV-619) — see
[p28-b5](design-decisions.md#p28-b5). Since 2026-12-23 it is gone from the external composer's price line too (FO-28-78).
**28post Batch 6 (operator 2026-12-22):** an order holds up to ten items. Each has its own delivery method, quantity,
delivery-area answer and subtotal, and its own Remove; the search stays under them as "Add another item". One tax, one
total. The server checks every item at Preview and Send and names the first that cannot go. The email numbers several
items; a one-item email reads as before, and an older order opens as one item (INV-621) — see [p28-b6](design-decisions.md#p28-b6).
**28post Batch 7 (operator 2026-12-22):** each item's picture is larger in the order window and is inside the department
email, under the item's name; the preview shows it at the size it is sent. The server finds and reads the pictures. One
that cannot be read is left out, the rep is told which, and the email still goes (INV-623) — see [p28-b7](design-decisions.md#p28-b7).
**26post O2:** the picker shows each item's picture, read from the OopPricing image column by an admin
press (Admin → System → Reference lookups) into the KB store — see [p26-o2](design-decisions.md#p26-o2).
**26post N:** every person turns the automated emails they get on or off, by type, in Settings → Email notifications
(the shell, `script_core.html`); the senders across the server ask the choice — see [p26-n](design-decisions.md#p26-n).
The external composer's price picker and the Reference drawer's lookup draw the O2 pictures too (FO-26-112).
**26post G:** the shell opens a window last used on an earlier day (and idle four hours) with a New day card — Start
my day reloads and sends the day's first activity ping; the clock status is read fresh — see [p26-g](design-decisions.md#p26-g).
**26post FO round 3:** coverage capped at 100% with filler notes counted out and listed for managers; overtime and holiday
hours on Team Punches and the close card; roster StartDate / EndDate bound the holiday credits — see [p26-fo-round-3](design-decisions.md#p26-fo-round-3).

## Call Notes

   - **Call Notes** — rolling-note panel for CSR call logging. Each
     rep writes to their own per-rep Google Sheet (`Notes` tab in the
     spreadsheet whose ID is in `EMP.CALL_NOTES_SHEET_ID`, column L
     of the Employees roster). Ctrl/⌘+Shift+C saves + auto-copies a
     CRM-friendly serialization; email composer is a separate
     two-stage flow with preview gate. Five flags: action / training /
     review, with EOD reminders for unresolved action flags and weekly
     manager digests for training + review; Urgent (28post Batch 3) and
     Escalate to manager (28post Batch 4), both below.
     Redesign: Search renders real read-only cards with a result count,
     search-term highlight, a date filter, and **Phone / TRX** field scopes
     (alongside All / Caller / Issue — INV-45); the manager Stats view is a
     scannable table (shared `mtRenderTable_` component); and the Admin tab is
     split into **Overview / Tags / Compliance / Config** sub-tabs with
     system-status cards. **Handbook strip (cycle 25 E3):** a pause in the
     Issue field offers up to three published handbook sections (our
     own `searchReference`, the drawer's suggestion path); a chip opens the
     Ctrl/⌘+K drawer at the section. Since 26post R3 they are collapsed: a
     count toggle in the Issue label, the list opening over the form. **Marker text formatting (operator 2026-08-25):**
     Issue/Resolution support `**bold**` / `__underline__` / `==highlight==`
     — typed literally or via Ctrl/⌘+B / Ctrl/⌘+U / Ctrl/⌘+Shift+H
     (preventDefault always fires in a `.ce` so native contenteditable
     `<b>` tags — which would not survive the plain-text save — never
     appear; the wrap inserts TEXT via `execCommand('insertText')`, undo
     stack intact). Cards/search/mgr-card/prior-calls/composer-reference
     render through `cnFmtHtml_(esc(...))`; the CRM copy STRIPS markers
     (`cnStripFmt_`); the email applies the server twin `cnFmtEmailHtml_`
     post-`esc_` (the rep's own Resolution text only — the server-generated
     OOP details under it are never marker-processed) — see the formatting gotcha.

     **Cycle 22 (2026-09-23):** a failed Search keeps showing the rep what they
     typed but reports only the shape of the failure to ClientErrors, since the
     query is usually a patient (S3, g146). Manage → Admin → System gains a
     **Stored formulas** panel: an on-demand, read-only scan of every store the
     app writes plus every enrolled rep Sheet for formula cells stored before
     the cycle-22 write boundary (F3, g144, the operator-state clean-up entry).
     It mounts idle, since the scan opens every store, and it reads "No stored
     formulas" only when no store failed and none went unscanned. The
     scratchpad and every other write now store exactly what was typed: a
     note starting `- ` or `=` reads back as text (S2).

     **Cycle 22 Batch 3 (2026-09-23):** the Save & Compose transaction now
     FOLLOWS the rep into the External tab (C4). The external send completes it
     (form, timer and draft cleared, where before the next Save wrote a
     duplicate note), and cancelling External rolls the save back, the same as
     cancelling the department composer. History draws notes only under the
     range they were loaded for, and refuses a range over the server's 90-day
     cap before asking (C3). The Scratchpad saves what was typed during an
     in-flight save even after the modal closes, says so when a save after
     close fails, and brings the unsaved text back on the next open (C6). The
     live refresh keeps a note that confirmed while it was in flight (C10), and
     clearing the form ends any running dictation first (C11, latent while
     voice input is off).

     **Cycle 22 Batch 6 (2026-09-25) — Manage → Admin tells the truth about
     automation.** The System tab renders the health dot's own problem list, so
     job staleness, open punches and PTO accrual shortfalls reach "Needs
     attention" (A2, g151). "Automation last seen" (since FO-26-60 the run rows of one Automation jobs table) reads a per-job run ledger
     first and says "cannot confirm" when the AuditLog window read is too short
     to know (A1, g152). A failed tag-taxonomy load, ClientErrors read or
     health read is named as a failure on the Tags tab, the System tab and the
     Overview readiness checklist rather than read as empty or blamed on the
     triggers (A4, A6, A5). Offboarding removes the person from `MANAGER_EMAILS`
     / `ADMIN_EMAILS` and names any list it had to leave them in (S7, g153). The
     weekly training/review digest records a queue it could not read and stops
     reporting itself healthy (C2); a set-but-broken Dept Requests store refuses
     rather than writing to the payroll sheet (A3).

     **Cycle 22 Batch 8 + follow-ups (2026-09-25) — Call Notes and Manage.** A
     form link whose email failed to send is withdrawn (the PDFs are fetched
     before any link is made; a failed send voids the tokens and writes a
     `FormTokenVoided` audit row), so it neither works nor shows as "Awaiting"
     in Sent Forms (C7). A template or the win-back text keeps every inserted
     price line, so the send is no longer refused for text the rep never
     touched (C9, g126). "Clear reply" on a training note clears the reply the
     thread shows (C8). In Manage → Admin → System, an unreadable ClientErrors
     tab, a daily job with no run on record (once the AuditLog read proves it)
     and an offboarded trigger installer all reach the health dot, and the
     "cannot confirm" explanation is said once under the job list (g152, g153);
     the urgent-notes digest and the daily brief say when they could not read.

     **Cycle 22 Batch 9 + the deferred findings (2026-09-25).** The export
     dialog shows its "Open the export sheet" link before it tries to open a
     tab, and stays open to hold it, so a blocked pop-up no longer loses the
     link (U1, g135). The shell's `?` and Ctrl/⌘+/ keys open the shortcuts
     overlay as a named dialog that returns focus when closed (U2, g100).
     After an admin saves auto-tag rules, their session uses the rules the
     server stored (A7). Save Departments refuses a half-filled row instead of
     dropping it (A9). When archiving is on and a History range, the per-rep
     view or an export reaches the archive window, the empty state and the
     export say that older notes may be in the cold archive, which these views
     do not read, and point to Search with "Include archive" (C12;
     `cnArchivedBefore_`). With archiving off, as it is today, nothing shows.
     The open-client reload prompt reads the build fingerprint once per
     request rather than from ScriptCache, so a `/dev` visit no longer prompts
     prod tabs to reload (U4, g157).

     **22post Batch A (operator testing notes, 2026-09-28).** A **Close Order**
     department email requires a reason: a preset from
     `CONFIG.CALL_NOTES.CLOSE_ORDER_REASONS` (which includes "Dissatisfied with
     services" and "Due to cost"), or Other with the reason typed. The composer
     stops before the preview and marks the empty control, and the server
     refuses the preview and the send without one. The win-back nudge now fires
     for the "Changing suppliers" preset only (typed text keeps the old loose
     read). The **Scratchpad** buttons are the standard modal pair, a reopen
     paints the last copy at once (a refresh never overwrites what the rep has
     typed), and a text selection dragged out of the pad no longer closes it:
     every backdrop now closes only on a press that STARTED on it (g100).

     **22post Batch B (2026-09-28) — the Scratchpad floats.** It is a
     floating, NON-MODAL panel: no backdrop or blur, so the rep can keep typing
     a note (or use the composer) with it open. It drags by its header, resizes
     from its corner, remembers its place and size per browser (`umsScratchGeom`,
     clamped to the current window) and closes on Escape only from inside
     itself. A formatting toolbar adds bold, italic, underline, three sizes,
     five theme colours, bulleted and numbered lists and clear formatting. The
     pad is stored as allowlisted HTML, sanitized by the server on save (the
     client sanitizes too, from the same case table); a plain-text pad from
     before converts on open. The composers share the same pointer drag helper
     and now stay fully on screen.

     **Cycle 23 Batch 1 (2026-10-01) — the save path tells the truth about
     the clipboard.** The save toast now waits for the auto-copy: "Saved ·
     copied to clipboard" only when it worked, "Saved — but nothing was copied
     to the clipboard" beside the **Copy it by hand** box when it did not
     (CNUI-07). That box always opens on top, even when the email composer is
     already up (SH-01, g100). And a save that fails after the rep has moved on
     never overwrites the next note they started: the draft is kept, and the
     note that did not save is shown to copy (CNUI-01, g86).

     **Cycle 23 Batch 7a (2026-10-02) — what the store keeps.** The note's
     free-text columns are plain-text cells, so a callback "0123…" keeps its
     zero and "12/5" stays text (CN-7, g144). A note can carry several
     submitted forms, each with its own pill (FORM-3). The patient timeline
     reads the archive too and says when a stream was capped (CN-5). A note
     whose time cannot be read cannot be self-deleted (CN-2). Scheduled-call
     reminders are read by creation time, so one set weeks ahead still fires
     (CN-1). An external email whose second form link fails withdraws the first
     (CN-4), and the links' stated expiry is the configured one (FORM-5).

     **Cycle 23 Batch 7b (2026-10-02) — what the rep typed, and what the server
     said.** Cancelling Save & Compose more than five minutes after the save
     keeps the note and clears the form ("the note stays saved"), instead of
     leaving the text to be saved twice (CNUI-02). Undo-save says "note deleted"
     and restores the text only once the server has deleted it (CNUI-06). The
     timeline and submission viewers ignore a late answer (CNUI-03). A Clarify
     follow-up being typed survives a refresh (CNUI-05); a manager's comment or
     reply save refreshes only that card, so replies typed on other cards
     survive (CNUI-04). Creating a reminder refreshes Needs you (CNUI-08), and
     the overdue-flag count shows on the phone's bottom nav too (CNUI-09).

<a id="metrics"></a>
     **M1 (operator 2026-11-11) — adjusted metrics.** My Stats and Team
     Metrics show each rep's outbound calls (from the CDR Report's Outbound
     Calls tab) and an Adjusted panel beside the actual figures: handled calls
     (answered + connected outbound), talk including outbound, and average talk
     without the timed intake calls (the intake form times itself, first input
     to send). % Answered is never adjusted.

     **Cycle 26 Batch 10 (2026-11-18).** The outbound read is cached against
     the CDR data stamp and shared by the team (it was re-read per rep every
     five minutes). "Avg talk excl. intake" appears only when the timed forms
     ran longer than the rep's average call, beside that average ("… with
     them"); an amended intake send is not a timed intake call. Team → a
     window with no call data draws one "Calls —" row with the reason and "—"
     in each rep's call cells; the Intake column sorts; the outbound row says
     "not in yet" or "data through MM-DD" whenever the export is behind.

     **Cycle 26 Batch PD (2026-11-18) — partial days.** A day the Department
     Dashboard marks partial for a rep counts as its share of a day in the
     three day-based call figures: the Dashboard's "on pace" line (with "X of
     Y workdays, N partial" under it, the days and shares on hover), its
     month-to-date deltas on Answered and Missed, and My Stats' daily
     Answered / Missed trends (a ring on the day, the date in words, and a
     team average per credited rep-day). Counts, rates and talk time do not
     change; the Department card and Team Metrics are not adjusted; a rep
     sees only their own partial days, and never a reason.

     **Cycle 26 follow-ons (FQ, 2026-11-18).** The hero names the day when
     it is not literally yesterday; Refresh keeps the figures on screen until
     the read answers; a 7D / 30D / custom range lists the rep's partial days
     under Calls answered; Team shows no Transfers figure for a window with
     no transfer rows, and managers get a "likely outbound name mismatch"
     line when a rep's outbound calls sit under another spelling.

     **Cycle 26 decisions (DQ1 + DQ2, operator 2026-11-19).** A manager's
     Team table marks a rep who has partial days in the window ("2 partial"
     beside the name) and names the days under the table; the counts, rates
     and talk time are not adjusted, and the copied table gains a Partial days
     column. **Since DS2** a range also has an "Ans / day" column — answered
     over the days the rep took calls, a partial day as its share (none under
     one credited day); it is the one figure on the table that counts them —
     with, **since DT1**, its twin "Handled / day" after Handled (adj.): the
     handled count over the same credited days. A rep's Team
     view is unchanged. The "Intake" count no longer includes the note of an
     AMENDED intake send — that note wears "PMD amended" in Call Notes.

     **Batch 6 (2026-09-18):** the Admin Overview KPI strip reports TEAM
     numbers — notes across every enrolled rep (all-time) and the cross-rep
     unresolved-action walk — with each cell stating its own scope, and a
     partial walk rendered as `≥ N` rather than a confident total (F-12). The
     keyboard-shortcuts overlay joined the overlay lifecycle: a name, focus
     stash and restore, and the shared Escape handler (F-30). The quick-chip
     row's label reads "all time", matching counts that always spanned the
     whole Sheet (F-28), and the Q&A thread says "Rep" rather than "You" when
     a manager is the one reading it (F-29).

     **Cycle 23 Batch 4b (2026-10-01) — Manage → Admin and the manager Stats tab say
     what they could not read.** Storage Health, the Overview checklist and the
     System findings warn "Forms (PHI) not set" / "Dept Requests (PHI-adjacent) not
     set" while those stores sit on the ADP fallback (they read OK). The Overview
     checklist gains an "Automation health" row from the list the health dot counts.
     The Reference-lookups diagnostics are findings now, so a missing price column
     or an unreadable eligibility cell reaches "Needs attention". The stored-formula
     scan lists an unset Employee Docs or QA store as "not set up", so it can read
     clean. The manager Stats tab says "Call data could not be read — … unknown, not
     zero" above the table instead of a column of dashes, and a note's lifecycle
     history says when older history was not scanned (g122, g151, g02, g05, g53).

     **Cycle 23 Batch 9 (2026-10-02) — Manage → Admin.** Saving the state tax
     rates with a blank rate is refused, naming the state ("0 for no tax"); it used
     to drop the state from the composer's State list (ADM-06). An "Add team
     member" form being filled in survives the panel's reload after an offboard —
     values, open state, focus and caret; only a completed add empties it (ADM-10,
     g141).

     **Cycle 23 Batch 10 (2026-10-02) — Manage → Admin.** A cross-rep tag rename
     or merge writes a "started" audit row before it walks, walks each rep's
     NotesArchive as well as Notes (the completion row counts `archived=N`), and a
     transport failure says the run "may have PARTLY applied" and is safe to repeat,
     in a toast that stays (ADM-12). Turning on or shortening a diagnostics purge
     window (ViewUsage, ClientErrors) asks "Delete older diagnostics rows?" before
     the save (ADM-13). Saving an empty department map keeps it empty instead of
     bringing back CONFIG's addresses (CORE-04, g122). An email to an "Other"
     recipient records that recipient's DOMAIN on the CallNoteEmail audit row,
     never the address (CN-3, g36).

     **Cycle 24 seams (2026-10-05) — the composers and the digest.** Both email
     composers ask "Discard changes?" before Escape, the backdrop or × throws a
     typed email away; Keep editing changes nothing, Discard is today's cancel
     (F7, operator-approved; S137). A failed end-of-day reminder send, or a rep
     Sheet the digest cannot read, now shows on the health dot and in the
     failure digest (F2).

**Operator round 2026-11-02 (Batch A):**
- The note template's copy instruction is an ⓘ tooltip on its "SELECTABLE"
  hint, no longer a line under the box.
- In the Scratchpad, a colour or size picked with nothing selected applies to
  the next typing, and the resize corner is drawn.

**Batch S (operator 2026-11-02): the Scratchpad grows.**
- **Pages:** named pages, one row of the rep's Scratchpad tab each; row 1 is
  the legacy pad.
- **Formatting:** checklists, highlights, a heading, and auto-linked URLs
  (Ctrl/⌘+click opens).
- **Tools:** an insert-time button, Send selection → the note's Issue or
  Resolution, and find in the page.
- **Shortcut:** Ctrl/⌘+Shift+S opens or closes it from any page.

**Cycle 26 Batch 11 (F58): the Scratchpad keeps what was typed.** Unsaved
text is held per page, so switching page while a save is running no longer
loses the last lines; a refresh that answers late never paints older text
over newer; a page that will not open offers "Try again". Unsaved text is
also kept in the browser (for the account that typed it, up to 24 hours) and
restored after a reload — saved once the page is confirmed unchanged, or put
on a "Recovered text" page if it was changed elsewhere. **F59:** an unsaved
call note from another window that the rep answered "Not now" to is kept and
offered again, instead of being replaced by the next keystroke.

**Cycle 26 follow-ons (FT1): recovered text when the pad is full.** A
scratchpad holds ten pages. If unsaved text has to go to a "Recovered text"
page and there is no room (or the page could not be made), the text is kept
in a row at the top of the pad — never written over the page that changed —
with **Move to a new page**, **Copy it** and **Discard**. Deleting a page
moves it by itself. It stays in the browser for up to 24 hours, like other
unsaved text.

**Cycle 26 Batch 12 (F42): each rep's Scratchpad saves on its own.** The
saves used a lock that turned out to be shared by every rep, so with many
people typing at once some saves timed out. Each rep's pad now has its own
short lease; a rep's autosave waits only for another save of the same pad.

The server allowlist and the client sanitizer were widened together. A link
keeps only an http(s) href.

**Cycle 26 follow-ons after Batch 14 (2026-11-20):** a rep's Search that
matches more than 200 notes says it is showing the newest 200 and to narrow
by date range; it used to read "200 results" (FX5). The "copy it by hand"
dialog a blocked copy opens is above the Reference drawer and the Scratchpad
whichever of them opened it (FX4). The reminders list's Mark done and Cancel
are wired through one listener; nothing visible changed (FX8).

**Batch E (operator 2026-11-02):** Dept Requests is a Call Notes tab (it was
under Metrics), between Sent Forms and Team Notes.

**Batch D (operator 2026-11-02):** open requests to one department for the
same TRX # show as one fold in My requests, Incoming and the team-wide list —
the newest on top with "N open requests for this TRX · M follow-ups with no
response", the earlier ones behind "Show N earlier requests". Each is still a
full card; Recently resolved never folds.

**26post R14 (operator 2026-12-08):** Admin → Config groups its cards into six
sections — People & access, Email & departments, Schedules, Reference & AI,
Features & QA, Data & retention — under a sticky bar with a search, a link per
section and Open all / Close all. Each card is one line (its title and a summary
from the config payload, amber when it needs a look) until opened; Team members
opens on arrival. A changed, unsaved card says Unsaved until its save succeeds.

**26post R15 (operator 2026-12-08):** Admin → System keeps Needs attention open
and folds every section under it — Storage inventory, Reference lookups,
Stored formulas, Automation detail, Email deliveries, Dept Request reply check —
to a line read from the same findings as the health dot ("N need a look — …",
or "N checks passing"). Email deliveries' table opens behind "Show the log".
Deploy readiness is Overview's last line, folded to its pill.

**26post R16 (operator 2026-12-08):** Manage Time's Needs you today is one area
with a counted tab per queue (Time off, Adjustments, Missed clock-outs), opening
on the first with something. Live Status is a list by default (Cards on a press);
Team Punches opens on the selected day's week with Show month; the punch and
time-off charts fold under Trends beside Periodic.

**26post L (operator 2026-12-09):** the open Needs-you queue sits beside Live
Status, and an All tab (the manager's choice, never the opening tab) lays the
three queues side by side with their total; Periodic pairs Export with the
Timesheet Doctor and Recent Punches with Recent Activity; Admin → Config lays
the folded cards of People, Email and Data two to a row. The folds animate
through `foldAnimate_` — see [p26-l](design-decisions.md#p26-l).

**26post P1 (operator 2026-12-09):** the pay statement says why an adjusted
day changed (Timesheet column K, written by every adjusted-punch writer) and
tints paid holidays, PTO and adjusted days, with a key; a holiday with no
punches is not a missing day — see [p26-p1](design-decisions.md#p26-p1).

**26post P2 (operator 2026-12-09):** a weekday company holiday credits 8 h on
the statement; overtime is a holiday's worked hours, a day a manager ticks in
Day Edit (a weekday's hours past 8, a weekend's all) and what passes 40 worked
hours in a Sunday–Saturday week; the export lists holiday hours to enter in ADP
by hand — see [p26-p2](design-decisions.md#p26-p2).

**26post R17 (operator 2026-12-08):** Team Punches flags a Philippines-team
rep's unusual punches for managers — in or out 15+ min off the schedule, a lunch
5+ min over, no lunch on an 8.5 h day, a day an hour off its shift less lunch,
app activity 30+ min away from the clock — under the rep's name, on the calendar
day and on today's Live Status line. Reps never see them.

**26post R18 (operator 2026-12-08):** on such a day of 8.5 h or more with no
lunch punched, Day Edit offers a 30-minute lunch (the scheduled lunch, or a gap
in app activity near it); a manager's save adds it as real Lunch punches marked
"Suggested lunch (none punched)" in column J. Nothing is deducted unasked.

**26post R19 (operator 2026-12-08):** a manager's Dashboard Needs-you shows
Yours, then Team — time off and adjustments to decide, missed clock-outs,
Spanish requests past 7 days, flagged action notes, unanswered training
questions, app-activity times to confirm — from `getTeamPendingTasks` in a fast
and a slow part; an unread source is named, never counted as none. Since
2026-12-23 (FO-28-79) its first line is "N call notes escalated to you"; Open
goes to the Call Notes log.

**26post FO round (operator 2026-12-08):** Admin → System's Automation detail
is one jobs table with a Status column (FO-26-60); the Pay Period Close card
counts each period's flagged Philippines days and those still without a lunch,
and Day Edit shows the day's flags from its own read (FO-26-61); the shell asks
before leaving a page with unsaved typed work — Admin → Config today (FO-26-58).

**26post FO round 2 (operator 2026-12-08):** the close card and Day Edit add
the app-activity flags (FO-26-62); the handbook's reminders skip company
holidays from Team Tools' nightly copy (FO-26-49); the BCBS upload leaves out
the hidden rows above Alabama and a plan with no answers stops leading its tier
(FO-26-2 + FO-26-11); a listed delivery city's Accepts cell decides for the
scooters (INV-494).

**26post FO-26-99 (operator 2026-12-08):** the brand green as text, and green
buttons with text, use `--accent-ink` app-wide (the success green `--good-ink`)
— light mode only; INV-495.

**26post FO-26-106 (operator 2026-12-08):** a warehouse row's "No …" Accepts
note takes the items it names (scooters, HCPCS codes) out of that warehouse's
radius — the Hawaii row's "No Scooter in HI or K0827"; INV-496.

**26post Batches A + B (operator 2026-12-09):** the payor lookup's no-match
answer leads, and each table says when it was imported (INV-497); a Spanish
reply withheld from an outside address no longer asks the resolver to tell the
requester; a handbook or article image that fails says the server's reason and
reports it to ClientErrors (INV-498).

**Cycle 28 Batch 1 (2026-12-11):** the payor lookup reads a typed word no row
carries as a sheet word one slip away — the plan is listed first, marked "near
spelling", and the not-listed rule still follows (INV-542); only a code
column's cell is coloured and explained as an acceptance answer, the other
columns are plain text under their own heading (INV-543) — see
[c28-batch-1](design-decisions.md#c28-batch-1).

**Cycle 28 Batch 2 (2026-12-11):** Time Clock — Day Edit's range apply writes
the range's workdays only unless "Also write on weekends and company holidays"
is ticked, and its confirm and toast give the days (INV-545); the payroll
export lists holiday hours only for holidays up to today and names the ones
still to come; a failed automated export is a failed Daily export check on the
health dot, and stays one until that period is exported by hand (INV-547,
FO-28-7) — one that could not be built included, and one whose finished Sheet
the managers were sent left out ([28post](design-decisions.md#p28-fo1)); an adjustment reason is stored as text in the request
queue and the archive. Training & Employee Docs — a PDF document's Sign opens
only when every page is drawn (INV-546). Intake — an amendment in progress
survives a reload — see [c28-batch-2](design-decisions.md#c28-batch-2).

**Cycle 28 Batch 3 (2026-12-12):** Spanish Inbox — Mark resolved and Resolve
selected act on the request the card showed: when a newer voicemail or
follow-up has arrived since the list was loaded the resolve is refused, the
list reloads and the typed note is kept (INV-548); the app's own on-thread
assignment note and an automatic message — a member's out-of-office too — never
count as an answer, in the list, the stats card or the resolve (INV-550); a
claim or an assignment of a request already resolved removes the card with a
caution instead of claiming it (INV-370, INV-463). Both lists — a bulk press
takes only the ticked requests on screen; a tick inside a closed group or fold
is kept and counts again when it opens (INV-392, INV-512). Dept Requests —
Resolve selected reads and writes once for the selection (INV-549), and a
request someone else had already resolved reads plain "resolved", never
"marked in app" — see [c28-batch-3](design-decisions.md#c28-batch-3).

**Cycle 28 Batch 4 (2026-12-14):** Email notifications and the daily brief —
with the brief on, Settings → Email notifications says which emails arrive
inside it, on a note and on each row; an email a manager turned off is left
out of their brief; a manager who turned the brief off is sent the separate
morning digests they left on (INV-551). After a brief that failed, the
separate digests send on the next workday even across a weekend (INV-552).
Each of them reaches back to the last email that was delivered (INV-636).
Admin → System — a job whose last run stamped a failure reads Failed, or Ran
in part, in the Automation jobs table (INV-489); a delivery log that could not
be written is a finding on the health dot for 48 hours (INV-265). Stats — the
hourly read-ahead no longer reports the windows it left for the next hour as
a failure (INV-502). Handbook app — a reminder run cut off before a weekend
or a holiday is reported by the next run that sends (INV-553) — see
[c28-batch-4](design-decisions.md#c28-batch-4).

**Cycle 28 Batch 5 (2026-12-14):** Manage Time — Team Punches draws an
activity flag only for a day the activity store still holds, by the guard Day
Edit uses (INV-187); the adjustment queue keeps its ticks and its in-flight
rows across its own reload (INV-556). Dashboard — Needs-you's Team half counts
a missed clock-out for every rep, as Manage Time lists them (INV-554). Team
Notes — the unresolved-action badge and the Admin KPI leave out offboarded
reps (INV-183). Training & Employee Docs — Issue Docs comes back as a blank
draft (INV-555) and says when the employee list could not be read; Coaching's
Log-coaching drawer lists the team when opened from Mine and a save leaves Mine
drawn (INV-557); Team Training's Assign form and the letterhead cards keep
typed work across another action's reload (INV-556) — see
[c28-batch-5](design-decisions.md#c28-batch-5).

**Cycle 28 Batch 6 (2026-12-15):** QA — a recording the Recordings list does
not show opens from the Log, Coaching or "Log an audit" (the page asks for the
one row, INV-558); the list says how many recordings it shows of how many, and
past 2,000 rows the coverage table and "Sample the gaps" say when finished
reviews of the viewed periods were not read (INV-559). A deleted recording's
detail is marked deleted and lets a manager unshare it or release its
reviewer; its agent sees "recording deleted" in My Reviews and is not played
it (INV-468). The nightly audio clean-up measures a reviewed recording from
its done time, kept in the `DoneMs` column across a reopen, and a reopened
review's audio stays until the later of the two windows (INV-560). Assign…
lists the reviewers and every manager (INV-196). Audio that cannot be played
names delete-then-drop as the way to bring it back — see
[c28-batch-6](design-decisions.md#c28-batch-6).

**Cycle 28 Batch 7 (2026-12-15):** Stats — a rep's Team tab is sent only the
fields it draws, and a team figure only when nobody made it or at least three
reps did: on a thin day calls, transfers and notes read a dash with "Fewer
than 3 reps…", and trend days under the floor are left out and counted in a
line under the page; reps are no longer sent queue or department rows; the
manager's view is unchanged (INV-561). Intake — adding or removing an image
clears the card reading taken from the old set and says so beside the read
button (INV-562); an image pasted into the Scratchpad, the Reference drawer,
a dialog or a field outside the form is not attached to the open PMD/PAP
form (INV-563). Training & Employee Docs — the reader shows "[Image not
shown]" for an image a stored document links by web address, with a note
above the document; Verify and the certificate are unchanged (INV-423).
Reference — recording an article open checks the caller before the lock and
is limited to 240 rows a person per clock hour (INV-117). The handbook app —
300 sign-off changes and 40 quiz submissions a reader per six hours
(INV-424) — see [c28-batch-7](design-decisions.md#c28-batch-7).

**Cycle 28 Batch 8 (2026-12-15):** the shared table — every table that is
wider than its card fades the side that holds more; the QA queue and Team
Punches' day table fold to a card per row below 1024px and keep their action
column pinned at the right edge above it, and the QA coverage table folds
(INV-564); Team Members folds by its grid's own width. QA — a deleted
recording's review is closed: its detail lists what was scored and said with
a line in place of the comment box and the score form, and the server refuses
a new scorecard or comment; removing a comment still works (INV-468).
Reference — a tree that could not be loaded says so in the main panel with
Try again (it had been written into the tree, which a phone and the pop-out
hide). Coaching — the board drops its two columns below 1024px. Admin →
Config — the jump bar sticks below the tool tab strip (INV-565). The usage
beacon's limit is of the clock hour (INV-567). The handbook app — the form
viewer keeps Download and Close on screen, and on a phone the reader bar's
"could not be loaded" sentence wraps — see
[c28-batch-8](design-decisions.md#c28-batch-8).

**Cycle 28 Batch 9 (2026-12-16):** Stats — the Team table keeps its Rep column
in view while the figures scroll sideways. Spanish Inbox — the subtitle says
what the inbox does (it had said "Read-only." above its own actions), and its
Window and Resolved-by selects are styled; every native control — selects,
checkboxes, radios — draws dark in dark mode (INV-569). Employee Docs — an
altered document draws no Print… or Email…, only its Certificate (INV-423);
the copy-email preview is drawn as the email, white. Call Notes — after a
failed Log read with nothing kept, the filter chips show a dash, never 0.
Dept Requests — the department chips count the range the view chips count.
Reference — the page fits the window; a glossary mark opens its card on Enter
or Space, and the card is a dialog (INV-572); a roster's Flow view opens a
team node to its people. The handbook app — "Draft" is styled (INV-570). Two
icon-only remove buttons are named (INV-571) — see
[c28-batch-9](design-decisions.md#c28-batch-9).

**Cycle 28 Batch 10 (2026-12-16):** Intake → OOP Order — a listed delivery
city whose Accepts cell limits the city to a part of it, excludes items or is
unsure ("N. Dallas only", "Excludes PMD", "Call to confirm") answers "cannot
tell — confirm" and quotes the cell, rather than serving the whole city
(INV-575). Reference → the insurance lookup — a plan name's two capitals
("Champus VA") no longer send it behind the searched state's plans; only a
code in parentheses, alone, or the District counts as certain (INV-576).
Reference landing — Review due, Most used and Content requests say from when
their rows were read, an empty one included (INV-577). Admin → Config →
Reference data tables — an Import whose preview another import (or a sheet
edit) has overtaken is refused, and the import writes over the old table in
one step, so a failure leaves it in place (INV-574). OOP item pictures — a
changed picture whose read failed is tried again on the next press (INV-573) —
see [c28-batch-10](design-decisions.md#c28-batch-10).

**Cycle 28 Batch 11 (2026-12-16):** Manage → Admin → Config — every card's
Save sends what the page loaded: a change another admin saved meanwhile is
kept (department emails, tax rates, suggestions, links, auto-tag rules,
members, SLA targets, AI settings merge; a key both moved is refused by
name), and email templates, break schedules and QA scorecard criteria refuse
and ask for a reload (INV-578). Dashboard → Stats → Team — Copy table pastes
the table's own columns in its order (INV-579). Spanish Inbox — auto-assign
gives requests to a member present by app activity, as the live views count
them (INV-581), and the pending list no longer counts a voicemail on a thread
already resolved (INV-582); the Spanish share refreshes when the Queue Split
is filled in late (INV-583). Coaching — a weekly recap that failed is sent
the next week with the week it missed (INV-580) — see
[c28-batch-11](design-decisions.md#c28-batch-11).

**Cycle 28 Batch 12 (2026-12-16):** small client items across the app. The
shell — "Keep this window" on the New day card puts it away behind a bar, and
the card focuses itself rather than Start my day (INV-586); ten cut or covered
texts fixed, among them the sidebar, the Recent rail, the Log's handbook
popover, the Scratchpad in the pop-out and a three-column handbook table at
phone width (INV-591). Time Clock — a refresh answered after a punch no longer
paints the old buttons (INV-585); the Adjust dialog, the Pay Period Close
summary and the pay statement say when a read failed (INV-588); a moved
suggested lunch and a resumed Clock Out lose their column-J mark (INV-587);
Needs you's Team half follows a view-as preview (INV-590). Call Notes — the
pinned tray and History ask again when a note action overtook their read, and a
failed save names the draft, not the clipboard (INV-584); the tax-rate filter
is not an unsaved change (INV-592). Training — a 1-on-1 void keeps the dialog,
a Forms import fills only its own editor, and saves return the focus
(INV-589) — see [c28-batch-12](design-decisions.md#c28-batch-12).

**Cycle 28 Batch 15 (2026-12-17):** the last lows of the scan. QA — the same
recording dropped in two windows at once is one recording (INV-606); "Who took
these calls?" counts outbound calls too and says why nobody is suggested
(INV-607); an upload run ends on what that run did; the timeline waits for the
audio's length; sorting by Recording follows the names shown. Training and the
handbook app — a quiz changed during a sitting refuses it, counting nothing,
and reopens the new questions (INV-605). Intake — an image read for one
patient never lands on the next (INV-609), a send carries the images its
preview showed and the store counts the ones attached (INV-608), and the
note-draft dialog says whether the copy worked. Employee Docs — the HR store's
"never purged" covers issued documents, not templates — see
[c28-batch-15](design-decisions.md#c28-batch-15).

**Cycle 28 Batch 17 (2026-12-17):** the operator's decisions. Call Notes — on
a weekend or company holiday the end-of-day reminder goes to a rep who clocked
in that day, and to nobody else (INV-613). Routine mail — a Company Holidays
tab that cannot be read means weekends only, and Admin → System says the
calendar could not be read (INV-612). Time Clock — the ADP export (its dialog
and automated email) and the pay-period close card say when the holidays are
the US federal list rather than the company calendar, and why (INV-614). QA,
and any sortable table folded to cards — a "Sort by" select and a direction
button above the cards (INV-615) — see
[c28-batch-17](design-decisions.md#c28-batch-17).

**Cycle 28 Batch 18 (2026-12-17):** the seams audit's open defects, rebuilt.
Reference (OOP pictures) — a Google image's token retry follows a redirect only
by hand, and only to Google (INV-538). Spanish Inbox — an assignee who turned
assignment mail off gets no note on the request's thread either (INV-527). Dept
Requests — a rep's Needs attention and All open say which of their two lists
was cut short (INV-531). Dashboard — the Clock strip's "File N missing" and
Needs you's "calls without a note" count filler notes out, like the percentage
beside them (INV-532); a rep's note edit and the reconcile pass clear the
day's kept note counts (INV-533). Call Notes (payor import) — a failure to save
the import date is shown, and the preview says when the standing note could not
be read (INV-535) — see [c28-batch-18](design-decisions.md#c28-batch-18).

**28post Batch 1 (operator 2026-12-22):** KPI colours. Dashboard cards, coverage
strip, Stats (Me and Team) and Call Notes statistics — Transfer % and note
coverage are coloured in five steps, green to red, by one rule and one set of
cut-offs; hovering a coloured figure states them. % Answered keeps its three
colours against the Department Dashboard's target, now on the Stats page's large
figure and trend card too. Answered and Missed counts have no colour. Stats →
Team — the table has a Transfer % column beside Transfers: sortable, in the
copied table, "—" for a rep with no transfer data. Admin → Config → KPI colours
(Features & QA) — four cut-offs a metric, "Fill in the defaults", an emptied
metric uncoloured (INV-616) — see [p28-b1](design-decisions.md#p28-b1).

**28post Batches 9 and 10 (operator 2026-12-22 and 2026-12-28): team badges.** An hourly job gives two of the three from the
call data: a **100% day** (30 or more answered, none missed) and the month's **Most answered**. A manager gives the third,
**Positive review**, with a tick box on Log coaching → Praise, and voiding the praise takes it back.
- **Dashboard:** a **Team badges** widget with the latest month's winner and this month's reviews (×2 when someone had two),
  and **Past winners** folded under it; the same two badges beside names in Team right now; and, at the top, a note to the
  holder naming every new badge of theirs, all three kinds, until they dismiss it or 31 days pass (2026-12-30 — before that
  a 100% day only, for one workday). The small pop-out window has neither the note nor the card.
- **Stats → Me:** **Your badges** — how many of each, the dates and their calls, or what each one is for before the first.
- **Stats → Team (managers):** for a single day, a mark beside each rep with a 100% day and a line naming who missed none on
  too few calls; for any dates, a **Badges** table with each person's count in the dates and in all.
- A rep is never sent a colleague's call count or a colleague's 100% day (INV-625, INV-626) — see
  [p28-b9](design-decisions.md#p28-b9) and [p28-b10](design-decisions.md#p28-b10).

**26post Batches D + E (operator 2026-12-09):** Storage inventory counts the
article images no stored text names and an admin may remove those stored over
30 days ago (INV-499); the handbook's reminder run releases a cut-off run's
claim and emails its admins about a failed, partial or cut-off run (INV-500).

**26post R13 (operator 2026-12-08):** Dept Requests is ONE list of compact
rows, chosen by a view chip — Needs attention (overdue or at risk), All open,
Incoming (a desk only), Mine, Resolved — where it stacked four card grids
(Oldest open, Incoming, Recently resolved, My requests) that listed one request
up to three times. A manager lands on Needs attention, a rep on All open. Each
row is the department, the subject over who sent it when, the status and the
actions; it stacks below 1100px. The summary cards and the per-department table
fold under one line ("Team · 5 open · 2 overdue · …", an overdue count in red),
opened by By department. "Replies to check" still leads the page and the Audit
list is unchanged; the open views still fold repeat requests for one TRX.

**26post DR (operator 2026-12-09):** several requests are resolved at once — a box on every open
request, and "Select all shown · N selected · Resolve selected" beside the view chips (the Spanish
Inbox's bar). One call resolves each by the single resolve's rule under one lock, replies on each
thread after it, and names any it could not resolve. The top is shorter: the Tracker / Audit switch on
the title row, the explanation behind "How tracking works", the department chips in the sort and date
row; the page's folds animate through `foldAnimate_`.

**28post Batches 2 and 3 (operator 2026-12-22):** Mark resolved opens a small dialog with a comment
box, as does the email link's page and Resolved under "Replies to check"; the comment goes on the
automatic reply and shows at the top of Expand. A request sent as **urgent** leads every open list
and Replies to check with an Urgent pill and a red outline, counts under Needs attention, and is
resolved only with a comment. The department's own reply to one waits under Replies to check, and
Resolve selected leaves it open and names it. See [p28-b2](design-decisions.md#p28-b2) and
[p28-b3](design-decisions.md#p28-b3). Since 28post Batch 4 (FO-28-77) the Audit list marks an urgent
request too, with an Urgent column in its copy and CSV, and the overdue-request reminder and the
managers' daily brief list urgent ones first, marked URGENT.

**Batch H (operator 2026-11-02):** Issue Docs takes a **PDF file** as well as
a written document. The manager chooses the PDF, sees its pages, and drags (or
taps) to place **highlighted boxes** — short text, date or paragraph — each one
a field they name; a short note can sit above it. The employee reads the PDF in
the app and fills each box in place, then signs as before. The PDF's SHA-256 is
part of what is signed, and the app re-checks the file on every read and before
every signature. A signed or completed document has a **Certificate** (a PDF of
the document, the employee, the times, the hashes, the signature and every
answer).

**I1 (operator 2026-11-05):** on the PMD and PAP account forms, leaving a
field tidies what it can read — a phone to 469-111-3333 (a leading +1 or 1
dropped), a date to MM/DD/YYYY (a two-digit year written out — 1/2/50 →
01/02/1950), an insurance line that is cleanly Medicare and its ID to
Medicare · 1EG4-TE5-MK72 (anything else kept as typed), a height to inches (5'4" or 64 in → 64; the label
reads "Height (inches)", so the email names the unit — operator 2026-11-06) — and says what looks off under the
field in amber (a short phone, the secondary the same as the primary, a
future date of birth, a likely email typo, an address with
no ZIP or state). Nothing is refused: Preview asks once about everything that
looks off beside any blank recommended field, and Continue anyway previews.
The SSN is shown as typed. With the `intakeAddressCheck` toggle on (off by
default), leaving the address asks Google Maps whether it exists and suggests
Google's spelling, taken only with **Use suggestion**. (Operator 2026-11-06
settled the two-digit year, the clean-only Medicare tidy, the visible SSN and
the suggestion wording.)

**I3 (operator 2026-11-06):** under the PMD/PAP card images, **Read the
insurance details from the card** reads each image on the rep's computer
(nothing is sent anywhere to be read) and offers the payer, member ID and
group, or the Medicare ID, in boxes the rep can correct, with buttons to use it as
the primary or the secondary insurance (re-worded, with two more, in 28post Batch C
below). A value the reader was
unsure of is marked **Check this one** (I3a), an empty box says it was not
found, and an image that will not read is named while the others still count.
The reader (~30 MB) is
downloaded the first time it is pressed and kept by the browser; if it cannot
load, the rep is told to type the details.

**I2 (operator 2026-11-05):** each intake form's rail has **Save draft** and
**Drafts**. Save draft parks the form — named by the patient line or name — in
this browser for the signed-in rep, for 24 hours, and clears the form for the
next call (insurance card images are not kept). Drafts lists every form's
saved drafts, newest first, with Open and Delete; a send removes the draft it
came from. The silent autosave is unchanged.

**Cycle 26 Batch 2 (2026-11-13):** a draft never holds the SSN (the rep is asked for it
again after a reload or when a parked draft is opened), and the Drafts note says a draft
is removed the next time Team Tools is open in that browser. Amend & re-send asks before it
replaces a form that holds another call's answers or card images, and the amended form
carries none of them. A card read that outlives a Clear or a switch of form offers nothing;
a reader that fails says whether it was the network, a file that failed its check, or the
browser.

**Cycle 26 Batch 13 and its follow-ons (2026-11-20):** attached images are grouped into
cards before anything is offered — "Card 1", "Card 2", each with its own line and its own
Use as primary / secondary; the reader no longer merges every image into one suggestion
(F21). When one card comes back as two suggestions, **Same card as Card N** joins them and
marks the values the two photos disagreed on; a Medicare card and a plan card are never
offered it (FV1). On Safari and iOS before 16.4 the Intake tool loads and only the card
reader is unavailable, and says so (F67). The intake email's "Send feedback on this
recommendation" button works for any company sign-in, not only people on the Employees
sheet — a Sales or PAP sender's row carries the address and a blank name (F22) — and one
person may send twelve in an hour (FV2). Storage Health reads "Kept — no purge exists" for
the Intake store: there never was a purge of it (F23).

**28post Batch C (2026-12-29) — the card reader.** Each card in a photo is found, cut
out, straightened and read alone, whichever way up it lies; a photocopied sheet of two is
parted. The suggestion shows the card's own picture (a press enlarges it), a Plan box when
the plan has a name, and **Primary insurance**, **Secondary insurance**, **Medicare ID** or
**Don't use**. PMD and PAP have an optional Medicare ID line under the secondary insurance,
written as 1EG4-TE5-MK72 and left out of the email when blank. A read that came out short
says what is wrong with the photo and what to do. `test/cards/bench.mjs` measures the
reader ([why](design-decisions.md#p28-bc)).

**P1 (operator 2026-11-05):** on each employee's pay week a **Check your
timesheet** item appears in Needs you (Review opens Time / PTO; Done hides it
until the next period) and a banner sits atop the Time / PTO calendar, from
the reminder day to the period's last day. The day is the Monday of a
biweekly period's final week, or for a monthly rep the last Monday with at
least four days left in the month; a holiday Monday moves to the next
workday. An email goes at 9am Central that day — the same time for everyone, in
working hours (operator 2026-11-06) — while
the `payWeekReminderEmail` toggle is on (Manage → Admin → Feature Toggles; on
by default).

**ED1 (operator 2026-11-05):** a PDF document's boxes are coloured by type
(short text, date, paragraph, **signature**, **initials**) with a legend. A
signature or initials box is filled by what the employee draws when signing —
the initials once, on a second small pad — and shows the drawing afterwards.
Box text is sized in points of the page, so a box holds the same text on any
screen; it shrinks to fit, a box stops accepting text when full (with a
counter near the limit), and an answer too long for its box is listed in full
under the pages. The manager sees each box's size and roughly how many
characters it holds. The PDF picker and the issued documents' titles are
styled buttons.

**ED2 (operator 2026-11-06):** in the issue form a placed box can be dragged to
move it or resized from its corner, both snapping to 1/8 inch (Alt places it
freely); a selected box moves with the arrow keys and resizes with Shift; a
Duplicate button copies it just under itself. The issue form and the reader
zoom (Fit width, 100%, + and −) without losing what was typed. A chosen PDF is
warned about pages that are not Letter or A4, pages stored rotated and small
text, and a fillable PDF's own fields are offered as boxes in one press. A box
on a page the PDF does not have is refused, by the form and by the server.

**ED3 (operator 2026-11-06):** a signed or completed document's reader has
Print… and Email…. Both show a preview of a copy made in the browser from the
verified original: the answers and the signature drawn into their boxes (or a
written document's text set on pages), answers too long for a box in full on
an answers page, the certificate at the end, and every page labelled a copy.
Print prints those pages; Download saves the PDF; Email sends it to the
employee, and to the managers or other addresses if chosen (an address outside
the company is confirmed first), with a preview of the message, a 10 MB limit
and an audit row. The certificate stays the record.

**ED4 (operator 2026-11-09):** the admin keeps the company letterheads
(UniversalMed Supply, Infimed Solutions: logo, address, footer) under Manage →
Admin → Config. An employee document starts on the letterhead of the
employee's company (roster column S) and the issuer can pick another or none.
A written document is read on its letterhead, and can centre or right-align
lines, break pages and place a signature block, with Insert buttons and a
Preview of exactly what the employee will see. The letterhead also heads the
certificate and the printed copy.

**Cycle 26 Batch 6 (2026-11-16) — Employee Docs integrity.** Verify, the
certificate and the copy read ONE verdict: green only when the content hash,
the PDF's hash and the signature hash were all recomputed and match; a check
that could not be made is "NOT verified", with its reason. The certificate
prints that verdict on its face; the reader notes a record that no longer
verifies; no copy is made from an altered one. "The managers" on a copy email
are today's roster managers (anyone left out is named), one person may send
ten copies before waiting, and the message says where the copy was made. A
written body may embed only stored images; a converted Google Doc's image
placeholders are removed. A review-only document shows no Submit. The PDF
viewer is fetched with a checksum check from two CDNs and a failed load can
be retried in place. "Add box" places a field box from the keyboard. The
weekly coaching recap covers everything since the previous one. In the
Scratchpad, Ctrl/⌘+Enter ticks the checklist item the cursor is on or opens
the link it is in.

**Batch F (operator 2026-11-02):** Coaching's "Who needs a 1-on-1" board shows
each rep's last 1-on-1 and when the next is due (late in red, none on record as
"due now"), with a **Log** button that records one (the date, an optional note)
and lists the rep's recent 1-on-1s, each voidable. Each manager sets their own
cadence (default 14 days, 0 = off) from the board's head. A manager with reps
due gets one Needs-you item and a line in the daily brief or the overdue digest.
The coaching composer takes one optional screenshot (chosen or pasted, shrunk in
the browser), stored in the HR store and shown from a **Screenshot** chip on the
item to the rep and the managers who can see it.

**28post Batch 8 (operator 2026-12-22):** the composer also takes up to five handbook sections, optional, for a coaching
item and not for praise. A manager searches by words, or types a number: 10.19 lists that section and its parts, 10.19.3
offers that part. The card shows them under **In the handbook**, to the manager and the rep, and each opens its section in
the Reference drawer over the page. The server finds each one in the published handbook and keeps the handbook's own title;
one it cannot find or check refuses the save by name (INV-624) — see [p28-b8](design-decisions.md#p28-b8).
Since 2026-12-30 a search offers each section **whole**, first, with its parts under it, and a chapter can be linked: type
10, Chapter 10 or Appendix C, or words in its name. A linked chapter opens as the list of its sections (INV-638,
[p28-fo3](design-decisions.md#p28-fo3)).

**28post Batch D (operator 2026-12-30):** the composer also takes one call recording, optional, for coaching or praise: MP3,
WAV, M4A, OGG or WebM, up to 40 MB, chosen or dropped anywhere on the drawer, played and removed there before it is logged.
Log sends it first, in parts, with a Stop; only then is the item logged. A **Recording** chip on the card plays it, for the rep
(not once voided) and the managers who can see the item. The card says how long it is kept: 90 days after the rep acknowledges
it, 90 after praise is logged, 30 after a void, never removed while unacknowledged. An item opened from a QA review links to
that recording instead (INV-639) — see [p28-bd](design-decisions.md#p28-bd). A praise card shows the same link chips as a coaching
card: call note, QA review (managers only), screenshot, recording (FO-28-100).

**28post Batch 9 (operator 2026-12-22):** Praise has a tick box, **Give the Positive review badge**, for a rep a customer
named in a review. The team sees the badge and the month; what the manager wrote stays between the rep and managers. The
praise is saved first and a badge that could not be given is said; voiding the praise takes the badge back (INV-625).

**Batch G (operator 2026-11-02):** app activity is kept long-term as one
summary row per rep per day (first and last activity, active minutes, the
10-minute map), written nightly before the raw pings — now kept 14 days — are
purged. Day Edit's activity strip reads the summary for any condensed day and
says when a day predates what was kept.

**Cycle 26 Batch 9:** Day Edit suggests a Clock In / Out from app activity only
once the day's own punches have loaded (F16). A block's clicks and keystrokes
are drawn only beside a ping — that block or the one either side — and capped
per block; counts sent for blocks with nothing beside them are counted and
said, not drawn (F27). A row the activity log could not write is counted
(`ACTIVITY_LOG_FAILS`), reported on Admin → System for 48 hours and named on
the day's panel (F30). A day is condensed once it ended more than six hours
ago, so counts that arrive late are in its summary.

**Cycle 26 follow-ons after Batch 14 (FX6):** the pay-period tile on Time /
PTO says when the timesheet archive could not be read — hours from earlier in
the period may be missing — as the calendar beside it already did.

**Batch B (operator 2026-11-02):** a department email's send tags its note:
- Close Order `close-<reason>`, through `CLOSE_REASON_TAGS`.
- OOP Order `oop-order`, Verified Shipping `ver-ship`, Repeat Resupply
  `resupply`.

The 8-tag cap and the archived set hold. An archived tag's keyword rule is no
longer sent to reps.

**28post Batch 3 (operator 2026-12-22):** the **Urgent** flag marks an urgent
department email. It turns on by itself when the Issue says the whole word
"urgent" (not "not urgent") and off again when the word goes; the rep's own
press wins for that note. The composer has an Urgent box that starts from the
flag; ticked, the email's subject starts with `[URGENT]`, a red banner leads
its body, and the request is tracked as urgent. The managers' urgent digest and
daily brief list only what is still unresolved. See
[p28-b3](design-decisions.md#p28-b3).

**28post Batch 4 (operator 2026-12-22):** a fifth flag, **Escalate to manager**,
on the note form (hover it for what it does) and in a saved note's card menu. An
escalated note shows in a purple **Escalated** box above the pinned notes, on
the rep's Log and on their own manager's (roster column M), where it carries the
rep's name and "Open in Team Notes". Either marks it resolved and it leaves both
within about a minute; the card then says who resolved it. The save says who
sees the note and whether they were emailed — at most once per note in 24 hours,
never with the note's text, and a manager can turn that email off. A manager
with no Call Notes log of their own still gets the box. The pill also shows in
Search, History (with a count per day) and Team Notes. Since 2026-12-23
(FO-28-79) a red count of the notes a person sees in that box is on Call Notes —
the sidebar, the phone's bottom bar and the Log tab — read every three minutes,
and a manager's Needs you has a line for their reps' (INV-622). See
[p28-b4](design-decisions.md#p28-b4).

## Metrics

   **Since Batch E (operator 2026-11-02) there is no Metrics tool:** My Stats
   and Team Metrics are the Dashboard's **Stats** tab (a Me / Team switch),
   the Spanish Inbox is a Dashboard tab, and Dept Requests is a Call Notes tab
   — the partials, tab keys and behaviour below are unchanged.

   **Since 26post S2 (operator 2026-12-09)** a Stats load reads each rep's
   notes Sheet once (`cnRepWindowCounts_` — both counts, finished days kept
   six hours), the hourly read-ahead warms the Team presets and the Me ranges
   (`statsWarmWindows_`), managers' intake volume is asked beside the main read,
   and the last answer is kept in the browser (`umsStatsLast`, per account and
   role, 24 hours) — see [p26-s2](design-decisions.md#p26-s2).

   **Since 26post S1 + S3 (operator 2026-12-09)** both views open on one
   headline card in the partner dashboard's Company-snapshot layout — the %
   answered, a grid of the call figures, the trend shaded against the target,
   the Adjusted figures as its footnote — with the other figures as tiles under
   it; and a bilingual rep's Spanish-queue calls, read from the DQE tab's Queue
   Split column, are shown beside the whole totals (managers also get a team
   figure and a per-rep column) — see [p26-s1-s3](design-decisions.md#p26-s1-s3).

   - **Metrics** — CDR integration module that reads DQE Historical
     Data from the CDR Report spreadsheet (the same sheet backing the
     `call-data-reporting` repo's Department Dashboard). Two tabs:
     "My Stats" (self-view for all reps — today's KPIs, note-to-call
     coverage ratio, and **own-vs-team-avg 30-day trend charts** for 5
     KPIs — % Answered / Answered / Missed / Avg Talk / Transfer % —
     where the team line is **anonymized**: hidden on any day with fewer
     than 3 reporting reps, so peers can benchmark without singling
     anyone out, INV-124) and "Team Metrics" (visible to EVERYONE since
     2026-08-18: reps get the team AGGREGATE, built field by field — totals
     and trend, each figure only when nobody or at least three reps made it,
     and no queue or department folds since Cycle 28 F29 (INV-561) — while
     the per-rep table + name diagnostics stay manager-only, INV-66;
     date-range support and preset
     chips; the Dashboard metric cards click through here). The CDR data layer
     (`getCdrSS_()`, `getCdrAgentMetrics_()`, `getCdrDailyBreakdown_()`,
     plus `getCsrTransferPerRepDaily_()` reading the separate
     `CSR Transfer Historical Data` tab for the Transfer KPI) is isolated
     behind helpers so a future swap to Neon Postgres (Option C)
     replaces only those functions. CDR metrics also enrich the
     Call Notes Stats tab (`managerGetShiftStats`) via a best-effort
     try/catch overlay — CDR failure never breaks existing stats.
     My Stats has Yesterday / 7D / 30D range presets — Yesterday = the previous
     WORKDAY (Monday shows Friday; operator 2026-08-17: CDR data is never
     populated same-day, so a Today preset always showed an empty day; the
     manager Team Metrics tab deliberately keeps Today for same-day note
     counts; since H1 (2026-09-17) the walk ALSO steps over company holidays,
     read from the CDR Report's `Company Holidays` tab — the same calendar the
     Department Dashboard uses, so the morning after a holiday "Yesterday" is
     the last real workday, not an empty day; g123). Since H2 (2026-09-17) Answer % is the dashboard's formula
     (`answered / (answered + missed)`) and the target line, table band,
     Clock tone and sidebar badge judge against the dashboard's PUBLISHED
     per-dept standard (the CDR Report's `Dashboard Standards` tab; no tab =
     no verdict), with the team benchmark subtracting its Team Avg Excludes
     (g124) — (server-aggregated via
     `getMyMetricsRange(from, to)` — caller-scoped self-aggregate, no team
     line/series), rail-row sparklines, and a sortable + sticky-header team
     table with tri-tone % cells (the table renders via the shared
     `mtRenderTable_` component, see Key Design Decisions). Since H3
     (2026-09-17) both DQE readers are SPAN-bounded — `cdrDqeWindowSpan_`
     scans the date column and each reader reads only the window's row span
     at full width, keeping its per-row filter — and a bare Sheets serial in
     the Date column is a date rather than a silently dropped row (g125).
     **Batch 3 of the cycle-20 scan (2026-09-17)** closed H2's leftovers: both
     heroes name the standard's SOURCE beside the target (and say "no target,
     tone or badge" when there is none — muted for a missing row, warn for an
     unreadable tab); a standard with no Amber Band has no amber tier on the
     team table AND the Clock card (`mtAnswerBand_`, the one rule); a window
     with nothing answered or missed shows a dash, not 0%; the manager sidebar
     badge judges the previous WORKDAY (Monday reads Friday, the morning after
     a holiday steps over it) and its tooltip names the Dashboard Standards
     target instead of a literal 85 (g131). Admin → System's CDR Report row
     states which calendar and which standard are live, with a finding for
     every fallback state (F-08/F-09).
     **Intake-call analytics (operator 2026-08-25):** long PPD /
     account-creation calls are EXPLAINABLE beside the KPIs as honest
     COUNTS — per-call CDR attribution does not exist (DQE is one row per
     agent+date, the settled cycle-14 Phase 0 fact), so there is
     deliberately NO modeled "adjusted ATT" (an invented subtraction would
     be presented as data, INV-187). `cnCountIntakeNotesResult_` counts a
     rep's intake-flagged notes (`subformData.intakeType`, the INV-143
     bounded enum) with the `cnCountNotesResult_` outcome contract (a
     failed read is `unavailable`, never a confident 0); `getMyMetrics` /
     `getMyMetricsRange` / `getTeamMetrics` per-rep rows all attach
     `intakeNotes` (null on unavailable — additive + client-guarded, so no
     cache-key bump), teamTotals accumulates only readable reps
     (`intakeNotesPartial` otherwise). Client: an "Intake calls" rail row
     on My Stats (null-gated), an Intake column in the Team table (null →
     em dash; TSV exports blank), and a manager-only lazy
     "Intake volume · by month sent" block fed by `getIntakeVolumeStats`
     (manager-gated; real monthly counts from the submission tabs'
     Timestamp column, bounded tail; an unreadable tab is NAMED in
     `failedTypes`, never a silent 0 column).
     **Spanish Inbox voicemail gate + transcript snippet (operator 2026-09-16):**
     8x8 A_Q_Spanish voicemail notifications fold into the pending list, and one
     shorter than `SPANISH_VM_MIN_SECONDS` (CONFIG seed 5) is treated as a
     hang-up and never becomes a task. The gate FAILS OPEN — an unreadable
     `Duration:` shows the card — and reports what it hid in two separate counts,
     because a suppressed card is invisible and one number could not tell
     hang-ups from a dead parser. Auto-assign inherits the gate. The card's
     snippet is now the voicemail TRANSCRIPT rather than the first 240 chars of
     the body, which were almost entirely 8x8 boilerplate.
     **Batch 7 (2026-09-18):** the STATS card above that list now counts the
     same voicemails. It never had — 8x8 mails each member's individual inbox
     rather than the group address, so a voicemail matched neither
     `spanishSearchQuery_` nor the card computed from it, and the card read
     three pending above a list of four every day. `spanishVmFold_` is the ONE
     fold and both surfaces read it, so Resolved, Pending, Avg and Median all
     move (a voicemail resolved by a member reply is timed like any other
     request). The card states its own voicemail figures — how many are
     included, how many short ones the gate hid — and says "voicemails not
     counted — fold not configured" rather than a zero when the two Script
     Properties are unset. The stats cache key is bumped `v2` → `v3` so a
     cached thread-only aggregate cannot keep serving for the TTL (F-34,
     INV-223, the one-fold decision).
     Backs the CDR Report spreadsheet (`CONFIG.CDR_SS_ID`).

     **Cycle 22 (2026-09-23):** Team Metrics → Copy table neutralises a cell
     that would paste as a formula (the client twin of the server's write
     boundary, `tsvCell_`), and a tab inside a value no longer splits the row
     (F2). The Spanish auto-assign claim batch grows its tab's grid before
     writing, so it keeps working once `SpanishClaims` passes 1000 rows (F4,
     g145).

     **Cycle 22 Batch 4 (2026-09-23):** a rep with no calls in the range has
     NO answer rate on Team Metrics ("—", sorted last), never a red 0% (M1). A
     range's average talk time is weighted by answered calls (M3, the
     weighted-ATT decision). A day with no call data is a gap in every trend,
     not a zero (M9). A missing DQE tab is an error on the Dashboard, Team
     Metrics and the onboarding panel, never "no calls" (M7). Spanish
     auto-assign balances on the claims each member holds on OPEN requests, so a
     new member no longer receives every request (M4).

     **Cycle 22 Batch 7 + follow-ups (2026-09-25):** the per-rep transfer read
     takes only its date span and is cached (M10, g125). In the Spanish inbox a
     caller's repeat voicemails in one thread each stay pending until answered;
     the card shows the newest, its pill says how many are waiting, and Expand
     shows that newest voicemail (M5, g155).

     **Cycle 22 Batch 9 + M6 (2026-09-25):** the business-hours notes on the
     Dept Requests tracker and the Spanish inbox say "company holidays", the
     calendar they actually use (M11, g123), and the Spanish stats cache key
     includes the voicemail settings, so changing them refreshes the card.
     Dept Request SLA targets are WORKING DAYS (default 2) and every tracker,
     stats, digest and brief label says so. The old hours targets had quietly
     become business hours on 2026-08-31, about 2.5x looser (M6, g158).

     **22post Batches A + C (operator testing notes, 2026-09-28).** **Dept
     Requests** has a sort (Newest, open first — the default; Oldest; Longest
     open) and a date range (the shared range control, with Custom) over every
     list; the server keeps the NEWEST requests when it caps a rep's list (it
     kept the oldest). Managers now lead with team-wide summary cards beside the
     Resolution Time by Department table, then the team-wide list, Incoming and
     My requests; a rep's layout is unchanged. In the **Spanish Inbox**, an
     assignment tells the assignee: a manager's claim-for, or each auto-assign
     run (manual or scheduled), sends one email per assignee that says who
     assigned how many and links to the Spanish Inbox. It carries no request
     content. A member's open claims appear as one item on their Dashboard
     Needs-you list, refreshed by claim, release, resolve and auto-assign in
     every open window.

     **22post Batch D (2026-09-28) — a department's reply resolves its
     request.** The tracked department email records its Gmail thread and puts
     the deployer's mailbox on Reply-To beside the agent, and an hourly job reads
     each open request's thread. A reply resolves the request (credited to the
     replier, at the reply's time, counted as a response time) only when it came
     after the send and after any reopen, is not from the agent, the mailbox or
     an automatic sender, is from the department (a department address, a roster
     member of it, or its address's domain), and its new text neither asks a
     question nor puts the request on hold. A reply that fails only that last
     rule marks the request "Responded — needs a look" and leaves it open. Any
     resolved request can be marked unresolved by its sender, a manager or the
     department's members; the scan then ignores earlier replies. A "Recently
     resolved" section lists the last 7 days' requests the viewer may reopen.
     Only requests sent after the deploy carry a thread, and the
     `deptReplyResolve` toggle turns the reading off.

     **Cycle 23 Batch 4a (2026-10-01) — Dept Requests:** the SLA reminder
     stamps a reminder it could not send, and a failed read, as
     `DeptRequestReminderDigest` on Admin → System; it clears after a clean run.

     **PF1 (operator 2026-11-09) — the Dashboard's numbers and Stats load
     faster, with the same numbers.** Call data is read through the columns
     each figure uses, the date column once per request, and every window's
     totals are kept until the call data actually changes (checked every two
     minutes) instead of for five minutes. An hourly job reads the Dashboard's
     three periods and the Stats page's default 30-day trend ahead once new
     data lands, so the first person of the day does not wait. Admin → System
     lists it as "Dashboard call-data read-ahead".

     **DR1 (operator 2026-11-09) — the audit list and the resolved reply.** A
     manager's Dept Requests tab has a **Tracker / Audit list** switch. The
     audit list is every request sent in the chosen days (the last 30 by
     default), newest first, filtered by type, department, status and CRM mark,
     with **Copy table** and **Download CSV**, and a **Checked in CRM** box per
     request — saved for every manager in the `DeptRequestCrmChecks` tab. When a
     person marks a request resolved (the email's link, the in-app button or a
     "Resolved" under Replies to check), the app replies on the request's email
     thread saying who marked it and when; a request sent before thread
     tracking has no thread, so it gets none, and its button and the
     confirmation say so. The `deptResolvedReply` toggle turns the reply off.

     **Cycle 26 Batch 4 — Admin and automation.** The Admin toggle and
     retention saves write only what the admin changed (a stale page cannot
     put another admin's change back). The monthly accrual health line reads
     clean once the credit has run; the hourly call-data read-ahead keeps the
     Dashboard's year-to-date transfer totals and reports honestly; the
     pay-week reminder is sent at or after 9 am Central, once per person.
     **Cycle 26 Batch 3 — the replies on a thread.** A Dept Request's resolved
     reply answers the request's own email (the newest one the app sent that
     carries its id), not the thread's first message; a thread where that
     email cannot be found gets no reply and the person is told. A Spanish
     resolved reply is not sent when it could reach an address outside the
     company, and a resolve on a thread with nothing open is "already". A
     requester who replies to the app's "marked resolved" email — quoting it —
     is a new request; their out-of-office is not. Both replies carry
     `MAIL_BCC_ALL` (`appReplyAll_`).
     **SP1 (operator 2026-11-09) — Spanish Inbox resolve with a reply.** Mark
     resolved (and Resolve selected) asks how the request ended — reached the
     patient, left a voicemail, no answer or wrong number — and for an optional
     short note, then replies on the request's email thread saying who resolved
     it, the outcome and the note. A voicemail from the phone system has no
     email, so it is resolved without one. The app's own reply never brings the
     request back; a requester who writes again still does. Auto-assign (the
     button and the scheduled run) gives requests only to members who are
     clocked in and not on lunch. The `spanishResolveReply` toggle turns the
     reply off.

     **PT1a (operator 2026-11-09) — the payor upload takes the source export.**
     Admin → Config → Reference data tables accepts the "Payor/HCPCS Order
     Acceptance" sheet's own CSV and converts it (one header row, the column
     names the lookup reads, readable code headers, the key and empty columns
     and unnamed rows dropped, "Z" written as "Hawaii Only (Z)"), listing every
     step in the preview before anything is replaced. The rule in the source's
     top-left cell is shown above every insurance lookup answer.

     **Cycle 26 Batch 5 (2026-11-16) — payor lookups.** The lookup's answer
     says what became of every payor table (searched, not imported, empty,
     only partly read); a no-match while a table was not searched is not
     called "plan not listed". An exclusion in a plan's name covers only the
     states written directly after it. Green is a plain accept; an accept
     with anything beside it is amber, "Cannot be accepted" is red and "No
     auth required" is neutral. A card the cross-table check did not reach
     says so, and the price row's payor line shows the column label, state
     and table. On the Admin panel, Replace writes exactly what the preview
     showed (a fingerprint), and a note or audit row that fails after the
     table went in is reported on a successful import. The handbook import
     replaces its images, quizzes and forms tabs in one write each.

     **PT1 (operator 2026-11-09) — payor tables.** The insurance lookup
     searches Primary Medicaid as well as Medicare / MA, as one search: the
     answer is grouped by table, each group with its own standing note and the
     key from its own sheet (Medicaid's TRY means "create account and the
     insurance team will verify"). Its data is the `MedicaidPayors` tab,
     uploaded from the source sheet's Primary Medicaid export on the same Admin
     panel.

     **PT2 (operator 2026-11-10) — UHC by state and BCBS / Anthem.** Two more
     payor tables in the same search. Their source tabs group plans by state,
     so the upload gives every plan its State (and, on BCBS, its insurer) and
     the search finds a plan by either; each card shows its state, and a
     "not listed below" row says it covers any plan of its state the sheet does
     not name. The legend reads SI, PR/SI, INN and "In Network" as the operator
     defined them.

     **PT3 (operator 2026-11-10) — cross-checks.** A plan that another payor
     table answers differently says so on its card ("Also on Medicare / MA —
     answer differs: K0816: X here, NO there"). The upload preview names a row
     filed under another state's block, and corrects and lists the network
     status's obvious misspellings. The legend reads OONB (out-of-network
     benefits) and "cannot service state".

     **PT4 (operator 2026-11-10) — Manual Mobility items.** A fifth table: the
     non-PMD sheet (wheelchairs, beds, walkers, commodes, nebulizers…), a row
     per payor. A card groups its codes under each item; the sheet's key and
     delivery locations, written below its table, become its key line and
     note; its own words ("Yes – Delivery Only", "MO", "OOP Only", "Priority
     Referral Only"…) are coloured and explained.

     **26post Payor 1 (2026-11-24) — checked against the real workbooks.** On a
     sheet grouped by state, a plan added below the last state's rows is filed
     by the state its own name begins with, and an "all other states" row as
     "Not state specific" (they were all filed under the last state). The
     upload preview says what it decided about the sheet's layout: which
     sections begin above their "not listed" row, a state listed in two
     places, where the last group ends, and columns with no title in one line.
     A payor file that was not converted says so. In the lookup, "L" and
     "L ( 285-325 lb)" are coloured amber and explained as location-based, and
     "X ( 350 lb)" as an accept with a condition. On Team Metrics a rep no
     longer sees the team's outbound calls or the figures built from them;
     managers do.

     **26post Payor 2 (2026-11-24) — searches checked against the real
     tables.** The District of Columbia is found however it is written
     ("dc", "d.c.", "Washington DC", "District of Columbia") and is no longer
     mixed up with Washington state. With a state in the search, plans that
     belong to another state come after that state's own. When no plan has
     every word typed, the lookup says so above the cards and gives the
     rule for a plan that is not listed; the cards are then only the nearest
     names. A card names the codes its plan's row leaves blank on the sheet,
     and says so on its face when every code is blank.

     **Cycle 23 Batch 4b (2026-10-01) — Metrics never caches what it could not
     read.** A call-data read that failed is an error on the date-range view (it was
     "no calls"), My Stats, Team Metrics and the ambient badge do not cache a
     degraded round, and the sidebar's below-target badge stays put through a
     failed or unreadable poll rather than vanishing (g128, g129, g53).

     **Cycle 23 Batch 5 (2026-10-02) — Spanish Inbox and Dept Requests.** A
     voicemail that arrives after a manual resolve is a new pending card that
     can be resolved in turn (the latest resolve row wins). The resolve and
     claim records are read over 180 days rather than the last 1000 rows, and
     claims that could not be read are named in the pending header with
     Auto-assign disabled, never shown as "unclaimed". The scheduled auto-assign
     no longer fails when its installer is not on the roster. On Dept Requests,
     the reply scan lets the latest department reply decide (a "done" followed by
     a question needs a look), and on a thread two requests share it needs the
     reply to name the request. The email's resolve link opens a page with a
     **Mark resolved** button instead of resolving on open, and the sender's own
     click is recorded as "marked by the sender", untimed. Both modules' median
     tiles are true medians (an even count averages the middle two).

     **The expanded request reads as a conversation (operator 2026-10-27).**
     Expand used to drop Gmail's plain text of the request into the card as it
     came: the whole thread quoted under the reply with `>>>>` markers, each
     sender's signature, the confidentiality disclaimer and the Spanish Calls
     group's unsubscribe footer, hard-wrapped at ~76 columns. `spanishBodyParse_`
     (pure, `script_metrics.html`) now splits it into messages — the newest
     open, the earlier ones folded under "N earlier messages in this thread",
     each named by its "On … wrote:" or Outlook "From: … Sent:" line — and
     hides the boilerplate, the signature after a sign-off (the sign-off and the
     name stay), "Sent from my iPhone" and Gmail's `<tel:…>` link echoes, joining
     hard-wrapped lines back into paragraphs. A note under the body says when
     anything was hidden; Open in Gmail is the full text. The tool suggestions
     and the context a suggestion chip carries to Call Notes read the newest
     message, not the disclaimer. Client-only: the server's payload is
     unchanged.

     **Dept Requests' Expand, checked against the same treatment (operator
     2026-10-27).** Its panel was never an email dump — it is the linked call
     note as labelled fields — so the conversation view does not apply. Two
     things did: the note's own `**bold**` / `__underline__` / `==highlight==`
     markers printed as stars, and every blank field drew a "—" row. Issue and
     Resolution now render through the note card's `cnFmtHtml_` over escaped
     text (g38); a blank field is left out, and so is a Patient & TRX that only
     repeats the card's subject; a note with nothing to show says so.

     **Show reply (operator 2026-10-27, round 10).** A request the reply scan
     has read — Replied, Responded — needs a look, or a "Replies to check" card
     — carries **Show reply**: `getDeptRequestReply` reads the thread live and
     returns the reply the scan judges, through the scan's own reader
     (`drRequestReplyPick_` — the same thread ids, cut-off, excluded senders,
     department addresses and shared-thread token), so the text shown is the one
     the status was decided on. Gated by `drCanAct_` (sender, receiving-desk
     member, manager); a refused caller reads "Request not found.". It is drawn
     by the Spanish conversation renderer (`spanishBodyHtml_`, newest message
     first, earlier ones folded) under who replied and when, cached for the
     page only, and never stored, logged or audited. A request sent before
     replies were tracked, or with no reply yet, says so. Resolving a request
     from its main card no longer repaints its "Replies to check" card as a
     second request card (DR-4).

     **Cycle 25 E4 (2026-10-15) — request triage.** Dept Requests opens with
     **Replies to check**: each department reply the hourly check held back,
     with the rule that held it ("asks a question", "only acknowledges", …) and
     Resolved / Still open; Still open stops the same reply being raised again,
     and Admin → System counts per rule how often people overrode it (the check
     never loosens itself). In the Spanish Inbox a request waiting 7 calendar
     days is **escalated** — a pill and stripe on the tab and the Dashboard card,
     an overdue Needs-you item for its claimant, and an 8am digest to managers
     carrying no request content.

     **Cycle 23 Batch 10 (2026-10-02):** the range hero's rate is call-weighted
     (Σanswered / Σ(answered + missed)) and is never compared with itself: My Stats
     on a range shows the baseline with no delta, and Team Metrics draws a delta
     only for a single day, "vs 30-day team rate" (MET2-1). A Dashboard load before
     the day's CDR import is not cached, so the six-hour cache no longer pins a
     month-to-date comparison taken against a day of data that had not arrived
     (MET-5, g148, g129).

     **Cycle 23 Batch 13 (2026-10-05) — a Spanish request that comes back.** A
     requester who writes again after an answer, or after Mark resolved, is a
     new pending card with a **follow-up** pill, aged from the new message and
     showing it — and unclaimed: the earlier claim was on the request that was
     answered, so it leaves the claimant's Needs-you list and the card counts
     for Auto-assign. A plain thank-you ("Gracias!", "Thank you 🙏") does not
     reopen. The Resolved list and the stats count each answered request, and
     voicemails a member answered by reply are listed and credited. The
     Mark-resolved confirm says a later message brings the request back.

<a id="intake"></a>
     **Batch 5 (2026-09-18):** `QaRecordings` carries a trailing `AgentId`
     written from the roster when a reviewer attributes a recording, and the
     agent-facing My Reviews list + playback scope by that id rather than by
     the free-text name — a legacy row matches by name only when the name is
     unique on the roster, and a name two agents share releases to neither
     (F-16). The coverage table's exemption buttons fire through a delegated
     `data-qa-exempt` handler, so an apostrophe in an agent's name no longer
     breaks the click (F-17, g133).

     **Cycle 24 seams (2026-10-05):** a department member's Expand on a Dept
     Request re-checks that the note it fetched is the one the request links
     to, so a delete at the same moment can never show another patient's note
     (F6).

**Operator round 2026-11-02 (Batch A):**
- Spanish Inbox: Auto-assign reads "Assigning…" and stays disabled until the run
  ends, even through a list refresh. The 8am escalation email covers the last 30
  days (the one pending window), not 90.
- Dept Requests: each list has its own default order, named on its heading —
  Oldest open and Incoming longest-open first, My requests newest, Recently
  resolved latest-resolved. A chosen sort applies to every list. A manager's
  summary row is at the very top, above the chips and the sort.

**Operator round 2026-11-02 (Batch C) — the Spanish Inbox:**
- A request assigned to you is counted on the Spanish Inbox tab and its tool
  (sidebar and phone nav), and a new one assigned by someone else while the app
  is open brings a toast with **Open** (polled every 3 minutes; your own claims
  never toast).
- Every pending card has a checkbox; **Resolve selected** marks them resolved
  in one call, and anything it could not resolve stays selected with the reason
  in the toast. **Select all shown** takes only the cards you can see.
- Over 15 requests in a section, the cards group under collapsible headers by
  **Date received** or **Department** (the sender's department mailbox or
  roster department, else Other; voicemails as Voicemail); the choice is kept
  in the browser. Every card shows the date it came in, top right.

**Spanish Inbox after 26post R2 (operator 2026-12-01).** A manager can mark a
request resolved for a teammate (credited to them; the manager kept as
EnteredBy), and assign — or a member claim — a whole selection in one call,
with one email to the assignee that lists each request. The expand control is
labelled and sits under the request, apart from Open in Gmail. The resolution
share chart shows each member's median reply time (a manager sees all, a
member their own), and the Dashboard card states the caller's share of the
week's resolved requests against an even split. **R2b:** with the
`spanishAssignOnThread` toggle on, an assignee is told by a note on the
request's own email conversation (to them only; Reply-To the requester and the
inbox), which the thread walk reads as neutral; the assignment email says, in
any case, that a Reply all on the original email resolves the request.

**26post R3 (operator 2026-12-01).** Team Notes opens on **All** — every
enrolled rep's notes for a day, newest first, each card naming its rep, with the
same Comment / Reply / Coach / Delete as Per-Rep View (a skipped rep Sheet and a
day past the cap are said). Dept Requests open on the **last 30 days**: an older
request, resolved or not, is hidden — never deleted — and a line above the lists
says how many (and how many are open), with **Show all loaded**.

## Intake

   - **Intake** — patient-intake forms ported from the bound
     `form-generator` Apps Script (that reference copy was DELETED in
     cycle 13 — see the Frozen Subsystems note; it is in git history).
     **Five** tabs: **PPD** (Patient Profile &
     recommendation — a 46-item intake (Q1–Q45 plus the lettered but
     full-weight Q39a; the progress ring's denominator is 46, see the
     PPD-controls gotcha) that drives the clinical
     HCPCS recommendation engine `intakeFilterRecommendations_`,
     reading the **PMD Offerings** catalog), **PMD Account** and **PAP
     Account** (demographics/insurance/clinical account-creation forms
     with image attachments), and **Sent** (read-only sent-submissions
     viewer — `intakeListMySubmissions` / `intakeGetSubmission`,
     caller-scoped to the sending rep, managers see all; replaces
     opening the PHI spreadsheet), and **Catalog** (read-only browse of the
     PMD Offerings catalog — `intakeListOfferings`, cycle-18 batch 8; until it
     shipped, looking up what a HCPCS code covers or a chair's weight capacity
     meant opening the Intake SPREADSHEET, which also holds the PHI submission
     tabs. It reads `Offerings!A2:F` and nothing else). Each form renders a
     branded email and persists a PHI backup row. The unbound rewrite: the bound tool
     used the active sheet's cells as the form; here each form is a web
     form whose answers POST to two-stage, bodyHash-guarded
     `intakePreview*`/`intakeSend*` endpoints (mirrors the Call Notes
     email flow), every field `esc_`'d. PHI (patient answers) persists
     to append-only `PPDSubmissions`/`PMDSubmissions`/`PAPSubmissions`
     tabs in ONE Intake spreadsheet (`INTAKE_SS_ID`, which also holds
     the read-only `Offerings` tab); the shared AuditLog row stays
     PHI-free (`IntakeSent: submissionId + recipientDomain`). The
     Offerings catalog is isolated behind `getIntakeOfferings_()` (the
     `getCdrSS_()` pattern). Redesigned onto the shared `.app-bar` shell with
     PPD "Option A" structured controls (Yes/No toggles + severity chips,
     engine-safe — see Common Gotchas), a filterable/searchable Sent tab, and
     per-form draft autosave (`umsIntakeDrafts`). **All three forms (PPD / PMD
     Account / PAP Account) share a sticky side progress rail** (ring + count +
     Preview/Clear) via `intakeRingHtml_(form)`/`intakeRingSet_(form,…)` +
     `intakeAcctUpdateProgress_`, with a **per-form ring color** (PPD blue / PMD
     orange / PAP purple) from the `--intake-ppd`/`--intake-pmd`/`--intake-pap`
     design tokens. **Those tokens are the ONLY home for those colours
     (F7, cycle 19):** the PAP purple used to bypass `--intake-pap` in four
     separate literal values across two partials plus a hand-written dark
     override, so the PAP category tint and the Call Notes intake pill were a
     DIFFERENT purple from the ring the tokens partial defines and changing it
     took five edits in three files. `.intk-cat-pap .sec-title` and
     `.cn-intake-pill.pap` ride the token now, over one `--intake-pap-soft`
     tint declared beside its source (the `--warn-soft` shape); the dark
     override is GONE because the token already flips per mode — that override
     was the parallel-source half. MEASURED across every palette × mode rather
     than reasoned: 4.61:1 light and ~6.9:1 dark, AA in all ten combinations,
     and the pill's alpha moved .16 → .14 because .16 measured 4.47, a hair
     under AA for 11px text. A `--intake-pap-deep` alias was evaluated and
     REJECTED by measurement (the dark card-mix regressed 7.69 → 4.04). **The 2026-08-25 operator round added four form
     behaviours:** (a) clicking a SELECTED response button UNSELECTS it —
     every button-control kind (`intakePick_`, the ynreveal + ynnum Yes/No
     halves) clears back to blank, hiding + clearing any revealed sub-field
     (accidental-click recovery); (b) the PPD form ends with an optional
     **Additional Notes** panel — the textarea rides the `[data-intk-qnum]`
     accessor as key `notes`, so drafts/collect/restore got it for free, the
     email renders it as a normal section (payload.rows — zero server edit),
     the stored answers carry `answers.notes`, and the progress ring stays
     /46 (notes never count); (c) submit warns on skipped
     **strongly-recommended** fields — `INTAKE_RECOMMENDED` (BANK indices —
     headers occupy slots; the operator's per-form lists) + the pure
     `intakeRecommendedBlanks_` (incl. the Q40-Yes-without-hours half-answer)
     drive `intakeWarnRecommended_`: warn-highlighted rows + a
     Continue-anyway/Go-back confirm, self-clearing per row on input, NEVER
     a hard block and NEVER for arbitrary blank fields (hidden/revealed-away
     rows are skipped via inline display); (d) a sent submission can be
     **amended & re-sent** (owner-only — `intakeAmendSource_` resolves the
     source row caller-scoped, a forged/foreign id reads as not-found): the
     Sent detail's Amend button replays the stored answers into the form
     (`INTAKE_AMEND_PREFILL`, language-matched first), the re-send goes out
     as `AMENDED: <subject>` with a warn-toned banner naming the CHANGED
     fields (`intakeAmendDiff_`/`intakeAmendBannerHtml_` — added POST-hash,
     the INV-41 feedback-CTA pattern, so the preview gate is untouched), the
     new row stores the source id in the trailing **`AmendsId`** column
     (submission-tab headers self-heal), and the Sent list marks the pair
     ("amended copy" info chip / "superseded" warn chip + banners; the Amend
     button hides on superseded rows). **The previewed + emailed form is
     ALWAYS English whatever language it was completed in (operator
     2026-09-04, fired live — see the Common Gotcha).** Backs the Intake spreadsheet
     (`CONFIG.INTAKE.SS_ID` / Script Property `INTAKE_SS_ID`).


     **Cycle 22 Batch 3 (2026-09-23):** an Amend lands on a BLANK form in the
     original's language (I1). A cross-language amend used to restore the rep's
     current draft over the amendment, and in either language the draft filled
     every answer the original had left blank, all sent as "AMENDED" for the
     original patient. See the Intake Sent tab decision's amendment.

     **Cycle 22 Batch 8 + follow-ups (2026-09-25):** the engine reads the
     Offerings seat cell word by word and the weight answer's FIRST number
     (g156); an unreadable seat word excludes the chair and is named on the
     catalog card, and an unreadable weight is warned on the recommendation
     screen — no capacity check ran (I2, I3). The inherently-solid codes are one
     list (I6). The Sent tab names a submission tab it could not read (I4). The
     account emails show an unanswered Yes/No as "Not answered", not "No" (I5),
     and secondary rows are indented correctly (I8).

     **Cycle 22 Batch 9 (2026-09-25):** every "reveal" single-select (Q39 and
     its kind) moves with the arrow keys, and clicking the selected option
     clears it. Clear on a filled form asks first, naming how many answers it
     will wipe (`intakeConfirmClear_`). The "Copy image" fallback says whether
     the image opened in a new tab or the browser blocked that too, instead of
     always "Opened image" (U3, g135).

     **Cycle 23 Batch 10 (2026-10-02):** Q43 is read entry by entry, by token —
     "Not sure", "Unknown", "No", "N/A" and the like are not a neuro diagnosis, on
     the server and in the chip guard (INT-1). "Not solid" and "Sling (no solid)"
     are no longer read as solid seats (INT2-1). The weight is read by unit: kg
     converts ("264.6 lbs (from 120 kg)"), a height is not a weight, one bare
     number or a range is pounds, and several bare numbers are "could not be read
     as one weight" (INT2-2, g156). A submission that has already been amended
     cannot be amended again — the send names the newer one and sends nothing
     (INT-2). A catalog change between preview and send is named as a catalog
     change, not "the form changed" (INT2-4). A saved draft belongs to the person
     who typed it: the shell drops expired drafts and other users' drafts at load,
     and a draft with another owner is never restored — a draft saved before this
     deploy has no owner and is dropped (INT2-3).

     **Cycle 23 Batch 11 (2026-10-05):** a weight under 20 lbs or over 1000 lbs is
     unreadable and named ("reads as 12 lbs, outside 20–1000 lbs") — no capacity
     check runs on it (g156). Sending an intake email to an address outside the
     org's two domains asks first, naming the domain, and the email goes only on
     yes; an outside copy carries no feedback link (INT-3).

<a id="reference"></a>
     **Batch 5 (2026-09-18):** the email's question LABELS come from
     SERVER-held English banks (`INTAKE_PPD_Q_EN` / `INTAKE_PMD_Q_EN` /
     `INTAKE_PAP_Q_EN`) and the client's ANSWERS map — `payload.rows` is read
     nowhere, so the g43 English rule no longer depends on the client keeping
     it (F-27). The banks mirror the client's byte-for-byte and are pinned
     equal.

     **Cycle 23 Batch 9 (2026-10-02):** the preview modal cannot be closed while
     its send is in flight — Escape, × and Cancel say "Sending — one moment…" — so a
     second Send can no longer go out as a duplicate PHI email (INTUI-1, g130).

     **Cycle 24 seams (2026-10-05):** a custom recipient written with quotes or
     a second @ is refused by name — the org check and the logged domain could
     read such an address two ways (F21).

     **25post round 2 (operator 2026-10-16/19):** the PMD form's required
     phone is the primary one (index 2 had been the "secondary" row); the ring
     counts required fields only; Other Notes closes the PMD/PAP form as its own
     section; attestations (PMD 24/25, PAP 26 — not the factual PMD 22 or PAP
     24) are amber until Yes, then green; empty fields show EN/ES example text.
     ME and PPD Availability are a weekday × AM/PM grid with Open plus notes,
     stored as ONE string in a fixed shape that reads back into the grid
     (`intakeAvailSerialize_` / `intakeAvailParse_`, INV-390). Insurance-card
     images are added in a panel straight after the PMD/PAP form's Insurance section
     (at its bottom before 28post Batch B), survive Preview, and are
     fitted by `kbImgPrepare_` (1600 px / 1.5 MB) before they are kept. The
     note logged after a send uses the standard template (`intakeNoteFields_`).
     The Send-to picker lists the Sales and PAP teams from the CDR roster
     (`intakeTeamRoster_`, INV-388). The emails were redesigned in light blue
     (INV-389) — see the intake-email-chrome decision's amendment.
     **25post round 3 (2026-10-19):** a No attestation leads with ✗ in the
     email (unanswered keeps ○); a blank strongly recommended field is light
     red; the PMD/PAP preview fills an image slot the server leaves OUTSIDE the
     hashed body (`INTAKE_PREVIEW_IMG_SLOT`, `intakePreviewFillImages_`), so the
     preview shows the card images where the email will; email card images are
     260px, two to a row, since 28post Batch B (340px and stacked before;
     `intakeEmailImgGrid_`, with a width attribute for Outlook).
     **28post Batch B (2026-12-29):** the progress circle is a button that lists
     the questions still blank (`intakeBlankToggle_`, INV-634).
     **Cycle 28 Batch 15 (2026-12-17):** the preview keeps a copy of its
     images, and a send whose images changed behind it is refused with
     "preview again"; an image cannot be pasted while the preview is open. The
     submissions row and the `IntakeSent` audit count the images actually
     attached, and the page names any that could not be ("1 of the 3
     insurance card images could not be attached to the email — send it
     separately"). An image still being read when the form is cleared or
     moves to another patient is dropped. The note-draft dialog ("Note drafted
     for the CRM") says "Copied to your clipboard" or "Not copied — …" by what
     the clipboard did (INV-608, INV-609).
     **25post round 12 A (2026-10-27):** a Sent PPD lists each recommendation
     with the reason it was sent with, Complex then Standard, one reason per
     line, the ★ / status under the code (`intakeSentRecsHtml_`; the stored
     justification drawn as text, as the preview draws it). A model whose
     capacity RANGE starts above zero ("301-450") is on the list because of the
     patient's weight, and its reason now says so — "Weight 320 lbs — within
     this model's 301–450 lbs range" (`intakeWeightReason_`), in the preview,
     the email and the Sent record (the call note carries codes only); a plain cap or a range from
     zero adds nothing. Older submissions keep the reasons they were sent with.
     **26post R4 (operator 2026-12-01):** the English / Español switch is the
     first thing on each form's sticky rail, not the top bar; a flip keeps the
     answers, the question at the top of the window and the focus. The Sent
     view draws every form in English, as its email went, and says when it
     was filled in Spanish (an amendment still re-opens it in that language).
     A diagnosis that Q41, Q42, Q29 or the notes name but that belongs in
     another question — MS in Q41 belongs in Q43, which is the only place the
     engine reads one — is OFFERED for that question under the answer
     (`INTAKE_DX_TERMS`, `intakeDxSuggest_`): Add picks the item's own chip,
     Not this is kept for the patient, and Preview asks before a neurological
     one goes uncounted. Nothing is moved on its own; the engine is unchanged.
     The term list is a starter for the operator to review
     ([decision](design-decisions.md#p26-r4)).

## Reference

   - **Reference** — in-app knowledge base (Phase 1). A per-department
     tree + full-text search + reader for training/policy docs, so the
     team stops fighting Drive's folder UI. Two item types: **`article`**
     (markdown source stored in the KB sheet, rendered client-side by
     `kbMd_` which escapes HTML first) and **`embed`** (a Google Doc/
     Sheet/file shown via its Drive `/preview` iframe + open-in-new-tab —
     the "Drive-linked fallback"). Managers add/edit/delete inline
     (`kbSaveItem`/`kbDeleteItem`, gated + locked + audited); reps get
     read-only browse + search (`getReferenceTree`/`getReferenceItem`/
     `searchReference`). **PHI-free by policy** (training/reference only —
     scrub patient data from screenshots). Backs a dedicated KB
     spreadsheet (`CONFIG.KB.SS_ID` / Script Property `KB_SS_ID`); reps
     read via the server and never open it. Phase 2 (shipped): a
     per-item Google-Doc→article converter (`kbConvertDriveDoc`) —
     review-before-save in the editor, for migrating embeds to fast
     native articles. Also shipped since: converter images export to
     Drive at save time (Phase 2b) + paste-a-screenshot upload in the
     editor (Phase 3), a Ctrl/⌘+K slide-over **drawer** for mid-call
     lookup (mounted on `document.body`, with content-aware
     suggestions + a usage log behind the manager "Most referenced"
     block + a manager **"Review due"** queue — items older than
     `CONFIG.KB.REVIEW_DUE_DAYS` (90), usage-sorted, with a one-click
     "Mark reviewed"; editing an item also counts as reviewing it —
     `kbGetReviewDue`/`kbMarkReviewed`, INV-126), and an optional
     **AI guidance card** (Phase A —
     `kbGetFacetGuidance`, Anthropic API, whitelisted enum facets
     only, feature-flagged OFF by default; INV-119). The Reference tab was
     redesigned with collapsible departments (state in `umsKbPanel.deptCollapsed`)
     and a landing panel (recent / most-used / review-due).
     **Insurance payor lookup (operator 2026-08-25):** a debounced
     search-as-you-type card on the Reference landing AND the Ctrl/⌘+K
     drawer home over the operator-imported **`InsurancePayors`** tab in
     the KB spreadsheet (>1000 payor/plan rows; import the acceptance CSV
     and name the tab exactly that — see the operator-state entry).
     `searchInsurancePayors` (rep-gated `'Not authorized.'`, read-only,
     name-column scan capped `INS_PAYOR_MAX_ROWS`, top-`INS_PAYOR_TOP`
     full-row fetch, `getDisplayValues` throughout — a foreign-authored
     sheet is never reinterpreted, INV-64) with header-NAME column
     discovery (`insPayorRowObj_` — /network/, /waystar/, /qualif/ (the
     source header is misspelled "Qualifaction" — the stem is deliberate),
     /reimbur/; every other non-empty header lands verbatim in a details
     disclosure). Chosen DETERMINISTIC over the operator's RAG idea —
     billing-error stakes want a visible failure mode: an unknown token
     renders verbatim + neutral, a blank Network Status reads "status not
     recorded", and a no-match renders the operator's own plan-not-listed
     → TRY guidance. `insToneCls_` maps the acceptance legend to tones
     (accepted/in-network good; TRY info; location/SI/PR/plan-specific
     warn; not-accepted/OON bad). The rep's QUERY is never persisted (the
     kbMapDistances posture).

     **States, aliases and excluded states (operator 2026-10-27, round 12 D).**
     `insPayorMatch_` reads the STATES in a query on their own — by code or full
     name, either way round, whole words only (`insStatesIn_`: a code counts in
     a payor NAME only in capitals, and in a query in any case except "in",
     "or" and "me") — and scores the rest of the query through the old
     `insPayorScore_`, as typed and as each alias the **Synonyms** list gives it
     (`KB_SEARCH_SYNONYMS`, the list KB search already reads). So "uhc tx" finds
     "UnitedHealthcare Texas" and "unitedhealthcare texas" finds "UHC TX". A plan
     naming the searched state ranks above a national one, which ranks above
     one for another state; a state alone lists the plans that name it. A plan
     whose name EXCLUDES the state ("UHC (all states other than TX)" —
     `insPayorNameStates_`) is still listed, LAST, with a "TX excluded" note
     (`excludedState`). The Synonyms editor's **Suggest payor aliases**
     (`kbSuggestPayorSynonyms`, admin, read-only) offers groups from the
     InsurancePayors names — each `INS_PAYOR_ALIAS_FAMILIES` family one of whose
     terms a name carries, and each "Long Name (ABC)" the sheet spells out —
     appended to the box for the admin to review; nothing is saved until Save.

     **The acceptance vocabulary explains itself (T2, 2026-09-21).** `INS_TERMS`
     is the ONE source for the legend, for the per-value explanations, and — by
     pin — for agreement with the tone. Each acceptance VALUE the vocabulary
     knows is a real button with a dotted underline that opens a tethered
     popover; a value nobody has defined stays inert text and SAYS there is no
     definition on file, so a button never promises an answer there isn't one
     for. A COMBINED value explains every rule in it (`Location-based ( Up To
     285) & SI/PR` → Location-based, SI/PR, and the "A & B" rule), because one
     explanation for a combined rule is a partial answer. The legend was an
     inline disclosure until then, which in the ~340px drawer meant a glossary
     longer than the answer it interrupted. `insToneCls_` was deliberately NOT
     rewritten to share code with the tooltip: it colours a compliance-adjacent
     field, and trading a real guarantee for a tidy one is a bad trade — the
     agreement between tone and explanation is held by a pin instead.
     **Every toned value in the live sheet now has an operator definition**
     (since T10, 2026-09-23 — `Hawaii only` is an item rule, `MDX Hawaii`
     names the plan); the pin's known-gap list is empty and stays as the place
     a new undefined value goes. T9 (2026-09-22) defined five of them — and
     found that bare `OON` had been amber by substring while bare
     `OUT-OF-NETWORK` was red, one fact in two colours. Both are now the red
     refusal, while the QUALIFIED `OON w/ PA` and `Out-of-Network Benefits`
     stay amber with their own explanations, which is the split the original
     tone pin had already drawn deliberately.

     **The payor × item JOIN (T3, 2026-09-21).** The payor sheet's per-code
     columns are HCPCS codes (`K0800`, `K0801`) and the pricing tab's code cell
     is the same vocabulary — the only key the two operator tables share. A
     payor column is now NAMED from the pricing tab, so `K0802 — Not Accepted`
     stops being a rule about an item the rep cannot identify. ONE tokenizer
     (`hcpcsParse_`, server-side) parses it, and it fills `tokens` **only on
     the certain path**, so no consumer can assert coverage from an uncertain
     parse — there is nothing there to assert from. The shorthand the
     operator really writes, `K0821/23/16`, refused as a whole string until T9
     (2026-09-22), when the operator confirmed its rule (each digit fragment
     replaces that many trailing digits of the code before it); it now reads
     as K0821/K0823/K0816, in exactly that confirmed shape. Every other
     shorthand — a range, a fragment beside two whole codes — still refuses
     whole rather than yielding the readable part, because keeping it would
     answer a question about several items with one, silently. Ambiguity
     refuses the same way on both sides: a code two rows carry names NEITHER
     and says how many; a code the pricing tab simply lacks is left unannotated,
     because that is a fact about the pricing tab, not a failure. The client
     never parses a code — it joins on the server's tokens, so the rule has one
     home and no mirror to drift. The join is best-effort and its ABSENCE is
     reassuring, so the payload NAMES whether it was attempted
     (`codeJoin.attempted`): bare unnamed codes look exactly like a payor sheet
     whose columns were never codes. INV-233.
     kbMapDistances posture).
     **OOP price + area eligibility (operator 2026-09-16; MERGED into ONE panel
     2026-09-18):** one more card on the SAME two surfaces, over two more
     operator-maintained tabs in the KB spreadsheet — `OopPricing` and
     `LocationAcceptance`. It shipped as TWO cards and became one, because both
     read the same tab through the same row reader and answered the same
     mid-call question at different depths: the panel takes an ITEM and an
     optional ADDRESS, and the address upgrades the answer from prices to
     prices-plus-verdicts rather than gating it.
     `searchOopPricing` reuses `insPayorScore_` rather than copying it (two
     scorers for two lookups is two things to keep in step and nobody would
     notice them diverging) and shares the payor lookup's whole posture:
     `getDisplayValues` throughout, header-NAME column discovery
     (`oopHeaderRole_` — /price/, /area|eligib/, /effective/, with `effective`
     tested BEFORE `price` so "Effective Price Date" cannot put a date in front
     of a customer as money), a bounded scan, and a no-match that says NOT to
     quote a similar item. A row with a BLANK price says "no price on file" in
     warning tone rather than rendering an empty cell that reads as free. Read
     LIVE, no cache — the payor table is ADVISORY, but a rep QUOTES an OOP price
     and takes payment on that call, so a copy that lags the sheet is a rep
     collecting a superseded price. The same number is re-verified against the
     live sheet when the Call Notes external composer SENDS it (INV-208).
     Each out-of-pocket answer also carries a `short` form for the OOP Order window and
     its email (28post Batch 5); the lookup here still shows the full `why`.
     `checkOopEligibility` takes an address or ZIP and answers TWICE per item —
     once through insurance, once paying out of pocket — because the
     `Area Eligibility` column states the INSURANCE rule, and paying OOP lifts a
     STATE limit but not a delivery RADIUS (INV-209; the rule that generalises
     it is a Key Design Decision). Warehouse distances come from
     `kbGeocodeCached_`, the coordinate cache extracted from the ` ```map `
     block's `kbMapDistances` so both share ONE cache with one set of hygiene
     rules; the customer's own address is geocoded UNCACHED, which is that
     block's privacy rule unchanged. `LocationAcceptance` also carries CITY rows
     — the POV/scooter delivery list — shown beside the verdicts and never
     changing one. `getOopPricingDiagnostics` (admin) is the visibility half of
     both: it names the tabs read, every header and the role assigned, the
     warehouse registry, any addressless or unreadable location row BY NAME, and
     how every eligibility value in the sheet parses — because an unreadable
     value renders "cannot tell", which reads like caution rather than a typo.
     **2026-09-17 (the /broad-scan's Batches 1 + 2):** both search surfaces
     score through ONE helper (`oopMatchScore_`, name OR code) on the
     header-resolved row (INV-213 — the eligibility filter and the send-time
     verifier had each kept a column-A read OOP-C removed from the lookup); a
     geocoder SERVICE failure is named as such, never as a bad address (g128);
     the manager landing's "Most used" / "Review due" blocks say which count
     reads FAILED instead of "No opens recorded" or an empty queue; and "Was
     this helpful?" thanks the rep only once the server has recorded it.
     **2026-09-18 (R — the two-panel restructure):** the Reference landing
     carried THREE stacked lookups, which pushed Bookmarks, Recents, Most used
     and Review due entirely below the fold; it now carries two side by side,
     with the insurance lookup left and the merged price/eligibility panel
     right. The merge fixed a live defect, not just a layout: `checkOopEligibility`
     had hand-picked `price` — which is `prices[0]`, the leftmost price column,
     the PICK-UP total on the operator's sheet — while the price lookup rendered
     every priced column labelled, so the delivery surface quoted the
     collect-in-person number (g126's third instance). Both endpoints now ship
     the same shape and ONE renderer draws it. An eligibility failure no longer
     costs the rep the prices: as two panels the price sat in the card above, so
     merged naively an outage would have blanked both; it degrades to the
     price-only answer under a banner that states no verdict was reached and
     passes the SERVER's reason through verbatim, because only the server can
     tell a bad address from an unreachable service (g128). Both fields gained a
     visible `<label>` — the item field had named itself with an `aria-label`
     and a placeholder that vanished the moment it was filled. The band lives in
     the landing HOST, not in the shared section renderer, which is what lets one
     section still serve the ~340px Ctrl/⌘+K drawer: the band collapses on both
     g50 triggers, while the field pair inside it sizes off its own container,
     because the drawer's width is described by neither the viewport nor
     `data-compact`.
     **2026-09-21 (T1 + T2 + T4 — the legibility round, after the operator
     walked the deployed panels).** The landing's renderer owned too much: it
     rebuilt the whole surface, and three manager-only loaders called it on
     completion, so a manager who started typing an address lost it 0.5–3s
     later (g141). The band now renders ONCE and survives as NODES — restoring
     the values would have left the caret and focus somewhere else. A payor's
     status pill got ONE look per meaning: a cell literally reading `status not
     recorded` used to get the uppercase toned pill while a BLANK cell got the
     lowercase neutral one, side by side in one list. The OOP meta line became
     chips, because it mixes a billing code, a date, a delivery rule, money and
     colour options and one `·`-joined sentence made every one equally hard to
     find.
     **T4** added a keyboard walk (↓ from a field enters the results, arrows
     move, Enter opens the row's primary control, Esc returns; off the top
     returns to the field, off the bottom stays put rather than wrapping) and a
     per-column **copy** button. The copy yields the FIGURE and deliberately
     not a quote-shaped line: the composer's picker inserts a line the SEND
     rebuilds from the live sheet and refuses if it moved (INV-208), while a
     line pasted from here would never be recorded as a quote and so never
     re-verified — it would sit in a customer's email looking exactly like one
     that was. T4 also collapsed the eligibility pair when the two verdicts
     AGREE, which AMENDS INV-209: the row collapses, the claim does not (the
     single row is labelled "Through insurance or out of pocket"), and a
     disagreement still renders as two labelled rows — so the disagreement is
     now the one that catches the eye, which is the case the pair exists for.
     **2026-09-22 (T7–T9 — the eligibility rules, after the T1–T6 deploy
     exposed an unreadable delivery table).** Area Eligibility could only name
     PLACES, so two of the operator's real rules were unsayable. **`N miles of
     any warehouse`** (T7b) is a rule about the NETWORK: it names nothing and
     resolves against `LocationAcceptance` at check time, so opening a
     warehouse extends every item written that way; the named form is the
     narrow one, for technician-built items, and its names now match as WHOLE
     WORDS (a bare substring had let a site called `Ware` match inside
     "warehouse", widening narrow rules). **`listed cities`** (T7) DELEGATES
     to the city rows — the column states the rule and the registry supplies
     its parameter, the shape radius already had — and does not lift out of
     pocket. Rules **combine** with `or`: either qualifies; an unmeasurable
     branch beside a plain no is UNKNOWN, never no; an unreadable clause takes
     the whole cell down. The failure that started it (g142): a tab with its
     headers in row 2 produced an empty registry and NO error, and the verdict
     blamed the pricing sheet, whose correct cells were then rewritten. A tab
     that yields nothing usable now says which of three reasons applies, a
     radius naming an unknown warehouse says to fix `LocationAcceptance`, and
     dropped rows render on the rep's panel. **T8** gave
     `getOopPricingDiagnostics` — which had no caller anywhere in the client —
     a home at Manage → Admin → System. **T9** applied the operator's answers:
     `K0821/23/16` reads as K0821/K0823/K0816 in exactly that confirmed shape,
     and bare `OON` (which had been amber by substring while bare
     `OUT-OF-NETWORK` was red) is the red refusal, with the QUALIFIED values
     amber and explained.
     **File ingest (operator 2026-08-25) — two paths, because they answer
     different questions.** (a) **Editor file-drop** (`kbIngestFile`, admin-gated,
     READ-ONLY w.r.t. the KB sheet, review-before-save like the converters):
     drop or pick a LOCAL file and the editor fills itself. `.md`/`.txt` become
     the body directly; `.csv` is parsed by `kbParseCsv_` and handed to the
     PRODUCTION `kbSheetGridToMarkdown_`, so it becomes the same GFM table an
     imported Sheet would (no second markdown generator to drift);
     `.docx`/`.xlsx`/`.rtf`/`.odt` are converted in Drive and run through the
     EXISTING `kbConvertDriveDoc`/`Sheet`, so the drop path and the
     paste-a-URL path produce identical articles; anything else uploads and
     comes back as an **embed** with the consequence NAMED ("only its TITLE is
     searchable"). The routing lives in the pure `kbIngestPlan_`. **The
     conversion deliberately avoids the ADVANCED Drive service** — declaring it
     in `appsscript.json` would put the whole project's authorization at the
     mercy of a domain API restriction; instead it calls the Drive REST upload
     endpoint with `ScriptApp.getOAuthToken()` (DriveApp's scope, already
     granted), and a refusal degrades to the embed path naming itself. Nothing
     new is declared and nothing new must be granted. (b) **Data-table import**
     (`getKbDataTables`/`kbImportDataTable`, Admin → Config → Reference data
     tables): a CSV that REPLACES an allowlisted KB sheet tab — the insurance
     lookup queries a TAB, not an article, so refreshing it was a manual
     File → Import → rename. **`KB_DATA_TABLES` is the security boundary**, not
     the admin gate: an endpoint that can overwrite ANY tab of the KB store is
     categorically worse than one that refreshes a known dataset, so an
     unlisted tab is refused by name and adding one is a deliberate code change
     beside the reader that consumes it. `dryRun` defaults TRUE (a bare call
     can never write) and the SAME server parse drives the preview and the
     write — no client-side CSV parser to drift. The write pins the range to
     plain-text format FIRST (a payor named "Aetna 5-2024" would otherwise
     coerce to a date and `getDisplayValues` would hand reps something the
     operator's file does not say). `kbDataTableSummary_` REPORTS duplicate
     names with their row numbers, blank-name rows, unheaded columns and a
     first column that does not look like the searched one — facts, never a
     silent merge — and a well-formed file warns about nothing (INV-186).
     Sheets' own File → Version history is the undo, which the danger confirm
     says out loud. **Cycle 23 (ADM-05):** the write no longer depends on
     it. A cell longer than Sheets' 50,000-character ceiling is refused in the
     preview and the write alike; the tab's grid is grown (rows and columns)
     before anything is cleared; and a write that still fails puts the previous
     table back and says so — Version history is named only when that restore
     fails too. Before this, a file past the tab's 1000-row grid cleared the
     live lookup table and then threw, leaving it empty.


     **Cycle 22 Batch 3 (2026-09-23):** the Ctrl/⌘+K drawer keeps what the rep
     is typing into its lookups when its tree finishes loading, since the home
     re-render patches around the lookup sections (K6, g141). Reopening the
     drawer builds them fresh and forgets the previous caller's payor and item
     verdicts, and a lookup answer arriving for a panel that has since been
     rebuilt paints nothing (K2, g147).
     **Cycle 22 Batch 5 (2026-09-23):** the OOP price and area-eligibility
     lookup reads everything the operator wrote. Each distance in an Area
     Eligibility cell applies to the warehouses after it, and any word it cannot
     read — or an "except" in an Open note — makes the item "cannot tell"
     rather than being ignored (K1, K3). The city list matches "Texas" to TX and
     "Ft. Worth" to Fort Worth, and a misspelled State is "cannot tell" (K4). A
     street address is looked up on Enter or when the rep leaves the field (a
     ZIP by itself), and an address Google only partly matched is refused with
     its guess shown (K5). Blank pricing rows no longer appear as nameless
     items (K9). The acceptance colours read whole words, so "No longer
     accepted" is red (K11). Past 100 comments, the newest show (K13). The
     Admin Reference-lookups panel shows the role of every delivery-table
     header (K12).
     **22post M1–M2 (2026-09-28): the CSR Procedures Manual lives in
     Reference.** The manual's one source is `manual/` in the repo; its build
     (`manual/export_reference.py`, run last by `make_all.sh`) writes
     `manual.json`, one article per `§` section with a stable `man-…` id (`man-5-9`,
     `man-10-b`, `man-c-5`, `man-a` for the glossary), grouped by part ("Part 05 —
     Field Operations", Appendix A/B/C). An admin uploads the file to Drive and
     runs Reference → **Manual** → Check, then Import (`kbImportManual`): every
     new section arrives as a DRAFT, a re-import updates a section in place and
     keeps its status (with a `manual-import` revision), an unchanged section is
     not written, and a section edited, deleted or hand-made in the app is
     skipped and reported rather than overwritten — the `ManualImport` ledger's two
     hashes decide. A refused file writes nothing. Sections the file no longer
     carries are listed, and removed only when the admin ticks "Remove". Publish
     (`kbPublishManual`, all or one part) publishes only the import's drafts and
     spreads their review dates across `CONFIG.KB.REVIEW_DUE_DAYS`, so the
     Review-due queue fills a little each day. The file also carries the manual's
     version, its call router and its changelog, stored in the `ManualMeta` tab.
     **The renderer** (`kbMd_`) gained what the manual needs, for every article:
     nested lists with continuation lines, a numbered list that starts where the
     source does, and blockquotes that hold paragraphs, lists and tables. A quote
     that opens with a bold label is a callout coloured by kind (Critical, Policy,
     Watch-out, Script; any other label is a note). Quotes had never rendered at all — the rule looked for `>`
     after the escape had turned it into `&gt;` (g160). The editor no longer
     drops an item's SortOrder, and departments sort naturally ("Part 2" before
     "Part 10").
     **The Manual reader (M2):** opening a manual section shows its whole part
     as one page, scrolled to the section (`getManualPart`). The tree groups
     "Procedures manual" apart from "Other reference", with parts collapsed.
     Cross-references (`kb:` links) jump within the page or to another part, and
     hovering or focusing one previews the target section. Manual sections are
     read-only in the app — Edit, Delete and Revert refuse a `man-` id on the
     server — and each carries "Suggest an edit", which flags the section for
     review with the agent's note (its own `suggest` kind since cycle 25 E3, shown
     apart from "out of date"; admins export every section's feedback to a Sheet
     for the repo-side editors, and an import that changes a section's text
     counts as its review). A section changed in the last 12 months carries
     an Updated badge from the changelog. Typing a section number (`5.9`, `§5-9`,
     `10.B`, `card 5`, `part 5`) into either search box jumps to it, but only to a
     section the caller can see. The Ctrl/⌘+K drawer adds "What did the caller
     say?", the manual's call router (phrases in groups, each naming the sections
     to open), and a drawer result offers "Read in context", which opens the
     whole part in the Reference tab.
     **The router's groups read as groups (operator 2026-10-27).** Each group
     is a bordered card under a heading with its phrase count, its phrases are
     separated by hairlines, and the section an answer opens with is drawn as
     a chip (`kbRouterAnswerHtml_`) — a flat run of grey lines had read as one
     list. The export's `md_plain` now keeps a link's words, so an answer that
     names a button with a hover preview reads "check Fax History", not
     "[Fax History](peek:fig-…)".
     **22post M3 (2026-09-29): diagrams, images, part order.** The appendices
     now list after Part 10 (the tree, the dialog and the publish order). The
     manual's diagrams draw inside their sections from a generated partial
     (`web-app/kb/script_manual_diagrams.html`, written by the export), in the
     app's colours in light and dark and in its fonts; their section numbers
     are cross-references, a wide one scrolls inside its own box, and every
     diagram offers **Full size** — the same drawing at its natural width in an
     overlay, where a link opens back in the tab or drawer the diagram came
     from. A diagram name the partial does not know stays the quiet pending
     figure. The manual's images (icons, figures, equipment photos) ride
     `manual.json`; the import stores them in the `ManualImages` tab of the KB
     spreadsheet (M4-FU3 — this domain disables Apps Script's Drive, so neither
     the file nor the images go through Drive: the admin chooses `manual.json`
     from their computer), and the reader asks `getManualImages` for a page's
     images in one or two calls. A chip shows while one loads, and says "not imported yet" or
     "could not load" when it cannot draw. Since round 12 D4 (operator
     2026-10-27, "I sometimes think I don't have an image uploaded but it is
     just taking time to load") the chip says so in its own text
     (`kbImgChipState_`, shared with article images): **Loading image…** over a
     shimmer the size of the image (a figure, a thumbnail, or a small square for
     an icon), **Image not imported yet** (an admin is pointed at Reference →
     Handbook → Import), or **Couldn't load this image** with a **Retry** that
     asks again (a failure is never cached). An article image reads **Image not
     stored** for its missing case. The image's name rides `data-alt`, so the
     image that replaces the chip keeps it as its alt. A re-import rewrites the tab only
     when an image changed or was dropped. The Manual dialog reports the images
     too — what would be stored on a check; what was stored and removed on an
     import, and a failed write with "press Import again".
     **22post M4 (2026-09-29): the manual in use.** *Recently changed:* the
     manual's changelog entries from the last `KB_MANUAL_RECENT_DAYS`, for
     published sections only, list on the Reference landing ("Manual — recently
     changed") and in the What's new panel ("Procedures manual — recently
     changed"). Retraining changes are marked, and each row opens its section at
     the changed heading. Both come from ONE `getWhatsNew` payload with one
     renderer, so they cannot disagree, and a manual change alone is enough to show
     the What's new star and light its NEW accent. A failed read says so on the
     landing rather than showing an empty list. *HCPCS codes:* a code in a manual
     section (E0601, K0006…) is a link. Clicking it opens the Ctrl/⌘+K drawer's
     lookups with the code in the OOP **Item** box, and focus waits in the empty
     payor box: the payor lookup searches by plan name, and once the caller's plan
     is typed the item row shows that payor's rule for the code. A payor already
     typed is kept. Codes inside code, headings or links, and in hand-written
     articles, are left alone. *Keyboard previews:* tabbing onto a
     cross-reference shows the same preview as hovering, and Escape closes only
     the preview — not the drawer or modal beneath. *Print:* every manual section
     has **Print**, and a Quick Reference Card has **Print card**. Either prints
     just that section through the app's one print block, without its buttons,
     feedback bar or comments.
     **22post M5a (2026-09-30): the reader.** *Focused previews:* a
     cross-reference's preview shows the PART of its target the link is about —
     the "Ramps" row of 0.7's table previews 4.11 FAQ's "Do you sell ramps?" row
     (with the table's header), not the cup holders the FAQ opens with — with the
     matched words marked. The link's own row, list item, paragraph or callout
     (minus the link's text) is matched against the target's blocks; only a clear
     winner is shown, and anything less previews the section's opening exactly as
     before. A click, and the card's **Open**, land on that block (scrolled to and
     flashed) in the tab or the drawer. *Codes in more places:* HCPCS codes are
     lookups in manual search results (the tab and the drawer), in the preview
     card, and in a manual section opened as training. *Back to the section:* the
     drawer keeps a short trail — leaving a section by a code, a cross-reference, a
     search or the router offers "Back to 0.11 …" above whatever replaced it,
     which reopens it where the rep was reading; closing the drawer forgets the
     trail. In the tab, a cross-reference into ANOTHER part leaves a "Back to 0.7"
     chip on the new part page that returns to the row the rep left from. The
     export prints how many links focus and warns about the unanchored ones that
     cannot (`node scripts/manual-xref-report.mjs --list` names them) — the
     report runs the app's own scorer. **Follow-ons (2026-09-30):** a link whose
     text names one row of its target — Appendix B's contacts, "[Qualified
     Leads](kb:man-b-1)" — previews and lands on that row; the tab's "Back to"
     chip is a band that stays at the top of the reader as it scrolls; and the
     report now WARNS only about links an anchor could fix (the target has
     numbered sub-sections), each with a suggested sub-section to check — a
     link into a section with none shows its opening by design.
     **22post M5b (2026-09-30): search.** A query word still matches as a
     substring ("pap" finds "cpap"); when the word itself is absent its STEM
     matches at the start of a word, so "delivered" finds "delivery" and
     "denied" finds "denial", while "rental" never finds "current". The
     glossary's abbreviations ride `manual.json` into `ManualMeta` and are
     matched as PHRASES: "ABN" also finds "Advance Beneficiary Notice" (never a
     bare "notice"), and the phrase typed finds "ABN" as a whole word; a
     two-letter term ("ME") counts only typed in capitals. The call router
     joins search: a query that is mostly a caller's phrase ("where is my
     equipment") returns "The caller said …" at the top, with the phone mark,
     landing on the router's target. Results mark what the server matched on
     (a stem, a phrase), in the tab and the drawer. Search reads a CACHED
     section index instead of the whole KB tab — every change made in the app
     is seen at once, a by-hand edit to the sheet within five minutes.

     **Word-start marks (operator 2026-10-27, round 11).** A result marks a
     search word where a WORD STARTS — "in" no longer lights up inside
     "billing", nor "or" inside "order". The search still matches inside words,
     so a result whose only match for a word is mid-word ("pap" in "CPAP")
     marks it there; the choice is made per result (a section, a note card).
     One highlighter (`kbHighlightTerms_`) serves the Reference tab, the drawer,
     the cross-reference preview and the Call Notes searches, whose substring
     hits (a TRX fragment) keep their mark the same way.

     **The eligibility answer, tidied (operator 2026-10-27, round 12 B).** Above
     the results: the address, the NEAREST warehouse on its own line (every
     distance folded under "All warehouse distances"), and — when the delivery
     table has rows it cannot use — one line for a rep ("N rows … a 'No' may be
     wrong — tell a manager"); an admin gets "fix them in LocationAcceptance"
     and the rows by name (`isAdmin` on the payload). Where Google gives no city
     (every Queens and Brooklyn address) the borough, else the neighborhood,
     stands in and is named as one (`cityFrom`); a stand-in missing from the
     city list is "Cannot tell", never "No", since the list may name the city
     proper. On each item the verdict's label and word sit on one line and the
     reason on its own below; a union's No or Cannot tell gives one short line
     per rule ("Distance: No — …", "City list: Cannot tell — …", the server's
     `parts`, `oopRuleLabel_`). The item's facts are a two-column list (Code,
     Effective, then the sheet's own columns) instead of chips, and the Area
     line steps aside wherever a verdict answers it — the price lookup keeps it.
     A distance reads "1,380.6 mi from Dallas (>100 mi)" / "12 mi from Dallas
     (within 100 mi)" (`oopMilesFmt_`); only a near-the-limit yes repeats that
     the drive is longer than the straight line.

     **The eligibility map (operator 2026-10-27, round 12 C).** Under the
     nearest-warehouse line: **Show map** and **Driving route from <nearest>**.
     The route opens Google Maps directions from that warehouse's address to the
     address Google read — the real drive, where every figure above is a straight
     line. Show map draws nothing until pressed; `oopEligibilityMap` then has
     Apps Script's built-in Maps service (no API key, no billing) draw a static
     picture: the address (A), the nearest warehouse and any other within 300
     miles (W), and the 100-mile ring round the nearest (`oopMapPlan_`,
     `oopRingPoints_`); a farther warehouse is counted under the map, not drawn,
     since it would zoom the picture out to nothing. One read per address per
     page (a failure is not kept), never cached on the server, and an error
     never quotes the address or the service's own message.

     **"except <state>" is an insurance exclusion (operator 2026-10-27, round 12
     D5).** "Scooters may be available out of pocket in Hawaii, just not through
     insurance." An Area Eligibility cell ending in "except Hawaii" (also
     "(except Hawaii and Alaska)", "excluding", "other than", a code in
     capitals) is read by `oopExceptStatesClause_` and the rest parsed on its
     own: `{kind: 'except', states, rule}`. Through insurance the rule
     underneath answers first and the excluded state is a NO ("Not through
     insurance in HI"); out of pocket `oopEligibilityForPayment_` lifts it like
     a state list. Every word after the keyword must be a state, or the value
     stays unknown (K3), and the clause never rescues an unreadable rest.

     **The drive decides a distance rule (operator 2026-10-28, round 12 E2 b).**
     For warehouses already within the largest limit in a straight line
     (nearest first, at most `OOP_DRIVE_MAX_LOOKUPS`), the check asks Apps
     Script's built-in route lookup for the drive with alternatives on
     (`oopDrivingRoute_`), and `oopRoutePick_` keeps the SHORTEST route Google
     offered — the operator's rule: eligible when any offered route is within
     the limit, even if the fastest is not. The card reads "94 mi drive from
     Dallas (within 100 mi; the fastest route is 106 mi)"; no road route is a
     no; a straight line over the limit is still a certain no with no lookup.
     Every lookup counts against the deployer's daily "Map Direction query"
     quota, so the app keeps its own 24-hour count (`ROUTE_LOOKUPS_24H`, hourly
     buckets) and stops at `ROUTE_LOOKUP_CAP` (8,000, under Google's documented
     10,000 for Workspace); past it, with an unreadable count, or on any failure
     the check falls back to the straight line and SAYS so — a line above the
     verdicts and "Driving distance unavailable — straight line shown" on
     each. The page keeps its drives per address and sends them back with the
     next check of the same address (a hint is believed only when it is not
     shorter than the straight line); the map draws the drive it was given and
     never looks one up. No address is stored. Admin → System shows "Route
     lookups: N of 8,000 in the last 24 hours" (`routeLookupStatus_`).

     **Cycle 24 manual update (2026-10-06 → 10-07, the operator's edit list —
     `.cycle/manual-update-plan.md`).** The manual source is edited and RENUMBERED
     once. **Chapters, not parts:**
     - Departments are labelled "Chapter NN — Name", and the file and part keys are
       the chapter numbers (p4 = Sales, which took Power's insurance-eligibility
       section as 4.4; Power and the chapters after it moved up one; Billing is
       Chapter 10, "Billing & Denials", and 10.B became 10.A).
     - `manual/data/renumber-2026-10.json` is the new → old crosswalk. The HTML
       manual's search finds a section by its old number ("formerly 9.4"); the app
       does not.
     - The app reads both words: `kbDeptRank_` (server and client) and
       `kbManualChapterKey_` accept "Chapter NN —" and legacy "Part NN —", and
       `kbManualNumberTarget_` accepts "chapter 5" as well as "part 5".
     - The renumbered manual re-imports FRESH: no app history migration (operator
       decision). The import matches by id, so a reused id carries its row's status
       and history to the section that now has that number; new ids arrive as
       drafts; old ids go only with "Remove sections no longer in the manual"
       ticked.

     **Colours and icons:** each chapter has a colour (light and dark) and an icon,
     from ONE file, `manual/data/chapter_style.json`. It feeds the HTML, the Word
     files, the diagrams, and the reader's `KB_MANUAL_CHAPTER_ICONS` and
     `--man-pN` tokens (both generated from it).

     **Tables:** every table stays a table. A first header of "Step" draws numbered
     steps; a ✓ or ✗ header tints its column (Do's & Don'ts). Both draw alike in
     the HTML, Word and `kbMd_`.

     **Roles:** a role link lands on that person's row in the B.1 directory, which
     is A–Z by role with full names in four columns (Role, Holder, Backup, How to
     reach). Queue and team rows are folded into their manager.

     **The Word department guides** are filtered copies driven by
     `manual/data/extracts.json`, and diagrams and chapter badges are rasterised
     for Word.

     **Moved out:** the Billing knowledge check left the manual for the Training
     module (`manual/training/`, not built).

     **Manual fixes (2026-10-08 → 10-09, a reviewer's change list —
     `.cycle/manual-fixes-2026-10-08-plan.md`).** Content corrections ride the
     usual export and import. The one app-side change is the regenerated diagram
     partial (the rental timeline's Purchase row and servicing visit, the Power ATP
     box), which reaches Reference by deploy. The visual matrix's Reference
     fixtures are now REAL sections, router rows, changelog and images copied from
     a built `manual.json` by `test/visual/manual-fixtures.mjs` (0.11 alone stays a
     hand-written feature fixture under the real headings), so the shots show the
     manual as it is; the DOM harness's manual fixtures use the October chapter
     names.

     **Manual reader design (2026-10-09, eight phases — the Claude Design
     handoff; plan and decisions in `.cycle/manual-reader-design-plan.md`).** The
     reader now reads like the HTML manual:
     - **Bar:** one sticky bar names the chapter and the section in view (a
       scroll-spy), with Bookmark, Print and ‹ › for that section; Print and
       Bookmark left the section headings.
     - **Chapters:** each opens with a masthead (badge, name, section count,
       version, "In this chapter") — the same while it loads — and ends with
       previous / next chapter cards. Section headings carry their number as a
       chip under a hairline (no stripe, here or in the HTML manual); tables,
       callouts and numbered steps take the chapter colour, in search results and
       the drawer too.
     - **Notes and terms:** footnote markers and glossary terms open the same
       popover as a cross-reference.
     - **Trail and resume:** the tab shows the last few sections opened on purpose
       ("Read …" chips, replacing the "Back to" chip — the drawer keeps its Back);
       opening a chapter without a target returns to where the rep left off in it
       ("Back where you left off — 5.6.2", with Start of chapter).
     - **Manual home:** the landing opens with the manual's version, three router
       openers, "Go to a section" and a tile per chapter; in the pop-out and on a
       phone the lookups come first.
     - **Narrow screens:** in the pop-out and below 1024px (the shell's phone
       layout, which caps the view at 600px — the fold was 720px until cycle 26,
       leaving a 272px reader up to 1023px) the side is one row —
       search and **Contents** (every chapter and article in a dialog) — and the
       tree shows only while searching. A chapter's masthead index and its
       Previous / Next cards answer to the READER's width (container queries):
       one column when it is narrow.
     - **Quick cards:** a chapter's Quick Reference Card closes its masthead (open
       unless closed for that chapter), Print card prints it as a card with its
       diagram on the next sheet, and Appendix C offers Print all cards. Cards 4,
       5 and 8 carry their chapter's diagram from the manual source.
     - **Colour:** no white text on a theme fill anywhere in the app (the accent's
       is the card colour, amber's `--on-warn`), and a dark-mode printout is ink on
       white with the light chapter, status and accent colours (the accent since
       2026-10-12; printed cross-references in the deeper accent).
     - **Feedback in the bar (2026-10-12):** Helpful / Not helpful / Suggest an
       edit ride the reader bar for the section in view instead of closing every
       section; votes stay per section, a vote sent this session shows pressed,
       and a narrow bar puts its buttons on a second row.
     - **2026-10-19 (25post round 3):** a step table's word steps are labels
       per row (`kb-step-name`; numbered rows keep their circles); a table that
       FITS drops its scroll box and its header row sticks under the reader band
       (`kbManualStickyHeads_`, measured, `--kb-man-band`), while a wider one
       still scrolls sideways; a ` ```gallery ` fence (`kbGalleryHtml_`, from the
       source's `{{gallery:…}}`) steps through a tutorial slideshow and prints
       every slide (print rule 7); the Service chapter's icon is one wrench. The
       HTML handbook (`make_html.py`) draws the same three. A `lookup:insurance`
       (or `lookup:price`) link opens that lookup in the drawer
       (`kbLookupOpen_`, sharing `kbDrawerLookupsHome_` with a code link) — the
       handbook's `{{lookup:insurance}}` (4.4, 5.11), where print links the
       Payor/HCPCS Order Acceptance Sheet itself.
     - **2026-10-22:** a handbook figure or a hand-written article's image
       (`kbimg:`) drawn smaller than its own pixels — a CRM screenshot wider than
       the column — gets a zoom-in cursor and opens at full size on a click or
       Enter (`kbImgZoomable_` measures it on load against its drawn width, or the
       720px cap before layout; `kbImageOpen_` shows it in `kb-image-overlay`, set
       by property, closed through `closeOverlay`). An image shown at its own size
       carries no zoom cursor (article images had one unconditionally, with no
       handler). The HTML handbook does the same for `figure.shot img` (`.lb`,
       never printed).
     - **2026-10-23 (25post round 5):** the full-size viewer keeps the figure's
       caption (`kbImgCaption_`: a slide's own, or the italic line the export
       writes under a figure), and a slideshow's slide — every slide opens now,
       whatever its size — opens AS the slideshow: its name, "n / N", Previous /
       Next and ← / → wrapping (`kbImageSlide_`), the page's slideshow moved to
       the same slide and focus back on it at Close. A button the handbook names
       shows its locator screenshot beside the text on hover, focus or a tap: the
       source's `{{peek:figure|text}}` exports as a `peek:fig-…` link that `kbMd_`
       draws as a focusable `.kb-peek` span; `kbPeekShow_` fills ONE fixed
       popover (`#kb-peek-pop`, above the drawer and any overlay) with a manual-
       image chip the Batch M3 hydrator fills — asked for only when first shown,
       drawn at once from the cache after — and Escape takes down only the
       popover, a scroll or a tap elsewhere hides it. The import counts a `peek:`
       key as a citation (`kbManualImagesValidate_`). The HTML handbook does the
       same (`#ppop`, each named image carried once in `PEEK` with its size);
       Word and print keep the words.
     - **2026-10-28:** a slideshow slide can carry DETAILS — the field-by-field
       instructions under a short caption. In the source they are a figure's
       `notes` in `figures.json` (a `- ` line is a bullet; `**bold**`, `*italic*`);
       the export writes them as two-space-indented lines under the slide's line
       in the ` ```gallery ` fence, and `kbGalleryHtml_` draws them below the
       image, shut, under a "Show details" button (`kbGalNotesHtml_`,
       `kbGalleryNotes_` — hidden by class, `aria-expanded` kept in step). Below
       rather than beside, because a CRM screenshot needs the column's whole
       width. Print rule 7 opens every slide's details and drops the button; the
       HTML handbook does the same (`.notesbtn`), and Word prints them under each
       image. An older reader ignores the indented lines. First used by 6.9.3's
       pick-up ticket slideshow, whose Claim Prep slide is now Step 1.
     - **2026-10-28 (handbook app HB1.1a/b):** the renderer (`kbMd_` and its
       blocks, images, viewer, peek) and the reader screen (masthead, quick
       cards, reader bar, chapter nav, spy, trail, resume, cross-reference
       previews) live in `web-app/shared/script_manual_render.html`, included
       before `kb/script_kb.html`, so the stand-alone handbook app can include the
       same file. Reference is the reader's host: it installs the `MANUAL_HOST`
       hooks at load; the reader's own state is `MANUAL_STATE`. No visible change.
     - **2026-10-29 → 10-30 (handbook app HB1.4–HB4.1), what changed in Team
       Tools:** every Import refreshes the handbook app's copy of the search
       synonyms and auto-tag rules (`KbSearchConfig`, HB1.4); the Import also
       stores the handbook's published official quizzes in `ManualQuizzes`
       (HB3.1 — drafts are held back at export, HB3.5) and its form PDFs in
       `ManualFiles` (HB4.1), each said on its own dialog line ("Quizzes:",
       "Forms:"); the quiz engine moved into `80_training.js`'s shared helpers
       with Team Tools' own quizzes unchanged (HB3.1). The shared reader (HB2.4):
       the bar's previous/next buttons are named for the section they open, a
       slideshow announces each slide, an overflowing table is a named Tab stop,
       and links and the modal primary take the darker green in light mode.

     **Cycle 23 Batch 2 (2026-10-01) — the eligibility lookup reads less
     generously.** "TX or OK" is Texas and Oklahoma (no longer Oregon); a state
     beside "listed cities" needs its "or"; an Open note must only elaborate;
     "Dallas North" is one warehouse; a city row with no State reads "cannot
     tell"; an address outside the US is refused. Each change moves an
     unreadable cell to "cannot tell", which the Admin → System → Reference
     lookups panel lists by item. A price line is verified WHOLE at send. In
     the article editor, Save waits for a pasted screenshot to finish uploading,
     and reverting to an earlier revision no longer counts as reviewing the
     article.

     **Cycle 23 Batch 3 (2026-10-01) — a disabled Drive is named, not blamed on
     a folder or a file.** With the domain's Drive service off, the embed check
     on Admin → System says the embeds "could not be checked" instead of
     listing every one as deleted; the KB Images folder is replaced only when
     Drive says it is gone; and a converted article saved while the folder
     cannot be reached keeps its image references as pending chips, so a later
     save can still export them (they used to become a permanent
     "see the original Doc" placeholder). The image export and
     paste-a-screenshot errors carry the one disabled-Drive message.

<a id="training-employee-docs"></a>
     **Batch 6 (2026-09-18):** the drawer is `role="dialog"` named by its own
     heading and hands focus back to whatever opened it — open it with
     Ctrl/⌘+K from inside a note field and Escape returns you there. It is
     deliberately NOT `aria-modal`: it does not trap focus, and the shell's
     trap exempts it (F-43).

     **Cycle 23 Batch 4b (2026-10-01):** a search the server FAILED reads "Reference
     search failed: … — this is not ‘no matches’; try again", in the tab and in the
     drawer, never "No matches" with the request-an-article button. The query is not
     part of the message (g146, g53).

     **Cycle 23 Batch 9 (2026-10-02):** the article editor asks "Discard
     changes?" before Escape, the backdrop or × throws typed work away; a
     converted Doc or an ingested file counts as work, and Save closes without
     asking (UI-ESC, g166). A file dropped into the editor is dropped if the
     admin has opened another item before it is read or converted (KB2-9, g147).
     A new comment being typed survives an edit or delete of another comment, and
     a posted one leaves the box (KBUI-5, g141). A manual import interrupted
     between a section's write and its ledger row is reported as "written by an
     earlier import that did not finish" on Check and recorded on Import, instead
     of being skipped as foreign for ever (KB2-8).

     **Cycle 23 Batch 10 (2026-10-02):** a failed eligibility lookup still shows
     its message — which may quote the closest place the geocoder found — but the
     shared error log gets a fixed line instead (KBUI-2, g146). The AI guidance
     card's tag vocabulary is the admin's Auto-tag rules list, never the reps' own
     tags, and its audit row counts facets rather than naming them (KB-2, g167).

     **Cycle 23 Batch 12 (2026-10-05):** article images work again on this
     domain (Drive is disabled for Apps Script). A pasted screenshot is fitted in
     the browser to 1600 px wide and 1.5 MB, stored in the `KbImages` tab of the
     KB spreadsheet and inserted as `![Screenshot](kbimg:…)`; a converted Doc's
     images are stored there at Save. An image that cannot be stored yet (the Doc
     will not open, it is over 1.5 MB) stays "appears after Save" with a named
     warning, and the next Save retries it. Images load in batches; "not stored"
     and "could not load" read differently. Old Drive-hosted images still render
     (DRV-3).

     **Cycle 24 seams (2026-10-05):** the Search synonyms and Revision history
     × return focus to the button that opened them (F4); a KbImages tab whose
     header row was edited reads "could not load", not "not stored" (F20); and
     the search index's cache key covers every function that shapes it, so a
     deploy that changes an anchor is never served from an old cache (F18).

     **Cycle 25 E6 (2026-10-15) — the search signal.** A search typed into
     Reference or the drawer is counted by the admin-vocabulary terms it
     contains (HCPCS codes, the handbook glossary, auto-tag rules, handbook
     headings) and nothing else: `searchReference(q, { signal: true })` →
     `kbSignalTermsOf_` → the `KbSearchSignal` tab, with no rep and no query.
     Admins see "What people search for" at the bottom of the landing (90 days,
     team-wide, terms that found nothing first, a term once searched twice) and
     a "People searched for terms like …" line under each content request, from
     the request's topic. The Issue-field strip and the AI guidance never count.

## Training & Employee Docs

   - **Training & Employee Docs** — phased module
     (`docs/training-employee-docs-spec.md`). **T1 (shipped):**
     manager-assigned training built ON the Reference/KB content layer —
     a KB article/embed is assigned to employees (or `'*'` = everyone)
     with an optional due date; reps get a **My Training** checklist
     (status chips, reader modal reusing `kbMd_`/the Drive preview,
     "Mark complete"); managers get a **Team Training** completion
     matrix + assign/revoke. Tracking lives in two auto-provisioned
     tabs in the KB spreadsheet (`TrainingAssignments` append-+-revoke,
     `TrainingCompletions` append-only); re-assigning an item RESETS
     its completion (latest `assignedAt` wins — the re-certification
     mechanism). **T2 (shipped):** interactive quizzes — manager-authored
     in a Team Training editor (`Quizzes` tab, answer keys in
     `QuestionsJson` are SERVER-ONLY), assignable like KB items
     (`itemType='quiz'`), graded server-side (`submitQuizAttempt` →
     append-only `QuizAttempts`; a pass auto-writes the completion,
     `via='quiz'`). Per §9.4: correct answers are NEVER revealed (only
     per-question right/wrong); retries are capped since cycle 23 TRN-1; attempt counts
     surface on the checklist + matrix. In the quiz editor, adding or
     removing an OPTION re-renders only that question's block
     (`trainQedQuestionHtml_` / `trainQedRerenderQuestion_` — an `outerHTML`
     swap of the whole unit the renderer emits, the drRepaintKpi_ rule, with
     focus landing in the new option; operator testing note 7, 2026-09-10 —
     the whole modal used to re-render on every click), while adding or
     removing a QUESTION keeps the full render by design (it renumbers every
     block). **T3 (shipped):** per-employee
     signable docs (reviews, PIPs, policy acks) in a DEDICATED
     `HR_DOCS_SS_ID` spreadsheet (never co-located with KB/ADP/PHI; NO
     fallback store): **My Docs** (rep — read, acknowledge+sign on a
     canvas pad) and **Issue Docs** (manager — issue with markdown
     frozen-at-issue + contentHash, optional Doc→markdown convert via
     `kbConvertDriveDoc`, dashboard, verify, void). Manager visibility
     is PER-TEAM and FAIL-CLOSED via roster column M `ManagerEmail`
     (owner + issuer + listed manager only; blank narrows, never
     widens). Signatures are append-only + tamper-evident
     (`DocSignatures`, hash excludes the timestamp — the audit row is
     the witness); the store is EXCLUDED from every retention purge.
     See INV-120/INV-121/INV-122. **T3 v2 (shipped):** reusable
     **templates** (an `EmpDocTemplates` tab — pick "Annual Performance
     Review" to prefill body + fields), **employee-completable fields**
     (text/textarea/date in addition to the signature — validated +
     stored as responses, attested in the signature hash), a
     **draft→Release** split (a draft is invisible until the manager
     Releases it), a per-employee grouped manager dashboard, and an
     **employee-side overdue reminder** (the digest now nudges both
     sides). Back-compat via trailing columns + conditional-append
     hashing. See INV-135. **T4 (partial — shipped):** an
     **overdue digest** (`sendTrainingOverdueDigest`, daily manager-tz
     7am trigger — org-wide overdue training + team-scoped overdue
     unsigned docs, heartbeat-stamped) and a **quiz-analytics** panel
     (`getQuizAnalytics`, manager-gated aggregate — pass rate / avg
     score / attempts, no answer keys) in Team Training. The remaining
     T4 item (Drive snapshot-to-PDF signing for signable embeds) stays
     on-demand. See INV-123. The rep My Training checklist was redesigned
     with completion rings; Team Training's matrix is now a reps×items CSS-grid
     status matrix. **Coaching (redesigned — design handoff PR 4, 2026-09-02):**
     ONE merged **Coaching** tab (`enterCoachingView`) for everyone, on the shared
     `.app-bar` (`Training › Coaching`). Reps see **My Coaching**: KPI strip
     (received this quarter / waiting on you / recognition), an action callout
     naming the OLDEST open item with a Jump button, a **Recognition** feed for
     praise (no acknowledgement), and month-grouped coaching cards each with an
     OPTIONAL reply box beside Acknowledge (`acknowledgeCoaching(coachId,
     response)` — the reply is written only on the open→acked transition and
     mailed to the manager as "replied: yes/no", never its text). Managers get a
     **Mine ⇄ Team** strip (real `role="tab"` buttons on `.toolbar-tabs`;
     `coachSwitchMode_`, persisted to `umsCoachingMode`) where Team is a
     **signal board** ("Who needs a 1-on-1" — per-rep 30-day severity mix bar,
     total, last, overdue, and a tier from the pure `coachRepSignal_`: priority
     (any critical, or score ≥6) / watch (≥3) / **no signal** (nothing in 21
     days — INFO-toned, an absence is not a verdict) / steady / clear), a
     filter strip with live counts (All / Needs ack / Overdue / Praise /
     Voided — voided items are EXCLUDED from All, operator decision 9; the
     choice persists to `umsCoachingFilter`), a search box + employee select
     over the cached payload, and the feed (recognition block, then cards with
     Nudge / Revisit / Void). Logging happens in a side **DRAWER**
     (`ensureOverlay` + the shared `.modal.drawer`): Coaching ⇄ Praise kind,
     three severity CHIPS (`COACH_SEV_LABELS` — `major` DISPLAYS as
     **Moderate**, the stored enum is unchanged; a client↔server mirror), an
     optional revisit date, patient/TRX, narrative + coaching point. **Server
     (INV-134 amended):** five TRAILING `Coaching` columns (`RepResponse`,
     `FollowUpAt`, `NudgedAt`, `NoteDate`, `QaFileId`; header self-heals);
     ages/overdue/median count **business days** through the shared
     `businessMinutesBetween_` core (`coachAgeDays_` — an UNKNOWN age is never
     overdue; operator decision 7); praise is excluded from open counts AND the
     ack-rate denominator (decision 8); `setCoachingFollowUp` + `nudgeCoaching`
     (once per manager-tz day per item; both manager + team-scoped + locked +
     content-free audit); **only a CRITICAL item emails the rep immediately**
     (cc the manager, no narrative/TRX/note id in the mail; a critical VOID
     sends a retraction), while minor/moderate/praise ride the Friday
     **`sendCoachingRecapDigest`** (trigger #19, heartbeat `coachingRecap`,
     never consults the manager brief flag — decision 1). The **"Coach on
     this"** button on the Team Notes Per-Rep card (styled `.cn-mgr-coach-btn`, info-toned
     beside its destructive Delete sibling since operator note 9, 2026-09-10 — it
     had shipped emitted with NO stylesheet rule; pin A9 DERIVES every
     `cn-mgr-*-btn` the card emits and requires a rule, and the Per-Rep view is
     on camera as `cn-teamnotes-rep-light-wide`) carries the NOTE DATE into
     `window.COACH_PREFILL`, so the card's note chip drills back (manager → the
     Per-Rep drill; rep → their own History at that date) and a QA chip parks
     `window.QA_OPEN_HINT` for the QA queue (the C8 pattern). Voided items stay
     hidden from reps (decision 9) and agents do NOT see their own QA reviews
     (decision 13). See INV-134.


     **Cycle 22 Batch 3 (2026-09-23):** Issue Docs builds its "Create a
     document" form once per visit and refreshes the list around it (D6).
     Releasing, voiding or deleting a template no longer wipes a half-written
     document, the employee and template pickers keep their selection through
     the refresh, and only a successful issue or draft save resets the form.
     A coaching reply being typed survives filter changes, search and the
     reload after acknowledging another item (D7).

     **Cycle 22 Batch 4 (2026-09-23):** coaching ages are measured from the
     stamp's true instant (CONFIG.TIMEZONE, not UTC), so an item turns overdue
     on time (D1, g149). A team with nothing acknowledged reads "nothing
     acknowledged yet" rather than "median 0 business days" (D2).

     **Cycle 22 Batch 7/8 + follow-ups (2026-09-25):** every training
     surface uses one "today" (the manager-tz work anchor, T11). Team Training
     names a source it could not read instead of reading it as empty, and the
     quiz editor keeps a quiz's Reference link while the article list is
     unavailable (D8). Verify is offered for every issued document (D4), and
     every read of a document checks its content hash: an altered document says
     so to whoever opens it (the follow-ups). Revoking, releasing and voiding
     update the rep's Needs-you list, and so do assigning, issuing and creating a
     coaching item (T10, g67).

     **Cycle 22 S10 (operator 2026-09-25):** a failed quiz attempt shows the
     score and the rep's answers, but not which questions were wrong ("Which
     questions you missed is shown once you pass"). A passing attempt shows
     the per-question marks as before, and the correct option is never shown
     (spec §9.4). The QuizAttempts row records the marks on every attempt, for
     managers.

     **Cycle 23 Batch 4a (2026-10-01):** with `HR_DOCS_SS_ID` set but
     unreadable, the training-overdue digest still sends its training
     section, says "Could not be checked today: unsigned documents /
     un-acknowledged coaching", and stamps the failure; a failed manager
     digest or employee nudge is stamped too. The weekly coaching recap counts
     a failed send as failed (it counted every send as delivered) and stamps
     an unreachable store.

     **Cycle 23 Batch 7a (2026-10-02):** a document's title, body and void
     reason, and a coaching item's patient/TRX and free text, are written as
     plain text, so a title that reads as a date or number keeps its text —
     and its content hash, so it signs and verifies (HR-1, g144). A doc issued
     before the fix with such a title still verifies as tampered: void it and
     reissue it.

     **Cycle 23 Batch 9 (2026-10-02):** the quiz editor, a fillable document and
     the coaching composer ask "Discard changes?" before Escape, the backdrop or
     Cancel discards typed work, a structural quiz edit or a drawn signature; a
     coaching prefill alone is not work (UI-ESC, g166). The coaching drawer cannot
     close while a save is in flight, so a second HR record cannot be filed
     (INTUI-1). The signature pad is white with a fixed dark ink in both themes, so
     a dark-mode signature prints dark (TRUI-2, g58).

     **Cycle 23 Batch 10 (2026-10-02):** a quiz imported from a Google Form whose
     correct answer was past the first six options warns that the answer was cut
     off, instead of "had no correct answer marked" (TRN-2).

     **Cycle 23 Batch 11 (2026-10-05):** a failed quiz attempt marks each
     question correct or incorrect — never naming the right option — and says
     how many attempts are left. After 3 failed attempts in a row the rep waits
     24 hours: the quiz opens on "You can try again after …" instead of the form,
     and a submit in the wait is refused unrecorded. Team Training lists the reps
     who are waiting, with a Reset that lets one retry now (the `QuizResets` tab;
     attempts and scores are kept) (TRN-1).
     **Cycle 28 F59 (2026-12-17):** each quiz carries a version (a short hash
     of its questions, options, answer key and pass mark). A sitting whose quiz
     was edited meanwhile is refused with "This quiz was changed while you were
     taking it, so your answers were not graded or counted — open it again to
     see the current questions."; nothing is recorded, the retry limit is not
     touched, and the page reopens the current questions. The handbook app's
     quizzes do the same (INV-605).

<a id="qa"></a>
## QA

   - **QA** — call-recording review (Phase 1, operator 2026-08-27).
     GATED to managers + `QA_MEMBERS` reps (`canSeeQa_`, the
     `canSeeSpanishInbox_` pattern — a THIRD gate tier returning
     `'QA access required.'`); **agents did not see their reviews in v1**
     (operator decision) — Phase 3 revisited that gate: agents now get a
     read-only **My Reviews** tab (see below) while every reviewer
     surface stays behind `canSeeQa_`. Ingestion (operator decision): the operator DROPS
     recordings into ONE Drive folder (`QA_RECORDINGS_FOLDER_ID`) and a
     manual **Sync from Drive** button indexes new audio files
     (idempotent by FileId, audio-mime-only, bounded per run with
     truncation reported) into a DEDICATED `QA_SS_ID` spreadsheet — NO
     fallback store, the `HR_DOCS_SS_ID` posture, because recordings and
     review comments plausibly reference agents AND patients. One tab
     (`qaQueue` → `enterQaQueueView`, partial `web-app/qa/script_qa.html`):
     a queue (status new/in_review/done/skipped + filter chips + Mine;
     claim/release/manager-assign per the Spanish-claim rules) and an
     in-tab detail — playback via `qaGetAudioChunk` (base64 chunks →
     client Blob URL, seq-guarded per INV-156; **the Drive boundary is
     the `kbGetImageData` rule: folder parentage is checked BEFORE any
     bytes leave**, and an over-cap file (>40MB) names the Drive link as
     the fallback), speed chips, space/←/→ shortcuts
     (contenteditable-safe), and **timestamped comments** (a `QaComments`
     tab — soft-delete author-or-manager, refuse-over-cap, NUMBER ms
     cells) rendered as click-to-seek markers on a timeline. Shared
     AuditLog rows are id/count-only — a recording FILE NAME can carry a
     patient/agent name, so names stay in the QA store (INV-32).
     **Phase 2 (shipped, same day):** a **waveform** over the player
     (low-rate 8 kHz mono `OfflineAudioContext` decode → pure `qaPeaks_`
     → canvas bars with played-portion tint + click-to-seek — strictly
     DECORATION: every failure, incl. the 25 MB decode gate, leaves the
     flat timeline; the decoded PCM is freed once the peaks exist);
     **structured scorecards** (a `QaScorecards` tab — append-only,
     latest per (recording, reviewer) wins via `qaLatestScorecards_`;
     criteria = the `QA_SCORECARD_CRITERIA` CONFIG seed overridable by
     the same-named Script Property, sanitize-on-read; an unknown
     ratings key REJECTS by name, never whitelist-drops — a review
     record must not silently lose ratings); an **Agent field** on the
     detail (trailing `Agent` column — free text with a roster-name
     datalist, so an ex-agent's recording stays attributable; the agent
     NAME never enters the shared AuditLog); and a second tab
     **`qaStats`** (per-agent table via `mtRenderTable_` — recordings /
     reviewed / scorecards / avg + per-criterion columns from the pure
     `qaStatsAggregate_`: the `(unassigned)` bucket stays visible, a
     missing average reads as an em dash, never 0). **Phase 3 (shipped,
     same day):** the v1 agents-don't-see gate REVISITED — sharing is an
     explicit per-recording **release** (`qaSetRecordingShared`, the
     EmpDocs draft→release precedent: refused until the recording is
     attributed to its agent; a trailing `SharedMs` column, 0 =
     unshared) feeding a read-only **My Reviews** tab
     (`qaMyReviews` → `getMyQaReviews`, EMPLOYEE-gated; doubly scoped:
     SharedMs set AND Agent = the caller's roster name; latest scorecards
     + ACTIVE comments). Phase 3 shipped the tab UNGATED — the tab that
     made the QA tool visible to every rep — but **operator 2026-08-28:
     the tool is HIDDEN from non-admin/non-QA reps FOR NOW** (all three
     tabs carry `managerOnly + also:'canSeeQa'`; re-opening agent
     visibility is dropping those two flags from the one `qaMyReviews`
     registry line — the server reads stay employee-gated +
     share-scoped either way). **The same day's follow-on round added
     the audio path Phase 3 deferred:** `getMyQaReviewAudioChunk`
     (employee-gated, the SAME double scope resolved from the store
     BEFORE any Drive access, generic not-found on every scope refusal)
     plays a SHARED recording per-card in My Reviews; the Drive byte
     boundary is the SHARED `qaAudioChunkFor_` (reviewer
     `qaGetAudioChunk` = gate + shape + delegate), so the two playback
     paths cannot drift. Plus an Admin → Config **QA scorecard
     criteria** editor (`saveQaScorecardCriteria`, joining the INV-136 admin tier —
     `QA_SCORECARD_CRITERIA` was property-only) with the
     rename-orphans-ratings warning;
     **coverage-fair sampling** ("Sample 3 for me" — `qaSampleRecordings`
     assigns un-reviewed, un-assigned recordings to the CALLER only, the
     pure `qaSamplePick_` favoring agents with the fewest done reviews);
     and a **calibration table** on the Stats tab (`qaCalibration_` —
     recordings scored by 2+ reviewers, per-reviewer means + spread +
     widest per-criterion gap, FACTS ONLY per the Coverage rule). **The
     2026-08-28 #2/#3 rounds:** My Reviews' Play now renders the
     WAVEFORM + click-to-seek through the ONE shared `qaDrawWaveOn_`
     painter (decoration — its own try/catch after the audio mounts);
     review RECORDS gained an optional retention tier
     (`purgeOldQaReviews`, trigger #18, `QA_REVIEW_RETENTION_DAYS`
     default 0 = disabled — QaComments + QaScorecards only, the
     recordings index + Drive files never touched); and Storage Health
     carries the QA store row with the LIVE retention window in its
     retention field. See INV-196.
     **Design handoff PR 5 (2026-09-02) — the QA surface is COVERAGE-FIRST.**
     The Recordings tab opens with an audit-period control (`.toolbar-tabs`
     over the SERVER-shipped `periodOptions` — this month / this quarter /
     the previous quarter; the pick persists per browser as `umsQaPeriod` and
     the server's echoed `period` is the truth), a summary strip DERIVED from
     the coverage table (coverage Σmin(sampled,target)/Σtarget, a CALL-weighted
     team average with a delta vs the previous period, a Below-3.5 list, days
     left), a per-employee coverage table (`getQaQueue.coverage[]` from the
     pure `qaCoverageRows_` — one row per roster name, case-insensitive
     attribution, `avg` null-never-0; ONE tier rule `qaCoverageTier_` feeds
     both the row tint and the status pill: covered / short / short·low /
     not started / exempt), "Sample the gaps for me (N)" (N = Σ(target −
     sampled) over non-exempt reps → `qaSampleRecordings(n, period)`, whose
     `qaSamplePick_` is TARGET-aware and period-scoped), manager-only
     Grant/Revoke exemption on eligible rows (`qaSetExemption` — MANAGER-
     gated, a `QaExemptions` ledger; eligibility = two COVERED periods at
     4.5+ with no criterion under 4), and the recordings as a sortable
     `mtRenderTable_` (Recording · Agent (warn-toned Unattributed) · Length
     (`DurationSec`, written back ONCE by the client on loadedmetadata via
     `qaSetRecordingDuration`) · Dropped · Status (+ the SKIP REASON — Skip
     now asks why, `qaSetRecordingStatus(id,'skipped',reason)`; free text,
     QA-store only) · Reviewer · actions). The detail is TWO PANES from
     1000px (call left: agent block + roster-match line + player, sticky;
     review right: scorecard with 1/3/5 anchors + running average, comments,
     the coaching hand-off) with the status actions (Skip… / Start review /
     Mark done / Reopen) in the header. **Comments PAUSE-AND-PIN (Q1):** the
     first keystroke pauses playback and pins the moment; the pin is an
     editable `m:ss` field (`qaParseClock_` — a typo is refused, never posted
     at 0:00); the post uses the PIN, and the reviewer chooses Post & resume /
     Post & stay paused / Discard. The old composer read `audio.currentTime`
     at SUBMIT, so a comment landed wherever the player had drifted to while
     the reviewer typed. **Q3:** every 1–5 figure is toned by the ONE
     `qaScoreTone_` (≤2 destructive, 3 neutral, ≥4 accent) and ONE transport
     renderer (`qaRenderTransportFor_`, listener-bound to the audio element it
     controls) serves the detail AND My Reviews, whose page now leads with a
     read-only info callout and a prominent per-card average. **Q7:** a
     manager's "Coach on this call" parks `COACH_PREFILL {empId, qaFileId,
     what}` (the comments as the narrative) and enters `develop/coaching`;
     it needs the call attributed to a ROSTER agent (`agentEmpId`, joined
     server-side). Operator decision 13 holds: agents still do not see the
     tool (QA-14 stays gated). See the INV-196 amendment.
     **QA Log + typed rubric + the recording-less fallback (operator
     2026-09-04).** A FOURTH tab, **Log** (`qaLog` → `enterQaLogView`, the
     same `managerOnly + also:'canSeeQa'` gate), is the QA agent's "Notes"
     equivalent for daily progress tracking — and it is a READ over the SAME
     `QaScorecards` store, never a second table: **one entry per recording
     audited = the latest scorecard per (recording, reviewer)** (operator
     decision 1). `getQaLog({reviewer, from, to})` (canSeeQa_, bare `{error}`
     read gate) folds via the pure `qaLogEntries_` (day window inclusive in the
     manager tz, an audit whose recording is no longer indexed still LISTS with
     blank recording fields — INV-187, `avg` null-never-0, per-(recording,
     reviewer) active comment counts as decoration), payload-capped with the
     pre-slice `total` (INV-169), span capped 92 days, default the trailing 30.
     **Managers see every reviewer's log** (decision 2 — a reviewer picker over
     `reviewers[]`, `'*'` = all); a NON-manager is scoped to self whatever they
     ask for. Client: the shared `mtDateRange_` (7d / 30d / QTR), a refetch-free
     search, a summary strip DERIVED from the loaded entries, day groups, cards
     with the typed rating chips, and opening an entry parks `QA_OPEN_HINT` and
     enters the queue (the C8 pattern) — the scorecard is still written on the
     detail, the ONE write path. **Rubric criteria have TYPES** (decision 3 —
     defined later in Manage → Admin → Config → QA scorecard criteria): `scale`
     (1–5, the default), `check` (a Yes/No pair) and `choice` (a dropdown with
     2–12 options). The canonical shape carries `type` only when not scale and
     `options` only for choice, so the CONFIG seed, every stored blob and the
     save-the-seed-deletes-the-property rule are byte-identical. **The storage
     rule is load-bearing:** a non-scale answer is stored as a NON-NUMERIC
     string (`'yes'`/`'no'`, the option's own spelling — the editor REFUSES a
     bare-number option by name), so `qaCardStats_`, `qaStatsAggregate_`,
     `qaCalibration_`, the coverage join and every verbatim mock.js copy stay
     type-blind and UNCHANGED; `qaRatingNormalize_` (pure) refuses by name
     rather than coercing. **The recording-less fallback** ("audits don't
     happen without a recording attached, for posterity, but it should at least
     be a fallback"): `qaCreateManualRecording(agent, label)` appends a
     synthetic `manual-<uuid>` QaRecordings row (mime `manual`, in_review,
     assigned to the caller) so coverage/stats/log treat it uniformly, the Drive
     boundary refuses it BY CONSTRUCTION (folder parentage fails — no special
     case), the client skips the player and pills it "no recording", and its
     audit row (`QaManualRecording`) is id-only. The Log's "Log an audit" dialog
     offers the caller's open assignments first and the manual entry LAST.

     **Cycle 22 Batch 7/8 (2026-09-25):** the Drive sync walks the folder
     outside the project lock and resumes a capped walk where it stopped
     (`QA_SYNC_CONTINUATION`, D3); playback reads just the chunk's byte range
     from Drive (D5). Changing or clearing a shared recording's agent unshares
     it — the old agent's review is never shown to the new one (S5) — and a
     comment posted just before switching recordings no longer touches the
     newly opened one (D9).

     **Cycle 22 Batch 9 + S6 (2026-09-25):** the player's Space and arrow
     shortcuts yield to an open dialog and to a focused control
     (`qaPlayerOwnsKey_`), so Space on a focused button presses that button
     (U5). A reviewer cannot score, change the status of, share or
     re-attribute a recording of their OWN call; an admin can
     (`qaSelfReviewRefusal_`, S6). The check is on the server; the detail
     still offers the controls.

     **Cycle 23 Batch 3 (2026-10-01):** with the domain's Drive service
     disabled, Sync and playback return the one disabled-Drive message
     (`DRIVE_DISABLED_MSG`, plus `driveDisabled: true`) instead of "check
     `QA_RECORDINGS_FOLDER_ID`" and "Recording not found." A genuinely missing
     file still gets the generic refusal. The recordings folder is probed on
     Admin → System (`QA_FOLDER_PROP`, read by `qaFolderId_` too) — QA-1.

     **Cycle 23 Batch 4a + follow-ons (2026-10-01):** the review-record purge
     rides the shared row deleter (`purgeSheetRowsOlderThan_` with `qaPurgeMs_`),
     so a full grid of expired rows no longer throws on its last delete, deletes
     contiguous runs in one call each, and a failed run is stamped as
     `QaReviewPurge` — QA-3, 4a-FU2.

     **Cycle 23 Batch 8 (2026-10-02) — QA logic.** An exemption is granted for
     the NEXT period ("Exempt for Nov 2026"), and a quarter's exemption holds in
     its months (QA2-1). "Sample the gaps" draws only the period's own calls
     (QA2-2), and neither sampling nor assignment hands a reviewer their own
     call (QA-4); a reviewer cannot read or comment on the reviews of their own
     call before release either, though an admin can (QA-2). "Coach on this
     call" uses the agent id stored at attribution, and a name two roster rows
     share hands off to nobody (QA2-3). A recording older than the newest 2,000
     is still found and still on its agent's My Reviews (QA-5). The "vs
     previous period" average is card-weighted like the current one (QA2-4);
     "maria garcia" and "Maria Garcia" are one Stats row (QA2-5); and a rating
     click keeps keyboard focus on the button (QAUI-1).

     **Cycle 24 seams (2026-10-05):** revoking an exemption clears the period
     that granted it — a quarter's exemption seen in a month view is revoked as
     the quarter, and the button says so ("Revoke exemption (Q4 2026)"); a
     revoke of a period with no exemption is refused by name instead of
     answering "revoked" and changing nothing (F1).

     **26post QA-R1 (2026-11-30) — recordings without Drive.** A manager can
     drop a ZIP, or the audio files themselves, on the Recordings tab (or press
     "Choose files…"). Each recording is added to the queue as New, with its
     agent and the call's date filled in from the file name where the name
     says them. A list under the drop area shows what became of each file:
     added, already in the queue, skipped (not audio, empty, or over the cap),
     or failed with the reason. The page must stay open until the list is
     finished; "Stop" ends the run after the piece in hand, and dropping the
     same files again carries on where it stopped. Reviewers open, play, score
     and comment on these recordings exactly as on Drive ones, and a shared
     review plays for its agent. The audio is kept in the deploying account's
     mailbox under the label "QA-Recordings".

     **26post QA-R2 (2026-12-01) — the second part.** *Who took these calls?*
     When the extension in a file name has belonged to two people, the
     recording is added with no agent and a panel above the queue lists such
     recordings in groups; each group has a select of the people the roster
     tab lists for the extension (anyone else on the roster under "Someone
     else") and a Set agent button that sets the whole group. Where the call
     report shows only one of them taking calls on the call's day, that
     person is already chosen and the row says why. The same people appear as
     buttons on an unattributed recording's detail. *Take next* gives a
     reviewer one recording at a time: the one they already hold, else the
     oldest call they may review. *Names:* a dropped-in recording is shown as
     its call's date and time, the agent and extension, the other party's
     number and the length; the file's own name is on hover and under the
     detail's title. *Audio:* a nightly job removes a recording's audio 30
     days after its review is marked done, or 90 days after it was added when
     no review was finished; the review, scores and comments stay, the row
     says "audio removed", and the detail says when.
     **26post R6 (2026-12-03) — Delete.** A manager deletes a recording from
     its detail: it leaves the queue, Take next and the sample, and nothing
     can be set on it again; a dropped-in recording's audio is removed from
     the mailbox at once (the nightly clean-up takes any piece left); a Drive
     file is left in its folder and is not synced back. Its review is kept
     everywhere a review is read.
     **Cycle 28 Batch 15 (2026-12-17).** *Who took these calls?* also counts
     the CDR Report's Outbound Calls tab, so a rep who only placed calls that
     day can be suggested; while that tab cannot be read only inbound calls
     count, and the panel says so. A group nobody is suggested for says why:
     the report holds nothing for that day yet (it is read in each morning),
     more than one of them took calls then, none did, the call is too long
     ago to check, or the file name gives no call time. The same file dropped
     in two windows at once becomes one recording, the second reading
     "already in the queue". An upload run ends on a toast about that run —
     "No recordings added" when it added none. The detail's timeline is
     hidden until the audio gives a length, and sorting by Recording follows
     the names shown (INV-606, INV-607).
     **28post X3 (2026-12-28) — when the audio goes.** A dropped-in recording's
     detail says the last day its audio is kept and what that is counted from
     (its review marked done, or the day it was added); Mark done and Reopen
     move the day, and the line follows. In its last week the queue's row has a
     pill, "audio until Sun, Dec 20", or "audio goes tonight". My Reviews tells
     the agent until when they can play it (INV-629).
     **28post X4 (2026-12-28) — putting removed audio back.** On a dropped-in
     recording whose audio was removed, a manager has "Put the audio back…":
     they choose the same file, or the ZIP it came in, and the review stays as
     it is. Dropping such a file in the queue again offers the same, on its row
     or for all of them at once. The audio is kept 30 days from that day, and a
     recording the clean-up had skipped as not reviewed in time is New again
     (INV-630).
     **28post X5 (2026-12-28) — replacing damaged audio.** When a stored piece
     cannot be read, the player's message says so and a manager has the same
     button under it. The old pieces stay until the whole file is stored
     again; then the recording changes over to the new ones, with its review
     as it was (INV-631).
     **28post follow-ons Batch 2 (2026-12-30) — older recordings.** The Log
     knows the recording behind every entry it ships and offers the caller's
     older unfinished ones; Stats says which recordings it counts once there
     are more than the newest 2,000; a deleted recording's audio is refused by
     the server too; audio stored without its mailbox label is said so on the
     upload list (INV-637).
