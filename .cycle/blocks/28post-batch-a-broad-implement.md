---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch A (operator 2026-12-29) — Dept Requests: automatic closing of requests nobody answered, the managers' "Close old requests", and a past-SLA email that names only what is new
New capabilities (G/ST): all three are the operator's own requests, not scan items
Files modified: web-app/00_config.js, 10_core.js, 50_deptrequests.js, 61_forms.js, Tests.js, styles.html, cn/script_callnotes.html, metrics/script_deptrequests.html; handbook-app/styles.html (synced copy); test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, test/visual/shoot.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, operator-log.md, operator-state.md, test-harness-log.md; ROADMAP.md; CLAUDE.md
Estimate: M (~6 h)
Actual: M (~5 h)

CHANGES:
Automatic closing | 00_config.js, 50_deptrequests.js, 10_core.js | One rule (drCloseAtMs_) says when an open request closes: 30 days after its send, or a later reopen or reply; never an urgent one or one whose reply waits for a person. A nightly job in the 2 am group closes them under the lock, Status last, audited by id. The days are set in Admin → Config (0 = off, never under 30)
"No confirmation" | 50_deptrequests.js, 61_forms.js, script_deptrequests.html | A new ResolvedVia, `expired`: counted apart everywhere, never resolved or timed; the department's late click still resolves it; the sender reads one folded line with Reopen, nothing on Needs you; an open request says when it will close
Close old requests | 50_deptrequests.js, script_deptrequests.html | A manager checks how many are older than N days (per department, and what stays open), confirms, and it closes 300 a call with a running count
Shorter email | 50_deptrequests.js, 10_core.js | The 10 am reminder and the daily brief list requests that became late since the last mailing, and urgent ones; the rest are one line of counts. Nothing new, no email. Worded as waiting on the department

TEST RESULTS: passed — Node and DOM harnesses, lint, the manifest, handbook-copy and close-out checks, the CI screenshot gate (44) and the 30 Dept Requests and Config scenarios it touches, five of them new. Fifteen deliberate breaks, all caught
Scenario walk: S288 is new and needs the deployed app. The Dept Requests scenarios that need live mail are NOT APPLICABLE here. The editor suite was not run (three endpoints joined its gate test)
REGRESSION RISKS: the first night after the deploy closes the whole backlog over 30 days (up to 3,000); "of N" in the figures counts closed ones, which are named beside it
INVARIANTS AT RISK: None. INV-136 and INV-306 amended; INV-633 and S288 added
NET SCORE: 1 production fix (the daily email that only grew) − 1 new failure mode (a mailing that fails is not repeated, so what became late that day is counted next time, not named) = 0

OPERATOR ACTIONS / DEPLOY:
- Before the first night: look at the count under Dept Requests → Close old requests, or save 0 in Admin → Config to hold the automatic closing | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's stylesheet copy changed by one unused rule; it needs no push for this

FOLLOW-ON ITEMS:
- FO-28-91 | web-app/30_callnotes.js, 50_deptrequests.js: a re-send of the same note to the same department keeps the first send's date, so one re-sent on day 29 can close a day later; a stored "last sent" time would fix it | → next audit
- FO-28-92 | web-app/50_deptrequests.js: the past-SLA mail counts from the previous workday, not from the last mailing that went out, so what became late on a day the mail failed is never named, only counted | → next audit

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
