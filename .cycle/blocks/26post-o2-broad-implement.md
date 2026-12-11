---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 26post O2 (operator 2026-12-09) — pictures for the OOP Order tool's items, read from the OopPricing sheet's image cells
New capabilities (G/ST): 26post O2 — an admin press reads each item's picture (an in-cell image, an =IMAGE("https…") formula or a bare https address) on the server, keeps the bytes in the KB store by content, and the OOP Order picker shows them
Files modified: web-app/00_config.js, web-app/70_kb.js, web-app/cn/script_callnotes.html, web-app/Tests.js, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, test/visual/shoot.mjs, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md, docs/operator-state.md
Estimate: M (~5 h)
Actual: ~3 h

CHANGES:
O2 | web-app/00_config.js | OOP_IMAGES_TAB / OOP_IMAGES_HEADERS (the KbImages row shape), OOP_IMAGE_KEY_RE, OOP_IMAGE_INDEX_TAB + headers (Item, Code, Key, Status, Detail, SourceSig, ReadAt), OOP_IMAGES_BATCH 8, OOP_IMAGE_SYNC_MAX 250, OOP_IMAGE_THUMB_PX 600; KB_IMAGE_REF_SKIP_TABS gains both tabs, so FO-26-98's unused-image removal never reads them
O2 | web-app/70_kb.js | oopImageSource_ (what a cell holds), oopImageGoogleHost_, oopImageTries_ (a Google cell image asked for =s600 first), oopImageFetch_ (the script's token ONLY on a 401/403 from a Google host; no address in any message), oopImagePlan_ (kept / fetch / none / later, a changed source remembers its previous picture), syncOopItemImages (admin first, every fetch BEFORE the lock, bytes appended by content, the index rewritten in place by sheetReplaceBody_, audit row OopItemImagesSync), getOopItemImages (through kbImageTabServe_), searchOopPricing carries imageKey (a failed index read never fails a search), getOopPricingDiagnostics carries the index summary
O2 | web-app/cn/script_callnotes.html | the admin section under Reference lookups (counts, the press, every failed picture named with its reason); CN_OOP_IMG, cnOopThumbHtml_, cnOopLoadImages_ (by key, batches of 8, once per session); a thumb on each search result and a large one on the chosen item; CSS .cn-oopo-thumb
O2 | web-app/Tests.js | the gate entry and the admin map for syncOopItemImages
O2 | test/visual/mock.js, shoot.mjs | fixtures for syncOopItemImages / getOopItemImages (a generated PNG; a key ending 000000 is "missing"), the diagnostics summary, an imageKey on the Drive Scout match; scenario admin-oop-images-light-wide

TEST RESULTS: pure 1974/1974, DOM 558/558 (the Test Command is `manual`). counts --check, cycle-closeout --check, handbook-sync --check and lint:server clean. Visual: admin-oop-images-light-wide and the three cn-oop scenarios — 0 overflow, no page errors, only the known crumb-sep contrast pair. Bites: the token sent to any host, an address in an answered failure (NO BITE first — the pin checked only the code; tightened, then BITES), the plan never keeping, the fetch moved inside the lock, the failed-picture slot drawn as an image (pure and DOM), the skip-tabs entry — every one BITES. Regression scenarios: S251 (the OOP Order send) PASS by drive — a sheet order without a picture is unchanged; S252 PASS; the Reference lookups scenarios NOT APPLICABLE beyond the added section (the diagnostics payload only gained a field).
REGRESSION RISKS: searchOopPricing reads one more tab per search (the index, small; a failed read is skipped). The press holds the project lock only for the two writes. A picture fetched from a host that needs a sign-in other than Google's is "could not be fetched", by design.
INVARIANTS AT RISK: INV-136 (the admin endpoint list — updated to name syncOopItemImages); INV-209 / INV-208 (OopPricing read by header — the image column is found by its role, the price and area reads untouched). None broken.
NET SCORE: 0 − 0 = 0 (a new capability, not a production fix)

OPERATOR ACTIONS / DEPLOY:
- Give OopPricing a column headed "Image" (or Picture / Photo) holding each item's picture — an in-cell image, an =IMAGE("https…") formula or an https address — then press Admin → System → Reference lookups → Read item pictures (again after pictures change) | BLOCKS DEPLOY: N
- The first press asks for no new scope (UrlFetchApp and the script token are already in the manifest); a picture behind another site's sign-in is reported, never fetched | BLOCKS DEPLOY: N
Deploy: Team Tools — `npm run push:prod` (or `clasp push -f` in web-app/), then Deploy → Manage deployments → Edit → New version

FOLLOW-ON ITEMS:
- FO-26-112 | web-app/cn/script_callnotes.html, web-app/kb/script_kb.html: the pictures show in the OOP Order picker only — the external composer's price picker and the Reference drawer's price panel could draw the same thumbnail from imageKey | → decision (operator: show them there too?)
- FO-26-113 | web-app/70_kb.js: pictures are read by an admin's press — a nightly read through runAutomationJob_ would pick up a changed picture without one | → decision (operator: keep the press, or read nightly?)

DOCUMENTATION UPDATES NEEDED:
- None — design-decisions (p26-o2), operator-state (operator-oop-item-pictures-o2) with its CLAUDE.md inventory link and storage-map mention, operator-log, modules, INV-517 / INV-518 and S252 written in this batch
---END BROAD SCAN IMPLEMENTATION SUMMARY---
