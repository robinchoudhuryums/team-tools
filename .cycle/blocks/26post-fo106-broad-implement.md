---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-106 — a LocationAcceptance WAREHOUSE row's "No …" Accepts note was never read, so the Hawaii warehouse ("No Scooter in HI or K0827") counted for scooters and K0827 in an any-warehouse radius (operator 2026-12-08: "no scooters or K0827 from Hawaii; skip it for those")
New capabilities (G/ST): None
Files modified: web-app/70_kb.js, test/client/run.js, test/client/server-split-manifest.json, .cycle/config.md, .cycle/STATE.md, docs/design-decisions.md, docs/operator-log.md, docs/operator-state.md, docs/modules.md, CLAUDE.md
Estimate: M (~3 h)
Actual: ~1 h

CHANGES:
FO-26-106 | web-app/70_kb.js | `getLocationAcceptance_` keeps a warehouse row's refusal note in `warehouseExcludes` (and names an unreadable one in `unreadable`); `locWarehouseExcludes_` reads it by token — scooters by word, HCPCS codes as written, states passed over, other words kept as `unread`, a bare "No" = scooters; `locItemWarehouseSkips_` matches an item by name or POV code (K0800–K0812) and by code base; `checkOopEligibility` gives each item its own location; `oopEligibilityCheck_`'s radius branch measures from the warehouses left, names the note, answers no with a reason when none is left, and makes a yes that only an unreadable-note warehouse gives "cannot tell"
FO-26-106 | test/client/run.js | the pure pin "FO-26-106" (parser over the real values, the loader, the per-item skip, the verdict both ways, the endpoint wiring); the c23 eligibility sandbox loads the new helpers

TEST RESULTS: pure harness green (1938); DOM harness green; lint:server clean. Bite-checked seven mutations (states not passed over, unread dropped, POV code match, skip ignored, doubt ignored, location not per item, note not kept) — all bite. Regression scenarios: S238 (the city Accepts cell) PASS by the pins, unchanged path; S240 new; the other Reference eligibility scenarios NOT APPLICABLE (no warehouse note in their fixtures — behaviour unchanged when `warehouseExcludes` is empty)
REGRESSION RISKS: a warehouse row whose Accepts cell carries a refusal word for another reason now excludes scooters there (a bare refusal is read as the column's subject); the real sheet has one such row, the Hawaii one
INVARIANTS AT RISK: INV-494 (the city Accepts reading — shares `LOC_ACCEPTS_NO_`, unchanged); INV-209 (the engine reads Area Eligibility — the radius rule itself is unchanged, only which warehouses count)
NET SCORE: 1 − 0 = 1

OPERATOR ACTIONS / DEPLOY:
- None — the sheet is read as it is | BLOCKS DEPLOY: N
Deploy: Team Tools `clasp push -f` + a New version (or `npm run push:prod`)

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
None — INV-496, S240, the p26-fo-106 decision, the operator log, the LocationAcceptance operator note, modules and the CLAUDE.md index line were written with the change
---END BROAD SCAN IMPLEMENTATION SUMMARY---
