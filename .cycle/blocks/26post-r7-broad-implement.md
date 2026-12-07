---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-1 (the payor lookup's Reimbursement Status words — Testing, Need Test and Testing (Hold) one term; Acceptable and Rejected toned and explained), FO-26-7 (a Y read like X), FO-26-9 (a lower-case in / or / me a state only as the whole search; one- and two-letter search words match at a word start), FO-26-10 (result groups in rank order) — operator decisions 2026-12-03
New capabilities (G/ST): None
Files modified: web-app/70_kb.js, web-app/kb/script_kb.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, docs/design-decisions.md, docs/gotchas.md, docs/operator-log.md, CLAUDE.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~4 h)
Actual: ~3 h

CHANGES:
FO-26-1 | web-app/kb/script_kb.html | new predicates `testing`, `acceptable`, `rejected`; INS_TERMS gains Rejected, "Testing / Need Test / Testing (Hold)" (the operator's meaning: not enough precedent cases with that insurance yet — the three words mean the same) and Acceptable; `insToneCls_` tones them bad / info / good; the card's reimbursement word is a clickable term pill when it is a known term
FO-26-7 | web-app/kb/script_kb.html | a bare Y is `accepted` (good, the Accepted / X term, whose explanation names Y); "Y ( 285-325 lb)" is an accept with a condition (warn) — reverses 26post Payor 1's "a bare Y stays neutral"
FO-26-9 | web-app/70_kb.js | `insStatesIn_`: a lower-case in / or / me is a state only when it is the whole search; `insPayorHasAll_` and `insPayorScore_`: a search word of one or two letters matches only at a word start (the agreed rule alone still let "in medicaid" match inside "Wisconsin")
FO-26-10 | web-app/kb/script_kb.html | groups ordered by the rank of each table's first card in `res.matches`, the configured order breaking a tie; each keeps its note and key

TEST RESULTS: pure 1905 passed, 0 failed; DOM 535 (full run 534 + the one drive fixed and rerun); lint:server clean; counts --check, handbook-sync --check and cycle-closeout --check agree. Test Command is manual — S222 is new and NOT YET WALKED (needs the deploy); S211/S212 (the payor scenarios) overlap and are owed with it.
REGRESSION RISKS: a two-letter search word that was found inside a longer word no longer is ("pa" no longer matches inside "Pacific"); a search of a code such as "OR" in capitals is still the state, as before. Y cells change colour on BCBS (four cells measured in 26post Payor 1).
INVARIANTS AT RISK: None — INV-469 added
NET SCORE: 2 production fixes (FO-26-9 ranked Wisconsin plans for "in medicaid"; FO-26-10 put the best match below a weaker table's) − 0 new failure modes = +2 (FO-26-1 and FO-26-7 are presentation the operator asked for: defensive)

OPERATOR ACTIONS / DEPLOY:
- None to set | BLOCKS DEPLOY: N
Deploy: Team Tools — `clasp push -f` + New version

FOLLOW-ON ITEMS:
- FO-26-50 | web-app/kb/script_kb.html — a Y is coloured like X; the operator will clarify if Y means something else | → decision

DOCUMENTATION UPDATES NEEDED:
- None (design-decisions p26-r7, the operator log, the g156 gotcha's Y clause and its narrative amended in this batch)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
