---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch B (operator 2026-12-29) — deletes that say so; "Go to a section" by words; the Intake progress circle's list of what is blank; the insurance-card image box by the insurance fields; smaller card images in the intake email
New capabilities (G/ST): all five are the operator's own requests, not scan items
Files modified: web-app/kb/script_kb.html, intake/script_intake.html, train/script_empdocs.html, 60_intake.js; test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/shoot.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, modules.md, operator-log.md, test-harness-log.md; CLAUDE.md
Estimate: M (~5 h)
Actual: M (~3 h)

CHANGES:
Deletes | script_kb.html, script_empdocs.html | An article, a comment and a document template lock their button and say Deleting… / Removing… until the server answers; a refusal gives the button back. An article's state is kept by id, so opening it again still says so. A reader who opened another article meanwhile is no longer sent to the Reference home
Go to a section | script_kb.html | Words search the handbook (published sections only) after a short pause, up to six sections under the box, Enter opens the first; a number still goes straight there, and one that names nothing is said, not searched
Progress circle | script_intake.html | A button on PPD, PMD and PAP: the questions it counts that are still blank, by section, strongly recommended ones marked; a press goes to the field. PPD also lists the patient line (Preview needs it) and Q40's missing hours. English and Spanish
Image box | script_intake.html | Its own panel straight after Insurance (it was the last thing on the page). The form's thumbnails are unchanged
Email images | 60_intake.js, script_intake.html | 260px, two to a row, in a table of fixed halves (340px, one under another, before); the preview draws the same grid from the server's numbers

TEST RESULTS: passed — Node and DOM harnesses, lint, the manifest, handbook-copy and close-out checks, the CI screenshot gate (44) and seven new scenarios. Sixteen deliberate breaks: fourteen caught at first, two after their pins were tightened
Scenario walk: S289 is new and needs the deployed app, the email on a real phone above all. The editor suite was not run (no endpoint changed)
REGRESSION RISKS: a card picture is smaller in the email; a recipient opens it for fine print. The list lies over the right side of the form while it is open
INVARIANTS AT RISK: None. INV-634 and S289 added
NET SCORE: 3 production fixes (a delete with no sign it was running, a finished delete taking the reader off another article, words answered with "no section by that number") − 0 new failure modes = 3

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Apps Script editor → Deploy → Manage deployments → Edit → New version. The handbook app's copies did not change

FOLLOW-ON ITEMS:
- FO-28-93 | web-app/train/script_empdocs.html: deleting a letterhead locks its button but does not say "Deleting…", unlike the other deletes since Batch B | → next audit

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
