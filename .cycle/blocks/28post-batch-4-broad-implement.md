---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 4 (the operator's plan of 2026-12-22) — the Escalation flag on call notes; FO-28-77 — the audit list, the SLA reminder email and the daily brief say which Dept Requests are urgent
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/00_config.js, 10_core.js, 30_callnotes.js, 50_deptrequests.js, Tests.js, script_icons.html, script_tour.html, cn/script_callnotes.html, metrics/script_deptrequests.html; handbook-app/script_icons.html (derived copy); test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md; CLAUDE.md (the generated counts)
Estimate: L (~9 h)
Actual: L (~7 h, across two sessions of context)

CHANGES:
28post-4 | cn/script_callnotes.html | A fifth flag, "Escalate to manager", on the note form, with hover text saying what it does. A note already saved is escalated from its card's menu, which then offers "Take the escalation back" and "Mark the escalation resolved"
28post-4 | cn/script_callnotes.html, 30_callnotes.js | A purple "Escalated" box at the top of the notes on the Log, above the pinned ones: the caller's own escalated notes and, for a manager, those of the reps whose roster column M is them, with the rep's name. "Mark resolved" is on every line; a rep's note also has "Open in Team Notes". It refreshes every minute. A manager with no Call Notes log of their own gets the box too
28post-4 | 30_callnotes.js | Either side resolves it and it leaves both logs; the card then says who resolved it and when. Only that rep's own manager can resolve it from the manager's side
28post-4 | 30_callnotes.js, 00_config.js | The manager is emailed when a note is escalated — never the note's text, since it may name a patient — unless they turned that email off in Settings. At most one email per note and manager in 24 hours, however often it is flagged; a send that failed does not count, and a manager who resolved a note is told if it is escalated again
28post-4 | 30_callnotes.js | The rep is told who sees the note and whether an email went out. With no manager in column M, or one not marked as a manager, the warning says only they can see it
28post-4 | 30_callnotes.js | A list of ids in a new tab, NoteEscalations (Time Clock spreadsheet, made on first use), is how the manager's log finds the note; the text stays in the rep's Sheet. A note since deleted, or a Sheet that will not open, is listed and says so
28post-4 | cn/script_callnotes.html, script_tour.html | The pill also shows in Search, History (with a count per day) and Team Notes; the tour's flags step names the new flag
FO-28-77 | 50_deptrequests.js, 10_core.js, metrics/script_deptrequests.html | The SLA reminder and the daily brief list urgent requests first, with the word URGENT; the audit list shows an Urgent pill and its copy and CSV carry an Urgent column

TEST RESULTS: passed — Node 2180, DOM 625, server lint, cycle close-out and handbook-copy checks clean; the visual CI gate (44) passes; eight new scenarios measured clean (no overflow, squeezed text or low contrast) and looked at in light and dark, at desktop, phone and pop-out width. 40 deliberate breaks: 38 caught at once; 2 showed a missing pin (an email recorded for a manager who turned them off; an older list answering after a newer one) — pins added, all 40 caught
Scenario walk (Test Command is manual; no deployed instance is reachable from here, so nothing was walked in a live project): the note-save, flag, Dept Request audit and reminder scenarios overlap the changed files; the steps a harness can drive are driven, and the rest are NOT APPLICABLE without a deployment. S279 is new and not walked. The editor suite was not run
REGRESSION RISKS: (1) Every open Log now asks for the escalated list once a minute; the list of open ones is kept for a minute for everyone, and a rep's Sheet is opened only when one of its notes is listed. (2) A pasted copy or CSV of the audit list has one more column, after Type. (3) The SLA reminder stops, and its health check says so, when the urgent marks cannot be read; it used not to read them.
INVARIANTS AT RISK: None broken. INV-37 holds (the FlagType column never carries the new flag); the rep-lease and email-choice nets were extended to the new functions; INV-620 is new
NET SCORE: 0 production fixes − 1 new failure mode (the SLA reminder now depends on the urgent marks; documented and stamped) = −1

OPERATOR ACTIONS / DEPLOY:
- Check roster column M names each rep's manager: a rep without one can escalate only to themselves, and is told so | BLOCKS DEPLOY: N
- Walk S279 after the deploy | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's copy of the icon file changed (one icon it does not draw): `npm run handbook:push` at the next handbook deploy is enough.

FOLLOW-ON ITEMS:
- FO-28-79 | web-app/cn + tc: an escalated note has no badge on the Notes tab and no line under the manager's Needs you; today they learn of it from the email and the Log | → decision (add either? the operator asked for the Log and the email)
- FO-28-80 | web-app/30_callnotes.js archiveOldCallNotes: a still-escalated note older than the archive age is moved out of the live tab, and its line then says the note is no longer in the log. Archiving is off by default | → next audit

DOCUMENTATION UPDATES NEEDED:
- docs/design-decisions.md (a 28post Batch 4 entry; the Batch 3 entry for FO-28-77), docs/modules.md (Call Notes: the flags and the Log; Dept Requests: the audit list and the reminder), docs/operator-log.md, docs/operator-state.md (column M now routes escalations; the NoteEscalations tab), docs/test-harness-log.md, CLAUDE.md (the store map's ADP row, the decisions index)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
