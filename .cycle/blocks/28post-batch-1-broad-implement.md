---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 1 (the operator's plan of 2026-12-22) — five KPI colours for Transfer % and note coverage at the operator's cut-offs; the Stats page coloured like the Dashboard cards; the cut-offs editable under Admin → Config with no deploy
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/00_config.js, 10_core.js, 20_timeclock.js, 40_metrics.js, Tests.js, script_core.html, styles.html, styles_design_tokens.html, tc/script_clock.html, metrics/script_metrics.html, cn/script_callnotes.html; handbook-app/styles.html and styles_design_tokens.html (synced copies); test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md, .cycle/STATE.md, CLAUDE.md (the generated counts block)
Estimate: M (~4 h)
Actual: M (~4 h, across two sessions of context)

CHANGES:
28post-1 | script_core.html | ONE five-step rule, `mtBandTone_`, and one way to ask it, `kpiTone_('transfer' | 'coverage', value)`. Transfer %: up to 25 green, to 29 light green, to 32 amber, to 35 light red, above that red. Coverage: 90 and up green, from 75 light green, from 60 amber, above 50 light red, 50 and lower red. A figure on a cut-off takes the better colour, except coverage at exactly 50, which is red. `mtAnswerTone_` is the same for % Answered against the Department Dashboard's published target — three colours, as before
28post-1 | 00_config.js, 20_timeclock.js, 40_metrics.js, 10_core.js | `CONFIG.KPI_BANDS` with the `KPI_BANDS` Script Property over it; shipped on the employee state, not on the metrics payloads, which are cached for hours. `saveKpiBands` (admin only) refuses cut-offs out of order or half filled, by name, and merges with another admin's change. An empty row means no colours; a stored value that cannot be read colours nothing and is said on the card. `CDR_TRANSFER_TARGET_PCT` (20%, three colours) is gone
28post-1 | tc/script_clock.html | The Dashboard cards and the coverage strip use the shared rule; hover states the cut-offs
28post-1 | metrics/script_metrics.html | Stats Me and Team: % Answered coloured on the large figure, Transfer % and coverage on their tiles, the trend cards and the coverage badge. Answered and Missed counts lose their green and amber, as on the Dashboard cards. The dead `mTeamCallRowsHtml_` removed (SAFE: referenced only by its own test)
28post-1 | cn/script_callnotes.html | Admin → Config → KPI colours: four boxes a metric, "Fill in the defaults", the storage badge; the nineteenth card
28post-1 | styles_design_tokens.html, styles.html | Five `--kpi-*` colours with tints, light and dark

TEST RESULTS: passed — Node 2154, DOM 610, server lint, cycle close-out and handbook-copy checks clean; the visual CI gate passes (44 scenarios), and the Dashboard, Stats (Me, Team) and the new Admin card were looked at, light and dark, no text under its contrast minimum. Three pins bite-checked (a figure on a cut-off; an unreadable store; the Dashboard's Transfer % colour). The full visual matrix and the Apps Script editor suite were not run; S275 not walked in a deployed project
REGRESSION RISKS: (1) A team at 24% Transfer was amber against the old 20% target and is green now — the operator's numbers, not a defect. (2) The coverage colours are stricter in the middle: 75–79% was amber in places and is light green now; 50–59% was amber and is light red. (3) The Punctuality page's percentage cells share the metrics colour classes, so their green, amber and red shift slightly in shade; their bands (90 / 75) did not change. (4) A page left open keeps the old cut-offs until its next state refresh.
INVARIANTS AT RISK: None. INV-211 and INV-217 reworded (they named the deleted Clock-only tone); INV-136 names `saveKpiBands`; INV-616 and S275 added.
NET SCORE: 0 production fixes − 0 new failure modes = 0 (operator-requested capability; the two pages disagreeing on colour was a design gap, not counted as a fix)

OPERATOR ACTIONS / DEPLOY:
- Look at the light green against the green on your own screen, and say if you want them further apart | BLOCKS DEPLOY: N
- Tell the team: Transfer % and coverage have five colours now, the same on the Dashboard and Stats | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. The handbook app's two copied style files changed too (unused colours only) — its push can wait for the next one.

FOLLOW-ON ITEMS:
- FO-28-75 | web-app/metrics/script_metrics.html: Team table — the Transfers column shows only a count, so a rep's Transfer % has no colour there; adding the rate beside the count (it is already in the payload) would let it carry one | → DONE 2026-12-22 on the operator's word: a Transfer % column of its own. The same change set the two greens further apart, also at their word

DOCUMENTATION UPDATES NEEDED:
- docs/design-decisions.md (the Dashboard cards' KPI banding still describes the 20% target and `dashPctTone_`; a 28post Batch 1 entry), docs/gotchas.md g124 / g131 (both name `dashPctTone_`), docs/modules.md (Stats, Admin → Config), docs/operator-state.md (Script Property `KPI_BANDS`), docs/operator-log.md, docs/test-harness-log.md; CLAUDE.md index lines for the decision and the property
---END BROAD SCAN IMPLEMENTATION SUMMARY---
