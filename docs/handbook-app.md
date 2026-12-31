# The handbook app (`handbook-app/`)

The Policies and Procedures Handbook as its own web app, for **every employee
signed in to the company domain** — not only Team Tools' roster. It shows
exactly what Team Tools' Reference shows (the same reader, the same rules), and
it is built so it cannot drift from it. Batches HB1.1–HB1.4 and HB2.1 (operator
2026-10-28/29); the reasoning is in [`design-decisions.md`](design-decisions.md)
under the "handbook app" entries.

## What a reader gets

- **The frame** (HBR1, 2026-11-02 — the design handoff in
  `docs/design_handoff_handbook_refresh/`) is Team Tools': a light rail with the
  brand, the pages (Home, Quizzes, Forms, Training, Saved — Quizzes counts the
  quizzes not passed, Training what is due), a *Chapters* list with each
  chapter's read share, and the reader's card at its foot; a slim bar with the
  search, **Display** and the **Profile** initials (the badge on its corner). On
  a phone the bar is one row (menu, brand, search, profile) and a tab bar runs
  along the foot.
- **Home** (HBR1) — *"What's the caller asking about?"*: a greeting, a large
  search, the call router's openings, and **the shelf** — the chapters as book
  spines, each named up its spine. **On calls** (the default) fills each spine
  with the team's handbook lookups during calls over the last 30 days, against
  the busiest; hovering or focusing a spine shows its count, the change on the 30
  days before and its most-opened section. **My reading** fills each with the
  reader's sections signed off at their current version. Fewer than 50 lookups in
  30 days opens on My reading and says why. Below: **Continue reading** (the
  newest reading point this week), **Due for you** (sections changed since you
  read them, then unfinished plans, overdue first), *what changed since your last
  visit* only when something did, and the chapters as tiles — your department's
  first (chosen on **Profile**, remembered in that browser).
- **Contents** on the rail (the menu button on a phone), with a dot on any
  section changed since the last visit.
- **The reader** — Team Tools' own: chapter mastheads, the reader bar, quick
  cards, slideshows, diagrams, cross-references, printing. Since HBR2 the app
  dresses it on its own side (Team Tools is untouched): a chapter's masthead is a
  banner in its colour with its number faint behind, section heads carry a
  chapter-colour rule, the tools above a section are a white toolbar (*I've read
  this* first, each quiz and form one pill; one scrolling row on a phone), and
  at width a side column follows the section in view — its quiz with where you
  stand, its forms, its numbered headings and the sections it refers to. The
  reader's own ‹ › and the card at a chapter's end are previous and next.
  **The toolbar is for the section in view** (cycle 26 F45): scroll from 3.1
  to 3.4 and *I've read this*, *Listen* and the note button are 3.4's — and
  stay 3.4's after they are pressed. It keeps the keyboard's focus through
  Listen → Pause → Stop and a sign-off (F66). **The reading column is centred**
  in its area (26post R5): the 900px column used to sit at the left, so on a
  1920px screen about 480px stood blank between it and the side column; the
  reader bar's contents line up with the column's edges. At or below a 944px
  reading area (a 1440px window with the side column) nothing moves.
