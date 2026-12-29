---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-90 — the onboarding tour missed what shipped since 2026-11-11 (version 3)
New capabilities (G/ST): None
Files modified: web-app/script_tour.html; test/client/run.js, test/visual/tour-check.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, operator-log.md, test-harness-log.md; CLAUDE.md (generated totals)
Estimate: M (~3 h)
Actual: M (~2.5 h)

CHANGES:
FO-28-90 | script_tour.html | TOUR_VERSION 3. New stops: Starting a new day; what your team needs (managers); Team badges; Out-of-pocket orders; praise and the review badge (managers). Re-worded and shown again: Settings and your emails; Flags, Urgent and Escalate; Team Notes and escalations; QA. Re-worded only: Dept Requests, Manage, Admin
FO-28-90 | script_tour.html | A stop may name a second tab (`also`): the Dashboard and Coaching are everybody's pages with a manager's part
FO-28-90 | script_tour.html | Found while looking at the pictures, and needed for the new stops to work: a target was measured mid-scroll, so on a phone the Flags stop lit Tags, and "Your badges" was pushed off screen by the figures above it. The box is now measured once still, scrolled to again if the page grew, and followed while the stop is up
FO-28-90 | tour-check.mjs | Fails when the light is off its target or the target is off screen; walks the what's-new runs to the end (from versions 1 and 2, three roles or sizes); three walks at a time

TEST RESULTS: passed — both harnesses, lint, the manifest, handbook-copy and close-out checks, the CI screenshot gate and the tour walk. Deliberate breaks: seven in the pins, all caught; the tour walk itself failed twice on earlier, incomplete versions of the engine change
Scenario walk: S175 and S287 are driven by the tour walk in Chromium over fixtures: PASS. S201 and S203 (a slow view) NOT APPLICABLE here: no throttled deployment; the wait rule did not change. The editor suite was not run (no server change)
REGRESSION RISKS: a stop waits about 60 ms longer before its card shows; a person who scrolls the page during a stop until its target is out of view is brought back to it
INVARIANTS AT RISK: None. INV-416 amended; INV-632 and S287 added
NET SCORE: 1 production fix (the light in the wrong place on a phone, live since the tour's version 2) − 0 new failure modes = 1

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. Everyone sees a short What's new tour once after it. The handbook app's copies did not change

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
