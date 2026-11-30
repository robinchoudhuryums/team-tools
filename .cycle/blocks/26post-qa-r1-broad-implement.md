---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: None — this batch is a new capability the operator asked for and approved (2026-11-30), not a finding from a scan.
New capabilities (G/ST):
  QA-R1 — call recordings without Drive, part 1 of 2: a manager drops a ZIP or audio files on QA → Recordings; the browser opens the ZIP and sends each recording in 3 MB pieces; each piece is a message placed in the deploying account's mailbox; the recording joins the queue with its agent and call time read from the file name; playback reads the pieces.
Files modified: web-app/90_qa.js, web-app/00_config.js, web-app/qa/script_qa.html, web-app/appsscript.json, web-app/Tests.js, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, .cycle/config.md, CLAUDE.md, docs/gotchas.md, docs/design-decisions.md, docs/modules.md, docs/operator-state.md, docs/operator-log.md, docs/test-harness-log.md, .cycle/STATE.md
Estimate: L (~10 h), written to STATE.md's Estimates line before the first edit (commit e69337d)
Actual: ~9 h

CHANGES:
QA-R1 | web-app/90_qa.js, web-app/00_config.js | Three manager-gated endpoints — `qaUploadBegin` (duplicate by name and size; resume), `qaUploadPart` (a piece checked, placed in the mailbox before the lock, its row appended under it) and `qaUploadFinish` (every piece held, then the queue row and an id-only audit row). Pure helpers for the id, the name and size, the file-name reader, audio by first bytes, base64 length, the extension index and the agent rule, the message text and the refusal wording. A new QA tab, `QaUploadParts`.
QA-R1 | web-app/90_qa.js | `qaAudioChunkFor_` answers an uploaded recording's id from the mailbox (`qaUploadChunkFor_`) before the Drive folder is looked at; `getQaQueue` ships the upload limits and marks uploaded rows.
QA-R1 | web-app/qa/script_qa.html | A drop area and "Choose files…" for managers; a ZIP directory reader and entry reader; the browser's `DecompressionStream` for compressed entries; the upload run (one recording and one piece at a time, Stop, a row per file with its outcome); the queue's date column renamed "Date".
QA-R1 | web-app/appsscript.json | The Gmail service is declared, so a push keeps what the operator switched on in the editor.
Tests | test/client/run.js, test/client/dom/runDom.js, web-app/Tests.js, test/visual/mock.js | Fifteen pure pins, six DOM drives, one tooling pin; six older pins followed; three cases added to the editor suite's manager-gate test; fixtures for the three upload steps.
Tooling | test/client/run.js | The pure runner refuses a test whose function returns a promise.

TEST RESULTS: passed. Pure 1842/1842, DOM 517/517; `lint-server`, `split-manifest --check`, `handbook-sync --check`, `counts.mjs` (regenerated in each code commit) clean; `cycle-closeout --check` in step.
  Before the build: the operator ran a proof script in the editor (twice). Both ways of storing audio in the mailbox worked once the Gmail API was added under Services; a 3 MB piece was stored in 1.9 s and read back in 0.6 s, byte for byte, and removed for good. A Drive check through the advanced service was refused by the domain administrator.
  Seen in a browser: the queue at three sizes and the drop area with a list in every state at desktop, dark and phone widths — no overflow, no page error.
  Bite-checks: 85 mutations (52 pure, 33 DOM); 77 bit on their first run. Four were refused by the tool over a quote in the mutation text and bit once rewritten. Two did not bite: the pin they named was asynchronous and the pure harness does not await, so it could not fail. The runner now refuses an asynchronous test, the asynchronous half is a DOM test, and both mutations then bit.
  CI: 36c80f4 (code, pins, docs, counts) — client-tests and visual-layout both passed, read after the push.
  NOT verified here: nothing ran in a deployed Apps Script project and the editor suite was not run. The proof covered the mailbox; it did not cover the browser-to-server request that carries a piece (about 4.2 million characters — the largest request the app is known to take is 5 million) or the response that plays one. No real recording and no ZIP from the operator's own tool has been through the page. Only Chromium was used.
  Regression scenarios whose Subsystem overlaps the modified files (Server; Client (QA views)): every scenario of those subsystems, and the new S213 — NOT WALKED: each needs a deployed instance (Test Command is `manual`).
