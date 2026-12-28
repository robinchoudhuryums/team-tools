---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-88 — the "audio removed" / "deleted" pill draws over the text beside it
New capabilities (G/ST): None
Files modified: web-app/qa/script_qa.html; test/client/run.js; docs/gotchas.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/STATE.md, CLAUDE.md (generated totals)
Estimate: S (~0.5 h)
Actual: S (~0.5 h)

CHANGES:
FO-28-88 | web-app/qa/script_qa.html | `.qa-gone-pill` is inline-block, so its line is as tall as it is; in the queue it has a 3 px gap when it wraps under the name, as X3's pill already had. The finding named the queue only: measured, the pill also covered the second line of the note it opens in the review, by 3 px at every width, and the same rule cures all seven places it is drawn

TEST RESULTS: passed — both harnesses, lint, the CI screenshot gate, all 32 QA screens with no finding. The overlap measured in Chromium before and after, in five places at three widths: none left. Three deliberate breaks, all caught
Scenario walk: S214, S284, S285 — the parts that draw the pill were drawn and measured; the steps on the deployed app are NOT APPLICABLE here (nothing deployed)
REGRESSION RISKS: None found. A line holding the pill is up to 5 px taller
INVARIANTS AT RISK: None
NET SCORE: 1 production fix − 0 new failure modes = 1

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
- FO-28-89 | web-app/qa/script_qa.html: `.qa-status` — in the queue the "Skipped" pill draws 3 px over the skip reason below it; the same cause, one property | → this cycle

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
