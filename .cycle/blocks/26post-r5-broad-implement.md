---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: R5 (operator request 2026-12-01) — plus a pre-existing defect the new dark desktop scenario exposed (the dark chapter banner's meta text at 4.49:1) — (b) the handbook app's large empty space to the right of the reading column at desktop width: the column centred in its reading area. (a) the Reference drawer in the pop-out showing no images or slideshows: NOT fixed — not reproducible in the mock; the cause traced to the pop-out's URL and left for the operator (FO-26-48), under the rule to stop and describe a fix more complex than expected
New capabilities (G/ST): None by ID — the matrix's `offCentre` measure is test tooling
Files modified: handbook-app/styles_handbook.html, test/client/run.js, test/visual/shoot.mjs, test/visual/ci-gate.cjs, test/visual/README.md, docs/design-decisions.md, docs/handbook-app.md, docs/operator-log.md, docs/test-harness-log.md, CLAUDE.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~4 h)
Actual: ~3 h

CHANGES:
R5(b) | handbook-app/styles_handbook.html | `.kb-main > .kb-man-mast` and `.kb-main > .kb-man-part` take auto side margins and `width: 100%`, so the shared reader's 900px column sits in the middle of the reading area (at 1920px it ran 274..1174 in a 252..1656 area — ~480px blank before the side column; now 504..1404). The sticky band keeps its full-width line and background; its bar, trail and resume rows are padded `max(own padding, 50% − 450px)`, so their contents start and end on the column's edges. At or below a 944px reading area (1440px with the side column) every value is the old one. Handbook-only: Team Tools' Reference is unchanged.
R5(b) | test/visual/shoot.mjs, ci-gate.cjs, README.md | a new measure, `offCentre` (`HB_CENTRED([...])`): a named box more than 2px off its parent's content-box centre, or gone, is reported (OFF CENTRE) and fails CI's gate. `DESKTOP` 1920×1000; `handbook-section-light-desktop` (in the CI subset) and `handbook-chapter-dark-desktop`.
R5(b) | test/client/run.js | two pure tests: the centring rules, their 450px derived from the shared column, the band rows' floors equal to the shared paddings, no centring in the shared reader or Reference's styles, the desktop scenarios and the CI entry; the `offCentre` measure's shape and the gate driven over it.
R5(b) found | handbook-app/styles_handbook.html, test/client/run.js | CI's axe step failed `handbook-chapter-dark-desktop` on the first push: the chapter banner's meta line and index heading, `--muted-2` #7b8496 on the banner's tint #171d27 — 4.49:1, under 4.5. Pre-existing (the same view at 1440px fails alike; no scenario had drawn a dark chapter banner). The handbook's banner draws them in `--muted` (#a6adbc dark, #3e4756 light); a pure pin derives both pairs from the tokens and bites with the rule reverted.
R5(a) | — (no change) | In the mock at 480px with `?compact=1` the drawer draws a manual image and a ```gallery as at 1440px: the image observers are page-wide, no compact rule hides them. The pop-out opens `SERVER_WEB_APP_URL` — `WEB_APP_URL` or `ScriptApp.getService().getUrl()` through `normalizeWebAppExecUrl_`, which rewrites a trailing /dev to /exec — so a main window on the /dev test URL pops out onto the last versioned deployment, which may predate slideshows and the ManualImages tab. Unconfirmed against the live deployment: FO-26-48.

TEST RESULTS: passed — pure 1891/1891, DOM 533/533, lint:server clean, handbook-sync --check clean, split-manifest --check clean, counts --check clean, cycle-closeout --check clean. Visual: the two desktop scenarios and `handbook-section-light-wide` — 0 overflow, 0 runaway, no offCentre, no page errors, no low contrast; 900, 1100, 1280 and 1440px measured unchanged. The first push's visual-layout job FAILED on the axe step (the contrast finding above); after the fix axe passes over both desktop scenarios and every handbook scenario locally. Bite-check: with the centring rule removed, `offCentre` reports −230px for both boxes in both desktop scenarios and the gate fails them. Test Command is `manual`: S220 is written for the operator; R5 touches no server file, so no editor-suite scenario applies. Nothing ran in a deployed project.
REGRESSION RISKS:
- On a wide screen the column moves right; a reader used to it at the left edge finds it centred. The 610px prose measure inside the 900px column is unchanged, so the text sits left of the column's centre (tables still fill it).
- The band's rows are padded by a percentage of the band; a future row added to `.kb-man-top` outside these three selectors keeps the old left padding (the R5 pin names the three).
- R5(a) is unresolved: the operator's report stands until FO-26-48 is answered.
INVARIANTS AT RISK: None — g72 respected (measured, not eyeballed); the reader's shared partial is untouched (HB1.1a/HB1.1b contracts); HBR2's "the app dresses the reader on its own side" kept. New: INV-467.
NET SCORE: 1 production fix (the dark banner's contrast — live for every dark-mode reader of a chapter page) − 0 new failure modes = +1 (R5 itself an operator request, scored as new capability under the 26post convention)

OPERATOR ACTIONS / DEPLOY:
- Answer FO-26-48: which address Team Tools is opened from (the /dev test URL or /exec) and what the `WEB_APP_URL` Script Property holds | BLOCKS DEPLOY: N
- Walk S220 after the deploy | BLOCKS DEPLOY: N
Deploy: handbook app — `npm run handbook:push` + Deploy → Manage deployments → New version. Team Tools: N/A — no web-app/ file changed.

(Not complete in production until blocking operator actions are done AND the deploy step is confirmed.)

FOLLOW-ON ITEMS:
- FO-26-48 | web-app/61_forms.js: normalizeWebAppExecUrl_ + script_core.html popOutCurrentView — the pop-out rewrites /dev to /exec and prefers WEB_APP_URL, so a /dev window pops out onto the last versioned deployment; the likely cause of the drawer's missing images and slideshows | → decision (which URL the operator works from; then pop out onto the deployment the window runs, or a notice when the pop-out's build differs from its opener's)

DOCUMENTATION UPDATES NEEDED:
- None outstanding — done in this session: docs/design-decisions.md (`p26-r5`), the CLAUDE.md decisions index, docs/handbook-app.md (the reader), docs/operator-log.md (2026-12-02 R5), docs/test-harness-log.md (R5), test/visual/README.md (`offCentre`, `DESKTOP`), .cycle/config.md (INV-467, S220), the running-totals block. STATE's FO-26-45..47, which R4's checkpoint had written under Decisions, were moved to Open follow-on items.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
