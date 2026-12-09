---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 26post R13 (operator-approved plan 2026-12-08) — Dept Requests as ONE list of compact rows chosen by a view chip (Needs attention · All open · Incoming · Mine · Resolved), each request listed once; the summary cards and per-department table folded under one summary line
New capabilities (G/ST): None — an operator-requested redesign of an existing view, scored below as a fix
Files modified: web-app/metrics/script_deptrequests.html, test/client/run.js, test/client/dom/runDom.js, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md
Estimate: M (~6 h) — recorded in STATE before the first edit
Actual: ~3 h

CHANGES:
R13 | web-app/metrics/script_deptrequests.html | The four card grids (Oldest open, Incoming, Recently resolved, My requests) are one list read through drViewItems_ (each requestId once) under a view chip whose count is its list; drNeedsAttention_ = overdue or at risk (a held reply already leads the page under Replies to check and is not repeated); drDefaultView_ lands a manager on Needs attention, a rep on All open. Rows are the shared .sp-task card laid out as a line by .dr-reqs (department · subject over sender/time · status · actions; stacks below 1100px), so the optimistic resolve, fold, expand/reply panels and in-place repaint carry over. The KPI cards and per-department table fold under #dr-sum-line, read through one counter drKpiCounts_ with the strip; an overdue count is toned on the folded line; drRepaintKpi_ repaints the line. Card body parts run on one line with separators. Page links take --accent-ink (they measured 4.4:1).
R13 | test/client/run.js | New pin "26post R13: Dept Requests is ONE list read by view" (drives drViewItems_, drNeedsAttention_, drViews_, drDefaultView_, drKpiCounts_; the row CSS; the line repaint); six older pins re-pointed from the four lists to the one list (F18 cap notes now per view via DR_VIEW_CAP; the display cap under the view's key; the fold wiring; drSetView_ for drSetFilter_; the repaint anchors #dr-list / #dr-sum-line; the median filter read in drKpiCounts_).
R13 | test/client/dom/runDom.js | "26post R13 DOM (was 22post A-7)" drives the summary line and its fold, the five chips and counts, the default view, one copy of a request in three lists, Mine / Resolved order and the sort; 22post D and R3 DOM drives move to the views.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-482; S153 re-pointed to the Mine view; S225 new; the p26-r13 decision and its index link; modules.md and an operator-log round; running totals.

TEST RESULTS: pure harness 1922 passed / 0 failed; DOM harness 537 passed / 0 failed; visual matrix deptreq-* (15 scenarios): 0 overflow, no narrowText, the page's own contrast pairs clear (the remaining 4.4:1 .sp-more pairs elsewhere are the app-wide --accent link, pre-existing); lint-server not affected (client only). Bite checks: 5 of 6 bite — attention counting held replies, the rep's default, the summary-line repaint (the first version of that pin asserted the lookup only and did NOT bite; strengthened to assert the write, then bit), dedupe dropped; folding the Resolved view is an EQUIVALENT mutant (a resolved request has no fold key — drFoldKey_), recorded not fixed (g116).
Regression scenarios walked (Test Command manual): S122, S153, S165, S204, S218 — NOT APPLICABLE here (deployed-instance walks); their client halves are driven by the DOM harness and pass; S153's steps re-pointed from "My requests" to the Mine view. S225 added for the operator.
REGRESSION RISKS: (1) A reader used to "My requests" lands elsewhere — a manager on Needs attention, a rep on All open; Mine is one chip away and its count shows. (2) The Needs-attention list empties when nothing is late: it says how many are open and on time, with "Show all open". (3) drRepaintMgr_ now rebuilds the one list after a manager's reconcile (it rebuilt the team list before) — no input lives in a row, and expand/reply/fold state is in DR_STATE, so nothing typed or opened is lost (g141).
INVARIANTS AT RISK: None — INV-482 written; g84's in-place resolve unchanged (drCardNodes_ still finds rows by data-req, excluding .dr-look); g133 (view keys ride data-dr-view).
NET SCORE: 1 production fix (the operator's report: the same request listed up to three times and the page too long to work — fired daily) − 0 new failure modes = +1

OPERATOR ACTIONS / DEPLOY:
None
Deploy: web-app — `clasp push -f` + New version (Team Tools)

FOLLOW-ON ITEMS:
- FO-26-57 | web-app/styles.html: `.sp-more` (the shared text-link button on Spanish Inbox, Coaching and other cards) is --accent, 4.4:1 on white — the contrast sweep lists it on every screen that has one; this batch fixed it on Dept Requests only (#dr-body) | → next audit

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
