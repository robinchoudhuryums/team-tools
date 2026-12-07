---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-55 — the day popover asks before a typed time-off request is discarded; operator 2026-12-08 — the resolved replies stated their time in IST
New capabilities (G/ST): None
Files modified: web-app/tc/script_timeoff.html, web-app/10_core.js, web-app/50_deptrequests.js, web-app/51_spanish.js, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/gotchas.md, docs/design-decisions.md, docs/operator-log.md
Estimate: S (~2 h) — recorded in STATE before the first edit
Actual: ~1.5 h

CHANGES:
FO-26-55 | web-app/tc/script_timeoff.html | The day popover opens with `unsaved: { what: 'this time-off request', dirty: dayModalDirty_ }` (a static modal: no input listener, so the form is read — a type other than Full Day, a through date or notes); dayPopoverPinFromHover_ pins a HOVER popover on the first focus inside it (as a click on its day does); the overlay's and the cells' mouseleave close only a popover still in hover mode (Escape clears the pin flag, so "Keep editing" left a modal the mouse could close); closeDayPopover_ leaves a kept modal as it is; a submit closes with { saved: true }. INV-476's waiver for the popover removed.
IST stamp | web-app/10_core.js, 50_deptrequests.js, 51_spanish.js | mailStampNow_ formats in CONFIG.MANAGER_TIMEZONE (CONFIG.TIMEZONE only as its fallback) with the zone's own abbreviation; the Dept Request and Spanish resolved replies stamp through it. The Spanish reply was not reported but carried the same line.
Pins | test/client/run.js, test/client/dom/runDom.js | 26post R11 pin (driven; a derived ban on any zone-labelled formatDate in CONFIG.TIMEZONE alone, checked against the line it replaced); the FO-26-55 DOM drive (hover closes clean, focus pins, Escape/Cancel/backdrop ask, Keep editing survives a mouse-out, a type change is work, a submit is not asked); F-40, batch-D and the three reply sandboxes updated for the new shapes.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-476 amended (waiver gone), INV-481 written; g51 and g166 amended; the p26-r11 decision; an operator-log round; running totals.

TEST RESULTS: pure harness 1921 passed / 0 failed; DOM harness 537 passed / 0 failed; lint-server clean; handbook-sync --check matches; counts --write. Bite checks: 3 of 4 BITE — R11 (the stamp back in CONFIG.TIMEZONE), INV-476 (the popover's guard removed), FO-26-55 DOM (focus no longer pins). NO BITE, recorded as an EQUIVALENT mutant (g116, fourteenth): removing closeDayPopover_'s "kept open — leave it" return — after Keep editing the modal is already pinned, so the cleanup it skips (drop hover-mode, clear the tether position) changes nothing observable; it guards a path the focus-pin now closes.
REGRESSION RISKS: (1) a hover popover now turns into the centred modal the moment a field inside it takes focus — the same jump a click on the day makes; (2) the reply stamps read CST/CDT for every reader, including the India team, who resolve in their evening.
INVARIANTS AT RISK: None — INV-476 and INV-481 pinned; INV-221 (the popover still opens and closes through ensureOverlay / closeOverlay).
NET SCORE: 2 production fixes (a typed time-off request lost to a mouse-out or Escape; the replies' IST time, reported live) − 0 new failure modes = +2

OPERATOR ACTIONS / DEPLOY:
- None beyond the deploy | BLOCKS DEPLOY: N
Deploy: web-app — `clasp push -f` + New version

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
