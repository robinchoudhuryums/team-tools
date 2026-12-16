---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: Batch 10 of the Cycle 28 scan's plan — Reference tables and imports
  F4 — an item picture whose re-read failed once was recorded as current and never read again (the OLD key beside the NEW source's signature read "kept (unchanged)" on every later press)
  F5 — a listed city's Accepts cell was judged by a refusal word list that missed common refusals ("Won't deliver", "Unable to service", "Closed", "FALSE") and caught non-refusals ("N. Dallas only", "No restrictions")
  F6 (FO-26-73) — a data-table import's confirm fingerprint covered what would be written, not what it would replace: another admin's import between a preview and its press was overwritten by the older file
  F7 (FO-26-72) — `kbImportDataTable` cleared the tab before it wrote: an execution killed between the two left a payor or pricing table empty
  F8 (FO-26-13) — two capitals in a plan NAME were read as a certain state ("Champus VA", San Diego's "SD"), sending the plan behind every other in a state search
  F9 (FO-26-69) — the out-of-date flags, helpful votes and content requests are read over a row tail, and the review queue and request list never said when it was cut
  F10 — (a) a row filed after the last state section through a misspelled state name ("Indian Health Service" → Indiana) was not listed under the names read through a misspelling; (b) the quote verifier concatenated `hcpcsParse_`'s object where its tokens were meant, so a quote keyed by one code of a multi-code cell was refused
New capabilities (G/ST): None
Files modified: web-app/70_kb.js, web-app/10_core.js, web-app/kb/script_kb.html, test/client/run.js, test/client/server-split-manifest.json (regenerated: `oopImageFailRow_` added, `kbEnsureGrid_` removed), CLAUDE.md (the generated counts block only), .cycle/STATE.md
Estimate: M (~9.5 h) — the scan plan's figure; written to STATE.md before the first edit
Actual: about 2.5 h of session wall-clock to the code commit, then about 25 minutes of unattended bite-checks — well under the estimate.

CHANGES:
F4 | web-app/70_kb.js | The plan carries `prevSig`, the signature the stored picture was read from. A planned fetch that fails goes through the new pure `oopImageFailRow_`: the stored picture is kept, said to be, and recorded under its OWN signature, so the next press sees a changed source and reads again; with nothing stored there is no signature. Neither working field reaches the index.
F5 | web-app/70_kb.js, web-app/kb/script_kb.html | `locCityAccepts_` answers yes, no or `unknown`. A city's own vocabulary (`LOC_CITY_REFUSE_` = the old list plus won't, unable, closed, false, declines, discontinued and the like) decides no; "No" before a no-limit word ("No restrictions", "No exceptions") is not a refusal; a part-of-city, exclusion or unsure word ("N. Dallas only", "Downtown", "Some zips", "Excludes PMD", "All except…", "TBD", "Call to confirm") is `unknown`; a single letter is read only as the whole cell ("N" is no). Anything else serves, as the operator decided. The verdict names an unreadable cell and asks the rep to confirm ("cannot tell" outranks a no on another row; any row that serves still answers yes); the city line says "cannot tell — confirm" under the warning. The warehouse note parser keeps `LOC_ACCEPTS_NO_` unchanged.
F6 | web-app/70_kb.js | The table on the tab is read (display values) before the fingerprint, and the fingerprint is the file's hash and the table's: `<file sha256>:<table sha256, 16>`. A write whose file part matches but whose table part does not is refused by name ("The <table> was changed after your preview — another import, or an edit on the sheet. Nothing was changed."). In the write the read runs under the lock.
F7 | web-app/10_core.js, web-app/70_kb.js | `sheetReplaceBody_` takes an optional `header`, written as row 1 in the SAME setValues, and `textIdx === null` (every column plain text, formatted in one call). The import writes header and rows through it — no clear, no capture-and-restore; a failed write says the previous table is still in place (or nothing, for a first import). The frozen row is set after the replace, in a catch of its own (g145). `kbEnsureGrid_` had no other caller and was removed.
F8 | web-app/70_kb.js | In a plan NAME (`insStatesIn_(text, false)`) a two-letter code is certain only in parentheses of its own, as the whole text (a State cell of "TX"), or as the District's written-out name; a full state name stays certain. A query is unchanged.
F9 | web-app/70_kb.js, web-app/kb/script_kb.html | `kbStaleFlags_` and `kbFeedbackCounts_` return `cutFrom` (the first row read, when the tail was cut); `kbGetReviewDue` and `kbGetUsageStats` ship it as `feedbackFrom`; `kbGetContentRequests` ships `cutFrom`. The landing's new pure `kbTailCutNote_` says it inside each section — and an EMPTY review queue or request list whose tail was cut now draws its section with that line, since none in the rows read is not none.
F10 | web-app/70_kb.js | (a) The late-section loop reads through `leadOf`, which records a misspelling. (b) `oopVerifyQuotes_` compares the tokens (`o.codes.tokens`).

TEST RESULTS: passed.
  Pure harness: 2095 passed, 0 failed (2088 before; 7 new tests — F4, F5, F6, F7 wiring, F8, F9, F10(a); F10(b) is a new case in the OOP-B verifier drive). DOM harness: 600 passed, 0 failed (no DOM change). `lint:server`, `split-manifest --check` (regenerated with a reason), `handbook-sync --check` (no shared file changed), `counts --check` and `cycle-closeout --check` clean; counts block regenerated (the pure total).
  Old-contract pins updated as part of the fix: the ADM-05 driven pin (a failed write leaves the table in place — the "put back unchanged" and "ALSO failed" paths are gone — and a smaller table over a larger one blanks the rest in one step), the ADM-05 wiring pin (replaced by a Cycle 28 F7 wiring pin), DT-3 (the write and its '@' format are `sheetReplaceBody_`'s), the F37 fingerprint pin (two hashes), the 26post O2 plan pin (the failure goes through the helper), the Payor 2 certain-state pin ("BCBS of Ohio and IL plans" is certain of Ohio only), the S2 raw-writer list (the import is no longer a raw writer of its own — twenty), and the test loader for `locCityAccepts_` (every var of its vocabulary). The `adm05Sheet_` fake now drops trailing blank rows and cells, as Sheets' getLastRow does.
  Bite-checks: 13 source mutations, all bite (pure): F4 (the old signature rule), F5 ×4 (no `unknown`; the old refusal list; "No restrictions" a refusal; the verdict's unsure branch), F6 (the table part constant), F7 ×2 (a `clear()` before the write; the header out of the one write), F8 (the name rule removed), F9 ×2 (no `cutFrom`; the note never drawn), F10 ×2 (`insStateLead_` in the late loop; the object concatenated). Each run from a mutation file through `bite.sh --fn`.
  Visual: not re-shot. The client changes are two text lines on the Reference landing and one on the eligibility city line; no mock sets `cutFrom`, `feedbackFrom` or an `unknown` city, so no scenario shows them (FO-28-55). CI's visual gate runs on the push.
  Regression scenarios (Test Command `manual`): S130 (data-table import past the grid), S168–S171, S181, S211, S212, S222, S241 (the payor upload and lookups), S112 and S238 (OOP eligibility; a listed city's Accepts), S252 (OOP item pictures), S71 (review due) — NOT WALKED: no deployed instance in this session. The driven pins cover each finding's path; S130's Expected and S238's describe the old answers and need a step (see DOCUMENTATION).
  NOT verified: nothing ran in a deployed Apps Script project; the editor suite was not run; the F5 vocabulary was not checked against the real LocationAcceptance sheet's Accepts values (FO-28-53); the cost of F6's preview read on a 5,000-row table was not measured (FO-28-54).

REGRESSION RISKS:
  - F5 changes answers: a city whose Accepts cell holds a part-of-city or exclusion word that used to answer yes (or no) now answers "cannot tell — confirm". The operator's real value ("Exact City We Can Take Scooter") still serves; a cell that says "Side door delivery" would now be "cannot tell" (`side` is a part word). Fails toward a person looking (g41), but it is a change a rep will see.
  - F7 changes `sheetReplaceBody_`, a core helper with four other callers. The new parameters are optional; `textIdx === null` was never passed before (every caller passes an array), so their behaviour is byte-identical. Pinned by the existing F40 pins.
  - F6: a page open before the deploy sends a 64-character fingerprint; the new one carries a table part, so its first Import after the deploy is refused with "no longer reads the way the preview you approved did" — re-pick the file. Intended, and the same message as any app update.
  - F6: the preview now reads the whole table (display values). On the largest allowed table (5,000 × 60) that is one extra read of up to 300,000 cells, before the dry-run return.
  - F8: a plan whose name ends in a bare code for its own state ("UHC Community Plan TX") is no longer certain of it, so a search for another state no longer sends it last. Ranking only; a by-state table's State cell, a parenthesised code and a full name are unchanged.

INVARIANTS AT RISK:
  - INV-139 (self-improving KB loop) — served, not violated: the stale-flag signal now says when its window was cut.
  - INV-208 (a quoted price is re-verified at send) — F10(b) widens which quotes verify, to a code the row's cell holds; a changed price is still refused (pinned).
  - INV-209 (the Area Eligibility engine) — F5 adds an `unknown` answer for listed cities; it fails toward "cannot tell", never toward yes.
  - The F40 / g145 in-place rule — F7 extends `sheetReplaceBody_` and moves the import onto it.
  None violated.

NET SCORE: 1 − 0 = 1
  F4: (a) NO — needs a changed picture and a failed fetch on the press after; the pictures shipped in 26post. (b) NO.
  F5: (a) NO — the real sheet's city rows carry one description, which still serves; the defect needs a cell written another way. (b) NO — "cannot tell" for a part word is a documented answer, not a new failure.
  F6: (a) NO — two admins importing one table minutes apart. (b) NO.
  F7: (a) NO — needs an execution killed between the clear and the write. (b) NO.
  F8: (a) YES — every state search on the real tables ranks the plans whose names carry a non-state code (FO-26-13 was recorded from the real tables). (b) NO.
  F9: (a) NO — not known that the feedback tab has passed 4,000 rows. (b) NO.
  F10: (a) NO — (a) is SUSPECTED on the real sheet, (b) needs a quote keyed by a token the client does not send today. (b) NO.

OPERATOR ACTIONS / DEPLOY:
- Push Team Tools and cut a New version (no shared file changed, so the handbook app needs no push) | BLOCKS DEPLOY: N
- After the deploy, once: in Admin → Config → Reference data tables, preview a table, import it, then press Import on the same preview again — it is refused as changed after the preview; a fresh preview imports | BLOCKS DEPLOY: N
- Look over the real LocationAcceptance sheet's city Accepts cells for a word the new reader calls "cannot tell" (FO-28-53) | BLOCKS DEPLOY: N
Deploy: N/A — no Deploy Command configured (`npm run push:prod`, then Deploy → Manage deployments → New version)

FOLLOW-ON ITEMS:
- FO-28-53 | web-app/70_kb.js: locCityAccepts_ — the "cannot tell" vocabulary (part, exclusion and unsure words) was chosen from the scan's examples, not from the operator's real Accepts cells; the operator confirms it, or ST4's typed Accepts column replaces the guess | → decision (keep the vocabulary, or adopt ST4's typed column)
- FO-28-54 | web-app/70_kb.js: kbImportDataTable — the preview now reads the whole replaced table to fingerprint it; the cost on a 5,000 × 60 table is not measured | → next audit
- FO-28-55 | test/visual/shoot.mjs: no mock fixture sets `cutFrom` / `feedbackFrom` or an `unknown` city, so the new landing lines and the "cannot tell" city line are not in any visual scenario | → next audit

DOCUMENTATION UPDATES NEEDED:
- CLAUDE.md: clauses on g41 (the city Accepts cell's third answer, F5), g145 (the import writes in place — F7), g152 (the feedback and request tails say when cut — F9), g156 (a code in a plan name is a state only loosely — F8), g126 or g172 (F4's signature beside a kept key); a Key Design Decisions link for c28-batch-10.
- docs/gotchas.md: the narratives behind those clauses.
- docs/design-decisions.md: c28-batch-10 — the three-way Accepts reader and why "cannot tell" rather than no; the two-part fingerprint; the header in the one write; why a code in a name is certain only in parentheses or alone.
- .cycle/config.md: S130's Expected (no clear; a failed write leaves the table in place), S238 (a "cannot tell" cell), S181/S168 (the changed-after-preview refusal), S71 (the cut note); invariants for the three-way Accepts reader, the two-part fingerprint, and the in-place import.
- docs/operator-log.md, docs/modules.md, docs/test-harness-log.md: the round's entries. docs/operator-state.md: the import's confirm now covers the table it replaces.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
