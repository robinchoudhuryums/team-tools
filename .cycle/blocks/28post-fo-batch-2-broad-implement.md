---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-15 (what a cut-off bulk Dept Request resolve leaves behind); FO-28-30 (a QA Log entry whose recording is above the list's tail); FO-28-31 (Stats' and the Log's permanent "Scan capped", and an exemption ledger read by its tail); FO-28-33 (a parked recording opened on a later visit); FO-28-34 (a deleted recording's audio still served); FO-26-18 (audio stored without its mailbox label, unsaid); FO-26-76 (two "already resolved" rules on the Spanish Inbox); FO-26-91 (one span-start function written twice). FO-26-84 closed: nothing to build
New capabilities (G/ST): None
Files modified: web-app/00_config.js, 10_core.js, 30_callnotes.js, 50_deptrequests.js, 51_spanish.js, 90_qa.js, qa/script_qa.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, gotchas.md, modules.md, operator-log.md, test-harness-log.md; CLAUDE.md
Estimate: M (~5 h)
Actual: M (~5 h)

CHANGES:
FO-28-30 | 90_qa.js | `getQaLog` looks up the recordings of the entries it ships, and the caller's older open assignments, above the 2,000-row tail (`qaOlderRecordings_`); each row is judged again as fetched
FO-28-31 | 90_qa.js, qa/script_qa.html | The Log's scores are read back to the first day of its range; Stats and the queue's coverage read the scores of the recordings they count; the exemption ledger is read whole. "Scan capped" is gone; Stats says which recordings it counts and since when, only when there are older ones
FO-28-33 | qa/script_qa.html | The parked recording is taken on the enter and kept for that visit only; Try again on the same visit still opens it
FO-28-34 | 90_qa.js, 00_config.js | `qaGetAudioChunk` refuses a deleted recording, and refuses when the recordings list cannot be read
FO-26-18 | 90_qa.js, qa/script_qa.html | A piece the mailbox stored but would not label answers with the reason, and the upload list says it once
FO-28-15 | 50_deptrequests.js | The half-written row cannot read as resolved (Status, time and resolver are one write), and the list ships a resolver only for a resolved request; the bulk audit row, which names every request, is written first
FO-26-76 | 51_spanish.js | Both resolves ask only the open-request rule; the covered-by-the-newest-message check and the two helpers it alone used are gone
FO-26-91 | 10_core.js, 30_callnotes.js, 51_spanish.js | One `stampSpanStartRow_` for the Spanish tabs and the scheduled calls
FO-26-84 | none | The app puts only the configured copy address in a department email's CC, and that address is already recognised; someone added later in a mail program is in no record the app could have made

TEST RESULTS: passed — both harnesses, lint, the manifest, handbook-copy, close-out and counts checks; eleven QA screens drawn, two of them new, no errors. Deliberate breaks: twenty-two, each caught; one only after its test was tightened (an older assignment was fetched as another row's neighbour)
Scenario walk: S292 added, for DEV. The QA, Dept Requests and Spanish scenarios need a deployed instance: NOT APPLICABLE here. The editor suite was not run
REGRESSION RISKS: every audio piece now costs one more sheet lookup; a Log on a tab past 2,000 recordings makes two more narrow reads. The bulk audit row no longer carries `replies=`; each reply has its own row
INVARIANTS AT RISK: None. INV-392, INV-408, INV-464, INV-558 and INV-559 amended; INV-637 added
NET SCORE: 0 production fixes − 0 new failure modes = 0; all defensive (each needs a recordings tab past 2,000 rows, a failed load, a cut-off run or a mailbox refusal)

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version

FOLLOW-ON ITEMS:
- FO-28-96 | web-app/50_deptrequests.js: drResolveRowLocked_, drReplyScanCore_ — the single resolve and the reply scan write Status before the time, the resolver and how, one cell at a time, so a write that fails between them leaves a resolved request with no resolver, time or audit row, and a retry answers "already"; the bulk writer's order (Status last, in one block) is the fix | → this cycle

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
