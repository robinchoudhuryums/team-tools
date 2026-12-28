---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 10 (operator request of 2026-12-28) — the three badge improvements: a managers' badge summary, past winners, a mark for a second review in a month
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/40_metrics.js, Tests.js, script_awards.html, metrics/script_metrics.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; CLAUDE.md (the generated counts)
Estimate: M (~4 h)
Actual: S (~1 h)

CHANGES:
28post-10a | 40_metrics.js, script_awards.html, metrics/script_metrics.html | Stats → Team, managers only: a Badges table under the per-rep table — each person with a badge, how many of each kind fall in the dates on screen and, under it, how many in all. A month's Most answered counts on the month's last day. People who have left are counted in the note, not listed. New read getTeamBadgeSummary (manager-gated), asked beside the main read and painted whichever answers first
28post-10b | 40_metrics.js, script_awards.html | The Team badges card has a "Past winners" fold: every earlier month's Most answered, newest first, names only. A winner who has left reads "A former team member", so no month is silently missing
28post-10c | 40_metrics.js, script_awards.html | ×2 (×3 …) when a month brought someone more than one Positive review, on the card and beside the name in Team right now

TEST RESULTS: passed — Node, DOM, server lint, handbook-copy, server-manifest, cycle close-out and generated-count checks clean; the visual CI gate passes; all thirteen badge scenarios measured clean, the four new ones looked at (a phone cut off two of the three columns at first; fixed). 16 deliberate breaks, all caught
Scenario walk (Test Command is manual; no deployed instance is reachable from here): what a harness can drive is driven, the rest NOT APPLICABLE without a deployment. The editor suite was not run; its gate test has one new case
REGRESSION RISKS: (1) The summary counts badges GIVEN: a 100% day of the last hour can show its mark in the table before the hourly job has given the badge. (2) Everyone can now see that someone had two reviews in a month — the count of reviews, never a call figure.
INVARIANTS AT RISK: INV-124 holds as amended for Batch 9 (no call count and no 100% day of a colleague's is sent to a rep); a rep neither asks for the summary nor has a place for it, and the server refuses one. INV-31 gains one manager-gated endpoint
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's copies did not change.

FOLLOW-ON ITEMS: None

DOCUMENTATION UPDATES NEEDED:
- With Batch 9's: .cycle/config.md (INV-124, a new invariant and scenario, the Subsystems row for script_awards.html, INV-31's endpoints), docs/design-decisions.md, docs/modules.md, docs/operator-log.md, docs/operator-state.md, docs/test-harness-log.md, CLAUDE.md (the decisions index, the storage map)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