- **Search** in the bar (home's own box hands over to it as you type) — a section number (`6.9.3`, `card 4`) jumps
  straight to it; anything else is a results page (HBR2): the best match first,
  each hit under its chapter, chapter filters with counts when the hits span
  more than one, and *Didn't find it?* → **Suggest a topic**, which reaches Team
  Tools' content-request queue. Back returns to the results.
- **Section links** — `<app URL>?s=6.9.3` opens 6.9.3. Every section opened
  updates the address bar, and Back / Forward work.
- **Feedback** in the reader bar — helpful / not helpful, and *Suggest an edit*.
- **Profile** in the bar (HB2.1) — the reader's department and manager. A
  first visit is asked for both on the home page; the manager confirms. A
  manager sees *Your team* there; the admin also sees the managers and
  everyone. Since HBR4 it is a profile card with a **Display** row, a join
  request is a card and the team a grid. See [People](#people).
- **Training**, **Saved**, **Forms** and **Display** — the pages below; since
  HBR4 each is flat cards (no gradient — the handoff's decision 13), and Display
  carries a **theme** (System, Light, Dark).
- **A quiz in progress is not lost by leaving the page** (cycle 26 F55): the
  search, Back, the rail, a tab, Profile and *Leave quiz* all ask "Leave this
  quiz?" once answers are chosen. *Keep going* keeps them.
- The chapters are **kept in the browser** and re-read only when the handbook
  changed; if the server cannot be reached, the kept copy is shown under a
  **banner** that says it may be out of date and stays until a read succeeds
  (cycle 26 F55 — it was a toast that left after 3.5 seconds). **Try again**
  on the banner fetches the handbook and replaces the text on screen.
- **While the chapters load** (a first visit ships the whole handbook) the
  bar's search, Profile and the phone's tabs already work. Whatever the reader
  opened meanwhile stays when the chapters arrive (cycle 26 F55); only a
  reader still on the loading screen is taken to Home or the link's section.
- **A manager's surfaces arrive with their profile** (cycle 26 FO2): Team
  training, the Mine / My team switch and the quiz lock-outs appear as soon as
  the page knows the reader manages a team — also when Training or Profile was
  opened first.
- **Between a phone and a desk** (cycle 26 F65; Profile since FO8): up to 1100px wide the home
  hero is one column — the greeting, heading and search above the shelf — and
  up to 1040px the results list is full width with its filters below, and
  *Continue reading* sits above *Due for you*.

## How it is built

These files are written by hand (a pin holds this table to the tree: every
`.js` in `handbook-app/` except the generated `kb_shared.js`, and the three
page files — a file missing from it would be read as generated, "never edit"):

| File | Holds |
|---|---|
| `Handbook.js` | The server's environment (who is asking, the spreadsheet, today) and its public endpoints |
| `People.js` | The Handbook spreadsheet's People tab: profiles, managers, confirmations (HB2.1) |
| `Quiz.js` | Taking a quiz: reads ManualQuizzes, records attempts and resets (HB3.2) |
| `Training.js` | Training plans, team quizzes and read marks (HB3.3); sign-offs and team progress (HB3.4) |
| `Reminders.js` | Training reminder emails, off until switched on, and each run's recorded outcome (HB3.4, cycle 26 F54) |
| `Saved.js` | Bookmarks and synced notes: the Bookmarks and Notes tabs (HB2.2) |
| `index.html` | The page template |
| `script_handbook.html` | The page: the reader's host (all 18 `MANUAL_HOST` hooks), contents, home, search, the people view, the browser copy, links |
| `styles_handbook.html` | The frame's styles |

Everything else is a **copy** that `npm run handbook:sync`
(`scripts/handbook-sync.mjs`) writes from `web-app/`:

- `kb_shared.js` — Team Tools' handbook readers (chapters, images, meta, what's
  new, search, the feedback check, the search-signal plan), copied verbatim by
  a scope-analysed dependency walk. The walk stops at every name the app
  declares itself and **refuses** a copied write, a reach into `CONFIG`, or a
  `ttXxx_` name with no original.
- `shell_shared.html` — Team Tools' page shell (overlays, toasts, copy,
  printing, the suggest dialog), walked the same way; it refuses a reach into
  Reference's state and a call to a server function this app does not serve.
- The reader partial, the diagrams, the icons and both style partials, byte
  for byte.

**Never edit a copy.** Edit `web-app/`, run `npm run handbook:sync`, commit
both. CI runs `node scripts/handbook-sync.mjs --check` and fails while a copy is
stale.

## What it reads and writes

It runs as the deployer, so readers need no access to the spreadsheet. It reads
the KB spreadsheet named by its `HANDBOOK_KB_SS_ID` Script Property (the same
spreadsheet as Team Tools' `KB_SS_ID`): the KB tab (published `man-…` sections
only — nobody is an admin here), ManualMeta, ManualImages, KbImages, OopPricing
(for search's HCPCS vocabulary), **KbSearchConfig** and, since HBR1,
**KbViews** — Team Tools' record of every handbook open, `[Timestamp, ItemId,
RepId, Context]`. Home's shelf (`hbGetShelf`) counts the opens from Team
Tools' reference drawer (`drawer:<view>` — the mid-call lookup) of handbook
sections, per chapter, for the last 30 days and the 30 before. It reads the tab
back from its newest row a chunk at a time until it passes 60 days (by date,
never a row count — g152), reads coerced Dates in the sheet's own timezone,
never uses the rep column (a team total), caches the answer an hour, and never
caches a failure. The app has no record of what kind of call came in; the page
says *most looked up on calls*, never *most calls*.

It **writes** by `appendRow` only — an atomic append, because the two
projects' ScriptLocks do not exclude each other:

| Tab | What | Who reads it |
|---|---|---|
| `KbFeedback` | A reader's vote, out-of-date flag or suggested edit: `[time, section, '', reader's address, kind, note]` — checked by Team Tools' own `kbFeedbackEntry_` | Admin → Reference → Handbook → Export feedback (the worklist by source file) |
| `KbSearchSignalHb` | The vocabulary terms its searches contained — no person, once per person per term per window (Team Tools' plan) | Admin → Reference's search signal, beside `KbSearchSignal`; the nightly purge keeps 90 days of both |
| `KbContentRequests` (HBR2) | A topic the reader asked for from the search page's *Didn't find it?* — Team Tools' row shape, the reader by address, the topic as text, never the search typed (F9) | Team Tools' Reference content-request queue, beside its own reps' requests |

**KbSearchConfig** is Team Tools' mirror of two settings that live in its
Script Properties, which this project cannot read: the search synonyms and the
auto-tag rules (the signal's vocabulary). Team Tools rewrites it when either is
saved and on every handbook import — only when it changed — and says so if it
could not. Since FO-26-49 it also carries the company holidays the reminders
skip, refreshed nightly, with where they came from: `company` (the CDR
Report's Company Holidays tab), `federal` (no tab, or an empty one) or, since
Cycle 28 FO-28-67, `unreadable` — the tab could not be read. Then the copy
holds no dates, and the reminders go out on weekdays and say why, as Team
Tools' own routine mail does (F31).

## People

Since HB2.1 the app has its own store, the **Handbook spreadsheet** named by
the `HANDBOOK_SS_ID` Script Property. Employee records stay out of the
Knowledge Base, and only this app writes it — so, unlike the KB, its rows are
updated in place, each write holding this project's lock.

Its `People` tab (created by the first save; never edit the header row) has
one row per person: `Email`, `Department` (a chapter of the handbook),
`Manager` (an address), `Role` (`manager` or blank), `Status` (blank,
`pending`, `confirmed`, `declined`) and four times.

| Who | What they do |
|---|---|
| A reader | Picks a department and a manager on a first visit (the home page asks). A new choice asks the manager again. |
| A manager (a row the admin marks) | Sees *Your team*: confirms a request, says "not my team", or removes someone later — who is then asked to choose again. |
| The admin (`HANDBOOK_ADMIN_EMAILS`, or the deploying account while it is unset) | Adds and unmarks managers, sees everyone, confirms for anyone, removes someone who has left. A manager who is unmarked leaves their people "choose again". |

Unset, nobody is asked anything and the handbook reads as before.

**Profile & team (HBR4).** **People** in the contents opens *Profile & team*:
on the left the reader's own card — their avatar, name, tags, address and the
Department and Manager rows with **Save** — and below it a **Display** row that
says the current text size, theme and choices and opens the Display panel. On
the right, for a manager or the admin, each request to join waits as a card
("X asked to join your team", **Not my team** / **Confirm**), then the confirmed
team as a grid of cards with **Remove**. Nothing about what is stored changed.

## Quizzes (HB3.1 — the engine and the bank; HB3.2 — taking them)

The official quizzes are written in the repo, in `manual/data/quizzes.json`,
beside the sections they test; `manual/quizzes.py` fails the manual export on a
question whose section does not exist. `manual.json` carries them, and Team
Tools' Import stores them in the KB spreadsheet's `ManualQuizzes` tab. Both apps
grade with one engine (`quiz…_` in `web-app/80_training.js`): single-answer,
multi-select and true/false questions, each with the explanation a wrong answer
is shown and the section to go back to. The answer key never leaves a server.

**Drafts (HB3.5).** Every quiz in the bank says `"status": "draft"` or
`"published"`. A draft is checked exactly like a published quiz (a broken one
still fails the export), but only published quizzes are exported, so nothing
reaches readers until the operator approves it — approving is changing the
status, then export and import. The first two, Chapter 0 (CSR Core) and Chapter
1 (Call Handling), ten questions each at 80%, were drafted, reviewed and
published on 2026-10-30.

**Taking one (HB3.2; refreshed in HBR3).** **Quizzes** in the contents shows a
card for each quiz, in the contents' order — its chapter's colour, a score ring,
where the reader stands and one action — with an All / To do / Passed filter, and
a section that has one shows a quiz bar. The questions and their options are
shuffled for each sitting and shown one at a time (Back, Next, a progress strip;
Leave quiz asks first when answers would be lost); every question must be
answered. The result gives the score and every answer — what the reader chose,
right or missed — and for each miss its explanation and a link to its section —
never the right option. Three failed attempts lock the quiz for 24 hours from
the last (a pass starts the count over). A reader's confirmed manager, or the
admin, can reset them from **Profile → Quiz lock-outs**. Attempts and resets go
to the Handbook spreadsheet's `QuizAttempts` and `QuizResets` tabs (created by
the first one; never edit their headers); without the Handbook spreadsheet the
quizzes can be read about but not taken.

One reader may submit at most 40 quizzes in six hours (Cycle 28 F61) — far more
than a person sits. Past it the answer is "You have submitted a lot of quizzes
in the last few hours — try again later.", nothing is recorded, and the count
is only of attempts that were recorded.

A quiz carries a version (Cycle 28 F59): a short hash of its questions, options,
answer key and pass mark, sent with the quiz and back with the answers. When the
quiz was changed during a sitting — an import replaced it, or a manager edited a
team quiz — the sitting is refused with "This quiz was changed while you were
taking it, so your answers were not graded or counted — open it again to see the
current questions.", and the page reopens the current questions. A refused
sitting records nothing, does not count toward the three failed attempts, and
uses none of the 40-in-six-hours limit — the version is asked before either.
Past versions are not kept, so a changed sitting is never graded against the
version it started. A page opened before the deploy sends no version and is
graded as before until it reloads.

## Training (HB3.3)

**Training** in the contents opens **My training**: every plan assigned to the
reader, who set it, its due date (and Overdue), a progress bar and its items —
a chapter or section to open and sign off (**I've read this** — HB3.4), a quiz
to take (done when passed). A manager, or the admin, also sees **Team training**: their plans
(with how many people each reaches now) and their own quizzes, with Edit,
Archive / Restore, **New plan** and **New quiz**.

- **A quiz** is written one question at a time: the type (one answer, choose all
  that apply, true or false), the question, the options one per line with `*`
  before each right one, the explanation a wrong answer is shown, and the
  section to go back to. It is graded like an official quiz — the same three
  tries then 24 hours, the same manager reset.
- **A plan** is a title, a due date, its items (sections, chapters, official
  quizzes and the author's own) and who it is for — departments and/or people.
  A manager's plan reaches only their own confirmed team (a department means
  their people in it); the admin's reaches anyone. Who it reaches is worked out
  each time it is read, so a newly confirmed team member picks it up.
- A manager's quiz is seen only by the people a plan assigns it to, its author
  and the admin.

Plans, team quizzes and read marks live in the Handbook spreadsheet's `Plans`,
`TeamQuizzes` and `ReadMarks` tabs (created on first use; never edit their
headers — a row that will not read is counted and skipped).

**HBR4.** Training opens on **My training** for a reader; a manager or the
admin gets a **My training / My team** switch and opens on My team. My team
leads with four tiles — people on track, overdue, sections to read again and
the quiz pass rate (`hbTeamTiles_`, counted from the progress payload) — then
the team table: each person with an avatar and their department, a progress
bar with "x of y done" and an overdue chip, quizzes passed with a locked chip,
sign-offs current or "N to read again". An overdue row carries a red rule down
its left edge (not a tint: the chips must keep their contrast). The author's
plans and quizzes are cards ("Reaches N people", or nobody while archived).

## Display and read aloud (HB2.3)

- **Display** in the bar opens the reader's display settings: text size
  (Default, Large, Larger, Largest), line spacing (Default, Relaxed, Wide),
  **High contrast**, an **easier-reading font** (Atkinson Hyperlegible,
  downloaded only once it is chosen) and **Reduce motion** (always on anyway
  when the device asks for it). Each choice applies at once; **Reset** goes
  back to the defaults. They are kept in this browser and applied before the
  page appears, so it never flashes the old look.
- **Listen** in the bar above a section reads it aloud with the browser's own
  speech — the title, then each paragraph, list item, heading and table row,
  the one being read marked. **Pause / Resume** and **Stop**; opening anything
  else stops it. The voice and speed are chosen under Display → Read aloud.
  Any voice the browser offers may be used; some (Chrome's "Google" voices)
  speak through Google's servers — the handbook is PHI-free, so that is
  allowed. A browser with no speech shows no Listen button.
- **HBR4.** The panel leads with a **Theme** choice — System (follows the
  device), Light or Dark — kept with the other settings and applied in the
  page's head before it paints. Text size is a slider whose value is spoken by
  name (Default … Largest); line spacing stays a choice of three; high
  contrast, the reading font and reduce motion are switches. The Profile page's
  Display row says what is set.
- **Cycle 26 FO4.** Listen clears whatever the browser's speech engine still
  holds before it speaks (a page reloaded while paused left Listen silent),
  and leaving the page stops the voice.
- **Cycle 26 F66.** *System* follows the device while the page is open — a
  device that turns dark in the evening turns the page dark without a reload;
  a chosen Light or Dark stays. *Reduce motion* (and the device's own
  setting) now also stops the glide when a section is opened inside the
  chapter already showing: a scripted scroll is not covered by the
  stylesheet's rule, so the reader asks before it scrolls.

## Forms (HB4.1)

- **The list is in the repo.** `manual/data/forms.json` names the forms the
  handbook carries — today the EAA and the PT/OT Evaluation Rx — each with a
  title, a one-line summary, the PDF's name in the repo's `forms/` folder and
  the sections that offer it. `forms/` is the same folder Team Tools attaches
  to customer and provider emails (`CONFIG.CALL_NOTES.FORM_CATALOG`), so one
  copy of each PDF serves both. `manual/forms.py` fails the export on a missing
  or non-PDF file, a file over 1 MB or a section that does not exist.
- **The import stores them.** `manual.json` carries each PDF as a data URI;
  Team Tools' Import checks them again and stores them in the KB spreadsheet's
  `ManualFiles` tab, in the `ManualImages` row shape (the base64 in pieces by
  part) with the title, summary and sections on every row, rewritten only when
  a form changed. The dialog's "Forms:" line says which. Do not edit the tab.
- **The page.** **Forms** in the contents lists them, each linking to the
  published sections that name it; the bar above those sections offers
  **Open the form**. Open draws every page in a viewer with pdf.js 3.11.174,
  loaded from a CDN only when a form is first opened, run on the page's own
  thread (the sandbox cannot start a worker from another origin) and never
  evaluating a PDF's font code. **Download** saves the PDF under its title; the
  Apps Script page's sandbox may block a download without a word, so the
  message says to open the form in the viewer if nothing arrives — **test it
  once after deploying**. A failed list, form or viewer load is said, never
  read as "no forms". Filling a form in the browser is HB4.2.
- **HBR4.** The list is a grid of cards — a drawn page in the form's chapter
  colour, the title, summary, the sections as chips, **Open** and
  **Download**. The viewer's header names the form, its sections and, once
  drawn, how many pages; a form of two pages or more gets **Page k of n** with
  previous and next, following the reader's scroll (`hbFormPageIndex_`). The
  pages are a focusable, labelled region, so a keyboard can scroll them.
- **Cycle 28 F85.** The viewer is a flex column whose pages take the room
  the header and footer leave, so Download and Close are on screen at every
  size (at 1440×900 the dialog had been 54px taller than its box). On a
  phone the reader bar's "could not be loaded" sentence wraps to two lines
  rather than ending in an ellipsis (F86).
- **Cycle 28 Batch 9.** "Draft" is a styled pill — its rule moved into the
  shared reader, which a derived net now holds for every class the reader
  emits (F83). A glossary mark opens its card on Enter or Space, and the card
  is a non-modal dialog labelled for what it shows (F80). Every native control
  draws for the reader's mode through the synced `styles.html` (F94).

## Keyboard and screen readers (HB2.4)

- **axe on every screen.** `node shoot.mjs --axe` (test/visual) runs axe-core
  — an exact pinned version, so an upstream rule never turns CI red by itself —
  over every `handbook-*` scenario against WCAG 2.1 A and AA, writes
  `axe-report.json`, and fails on any violation or when no scenario matched.
  CI runs it in the visual-layout job after the layout gate, even when that
  gate failed. A new handbook screen is checked by adding its scenario.
- **Focus follows the reader.** A section opened from the contents, a link or
  the search lands focus on its heading (once, after it paints — scrolling past
  later never pulls focus back); a view opened by a click (home, people,
  quizzes, training, saved) lands on its heading, and a quiz opened to take
  lands on its own (cycle 26 F66 — it was the one view that moved nothing).
  Back and forward leave focus where it was. The toolbar above a section keeps
  the focus on the control that was used when it redraws (F66). The narrow-screen contents take focus when opened — the section
  being read, else the first entry — and give it back to the Contents button on
  Escape, a tap outside or a second press.
- **What is announced.** The reading area is not a live region (a repaint would
  be read out whole). A search announces its count ("3 results"), not its
  list (cycle 26 FO5 — the whole list was a live region). A slideshow says "Slide 2 of 4: caption" when it steps,
  never on load; its visible counter is hidden from screen readers so it is not
  read twice. The bar's previous/next buttons are named for their visible
  label and the section they open.
- **Names.** The page title is "UMS Handbook"; the Profile button's count badge
  is drawn by the stylesheet (`data-n`), so the button's name is its visible
  word (WCAG 2.5.3). A table wider than the reader is a Tab stop named
  "Table: <first cell> (scrolls sideways)", so a keyboard can scroll it — only
  while it overflows, re-measured on resize and on a text-size change.
- **Colour.** Links and primary buttons use `--accent-ink`: in light mode the
  darker accent (`--accent-2`, which every palette defines), because the
  accent itself is 4.4:1 under white text; dark mode is unchanged. The token
  lives in Team Tools' design tokens, so Team Tools' links and modal buttons
  are the darker green too.

## Bookmarks and notes (HB2.2)

- **Bookmarks** — the star on the reader bar. They belong to the reader's
  account, so they follow them to any computer; **Saved** in the contents lists
  them (Open, Remove; one whose section has left the handbook says so). Until
  the Handbook spreadsheet is set up, the browser keeps the list instead.
- **Notes** — "Add a note" in the bar above a section opens a note for that
  section; the bar then says "Your note". A note is kept **in this browser**.
  Saved lists the notes, with **Export notes** (a file), **Copy notes** and
  **Import notes** (the newer note per section wins; anything that is not an
  export is refused).
- **Keep my notes in my account** (Saved → Notes) is off by default. Turning it
  on first warns that the notes are stored in the handbook's spreadsheet, which
  the admin can open, and that a note must never hold patient information; the
  browser's notes are then merged with the account's (the later note per
  section wins, and a deletion travels too). Turning it off removes the
  account's copies; the browser keeps its own. **Off is the account's**
  (cycle 26 F55): another computer whose own switch is still on is refused at
  its next sync, turns its switch off and says so — it used to send every note
  back. The reader turns it on again on the Saved page of any computer.

**Kept per person** (cycle 26 FO6): in the browser, notes, the bookmark copy
and the sync switch belong to the signed-in account — another person using
the same browser profile sees none of them. What a browser held before this
was adopted by the first account to open the handbook there.

Bookmarks that could not be loaded are said to be that (cycle 26 F47): Saved
shows the browser's last copy, labelled, or nothing — never "Nothing
bookmarked yet" — with a **Try again**.

Bookmarks and synced notes live in the Handbook spreadsheet's `Bookmarks` and
`Notes` tabs (created on first use; never edit their headers).

**HBR4.** Saved is two cards side by side (stacked on a phone): Bookmarks,
each a row with its chapter's icon, the section and chapter, **Open** and a
filled star that removes it ("Remove the bookmark: …" to a screen reader); and
My notes, each note a yellow sticky note under its section's name, with the
sync switch and Export / Copy / Import below.

## Sign-offs, team progress and reminders (HB3.4)

- **"I've read this"** sits in the bar above every section, and on each reading
  item in My training. It is recorded with the section's VERSION (a stamp of
  its text); a chapter's version is the stamp of its sections'. The bar then
  says when it was read, with Undo. One sign-off serves every plan that names
  the section. The bar is for the section IN VIEW, so the sign-off group opens
  with that section's number ("0.10 ✓ You read this on …") and each button's
  accessible name ends with the section's title — at a section boundary "this"
  was otherwise only where the bar happened to sit (cycle 26).
  One reader may change at most 300 sign-offs in six hours — each "I've read
  this" and each Undo is one (Cycle 28 F61). Past it a toast says "You have
  changed a lot of sign-offs in the last few hours — try again later." and
  nothing is recorded. Since Cycle 28 F62 each request in a burst counts:
  the count is added to under a lock as it stands when the row is written.
- **Retraining.** When a section changes and the handbook's changelog flags the
  change for retraining, a reader whose sign-off has not seen that change is
  asked again — "Changed since you read it — please read it again" — and the
  plan item goes back to not done until they do. A change not flagged for
  retraining never asks; the bar only adds "it has been updated since".
  Since cycle 26 the sign-off is of the text ON THE PAGE: the page sends that
  text's version, and a sign-off of text that is no longer the handbook's is
  refused ("updated after you opened it — reload"). Each mark records the
  flagged changes that existed when it was made, so "asked again" no longer
  depends on dates. A sign-off made before this change is asked once more if
  its section's text has changed and the changelog flags that section at all.
- **A plan item that can no longer be done** — a quiz its author archived, a
  section or chapter no longer published — is shown as "No longer available"
  and is not counted: the plan finishes on its other items and is never
  overdue because of it. Archiving a quiz says which live plans list it.
- **Progress** (Team training, for a manager or the admin): one row per person
  on the team — plans done and overdue, quizzes passed and locked, sections
  signed and waiting to be re-signed — with Details per plan and quiz.
  **Copy table** puts it on the clipboard for a spreadsheet; **Download CSV**
  saves a file where the browser allows it (Copy table is the reliable one).
- **Reminder emails** are built but OFF. Once on, a daily run at 8am emails each
  reader with an overdue plan — once a day at most — the plans' titles and due
  dates and a link (the app's /exec address, or `HANDBOOK_URL`). Each run
  records what it did, and Team training → My team shows it beside "Reminder
  emails are on": how many were sent and failed, a run that failed and why,
  one that started and never finished, or that no run is on record. Since
  FO-26-95 a run still marked running after seven minutes counts as cut off
  (Apps Script stops a run at six): the next run goes ahead instead of waiting
  for the 15-minute claim, and records it; a run that fails, has problems or
  finds the last one cut off emails the handbook admins (counts and the reason,
  no reader's address), and Team progress says whether it did. Since Cycle 28
  F60 a run that sends nothing — reminders off, a weekend, a company holiday —
  does not write over a run in progress, and carries a cut-off run it finds
  (`cutOffPending`): Team progress says the run was cut off and that the next
  run that sends will report it, and that run emails the admins. Since
  Cycle 28 F62 the run waits up to a minute for the handbook's lock
  (`HB_REMINDERS_CLAIM_WAIT_MS`); if it is still busy while another run is
  recorded as in progress, it stands down and records nothing — no failure,
  no admin email. Turning
  them on is in
  [`operator-state.md`](operator-state.md#operator-the-handbook-app-hb1-2).
- **Days** — a plan's due day and the day a sign-off was made — are the
  project's timezone (Chicago, `appsscript.json`), not Team Tools' storage
  timezone.

Sign-offs ride the `ReadMarks` tab: a fifth column, `Version`, and since cycle
26 a sixth, `Retrain` (the flagged changes the reader had seen: a date and a
count, or `none`). A mark written before HB3.4 has no version; one written
before cycle 26 has no `Retrain` cell.

## Setup and deploying

The one-time setup (create the project, set `HANDBOOK_KB_SS_ID`, deploy for the
domain, and since HB2.1 the Handbook spreadsheet) is in
[`operator-state.md`](operator-state.md#operator-the-handbook-app-hb1-2).

To ship a change: `npm run handbook:push` (it checks that the copies match
`web-app/` — run `npm run handbook:sync` first if they do not — then pushes
with the clasp Team Tools' push would use; `-- --dry-run` says which project
it would push to). The script id comes from the `HANDBOOK_SCRIPT_ID`
environment variable, else `handbook-app/.clasp.local.json`
(`{"scriptId": "…"}`, gitignored), else the committed `.clasp.json`; while none
holds a real id the push stops and says so. Since Cycle 28 F65 it refuses uncommitted work
under `handbook-app/` unless run as `PUSH_ALLOW_DIRTY=1 npm run handbook:push`,
refuses a `.clasp.json` that differs from its commit whatever is set (an
interrupted push may have left the real id in it), and puts the committed file
back on Ctrl-C. Then
Deploy → Manage deployments → Edit → New version. A change to the handbook
reader or its server readers ships in **both** projects — Team Tools with
`clasp push -f` and a New version as usual.

## What the reader sees when something is wrong

| Message | Meaning |
|---|---|
| "The handbook is not set up yet: the HANDBOOK_KB_SS_ID Script Property is not set." | Set it (Project Settings → Script Properties) |
| 'The "KB" tab is missing from the handbook's spreadsheet.' | The property names the wrong spreadsheet |
| "The handbook could not be reached — this is the copy kept on this device, and it may be out of date." (a banner) | The server did not answer; the browser's copy is shown. **Try again** on the banner |
| "Your sign-offs could not be loaded." (the toolbar) · "Your reading could not be loaded." (Home) · "Your training plans / sign-offs could not be loaded, so this list may be missing something." (Due for you) | That read failed — it is not "nothing". **Try again** beside it; the Training count reads "?" meanwhile |
| "Your training could not be refreshed: … This is what loaded earlier." | The Training page shows the plans from before the failed refresh |
| "Your bookmarks could not be loaded from your account: …" | Saved shows this browser's last copy, if it has one |
| "The handbook's list of changes could not be read, so it cannot be told what needs reading again." | The KB spreadsheet's `ManualMeta` tab cannot be read — nobody is shown as "signed" on a guess; re-import the handbook if it persists |
| "Keeping your notes in your account was turned off on another computer, so it is off here too." | The account's note sync is off; the notes stay in this browser. Saved turns it on again |
| "“<quiz>” was submitted: N% — passed." (a toast that stays) | The reader left the quiz while the answers were being checked; the attempt is recorded |
| "You have changed a lot of sign-offs in the last few hours — try again later." · "You have submitted a lot of quizzes in the last few hours — try again later." (a toast) | One reader passed 300 sign-off changes or 40 quiz submissions in six hours (Cycle 28 F61); nothing was recorded for that press, and it works again later |
| "Section 9.9 is not in the handbook — here is the home page." | A link to a section that does not exist (or is still a draft) |
| "That section is not in the handbook." (a toast) | A cross-reference, bookmark or search hit names a section this app does not serve; the page being read stays as it was (cycle 26 FO3) |
| "Could not tell whether you manage a team, so team training is not shown: …" | The profile could not be read — not the same as "not a manager"; **Try again** beside it (cycle 26 FO2) |
| "The search failed: …" | The search did not run — never read as "no matches" |
| "Profiles are not set up yet …" (Profile) | `HANDBOOK_SS_ID` is not set — an admin is told so by name |
| "Could not load your profile: Could not open the Handbook spreadsheet …" | The property names a spreadsheet the deploying account cannot open |
| '…the "People" tab's header row has been edited…' | Put the header row back as the message lists it |
| "Not saved: …" (a toast) | A profile or team action was refused, and why |
| "The forms could not be loaded: The form library could not be read …" (Forms) | The `ManualFiles` tab's header row was edited — re-import the handbook to rewrite it |
| "That form is not in the library — it may have been removed at the last import." | The form was dropped from `manual/data/forms.json`; reload the page |
| "The viewer could not load in this browser. Use Download …" | pdf.js could not be fetched from any of its three sources (blocked or offline); Download still works |
| "Downloading … If nothing arrives, this browser blocked it …" | The sandbox may block the download without a word — open the form in the viewer |

A publish in Team Tools reaches the app within five minutes (its caches are its
own). Search synonyms reach it when Team Tools next saves them or imports the
handbook.

## Tests

- Pure (`test/client/run.js`): HB1.2-a…e, HB1.3-a…e, HB1.4-a…f, HB2.1-a…e, HB3.2-a…d, HB3.3-a…d, HB2.4-a…c, HB4.1-a…f, HBR1-a…d, HBR2-a…b, HBR3-a…c, HBR4-a…c, and the cycle 26 pins (Batch 7: F48–F57; Batch 8: F45, F47, F55, F65, F66) — the copies,
  the refusals, the server driven in a sandbox over fake services, the page's
  pure helpers and contracts, no-undef over the assembled page.
- DOM (`test/client/dom/runDom.js`, "HB1.3/HB1.4/HB2.1/HB3.2/HB3.3/HB2.4/HB4.1/HBR1/HBR2/HBR3/HBR4"): the whole page booted in
  jsdom over a fake server, IndexedDB and history.
- Visual matrix: the `handbook-*` scenarios shoot `page-handbook.html`
  (`test/visual/build.mjs` writes it) — at 390 and 1440px, and since cycle 26
  F65 at 800 and 960px, where the rail is still on screen; the CI gate's list
  (`ci-gate.cjs`) names the ones it shoots, and every one is checked by axe
  (`--axe`, HB2.4).
