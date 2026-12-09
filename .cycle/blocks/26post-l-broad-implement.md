---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: L — the operator's plan of 2026-12-09: Manage Time cards two to a row (a Needs-you queue | Live Status, Export ADP Upload | Timesheet Doctor, Recent Punches | Recent Activity); an "All" tab on Needs-you laying Pending Time Off, Pending Punch Adjustments and Missed Clock-Outs three wide; Admin → Config's People & access, Email & departments and Data & retention cards two to a row; one animated expand/collapse for Manage's and Admin's folds
New capabilities (G/ST): None
Files modified: web-app/tc/script_manager.html, web-app/cn/script_callnotes.html, web-app/script_core.html, test/client/run.js, test/client/dom/runDom.js, test/visual/shoot.mjs, .cycle/config.md, .cycle/STATE.md, docs/design-decisions.md, docs/operator-log.md, docs/modules.md, CLAUDE.md
Estimate: M (~4 h)
Actual: ~2.5 h

CHANGES:
L1 | web-app/tc/script_manager.html | .mgr-pair (auto-fit, minmax(min(100%, 420px), 1fr); an :empty slot takes no column): the Needs-you area beside Live Status (.mgr-needs-live, 480px); Periodic: Export | Timesheet Doctor and Recent Punches | Recent Activity; the pay-period close and PTO cards stay full width (not named; the PTO card moved above the pair)
L2 | web-app/tc/script_manager.html | An "All" tab first in Needs-you (aria-controls the three panels): .mgr-needs-panels.is-all three wide (auto-fit, 300px), Live Status takes the row below; never the opening tab (mgrNeedsDefault_ unchanged); its count mgrNeedsAllCount_ — the three summed, '…' while any is unknown, '!' while any failed — follows every count as it lands
L3 | web-app/cn/script_callnotes.html | CN_CFG_GROUPS gains `pairs` on people, email, data; cnCfgArrange_ puts each group's cards in .cn-cfg-cards (.is-pairs): at most two to a row (a column never under half the row — three appeared at 1440px under a plain 380px minimum, measured), an open card spans its row, order kept
L4 | web-app/script_core.html + the two partials | foldAnimate_ (FOLD_ANIM_MS 180): an open shows at once and grows; a close shrinks then sets hidden; immediate under reduced motion, without Web Animations or off the page. mgrToggleGroup_, cnCfgToggle_ and cnSysFoldOpen_ read their button's aria-expanded (hidden is set late by a close) and animate only a press — a forced open (a link, Open all) is immediate

TEST RESULTS: Test Command `manual`. Pure harness green (three new L pins; PR3-3's order and OPS-3's pair rule updated for the operator's layout). DOM harness 550 passed, 0 failed (two new drives). Visual: manage-light-wide, manage-needs-all-light-wide, manage-needs-all-dark-half, manage-light-half, manage-periodic-light-wide, manage-periodic-light-mobile, admin-config-light-wide, admin-config-pairs-dark-wide, admin-config-light-half — 0px overflow, no narrow text, no vertical runaway, no page errors (the low-contrast pairs listed — crumb separator, calendar day numbers, a dash — are the scenarios' existing ones, not this batch's). Bite checks — all BITE: an unknown count summed as 0, the All tab showing one queue, a toggle reading hidden, a close hiding at once, no Config pairs, no reduced-motion check. lint:server, handbook-sync, counts --check, cycle-closeout --check pass. Regression scenarios walked by reading: S246 (new) PASS by the drives and shots; the R16 / R14 / R15 Manage and Config scenarios — PASS (their DOM drives unchanged and green).
REGRESSION RISKS: The fold's height animation is the one exception to the transform/opacity motion rule (180 ms, one element, off under reduced motion). An open Config card can leave a gap beside the card before it (order is kept on purpose). In the All view at a three-wide width, the adjustments card's bulk buttons wrap to a second line (measured, no overflow).
INVARIANTS AT RISK: INV-187 (a count it does not know is never 0) — held by mgrNeedsAllCount_; g50 (no compact breakpoint) — held, auto-fit only; g73 (hidden vs a display rule) — .mgr-pair > :empty and .mgr-needs-panel[hidden] keep it; g141 (typed edits survive a fold) — the fold only shows and hides. New: INV-504, INV-505, INV-506.
NET SCORE: 0 production fixes − 0 new failure modes = 0 (a layout request: the operator's layout changes, no defect fixed)

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: Team Tools — `clasp push -f` from web-app/ (or `npm run push:prod`), then Deploy → Manage deployments → New version.

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- None (the Dept Requests folds and the other disclosures adopt foldAnimate_ in the DR batch, already planned)

DOCUMENTATION UPDATES NEEDED:
- Done in this batch: INV-504..506 and S246 (.cycle/config.md), the p26-l decision and its CLAUDE.md index entry, the operator log round, the Manage note in docs/modules.md, the running totals.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
