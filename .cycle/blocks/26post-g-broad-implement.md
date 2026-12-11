---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: FO-26-114 — the external composer's price-picker code / effective line read larger than the item's name (`.cn-oop-row-eff` unsized; O1 had sized it only inside the OOP Order picker)
New capabilities (G/ST): 26post G (operator 2026-12-10) — the first use of a window last used on an earlier day opens with a "New day" card: the clock-in status read fresh for everyone, and Start my day, which starts the day's activity from that click and reloads the app
Files modified: web-app/script_core.html, web-app/styles.html, web-app/cn/script_callnotes.html, handbook-app/styles.html (synced copy), test/client/run.js, test/client/dom/runDom.js, test/visual/shoot.mjs, .cycle/config.md, .cycle/STATE.md, CLAUDE.md, docs/design-decisions.md, docs/modules.md, docs/operator-log.md
Estimate: M (~4 h)
Actual: ~2 h

CHANGES:
G | web-app/script_core.html | NEWDAY state + newDayInit_ (from presenceBind_: this window's last use is now; visibility and focus checks); PURE newDayDue_ (a new rep-local day AND NEWDAY_IDLE_MS = 4 h idle — a shift across midnight never qualifies); newDayOnGesture_ asked FIRST by presenceOnGesture_ (a gesture behind the card is neither counted nor pinged); newDayOpen_ (ensureOverlay above the floating panels, a close hook that refuses, a fresh getEmployeeState); PURE newDayStatus_ (not clocked in / clocked in since the first clock-in / on lunch / clocked out; ADP-kept hours; a day off; a failed read) and newDayDayText_; newDayHtml_/newDayPaint_; newDayUnsaved_ (the page's leave guard + any open editor overlay with typed work); newDayStart_ (asks first when work is unsaved; one recordPresence from the click, then reloadApp_ once, on the answer or after 4 s); beforeunload does not ask again after Start my day
G | web-app/styles.html | .nd-modal, .nd-kicker, .nd-lead, .nd-status (is-good / is-warn)
FO-26-114 | web-app/cn/script_callnotes.html | `.cn-oop-row-eff` carries font-size 11.5px on its base rule; the `.cn-oopo-search` copy removed
tests | test/client/run.js, dom/runDom.js, visual/shoot.mjs | pure pins (the due rule incl. the midnight-shift guard, the day text, the clock line, the presence order; FO-26-114's one rule); FT1's "one writer" of the above-panels layer now names its two writers (the copy dialog and the card); a DOM drive of the whole flow; scenarios newday-light-wide, newday-dark-mobile

TEST RESULTS: pure 1986/1986, DOM 561/561 (the Test Command is `manual`). lint:server, handbook-sync --check, counts --check, cycle-closeout --check clean. Bites — the idle half dropped, the gesture counted behind the card (pure and DOM), the card closable, a double reload, unsaved work not asked, ADP-kept hours read as not clocked in, FO-26-114's size removed — all BITE (one mutation first failed to apply through my own quoting and was re-run). Visual: newday-light-wide, newday-dark-mobile and cn-ext-oop-picture-light-wide 0 overflow, no page errors. Regression scenarios: S254 PASS by drive; the presence / activity pins (AC1, F29, F30, FS3) PASS — a gesture outside the card counts exactly as before; S253 (the composer picker) PASS.
REGRESSION RISKS: a window idle four hours that crosses into a new day now needs one click before it can be used — a wall-mounted Dashboard included. Each open window (the main one and a pop-out) shows its own card. A rep who starts work in a window opened today and idles four hours past their midnight (a night worker on a break that long) would see the card — by design, the same rule.
INVARIANTS AT RISK: INV-145 (a close hook may refuse — the card uses that); the presence beacon's rule (a gesture is the one signal a left-open window cannot fake) — strengthened, a stale window's gesture is now held until the person confirms. None broken.
NET SCORE: 1 − 0 = 1 (FO-26-114 a visible defect live since O1; G a new capability)

OPERATOR ACTIONS / DEPLOY:
- None | BLOCKS DEPLOY: N
Deploy: Team Tools — `npm run push:prod` (or `clasp push -f` in web-app/), then Deploy → Manage deployments → Edit → New version; the handbook app's styles copy changed — `npm run handbook:push` when the handbook is next deployed

FOLLOW-ON ITEMS:
None

DOCUMENTATION UPDATES NEEDED:
- None — design-decisions (p26-g, with FO-26-114) and its CLAUDE.md index link, operator-log, modules, INV-522 and S254 written in this batch
---END BROAD SCAN IMPLEMENTATION SUMMARY---
