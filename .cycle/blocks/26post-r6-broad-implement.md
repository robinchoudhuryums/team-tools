---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: none (R6 is an operator request — new capability)
New capabilities (G/ST): 26post R6 — a manager deletes a recording from the QA queue: the row hidden by a `DeletedMs` stamp and kept, a dropped-in recording's audio removed at once (retried nightly), its review kept (operator agreed 2026-12-01)
Files modified: web-app/00_config.js, web-app/90_qa.js, web-app/qa/script_qa.html, web-app/Tests.js, test/client/run.js, test/client/server-split-manifest.json, test/visual/mock.js, CLAUDE.md, docs/design-decisions.md, docs/operator-state.md, docs/operator-log.md, docs/modules.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~6 h)
Actual: ~3.5 h

CHANGES:
R6 | web-app/00_config.js | `QaRecordings` gains the trailing `DeletedMs` header and `QAR.DELETED_MS: 16` (the header self-heals on an existing tab); `QA_DELETED_REFUSAL`
R6 | web-app/90_qa.js | `qaDeleteRecording(fileId)` — manager-gated before any read or lock; the row found again by its key under the lock and stamped; for a dropped-in recording the pieces removed from the mailbox OUTSIDE the lock and forgotten under it by `qaAudioForget_(…, 'deleted')` (stamps AudioRemovedMs, never makes it "skipped"); pieces in another account's mailbox left whole (`audio: 'elsewhere'`); a stuck piece left for the night (`audio: 'pending'`); id-and-outcome audit row `QaRecordingDelete`; a second press writes nothing
R6 | web-app/90_qa.js | readers: `getQaQueue`'s list, count and attribution leave a deleted row out while coverage reads every row; `qaQueueItem_` ships `deletedMs`; Take next passes it over in its list and in its re-check under the lock; the sample never picks it but still counts its finished review; the upload's duplicate check passes it over (its id stays known, so its leftover pieces are never resumed); status, assign, agent and share refuse it; the group agent-set counts it as not found
R6 | web-app/90_qa.js | the nightly clean-up plan expires a deleted recording's leftover pieces at once whatever the windows (kind `deleted`); the player's note says the recording was deleted
R6 | web-app/qa/script_qa.html | a manager-only "Delete…" button in the detail header; `qaDelete_` asks (`uiConfirm`, danger) with a message by where the recording came from (`qaDeleteMessage_`), removes the row from the page only on the server's success, and toasts from the server's account of the audio (`qaDeleteToast_` — a warning when audio is left behind)
R6 | web-app/Tests.js | `qaDeleteRecording` joins `test_managerGates_rejectNonManager`
R6 | test/client/run.js, test/visual/mock.js | six "26post R6" pins (four driven through the QA sandbox); two header pins, the QA-21 coverage regex and the QA-23 / QA-27 fixture-shape pins updated; the mock answers `qaDeleteRecording`, its recording fixture carries `deletedMs`
R6 | docs, .cycle/config.md, CLAUDE.md | decision p26-r6 (indexed), operator-state and operator-log entries, modules.md, test-harness-log; INV-468, S221; the storage map's QaRecordings column list

TEST RESULTS: passed — pure 1897/0, DOM 533/0, `npm run lint:server` clean, split-manifest current, counts block regenerated, cycle-closeout and handbook-sync checks clean. Eleven bite-checks, all BITE (the list filter, the pick, the lock re-check, the plan's deleted branch, the nightly kind, the mailbox check, the forget, the manager gate, the group agent-set, the player's note, the toast). Visual: qa-detail-light-mobile and -wide — the Delete… button wraps in the header row; no overflow, narrowText or runaway; the two low-contrast pairs reported (the primary button and the active nav, 4.4:1) are pre-existing. Test Command is manual: S214 (QA-R2) — NOT APPLICABLE here (needs a deployed project); S221 written, not walked (needs a deployed project).
REGRESSION RISKS: a QaRecordings row written before this column exists reads `DeletedMs` as '' → 0 → not deleted, so every existing recording is unaffected. `qaUploadBegin`'s duplicate check now reads the tab's full width (was four columns) — one wider read per upload begin. Nothing removes a QaRecordings row, so every join on it (scorecards, comments, the Log, Stats, My Reviews) is unchanged.
INVARIANTS AT RISK: INV-461 (Take next — extended, pinned); the QA-R2 audio clean-up invariant (a new `deleted` kind, pinned); the g17 caller-before-lock and g164 re-find-by-key rules (pinned for the new endpoint). None violated.
NET SCORE: 0 production fixes − 0 new failure modes = 0 (new capability)

OPERATOR ACTIONS / DEPLOY:
- None to set. The `DeletedMs` column appears on its own; leave a deleted row in the tab (removing it lets the Drive sync add the recording back) | BLOCKS DEPLOY: N
Deploy: Server + Client (QA views): `cd web-app && clasp push -f`, then a New version. The handbook app is unchanged.

(Not complete in production until blocking operator actions are done AND
the deploy step is confirmed.)

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
None — done in this batch (decision p26-r6, operator-state, operator-log, modules, test-harness-log, INV-468, S221, CLAUDE.md index and storage map).
---END BROAD SCAN IMPLEMENTATION SUMMARY---
