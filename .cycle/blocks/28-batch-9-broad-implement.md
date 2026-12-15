---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: Batch 9 of the Cycle 28 scan's plan — Interface: keyboard, dark mode, small things
  F90 — five dark-mode text pairs measured under 4.5:1 (the Coaching Recognition meta, the selected handbook row's number, Admin → System's store sub-line, the finished-copy email preview's paragraph — and the QA scorecard's "yes" chip, the same pair, first shot in dark by Batch 8)
  F80 (FO-26-86) — the cross-reference card was `role="tooltip"` while it holds an Open link and Go-to buttons, and a glossary mark ignored Enter and Space
  F94 — native controls were unthemed in dark mode (`color-scheme: dark` on month inputs only); the Spanish Inbox's Window and Resolved-by selects were bare
  F88 (FO-26-66) — the Team table scrolled sideways and its Rep column scrolled away with it
  F96 — five places where the screen said one thing and showed another: (a) the Spanish Inbox's "Read-only." above its own actions; (b) an altered record's "No copy can be made from it." beside Print… and Email…; (c) the Log's filter chips all 0 after a failed read; (d) Dept Requests' department chips counting every loaded request while the view chips counted the 30-day range; (e) the Reference page 18px taller than the window
  F72 — a roster's Flow view never opened a team node (the toggle looked for the org chart's node class only)
  F83 — "Draft" was plain text in the handbook app: `.kb-draft-pill` had a rule in a Team Tools-only partial
  F89 — two icon-only buttons with no accessible name (the Issue Docs field remover, the quiz editor's option remover)
New capabilities (G/ST): None
Files modified: web-app/shared/script_manual_render.html, web-app/kb/script_kb.html, web-app/train/script_coaching.html, web-app/cn/script_callnotes.html, web-app/qa/script_qa.html, web-app/train/script_empdocs.html, web-app/train/script_training.html, web-app/styles.html, web-app/metrics/script_metrics.html, web-app/metrics/script_deptrequests.html, web-app/script_core.html, handbook-app/shared/script_manual_render.html and handbook-app/styles.html (the synced copies), test/client/run.js, test/client/dom/runDom.js, CLAUDE.md (the generated counts block only), .cycle/STATE.md
Estimate: M (~9 h) — the scan plan's figure; written to STATE.md before the first edit
Actual: not timed end to end — the batch spanned a context compaction. One working session, under the estimate; the bite-checks and the matrix re-shoot ran unattended (about an hour).

CHANGES:
F90 | web-app/train/script_coaching.html, web-app/kb/script_kb.html, web-app/cn/script_callnotes.html, web-app/qa/script_qa.html, web-app/train/script_empdocs.html | In dark mode `.coach-meta`, `.cn-store-sub` and the QA "yes" chip take `--muted` (they were `--muted-2`, which is AA on paper only); the selected handbook row's number mixes its chapter colour 40% toward `--ink` in oklab; the copy-email preview's body is the email's own white with dark text — it is a picture of an email, a fixed-palette surface (g58).
F80 | web-app/shared/script_manual_render.html | The shared card is `role="dialog"` with no `aria-modal` (it is non-modal: the page stays live), labelled for what it shows — "Glossary: TERM", "Note", or "Preview: link text". A glossary mark carries `aria-haspopup="dialog"`; one document keydown listener opens the card on Enter, Space or "Spacebar" on a mark outside the card, with the default prevented so Space does not scroll. Both apps.
F94 | web-app/styles.html, web-app/metrics/script_metrics.html | `:root[data-mode="dark"] { color-scheme: dark }` and `:root[data-mode="light"] { color-scheme: light }` replace the four input-type rule, so every native control, checkbox, radio, file chooser and scrollbar draws for the app's mode; the print block forces `color-scheme: light`. The Spanish Window select and the resolve dialog's Resolved-by select take `sp-assign`; `.sp-res-for` now refines it rather than replacing it.
F88 | web-app/script_core.html, web-app/metrics/script_metrics.html | `mtRenderTable_` marks a `mt-stick` table's wrapper `data-stick`; the Team table opts in. Its first column is sticky on the row's own surface (a gradient that lays the row tint over the card, as Batch 8's pin does); while scrolled the stuck cell draws a rule on its edge, and the wrapper's left fade is dropped so the names are not faded.
F96 | web-app/metrics/script_metrics.html, web-app/train/script_empdocs.html, web-app/cn/script_callnotes.html, web-app/metrics/script_deptrequests.html, web-app/kb/script_kb.html | (a) The subtitle says what the inbox does: "claim, assign and resolve them here". (b) `edCopyRefused_(doc)` — an altered text or an altered signature record — draws no Print… or Email… (the Certificate stays, since it reports the verdict); both altered notes, owner's and reader's, end "No copy can be made from it." (c) After a failed read with no notes held, each filter chip shows a dash titled "Today's notes could not be loaded". (d) `drDeptCounts_` counts each request once, inside the range shown, over every list loaded; the chip names still come from every loaded department, so a filter in use never vanishes. (e) The Reference columns' cap is `100vh - var(--tool-tabs-h) - 118px`, measured from the shell's own chrome.
F72 | web-app/shared/script_manual_render.html | `kbRosterToggleNode_` finds `.kb-ros-node` or `.kb-ros-fnode`; `aria-expanded` goes on the li for an org-chart node only (a flow node's li is not a tree item); an open flow node shows its people under it. Both apps.
F83 | web-app/shared/script_manual_render.html, web-app/kb/script_kb.html | The `.kb-draft-pill` and `.kb-draft-banner` rules moved from the Team Tools-only partial into the shared reader. A derived net now fails when a class the shared reader emits has a rule in `web-app/` CSS and none in `handbook-app/` CSS — it bit on its first run, on `kb-draft-banner`, before the handbook copy was re-synced.
F89 | web-app/train/script_empdocs.html, web-app/train/script_training.html | The field remover is a `type="button"` named "Remove field N: label"; the option remover is named "Remove option X of question Y", its × hidden from readers. A derived net fails on a `<button>` whose only content is a symbol or an icon and which has no `aria-label`, `aria-labelledby` or `title`; three Reference close buttons are on its known list, which only shrinks (FO-28-50).

Measured in Chromium (before → after):
- Dark contrast sweep over every dark scenario (104): six low pairs — coach-meta 4.05:1 (three scenarios), the handbook row number 4.05 and 4.07:1, the email preview's paragraph 2.6:1, the QA "yes" chip 3.74:1, the store sub-line 3.7:1 → none.
- Team table at 390px: 1474px of table in a 366px wrapper; scrolled 400px, the Rep cell sits at the wrapper's left edge, on top, its edge rule drawn. At 1440px: the same in a 1192px wrapper.
- Reference at 1440×900: the page 918px tall → 900. At 768px tall: 768. With a handbook section open: 900.
- `spanish-resolve-dialog-dark-mobile`: the radios and the Resolved-by select draw dark.

TEST RESULTS: passed.
  Pure harness: 2088 passed, 0 failed (2079 before the batch; 9 new tests). DOM harness: 600 passed, 0 failed (598 before; 2 new drives, and the MRD-4 and "F14 + F44" drives extended). Both as run by `counts.mjs --write`.
  `lint:server`, `split-manifest --check`, `handbook-sync --check` (re-synced — the shared reader and `styles.html` changed), `counts --check`, `cycle-closeout --check` clean. Counts block regenerated (the two harness totals).
  Visual: CI's gated subset run as CI runs it — `CI GATE (44 scenarios): PASS`; `--axe` — `AXE (55 handbook scenarios): PASS`, `CONTRAST SWEEP: PASS`. A re-shoot of 175 scenarios over every area this batch touched (metrics, reference, spanish, empdocs, deptreq, coaching, admin-system, cn-log, qa-detail) has no overflow, low-contrast pair or page error. The rest of the matrix was not re-shot.
  Bite-checks: 21 source mutations — 20 bite (5 DOM, 15 pure). The 21st did not, and is recorded rather than "fixed": renaming the handbook copy's `.kb-draft-pill {` rule left `.kb-man-ix .kb-draft-pill`, and the F83 net — like the T6 ratchet — asks whether ANY rule names the class, so a rule that styles it in one context satisfies it. Taking every rule away bites. Ten of the 20 were first refused by `bite.sh` for a double quote in the mutation; they were re-run from mutation files, each checked to apply before it ran.
  Old-contract pins updated as part of the fix: V-9 (the Reference cap's literal), MRD-8 (the print block's first line), the "F14 + F44" DOM drive (an altered document draws no copy buttons; the refusal inside `edOpenCopy_` is driven directly and still holds).
  NOT verified: nothing ran in a deployed Apps Script project; the editor suite was not run (no server code changed); no scenario was walked in a real browser by a person; Safari and Firefox were not measured (the sticky column, `color-scheme` and the card's keyboard path were measured or driven in Chromium and jsdom only); no screen reader was used — the names and roles are asserted, not heard.
  Regression Scenarios (Test Command is `manual`; outcomes are by harness and by the matrix — none was walked by a person):
  - S62, S125, S127, S128 (Reference and the handbook reader) — PASS by harness and matrix; S125 gains "a glossary term opens with Enter or Space, and the card is announced as a dialog".
  - S86 (an interactive KB block stays inert on re-render) — PASS by harness; gains "in a roster's Flow view a team node opens to its people".
  - S185, S186, S220 (the handbook page and the reader's dark colours) — PASS by matrix (`handbook-*`, axe and contrast); a Draft section in the handbook app shows the pill.
  - S41, S42, S193, S196, S198 (Stats, the Team table) — PASS by harness and matrix; S42 gains "scrolled sideways, the Rep column stays".
  - S80, S105, S151, S167, S216 (Spanish Inbox) — PASS by harness and matrix (`spanish-*`, light and dark).
  - S122, S153, S225, S249 (Dept Requests) — PASS by harness and matrix; S225 gains "a department chip counts the requests the range shows".
  - S18 (Call Notes Log) — PASS by harness; gains "after a failed read the chips show a dash, not 0".
  - S69, S163, S182 (Employee Docs) — PASS by harness; S182 gains "an altered document offers no Print or Email".
  - S68 (quiz author) — PASS by harness (the option remover's name).
  - S99 (Coaching) and S100 (QA) — PASS by matrix (dark).
  - S88 (printing) — PASS by `print-check`'s pin (MRD-8): the print block forces the light scheme.
  - S64 (the Reference drawer) — NOT APPLICABLE: the drawer's markup was not changed; its glossary marks share the listener, covered by MRD-4.

REGRESSION RISKS:
- `color-scheme: dark` now reaches every native control and scrollbar in dark mode. A native control placed on a fixed white surface (the email preview, a printed sheet) would draw dark there; none was found in the 175-scenario re-shoot, and print forces light.
- The Team table's sticky column paints a gradient over the card; a row tint added later must be laid into `--mt-stick-tint` or it will not show under the Rep cell.
- The Department chips keep a department whose count in the range is 0, so a chip may read 0 — that is true for the range, and keeps a filter in use from vanishing.
- The glossary listener is on the document: a `.kb-gloss-mark` in a future editable surface would take Enter and Space. None exists.

INVARIANTS AT RISK: None violated.
- INV-235 / T6 (every class has a rule) holds; the F83 net extends the same question to the handbook app, with the same limit (any rule counts).
- g57 (no fallback on a defined token) — `--mt-stick-bg` and `--mt-stick-tint` are declared and read without one; pinned.
- g64 (one print block) — the light scheme rides the existing block; no second block.
- g58 (fixed-palette surface) — the email preview now follows it.
- Candidates for the library (next free INV-568): a table that opts into `mt-stick` keeps its first column on the row's surface and drops the left fade; `color-scheme` per mode on the root and light in print; a class the shared reader emits has a rule in both apps (derived); an icon-only button carries a name (derived, a list that only shrinks).

NET SCORE: 4 − 0 = 4
  Would have fired in production this month: F88 YES (any manager scrolling the Team table, measured at every width), F90 YES (dark mode on the Coaching board, Admin → System, a handbook section's row and the QA detail — measured), F94 YES (dark mode on the Spanish Inbox), F96 YES (the subtitle on every visit; the 18px page scroll at 1440×900, measured). F80 NO (a keyboard or screen-reader user opening a glossary term), F72 NO (needs a roster block in Flow view; the manual has none, and no KB article is known to use one), F83 NO (a Draft section is not shown to most handbook readers), F89 NO (a screen reader in two editors).
  New failure modes: none found. The risks above are stated, not counted.

OPERATOR ACTIONS / DEPLOY:
- None blocking. | BLOCKS DEPLOY: N
- After the deploy, in dark mode: open the Spanish Inbox's resolve dialog and confirm the radios and the Resolved-by select are dark; open Stats → Team, scroll the table sideways and confirm the names stay. | BLOCKS DEPLOY: N
Deploy: `npm run push:prod` then Deploy → Manage deployments → New version (Team Tools); `npm run handbook:push` then a New version (the handbook app — the shared reader and the synced `styles.html` changed).

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- FO-28-50 | web-app/kb/script_kb.html: three Reference close buttons (`data-kb-synclose`, `data-kb-revclose`, `data-kb-close`) are icon-only with no accessible name — the F89 net's known list holds them, and it only shrinks | → this cycle
- FO-28-51 | test/visual/ci-gate.cjs: CI gates contrast for the handbook scenarios only, so a dark-mode pair like F90's would come back unseen by CI (the F90 pin holds the five rules, not the measurement) | → next audit

DOCUMENTATION UPDATES NEEDED:
- .cycle/config.md: new invariants from the four candidates above (INV-568…); a new Regression Scenario (S265) for the dark controls, the sticky Rep column, the glossary keyboard path, a Flow node, the altered document's buttons, the Log's dash and the department counts; the steps S18, S42, S86, S125, S182 and S225 gain.
- CLAUDE.md gotcha index + docs/gotchas.md: g140 (a class the shared reader emits needs a rule the handbook app loads — derived net), g58 (the copy-email preview), g48 or g53 (a failed Log read draws a dash, not 0), g100 or a new clause (a card with controls is a non-modal dialog, and a `role="button"` answers Enter and Space). CLAUDE.md is at 999 of 1,000 lines — clauses on existing lines.
- docs/design-decisions.md + the index: `c28-batch-9`.
- docs/modules.md (Stats: the sticky Rep column; Spanish: the subtitle; Employee Docs: no copy buttons on an altered document; Dept Requests: the department counts), docs/operator-log.md (the round), docs/test-harness-log.md (the new pins, the two derived nets, the bite note on "any rule counts").
- No operator state changed. No roadmap change.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
