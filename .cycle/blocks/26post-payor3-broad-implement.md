---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-5, part 1 — the Medicare / MA tab's real CSV export driven through the upload's own path (operator 2026-12-07)
New capabilities (G/ST): None
Files modified: web-app/70_kb.js, web-app/kb/script_kb.html, test/client/run.js, test/client/server-split-manifest.json, docs/design-decisions.md, docs/operator-log.md, CLAUDE.md, .cycle/STATE.md
Estimate: M (~4 h for all five tabs)
Actual: ~1.5 h (Medicare / MA)

CHANGES:
FO-26-5 | web-app/70_kb.js: insPayorFromSource_ | a kept code column is marked `code: true`, and the key's letters (Y, Z, …) are expanded in those columns only. THE CASE: the real export's "Plan Inserted Under Payor In UMS System?" column is Yes / No / Y; six plain Y answers were rewritten to "Yes, if Branch or Driver is located within 100 miles (Y)", a condition the plans never stated
FO-26-5 | web-app/kb/script_kb.html: INS_IS.testing | "Testing Hold" (no brackets) is the Testing term, blue and explained

METHOD (for the next tabs — the scripts are in the session scratchpad and are NOT committed; rebuild them from this description): run_csv.js loads kbParseCsv_ and insPayorFromSource_ (with US_STATE_NAMES, INS_CODE_HEADER_FIXES, INS_PAYOR_NOTE_MAX and the converter's helpers, the list pt1aCtx_ in test/client/run.js loads) from H.serverSource(), reads the file as UTF-8 the way Utilities.newBlob(...).getDataAsString() does, and reports row widths, odd characters (line breaks, tabs, NBSP, edge spaces) before and after the conversion, the converted header, the changes list and the note. tones.js loads the client's INS_IS / INS_TERMS / insTermsIn_ / insToneCls_ from kb/script_kb.html and lists every distinct value in the Network Status, Reimbursement Status and code columns with its tone and term — anything uncoloured, or coloured without an explanation, is the worklist. The operator's files stay in the scratchpad; pins use made-up rows of the same shape.

MEDICARE / MA RESULT: 1,165 rows, every row 36 columns; 1,158 plans written; the A1 rule kept as the note; CRLF lines, five quoted cells with line breaks and 178 edge-spaced cells all trimmed by the conversion; 32 distinct answer values over 21,036 cells, all coloured and explained after the fix except three that look like typos in the sheet ("hris" and "0" under Reimbursement Status, "1/13/23" under K0005) — shown as written.

TEST RESULTS: pure 1908 passed, 0 failed (two new pins: the CSV path equals the grid path over a made-up row set with CRLF, a quoted line break and trailing spaces, and a Y in the Yes / No column stays Y while a code column's Y still reads the key; "Testing Hold" toned and explained); the payor DOM drives 18/18 (subset); lint:server clean; handbook-sync --check matches; counts written. Test Command manual — S211 / S212 (the payor upload and searches) owed after the deploy.
REGRESSION RISKS: a sheet whose key letters were meant for a non-code column would no longer have them expanded there; none of the five operator sheets measured so far does that (the keys describe code answers).
INVARIANTS AT RISK: None
NET SCORE: 2 production fixes (six plans' "Plan Inserted" answer misread as a distance rule once uploaded; "Testing Hold" uncoloured) − 0 new failure modes = +2

OPERATOR ACTIONS / DEPLOY:
- After the deploy, upload the Medicare / MA tab's CSV again so the corrected reading is stored | BLOCKS DEPLOY: N
- Send the Primary Medicaid, UHC, BCBS and Manual Mobility CSVs for the rest of FO-26-5 | BLOCKS DEPLOY: N
Deploy: Team Tools — `clasp push -f` + New version

FOLLOW-ON ITEMS:
None new (FO-26-5 stays open for the other four tabs)

DOCUMENTATION UPDATES NEEDED:
- None (design-decisions p26-payor-3 and the operator log written in this batch)

ADDENDUM 2026-12-07 — parts 2–5 (FO-26-5 CLOSED):
- Primary Medicaid: 408 rows → 405 plans, 51 sections; no conversion change. "OON Denial" (one Reimbursement Status) is the bare out-of-network refusal — the operator, 2026-12-07 — red, explained as out-of-network (INS_IS.oonBare), pinned.
- UHC: 641 rows → 633 plans, 51 sections; no change. 45 values all coloured and explained; the two plain Y answers in "Plan Inserted" kept by part 1's fix. TRY runs past K0005 in 51 rows (E1161 / K0005 blank in 50) — dropped by the existing untitled/key rules and named in the preview; told to the operator.
- BCBS: 831 rows → 721 plans, 51 sections; no conversion change. "OON wPA" (no slash) now matches the OON w/ PA term; "UMS- INN" is green like In-Network (acceptedExact allows the company's own name first). Both pinned. One "Unknown" Network Status shown as written.
- Manual Mobility: 42 rows → 26 payors, 17 categories with their codes; the key and the branch notes become the standing note; "Need … Exception" is written by role (22 cells). No change; all 25 values coloured and explained. The standing note still names a person in "Must be a … Referral" — FO-26-6, waiting for the operator's role.
TEST RESULTS (final): pure 1910 passed, 0 failed; payor DOM drives 18/18 (subset).
NET SCORE (all parts): 4 production fixes (part 1's two; "OON Denial" and "OON wPA" unexplained, "UMS- INN" amber counted with them as display defects found in the real data: 3 more) − 0 new failure modes — recorded here as +5.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
