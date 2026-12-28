---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: None (X5 is an expansion item)
New capabilities (G/ST): G4, last part (X5 of the operator's plan of 2026-12-28) — a manager replaces audio the mailbox no longer has, in place
Files modified: web-app/90_qa.js, web-app/00_config.js, web-app/qa/script_qa.html; test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/shoot.mjs, test/visual/mock.js; docs/design-decisions.md, docs/gotchas.md, docs/modules.md, docs/operator-state.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md, CLAUDE.md
Estimate: S–M (~2 h)
Actual: M (~1.5 h)

CHANGES:
G4 / X5 | web-app/90_qa.js | `qaUploadPieceRead_` is the one reader of a stored piece: playback serves it, and "damaged" is what it cannot read. A restore of a recording that still has its audio is refused unless it is damaged; otherwise the new pieces go under an upload id of their own. The last step finds the damage again before the lock, then `qaUploadSwap_` gives the new pieces the recording's id and the old ones a retired id in one write. The nightly clean-up removes the retired ones as an abandoned upload
G4 / X5 | web-app/90_qa.js | A recording none of whose pieces is stored says that; it read "Recording not found"
G4 / X5 | web-app/00_config.js | The "cannot be played" message names "Put the audio back…" instead of deleting the recording
G4 / X5 | web-app/qa/script_qa.html | The button under the player's error, for managers, on a recording dropped into the app; the player and the head are redrawn, a comment being typed stays

TEST RESULTS: passed — both harnesses today, 45 days on and on the next Sunday; lint; the CI screenshot gate; all QA screens, no finding. Thirty-six deliberate breaks: thirty-three caught at once; two showed checks that did nothing, which were removed; one showed a gap in a test, which was closed
Scenario walk: S213, S214, S284, S285 — the parts that touch playback, the upload, the restore and the clean-up are driven by the pins; the steps on the deployed app are NOT APPLICABLE here (nothing deployed). S286 is new and is walked after a deploy
REGRESSION RISKS: Playback, the upload's start and X4's last step changed; their existing pins pass, with two message texts updated. The start of a replacement reads the recording's pieces from the mailbox until one fails, so on a recording that is in fact whole it is slow (up to 14 pieces) before it refuses. The file is matched by name and size only, as in X4
INVARIANTS AT RISK: None. INV-461 (8) amended (the route the message names); INV-606, INV-629 and INV-630 hold (their pins pass). INV-631 added
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- Walk S286 after the deploy (it deletes one message of a test recording) | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
None (FO-28-88 stays open as it was)

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
