# Team Tools — Roadmap

Started 2026-12-11 from the `/roadmap` pass after Cycle 27. Before this, the open
roadmap work was one line in `.cycle/STATE.md`'s Pending section (RE1, the second
half of ST5, the idle-alert setting, M2 and FO-26-94); every one of those is carried
here under its ID.

**How to use this file.**
- **IDs.** An item keeps its ID for life. A follow-on ID (`FO-<cycle>-<n>`) is kept
  as is. New items get the next free `RM-<n>`.
- **Status.** One of `open`, `in progress (Cycle N)`, `done (Cycle N / commit)` or
  `dropped (reason)`. A shipped item is marked done here, never re-listed as work.
- **Counts.** Restate no derived number — cite CLAUDE.md's Running totals block.
- **Who edits.** `/roadmap` proposes changes and `/sync-docs` checks statuses
  against the code. Choosing the strategic bet is the operator's call.

**Strategic bet (proposed 2026-12-11, the operator chooses): RM-1 — stand up the DEV
instance and run the editor suite nightly.**
- **The gap.** The recent audits held at the code level, but nothing has yet seen
  these touch a real sheet, mailbox, Gmail API or trigger account: the QA recording
  pieces, the assignment notes, the payroll paths. INV-08 and INV-11 stay
  unverifiable.
- **Why it wins.** It is cheap and unblocks a dozen open items, turning "pinned in
  Node" into "seen working".

## Tier 1 — Short-term (days to weeks)

