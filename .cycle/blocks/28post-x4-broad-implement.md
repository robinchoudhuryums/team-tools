---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: None (X4 is an expansion item)
New capabilities (G/ST): G4, second part (X4 of the operator's plan of 2026-12-28) — a manager puts removed audio back on its recording
Files modified: web-app/90_qa.js, web-app/00_config.js, web-app/qa/script_qa.html; test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/shoot.mjs; docs/design-decisions.md, docs/modules.md, docs/operator-state.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md, CLAUDE.md
Estimate: M (~3 h)
Actual: M (~2 h)

CHANGES:
G4 / X4 | web-app/90_qa.js | The three upload calls take `restore` with the recording's id: checked at the start and again under the lock (a manager, the same file name and size, audio removed, not deleted), the pieces stored under the same id. The last step stamps AudioRestoredMs, clears AudioRemovedMs, returns to New what the clean-up had skipped, and writes an audit row with the id and piece count. A dropped file whose recording lost its audio is answered so
G4 / X4 | web-app/90_qa.js | `qaAudioEnd_`: audio put back is kept 30 days from that day, or to the ordinary day when that is later. The clean-up leaves an unfinished restore alone, removes it after two days as it does an abandoned upload, and does not touch the recording for it
G4 / X4 | web-app/00_config.js | The trailing AudioRestoredMs column (its header appears on its own)
G4 / X4 | web-app/qa/script_qa.html | "Put the audio back…" on the open review, taking the file or its ZIP, with progress beside it; the same offer in the drop list, one by one or for all, once a run is over. The player and the head are redrawn; a comment being typed stays

TEST RESULTS: passed — both harnesses today, 45 days on and on the next Sunday; lint; the CI screenshot gate; the four new screens, no finding. Forty-six deliberate breaks, all caught
Scenario walk: S213, S214, S284 — the parts that touch the upload, the clean-up and the day shown are driven by the pins; the steps on the deployed app are NOT APPLICABLE here (nothing deployed). S285 is new and is walked after a deploy
REGRESSION RISKS: The upload's finish step and the clean-up's plan both changed; their existing pins pass, with one now reading the helper the missing-piece message moved to. The file is matched by name and size only, so a different file given both would be taken
INVARIANTS AT RISK: None. INV-461 (7), INV-560 and INV-629 hold (their pins pass). INV-630 added
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- Walk S285 after the deploy | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
None (FO-28-88 stays open as it was)

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
