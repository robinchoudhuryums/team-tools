---BROAD SCAN IMPLEMENTATION SUMMARY---
Findings implemented:
- F52 (Low; FO-26-19, FO-26-26, FO-26-27, FO-26-28): five small QA items.
  - (a) The same file begun twice is now ONE recording.
  - (b) Who took calls now counts the Outbound Calls tab. A recording nobody is suggested for says why.
  - (c) An upload run ends on a toast about what THAT run did.
  - (d) The timeline stays hidden until the audio gives a length.
  - (e) Sorting by Recording now sorts by the name shown.
- F59 (Low): a quiz carries a version. A sitting whose quiz changed meanwhile is refused, not graded against the new questions. This holds in Team Tools and in the handbook app.
- F57 (Low): three intake image items.
  - (a) An image still being read when the form moves to another patient is dropped.
  - (b) A send carries exactly the images its preview showed.
  - (c) The store and audit rows count the images actually inlined.
- F58 (Low): the intake note-draft dialog now says only what happened. Its copy line is written by the copy's own answer.
- FO-28-62 (operator's answer, 2026-12-17): the HR store's "never purged" now says that a template is not a document.

New capabilities (G/ST): None

Files modified: .cycle/STATE.md, .cycle/config.md, CLAUDE.md, docs/operator-state.md, web-app/00_config.js, web-app/60_intake.js, web-app/80_training.js, web-app/81_empdocs.js, web-app/90_qa.js, web-app/intake/script_intake.html, web-app/qa/script_qa.html, web-app/script_core.html, web-app/train/script_training.html, handbook-app/Quiz.js, handbook-app/script_handbook.html, handbook-app/kb_shared.js and handbook-app/shell_shared.html (both derived, rewritten by `handbook-sync`), test/client/run.js, test/client/dom/runDom.js, test/client/server-split-manifest.json, test/visual/mock.js
Estimate: M (~8.5 h). This is the scan plan's figure plus a few minutes for FO-28-62, written in STATE.md before the first edit.
Actual: about 0.5 h by the clock in this session up to the code commit (`9d9ab8d`), plus about 30 minutes of unattended bite-checks. The batch spanned a context compaction, so the figure is approximate. It is well under the estimate; each item was a small change to a path that was already pinned.

CHANGES:
F52 | web-app/90_qa.js, web-app/qa/script_qa.html, test/visual/mock.js |
- (a) Duplicates.
  - The pure helper `qaUploadDuplicateOf_(rows, name, size, selfId)` finds a live row (not deleted) with the same name and size, other than the upload's own.
  - `qaUploadBegin` uses the helper, so begin is unchanged.
  - `qaUploadFinish` reads the whole index under the lock. If its own id is there it answers `already`, as before. If another row matches, it answers `{success, duplicate: true, fileId: <that row>}` and writes nothing.
  - The losing upload's stored pieces are left for the abandoned-upload sweep (`QA_UPLOAD_ABANDON_DAYS`).
  - The page counts such an item as "already in the queue".
- (b) Outbound calls and the "why".
  - `qaActiveDaysFor_` also reads `CONFIG.CDR_OUTBOUND_TAB`: header via `cdrOutboundColumns_` (g121), then a `cdrDqeWindowSpan_` span on its date column (g125), then `qaActiveOutboundByDay_` into the same `byDay`. The read is best-effort.
  - An absent or unreadable outbound tab leaves `outbound: false`. It never fails the DQE answer, and it never empties a suggestion.
  - The cache key moved to `qa_active_v2_`, and the cache carries `outbound`.
  - `qaReportDays_` records which days the DQE rows hold at all (`seen`).
  - `qaNoSuggestWhy_` names the reason nobody is suggested:
    - `noTime`: the file name has no call time.
    - `old`: before the read window.
    - `notYet`: the report has no row for that day.
    - `none`: nobody listed took calls.
    - `several`: more than one listed person took calls.
  - Each group counts its reasons (`why: {}`), and each recording carries its own.
  - The page writes "Nobody is suggested: the call report holds nothing for that day yet — it is read in each morning" (or the other reasons, with a count each when they differ). It adds that only inbound calls were counted when the outbound tab could not be read.
  - A suggested group's basis says "inbound calls" in that case.
  - `qaSuggestAgent_` and the group builder share `qaAgentHits_`.
  - The visual fixture's unsuggested group and recording carry `why`.
- (c) The end-of-run toast. `qaUploadRun_` marks the items already on the list as `prior` and tallies only this run's items. The pure `qaUploadEndToast_` returns:
  - "No recordings added" with tone info when nothing was added.
  - A count for each of: already in the queue, skipped, not added.
  - "— see the list" and tone warn when anything was skipped or failed.
- (d) The timeline. Its host is drawn `hidden`, and `qaRenderTimeline_` sets `host.hidden = !(dur > 0)`. `.qa-timeline` sets no `display`, so `hidden` wins (g73).
- (e) Sorting. `qaSortedItems_`'s `name` key is `qaRecName_(r).toLowerCase()`, the label shown in the row.

F59 | web-app/80_training.js, web-app/00_config.js, web-app/train/script_training.html, handbook-app/Quiz.js, handbook-app/script_handbook.html |
- `quizVersion_(questions, passPct)` is the first 16 hex characters of an MD5 over `{q, p}`. A changed answer key, question, option or pass mark is a new version.
- `trainReadQuizzes_`, the rep's stripped quiz and `hbGetQuiz` ship `version`.
- The pure `quizVersionRefusal_(sat, now)` returns `''` for a match or an empty version. An empty version is a page opened before the deploy, which is graded as before. Anything else returns `QUIZ_CHANGED_REFUSAL`.
- `submitQuizAttempt(quizId, answers, version)` checks it BEFORE the lock and answers `{success: false, changed: true, error}`. Nothing is appended, and the attempt limit is not touched.
- `hbSubmitQuiz` checks it before the answer-count check (whose "reload it" would hide the reason) and before `hbWindowCount_` (so a refusal uses none of the per-reader limit).
- Both pages send `quiz.version`. On `changed`, each shows a sticky warning and reopens the current quiz.
- Past versions are not stored, so a changed sitting is refused rather than graded against the version it started (see Decisions).

F57 | web-app/intake/script_intake.html, web-app/60_intake.js |
- (a) Late images. `intakeResetFormSubject_`, the ONE reset helper (g173), bumps `subjectSeq`. `intakeProcessImage_` captures the sequence before the read, and its `keep` callback drops the image when the sequence has moved.
- (b) Images and the preview.
  - `intakePasteImage_` refuses a paste while the preview is open for that form (`intakePreviewOpenFor_`) and says so.
  - The preview keeps a copy of its images.
  - `intakeAcctSend_` refuses with a toast when `!intakeSameImages_(st.images, images)`. That covers an image added or removed behind the preview by any path.
- (c) The image count.
  - `intakeDecodeImages_` returns `count`, the images actually inlined.
  - `intakeSendAcct_` writes that count to the submission row and the `IntakeSent` audit (`images=`), and returns `imagesSent` and `imagesOffered`.
  - The page warns with `intakeImagesMissedText_` ("2 of the 3 insurance card images could not be attached to the email — send them separately") when fewer went than were offered.

F58 | web-app/intake/script_intake.html, web-app/script_core.html (+ handbook-app/shell_shared.html, derived) |
- `copyWithFeedback_` takes an optional `done(ok)` and calls it with the copy's real outcome (g76); every other caller is unchanged.
- `intakeAutoLogNote_` shows the dialog FIRST and then copies, so the dialog's `#intk-note-copy` status line (role=status) can hear the answer: "Copied to your clipboard", or "Not copied — the browser refused the clipboard; copy it from the box above".
- The fixed text "copied to your clipboard, and added to your Call Notes history" is gone. The intro reads "A note was drafted from this … submission", and the title is "Note drafted for the CRM".
- The Call Notes save keeps its own status line (`intakeNoteDraftStatus_`).

FO-28-62 | CLAUDE.md, docs/operator-state.md, .cycle/config.md, web-app/81_empdocs.js |
- The storage map's HR row now reads "**never purged** (INV-122/INV-134) — a template is not a document: a manager may delete one, and every issued document keeps its own copy".
- `HR_DOCS_SS_ID`'s operator-state entry has a paragraph saying the same.
- INV-122's purge sentence is amended.
- `deleteEmpDocTemplate`'s comment says why the delete is allowed.
- No behaviour changed.

TEST RESULTS: The Test Command is `manual`.
- Pure harness: 2135 passed, 0 failed. DOM harness: 606 / 0.
- `lint:server` is clean. The split manifest is current (regenerated: 2567 declarations). `handbook-sync --check` matches. `counts.mjs --check` agrees (pure 2135, DOM 606). `cycle-closeout --check` is in step.
- Seven existing pins failed after the code change. Each was a test double or source pin that encoded the OLD behaviour, and each was updated:
  - The TRN-1 drive needed `quizVersionRefusal_` and the refusal constant.
  - `hbServer_`'s Utilities mock needed `computeDigest`; this fixed HB3.2-b, HB3.2-c, HB3.3-b, HB3.4-c and F61.
  - The QA-R2 shown-name pin was bound to the old inline duplicate check.
  - The R6 begin pin and the qa1 fixtures moved to the v2 cache key, with an Outbound tab in the CDR mock.
  - The `qa2dWho_` DOM drive now carries `why` and expects the named reason.
- New tests: eight pure tests in the section "Cycle 28 Batch 15", and two DOM drives — F57 DOM (a late image after a reset is dropped, and the next patient's is kept) and F58 DOM (the dialog's line reads "Not copied" on a refused copy and "Copied" on one that worked).
- Bite-checks: 12 mutations, ALL BITE, each scoped with `--fn`:
  - m1: the finish's duplicate branch off (`qaUploadFinish`).
  - m2: the `notYet` reason removed (`qaNoSuggestWhy_`).
  - m3: `outbound` never set true (`qaActiveDaysFor_`).
  - m4: the end toast always green (`qaUploadEndToast_`).
  - m5: the timeline never hidden (`qaRenderTimeline_`).
  - m6: the Team Tools refusal off (`submitQuizAttempt`).
  - m7: the handbook refusal off (`hbSubmitQuiz`).
  - m10: the send's preview-images check off (`intakeAcctSend_`).
  - m8 (DOM): the late-image guard removed (`intakeProcessImage_`).
  - m9 (DOM): the copy line always "copied" (`intakeAutoLogNote_`).
  - m11: the sort by the raw file name (`qaSortedItems_`).
  - m12: the page's reason text off (`qaWhoNoneText_`).
- Regression scenarios were walked by reading them against the change (editor scenarios; nothing deployed):
  - S213 recordings dropped into the app: PASS. A second drop of the same ZIP still answers at begin. Only two uploads racing past begin are now caught, at finish, as "already in the queue". The scenario's "already in the queue — not added again" text is unchanged.
  - S214 who took these calls: PASS. A suggested group reads as before. An unsuggested group now names why instead of only "nobody is suggested". The Expected should name the new line (a doc update).
  - S221 a deleted recording: PASS. `qaUploadDuplicateOf_` skips deleted rows, so "the same file dropped again joins the queue as a new recording" still holds.
  - S262 and S100 the QA queue and detail: PASS. The timeline only gains `hidden` while there is no length, and the sort only changes its key.
  - S68 Training quizzes: PASS. A sitting from a page with the current version grades exactly as before (the TRN-1 drive). A refused sitting records and counts nothing, so the retry limit steps are unchanged.
  - S176 and S183 the handbook app's quizzes and limits: PASS. A matching or empty version grades as before. A refusal is asked before the per-reader count, so it uses none of the limit.
  - S60, S144 and S147 intake account sends with card images: PASS. The images in the preview and the email are the same set as before. The stored count is now what was inlined, which is what S60 says it is.
  - S161, S178, S207 and S208 the card reader and the right patient: PASS. A reset now also drops an image still being read, in the same direction as S178's "a read interrupted by Clear … offers nothing on the new form".
  - B2 DOM, S144 and the logged note: PASS. The note is still saved to Call Notes and copied. Only the dialog's text changed, and the save line is untouched.
  - S131 and S210 blocked clipboard: PASS. `copyWithFeedback_` still opens the manual-copy dialog and shows its toast. `done` is called first and its errors are swallowed.
  - S69, S156 and S164 Employee Docs and templates: NOT APPLICABLE. No behaviour changed (FO-28-62 is wording).
  - S1/S2 editor suite: NOT APPLICABLE. It was not run (no Apps Script access from this container).
- Visual: `build.mjs`, then `shoot.mjs` on qa-queue-light-wide, -light-mobile, -dark-wide and -light-tablet, qa-detail-light-wide and -light-mobile, intake-pmd-light-wide and intake-pap-light-wide.
  - Every one read missing 0, overflow 0, runaway 0, narrowText 0, tooNarrow 0, covered 0, low contrast 0 and errors `[]`.
  - The queue's "Who took these calls?" panel reads "Nobody is suggested: more than one of them took calls then." under the unsuggested group (the fixture now carries `why`).
  - Chromium only.

REGRESSION RISKS:
- (1) A quiz edited while a rep is mid-sitting now costs that rep their typed answers. The page reopens the new questions. That is the chosen direction: the old behaviour graded the answers against questions the rep never saw.
- (2) A page opened before the deploy sends no version and is graded as before until it reloads. The deploy beacon prompts that reload.
- (3) The QA attribution read now does one more header read and one span read on the Outbound Calls tab. Both run inside the existing cache (`QA_ATTRIB_CACHE_SEC`); a v1 cache entry is ignored and expires.
- (4) A duplicate upload's pieces stay in the mailbox until the abandoned sweep, at most `QA_UPLOAD_ABANDON_DAYS` (2) days. Removing them at once would add mailbox calls inside the lock.
- (5) An intake send whose images changed behind the preview is refused with a toast and must be previewed again. A paste while the preview is open is refused, not deferred.
- (6) `copyWithFeedback_` is in a file the handbook app copies, so `shell_shared.html` changed. The deploy is two pushes.

INVARIANTS AT RISK: None broken.
- INV-121 (the answer key only on manager surfaces): `version` is a hash over the questions and key, and 16 hex characters of MD5 do not reveal which option is right.
- INV-41 (the intake preview hash): the image-free body is unchanged.
- The g129 rule (never cache a failure): the outbound read's failure only sets `outbound: false` on a DQE read that worked, and that is what is cached.
- g173 (patient state reset in one helper): the new `subjectSeq` lives in `intakeResetFormSubject_`.
- INV-122/INV-134: the sentence is amended to say what was already true; nothing in the HR store is newly deletable.
- The handbook derived-copy rule: `handbook-sync --check` matches.

NET SCORE:
- F52(a) NO (two managers in the same seconds).
- F52(b) YES. A rep who only placed calls was never suggested, and "not imported yet" read the same as a tie on every morning's recordings.
- F52(c) YES. An all-duplicate re-drop ended on a green success.
- F52(d) NO.
- F52(e) YES. Every sort by Recording ordered the raw file names.
- F59 NO (an edit during a sitting).
- F57(a) NO (suspected timing).
- F57(b) NO.
- F57(c) NO (needs an image the decoder refuses).
- F58 YES on any browser that refuses the clipboard, where the dialog claimed a copy.
- FO-28-62 NO (wording).
- Production fixes 4 − new failure modes 0 = **+4**.

OPERATOR ACTIONS / DEPLOY:
- Push and cut a new version of Team Tools (server and client files changed) | BLOCKS DEPLOY: N
- Push the handbook app (`npm run handbook:push`). Quiz.js and script_handbook.html changed (its own files), and shell_shared.html and kb_shared.js were re-derived | BLOCKS DEPLOY: N
Deploy: `npm run push:prod` then a New version in Manage deployments (web-app); `npm run handbook:push` then a New version (handbook-app)

FOLLOW-ON ITEMS:
- FO-28-64 | web-app/90_qa.js `qaUploadFinish`: a duplicate finish leaves the losing upload's stored pieces (PHI audio in the deploying mailbox) for the abandoned sweep instead of removing them at once | → won't do (the sweep removes them within `QA_UPLOAD_ABANDON_DAYS`, and removing them under the finish's lock would add mailbox calls to the one project lock)

DOCUMENTATION UPDATES NEEDED:
- docs/gotchas.md: add F52(a) to g17 (a duplicate is decided under the lock, at finish), F52(b) to g128 ("not found" vs "not read in yet"), F52(c) to g02/g53 (a toast about the run, not the list), F52(d) to g73, F57(a) to g173, F58 to g76, and F59 to g164 or a new gotcha (a sitting graded against what the page showed).
- docs/design-decisions.md: a `c28-batch-15` entry and its index line in CLAUDE.md.
- .cycle/config.md: invariants from INV-605 for the quiz version (refused before the lock, never counted), the duplicate-at-finish rule, the outbound read's best-effort direction and the named reasons, the preview's image snapshot and the inlined count, and the subject sequence. Amend S214's Expected (the reason nobody is suggested), S60's (the inlined count) and S68/S176 (an edited quiz is refused), and add S271 for this batch.
- docs/modules.md: QA (outbound calls in the suggestion, the reasons), Training and the handbook app (quiz versions), Intake (the preview's images, the copy line).
- docs/operator-log.md: a dated round note. docs/test-harness-log.md: the Batch 15 tests.
---END BROAD SCAN IMPLEMENTATION SUMMARY---
