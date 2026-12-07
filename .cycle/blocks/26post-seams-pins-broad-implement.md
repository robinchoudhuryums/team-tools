---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-52 — the pins for the seams audit's held candidates INV-472..480 (block 26-b-seams, 2026-12-07), each written as a library row, and what the pins found; FO-26-53 — pin names that say what they drive, INV-305's DOM drive, the M-7 allowlist reason
New capabilities (G/ST): None — the triggerRunsAs health check is the INV-478 candidate's detector, scored below as a fix
Files modified: web-app/00_config.js, web-app/10_core.js, web-app/styles.html, web-app/shared/script_manual_render.html, web-app/cn/script_callnotes.html, web-app/kb/script_kb.html, web-app/qa/script_qa.html, handbook-app/Handbook.js, handbook-app/styles.html + handbook-app/shared/script_manual_render.html (handbook:sync copies), test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/gotchas.md, docs/operator-state.md, docs/operator-log.md, docs/design-decisions.md
Estimate: L (~9 h) — recorded in STATE before the first edit
Actual: ~5 h

CHANGES:
INV-472 | test/client/run.js, .cycle/config.md | Pin: every code-shaped name a row quotes exists in the tree (SEAM_KNOWN_ABSENT_ lists the 14 quoted on purpose, shrink-only); a versioned cache key older than the code's passes only in a history phrase or beside the current one. Found: INV-154 named a reader by an old name (`adminSheetView` → `adminSheetView_auditLog_`).
INV-473 | test/client/run.js | Pin: a "manager-gated"/"admin-gated" in the clause after a quoted public endpoint agrees with its refusal literal, unless the row's dated amendment says ADMIN-gated. Holds after the /sync-docs amendments.
INV-474 | test/client/run.js | Pin: the writers of KB_SEARCH_SYNONYMS / CN_AUTO_TAG_RULES DERIVED from the source; each refreshes the KbSearchConfig mirror. Holds (two writers).
INV-475 | web-app/styles.html, web-app/shared/script_manual_render.html, handbook-app/Handbook.js, test/client/run.js | The shared reader's `.kb-peek-pop` print rule moved into styles.html's one print block as rule (9) (both apps load it); the handbook doGet states XFrameOptionsMode.DEFAULT. Pin counts print blocks across each index.html's includes. The canvas-fallback part of the candidate dropped (no canvas token read in the handbook's own files — g138).
INV-476 | web-app/cn/script_callnotes.html, web-app/kb/script_kb.html, web-app/qa/script_qa.html, test/client/run.js | A derived net over every ensureOverlay call + modals.html found three overlays with typed work and no guard: the scheduled-call reminder (clean again after a reminder is saved), the search-synonyms editor, a new QA log entry (Continue closes as saved). Four waived by name with why, the day popover among them (FO-26-55).
INV-477 | test/client/run.js | Pin: every handbook trigger handler that sends mail asks hbReminderWorkday_ before its first send; the rule driven. Holds.
INV-478 | web-app/00_config.js, web-app/10_core.js, test/visual/mock.js, test/client/run.js | TRIGGER_RUNS_AS_DEPLOYER names the four jobs that read the mailbox of the account they run as (derived by the pin as exactly the trigger handlers reaching Gmail); the triggerRunsAs detector (Admin → System) names the two accounts through triggerRunsAsMismatch_ when the triggers do not run as the deployer.
INV-479 | test/client/run.js | Pin: one synthetic payor export of every value class the five real exports showed, through kbParseCsv_ → insPayorFromSource_ → insToneCls_/insTermsIn_, lands on the ruled tone and term; the value tidy's role and misspelling rewrites said in the preview. Holds.
INV-480 | test/client/run.js | Pin: a row an earlier-numbered row is said (supersedes/amends/reverses/replaces) to be superseded by carries a marker. Holds after the /sync-docs amendments.
FO-26-53 | test/client/run.js, test/client/dom/runDom.js, .cycle/config.md | FQ7 and C-8 pin names corrected (g138 — both said the opposite of what they assert); INV-305 gets the DOM drive it never had and its row points at it; the M-7 allowlist reason for emailFromCallNote says why the lock still serialises note saves (INV-451).
Docs | .cycle/config.md, docs, CLAUDE.md | INV-472..480 written (off the HELD line); g64 resolved, g166/g153 amended, operator-state's trigger account, an operator-log round, the p26-seams-pins decision; running totals.

TEST RESULTS: pure harness 1920 passed / 0 failed; DOM harness 536 passed / 0 failed; lint-server clean (23 files, 2 projects); handbook-sync --check matches; counts --check agrees. Bite checks: 13 of 13 BITE (scripts/bite.sh, --fn scoped) — INV-475 ×2 (the frame mode removed; the print rule removed from the block), INV-476 ×2 (the reminder guard; Continue's saved close), INV-478 ×2 (a job off the list; a case-sensitive compare), INV-474 (a save that skips the mirror), INV-477 (the workday ask), INV-479 (OON Denial), INV-472 (a renamed name), INV-473 (INV-98's correction removed), INV-480 (INV-31's marker removed), INV-305 [DOM] (the backdrop rule)
REGRESSION RISKS: (1) the three newly guarded overlays now ask "Discard changes?" on Escape / the backdrop while dirty — a save path that closes without `saved` would ask after a save: the reminder dialog stays open after a save and is reset clean; the synonyms dialog removes itself on Save; QA Continue closes as saved — pinned. (2) The print rule's move: the popover still never prints (pinned inside the block); the handbook loads styles.html, so its printout is unchanged. (3) triggerRunsAs reads Session.getEffectiveUser() on the Admin page — from the web app that is the deployer; an unreadable value is never a finding.
INVARIANTS AT RISK: None — INV-01 untouched (no new writer); INV-185 (the health fixture carries triggerRunsAs); INV-221/INV-358 (the three overlays already closed through closeOverlay).
NET SCORE: 3 production fixes (the three unguarded editors — typed work lost to one Escape or a click outside, plausible any day) − 0 new failure modes = +3. Defensive (no evidence it fired this month): the triggerRunsAs check, the print-block move, the framing statement, the nine library pins, INV-305's drive, two pin renames.

OPERATOR ACTIONS / DEPLOY:
- After the deploy, open Admin → System: the new `triggerRunsAs` line should be green; if it names another account, run removeAutomationTriggers() as that account, then install again from the app | BLOCKS DEPLOY: N
Deploy: web-app — `clasp push -f` + New version (Team Tools); handbook-app — `npm run handbook:push` + a new version

FOLLOW-ON ITEMS:
- FO-26-55 | web-app/tc/script_timeoff.html: the day popover — a time-off request's notes are discarded unasked; waived in INV-476 because its close also runs on mouse-leave — tell the hover close apart, then guard the pinned popover | → this cycle

DOCUMENTATION UPDATES NEEDED:
- None beyond what this batch wrote
---END BROAD SCAN IMPLEMENTATION SUMMARY---
