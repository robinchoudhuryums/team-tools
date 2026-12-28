---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 9 (the operator's plan of 2026-12-22) — team badges, drawn as look B
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/00_config.js, 10_core.js, 40_metrics.js, 82_coaching.js, Tests.js, index.html, script_awards.html (new), tc/script_clock.html, metrics/script_metrics.html, train/script_coaching.html, cn/script_callnotes.html; test/client/run.js, dom/runDom.js, dom/boot.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md (a cache key); CLAUDE.md (the generated counts)
Estimate: L (~10 h)
Actual: M (~2 h)

CHANGES:
28post-9 | 40_metrics.js, 00_config.js, 10_core.js | An hourly job, awardTeamBadges, gives the badges the call data has earned into a new TeamBadges tab (Time Clock / ADP spreadsheet, plain text, append-only). 100% day: at least 30 answered and none missed, days before today, the last 31 days. Most answered: the month's raw total, everyone tied for it, named once a call of the next month is in the data; the month before is caught up. A name two people share earns none. It emails nobody and stamps a heartbeat like every hourly job
28post-9 | 40_metrics.js | getTeamBadges sends a person their own badges in full and the team's as name, kind and month — no teammate's count and no teammate's 100% day. Team Metrics marks a rep's 100% day on a single day's rows, which only managers are sent
28post-9 | 82_coaching.js, train/script_coaching.html | Log coaching → Praise has a tick box, "Give the Positive review badge". The praise is saved first; a badge that could not be given is said. Voiding the praise takes the badge back. A praise card that gave one shows it
28post-9 | script_awards.html, tc/script_clock.html | The drawings; a Dashboard note for the holder of a 100% day on the newest day of data, which they can dismiss; a Team badges widget, hideable under Customize dashboard; the two team badges beside names in Team right now
28post-9 | metrics/script_metrics.html | Stats → Me: Your badges, with counts and dates, or what each is for before the first. Stats → Team for one day: the seal beside a rep, a line with how many had one and who missed none on too few calls, and a column in the copied table

TEST RESULTS: passed — Node, DOM, server lint, handbook-copy, server-manifest, cycle close-out and generated-count checks clean; the visual CI gate passes; eleven new scenarios (the Dashboard, Stats, the Team table and the Praise composer, light and dark, desktop and phone) measured clean and looked at. 20 deliberate breaks: 19 caught at once, the twentieth (a dismissal kept per browser instead of per person) after its test was tightened
Scenario walk (Test Command is manual; no deployed instance is reachable from here): what a harness can drive is driven, the rest NOT APPLICABLE without a deployment. The editor suite was not run; it has one new test
REGRESSION RISKS: (1) Every saved Dashboard layout gains the Team badges widget at its end, shown until hidden. (2) A badge stands once given: a call day corrected later in the CDR Report does not take it back. (3) The badges beside names are matched by name, since Team right now is sent no ids; two people with one name would both show it.
INVARIANTS AT RISK: INV-124 (a rep is never sent a colleague's figures) is AMENDED by the operator's decision: the month's winner is named, with no number. INV-310 (the teammate view's four keys) holds — nothing was added to it. INV-85: the Team Metrics cache key is now team_metrics_v12
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- None before the deploy: the tab is made by the first run, and the job rides the hourly trigger that exists. The first run names the last two months' winners and gives the last 31 days' 100% days | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's copies did not change.

FOLLOW-ON ITEMS:
- FO-28-83 | test/visual/shoot.mjs: a drawer open on a phone reports BOTTOM SAME AS MAIN when the page behind it scrolls and the drawer does not | → next audit

DOCUMENTATION UPDATES NEEDED:
- .cycle/config.md (INV-124, a new invariant and scenario, the Subsystems row for script_awards.html), docs/design-decisions.md, docs/modules.md, docs/operator-log.md, docs/operator-state.md, docs/test-harness-log.md, CLAUDE.md (the decisions index, the storage map)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
