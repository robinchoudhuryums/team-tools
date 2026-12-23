---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 6 (the operator's plan of 2026-12-22) — several items on one OOP order; FO-28-78 — "price effective" off the price line in customer emails; FO-28-79 — a count of escalated call notes on Call Notes and a line under the manager's Needs you; FO-28-81 — two emails named screens that are gone
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/00_config.js, 20_timeclock.js, 30_callnotes.js, 50_deptrequests.js, 51_spanish.js, 70_kb.js, Tests.js, script_core.html, cn/script_callnotes.html, kb/script_kb.html (a comment), tc/script_clock.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md; CLAUDE.md (the generated counts)
Estimate: Batch 6 + FO-28-81 L (~8.5 h); FO-28-78 + FO-28-79 M (~4 h)
Actual: Batch 6 + FO-28-81 M/L (~5 h); FO-28-78 + FO-28-79 M (~2.5 h)

CHANGES:
28post-6 | cn/script_callnotes.html | An OOP Order from the pricing sheet can hold up to ten items. Each has its own delivery method, quantity, delivery-area answer and subtotal, and can be removed alone; the search stays under them as "Add another item". One tax, one total. The same item may be added twice (two delivery methods)
28post-6 | 70_kb.js, 00_config.js | The server checks every item against the sheet at the preview and at the send, names the first one that cannot go, and computes one tax and one total from the sheet's prices
28post-6 | 30_callnotes.js | The email (HTML and plain text) numbers the items, each with its own figures and delivery area, then one tax row and one total; the Resolution lists them one to a row. An order of one item reads exactly as before
28post-6 | cn/script_callnotes.html | The delivery area is asked for one item at a time, each question sent with the drives already looked up, so ten items do not look one address up ten times. A changed address drops every item's answer
28post-6 | 70_kb.js, cn/script_callnotes.html | An order from before (a saved note, a page opened before the deploy) reads as a list of one, with the price it was sent at
28post-6 | cn/script_callnotes.html | Found on the way and fixed: an order already filled in (Back to edit, a note reopened) showed a total of $0.00 until something was changed; entering a price by hand and coming back to the sheet after a preview lost the item
FO-28-78 | 70_kb.js, cn/script_callnotes.html | The external composer's price line is "Item (Column) — $X"; the date stays in the audit row. A page opened before the deploy still sends
FO-28-79 | 30_callnotes.js, cn/script_callnotes.html, script_core.html | A red count on Call Notes in the sidebar, the phone's bottom bar and the Log tab: the person's own escalated notes and, for a manager, their reps'. Read every three minutes, at once from the Log; a failed read keeps the last count
FO-28-79 | 20_timeclock.js, 00_config.js, tc/script_clock.html | "N call notes escalated to you" is the first line of the Team half of Needs you, and goes as soon as the note is resolved
FO-28-79 | 30_callnotes.js | A note that says its escalation is closed, but is still on the list of open ones (a lost write), is taken off that list after five minutes; it would have kept the count up for good
FO-28-81 | 50_deptrequests.js, 51_spanish.js | The overdue-request emails say "Open Call Notes → Dept Requests", the Spanish waiting email "Open Dashboard → Spanish Inbox"

TEST RESULTS: passed — Node, DOM, server lint, cycle close-out, handbook-copy and generated-count checks clean; the visual CI gate (44) passes; six new scenarios (two items at desktop and phone width in light and dark; the count and the Needs-you line) and the existing OOP and escalation ones measured clean (no overflow, squeezed text or low contrast) and looked at; the real order email rendered and looked at. 48 deliberate breaks: 43 caught at once, 1 mutation was mis-written and 4 showed a pin too weak (the order's Rx answer, tax inside a line's subtotal, a late delivery-area answer to the same item, the count asked for away from the Log) — pins strengthened, all 48 caught
Scenario walk (Test Command is manual; no deployed instance is reachable from here): S278 and S279 overlap the changed files; the steps a harness can drive are driven, and the rest are NOT APPLICABLE without a deployment. S280 is new and not walked. The editor suite was not run (two of its tests changed)
REGRESSION RISKS: (1) Every open window asks for the escalated count every three minutes; the read is the id list alone (kept a minute for everyone) and opens no rep's Sheet. (2) Words typed AFTER an inserted price ("$129.00 or so") no longer refuse the send for a dated item, as they never did for one without a date; a changed or split price still refuses. (3) A page opened before the deploy that reopens an order sent after it shows no item until it reloads.
INVARIANTS AT RISK: None broken. INV-515 and INV-208 hold for every item; INV-41 holds (the preview and the send transmit the same thing); the rep-lease net was extended to the new holder. INV-621 and INV-622 are new
NET SCORE: 2 production fixes (the two emails' screen names; the $0.00 total) − 0 new failure modes = +2

OPERATOR ACTIONS / DEPLOY:
- Walk S280 after the deploy, with S275 to S279 if they are still open | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's copies did not change.

FOLLOW-ON ITEMS:
- None

DOCUMENTATION UPDATES NEEDED:
- docs/design-decisions.md (a 28post Batch 6 entry; the Batch 4 entry's "Not done" and the Batch 5 entry's effective-date line; the "quoted price IS a commitment" entry's line shape), docs/modules.md (Call Notes: the OOP Order and the count; Dashboard: Needs you), docs/operator-log.md (the entry; the hover texts are confirmed; its lines 29 and 32), docs/operator-state.md:1948 (the example price line), docs/test-harness-log.md, CLAUDE.md (the decisions index)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
