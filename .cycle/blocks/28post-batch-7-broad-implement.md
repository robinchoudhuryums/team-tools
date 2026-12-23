---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 7 (the operator's plan of 2026-12-22) — OOP item pictures larger in the order window and inside the department email
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/00_config.js, 30_callnotes.js, 70_kb.js, cn/script_callnotes.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md; CLAUDE.md (the generated counts)
Estimate: M (~4 h)
Actual: M (~2 h)

CHANGES:
28post-7 | cn/script_callnotes.html | In the OOP Order window a search result's picture is 72 px (was 40) and a chosen item's 148 px (was 72). The external composer's price picker and the Reference drawer keep the small size
28post-7 | 70_kb.js | The order's check finds each item's picture itself, by name and code, and stores its key on the item; a key sent by the page is ignored, and a picture index that cannot be read never stops the order
28post-7 | 30_callnotes.js, 70_kb.js, 00_config.js | The email shows each item's picture (220 px) under its name, carried inside the email. The pictures are read before the lock, 8 MB at most in all; one that cannot be read, or is past that, is taken out of the body and named in a message after the send. Both copies of a split send carry them. The plain-text copy is unchanged, and an order with no pictures is the same email as before
28post-7 | cn/script_callnotes.html | The preview draws the pictures at the size they are sent, with a loading state, and says so in words when one cannot be loaded
found on the way | test/client/run.js | The coaching-recap pin (Cycle 28 F56) failed whenever the run it drives took a millisecond longer than the test's own clock: it asked for exactly 14 days and read 15. The pin's date moved half a second inside the 14th day; the app's own code is unchanged

TEST RESULTS: passed — Node, DOM, server lint, cycle close-out, handbook-copy and generated-count checks clean; the visual CI gate passes; two new scenarios (the preview with one picture shown and one no longer stored, desktop light and phone dark) and the existing OOP order ones measured clean and looked at. 24 deliberate breaks: all caught, after one showed the split copies were not pinned with a picture missing, and was pinned
Scenario walk (Test Command is manual; no deployed instance is reachable from here): S280 overlaps the changed files; what a harness can drive is driven, the rest NOT APPLICABLE without a deployment. S281 is new and not walked: whether Gmail and Outlook show the picture in the body is only provable on a deployed project. The editor suite was not run
REGRESSION RISKS: (1) An order email is larger and its send reads the OopImages tab first (cached six hours for a picture under about 70 KB). (2) The picture's key is part of what the preview's hash covers: a picture replaced, or the picture index unreadable, between Preview and Send asks for a new preview — it does not send something other than what was shown. (3) An order note stored since this version carries a picture key; an older page ignores it.
INVARIANTS AT RISK: None broken. INV-41 (the hash still covers the previewed body; only rows whose picture is not travelling are taken out after it), INV-515, INV-517 (no stored address leaves the server), INV-621. INV-623 is new
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- Walk S281 after the deploy | BLOCKS DEPLOY: N
- An item shows a picture only once the pictures have been read (Admin → System → Reference lookups → Read item pictures from the sheet); nothing new to set | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's copies did not change.

FOLLOW-ON ITEMS:
- None

DOCUMENTATION UPDATES NEEDED:
- docs/design-decisions.md (a 28post Batch 7 entry; the 26post O2 entry's sizes), docs/modules.md (Call Notes: the OOP Order), docs/operator-log.md, docs/operator-state.md (OOP item pictures: where they show), docs/test-harness-log.md, CLAUDE.md (the decisions index)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
