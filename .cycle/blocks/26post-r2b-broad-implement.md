---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented: R2b (operator request 2026-12-01, planned as "a spike first" — not a scan finding): the Spanish assignment notice as a message on the request's own email thread, so the assignee answers from the conversation and Team Tools resolves it from their reply; and the assignment email says how a request is answered. Also FO-26-37 (operator decision 2026-12-02, committed separately, 3896f99): other members' reply times sent to managers only.
New capabilities (G/ST): None from the scan's expansion plan. R2b is new capability the operator asked for, built behind the toggle `spanishAssignOnThread` (off) so it can be tried on real mail first.
Files modified: web-app/51_spanish.js, web-app/00_config.js, web-app/metrics/script_metrics.html, test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, CLAUDE.md, docs/design-decisions.md, docs/gotchas.md, docs/operator-state.md, docs/operator-log.md, docs/modules.md, docs/test-harness-log.md, .cycle/config.md, .cycle/STATE.md
Estimate: M (~6 h) — recorded in STATE and pushed (79c8218) before the first edit (FO-26-37: S (~1 h))
Actual: ~4 h (FO-26-37: ~0.5 h)

CHANGES:
FO-26-37 | web-app/51_spanish.js, web-app/metrics/script_metrics.html | `spanishResolvedTimesFor_` — the resolved list sends a non-manager their own reply times only; every other row's minutes are nulled and it is marked `timeHidden`; the card reads "resolved", titled "Another member's reply time is shown to managers only". A manager is sent all.
R2b | web-app/00_config.js | `SPANISH_ASSIGN_NOTICE_LEAD` / `_MARKER`; the toggle `spanishAssignOnThread` (server scope, default off).
R2b | web-app/51_spanish.js | `spanishIsAppNotice_` (the note is known by how it OPENS — the F3 rule). `spanishThreadRoles_` turns a would-be answer that is the note into `other` (the body is read only for a would-be answer), and the requester branch counts the note as no request; `spanishThreadLatestMs_` and `spanishThreadBodyMessage_` skip it. Without this, a deploying account that is a member — or any thread with no member list — closed the request the moment it was assigned.
R2b | web-app/51_spanish.js | `spanishThreadNoticeParts_` (the words: who it is assigned to and by whom; Reply all on the conversation resolves it; a voicemail is called back), `spanishMimeWord_` and `spanishThreadNoticeRaw_` (an RFC 2822 message: To the assignee only, Reply-To the requester and the inbox, the request's subject with "Re:", In-Reply-To and References, the BCC list, base64 parts; no header value can carry a line break), `spanishSendAssignOnThread_` (Gmail's web API — the QA-R1 route — with the request's threadId; it answers the message a reply answers: the latest request, the newest voicemail; never throws; 'nomsgid' / 'refused' / 'failed').
R2b | web-app/51_spanish.js | `spanishNotifyAll_`: the toggle off — the R2 summary email for everything; on — a note on each request's thread for an assignee inside the org, and ONE summary email for whatever could not take one (an outside address, no thread, a refusal, a throw); the actor is never told. The single claim/assign, bulk assign and auto-assign call it, handing over the threads they read; each returns `onThread`.
R2b | web-app/51_spanish.js | The R2 summary email now says how a request is answered: Reply all on its original email reaches the requester and the Spanish inbox and resolves it; a voicemail is called back and marked resolved.
R2b | web-app/metrics/script_metrics.html | The assign toast says "— a note on its email thread"; the bulk bar's says "a note on each request's email thread" or how many went on threads and that one email took the rest.
R2b | test/client/run.js, test/client/dom/runDom.js | 7 pure tests ("R2b") and 1 DOM drive; FO-26-37's pin; the shared sandboxes (`b13CourtesySrc_`, `sp1Consts_`, a hoisted `r2bNoticeSrc_()`) carry the notice helper; older pins brought to `spanishNotifyAll_` (C-8 source, SP-3+SP-4, SP1 auto-assign, R2 bulk assign) and to the resolved list's manager rule (SP-2, N3-SP).

TEST RESULTS: passed.
- Pure harness 1883 / 1883. DOM harness 527 / 527. `lint:server` clean; manifest current; `handbook-sync --check` clean; `counts --check` and `cycle-closeout --check` in step. CI green on 92a9ee9 (client-tests, visual-layout).
- Bite-checks: 33 mutations, all bite; 32 on the first run. The one that did not (`r01`, the header-injection guard) was a weak test — it injected a line break only into the subject, which `spanishMimeWord_` also cleans; a Reply-To injection was added (204a498) and it bit.
- Test Command is `manual`. Scenario walk, by reading and the driven tests only — no note was sent through the real API:
  - S217 (new): every step's server and page behaviour PASS as driven; whether a member's mail program files the note in their copy of the conversation, and the Reply all resolving it end to end, are NOT RUN — they are the trial S217 asks of the operator.
  - S121, S216 (assignment, bulk assign): PASS with the toggle off (the default) — the R2 email, now with the "how to answer" line.
  - SP-2 / F-34 / M5 / F3 / F10 / F11 walk scenarios: PASS — every earlier role rule unchanged; the note is neutral.

REGRESSION RISKS:
- The thread walk now reads the body of every message that would otherwise be an answer (a member's reply) — one more Gmail call per such message on every Spanish read. Usually one per answered thread.
- With the toggle on, a bulk assign of N email requests sends N notes (one per conversation), not one email — by design (see the decision).
- The note's Reply-To is read from the request's own headers. A requester whose Reply-To points somewhere unusual is answered there — the same address a Reply all on the request would reach.
- The scheduled auto-assign runs as the trigger's installer: unless that is the deploying account, its notes are refused (the thread is in another mailbox) and fall back to the email.
- FO-26-37: a member's Resolved list no longer shows other members' times.

INVARIANTS AT RISK:
- INV-309 / INV-463 (one email per assignee per action) — still true with the toggle off; with it on, each request gets its own note on its own thread. Recorded in INV-464.
- The F3 / F10 / F11 walk rules (g159) — the note is a new neutral message kind; every earlier role pin passes.
- New: INV-464; INV-463 gains clause (6) for FO-26-37.

NET SCORE: 0 − 0 = 0
- R2b: (a) NO — new capability. (b) NO new failure mode found; the walk change closes the one it would have opened (a note answering its own request).
- FO-26-37: (a) NO — an operator decision on visibility. (b) NO.

OPERATOR ACTIONS / DEPLOY:
- Deploy Team Tools: `clasp push -f`, then a New version | BLOCKS DEPLOY: N (it IS the deploy)
- To try R2b: turn on Manage → Admin → Config → Feature toggles → "Spanish assignment note on the request's thread", then walk S217 on ONE test request before using it for the team | BLOCKS DEPLOY: N
- Nothing to set otherwise; the Gmail API under Services is already on (QA-R1) | BLOCKS DEPLOY: N
Deploy: web-app — `clasp push -f` + a New version in the Apps Script editor. handbook-app — not touched.

(Not complete in production until the deploy step is confirmed. On `claude/loving-rubin-90vdtu` only — not on `main`, no pull request open.)

FOLLOW-ON ITEMS:
- FO-26-40 | web-app/51_spanish.js: autoAssignSpanishThreadsScheduled — the scheduled run's notes are refused unless the trigger's installer is the deploying account, and fall back to the email | → decision (install the triggers as the deploying account — FO-26-25 asks the same — or accept the email for scheduled runs)
- FO-26-41 | web-app/Tests.js — no editor test sends a note through the real API or checks how a member's mailbox files it | → next audit
- FO-26-42 | web-app/51_spanish.js — with the toggle on, a bulk assign sends one note per request rather than one email | → decision (keep per-request notes, or notes for single assigns only and the email for bulk)

DOCUMENTATION UPDATES NEEDED:
- None — done in this session: CLAUDE.md (the g159 index line, the R2b decision link, the operator inventory, the running totals), docs/design-decisions.md (`p26-r2b`; `p26-r2` amended for FO-26-37), docs/gotchas.md (g159 amended), docs/operator-state.md (the R2 entry gains R2b), docs/operator-log.md, docs/modules.md, docs/test-harness-log.md, .cycle/config.md (INV-463 (6), INV-464, S217).
---END BROAD SCAN IMPLEMENTATION SUMMARY---
