---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: R4 (operator request 2026-12-01, named 2026-12-02 with "start with the built list") — Intake: (a) the English / Spanish switch on the scrolling sidecar; (b) the PPD Sent view in English whatever language the form was filled in; (c) a diagnosis written under other conditions recognised as its category, from a built starter term list, on a confirm prompt rather than a silent change
New capabilities (G/ST): None by ID — R4 is an operator request; (c) is new capability (the prompts), (a) and (b) correct how the page behaves
Files modified: web-app/intake/script_intake.html, test/client/run.js, test/client/dom/runDom.js, test/visual/shoot.mjs, docs/design-decisions.md, docs/modules.md, docs/operator-log.md, docs/test-harness-log.md, CLAUDE.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~6 h)
Actual: ~5 h

CHANGES:
R4(a) | web-app/intake/script_intake.html | `intakeAppBar_` no longer carries the switch; `intakeLangToggleHtml_` (now a labelled group, `aria-pressed`, `type="button"`) is the first thing on the sticky rail of the PPD (`enterIntakePpdView`) and both account forms (`intakeEnterAcct_`). `intakeSetLang_` measures the first visible question (`intakeScrollAnchor_`) BEFORE the language changes — rows change height with the language — re-draws, restores the answers, puts that question back where it was (`intakeScrollRestore_`, `scrollBy`) and returns the focus to the switch without a jump.
R4(b) | web-app/intake/script_intake.html | `intakeRenderSentDetail_` draws every form type in English (`lang = 'EN'`), as the email went (g43); a submission stored as Spanish shows one line, "Filled in Spanish — shown in English, as the email was sent." The stored language still drives an amendment's replay.
R4(c) | web-app/intake/script_intake.html | `INTAKE_DX_TERMS` — the starter list: neuro (Q43, the engine's question, 16 items), heart or lung (Q42, 12), vascular (Q29, 10); each item a value of that picker's own list, with English and Spanish names and short forms. `intakeDxSuggest_` reads Q41, Q42, Q29 and the notes (never Q43): an exact list value is its own item, else the longest whole-word term (case and accents folded) or a short form as written ("MS", not "ms" or "Ms."); negated or unsure entries (`intakeNeuroEntryIsDxClient_`), an item already in its question, a dismissed one and a repeat are skipped. A prompt under the answer offers "Add to Q43: <item>" / "Not this"; Add sets the item's own chip through `intakePpdSetVal_` and returns the focus to the answer; Not this is kept in `INTAKE_STATE.ppd.dxDismissed`, reset with the patient (g173). Only a neurological one is warning-toned and makes Preview ask ("Preview as is" / "Go back" → the Add button). The prompts repaint only when they change (a typing rep keeps the focus) and follow the form's language. The engine (`intakeFilterRecommendations_`, `intakeDeriveClinicalFactors_`) is unchanged.
R4 | test/client/run.js | three pure tests: the term list held to the pickers; `intakeDxSuggest_` driven (incl. a clashing-term pin that bites the exact-value rule); the client wiring.
R4 | test/client/dom/runDom.js | three DOM drives: the switch on the rail with the place and focus kept across a flip; the Sent view in English (PPD and PMD); the prompts end to end.
R4 | test/visual/shoot.mjs | `intake-ppd-dx-light-wide`, `intake-ppd-dx-es-dark-mobile`, `intake-sent-es-light-mobile` — 0 overflow, 0 runaway, no page errors; the low-contrast pairs reported are pre-existing.

TEST RESULTS: passed — pure 1888/1888, DOM 533/533, lint:server clean, handbook-sync --check clean, split-manifest --check clean, counts --check clean, cycle-closeout --check clean. Bite-checks: 27 mutations, all bite (pure p01–p10, d03p, d15; DOM d01–d14). Two corrections on the way: p10 (the exact-value rule) did not bite until the clashing-term pin was added; p11 (an own-question clause) was an equivalent mutant — the filed check already covers it — and the clause was removed from the code. Test Command is `manual`: S219 is written for the operator; R4 touches no server file, so no editor-suite scenario applies. Nothing ran in a deployed project.
REGRESSION RISKS:
- The switch left the app bar: a rep who looked for it there finds it on the rail. On a phone (≤760px) the rail sits above the form and does not stick, so there it scrolls away with the top of the form (FO-26-45).
- The Sent view of a Spanish form is now English — the rep sees the department's copy, not what they filled in; the answers themselves are as typed.
- A term in the list could match text that is not a diagnosis of that kind; the cost is a prompt the rep dismisses, never a changed answer. Short forms match only in capitals.
- Preview gains a second dialog after the recommended-fields one when a neurological diagnosis sits outside Q43.
INVARIANTS AT RISK: None — INV-112 (the engine) untouched and pinned; INV-89/116 (the Sent view's escaping) kept — the new line is a literal; g43 strengthened (the Sent view now matches the email); g173 extended (`dxDismissed` reset with the patient); g141 respected (prompts repaint only on change); g166 n/a (no overlay). New: INV-466.
NET SCORE: 0 production fixes − 0 new failure modes = 0 (operator request; (a) and (b) correct behaviour the operator reported, scored as new capability with (c) under the 26post convention for operator requests)

OPERATOR ACTIONS / DEPLOY:
- Review the starter term list (`INTAKE_DX_TERMS` in web-app/intake/script_intake.html) — terms to add or take out (FO-26-47) | BLOCKS DEPLOY: N
- Walk S219 after the deploy | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod` (or `clasp push -f` in web-app/) + Deploy → Manage deployments → New version. Handbook app: N/A — no copied file changed.

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- FO-26-45 | web-app/intake/script_intake.html: the rail at ≤760px sits above the form and does not stick, so the language switch scrolls away on a phone | → decision (a phone-width switch elsewhere, or leave it)
- FO-26-46 | web-app/intake/script_intake.html + 60_intake.js: a non-neurological entry typed in Q43 still counts as a neuro diagnosis in the engine; R4 does not read Q43 | → decision (offer it out of Q43 too, or leave the engine's question alone)
- FO-26-47 | web-app/intake/script_intake.html: INTAKE_DX_TERMS is a starter list for the operator to review | → decision

DOCUMENTATION UPDATES NEEDED:
- None outstanding — done in this session: docs/design-decisions.md (`p26-r4`), the CLAUDE.md decisions index, docs/modules.md (Intake), docs/operator-log.md (2026-12-02 R4), docs/test-harness-log.md (R4), .cycle/config.md (INV-466, S219), the running-totals block.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
