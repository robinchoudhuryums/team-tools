---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 26post R14 (operator-approved plan 2026-12-08) — Admin → Config grouped into six sections under a sticky jump bar with a search; each card folded to its heading and a summary line that names what needs a look; an Unsaved chip per settings card; a link into a folded card opens it
New capabilities (G/ST): None — an operator-requested redesign of an existing view, scored below as a fix
Files modified: web-app/cn/script_callnotes.html, test/client/run.js, test/client/dom/runDom.js, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md
Estimate: L (~8 h) — recorded in STATE before the first edit
Actual: ~2.5 h

CHANGES:
R14 | web-app/cn/script_callnotes.html | cnRenderAdminBody_ writes each of its 18 cards as .cn-cfg-card[data-cfg] (the inline chrome moved to CSS); cnCfgArrange_ then moves them — nodes moved, never rebuilt, so every bind-by-id and save handler is untouched — into CN_CFG_GROUPS (People & access · Email & departments · Schedules · Reference & AI · Features & QA · Data & retention; an unnamed card under Other) under a sticky bar (Find a setting…, a link per group, Open all / Close all, "N unsaved"). The retention slot moves whole into its own card. cnCfgFold_ turns each heading into a button (chevron · title · cnCfgSummary_ line · Unsaved chip) over a body that cnCfgToggle_ only shows or hides; the open set is session state, Team members open on arrival. cnCfgSummary_ is amber for no Spanish members, no AI key, and a value at 80%+ of its Script-Property limit. Typing in a settings card marks it Unsaved; each of the 13 settings saves calls cnCfgSaved_('<key>') on success. cnAdminTab_ opens a folded card its anchor lands in (cnOpenFoldsAround_, which also serves R15's System folds). Saves sit at their own size.
R14 | test/client/run.js | New pin "26post R14: Admin → Config" — every written card keyed and grouped, no card left in the old inline chrome, one cnCfgSaved_ per save key, the summaries driven (incl. the 80% threshold and the async cards' empty summary), the search's every-word rule, the fold never rewrites.
R14 | test/client/dom/runDom.js | New drive "26post R14 DOM" — six groups in order, retention slot inside its card, defaults, summaries and tones, a typed value surviving close/open in the same node, Unsaved set by input and cleared by the save's success, the search hiding an empty group, an anchor opening a folded card, an unnamed card under Other.
Docs | .cycle/config.md, docs, CLAUDE.md | INV-483; S226 (with a note that older "Admin → Config → <card>" steps now open the card first); the p26-r14 decision and its index link; modules.md and an operator-log round; running totals.

TEST RESULTS: pure harness 1923 passed / 0 failed; DOM harness 537 passed / 0 failed before the new drive, and the drive passes (538 with it); visual matrix admin-config-* (4 scenarios): 0 overflow, no runaway, no narrowText; the page height 7,982px → 1,944px at 1440×900 (Team members open). The two low-contrast pairs there are pre-existing shell chrome (.crumb-sep, .nav-btn.active). Bite checks: 6 of 6 bite — the 80% threshold, an unnamed card dropped (bit only after the drive gained the Other case — the first run said NO BITE and the gap was closed), the anchor not opening its card, the default-open ignored, the Unsaved chip never shown.
Regression scenarios walked (Test Command manual): the 66 scenario steps that name an "Admin → Config/System/Overview" card — NOT APPLICABLE here (deployed-instance walks); a Config card is now opened by its heading first, said once in S226. S226 added.
REGRESSION RISKS: (1) A Config card the operator used to scroll to is folded — its heading opens it, the search finds it, and a link opens it. (2) The Unsaved chip clears only on a save's success; a save that fails leaves it, which is the point. (3) Leaving the Admin view with an unsaved card still loses it silently, as before — now visible in the bar, not yet asked (FO-26-58).
INVARIANTS AT RISK: None — INV-483 written; g141 (the fold flips hidden only, pinned); g73 ([hidden] rules for the card, body, group and chips); the Admin save-diff rule (F18) untouched — no save's payload changed.
NET SCORE: 1 production fix (the operator's report: Config too long to work in — fired on every visit) − 0 new failure modes = +1

OPERATOR ACTIONS / DEPLOY:
None
Deploy: web-app — `clasp push -f` + New version (Team Tools)

FOLLOW-ON ITEMS:
- FO-26-58 | web-app/script_core.html: leaving the Admin view (or any view) with unsaved Config edits loses them without asking — the shell has no navigation guard; the Unsaved chip and the bar's count now show them | → decision (a shell-wide "leave with unsaved changes?" guard, which every tool switch would pass through)
- FO-26-59 | web-app/cn/script_callnotes.html: ten Config saves still replace their whole stored map from the page's copy; only the toggles and retention send the baseline they loaded (cycle 26 F18) | → next audit

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
