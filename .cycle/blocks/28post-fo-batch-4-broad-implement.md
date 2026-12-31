---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-100 (a praise card showed only its recording, not its call note, screenshot or QA review); FO-28-2 ("medicare" could be read as a misspelling of "medicaid", and the reverse); FO-28-3 (an import never said how a payor column would be shown); FO-28-5 (an OOP Order entered by hand said nothing about the delivery area); FO-28-37 (a document whose image is named by its web address read "verified", and a template could be saved with one); FO-28-38 (the issue form's Preview fetched that image); FO-28-54 (measured, no change); FO-28-58 (box names ran out of small boxes; the "checkbox with no handles" is the PDF's own); FO-26-14 ("District of Columbia" after "except" made the whole cell unreadable); FO-26-71 (the PDF viewer asked the uncompared source first; two libraries had one source); FO-26-79 (a broken stored picture stopped the page while a copy was made; markers inside a fenced block were read as markers)
New capabilities (G/ST): None
Files modified: web-app/00_config.js, 20_timeclock.js, 30_callnotes.js, 70_kb.js, 81_empdocs.js, cn/script_callnotes.html, intake/script_intake.html, train/script_coaching.html, train/script_empdocs.html; handbook-app/script_handbook.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md, .cycle/STATE.md; docs/design-decisions.md, gotchas.md, handbook-app.md, modules.md, operator-log.md, operator-state.md, test-harness-log.md; CLAUDE.md
Estimate: L (~8 h)
Actual: not measured — the work ran across two context windows

CHANGES:
FO-28-100 | train/script_coaching.html | Praise cards draw the coaching card's link chips; the QA one for managers only
FO-28-2 | 70_kb.js, 00_config.js | Neither program name is ever a typo; a reading with the typed word's consonants wins
FO-28-3 | 70_kb.js, cn/script_callnotes.html | One function decides a column's role for the cards and the import preview, which lists both kinds and warns of an item column whose header is no code
FO-28-5 | 30_callnotes.js, cn/script_callnotes.html | A by-hand order says the delivery area was not checked, in both parts of the email and in the form
FO-28-37 | 81_empdocs.js, 20_timeclock.js, train/script_empdocs.html | Such a document is "not verified", with its own reason, never tampering; a template with one is refused when saved
FO-28-38 | train/script_empdocs.html | Preview draws "[Image not shown]" and says the document cannot be issued with it
FO-28-54 | none | 37 ms to fingerprint 5,000 rows of 60 columns; the sheet read itself was not timed. Closed
FO-28-58 | train/script_empdocs.html | A small box's name takes the box's width and is never taller than it
FO-26-14 | 70_kb.js | The "except" clause reads the District's full name as DC
FO-26-71 | train/script_empdocs.html, intake/script_intake.html, handbook-app/script_handbook.html | jsDelivr, unpkg, then cdnjs for the PDF viewer; pdf-lib and the card reader gain unpkg; pdf-lib gains a time limit
FO-26-79 | train/script_empdocs.html | A stored PNG is redrawn by the browser before pdf-lib reads it; an unreadable logo is left out, an unreadable signature stops the copy by name; a fenced block is text

TEST RESULTS: passed — both harnesses, on today's date and on both moved dates; lint, the manifest, handbook-copy, close-out and counts checks. Deliberate breaks: twenty-three, each caught
Drawn: the praise card, the Preview, the import preview and the box editor, six scenarios new, no errors. Measured in Chromium: every box name inside its box at 390 and 1440 px (it was 44 px wide in boxes of 10 to 29); a truncated PNG redrawn and embedded, where pdf-lib alone never returned
Hashed: the npm packages' files match the pinned checksums. The CDNs cannot be reached from the container, so no source was fetched from here
Scenario walk: S295 added, for DEV. The other Employee Docs, Intake, Call Notes and Coaching scenarios need a deployed instance: NOT APPLICABLE here. The editor suite was not run
REGRESSION RISKS: an older document whose text names an image by its address changes from "verified" to "not verified", with the reason; its certificate says so too. A network that allows only cdnjs still shows PDFs, last in line
INVARIANTS AT RISK: None. INV-402 and INV-404 amended; INV-641 and INV-642 added
NET SCORE: 1 production fix − 0 new failure modes = 1. FO-28-100 is reachable every time praise is logged from a note or with a screenshot; the others are defensive

OPERATOR ACTIONS / DEPLOY:
- If the network allows only listed sites, add unpkg.com | BLOCKS DEPLOY: N
Deploy: `npm run push:prod` and `npm run handbook:push`, then a New version of each in the Apps Script editor

FOLLOW-ON ITEMS:
- None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
