---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-89 — the queue's "Skipped" pill draws over the reason below it
New capabilities (G/ST): None
Files modified: web-app/qa/script_qa.html; test/client/run.js; docs/gotchas.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/STATE.md
Estimate: S (~0.3 h)
Actual: S (~0.3 h)

CHANGES:
FO-28-89 | web-app/qa/script_qa.html | `.qa-status` is inline-block, so its line is as tall as it is — the cause and cure of FO-28-88

TEST RESULTS: passed — both harnesses, lint, the CI screenshot gate, all QA screens. Measured in Chromium at three widths: 3 px of overlap before, 0 after; no other status, reviewer or "no recording" pill overlaps. The rule undone on purpose: caught
Scenario walk: S214 — the queue was drawn and measured; the steps on the deployed app are NOT APPLICABLE here (nothing deployed)
REGRESSION RISKS: None found. A queue row with a skip reason is 4 px taller
INVARIANTS AT RISK: None
NET SCORE: 1 production fix − 0 new failure modes = 1

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
