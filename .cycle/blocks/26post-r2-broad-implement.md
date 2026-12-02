---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: R2 (operator requests, 2026-12-01 — not scan findings; the Spanish Inbox): (a) a manager marks a request resolved on behalf of another team member; (b) the expand control made clear and separate from Open in Gmail; (c) the assignment email carries the request's details (reverses part of 22post C-8); (d) bulk assign, one email per assignee; (e) per-agent response-time figures; (f) the Dashboard Spanish card shows the rep's share against the team's even split
New capabilities (G/ST): None from the scan's expansion plan — (a), (d), (e) and (f) are new capability the operator asked for; (b) and (c) change existing behaviour
Files modified: web-app/51_spanish.js, web-app/00_config.js, web-app/metrics/script_metrics.html, web-app/tc/script_clock.html, web-app/styles.html, handbook-app/styles.html (the derived copy), test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js, CLAUDE.md, docs/design-decisions.md, docs/gotchas.md, docs/operator-state.md, docs/operator-log.md, docs/modules.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md
Estimate: L (~12 h) — recorded in STATE and pushed (8ce8951) before the first edit
Actual: ~8 h

CHANGES:
R2a | web-app/51_spanish.js | `spanishResolveActor_(emp, forWho, members, names)` (pure): the caller by default; a manager may name a configured member, who is credited (ResolvedBy) while the manager is recorded as EnteredBy; a non-manager or non-member is refused. `resolveSpanishThread` and `resolveSpanishThreads` take a fourth argument `forWho`, check it before any Gmail read, write the member as ResolvedBy and the manager in a new trailing EnteredBy column (the header self-heals; the readers still take four columns), name the member in the reply on the thread, and add `for=<member>` to the PHI-free audit row. `spanishRosterNames_` (roster names by address, best-effort).
R2a | web-app/metrics/script_metrics.html | The resolve dialog gains a "Resolved by" choice for a manager (Me, then each other member — `spanishResolveForOptions_`); the pick rides both calls, is kept with the rest of a failed attempt (F41), and the toast says "Marked resolved for <name>".
R2b | web-app/metrics/script_metrics.html, web-app/styles.html | The expand toggle shows its words with the chevron ("Show the full request" / "Collapse the request"), from one helper (`spanishToggleInner_`) for the card and every state change, on its own row directly under the request; Open in Gmail stays in the actions row.
R2c | web-app/51_spanish.js, web-app/00_config.js | `spanishAssignEmail_(count, actorName, url, details, fmtWhen)` lists each request — from, when, subject, the start of the text, Open in Gmail — at most `SPANISH_ASSIGN_DETAIL_MAX` (10), then how many more; every value `esc_`'d; the subject stays a count. `spanishNotifyAssignees_` passes details only for an assignee inside the org's domains; anyone else gets the count-only email. Details come from `spanishRequestDetail_` (a thread: the card's message, the caller for a voicemail) or `spanishDetailFromPending_` (a pending card, for auto-assign) — one shape. `spanishAssignNotices_` keeps each assignee's thread ids. The single claim/assign and the auto-assign pass their details.
R2d | web-app/51_spanish.js | `assignSpanishThreads(threadIds, assignee)`: the caller checked first; over the bulk cap refused whole; every thread fetched, scope-guarded, given its claim floor and described before ONE lock, ONE claims read and ONE `appendRowsSafe_`; a teammate's live claim refuses a member and is taken over by a manager; a thread it cannot read is named in `failed`; ONE email to the assignee for the lot, after the lock; the previous owners' Needs-you lists refresh; a PHI-free audit row (counts and ids).
R2d | web-app/metrics/script_metrics.html | The selection bar gains "Assign selected to…" + Assign for a manager (`spanishBulkAssignOptions_`) and "Claim selected" for a member; `bulkBusy` names the action in flight and both bulk buttons wait on it; assigned requests take their claim and leave the selection, failed ones stay selected and are named (`spanishBulkAssignText_`).
R2e | web-app/metrics/script_metrics.html | `spanishResolverShares_` keeps each member's reply times (business minutes, request → their reply; a manual resolve counted, never timed) and ships `medianMin` by the server's `medianWhole_` rule (`spanishMedianWhole_`); the share chart shows "median reply" on every row for a manager and on the caller's own row for a member.
R2f | web-app/51_spanish.js | `getSpanishInboxStats` counts resolved requests per member (`byResolver`, by the chart's rule — `spanishResolverCount_`), ships the members, bumps its cache key to v6, and adds `self` outside the shared cache entry.
R2f | web-app/metrics/script_metrics.html, web-app/tc/script_clock.html | `spanishMyShare_` / `spanishMyShareText_` (the chart's rows and even split, `spanishEvenPct_`); the Dashboard card draws "Your share · 7d: N of M resolved (P%) · even split ≈ E%" in both its forms, typeof-guarded across partials; nothing when there is no share to state.
R2 | test/client/run.js, test/client/dom/runDom.js, test/visual/mock.js | 7 new pure tests and 4 DOM drives ("R2"); the older pins that described the old shapes were brought up to them (C-8, N3-SP, SP1, F41, the resolve and auto-assign sandboxes, two DOM call-argument checks); mock fixtures for `assignSpanishThreads` and the stats' new fields.

TEST RESULTS: passed.
- Pure harness 1875 / 1875. DOM harness 526 / 526 (the full run before the last two tightened assertions read 525/526 — a call-argument check in an older drive, fixed; the R2 subset and that drive were re-run after). `lint:server` clean; split manifest current; `handbook-sync --check` clean (styles.html re-synced); `counts.mjs --check` and `cycle-closeout.mjs --check` in step. CI green on c7005e9 (client-tests, visual-layout).
- Bite-checks: 56 mutations, all bite; 54 on the first run. The two that did not were weak checks in the new tests — the failed-email wording was never asserted, and the toggle's words were read through textContent, which cannot see a hidden label. Both tests were tightened (faa4123) and both mutations then bit.
- Test Command is `manual`. Scenario walk, by reading and the driven tests only — nothing ran in a deployed project:
  - S216 (new): every step PASS as driven in the harnesses; NOT RUN against a real inbox.
  - S121 (assignment notices): its Expected amended — the email now lists each request; the rest PASS as driven (one email per assignee, never the actor, after the lock).
  - Resolve scenarios (SP1, F11, Batch C bulk resolve): PASS — the drives were updated for the fourth argument and still assert every earlier rule.
  - The share chart and stats scenarios (F-34, N3-SP, SP-2): PASS — counts unchanged, manual resolves still untimed.
  - Dashboard Spanish card: PASS in both forms.

REGRESSION RISKS:
- The assignment email now carries patient-identifying text. It goes only to org addresses, but `MAIL_BCC_ALL` (if set) receives the same body.
- The Gmail link in the email is the deploying mailbox's permalink — the same link the app's Open in Gmail button uses. Whether it opens for the assignee depends on their access to that mailbox, as it always has in the app.
- Resolved-by credits a member for a resolve they did not press. The EnteredBy column and the audit row keep who did; the share chart shows the member.
- The stats cache key moved to v6: the first load after the deploy reads Gmail once (as every key bump has).
- An older client calling `resolveSpanishThread` with three arguments resolves as itself — unchanged behaviour.

INVARIANTS AT RISK:
- INV-309 — its "no request content" clause was reversed by the operator; the invariant is amended (details only to org addresses; never the actor; one per assignee per action; subject a count).
- INV-187 (a manual resolve is counted, never timed) — the share chart now reads a duration, but only for a reply; pinned (N3-SP updated, R2 page test).
- INV-85 (a cached aggregate must not outlive its shape) — the stats key bumped to v6.
- New: INV-463.

NET SCORE: 1 − 0 = 1
- R2b: (a) YES — the operator found the expand control unclear in use. (b) NO.
- R2c: (a) NO — a change of decision, not a defect. (b) NO new failure mode beyond the regression risk named (PHI now in an internal email, by the operator's decision).
- R2a, R2d, R2e, R2f: (a) NO — new capability. (b) NO.

OPERATOR ACTIONS / DEPLOY:
- Deploy Team Tools: `clasp push -f`, then a New version | BLOCKS DEPLOY: N (it IS the deploy)
- Re-push the handbook app when convenient (`npm run handbook:push`) — its copied stylesheet changed; nothing visible changes there | BLOCKS DEPLOY: N
- Tell the Spanish team that assignment emails now include the request's details | BLOCKS DEPLOY: N
- Nothing to set: the `SpanishManualResolved` tab gains its EnteredBy column on its next write | BLOCKS DEPLOY: N
Deploy: web-app — `clasp push -f` + a New version in the Apps Script editor. handbook-app — `npm run handbook:push` (optional; copy only).

(Not complete in production until the deploy step is confirmed. On `claude/loving-rubin-90vdtu` only — not on `main`, no pull request open.)

FOLLOW-ON ITEMS:
- FO-26-36 | web-app/51_spanish.js — "response time for agents for tasks" was read as request → the member's reply (the team figure's basis). Assignment → resolution time for ASSIGNED requests is not measured | → decision (is time from assignment wanted too?)
- FO-26-37 | web-app/51_spanish.js: getSpanishInboxResolved — every member's page receives every resolved row with its resolver and time; the chart now draws other members' reply times only for a manager, but that is a display choice, not a gate | → decision (should a member's endpoint strip other members' times?)
- FO-26-38 | web-app/Tests.js — no editor test runs resolve-for, bulk assign or the detailed assignment email against a real sheet and mailbox | → next audit
- FO-26-39 | web-app/metrics/script_metrics.html — the per-card Assign select still emails per request; a manager assigning several one at a time sends several emails (bulk assign is the one-email path) | → won't do (the per-card action is one request by design; the bulk bar is the consolidated path the operator asked for)

DOCUMENTATION UPDATES NEEDED:
- None — done in this session: CLAUDE.md (the C-8 decision link text, the R2 decision link, the g36 index line, the operator inventory, the running totals), docs/design-decisions.md (C-8 amended, `p26-r2`), docs/gotchas.md (g36 amended), docs/operator-state.md (`operator-spanish-inbox-r2-26post`), docs/operator-log.md, docs/modules.md, docs/test-harness-log.md, .cycle/config.md (INV-309 amended, INV-463, S121 amended, S216).
---END BROAD SCAN IMPLEMENTATION SUMMARY---
