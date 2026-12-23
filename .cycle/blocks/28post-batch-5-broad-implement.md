---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: 28post Batch 5 (the operator's plan of 2026-12-22, screenshot of 2026-12-23) — the OOP email tool's smaller fixes: no "price effective", the rep's resolution kept above the order's details, delivery-method hover text, a short delivery-area answer, missing fields marked, the payment tutorial link in the window
New capabilities (G/ST): None from the scan (operator-requested capability)
Files modified: web-app/30_callnotes.js, 70_kb.js, Tests.js, script_core.html, cn/script_callnotes.html, kb/script_kb.html; test/client/run.js, dom/runDom.js, server-split-manifest.json; test/visual/mock.js, shoot.mjs; .cycle/config.md; CLAUDE.md (the generated counts)
Estimate: M (~6 h)
Actual: M (~5 h, across two sessions of context)

CHANGES:
28post-5 | 70_kb.js | The eligibility check also gives a short answer: the distance and the limit, then one line for anything the rep must act on (close to the limit, a delivery note the check cannot read, a warehouse with no usable address, and — unless the answer is yes — a warehouse that excludes the item). For a yes, another warehouse's exclusion, the fastest route and the "either rule qualifies" note are left to the Reference lookup, whose text is unchanged
28post-5 | cn/script_callnotes.html | The window shows the answer in bold with its reasons under it, one to a line, at full width. A yes close to the limit is amber and says so. The "customer was told" tick box sits beside its words (it was drawn above them, in small capitals)
28post-5 | 30_callnotes.js | The email uses the same short answer, in HTML and in plain text, and never says "price effective"
28post-5 | 30_callnotes.js | The email's Resolution is what the rep wrote, then the order's details, one to a row; a blank detail is left out. The details used to replace the rep's words
28post-5 | cn/script_callnotes.html | An (i) beside each delivery method says what it means, on hover, Tab or tap. The words are chosen by the sheet's own column header (tech, ship, pick-up); a header it does not know has none
28post-5 | cn/script_callnotes.html | Preview marks every missing field at once: a red outline, words under it, the first one in view with the cursor. A mark goes as the rep works on its field. A blank Patient & TRX is still only a suggestion: "Go back" marks it in amber. No new stop was added
28post-5 | cn/script_callnotes.html, kb/script_kb.html, script_core.html | "Payment Processing Tutorial (handbook 10.19.3)" at the top of the OOP Order section opens that section in the Reference drawer; the order stays as it is. Escape inside the drawer closes the drawer, not the window. The email never carries the link
28post-5 | Tests.js, mock.js, shoot.mjs | The resolution-text editor tests follow the new rows; seven visual scenarios

TEST RESULTS: passed — Node 2170, DOM 621, server lint, cycle close-out and handbook-copy checks clean; the visual CI gate passes; the new scenarios were looked at in light and dark, and so was the email drawn by the server's own code. 24 deliberate breaks: 21 caught at once, 3 showed that nothing checked "close to the limit" reaching the email; pins added, all 24 caught
Scenario walk (Test Command is manual; no deployed instance is reachable from here, so nothing was walked in a live project): the OOP Order, eligibility-lookup, composer and Close Order scenarios overlap the changed files; the steps a harness can drive are driven, and the rest are NOT APPLICABLE without a deployment. S278 is new and not walked. The editor suite was not run
REGRESSION RISKS: (1) A page opened before the deploy keeps the old window; its longer delivery-area text still passes and is printed under the bold answer. (2) An OOP email's Resolution is now longer when the rep also wrote the order's details by hand. (3) The hover text is a guess at how each method works until the operator confirms it.
INVARIANTS AT RISK: None. INV-41 (the preview is what is sent) holds: one builder draws both; INV-187 / INV-208 / INV-209 hold: an undecided answer stays undecided, the price is still re-read at the send, and the verdict rules are unchanged
NET SCORE: 1 production fix (the tick box drawn apart from its words) − 0 new failure modes = 1

OPERATOR ACTIONS / DEPLOY:
- Read the three hover texts (docs in S278 and the reply of 2026-12-23) and correct any that is not how it works | BLOCKS DEPLOY: N
- Walk S278 after the deploy | BLOCKS DEPLOY: N
Deploy: `CLASP=clasp npm run push:prod`, then Deploy → Manage deployments → New version. Team Tools only; the handbook app is not changed.

FOLLOW-ON ITEMS:
- FO-28-78 | web-app/cn/script_callnotes.html + 30_callnotes.js: the EXTERNAL composer's price line, sent to customers, still ends "(price effective …)"; the operator's list named the OOP email tool, so it was left | → decision (remove it there too?)

DOCUMENTATION UPDATES NEEDED:
- docs/design-decisions.md (a 28post Batch 5 entry; the O1 and FO-28-1 entries), docs/modules.md (Call Notes: the composer, the OOP Order), docs/operator-log.md, docs/operator-state.md (OopPricing: the method headers choose the hover text), docs/test-harness-log.md
---END BROAD SCAN IMPLEMENTATION SUMMARY---
