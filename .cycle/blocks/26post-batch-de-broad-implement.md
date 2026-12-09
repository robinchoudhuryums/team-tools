---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: Batch D — FO-26-98 (unused KbImages rows: a Storage Health line and an admin removal); Batch E — FO-26-95 (the handbook reminder run: a run cut off by the platform no longer blocks the next, and a failed, partial or cut-off run emails the handbook admins, both said on Team progress)
New capabilities (G/ST): FO-26-98 and FO-26-95 come from the scan's G-list (roadmap items) — new capability, not production fixes
Files modified: web-app/70_kb.js, web-app/00_config.js, web-app/10_core.js, web-app/cn/script_callnotes.html, web-app/Tests.js, handbook-app/Reminders.js, handbook-app/Training.js, handbook-app/script_handbook.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, .cycle/config.md, .cycle/STATE.md, docs/design-decisions.md, docs/operator-log.md, docs/operator-state.md, docs/modules.md, CLAUDE.md
Estimate: D M (~4–5 h) · E M (~4–5 h)
Actual: D ~1.5 h · E ~1 h

CHANGES:
FO-26-98 | web-app/70_kb.js, web-app/00_config.js | `kbImageOrphans_` (pure: unused = named by no text and newest row older than `KB_IMAGE_ORPHAN_GRACE_DAYS` (30); undated rows and non-image keys never removed), `kbImageKeysIn_`, `kbImageReferences_` (a regular-expression TextFinder over every tab of the KB and HR spreadsheets but `KB_IMAGE_REF_SKIP_TABS`; an unsearchable spreadsheet is an error; an unset HR store names nothing), `kbImageRows_` (key, row, stored time — no Data read; a changed header refuses), `kbImageUsage_` (the report), `kbRemoveUnusedImages(keys, generation)` (admin-gated; refuses a stale generation before and under the lock; searches again before the lock; removes only listed, still-unused keys in contiguous runs with the spare-row guard; audited `KbImagesRemoveUnused`)
FO-26-98 | web-app/10_core.js | `getStorageHealth` carries `kbImages` (opt-out `scanImages`); deploy readiness passes `scanImages: false`
FO-26-98 | web-app/cn/script_callnotes.html, test/visual/mock.js | Storage inventory's article-images line (stored · in use · recent kept · undated kept) with "Remove N unused images" for exactly the listed keys at the read generation, a confirm, a toast and a reload; an error offers nothing; an ok finding with the count (never a problem); fixtures carry `kbImages` and `kbRemoveUnusedImages`
FO-26-98 | web-app/Tests.js, .cycle/config.md | the admin gate case + the admin-tier map; INV-136 names the endpoint
FO-26-95 | handbook-app/Reminders.js | `HB_REMINDERS_RUN_MAX_MS` (7 min); `hbRunCutOff_`; the claim is released when the last record is a cut-off run, and the run records `previousCutOff`; `hbRemindersNeedAlert_`, `hbRemindersAlertText_` (no addresses), `hbRemindersAlert_` (email `hbAdmins_()`, record `alert`); every ending that needs a look goes through one `finish`
FO-26-95 | handbook-app/Training.js, handbook-app/script_handbook.html, test/visual/mock.js | Team progress ships `reminderRunMaxMs`; `hbReminderRunText_` judges `running` only against it (cut off → "the next run takes over, and emails the handbook admins"), and says the previous cut-off and whether the admins were emailed

TEST RESULTS: pure harness 1941 passed; DOM harness 548 passed; lint:server clean; handbook-sync in step; counts regenerated. Existing pins updated for the new behaviour: F54 (an active run's fixture now started a minute ago — a record at `at: 1` is now correctly a cut-off; the partial run's admin alert counted apart from the readers; the claim-failure run now emails the admins), F47 (a failed run emails the admins, no reader), F54 DOM (the server's run length in the fixture; the cut-off wording), PR2-3 (the new renderer in its sandbox), DRV-3 (the readiness call's new flag). Bite-checked ten mutations (no grace, undated removed, image tabs read, HR skipped, no generation check, unlisted removed — after a fixture fix, cut-off never detected, partial silent, cut-off claim kept) — all bite; the "unlisted removed" mutation first did NOT bite (the fixture had no unlisted unused image) and the fixture was fixed. Visual: admin-system (light/dark wide, light mobile, all-clear) and handbook-training (light wide, dark mobile) — 0 overflow, 0 runaway, 0 errors; the only low-contrast elements are the existing FO-26-63 pairs (`.crumb-sep`, `.cn-store-sub`). Regression scenarios: S243, S244 new; the Storage Health and handbook reminder scenarios PASS by their pins; the rest NOT APPLICABLE (paths unchanged)
REGRESSION RISKS: Storage Health now searches two spreadsheets (seconds) — deploy readiness skips it; a reminder run that legitimately runs past seven minutes (it cannot — the platform stops it at six) would let a second run start; the alert email uses the deploying account's daily allowance on a bad day
INVARIANTS AT RISK: the KbImages append-only decision (cycle 23 DRV-3) — amended, not broken: only an admin's press removes, and only unnamed images past the grace period; INV-136 (amended to name the endpoint); F54's one-run-at-a-time (kept: a live run's claim still refuses a second)
NET SCORE: 0 − 0 = 0 (two new capabilities; FO-26-95's "a killed run blocks the next for 15 minutes" is a real defect but has not fired — reminders are off)

OPERATOR ACTIONS / DEPLOY:
- None to set up | BLOCKS DEPLOY: N
Deploy: Team Tools `clasp push -f` + a New version; the handbook app `npm run handbook:push` + a new version

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
None — INV-499, INV-500, S243, S244, INV-136 amended, the p26-batch-de decision (and the DRV-3 decision amended), the operator log, the KbImages and handbook operator notes, modules, the CLAUDE.md index line and storage map were written with the change
---END BROAD SCAN IMPLEMENTATION SUMMARY---
