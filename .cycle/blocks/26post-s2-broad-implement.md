---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: S2 — Stats load speed (operator 2026-12-09): one read per rep notes Sheet over the window's rows; finished days' note and intake counts kept; a failed rep re-read alone while everyone else's finished days come from the cache; the hourly read-ahead warms the windows Team and Me ask for; the last answer kept in the browser for 24 hours; managers' intake volume asked beside the main read; the over-100% note coverage checked (reported, not changed — FO-26-107)
New capabilities (G/ST): None
Files modified: web-app/30_callnotes.js, web-app/60_intake.js, web-app/40_metrics.js, web-app/00_config.js, web-app/metrics/script_metrics.html, test/client/run.js, test/client/server-split-manifest.json, .cycle/config.md, .cycle/STATE.md, docs/design-decisions.md, docs/operator-log.md, docs/modules.md, CLAUDE.md
Estimate: L (~8 h)
Actual: ~3 h

CHANGES:
S2 | web-app/30_callnotes.js, 60_intake.js | cnRepWindowCounts_ serves both counts from one open: DateLocal whole (out-of-order rows, g152), SubformData only between the window's first and last rows; cnCountNotesResult_ / cnCountIntakeNotesResult_ are its halves. Pure helpers cnWinCountCacheable_ (two UTC days back), cnWinDays_, cnWindowTally_, cnWindowTotals_. A finished day's [notes, intake, timed, seconds] kept CN_WIN_COUNT_TTL (6 h) under cnwin:v1:<sheet>:<day>; nothing kept under the editor suite's overrides; a failed read kept by nobody, both counts unavailable; managerDeleteCallNote clears its day (cnWinCountBust_)
S2 | web-app/40_metrics.js | getMyMetrics / getMyMetricsRange / getTeamMetrics take both counts from the one read; getMyMetricsRange reads the breakdown and transfers-with-queues for the cohort (Team's kept window); warmCdrMetricsCache warms statsWarmWindows_ for the manager's and the storage today (Today and the previous workday with their 30-day breakdown, 7D, 30D × breakdown / totals / transfers with queues / outbound), stops at CDR_WARM_BUDGET_MS (4 min) naming what it left, and remembers stamp + days so a new day is new work
S2 | web-app/00_config.js | CN_WIN_COUNT_TTL, CDR_WARM_BUDGET_MS
S2 | web-app/metrics/script_metrics.html | umsStatsLast: the last good Team / Me answer per account AND role, per window, 24 h (mLastPick_ / mLastRead_ / mLastWrite_), painted under the refreshing pill; a failed answer never written; the intake volume fetched beside the main read (mLoadIntakeVolume_) and painted into its slot when both exist (mPaintIntakeVolume_)
S2 (check) | — | Coverage = notes ÷ inbound answered calls; notes include outbound and follow-up work, so one answered call and three notes reads 300%. No note is counted twice (live Notes tab only); DateLocal is the rep's day and the call is the CDR's day, which can move a note across midnight. Not changed — FO-26-107

TEST RESULTS: Test Command `manual`. Pure harness 1947 passed, 0 failed (six new S2 pins; F5, Phase 1, #5, B6, MET-1, M1, PF1, FQ6, FQ8, DQ2 and F43 updated for the one read and the new windows). DOM harness 548 passed, 0 failed. lint:server clean; split manifest current; handbook copies match; counts --check agrees. Bite checks — all six BITE: today kept, kept days ignored, SubformData read whole, a failure kept, any account's browser copy, no 7D window. Regression scenarios walked by reading: S245 (new) PASS by the driven pins; the Metrics scenarios that read note coverage and intake counts — PASS (same counts, same unavailable state); the PF1 read-ahead scenario — PASS (more windows, same outcome rules). The editor suite was not run (manual, Apps Script).
REGRESSION RISKS: A note added or edited BY HAND in a rep's Sheet for a day two or more days back shows in the counts within six hours, not at once (a manager delete is cleared at once; the archive moving old notes out leaves the kept count until it expires). The read-ahead now reads many more windows each hour a day or the data changes — bounded at four minutes, and the cache key is the same one the endpoints read; on a large team the 30D outbound or breakdown window could exceed 100 KB and is then named "too large to keep" (F25), as any other window. The browser copy can paint figures up to the last visit's age for a moment under the refreshing pill.
INVARIANTS AT RISK: INV-187 / F5 (a failed note-count read is never 0) — held, pinned; INV-35 (unenrolled is distinct) — held; INV-85 (cache keys) — new keys, cnwin:v1:; g129 (never cache a failure) — held; g112 (ums… key, try/catch) — held; g22 (fixture writes behind a cache) — held by the override check. New: INV-501, INV-502, INV-503.
NET SCORE: 1 production fix (Stats waited tens of seconds on every team cache miss, daily) − 0 new failure modes = 1

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: Team Tools — `clasp push -f` from web-app/ (or `npm run push:prod`), then Deploy → Manage deployments → New version. The read-ahead's next hourly run warms the new windows.

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- FO-26-107 | web-app/40_metrics.js: cnNoteCoverage_ — coverage counts every note against inbound answered calls only, so outbound and follow-up notes push it over 100%; add connected outbound calls to the denominator (once the Outbound Calls tab exists), count only notes tied to an inbound call, or keep it and say so beside the figure | → decision

DOCUMENTATION UPDATES NEEDED:
- Done in this batch: INV-501..503 and S245 (.cycle/config.md), the p26-s2 decision (docs/design-decisions.md) and its CLAUDE.md index entry, the operator log round, the Metrics note in docs/modules.md, the running totals.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
