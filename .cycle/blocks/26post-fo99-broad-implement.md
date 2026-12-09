---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-99 — the brand green as text, and green fills under light text, take --accent-ink app-wide (the operator's decision of 2026-12-08, with before/after samples); FO-26-57 — `.sp-more`'s green text (closed by it); the Accepts reading corrected from the operator's real values (a defect in the unmerged round 2, never deployed)
New capabilities (G/ST): None
Files modified: web-app/styles_design_tokens.html, web-app/styles.html, web-app/cn/script_callnotes.html, web-app/intake/script_intake.html, web-app/kb/script_kb.html, web-app/metrics/script_metrics.html, web-app/qa/script_qa.html, web-app/script_tour.html, web-app/shared/script_manual_render.html, web-app/tc/script_clock.html, web-app/tc/script_manager.html, web-app/train/script_coaching.html, web-app/train/script_training.html, web-app/70_kb.js, handbook-app copies (styles_design_tokens.html, styles.html, shared/script_manual_render.html), test/client/run.js, test/client/server-split-manifest.json, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/gotchas.md, docs/modules.md, docs/operator-log.md, docs/operator-state.md
Estimate: M (~4 h) — recorded in STATE before the first edit
Actual: ~2.5 h

CHANGES:
FO-26-99 | web-app/styles_design_tokens.html | `--accent-ink-hover` (light: --accent-2 mixed 22% toward the ink, in oklab; dark: --accent-2), `--good-ink` (light: --success-deep; dark: --good), `--good-ink-hover`.
FO-26-99 | every partial | 54 `color: var(--accent)` → `--accent-ink`; 9 `color: var(--good)` → `--good-ink`; every fill of `--accent` under light text (26 on the same line, plus `.cn-nr-save`, the export button's border, `.cal-hrs.in-progress`) → `--accent-ink`; `.pb-approve`, `.cal-hrs`, the review filter chip → `--good-ink`; five hovers to `--accent-2` → `--accent-ink-hover`, Approve's to `--good-ink-hover`; `mark.kb-hl` reads in ink. Fills that carry no text (bars, dots, rings, progress) keep the brand green. The public form page keeps its own palette (two lines reverted).
FO-26-99 | test/client/run.js | new pin "FO-26-99" (derived over every partial: no green text, no light text on a plain green fill, the dark values unchanged, no hover to --accent-2); FO-2, MRD-1, MRD-2 re-pointed to the ink; FP2's dark-fill sweep widened to the ink fills (a white on them would fail in dark mode).
Accepts | web-app/70_kb.js, kb/script_kb.html, test/client/run.js | `locCityAccepts_` reads a refusal only — the real city rows say "Exact City We Can Take Scooter", which the first cut read as "cannot tell" (every listed city would have been); a served city's line reads as it always did.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-495, S239; INV-494 and S238 amended; the p26-fo-99 decision and its index link; g61 amended and its index line; modules.md, operator-log, operator-state (the Accepts note rewritten).

TEST RESULTS: pure harness and DOM harness all passing (totals in CLAUDE.md's generated block); lint-server clean; handbook-sync matches. Visual matrix, all 242 light-mode scenarios before and after: low-contrast elements 949 → 375; listed green pairs 316 → 0 except the Scratchpad's green swatch (deliberate); 0 overflow, 0 vertical runaway, 0 page errors after. Before/after sample sheets built from the changed regions of eight screens and shown to the operator. Bite checks: 3 of 3 bite — a text colour back to the plain green, a hover back to --accent-2, the Accepts refusal ignored.
Regression scenarios walked (Test Command manual): NOT APPLICABLE here (deployed-instance looks); S239 added.
REGRESSION RISKS: (1) Light-mode green text and buttons are a shade darker everywhere — a visual change by design. (2) A colour palette whose --accent-2 is close to its --accent shows little change; one whose --accent-2 is much darker shows more. (3) A partial added later that writes `color: var(--accent)` fails the derived pin.
INVARIANTS AT RISK: None — INV-495 written; INV-165 (oklab mix); g170 (text on a fill from a token that flips with it — FP2's sweep now covers the ink fills).
NET SCORE: 1 production fix (FO-26-99 — light-mode text under AA on every screen; YES) + the Accepts correction scored 0 (it fixed this round's own unmerged defect) − 0 new failure modes = 1. The Accepts first cut is counted as a failure mode of round 2, caught before deploy.

OPERATOR ACTIONS / DEPLOY:
None
Deploy: web-app — `clasp push -f` + New version (Team Tools); handbook-app — `npm run handbook:push` + a new version (its token and style copies changed)

FOLLOW-ON ITEMS:
- FO-26-105 | web-app/train/script_training.html: completed training rows faded to 72% put their text and Take quiz button at 3.4–3.9:1 | → next audit
- FO-26-106 | web-app/70_kb.js: the warehouse rows' Accepts cells are not read — the Hawaii warehouse's "No Scooter in HI or K0827" is ignored by an "any warehouse" radius | → decision

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
