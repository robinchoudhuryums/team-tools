---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 26post R16 (operator-approved plan 2026-12-08) — Manage Time: the three Needs-you queues as counted tabs over one area; Live Status as a list by default; Team Punches on the selected day's week with Show month; the punch and time-off charts folded under Trends
New capabilities (G/ST): None — an operator-requested redesign of an existing view, scored below as a fix
Files modified: web-app/tc/script_manager.html, web-app/script_tour.html, test/client/run.js, test/client/dom/runDom.js, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md
Estimate: M (~5 h) — recorded in STATE before the first edit
Actual: ~2.5 h

CHANGES:
R16 | web-app/tc/script_manager.html | Needs you today: a tablist (mgrNeedsTabHtml_) over three tab panels — the time-off card, #mgr-adjust-queue, the missed card — each count in view; mgrNeedsDefault_ opens the first with something and counts the unknown adjustments read as possibly something; loadPendingAdjustments_ sets the count on every outcome ("!" on an error or failure); mgrNeedsCount_ re-chooses only while MGR_STATE.needsTab is unset; counts drawn with the page carry their tone. Live Status: a List/Cards button (mgrLiveMode_), list by default — .emp-grid.is-list lays each card out as one line (sparkline in the cards only) and outranks the pop-out's two-column grid. Team Punches: TEAMCAL.view 'week' by default — tcalRender_ draws the Sunday–Saturday week of the selected day (tcalWeekDates_), "Week of …" with week arrows (tcalWeekNav_, no future week), and Show month / Show week (tcalSetView_). Trends: renderAnalyticsSection moves into a folded group (mgrTrendsGroupHtml_) with mgrTrendsSummary_'s line. MGR_STATE gains trends / needsTab / liveCards (session only). The .mgr-needs-pair two-column CSS is gone.
R16 | web-app/script_tour.html | The Manage step's selector is .mgr-needs (it was the removed .mgr-needs-pair); tour-check passes.
R16 | test/client/run.js | New pin "26post R16" — the default tab driven (an unknown count never passed over, a failed read is something), the week across a year edge, the Trends line, the four count sets in the loader, the list's specificity over the pop-out grid, the tour selector; PR3-3, OPS-2, OPS-3 re-pointed (the order now includes the tabs and Trends; the empty adjustments card also sets its count; the two-column pair became tab panels).
R16 | test/client/dom/runDom.js | New drive "26post R16 DOM" — counts 0 / … / 1, the open tab moving when the adjustments read lands, the red missed count, a manager's choice holding, the Live Status list and Cards, Trends folded with its line, the week's seven cells with today selected and the next week disabled, Show month.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-485; S228; the p26-r16 decision and its index link; modules.md and an operator-log round; running totals.

TEST RESULTS: pure harness 1925 passed / 0 failed; DOM harness 540 passed / 0 failed; tour-check PASS; visual matrix manage-* (9 scenarios): 0 overflow, 0 runaway, no narrowText, no page error; Manage Time 2,610px → 1,781px at 1440×900. The low-contrast pairs listed there (.cal-dn, .pb-approve, .cal-hrs, .crumb-sep, a --muted-3 span) are pre-existing. Bite checks: 4 of 4 bite — the unknown count passed over, a Monday-start week, a manager's choice overridden, the week view removed. The drive also FOUND a defect before commit: counts drawn with the page carried no tone (only counts set later did) — fixed in mgrNeedsTabHtml_.
Regression scenarios walked (Test Command manual): the Manage Time scenarios (pending time off, punch adjustments, missed clock-outs, Live Status, Team Punches, Periodic) — NOT APPLICABLE here (deployed-instance walks); their client halves pass in the DOM harness (42 Manage Time drives unchanged). S228 added.
REGRESSION RISKS: (1) The time-off and adjustment queues no longer sit side by side — a manager presses a tab; every count is in view. (2) A month-wide glance at Team Punches is one press (Show month). (3) The pop-out's Live Status is now a list too — the cards' 2-column pop-out grid applies only in Cards.
INVARIANTS AT RISK: None — INV-485 written; INV-187 (the adjustments queue still renders the error state, and its tab says "!"); INV-173/174 (tabs are buttons with aria-selected / aria-controls).
NET SCORE: 1 production fix (the operator's report: Manage Time too long — fired on every visit) − 0 new failure modes = +1

OPERATOR ACTIONS / DEPLOY:
None
Deploy: web-app — `clasp push -f` + New version (Team Tools)

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
