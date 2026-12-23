---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 2 (the operator's plan of 2026-12-22) — an optional comment with the Dept Request resolve, on the email link's confirm page and the in-app Mark resolved; on the automatic reply (escaped, HTML and plain text); kept in its own append-only tab; never in an audit row
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/00_config.js, 50_deptrequests.js, 61_forms.js, Tests.js, metrics/script_deptrequests.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md, .cycle/STATE.md; CLAUDE.md (the generated counts only)
Estimate: M (~5 h)
Actual: M (~5 h, across two sessions of context)

CHANGES:
28post-2 | 00_config.js, 50_deptrequests.js | A new tab, `DeptResolveComments`, in the Dept Requests spreadsheet (made on the first comment): time, request id, comment, who, and app or email. One row per comment, every cell plain text, so a comment that starts with "=" stays as typed. The comment is written after the resolve and under the same lock; if it cannot be saved the request stays resolved and the person is told. The audit row and the log line carry the request id only
28post-2 | 50_deptrequests.js | The automatic reply quotes the comment under "Comment from <who>:", line breaks kept, escaped in the HTML version. With a comment the reply no longer says "No further action is needed" — the person's words may say otherwise. Without one the reply is unchanged
28post-2 | 50_deptrequests.js | A comment over 500 characters is refused before the request is touched, never cut short. A comment on a request someone else had already resolved is not recorded, and both places say so
28post-2 | 61_forms.js | The email link's page has an optional Comment box above its button, and says whether the comment goes on a reply or is only kept. After a refusal or a failure the box, the words and the button stay
28post-2 | metrics/script_deptrequests.html | Mark resolved opens a small dialog that names the request and has one optional box; Cancel resolves nothing. If the attempt fails, the words are given back for the same request only; typed words are asked about before they are discarded. Expand shows the comments at the top (the newest five), with who and when; a held Expand is read again once the request's status has changed. The "Resolve selected" confirm says to resolve a request on its own to leave a comment
28post-2 | Tests.js, mock.js, shoot.mjs | The incoming-resolve editor test leaves a comment and reads it back; the clean-up removes test comments by key; three visual scenarios

TEST RESULTS: passed — Node 2159, DOM 614, server lint, cycle close-out and handbook-copy checks clean; the visual CI gate passes (44 scenarios); the three new scenarios, the email link's page and the reply were looked at. Ten mutations of the new code were each caught by a new test. The first full run failed on 13 Node pins and 6 DOM tests: eleven of the pins and the DOM tests described the old shape (one press, no dialog; no comment argument) and were updated, and two pins were real misses in this batch, fixed (a line-break conversion outside the shared helper; a class with no style). The editor suite was not run (no Apps Script project is reachable from here)
Scenario walk (Test Command is manual; no deployed instance is reachable from here, so nothing was walked in a live project): S74, S122, S142, S153, S165, S179, S204, S225, S249, S259 and S276 overlap the changed files; the steps this change touches (in-app resolve, the email link's page, the resolved reply, a held reply's answer, the bulk resolve, an already resolved row) are covered by the driven Node and DOM tests, all green. NOT WALKED live: S276 in full, and the mail steps of S165 and S179.
REGRESSION RISKS: (1) Mark resolved takes one more click than before, the same as the Spanish Inbox. (2) A page opened before the deploy resolves with no comment, as before; an email link opened before the deploy does the same. (3) The comment goes to everyone the automatic reply goes to — still nobody outside the company. (4) `drResolveClick_` no longer sends the request itself; its only caller is the button.
INVARIANTS AT RISK: None. INV-406 and INV-448 (the resolve writer, the reply after the lock, who clicked), INV-511 / INV-549 (the bulk resolve is unchanged: no comment) and INV-481 (the time in the managers' timezone) were checked. INV-617 and S276 added.
NET SCORE: 0 production fixes − 0 new failure modes = 0 (operator-requested capability)

OPERATOR ACTIONS / DEPLOY:
- Set `DEPT_REQUESTS_SS_ID` to the Intake spreadsheet if it is still unset: a comment may name a patient, and while it is unset the new tab is made in the ADP / payroll spreadsheet (already on the list of one-time settings) | BLOCKS DEPLOY: N
- Tell the team and the departments: you can leave a comment when marking a request resolved; it goes on the reply to everyone on that email | BLOCKS DEPLOY: N
- Walk S276 after the deploy | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. Team Tools only; the handbook app is not changed.

FOLLOW-ON ITEMS:
- FO-28-76 | web-app/50_deptrequests.js + metrics/script_deptrequests.html: "Replies to check" → Resolved — it sends the same automatic reply but takes no comment; the plan named two places and this is a third. Batch 3 needs a rule for it anyway, since an urgent request needs a comment to resolve | → decision (add the box there too? My suggestion: yes, in Batch 3)

DOCUMENTATION UPDATES NEEDED:
- docs/design-decisions.md (a 28post Batch 2 entry; the DR1, 26post DR and confirm-page entries), docs/modules.md (Dept Requests), docs/operator-state.md (the DR1 entry: the `DeptResolveComments` tab), docs/operator-log.md, docs/test-harness-log.md; CLAUDE.md (the index line for the decision; the tab in the storage map's Dept Requests row); .cycle/config.md S74 and S165 (the dialog between the button and the resolve)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
