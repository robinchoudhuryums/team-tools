---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-97 (a coaching item could not be linked to a whole handbook section or chapter from a word search); FO-28-96 (a single resolve wrote Status before who, when and how); FO-28-17 (a read-ahead cut short every hour was never said); FO-28-19 (a partial run read "Failed"); FO-28-23 (no activity log, unsaid on Team Punches); FO-28-24 (activity flags on weekends and holidays); FO-28-28 (the coaching board kept a stale "could not load" warning); FO-28-40 (a card reading dropped with no word); FO-28-41 (a rep was not told transfers could not be read); FO-28-56 (a merged Config save needed a reload); FO-28-93 (a letterhead delete had no loader); FO-26-74 (a range too large to keep was said only in the log)
New capabilities (G/ST): None. FO-28-97's whole-chapter link is new, asked for by the operator with the fix
Files modified: web-app/82_coaching.js, 50_deptrequests.js, 40_metrics.js, train/script_coaching.html, train/script_empdocs.html, kb/script_kb.html, metrics/script_metrics.html, cn/script_callnotes.html, tc/script_manager.html, intake/script_intake.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, modules.md, operator-log.md, test-harness-log.md; CLAUDE.md
Estimate: L (~8 h)
Actual: L (~8 h)

CHANGES:
FO-28-97 | 82_coaching.js, train/script_coaching.html, kb/script_kb.html | A search offers each section whole, once, before its parts, title matches first; "10", "Chapter 10", "Appendix C" or words in its name offer the chapter; the server finds and titles both; a linked chapter opens as its list of sections in the drawer
FO-28-96 | 50_deptrequests.js | The app's and the email link's resolve, and the reply scan, write through the bulk's planner: the block holding Status, time and resolver goes last
FO-28-17 | 40_metrics.js | The fourth unfinished read-ahead in a row ends "partial" and says why; a finished run starts the count again
FO-28-41 | 40_metrics.js, metrics/script_metrics.html | A rep's Team Stats shows Transfers "could not be read" for a failed read only, never the error
FO-26-74 | 40_metrics.js, metrics/script_metrics.html | A range whose call data is too large to keep says it will be slow each time, on My Stats and Team Stats
FO-28-19 | cn/script_callnotes.html | A partial run's row reads "Ran in part"
FO-28-56 | cn/script_callnotes.html | A merged save redraws its own card with both changes, unless it was typed in since
FO-28-23, -24 | tc/script_manager.html | "No activity log for this day"; no activity flag on a weekend or company holiday
FO-28-28 | train/script_coaching.html | An employee list read by the drawer also redraws the board behind it
FO-28-93 | train/script_empdocs.html | "Deleting…" with a loader; the button returns on a refusal or failure
FO-28-40 | intake/script_intake.html | Changing the images says the reading was stopped; a plain redraw no longer stops it

TEST RESULTS: passed — both harnesses, on today's date and on both moved dates; lint, the manifest, handbook-copy, close-out and counts checks; the coaching screens drawn, five of them new, no errors. Deliberate breaks: twenty-one, each caught; one only after its test was tightened (the fixture was already in sorted order)
Measured over the built handbook: each of its 154 sections, searched by its own title, is offered whole for 154 (was 97) and first for 133 (was 37)
The moved-date run failed one older Team Punches test, which drew "today" and expected an activity flag on a weekend; the test now goes by its day
Scenario walk: S293 added, for DEV. The Coaching, Intake, Config and Team Punches scenarios need a deployed instance: NOT APPLICABLE here. The editor suite was not run
REGRESSION RISKS: a page open since before the deploy shows an error for a chapter link until it is reloaded. The first four unfinished read-aheads after the deploy will be listed as a problem where that already happens every hour
INVARIANTS AT RISK: None. INV-624 amended; INV-638 added
NET SCORE: 1 production fix − 0 new failure modes = 1. FO-28-97 fired (the operator reported it); the other eleven are defensive

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version

FOLLOW-ON ITEMS:
- FO-28-98 | web-app/40_metrics.js: getMyMetricsRange, web-app/metrics/script_metrics.html — on a date range, My Stats draws no Transfers row when the rep's transfer read failed, the same as when there is no transfer tab; Team Stats says so since FO-28-41 | → this cycle

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
