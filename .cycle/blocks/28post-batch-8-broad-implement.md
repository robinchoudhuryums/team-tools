---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 8 (the operator's plan of 2026-12-22) — handbook sections on a coaching item
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/00_config.js, 82_coaching.js, train/script_coaching.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md; CLAUDE.md (the generated counts)
Estimate: M (~4 h)
Actual: S (~0.5 h)

CHANGES:
28post-8 | train/script_coaching.html | Log coaching has "Handbook sections (optional)" under the coaching point: a search by words, or a section number (10.19 lists that section and its parts; 10.19.3 offers that part; a part that does not exist is said, with the ones that do). A result is pressed to link it and pressed again to unlink it; up to five, each a chip with its own Remove. Hidden for Praise, which has no coaching point
28post-8 | 82_coaching.js, 00_config.js | The page sends ids only. The server finds each section in the published handbook before the lock and stores the handbook's own title with it, in a new last column (HandbookJson) of the Coaching tab, which the app adds by itself. A section that is not there, or a handbook that cannot be read, refuses the save with the reason and nothing is logged. The audit row carries only how many were linked
28post-8 | train/script_coaching.html | The card shows "In the handbook" under the coaching point, for the manager and for the rep; a chip opens the section, at its part, in the Reference drawer over the page. An item logged before this shows nothing new

TEST RESULTS: passed — Node, DOM, server lint, handbook-copy, server-manifest, cycle close-out and generated-count checks clean; the visual CI gate passes; the nineteen coaching scenarios (four new: sections linked on desktop light and dark and on a phone, and a number with no such part) measured clean, and the new ones looked at. 10 deliberate breaks: all caught
Scenario walk (Test Command is manual; no deployed instance is reachable from here): the coaching scenarios overlap the changed files; what a harness can drive is driven, the rest NOT APPLICABLE without a deployment. S282 is new and not walked. The editor suite was not run
REGRESSION RISKS: (1) A section renumbered or removed from the handbook later: the item keeps the title as it read when logged, and its chip opens the section without finding the part, or says it is not found. (2) Saving with sections linked reads the search index first (cached); a save with none reads nothing new.
INVARIANTS AT RISK: None broken. INV-134 (team scope — the readers are unchanged), INV-396 (the row's shape: one more trailing column), INV-122 (kept forever). INV-624 is new
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- Walk S282 after the deploy | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's copies did not change.

FOLLOW-ON ITEMS:
- FO-28-82 | web-app/train/script_coaching.html coachOpenDrawer_: a new item opens with severity Minor chosen but no button drawn as chosen, until one is pressed (it was so before this batch; it saves as Minor either way) | → this cycle

DOCUMENTATION UPDATES NEEDED:
- docs/design-decisions.md (a 28post Batch 8 entry), docs/modules.md (Coaching), docs/operator-log.md, docs/operator-state.md (the Coaching tab's new column), docs/test-harness-log.md, CLAUDE.md (the decisions index)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
