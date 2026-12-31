# Operator log

Dated deploy-round entries, moved out of CLAUDE.md by Batch D1 (2026-09-14).
Each says what a round changed for the operator — usually "adds NO operator
state", which is the point: the absence is the record. VERBATIM, in the order
they stood in CLAUDE.md.

**`/sync-docs` appends future rounds HERE, newest-first, directly below this
line** — the `.cycle/HISTORY.md` pattern. CLAUDE.md's Operator State Checklist
keeps the standing state (the storage map, the property inventory and the
per-property entries); this file keeps the history of how it got there.


## 2026-12-31 — 28post follow-ons Batch 4 (documents and lookups)

Adds NO operator state. Both apps change: push Team Tools and the handbook app, with a New version of each. **What people will notice:**
- Insurance lookup: typing Medicare or Medicaid is never searched as the other, and "medicade" is searched as Medicaid.
- Admin → Config → Reference data tables: a payor upload's preview lists which columns are items and which are information, and warns of an item column whose header has no readable code. The next upload of each table is the time to look at that list.
- An OOP Order entered by hand says in the email that the delivery area was not checked.
- Coaching: a praise card shows its call note, screenshot and QA review, not only its recording.
- Employee Docs: Verify and the certificate of an older document whose text names an image by its web address now say the image is not covered, where they said it was verified. A template with such an image is refused when it is saved. In the issue form, Preview says the document cannot be issued with it.
- The PDF viewer, printed copies and the card reader try jsDelivr, then unpkg. If the network team keeps a list of allowed sites, add unpkg.com.

## 2026-12-31 — FO-28-99 (a lost recordings list no longer costs the audio)

Adds NO operator state to set: a trailing `ListedAs` column on `QaUploadParts` and `CoachingAudioParts`, made by the app and filled in on the first nights after the deploy.

- The nightly recording clean-ups keep the audio of a recording whose row has gone from its tab, and the health dot says so with what to do. Before, renaming or replacing the `QaRecordings` tab would have removed every stored recording.

## 2026-12-31 — 28post Batch D (a call recording on a coaching item)

Adds a tab, a mailbox label and one optional Script Property, all made or defaulted by the app: `CoachingAudioParts` in the HR store, `Coaching-Recordings` in the deploying account's mailbox, and `COACH_AUDIO_KEEP_DAYS` (90; 0 keeps every recording). See [the entry](operator-state.md#operator-coaching-recordings-28post). Only Team Tools needs a push and a New version. No trigger to reinstall. **What people will notice:**
- Log coaching has Call recording (optional): add or drop one file, play it, remove it. Log sends it before the item is logged; a large one takes a minute or more, and the page must stay open.
- A Recording button on the card, for the rep and the managers who can see the item, praise included.
- A line on the card with the last day the recording is kept, or that it goes 90 days after it is acknowledged.
- Admin → System lists "Coaching recording clean-up" from the first night.

## 2026-12-30 — 28post follow-ons Batch 3 (screens that did not say what happened)

Adds NO operator state. Only Team Tools needs a push and a New version. **What people will notice:**
- Log coaching → Handbook sections: a search offers each section whole, first, with its parts under it. Type 10, Chapter 10 or Appendix C to link a whole chapter; the card opens the chapter's list of sections.
- Intake: changing the images while a card is being read says the reading was stopped. Leaving the form and coming back no longer stops it.
- Team Stats (a rep's view) says when transfers could not be read. My Stats and Team Stats say when a range is too large to keep, so it will be slow each time.
- Team Punches flags nobody for no activity on a weekend or a company holiday, and says when a day has no activity log.
- Admin → Config: when another admin changed the same card, it shows both after Save, with no reload. Deleting a letterhead shows a loader.
- Admin → System: a job that finished in part reads "Ran in part", not "Failed". The call-data read-ahead is listed as a problem after four unfinished runs in a row: that means more Stats ranges are in use than an hour's run can read. If it stays, tell your developer.

## 2026-12-30 — 28post follow-ons Batch 2 (QA, Dept Requests and Spanish)

Adds NO operator state. Only Team Tools needs a push and a New version. **What people will notice:**
- In QA → Log, a review of an old recording has its name, agent and link, and "Log an audit" also offers your older unfinished ones.
- QA → Stats says which recordings its figures count and since when, only once the list is longer than 2,000. "Scan capped" is gone from both tabs.
- A recording asked for from the Log or a Coaching card no longer opens by itself on a later visit when it failed to load the first time.
- If the mailbox stores a dropped-in recording but will not label it, the upload list says so. The recording plays; tell whoever looks after the mailbox.

## 2026-12-30 — a Dashboard note for every badge; the test accounts are hidden

The test accounts ("Test India User", "Test PH User", "Test US Manager") are no longer on any screen, in any count or in any email, whether or not they are offboarded (operator 2026-12-30). On production their three rows, ids starting `TEST_`, may also be deleted from the Employees tab.

Adds NO operator state. Only Team Tools needs a push and a New version. **What people will notice:** the note at the top of the Dashboard now also tells a rep about Most answered and Positive review, and it stays until they dismiss it (31 days at most) instead of one workday. **The first time each rep opens the Dashboard after the deploy, it names every badge given to them in the last 31 days**, except a 100% day they had already dismissed. Dismissing is kept in the browser: on another computer the note shows once more. No email is sent.

## 2026-12-30 — the push commands use your installed clasp

Adds NO operator state. `npm run push:prod`, `push:dev` and `handbook:push` now run the `clasp` installed on the machine, and the pinned one only when there is none, so `CLASP=clasp` in front is no longer needed. Each prints which it ran (`→ clasp: …`). `CLASP=…` still overrides. Nothing to deploy: pull the branch on the machine you push from.

## 2026-12-30 — 28post follow-ons Batch 1 (payroll and missed emails)

Adds NO operator state to set. Auto-managed: `AUTOMATION_DIGEST_LAST_RUNS` gains `told:` keys. Only Team Tools needs a push and a New version. **What people will notice:**
- An automated payroll export that could not be built (the timesheet archive would not open) is emailed as FAILED and stays a failed job on Admin → System until it is exported. It used to say "Nothing to send".
- When only the attachment fails, the managers get the link to the finished Sheet, and are no longer asked every day afterwards to export that period again.
- After a morning when the urgent-notes email, the daily brief or the past-SLA email failed, the next one also covers the missed days, up to 14.
- A Dept Request sent again closes 30 days after it was last sent. Re-sends made BEFORE this version are not on record: the first night after the deploy still closes those by their first send.
- An old adjustment reason that Sheets had turned into a date reads as "12/5/2026" or "8:05" instead of a long computer date.

## 2026-12-29 — 28post Batch C (the insurance-card reader)

Adds NO operator state, and downloads nothing new. Only Team Tools needs a push and a New version. **What people will notice:**
- A photo with several cards gives one suggestion per card, each with its picture beside it. Cards photographed sideways, upside down or printed on end are read; those take several seconds.
- The plan's own name is in the line ("UHC Dual Complete TX-S014 (HMO-POS D-SNP)"), in a new Plan box.
- Each card has Primary insurance, Secondary insurance, Medicare ID (only when it has one) and Don't use.
- PMD and PAP have a new optional line under the secondary insurance, "Medicare ID# (MBI), if the patient also has one". It is in the email only when filled in, so tell whoever receives those emails to expect it.
- When a photo is too blurry, dark, shiny or small to read in full, the page says what to do about it.

Every value still has to be checked against the card. **Please test with real cards (S290): the measurements were made on drawn ones.**

## 2026-12-29 — 28post Batch B (Reference and Intake, small fixes)

Adds NO operator state. Only Team Tools needs a push and a New version. **What people will notice:** delete buttons say "Deleting…"; "Go to a section" takes words as well as numbers; the Intake progress circle opens a list of what is still blank; the insurance-card image box sits right after the Insurance section instead of at the bottom; the card images in the intake email are smaller, two to a row.

## 2026-12-29 — 28post Batch A (Dept Requests nobody answered)

Adds one OPTIONAL setting, `DR_AUTO_CLOSE_DAYS` (Admin → Config → Closing unanswered Dept Requests; 30 when unset). No trigger to install. Only Team Tools needs a push and a New version. **What people will notice:**
- **The first night after the deploy closes every open request older than 30 days**, up to 3,000 a night, urgent ones and replies waiting to be checked excepted. To look at the count first, a manager opens Dept Requests → Close old requests and presses "Check how many"; to stop it, save 0 in Config before 2 am.
- Those requests read "Closed, no confirmation". They are not counted as resolved, no email goes out about them, and each can be reopened. The department's old resolve link still works.
- The past-SLA email lists only what became late since the last one, and urgent requests; the rest are one line of counts. On a morning with nothing new it is not sent.

## 2026-12-29 — FO-28-90 (the tour's version 3)

Adds NO operator state. Only Team Tools needs a push and a New version. **What people will notice:** the first time each person opens Team Tools after the deploy, a short "What's new" tour starts by itself, once — five stops for a rep, up to nine for a manager. They can skip it. Someone who has never taken the tour gets the full one. Test the features first if you want to: nothing about the tour changes until this is deployed.

## 2026-12-29 — FO-28-86 (the permanent purge and escalated notes)

Adds NO operator state, and changes nothing while the call-note purge is off, as it is by default. Only Team Tools needs a push and a New version. If the purge is ever turned on:
- A note still escalated is kept past the window until the rep or their manager resolves it, and is deleted the next night.
- The purge's audit row says how many it kept (`keptEscalated`). Nothing else chases them: they are on both people's logs.

## 2026-12-28 — FO-28-88 and FO-28-89 (QA's pills)

Adds NO operator state. Only Team Tools needs a push and a New version. In QA, the "audio removed", "deleted" and "Skipped" pills no longer cover part of the text above or below them.

## 2026-12-28 — 28post X5 (replacing damaged audio)

Adds NO operator state to set, and no column beyond X4's. Only Team Tools needs a push and a New version. **What the operator will notice**, for recordings dropped into the app:
- When a recording's audio cannot be read from the mailbox, a manager has "Put the audio back…" under the message. Choose the same file, or the ZIP it came in. The recording no longer has to be deleted first.
- The review, comments and share stay. The audio is kept at least 30 days from that day.
- The next nightly clean-up may count the old pieces as an abandoned upload. That is expected.

## 2026-12-28 — 28post X4 (putting removed audio back)

Adds NO operator state to set. **One column appears on its own:** `AudioRestoredMs`, at the end of `QaRecordings`, the first time a QA write opens the tab. Only Team Tools needs a push and a New version. **What the operator will notice**, for recordings dropped into the app:
- A recording marked "audio removed" has a "Put the audio back…" button, for managers. Choose the same file, or the ZIP it came in.
- Dropping such a file in the queue again says "already in the queue, but its audio was removed", with a button to put it back. There is one for all of them when there are several.
- The scorecard, comments and share stay. The audio is kept 30 days from that day.
- A recording that had been skipped as "not reviewed in time" is New again.

## 2026-12-28 — 28post X3 (when a recording's audio goes)

Adds NO operator state. Only Team Tools needs a push and a New version; the triggers need no reinstall. **What the operator will notice**, for recordings dropped into the app (not Drive ones):
- An open review says the last day its audio is kept, and what that is counted from. Marking it done or reopening it moves the day.
- In the queue, a recording in its last week has a pill: "audio until Sun, Dec 20", or "audio goes tonight".
- The agent sees until when they can play it on My Reviews.
- What is removed, and when, did not change.


## 2026-12-28 — FO-28-80, FO-28-82, FO-28-83, FO-28-85 (four small follow-ons)

FO-28-83 is in the screenshot checks only and reaches no deployed copy. Adds NO operator state. Only Team Tools needs a push and a New version (it deploys with the 28post batches; the handbook app's copies did not change). **What the operator will notice:**
- Log coaching opens with Minor shown as chosen. It always was; no button looked it.
- If call-note archiving is on, a note still escalated is not archived until it is resolved.
- A large recording dropped into QA is checked in a way that cannot run out of room. Nothing looks different.


## 2026-12-28 — 28post Batches 9 and 10 (team badges and their history)

Adds NO Script Property, trigger or toggle. One tab, `TeamBadges`, appears by itself in the Time Clock spreadsheet. The job runs inside the hourly trigger that is already installed. Only Team Tools needs a push and a New version (it deploys with Batches 1–8; the handbook app's copy of one shared reader changed too, with no change a reader would see, so its push can wait). **What the operator will notice:**
- An employee document's PDF between about 3 and 4 MB opens, and a copy over about 3 MB can be emailed. Both could stop with "Maximum call stack size exceeded" (FO-28-84).
- The first hourly run after the deploy gives the badges already earned: 100% days of the last 31 days, and the winners of the last two finished months. The record starts there.
- The Dashboard has a Team badges card, also for people with a saved layout, at its end; Customize dashboard hides it. Past winners are folded under it.
- Reps find Your badges on Stats → Me, and a note on the Dashboard after a 100% day. Nobody is emailed.
- Managers find a Badges table on Stats → Team, under the per-rep table, and a mark beside each 100% day when one day is picked. A new 100% day can show its mark up to an hour before the table counts it.
- Log coaching → Praise has a tick box for the Positive review badge. Voiding the praise takes the badge back.
- Two people on the roster with one name earn no badge from call data.
- **To check once after the deploy:** S283.


## 2026-12-24 — 28post Batch 8 (handbook sections on a coaching item)

Adds NO Script Property, tab, trigger or toggle. One column, `HandbookJson`, appears by itself at the end of the `Coaching` tab in the Employee Docs spreadsheet. Only Team Tools needs a push and a New version (it deploys with Batches 1–7; the handbook app's copies did not change). **What the operator will notice:**
- Log coaching has "Handbook sections (optional)" under the coaching point: search by words, or type a section number such as 10.19 or 10.19.3. Up to five on one item. Praise does not have it.
- The card shows them under "In the handbook", to the manager and to the rep. Pressing one opens that section over the page.
- Coaching logged before this shows nothing new.
- If a section is not in the published handbook, or the handbook cannot be read, the save stops and says so. Removing the section lets it save.
- The weekly recap email does not mention them.
- **To check once after the deploy:** S282.

## 2026-12-23 — 28post Batch 7 (OOP item pictures, larger and in the email)

Adds NO operator state — no Script Property, tab, column, trigger or toggle. Only Team Tools needs a push and a New version (it deploys with Batches 1–6, which reached `main` in pull request 319). **What the operator will notice:**
- In the OOP Order window, the pictures in the search results and on the chosen items are about twice as large.
- The department's email shows each item's picture under its name, and so does the preview.
- Only items whose picture has been read show one. After adding or changing pictures in the pricing sheet, press Admin → System → Reference lookups → Read item pictures from the sheet.
- If a picture cannot be added, the email still goes and a message names the item.
- If a picture is replaced while a rep has the preview open, the send asks for a new preview.
- **To check once after the deploy (S281):** send one to a Gmail inbox, and to Outlook if anyone uses it. The picture should be in the body of the email, not a loose attachment.

## 2026-12-23 — 28post Batch 6 (several items on one OOP order; escalated notes counted)

Adds NO operator state — no Script Property, tab, column, trigger or toggle. Only Team Tools needs a push and a New version (it deploys with Batches 1–5). **What the operator will notice:**
- An OOP Order holds up to ten items, each with its own delivery method, quantity, delivery-area answer and subtotal. One tax and one total for the order.
- If one item cannot be sent (its price changed, or it left the sheet), nothing is sent and the message names that item.
- The department's email numbers the items. An order of one item reads as before.
- A red count on Call Notes shows how many escalated notes are waiting, and a manager's Needs you starts its Team half with them (FO-28-79).
- The price line in customer emails no longer says "price effective" (FO-28-78). The date is still in the audit log.
- The overdue-request emails say "Open Call Notes → Dept Requests" and the Spanish waiting email says "Open Dashboard → Spanish Inbox"; both named a tool that is gone (FO-28-81).
- A window left open from before the deploy that reopens a new order shows no item until it is reloaded.
- The three delivery-method hover texts of Batch 5 are confirmed as drafted.

## 2026-12-23 — 28post Batch 4 (Escalate to manager; urgent in more lists)

Adds NO Script Property, trigger or toggle. One tab, `NoteEscalations`, appears by itself in the Time Clock spreadsheet with the first escalation. Only Team Tools needs a push and a New version (it deploys with Batches 1–3 and 5); the handbook app's copied icon file gained one icon it does not draw, so its push can wait. **Before the deploy:** check that column M of the Employees sheet names each rep's manager, because it decides who sees an escalation. Manage → Admin → Config → Team Members shows "manager: not set" or "manager: unknown" beside each rep it is missing for. **What the operator will notice:**
- A fifth flag on the note form, "Escalate to manager", with hover text. A saved note is escalated from its card's menu.
- An escalated note is in a purple box at the top of the rep's log and their own manager's until either marks it resolved.
- The manager gets one email per note in 24 hours, without the note's text. Managers can turn it off under Settings → Email notifications.
- A rep with no manager in column M is warned that only they can see the note.
- The audit list marks urgent requests, and its copy and CSV have an Urgent column after Type.
- The overdue-request reminder and the daily brief list urgent requests first. The reminder now stops, and Admin → System says so, if the urgent marks cannot be read.

## 2026-12-23 — 28post Batch 5 (the OOP email tool's smaller fixes)

Adds NO operator state — no Script Property, tab, column or trigger. Only Team Tools needs a push and a New version (it deploys with Batches 1–3). The tutorial link opens a handbook section, so the handbook must be imported and published for it to work. **What the operator will notice:**
- The delivery-area answer is one bold line with one or two short lines under it. The email says the same.
- The email's Resolution shows what the rep wrote, then the order's details one to a row. Before, the details replaced the rep's words.
- An (i) beside each delivery method says what it means. The operator confirmed the three texts on 2026-12-23.
- Preview outlines every missing field at once and goes to the first. A blank Patient & TRX is marked when the rep chooses "Go back".
- "Payment Processing Tutorial (handbook 10.19.3)" opens beside the order. It is not in the email.
- "Price effective" is gone from the window and the department email. The external email's price line lost it in Batch 6 (FO-28-78).
- The "customer was told" tick box sits beside its words.

## 2026-12-23 — 28post Batches 2 and 3 (Dept Request comments; Urgent)

Adds NO Script Property and no toggle. Two tabs appear by themselves in the Dept Requests spreadsheet: `DeptResolveComments` with the first comment and `DeptRequestUrgent` with the first urgent email. If `DEPT_REQUESTS_SS_ID` is still unset they are made in the payroll spreadsheet, so set it to the Intake spreadsheet first. Only Team Tools needs a push and a New version (it deploys with Batch 1). **What the operator will notice:**
- Mark resolved opens a small box asking how it was resolved: in the app, on the email link's page and under Replies to check. It is optional, and the words go on the automatic reply and at the top of Expand.
- An Issue that says "urgent" turns the Urgent flag on; pressing the flag turns it off for that note.
- An urgent department email starts its subject with `[URGENT]` and has a red banner. Its request is first in the lists, outlined in red.
- An urgent request cannot be resolved without a comment. The button alone, Resolve selected and a department's "Done" all leave it open.
- The managers' urgent email no longer lists notes whose requests are resolved, and keeps an open urgent request until it is.
- Requests sent before the deploy are not marked urgent.

## 2026-12-22 — 28post Batch 1 (KPI colours)

Adds ONE optional Script Property, `KPI_BANDS`, written by the app; nothing to set up. Only Team Tools needs a push and a New version. The handbook app's copied style files changed too, in colours it does not use, so its push can wait for the next one. **What the operator will notice:**
- Transfer % and note coverage have five colours, the same on the Dashboard and Stats. Hover a coloured figure to read the cut-offs.
- A team at 24% transfers was amber against the old 20% target and is green now.
- Coverage: 80–89% was green and is light green, 75–79% was amber and is light green, 50–59% was amber and is light red. The "Coverage below …" line under the Stats figures now appears below 75%, not 80%.
- On Stats, the Answered and Missed counts have no colour, and % Answered is coloured on the large figure.
- Stats → Team has a Transfer % column beside Transfers, also in the copied table.
- Manage → Admin → Config → KPI colours edits the cut-offs with no deploy.

## 2026-12-17 — Cycle 28 Batch 18 (FO-27-4: the seams audit's open defects, rebuilt)

Adds NO operator state to set — no Script Property, tab, column or trigger. Only Team Tools carries changes: push Team Tools and cut a New version (it deploys with Batches 4–17). **What the operator will notice:**
- An assignee who turned off Spanish assignment emails no longer gets the note on the request's thread either.
- A rep with more than 100 of their own or incoming Dept Requests sees which list was cut short.
- A rep with filler notes sees "File N missing" and "N calls without a note" that agree with the coverage percentage.
- After a rep edits an older note, Stats shows the new counts at once rather than up to six hours later.
- When a payor import cannot save its import date, the toast says so.

## 2026-12-17 — Cycle 28 Batch 17 (the operator's decisions: F18, F31, F-09, FO-28-45)

Adds NO operator state to set — no Script Property, tab, column or trigger. Only Team Tools carries changes: push Team Tools and cut a New version (it deploys with Batches 4–16). **What the operator will notice:**
- A rep who clocks in on a Saturday or a company holiday gets that day's end-of-day reminder; nobody else does.
- While the CDR Report's `Company Holidays` tab cannot be read, routine mail goes out on every weekday, and Admin → System names the calendar as unreadable.
- When the holidays came from the US federal list, the ADP export, its automated email and the pay-period close card say so.
- On a phone, QA → Recordings has a "Sort by" control above the cards.

**FO-28-67 (operator's word, same day):** the handbook app's reminders follow the same rule. While the tab cannot be read they go out on weekdays, and Team progress says why. This changes `handbook-app/` (`Reminders.js`, `script_handbook.html`), so the deploy includes `npm run handbook:push` and a New version of the handbook app.

## 2026-12-17 — Cycle 28 Batch 16 (the this-cycle follow-ons)

Adds NO operator state to set — no Script Property, tab, column or trigger. Only Team Tools carries changes: push Team Tools and cut a New version (it deploys with Batches 4–15). **What the operator will notice:** in dark mode, QA → Log's "No" check chip and the "—" on a flagged Team Punches row read clearly; the Reference search synonyms, revision history and item editor close buttons are named for a screen reader; a punch-adjustment request being approved or denied is announced as busy and dimmed until it answers. Everything else in the batch is the visual matrix's fixtures and the test pins.

## 2026-12-17 — Cycle 28 Batch 15 (remaining lows: QA, quizzes, intake images)

Adds NO operator state to set — no Script Property, tab, column or trigger. Team Tools AND the handbook app carry changes (`handbook-app/Quiz.js` and `script_handbook.html`, and the derived `shell_shared.html` / `kb_shared.js` copies): push Team Tools and cut a New version, then `npm run handbook:push` and cut a New version of the handbook app. **What the operator will notice:** the same recording dropped in two windows at once ends as one recording; "Who took these calls?" counts the CDR Report's Outbound Calls tab (read best-effort — while it cannot be read the panel says only inbound calls were counted) and says WHY nobody is suggested, most often "the call report holds nothing for that day yet — it is read in each morning"; an upload run that added nothing ends on "No recordings added" rather than a green toast; a quiz edited or re-imported while someone is taking it refuses that sitting and reopens the new questions, counting nothing; on Intake, an image cannot be added while the preview is open, a send whose images changed behind the preview asks for a new preview, a missed image is named after the send, and the note-draft dialog says "Copied" or "Not copied" by what the clipboard did. The submissions row and the `IntakeSent` audit now count the images actually attached. FO-28-62 was answered: a template is not a document — the HR store's "never purged" covers issued documents, and a manager may still delete a template. (docs and job lows)

Adds NO operator state to set — no Script Property, tab, column or trigger. Team Tools AND the handbook app carry changes (three of the handbook's own files, no copies): push Team Tools and cut a New version, then `npm run handbook:push` and cut a New version of the handbook app. **What the operator will notice:** on Admin → System a weekend or holiday run reads "Skipped" with its reason, not OK; an end-of-day digest failure stays on the health dot for up to 23 hours after another timezone's clean hour; a filled-in-form notice whose sender has left reaches the managers whatever their own "a form you sent" setting, and form notices appear in Email deliveries (`formSubmission`); a handbook reminder run that finds the handbook busy while another run is in progress no longer emails the admins. `AUTOMATION_DIGEST_LAST_RUNS` gains auto-managed `skipped:<key>` entries. One question is the operator's: FO-28-62 — are employee-document templates meant to be inside the HR store's "never purged" promise?

## 2026-12-16 — Cycle 28 Batch 13 (tests and tooling)

Adds NO operator state to set — no Script Property, tab, column or trigger. Only `web-app/Tests.js` reaches a project, with the next push. **What the operator will notice:** `npm run push:prod` refuses while anything under `web-app/` is uncommitted (commit first); `npm run push:dev` and `npm run handbook:push` refuse too unless run as `PUSH_ALLOW_DIRTY=1 npm run …` (the dev push then lists what it pushes); a push stopped with Ctrl-C leaves `.clasp.json` as committed. On production a single `test_…` function or `cleanupTestData` run from the editor refuses — use `runSmokeTests` there, and the rest on DEV.

## 2026-12-16 — Cycle 28 Batch 12 (small client items)

Adds NO operator state to set — no Script Property, tab, column or trigger. Team Tools AND the handbook app carry changes (the shared `styles.html` and reader partial changed): push Team Tools and cut a New version, then `npm run handbook:push` and cut a New version of the handbook app. **What people will notice:** text that was cut now fits — the sidebar's id and Settings label, the Time / PTO Recent rail, the Manage Time captions, the intake card placeholder — and on a phone the Log's handbook list opens under the Issue field, a small PDF box keeps its handles outside it, and a three-column handbook table reads as labelled rows. A failed save no longer says the note is on the clipboard. The New day card puts itself away behind a bar when you choose "Keep this window", and no longer starts the day on a stray Enter. **What managers will notice:** voiding a 1-on-1 keeps the dialog and the note being typed; a suggested lunch whose time you change in Day Edit is no longer marked "Suggested lunch"; the Pay Period Close summary says when a period could not be checked; a CSR preview no longer shows the team half of Needs you. **After the deploy:** in Day Edit, move a suggested lunch and save — column J of both lunch rows should be empty. See [c28-batch-12](design-decisions.md#c28-batch-12).

## 2026-12-16 — Cycle 28 Batch 11 (Config saves and server lows)

Adds ONE auto-managed Script Property and nothing to set: `COACHING_RECAP_OWED` (a rep whose weekly coaching recap failed, and from when they are owed it; absent when nothing is). Only Team Tools carries changes (no shared file changed, so the handbook app needs no push): push it and cut a New version, then reload any Admin tab that was open — its first Config save is refused once as a stale page. **What admins will notice:** two admins editing Admin → Config at once no longer undo each other — a save from a page that is behind merges the other's change and says so, a change to the same entry is refused by name, and email templates, break schedules and QA scorecard criteria ask for a reload when someone saved them since the page loaded. **What managers will notice:** Stats → Team's Copy table pastes the columns on screen, in their order; a Spanish member using the app without a punch is given auto-assigned requests; a rep whose coaching recap failed gets both weeks the next Friday.

## 2026-12-16 — Cycle 28 Batch 10 (reference tables and imports)

Adds NO operator state to set — no Script Property, tab, column or trigger. Only Team Tools carries changes (no shared file changed, so the handbook app needs no push): push it and cut a New version. **What people will notice:** an OOP Order for a listed city whose Accepts cell names only part of the city, an exclusion or a doubt now says "cannot tell — confirm" and quotes the cell, where it had said the city was served; the insurance lookup stops sending plans like "Champus VA" to the bottom of another state's search; Reference's Review due, Most used and Content requests sections say from when their rows were read. **For admins:** an Import pressed on a data-table preview that another admin's import (or an edit on the sheet) has since overtaken is refused once — pick the file again; the import no longer empties the tab before it writes, so a failed import leaves the previous table, and says so. A changed item picture whose download failed is now tried again on the next Read item pictures press. **After the deploy:** preview a small table and import it twice from the same preview — the second press should be refused as changed. Read down the real LocationAcceptance Accepts cells for listed cities: any cell that now reads "cannot tell" but should serve or refuse is a word the lists do not know — tell the next session (FO-28-53, a decision: widen the lists, or a typed column). See [c28-batch-10](design-decisions.md#c28-batch-10).

## 2026-12-16 — Cycle 28 Batch 9 (keyboard, dark mode and small screen truths)

Adds NO operator state to set — no Script Property, tab, column or trigger. Both projects carry changes: Team Tools and the handbook app (the shared reader and the synced `styles.html`) each need a push and a New version. **What people will notice:** in dark mode every dropdown, checkbox and radio is dark (they had been light on dark panels), five lines of grey text are readable, and the finished-copy email preview is white like the email it shows. Team Metrics keeps the Rep column in view while its figures scroll. The Spanish Inbox no longer calls itself read-only. An altered employee document shows only its Certificate — no Print or Email. After a failed Log read the filter chips show a dash instead of 0. Dept Requests' department chips count the same 30 days as the view chips. Reference fits the window without a page scroll; a glossary term opens with Enter or Space; a roster's Flow view opens a team to its people. **The handbook:** "Draft" is a styled pill. **After the deploy, once:** in dark mode open the Spanish Inbox and a Resolve dialog and confirm the dropdowns are dark; on a phone-width window scroll the Team table and confirm the rep names stay. Not verified in a deployed project, nor in Safari or Firefox — see [c28-batch-9](design-decisions.md#c28-batch-9).

## 2026-12-15 — Cycle 28 Batch 8 (failures and controls that were out of sight)

Adds NO operator state to set — no Script Property, tab, column or trigger. Both projects carry changes: Team Tools and the handbook app (`styles_handbook.html` and the synced `styles.html`) each need a push and a New version. **What managers will notice:** on a laptop or half a screen, the QA queue's Open / Release / Assign and Team Punches' edit pencil stay at the right edge of the table while it scrolls under them; below 1024px those tables, and QA's coverage table, show a card per row with the buttons last. Team Members is one column until its grid has room. Every table that scrolls sideways fades the side that holds more. The Coaching board fits its card from 721 to 1023px. Admin → Config's jump bar no longer slides under the tab strip. **QA (FO-28-32, your choice):** a recording deleted from the queue can no longer be scored or commented on — its detail says the review is closed; removing a comment still works. A tab open from before the deploy still shows the comment box and is answered with that sentence. **Reference:** when the article list cannot be loaded, the page says so with Try again — on a phone it had shown nothing. **The handbook:** a form's Download and Close are on screen at every size; on a phone, a failed sign-off read's sentence wraps. **ViewUsage (FO-28-39):** the per-hour limit now resets each clock hour; heavy users' tab changes are no longer dropped after a busy morning, so the Feature usage panel may count more for them from the deploy on. **After the deploy, once:** on a laptop-width window open QA → Recordings and Manage Time → Team Punches and confirm the buttons stay in reach while the table scrolls; open a handbook form and confirm Download / Close are on screen. Not verified in a deployed project, nor in Safari or Firefox (sticky cells, the edge fade and container queries were measured in Chromium) — see [c28-batch-8](design-decisions.md#c28-batch-8).

## 2026-12-15 — Cycle 28 Batch 7 (access, PHI edges and intake state)

Adds NO operator state to set — no Script Property, tab, column or trigger. Both projects carry changes: Team Tools and the handbook app each need a push and a New version. **What reps will notice — worth telling them before they ask:** on Dashboard → Stats → Team, a day or range that only one or two reps worked now shows a dash for calls, transfers and notes with "Fewer than 3 reps … so the team figure is not shown — it would be one or two people's own", and the trend leaves those days out and says how many. That is deliberate (a "team" figure two people made is theirs), not missing data; on a small team it will show on weekend shifts and holidays. Managers see every figure as before. The Dashboard's Team / Department card is a different surface and is NOT changed — it still shows an aggregate with no minimum, by the 2026-08-06 decision; whether it should take the same floor of 3 is open (FO-28-36). **Intake:** after a card is read, adding or removing an image clears the reading — including anything typed into its boxes — and the gallery says to read again; a screenshot pasted into the Scratchpad, the Reference drawer or a dialog is no longer attached to the open PMD/PAP form (paste with the form clicked, or with nothing focused, as before). **Employee documents:** a written document issued before cycle 26 that embeds an image by web address now shows "[Image not shown]" in its place, with a note above it, to the employee and the manager; Verify and the certificate are unchanged. **Limits a person should never meet:** 240 article opens recorded per person per clock hour in Reference (further opens still open the article — only the usage row is skipped); in the handbook app, 300 sign-off changes and 40 quiz submissions per reader per six hours — past either the reader is told "You have changed a lot of sign-offs…" / "You have submitted a lot of quizzes…" and can carry on later. The constants are `TEAM_REP_COHORT_MIN`, `KB_VIEW_RATE_MAX_PER_HOUR`, `HB_READS_WINDOW_MAX` and `HB_QUIZ_WINDOW_MAX`, in code — none is a Script Property. Not run in a deployed project; the editor suite gained assertions in one existing test and was not run.

## 2026-12-15 — Cycle 28 Batch 6 (QA: reach and recordings)

Adds NO operator state to set — no Script Property, tab or trigger. **One column appears on its own:** `QaRecordings` gains a trailing `DoneMs` at the first status change after the deploy (when a review was last marked done; do not edit it). **What changes for the QA team:** a Log entry, a Coaching chip or a pending pick whose recording is not among the newest ones the Recordings tab shows now opens it (before, the click did nothing); the Recordings table says how many recordings it shows of how many; once the tab passes 2,000 rows, a caution appears over the coverage table and in the "Sample the gaps" toast — only when finished reviews of the viewed periods lie in the rows not read. A deleted recording can be opened from the Log: a manager can unshare it or release its reviewer there, and its agent sees "recording deleted" in place of Play. **Assign…** now takes any manager, not only the listed QA reviewers. **Audio clean-up:** a review that was finished and then reopened keeps its audio until 30 days from its done time or 90 from the day it was added, whichever is later, and is no longer marked "skipped — not reviewed in time"; a review reopened BEFORE this deploy has no done time left — mark it done again if its audio should be kept on the reviewed schedule. **A piece the mailbox lost:** the message now says to delete the recording and drop the file in again (dropping it alone is answered "already in the queue"). **For you to decide (FO-28-32):** a deleted recording's detail still takes a scorecard or a comment — freeze a deleted recording's review, or leave it editable. Team Tools deploy only; the handbook app is not touched. Not verified in a deployed project — see [c28-batch-6](design-decisions.md#c28-batch-6).
## 2026-12-14 — Cycle 28 Batch 5 (manager screens that mislead)

Adds NO operator state to set — no Script Property, tab, column or trigger. **Two numbers move once on the deploy, and neither is a fault:** the Team Notes "unresolved action" badge and the Admin → Overview count may FALL, by the open action flags of offboarded reps (their notes are untouched and still found by search); Needs-you's "reps with a missed clock-out" may RISE, because the India team is now counted there as it is on Manage Time (no missed-punch email is sent to them while `indiaClockReminders` is off — that is unchanged). Team Punches no longer shows "No app activity while clocked in" on days older than the 14 days of activity the app keeps. Team Tools deploy only; the handbook app is not touched. Not verified in a deployed project — see [c28-batch-5](design-decisions.md#c28-batch-5).
## 2026-12-14 — Cycle 28 Batch 4 (notifications and job honesty)

Adds NO operator state to set — no Script Property, tab or column, and no trigger to reinstall. Auto-managed: `AUTOMATION_DIGEST_LAST_RUNS` gains a key, `managerBriefSent`, the first time a brief is delivered after the deploy (until then the digests read the `managerBrief` heartbeat, as before). **If the daily brief is on, tell the managers:** Settings → Email notifications now says which four emails arrive inside the brief; turning one of those off takes it out of their brief; turning the brief itself off brings back the separate morning emails they left on (the operator's decision of 2026-12-14 — each email's own switch decides). **Expect:** after a morning when the brief failed for anyone, the next workday brings every manager the separate digests as well as the brief — now also when a weekend or holiday falls between. **Admin → System:** a job that failed or ran in part reads so in its own row of the Automation jobs table; a `DigestDeliveries` row that could not be written puts the dot red and rides the 9 am failure digest for 48 hours after the last failure (fix the tab, then delete `DIGEST_DELIVERY_LOG_FAILS` to clear it sooner); the hourly call-data read-ahead no longer shows as a failure on an hour it ran out of time — it finishes on the next run. **Handbook app:** a reminder run cut off on a Friday is reported to the handbook admins by Monday's run; Training → My team says it is pending over the weekend. Deploy BOTH projects: `CLASP=clasp npm run push:prod` + New version, and `npm run handbook:push` + New version.


## 2026-12-12 — Cycle 28 Batch 3 (Spanish Inbox and Dept Requests: act on what the card showed)

Adds NO operator state — no Script Property, tab or column. **Tell the Spanish Inbox members:** "A newer request arrived on this conversation after the list was loaded, so nothing was resolved" means exactly that — a second voicemail or a follow-up came in after the card was drawn; the list has just reloaded, so read the new request and resolve again (the note typed is offered back). "This request is already resolved — nothing was claimed" means someone got there first; the card leaves the list. **Bulk presses** (Resolve selected, Assign selected, on both lists) take only the ticked requests on screen: a tick inside a closed group or a folded TRX is kept but not counted, and the bar's number is the number acted on. **A Dept Request** someone else resolved a moment ago now reads plain "resolved" rather than "marked in app". **Out-of-office replies from a Spanish member** no longer close the request they answer — expect such a request to stay Pending until a person resolves it. **Before turning `spanishAssignOnThread` on, deploy this batch:** without it the on-thread note takes an assigned VOICEMAIL off the list. A tab left open from before the deploy keeps working as before (it sends no "what the card showed", so nothing is refused) until it is reloaded. Not measured: the list and the stats card now read a little more of each answering message from Gmail (FO-28-14), and how long a bulk Dept Request resolve holds the lock. **Deploy:** Team Tools only (`CLASP=clasp npm run push:prod`, then a New version) — the handbook app did not change. **Tests (no deploy):** FO-28-13, 2026-12-14 — three handbook reminder tests failed on every Saturday and Sunday, turning CI red on weekends on every branch; they now run on a workday computed from today.


## 2026-12-11 — Cycle 28 FO-28-7 (a failed payroll export stays on the health dot)

Adds ONE auto-managed Script Property, `EXPORT_FAILED_PERIODS` — nothing to set. When an automated payroll export fails, the Daily export check now stays a failed job on Admin → System, and in each morning's failure digest, until that period is exported: it used to clear itself the next morning. **To clear it:** export the period by hand (Manage Time → ADP export) over a range that covers the whole period — the dialog then says "This export covers the automated export that failed for …", and the job clears at the next daily check. An export of part of the period does not count. Nothing is retried automatically. **If the failure was handled another way** (the message says the export Sheet WAS created, and it was used), either export the period again or delete the `EXPORT_FAILED_PERIODS` property. **An instance with no `MANAGER_EMAILS`** shows the failed check from its first period end until the property is set and the periods exported. The decision was the operator's (2026-12-11: proceed per the recommendation).

## 2026-12-11 — Cycle 28 Batch 2 (payroll export, Day Edit ranges, PDF signing, adjustment reasons)

Adds NO operator state — no Script Property, tab or column. **Day Edit's range apply** now writes on the range's workdays only: tell the managers that a weekend or a company holiday is skipped unless "Also write on weekends and company holidays" is ticked (the box is there in range mode only, unticked each time; the confirm gives the count and the toast names what was skipped). **The payroll export** lists holiday hours only for holidays that have come, and says "Not credited yet — the day has not come" for the rest: export the period again after the holiday for its hours. **The Daily export check** is a failed job on Admin → System and in the failure digest when an automated export could not be generated, attached or sent — including an instance with no `MANAGER_EMAILS`, which fails at every period end; the next clean check clears it (FO-28-7 asks whether it should stay until the period is exported). **A PDF document** is signed only once every page shows: after the deploy, anyone with a PDF document open reloads before signing (the app prompts; a refusal that says "reload" is this, and a signature drawn in the old tab is drawn again). **An adjustment reason** such as "12/5" is kept as typed in PunchAdjustRequests and TimesheetArchive; reasons already turned into dates are not repaired. **Intake:** an amendment in progress survives a reload. **Deploy:** Team Tools, and the handbook app too (`npm run handbook:push` — its copy of `styles.html` changed; nothing in the handbook behaves differently). **Editor suite:** run `test_managerSaveDayRange_*` once on the dev instance — their calls changed and could not be run from the repository.

## 2026-12-11 — Cycle 28 Batch 1 + FO-28-1 (the payor lookup's near spellings and column roles; the OOP Order's delivery area)

Adds NO operator state — no Script Property, tab or column. **The insurance lookup** now finds a plan spelled nearly as typed: it is listed first with a "near spelling" chip, the notice names the word it read, and the not-listed (TRY) rule still follows — tell the reps it is the lookup's guess at a typo, to be checked first. Columns that are not HCPCS codes ("Plan Inserted Under Payor In UMS System?") are plain text under "Also on the sheet for this plan — not acceptance answers", no longer coloured. **The OOP Order** drops its delivery-area answer when the shipping address is edited, and an order picked from the sheet is previewed only with an answer for its address: the first Preview press makes the check when there is none; a pick-up order needs at least a ZIP. **After the deploy:** search two or three deliberate typos against the real payor tables and read what is offered (the near pass was pinned on made-up rows of the real shape, never run on the five real tables). Deploy Team Tools; the handbook app did not change.

## 2026-12-11 — Cycle 27 FO-27-2 + FO-27-5 (overtime is ADP's; offboarding asks for the last day)

**ADP calculates the overtime it pays** (operator, 2026-12-11): the pay statement, the pay-period close card and Day Edit's Overtime box now say Team Tools' overtime is its own reading of the punches, and a manager's Overtime mark stays in Team Tools — nothing new rides beside the export. **Offboard asks for the last day worked** (today filled in; leave it blank for today): it becomes the person's end date, which bounds their holiday credits; a day after today, or before their start date, is refused before anything changes. Adds no Script Property, tab or column.

## 2026-12-11 — Cycle 27 A1–A6 (the Time Clock payroll seam targeted audit)

A company holiday now credits the same people on the pay statement, the pay-period close card, Team Punches and the export's holiday list: someone off the roster is credited only up to an end date. The close card had been crediting every rep offboarded before end dates existed (2026-12-10); it now names any of them who worked in a period that credits a holiday, with where to set the date. **Operator action (not blocking):** set an end date in Admin → Config → Team Members for each person offboarded before 2026-12-10 who should be credited a holiday before they left. Approving time off now refuses a day that has since become a company holiday or a weekend, naming it ("Deny this request instead"). An approved resume request writes its reason on the converted Lunch Out and the Lunch In. Team Punches says a holiday still to come "will be credited … when the day comes". The pay statement says when the holiday calendar could not be read. Admin → System has a new check, "Nobody on the roster carries an end date that has passed", for a person re-onboarded by hand (Team Members shows "ended?" on their row). Adds no Script Property, tab or column.

## 2026-12-10 — 26post FO round 3 (coverage, overtime and holidays for managers, roster dates, contrast)

Note coverage never reads over 100%, and notes that look like filler (almost no words, placeholder words, an exact
copy) are not counted — managers see "· N thin" beside a coverage figure and can open the list. Team Punches and the
pay-period close card show overtime and holiday hours by the pay statement's rules. The roster gains StartDate and
EndDate (columns T and U — add the headers; see docs/operator-state.md): a holiday is credited only between them;
set end dates for people offboarded earlier if they should be credited holidays before they left. Light-mode text that
was faded below AA reads now. Deploy Team Tools.

## 2026-12-10 — 26post G (the New day card) + FO-26-114

A window left open from an earlier day now opens, on its first use, with a **New day** card: it shows the person's
clock status and one button, **Start my day**, which reloads the app (the latest version, today's data) and starts the
day's activity from that click — a click on a stale window no longer counts as being at work. It needs a new day AND
four hours without use, so an evening shift that crosses midnight is never interrupted. Nothing to set up. Deploy
Team Tools.

## 2026-12-10 — 26post N (email notifications per person) + FO-26-112

Everyone now has **Settings → Email notifications**: one switch per automated email they receive, each line saying
where the same thing still shows in the app. Documents to sign, coaching, a failed form submission and the app's
alarms are always emailed and listed as such. The choices live in a new `NotifyPrefs` tab of the ADP spreadsheet
(created on first use — leave it to the app). Admin → System → Email deliveries shows a turned-off email as
**Turned off**. The external email composer's price picker and the Reference drawer's price lookup now show the
item pictures too. Item pictures stay on the admin press (no nightly read — FO-26-113). Deploy Team Tools.

## 2026-12-10 — 26post O2 (OOP item pictures)

Adds operator steps (see docs/operator-state.md, "OOP item pictures"): put each item's picture in an
**Image** column of the OopPricing tab, then press **Admin → System → Reference lookups → Read item
pictures from the sheet** — and again after you change pictures. The app keeps them in two new tabs of
the KB spreadsheet (`OopImages`, `OopImageIndex`) — leave those alone. The OOP Order picker shows each
item's picture. Deploy Team Tools.

## 2026-12-10 — 26post O1 (the OOP Order tool)

Adds NO operator state: it reads the KB spreadsheet's OopPricing and LocationAcceptance tabs as the
Reference drawer does.

- The department email's OOP Order now picks the item from the OOP pricing sheet (by name or HCPCS),
  the delivery method from that item's price columns, and a quantity; the total fills in. The price is
  read from the sheet again when the email is previewed and sent — a price you change in the sheet
  meanwhile refuses the send, saying the new price.
- The shipping address is checked against the item's Area Eligibility; outside the area the rep must
  confirm the customer was told, and the email says so. "Enter a price by hand" stays for items the
  sheet does not carry. The sales-tax fields are still behind Admin → Config → Features → OOP
  sales-tax calculator. Deploy Team Tools.

## 2026-12-10 — 26post S1 + S3 (the Stats card; Spanish-queue calls)

Adds NO operator state: the DQE tab's Queue Split column (written by call-data-reporting) is read by
its header — nothing to set.

- Stats → Me and Team open on one card in the Department Dashboard's layout: the % answered, the call
  figures, the trend shaded green above the target and amber below, the Adjusted figures under them.
- A bilingual rep's Spanish-queue calls are shown beside the whole totals (never taken out of them);
  managers also get a Spanish column and a team figure. Days before the call report split calls by
  queue are labelled "per-queue detail starts <date>". Deploy Team Tools.

## 2026-12-09 — 26post DR (Dept Requests: resolve several at once)

Adds NO operator state.

- Every open request has a box; "Select all shown", the count and "Resolve selected" sit beside the
  view chips. It asks first, resolves each as its own Mark resolved would (the reply on each email
  thread included), and names any it could not resolve, with the reason.
- The top of the page is shorter: the Tracker / Audit list switch sits on the title row, the
  explanation folds behind "How tracking works", and the department chips share the sort and date row.
  Deploy Team Tools.

## 2026-12-09 — 26post P2 (paid holidays and overtime)

Adds NO operator state you set: the ADP spreadsheet gains an `OvertimeDays`
tab the first time a manager marks a day.

- A weekday company holiday credits 8 hours on the pay statement with no
  punches; a weekend holiday credits nothing.
- Overtime: hours worked on a holiday; a day a manager marks overtime in Day
  Edit (a weekday's hours past 8, every hour on a weekend); and hours past 40
  worked in a Sunday–Saturday week. Each day shows an OT chip saying why; the
  credited holiday hours do not count toward 40.
- The ADP export dialog and the automated export email list the holiday hours
  to enter in ADP by hand — the upload file is unchanged. Deploy Team Tools.

## 2026-12-09 — 26post P1 (why a day changed, on the pay statement)

Adds NO operator state you set: the Timesheet gains column K ("AdjReason"),
named the first time a reason is written.

- The pay statement says why an adjusted day changed — the manager's Day Edit
  reason or the rep's own — under the day, and tints paid holidays (green),
  PTO (blue) and adjusted days (amber) with a key above the days. A company
  holiday with no punches no longer reads as a missing day.
- Reasons are kept only from this deploy on; earlier edits show the ADJ chip
  as before. Deploy Team Tools.

## 2026-12-09 — 26post L (two to a row, the All tab, animated folds)

Adds NO operator state.

- Manage → Manage Time: the open Needs-you queue sits beside Live Status; a new
  All tab shows time off, adjustments and missed clock-outs side by side. In
  Periodic, Export sits beside the Timesheet Doctor and Recent Punches beside
  Recent Activity.
- Admin → Config: in People & access, Email & departments and Data & retention
  the folded cards are two to a row; an open card takes the whole row.
- Folds in Manage Time and Admin open and close with a short slide (none when
  the computer asks for reduced motion). Deploy Team Tools.

## 2026-12-09 — 26post S2 (Stats load speed)

Adds NO operator state (the kept counts are cache entries; the browser copy is the `umsStatsLast` key).

- Stats → Team and Me open faster: each rep's notes Sheet is read once per load
  instead of twice, finished days' note and intake counts are kept for six
  hours, and the hourly call-data read-ahead now warms the Team presets and the
  Me ranges. A reload paints the last view at once while it refreshes.
- A note edited by hand in a rep's Sheet for an earlier day can take up to six
  hours to show in the counts; a manager's delete shows at once.
  Deploy Team Tools (the read-ahead's next run warms the new windows).

## 2026-12-09 — 26post Batches D + E

Adds NO operator state.

- Manage → Admin → System → Storage inventory now counts the article images
  nothing uses any more, and offers to remove the ones stored over 30 days ago.
- The handbook app emails its admins when a reminder run fails, has problems,
  or finds the run before it was cut off; Team progress says the same. A run
  the platform cut off no longer blocks the next one for fifteen minutes.
  Deploy both apps.

## 2026-12-09 — 26post Batches A + B

Adds NO operator state (the payor notes property gains a date per table, auto-managed).

- The insurance lookup's "not listed" answer is now the first line; each payor
  table says when it was imported, and one 90 days old or more says so. A table
  imported before this deploy shows "not recorded" until it is imported again.
- A Spanish request resolved while someone outside the company is on the email:
  still no reply, and the resolver is no longer asked to tell them by hand.
- A handbook or article image that will not load says the server's reason under
  it, and the same reason appears in Admin → System → Client errors (with
  "pop-out" when it happened there). After the deploy, open the pop-out's
  drawer on a section with images and report what it says.

## 2026-12-08 — 26post FO-26-106: a warehouse's "No …" note

Adds NO operator state — the sheet is read as it is.

- A warehouse row's Accepts note that refuses items ("No Scooter in HI or
  K0827") now does: those items are measured from the other warehouses, and
  the answer names the note. Other items still count that warehouse.
- A refusal note with words the app cannot match to an item is listed under
  the delivery table's diagnostics (admins), and a yes that rests on that
  warehouse alone says "cannot tell".

## 2026-12-08 — 26post FO-26-99: the darker green for text

Adds NO operator state.

- In light mode, green text, links and green buttons with text use the darker
  green the handbook already uses (easier to read); hovers still darken.
  Dark mode and the other colour palettes look as before.
- Delivery cities: the Accepts cell's "Exact City We Can Take Scooter" reads
  as served (nothing to change in the sheet); only a "No…" means not served.


## 2026-12-08 — 26post FO round 2: the answers to the open questions

Adds NO operator state.

- The Pay Period Close card also counts app-activity flags (activity starting
  long after the clock-in, none while clocked in, activity long after the
  clock-out) for the Philippines team, and says how many recent days are not
  condensed yet. Day Edit shows them too, once its activity panel loads.
- The handbook's reminder emails skip company holidays. Team Tools copies the
  calendar across each night; if that copy is missing or a week old, Team
  progress says the holidays were not known.
- Uploading the BCBS / Anthem export leaves out the hidden rows above Alabama,
  and the preview says so. In the payor lookup, a plan with no answers no
  longer leads its group.
- A listed delivery city whose Accepts cell says "No" is answered as not
  served there; any other text (the sheet's "Exact City We Can Take
  Scooter") serves, as before.
- The follow-on list is sorted: every item has an ID and a status.


## 2026-12-08 — 26post FO round: the jobs table, flagged punches on the close card, the leave guard

Adds NO operator state.

- Admin → System → Automation detail lists every automation job in one
  table with a Status column (OK, Stale, Needs a look, Failed, No run on
  record); the ones that need a look come first.
- The Pay Period Close card counts each period's Philippines days with
  unusual punches, and how many still have no lunch punched; each opens Day
  Edit. They do not stop a period reading ready.
- Day Edit shows a Philippines rep's flags for the day ("Flagged, as saved"),
  and offers the lunch on a no-lunch day however the day was opened.
- Leaving Admin with a Config card still marked Unsaved asks first; closing
  the browser tab then gets the browser's own prompt.


## 2026-12-08 — 26post R19: the Team half of a manager's Needs-you

Adds NO operator state.

- A manager's Dashboard "Needs you" card lists their own items under **Yours**
  and the team's under **Team**: time off and punch adjustments to decide,
  missed clock-outs, Spanish requests waiting 7+ days, flagged notes awaiting
  action, unanswered training questions and app-activity times to confirm.
  The slower ones appear a moment after the rest. Each row opens its page.
- A rep's card is unchanged.


## 2026-12-08 — 26post R18: a lunch offered for a no-lunch day

Adds NO operator state. Timesheet column J gains a fourth value,
`Suggested lunch (none punched)`, on lunch rows a manager added this way
(column J is beyond the ADP export's columns, as before).

- On a Philippines-team day of 8.5 hours or more with no lunch punched, Day Edit
  offers a 30-minute lunch — at the scheduled lunch, or in a gap in the rep's
  app activity near it. Press **Add this lunch**, check it, and save.
- Nothing is taken out on its own: the lunch exists only once a manager saves
  it, as real lunch punches, so the hours match on the pay statement and in the
  ADP export. Team Punches tags such a lunch "Suggested".


## 2026-12-08 — 26post R17: unusual punches flagged for managers

Adds NO operator state. The thresholds are in the code (`PUNCH_FLAG_RULES`,
web-app/00_config.js): 15 min early or late, lunch 5 min over, a day 60 min
off, 8.5 h with no lunch, app activity 30 min away.

- On Manage Time → Team Punches, a Philippines-team rep's unusual punches show
  as small flags under their name, a flag marks the calendar day, and today's
  flags show on their Live Status line.
- Managers only — a rep's pay statement shows none. The India team's punches
  are not flagged.


## 2026-12-08 — 26post R16: Manage Time, shorter

Adds NO operator state.

- Needs you today has three tabs — Time off, Adjustments, Missed clock-outs —
  each with its count, opening on the first that has something.
- Live Status is one line a person; Cards brings back the cards.
- Team Punches shows one week; Show month shows the whole month.
- The punch and time-off charts are folded under Trends.


## 2026-12-08 — 26post R15: Admin → System and Overview folded

Adds NO operator state.

- Manage → Admin → System keeps Needs attention at the top; every section
  under it is one line until opened, and the line says whether it needs a
  look (or how many checks pass). Email deliveries keeps its table behind
  "Show the log".
- Deploy readiness is now the last thing on Overview, one line with its
  pill. A status card on Overview still opens its section.


## 2026-12-08 — 26post R14: Admin → Config grouped and folded

Adds NO operator state.

- Manage → Admin → Config groups its settings into six sections under a bar
  with a search and a link per section. Each setting is one line — its name
  and a short summary — until you open it; a setting that needs a look says
  so in amber while closed.
- A setting you have changed and not saved says "Unsaved", and the bar
  counts them. Leaving the Admin page does not ask yet.


## 2026-12-08 — 26post R13: Dept Requests as one list of rows

Adds NO operator state.

- Call Notes → Dept Requests shows one list of compact rows instead of four
  card grids, with a chip per view: Needs attention, All open, Incoming,
  Mine, Resolved. A manager opens on Needs attention, a rep on All open.
- The summary cards and the per-department table fold under one line at the
  top; By department opens them.


## 2026-12-08 — 26post R12: the handbook chapter banner's kicker in dark mode

Adds NO operator state.

- In dark mode the small line above a handbook chapter's title ("Policies &
  Procedures Handbook · Chapter N") is drawn a shade lighter, like the lines
  under it, so it reads clearly on the tinted banner. CI's accessibility check
  had failed on it.


## 2026-12-08 — 26post R11: the day popover asks; the resolved replies in Central time

Adds NO operator state.

- The resolved replies on a Dept Request's email thread (and on a Spanish
  Inbox thread) now say the time in the managers' timezone — "on Dec 8, 2026
  1:32 PM CST" — where they said IST.
- On Time / PTO, clicking into the day popover's fields pins it, and Escape,
  Cancel or a click outside asks before a typed time-off request is thrown
  away. A popover you only hover over still closes when the mouse leaves.


## 2026-12-07 — 26post Seams pins: the seams audit's candidates written, with what they found

Adds NO operator state. After the deploy:

- **Admin → System gains a `triggerRunsAs` line.** It is green while the
  automation triggers run as the deploying account. If it names another
  account, the triggers were installed from the editor by that account, and
  the reply scan, Spanish auto-assign, the Spanish escalation digest and the
  QA audio clean-up read that account's mailbox instead of the deployer's: run
  `removeAutomationTriggers()` as the named account, then install again from
  the app.
- The scheduled-call reminder dialog, the search-synonyms editor and a new QA
  log entry now ask "Discard changes?" before Escape or a click outside throws
  typed work away.
- The handbook app states its frame rule (DEFAULT) — push the handbook app
  (`npm run handbook:push`) with this deploy.


## 2026-12-07 — 26post Payor 3: the Medicare / MA CSV through the real upload

**After the deploy, upload the Medicare / MA tab's CSV again** (Admin → Config
→ the payor tables) so the corrected reading is stored. Nothing to set.

- Six plans whose "Plan Inserted Under Payor In UMS System?" answer is a plain
  Y no longer read "Yes, if Branch or Driver is located within 100 miles" in
  that column — the key's letters now apply to the code columns only.
- "Testing Hold" (no brackets) is blue and explained, like Testing (Hold).
- Three cells look like typos and are shown as written: "hris" and "0" under
  Reimbursement Status, and "1/13/23" under K0005.
- **Primary Medicaid:** "OON Denial" (Amerigroup / Wellpoint Medicaid WV) is
  red and explained as out-of-network — no re-upload needed for that.
- **UHC:** upload its CSV again after the deploy too — its two plain Y answers
  in "Plan Inserted" are corrected the same way. In 50 rows (mostly the "UHC
  PPO If It's Not Listed Below" rows) E1161 and K0005 are blank while TRY
  runs on into the key columns to their right; the extra cells are dropped.
  Fill E1161 and K0005 in the sheet if those rows mean TRY for them.
- **BCBS:** "OON wPA" (no slash, the Wyoming catch-all row) is explained as
  OON w/ PA, and "UMS- INN" (three Texas Blue Cross Medicare Advantage plans)
  is green like In-Network. Both are display changes — no re-upload needed.
- **Manual Mobility:** re-upload its CSV after the deploy too — the standing
  note's Austin / San Antonio line now reads "Must be an Austin/San Antonio
  Field Ops Manager Referral" instead of naming a person.

## 2026-12-03 — 26post R7 + R8: the payor lookup's words, the alert hour, the handbook's weekends, Spanish assignment times, Q43, Drive sync

**One thing to do after the deploy: run `installAutomationTriggers` again**
(Manage → Admin, or the editor) — the missed clock-out alert's new hour is set
on its trigger. Deploy Team Tools (`clasp push -f` + New version) and the
handbook app (`npm run handbook:push` + a new version). Nothing to set.

- **Payor lookup:** Testing, Need Test and Testing (Hold) are one term
  (blue, "not enough precedent cases yet"); Acceptable is green, Rejected
  red; a bare Y is green like X, a Y with a weight is amber. A search for
  "in", "or" or "me" in lower case is a state only when it is the whole
  search; the tables are listed best match first.
- **The missed clock-out email** arrives at 7 am in the managers' timezone,
  not 6 am IST (the evening before).
- **Handbook reminders** are not sent on Saturday or Sunday (company
  holidays are not known to the handbook app).
- **Spanish Inbox (managers):** a resolved card says who it was assigned to,
  by whom, and how long after the assignment it was resolved; the share
  chart gives each member's median time after assignment. Members never see
  either. "Gracias Ana" no longer reopens a request.
- **Intake:** an entry in Q43 that is a heart, lung or vascular condition is
  offered "Move to Q42" / "Move to Q29"; Preview asks before a form goes out
  with one.
- **Intake terms (R9):** Spinal muscular atrophy (Q43), Cystic fibrosis (Q42),
  and Degenerative disc disease, Osteoporosis with fractures and Failed hip or
  knee replacement (Q41) are on the pickers; SMA and cystic fibrosis typed
  elsewhere are offered for their own question.
- **QA:** Sync from Drive and the Drive notes are not drawn while Drive is
  closed to the app or no folder is set.

## 2026-12-03 — 26post R6: a manager deletes a recording from the QA queue

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version).

- A manager opening a recording sees **Delete…** beside the status buttons.
  It asks first, saying what goes and what stays, then the recording leaves
  the queue for everyone.
- A recording dropped into the app has its audio removed from the mailbox
  there and then. If the mailbox would not give up a piece, the toast says
  so and the nightly clean-up removes it.
- A recording from the Drive folder leaves the queue and is not added back by
  the folder sync; the file in the folder is not touched.
- Any review of it — scores, comments, the Log, Stats, My Reviews, coverage —
  is kept. The `QaRecordings` tab gains a `DeletedMs` column on its own;
  leave the row there (removing it would let the sync add the recording back).
- QA members who are not managers do not see the button.


## 2026-12-02 — 26post R5: the handbook's reading column centred; the pop-out's missing images traced, not changed

**Nothing to set.** Push the handbook app (`npm run handbook:push`) and cut a
new version; Team Tools is unchanged.

- On a wide screen the handbook's reading column now sits in the middle of
  the reading area instead of at its left edge, so the large blank space
  before the right-hand column is gone (split either side). Narrower windows
  look exactly as before.
- In dark mode a chapter's banner now draws its small grey line (sections,
  updates, version) and its "In this chapter" heading a shade lighter: they
  were just below the readable-contrast standard on the banner's tint.
- **The Reference drawer in the pop-out — a question for you.** It could not
  be made to fail here: the same code draws the images in a pop-out. What
  differs is the address the pop-out opens. If you work from the `/dev` test
  address, the pop-out opens the `/exec` one, which runs the last version you
  deployed, not the newest push. Which address do you use, and is the
  `WEB_APP_URL` Script Property set (FO-26-48)?
  **Answered 2026-12-03:** `/exec`, and `WEB_APP_URL` is that address — so
  that is not the cause. Reload the pop-out and say what the drawer shows
  where an image should be ("Loading image…", "Couldn't load this image",
  "not imported yet", or only the caption); that tells the two remaining
  causes apart.

## 2026-12-02 — 26post R4: Intake — the language switch on the rail, the Sent view in English, diagnosis prompts

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version).

- The English / Español switch is now on the right-hand panel of the PPD, PMD
  and PAP forms, so it stays in view as the form scrolls; switching keeps the
  answers and the place on the page.
- The Sent tab shows every form in English, as the email was sent; a form
  filled in Spanish says so above the answers.
- When Q41, Q42, Q29 or the notes name a condition that belongs in another
  question (MS in Q41 belongs in Q43), the form offers to add it there. The
  rep chooses; nothing is moved on its own. Preview asks first when a
  neurological one is left out of Q43, because the recommendation reads Q43.
- **To review:** the list of terms is a starting list, in
  `web-app/intake/script_intake.html` (`INTAKE_DX_TERMS`) — say which terms
  to add or take out.


## 2026-12-02 — 26post R3: Team Notes opens on All; handbook sections collapsed; Dept Requests on 30 days

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version).

- Team Notes lands on a new **All** tab — every rep's notes for the chosen day.
  Training, Review Candidates and Per-Rep View are where they were.
- The handbook sections for the Issue text are now a small count beside the
  word "Issue"; click it to see them.
- Dept Requests show requests sent in the last 30 days; older ones are hidden
  (not deleted) — the page says how many, and **Show all loaded** or the date
  control's *All loaded* brings them back.


## 2026-12-02 — 26post R2b: the assignment note on the request's own thread (a toggle, off)

**Nothing to set to deploy.** To try it: Manage → Admin → Config → Feature
toggles → *Spanish assignment note on the request's thread*.

- With it on, an assignee is told by a note on the request's own email
  conversation (to them only); they Reply all there and the request resolves
  when the reply reaches the Spanish inbox.
- With it off (the default), the assignment email is as R2 left it — and now
  says, either way, that a Reply all on the original email resolves a request.
- Test on one request before turning it on for the team (see the operator
  state entry).


## 2026-12-02 — 26post R2: the Spanish Inbox — resolve for a teammate, assignment mail with the request, bulk assign

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app's copy of the stylesheet changes: re-push it (`npm run
handbook:push`) when convenient — nothing on its pages looks different.

- **Managers:** Mark resolved has a **Resolved by** choice (Me by default) to
  credit a teammate; the selection bar has **Assign selected to…** — one
  email to that teammate for the lot.
- **Members:** the bar has **Claim selected**. The card's expand control now
  reads "Show the full request" under the request.
- **Assignment emails now include each request's details** (inside the org
  only). Worth telling the team: the email is no longer just a count.
- **Resolution share** shows each member's median reply time (managers see
  everyone's, a member their own); the Dashboard card shows "Your share".
- **FO-26-37 (2026-12-02):** a member is no longer SENT other members' reply
  times — on the Resolved list those rows read "resolved" instead of a time.
- The `SpanishManualResolved` tab gains an `EnteredBy` column on its next
  write.


## 2026-12-01 — 26post R1: routine mail on workdays; the India team's clock reminders off

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version); the
handbook app is not touched, and no trigger needs re-installing.

- **From the first weekend after the deploy** the scheduled digests and
  reminders are not sent on a Saturday, a Sunday or a day on the CDR Report's
  `Company Holidays` tab. The admin failure alert still is. Monday's mail
  covers the weekend: Friday's missed clock-outs, an export that fell due,
  urgent notes since Friday.
- **The India team's clock reminders are off at once** — everyone whose
  roster `PayCycle` is not `biweekly`: no in-app clock-in / clock-out
  reminder, no missed clock-out email, no line in the managers' missed-punch
  list. They still get the pay-week reminder. To bring the reminders back:
  Manage → Admin → Config → Feature toggles → *Clock reminders for the India
  team*.
- **Check once after the first weekend:** Admin → System shows no digest as
  stale on Monday morning, and the execution log of a Saturday run reads
  `not sent today (…) — weekend`.
- **Not changed:** the handbook app's own reminder emails (off unless
  `HANDBOOK_REMINDERS=on`) still follow their own trigger.


## 2026-12-01 — 26post QA-R2: who took these calls, Take next, shown names, audio removed on a schedule

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version); the
handbook app is not touched. The clean-up rides the nightly purge trigger that
is already installed, so no trigger is added and none needs re-installing.

- **Recordings already in the queue with no agent** appear under "Who took
  these calls?" as soon as the deploy is live — choose and press Set agent.
- **The audio windows are on by default** (the operator's numbers): 30 days
  after a review is marked done, 90 days after a recording was added when no
  review was finished. To change one, set Script Property
  `QA_AUDIO_KEEP_REVIEWED_DAYS` or `QA_AUDIO_KEEP_UNREVIEWED_DAYS`; `0` keeps.
- **New in the QA spreadsheet:** the `QaRecordings` tab gains a trailing
  `AudioRemovedMs` column and the `QaUploadParts` tab a trailing `Mailbox`
  column, each on its own. No new tab, no new Script Property that must be
  set.
- **One thing to check once:** the automation triggers must have been
  installed by the account that deploys the web app (the audio is in that
  account's mailbox). If the clean-up ever says recordings are "not in the
  mailbox this job runs as", run `installAutomationTriggers` signed in as the
  deploying account.
- **Automation Health** gains a row, "QA stored-audio clean-up"; it writes a
  row every night the QA store is set up, so it shows as never run only until
  the first night after the deploy.
- The editor suite gains one test (the clean-up's gate) and two cases in the
  QA gate test.

## 2026-11-30 — 26post QA-R1: call recordings without Drive, part 1 (drop in, store, play)

**One thing to set, on each project you deploy to (prod and dev):** in the
Apps Script editor press **+** beside **Services**, choose **Gmail API**,
press **Add**. (Done on the project the proof was run on, 2026-11-30.) The
repo's manifest now declares that service, so a push no longer drops it.
Then deploy Team Tools (`clasp push -f` + New version). The handbook app is
not touched. Full detail: `docs/operator-state.md`, "QA recordings dropped
into the app".

What changes for people:
- **Managers** get a drop area on QA → Recordings: drop a ZIP or audio files,
  or press "Choose files…". Each recording joins the queue as New, with its
  agent and call date filled in from the file name where it can be. The list
  under the drop area says what happened to each file. Keep the page open
  until it finishes.
- **Reviewers** see the new recordings in the queue and work them as before.
  A reviewer who is not a manager sees no drop area.
- **The deploying account's mailbox** gains a label, `QA-Recordings`, holding
  one message per 3 MB piece of each recording. They are not in the inbox.
  Do not delete or move them.
- The queue's "Dropped" column is now "Date": for a dropped-in recording it
  is the call's date; for a Drive file, as before, when it reached the folder.

Not in this part:
- **Nothing removes stored audio yet.** Recordings stay in the mailbox until
  part 2 adds the clean-up (30 days after a review is completed, 90 days for
  one nobody reviewed — the operator's choice of 2026-11-30).
- **"Take next"** — part 2.

Not verified outside the test harnesses: nothing here has run in a deployed
project. The proof (2026-11-30) covered storing, reading and removing pieces
in the mailbox; the browser-to-server leg and playback of a real recording
are first exercised by the walk in S213.

## 2026-11-24 — 26post Payor 2: the payor lookup's searches against the real tables (FO-26-3, FO-26-4)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version); the
handbook app is not touched. No sheet, tab or Script Property changes, and the
tables do not need to be uploaded again for this batch.

What a rep sees after the deploy:
- **District of Columbia.** "dc medicaid", "d.c. medicaid" and "washington dc
  medicaid" list the District's own rows first. Before, they came below plans
  that name no state and below "Traditional Medicaid in ALL Other States";
  "washington medicaid" listed the District's rows as Washington's.
- **A state in the search.** Plans that belong to another state come after the
  searched state's plans and after plans for no state. "bcbs arkansas medicaid"
  opened with a Pennsylvania plan.
- **A plan that is on no sheet.** When no plan has every word typed, a notice
  above the cards says so and gives the rule for a plan that is not listed
  (TRY). The cards under it are the nearest names. Before, "bright health"
  showed eight Aetna cards and "Showing 8 of 795 matches".
- **The count under the cards** is of plans that have every word typed ("8 of
  558", not "8 of 1,770").
- **Blank cells.** A card names the codes its plan's row leaves blank on the
  sheet ("Acceptance by code (17 · 3 blank)", and the list under the answers).
  A plan with every code blank says so on the card.

Measured on the real workbooks and left for a decision (nothing was changed):
- A lower-case "in", "or" or "me" in a search is read as a word, so "in
  medicaid" finds Wisconsin plans. "IN medicaid" and "indiana medicaid" work.
- Twelve rows on the BCBS tab are named only "medicaid" (insurer and payer ID,
  no answers). They lead a "<state> medicaid" search for their state; their
  cards now say that every code is blank.
- Cards are drawn grouped by table in the tables' order (Medicare / MA first),
  so the best match is not always the first card on screen.
- Blank cells by column, for the sheet's owner: E1161 and K0005 are blank on
  96–100% of plans, K0816 on 77% (Medicare / MA), K0837 and K0838 on 72–77%
  (Medicaid), K0841 on 82% (UHC). No data row has merged cells, so a blank is
  a blank.

## 2026-11-24 — 26post Payor 1: the payor sheet tool against the real workbooks (F39, F36)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not affected. After the deploy, **re-upload the Primary
Medicaid tab** (Admin → Config → Reference data tables): the rows at the
bottom of that tab are stored under Wyoming until you do.

- **Rows at the bottom of a by-state sheet (F39).** A plan added below the
  last state's rows used to take that state. Now it is filed by the state its
  own name begins with, and an "all other states" row is "Not state specific".
  On your Medicaid tab that moves "Washington D.C MCOs", "Florida MCOs" and
  the two "… in ALL Other States" rows out of Wyoming.
- **The preview says more.** It names the rows it filed by name, a state your
  sheet lists in two places, where the last group ends, and columns with no
  title (one line for all of them).
- **In the lookup,** "L" and "L ( 285-325 lb)" are amber and explained as
  location-based; "X ( 350 lb)" is an accept with a condition. A bare "Y" is
  still shown as written.
- **Team Metrics for reps (F36).** A rep no longer sees the team's outbound
  calls, "Handled calls" or "Talk incl. outbound". Managers see everything as
  before; a rep's own outbound calls on My Stats are unchanged.

**Things in the sheets themselves, found by the check — yours to fix or leave:**
- Primary Medicaid lists District of Columbia twice (rows 63–65 and 379–383).
- BCBS column X has no header (567 cells); it is dropped. You said it is stray.
- Medicare / MA row 26 has a date in the K0005 column.
- Rows the preview names as possibly misfiled: Medicaid row 390; UHC rows 313,
  421 and 611; five on BCBS.
- The Reimbursement Status words (Testing, Need Test, Acceptable, Rejected)
  are shown as written, with no colour or explanation.

## 2026-11-20 — Cycle 26 follow-ons after Batch 14 (FX1–FX8)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version) AND the
handbook app (`npm run handbook:push` + New version) — its copied page shell
changed with FX4.

- **A blocked copy is always on top (FX4).** When the browser blocks a copy,
  the "Copy it by hand" dialog now opens over the Reference drawer and the
  Scratchpad. Opened from the drawer it used to sit under it.
- **Search says when there are more (FX5).** A rep's Call Notes search that
  matches more than 200 notes says it is showing the newest 200 and to
  narrow by date range. It used to read "200 results".
- **The pay-period tile (FX6).** If the timesheet archive cannot be read,
  the tile on Time / PTO says hours from earlier in the period may be
  missing — the calendar beside it already did.
- **Reminders (FX8).** No visible change; the Mark done and Cancel buttons
  are wired differently.
- **After a stopped test run (FX1).** `cleanupTestData`'s log now says, for
  each setting it restored, how long ago the run stopped and — if the value
  it replaced was not the original — what that value was. If you had changed
  that setting yourself in between, that is your change: set it again.

## 2026-11-20 — Cycle 26 Batch 14: Docs and tooling (F68–F71, F73) with follow-ons (FW1–FW6)

**Nothing to set, and nothing a rep or manager will see.** Team Tools'
`Tests.js` changed, so the next `clasp push -f` carries it; no New version is
needed for this batch alone. The handbook app is not affected.

- **A stopped test run no longer loses a setting.** A test that changes a
  live Script Property (the feature toggles, the admin and manager lists, the
  archive window) now keeps a copy first. If a run is stopped or times out,
  run `cleanupTestData` — it puts every copied value back and says which.
  Until then you may see `TEST_STASH_…` properties: leave them.
- **Two new editor tests** — `suite_stashRestoresAnOverwrittenProperty` and
  `intakeFeedback_limitRefusesPastTheCap`. The run's own `Expected:` line
  has the new total.
- **Docs you may act on were wrong and are corrected:** the handbook app's
  deploy steps now sit beside Team Tools' in `.cycle/config.md`; its
  authorisation asks for four permissions, not two (it writes its own
  spreadsheet and can send reminder email); the walk-through steps that said
  "Metrics → …" now say where those tabs are (Dashboard → Stats, Dashboard →
  Spanish Inbox, Call Notes → Dept Requests).
- **CI is stricter in three places:** a handbook screen whose page fails to
  open now fails the accessibility check instead of passing unchecked; the
  intake two-card panel and the Team Training view are measured on every
  push; newer JavaScript syntax and an ungated handbook function fail a pin.

## 2026-11-20 — Cycle 26 follow-ons after Batch 13 (FV1–FV3)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not affected.

- **"Same card as Card 1" (FV1):** when the card reader offers one card as
  two suggestions — a second photo read slightly differently — the rep can
  join them. The joined suggestion marks the values the two photos
  disagreed on. A Medicare card and a plan card are never offered the
  button.
- **A limit on intake feedback (FV2):** one person can send twelve pieces of
  feedback from intake emails in an hour. Past that they read "That is a lot
  of feedback in one hour — nothing more was sent", and the AuditLog gets one
  `IntakeFeedbackLimited` row for that hour. The number is
  `INTAKE_FEEDBACK_MAX_PER_HOUR` in `00_config.js`.
- **Older browsers (FV3):** nothing changes in the app. The test suite now
  holds every page script to the 2015 level of JavaScript the code already
  uses, so newer syntax cannot slip in and blank a tool on an old browser.

## 2026-11-20 — Cycle 26 Batch 13: Intake remainder (F21, F22, F23, F67)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not affected.

- **Two insurance cards (F21):** attaching more than one card and pressing
  "Read the insurance details" now gives one suggestion per card — "Card 1",
  "Card 2" — each with its own line and its own Use as primary / secondary.
  Before, every image was merged into one line, which could put one card's
  ID beside another card's group, and a plan card removed the Medicare ID
  read from a Medicare card.
- **Feedback from Sales and PAP (F22):** the "Send feedback on this
  recommendation" button in an intake email now works for anyone signed in to
  a company account. It used to answer "Not authorized." to recipients who
  are not on the Employees sheet — which is the Sales and PAP teams. Their
  rows in the `IntakeFeedback` tab carry the address and a blank name.
- **The Intake store is kept (F23):** Storage Health said "Optional purge"
  for the Intake spreadsheet. There is no purge: submissions and feedback
  stay until deleted by hand. The row now reads "Kept — no purge exists" and
  names the `IntakeFeedback` tab. Nothing about what is stored changed.
- **Older Safari (F67):** on Safari and iOS before 16.4 the Intake tool did
  not load at all. It loads now; only the card reader is unavailable there,
  and says so.

## 2026-11-20 — Cycle 26 follow-ons after Batch 12 (FU1–FU3)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not affected.

- **Scratchpad saves and long jobs (FU2):** a pad save no longer waits on the
  project lock, so a tag rename or another long job does not make pads fail
  to save. (Batch 12 had introduced that dependency; it never shipped.)
- **A save that takes too long (FU1):** a note or Scratchpad save that has
  run for about fifty seconds stops with "Lock timeout: this save took too
  long to finish safely — nothing was written. Try again." The note stays in
  the form.
- **Expired unsaved Scratchpad text (FU3):** when text that was never saved
  passes its 24 hours in the browser and is removed, a notice now says so.

## 2026-11-20 — Cycle 26 Batch 12: Server small items (F41–F43)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not affected.

- **Dept Requests (F41):** a department mailbox's click on the resolve link
  counts as the department's response even when that mailbox is on the roster
  or the CC list (it was recorded as an untimed copy). Answering **Resolved**
  on a held reply can no longer log the answer without resolving the request.
  Two patients whose Patient & TRX say "TRX pending" are no longer folded
  together; a fold's header counts what is still open after Mark resolved.
- **Spanish inbox (F41):** a resolve that fails gives the outcome and the
  typed note back when the dialog is opened again. A refresh that finishes
  after you resolved or claimed a card no longer undoes it on screen.
- **Scratchpad (F42):** saves no longer wait on other reps' saves. A new,
  short-lived Script Property appears while a pad saves:
  `CN_SCRATCH_LEASE_<sheet id>` — like `CN_REP_LEASE_…`, never delete one by
  hand mid-shift.
- **A stuck note save (F42):** a manager action or nightly job on that rep's
  notes now stops after about eight seconds with "Lock timeout: a save to
  these call notes has not finished" instead of holding everyone's punches
  for up to a minute. Try again shortly.
- **What's new, the agent's email copy (F43):** two small fixes — the panel
  cannot show the wrong article after one is deleted; an agent whose address
  is contained in another BCC address gets their own copy again.
- **`npm run push:prod` / `push:dev` (F43):** they refuse to run while
  `web-app/.clasp.json` has uncommitted changes. Commit it first.
- **Not changed:** text that begins with an apostrophe still loses that one
  character in some cells (see the g144 note in `docs/gotchas.md`).

## 2026-11-20 — Cycle 26 follow-ons after Batch 11 (FT1–FT4)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version) and
`npm run handbook:push` (its copies of the shell and the stylesheet changed).

- **Scratchpad, a full pad (FT1):** unsaved text that has to go to a
  "Recovered text" page is no longer written over the changed page when the
  scratchpad already has ten pages. It is kept in a row at the top of the
  pad with Move to a new page, Copy it and Discard, and moves by itself when
  a page is deleted.
- **Edit Day (FT2):** picking another date with unsaved changes asks
  "Discard changes?" first; "Keep editing" puts the date back.
- **Tour (FT3):** it now waits for My Stats, Team Metrics and Training to
  finish loading too — the Stats step was still being skipped on a slow
  load.
- **No new browser storage key and no server change.**

## 2026-11-19 — Cycle 26 Batch 11: Shell and Call Notes client (F58–F63)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version) and
`npm run handbook:push` (its copies of the shell and the stylesheet changed).

- **Scratchpad (F58):** switching page while it is saving no longer loses the
  last lines typed. Unsaved text survives a reload: a notice at start-up says
  so, and opening the pad restores it. If that page was changed on another
  computer in between, the text is put on a new page called "Recovered
  text". A page that fails to open has a "Try again" button.
- **Call notes (F59):** answering "Not now" to "Restore an unsaved call
  note?" now keeps that note — it is offered again the next time Call Notes
  loads, for 24 hours.
- **Tour (F60):** it waits for a slow page instead of skipping its step, and
  no longer counts as visits in Feature usage.
- **Reminders (F61):** a "Lunch out" button on an old reminder no longer
  records a second lunch. The dialog for a call note that did not save now
  says that, not that the clipboard was blocked. Switching View as keeps the
  What's-new star and the nav badges.
- **Dialogs (F62):** the Scratchpad's New page / Delete page dialogs appear
  above the pad; Delete is the red button.
- **Three forms ask before discarding (F63):** Request Punch Adjustment,
  Edit Day and Add time off ask "Discard changes?" before Escape, Cancel or
  a click outside loses typed work.
- **Browser storage:** two new keys, `umsScratchUnsaved` and
  `umsCallNotesParkedDrafts` — unsaved text only, 24 hours.

## 2026-11-19 — Cycle 26 decisions, third round (DT1)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not touched.

- **Stats → Team (DT1):** on a range, "Handled / day" now sits directly after
  "Handled (adj.)": handled calls (answered plus connected outbound) over the
  days the rep took inbound calls, a partial day counted as its share. Hover a
  figure for what was added and the divisor. Copy table carries it as
  "Handled (adj.) / day".
- **Two things to know:** a day a rep spent only on outbound calls adds its
  calls but no day, so that rep's figure reads high. And with every optional
  column showing, the table is wider than its frame on a 1440px screen and
  scrolls sideways inside it.
- **Left as they are, by your decision:** the Confirm button stays on the pay
  statement only; no "confirm all"; no per-day figure on the Team totals; the
  Department card is not adjusted for partial days.

## 2026-11-19 — Cycle 26 follow-ons after the second round (FS1–FS3)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version);
`npm run handbook:push` keeps the handbook app's copied stylesheet in step.

- **Pay Period Close (FS1):** a time set from app activity that the rep has
  already asked to confirm says so on the card ("· rep asked to confirm"),
  with a line naming where to approve it. The request is still counted as a
  pending punch adjustment, as before.
- **PTO Balance Drift (FS2):** a refused or failed "Credit & reconcile" used
  to leave its button reading "Reconciling…"; it now reads "Credit &
  reconcile" again. Recent Activity and this card were checked for the
  bulk-failure problem fixed in FR2 — neither has a bulk action.
- **App activity (FS3):** one person can add at most forty ActivityLog rows
  in ten minutes. Real use is far below that. If it is ever reached, the
  extra rows are not kept and one `ActivityRowsLimited` row appears in the
  AuditLog and under Manage → Recent Activity, naming the person.
- **Editor suite:** one new test, `activity_rowLimitRefusesPastTheCap` (it
  writes no ActivityLog row).

## 2026-11-19 — Cycle 26 decisions, second round (DS1–DS2)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version);
`npm run handbook:push` keeps the handbook app's copied stylesheet in step.
The `PunchAdjustRequests` tab's `Action` column may now read `confirm`.

- **Reps — confirm an inferred time (DS1):** on the pay statement, a day
  whose Clock In or Clock Out a manager set from app activity has a "Confirm"
  button. It sends a request to the manager; the time stays marked Inferred
  until a manager approves. If the time is wrong the rep uses Adjust instead.
- **Managers:** the request arrives in the punch-adjustment queue (and by
  email) as "Confirm ClockIn … (set from app activity — approving keeps the
  time and clears the Inferred mark)". If the time was changed after the rep
  asked, approval is refused with the reason — deny the request.
- **Stats → Team (DS2):** a range now has "Ans / day": answered calls over
  the days the rep took calls, with a partial day counted as its share. Hover
  a figure for its divisor. Answered, Missed, % Ans and talk time are
  unchanged. A rep with under one credited day shows "—".
- **Not built, by your decision:** partial days on Day Edit and Team Punches;
  a back-fill of "amended" onto older intake notes.
- **Editor suite:** one new test, `punchAdjust_confirmRequestMovesOnlyTheMark`.

## 2026-11-19 — Cycle 26 follow-ons after the decisions (FR1–FR4)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version);
`npm run handbook:push` keeps the handbook app's copied shell and stylesheet
in step (nothing a reader sees changes).

- **Pay Period Close:** the card lists clock times set from app activity
  that nobody has confirmed yet, per pay period, each opening Day Edit. A
  period still reads "Ready to close" with such a list — the export file is
  the same either way. The Periodic summary says "· N inferred to check".
- **Bulk approve / deny:** when some requests cannot be decided, a notice
  names each one and its reason (it used to be a count in a toast).
- **Team Punches:** if today's app-activity bars could not be refreshed, the
  note under the table says how old they are.
- **Spanish Inbox:** a refresh that fails says "showing last loaded" once,
  including when the server answers with an error.

## 2026-11-19 — Cycle 26 decisions after the follow-ons (DQ1–DQ3)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app's copied stylesheet changed with it, so `npm run handbook:push`
keeps the two in step; nothing a handbook reader sees changes.

- **Managers — partial days (DQ1):** Stats → Team marks a rep who has partial
  days in the window and lists the days under the table. The figures are not
  adjusted. Reps still see only their own. **Tell call-data-reporting:** the
  handoff said "an agent sees this for their OWN numbers only"; managers in
  Team Tools now see dates and shares for their reps (never a reason — column
  D is still not read).
- **Intake count (DQ2):** amending a sent form no longer adds to "Intake".
  The amended note shows "PMD amended". Amendments sent before this deploy
  still count.
- **Day Edit — Confirm as is (DQ3):** a time saved from app activity can be
  confirmed without changing it. **The payroll export file does not change.**
  The "inferred from app activity" list beside it now shows only punches
  nobody has confirmed; confirmed ones are counted on their own line. Timesheet
  column J reads `Confirmed (app activity)` for them — leave the cell alone.
- **Editor suite:** one new test, `managerSaveDay_confirmsInferredAsIs`; the
  run prints its own Expected count.

## 2026-11-18 — Cycle 26 follow-ons after Batches 9, 10 and Partial Days (FQ1–FQ10)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not touched.

- **Stats:** the hero names the day (a Monday reads "Fri Nov 13", not
  "Yesterday"); Refresh no longer blanks the page, and a refresh that fails
  keeps what was showing; a range lists your partial days; Team has no
  "Transfers 0" on a day that is not in yet.
- **Managers:** Team Metrics names a rep whose OUTBOUND calls are logged
  under another spelling ("likely outbound name mismatch") — fix it with an
  Agent Alias Overrides row, as for inbound. The idle line under Live Status
  takes its minutes from the server's setting.
- **Admins:** Manage → Admin → System warns when a name marked on the
  Department Dashboard's Partial Days tab looks like a roster name spelled
  differently — that rep's partial days are not being applied until the
  alias row exists. The purge audit note now names the cap that was hit.
- **Faster first open:** My Stats' day totals come from the read Team
  Metrics and the hourly read-ahead already keep.

## 2026-11-18 — Cycle 26 Batch PD (Partial Days)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not touched. The first loads after the deploy read cold (the
data stamp gained a tab, so every stamped key turns over once).

- **A day marked partial on the Department Dashboard now counts as its share
  here.** For the marked rep only: the Dashboard's "on pace" line divides by
  their credited days and shows "X of Y workdays, N partial" under it (hover
  for the days and shares); the month-to-date change on Answered and Missed
  compares over the same share of days; the daily Answered and Missed trends
  on Stats mark the day. No count, total, rate or talk time changes.
- **The Reason column is never read.** Team Tools opens columns A–C of the
  `Partial Days` tab and nothing else, and writes nothing to the workbook.
- **Admin → System → CDR Report** states the tab. "No partial days marked"
  is normal until someone marks a day.
- **Worth telling the team:** a rep sees only their own partial days; the
  Department card and Team Metrics are not adjusted.
- **For call-data-reporting:** this is the ninth tab of the CDR Report that
  Team Tools reads. The tab name and columns A–C are now a two-repo contract.

## 2026-11-18 — Cycle 26 Batch 10 (Stats)

**Nothing to set.** Deploy Team Tools (`clasp push -f` + New version). The
handbook app is not touched.

- **Stats loads the outbound calls once for the team (F24).** The Outbound
  Calls tab was re-read for every rep about every five minutes while a
  Dashboard was open. It is now read once per window and kept until the CDR
  Report changes. Nothing to check, but the `getMyMetrics` executions should
  be shorter from the second one of the day.
- **"Avg talk excl. intake" can no longer read higher than the average
  (F34).** It is shown only when the timed intake forms ran longer than the
  rep's average call, with that average beside it. Reps whose forms were
  quick will no longer see the line — that is intended. An amended intake
  send is no longer counted as a timed intake call.
- **Team → Today no longer shows green zeros (F35).** Before the call report
  is in, the page says "Call data for this day is not in yet" and each rep's
  call cells are "—". The Intake column now sorts. The outbound row says
  "not in yet" / "data through MM-DD" whenever the outbound export is behind
  the call data.
- **Worth telling the team:** "—" on Team → Today means not imported yet,
  not zero.

## 2026-11-18 — Cycle 26 Batch 9 (Time Clock)

**Adds one auto-managed Script Property, nothing to set:** `ACTIVITY_LOG_FAILS`
(appears only if an activity row cannot be written). Deploy Team Tools
(`clasp push -f` + New version). The handbook app is not touched.

- **Day Edit:** the "Suggested from app activity … Apply" line waits until the
  day's punches have loaded. Before, on a slow load it could be offered over a
  punch that was about to appear, and applying replaced that punch.
- **App activity bars:** clicks and keystrokes are drawn only next to real app
  activity (a ping within about ten minutes). Counts sent for stretches with
  none are not drawn, and Day Edit says how many blocks that was. A day's
  summary keeps the same.
- **Idle chip:** timed from the rep's last click or key press, not from the
  last ten-minute ping — it could show "idle 30 min" up to ten minutes early.
  If the check cannot run, the card says so instead of showing the whole team
  idle.
- **If the activity log cannot be written** (a protected tab, a full
  workbook), Admin → System now lists it and Day Edit says activity may be
  missing; before, the day just read "No app activity recorded".
- **Pay Period Close:** "today" is yours (it was India's, a day ahead every
  afternoon), a day exactly 30 days back is still a Day Edit button, and the
  caption says "Dates in CST." rather than "Dates in IST".
- **Not visible:** a refused caller no longer waits on the app's one lock when
  punching or deciding adjustments; the nightly activity summary waits six
  hours past midnight so late counts are included.

## 2026-11-17 — Cycle 26, the second pass over the Batch 8 follow-ons

**Adds NO operator state.** Deploy BOTH apps when convenient: Team Tools
(`clasp push -f` + New version) and the handbook app (`npm run handbook:push`
+ New version). Nothing depends on the order.

- **Reference on a tablet or a half-width window (721–1023px):** one column —
  the search box and Contents, then the reader at full width. It was a 280px
  tree beside a 272px reader. From 1024px the tree is back.
- **A handbook chapter's Previous / Next cards and its "In this chapter" list**
  fit the reader's width (the cards' names were 5px wide at 800px; the list was
  two cramped columns on a phone).
- **Dark mode, all of Team Tools:** red, blue, amber and green status text —
  "Overdue", "escalated", claim pills, count pills, avatars — is a light tint
  now and reads clearly; it was darker than intended and under the 4.5:1
  accessibility line in most places. Hovering Clock Out, Approve or Clear
  shows a light tint with dark text. Light mode is unchanged.
- **Handbook app:** the "I've read this" control starts with the number of the
  section it is for.
- **Measured, not changed:** in LIGHT mode Team Tools has a lot of text under
  4.5:1 — mostly the brand green used as text on white (4.4:1), also the
  breadcrumb separators and some muted captions. The handbook app already uses
  a darker green for this. Changing Team Tools' green is a look decision, so it
  is listed for you rather than done.

## 2026-11-17 — Cycle 26, the Batch 8 follow-ons

**Adds NO operator state.** Deploy BOTH apps when convenient: the handbook app
(`npm run handbook:push` + New version) and Team Tools (`clasp push -f` + New
version) — Team Tools' part is its Reference reader (the dark-mode CRITICAL
kicker, an image inside a link). Nothing depends on the order.

- **Dark mode:** the red "CRITICAL" label on a handbook callout is legible
  (it measured 3.34:1; it passes the accessibility check now), in both apps.
- **Managers:** Team training, Mine / My team and quiz lock-outs appear even
  when Training or Profile is opened before the profile has loaded.
- **A link to a section that is not in the handbook** (a draft, a removed
  one) says so and leaves the reader where they were.
- **Listen** works after a reload while paused, and stops when the tab closes.
- **Profile** is one column up to 1040px wide.
- **Notes, bookmarks and the note-sync setting are kept per person in the
  browser.** After the deploy, the first person to open the handbook in a
  browser keeps what that browser already held (operator 2026-11-17: one
  person per browser profile); anyone else signing in to that same profile
  later starts empty and their notes stay apart. Nothing to do.
- **Open, found by the new mid-width shots:** in Team Tools → Reference at an
  800px window, the card at the end of a handbook chapter is squeezed.

## 2026-11-17 — Cycle 26 Batch 8 (the handbook page)

**Adds NO operator state that must be set.** Deploy the handbook app:
`npm run handbook:push` + New version. Team Tools' own change (its reader's
scripted scroll honours the device's reduced-motion setting) rides with its
next deploy; nothing depends on it.

- **The toolbar above a section is for the section in view** — and stays on it
  after "I've read this", Listen or a note. Before, a sign-off's own answer
  put the FIRST-opened section's unsigned button back under the reader; a
  second press signed that section too. If Team progress shows sign-offs of a
  chapter's opening section clustered seconds after another section's, that
  is this.
- **A person whose manager was unmarked can choose again**: Profile's Manager
  list is no longer emptied for them.
- **A read that failed says so** — the toolbar, Home (My reading, Due for
  you), Training, Saved — with a Try again; the Training count shows "?".
  None of them reads as "nothing" any more.
- **An unreadable changelog is an error, not "nothing to re-read".** If the KB
  spreadsheet's `ManualMeta` cell cannot be read, the toolbar, Training and My
  team say so, and the reminder run records `failed` (it used to find nobody
  overdue). Nothing to set; re-import the handbook if it persists.
- **A quiz in progress asks before it is left** — by the search, Back, the
  rail, a tab or Profile, not only by "Leave quiz".
- **A kept copy is under a banner** for as long as it shows, with Try again.
- **Note sync turned off is the account's.** The `Notes` tab gains, per reader
  who turns it off, one row whose SectionId is `sync-off`; leave it alone. A
  reader who turned sync off BEFORE this deploy on one computer while another
  still has it on is not protected until they turn it off once more.
- **At 800–1100px** the home hero is one column, and up to 1040px the results
  and home's two cards are too.
- **Display → Theme "Match my device"** follows the device live; **Reduce
  motion** reaches the in-chapter scroll.

## 2026-11-16 — Cycle 26 Batch 7 (the handbook server)

**Adds NO operator state that must be set.** Deploy the handbook app:
`npm run handbook:push` + New version. Team Tools' own change (a search option
only the handbook uses) rides with its next deploy; nothing depends on it.

- **`npm run handbook:push` needs the script id somewhere real.** The committed
  `handbook-app/.clasp.json` still holds the placeholder. Put the id in
  `handbook-app/.clasp.local.json` as `{"scriptId": "…"}` (it is gitignored)
  or in `HANDBOOK_SCRIPT_ID`, or commit it. With none, the push stops and says
  so. `npm run handbook:push -- --dry-run` shows what it would do.
- **"I've read this" is of the text on the page.** If the section changed
  after the page was opened, the sign-off is refused with "reload" and nothing
  is recorded. A page open across this deploy must be reloaded once.
- **Who is asked to read again** no longer depends on dates. Expect a one-time
  wave after the deploy: readers who signed a section before it, where the
  text has since changed and the changelog flags that section for retraining.
  This catches the people who signed the OLD text of a flagged change while
  its import was pending (the two flagged changes of late October among them).
- **A plan with an archived quiz or a removed section can finish.** The item
  shows as "No longer available" and is not counted. Archiving a quiz names
  the live plans that list it.
- **Handbook search** finds handbook sections even when many Team Tools
  Reference articles score higher for the same words.
- **"Overdue" follows the day in Chicago**, not India.
- **Limits:** 30 pieces of section feedback and 5 topic requests per reader
  per six hours; the same feedback or topic twice is recorded once; 500 synced
  notes per account.
- **Reminders (still off by default):** each run records its outcome, shown on
  Training → My team; two runs cannot overlap; the list of who was emailed
  survives a long list and a cut-off run; the link ends /exec (or is
  `HANDBOOK_URL`).
- Walk S183 on DEV.

## 2026-11-16 — Cycle 26 Batch 6 (Employee Docs integrity)

**Adds NO operator state** (three constants in `00_config.js`: the copy-email
cap, its window, the recap overlap). Deploy BOTH apps: Team Tools `clasp push
-f` + New version, and `npm run handbook:push` + New version (the handbook's
form viewer changed). No trigger reinstall.

- **Verify is green only when everything was checked.** A signed PDF whose
  file cannot be read now says "Integrity NOT verified" with the reason (it
  said "verified"). A document that is not signed yet reports a PDF mismatch
  too. A failed or incomplete verdict stays on screen until dismissed.
- **The certificate checks its own record** when it is made and prints the
  result: a Verification line, or a red "NOT VERIFIED" box with the reason.
  **Print… / Email… make no copy from an altered record**, and the copy's
  label ends "record verified" or "record NOT verified".
- **Email a copy:** "the managers" now means people who are managers on the
  roster today — the preview names anyone left out; one person can send 10
  copies, then must wait (or download and attach it); the message says the
  copy was put together on the sender's computer.
- **Issuing:** a written body with an image by web address is refused (use a
  PDF); a converted Google Doc's image placeholders are removed and counted;
  "Add box" places a field box from the keyboard.
- **Signing:** a review-only document no longer shows a Submit that fails;
  very long answers are refused together with the longest named; a written
  document's signature shows in its copy even without a signature block; the
  certificate prints the acknowledgement text of the version that was signed.
- **PDF viewer (both apps):** loaded with a checksum check from two CDNs; a
  failed load can be retried without reloading the page. **Check on DEV
  first** that a PDF document and a handbook form open — the CDN bytes could
  not be fetched from the build sandbox, so the first real load is yours.
- **Coaching recap:** covers everything since the previous recap (it could
  drop an item logged in the gap when a run fired later than the week
  before); an item logged within ten minutes of a run may appear twice.
- **Scratchpad:** Ctrl+Enter ticks the checklist item the cursor is on, or
  opens the link it is in.
- Walk S182 on DEV.

## 2026-11-16 — Cycle 26 Batch 5 (Payor lookups)

**Adds NO operator state.** Deploy: Team Tools `clasp push -f` + New version
(`handbook-app/` is untouched; no trigger reinstall).

- **The insurance lookup says which payor tables it searched.** If a table
  has not been imported (or its tab is empty), every result opens with "Not
  searched: …", and a plan that is not found is no longer called "plan not
  listed → TRY" until every table has been read. Import the tables the team
  relies on to make the line go away.
- **"TX excluded" is no longer shown on a plan that is FOR Texas.** A plan
  name containing "Non-", "except" or "not in" was read as excluding the
  state in the next column. Real exclusions ("all states other than TX")
  still rank last and are labelled.
- **Colours: green only for a plain accept.** "Accepted except HI",
  "In-Network (… only)" and the like are now amber — read the rest of the
  cell; "Cannot be accepted" is red (it was green); "No auth required" is
  neutral (it was red). Expect more amber than before.
- **The price row's payor line** shows the payor's state and table and the
  column's own label (e.g. "K0827 (451- 600) No In HI"), not just the value.
- **A card says when it was not compared with the other payor tables** (a
  search that matches many plans stops comparing after 12).
- **Reference data tables — Replace writes what the preview showed.** A page
  open across the deploy must be reloaded once before it can Replace. If the
  note or audit row cannot be written after the table went in, the import
  says so instead of "Import failed".
- **Handbook import:** the images, quizzes and forms tabs are replaced in one
  write each; a failed write leaves the previous ones in place.
- Walk S181 on DEV.

## 2026-11-13 — Cycle 26 Batch 4 (Automation health honesty)

**One new auto-managed Script Property: `PAY_WEEK_REMINDER_SENT`** (the day
and who was sent that day's pay-week reminder; nothing to set). Deploy: Team
Tools `clasp push -f` + New version (`handbook-app/` is untouched; no trigger
reinstall).

- **The health dot stops crying wolf about the PTO accrual credit.** From the
  3rd to month end it said the credit "has not run this month" although it had
  — every month. If it was that alarm that made you check whether September
  was credited, the credit itself was not at fault; `previewPtoAccruals` still
  answers the question directly.
- **A failed accrual run is reported on the 1st and 2nd** (it was held back
  to the 3rd).
- **Feature toggles and retention windows: your Save writes only what you
  changed.** A page left open no longer puts back a toggle — or a purge window
  — another admin changed. If someone changed the same retention window, the
  save is refused and says so; reload and decide. A page open across the
  deploy is asked to reload once.
- **Dashboard read-ahead:** the year-to-date card is now actually kept in the
  cache; the job no longer fails hourly where there is no CDR store or
  Transfer tab.
- **Pay-week reminder:** sent at or after 9 am Central, so a missed run no
  longer loses the reminder; turning the toggle off clears an old failure.
- **A re-onboarded admin** is no longer listed as offboarded.
- Walk S180 on DEV (two browser windows for the toggle and retention steps).

## 2026-11-13 — Cycle 26 Batch 3 (Thread replies)

**No new operator state.** Deploy: Team Tools `clasp push -f` + New version
(`handbook-app/` is untouched).

- **Spanish Inbox — the resolved reply is not sent outside the company.** When
  the request's email includes any address outside `CONFIG.ORG_EMAIL_DOMAINS`
  (the requester, Reply-To, To or Cc), the request resolves but no reply goes
  out, and the toast says so. If staff write from a domain that list does not
  hold, add it in `00_config.js`. The dialog now says the reply goes to
  everyone on the request's email.
- **A requester who replies to the "marked resolved" email** (quoting it) now
  comes back as a new, unclaimed request; their out-of-office does not.
- **Mark resolved on a request someone already answered by email** says
  "Already resolved — nothing was changed": no row, no second reply.
- **Dept Requests — the resolved reply goes on the request's own email.** On a
  thread two same-subject requests share, the other department is no longer
  told. Where that email cannot be found, no reply is sent and the person is
  told.
- **`MAIL_BCC_ALL` now receives both resolved replies** (it did not before).
- Tell the Spanish Inbox members the first three. Walk S179 on DEV.

## 2026-11-13 — Cycle 26 Batch 2 (Intake: the right patient)

**No new operator state.** Deploy: Team Tools `clasp push -f` + New version
(`handbook-app/` is untouched).

- **Amend & re-send** now asks before it replaces a form that holds another
  call's answers or insurance card images, and the amended form starts with no
  images — attach the patient's cards again if they should go with it.
- **The SSN is never kept in a draft.** It survives a switch to another tool;
  after a reload, or when a parked draft is opened, the rep enters it again
  (the toast says so). Drafts already stored are cleaned the first time the
  app opens after the deploy.
- A draft that was sent no longer stays in **Drafts** after a page reload.
- The card reader says why it failed: the download (network), a file that
  failed its safety check (tell the admin — it is also written to Admin →
  System → client errors, by file name only), or the browser.
- Tell the team the first two. Walk S178 on DEV.

## 2026-11-02 — Operator round, Batch H (Employee Docs from a PDF)

**No new operator state** (the `EmpDocFiles` tab in the HR spreadsheet creates
itself). Deploy: Team Tools `clasp push -f` + New version.

- Issue Docs → **Content: PDF file**. Choose the PDF (up to 4 MB) — e.g. the PIP
  exported from Google Docs with File → Download → PDF.
- Pick a **Box type** and drag on a page (or tap) to place a highlighted box the
  employee must fill in; name each box in the field list below. Remove one with
  its ×.
- The employee opens it in My Docs, fills the boxes on the page, and signs.
- A signed document has a **Certificate** button (reader). It shows a PDF with
  the document, the employee, the signature and every answer, plus the PDF's
  SHA-256. **Try the certificate once after the deploy** — if it says "could not
  be made into a PDF here", the domain blocks Apps Script's PDF conversion; the
  signing itself is unaffected.
- A PDF document cannot be saved as a template.

## 2026-11-02 — Operator round, Batch F (Coaching: 1-on-1s, cadence, screenshots)

**No new operator state** (three HR-store tabs create themselves — `OneOnOnes`,
`CoachingSettings`, `CoachingImages`). Deploy: Team Tools `clasp push -f` + New
version.

- Coaching → Team → **Who needs a 1-on-1** now shows each rep's **last 1-on-1**
  and **next 1-on-1**, and a **Log** button to record one (date + optional note).
- Each manager sets how often 1-on-1s fall due from the button above the board
  (default every 14 days; 0 turns the reminders off).
- A manager with reps due gets **one Needs-you item**, and the daily brief (or,
  while the brief is off, the overdue digest) lists them. Notes are never emailed.
- **Expect, on the first day:** every rep with no 1-on-1 on record is due, so
  the reminder lists the whole team until a 1-on-1 is logged for each.
- Logging coaching takes an optional **screenshot** (Add screenshot, or paste);
  the item shows a Screenshot chip to the rep and their managers.
- The team is roster column M (ManagerEmail): a rep with it blank is on nobody's
  board.

## 2026-11-02 — Operator round, Batch G (activity log: condense, then delete)

**No new operator state** (the `ActivitySummary` tab creates itself). Deploy:
Team Tools `clasp push -f` + New version.

- Each night, every finished day of app activity becomes **one row per rep**
  in a new `ActivitySummary` tab (ADP spreadsheet): first and last activity,
  active minutes, and the day's 10-minute activity map. These rows are kept.
- Raw activity pings are now kept **14 days** (was 60), and a ping is only
  ever deleted after its day has a summary row.
- Day Edit's activity strip looks the same for any day — from the summary row
  once the pings are gone — and says when a day is older than what was kept.
- The first night after the deploy condenses the existing backlog (up to the
  last 60 days).
- Do not edit or delete `ActivitySummary` rows by hand.

## 2026-11-02 — Operator round, Batch D (Dept Request follow-ups)

**No new operator state.** Deploy: Team Tools `clasp push -f` + New version.

- When there are two or more **open** requests to the same department for the
  same TRX #, they show as **one card**: the newest on top, with "3 open
  requests for this TRX · 2 follow-ups with no response".
- **Show N earlier requests** opens the others underneath. Each one still has
  its own Expand, Show reply and Mark resolved.
- The TRX # is read from the note's patient & TRX field ("TRX 47790", or the
  one long number in it). A field with no number never folds.
- Nothing is merged — the requests, their emails and their reply checks are
  unchanged.

## 2026-11-02 — Operator round, Batch E (Metrics folded away)

**No new operator state.** Deploy: Team Tools `clasp push -f` + New version.

- The **Metrics** item is gone from the sidebar and the phone's bottom nav.
- **Dashboard** now has the tabs Dashboard · **Stats** · Time / PTO · **Spanish
  Inbox**. Stats is My Stats and Team Metrics in one tab: a **Me / Team**
  switch at the top.
- **Call Notes** now has a **Dept Requests** tab (between Sent Forms and Team
  Notes).
- Every old link still works — email links, a bookmarked `?tool=metricsSpanish`,
  a refresh that lands on the last tab, a pop-out opened before the deploy.
- The answer-rate alert badge moved to the Dashboard item, and it now shows on
  the phone's bottom nav as well.

## 2026-11-02 — Operator round, Batch C (Spanish Inbox)

**No new operator state.** Deploy: Team Tools `clasp push -f` + New version.

- **Assigned to you:** a count on the Spanish Inbox tab (and the Metrics
  sidebar link / phone nav), and a toast with **Open** when someone else
  assigns you a new request while the app is open. The assignment email still
  goes out as before.
- **Resolve selected:** tick the cards, press **Resolve selected**, confirm.
  Up to 50 at a time. A request it could not resolve stays ticked and the toast
  says why.
- **Grouping:** past 15 requests, the list folds into groups by **Date
  received** or **Department**. The department comes from the department email
  list (Admin → Config) and the roster's Departments column — a sender in
  neither is "Other". Each card shows when it arrived.

## 2026-11-02 — Operator round, Batch B (email-tool tags)

**No new operator state.** Deploy: Team Tools `clasp push -f` + New version.

Sending a department email now tags its note automatically:
- **Close Order:** a tag for each reason:

  | Reason | Tag |
  |---|---|
  | Changing suppliers | `close-change-supplier` |
  | Dissatisfied with services | `close-dissatisfied` |
  | Due to cost | `close-cost` |
  | Patient deceased | `close-deceased` |
  | Insurance change | `close-insurance` |
  | No longer needed | `close-not-needed` |
  | Patient request | `close-pt-request` |
  | Other (typed) | `close-other` |

- **OOP Order** `oop-order`, **Verified Shipping** `ver-ship`, **Repeat
  Resupply** `resupply`.

The tag names live in `CONFIG.CALL_NOTES` (`CLOSE_REASON_TAGS`,
`EMAIL_TOOL_TAGS`). An archived tag is never added this way, and archiving a tag
now also stops its keyword auto-tag rule from adding it. Older notes are not
re-tagged.

## 2026-11-02 — Operator round, Batch S (the Scratchpad)

**No new operator state, and no new tab.** A page is a ROW of the rep's existing
Scratchpad tab; their current pad becomes the first page, "Notes". Deploy:
Team Tools `clasp push -f` + New version.

What reps can now do in the Scratchpad:
- Keep up to **10 named pages** (New / Rename / Delete).
- Make a **checklist** whose boxes tick.
- **Highlight** text, add a **heading**.
- Get **links** from typed URLs (Ctrl/⌘+click opens one).
- Insert the **time**.
- **Send** selected text into the open note's Issue or Resolution.
- **Find** in a page (Ctrl/⌘+F inside it).
- **Open or close the Scratchpad from any page** with Ctrl/⌘+Shift+S (listed
  in the shortcuts overlay).

## 2026-11-02 — Operator round, Batch A (Team Tools small fixes)

**No new operator state.** Deploy Team Tools (`clasp push -f` + New version),
then the handbook app too (`npm run handbook:push` + New version): its copy of
the colour tokens changed. What changed for people using the app:
- The sidebar lists **Reference above Intake**.
- The note template's "Highlight any text inside…" line is now an ⓘ tooltip on
  the template's own copy hint.
- **Scratchpad:** a colour or size picked with nothing selected applies to the
  next typing, and the resize corner is visible.
- The clock **reminders carry their punch**: Clock in, Clock out, and Lunch out
  on the Lunch reminder, one click from any page. A rest break's reminder has no
  button.
- **Spanish Inbox:** Auto-assign shows "Assigning…" until it finishes. The
  8am escalation email now covers the last 30 days only.
- **Dept Requests:** each list has its own sort order (Oldest open and Incoming:
  longest open first; My requests: newest; Recently resolved: latest resolved),
  shown on its heading. For managers the summary row is at the very top.
- The **amber buttons and chips** are a lighter amber with dark text in light
  mode.

## 2026-11-02 — Script Property consolidation (Team Tools)

The Apps Script editor's Script Properties page had stopped letting the operator
add or edit a property. Two auto-managed families made up much of the list: one
`PTO_ACCRUAL_LEDGER_<empId>` key per accruing rep, and one
`AUTOMATION_RUN_<action>` key per automation job. The PTO ledger's side copy is
now the ADP sheet's **`PtoAccrualLedger`** tab, created on the next accrual
credit or by the move. The job runs share ONE key, **`AUTOMATION_RUNS`**.
**Deploy, then once:** in the Team Tools editor, as the script owner, run
`moveLedgersOutOfScriptProperties`. Its log says how many keys of each family
moved and names any it kept and why. Nothing is lost if it never runs (both
readers still read the old keys), but the keys stay on the page until it does.
Admin → System's Script Properties line counts what is still to move.

## 2026-11-02 — the handbook app's refresh, Batch 2 (HBR2)

The section page and search results (Team Tools unchanged — the shared reader is
dressed on the handbook app's side). **No new operator state.** Deploy: `npm run
handbook:push` + New version. One new flow to know: *Didn't find it?* →
**Suggest a topic** on the handbook's search page adds a row to the KB
spreadsheet's `KbContentRequests` tab — the same queue Team Tools' Reference
shows managers — named by the reader's address.

## 2026-11-02 — the handbook app's refresh, Batch 1 (HBR1)

The handbook app takes Team Tools' frame and a new home (the plan and mockup:
`docs/design_handoff_handbook_refresh/`). **No new operator state** — the
shelf reads the KB spreadsheet's `KbViews` tab, which Team Tools already writes
and the app's `HANDBOOK_KB_SS_ID` already opens. Deploy: `npm run
handbook:push` + New version. Team Tools is unchanged. "My department" moved
from the bar to Profile; each browser keeps its choice.

## 2026-10-28 → 10-30 — the handbook app (HB1.2–HB4.1)

**A second Apps Script project** — `handbook-app/`, the handbook for every
employee — plus Team Tools changes that ride the same deploys. The standing
setup is the operator-state entry *The handbook app (`handbook-app/`, HB1.2)*;
this is what each round asked of the operator.

- **HB1.2–HB1.4:** create the project (`clasp create`), set
  `HANDBOOK_KB_SS_ID` to the KB spreadsheet, deploy for the domain. Team Tools
  New version (the shared reader moved into `shared/script_manual_render.html`;
  every Import now mirrors the search synonyms into `KbSearchConfig`).
- **HB2.1:** create the Handbook spreadsheet, set `HANDBOOK_SS_ID` and
  `HANDBOOK_ADMIN_EMAILS`; the People tab is made by the first profile.
- **HB2.2–HB2.4, HB3.2–HB3.4:** `npm run handbook:push` + New version each
  time; reminder emails stay off until `HANDBOOK_REMINDERS=on` and
  `installHandbookReminders`. HB2.4 also needs a Team Tools New version (the
  darker light-mode green on links and modal primaries).
- **HB3.1 + HB3.5:** Team Tools New version, then export + Import — the
  dialog says "Quizzes: 2 quizzes (20 questions)" once the Chapter 0 and 1
  quizzes (approved 2026-10-30) are in; §1-7.1 changed with them, so publish
  Chapter 1.
- **HB4.1:** both projects New version, then export + Import ("Forms: 2
  forms · stored") — and press **Download** once on the handbook app's Forms
  page: the Apps Script sandbox may block downloads silently, and HB4.2 depends
  on the answer.

## 2026-10-28 — handbook round: the 6.9.3 pick-up slideshow, resupply limits, company holidays

**Adds NO operator state** — deploy a New version, then **re-import
`manual.json`** (build it from `manual/` with `make_all.sh`; Check → Import →
Publish chapters 3, 6, 8, 9 and 10). Until the re-import the app shows the old
text.

- **6.9.3** — Claim Prep is Step 1 of the pick-up ticket slideshow; the
  Transaction, Selection and Ticket slides carry the field-by-field
  instructions under **Show details** below the image (printed in full), and
  the seven screenshots are cropped to the part that matters. The oxygen
  ticket's copy of the patient-search screenshot (`o2-ticket-2`) is uncropped.
- **3.3.3** — nebulizer supplies 2 a month each, the aerosol mask (A7015) 1;
  the nebulizer kit (A7004) has a photo.
- **3.5.2** — suction tubing (A7002, 8 a month) and sterile water (A4217,
  4 bottles a month — usually the 1,070 mL AquaPak; the Item Master counts
  A4217 as 500 mL per unit).
- **3.8.1** — briefs, pullups and liners share ONE Texas Medicaid limit of
  240 a month; each had read as 240 on its own. All five incontinence
  allowances confirmed against TMHP by the operator.
- **8.4.1** — the Oxygen Cylinder Stand / Rack (E1355) is removed (not in the
  Item Master).
- **9.1** — the company holidays are listed. The app's business-day
  arithmetic reads the CDR Report's **Company Holidays** tab, not the handbook:
  the tab should hold the same days, each on the weekday actually taken off.

## 2026-10-28 — app activity in Day Edit and inferred punches; distance rules judged on the drive (25post round 12 E2)

**Adds NO Script Properties to set** — a deploy (New version). Two things
appear on their own: the **ActivityLog** tab on the ADP sheet (on the first
presence ping) and the auto-managed `ROUTE_LOOKUPS_24H` counter. Two new
server reads: `managerGetDayActivity` (manager) and the route lookup inside
the eligibility check. If Apps Script asks the deployer to re-authorize after
the deploy, accept — the route lookup is the same Maps service.

- **Day Edit** shows the rep's app activity for the day as a strip of
  10-minute blocks, with "Suggested from app activity: In 7:56 AM — Apply"
  (and Out on a past day). Apply fills the time; you can still change it.
  A time saved that way is marked **Inferred (app activity)** — in the
  Timesheet tab's new column J, in Day Edit, on the team calendar and on the
  pay statement. If the rep later adjusts that punch, or an adjustment is
  approved, the mark goes.
- **The ADP export file is unchanged.** Inferred punches are listed under
  the export link and in the automated export email, so you can check them
  before uploading.
- **Area eligibility by distance now uses the drive.** If any route Google
  offers is within the limit, the item is eligible, even when the fastest
  route is longer; the card says both. The app stops looking up routes at
  8,000 in 24 hours (Google allows 10,000 a day for a Workspace account);
  past that, answers use the straight line and say so. Admin → System shows
  the count.

## 2026-10-27 — the Spanish Inbox's expanded request reads as a conversation; the call router's groups; Dept Request detail and Show reply; search marks at word starts; Sent PPD reasons and the weight reason; Dept Requests out of Needs you; the eligibility answer tidied and mapped; insurance states and aliases, image loaders, "except Hawaii" (25post rounds 8–12)

**Adds NO Script Properties** — a deploy (New version) and a handbook
re-import. Round 10 adds one read-only server endpoint, `getDeptRequestReply`; round 12 D an admin-only read, `kbSuggestPayorSynonyms`.
Round 12 B reads nothing new; fix the LocationAcceptance rows it names.

- **Expand on a Spanish Inbox request** shows the newest message on its own,
  in paragraphs, with the earlier messages of the thread folded under "N
  earlier messages in this thread", each named by sender and time. Quote
  markers, signatures, the confidentiality disclaimer and the Spanish Calls
  group's unsubscribe footer are hidden; a note says so, and Open in Gmail
  still has the full text.
- **The call router in the reference drawer** ("What did the caller say?")
  shows each group as a card under a heading with its count, a line between
  phrases, and the section each answer opens with as a small chip.
- **Re-import the handbook** after deploying: one router answer read "check
  [Fax History](peek:fig-…)"; the new `manual.json` reads "check Fax History".
- **Expand on a Dept Request** shows the call note's bold, underline and
  highlight as on the note card (it printed the `**` markers), leaves out
  blank fields instead of drawing "—" rows, and drops a Patient & TRX line that
  only repeats the card's subject.
- **Show reply on a Dept Request** (round 10): a request the hourly reply
  check has read, and each "Replies to check" card, has a **Show reply** button
  that reads the department's reply from the thread and draws it like a
  Spanish Inbox message — the reply the check judged, with who sent it and
  when. Only the sender, the receiving department and managers can open it;
  nothing is stored. Requests sent before replies were tracked say the reply is
  in the sender's Gmail. Resolving from the main card no longer turns the
  "Replies to check" card into a duplicate request card.
- **Search highlighting** (round 11): the Reference tab, the drawer and Call
  Notes search mark a search word where a word starts — "in" no longer lights
  up inside "billing". A result found only by a match inside a word ("pap" in
  "CPAP", part of a TRX) still has that match marked.
- **Intake** (round 12 A): a Sent PPD now shows why each model was
  recommended, as the email does. A heavy-duty model (a weight range like
  301–450 lbs in the Offerings sheet) recommended because of the patient's
  weight says so: "Weight 320 lbs — within this model's 301–450 lbs range".
  Only new sends carry the weight line.
- **Needs you** (round 12 E1): Department Request items are gone from the
  Dashboard's Needs you for everyone. Managers get one item, "Department
  replies running late", only while a department has at least 25% of its open
  requests past SLA and more than 3 of them; it names the departments and
  opens Dept Requests. Spanish Inbox assignments still appear.
- **OOP price & area eligibility** (round 12 B): the address line, then the
  nearest warehouse (all distances one click away). Unusable delivery-table
  rows show as one line — admins see which rows. A Queens/Brooklyn address now
  reads its borough as the city, and says so. Each item's answer puts the
  verdict first and one short line per rule under it, and the item details are
  a tidy two-column list.
- **Distance wording** (round 12 B follow-up): a distance answer reads
  "1,380.6 mi from Dallas (>100 mi)" or "12 mi from Dallas (within 100 mi)";
  only a near-the-limit yes still mentions the straight line.
- **Eligibility map** (round 12 C): under the nearest warehouse, **Show map**
  draws the address, nearby warehouses and the 100-mile ring (only when
  pressed), and **Driving route from …** opens Google Maps directions from the
  nearest warehouse. No API key or billing. If Apps Script asks the deployer to
  re-authorize after this deploy, accept — the map uses the same Maps service
  as the address lookup.
- **Insurance lookup** (round 12 D): "uhc tx" now finds "UnitedHealthcare
  Texas" and the other way round — states match by code or full name. A plan
  whose name excludes the state you typed ("all states other than TX") is
  listed last with a **TX excluded** note. Payor nicknames ride the
  **Synonyms** list (Reference → Synonyms): press **Suggest payor aliases** to
  add groups built from the payor sheet's names, check them, then **Save** —
  nothing is saved until you do.
- **Image loaders** (round 12 D): a handbook or article image that is still
  loading shows a grey box reading **Loading image…**; one that was never
  imported says **Image not imported yet**; one that failed says **Couldn't
  load this image** with a **Retry** button.
- **"except Hawaii"** (round 12 D): an Area Eligibility cell can now say
  "Open (except Hawaii)" — the item reads **No** through insurance in Hawaii and
  **Yes** out of pocket. Add it to the scooter rows after this deploy (before
  it, the app reads that cell as "cannot tell").

## 2026-10-26 — after-hours duty, D10, crutches (25post round 7)

**Adds NO Script Properties and changes no app code** — re-import the handbook
only.

- **9.1 names who covers after hours:** the on-call duty is assigned to one
  person, who is given the on-call cell phone. A new directory role,
  **After-Hours Duty Holder** (`ah-duty` in `roster.json`, currently Robin
  Choudhury), carries the name, so a change of holder is a roster edit. The
  before-the-shift checklist now says "the on-call cell phone".
- **D10:** in the standalone HTML handbook's sidebar and printed contents, the
  second half of Chapter 10 reads "10 · Billing reference" rather than a second
  "Chapter 10" (`nav_label` in `make_html.py`).
- **Crutches (E0114) leave the photo backlog** — rarely processed, and then out
  of pocket. Chapter 2's open items are now empty.
- **Three cross-references point at the sub-section they mean** (the
  cross-reference report's list, each checked by hand): the call router's
  Spanish row → 1.7.1 Inbound; 3.4's "subject to compliance" → 3.12.2 What
  each item requires; 7.1's "Scheduling and delivery" → 6.1.1 Two queues. The
  report's other nine suggestions were wrong for their link — the section's
  opening is the part meant (the 7.3 repair table, 6.9's never-promise rule,
  10.15's fee amounts) — so those links stay, and the report now lists 27.

## 2026-10-26 — the Lead Resolutions Update Tutorial in 4.6 (25post round 6)

**Adds NO Script Properties and changes no app code** — re-import the handbook
only (a deploy is needed only if round 5 is not deployed yet: the slideshow's
full-size view and the button previews ride round 5).

- **4.6 Leads with no order yet** shows the tutorial as a three-step slideshow:
  open the lead from the global search (Leads → ≈), press New Note in Lead
  View, write the note in the standard template and Submit. 4.9 links to it, so
  the handbook carries no `[PENDING]` marker and a release build passes.
  The search text, the lead rows and the lead id are pixelated.
- **Every pixelated detail in the handbook's screenshots is labelled** — a small
  italic grey "(Phone)", "(Name)", "(DOB)", "(Trx #)" on a white pill over the
  hidden field, so a reader can tell what was there and that it is not
  something the CRM shows. All 37 redacted figures (the Power note templates,
  the payment and pick-up slides, the CRM navigation shots, the delivery ticket
  and the three Lead Resolutions steps); a patient first name left readable in
  the PPD-completed note's summary is pixelated too.

## 2026-10-23 — named buttons show where they are; the full-size viewer keeps captions and slideshows (25post round 5)

**Adds NO Script Properties.** Deploy the web app FIRST (`clasp push -f`, then a
New version), THEN re-import the handbook. Imported first, the new button
mentions read as plain words until the deploy, and nothing breaks; the deploy
also lets the import check those mentions' images.

- **Buttons named in the text.** Wherever the handbook names a CRM button or
  tab that has a "where is it" screenshot — Edit Patient, Process Payment,
  Messages, the Transaction and Patient tabs, Fax History, Patient Artifacts —
  the name is dotted-underlined, and hovering it, tabbing to it or tapping it
  shows that screenshot beside the text (20 mentions across Chapters 0, 1, 4,
  5, 6, 10 and Appendix C). Escape, a scroll or a tap elsewhere hides it.
- **Full size.** An enlarged screenshot keeps its caption. A slide from a
  slideshow opens as the slideshow — its name, "2 / 4", the ‹ › buttons and
  ← / → — and closing it leaves the page's slideshow on the same slide. Every
  slide can be enlarged, whatever its size. The HTML handbook does both too.

## 2026-10-22 — handbook images at full size; Chapters 0, 5, 6, 8 and 10 content (25post round 4)

**Adds NO Script Properties.** Deploy the web app FIRST (`clasp push -f`, then a
New version), THEN re-import the handbook — as for round 3.

- **Handbook reader (app and HTML).** A screenshot wider than the reading column
  opens at full size on a click (or Enter); a small one stays as it is. Images in
  hand-written Reference articles do the same (their zoom-in cursor had no click
  behind it).
- **Handbook content.** The oxygen product photos (the cylinders on the
  table's measurements, the vendor SKU removed), the cylinders' weights, the
  connectors' A4719 and a Humidifier Adapter Tubing row; the Oxygen Instructions
  handout in 8.10; the CRM navigation screenshots in 0.3.1, 0.10 and 10.19
  (Claim Prep cropped to what it teaches); the Payment Processing Tutorial's
  screens in 10.19.3 and 10.19.4; the E0621 sling is a purchase.
  The Power note templates through Chapter 5 — the PPD, MA Education, the
  appointment reminder and F2F confirmation, Qualifications, the ATP visit, the
  PAR notes, verification, the manufacturer order and the delivery.
  Patient details in every screenshot are pixelated.

## 2026-10-19 — intake polish and the handbook reader (25post round 3)

**Adds NO Script Properties.** Deploy the web app FIRST (`clasp push -f`, then
a New version), THEN re-import the handbook (`manual/make_all.sh` → Reference →
Handbook → Check → Import → Publish): the reader must know the new slideshow
fence before 8.2.2 arrives, or it shows as a raw code block. What changes:

- **Intake.** A No attestation leads with ✗ in the email (unanswered keeps ○);
  a blank strongly recommended field is light red; the PMD/PAP preview shows
  the attached card images where the email puts them; the thumbnail's ✕ is no
  longer clipped; email card images are 340px.
- **Handbook reader (app and HTML).** A step table's word steps ("Referral",
  "Turnaround") are labels, numbered rows keep their circles; a table that fits
  keeps its header row in view under the reader bar; tutorial slideshows are a
  `{{gallery:…}}` the reader steps through (8.2.2's ticket screenshots first);
  the Service icon is a single wrench.
- **Handbook content.** The Open items tables match what is pending; D9 (the
  Messages button is along the bottom, a third of the way in); the Chapter 2, 3
  and 7 resource links; 3.12.2 is the one compliance table with HCPCS codes and
  3.12.3 is gone; the Chapter 4 Sales answers and B.1's backup; 5.11 and 4.4
  link the Payor/HCPCS Order Acceptance Sheet in print and HTML, and open the
  insurance lookup beside the call in the app (`{{lookup:insurance}}`); Sales
  escalation is the standard process (no per-department section without an
  exception); 6.6.1's delivery ticket example and 6.9.3's pick-up ticket
  slideshow (seven slides, patient details pixelated, provisional captions),
  6.16's slideshow link, and B.1's Used Equipment Sales Contact (Parth Shah).
  The live checklist is the operator's handbook checklist page.

## 2026-10-19 — intake forms and emails, pay statement edits, the idle alert (25post round 2)

**Adds NO Script Properties.** Deploy the web app (`clasp push -f`, then a New
version). One check: the CDR Report's `DO NOT EDIT!` tab has columns headed
"Sales" and "PAP" (see the operator-state entry). What changes:

- **Intake forms.** The PMD form draws the primary phone as required (it was
  drawn optional, and the secondary phone required); the progress ring counts
  required fields only; Other Notes is its own closing section; the
  attestations read amber until answered Yes, then green; empty fields show
  example text. ME and PPD Availability are a weekday × AM/PM grid with Open
  (selects every slot) plus a notes box. Insurance-card images are added at the
  bottom of the PMD/PAP form, survive Preview, and large photos are shrunk in
  the browser before sending.
- **Recipients.** The Send-to picker lists a "Sales team" and a "PAP team"
  from the CDR roster above the app users, and shows the address before
  sending.
- **Emails.** The intake emails are light blue and follow the approved mocks;
  an email without images has no images section.
- **The logged note** after an intake send uses the standard note template.
- **Manage Time.** A rep's pay statement offers managers Edit day (opens Day
  Edit, reopens after Save) and shows each adjusted day's request reason and
  status. A clocked-in rep idle 30+ minutes (no app activity, no punch,
  scheduled breaks not counted) gets an amber "idle" chip on Live Status — a
  long call with the app untouched reads the same.

## 2026-10-16 — team rollout: per-rep note saves, the email allowance (25post)

**Adds NO operator settings.** Deploy the web app (`clasp push -f`, then a New
version) outside shift hours. Two changes for a team of about ten using the app
at once:

- **A rep's note saves no longer wait on the rest of the team.** Saving,
  editing, flagging, resolving, deleting and pinning a note now hold a lease on
  that rep's own Sheet instead of the one lock every punch and note shared.
  While a save runs, its `CN_REP_LEASE_<sheetId>` Script Property exists; it
  disappears when the save ends (or after 60 seconds if the save was killed).
  Leave those entries alone. A manager action, an email send or a nightly job
  that touches that rep's notes waits for the save to finish first.
- **Admin → System → Storage inventory shows the day's email allowance** —
  recipients left today, amber at 300, red at 0, with what `MAIL_BCC_ALL` costs.

## 2026-10-16 — liveness from the first watch (25post)

**Adds NO operator settings.** Deploy the web app (`clasp push -f`, then a New
version). One auto-managed Script Property appears on the first health read,
`AUTOMATION_WATCH_SINCE`. What changes in the health email and the Admin System
tab: a digest or job that a deploy (or a setting) has only just put under
watch is not reported as "never ran" / "no run on record — the trigger may be
missing" until its own window has passed; and the monthly accrual line says
"ran on … but wrote no row this month, so its trigger is running" — with the
column-R and `previewPtoAccruals` check — when the job ran without crediting.
Neither of those lines is fixed by `installAutomationTriggers()`.

Also in this round: a **blank or unreadable AccruedThrough (column R)** no
longer skips last month for a rep who has been credited before — the run plans
from the newest credit on record and rewrites the cell. A rep with no credit
on record still seeds (the enable-time rule). Both now write a
`PtoAccrualStamp` row to the AuditLog; nothing to set.

## 2026-10-15 — the Reference search signal (cycle 25 E6)

**Adds NO operator settings.** Deploy the web app (`clasp push -f`, then a New
version); no new trigger (the purge rides the nightly diagnostics purge). Your
decisions of 2026-10-14:
- **What reps search for, without what they typed.** A search typed into
  Reference (the box or the drawer) is reduced to the terms your vocabulary
  already holds — the HCPCS codes in OopPricing, the handbook glossary, the
  auto-tag rules and the handbook's headings — and only those terms are kept,
  with no rep's name. Anything else in the search is dropped on the spot. The
  new `KbSearchSignal` tab on the KB spreadsheet appears with the first one.
- **Where to see it:** Reference's landing, as an admin, under "What people
  search for" — the last 90 days, team-wide, a term once it has been searched
  twice, those that found nothing first. Each content request also says
  "People searched for terms like …".
- **To count a word reps use,** add it as an auto-tag rule keyword (Admin →
  Config → Auto-tag rules); it is counted within the hour.

## 2026-10-15 — the visual layout gate in CI, and the cycle close-out scripted (cycle 25 E5)

**Adds NO operator settings and changes no `web-app/` file — nothing to deploy.**
- **CI now shoots part of the visual matrix** (a new `visual-layout` job): about
  two dozen screens, every tool at phone and pop-out width, in headless Chromium.
  It fails when a page scrolls sideways, runs on past its content, squeezes text
  narrower than a word, renders a loader for want of a fixture, or throws. When
  it fails, the job keeps the screenshots as a download. The full matrix is still
  run by hand before a layout deploy.
- **The cycle close-out is one command:** `node scripts/cycle-closeout.mjs
  --close --write`, as the last step of a `/reflect`. It moves the cycle's STATE
  into `.cycle/HISTORY.md`, starts a fresh STATE that keeps the open pending
  items, follow-ons and decisions, and updates PROJECT_HEALTH's standing and
  Score History from `metrics.csv`. CI fails while any of it is owed. Cycle 24's
  STATE lines, never moved, were moved by hand in this batch.

## 2026-10-15 — request triage: held replies are answered from the tab; Spanish requests escalate at 7 days (cycle 25 E4)

**Adds NO operator settings.** Deploy the web app (`clasp push -f`, then a New
version). No new trigger: the escalation digest rides the 8am daily-checks
dispatcher, so `installAutomationTriggers` does not need re-running. Your
decisions of 2026-10-15:
- **Replies to check** (Metrics → Dept Requests): when a department replies but
  the hourly check is not sure the reply finished the request, it now waits at
  the top of the tab with the reason ("the reply asks a question", "only
  acknowledges the email", …) and two buttons. **Resolved** closes it;
  **Still open** keeps it open, and the check waits for the department's next
  reply instead of asking about the same one again. Nothing on Needs you.
- **Admin → System → Dept Request reply check** shows, per rule, how often
  people overrode it in the last 90 days. The check never changes itself: if a
  rule is mostly answered Resolved, ask for that rule to change. Two new places
  in the Dept Requests spreadsheet hold this: a ReplyReason column and a
  DeptReplyReviews tab (no reply text, no patient names).
- **Spanish escalation:** a request waiting 7 days or more reads "Escalated · N
  days" on the Spanish Inbox tab and the Dashboard card, turns its claimant's
  Needs-you item overdue, and is listed in a new 8am email to managers (age,
  email or voicemail, who has it, a Gmail link — no message text). It appears
  under Email deliveries like the other digests. Tell the Spanish team.

## 2026-10-15 — the handbook loop: suggested edits reach the source, and the Log offers handbook sections (cycle 25 E3)

**Adds NO operator state** (the `suggest` kind rides the existing KbFeedback tab).
Deploy the web app (`clasp push -f`, then a New version); no trigger change. Your
decisions of 2026-10-15:
- **Suggest an edit is now its own kind.** In Reference → Review due a handbook
  section a rep suggested a change to shows a blue "suggested edit · N" chip with
  their words; "out of date" stays red. A suggestion over 500 characters is
  refused in the prompt rather than cut. Suggestions sent BEFORE this deploy were
  saved as "out of date" and still read that way.
- **Re-importing a section whose text changed counts as its review**, so the
  suggestions and flags raised before the fix close by themselves. Check says how
  many sections would count. A retitle or reorder alone does not.
- **Export feedback** (Reference → Handbook, admins): a new Google Sheet, one row
  per handbook section with the source file it comes from, its votes, comment
  count and open items. Download the Feedback tab as CSV and run
  `python3 manual/feedback_report.py <file>.csv > feedback.md` for a worklist by
  file. No rep names are exported.
- **Handbook suggestions on the Log**: after a rep types the Issue and pauses, up
  to three handbook sections appear under it; a click opens the Ctrl/⌘+K drawer at
  that section. The × turns them off for that rep (the drawer's "suggest" box is
  the same setting). The Issue text goes only to the app's own search, as the
  drawer's suggestions always did.

## 2026-10-15 — Clear Note moves to Shift; History's all-time chips say what they show (cycle 25 F23 + F35)

**Adds NO operator state.** Deploy the web app (`clasp push -f`, then a New
version); no trigger change. Both are your decisions of 2026-10-15.
- **Clear Note is Ctrl/⌘+Shift+Backspace** (F23). Ctrl+Backspace (⌥/⌘+Backspace
  on a Mac) is the system's delete-a-word key again inside the note fields; it
  used to wipe the whole form. The shortcuts sheet (?) shows the new chord. Tell
  the team — anyone who learned the old chord will now delete a word instead.
- **The History chips open the last 90 days** (F35). A quick chip's number counts
  every note you have; History shows at most 90 days at a time, so clicking a
  chip now opens the last 90 days with that filter, and when the chip counted
  more notes than the range holds, History says how many are older and points to
  Search. History also gains a **Last 90 Days** preset.

## 2026-10-15 — a pay period closes against a checklist, offboarded reps included (cycle 25 E2)

**Adds NO operator state.** Deploy the web app (`clasp push -f`, then a New
version); no trigger change.
- **Pay Period Close** is a new card under Manage Time → Periodic. For each pay
  cycle it lists, for the period that just ended and the current one, every rep
  with an open or incomplete day (no clock-out, or a clock-out with no clock-in)
  and every pending time-off or punch-adjustment request dated inside the period.
  Each open day inside the 30-day edit window is a button that opens Day Edit; an
  older one says it needs a hand-edit of the Timesheet. The Periodic summary row
  says what it found even while the group is collapsed.
- **Offboarded reps are included** (F19 — your decision: find and fix). The ADP
  export always shipped an offboarded rep's last period by employee ID; now its
  open days show here, labelled "offboarded", and Day Edit opens for them. The
  9am failure digest's open-punch line names them as offboarded too.
- The checklist informs; it never holds the export. The automated export runs as
  before.

## 2026-10-15 — automation jobs say "ran only in part", and digest deliveries are logged (cycle 25 E1)

**Adds ONE auto-provisioned tab and no Script Property.** Deploy the web app
(`clasp push -f`, then a New version). Re-running `installAutomationTriggers` is
NOT needed — no trigger was added, renamed or regrouped.
- **Run outcomes (ST2).** Every automation job now reports ok, partial or failed
  through one contract. A job that ran but skipped something — a rep Sheet that
  would not open, one of the two weekly queues, some of the sends — shows as
  "ran only in part" (a warning, amber) on Manage → Admin → System and in the
  9am failure digest, naming what it skipped; a job that did nothing shows as
  failed (red). The urgent and weekly digests that went out with an unreadable
  rep Sheet used to read clean — they now read "ran only in part". An enabled
  Timesheet archive with no Timesheet tab, which used to log and return, now
  reads failed.
- **Digest deliveries (G3).** A new **Digest deliveries** panel under Automation
  Health lists, per manager, every manager digest decision of the last 14 days:
  sent, suppressed (it rode the daily brief), failed (with the error) or nothing
  to send. The rows live in a new `DigestDeliveries` tab on the ADP spreadsheet,
  created by the first digest after the deploy; PHI-free, kept 90 days.
- **E1 follow-ups (same day): every automated email is logged**, not only the
  manager digests — the rep's end-of-day reminder, the missed clock-out reminder,
  the overdue-documents nudge, the coaching recap, the self-test failure alert and
  the client-error spike alert. The panel is now **Email deliveries**, reads as
  cards on a phone, and says when rows could not be written to the log (an
  auto-managed `DIGEST_DELIVERY_LOG_FAILS` property — delete it to reset).
- **The nightly diagnostics purge now runs every night** (it trims that tab), so
  a `DiagnosticsPurge` audit row and its Automation detail line appear on a
  deployment where they never did before. That is expected.

## 2026-10-14 — the reviewers' full handbook PDF leaves out the changelog

**Adds NO operator state.** Rebuild with `./make_packets.sh`. The full handbook
PDF in `review-packets/pdf/` no longer carries Appendix D (the changelog, about
14 pages) — it is only useful to the owner; its contents row goes too, and the
front page lists the appendices without it. The HTML handbook, the Word file and
the app keep the changelog. The chapter PDFs never had it.

## 2026-10-13 — the Policies & Procedures Handbook, and PDFs in its digital design

**Operator actions:** deploy the web app (the Reference reader's labels changed),
then **re-import** `manual.json` from a fresh `./make_all.sh` and publish — the
section titles "How to use this handbook" and "A.1 Handbook terms" changed.
- **The name.** "CSR Procedures Manual" is now **Policies & Procedures Handbook**
  everywhere a reader sees it: the Word and PDF covers and page headers, the HTML
  handbook's title and sidebar, the department guides' banner, the built file
  names (`Policies-and-Procedures-Handbook-v3.0.*`,
  `Policies-and-Procedures-Chapter-N-…`), and the app's reader (its home, chapter
  masthead, tree heading, version line, What's new and the admin's Handbook
  button). The handbook's own text says "this handbook" where it meant itself;
  "Manual Mobility" and manual wheelchairs are untouched.
  The review packets follow: their excerpts are headed "From the handbook", and
  two questions that said "the manual says" now say "the handbook says".
  The PDF and Word covers no longer show "Version v3.0 · Built (date)" (the
  owner and the classification stay), and the PDF footers, the Word page header
  and the PDF title drop "v3.0" too. The built file names still carry v3.0.
- **The review PDFs** are now printed from the HTML handbook (Chromium), so they
  match the digital design, with a cover, a linked contents page and page
  numbers; links and bookmarks work as before. The Word file and its
  LibreOffice PDF are unchanged in design.

## 2026-10-13 — one packet for Ozaire, and PDFs to send with the packets

**Adds NO operator state.** Run `./make_packets.sh` after `./make_all.sh` as before.
- **Ozaire Hawa** gets ONE packet, `Review-Packet-C5-C6-Ozaire-Hawa`: his Power
  questions, then his Field Ops questions, numbered straight through, and ONE
  closing "Anything else?" covering both chapters (with both chapters' resource
  lists). The two separate files are gone.
- **`review-packets/pdf/`** now holds the full manual's PDF and one PDF per
  reviewed chapter (2, 3, 4, 5, 6, 7 and 10), to send with each packet. Section
  numbers, the contents and web addresses are clickable, and the headings are
  the PDF's bookmarks; in a chapter PDF a section from another chapter reads
  "(in the full manual)" instead of a link to nowhere. Which to send:
  - each chapter packet → its chapter's PDF (Denials → Chapter 10);
  - April → Chapter 4; Mahesh → Chapter 6; Ozaire → Chapters 5 and 6;
  - everyone → the full manual PDF.
- The PDFs need LibreOffice (`soffice`, with Writer). Without it the step says
  so and makes nothing; export the Word files from Word or Google Docs instead.

## 2026-10-12 — overridden orders, OON w/ PA and TRY

**Adds NO operator state.** Rebuild the packets.
- **Manual Mobility:** a new open question 9 — when an order is "overridden"
  (delivered, e.g. to a facility, before the authorization is in, with Intake
  finishing the paperwork afterwards), how a CSR should read its notes, and
  whether it is allowed for a Medicare patient. Later questions renumber.
- **Field Ops:** the same question folded into question 6 (facility
  deliveries), so Ozaire's and Mahesh's packets carry it too. The automated
  texts, failed attempts and power wheelchair pick-up questions were already in
  the packet (questions 8 and 1).
- **Sales:** "OON w/ PA", similar conditions and "TRY" folded into the Payor
  Acceptance sheet question (8, ◆), so April's packet carries them.

## 2026-10-12 — the Power Roster sheet is a link

**Adds NO operator state.** The Power packet's directory question now links the
live Power Roster Google Sheet (a clickable link in the Word file) instead of
asking you to paste the sheet in before sending — nothing to do by hand. The
link lives in `manual/packets/spec.json`; if the sheet moves, change it there
and rebuild.

## 2026-10-12 — a packet per recipient

**Adds NO operator state.** `./make_packets.sh` now also writes one packet for
each recipient who has questions flagged for them (`recipients` in
`manual/packets/spec.json`); everyone else uses the chapter's packet as before.
- `Review-Packet-C4-Sales-April-Arredondo` — the three ◆ questions.
- `Review-Packet-C5-Power-Mobility-Ozaire-Hawa` — the two ◆ questions.
- `Review-Packet-C6-Field-Operations-Ozaire-Hawa` — the five ◆ questions.
- Each of those three still ends on the chapter's open "Anything else?"
  question (operator, same day).
- `Review-Packet-C6-Field-Operations-Mahesh-Patel` — the Field Ops packet
  without the ▲ after-hours questions, which are Parth Shah's.
- **Everyone else uses the chapter packet:** Parth Shah (the full Field Ops
  packet, ▲ included), Mary Carson, Rajdeep Thakar, Erica Thongvan, Ahmed
  Ramadan, Hem, Kajal, Parth Dave, Nikunj Solanki, Arnav Pan, Bhoj Bhatt and
  Monil Shah — no questions are flagged for anyone in particular there.
- A recipient's packet renumbers its questions and shows each manual excerpt
  once within itself, so a question never points at one the reader does not
  have.

## 2026-10-12 — packet excerpts trimmed

**Adds NO operator state.** Rebuild the packets. Excerpts that did not help their
question were cut to the one table row it is about, or dropped: Resupply's 3.1
(the out-of-pocket row), 3.13 (the oximetry row) and 10.10 (the coinsurance
row); Power's 10.10 (the coinsurance row); Billing's 8.4.1 and 3.7.4 (dropped),
7.3.1 (the oxygen row) and 5.8.1 (the rent-to-own row); Field Ops' 9.3 (the
power wheelchair row); Denials' 10.8 (dropped). About 14.5k characters, ~8%.

## 2026-10-12 — packet questions consolidated

**Adds NO operator state.** Rebuild the packets (`./make_packets.sh`) and
re-share every packet except Denials. No manual text changed; every ask is
kept, merged under fewer headings, so a merged statement's single "Correct, or
needs change?" line covers several facts.
- **Question counts:** Field Operations 25 → 17, Power 24 → 16, Billing 23 → 16,
  Respiratory & Resupply 21 → 12, Service 18 → 12, Manual Mobility 16 → 12,
  Sales 14 → 9; Denials unchanged.
- **Every packet's Resources question rides its "Anything else?"**
- **Power:** the directory question and the Power Roster sheet are one question;
  the paste slot now sits under the directory rows.
- The cross-packet repeats (coinsurance threshold, a new PMD within 5 years,
  bed relocation) stay as they were.

## 2026-10-12 — Billing and Denials packet changes

**Adds NO operator state.** Rebuild the packets (`./make_packets.sh`) and
re-share the Billing and Denials packets. No manual text changed: the
children's-adherence question existed only in the packet (the manual never
mentioned pediatric adherence), and the manual already says to dial the Denials
Q when the case's member is unavailable.
- **Billing:** the three oxygen questions (billing, after month 36, restart) are
  ONE question (Q2); sales tax on out-of-pocket orders is now a plain question
  with no tables; the upgrade fee question shows the three rules, the diagram
  and the waiver matrix instead of the fee table; the Texas Medicaid CPAP
  question no longer asks about children's adherence; removed "what CSRs can
  and can't promise", E0431 cylinders, the upgrade fee sheet and the new PMD
  within 5 years; new questions on the billing types and their products (10.2)
  and geographic rate variation (10.12.7); the rentals question now asks about
  the 10.14 lifecycle table, and the cost estimates question about the 10.16
  billing scenarios table (both were already quoted).
- **Denials:** Q1 now ends "If that member is unavailable, dial the Denials Q";
  removed the Claim Prep, denials-and-appeals and prior-authorization questions;
  new question on when Denials must send another PAR for an order already
  delivered.

## 2026-10-12 — the After Hours packet is dissolved

**Adds NO operator state.** Rebuild the packets (`./make_packets.sh`; the build
deletes the old `Review-Packet-C9-After-Hours` files) and re-share the Field
Operations packet. No manual text changed.
- **Chapter 9 is reviewed by the CSR manager**; Shagun Shastri is no longer a
  recipient.
- **Field Operations questions 19–23, marked ▲ for Parth Shah:** dispatch and
  response targets, the on-call team, power wheelchairs after hours, the
  escalation chain (now including the 30-minute wait per step, formerly its own
  question), and phone-first troubleshooting. The packet's "Anything else?" also
  asks what a CSR should have ready before transferring to after hours.

## 2026-10-12 — the Oxygen packet is dissolved

**Adds NO operator state.** Rebuild the packets (`./make_packets.sh`); the build
now deletes the old `Review-Packet-C8-Oxygen` files from the output folder.
Re-share the Service and Billing packets. No manual text changed.
- **Chapter 8 is reviewed by the CSR manager**, so it has no packet.
- **Billing:** the oxygen billing question now includes the $320 out-of-pocket
  conserver (ABN first) and quotes 8.5.3; the oxygen restart question now also
  covers the restart rules (breaks in need, what restarts the 36 months,
  replacement after five years).
- **Service:** concentrator servicing (the troubleshooting flowchart, weekly
  filter cleaning, the 6-monthly maintenance visit) is question 12, with the
  flowchart, just before "Troubleshooting guides".
- **Dropped:** cylinder durations (confirmed by the CSR manager) and Chapter 8's
  Resources / Anything else.

## 2026-10-12 — Field Ops and Service packet changes

**Adds NO operator state.** Rebuild the packets (`./make_packets.sh`) and
re-share the Field Operations and Service packets. No manual text changed.
- **Field Operations:** removed the Purchase Capped Rental Form and oximetry
  questions (the previous Q10 and Q12); the supplies-shipping question asks how
  the extra cost of overnight or expedited shipping is worked out; the
  patient-responsibility question now also asks whether the 6.3 "verified via
  documentation" row is right and whether a PMD delivery date in the TRX still
  differs by a few days by route (◆), and sits right after the routing question
  that shows 6.3; new questions — whether a PWC pick-up can be undone (◆), every
  situation that sends the patient an automated text or email, and how many
  failed contact or delivery attempts close an order.
- **Service:** removed the PMD-problems and ventilator questions (the previous
  Q4 and Q7); the loaner question asks in what scenarios a loaner is provided;
  new question on when we most commonly can't service and which of those can be
  done out of pocket, followed by the reworded "can no longer service" question
  (patients often call back because the suggested company couldn't help — when
  are the references likely to help?); "delivered but not received" now follows
  the routing question that shows 7.2.
- **Every packet:** a question that cites rows of a section another question
  already showed in full now points back to it too, so no manual text appears
  twice in any packet.

## 2026-10-12 — Power packet changes; Hem holds the PT Evaluation Team row

**Adds NO operator state.** Two releases:
1. **Manual release** (`./make_all.sh` → Import → Publish): Appendix B's
   directory names **Hem** as the PT Evaluation Team holder (the backup is
   marked unconfirmed). Nothing else in the manual changed.
2. **Packets** (`./make_packets.sh`): re-share the Power packet. **Before
   sending, paste the current Power Roster sheet into question 22** — the slot is
   marked; the sheet lives in the org Drive, which this build cannot read.
- **Recipients:** Hem (PT Evaluation) and Kajal added (add Kajal's role to the
  `head` line in `manual/packets/spec.json` when known).
- **Removed:** "Medicare Advantage is primary" and "Equipment answers" (the
  previous Q7–8).
- **Changed:** PT and ATP evaluations now ask when each is an insurance
  requirement and when a UMS preference; virtual ATP scheduling asks who books
  them now (likely no longer Erica Thongvan), and the ATP scheduling statement
  no longer names her; dual submission asks whether the two go in together, by
  case, or staggered on purpose; the PT/OT referral question asks how the team
  handles the gap and whether the PAK documents tell the MDO what to do; the
  standard vs complex rehab question is now PMD types (standard vs CRT, SPO vs
  MPO, and others).
- **New:** each role's daily tasks and responsibilities; the 3-day re-fax rule
  of thumb; when a virtual PT Eval or ATP visit is permissible; how long an
  appeal stays possible; out-of-pocket accessory requests and which accessories
  insurance can cover (◆ for Field Ops-Power); the Power Roster sheet.
- **Order:** the questions follow the Power process — overview, PAK,
  Qualifications, PT and ATP, authorization and appeals, timelines and
  equipment, then directory, roster, Resources and Anything else.

## 2026-10-12 — Resupply, Sales and Field Ops packet changes

**Adds NO operator state.** Rebuild the packets (`./make_packets.sh` after
`./make_all.sh`) and re-share the Respiratory & Resupply, Sales and Field
Operations packets. No manual text changed.
- **Respiratory & Resupply:** Q11 (oximetry) now asks "What is the test
  process?"; the CPAP vs APAP question asks whether the same documents justify
  either one interchangeably; the portable-oxygen-concentrator question moved to
  the Field Ops packet (Field Ops procures equipment); five new open questions —
  picking up a respiratory machine without a discontinuation prescription, what
  the Resupply Q does when a category owner is unavailable, retiring an older
  model when a newer one is stocked, a first-time PAP user's mask trial or
  change, and back-up units for every ventilator patient.
- **Sales:** the Eligibility Status question (now Q5) shows its diagram; the one-year PPD question
  also asks for any other case where Sales opens a new order on a patient with an
  existing PMD order; the PAP Q / Sales MWC Q question is gone; two new questions
  — how reps answer cost and model questions, and (for Sales Eligibility) what a
  "No" for POV on the Payor Acceptance sheet means.
- **Every packet:** an open question that cites a section another question
  already quoted now points back to it ("shown with question N") instead of
  repeating the text — the same rule closed questions already followed, in the
  Markdown and the Word copy alike — so some packets are shorter.
- **Questions reordered (operator: no excerpt repeated, rearrange if needed):**
  a follow-up question now sits directly after the question that shows its
  section, so "shown with question N" always means the one just above. This
  renumbers the Manual Mobility, Respiratory & Resupply, Sales, Power, Service,
  After Hours and Billing packets (Resources and Anything else stay last); Field
  Operations, Oxygen and Denials keep their order. Re-share from the rebuilt
  packets rather than mapping old question numbers.

## 2026-10-12 — manual and packet corrections; feedback moves into the reader bar

**Adds NO operator state.** Three releases, in this order:
1. **App deploy** (`clasp push -f` + New version) — for the reader bar.
2. **Manual release:** `./make_all.sh` → Reference → Manual → Choose File →
   `manual.json` → Check → Import → Publish. The changed sections come up (2.8,
   3.1, 3.7, 3.13, 5.2, 5.9, 6.1, 6.3 and 6.14–6.16). **§6-14 Freight deliveries
   was folded into 6.3**, so Oximetry, FAQ and Additional resources are now
   6.14–6.16 and the old `man-6-17` is gone: tick "remove sections no longer in
   the manual" when the Check offers it. No diagram changed.
3. **Packets:** `./make_packets.sh` after `./make_all.sh`.
- **Manual (operator list):** 2.8.4 BPM and 2.8.5 Heel protector are one
  sub-section, **2.8.4 Other medical devices**; 3.7 shows a "Photo to come"
  placeholder for the APAP and heated PAP tubing (replace the image in
  `manual/data/` when the photos exist); 3.1 notes that a patient with several
  respiratory machines can mix them up — ask the caller to describe it; the
  Resupply FAQ answers "more supplies than insurance allows" (out of pocket);
  5.2.2 is **Medical Assistant (MA) Education**, and the glossary's MA entry names
  that one exception; 5.9.2 no longer says full dimensions are in the Item
  Master; 6.1.2 is **Intake, Field Ops or Service?** with a first row for an
  unauthorized order (Intake); the Irving office's freight hours moved into 6.3's
  freight row.
- **Reference reader:** sections no longer end in a "Was this helpful?" row.
  Helpful, Not helpful and Suggest an edit sit in the reader bar beside Bookmark
  and Print, for the section in view; votes and suggestions are still per
  section, and a section already rated this session shows the vote pressed. On a
  phone or in the pop-out the bar's buttons take a second row.
- **Manual Mobility packet:** Q3 now carries the waiver rules, the diagram and the
  matrix; four new open questions — wheelchair cushions, "upright walker"
  referrals, knee walkers and VGM Homelink, the Hoyer lift delivery radius.

## 2026-10-12 — dark-mode print accent; review packets answer on a line

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version) for
the print fix; rebuild the packets (`./make_packets.sh` after `./make_all.sh`)
for the new answer line.
- **Dark-mode printing, the last piece:** links and accent-coloured text in a
  printout made from dark mode now print in the palette's normal (light-mode)
  accent instead of its pale dark-mode one; a manual cross-reference prints in
  the deeper accent in either mode, about 7:1 on white in every palette.
  Nothing changes on screen.
- **Review packets:** a question is answered on a fill-in line — "Correct, or
  needs change? ____" — instead of two checkboxes, so a reviewer can type the
  answer straight into the Google Doc.

## 2026-10-09 — manual reader design, Phase 8 (quick cards, card print, dark-mode print)

**Adds NO operator state.** Two releases, in this order:
1. **App deploy** (`clasp push -f` + New version) — with Phases 1–7 if they are not
   out yet.
2. **Manual release:** `./make_all.sh` → Reference → Manual → Choose File →
   `manual.json` → Check → Import → Publish. Appendix C changed (Cards 4, 5 and 8
   now carry a diagram), so those three cards come up for publishing. No diagram
   changed, so no clasp push is needed for this part.

Then check the **Word** copy's card pages by eye: a card with a diagram is
followed by the diagram's landscape page, and the next card starts a fresh page
(the structure was checked here; LibreOffice could not render the file).
- **Quick card in the chapter (M14):** each chapter's page now ends its masthead
  with its Quick Reference Card — CARD N, "Quick reference", Print card — the
  card's diagram first, then its points in two columns, the **Never** line in a
  red box. It is open by default; close it and it stays closed for that chapter.
  It shows once the whole manual has arrived (a second or two after the first
  chapter of a session), never with a wait.
- **Cards on paper (M19):** Print card (in a chapter) or the reader bar's Print
  (on an Appendix C card) prints a card as a card — the chapter colour as a band,
  two columns, one card a sheet, and the diagram on the NEXT sheet (print two-sided
  for a card with the diagram on the back). **Print all cards** on the Appendix C
  page prints every card at once. The HTML manual does the same: its print check
  now counts a diagram's back page beside each card that has one (contents + 11 cards + 3 diagram reverses).
- **Dark-mode printing (all of the app):** a printout from dark mode used to put
  near-white text on white paper, because the dark colours were set on the page
  body as well as the page itself and the print reset only reached the page. Now
  every print is ink on white, the status colours and chapter colours print in
  their light versions, and nothing changes on screen. One leftover: links in a
  dark-mode printout keep the dark mode's pale accent colour (follow-on).

## 2026-10-09 — manual reader design, Phase 7 (compact pop-out)

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version); no
re-import, no manual rebuild. Phase 8 waits for your go-ahead.
- **Pop-out and phone (M13):** the Reference side panel is now one row — the
  search box and a **Contents** button — so the reader starts near the top (in the
  pop-out it began below a tree up to 45% of the screen tall). The tree reappears
  while you type a search, for its results, and folds away when the box is empty.
- **Contents:** a dialog with a chip per chapter and appendix, the chosen chapter's
  sections (the one you are reading marked), then the rest of the library (the
  hand-written articles) — so every item is still one tap away. A chip switches
  chapters in place; a row opens the item and closes the dialog; Escape closes it.
- The reader bar's ‹ › are 44px tap targets there. Wide screens are unchanged.

## 2026-10-09 — manual reader design, Phase 6 (manual home) + the drawer's decoration

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version); no
re-import, no manual rebuild. Phases 7–8 wait for your go-ahead.
- **Manual home (M12):** the Reference landing opens with "Procedures manual" and
  its version line, then two cards — "What did the caller say?" (the call router,
  with three openers taken from the real router) and "Go to a section" (type 5.2,
  B.1 or card 5; Enter opens) — then a tile per chapter and per appendix (badge,
  name, section count, how many were updated). A tile resumes where you left off
  in that chapter, like the chapter cards. The payor and price lookups follow.
- **Your call — pop-out order:** on a wide screen the manual home comes first, as
  the handoff drew it. In the pop-out and on a phone the lookups come first (they
  are the mid-call tools; below the chapter grid they sat ~1,100px down). Say if
  you would rather have one order everywhere.
- **The Ctrl+K drawer:** a manual section opened there now shows its callout labels
  (CRITICAL / POLICY / WATCH-OUT / NOTE) and numbered step circles in its chapter
  colour, as the Reference tab does.

## 2026-10-09 — manual reader design, Phase 5 (reading trail, resume) + Phase 4's open items

**Adds NO operator state** — no Script Property and no new browser storage key (the
resume point lives inside the existing `umsKbPanel`). Deploy as usual
(`clasp push -f` + New version); no re-import, no manual rebuild. Phases 6–8 wait
for your go-ahead.
- **Reading trail (M15):** above the reader bar, "Read" and a chip for each of the
  last few sections you opened (up to five, newest last, no repeats) — each with
  its chapter badge and number; the open section is the plain end. A chip takes
  you back to that section, to the row you left from when you followed a link,
  and drops the chips after it. This replaces the single "Back to" chip, and now
  works for any jump, not only one to another chapter. The Ctrl+K drawer keeps its
  own Back, as decided.
- **Resume (M16):** opening a chapter from a chapter-level control (the Previous /
  Next chapter cards, or ‹ › across a chapter's edge) returns you to where you
  were reading in that chapter within the last week, with "Back where you left off —
  5.2.4 …", Start of chapter and dismiss. Opening a specific section (a link, a
  search hit, the tree, a section number, a trail chip) always goes where you
  asked. Only the section id and heading number are kept.
- **Fixed — amber chips in light mode:** text on the amber fill read 3.4–3.6:1 in
  light mode. A new paired colour (ink in light, the card colour in dark) now
  reads 4.96–4.98 in light and 10.5 in dark across all five palettes. It's used by
  Call Notes' Action filter chip, stale-flag badge and admin-tab badge, Coaching's
  warn chip, Intake's "Mod" chip, and the Clock's lunch chip and amber button. The
  admin badge's red variant keeps light text (5.6:1).
- **Fixed — footnotes in the Ctrl+K drawer:** a manual section opened in the drawer
  now turns its footnote numbers into the same note card as the Reference tab.

## 2026-10-09 — manual reader design, Phase 4 (footnotes, glossary, search hits) + Phase 3's found items

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version); no
re-import, no manual rebuild. Phases 5–8 wait for your go-ahead.
- **Footnotes (M17):** a footnote number in a chapter (¹, ²) is now a small
  button. Hovering, focusing or clicking it shows the note in the same card as a
  section link — "Note ¹ · 3.7 PAP" and its text — and "Go to note" jumps to it.
  Numbers restart in each sub-section, and each one finds its own note.
- **Glossary terms (M17):** a dotted glossary term opens the same card (term and
  definition), with "Go to glossary" jumping to its row on the page. This replaces
  the old hover-only bubble and works from the keyboard. (In the manual, terms are
  marked only on the Glossary page itself, as before.)
- **Search (M18):** a manual hit looks like the manual — chapter badge, number chip,
  "Manual · CSR Core", numbered sub-headings in the chapter colour, and callouts and
  step tables drawn as in the chapter; in the side list, a chapter dot and number
  column. Hand-written articles look as before. The Ctrl+K drawer shares this.
- **Fixed — a stray "—" under 42 callout labels:** where the source writes
  `**Note** — text` (dash outside the bold label), the text under the NOTE kicker
  began with a dash. It now reads cleanly; the words are unchanged.
- **Fixed — white text on other status colours** in dark mode (measured contrast
  1.4–2.8, the target is 4.5): Call Notes' Action and Review filter chips and its
  stale-flag badge, Intake's remove-image button, Metrics' alert badge, and
  Coaching's severity chips. A test now checks every themed file. Left as they
  are, on measurement: Call Notes' Clear button on hover (white already passes on
  its dark red) and the public form page (its own fixed colours, no dark mode).
- **Adapted from the handoff (the repo wins):** "Go to glossary" jumps to the
  definition on the same page rather than always opening Appendix A (a
  hand-written article's glossary lives in that article).

## 2026-10-09 — manual reader design, Phase 3 (masthead, loading, chapter cards) + Phase 2's open items

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version); no
re-import, no manual rebuild. Phases 4–8 wait for your go-ahead.
- **Chapter masthead (M9):** each chapter opens with "Procedures manual ·
  Chapter 05", its badge, its name, a line with the section count, how many
  sections were updated in the last 12 months and the manual's version, then
  "In this chapter" — every section as a link, with an Updated or Draft pill.
  The version line that sat under the chapter title moved here.
- **Loading:** a chapter not yet loaded shows its bar, masthead and the section's
  heading at once, with shimmer lines where the text will be, instead of a blank
  panel. If the load fails, the masthead stays and the error appears where the
  text would have been.
- **Chapter cards (M11):** after a chapter's last section, "Previous · Chapter 04"
  and "Next · Chapter 06" cards open the neighbouring chapter.
- **Phone / pop-out:** the reader bar's ‹ › shrink to arrows so the section title
  keeps its room (at 390px it went from about 5 letters to about 20).
- **Fixed — white text on the accent colour** (unreadable in dark mode), in six
  more places: Metrics' scope buttons, QA's main button, Coaching's main button,
  Call Notes' Training filter chip (when on), the note-reply Save and the
  manager-reply Save (on hover). A test now checks every file in the app.
- **Adapted from the handoff (the repo wins):** the loading lines use the app's
  own shimmer (`.skel`), not new grey blocks; an index row opens its section the
  ordinary way (`kbOpenItem_`, so a stale "Back to" chip clears) rather than
  `kbManualFocus_`; a one-section chapter (Glossary) has no index.

## 2026-10-09 — manual reader design, Phase 2 (reader bar, tree rows)

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version); no
re-import, no manual rebuild. Phases 3–8 wait for your go-ahead
(`.cycle/manual-reader-design-plan.md`).
- **The reader bar** (Reference → a manual chapter): one bar stays at the top of
  the reader while you scroll. It names the chapter and the section you are
  reading, and its star, Print and ‹ › buttons act on that section. ‹ › step
  section by section, then to the neighbouring chapter (labelled "Ch 06" and so
  on). A "Back to" chip sits in its own row above the bar. Bookmark and Print are
  no longer repeated on every section; an admin's Publish stays on its draft.
- **The tree:** a chapter reads "05 Power Mobility", each section a number column
  and its title, and a small blue dot marks a section updated inside the same
  window as its Updated badge (hover it for the date).
- **Fixed:** opening a section scrolled the whole app page as well as the reader,
  so the page title slid out of view (measured: 136px before this phase). With the
  bar it would have hidden the bar under the tab strip, so the reader now scrolls
  only itself. Also fixed: the deploy toast's Reload button put white text on the
  accent colour (unreadable in dark mode).
- **Adapted from the handoff (the repo wins):** the scroll-spy is one scroll
  listener rather than an IntersectionObserver (an observer could never name a
  short last section); the version line stays under the chapter title until
  Phase 3's masthead takes it; ‹ › at a chapter's edge open the neighbouring
  chapter's first section (M11's rule) rather than its last.

## 2026-10-09 — manual reader design, Phase 1 (the Claude Design handoff)

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version); the
HTML manual changes on the next `manual/make_all.sh` (no re-import: `manual.json`
does not change). The handoff, its mockup and every decision are in
`docs/design_handoff_manual_reader/` and `.cycle/manual-reader-design-plan.md`;
phases 2–8 wait for your go-ahead.
- **The reader** (Reference → a manual chapter): running text stops at a reading
  width; callouts read kicker (icon + CRITICAL / POLICY / WATCH-OUT / NOTE), title,
  body in a hairline box; two-column tables stack on a narrow reader (pop-out,
  phone, the Ctrl+K drawer); step tables show each number in a circle in the
  chapter colour with the arrow kept; HCPCS codes are chips, section links a solid
  underline, glossary terms the one dotted mark; section headings lose the coloured
  left stripe for a hairline (your M6 choice (b)), and Bookmark / Print / the
  feedback buttons are quieter.
- **The HTML manual** matches: no stripe on chapter titles or section headings.
  The Word copy keeps its stripe.
- **Fixed:** five buttons put white text on the accent colour, unreadable in dark
  mode (the Manual dialog's Import, the type toggle, Save / Publish).
- **Adapted from the handoff (the repo wins):** the callout colours use the file's
  own `--danger` names; the contrast fix covers five buttons, not two; the one
  "Critical." callout keeps its full stop without a lone "." title; a stacked table's
  label column now yields its 34% width.

## 2026-10-08 → 10-09 — manual fixes: a reviewer's change list, the Word and HTML copies, the packets

**Adds NO new Script Property.** The `manual/` changes ship by export and
import; one app file changed: the diagram partial
(`web-app/kb/script_manual_diagrams.html` — the rental timeline's Purchase row
and oxygen servicing visit, the Power ATP box), which ships by deploy.
- **Deploy** (`clasp push -f` + New version) for the diagrams, then **export and
  import** `manual.json` (Check → Import → Publish) — the order in the
  procedures-manual entry of `docs/operator-state.md`.
- **Content:** CMS billing classes checked and corrected (E0471 a capped rental;
  E0431 in the 36-month oxygen class; one paid servicing visit every 6 months
  after month 36, concentrators and transfill only); Card 1's abusive-caller
  "warn once" rule; no diagnostic charge when a fault is repaired (7.3.2); Pat.
  Resp. is the pre-delivery balance; the Spanish Queue row no longer says Direct;
  a dozen smaller corrections, each with a changelog line.
- **The Word manual** opens with a cover and a linked contents list — answer
  **Yes** when Word asks to update fields — and every diagram prints on its own
  landscape page. Check it in Word: nothing in the build environment renders a
  .docx.
- **The HTML manual** works on a phone, lands headings below the bar, finds a
  section by its old number, prints one section or the cards, and prints light
  from a dark-mode computer.
- **Review packets:** ten, the Denials packet included, rebuilt on the corrected
  text and kept brief (`manual/make_packets.sh`). Send them; Billing's answers
  settle four questions the text leaves alone (F15).
- Optional: the three resupply category owners' full names, so B.1 can again say
  every name is in full.

## 2026-10-06 → 10-08 — the manual update: the renumber, chapter colours, and the reader's follow-ups (PRs #289, #290)

**Adds NO new Script Property.** The operator's edit list
(`.cycle/manual-update-plan.md`) was applied in seven phases: the manual is
renumbered ONCE by chapter (Sales is Chapter 4; departments read "Chapter NN —
Name"), each chapter has one colour and icon (`manual/data/chapter_style.json`),
the B.1 directory is consolidated, and the review packets were written. The
reader then got faster chapter navigation (every chapter read once), the HTML
manual's look, the Power diagram's PT Eval colour and import completion
feedback. **Order matters for the renumber:** deploy first, import with "Remove
sections no longer in the manual" ticked, publish by chapter — the
procedures-manual entry of `docs/operator-state.md`.

## 2026-10-05 — cycle 24 seams round: composers ask, the suite guard closes, QA revoke

**Adds ONE operator state item:** the Script Property `SUITE_UNMARKED_OK_UNTIL`,
written only by `allowFullSuiteHere()` (see below). Deploy as usual
(`clasp push -f` + New version; `runSmokeTests()` on prod).
- **The full editor suite now REFUSES on prod** (an unmarked project).
  `runSmokeTests` is unaffected. When you mean to run `runAllTests` /
  `runAllTestsPartB` on prod, run `allowFullSuiteHere()` from the editor first —
  it opens a two-hour window. Better: stand up the DEV project and mark it
  (`INSTANCE_LABEL` + `INSTANCE_IS_PROD="false"`), where nothing is needed.
- **Tell the team:** both email composers now ask "Discard changes?" before
  Escape, the backdrop or × throws a typed email away. Keep editing changes
  nothing; Discard is today's cancel (S137).
- **QA managers:** "Revoke exemption" now revokes the period that granted it —
  a quarter's exemption reads "Revoke exemption (Q4 2026)" in a month view. If
  you revoked one from a month view before this deploy and the rep still reads
  Exempt, revoke it again.
- Health: a failed end-of-day reminder send, and a grouped job's crash, now
  reach the health dot and the failure digest by name.

## 2026-09-30 — manual search: word forms, glossary phrases, the call router (M5b)

**Adds NO operator state.** Deploy as usual (`clasp push -f` + New version).
- **Re-export and import `manual.json` once** to turn on the glossary synonyms
  ("ABN" ↔ "Advance Beneficiary Notice"): they ride the file into
  `ManualMeta`, and a file from before M5b carries none. The export prints
  "search synonyms: N glossary abbreviations".
- Search now finds a word's forms ("delivered" → "delivery"), and a caller's
  phrase ("where is my equipment") brings up the call router's answer first.
- Search reads a cached index. Anything changed in the app is seen at once; an
  edit typed straight into the KB tab shows up within five minutes.

## 2026-09-30 — the manual reader: focused previews, back to the section (M5a)

**Adds NO operator state** — no Script Property, tab or roster column. It rides
the normal deploy (`clasp push -f` + New version); there is nothing to import.
- A cross-reference preview now shows the part of the section the link is
  about, when one part clearly matches, and a click lands there.
- HCPCS codes are lookups in manual search results, the preview card and a
  manual section opened as training.
- The Ctrl/⌘+K drawer offers "Back to <section>" after a code, a link, a
  search or the router took you away; the tab offers a "Back to" chip after a
  link into another part.
- **The export prints an "xref previews" line** (how many links focus) and a
  WARNING count of unanchored links that still preview the opening.
  `node scripts/manual-xref-report.mjs --list` names them — each is a link that
  would focus if the manual source pointed it at a numbered heading. Optional;
  it never fails the export, and without Node the export says so and goes on.
- **Follow-ons, same day:** a link that names a directory contact previews that
  contact's row; the tab's "Back to" chip stays at the top as you scroll; and
  the WARNING now counts only links an anchor could fix (41 on the current
  manual — a link into a section with no numbered sub-sections shows its
  opening by design), with `--list` suggesting a sub-section for each. The
  suggestion is a word match to CHECK, not applied — and adding an anchor
  changes the number printed in the manual, so it is your call.

## 2026-09-29 — the manual import without Drive (M4-FU1..FU3)

**The first real import was blocked by the domain, not the code.** Check first
failed with Apps Script's missing-Drive-scope refusal; after removing the app's
access and re-consenting with every box ticked, it failed with **"The feature
you are attempting to use has been disabled by your domain administrator"** —
Apps Script's Drive service is switched off for this Workspace. So:
- **The Manual dialog now takes `manual.json` from your computer** (Choose File
  → Check → Import). There is no Drive link.
- **The manual's images are stored in the `ManualImages` tab** of the KB
  spreadsheet, not a Drive folder. The tab is rewritten only when an image
  changed. An existing `ManualImages` tab from the Drive design is migrated by
  the next import.
- A locked **Import** button now looks locked and says why (Import unlocks after
  a clean Check of the chosen file).
- **Other features that need Drive stay unavailable on this domain** (they fail
  the same way): the Doc/Sheet → article converter's images, paste-a-screenshot
  into an article, the KB Images folder, the embed reachability check, and QA
  recording sync/playback from a Drive folder.

**Adds NO operator state.** Ship on the ordinary `clasp push -f` + New version.

## 2026-09-29 — 22post: the manual in use, Batch M4 (+ the Pay Statement fix)

**Adds NO operator state.** No Script Property, tab or setting. NOT yet
deployed: ship on the ordinary `clasp push -f` + New version.

**What changes for the operator.**
- The manual's recent changes show on the Reference landing and in What's new
  (retraining marked). A manual change alone brings up the What's new star, and
  every rep sees its NEW accent once after the first import with recent changes.
- HCPCS codes in the manual open the Ctrl/⌘+K lookups with the code filled in.
- Cross-reference previews work from the keyboard.
- Manual sections print on their own (**Print**, **Print card**).
- Fixed the same day: a manager opening a biweekly (Philippines) rep's Pay
  Statement saw a month-long period; it now shows the rep's two-week period.

## 2026-09-29 — 22post: the manual's diagrams and images, Batch M3

**Adds one auto-created KB tab and one generated code file; no Script
Property.** The import writes `ManualImages` (key → image file) into the KB
spreadsheet and puts the images in the KB Images folder. The diagrams ship as
`web-app/kb/script_manual_diagrams.html`, which the export rewrites. NOT yet
deployed: ship on the ordinary `clasp push -f` + New version.

**After deploy.** Re-run the export (`manual.json` now carries the images,
~1.6 MB), upload it, and Check → Import. If the dialog says images are still to
upload, press Import again. From now on a changed diagram is commit + deploy.

**What changes for the operator.**
- The appendices list after Part 10.
- Diagrams draw in their sections, with Full size; images draw in place.
- A replaced image's old file goes to Drive's trash (30 days to recover).

## 2026-09-28 — 22post: the CSR Procedures Manual in Reference, Batches M1–M2

**Adds two auto-created KB tabs; no Script Property, no trigger.** The import
writes `ManualImport` (its ledger) and `ManualMeta` (the manual's version, call
router and changelog) into the KB spreadsheet on first use. Merged in PR #276;
ship on the ordinary `clasp push -f` + New version.

**After deploy.** In `manual/`, run `./make_all.sh` (Python 3.12) → upload
`manual.json` to Drive → Reference → **Manual** → paste the link → Check →
Import (the first import holds the lock longest; after hours is fine) → vet the
drafts → Publish by part → unpublish the old department guides the manual
replaces. (Images and diagrams arrived in M3 — see its entry above.) The full
procedure is the operator-state entry.

**What changes for the operator.**
- **M1** — the manual is imported from the repo as drafts and published in
  bulk, with review dates spread over the review window; blockquotes and
  callouts render in every article; nested and numbered lists render as
  written; the editor keeps an item's order; parts sort 2 before 10.
- **M2** — a manual section opens its whole part; cross-references jump and
  preview; manual sections are read-only with "Suggest an edit"; Updated
  badges; typing a section number jumps to it; the drawer's call router
  ("What did the caller say?") and "Read in context".

## 2026-09-28 — 22post: the operator's testing notes, Batches D–E

**Adds one auto-managed Script Property and a feature toggle; no migration.**
`DASH_TEAM_LAYOUTS` holds the managers' team-default Dashboard layouts (written
from the Customize panel). The `deptReplyResolve` toggle (Admin → Config →
feature toggles) is ON by default. The DeptRequests tab gains four trailing
columns (ThreadId, ReopenedAt, RepliedAt, ReplyVerdict — the header self-heals),
and the browser key `umsDashLayout` holds a rep's own layout. The reply scan
rides the existing hourly dispatcher, so `installAutomationTriggers()` is not
needed. NOT yet deployed: ship with A–C on the ordinary `clasp push -f` + New
version.

**After deploy (nothing blocks it).** Tell the departments that replying to a
request email now resolves it unless the reply asks a question. Requests sent
before the deploy carry no thread and are never resolved by reply.

**What changes for the operator.**
- **D** — Dept Requests: a department's reply resolves (or marks "Responded —
  needs a look"); Mark unresolved; a Recently resolved list; a reply counts as a
  response time; the email's Reply-To adds the deployer's mailbox.
- **E** — the Dashboard's widgets can be shown, hidden, reordered and resized
  per person, and a manager can set a team default.

## 2026-09-28 — 22post: the operator's testing notes, Batches A–C

**Adds no Script Property and no one-time migration.** Three things are new
state, all auto-managed: the Scratchpad tab's **C1** cell records the pad's
format (`html` or `text`); the browser key `umsScratchGeom` remembers where the
Scratchpad panel was left; and the ScriptCache entry
`spanish_pending_ids_v1:<days>` holds the pending Spanish thread ids (no
content, 15 minutes). NOT yet deployed: ship with the ordinary
`clasp push -f` + New version.

**One check after deploy (it does not block it).** The live-view presence rule
reads roster column E: confirm every Philippines rep's `PayCycle` is
`biweekly`. A blank or other value gets the non-Philippines rule (shown IN when
active with no clock-in).

**What changes for the operator.**
- **A** — a Close Order email needs a reason (preset or typed); Scratchpad
  buttons, instant reopen, and a drag-out selection no longer closes a modal;
  Dept Requests gains sort + date range, and managers see team-wide cards
  beside the resolution table, above the lists.
- **B** — the Scratchpad is a floating panel that does not block the form,
  with a formatting toolbar.
- **C** — a Spanish Inbox assignment emails the assignee and lands on their
  Needs-you list; reps active in the app without a clock-in show IN on the live
  views (Philippines reps: the amber "active · not clocked in").

## 2026-09-25 — Cycle 22: interface polish and the five deferred findings (Batch 9, S6, S8, S10, M6, C12)

**Adds no new Script Property. One CHANGES shape:** `DR_SLA_TARGETS` is now
working days with a `_unit: 'days'` marker (`CONFIG.CALL_NOTES.DR_SLA_DEFAULT_DAYS`
2 replaces `DR_SLA_DEFAULT_HOURS` 48). `BUILD_HASH_CACHE_KEY` /
`BUILD_HASH_CACHE_TTL_SEC` left CONFIG, and nothing reads the old ScriptCache
entry. NOT yet deployed: ship with the rest of cycle 22 on the ordinary
`clasp push -f` + New version.

**One-time operator steps after deploy (none blocks it).**
- Open Manage → Admin → Config → Dept-Request SLA targets. If it says the
  targets were set in hours, check each department's converted working-day
  value (hours ÷ 24, to the half day) and Save, which stores the new unit.
- Tell managers the Dept Request deadlines are now **2 working days** by
  default. Since 2026-08-31 they had effectively been about 5, so requests
  turn at-risk and overdue sooner the day this ships.
- Tell QA reviewers they can no longer score, finish, share or re-attribute
  their own calls; an admin can.

**What changes for the operator.**
- **Batch 9 — interface.** The Call Notes export keeps its link on screen when
  the browser blocks the new tab; the shell's shortcut keys open a proper
  dialog; Intake's copy-image fallback says what really happened; the QA
  player's keys yield to dialogs and focused buttons; Intake's reveal questions
  take arrow keys and click-again-to-clear, and Clear confirms on a filled
  form; auto-tag and department saves report what the server stored or
  refused; the reload prompt no longer fires because someone opened `/dev`.
- **S6** a reviewer cannot review their own call (admin exception). **S8** no
  page can be framed by another site (nothing embeds the app today). **S10** a
  failed quiz attempt shows the score only; per-question marks once it
  passes. **M6** SLA targets in working days. **C12** with archiving ON, a
  History, per-rep or export range that reaches the archive window says older
  notes may be in the cold archive (archiving is off by default, so nothing
  shows today).

## 2026-09-25 — Cycle 22: half days, the Needs-you list, the intake engine's reads (Batch 7, Batch 8, follow-ups)

**Adds two Script Properties, both auto-managed:** `QA_SYNC_CONTINUATION`
(the resume point of a capped QA sync) and `AUTOMATION_TRIGGER_OWNER` (who last
ran `installAutomationTriggers`). The compliance audit search also covers a new
`FormTokenVoided` row (code, nothing to set). NOT yet
deployed: ship with Batches 1–6 on the ordinary `clasp push -f` + New version.

**One-time operator steps after deploy (none blocks it).**
- Re-run `installAutomationTriggers()` once from an active manager account so
  the installer is recorded (the triggerOwner detector is silent until then).
- Open Admin → System → Intake Offerings catalog and fix any seat-type cell it
  calls unreadable (use `S`, `C`, `Solid`, `Captain`) — until then that chair is
  not recommended.
- Check on a real repeat caller that 8x8 voicemails thread in Gmail (the
  voicemail count and the newest-voicemail body assume it; a single voicemail
  reads as before either way).
- Tell managers the Punctuality page now grades a half day on HOURS WORKED.

**What changes for the operator.**
- **Batch 7 — working days.** Half-day PTO is no longer a whole day off for the
  reminders; the lunch graded is the one nearest the scheduled lunch; a
  time-off range skips company holidays and the reminders treat them as days
  off; one "today" for training; the Needs-you list refreshes after finishing,
  voiding, releasing or revoking a task. The QA sync resumes a large first walk;
  playback reads only the chunk it needs; the transfer figures read only their
  date span; a repeat caller's voicemails each stay pending until answered.
- **Batch 8 — the intake engine and the forms.** The seat cell and the weight
  answer are read by word and by first number; the Sent tab names an unreadable
  submission tab; account emails show "Not answered" apart from "No". A form
  link whose email failed is withdrawn; a positive form-retention window is at
  least the link's life + 1 day; a template keeps inserted price lines; clearing
  a training reply clears the one shown; re-attributing a shared QA recording
  unshares it; Team Training names a source it could not read.
- **Follow-ups — the half-day RULE (operator, 2026-09-25).** A half day may
  start and end at any time as long as at least 4 hours are worked: Punctuality
  grades it on hours (met / under / not known) and never on its start or lunch;
  the reminders give no break or clock-out reminders that day and nudge only
  once 4 hours can no longer fit. Also: new tasks reach the Needs-you list at
  once and in every window; the voicemail card says "2 voicemails" and expands
  to the newest; an altered Employee Doc says so when opened; an unreadable
  weight is warned on the recommendation screen; the urgent digest, the daily
  brief, an unreadable ClientErrors tab, a daily job with no run on record and
  an offboarded trigger installer all reach the health dot.

## 2026-09-23 — Cycle 22: the suite is owner-only, every write is literal text, Day Edit keeps every break (Batch 1, S2, Batch 2, follow-ons)

**Adds NO required operator state.** No Script Property, no tab, no
permission. `PunchAdjustRequests` gains a trailing `EndTime` column that adds
itself. NOT yet deployed: ship on the ordinary `clasp push -f` + New-version,
then the four blocks' walks.

**What changes for the operator.**
- **The editor suite runs only for the script owner.** Nothing changes in the
  editor; from the web app it now refuses everyone (g143, the owner-only
  entry).
- **Every write is stored as typed text.** A note starting `-`, `+`, `=` or
  `@` reads back exactly as written (g144). One OPTIONAL clean-up: Manage →
  Admin → System → **Stored formulas** → Scan stores, then put an apostrophe in
  front of each hit on a tab the app writes (the clean-up entry).
- **Day Edit shows every break.** The break a rep is on right now appears as
  an open row, and a damaged day's stray punches appear flagged. Save refuses
  until each stray is completed or removed.
- **A resume approved the next day needs the rep's finish.** The rep files it
  with Adjust → Clock Out, and it attaches to the pending resume. Without one,
  approval refuses and names why: ask for the finish, or deny.
- **The two Timesheet repair tools refuse when rows moved** mid-run. Re-run
  the dry run, then the apply.
- **Search failures no longer write the typed query to ClientErrors.** Rows
  from before this deploy may still hold one; redacting them is optional.
- **Batch 3 — nothing a rep or manager types is lost to a refresh any more.**
  An Intake Amend opens holding only the original's answers (never the rep's
  current draft). Save & Compose → External → Send clears the form for the
  next call. The Reference drawer keeps what is typed while it loads and
  forgets the last caller on reopen. History never shows one range's notes
  under another's dates. A half-written Employee Doc survives release, void
  and template changes, and a coaching reply survives filters. The Scratchpad
  keeps text typed during a save. No operator action; one visible change: a
  Save & Compose that switched to External and is then CANCELLED now undoes
  the save, like the department composer.
- **Batch 4 — Metrics and coaching verdicts read the calendar correctly.**
  The Dashboard's Yesterday card shows the last workday (Friday on a Monday),
  labelled by its date. Month to date compares against last month's same days
  of data and projects from them. Team Metrics shows "—", not a red 0%, for a
  rep with no calls (every rep on Today). Multi-day average talk time is
  weighted by calls, so every such figure moves. A day with no call data is a
  gap in the trends. A missing DQE tab reads as an error, never "no calls".
  Coaching items turn overdue on time, and a team with nothing acknowledged
  says so. Spanish auto-assign spreads requests by open claims. No operator
  action.
- **Batch 5 — the Reference eligibility lookup reads everything the operator
  wrote.** A cell with two distances is two limits; a cell with words the check
  cannot read, or an "except" in an Open note, now says "cannot tell" instead of
  answering yes. The city list accepts full state names and Ft./St./Mt.
  spellings. A street address is checked on Enter (a ZIP by itself), and a
  half-matched address is refused. A quoted price from a duplicate item row can
  be sent. **One operator check after deploy:** Manage → Admin → System →
  Reference lookups — read the "Cannot read" list (cells with extra words now
  land there; reword them) and the delivery-table header roles (e.g. a
  "Delivery City" header reads as the accepts column; rename it if that is
  wrong).
- **Batch 6 — automation health stops contradicting itself.** Manage → Admin
  → System now lists everything the health dot counts (open punches and job
  staleness included), so a red dot always has an item behind it. Job
  liveness reads a per-job run ledger (`AUTOMATION_RUN_<action>`,
  auto-managed): until each job next runs, its "last seen" row may say
  "cannot confirm", and the monthly accrual credit no longer false-alarms
  "has not run this month". **Offboarding now removes the person from
  `MANAGER_EMAILS` / `ADMIN_EMAILS`** (never a list's last entry — the toast
  says when it kept one) and records them in `OFFBOARDED_EMAILS`.
  **One-time operator check after deploy:** review both lists for anyone
  offboarded before it. A set-but-unopenable `DEPT_REQUESTS_SS_ID` now
  refuses instead of writing to the payroll sheet. Failed reads (the tag list,
  ClientErrors, the readiness checklist's health read) say "could not read".

## 2026-09-23 — Area eligibility: city rules, any-warehouse, the diagnostics panel, the vocabulary (T7–T9)

**Adds operator state in ONE tab, and it is already done.** `LocationAcceptance`
must have its headers in **row 1** and a **`Type`** column (`warehouse` /
`city`); the operator restructured it on 2026-09-22. No Script Property, no
permission, no migration. Deployed 2026-09-23 on the ordinary `clasp push -f` +
New-version.

**Why it came up.** The first T1–T6 deploy exposed a tab the reader could not
read (headers in row 2, no `Name` column). The registry came back empty with no
error, every radius rule read "cannot tell", and the message blamed the PRICING
sheet — so correct Area Eligibility cells were rewritten to `Local` to match.
That message was the defect (g142), not the sheet.

**What the operator can now write in Area Eligibility.**
- `100 miles of any warehouse` — the usual form; measured from whichever
  warehouse is nearest, so opening a warehouse needs no edit here.
- `100 miles of Dallas warehouse, 100 miles of San Antonio warehouse` — the
  NARROW form, for the technician-built items only those sites fulfil. Names
  match as WHOLE WORDS.
- `listed cities` — the `LocationAcceptance` city rows decide, for the items
  that say so (scooters). A city limit does NOT lift out of pocket.
- Two rules joined by `or`: either qualifies. If one half is unreadable the
  whole cell reads "cannot tell".

**What the operator sees.** Manage → Admin → System gained **"Reference lookups
· pricing + delivery reach"** — what the reader actually matched in both tabs,
with every unreadable eligibility value named beside its cell. The rep's own
eligibility panel now names a tab it could not read, and any dropped warehouse
row, and a warehouse the table cannot place makes an over-limit answer "cannot
tell" rather than "no".

**The vocabulary (T9).** `OON` and `OUT-OF-NETWORK` are the same red refusal;
`OON w/ PA` and `Out-of-Network Benefits` are amber with their own
explanations; `Plan Specific` is defined. `K0821/23/16` now reads as
K0821/K0823/K0816 — other shorthands (a range, a fragment beside two codes)
still show as "not matched". **`Hawaii only`** (the item can only be provided
in Hawaii with that plan) and **`MDX Hawaii`** (an HMO/IPA in Hawaii
coordinating care for Medicare Advantage members) were defined the same day
(T10), so every toned value in the live sheet now explains itself.

## 2026-09-22 — the Reference legibility round (T1–T6)

**Adds NO operator state.** Deployed 2026-09-22; `runAllTests` came back green
with one skip, matching the registration count the run derives. The lookup band no longer
loses what a rep is typing when the landing refreshes; the acceptance legend is
a popover and each value explains itself; a payor's code columns are named from
the pricing tab (the payor × item join); the lookups are keyboard-walkable and
a price can be copied; an agreeing verdict pair collapses to one row. **Every
copy button in the app now says so when the clipboard is blocked** (T5) —
previously seven of them reported success they had not achieved, including the
Call Notes save path, whose clipboard a rep pastes into the patient record.

## 2026-09-18 (R) — Reference: the price and eligibility lookups became one panel

**Adds NO operator state.** No Script Property, no sheet, no tab, no new
permission, no migration. The `OopPricing` and `LocationAcceptance` tabs are
read exactly as before. Ships on the ordinary `clasp push -f` + New-version
deploy.

**What the operator sees.** The Reference landing had three stacked lookups,
which pushed Bookmarks, Recently viewed, Most used and Review due below the
fold. It now has two side by side: **Insurance lookup** on the left,
**OOP price & area eligibility** on the right. The Ctrl/⌘+K drawer carries the
same two, stacked, as before.

The merged panel takes an **Item** and an optional **Address or ZIP**. An item
alone answers with prices and no verdicts; adding an address upgrades those same
rows in place with the two verdicts. A blank item with an address filled still
lists everything, as the eligibility check always did.

**One defect this fixes was live.** For the working day between the 2026-09-16
round and this one, the eligibility check showed only the FIRST price column for
each item — on the real sheet, the pick-up total. An item with pick-up /
with-shipping / with-tech-delivery prices answered a delivery question with the
collect-in-person number and hid the other two. It did not show on the
post-deploy check because the item tried had a single price. The eligibility
rows now show every priced column, labelled, exactly as the price lookup does.

**And one thing that now behaves better than before.** If the address service is
unreachable or the address will not resolve, the panel no longer goes blank: the
prices still render, under a warn-toned line reading "No eligibility verdict —"
followed by the reason the server gave. No verdict is shown when nothing was
checked. With the Item box empty there is nothing to fall back to, so that case
stays a plain error.

**To walk it:** S112, whose Reference steps were rewritten for the one panel,
and S73, which now covers the band at phone width and the field pair in the
drawer on a wide screen.

## 2026-09-18 (after the merge) — the first full editor run of the integration tier

**Adds NO operator state.** Nothing in this round changes a Script Property, a
sheet, a tab or a deploy step, and no production code was touched.

**What happened.** The operator ran `runAllTestsPartA` and `runAllTestsPartB`
against the deployed project. Part A was clean; Part B reported one failure of
122, with the expected-registration line matching, so the suite itself was
intact. This was the first time the integration tier has ever run against the
deployed project, which is the gap cycle 19's reflection named and which let
F-01's red pin count as green.

**The one failure was a test defect, not a product defect.**
`accrualReconcile_topsUpLateData` expected one rep topped up and got zero. An
earlier test in the same execution credits the same test employee for the same
month and clears only the Timesheet afterwards; the AuditLog is append-only and
only swept at the end of the suite, and the accrual ledger reads the HIGHEST
hours per employee and month. So the reconcile test measured the earlier test's
credit instead of its own. The accrual code is unchanged and correct: that
high-water mark is what stops a credited month being credited twice.

**What an operator should take from it.** Nothing about PTO balances is in
doubt. The accrual job, its reconcile pass and its ledger behaved exactly as
designed throughout. The ONLY thing that was wrong was a test's starting
assumption. If you had been about to hand-check a rep's balance because of this
failure, you do not need to.

**One thing to re-run.** After the next `clasp push -f`, run
`runAllTestsPartB` once more. Expect that test to pass and the other 121 to be
unaffected, since only that one test body changed.

## 2026-09-18 (final) — Batch 7 of the cycle-20 scan: test and docs hygiene

**Adds NO operator state.** No Script Property, no sheet, no tab, no migration,
no deploy step beyond the usual push and New version. Two things an operator
will nevertheless SEE after the deploy, and one number in the docs that moved.

**The manager live-status sparkline gained a third bar.** A day the server
could not measure — the rep is still clocked in at the moment you open the
page, or one of their stamps would not parse — now draws as a hatched
full-height bar reading "no data" instead of the flat zero bar it used to
share with a genuine day off. The total under the bars counts only the days it
could measure and carries a `·N?` suffix saying how many it could not. Nothing
about the underlying punches changed; the card had been reporting "0 hours
worked" about days it had no hours for.

**The Spanish Inbox stats card counts voicemails now, so its numbers move.**
8x8 mails each member's individual inbox rather than the group address, so the
card had been counting none of them while the list directly below it folded
them in — four pending cards under a card that said three, every day. Resolved,
Pending, Avg time and Median all step as a result, and the step appears
immediately rather than after the cache TTL because the payload change bumped
the cache key. The head note now names how many voicemails are in the figures
and how many short ones the duration gate hid, and it says "voicemails not
counted — fold not configured" rather than a zero when `SPANISH_VM_SENDER` and
`SPANISH_VM_SUBJECT_FILTER` are unset. **If you have been watching
`vmSuppressed`, expect it to tick up:** the gate now runs before the resolution
check, so it counts a short voicemail even when someone later resolved it, and
its meaning is "hang-ups hidden from both surfaces".

**"Manager-gated" was wrong in twenty-one places, and the endpoint count with
it.** Nineteen endpoints that the docs described as manager-gated in fact
enforce `isAdmin`: every Admin-tab surface — Storage Health, Automation Health,
Deploy readiness, the retention and feature-flag saves, the department-email and
tax-rate saves, the tag taxonomy and its rename/merge/archive actions, the
compliance audit search, the KB Doc converter. **A manager who is not also in
`ADMIN_EMAILS` is refused by all of them.** That matters when sizing
`ADMIN_EMAILS`, which is what INV-31 is read for. In the same pass the
"Manager-gated endpoints" figure in the running-totals block went from 61 to 95,
because it had been counting one refusal message and missing every endpoint
gated by `assertManagerCaller_` — the trigger handlers among them — and a new
row was added for the QA tier. The figures are derived from the code in three
families now, so none of them can drift again.

Nothing else here reaches an operator: the linter stopped pre-approving six
Google advanced services the project does not enable, a test seam moved out of
production code, the CDR metrics cache stopped leaking between fixture runs and
real reads on the dev instance, the queue-inventory panel stopped warning
"possibly incomplete" on every run, and four test pins were rewritten to check
the behaviour they were named for.

## 2026-09-18 (last) — Batch 6 of the cycle-20 scan: shell, accessibility and copy

Adds NO Script Property and no sheet change; every fix is client-side. What an
operator notices after the push + New version: (1) when the app fails to load,
the **Retry** button on the "Couldn't Load" screen actually reloads the app —
it used to refetch the sandboxed inner frame and paint blank, so the only way
out was the browser's own reload; (2) the five Time Clock dialogs (Adjust, Day
Detail, Day Edit, Export, Manager Time-Off) and the Call Notes shortcuts
dialog now move focus into themselves on open and hand it back to the button
you pressed on close — keyboard users stop landing at the top of the page
after every close; (3) **Manage → Admin → Overview's KPI strip now reports the
TEAM**: the first cell is every enrolled rep's notes all-time (expect a much
larger number than the week-of-your-own-notes it used to show) and Unresolved
is the cross-rep count, with each cell captioned with its own scope; if a rep's
Notes Sheet cannot be read it says `≥ N` rather than a confident total; (4) the
**ADP export dialog stays open** on success and shows an "Open the export
sheet" link — if your browser blocks the new tab the URL is still there, where
before it was lost and you had to regenerate; (5) pressing **Pop out** with
pop-ups blocked now tells you so and names the remedy (it was silent); (6) on
the public form, the five collapsible sections announce whether they are open;
(7) the Reference drawer announces itself and returns focus to the field you
opened it from; (8) two labels stopped lying — the quick-chip row says "all
time" (its counts always did) and a training thread you read as a manager says
"Rep", not "You". Registrations unchanged at 337.

## 2026-09-18 (later still) — Batch 5 of the cycle-20 scan: access boundary and data integrity

Adds NO Script Property you must set, but makes ONE worth setting visible.
What an operator notices after the push + New version: (1) Manage → Admin →
System's Storage inventory gains a **Dept Requests (PHI-adjacent)** row, and
it WARNS while `DEPT_REQUESTS_SS_ID` is unset — the tracker's rows have named
a patient since 2026-09-10 (the `PatientTrx` column) and by default they sit
on the ADP/payroll sheet; set the property to the Intake spreadsheet's id to
move new rows onto the PHI store (existing rows stay put, and nothing reads
them afterwards, so move or leave them as you prefer); (2) QA: attributing a
recording now stores the agent's roster ID beside the name, and My Reviews
matches on that — if two roster rows share a name, attribution stores no id
and neither agent sees the review, which is the point; re-attribute anything
shared before this deploy whose agent's name is duplicated; (3) the QA
coverage table's Grant/Revoke exemption buttons work for an agent whose name
carries an apostrophe (they threw silently before); (4) a tag rename or merge
that cannot open a rep's Notes Sheet now says so — a warning naming the rep,
and `skipped=<n> (<ids>)` in the audit row — instead of reporting success
while that rep's notes keep the old tag; (5) an Employee Doc with no integrity
hash on record (a hand-entered row, never an app-issued one) is REFUSED at
signing with the reason, and Verify says "Integrity NOT verified" instead of a
reassuring "legacy row" note; (6) an OopPricing Area Eligibility cell that
names a state beside a radius ("TX, 100 miles of Dallas") reads UNKNOWN in the
diagnostics — split the cell, or accept unknown; a warehouse's own state
("100 miles of the Dallas TX warehouse") is unaffected; (7) intake emails are
unchanged for an English completion — the labels now come from the server, so
a Spanish completion is English whatever the client sends. Registrations
unchanged at 337.

## 2026-09-18 (later) — Batch 4 of the cycle-20 scan: automation liveness and accrual diagnostics

Adds NO Script Property to set and no sheet change; three auto-managed
properties grow. What an operator notices after the push + New version: (1)
Manage → Admin → System → Automation detail lists three more heartbeats —
"Daily missed-punch alerts" (8am), "Daily ADP export check" (12pm) and
"Automation-health failure digest" (9am) — reading "no heartbeat recorded yet"
until each has run once, then stale past 26h; a dead trigger for any of them
is now a finding, and a payroll export that silently never went out is no
longer possible without one; (2) a stamped job failure on the Admin card shows
its MESSAGE (every one had read "unknown error"); (3) a rep credited for two
or more months at once gets one `PtoAccrualCredit` row per month, and the
balance moves by exactly what `previewPtoAccruals` predicted; (4) switching
`enablePtoTracking` off no longer leaves last month's shortfall alarming; (5)
a fresh deployment's team calendar renders before the first time-off request;
(6) a killed test run no longer leaves a test address in `MANAGER_EMAILS` or
TEST_ rows on the DeptRequests / ClientErrors tabs — `cleanupTestData` sweeps
both by key. Registrations unchanged at 337. Walk S107 once with a rep two
months behind, and S9 to see the heartbeat land.

## 2026-09-18 — Batch 3 of the cycle-20 scan (H1/H2 follow-through), the editor-test fix, and cycle 19's last reflection

Adds NO Script Property and no sheet change. What an operator notices after
the push + New version: (1) both Metrics heroes say where the answer target
comes from — "target 92% · from the Dashboard Standards tab" — and when there
is none, WHY (a missing row in muted text; an unreadable tab as a warning);
(2) Manage → Admin → System's CDR Report row gained a chevron whose detail
states which holiday calendar and which answer standard are LIVE, with a
finding for every fallback state — on a normal deployment two more ok facts,
otherwise the first place a federal-list fallback or a missing standard has
ever been visible; (3) a standard published WITHOUT an Amber Band tones one
point under the target RED on the team table and the Dashboard card alike
(the card used to say amber); (4) the manager sidebar badge now judges the
previous WORKDAY — it can fire on a Monday (Friday's rate) and the morning
after a holiday, two mornings it was silent — and its tooltip names the
Dashboard Standards target instead of a literal 85; (5) a window with nothing
answered or missed shows a dash, not 0%; (6) the time-off legend, conflict
card and manager chips read "Company holiday". Registrations unchanged at 337;
one editor test corrected (`test_teamBenchmark_subtractsPublishedExcludes`
expected 85.7 where the formula has rounded whole since H2 — it had never
run). Walk S111 step 5 and S110 step 5 (the two new findings) with the batch.
Cycle 19 is fully reflected (`19-e`: the H1–H3 round, net 5 − 2 = 3 — the two
new failure modes H2 shipped are exactly what this batch closed).

## 2026-09-17 (later still) — the cycle-20 /broad-scan, Batches 1 and 2

Adds NO Script Property and no sheet change. Fourteen fixes from the scan, all
in code; what an operator notices after the push + New version: (1) a quoted
price SENDS again from the external composer on the real `OopPricing` sheet
(every quoted send had been refused as "no longer lists" since OOP-C, because
the verifier still keyed column A); (2) the eligibility check finds an item by
NAME; (3) the Scheduled-reminders and Scratchpad modals CLOSE (Close, Escape,
backdrop had all been dead since 2026-09-02); (4) an equal Clock In / Clock
Out is zero hours, not a 24-hour day — run the sheet doctor once and read
"inverted pairs" for any such day that was paying 24 h, then Day Edit it; Day
Edit refuses an equal pair by name and its Save waits for the punches to load;
(5) a failed read no longer looks like data on the Dashboard carousels, the
coverage chip, the Needs-you notes row, the composer's department list, the
Intake Sent viewer (an untouched toggle is N/A, not "No"), the Reference
landing's manager blocks, the "Was this helpful?" bar, and the eligibility /
map geocoder (a quota or outage says "the address service could not be
reached", not "wrong address"). Walk S112 (OOP, renumbered from the duplicate
S110) first, then S7's two new steps, then S113 (the two modals). Registrations
337 (one new smoke test); read the count off the run.

## 2026-09-17 (later) — H2: one answer rate, one standard, shared with the Department Dashboard

Adds NO Script Property that must be set (`CDR_DASHBOARD_DEPT` is an optional
override of the CONFIG seed `CSR`). RETIRES `CDR_ALERT_THRESHOLD`. Answer % is
now the dashboard's `answered / (answered + missed)` (it divided by rung, a
different number whenever a leg carried a third disposition), and the target
line, the table band, the Clock KPI tone and the manager sidebar badge all
judge against the dashboard's PUBLISHED per-dept standard (its new `Dashboard
Standards` tab in the CDR Report workbook — for CSR that is 92 with a 2-pt
amber band, not 85 with a 50-floor), while the anonymized team benchmark
subtracts the dashboard's Team Avg Excludes. Operator steps: none here; on the
dashboard side, re-run `setup()` (creates + publishes the tab) — until then
this app shows NO target line, tone or badge rather than the old 85. Every
rate-carrying cache key bumped, so the first load after the deploy recomputes.

## 2026-09-17 — H1: one holiday calendar, shared with the Department Dashboard

Adds NO Script Property. The `call-data-reporting` repo now publishes its
company-holiday list as a `Company Holidays` tab in the CDR Report workbook
(its `setup()` creates it), and this app reads that tab through
`getCompanyHolidays_` — the accessor every business-day walk now uses in place
of the hard-coded US-federal list, which survives only as the fail-open when
the tab is absent, empty or unreadable. Operator steps: none here; on the
dashboard side, re-run `setup()`, move the dates from the old
`COMPANY_HOLIDAYS` property into the tab, clear the property. Until the tab
holds a row this app behaves exactly as before (federal list). The Metrics
"previous workday" walk and the 30-day trend axes are the visible change: the
morning after a company holiday, "Yesterday" is the last real workday.

## 2026-09-16 (late) — the REAL OopPricing shape (OOP-C)

The operator supplied their actual header row after the round had merged.
Running it through the live reader found the feature **did not work against it**
— found before the deploy, not after.

  `HCPCS | Category | Item | Image | OOP Price | Shipping | Pick-Up Cost |`
  `W/ Shipping Cost | W/ Tech Delivery Cost | Area Eligibility | Comments |`
  `EffectiveDate`

  (**`Pick-Up Cost` was dropped 2026-09-17** — it was always equal to
  `OOP Price`, existing to show that collecting from the warehouse costs no
  extra. Two columns that must stay equal is an invariant the spreadsheet cannot
  enforce, and the day they diverge the picker offers a rep two different
  correct prices for one item. The distinction belongs in the header wording,
  which is what the customer reads.)

**Adds NO operator state** — it makes the reader match the sheet the operator
already built. Three things changed for them:

1. **Searching by product name works.** The reader had assumed column A is the
   item; theirs is the billing code, with the item in column C. Every name
   search scored zero and rendered the deliberate "not in the sheet — do not
   quote a similar item" refusal about an item that WAS in the sheet. The name
   column is now found by header, column A kept only as the fallback, and the
   search matches the item name OR the HCPCS code so a rep can use whichever the
   customer gave them.
2. **The quote names the item, not the billing code.** The composer would have
   inserted `K0800 (C/C) — $920.00` into a customer email.
3. **The picker offers one labelled Insert per priced column.** The sheet
   carries pick-up / with-shipping / with-tech-delivery totals, all correct for
   different fulfilments, and the reader was quoting the leftmost — a $150
   shortfall for any customer whose item ships. The inserted line now names
   which: `Drive Scout 3 Wheel (W/ Shipping Cost) — $1,070.00 (price effective
   09/16/2026)`. A component column (a bare `Shipping`) matches no price stem
   and stays a detail; an `Image` column is dropped rather than rendered beside
   a price.

**And a gap in the diagnostics.** Against this sheet the panel reported
`missing: []` and read CLEAN while every lookup returned nothing — the one
assumption that was wrong was the one it never showed. It now reports the name
column and whether it was FOUND by header or fallen back to.

## 2026-09-16 — OOP pricing, the price picker, area eligibility, and the store move

The back half of the same testing round (`OOP-A`, `OOP-B`, `ELIG`), plus a
same-day store move the operator asked for once it had shipped. Blocks:
`.cycle/blocks/20pre-OOP-broad-implement.md`.

**Operator state ADDED — two tabs in the KB spreadsheet, and no new Script
Property.** Full schemas in the Operator State Checklist's
`OopPricing` / `LocationAcceptance` entry; the short version:

- **`OopPricing`** — item name in column A, then `Price`, `Area Eligibility` and
  `EffectiveDate` matched BY HEADER STEM (reorder freely; unrecognised columns
  are shown verbatim beside the result rather than dropped).
- **`LocationAcceptance`** — `Type` / `Name` / `Address` / `State` / `Accepts` /
  `Notes`. `warehouse` rows carry the word you write in `Area Eligibility` plus
  a **full street address** (it gets geocoded); `city` rows carry a POV/scooter
  delivery city. Both are read on every eligibility check.

**Operator state REMOVED:** `OOP_SS_ID` and `TEST_OOP_SS_ID` — both can be
deleted; nothing reads them. The tables shipped that morning as a NINTH
spreadsheet and moved into the KB store the same afternoon, so the property
never outlived the day. **Nine stores became eight.**

**Two things the operator must actually do, and why each matters:**

1. **Put a REAL STREET ADDRESS on every warehouse row.** A bare city name
   geocodes to the city CENTRE, so a warehouse twenty miles out of town measures
   every distance from downtown and a near-boundary radius verdict is wrong by up
   to twenty miles — in the permissive direction. The registry that shipped
   in the morning had a CONFIG seed of exactly that shape and it was removed the
   same day for exactly this reason (g122); the operator can reintroduce it by
   hand in one cell.
2. **Read Manage → Admin → the OOP pricing diagnostics ONCE after deploying.**
   It lists every `Area Eligibility` value the parser could not read, BY ITEM,
   plus the warehouse registry and any addressless or unreadable location row.
   An unreadable value renders "cannot tell" on the rep's screen, which reads
   like caution rather than like a typo — this panel is the only place the
   difference is visible.

**What the round changed for a rep.** The Reference landing and the Ctrl/⌘+K
drawer each gained an OOP price lookup and an area-eligibility check; the Call
Notes external email composer gained a price picker whose number is re-verified
against the live sheet at SEND time and refuses the send if the price moved, the
item vanished, the price was blanked, or the inserted line was hand-edited (a
line the rep DELETED sends normally and audits nothing). Eligibility answers
twice per item — through insurance and paying out of pocket — because the sheet's
column states the insurance rule and paying OOP lifts a state limit but not a
delivery radius.

**What it did NOT change.** The `ExternalEmailSent` audit row still carries the
recipient DOMAIN only; the quoted item and exact price were added beside it, and
g36's minimization is not relaxed by a quote being commercially significant.

## 2026-09-16 — operator testing round (Spanish Inbox · manager PTO visibility)

Five items from a testing pass, planned as nine findings in five batches
(`.cycle/blocks/20pre-operator-2026-09-16-plan.md`). Three shipped this round;
OOP-A, OOP-B and ELIG remain.

**Adds ONE piece of operator state:** Script Property `SPANISH_VM_MIN_SECONDS`
(optional — CONFIG seeds 5, so the gate is on at deploy with no action; set `0`
to disable). Its entry is in the checklist. Everything else here is behaviour.

**What changed for you:**

- **Spanish Inbox — "Mark resolved" now updates the list.** The Auto-assign
  button's unclaimed count, the "Pending · N" header and the cached list were
  all stale after a manual resolve; the card also came back on re-entry. The
  card now dims while the request is in flight and fades out, and Expand /
  Collapse is a chevron rather than the words.
- **Spanish Inbox — 8x8 hang-ups no longer become tasks.** A voicemail under
  the threshold is suppressed, and **what was suppressed is stated on the
  Pending header**, with a separate warning-toned count for voicemails whose
  duration could not be read (those are SHOWN, never hidden). If that second
  number starts climbing, 8x8 has changed its email format. **Auto-assign
  inherits the gate**, so the hourly job will assign fewer requests than before
  by however many hang-ups the window holds — expected, not a fault.
- **Spanish Inbox — a voicemail card now shows the TRANSCRIPT.** It used to
  show the first 240 characters of the 8x8 body, roughly 220 of which were
  boilerplate, so the message itself was cut off just as it began.
- **Manage → a rep's PTO balance is visible without a pending request.** It
  shows on the live-status card and on the team-calendar off chip, where the
  approve decision is made. A rep with PTO tracking off shows NO balance rather
  than a zero — a zero would read as "used it all".

**Deploy:** `clasp push -f` + a New version deployment. Nothing here is
retroactive and nothing writes to a store, so there is no migration.

Some CONFIG constants and caps are documented ONLY here, in the round that
introduced them. The checklist's inventory names every operator-SETTABLE one;
the rest are code-only tuning values that live with their round.

- **The daily open-punch check (2026-09-15) — ONE new auto-managed Script
  Property, and the trigger count does NOT change.** `checkOpenPunches` runs at
  8am manager-tz and reports every rep with a day the Timesheet cannot turn into
  hours. It is the PREVENTION half of the accrual work: the reconcile pass
  recovers the PTO after a day is fixed, this tells you the day is broken while
  it still can be.

  **Where you will see it.** Manage → Admin → System, and the 9am automation-health
  email — the scan sends no mail itself, it stamps at 8am and the existing digest
  reads the stamp an hour later. A finding names the rep, the day count and the
  window it checked.

  **What it will NOT tell you, on purpose.** A day from today or yesterday (a rep
  mid-shift is not a defect, and the PH team is twelve hours ahead of the manager
  anchor). And a day older than `CONFIG.ADJUST_WINDOW_DAYS` (30) — past that both
  the Day Edit range apply and the adjustment queue refuse the date, so the fix
  the finding implies no longer exists. Days within a week of crossing that line
  get their own sharper line, which is your cue to act.

  **The trigger count is unchanged (still what `installAutomationTriggers`
  reports).** `sendCallNotesUrgentDigest` moved out of its own standalone trigger
  into a new `runDailyChecks` group beside the scan. **Re-run
  `installAutomationTriggers` after the push** — it removes the old standalone
  trigger by itself (the retired list is derived), but until you do, the scan has
  nothing to run it.

  **`OPEN_PUNCH_CHECK`** — auto-managed, written by the scan, read by the health
  panel. Delete it to clear a stale flag; never set it by hand. A scan that
  FAILS stamps the failure, so an empty finding list is never a clean board.

- **The accrual reconciles late data (2026-09-15) — ONE new auto-managed Script
  Property, nothing to set.** `creditMonthlyPtoAccruals` now re-values the last
  three completed months on every run and credits the difference, so a
  missing-punch adjustment approved after the month closed is no longer lost
  behind the column-R stamp.

  **What you will see change.** A month that gains hours after it was credited
  produces a SECOND `PtoAccrualCredit` audit row naming itself `TOP-UP +N
  day(s)` and saying what changed — that is the system working, not a fault.
  `previewPtoAccruals` gained a Reconcile section listing what the next run
  would top up. Admin → Automation Health gained findings for the things the
  pass deliberately will NOT fix: a month that now reads FEWER hours than were
  credited (reported, never clawed back — look for a deleted punch), a month it
  could not value, a ledger read that hit its row cap, and days still lacking a
  usable clock-in/clock-out pair.

  **`PTO_ACCRUAL_RECONCILE`** — auto-managed, written by the credit, read by the
  health panel. Delete it to clear a stale flag; never set it by hand.
  **`PTO_ACCRUAL_RECONCILE_MONTHS`** (3) is a CODE constant, not a property:
  widening it costs nothing at read time (the range index reads the whole tab
  regardless) and only lengthens the in-memory per-month slicing.

  **One thing to know about the ledger.** "What has already been credited" is
  read back from the `PtoAccrualCredit` audit rows themselves — there is no
  separate ledger tab. So those rows are now load-bearing: do not hand-edit or
  delete a `PtoAccrualCredit` row's Notes cell. Deleting one does not
  over-credit silently — the pass fails closed and reports — but editing the
  `hoursWorked=` figure in one would change what the next run believes was paid.

- **`previewPtoAccrualsLastMonth` — the one-click form of the inspection
  (2026-09-15, same day).** The Apps Script editor's ▶ Run button calls the
  selected function with NO arguments, so `previewPtoAccruals('2026-08')` could
  not be run from the picker at all: the inspect form shipped unreachable from
  the only place it is used. Pick `previewPtoAccrualsLastMonth` instead — it
  inspects the previous completed month, which is the recurring question. For
  an older month, paste a scratch function into the editor
  (`function q(){ previewPtoAccruals('2026-05'); }`), run it, and delete it —
  it is not in the repo, so the next `clasp push -f` removes it anyway. Adds NO
  operator state.

- **The accrual dry run gains an INSPECT month (2026-09-15) — still NO new
  operator state.** `previewPtoAccruals('2026-08')` reports what one COMPLETED
  month is worth on the Timesheet as it reads now, ignoring the column-R stamp.

  **Why, one day after the preview shipped.** The first live run read:

  ```
  Timesheet read: none needed — no rep owes a completed month.
    · Anne Garcia [PH0001] — nothing owed (column R already 2026-08).
    · Margie Ingay [PH0002] — nothing owed (column R already 2026-08).
    · Julienne Inaanuran [PH0003] — nothing owed (column R already 2026-08).
  ```

  Correct, and useless. The stamp closes a month permanently, so the month you
  want to look at is always one the owed-months report cannot see — a
  forward-looking tool answering a backward-looking question. Inspect mode is
  the missing half.

  **Reading an inspection.** It ignores the stamp, so it says so: the header
  names the month, a line states column R was IGNORED, each rep the stamp has
  already settled is marked SETTLED with the rewind remedy beside it, and the
  total is phrased as a valuation ("Total 2026-08 is WORTH") with no
  "re-run creditMonthlyPtoAccruals" suggestion — because for a settled month
  running the credit would do nothing at all.

  **Two refusals.** A malformed month (`2026-13`, `2026-8`, `August`) and the
  CURRENT month are both refused outright with nothing read. The current-month
  refusal matters: the accrual rule is in arrears, so a partial month reports
  real hours that are simply not all of them, and an operator would act on the
  smaller number.

  **The August 2026 finding this came from.** All three PH reps were credited
  ZERO for August on the 2026-09-01 run — two with incomplete days (2 and 4),
  one with none at all — while the Timesheet now shows complete days for them,
  assembled from `ADJ-` rows that the missing-punch approval flow writes. The
  working hypothesis is a TIMING one rather than a defect: at 6pm on Sep 1 those
  days were still open (clock-in, no clock-out), the credit correctly declined
  to count them, the stamp advanced, and the adjustments were approved
  afterwards. Inspect mode is how that gets confirmed or refuted — and if
  confirmed, the remedy is the documented rewind of column R.

- **The PTO accrual dry run (`previewPtoAccruals`, 2026-09-14) adds NO new
  operator state** — no Script Property, no trigger, no roster column, no
  migration. It is a manager-gated, read-only function you run from the Apps
  Script editor; the summary lands in the execution log. What it changes is the
  question you can answer: for every accruing rep it prints the months owed,
  the hours the Timesheet actually yields for them, the days NOT counted and
  why, and the credit that would land tonight — sharing `planPtoAccrualRun_`
  with the real job, so it is a prediction rather than a second opinion.

  **The round it came from.** Admin → Automation Health showed a live
  `PtoAccrualCredit` row reading `hoursWorked=0; rate=3.08/80h; days=0;
  months=2026-08; through=2026-08; no worked hours in the period`. That sentence
  covered three unrelated situations — a genuine month off, no Timesheet rows at
  all under that employee id, or punches that never formed a complete
  clock-in/clock-out pair — and column R had already advanced past the month, so
  the daily job would never retry it. Three changes came out of it, all
  additive: the zero audit row now NAMES which of the three it saw (and, in the
  "no rows" case, the employee id it looked for); a clock-OUT with no clock-in
  is now COUNTED and reported instead of being skipped without trace; and the
  preview answers the same question before the job runs rather than after.

  **Running it:** Apps Script editor → pick `previewPtoAccruals` → ▶, and read
  the execution log. It is safe on prod — it takes no ScriptLock and writes
  nothing — but note the flip side: a preview taken WHILE the 18:00 credit is
  running can read half-applied state, so treat the job's audit rows as the
  record. See the column-R entry in the Operator State Checklist for how to
  re-credit a month that was wrongly zero.

- **The 2026-06 redesign + deferred follow-ons #1–#4 + niceties #8–#10
  add NO new operator state** — no new Script Properties, no new triggers,
  no migrations. The new endpoints (`getMyMetricsRange`,
  `getMyNoteHourBuckets`) read existing stores. It deploys with the normal
  single `clasp push -f` + New version. The redesign record (per-commit
  scope, before/after) is
  `docs/design_handoff_team_tools_redesign/IMPLEMENTATION_PLAN.md`.
- **The 2026-08-06 operator rounds (pop-out fit, Spanish combined view, Dept
  Requests rebuild + dept filter) AND the metrics improvements #1–#10 add NO
  new operator state** — no Script Properties, triggers, migrations, or new
  CONFIG constants (`SPANISH_OVERDUE_HOURS`=24 is a client-code constant);
  every new server field is ADDITIVE and client-guarded, so deploy skew in
  either direction renders as before. Behaviour changes to expect post-deploy:
  (a) the Team Metrics green band now starts at `CDR_ALERT_THRESHOLD` (85) —
  reps at 80–84.9% turn AMBER; that is the #4 alignment with the sidebar
  alert, not a data change; (b) multi-day team ranges show a per-day
  sparkline; (c) the raw date inputs on both Metrics tabs live behind a
  "Custom…" chip; (d) the two CDR reference lists are folded behind "Match
  diagnostics (N)"; (e) the Spanish Inbox and Dept Requests tabs render ONE
  combined color-coded status list each (green resolved / amber pending /
  red overdue) instead of separate sections; (f) the Call Notes pop-out
  self-sizes on launch so the whole template is visible. The round-2
  follow-ups add two more, still with NO operator state: (g) the Dashboard
  Team/Department card now shows the team aggregate at ANY cohort (the N=3
  hide dropped by operator decision — `dash_metrics_v2` cache bump, so the
  change is visible within 5 minutes of deploy; the My Stats anonymized
  series guard is unchanged); (h) filter/tab switches on Dept Requests,
  Spanish Inbox, and the Team Metrics scope switcher play a brief staggered
  fade+rise (reduced-motion-safe). **Post-deploy: run `runAllTests()`** as
  usual.
- **The team-member onboarding flow (2026-08-07) adds NO new operator state** —
  no Script Properties, triggers, migrations, or CONFIG constants; it WRITES
  the existing stores (a validated Employees-sheet append; the same Call Notes
  provisioning the Enrollment panel already runs). Two NEW audit actions
  appear in the AuditLog (`EmployeeAdd`, `EmployeeOffboard` — neutral-toned in
  the admin sheet viewer). Post-deploy: adding the first pilot rep THROUGH the
  panel doubles as the S75 verification walk; the gate cases run with the
  standing `runAllTests()`.
- **The 2026-08-11 pilot-feedback round (reminders, onboarding-panel split,
  pop-out header) adds NO new operator state** — no Script Properties,
  triggers, migrations, or CONFIG constants. It adds ONE admin-gated endpoint
  (`getOnboardingCdrReadiness`, joining the INV-136 admin tier) and one
  per-browser localStorage key (`umsNotify`). Behaviour changes to expect
  post-deploy: (a) the Admin → Config **Team Members** panel appears
  immediately and its "Phone system" chips fill in a moment later — the CDR
  read moved off the panel's critical path, so "checking…" briefly is the fix
  working; (b) the panel's readiness list is an aligned column grid;
  (c) **break reminders now fire on every tab, including the pinned pop-out**,
  with a chime ON BY DEFAULT — the bell in the sidebar (and mobile header)
  turns it off per browser; (d) a new "still clocked in" nudge appears
  5–120 min after a rep's scheduled shift end; (e) the pop-out no longer shows
  the tool-name strip at the top, so its fitted window is ~44px shorter.
  **Desktop notifications are expected to be REFUSED** by most browsers here
  (the app renders in a cross-origin iframe) — the toggle says so and the
  chime + in-app alert still work; there is nothing to configure server-side.
- **The interactive roster block + its Tier 1 views (2026-08-11) add NO new
  operator state** — no Script Properties, triggers, migrations or endpoints;
  it is a new fenced block type in the KB renderer plus its styling. Existing articles are
  unaffected (an ordinary fence still renders `<pre><code>`). To use it: put a
  ` ```roster ` fence in any Reference article, or convert a banded sheet and
  it is emitted for you. **Operator-visible behaviour:** converting a roster
  spreadsheet now produces the INTERACTIVE block rather than static headings —
  reps get a filter box, tag tooltips and click-to-copy, and the whole thing
  works in the Ctrl/⌘+K drawer, which an embedded sheet never did. The block
  also carries Teams / Capabilities / Chart / Flow / Coverage views — note that
  **Coverage reports facts, not a staffing verdict**, so a capability held by
  one person is flagged as a single point of contact and the judgement is left
  to you, and **Chart shows team structure, not reporting lines**, because the
  roster records membership and not who reports to whom.
- **The Sheet→article converter (2026-08-11) adds NO new operator state and NO
  new OAuth scope** — `SpreadsheetApp` is already authorized, so unlike the Doc
  converter there is nothing to re-authorize. It adds ONE admin-gated endpoint
  (`kbConvertDriveSheet`, joining the INV-136 admin tier). Nothing converts
  automatically: a sheet embed gains a **Convert to article** button in the
  Reference reader, and the editor's embed mode converts a pasted Sheet URL —
  both review-before-save, both leaving the Sheet itself untouched. **Operator
  workflow for a spreadsheet you want reps to actually FIND:** embed it as
  today → open it in Reference → Convert to article → read the warnings (they
  name any truncation and any highlight colours whose meaning is not written
  down) → add a legend line → Save. Re-run the same Convert when the sheet
  changes; because it is manual, an article you have since edited by hand is
  never silently overwritten.
- **The branded-email restyle (2026-08-11) adds NO new operator state** — no
  Script Properties, triggers, migrations or CONFIG constants; it changes the
  shared wrapper + `brandedKvRows_` and the options each caller passes. EVERY
  automated notification email changes appearance at once (Time Clock, Payroll,
  Time Off, Training, Employee Docs, Coaching, Call Notes Q&A, the daily brief,
  the digests and the health/self-test pushes) — the dept/Intake/form emails,
  which have their own builders, are untouched. **CORRECTION (2026-08-13):**
  "every" turned out to exclude the three Call Notes digests (EOD / weekly
  Training+Review queues / Urgent), which have their own hand-rolled table
  builder and only joined the branded chrome on 2026-08-13 after an
  email-alignment audit enumerated all 30 `MailApp.sendEmail` sites — the
  items table is kept as the wrapper's `bodyHtml`, tones are warn (EOD) /
  danger (Urgent) / info (queues), and each carries a real
  `safeWebAppUrl_` CTA (`callNotes` for reps, `callNotesManage` for
  managers). Pinned by the digest-chrome Node test. New in the mail: a green CTA
  button on the emails that ask for an action, so the missed-clock-out reminder
  finally links to the app. **Post-deploy: send yourself one** (approve a test
  PTO request, or run `sendDailyMissedPunchAlerts` from the editor) and confirm
  the UMS logo loads in your client — the HTML-email restyle is the one thing
  CI cannot verify, and it is the standing spot-check for any email change.
- **The 2026-08-13 settings/speed round adds NO operator state to set up** —
  no Script Properties, triggers, migrations, or CONFIG constants; two new
  per-browser localStorage keys (`umsTzWarnedDay`, `umsDashMetrics` — count
  now sixteen) and one new server-side CacheService entry
  (`team_metrics_v2:<from>:<to>`, self-managing). **ONE OPERATOR ACTION from
  the 9:30 PM note report: open the Employees sheet and set YOUR OWN row's
  Timezone cell to `America/Chicago`** — a blank cell falls back to
  `CONFIG.TIMEZONE` (Asia/Kolkata), which is why a note logged mid-morning
  CST carried a 9:30 PM (IST) stamp and yesterday's note appeared in today's
  Log. Existing rows keep their as-written stamps; new writes are correct the
  moment the cell is fixed (the roster cache refreshes within 5 min).
  Behaviour changes to expect post-deploy: (a) the sidebar's Theme / Palette /
  Alerts rows are consolidated behind a **Settings gear** (sidebar + mobile
  header) opening a small flyout; (b) admins get a **View as** row in that
  flyout (Me / Manager / Spanish CSR / CSR) — a session-only preview of each
  role's tabs with a blue banner + Exit; data still loads with the admin's
  real access; (c) anyone whose browser timezone disagrees with their roster
  timezone sees a once-a-day sticky warning naming both zones — that is the
  9:30 PM class being surfaced, not a new fault; (d) My Stats / Team Metrics /
  Spanish Inbox re-enters paint instantly from the last load and refresh
  behind the "Refreshing…" pill; Team Metrics is also server-cached ≤5 min
  (org-wide per range); (e) the Dashboard holds its full 4-card layout from
  the first frame (no more Spanish/Requests pop-in), the extras RPCs start in
  parallel with the metrics RPCs, and a same-day reload paints the metric
  cards instantly from the local blob while refreshing in the background.
  **Post-deploy: run `runAllTests()`** as usual.
- **The cycle-18 pre-audit batches 3+4 (2026-08-19) add NO operator state to set
  up, but change ONE operator action and ONE rep-visible behaviour.**
  **ACTION (DONE — operator re-ran it 2026-08-21): re-run
  `installAutomationTriggers()` once** — the PTO accrual credit
  moves from 6am to **18:00** manager-tz (F10; 6am CT is the tail of the offshore
  shift, and on the 1st of the month that run holds the global lock through a
  full Timesheet read — the INV-153 quiet-window reasoning applied to a second
  job). Until it is re-run the old 6am trigger keeps firing: correct, just
  unimproved. **BEHAVIOUR: break reminders and the "you are not clocked in"
  nudge no longer fire on weekends or approved-PTO days** (F2) — they were
  firing with a chime and a sticky toast for any rep who had the app open on a
  day off. The "still clocked in past your shift" nudge deliberately still fires
  every day, since a forgotten Saturday punch is exactly when it matters.
  **OPERATOR ANSWER (2026-08-21): NO rep works Saturdays or Sundays**, so the
  inferred weekend is correct for this roster and the F2 gate has no false
  positives today. The roster still carries no working-days column, so this is a
  fact about the CURRENT team rather than a guarantee — onboarding a
  weekend-working rep would silently cost them their break reminders, and
  closing that needs a per-rep working-days source (the column-O shape).
  Two more rep-visible fixes need nothing from you: the accrual tile's footer no
  longer wraps and now shows planned days beside the month-to-date earning, and
  a department request with a hand-edited Status cell is now read the same way
  by the tracker, the re-send dedupe, the resolve link and the SLA digest.
  **Post-deploy: run `runAllTests()`** as usual.
- **Pilot round 3 + its follow-ons (2026-08-24) add NO operator state to set
  up** — no Script Properties, triggers, migrations, CONFIG constants, OAuth
  scopes, or localStorage keys (the scratchpad is SERVER-backed — that is the
  point), and NO admin-tier endpoints (INV-136's count is unchanged; the six
  new endpoints — `getMyScratchpad`/`saveMyScratchpad`,
  `kbAddComment`/`kbGetComments`/`kbEditComment`/`kbDeleteComment` — are all
  rep-callable). TWO auto-managed tabs appear on first use: **`Scratchpad`**
  (one plain-text-pinned cell in each rep's own Call Notes spreadsheet — the
  per-rep PHI store, since scratch text plausibly names patients; never
  archived/purged) and **`KbComments`** (KB spreadsheet — append-only rows,
  moderation is a soft-delete Status flip, PHI-free by policy like the rest
  of the KB). Behaviour changes to expect post-deploy: (a) a **scratchpad
  fab** joins the bell + ? in the Call Notes header — personal notes that
  follow the rep across devices/windows, autosaved (last write wins, stated
  in the modal); (b) **every Reference article/embed carries a comment
  thread** in BOTH readers (tab + Ctrl/⌘+K drawer) — reps post/edit their
  own comments (edit is author-only; managers can remove any comment), with
  a PHI-free-by-policy reminder on the form; (c) the manager Most-used /
  Review-due rows gain a **comment-count chip** beside the thumbs tallies;
  (d) **ArrowUp/ArrowDown hop between Intake text fields** at a field's
  first/last character (the Call Notes pattern — mid-text arrows and every
  non-text control are untouched). **Post-deploy: run `runAllTests()`** —
  incl. the three new integration tests (`scheduledCalls_flow`,
  `scratchpad_saveReadRoundTrip`, `kb_comments_flow`).
- **The 2026-08-25 operator round (batches 1–6: intake polish, Spanish
  voicemails, insurance lookup, intake amend, note formatting, intake
  analytics) needs ONE operator import and offers two OPTIONAL Script
  Properties.** THE IMPORT: open the KB spreadsheet (`KB_SS_ID`), File →
  Import → the payor-acceptance CSV → "Insert new sheet(s)", and rename the
  tab **exactly `InsurancePayors`** — until it exists the lookup card says
  the tab is missing by name; re-import a fresh copy the same way to update
  (the update flow is import-a-copy by operator decision). The OPTIONAL
  pair: `SPANISH_VM_SENDER` / `SPANISH_VM_SUBJECT_FILTER` override the
  CONFIG defaults (`no-reply@8x8.com` / `via A_Q_Spanish`) without a
  redeploy; blanking either disables the voicemail path. **The import is now
  also possible IN-APP** (the same-day follow-on): Manage → Admin → Config →
  **Reference data tables** takes the CSV directly and replaces the tab, so the
  manual File → Import → rename is only needed for the FIRST import if you
  prefer it. NO new triggers,
  migrations, or OAuth scopes (the KB file-drop's Drive conversion deliberately
  uses the REST endpoint with the token the project already holds, so there is
  no advanced service to enable and nothing for IT to approve — a domain that
  restricts the API costs the CONVERSION, not the feature); one new manager
  endpoint (`getIntakeVolumeStats`), one rep endpoint (`searchInsurancePayors`),
  and three admin endpoints (`getKbDataTables`/`kbImportDataTable`/`kbIngestFile`);
  the intake submission tabs' trailing `AmendsId` column self-heals on
  first use. Behaviour changes to expect post-deploy: (a) clicking a
  selected intake response button now UNSELECTS it; (b) intake submit may
  show a warn-highlighted "strongly recommended" list with Continue
  anyway / Go back — never a hard block; (c) the PPD form ends with an
  optional Additional Notes section; (d) a sent intake submission can be
  amended & re-sent — the recipient gets `AMENDED:` + a banner naming the
  changed fields, and the Sent tab marks the amended/superseded pair;
  (e) A_Q_Spanish voicemail notifications appear as VM-pilled pending
  cards in the Spanish Inbox (manual-resolve-only — they never enter
  response-time stats); (f) Reference + the Ctrl/⌘+K drawer gain the
  insurance payor lookup; (g) `**bold**`/`__underline__`/`==highlight==`
  markers (and Ctrl/⌘+B / U / Shift+H) format note Issue/Resolution text
  in cards + emails — the CRM paste stays plain; (h) My Stats gains an
  "Intake calls" rail row, the Team table an Intake column, and Team
  Metrics a manager-only monthly intake-volume block. **Post-deploy: run
  `runAllTests()`** — incl. the new `insurance_search_requiresEmployee`
  test and the `getIntakeVolumeStats` omnibus gate case.
- **The 2026-08-27 break-schedule editor + QA Phase 2 round adds NO operator
  state to SET UP** — no triggers, migrations, CONFIG constants to choose, or
  new OAuth scopes. TWO Script Properties exist for it, both hands-off:
  `SHIFT_BREAK_SCHEDULES` (auto-managed — written by Manage → Admin → Config →
  **Break schedules**, the answer to "where does the break schedule
  information go?": breaks + the reminder lead are now edited IN-APP with no
  redeploy; `CONFIG.SHIFT_SCHEDULE` stays the seed until the first save, and
  saving everything back to the app default deletes the property again) and
  `QA_SCORECARD_CRITERIA` (optional — JSON `[{key,label}]` overriding the
  seeded five scorecard criteria; unset is fine; prefer adding/removing
  criteria over renaming a key, which orphans old ratings from that column;
  since 2026-08-28 edited in-app via Manage → Admin → Config → QA scorecard
  criteria, so hand-editing the property is no longer needed).
  Behaviour changes to expect post-deploy: (a) the Admin → Config sub-tab
  gains a **Break schedules** card — Default + per-timezone sections,
  inherited sections read-only until Customize, times in each rep's OWN
  timezone; a save reaches reps on their next state refresh (page load, or
  within ~10 minutes in an open window) — **and since 2026-09-02 a
  "Per-agent breaks" section below them** (pick an agent from the roster,
  edit their own slots, Save; Remove falls back to the timezone/default
  list; a warn pill flags an agent whose roster timezone disagrees with the
  CST anchor — fix the roster row, the times are read in that zone). NO new
  operator state: the same `SHIFT_BREAK_SCHEDULES` property gains an
  `employees` key only once you save one; (b) the QA recording detail gains an
  **Agent** field (datalist of roster names — free text allowed for
  ex-agents), a **Scorecard** card (1–5 per criterion + notes; re-saving
  replaces your previous score for that recording), and — where the browser
  can decode the audio — a **waveform** with click-to-seek (a recording it
  cannot decode keeps the plain timeline; nothing is wrong); (c) QA gains a
  second tab, **Stats** — per-agent recordings / reviewed / scorecards /
  averages, where "(unassigned)" counts recordings nobody has attributed yet
  and an em dash means no data, not zero; (d) the detail's **Start review /
  Mark done / Reopen buttons now WORK** — Phase 1 shipped them pointing at a
  wrong handler name (nothing else was affected, and Phase 1 was never
  deployed). **The same day's QA Phase 3 round adds NO operator state
  either** — no properties, triggers, or migrations (the `SharedMs` column
  extends the recordings header in place; QA is merged but undeployed and
  `QA_SS_ID` is unset everywhere, so no live tab exists to migrate).
  Behaviour changes to expect, all Phase 3: (e) ~~every agent now sees the
  QA tool with ONE read-only tab, My Reviews~~ — **SUPERSEDED the next day
  (2026-08-28): the operator hid the QA tool from non-admin/non-QA reps
  again, so agents currently see nothing** (the My Reviews machinery ships
  dormant; see the 2026-08-28 entry below); nothing is shared
  automatically, and agents still cannot reach the queue or stats; (f) the recording detail's
  agent row gains a **Share with agent / Unshare** button — sharing is
  refused until the recording is attributed to its agent, and what the
  agent sees is the scorecards + timestamped comments (no audio);
  (g) the queue toolbar gains **"Sample 3 for me"** — assigns un-reviewed,
  un-assigned recordings to YOU, favoring the least-reviewed agents;
  (h) the Stats tab gains a **Calibration** table (recordings scored by 2+
  reviewers, reviewer averages + spread + widest per-criterion gap —
  facts, not a verdict on who is right). **Post-deploy: run
  `runAllTests()`** — still **295** (the omnibus + QA gate cases grew IN
  PLACE: `saveBreakSchedules` joined the admin set, and the QA case now
  covers 14 endpoints + the `getMyQaReviews` read-shape rejection).
  **The 2026-08-28 round (operator gate change + the Phase-3 follow-ons)
  adds NO operator state to set up** — no new properties, triggers, or
  migrations; `QA_SCORECARD_CRITERIA` already existed and is now
  auto-managed by the new Admin editor (hand-editing still works).
  Behaviour changes to expect: (a) **the QA tool disappears from every
  non-admin/non-QA rep's sidebar** — the operator's "hide for now"; the
  agent-facing My Reviews machinery stays built and dormant, and
  re-opening it is a one-line registry change (drop `managerOnly`/`also`
  from `qaMyReviews` in `script_core.html`'s TOOLS — the comment there
  says so); (b) Manage → Admin → Config gains a **QA scorecard criteria**
  card — add/remove/relabel the 1–5 scorecard criteria with no property
  editing; it WARNS that renaming a key orphans stored ratings (add/remove
  instead), and saving the app-default list exactly clears the override;
  (c) **My Reviews cards gain a Play recording button** — playback of a
  SHARED recording through a scoped endpoint (only the recording's own
  attributed agent, only while shared; unsharing revokes it), currently
  reachable only by QA members/managers because of (a); (d) the visual
  matrix gains the QA recording DETAIL scenario (player + waveform +
  scorecard + comment timeline on camera — the standing gap). The QaScorecards/QaComments retention tier was deferred here
  (a window on review records needs an operator decision) and shipped the
  SAME DAY as default-OFF machinery — see the follow-ons + perf entry
  below: the window choice stays the operator's. **Post-deploy: run `runAllTests()`** —
  still **295** (the omnibus gained `saveQaScorecardCriteria` and the QA
  gate case gained the audio-chunk read-shape rejection, both IN PLACE).
- **The 2026-08-31 punch-adjustment feedback round adds NO operator state** —
  no properties, triggers, migrations, or endpoints (one additive
  `getEmployeeState` field + a client chip + one email). Behaviour changes to
  expect post-deploy: (a) **an approved same-day adjustment now catches up on
  the rep's screen within ~3 minutes** without them reloading — the Clock view
  reconciles on a timer while it is open and visible (nothing polls from other
  tabs); (b) **a rep with a request awaiting approval sees an "Awaiting
  approval · Clock In 08:30" chip directly above their punch buttons**, saying
  the manager still has to approve it and they need not punch again; (c)
  **approving OR denying a punch adjustment now emails the rep** (branded, with
  an Open Time Clock button) — previously the only request type with no
  notification at all, which made a denial look exactly like an approval that
  had not propagated. Time-off decisions already emailed and are unchanged.
  **Post-deploy: run `runAllTests()`** — still **296**.
- **The 2026-08-31 test-coverage round adds NO operator state and changes NO
  app behaviour** — it is tests, fixtures and one doc marker. `runAllTests()`
  gains six cases: four covering the PMD/PAP intake preview + send
  paths (which had no test of any kind, while their PPD sibling was well
  covered) and two covering five small read endpoints that had none. Every
  new case only READS or asserts a refusal — nothing sends mail, writes a row
  or touches Drive — so it is as safe on the live project as the existing
  suite. The visual matrix gains three scenarios (both Intake account forms + Team
  Notes). Nothing to configure; the only operator-visible change is the
  higher expected pass count.
- **The 2026-08-31 business-hours round adds NO operator state** — no
  properties, triggers, migrations, or new CONFIG constants (it REUSES the
  Coverage planner's existing `COVERAGE_BUSINESS_START_HOUR` /
  `COVERAGE_BUSINESS_END_HOUR` / `COVERAGE_WEEKDAYS_ONLY`, so changing the
  business window moves the coverage bands and these figures together — the
  correct coupling). **Behaviour change to expect post-deploy, and it is the
  point of the round: every response-time figure you have been reading will
  get SMALLER.** The Spanish Inbox median/average and the Dept-Request elapsed
  times now count business hours only — weekends, US holidays and after-hours
  are excluded — so a Friday-afternoon request answered at Monday's open reads
  as ~2 hours instead of ~3 days. The wall-clock number is not gone: it is the
  sub-line under each KPI cell and the tooltip on each card, and both surfaces
  carry a one-line note saying what is excluded. **Dept-Request SLA bands move
  with it** — a request that only looked overdue because it sat through a
  weekend will now read on-time, and the daily SLA reminder digest agrees with
  the tracker (before this round they used different arithmetic and could
  disagree). Nothing is recomputed retroactively in any sheet; the stored
  `CreatedAt`/`ResolvedAt` stamps are untouched and only the DERIVED figures
  change. **Post-deploy: run `runAllTests()`** — **305** since the 2026-09-01 Workstream B round (302 after the 2026-08-31 coverage round's four PMD/PAP intake cases + two small-endpoint cases; then `calcHours_multipleBreaks` (A1), `managerSaveDay_multipleBreaks` (A4) and `punchAdjust_resumeConvertsClockOut` (B3)).
- **The 2026-09-01 Workstream B round (adjust prefill, manager notification,
  resume path) adds NO operator state to SET UP** — no Script Properties,
  triggers, migrations, or CONFIG values. ONE auto-managed column appears: a
  trailing **`Action`** on the `PunchAdjustRequests` tab, whose header
  self-heals on first use; an existing row reads `''` and means the ordinary
  punch write. Behaviour changes to expect post-deploy: (a) **you will now be
  emailed when a rep files a punch-adjustment request** — until this round that
  queue told nobody, so a request was seen only if you happened to open Manage
  Time; (b) the shift-complete state's **Adjust** button opens on Clock In,
  the punch that state implies is missing; (c) a rep whose day is closed and
  who is working again gets a **Resume shift** button. Approving it does NOT
  delete their clock-out — it turns that clock-out into a break and ends the
  break at the time they came back, so **the hours they were away are unpaid**.
  That is the deliberate model: deleting the clock-out would have paid the gap
  silently. The queue row, the rep's confirmation and the decision email all say
  so. Denying changes nothing. **A genuine second SHIFT is still not supported**
  — for a rep who works two separate stints on one date, use Day Edit.
  **Post-deploy: run `runAllTests()`** — it adds the new
  `punchAdjust_resumeConvertsClockOut` case; check the run against the count its
  own `Expected:` line prints. (This entry used to carry a figure and warn that
  earlier entries carried stale ones — every round since PR #176 ships on ONE
  deploy, so a per-round number was wrong the moment the next round landed. The
  run derives its own expectation now, and the generated block in the Cycle
  Workflow Config carries the current total.)
- **The 2026-09-04 late round (the English-email fix + five logged follow-ons)
  adds NO operator state** — no Script Properties, triggers, migrations,
  endpoints or CONFIG values. Behaviour changes to expect post-deploy: (a) **an
  intake form completed in Spanish now previews and emails in ENGLISH** — the
  question text, section headers and notes title are always the English bank
  (this fired live the same afternoon: a PPD reached the Power dept in
  Spanish); the answer values were already English, free text stays as typed,
  and the Sent tab still shows which language the agent completed it in; (b)
  **the Metrics trend sparklines (My Stats hero + the five KPI cards, Team
  Metrics single-day and range) plot WORKDAYS only** — the two weekend gaps
  per week are gone and the headings say so; the three endpoint caches were
  bumped so a stale calendar-day payload is never served (up to 5 minutes
  after deploy the OLD shape can still paint); (c) **changing a QA criterion's
  TYPE in the Admin editor asks first** (a danger confirm naming the criteria
  and what old answers will look like); (d) **the QA Log gains an Agent
  filter** beside the search (refetch-free, with an Unattributed bucket); (e)
  the disabled-by-default archive tiers gain a guard against the Sheets
  "cannot delete all non-frozen rows" refusal — invisible while both windows
  are 0; (f) the external customer/provider email bodies and the
  form-submission table now fold CRLF line breaks like the note email does.
  **Post-deploy: run `runAllTests()`** — still **308**; then re-send yourself
  ONE PPD from the Spanish form and confirm the email is English (the one
  check CI cannot make, since the email body is built from the client's rows).
- **The 2026-09-04 QA Log round adds NO operator state** — no Script Properties,
  triggers, migrations, OAuth scopes or CONFIG values; two new QA-tier endpoints
  (`getQaLog`, `qaCreateManualRecording` — the `canSeeQa_` tier, so INV-136's
  admin count is unchanged), one new audit action (`QaManualRecording`,
  id-only), and the existing `QA_SCORECARD_CRITERIA` property gains OPTIONAL
  `type` / `options` fields that the Admin editor writes (an existing property
  blob reads exactly as before — every criterion without a type is a 1–5
  scale). Behaviour changes to expect post-deploy: (a) **QA gains a fourth
  tab, Log** — your audits one entry per recording, newest first, with 7d /
  30d / QTR presets, a search box, and a summary strip; as a manager a
  reviewer picker shows every reviewer's log; (b) **Manage → Admin → Config →
  QA scorecard criteria gains a Type column** — Scale 1–5 / Yes-No / Dropdown
  (comma-separated options; a bare-number option is refused by name — the guard asks `Number()`, so `4.`, `1e0` and `0x5` are refused too) — this is
  where the rubric gets defined; the scorecard form renders a Yes/No pair or a
  dropdown for those criteria, and the Log/detail chips read Yes/No or the
  option text; the Stats averages count ONLY scale answers; (c) **"Log an
  audit"** on the Log tab picks one of your open assignments or, LAST, a
  manual entry with no recording — that mints an in_review recording row
  assigned to you (pilled "no recording", no player) and opens it so the
  scorecard is saved exactly as for a real recording. **Post-deploy: run
  `runAllTests()`** — still **308** (the QA gate case grew IN PLACE to 17
  endpoints).
- **The 2026-09-11 follow-ons round (the diagnostics retention tier + the
  suggestion follow-ons — RT / BP / SA / TW / DR) adds NO operator state to
  SET UP — but re-run `installAutomationTriggers()` ONCE** so the TWENTIETH
  and TWENTY-FIRST triggers exist: `purgeOldDiagnostics` (daily manager-tz 2am)
  and `autoAssignSpanishThreadsScheduled` (hourly). Both are inert until you
  configure them — the purge while `VIEW_USAGE_RETENTION_DAYS` /
  `CLIENT_ERR_RETENTION_DAYS` are 0 (their default; OPTIONAL Script Properties,
  set from Manage → Admin → Config → Retention → "Diagnostics tabs (PHI-free)",
  irreversible per the danger confirm; a large first run drains at 2000 rows
  per night and the `DiagnosticsPurge` audit row says `hitPerRunCap`
  meanwhile), the auto-assign while the `spanishAutoAssign` feature toggle is
  OFF (its default; flip it in Manage → Admin → Feature Toggles once the
  bilingual-members list is set — it heartbeats even while off, so Admin →
  System shows the trigger is alive first; it never consults PTO, like the
  button). NO new OAuth scopes, migrations or CONFIG values to choose. **One
  editor action: run `reportBreakPairingChanges()` once** (read-only,
  MANAGER_EMAILS gate) — `reportMultiBreakDays()` was CLEAN on 2026-09-01 but
  that report cannot see cycle-19 F1's one-leave/two-return shape; this one
  can, and a listed day means the greedy pairing now deducts a break the
  positional one had paid (nothing needs correcting either way). Behaviour
  changes to expect post-deploy: (a) the Retention panel gains the two
  diagnostics rows and the Storage inventory's ADP row names their windows;
  (b) the sheet-doctor card can show an "Unpaired break stamps" list for a
  two-break day with an extra stamp — REPORT-only, Day Edit is the fix — and
  the Manage Time Periodic summary counts them; (c) Admin → System's digest
  heartbeats gain a "Spanish Inbox auto-assign" row; (d) the Dept Requests
  Expand reads one column + one row instead of the whole tab (no visible
  change). **Post-deploy: run `runAllTests()`** — it adds the two new
  trigger-gate cases; check the run against the count its own `Expected:` line prints.
- **The 2026-09-11 trigger-quota round (the operator's `installAutomationTriggers()`
  threw `This script has too many triggers`) adds NO operator state to SET UP —
  but re-run `installAutomationTriggers()` ONCE after the `clasp push`, and
  understand what the failed run left behind.** Apps Script allows 20
  installable triggers per user per script; the follow-ons round had taken the
  installer to 21 and the throw came on the LAST create — AFTER the dedupe loop
  had deleted every existing trigger — so the deployment holds 20 triggers and
  NO `creditMonthlyPtoAccruals` until the re-install (August's credit landed on
  Sept 1; the next is due on/after Oct 1 and the col-R stamp catches up, so
  nothing is lost by re-installing before then, and even a later re-install
  credits in arrears). The re-install on the fixed code deletes all 20 (the
  eight retired standalone triggers included, via `RETIRED_TRIGGER_HANDLERS`)
  and creates SIXTEEN — three dispatchers (`runHourlyJobs`, `runWeeklyDigests`,
  `runNightlyPurges`) plus the thirteen stand-alones — and the confirmation
  email lists each dispatcher's jobs. Behaviour changes to expect: (a) the
  editor's Triggers panel shows 16 rows, not 21, and the eight grouped
  handlers no longer appear there by name; (b) `purgeExpiredFormData` runs at
  2am instead of 3am (inside the purge dispatcher; it no-ops while
  `FORM_DATA_RETENTION_DAYS` is unset); (c) a future install that would
  exceed the quota REFUSES with nothing deleted, naming the foreign triggers
  to remove; (d) if a dispatcher's job ever throws, Admin → System shows it
  under the JOB's name. **Post-deploy: `clasp push -f`, re-run
  `installAutomationTriggers()` once (expect the "16 of the 20" log line),
  then `runAllTests()` — it adds three dispatcher gate tests; check the run
  against the count its own `Expected:` line prints.**
- **Batches S and Q of the post-cycle-19 next-steps plan (2026-09-11) add NO
  operator state — no Script Property, trigger, migration, OAuth scope or CONFIG
  value to choose — but three things change on the deployment.** (a) **The suite
  runbook is now smoke on prod, full on dev nightly**, and `runAllTests` on prod
  is the exception rather than the routine (with `INSTANCE_IS_PROD=true` it
  refuses outright). When a full run must happen mid-shift, `runAllTestsPartA`
  and `runAllTestsPartB` split it across two executions and together are exactly
  `runAllTests` — the point is the ONE project ScriptLock, which a long run makes
  live punches queue behind. Every run now prints `Expected: N registrations`
  DERIVED from the registration list (so no count needs carrying in a doc) and a
  `── Suite environment ──` block naming every deployment setting the outcome
  depends on — read that block FIRST when a run surprises you, because the last
  three surprising runs were all deployment state rather than code. (b) **Every
  Admin config editor now shows the size of what it is about to save** against the
  ~9KB-per-value Script Property cap, and a save past the cap is **REFUSED BY NAME
  with nothing written** instead of throwing an opaque platform error beside an
  audit row claiming it landed. Nothing on this deployment is near the cap today;
  the largest value is `CN_EMAIL_TEMPLATES`. (c) **Admin → System gains a Script
  Properties line** beside Drive and mail routing, stating the store's real usage —
  which is the number this work was reasoning about without being able to see.
  **Post-deploy: `runAllTests()` — check it against the count its own `Expected:` line prints.**
- **The Drive finding is CORRECT and the remedy is REVOKE-then-re-consent
  (operator diagnostic, 2026-09-14).** A mid-Batch-Q follow-on suspected the
  Admin → System Drive finding of being a false positive, because the operator
  redeployed, ran a function in the editor as instructed, and got NO
  re-authorization prompt. The one-paste `driveDiag_` settled it: in a single
  execution `DriveApp.getRootFolder()` failed with the runtime's missing-scope
  refusal AND `driveAccessStatus_()` returned `granted:false` with an empty
  `error` — they agree, so the probe is telling the truth and the scope is
  genuinely absent. **No prompt appears because Apps Script compares the required
  set against a STORED authorization record that can read "authorized" while the
  granted set is short** (granular consent with Drive unticked), so running
  another function will keep doing nothing. Fix it once, as the DEPLOYING account:
  myaccount.google.com → Data & privacy → Third-party apps & services → the script
  → **Remove access**, then run any function in the Apps Script editor and accept
  the consent screen with **every permission ticked**. Until then article images
  stay placeholders, `KB_IMAGES_FOLDER_ID` stays unset (so the `kbGetImageData`
  fallback is inert — it has no folder to scope against), the KB embed-reachability
  check cannot run, and QA recording playback is unavailable.
- **The 2026-09-11 post-push `runAllTests()` read 302/312 — ten `Admin access
  required.` failures — and the cause was OPERATOR STATE, not the round.**
  `ADMIN_EMAILS` is SET on this deployment (the Admin tier narrowed to the
  operator, exactly as the property's own entry invites), and the suite's
  manager fixture was not in it, so every admin-tier call it made was
  CORRECTLY refused: the first failure was test #97 of 312, well before the
  `adminEmails` test at #247, so the property held that value from the start
  (not overlapped-run residue, which the 2026-09-04 self-heal would have
  deleted — it refuses to touch a real address, by design). No commit in #236
  or #237 touched an admin gate, `empIsAdmin_`, `setupTestEnvironment`'s
  self-heal, or the fixture. The fix is suite-only, NO app behaviour change:
  setup appends the test manager to a real list for the run and cleanup
  strips it (the `ADMIN_EMAILS` entry above has the contract). **Post-deploy:
  `clasp push -f` (no New version needed — `Tests.js` runs from the editor),
  then re-run `runAllTests()` ALONE — expect a CLEAN run (zero failures against
  the count its own `Expected:` line prints) — and KEEP `ADMIN_EMAILS` exactly as it is.** The 17-minute runtime says the run was mid-shift (the
  documented ~6-minute quiet-window figure vs ~18 mid-shift); no lock timeout
  fired this time, but the quiet window still applies.
- **The 2026-09-10 operator testing-notes round (Batches A–D, notes 1–10) adds
  NO operator state to SET UP** — no Script Properties to create, no triggers,
  no migrations, no CONFIG values, no OAuth scopes. Three things appear on their
  own: two trailing columns on the `DeptRequests` tab (`ResolvedVia`,
  `PatientTrx` — the header self-heals to 14 wide on first use; existing rows
  read blank), one auto-managed CacheService key family
  (`presence_v1:<empId>`, ~30-min TTL — never a sheet row, never audited), and
  `QA_MEMBERS` becomes editable IN-APP (Manage → Admin → Config → **QA
  reviewers**; the property set by hand still works). Behaviour changes to
  expect post-deploy: (a) **the Dept Requests Avg/Median RESET to "—" until
  email-link resolves accumulate** — only a resolve made through the emailed
  link is timed now; a "Mark resolved" pressed in the app reads "marked in
  app" with no figure, a legacy resolved row (no source recorded) is likewise
  untimed, and the manager table's new "Not timed" column counts both;
  (b) **the Spanish Inbox median/average DROP as manual mark-resolves leave the
  sample** — the strip note names how many were timed vs marked manually, a
  manually-resolved card reads "not timed", and the resolution-share chart
  still counts them (the figures move within 5 minutes — the stats cache key
  was bumped, so a pre-deploy median is never served); (c) **Dept Requests
  cards carry the patient & TRX** in their subject and an Expand button that
  shows the sender's note (a card whose note cannot be read says why — never an
  empty panel); the daily SLA digest and the AuditLog stay label-only, but the
  `DeptRequests` tab itself is no longer PHI-free — an operator decision, the
  store stays inside the Workspace; (d) a manager-only **Auto-assign N
  unclaimed** button beside the Spanish Inbox filter strip hands every
  unclaimed request (voicemails included) to the least-loaded configured
  member, disabled with its reason when there is nothing to do — the scheduled
  version shipped 2026-09-11 as trigger #21 behind the `spanishAutoAssign`
  toggle (default OFF); (e) the Spanish "Show full request" expand
  and the Dept Requests Expand are real toggles that keep their state across a
  re-render; (f) the quiz editor no longer re-renders the whole modal when an
  option is added or removed; (g) the Team Notes Per-Rep "Coach on this"
  button is styled (it had no stylesheet rule); (h) the training-overdue
  digest and the manager brief read "Moderate", never the stored `major`;
  (i) **Team Right Now shows an "active · not clocked in" chip** for a
  teammate who has clicked or typed in the app in the last ~30 minutes but is
  not clocked in ("active · clocked out" after a clock-out) — the shell sends
  ONE `recordPresence` per real user gesture per 10 minutes per window, an
  idle or left-open window sends nothing and a poll never stamps, self is
  never flagged, and the chip's tooltip states the v1 limit: shift hours and
  PTO are NOT checked (gating them is a logged operator decision).
  **Post-deploy: run `runAllTests()`** — it adds
  `test_deptReq_detailScoped` and `test_presence_stampAndFlag` (check it against
  the count its own `Expected:` line prints);
  `test_getTeammateStatus_shapeRestricted` grew in place; the omnibus gained
  `saveQaMembers` on the admin tier and `autoAssignSpanishThreads` on the
  manager tier; `test_deptRequest_resolveLinkIdempotent` now appends a 13-col
  row and asserts `ResolvedVia` through the reader).
- **The 2026-09-09 cycle-19 audit batches (F1–F8) add NO operator state** —
  no Script Properties, triggers, migrations, endpoints, OAuth scopes or
  CONFIG values; one existing property (`MAIL_BCC_ALL`) becomes VISIBLE, which
  is the point of one of the fixes rather than a setup step. FOUR behaviour
  changes to expect post-deploy, and the first two are the ones to know about
  before someone asks. (a) **Computed hours go DOWN on any historical day that
  carried a break stamp the old pairing could not use** — a stray or inverted
  Lunch In used to un-pair the WHOLE day, so the rep was paid for every real
  break they took; the direction is always down, never up, and nothing needs
  correcting (the figures were wrong before and are right after). No existing
  report enumerates the affected days: `reportMultiBreakDays()` compares
  against the last-wins rule, not against the old index-locked pairing, and
  the sheet doctor's inverted-lunch test does not match this shape — the
  `reportBreakPairingChanges()` twin SHIPPED 2026-09-11 (run it once, see the
  Workstream-A entry) and the doctor now reports such days as `unpaired`. (b) **Manage →
  Admin → System gains a mail-routing line, and on a deployment where
  `MAIL_BCC_ALL` is set it is a standing WARNING (BLOCKING if the address is
  off-domain) that was not there yesterday, so the System badge count goes up
  by one.** That is the finding, not a regression: read the line, decide
  whether those copies are still wanted, and clear the property if not — it is
  the only way to learn the live answer, since nothing outside the deployment
  can read Script Properties. (c) On a deployment where a no-fallback store
  (`HR_DOCS_SS_ID`) is deliberately unset, reps STOP seeing "Couldn't check
  coaching, employee docs" under the Dashboard's Needs-you block, and that
  block can now reach its clean-empty state and disappear; Storage Health
  still reports the unset store, which is where an unset store belongs.
  (d) The Needs-you block now updates as soon as a rep finishes something —
  previously a completed item stayed listed for up to two minutes. **Post-deploy:
  run `runAllTests()`** — still **308** (no Tests.js change in any of the four
  batches).
- **The 2026-09-09 Drive-capability round adds NO operator state to set up —
  but it names one you already owe.** No Script Properties, triggers,
  migrations, endpoints or CONFIG values; one auto-managed CacheService entry
  (`drive_access_v1`, 5 min). Behaviour changes to expect post-deploy:
  (a) **Manage → Admin → System now reports Drive** — a line above the
  Storage inventory and a matching finding. On this deployment it will read
  **Drive access not granted (BLOCKING)** until the deploying account
  re-authorizes, because `KB_IMAGES_FOLDER_ID` has never been set and the
  running grant is missing `/auth/drive`; see the operator-state entry for
  that property for the three-outcome test that distinguishes a missing
  re-consent from a genuine Workspace block. (b) **A failed image export now
  says WHY** — the sticky save toast names the unset property or the stored
  folder that would not open, carries Apps Script's own message, and appends
  the re-auth instruction only when the failure is actually a scope refusal.
  Once the grant is in place, expect the SECOND, already-documented block
  behind it: this domain forbids the folder's domain-link sharing, so the
  Drive thumbnails 403 for reps and the `kbGetImageData` fallback renders the
  images instead — that is working as designed. **Post-deploy: run
  `runAllTests()`** — still **308** (no Tests.js change; the four new pins are
  Node-side, which is the point — the editor suite makes no DriveApp calls).
- **The 2026-09-04 boot-timing + QA icon round adds NO operator state** — no
  properties, triggers, migrations, endpoints or CONFIG values; the `ViewUsage`
  tab gains a trailing `BootTiming` column whose header self-heals on the
  first beacon after deploy (older rows read as untimed). Behaviour changes to
  expect post-deploy: (a) **Admin → Overview → Feature usage gains a "Startup
  time · 7d" line** — median and p90 seconds to the shell, to the first server
  call, and to the first content paint, from boots recorded since the deploy;
  it reads "no timed boots yet" until reps have opened the app on the new
  build, and it deliberately excludes the Google sign-in redirect (the page
  cannot see it). Read it for a week before deciding on a pre-shift warm-up —
  the honest answer to "warm the app before each shift" is that a trigger
  cannot reach the browser and the 5-minute caches expire before the shift;
  an open tab or pinned pop-out left overnight IS the warm start, and the
  pop-out tooltip now says so; (b) **the QA sidebar + Recordings tab carry a
  waveform glyph** instead of the headset. Admin QA access needed no change:
  `canSeeQa_` admits every manager, and admins are a subset of managers, so
  the operator already sees all four QA tabs; `QA_MEMBERS` is only for
  non-manager reviewers. **Post-deploy: run `runAllTests()`** — still **308**.
- **The 2026-09-03 Manage Time feedback round adds ONE optional Script
  Property (`MAIL_BCC_ALL`, its own entry above) and no other operator state**
  — no triggers, migrations or CONFIG values; one new MANAGER-gated endpoint
  (`updatePunchAdjustStatusBulk`). Behaviour changes to expect post-deploy:
  (a) **Pending Time Off and Pending Punch Adjustments sit side by side**, the
  adjustments card carries checkboxes + Approve/Deny Selected once there are
  two or more, and a decided row leaves the list the moment you click — the
  full round trip (lock, Timesheet write, mirror, decision email) still runs,
  it just no longer holds the screen; (b) **the Punch Activity chart and every
  live-status sparkline skip weekends** ("last 8 workdays"); the Pending
  sparkline keeps calendar days on purpose; (c) **the live-status cards are
  wider with the Edit-day / Pay-statement buttons top-right and a taller
  chart**; (d) **Day Edit no longer overwrites a time you typed before its
  punches loaded**, and a prefill that fails disables Save instead of offering
  a blank form whose save would delete the day's punches; (e) with
  `MAIL_BCC_ALL` set you receive a copy of every email the app sends. Two
  answers from the round worth recording: **Day Edit sends NO email to the
  agent** (only the adjust-REQUEST decisions and time-off decisions email the
  rep — `managerSaveDay` never has), and **a manager edits a rep's day
  directly with Day Edit; the request queue is the rep-side flow**, there is
  no manager-filed adjust request and none is needed. (The Metrics 30-day
  trends walked calendar days until the 2026-09-04 follow-ons round — see
  that entry; they walk workdays now.)
  **Post-deploy: run `runAllTests()`** — still **308** (the omnibus gained
  the `updatePunchAdjustStatusBulk` case IN PLACE).
- **Design handoff PR 6 (2026-09-02, the Time Clock surface) adds NO operator
  state** — no Script Properties, triggers, migrations or CONFIG values; ONE
  new rep-callable read endpoint (`getMyPendingTasks`, read-only, per-rep
  cached 2 min on clean rounds only) that composes six EXISTING reads, so
  nothing new must be shared or granted. Behaviour changes to expect
  post-deploy, all on the Dashboard: (a) **a "Needs you" block leads the main
  column** — overdue coaching, unsigned docs, due call-backs, yesterday's
  calls without a note, pending training and open/incoming department
  requests, overdue first, each row a link into the right tab; it disappears
  entirely when a rep has nothing outstanding, and a source that could not be
  read is NAMED at the bottom rather than silently omitted; (b) **the punch
  buttons sit directly under the clock card** (measured: their top moved from
  704px to 367px at 1440×900), above the shift strip; (c) **the clock card
  carries a state line** ("On the clock · 5h 54m worked") on a dark scrim, and
  the hours figure appears ONLY there — the greeting sentence and the shift
  strip no longer repeat it; (d) **the world-clock strip, the shooting star,
  the greeting's "On the clock" pill and the pending-Training card are gone**
  — training now lives in Needs you, and the extras row shows Spanish Inbox
  beside Requests for bilingual reps or Requests alone for everyone else;
  (e) **break chips show their state** (taken struck through, the next one
  outlined with "· in Nm" inside 90 minutes) instead of a separate next-break
  chip; (f) **the greeting no longer rotates What's-new slides while a rep is
  on the clock.** The pinned pop-out is unchanged: it hides the block and
  makes no extra call. **Post-deploy: run `runAllTests()`** — it adds the new
  `pendingTasks_requiresEmployeeAndShape` case (check it against the count its own `Expected:` line prints). **The operator's
  2026-09-02 4:35 PM run read 303/308:** one REAL bug (the coaching nudge's
  once-per-day guard compared frames — fixed, `coachStampDayMgr_`) and four
  test-side faults (the TEST rows' timezones had been flipped with the real
  agents' — setup now restores them; the resume test read `day.incomplete`
  where the builder returns `isIncomplete`; the multi-break test still refused
  a trailing open break the 2026-09-02 fix accepts by design). The run took
  25 minutes mid-shift — the documented lock-contention window, though no
  lock timeout fired. Re-run after the next `clasp push -f` and expect a CLEAN
  run (the six design-handoff PRs ship on one deploy, so one run covers them all;
  its own `Expected:` line carries the count).
- **The break coverage planner (operator 2026-09-03) adds NO operator state to
  SET UP — but its demand layer reads a tab another repo writes.** The strip at
  the top of Manage → Admin → Config → Break schedules computes who is on the
  desk per 15 minutes from the schedules as edited (unsaved), over a background
  layer of average inbound call volume by time of day. That layer reads the
  CDR Report spreadsheet's **`Inbound Calls`** export tab, written by
  `call-data-reporting`'s `inboundCallsExport.js` (its Op State #49 — the
  "Inbound Calls tab export" trigger must be installed there, and the tab must
  carry the `Call Start` / `Is Internal` columns 16–17). Missing tab, missing
  columns, or no rows in the trailing window → the strip renders WITHOUT the
  layer and names why; nothing else on the card degrades. Seven CONFIG keys
  ship seeded (`CDR_INBOUND_TAB`, `CDR_INBOUND_PST_TO_CST_HOURS` — a
  hand-mirror of the CDR repo's `INBOUND_HEATMAP_CST_SHIFT_HOURS`,
  `BREAK_COVERAGE_SLOT_MIN` 15, `BREAK_COVERAGE_VOLUME_DAYS` 28,
  `BREAK_COVERAGE_VOLUME_MAX_ROWS`, `BREAK_COVERAGE_VOLUME_CACHE_SEC` 1h,
  `BREAK_COVERAGE_VOLUME_QUEUES` = the four Customer Success entry queues —
  empty = every inbound queue); all CONFIG-only. ONE new admin endpoint
  (`getBreakCoverage`, joining the INV-136 admin tier). **Behaviour changes to expect
  post-deploy, and the second one is the point:** (a) the Admin card leads
  with the strip — cells toned by the Coverage planner's own thresholds,
  click a cell for who is away; it re-derives as you type and says "Live
  preview"; (b) **Manage → Coverage will show MORE amber/red hours than
  before** — the planner counted a rep on lunch as present until now, and a
  team whose lunches cluster at noon will see its noon band drop. That is the
  fix reporting a gap that was always there, not a data change. **Post-deploy:
  run `runAllTests()`** — still **308** (the omnibus gained the
  `getBreakCoverage` admin case IN PLACE).
- **Design handoff PR 5 (2026-09-02, the QA surface) adds ONE optional Script
  Property and no other operator state.** `QA_AUDIT_TARGET_PER_PERIOD` (1..50)
  overrides the CONFIG seed of **3** sampled calls per employee per audit
  period without a redeploy; unset is fine. No triggers, no migrations: the
  `QaRecordings` header SELF-HEALS its two new trailing columns
  (`DurationSec`, `SkipReason`) on first use, and a `QaExemptions` tab
  auto-provisions the first time a manager grants an exemption. Behaviour
  changes to expect post-deploy: (a) **the Recordings tab opens on
  COVERAGE** — a period control (this month / this quarter / last quarter),
  a summary strip, and a per-employee table saying who still owes a sampled
  call; the recordings themselves sit below it as a sortable table with a
  Skipped chip, a Length column (filled in as recordings are opened — the
  first open of each writes its duration back), and an amber
  "Unattributed" where no agent is set; (b) **"Sample 3 for me" became
  "Sample the gaps for me (N)"** — N is the team's shortfall this period,
  and the sampler no longer pulls a covered agent ahead of one still short;
  (c) **managers can Grant an exemption** to a rep with two covered periods
  at 4.5+ and no criterion under 4 (a `QaExemptions` ledger; one period at a
  time; Revoke on the same row) — a QA member who is not a manager sees the
  eligibility but no button; (d) **Skip asks for a reason**, which shows on
  the queue row; (e) **typing a comment PAUSES playback and pins the
  moment** — the time is editable, and Post & resume / Post & stay paused /
  Discard replace the single button; a comment now lands where you started
  typing, not where the player drifted to; (f) the detail is two panes on a
  wide screen with Skip / Start review / Mark done in the header, the
  scorecard carries 1/3/5 anchors + a running average, and every score chip
  is toned (≤2 red, 3 neutral, ≥4 green); (g) a manager gets **Coach on this
  call** on an attributed recording, which opens the Coaching composer with
  the timestamped comments as the narrative; (h) My Reviews (still hidden
  from agents per operator decision 13) leads with a read-only callout and
  carries the same ±5s / speed transport as the detail. **Post-deploy: run
  `runAllTests()`** — still **307** (the QA gate case grew IN PLACE to 15
  endpoints with `qaSetRecordingDuration`, and the omnibus gained
  `qaSetExemption` on the manager tier).
- **Design handoff PR 4 (2026-09-02, the Coaching surface) adds NO operator
  state to SET UP — but re-run `installAutomationTriggers()` once** so the
  NINETEENTH trigger (`sendCoachingRecapDigest`, Friday manager-tz 8am) exists;
  until it does, minor/moderate/praise coaching reaches reps only in the app
  (critical items email immediately regardless). ONE CONFIG constant
  (`CONFIG.COACHING_RECAP_DAYS`, 7, code-only) and FIVE auto-managed TRAILING
  columns on the HR store's `Coaching` tab (`RepResponse`, `FollowUpAt`,
  `NudgedAt`, `NoteDate`, `QaFileId` — the header self-heals on first use;
  existing rows read blank). Behaviour changes to expect post-deploy: (a) **the
  Coaching tab is rebuilt** — managers land on a "Who needs a 1-on-1" signal
  board with a filter strip and a side DRAWER for logging (Coaching ⇄ Praise,
  severity chips where the middle tier now READS "Moderate" — the stored value
  is still `major`, nothing migrates); reps get KPIs, a callout naming their
  oldest open item, a Recognition feed for praise and an optional reply box
  beside each Acknowledge; (b) **ages, the overdue window and the median count
  BUSINESS days** — an item logged Friday afternoon is not overdue on Monday,
  and the overdue counts you have been reading will get smaller, with a note
  under the KPI strip saying what is excluded; (c) **praise no longer counts as
  open or against the ack rate**, so both figures move; (d) **only a CRITICAL
  item emails the rep at once** (cc you; a critical void sends a withdrawal) —
  minor/moderate/praise arrive in a Friday recap per agent that names
  severity, date and who logged it but never the narrative; (e) managers gain
  **Nudge** (re-sends the reminder, once per item per day) and **Revisit**
  (a follow-up date; a past one flags the item) on each card; (f) the Voided
  filter is the only place a voided item appears — reps never see them.
  **Post-deploy: run `runAllTests()`** — it adds the recap trigger
  gate + the critical-only mail test, which drives `createCoaching` through
  the `_TEST_OVERRIDE_COACH_MAIL` seam so no real email leaves.
- **Design handoff PR 3 (2026-09-02, the Manage surface) adds ONE CONFIG
  constant and no other operator state** — `CONFIG.PUNCT_MAX_RANGE_DAYS` (92,
  code-only; no Script Property, triggers, migrations or new endpoints — every
  new `getPunctualityReport` field is ADDITIVE and the client guards each one,
  so deploy skew in either direction renders as before). Behaviour changes to
  expect post-deploy: (a) **Manage → Manage Time is regrouped** — the cards
  that need a decision (Pending Time Off, Missed Clock-Outs, the adjustment
  queue, Live Status, Team Punches) come first under "Needs you", and Export /
  PTO reconciliation / sheet doctor / Recent Punches / Recent Activity sit
  under a collapsed "Periodic" heading whose summary line says "all clear" or
  names the drift without expanding; (b) **Punctuality gains presets** (7d /
  30d / QTR behind the same chips Metrics uses), a summary strip with a change
  vs the prior range, an Outliers panel that appears only when someone is
  under 75% or averaging >15 min late, and a chevron per rep opening a
  day-by-day strip (late / on time / off / holiday / no punch), a four-week
  trend and a "Coach on this" button that opens the Coaching composer
  pre-filled; a custom range longer than 92 days is now refused by name;
  (c) **Coverage gains forward presets** (This week / Next week / Next 2
  weeks) on the same chips; (d) **on a phone, every view's app-bar control
  (the Punctuality/Coverage presets, Intake's EN/ES toggle) now sits UNDER the
  title** instead of beside it — a shared-component fix the mobile shoot
  measured. **Post-deploy: run `runAllTests()`** — still **305**.
- **Design handoff PR 2 (2026-09-02, the Admin surface) adds NO operator
  state** — no properties, triggers, migrations, endpoints or server changes
  (the two health payloads are read as before; everything moved is client-side).
  Behaviour changes to expect post-deploy: (a) **Manage → Admin gains a
  System sub-tab** between Overview and Tags — a "Needs attention" list at the
  top (each item names the fix and links to the sheet or tab it concerns),
  the Storage inventory as a table with a chevron per row for its detail, and
  the Automation detail panel below; the tab carries a count badge while
  anything is open; (b) **the three Overview status cards are now buttons**
  that land on the matching System section — the old "System details"
  disclosure on Overview is gone; (c) **a failed health read now renders a
  warn card and a "could not be read" finding** instead of a muted line, and
  the card reads "Unavailable" rather than a stale tone. Expect the System tab
  to reach "Nothing needs attention" on a healthy deployment — the raw CDR
  name lists and the by-design-unset HR/QA/External stores are listed under
  "checks passing" with their counts, never as warnings. **Post-deploy: run
  `runAllTests()`** — still **305**.
- **The 2026-09-02 operator round (note line breaks + the Day Edit in-progress
  break) adds NO operator state** — no properties, triggers, migrations or
  CONFIG values. TWO behaviour changes, both visible immediately on deploy:
  (a) **a Resolution or Issue written with paragraph breaks now KEEPS them in
  the email and its preview.** The break was never lost in storage — the note
  fields are `white-space: pre-wrap`, so Enter stores a real newline and the
  CRM paste always carried it — but HTML collapses a bare newline, so the email
  rendered one run-on block. Existing notes re-render correctly; nothing needs
  re-typing. The same formatter feeds the three manager digests, so a
  multi-line Issue now renders multi-line there too and those rows will be
  taller. (b) **Day Edit saves normally for a rep who is on lunch RIGHT NOW.**
  The first A4 build refused a break with a leave and no return as malformed,
  which made the modal unsavable for anyone mid-break — so a manager could not
  correct a mistyped clock-in for someone out at that moment. A trailing
  open break is now accepted and round-trips as a lone Lunch Out; a return with
  no leave, and a half followed by further rows, are still refused by name.
  This was caught by `runAllTests()` on the operator's own pre-deploy run, in
  the window the runbook exists to create. **Post-deploy: run `runAllTests()`**
  — still **305**.
- **The 2026-09-01 multi-break round (Workstream A) adds NO operator state, but it
  CHANGES COMPUTED HOURS on some historical days — run the report before you
  deploy it.** `calcHours_` now deducts EVERY break pair instead of only the
  last, so a rep who took two breaks is no longer paid for the earlier one.
  Two 30-minute lunches used to deduct 30 minutes; they now deduct 60. **Every
  affected day gets SHORTER — there is no direction in which this pays more.**
  **OPERATOR ACTION, before the deploy: run `reportMultiBreakDays()` from the
  Apps Script editor** (and, since 2026-09-11, its twin
  `reportBreakPairingChanges()` — same gate, same reader, lists the days the
  cycle-19 F1 greedy pairing changed; see the follow-ons entry) (read-only — it writes no sheet, no audit row, no cache;
  manager-gated like the trigger handlers). It scans the live Timesheet AND
  `TimesheetArchive`, dedupes rows present in both, and logs every rep/date that
  moves with old-vs-new hours and the break times involved. A clean result logs
  "NO historical day changes", which is the expected outcome on a team that has
  not been taking second breaks. Nothing needs correcting either way — the
  figures were wrong before and are right after — but you should know which
  timesheets change before someone asks. Behaviour changes to expect
  post-deploy: (a) the hours figure on the timesheet, pay statement, team
  calendar, employee calendar and the PTO ACCRUAL all move together for such a
  day (they share one arithmetic); (b) the sheet doctor STOPS offering to
  collapse a matched second break pair — that offer would have deleted recorded
  unpaid time — while still flagging an UNPAIRED break row and a repeated
  Clock In/Clock Out; (c) an ordinary single-break day is byte-identical
  everywhere. **A4 (same day) closed the last gap: the Day Edit modal now lists
  every break pair with add/remove, so opening and saving a multi-break day is
  safe** — the earlier "avoid Day Edit on a day the report names" warning is
  lifted. Range mode (a filled **To** date) deliberately still accepts ONE break
  pair and refuses more by name: adding N pairs per day is not idempotent across
  a re-apply, and replacing them would contradict range mode's additive contract
  (a blank punch is left unchanged, INV-108).
  **Post-deploy: run `runAllTests()`** — it adds the new
  `calcHours_multipleBreaks` smoke case — the operator's split-shift day,
  two ordinary lunches, an unpaired leave, and overnight ordering; plus A4's
  `managerSaveDay_multipleBreaks` integration case.
- **The 2026-08-31 team-punches-calendar round adds NO operator state** — no
  properties, triggers, or migrations; one new MANAGER-gated read endpoint
  (`getTeamCalendar` — not admin-tier, so INV-136's count is unchanged).
  Behaviour change to expect post-deploy: **Manage → Manage Time gains a
  "Team Punches" card** below Live Status — a month calendar (the Time/PTO
  calendar's look: day cells carry a reps-punched badge, off-counts, PTO
  dots, holiday stars, and an amber tint when any rep's day is incomplete)
  with a full-width team punch table for the clicked day (one row per rep:
  ClockIn / LunchOut / LunchIn / ClockOut / Hours, ADJ chips, absent reps
  as muted "no punches" rows) and a pencil per row opening the existing Day
  Edit modal prefilled to that rep + date (only within the 30-day adjust
  window). Reading past the live Timesheet tab is deliberately NOT done —
  an archived-away month says so and points at the export. **Post-deploy:
  run `runAllTests()`** — still **296** (the omnibus gained the
  `getTeamCalendar` case IN PLACE).
- **The 2026-08-28 #4 round (ALL-CST policy companions) adds NO operator
  state to SET UP — but carries the roster RUNBOOK below, which is the
  point of the round.** The operator clarified that **every agent, offshore
  included, works a CST schedule** (PH 8:30–17:00 CST, India 8:00–17:00
  CST), which makes the roster `Timezone` column the schedule FRAME and
  `America/Chicago` the correct value on every row (see the amended
  Timezone-model entry). Code changes: `getEmployeeState` ships
  `workAnchorTz` (additive), `tzMismatchCheck_` now warns on
  profile-vs-work-anchor offset mismatch (the browser comparison is retired
  — an offshore browser differing from a correct CST profile is
  normal-by-policy), and `CONFIG.SHIFT_SCHEDULE.BY_TIMEZONE` ships empty
  (the Manila-local entry was wrong under the policy). Cleanliness was
  VERIFIED before the flip was recommended: the sheet-tz axis
  (`tzEquivalent_`, S1.1, Storage Health) never reads `EMP.TIMEZONE` —
  zero overlap. **RUNBOOK, in order:** (1) deploy this round (New
  version); (2) on a **WEEKEND** (no rep works Sat/Sun CST, so no shift
  straddles the seam), edit the Employees sheet: `Timezone` =
  `America/Chicago` on EVERY agent row, and column O = `8:30-17:00` for PH
  agents (India = the 8:00–17:00 DEFAULT, no column O); the roster cache
  picks it up within 5 min; (3) in Manage → Admin → Config → Break
  schedules, keep/put all break times in the **Default** section as CST
  wall times and Revert/delete any per-timezone section; (4) **before
  Sept 1** (the first hours-driven August accrual credit, 18:00 CST):
  review offshore agents' August timesheets — pre-flip split days read
  INCOMPLETE and under-credit the accrual; repair pairs via Day Edit onto
  one date, or top up balances manually afterward (credits are deltas and
  each audit row names `hoursWorked=`, so the shortfall is computable).
  **Use the STANDING PRE-FLIGHT for this** (column-Q entry): open the rep's
  PAY STATEMENT for the month — it reads days through the same `calcHours_`
  the credit does, so it shows exactly what the credit will see, with no
  timezone inference. To SKIP a month whose hours are unrecoverable, set
  column R to that month (zero-padded) — a forward stamp is honored;
  do it AFTER that day's 18:00 run so the seed round cannot race it;
  (5) between deploy and the flip, offshore agents see one sticky
  once-a-day warning naming their profile tz vs the CST anchor — that is
  the new check being accurate, and it stops the moment their row is
  flipped. Behaviour changes to expect post-deploy: the old
  browser-vs-roster daily warning disappears for correctly-configured
  offshore agents; agents whose roster row still carries a non-CST (or
  blank → Kolkata-fallback) tz get the new profile-vs-anchor warning
  instead. **Post-deploy: run `runAllTests()`** — still **296**.
- **The 2026-08-28 #3 round (Team Notes load speed + the Storage Health QA
  line, operator follow-up) adds NO operator state** — no properties,
  triggers, migrations, or endpoints (client SWR + one additive Storage
  Health row). Behaviour changes to expect post-deploy: (a) **Team Notes'
  Training / Review Candidates queues and the Stats tab RE-paint instantly**
  on a re-enter or tab switch from the session's last CLEAN round and
  refresh behind the "Refreshing…" pill — the first open of a session still
  does the real cross-rep Sheet walks, a degraded round (unreadable rep
  Sheets) renders with its warning but is never the instant paint, and a
  failed refresh keeps the painted queue with a warn toast (Per-Rep and
  Search deliberately stay fetch-on-demand — bounded reads, not the slow
  ones); (b) **Admin → Storage Health gains the QA (recordings) store row**
  — its retention column shows the LIVE `QA_REVIEW_RETENTION_DAYS` window
  ("Review-record purge ENABLED — N days …" once you set it, the disabled
  default otherwise), and an unset `QA_SS_ID` reads as a muted "not set"
  fact rather than a warning (no fallback store, by design). **Post-deploy:
  run `runAllTests()`** — still **296**.
- **The 2026-08-28 follow-ons + perf round (My Reviews waveform, QA review
  retention tier, Training/Manage load speed) adds NO operator state to
  SET UP — but re-run `installAutomationTriggers()` once** so the
  EIGHTEENTH trigger (`purgeOldQaReviews`, daily manager-tz 2am) exists.
  Installing it is harmless: the window defaults to **0 = disabled** and
  the run also no-ops while `QA_SS_ID` is unset. To ENABLE review-record
  retention later, set Script Property **`QA_REVIEW_RETENTION_DAYS`** to a
  day count — the purge irreversibly deletes `QaComments` + `QaScorecards`
  rows older than the window; the `QaRecordings` index and the Drive audio
  files are NEVER touched, and Automation Health shows a "QA review-record
  purge" last-seen row only while the window is set (INV-186). Behaviour
  changes to expect post-deploy: (a) **My Reviews' Play button now renders
  the waveform** with click-to-seek where the browser can decode the audio
  (decoration — an undecodable format keeps the plain player; currently
  reachable only by QA members/managers per the gate entry above);
  (b) **Training (My + Team) and Manage Time RE-enters paint instantly**
  from the session's last load and refresh behind the "Refreshing…" pill —
  the operator's "these pages take longer to load" report; the FIRST open
  of a session still does the real server work (Team Training fans in five
  RPCs; Manage runs the app's heaviest live read), a background refresh
  never wipes an in-progress assign form / checked bulk-select boxes / an
  open overlay (the fresh data waits, warm, for the next render), and a
  failed refresh keeps the painted view with a warn toast instead of an
  error screen (only a cold failure shows the error card). **Post-deploy:
  run `runAllTests()`** — it adds the new
  `triggerGate_qaReviewPurge_nonManagerThrows` case.
- **The 2026-08-27 correction rounds (sender identity, brand sweep, KB editor
  loaders — PRs #189/#190/#191) add NO new operator state to SET UP** — no
  triggers, migrations, CONFIG constants, or new endpoints; the one Script
  Property involved (`REP_SENDER_FROM`) already existed and **the operator SET
  it to `customersuccess@universalmedsupply.com` mid-round**, so rep-initiated
  sends now go out from that alias via GmailApp (which also records each send
  in the deployer's Gmail Sent folder — its own entry has the details).
  Behaviour changes to expect post-deploy: (a) **rep-initiated emails carry the
  agent's name ALONE as the From display name** — the former org suffix was
  the WRONG company name and fired live on a pilot send; (b) **the sending
  agent is self-BCC'd** their own copy of every dept/external/intake email
  (their inbox — a true agent Sent-folder entry is impossible, the app sends
  as the deployer); (c) **the composer warns dismissibly at Preview when
  Patient Name & TRX is empty** (Continue anyway / Go back — a pilot email
  went out without one); (d) **every user-facing string now reads
  "UniversalMed Supply"** — the wrong name shipped in 14 more places
  (external email greetings/sign-offs, the public form page, the
  Access-Restricted page), all corrected, with a derived BRAND tripwire
  banning the wrong literal from every shipped file; (e) **the KB editor's
  Save and both Doc/Sheet conversions show in-button loaders** (Save names
  the image-export count when that is the slow part), and a converted Doc's
  images preview as a dashed pending chip saying they appear after Save
  instead of bare alt text. **Post-deploy: re-do the email spot-check** (one
  dept + one intake email — From = the agent's name alone, sender address =
  the customersuccess@ alias, Reply-To = the agent, and the agent's own copy
  in their inbox) and press Save on the converted Doc from testing to see
  its images export. **A same-day follow-on added the deploy-version
  beacon** (also NO operator state — one auto-managed CacheService key,
  `client_build_hash_v1`): after every future New-version deploy, each open
  window shows a sticky "Team Tools was updated — reload" toast with a
  Reload button within ~20 minutes, instead of running the old client until
  the next morning's boot. Nothing to configure; deploys work exactly as
  before. Post-deploy `runAllTests()` gains the new
  `deployStamp_requiresEmployeeAndHashes` case. **The same day's Part A
  round (the live timezone reports) also adds NO operator state** — no
  properties, triggers, migrations, or sheet edits (the roster Timezone
  cells were checked and CORRECT; the fault was read-side recovery, not
  data). Behaviour changes to expect post-deploy: (a) **the displayed
  timestamps of ALL historical notes on a drifted-tz per-rep sheet
  self-correct** — the operator's own notes stop reading 1:46 AM and show
  the as-written CST wall time; (b) **the PH rep's "missing" notes reappear
  under the correct day** — today's rolling stack, History groups, EOD
  digests, coverage counts and search date filters all read the same
  corrected DateLocal (the stored rows were never wrong, so nothing needs
  re-entering); (c) re-pinning a drifted sheet's tz by hand is no longer
  required for note reads — though new sheets are still provisioned pinned.
  **Post-deploy spot-check: log a note and confirm the card's time matches
  your wall clock; have a PH agent confirm a fresh note appears in today's
  Log immediately.**
- **The Dept-Requests in-place resolve (operator 2026-08-24) adds NO operator
  state** — no Script Properties, triggers, migrations, CONFIG constants, or
  endpoints (client-only; `resolveDeptRequest` is unchanged). ONE behaviour
  change: **"Mark resolved" no longer reloads the Dept Requests page.** The
  one card shows a loader and swaps to its resolved tone in place, so the rest
  of the list keeps its position and any active status/department filter is
  preserved. A manager additionally sees the per-department aggregate refresh
  a moment later (that half IS server-derived, so it takes one quiet refetch);
  a rep's resolve makes exactly one server call. **Post-deploy: resolve one
  request and confirm the list does not blank** — that is the whole check.
- **The pilot-feedback rounds 1 + follow-ons + 2 (2026-08-21 → 2026-08-24)
  add NO operator state to SET UP** — no triggers, migrations, CONFIG
  constants, or new OAuth scopes (GmailApp was already authorized by the
  Spanish inbox). ONE new OPTIONAL Script Property exists (`REP_SENDER_FROM`
  — the dormant neutral-sender alias, its own entry below; nothing to do
  unless you want it), and two AUTO-MANAGED tabs appear on first use:
  `SpanishClaims` (ADP sheet, PHI-free) + `ScheduledCalls` (the forms PHI
  store — the standing `FORMS_SS_ID` recommendation now covers it).
  Behaviour changes to expect post-deploy: (a) **rep-initiated emails (dept /
  external / intake) arrive with the agent's identity** — From display name
  is the agent's name (the org suffix was dropped by operator correction
  2026-08-27 — wrong company name), Reply-To the agent — so replies land
  in the sending agent's inbox instead of the deployer's, and since the same
  correction round the sending agent is self-BCC'd their own copy (the org
  CC/BCC copies are unchanged; automated digests/alerts/exports keep the
  system identity); (b) flagging a note REVIEW offers an optional comment (the
  training-question pattern) which renders on cards/queue and as a `Comment:`
  line in the weekly Review digest; (c) the Call Notes form gains an
  **Outbound call** toggle — an info-toned pill on cards, an Outbound filter
  chip, an outbound count in History group headers, and an opt-in
  `{callDirection}` copy-template token (the default paste is byte-identical);
  (d) **Spanish Inbox pending cards gain Claim / Release / manager-Assign**
  (advisory, INV-31's seven-endpoint gate); (e) reps can **schedule call-back
  reminders** (bell in the Log header + note-card More-menu) that chime +
  sticky-toast in any open window incl. the pinned pop-out — a closed browser
  gets nothing, as the modal copy states; (f) the Automation Health catalog
  card may show NEW warnings naming Offerings E/F cells that are not real
  http(s) URLs — an existing silent dead link being reported, not a new
  fault. **Post-deploy: run `runAllTests()`** (incl. the two new Spanish gate
  cases) **+ the email spot-check** — one dept email + one intake email,
  confirming the From name + Reply-To; then claim a pending Spanish request
  from a second account and schedule a reminder 2 minutes out.
- **The cycle-18 SEAMS round F1–F5 (2026-08-21) adds NO operator state** — no
  Script Properties, triggers, migrations, CONFIG constants, or OAuth scopes;
  three of the five findings touch only tests/docs. ONE behaviour change to
  expect post-deploy: an Offerings column-E/F value that is not a real
  `http(s)://` URL (a `javascript:` scheme, a schemeless `www.example.com`)
  no longer renders as a brochure link / device image in the PPD
  recommendation cards — preview modal AND sent email — joining the
  blank-cell path, exactly as the Catalog tab already treated it. Real
  https URLs render byte-identically. If a brochure link stops appearing
  after this deploy, check the cell for a missing `https://` prefix.
  Deploys with the normal single `clasp push -f` + New version (it ships
  together with the still-owed PR #176 deploy). **Post-deploy: run
  `runAllTests()`** as usual.
- **The cycle-18 pre-audit batches 8 + 5B (2026-08-21) add NO operator state at
  all** — no Script Properties, triggers, migrations, CONFIG constants, or new
  OAuth scopes. Behaviour changes to expect post-deploy: (a) **Intake gains a
  fifth tab, Catalog** — a read-only browse of the same Offerings catalog the
  PPD engine recommends from, so a rep can look up a HCPCS code, a weight
  capacity or a brochure link without opening the Intake spreadsheet (which also
  holds the PHI submission tabs). It shows what is in columns A–F, so the
  operator note about **columns E (pdfLink) and F (imageUrl)** now applies to a
  rep-facing surface as well as to the recommendation cards: a blank E or F
  renders "no image"/an unlinked code on the browse card too. A row whose
  weight capacity is unrecorded says so rather than showing a blank, because
  that row is excluded by the engine (F9). (b) **Managers can open any rep's pay
  statement** from a second button on each live-status card — the server branch
  has been manager-gated since 2026-08-17 and simply had no UI; the per-day
  "Request edit" buttons are correctly absent when viewing someone else. (c)
  **Ctrl+P now produces a usable page** — previously a modal printed one
  screenful and dark mode printed near-white ink on white. The pay statement has
  its own Print button. (d) **Every form control now announces a name to a
  screen reader**, including all three public-form templates; nothing visual
  changed. **Post-deploy: run `runAllTests()`** as usual.
- **The cycle-18 pre-audit batches 1+2 (2026-08-19) add NO operator state to set up** — no
  Script Properties to create, no triggers, no migrations, no CONFIG values to choose. ONE
  auto-managed property appears on first use: `AUTOMATION_LAST_ERRORS` (see the storage-map
  note). Behaviour changes to expect post-deploy, both of them the point of the round:
  (a) **Admin → Automation Health and the daily failure digest may report NEW lines** — the
  per-job liveness check is now derived from a table covering seven audit-row jobs instead of
  only the nightly reconcile, so a retention/archive window enabled WITHOUT its trigger
  installed, or a PTO accrual that failed, now says so. That is a real gap being reported for
  the first time, not a new fault — re-run `installAutomationTriggers()` if a trigger is
  genuinely missing. A job that legitimately writes no row on a healthy deployment (retention
  disabled, no accruing rep) is never checked, so a clean deployment stays silent.
  (b) **The manager daily brief (if the flag is on) may arrive with an "Incomplete brief"
  banner** naming a source it could not read, and will send even when the readable sections
  are clear — previously it dropped the failed section silently while still suppressing the
  digest that covered it. **Post-deploy: run `runAllTests()`** as usual (the accrual +
  automation-health integration tests are editor-only).
- **The 2026-08-19 accrual REBUILD (operator: "3.08 PTO hours per 80 hours
  worked, 8 hours per day, and PtoEnabled will be TRUE") SUPERSEDES the
  days-per-calendar-month model of the two 2026-08-18 entries below.** Same
  machinery — same trigger, same column-R stamp, same in-arrears
  idempotence, same audit action, same `ROSTER_CACHE_KEY` v11 — only the
  AMOUNT changed: a credit is now the PTO earned from the hours the rep
  actually WORKED in each owed month, not a flat monthly figure. Two new
  CONFIG constants, `PTO_ACCRUAL_BASIS_HOURS` (80) and `PTO_HOURS_PER_DAY`
  (8); both CONFIG-only, so changing them is a redeploy. **What an operator
  must do differently from the 2026-08-18 instructions:** column Q now holds
  **PTO hours per 80 hours worked** (`3.08` for the PH team), NOT days per
  month — a cell left at `1.25` from the earlier round would now read as
  1.25 PTO hours per 80 worked, roughly a third of the intended rate, so
  **re-enter every column-Q value in the new units**. Everything else in the
  follow-up entry still holds: re-run `installAutomationTriggers()` once,
  and stop routine manual top-ups. Behaviour to expect: a rep who worked no
  hours in a month is credited NOTHING (correct under an hours rule) and
  still gets an audit row saying so; a day missing a clock-out is reported
  as `incomplete day(s) NOT counted` rather than counted as zero; and the
  Time/PTO tile drops the year-end projection and the progress bar it
  carried on 2026-08-18 — an accruing balance has no ceiling to fill and no
  knowable future work pattern to project from, so both were invented
  numbers. **Post-deploy: run `runAllTests()`** — the rewritten
  `test_creditPtoAccrual_seedCreditIdempotent` now writes two 8-hour test
  days and asserts the credit the hours imply.
- **The 2026-08-18 accrual-CREDIT follow-up — ITSELF SUPERSEDED the next day
  by the hours-driven REBUILD above; read this entry for the machinery
  (trigger, stamp, idempotence, enable convention), NEVER for the amount.**
  (operator: "I would rather the system compute the accrued balance") It
  superseded the display-only accrual model shipped earlier the same day. It adds ONE auto-managed roster
  column (R `AccruedThrough`), ONE new trigger (`creditMonthlyPtoAccruals`,
  daily manager-tz 18:00 — the seventeenth), the `PtoAccrualCredit` audit
  action, and `ROSTER_CACHE_KEY` v11. **THREE operator actions:**
  (1) **re-run `installAutomationTriggers()` once** — without it no credit
  ever fires (the trigger doesn't exist yet); (2) fill column Q for
  accruing agents (as before); (3) **STOP the routine manual monthly
  top-ups for those agents the day their rate is set** — the system now
  adds the accrual for each completed month on the 1st (in arrears — as of
  2026-08-19 that amount comes from the month's real worked hours, not a flat
  monthly figure), and a manual top-up on top of it double-credits. Enable convention: the balance is
  presumed current through the END of last month (the first automated
  credit lands on the 1st of next month, for this month). One-off
  corrections remain fine any time — credits are deltas, they compose.
  Verify after the first month boundary: Manage → Admin → Automation
  Health shows a "PTO accrual credit" last-seen row, and the AuditLog
  carries one `PtoAccrualCredit` row per accruing rep. **Post-deploy: run
  `runAllTests()`** — the new `test_creditPtoAccrual_seedCreditIdempotent`
  + `test_triggerGate_ptoAccrual_nonManagerThrows` execute only in the
  editor.
- **The 2026-08-18 range round adds NO operator state** — no Script
  Properties, triggers, or CONFIG constants; one new REP-callable endpoint
  (`submitTimeOffRange`, guarded per INV-94/95 — not manager-gated).
  (This round ALSO introduced column Q as a display-only accrual rate with
  `ROSTER_CACHE_KEY` v10; the accrual-credit follow-up above SUPERSEDED both
  the same day, before either shipped — take the column-Q/R instructions and
  the cache-key version from THAT entry, never this one. In particular its
  original "keep maintaining column-I balances by hand" instruction is now
  WRONG: the system credits them.)
  Behaviour changes to expect post-deploy: (a) the request-time-off card
  and day modal accept an optional SECOND date — a range writes one
  Pending row per weekday (weekends skipped, conflicts reject the whole
  batch naming the dates), so managers see and approve/deny each day
  individually (bulk approve already handles the multi-row case);
  (b) nothing else moves. **Post-deploy: run `runAllTests()`** — the new
  `test_submitTimeOffRange_weekendSkipAtomicCaps` executes only in the
  editor.
- **The 2026-08-18 Time/PTO consolidation round adds NO operator state** — no
  Script Properties, triggers, migrations, CONFIG constants, or endpoints
  (client-only + one optional client arg on `openAdjustModal`). Behaviour
  changes to expect post-deploy: (a) **the Time / PTO page loses its
  Time Off ⇄ Timesheet toggle** — one page now, with the right rail stacking
  a new **Requests card** (date picker + "Request" opening the same day
  modal a calendar tap opens; "Request punch edit" opening the adjustment
  modal), the Annual-leave tile, and the Pay-period block + "View pay
  statement" + Recent activity; a rep's remembered mode preference is
  simply ignored (the `umsMergeMode` browser key is retired — nothing to
  clean up); (b) **the pay statement's incomplete/empty days carry a
  "Request edit" button** (within the 30-day adjust window) that closes the
  statement and opens the Adjust modal pre-filled to that day — older days
  still say to ask a manager, and a manager viewing another rep's statement
  sees no buttons. **Post-deploy: run `runAllTests()`** as usual.
- **The 2026-08-18 operator round (width sweep + Spanish members editor +
  load-time sweep round 1) adds NO operator state to SET UP** — no new Script
  Properties to create, no triggers, no migrations; `SPANISH_INBOX_MEMBERS`
  is now editable IN-APP (Manage → Admin → Config → Spanish bilingual
  members) as the recommended path, with direct property editing still
  working. Behaviour changes to expect post-deploy: (a) **Punctuality and
  Admin fill the page width** (their inner 780–900px caps dropped); (b) the
  Admin **Auto-tag rules** card is a compact 2-up scrolling list that no
  longer grows with the rule count; (c) **Dashboard metric cards are served
  from a day-long server cache** (6h TTL — the CacheService max — with the
  rep-local day in the key, was 5 min; operator-approved since the CDR data
  does not change again once the daily import lands; a load BEFORE the
  import can pin the pre-import aggregate for up to 6h, while the Metrics
  tabs keep their 5-min caches); (d) **Dept Requests loads
  noticeably faster** (90s per-caller server cache, invalidated by every
  resolve/new request, + an SWR re-enter that paints instantly); (e) **Time /
  PTO re-enters paint instantly** from the month cache with a quiet
  background refresh. (f) **Team Metrics is
  visible to every rep** — as the team AGGREGATE only (hero + rail + trend +
  a "per-rep breakdown is visible to managers" note); managers see the page
  unchanged; (g) the two **Dashboard metric cards click through** to My
  Stats / Team Metrics ("MY STATS ›" / "TEAM METRICS ›" in the card heads) —
  the mini-trendline mock was reviewed and held, the click-through is the
  bridge to the full charts; (h) the dashboard server cache was subsequently
  extended to the 6h CacheService max (operator-approved — see (c)).
  (i) **the Call Notes pop-out's text
  shrinks with the window** below the 480px launch width (down to a readable
  floor at ~340px; at 480px and above nothing changes) — shrinking the pinned
  window past its old comfortable minimum now scales the template instead of
  clipping it. **Post-deploy: run `runAllTests()`** — including the new
  `saveSpanishInboxMembers` gate case and the REWRITTEN
  `test_metrics_getTeamMetrics_nonManagerRejected` (now a shape pin: rep gets
  the aggregate, never `reps[]`).
- **The 2026-08-17 THIRD round (full-width request pages + display cap +
  the one-test fixture fix) adds NO operator state** — no Script Properties,
  triggers, migrations, or CONFIG constants; two client-code constants
  (`SP_TASKS_CAP`=12, `SP_TASKS_PAGE`=24) bound the card lists. Behaviour
  changes to expect post-deploy: (a) **Spanish Inbox and Dept Requests use
  the full monitor width** (view widens to 1480px like the Dashboard; the
  card grid reflows to up to 4-up; Spanish puts the summary strip and the
  resolution-share chart side by side, stacking below 1024px); (b) **each
  card section renders at most 12 cards** with a "Show N more · M not shown"
  button revealing 24 per click — section headers keep the full counts, so
  nothing is hidden from the numbers, only from the initial DOM; (c) the one
  failing editor test (`publicForm_tokenLifecycle`) was a test-fixture
  artifact — its oversized signature lacked the `data:image/` prefix the
  cycle-17 shape guard (correctly) rejects first; **the next `runAllTests()`
  should be 286/286**.
- **The 2026-08-17 SECOND round (pay statement + Spanish share chart) adds ONE
  operator data column and no other state** — no Script Properties, triggers,
  or migrations. **Operator action: fill `Employees` column P (`PayRate`)**
  with each rep's hourly rate (plain number; blank = that rep's statement
  shows hours only — nothing breaks). `ROSTER_CACHE_KEY` bumped v8→v9, so
  stale roster cache entries expire within 5 min of deploy. Behaviour changes
  to expect: (a) Time / PTO → Timesheet mode gains a **"View pay statement"**
  button — per-period punches/hours/PTO with an estimated-gross line once a
  rate is on file (labeled an estimate, never a payslip); managers can pull
  any rep's statement server-side (UI follow-on); (b) the **Spanish Inbox tab
  gains a Resolution-share chart** — one bar per bilingual member incl. ZERO
  bars for members who resolved nothing, with a dashed even-split marker and
  no verdict colour (the judgement stays yours). **Post-deploy: run
  `runAllTests()`** — including the new `getMyPayStatement(other)` gate case.
- **The 2026-08-17 post-deploy operator round adds NO operator state** — no
  Script Properties, triggers, migrations, or CONFIG constants; one new
  per-browser localStorage key (`umsRemindFired`, count now seventeen).
  Behaviour changes to expect post-deploy: (a) **My Stats lands on
  "Yesterday" — the previous WORKDAY** (Monday shows Friday) instead of an
  always-empty Today; Team Metrics keeps its Today preset; (b) the PPD send
  footer offers **Custom email…** like PMD/PAP; (c) **a punch confirms in
  one round trip** — the toast and the button change land together,
  noticeably sooner; (d) **Reference search result ORDER changes** — the
  section actually about the query now outranks stray sections of
  title-matching docs (density + coverage weights, title bonus capped); if
  a familiar query surfaces different top results, that is the rebalance,
  not lost content; (e) **reminders no longer double-notify** when the main
  window and a pop-out are both open; (f) the timezone audit passed for the
  mass-adjustment path — one DST-transition cosmetic window fix shipped
  (Call Notes ambient week count). **Post-deploy: run `runAllTests()`** as
  usual.
- **The 2026-08-13 pre-pilot observability round adds NO operator state to set
  up** — no Script Properties, no triggers, no migrations, no CONFIG values to
  choose. ONE auto-managed sheet tab appears: **`ViewUsage`** in the ADP
  spreadsheet (like `ClientErrors` — PHI-free Timestamp/EmployeeId/View/Mode
  rows, auto-provisioned on the first view-enter after deploy; grows slowly,
  rate-capped 120/hr/rep; a retention window exists since 2026-09-11 —
  `VIEW_USAGE_RETENTION_DAYS`, default 0 = kept forever).
  Behaviour changes to expect post-deploy, all of them the point of the round:
  (a) **you may start receiving a "Client errors spiking" email** — sent only
  when ≥5 errors land within an hour, at most one email per 6h; a lone error
  still emails no one; (b) the Manage health dot / daily failure digest can
  now carry a "N client error(s) in the last 24h" line (threshold 10); (c)
  warn cards reps see (failed loads) now count in Admin → Automation Health →
  Client errors — an uptick after deploy is VISIBILITY of failures that were
  always happening, not new faults; (d) the three Call Notes digests (EOD /
  weekly queues / Urgent) arrive in the branded chrome with real buttons —
  the standing email spot-check applies (send yourself one); (e) Admin →
  Overview gains a **Feature usage** panel (per-tab opens 7d/30d + distinct
  reps + most-active reps) — this is the "what parts are priorities" answer,
  and it starts empty until reps navigate. View-as previews never count.
  **Post-deploy: run `runAllTests()`** as usual.
- **The 2026-08-13 follow-up round (image fallback + warehouse map) adds NO
  operator state to set up** — no triggers, no migrations, no API key, and
  deliberately NO billing (the operator constraint): the map block's whole geo
  stack is Apps Script's free built-in `Maps.newGeocoder()` (daily courtesy
  quota — the coordinate cache keeps steady-state use at ~one geocode per
  lookup) plus the keyless `output=embed` iframe. ONE auto-managed Script
  Property appears on first lookup: `KB_MAP_GEOCODE_CACHE` (warehouse
  lat/lng keyed by address hash — delete it to force re-geocoding after a
  warehouse moves; the rep's lookup query is NEVER stored in it or anywhere
  else). **To use the map: put a ` ```map ` fence in any Reference article**
  with one `wh| Name: Street, City, ST ZIP` line per warehouse — the
  addresses are authored in the article, so updating them is a normal KB
  edit. Behaviour change to expect post-deploy: **article images that
  previously showed only alt text + a Workspace "blocked" page now render
  inline for every rep** — the reader silently refetches a blocked Drive
  thumbnail through the server (`kbGetImageData`, scoped to the KB Images
  folder only). Nothing to configure; if Workspace link-sharing is ever
  allowed, the thumbnails load directly again and the fallback goes quiet.
- **The 2026-08-13 operator round adds NO new operator state to set up** — no
  triggers, no migrations; two AUTO-MANAGED Script Properties appear when
  first used (`CN_AUTO_TAG_RULES` — written by the Admin tab's new Auto-tag
  rules editor; the `IntakeFeedback` tab auto-provisions in the Intake
  spreadsheet on the first feedback). **One review item: the seeded auto-tag
  keyword list** (CONFIG `AUTO_TAG_RULES` — close-order / shipping / resupply
  / oop / billing / insurance / transfer / callback) is a starting point
  derived from the update-type vocabulary, editable live in Manage → Admin →
  Config → Auto-tag rules. Behaviour changes to expect post-deploy: (a) ⌘C
  with a real selection inside the note template copies the SELECTION; the
  full-template copy still fires when nothing is selected; (b) the internal
  email composer no longer pre-selects the last note's departments; (c) tags
  appear on their own as a rep types matching keywords — removable chips,
  and removing one stops that rule for the note; (d) the Dashboard metric
  cards paint as soon as the first period returns (YTD fills in a beat
  later as a skeleton swap); (e) a rep using the app mid-shift while not
  clocked in gets a once-a-day nudge; (f) intake emails carry a "Send
  feedback" button whose page requires an @umsupply sign-in, and feedback
  shows in the Intake Sent detail.
- **The colour palettes (operator 2026-08-12) add NO operator state** — no
  Script Properties, triggers, migrations or CONFIG constants; one per-browser
  localStorage key (`umsTheme`, taking the count back to 15) that each rep sets
  for themselves from the sidebar. Nothing is server-side, so there is nothing
  to configure and no way for one rep's choice to reach another. **Emails are
  deliberately unaffected** (`CN_EMAIL_PALETTE` is hand-resolved hex with no
  user context). Post-deploy: everyone stays on Console until they pick
  something else.
- **The 2026-08-12 operator round adds ONE optional CONFIG constant and removes
  one localStorage key** — no Script Properties, triggers, or migrations. New:
  `CONFIG.CDR_TRANSFER_TARGET_PCT` (default **20**) bands Transfer % on the two
  Dashboard metric cards. **This is the one number to confirm** — Transfer %
  had no threshold anywhere in the app before this, so 20 is a starting point,
  not a measured target; **set it to `null` to render Transfer % with no colour
  at all** rather than a verdict nobody chose. % Answered reuses the existing
  `CDR_ALERT_THRESHOLD` (85). Both require a redeploy to change (CONFIG, no
  Script Property override yet). Removed: `umsClockBg` — the clock-card
  background image is retired, so a rep who set one simply gets the sky back;
  the stored data-URL is orphaned in their browser and is cleared by the normal
  "clear browsing data" (it was never server-side). Behaviour changes to expect
  post-deploy: (a) both Dashboard metric cards **open on MTD**, not Yesterday;
  (b) Transfer % and % Answered are **colour-banded**, so a green card and a
  red card side by side is the banding working, not new data; (c) the MTD slide
  shows a per-KPI change **vs the prior month's same elapsed days** — the foot
  names the window ("vs Jul 1–23"), and volumes carry the arrow without a
  colour; (d) the `dash_metrics_v3` cache bump means the new cards appear
  within 5 minutes of deploy, not instantly; (e) **reminder toasts now stay
  until dismissed** — a break reminder still on screen an hour later is the fix,
  and the × clears it; (f) the clock card loses its image button and its moon.
- **The intake email restyle (operator 2026-08-11) adds NO new operator state**
  — no Script Properties, triggers, migrations or CONFIG constants; it changes
  `intakeEmailShell_`, the new shared `intakeSectionRowHtml_`, and the row
  styling in the PPD + PMD/PAP body builders. All three intake emails change
  appearance at once and now match the branded-notification and Call Notes
  mail. Recipients, attachments, recommendations and the PHI submission rows
  are untouched. **One transient effect worth knowing:** the PPD body feeds the
  preview→send `bodyHash` guard, so a rep who previewed BEFORE the new version
  went live and sends AFTER gets "The form changed since you previewed it" —
  the guard doing its job (INV-111); re-previewing clears it. **Post-deploy:
  send yourself one PPD and one PMD** and confirm the UMS mark loads — same
  standing spot-check as any email change.
- **Cycle 17 (top-5 + batches ②–⑦) adds NO new operator state** — no Script
  Properties, triggers, migrations, or CONFIG constants; every new response
  field is ADDITIVE (`skippedReps`, `partial`, `total`/`cap`, `warning`,
  `status` on search hits, `truncated` on the Spanish readers), so a
  not-yet-redeployed client renders as before.
  Behaviour changes to expect post-deploy: (a) warn toasts / `≥ N` badges /
  em-dashes / warn cards where silent zeros and clean-looking aggregates used
  to be — the INV-187 fixes reporting failures that were previously invisible,
  not new faults; (b) a mixed dept+'Other' email whose external half failed now
  reports success-with-warning instead of a failure that invited a duplicate
  re-send; (c) a department name containing a comma/semicolon is now REJECTED
  by the Admin editor (rename any existing such department first); (d) the
  intake Sent tab may show "server holds M total (list capped)" — the
  previously silent 100-row cap made visible; (e) time-off notes silently
  truncate at 1000 chars; (f) a multi-day Day Edit range apply is noticeably
  faster (one Timesheet read instead of ~124 — batch ⑥); (g) the Spanish tab
  may show "scan capped at 200 threads" on a busy window — the previously
  silent Gmail-search bound made visible. **Post-deploy: run `runAllTests()`**
  — incl. the not-yet-executed `test_updateTimeOff_mixedCaseStatusCell`
  follow-on if written at deploy time.
- **Cycle 16 (F1–F5, then Batch 4 + F9, then Batch 2 + Batch 3) adds NO new
  operator state** — no
  Script Properties, no triggers, no migrations, no new CONFIG constants. Four
  response fields are
  ADDITIVE (`notesUnavailable` on each `managerGetShiftStats` rep,
  `ptoUnavailable` on `getCoveragePlan`, `intakeCatalog` on
  `getAutomationHealth` — null on the badge/digest path, which is unchanged),
  and two existing fields
  (`teamTotals.noteCoverage`, `reps[].noteCoverage`) can now be `null` where
  every client consumer already guarded on `!= null` — so a client on a
  not-yet-redeployed server renders exactly as before. Deploys with the normal
  single `clasp push -f` + New version. **Post-deploy: run `runAllTests()`** —
  the Apps Script suite cannot execute off-editor, so scenarios S37 / S72 / S42
  rest on the Node pins until it is run. **ONE behaviour change an operator
  should expect:** on the manager Stats tab and the Coverage planner, a rep or a
  day whose underlying read failed now shows an em dash / a warning banner
  instead of zeros and a green all-clear. If "0 notes" rows or clean coverage
  days turn into dashes and warnings after this deploy, that is the fix
  reporting a failure that was previously invisible — investigate the rep's
  Sheet or the TimeOffRequests read, not the code.
  **A SECOND behaviour change from F9, and this one has an operator action:** an
  Offerings row whose column-C weight capacity is blank or non-numeric is now
  EXCLUDED from PPD recommendations instead of being offered to every patient.
  **Open the Offerings sheet and check column C** — that is what decides whether
  F9 was a live defect or a latent one, and after deploying, Manage → Admin →
  Automation Health → "Intake Offerings catalog" answers it for you (it names
  the exact sheet rows, and reports "all well-formed" when there is nothing to
  fix). If a chair stops appearing in recommendations after this deploy, that
  panel is the first place to look.
  **A THIRD and FOURTH behaviour change, both from the Batch 2 / Batch 3
  session, neither needing an operator action.** (a) Across nine tool partials,
  a failed load now renders a warn-toned card with a glyph instead of the quiet
  muted "nothing here" card — 28 sites, most visibly the Reference tree and the
  Ctrl/⌘+K drawer. Warn cards appearing where blank panels used to is the fix
  working, not a new fault; the underlying failure was always happening and was
  simply invisible. (b) **A department's average and median resolution time on
  Metrics → Dept Requests may CHANGE after this deploy**, because a resolved
  request whose `ResolvedAt` cell is blank or unparseable no longer contributes
  its (ever-growing) full age to those figures, and a whitespace-padded Status
  cell is now counted resolved by `deptStats` rather than open. Both are the fix
  reporting a corruption that was previously silently compounding; if the
  numbers move, look for a malformed row in the `DeptRequests` sheet, not at the
  code. Both sessions deploy with the same single `clasp push -f` + New version,
  and `runAllTests()` post-deploy matters slightly more now: F11 replaced a
  placeholder assertion in `test_metrics_getTeamMetrics_queueGrouping` that
  could never fail, and the corrected version has never actually executed.
- **Cycle 14 Phase 0 (CDR sub-queue discovery) adds NO new operator state** — no
  Script Property, trigger, migration, or CONFIG constant. But **the deploy IS
  the deliverable**: the queue inventory is how Phase 0 answers whether DQE
  carries a row per (agent, queue, date) or per (agent, date), and that answer
  decides whether the rest of the sub-queue feature can be built as designed.
  After deploying, open **Manage → Admin → Automation Health** and read the
  "Queue inventory · discovery" block. Two code-only constants
  (`CDR_QUEUE_SCAN_MAX`, `CDR_QUEUE_LIST_CAP`) bound the scan. One
  operator-visible cost note: the inventory runs whenever the Admin tab is
  opened (the Overview summary and the detail panels share ONE
  `getAutomationHealth` fetch by design), NOT on the 10-minute health-badge
  poll or the daily digest — those call `computeAutomationHealth_` directly and
  the scan is opt-in.
  **Phase 4 adds ONE optional Script Property, `CDR_QUEUE_GROUPS`** (see its own
  entry below) — optional because the four real departments ship seeded in
  CONFIG, so the "By department" mode works on deploy with no action. Phase 2
  adds none.
  **Phase 1 (transfer-only per-queue attribution) adds NO operator state
  either** — no Script Property, trigger, migration, or CONFIG constant, and
  deliberately NO queue→department grouping property (see the Phase 1 Key
  Design Decision for why that waits for Phase 2). Two code-only constants
  (`CSRT_QUEUE_COL_FIRST/LAST`) bound the H:R block. Its only visible effect is
  a **"Transfers by queue · in window"** list in the same Automation Health
  block, costing one additional read of the Transfer tab on that same
  Admin-tab open. **Nothing rep- or manager-facing shows queues yet** — the
  Metrics UI is Phase 2 and is unstarted.
- **Cycle 13 batch 3 changes ONE operator requirement (A5) and adds no other
  state.** An existing DEV project must add `INSTANCE_IS_PROD=false` — an unset
  value now reads as production, so without it `devScrubRoster_`/`devShowConfig_`
  refuse and the nightly self-test drops to smoke (and says so on the Admin
  self-test line). PROD is unaffected: with neither property set it behaves
  exactly as before. Nothing else in batch 3 or the follow-ons adds Script
  Properties, triggers, migrations, or CONFIG constants; two DEAD response
  fields were REMOVED (`getEmployeeState.annualPlannedUpcoming`,
  `getSpanishInboxStats.pendingList`) — neither had any client reader.
- **Cycle 13 batches 1–2 add NO new operator state** — no new Script
  Properties, no new triggers, no migrations, and no new CONFIG
  constants. Batch 2 (A4/A6/A8/A9) is server-helper + client-toast only; its one
  operator-visible effect is that the nightly `CallNotesArchive` audit row now
  stamps `hitPerRunCap` ONLY when an enrolled rep was left unvisited, so a clean
  final run of a draining backlog no longer reads as "still capped" (A9).
  Batch 1 is markup/CSS/ARIA plus one server-helper contract change. Both
  deploy with the normal single `clasp push -f` + New version.
  **Post-deploy: run `runAllTests()`** — `timeToMins_nullOnUnparseable` executes
  only in the editor, alongside cycle 12's still-unrun
  `cn_enrolledSheetId_trimsAndNullGuards` and `cn_appendBounded_capsAndRollsBack`.
  **ONE behaviour change an operator should expect:** a Timesheet row whose TIME
  cell is blank or unparseable (only reachable by a hand edit — the guarded
  writers cannot produce one) now renders as an INCOMPLETE day and is excluded
  from Punctuality, instead of silently scoring that day "on time" and turning
  the timesheet's total hours into `NaN`. If a rep's incomplete-day count rises
  after this deploy, the fix is to correct the offending cell (Manage → Day
  Edit), not to re-check the code.
- **The WHOLE of cycle 12 (all six batches) adds NO new operator state** — no
  new Script Properties, no new triggers, no migrations. Code-only CONFIG
  constants: `TS_DOCTOR_FIX_MAX_ROWS`, `TIMESHEET_ARCHIVE_MAX_ROWS_PER_RUN`,
  `CN_NOTE_ARCHIVE_MAX_ROWS_PER_RUN`, `SELF_TEST_STUCK_MS`,
  `CN_SUBFORM_MAX_CHARS`, `CN_FEEDBACK_MAX_ENTRIES`,
  `CN_EXTERNAL_EMAILS_MAX_ENTRIES`, `DR_LIST_CAP`, `KB_REVIEW_DUE_CAP`,
  `SPANISH_PENDING_LIST_CAP`. Every new endpoint field is ADDITIVE
  (`archivedRowCount`, `truncated`, `remaining`, `noteCountUnavailable`,
  `mineTotal`/`incomingTotal`/`allOpenTotal`/`listCap`, `total`/`cap`,
  `running`/`startedAt`/`stuck`) — a client on a not-yet-redeployed server
  renders exactly as before, which was verified per batch, and each client
  render is guarded so a missing field shows nothing rather than "of undefined".
  Deploys with the normal single `clasp push -f` + New version.
  **Post-deploy: run `runAllTests()`** — the F3 bounded-move behavioural case,
  the F2 detector contract, the F6 cache-reset effect and the two NEW smoke
  tests (`cn_enrolledSheetId_trimsAndNullGuards`,
  `cn_appendBounded_capsAndRollsBack`) execute only in the editor.
  **Three BEHAVIOUR changes an operator should expect:** (a) on a small team the
  anonymized team line may now be hidden on days it previously showed (F4 — the
  INV-124 cohort no longer counts roster rows with no email); (b) every modal's
  primary button is now `--accent` green instead of near-black/near-white (V-8 —
  one shared class, ~25 call sites); (c) the sidebar and mobile nav now show
  SHORT tool labels ("Notes", "Training") with the full label on hover (V-5/6/7
  — nothing ellipsises at the default width and the nav no longer shifts 11px
  when entering Training & Employee Docs).
- **The 2nd-pass design batch (pop-up fixes, email styling, loader + motion
  system, Admin consolidation, §6 settle) ALSO adds no new operator state** —
  no Script Properties, triggers, or migrations; client CSS/JS + `Code.js`
  email-builder restyle only. Deploys with the same single `clasp push -f` +
  New version. **Post-deploy spot-check the emails** (Call Note + PPD) — the
  HTML-email restyle can't be verified in CI. The 2nd-pass spec lives in
  `docs/design_handoff_team_tools_redesign_update/` (`loaders_and_motion.md`,
  `email_styling.md`, `popups_addendum.md`).
