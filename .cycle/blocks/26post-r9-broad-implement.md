---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-47 (the operator's answer, 2026-12-03 — the terms to add to the intake condition lists)
New capabilities (G/ST): None
Files modified: web-app/intake/script_intake.html, test/client/run.js, docs/operator-log.md, CLAUDE.md (running totals), .cycle/STATE.md
Estimate: S (~1.5 h)
Actual: ~1 h

CHANGES:
FO-26-47 | web-app/intake/script_intake.html | INTAKE_CONDITION_LISTS: neuro + "Spinal muscular atrophy"; cardiopulmonary + "Cystic fibrosis"; qualifying (Q41) + "Degenerative disc disease", "Osteoporosis with fractures", "Failed hip or knee replacement" (comma-free). INTAKE_DX_TERMS: SMA (terms + abbr SMA / AME) under neuro, cystic fibrosis (terms + abbr CF) under heart or lung. Q41's three are picker values only — Q41 is a source, never a target, so they are offered nowhere

TEST RESULTS: pure 1906 passed, 0 failed (the R4 term-list pin holds every picker value to an entry; a new R9 pin drives the five). DOM not rerun (no DOM-facing change beyond list content). Test Command manual — S219/S224 overlap, owed with the deploy.
REGRESSION RISKS: "CF" or "SMA" in CAPITALS in the notes is offered as a diagnosis (an offer, never a move); "cf." in lower case is not.
INVARIANTS AT RISK: INV-112 (engine unchanged — a picked "Spinal muscular atrophy" in Q43 counts as a neuro Dx, like any other Q43 entry)
NET SCORE: 0 production fixes − 0 new failure modes = 0 (content the operator chose: defensive)

OPERATOR ACTIONS / DEPLOY:
- None to set | BLOCKS DEPLOY: N
Deploy: Team Tools — `clasp push -f` + New version

FOLLOW-ON ITEMS:
- FO-26-51 | web-app/60_intake.js — the engine against Medicare's PASH / SPO / MPO / Group 3 rules; no PASH output; review given to the operator | → decision

DOCUMENTATION UPDATES NEEDED:
- None
---END BROAD SCAN IMPLEMENTATION SUMMARY---
