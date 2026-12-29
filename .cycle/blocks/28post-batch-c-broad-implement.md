---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch C (operator 2026-12-29), C1–C6 — the insurance-card reader: a test set; cards found, cut out and split; any way up; photo faults; plan names, more insurers and the Medicare ID's rule; the picture beside its values with Primary / Secondary / Medicare ID / Don't use, and the optional Medicare ID line on PMD and PAP
New capabilities (G/ST): all are the operator's own requests, not scan items
Files modified: web-app/intake/script_intake.html, 60_intake.js, 00_config.js; test/cards/draw.js, bench.mjs, README.md (new); test/client/run.js, dom/runDom.js, i3-card-lines-2.json (new), server-split-manifest.json; test/visual/shoot.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, modules.md, operator-log.md, test-harness-log.md; CLAUDE.md
Estimate: L (~9 h)
Actual: L (~6 h)

CHANGES:
C1 | test/cards/ | Eighteen made-up cards, 55 photos of them, and a run of the page's own reader that says what is right, missing or wrong. Not in CI
C2 | script_intake.html | Each card is found by its edges, cut out, straightened and read alone; a sheet with no edges is parted between two cards that disagree, and each part is read again
C3 | script_intake.html | A card on its side, on its end or upside down is turned first; contrast is evened for a second try when no number was found
C4 | script_intake.html | Small, dark, glare or blurry is said with what to do about it, only when something is missing or doubtful. It blocks nothing. English and Spanish
C5 | script_intake.html | The plan's own name; about a hundred more insurers; Medicaid, record, policy and bare IDs when there is no member ID; a look-alike letter in a Medicare ID put right by its rule and marked
C6 | script_intake.html, 60_intake.js, 00_config.js | The card's picture beside its boxes, enlarged by a press; Primary, Secondary, Medicare ID, Don't use; an optional Medicare ID line on both forms, last in the question list and drawn after the secondary insurance; left out of the email when blank

MEASURED (55 drawn photos, 199 details): before 88 right, 105 missing, 7 wrong and unmarked, 43 of 66 cards found; after 193 right, 5 missing, 1 wrong and marked, 66 of 66 found. Drawn cards are cleaner than real ones
TEST RESULTS: passed — Node and DOM harnesses, lint, the manifest, handbook-copy and close-out checks, the CI screenshot gate (44) and three new scenarios. Twenty-three deliberate breaks: twenty-one caught at first, two after pins were added
Scenario walk: S290 is new and needs real cards on the deployed app; S161 overlaps it. The editor suite was not run (its intake tests build rows by index, and no index moved)
REGRESSION RISKS: a sideways or many-card photo takes 6 to 16 seconds, with the page slow to respond meanwhile; a plan's name now lengthens the insurance line in the email; the email can carry a new line its readers have not seen
INVARIANTS AT RISK: None. INV-402 amended; INV-635 and S290 added
NET SCORE: 3 production fixes (mixed or missing values from a photo of several cards, a sideways or on-end card read as nothing, a plan's name lost) − 0 new failure modes = 3

OPERATOR ACTIONS / DEPLOY:
- Test with real cards after the deploy (S290) | BLOCKS DEPLOY: N
- Tell the people who receive PMD and PAP emails about the optional Medicare ID line | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
- FO-28-94 | web-app/intake/script_intake.html: the reader runs on the page's own thread, so a photo that takes several reads leaves the page slow to respond for up to about 16 seconds; a background worker would free it | → next audit

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
