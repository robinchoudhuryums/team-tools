---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: None from a scan. 28post Batch D, asked for by the operator on 2026-12-30
New capabilities (G/ST): one optional call recording on a coaching or praise item
Files modified: web-app/82_coaching.js, 90_qa.js, 00_config.js, 10_core.js, Tests.js, train/script_coaching.html, cn/script_callnotes.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, modules.md, operator-state.md, operator-log.md, test-harness-log.md; CLAUDE.md
Estimate: L (~7 h)
Actual: L by size; the hours were not measured

CHANGES:
Batch D | 82_coaching.js | coachAudioBegin / coachAudioPart (managers only) store the pieces; createCoaching names a recording only when it is whole, recent and on no other item; getCoachingAudioChunk plays it under the item's own rule, asked on every piece; coachAudioEnd_ is the one rule for when it goes; removeExpiredCoachingAudio removes it nightly; a void is stamped with its time
Batch D | 90_qa.js | The piece store, the clean-up loop, its outcome text, the setting reader and the last-day arithmetic are shared halves told whose recordings they work on
Batch D | 00_config.js, 10_core.js, cn/script_callnotes.html | Three trailing Coaching columns, the ledger tab, the label, COACH_AUDIO_KEEP_DAYS (90; 0 keeps), and the job in every registry
Batch D | train/script_coaching.html | The composer's recording slot (choose, drop, play, remove), the send with its progress and Stop, resume on the next Log, the Recording chip, the player and the keep-until line; a file dropped on the drawer no longer replaces the page

TEST RESULTS: passed. Node 2290 and DOM 668, today and with the clock on 2027-02-14 and 2027-01-03 (8 Node and 4 DOM tests added); lint, handbook-sync, split-manifest and cycle-closeout in step; the coaching screens drawn, one low-contrast line found and fixed. 30 deliberate breaks: 26 caught at first; three tests were tightened and one break rewritten (it had crashed the run), then the other 4 were caught
NOT RUN: the editor suite (one gate test and two gate cases added), and nothing was tried against a real mailbox or a deployed page
Scenario walk: S294 added, for DEV. The Coaching and QA scenarios need a deployed instance: NOT APPLICABLE here
REGRESSION RISKS: QA's upload and nightly clean-up now run through the shared halves; their driven tests pass with only the harness's function list and three source checks updated. The Coaching tab gains three columns on its first read after the deploy. A large file takes a while to send, with the page open
INVARIANTS AT RISK: None. INV-639 added
NET SCORE: 0 production fixes − 0 new failure modes = 0. New capability

OPERATOR ACTIONS / DEPLOY:
- None. The tab, the columns and the mailbox label are made by the app; no trigger to reinstall | BLOCKS DEPLOY: N
Deploy: `npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version

FOLLOW-ON ITEMS:
- FO-28-99 | web-app/90_qa.js: removeExpiredQaAudio — with the QaRecordings tab missing or renamed, every stored recording reads as an upload nobody finished, and audio over two days old would be removed that night. Found by reading, not reproduced | → this cycle
- FO-28-100 | web-app/train/script_coaching.html: coachRecognitionHtml_ — a praise card shows no link chips, so a screenshot, call note or QA review attached to praise is saved and never shown | → this cycle (Batch 4)

DOCUMENTATION UPDATES NEEDED:
- None. Written with the change
---END BROAD SCAN IMPLEMENTATION SUMMARY---
