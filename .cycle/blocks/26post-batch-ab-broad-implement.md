---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: Batch A — FO-26-100 (a payor no-match draws the answer first, the tables' notes after it); FO-26-97 (each payor answer says when each table was imported, an old import said); FO-26-101 (the withheld-reply note no longer tells the resolver to contact an outside requester); FO-26-102 (closed, won't do — the operator keeps member IDs in intake drafts). Batch B — FO-26-48 diagnostic (a failed handbook or article image shows the server's reason on its chip and reports it to ClientErrors, naming the pop-out)
New capabilities (G/ST): None
Files modified: web-app/kb/script_kb.html, web-app/70_kb.js, web-app/00_config.js, web-app/51_spanish.js, web-app/shared/script_manual_render.html, handbook-app/shared/script_manual_render.html (synced copy), handbook-app/script_handbook.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, .cycle/config.md, .cycle/STATE.md, docs/design-decisions.md, docs/operator-log.md, docs/operator-state.md, docs/modules.md, CLAUDE.md
Estimate: A M (~4 h) · B S (~1.5 h)
Actual: A ~1.5 h · B ~0.75 h

CHANGES:
FO-26-100 | web-app/kb/script_kb.html | `insRenderResults_`'s no-match branch draws the guide (TRY / "not yet") first, then the coverage line, then each table's note; the gap guide says "named below"
FO-26-97 | web-app/70_kb.js, web-app/00_config.js, web-app/kb/script_kb.html, test/visual/mock.js | `kbImportDataTable` dates every payor import in `INS_PAYOR_NOTE` (`importedAt`; a tab-shaped file keeps the note, and skips the date when the stored map cannot be read); `insPayorNotesParse_` keeps it; `searchInsurancePayors` sends `importedAt` per table (falling back to the note's `at`, null when unreadable) and `staleDays` (`INS_PAYOR_STALE_DAYS` = 90); `insImportedHtml_` draws the date under each table, old on the warn tint; fixture carries the keys
FO-26-101 | web-app/51_spanish.js | `spanishResolveReplyNote_`'s outside case: "…outside the company, and the app never replies outside it." — no "tell the requester yourself"
FO-26-102 | — | closed, won't do (operator decision)
FO-26-48 | web-app/shared/script_manual_render.html, web-app/kb/script_kb.html, handbook-app/script_handbook.html | both image hydrators keep the server's reason (an `{error}` message or the transport failure's) and the failed chip shows "The server said: …"; `kbImgReportFail_` reports each failed batch through the new `MANUAL_HOST.reportImageError` (Team Tools → `errBeaconSend_(…, 'errorState')`; handbook → no-op), with the kind, count, "pop-out" and the reason

TEST RESULTS: pure harness 1939 passed; DOM harness 548 passed; lint:server clean; handbook-sync in step. Pins updated for the new shape (PT1a tab-shaped import now dates the import and leaves the note; PT1 table shape gains `importedAt`; the PT1 search sandbox gains `INS_PAYOR_STALE_DAYS`; the SP1/F12 DOM fixture's reply note). Bite-checked seven mutations (stale threshold, null date, legacy `at` fallback, pop-out naming, notes-first order, chip reason, transport reason) — all bite. Visual: reference-notfound-gap (light wide, dark mobile), reference-codes (light, dark), reference-img-states — 0 overflow, 0 runaway, 0 low-contrast, 0 errors. Regression scenarios: S241 and S242 new; the payor scenarios (PT1–PT4, Payor 1–3) PASS by their pins; the Spanish resolve scenario PASS (wording only); the other Reference scenarios NOT APPLICABLE (unchanged paths)
REGRESSION RISKS: a tab-shaped payor import now writes `INS_PAYOR_NOTE` (the date) where it wrote nothing — guarded so an unreadable map is never replaced; a reader of the map that compares it whole (none found) would see the new key
INVARIANTS AT RISK: INV-498's handbook copy (synced); the HB1.1 host-contract pin (passes — the new hook is declared, called through MANUAL_HOST and installed by both hosts); F12 (unchanged behaviour)
NET SCORE: 3 − 0 = 3 (FO-26-100, FO-26-97, FO-26-101 are user-visible fixes; FO-26-48 is a diagnostic, not yet a fix; FO-26-102 closed)

OPERATOR ACTIONS / DEPLOY:
- After the deploy, open the Call Notes pop-out's Reference drawer on a handbook section with images and report what the image chip says, or what Admin → System → Client errors lists (S242) | BLOCKS DEPLOY: N
- Re-import each payor table once if you want its date shown (tables uploaded from their source export already have one) | BLOCKS DEPLOY: N
Deploy: Team Tools `clasp push -f` + a New version (or `npm run push:prod`); the handbook app `npm run handbook:push` + a new version (the shared reader changed)

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
None — INV-497, INV-498, S241, S242, the p26-batch-ab decision, the operator log, the INS_PAYOR_NOTE operator note, modules and the CLAUDE.md index line were written with the change
---END BROAD SCAN IMPLEMENTATION SUMMARY---
