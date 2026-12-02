---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: R3 (operator request 2026-12-01, from testing the app — not a scan finding): Team Notes gains an "All" view and lands on it; the Issue field's handbook suggestions collapsed until asked for, never stretching the note card; Dept Requests leave the default list 30 days after they were sent, resolved or not — hidden, not deleted.
New capabilities (G/ST): None from the scan's expansion plan. R3 is the operator's own request (new behaviour, scored as capability, not as fixes).
Files modified: web-app/30_callnotes.js, web-app/00_config.js, web-app/Tests.js, web-app/cn/script_callnotes.html, web-app/kb/script_kb.html, web-app/metrics/script_deptrequests.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, test/visual/shoot.mjs, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~5 h) — recorded in STATE and pushed (23360c5) before the first edit
Actual: ~3.5 h

CHANGES:
R3 | web-app/30_callnotes.js, web-app/00_config.js | `managerGetTeamCallNotes(date)` (manager-gated): every included (g03), enrolled rep's notes for one day through the bounded one-day slice, newest first, each carrying `repId`/`repName`; an unreadable rep Sheet named in `skippedReps` (INV-187); past `CN_MGR_ALL_CAP` (400) the newest with `total` and `truncated` (g152); no date = today in the caller's zone. Read-only.
R3 | web-app/cn/script_callnotes.html | Team Notes: an "All" tab, first and active, and the landing (an audit drill still opens Per-Rep). `cnMgrLoadAllView_` / `cnMgrLoadAllNotes_` (a date picker and Refresh; a late answer for another day or sub-tab dropped; no last-good paint, since the cards hold comment boxes — g141) and `cnMgrAllNotesHtml_` (the skipped Sheets, the count or "newest N of M", the empty day with the archive caveat). The read-only card names its rep and uses the note's own rep id for every action and the form viewer; `cnMgrPatchCard_` / `cnMgrRemoveCard_` find the card by rep AND note id in the All stack (`cnMgrStackFor_`, `cnMgrFindCard_`, `cnMgrReloadStack_`) and keep the rep on a patched card.
R3 | web-app/kb/script_kb.html, web-app/cn/script_callnotes.html | The handbook strip is a count toggle in the Issue label (`aria-expanded`, `aria-controls`); the sections sit in a list hidden until asked for (`kbHbStripToggle_`), laid over the form and anchored to the row (`.cn-hb-row`), so the card never grows. It closes on Escape inside it (taken before the Log's clear-the-note rule; focus back on the toggle), on a press or focus outside, and when a section is opened; an identical repaint keeps it open; new picks paint it closed. `user-select: none` keeps the count out of a copied selection.
R3 | web-app/metrics/script_deptrequests.html | `DR_RANGE_DEFAULT = '30'`: the lists open on the last 30 days. `drHiddenByRange_` counts what the range alone hides — each request once across the lists, undated legacy rows never, the department chips respected — and `drHiddenByRangeHtml_` says it under the controls ("N requests sent more than 30 days ago are hidden (K still open) — not deleted.") with Show all loaded.
R3 | web-app/Tests.js | The manager gate list gains the endpoint (F9).
R3 | test/visual/mock.js, test/visual/shoot.mjs | A `managerGetTeamCallNotes` fixture (X1); scenarios `cn-teamnotes-training-light-wide` (the old landing kept on camera), `cn-teamnotes-all-dark-mobile`, `cn-log-handbook-open-light-mobile`, `cn-log-handbook-open-dark-wide`, `deptreq-range-hidden-light-mobile`.
R3 | test/client/run.js, test/client/dom/runDom.js | 2 pure tests ("R3") and 3 DOM drives ("R3 DOM"); E3's host pin moved to the label; seven September-dated Dept Requests drives open the range to All loaded first.

TEST RESULTS: passed.
- Pure harness 1885 / 1885. DOM harness 530 / 530. `lint:server` clean; manifest current; `handbook-sync --check` clean; `counts --check` and `cycle-closeout --check` in step. CI green on 0959206 (client-tests, visual-layout).
- One full pure run failed "Batch H: a PDF is checked…" with "Maximum call stack size exceeded"; it passed on the rerun and at the commit before this work — a flaky stack depth, not this change (FO-26-43).
- Visual: the new and changed scenarios shot locally with 0 overflow, 0 runaway height and no page errors; the low-contrast pairs reported (`sp-more` buttons, the active phone nav) are the same on the pre-existing shots.
- Bite-checks: 36 mutations, all bite (two re-run after the tool refused a double quote in the mutation). Not mutated: the per-row date re-check in `managerGetTeamCallNotes`, which the bounded slice already enforces in the fake (the same defensive re-check the sibling readers carry); and the All view's date guard, which every date change's sequence bump already covers.
- Test Command is `manual`. Scenario walk, by reading and the driven tests only:
  - S218 (new): PASS as driven; NOT RUN in a deployed project.
  - The Team Notes, Call Notes Log and Dept Requests scenarios (E3's strip, CNUI-04 patch, the M-8 sub-tab guard, the Dept Requests drives): PASS.

REGRESSION RISKS:
- A manager now lands on every rep's notes for today instead of the training queue; the queue is one tab over.
- A Dept Requests user who relied on seeing an old open request in the list must press Show all loaded; the line above the lists says how many are hidden and open. The summary cards still count every loaded request.
- The handbook sections take a click to see; a rep who scanned them under the field will not see them until they open the count.
- `managerGetTeamCallNotes` opens every enrolled rep's Sheet (one bounded read each) on every Team Notes landing — lighter than the old landing (the training queue read every rep's whole history), but still N spreadsheets.

INVARIANTS AT RISK:
- INV-187 (cross-rep walks name skipped reps) — kept by the new endpoint.
- g141 / CNUI-04 (a manager's typing survives a patch) — kept: All's cards are patched by rep and note id, and All never paints a last-good round.
- g53 (an absence that reassures must announce itself) — the 30-day default says what it hides.
- New: INV-465.

NET SCORE: 0 − 0 = 0
- R3: (a) NO — new behaviour the operator asked for. (b) NO new failure mode found.

OPERATOR ACTIONS / DEPLOY:
- None to set | BLOCKS DEPLOY: N
Deploy: web-app — `clasp push -f` + a New version in the Apps Script editor. handbook-app — not touched.

(Not complete in production until the deploy step is confirmed. On `claude/loving-rubin-90vdtu` only — not on `main`, no pull request open.)

FOLLOW-ON ITEMS:
- FO-26-43 | test/client/run.js: "Batch H: a PDF is checked…" — overflowed the stack once in a full run (passed on the rerun and at HEAD before R3) | → next audit
- FO-26-44 | web-app/30_callnotes.js: managerAggregateFlagged_, managerAggregateUrgent_, managerSearchCallNotes — they walk every row with a Sheet id without the roster-inclusion predicate (g03), so an offboarded rep's notes stay in the training and review queues and the cross-rep search; the new All view applies it | → next audit

DOCUMENTATION UPDATES NEEDED:
- None — done in this session: CLAUDE.md (the R3 decision link, the running totals), docs/design-decisions.md (`p26-r3`), docs/modules.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/config.md (INV-465, S218).
---END BROAD SCAN IMPLEMENTATION SUMMARY---
