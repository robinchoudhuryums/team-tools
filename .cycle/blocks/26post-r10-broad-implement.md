---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: operator request 2026-12-04 — the handbook's review-PDF script could not find the pre-installed Chromium in the web container (it looked for chrome-linux/ only; the container has chrome-linux64/)
New capabilities (G/ST): None
Files modified: manual/chromium_path.py (new), manual/make_review_pdfs.py, manual/validate_render.py, manual/check_svg_fit.py, manual/rasterize_diagrams.py, manual/packet_diagrams.py, .github/workflows/client-tests.yml, manual/README.md, .cycle/STATE.md
Estimate: S (~1 h)
Actual: ~0.75 h

CHANGES:
R10 | manual/chromium_path.py | ONE resolver, the Python twin of test/visual/chromium-path.cjs (F74): CHROMIUM_PATH → CHROMIUM (make_review_pdfs.py's old override, kept) → the newest chromium-<build> under PLAYWRIGHT_BROWSERS_PATH then /opt/pw-browsers, chrome-linux64/ before chrome-linux/, numeric build order → None (Playwright's own download). launch(p) uses an explicit override first, else Playwright's own browser, else the resolved one. --check drives every branch and fails any script in manual/ that calls chromium.launch( itself or names a chrome-linux directory
R10 | manual/make_review_pdfs.py | its own chromium() (chrome-linux/ only) removed; launches through chromium_path.launch
R10 | manual/validate_render.py, check_svg_fit.py, rasterize_diagrams.py, packet_diagrams.py | bare p.chromium.launch() (no fallback at all) → chromium_path.launch(p)
R10 | .github/workflows/client-tests.yml | `python chromium_path.py --check` in the handbook build step
R10 | manual/README.md | a row for chromium_path.py

TEST RESULTS: chromium_path --check passes (5 launching scripts found); with no override set, make_review_pdfs.py printed the full handbook and every chapter PDF (0 blank pages), validate_render.py and check_svg_fit.py ran clean; pure harness 1906 passed, 0 failed; counts --check agrees. Test Command manual — no regression scenario covers the manual's build scripts.
REGRESSION RISKS: where Playwright's own browser is installed (CI) nothing changes — it is tried first; an explicit CHROMIUM / CHROMIUM_PATH is now used without trying Playwright's own first (it was a fallback for make_review_pdfs.py before), which is what an override means.
INVARIANTS AT RISK: None
NET SCORE: 1 production fix (the review PDFs could not be printed in the web container without a hand-set override) − 0 new failure modes = +1

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: N/A — local build tooling, not deployed

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None (manual/README.md updated in this batch)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
