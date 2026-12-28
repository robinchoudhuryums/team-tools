---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-11 (nothing in the repository or CI repeated the clock-shift check that found two classes of dated test)
New capabilities (G/ST): ST2, second and last part (X2 of the operator's plan of 2026-12-28) — both harnesses on moved days in CI, and the screenshot gate on a weekend
Files modified: test/client/clock-shift.js (new), test/client/moved-dates.js (new), test/client/run.js, test/visual/shot-clock.cjs, test/visual/shoot.mjs, .github/workflows/client-tests.yml, package.json; README.md, test/client/README.md, test/visual/README.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md, CLAUDE.md (generated counts)
Estimate: M (~2 h)
Actual: S (~1 h)

CHANGES:
FO-28-11 / ST2 | test/client/clock-shift.js, moved-dates.js | A preload that moves all three clocks and refuses to run unless it sees them moved; a runner that takes a day, runs both harnesses on it, and names the day and the command that repeats it when one fails
ST2 | .github/workflows/client-tests.yml, package.json | A `moved-dates` job, one per day (45 days on; the next Sunday); `npm run test:moved`
ST2 | test/visual/shot-clock.cjs, shoot.mjs, client-tests.yml | `UMS_SHOT_DATE=weekend`; the screenshot gate runs again as of that Sunday; a moved run writes to shots/<date>/ and its verdict names the day

TEST RESULTS: passed — both harnesses today, 45 days on, on the next Sunday and on 2028-02-29; the screenshot gate as of Sunday 2026-12-20. Seventeen deliberate breaks, all caught (one only after its test was corrected). A dated test planted in each real harness passed today and failed 45 days on
Scenario walk: NOT APPLICABLE — test tooling only, nothing deployed
REGRESSION RISKS: A red `moved-dates` job on a commit that touches no test means a test now 45 days from failing, or one that fails on a Sunday; the test is what needs fixing. CI runs two more jobs and one more step per push
INVARIANTS AT RISK: None. INV-628 added
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- None
Deploy: N/A — test tooling, never deployed

FOLLOW-ON ITEMS: None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