| ID | Item | Why (grounding) | Effort | Status |
|---|---|---|---|---|
| FO-27-4 | The seams audit's open defects. SF-1: the Spanish on-thread assignment note asks no email preference. SF-2: the settings panel checks `'managerBrief'` instead of `'managerDailyBrief'` — FIXED, Cycle 28 Batch 4 (F30). SF-9: the image fetch retries with the token and follows redirects. SF-5: Dept Requests' rep views have no cap note. Then SF-6, SF-7 and SF-10. SF-8 (the Team Metrics rep view's deny-list) — FIXED, Cycle 28 Batch 7 (F29). | Seams audit 2026-12-11; INV-169 and INV-519 are known FAILs. SF-9 bears on "never send the Google token to a non-Google host". | S–M (~1–2 days) | done — Cycle 28 Batch 18 (2026-12-17): SF-1, -5, -6, -7, -9 and -10 rebuilt from their descriptions and fixed (INV-527, -531, -532, -533, -535, -538); SF-2 and SF-8 were fixed earlier |
| RM-1 | Stand up the DEV instance and set `INSTANCE_IS_PROD=true` on production. Then run the full editor suite nightly on DEV. | Owed since cycle 19. It blocks FO-26-20/29/34/38/41/64/87 and INV-08 / INV-11 (FO-26-54), FO-28-61 (the editor cases Cycle 28 F66(d) left for DEV), and Cycle 28 F74 (how long the nightly reconcile and diagnostics purge hold the project lock at real volumes — measure on DEV before moving either; the operator, 2026-12-17). | S code, M operator time | open |
| FO-27-6 | Teach the stale-cache-key pin (INV-472) the elided `…_vN` form, or ban it in a row. | INV-431 called `…_v6` current for a cycle while the code moved on. | S (~1 h) | open |
| FO-26-115 | The per-day coverage cap (each day counts at most as many notes as calls). | Team Metrics reads a window's calls as one total, so it needs per-day data. | M | dropped (the operator, 2026-12-17: no per-day cap; the 100% cap and the filler rule stand) |
| RM-4 | An audit row for each cross-rep note read, and a "my team" filter in Team Notes (Cycle 28 scan, G5). | A manager's search, day view and thin-note list read other reps' notes, which name patients, and write nothing to the AuditLog. The row carries who, which rep or "all", and how many — never a query or a name. Roster column M already says who is on whose team. | S–M | open |

## Tier 2 — Medium-term (weeks to months)

| ID | Item | Why (grounding) | Effort | Status |
|---|---|---|---|---|
| FO-26-94 | A purge for the Intake store (PHI). | The broad scan's G1: the one PHI store with no retention tier. The F23 pin turns red when one is built, until its label changes. | M (2–3 days, after a retention decision) | open |
| FO-26-104 | Settle Drive: ask IT to allow it for Apps Script, or rebuild Drive embeds, office-file ingest, the embed check and QA Drive sync without it. | The domain disables Drive for Apps Script, so four features run half-alive. | M–L | decision |
| FO-26-54 | Derived nets for INV-08 (every manager mutator writes an audit row with the caller's email) and INV-11 (no non-manager endpoint takes an employee id). | Both are UNVERIFIABLE today: spot-checked, not netted. | M (~2 days) | open |
| FO-26-96 | Editable Employee Docs drafts. | The broad scan's G4: the remaining gap in the documents workflow. | M (2–3 days) | open |
| IA1 | The idle alert's threshold as an Admin setting, and a shell-level manager notice. | Carried from STATE's roadmap line; `IDLE_ALERT_MIN` is a constant today. | S–M | open |
| RM-5 | An admin view of who switched off which email, and a floor of one recipient per alert stream (scan, G3). | A stream every manager has switched off has no reader and nobody is told. Today only the delivery log shows it, after the fact. | S–M | open |
| RM-6 | Reopen a resolved Spanish request, and say on a card when something newer arrived (scan, G2). | Cycle 28 (F22, F24) refuses a press on an out-of-date card, but a wrong resolve still cannot be undone. | S–M | open |
| RM-7 | The QA queue: paging, a search, and a Deleted view (scan, G1). | Cycle 28 (F46, F47) opens any recording by its id and says when the list was cut; a manager still cannot browse or search past the newest 200, or find a deleted recording except through the Log. | M | open |
| RM-8 | One helper for every payload a rep is sent, with a derived pin (scan, ST3). | g33 broke three times by copy-then-delete. Cycle 28 (F29) made the Stats team figures an allow-list behind a floor of three people; the other rep payloads are not held to one. | S–M | open |
| RM-9 | One "act on what you saw" rule for presses (scan, ST5). | The six cases it was proposed for (F3, F6, F15, F22, F24, F25) were each fixed on their own in Cycle 28, so it is now about the next one, not a live fault. Weigh it when a new case appears. | M | open |
| RM-10 | RingCentral's AI QA results beside our own reviews (operator 2026-12-29). | A manager imports its CSV; each row is matched to a recording by extension, call time and phone number, and the AI score is shown beside the scorecard, never mixed into it. Rows that match nothing are listed, not guessed. Waits for a sample export with names and numbers replaced. | M | open |

## Tier 3 — Long-term (months+)

| ID | Item | Why (grounding) | Effort | Status |
|---|---|---|---|---|
| RE1 | The RingCentral Embeddable spike: pair a call with its note directly. | It would remove the CDR lag behind coverage, partial days and intake matching. It needs a RingCentral developer app's client ID and admin approval, and popup mode needs same-origin hosting, which Apps Script cannot give. | L (spike first) | open |
| M2 | Exact intake-call matching. | Carried from STATE. It belongs to a `call-data-reporting` session, since the CDR Report is that repo's. | M–L | open |
| RM-3 | One read model for Stats and Metrics: a versioned, stamp-keyed cache built in one layer. | Per-rep Sheets, six-hour caches and hand-bumped keys are the source of the coverage-staleness and key-drift findings (SF-6, SF-7, held INV-539). FO-28-70: a row typed into a rep's Sheet with its own past date waits out the six-hour kept count. | L | open |
| FO-26-51 | The intake engine's clinical gaps, with the department: no power-seat-elevation (PASH) output, SPO / MPO / Group 3 gates broader than the rules, and "T3 Purchase Order" undefined (FO-26-103). | The recommendation engine is what reps act on. | L | decision |
| ST5b | The insurance card reader off the page's thread, with progress and cancel. | A large PDF freezes the intake page, and so, since 28post Batch C, does a photo that takes several reads: up to about 16 seconds for several cards or one on its side (FO-28-94). A worker needs a spike first: the Apps Script sandbox may not start one from another origin. | M–L (spike first) | open |
| HR-2 | A finding of the cycle 23 audit, deferred to the roadmap by the operator on 2026-10-05: "the operator is the only editor of the HR sheet and the script". | Carried from STATE's decisions, where it had no roadmap row. The finding's own text is NOT in the repository — the cycle 23 audit report was never committed, and no block or doc restates it — so this row holds the ID and the deferral only. Restate it here, or mark it dropped. | not estimated | dropped (the operator, 2026-12-17: its text is lost and the deferral's reason stands) |

## Tier 4 — Future possibilities (exploratory)

**A call-aware workspace.** If telephony integration lands (RE1), the live call
could fill the Call Notes form, open the matching Reference answer and pair the note
to the call as it happens. The day-late CDR comparison would become a real-time
view, and coverage could be measured instead of estimated.

**A small hosted backend.** Apps Script's single project lock, six-minute
executions, fixed 1,000-row grids and per-rep Sheets cause many of the recurring
gotchas. A thin service with a real database, behind Workspace sign-in, could keep
Sheets as the operator-facing export while moving locking, payroll arithmetic and
caching onto real transactions.

**Operator tables as a managed product.** The payor, pricing and eligibility tables
are already uploaded, checked, previewed and explained. With change history,
validation at entry and sharing with the Sales and PAP teams, they could become the
company's source of truth rather than one team's lookup.

## Done

| ID | Item | Done |
|---|---|---|
| FO-27-3 | Sweep the test drives for fixed dates inside a today-relative window. | Cycle 28 Batch 2 (F63): the two Day Edit drives that held one compute their date from today, and both harnesses passed with every clock moved 60 days on. The sweep was a one-time run from outside the repository; whether to keep it as a check is FO-28-11 (next audit). |
| RM-2 | Close the lost-update class (FO-26-59, FO-26-72, FO-26-73). | Cycle 28 Batch 11 (F15): every Admin → Config save sends what its page loaded — maps and sets merge, whole-value cards refuse by name. Cycle 28 Batch 10 (F6, F7): a table import is refused when the table changed after its preview, and writes in place with no clear. |
