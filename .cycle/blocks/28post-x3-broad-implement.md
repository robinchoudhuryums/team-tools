---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: None (X3 is an expansion item)
New capabilities (G/ST): G4, first part (X3 of the operator's plan of 2026-12-28) — the queue, the open review and My Reviews say the day a dropped-in recording's audio goes
Files modified: web-app/90_qa.js, web-app/00_config.js, web-app/10_core.js, web-app/qa/script_qa.html; test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, test/visual/shoot.mjs; docs/design-decisions.md, docs/modules.md, docs/operator-state.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md, CLAUDE.md
Estimate: M (~2 h)
Actual: M (~1.5 h)

CHANGES:
G4 / X3 | web-app/90_qa.js | The rule for when audio is past its time moved out of the clean-up into `qaAudioEnd_`, which the clean-up now calls with the same results; `qaAudioEndsFor_` says the last whole day from it. The day rides the queue, Take next, a recording opened by id, My Reviews, and the answer to a status change
G4 / X3 | web-app/00_config.js, 10_core.js | The nightly purges' hour (2 am) is one named constant, used by the trigger and by the day
G4 / X3 | web-app/qa/script_qa.html | A pill in the queue in the last 7 days; a line under the player on an open review, redrawn after Mark done, Reopen or Skip; a line on each My Reviews card, beside the player

TEST RESULTS: passed — both harnesses today, 45 days on and on the next Sunday; lint; the CI screenshot gate; every QA screen and the five new ones, no finding. Twenty-five deliberate breaks, all caught (one only after its test was corrected). Two installer pins expected a typed hour and now read the constant, and still require it to be 2
Scenario walk: S213, S214 — the parts that touch the clean-up and the queue are driven by the pins above; the steps on the deployed app are NOT APPLICABLE here (nothing deployed). S284 is new and is walked after a deploy
REGRESSION RISKS: The clean-up's arithmetic moved. Its existing pins pass unchanged, and the new grid runs the plan itself against the day shown. When a nightly run is late or removes nothing, the page keeps saying "tonight"; Admin → System says why
INVARIANTS AT RISK: None. INV-461 (7) and INV-560 hold (their pins pass). INV-629 added
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- Walk S284 after the deploy | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
- FO-28-88 | web-app/qa/script_qa.html: `.qa-gone-pill` — the queue's "audio removed" pill, wrapped to its own line, draws over the line above it (one property) | → this cycle

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
