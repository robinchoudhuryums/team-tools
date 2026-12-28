---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-28-83 (a drawer open on a phone was reported as BOTTOM SAME AS MAIN)
New capabilities (G/ST): None
Files modified: test/visual/ci-gate.cjs, README.md; test/client/run.js; docs/test-harness-log.md; .cycle/STATE.md
Estimate: S (~0.5 h)
Actual: S (~0.3 h)

CHANGES:
FO-28-83 | test/visual/ci-gate.cjs | scrollToBottom: an open dialog with no scroller of its own, and an opaque box over every edge of the window, returns null (no second shot) instead of scrolling the page it hides. The follow-on's guess was wrong: the overlay's own scroller was already asked first; this drawer has none, because it fits

TEST RESULTS: passed — Node suite, and the visual CI gate. Old and new were asked on the same page over all 172 small-screen scenarios: only coaching-praise-badge-dark-mobile differs, and its old second shot was byte for byte the first. Seven deliberate breaks, all caught (one, the bottom edge, only after a case was added for it)
Scenario walk: NOT APPLICABLE — test tooling only, nothing deployed
REGRESSION RISKS: None found. A see-through backdrop, or a dialog that leaves any edge of the page in view, still gets the page scrolled
INVARIANTS AT RISK: None
NET SCORE: 0 production fixes − 0 new failure modes = 0

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: N/A — test tooling, never deployed

FOLLOW-ON ITEMS: None

DOCUMENTATION UPDATES NEEDED:
- None (made with the change)
---END BROAD SCAN IMPLEMENTATION SUMMARY---
