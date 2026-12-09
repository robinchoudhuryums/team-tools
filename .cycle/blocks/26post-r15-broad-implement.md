---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 26post R15 (operator-approved plan 2026-12-08) — Admin → System's sections folded to one line each, read from the same findings as the health dot; the email log's table behind its own toggle; deploy readiness moved to the bottom of Overview, folded to its pill; System's faint text fixed
New capabilities (G/ST): None — an operator-requested redesign of an existing view, scored below as a fix
Files modified: web-app/cn/script_callnotes.html, test/client/run.js, test/client/dom/runDom.js, test/visual/shoot.mjs, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md
Estimate: M (~5 h) — recorded in STATE before the first edit
Actual: ~2 h

CHANGES:
R15 | web-app/cn/script_callnotes.html | The System pane wraps each slot (storage, oop, formulas, health, digests, replyreviews) in cnSysFoldShell_ — a heading button and a line over the unchanged slot; the loaders repaint the slots as before. cnRenderSystemFindings_ sets the storage / lookups / automation lines through cnSysFoldSummary_(key, items) over the items the dot, badge and Overview cards already read (g151), each finding owned by one fold (cnSysFoldOwns_). The digests and reply-check loaders set their lines from their payloads (cnDigestFoldSummary_ — a lost delivery row is a finding; cnReplyFoldSummary_ — waiting replies, or the check off). The email table moves into <details class="cn-dd-log">. Deploy readiness moves to the end of Overview in a fold whose line is its pill. cnAdminTab_ opens a folded section its anchor lands in, and — when a failed read drew no panel — the section's fold by name (CN_SYS_ANCHOR_FOLDS_). A line too long for one row is cut with an ellipsis, the whole of it in its title. .cn-finding-area, .cn-ok-list .why, the findings footnote and .cn-usage-sub take --muted-2 (were --muted-3, 2.13–2.28:1); bare links in the findings and folds take --accent-ink (were the browser's blue, 1.96:1 in dark).
R15 | test/visual/shoot.mjs | The content scenarios (dark-wide, error, nodrive ×2, drivedisabled ×2, tablet) open every fold, so the matrix still measures the sections; the plain ones keep the folded default; the reply-check scenarios open their fold through the anchor.
R15 | test/client/run.js | New pin "26post R15" — the lines driven (ownership, worst first, the passing count, a lost delivery row, the check off), every finding owned by exactly one fold, every System slot in a fold, deploy readiness last on Overview, the lines read from cnRenderSystemFindings_'s items, a fold only shows or hides; the G3 placement pin re-pointed to the folds.
R15 | test/client/dom/runDom.js | New drive "26post R15 DOM" — every section folded on arrival, Needs attention never folded, the email line, a failed storage read said on its folded line, an anchor opening its section and an ABSENT anchor opening its fold, the log behind its toggle, deploy readiness last with its pill; the G3 DOM placement check re-pointed (and now reads the folded line).
Docs | .cycle/config.md, docs, CLAUDE.md | INV-484; S227; the p26-r15 decision and its index link; modules.md and an operator-log round; running totals.

TEST RESULTS: pure harness 1924 passed / 0 failed; DOM harness 539 passed / 0 failed; lint-server clean; visual matrix admin-system-* and admin-light/dark (14 scenarios): 0 overflow, 0 runaway, no narrowText, no page error; System 5,370px → 1,736px at 1440×900. Contrast: the --muted-3 and bare-link pairs are gone; left are the shell's .crumb-sep / .nav-btn.active (pre-existing) and .cn-store-sub on a warn-tinted store row in dark (3.71:1, pre-existing — FO-26-57's family). Bite checks: 4 of 4 bite — a lookup finding owned by Storage too, a lost delivery row reading clean, the absent-anchor fallback removed, the lines never set.
Regression scenarios walked (Test Command manual): every scenario that reads a System section — NOT APPLICABLE here (deployed-instance walks); each section now opens by its heading or its Overview card. S227 added.
REGRESSION RISKS: (1) A reader used to scrolling System opens a section first — its line says whether that is needed. (2) A line is cut to one row; the full text is in Needs attention and in the line's title. (3) The run-ledger and heartbeat rows are unchanged inside Automation detail.
INVARIANTS AT RISK: None — INV-484 written; g151 strengthened (the folds read the dot's list); INV-185 (the health fixture is unchanged).
NET SCORE: 1 production fix (the operator's report: System too long to read — fired on every visit) − 0 new failure modes = +1

OPERATOR ACTIONS / DEPLOY:
None
Deploy: web-app — `clasp push -f` + New version (Team Tools)

FOLLOW-ON ITEMS:
- FO-26-60 | web-app/cn/script_callnotes.html: cnRenderHealthPanel_ — "Automation last seen" and "Digest heartbeats" are two lists of about thirty jobs; one jobs table with a status column was in the plan and is not done (the run-ledger pins read that panel's markup) | → this cycle

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
