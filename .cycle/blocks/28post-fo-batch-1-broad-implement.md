---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-6 (an export that could not be built ended the check ok); FO-28-9 (a stored reason that became a date); FO-28-12 (a period kept as owed though its Sheet was sent); FO-28-18 (the urgent digest and the brief lost the day before a failed run); FO-28-68 (a wrong comment on the pay-week calendar); FO-28-91 (a re-sent request closed by its first send's date); FO-28-92 (the same hole in the past-SLA mail). FO-26-88 closed: not a defect
New capabilities (G/ST): None
Files modified: web-app/00_config.js, 10_core.js, 20_timeclock.js, 30_callnotes.js, 50_deptrequests.js; test/client/run.js, server-split-manifest.json; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, gotchas.md, modules.md, operator-log.md, operator-state.md, test-harness-log.md; CLAUDE.md
Estimate: M (~4 h)
Actual: M (~3 h)

CHANGES:
FO-28-6 | 20_timeclock.js | Only an answer marked `nothingToExport` (no employees, no punches) is "nothing to send"; any other refusal from the builder is emailed as FAILED, audited, and kept as owed
FO-28-12 | 20_timeclock.js | A failure whose finished Sheet the managers were sent fails that run but is not owed; the audit row names the Sheet the message points to
FO-28-9 | 20_timeclock.js | `storedText_`: a reason cell that holds a date reads as that date or time, in the five places that read one
FO-28-68 | 20_timeclock.js | The comment only: an unreadable company calendar is the federal list, not "no holidays"
FO-28-18, FO-28-92 | 00_config.js, 10_core.js, 30_callnotes.js, 50_deptrequests.js | `digestWindow_` / `stampDigestTold_`: the urgent digest, the brief and the past-SLA mail start at the last delivered one, at most 14 days back; the managers apart from the brief have their own record
FO-28-91 | 50_deptrequests.js, 30_callnotes.js | Every re-send writes a `DeptRequestUrgent` row; the closing rule counts from its time too, in the nightly job, the managers' clean-up, the page's warning and the mail
FO-26-88 | test only | Day Edit is the only manager view behind the endpoint and opens at most 30 days back; the archive holds nothing under 120. A pin fails if that changes

TEST RESULTS: passed — both harnesses, lint, the manifest, handbook-copy, close-out and counts checks. Deliberate breaks: twenty-three; twenty-two caught at once, the last after a case was added
Scenario walk: S291 added, for DEV. The scenarios for the brief, the digests, the export and Dept Requests need a deployed instance: NOT APPLICABLE here. The editor suite was not run
REGRESSION RISKS: the first past-SLA mail after a failed one is longer than usual; a manual run of a digest counts as a telling
INVARIANTS AT RISK: None. INV-547 and INV-633 amended; INV-636 added
NET SCORE: 1 production fix (FO-28-91: the closing job is new and would have closed re-sent requests this month) − 0 new failure modes = 1; the other fixes are defensive (each needs a failed send, an unreadable archive or an old converted cell)

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. A request re-sent BEFORE this version still closes by its first send; the first night closes every unanswered request older than 30 days unless the number is set to 0 in Admin → Config

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