REGRESSION RISKS: (1) The manifest now declares a Google service. On a project where "Gmail API" has not been added under Services, an upload stops at its first piece with a message naming that step; nothing else in the app uses the service. (2) `qaAudioChunkFor_` gained a branch at its top; a Drive recording's id never matches it (an upload's id is `upl-` and 32 hex). (3) The queue's "Dropped" column is now "Date". (4) Each upload piece reads the `QaUploadParts` id column twice; the tab grows by one row per 3 MB.
INVARIANTS AT RISK: None broken. INV-02 / the gate nets: the three endpoints are manager-gated before any read or lock, and are in the editor suite's gate test. g17 (work before the lock): the mailbox write is before it. INV-185 (a fixture mirrors the server): the queue fixture carries the new keys. KBI-2's rule (no declared service that a restricted domain could turn against the deploy) was narrowed on purpose: Gmail is declared, Drive is not. The audit row is id-only (the PHI-free audit rule).
NET SCORE: 0 production fixes − 2 new failure modes = −2. (a) NO — a new capability. (b) YES, two: stored audio is PHI in a mailbox and nothing removes it until part 2 (and an upload abandoned half way leaves its pieces there); and a recording's audio now depends on messages a person can delete or move in that mailbox — it then says which piece could not be read.

OPERATOR ACTIONS / DEPLOY:
- On EACH project (prod and dev): Apps Script editor → + beside Services → Gmail API → Add (done on the project the proof ran on) | BLOCKS DEPLOY: N (without it an upload stops with a message naming this step)
- Try it on dev first — S213: drop a real ZIP, play a recording to the end, score and share it | BLOCKS DEPLOY: N
- Tell IT that call recordings (PHI) are kept in the deploying account's mailbox | BLOCKS DEPLOY: N
Deploy: Team Tools — `cd web-app && clasp push -f` (or `npm run push:dev` for the dev instance), then Deploy → Manage deployments → Edit → Version: New version. This branch also carries Payor 1 and Payor 2, which are not on main. The handbook app is not affected.

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- FO-26-16 | web-app/90_qa.js + qa/script_qa.html — part 2 (QA-R2): a "Take next" button; removing audio 30 days after its review is completed and 90 days for one nobody reviewed (the operator's choice); removing the pieces of an upload abandoned half way | → this cycle
- FO-26-17 | the upload's request (a 3 MB piece) and the playback response have never been through `google.script.run` in a deployed project; no real recording or operator-made ZIP has been through the page | → this cycle (the operator's dev walk, S213)
- FO-26-18 | web-app/90_qa.js: qaUploadStorePart_ — the label step is best-effort and says nothing but a console line when it fails | → next audit
- FO-26-19 | web-app/90_qa.js: qaUploadBegin / qaUploadFinish — two managers dropping the same file at the same instant get two ids and two queue rows (the duplicate check is at begin) | → next audit
- FO-26-20 | web-app/Tests.js — no editor test stores a piece in a real mailbox (the proof script did it by hand) | → next audit
- FO-26-21 | web-app/qa/script_qa.html — "Sync from Drive" and the Drive notes are still drawn while Drive is closed to the app | → decision
- FO-26-22 | web-app/qa/script_qa.html — a ZIP method other than stored or deflate (deflate64), Zip64 and password-protected entries are refused by name; whether the operator's ZIP tool makes any of them is not known | → this cycle (the dev walk)

DOCUMENTATION UPDATES NEEDED:
- None outstanding — done in this batch: CLAUDE.md (the QA row of the storage map, the inventory line, clauses on g17, g142 and g116, the decisions index, the counts block by `--write`), docs/gotchas.md (three amendments), docs/design-decisions.md (p26-qa-r1), docs/modules.md, docs/operator-state.md (a new entry), docs/operator-log.md, docs/test-harness-log.md, .cycle/config.md (INV-460, S213).
---END BROAD SCAN IMPLEMENTATION SUMMARY---
